#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const DIST_DIR = path.join(ROOT, 'dist');
const PACKS_DIR = path.join(DIST_DIR, 'packs');
const CHECK_ONLY = process.argv.includes('--check');
const ONLY_ARG = process.argv.find((a) => a.startsWith('--only='));
const ONLY_IDS = ONLY_ARG
  ? new Set(ONLY_ARG.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean))
  : null;

const ALLOWED_PERMISSIONS = new Set([
  'activity.daily_stats',
  'pet.snapshot',
  'pet.meta',
  'pet.memory',
  'pet.react',
  'pet.stage',
  'pet.pose',
  'pet.overlay',
  'pet.events',
  'pet.rhythm',
  'visit.coop',
  'storage.local',
  'image.export',
  'pet.reminder',
  'system.status',
  'file.local',
]);

const API_V2_ONLY_PERMISSIONS = new Set([
  'pet.react',
  'system.status',
  'file.local',
]);

const API_V3_ONLY_PERMISSIONS = new Set([
  'pet.stage',
  'pet.pose',
  'pet.overlay',
  'pet.events',
  'pet.rhythm',
  'visit.coop',
]);

const FORBIDDEN_PATTERNS = [
  { name: 'fetch()', re: /\bfetch\s*\(/ },
  { name: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { name: 'WebSocket', re: /\bWebSocket\b/ },
  { name: 'EventSource', re: /\bEventSource\b/ },
  { name: 'sendBeacon', re: /\bsendBeacon\b/ },
  { name: 'eval()', re: /\beval\s*\(/ },
  { name: 'new Function', re: /\bnew\s+Function\b/ },
  { name: '__TAURI__', re: /__TAURI/ },
  { name: 'document.cookie', re: /\bdocument\s*\.\s*cookie\b/ },
  { name: 'localStorage', re: /\blocalStorage\b/ },
  { name: 'sessionStorage', re: /\bsessionStorage\b/ },
  { name: 'external script/link http(s)', re: /<(?:script|link|iframe|object|embed)\b[^>]*(?:src|href)\s*=\s*["']https?:/i },
];

const MAX_PACK_BYTES = 2 * 1024 * 1024; // 2 MB cap per skill package

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`[build-skills] ${msg}`);
  }
}

function auditText(fileLabel, text) {
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(text)) {
      throw new Error(`[security-audit] Forbidden pattern "${rule.name}" found in ${fileLabel}`);
    }
  }
}

function resolveSafeLocalAsset(skillDir, relRef, expectedExt) {
  const clean = relRef.trim();
  assert(
    clean.startsWith('./') && !clean.includes('..') && !clean.includes('\\') && !clean.includes('://'),
    `${path.basename(skillDir)}: invalid local asset reference "${relRef}"`,
  );
  assert(
    clean.toLowerCase().endsWith(expectedExt),
    `${path.basename(skillDir)}: local asset "${relRef}" must end with ${expectedExt}`,
  );
  const abs = path.resolve(skillDir, clean);
  const rel = path.relative(skillDir, abs);
  assert(
    rel && !rel.startsWith('..') && !path.isAbsolute(rel),
    `${path.basename(skillDir)}: asset "${relRef}" escapes skill directory`,
  );
  assert(fs.existsSync(abs), `${path.basename(skillDir)}: referenced asset not found "${relRef}"`);
  return { abs, rel: rel.replace(/\\/g, '/') };
}

function buildBundleHtml(skillDir, html, css, js) {
  const dirLabel = path.basename(skillDir);
  let out = html;
  const cssLinkRe = /<link\s+rel=["']stylesheet["']\s+href=["'](\.\/[^"']+)["']\s*\/?>/gi;
  const jsScriptRe = /<script\s+src=["'](\.\/[^"']+)["']\s*><\/script>/gi;

  let sawMainCss = false;
  out = out.replace(cssLinkRe, (_m, href) => {
    if (href === './style.css') {
      sawMainCss = true;
      return `<style>\n${css.trim()}\n</style>`;
    }
    const { abs, rel } = resolveSafeLocalAsset(skillDir, href, '.css');
    const content = fs.readFileSync(abs, 'utf8');
    auditText(`${dirLabel}/${rel}`, content);
    return `<style>\n${content.trim()}\n</style>`;
  });

  let sawMainJs = false;
  out = out.replace(jsScriptRe, (_m, src) => {
    if (src === './skill.js') {
      sawMainJs = true;
      return `<script>\n${js.trim()}\n</script>`;
    }
    const { abs, rel } = resolveSafeLocalAsset(skillDir, src, '.js');
    const content = fs.readFileSync(abs, 'utf8');
    auditText(`${dirLabel}/${rel}`, content);
    return `<script>\n${content.trim()}\n</script>`;
  });

  assert(sawMainCss, `${dirLabel}: index.html must include <link rel="stylesheet" href="./style.css" />`);
  assert(sawMainJs, `${dirLabel}: index.html must include <script src="./skill.js"></script>`);
  return out;
}

function main() {
  assert(fs.existsSync(SKILLS_DIR), `Missing skills directory: ${SKILLS_DIR}`);
  let dirs = fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  if (ONLY_IDS) {
    dirs = dirs.filter((d) => ONLY_IDS.has(d));
  }

  assert(dirs.length > 0, 'No skills found under skills/');

  const seenIds = new Set();
  const seenCodes = new Set();
  const registrySkills = [];
  const pendingWrites = [];

  for (const dirName of dirs) {
    const skillDir = path.join(SKILLS_DIR, dirName);
    const manifestPath = path.join(skillDir, 'manifest.json');
    const iconPath = path.join(skillDir, 'icon.svg');
    const htmlPath = path.join(skillDir, 'index.html');
    const cssPath = path.join(skillDir, 'style.css');
    const jsPath = path.join(skillDir, 'skill.js');

    for (const p of [manifestPath, iconPath, htmlPath, cssPath, jsPath]) {
      assert(fs.existsSync(p), `Skill "${dirName}" missing required file: ${path.basename(p)}`);
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert(manifest.schemaVersion === 1, `${dirName}: schemaVersion must be 1`);
    assert(
      manifest.apiVersion === 1 || manifest.apiVersion === 2 || manifest.apiVersion === 3,
      `${dirName}: apiVersion must be 1, 2, or 3`,
    );
    const winMode = manifest.window?.mode ?? 'panel';
    assert(
      winMode === 'panel' || winMode === 'interactive' || winMode === 'stage-overlay',
      `${dirName}: window.mode must be "panel", "interactive", or "stage-overlay"`,
    );
    if (winMode === 'interactive') {
      assert(manifest.apiVersion >= 3, `${dirName}: window.mode="interactive" requires apiVersion: 3`);
    }
    if (winMode === 'stage-overlay') {
      assert(manifest.apiVersion >= 3, `${dirName}: window.mode="stage-overlay" requires apiVersion: 3`);
      assert(
        Array.isArray(manifest.permissions) && manifest.permissions.includes('pet.stage'),
        `${dirName}: window.mode="stage-overlay" requires "pet.stage" permission`,
      );
    }
    assert(manifest.id === dirName, `${dirName}: manifest.id must match folder name`);
    assert(/^[a-z0-9][a-z0-9-]{2,48}$/.test(manifest.id), `${dirName}: invalid skill id`);
    assert(/^KCS-[A-Z0-9-]{3,32}$/.test(manifest.code), `${dirName}: invalid skill code "${manifest.code}"`);
    assert(/^\d+\.\d+\.\d+$/.test(manifest.version), `${dirName}: invalid semver "${manifest.version}"`);
    assert(/^\d+\.\d+\.\d+$/.test(manifest.minClientVersion), `${dirName}: invalid minClientVersion`);
    assert(!seenIds.has(manifest.id), `Duplicate skill id: ${manifest.id}`);
    assert(!seenCodes.has(manifest.code), `Duplicate skill code: ${manifest.code}`);
    seenIds.add(manifest.id);
    seenCodes.add(manifest.code);

    assert(Array.isArray(manifest.permissions), `${dirName}: permissions must be an array`);
    for (const perm of manifest.permissions) {
      assert(ALLOWED_PERMISSIONS.has(perm), `${dirName}: unknown permission "${perm}"`);
      if (API_V2_ONLY_PERMISSIONS.has(perm)) {
        assert(
          manifest.apiVersion >= 2,
          `${dirName}: permission "${perm}" requires apiVersion >= 2`,
        );
      }
      if (API_V3_ONLY_PERMISSIONS.has(perm)) {
        assert(
          manifest.apiVersion >= 3,
          `${dirName}: permission "${perm}" requires apiVersion: 3`,
        );
      }
    }

    const iconSvg = fs.readFileSync(iconPath, 'utf8').trim();
    assert(iconSvg.startsWith('<svg') && iconSvg.endsWith('</svg>'), `${dirName}: icon.svg must be valid inline SVG`);
    assert(
      !/<script\b/i.test(iconSvg) &&
        !/<foreignObject\b/i.test(iconSvg) &&
        !/\bon[a-z]+\s*=/i.test(iconSvg) &&
        !/(?:href|src)\s*=\s*["']https?:/i.test(iconSvg) &&
        !/url\(\s*["']?https?:/i.test(iconSvg),
      `${dirName}: unsafe element/attribute in icon.svg`,
    );

    const html = fs.readFileSync(htmlPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');

    auditText(`${dirName}/index.html`, html);
    auditText(`${dirName}/style.css`, css);
    auditText(`${dirName}/skill.js`, js);

    const bundleHtml = buildBundleHtml(skillDir, html, css, js);
    const packObj = {
      schemaVersion: 1,
      id: manifest.id,
      code: manifest.code,
      version: manifest.version,
      apiVersion: manifest.apiVersion,
      minClientVersion: manifest.minClientVersion,
      manifest: {
        ...manifest,
        iconSvg,
      },
      bundleHtml,
    };

    const packJson = JSON.stringify(packObj, null, 2) + '\n';
    const packBytes = Buffer.byteLength(packJson, 'utf8');
    assert(packBytes <= MAX_PACK_BYTES, `${dirName}: pack size ${packBytes} exceeds limit ${MAX_PACK_BYTES}`);

    const packSha256 = sha256Hex(packJson);
    const packFile = `packs/${manifest.id}@${manifest.version}.kcskill.json`;

    if (!CHECK_ONLY) {
      pendingWrites.push({ file: path.join(DIST_DIR, packFile), content: packJson });
    }

    registrySkills.push({
      ...manifest,
      sourcePath: `skills/${manifest.id}`,
      packFile,
      packSha256,
      packBytes,
      iconSvg,
    });

    console.log(`[OK] ${manifest.code} (${manifest.id}@${manifest.version}) -> ${packBytes} B sha256=${packSha256.slice(0, 12)}...`);
  }

  const registry = {
    schemaVersion: 1,
    repoUrl: 'https://github.com/qianyiai/KuroCat-Skills',
    cnbMirrorUrl: 'https://cnb.cool/kurocat/KuroCat-Skills',
    skills: registrySkills,
  };
  const registryJson = JSON.stringify(registry, null, 2) + '\n';

  if (!CHECK_ONLY) {
    fs.rmSync(PACKS_DIR, { recursive: true, force: true });
    fs.mkdirSync(PACKS_DIR, { recursive: true });
    for (const item of pendingWrites) {
      fs.writeFileSync(item.file, item.content, 'utf8');
    }
    fs.writeFileSync(path.join(DIST_DIR, 'registry.json'), registryJson, 'utf8');
  }
  console.log(`[DONE] Built ${registrySkills.length} skill(s) successfully.`);
}

main();
