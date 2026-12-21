#!/usr/bin/env node
/**
 * KuroCat Skills API v3.1 Local Dev Sandbox
 * Zero external dependencies — pure Node.js HTTP server.
 *
 * Features:
 * 1. Dual-Pane Host / Guest Co-op Simulator (`visit.coop`) with exact visit-relay-rs
 *    4KB / 20Hz / Stranger Free-Text Guard enforcement, latency slider, disconnect sim,
 *    real mock `avatarDataUrl`/`pawDataUrl`, `friendState` lifecycle (`requestFriend` /
 *    `acceptFriend` / `declineFriend`), `getPresets`/`sendBubble`, peer pose (`setPeerPose` /
 *    `playPeerMotion` / `clearPeerPose` + 560ms watchdog), and live JSON packet inspector.
 * 2. Interactive Virtual Desktop Stage (`pet.stage`, `pet.pose`, `pet.overlay`, `pet.events`)
 *    supporting `window.mode="interactive"` and transparent `window.mode="stage-overlay"`
 *    (`setOverlayBounds`, `setClickThrough`), plus rope-physics/rod/`style:'custom'` cursor props.
 * 3. Real Browser Keyboard Rhythm Engine (`pet.rhythm`: 4K `dfjk` / `arrows`, 6K `sdfjkl`)
 *    wired to live keydown/keyup events with repeat-dedup, privacy mute, and lane HUD.
 *
 * Usage:
 *   npm run dev
 *   npm run dev -- dual-gomoku
 *   npm run dev -- daily-typing-report --port=4177
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SKILLS_DIR = path.join(ROOT, 'skills');

const args = process.argv.slice(2);
const SMOKE_MODE = args.includes('--smoke');
const portArg = args.find((a) => a.startsWith('--port='));
const PORT = portArg ? Number(portArg.slice('--port='.length)) || 4177 : 4177;
const INITIAL_SKILL = args.find((a) => !a.startsWith('--')) || '';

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

function auditText(label, text) {
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(text)) {
      throw new Error(`Security audit failed in ${label}: forbidden pattern "${rule.name}"`);
    }
  }
}

function listLocalSkills() {
  if (!fs.existsSync(SKILLS_DIR)) return [];
  const entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  const out = [];
  for (const entry of entries) {
    const manifestPath = path.join(SKILLS_DIR, entry.name, 'manifest.json');
    if (!fs.existsSync(manifestPath)) continue;
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      out.push({
        id: m.id || entry.name,
        code: m.code || '',
        version: m.version || '1.0.0',
        apiVersion: m.apiVersion || 1,
        name: m.name?.['zh-CN'] || m.name?.['en-US'] || entry.name,
        permissions: Array.isArray(m.permissions) ? m.permissions : [],
        windowMode: m.window?.mode || 'panel',
      });
    } catch {
      // ignore invalid manifest during editing
    }
  }
  out.sort((a, b) => (b.apiVersion - a.apiVersion) || a.id.localeCompare(b.id));
  return out;
}

function buildSkillBundle(skillId) {
  const cleanId = skillId.replace(/[^a-z0-9-]/gi, '');
  const dir = path.join(SKILLS_DIR, cleanId);
  if (!fs.existsSync(dir)) {
    throw new Error(`Skill directory not found: skills/${cleanId}`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8');
  const js = fs.readFileSync(path.join(dir, 'skill.js'), 'utf8');

  auditText(`${cleanId}/index.html`, html);
  auditText(`${cleanId}/style.css`, css);
  auditText(`${cleanId}/skill.js`, js);

  let bundle = html.replace(
    /<link\s+rel=["']stylesheet["']\s+href=["'](\.\/[^"']+)["']\s*\/?>/gi,
    (_m, href) => {
      if (href === './style.css') return `<style>\n${css}\n</style>`;
      const extra = fs.readFileSync(path.resolve(dir, href), 'utf8');
      auditText(`${cleanId}/${href}`, extra);
      return `<style>\n${extra}\n</style>`;
    },
  );
  bundle = bundle.replace(
    /<script\s+src=["'](\.\/[^"']+)["']\s*><\/script>/gi,
    (_m, src) => {
      if (src === './skill.js') return `<script>\n${js}\n</script>`;
      const extra = fs.readFileSync(path.resolve(dir, src), 'utf8');
      auditText(`${cleanId}/${src}`, extra);
      return `<script>\n${extra}\n</script>`;
    },
  );
  return { manifest, bundleHtml: bundle };
}

function renderWorkbenchHtml() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>KuroCat Skills API v3.1 · 本地双开与桌面舞台模拟器</title>
<style>
  :root { color-scheme: dark; --bg: #0f111a; --card: #171a26; --border: rgba(167,139,250,0.22); --accent: #a78bfa; --ok: #34d399; --err: #fb7185; --warn: #fbbf24; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; background: var(--bg); color: #ede9fe; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
  header { display: flex; align-items: center; gap: 8px; padding: 9px 14px; background: #141724; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
  .logo { font-weight: 800; font-size: 14px; color: #ddd6fe; display: flex; align-items: center; gap: 6px; }
  .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(167,139,250,0.2); border: 1px solid rgba(167,139,250,0.45); color: #ddd6fe; }
  .badge.ok { background: rgba(52,211,153,0.18); border-color: rgba(52,211,153,0.5); color: #a7f3d0; }
  .badge.warn { background: rgba(251,191,36,0.18); border-color: rgba(251,191,36,0.5); color: #fde68a; }
  select, button { background: #1e2235; color: #f3f0ff; border: 1px solid var(--border); border-radius: 8px; padding: 5px 10px; font-size: 12px; cursor: pointer; }
  button:hover { border-color: var(--accent); background: #262b42; }
  button.primary { background: rgba(167,139,250,0.22); border-color: rgba(167,139,250,0.6); font-weight: 600; }
  button.active { background: rgba(52,211,153,0.2); border-color: rgba(52,211,153,0.6); color: #a7f3d0; }
  button.danger { background: rgba(244,63,94,0.18); border-color: rgba(244,63,94,0.55); color: #fecdd3; }
  .spacer { flex: 1; }
  main { flex: 1; display: grid; grid-template-columns: 1fr 350px; min-height: 0; }
  .workspace { display: flex; flex-direction: column; min-height: 0; padding: 12px; gap: 10px; overflow: hidden; }
  .panes { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; min-height: 0; }
  .pane { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; min-height: 0; position: relative; }
  .pane-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 12px; font-size: 12px; background: rgba(255,255,255,0.03); border-bottom: 1px solid rgba(255,255,255,0.07); }
  .pane-meta { display: flex; align-items: center; gap: 6px; }
  .pane-bubble { position: absolute; top: 40px; right: 12px; z-index: 6; max-width: 240px; padding: 6px 10px; border-radius: 12px; background: rgba(22, 24, 38, 0.94); border: 1px solid rgba(167,139,250,0.55); color: #f5f3ff; font-size: 12px; box-shadow: 0 6px 18px rgba(0,0,0,0.45); display: none; pointer-events: none; }
  .pane iframe { flex: 1; width: 100%; border: 0; background: #16141d; }
  .stage-wrap { flex: 1; display: none; flex-direction: column; gap: 10px; min-height: 0; }
  .stage-wrap.visible { display: flex; }
  .panes.hidden { display: none; }
  .stage-canvas-box { position: relative; flex: 1; background: radial-gradient(circle at 30% 25%, #1e2438, #0e1019); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }
  #virtual-desktop { width: 100%; height: 100%; display: block; cursor: crosshair; }
  .stage-overlay-frame { position: absolute; border: 1px dashed rgba(167,139,250,0.6); border-radius: 12px; background: transparent; z-index: 4; transition: box-shadow 0.15s ease; }
  .stage-overlay-frame.click-through { pointer-events: none; border-color: rgba(52,211,153,0.65); }
  .stage-overlay-esc { position: absolute; top: 10px; right: 12px; z-index: 8; display: none; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: rgba(15, 17, 26, 0.85); border: 1px solid rgba(251, 113, 133, 0.55); color: #ffe4e6; font-size: 11px; font-weight: 600; cursor: pointer; backdrop-filter: blur(8px); }
  .stage-overlay-esc.visible { display: inline-flex; }
  .stage-toolbar { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; padding: 8px 10px; background: var(--card); border: 1px solid var(--border); border-radius: 10px; font-size: 12px; }
  .rhythm-hud { display: none; align-items: center; gap: 6px; padding: 6px 10px; background: rgba(167,139,250,0.1); border: 1px solid rgba(167,139,250,0.35); border-radius: 10px; font-size: 12px; }
  .rhythm-hud.visible { display: flex; }
  .rhythm-key { min-width: 28px; height: 24px; padding: 0 7px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(15,17,26,0.7); display: inline-flex; align-items: center; justify-content: center; font-family: ui-monospace, Consolas, monospace; font-weight: 700; font-size: 11px; color: #cbd5e1; transition: transform 0.06s, background 0.06s; }
  .rhythm-key.down { background: #a78bfa; border-color: #ede9fe; color: #0f111a; transform: translateY(1px) scale(0.96); }
  .inspector { border-left: 1px solid var(--border); background: #121521; display: flex; flex-direction: column; min-height: 0; }
  .insp-head { padding: 10px 12px; font-size: 12px; font-weight: 700; border-bottom: 1px solid rgba(255,255,255,0.07); display: flex; justify-content: space-between; align-items: center; }
  .insp-log { flex: 1; overflow-y: auto; padding: 8px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 11px; display: flex; flex-direction: column; gap: 6px; }
  .log-item { padding: 6px 8px; border-radius: 8px; background: rgba(255,255,255,0.03); border-left: 3px solid var(--accent); word-break: break-all; }
  .log-item.err { border-left-color: var(--err); background: rgba(244,63,94,0.1); }
  .log-item.ok { border-left-color: var(--ok); }
  .log-item.warn { border-left-color: var(--warn); }
  .log-meta { opacity: 0.68; font-size: 10px; margin-bottom: 3px; }
  .audit-err { padding: 14px; margin: 12px; border-radius: 10px; background: rgba(244,63,94,0.16); border: 1px solid var(--err); color: #ffe4e6; font-size: 13px; display: none; }
</style>
</head>
<body>
<header>
  <span class="logo">🐾 KuroCat Skills Dev Sandbox <span class="badge">API v3.1</span></span>
  <select id="skill-select"></select>
  <button id="btn-mode-coop" class="primary">🤝 双开联机模拟</button>
  <button id="btn-mode-stage">🎮 虚拟桌面舞台</button>
  <button id="btn-reload">🔄 热重载</button>
  <span class="spacer"></span>
  <label style="font-size:12px;display:flex;align-items:center;gap:5px;">
    延迟:
    <select id="latency-select">
      <option value="0">0 ms</option>
      <option value="80" selected>80 ms</option>
      <option value="250">250 ms</option>
    </select>
  </label>
  <button id="btn-stranger-toggle">🛡️ 陌生人模式 (严格校验)</button>
  <button id="btn-disconnect" class="danger">⚡ 模拟断线</button>
</header>
<div id="audit-err" class="audit-err"></div>
<main>
  <section class="workspace">
    <div id="rhythm-hud" class="rhythm-hud">
      <span id="rhythm-label" class="badge ok">🎹 Rhythm 4K (dfjk)</span>
      <div id="rhythm-keys" style="display:flex;gap:5px;"></div>
      <span style="opacity:0.7;font-size:11px;margin-left:auto;">直接按键盘对应键位测试（失焦/焦点内均可）</span>
    </div>
    <div id="coop-panes" class="panes">
      <div class="pane">
        <div class="pane-head">
          <span>🐱 房主端 · Host (小黑猫 · DEV-HOST)</span>
          <span class="pane-meta">
            <span id="host-friend" class="badge">friend: none</span>
            <span id="host-status" class="badge ok">已连入</span>
          </span>
        </div>
        <div id="host-bubble" class="pane-bubble"></div>
        <iframe id="frame-host" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>
      </div>
      <div class="pane">
        <div class="pane-head">
          <span>🍊 访客端 · Guest (橘猫 · DEV-GUEST)</span>
          <span class="pane-meta">
            <span id="guest-friend" class="badge">friend: none</span>
            <span id="guest-status" class="badge ok">已连入</span>
          </span>
        </div>
        <div id="guest-bubble" class="pane-bubble"></div>
        <iframe id="frame-guest" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>
      </div>
    </div>
    <div id="stage-wrap" class="stage-wrap">
      <div id="stage-canvas-box" class="stage-canvas-box">
        <canvas id="virtual-desktop" width="960" height="540"></canvas>
        <iframe id="frame-stage-runner" sandbox="allow-scripts" referrerpolicy="no-referrer" allowtransparency="true" style="width:1px;height:1px;opacity:0;position:fixed;left:-9999px;"></iframe>
        <button id="stage-overlay-esc" class="stage-overlay-esc" title="模拟 stage-overlay 右上角不可伪造 Esc 退出胶囊">Esc 退出舞台</button>
      </div>
      <div class="stage-toolbar">
        <span id="stage-readout" class="badge">Stage: idle</span>
        <span id="overlay-readout" class="badge">Mode: panel</span>
        <button id="sim-key-l">⌨️ 左手敲键 (keyPulse)</button>
        <button id="sim-key-r">⌨️ 右手敲键 (keyPulse)</button>
        <button id="sim-pet-head">🤚 摸头 (interact)</button>
        <button id="sim-pet-treat">🐟 喂零食 (interact)</button>
        <button id="sim-privacy" class="danger">🔒 切换密码框隐私</button>
        <button id="sim-esc" class="danger">Esc 强制释放</button>
      </div>
    </div>
  </section>
  <aside class="inspector">
    <div class="insp-head">
      <span>📡 协议与 API v3.1 抓包监控</span>
      <button id="btn-clear-log" style="padding:3px 7px;font-size:11px;">清空</button>
    </div>
    <div id="insp-log" class="insp-log"></div>
  </aside>
</main>
<script>
(function () {
  const INITIAL_SKILL = ${JSON.stringify(INITIAL_SKILL)};
  const STRICT_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';";

  const VISIT_STRANGER_PRESETS = [
    { id: 'hi', emoji: '👋', shortLabel: '打招呼', text: '👋 哈喽！来一起陪坐摸鱼~' },
    { id: 'focus', emoji: '📚', shortLabel: '一起冲', text: '📚 一起认真工作学习冲呀！' },
    { id: 'cute', emoji: '✨', shortLabel: '夸可爱', text: '✨ 你的小宠物太可爱啦！' },
    { id: 'coffee', emoji: '☕', shortLabel: '喝口水', text: '☕ 休息一下喝口水吧~' },
    { id: 'piano', emoji: '🎹', shortLabel: '约弹琴', text: '🎹 要不要一起弹首 4K 钢琴？' },
    { id: 'bye', emoji: '👋', shortLabel: '先撤啦', text: '👋 今天很开心，先撤啦~' },
  ];

  const ALLOWED_OVERLAY_STYLES = new Set(['laser', 'feather', 'butterfly', 'yarn', 'fish', 'custom']);
  const ALLOWED_VFX_KINDS = new Set(['spark', 'sweat', 'exclamation', 'question', 'dust', 'bonk', 'heart', 'star']);
  const ALLOWED_MOTION_PRESETS = new Set(['watch', 'stalk', 'creep', 'pounce', 'chase', 'skid', 'bonk', 'catch', 'celebrate', 'idle']);
  const ALLOWED_PET_REACTIONS = new Set(['happy', 'cheer', 'wave', 'curious', 'doze', 'yawn', 'stretch', 'groom', 'knead', 'slow_blink', 'chin_scratch', 'tail_pat', 'purr', 'wake']);
  const ALLOWED_PET_SFX = new Set(['chime', 'notice', 'alert', 'sneeze', 'meow', 'purr', 'land', 'click']);
  const MAX_CUSTOM_PROP_DATAURL_LEN = 96000;

  const RHYTHM_LAYOUT_CODES = {
    dfjk: { codes: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], labels: ['D', 'F', 'J', 'K'] },
    arrows: { codes: ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'], labels: ['←', '↓', '↑', '→'] },
    sdfjkl: { codes: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], labels: ['S', 'D', 'F', 'J', 'K', 'L'] },
  };

  const skillSelect = document.getElementById('skill-select');
  const btnModeCoop = document.getElementById('btn-mode-coop');
  const btnModeStage = document.getElementById('btn-mode-stage');
  const btnReload = document.getElementById('btn-reload');
  const latencySelect = document.getElementById('latency-select');
  const btnStranger = document.getElementById('btn-stranger-toggle');
  const btnDisconnect = document.getElementById('btn-disconnect');
  const auditErr = document.getElementById('audit-err');
  const coopPanes = document.getElementById('coop-panes');
  const stageWrap = document.getElementById('stage-wrap');
  const stageCanvasBox = document.getElementById('stage-canvas-box');
  const frameHost = document.getElementById('frame-host');
  const frameGuest = document.getElementById('frame-guest');
  const frameStageRunner = document.getElementById('frame-stage-runner');
  const stageOverlayEsc = document.getElementById('stage-overlay-esc');
  const inspLog = document.getElementById('insp-log');
  const stageCanvas = document.getElementById('virtual-desktop');
  const stageCtx = stageCanvas.getContext('2d');
  const stageReadout = document.getElementById('stage-readout');
  const overlayReadout = document.getElementById('overlay-readout');
  const rhythmHud = document.getElementById('rhythm-hud');
  const rhythmLabel = document.getElementById('rhythm-label');
  const rhythmKeysEl = document.getElementById('rhythm-keys');
  const hostFriendEl = document.getElementById('host-friend');
  const guestFriendEl = document.getElementById('guest-friend');
  const hostBubbleEl = document.getElementById('host-bubble');
  const guestBubbleEl = document.getElementById('guest-bubble');

  let viewMode = 'coop';
  let freeChatUnlocked = false;
  let roomConnected = true;
  let privacyActive = false;
  let currentSkill = null;
  let currentPermissions = new Set();
  const nonces = { host: '', guest: '', stage: '' };
  const storages = { host: {}, guest: {}, stage: {} };
  const reminders = { host: [], guest: [], stage: [] };
  const rateState = { host: { tokens: 40, ts: performance.now() }, guest: { tokens: 40, ts: performance.now() } };
  const lastBubbleAt = { host: 0, guest: 0, stage: 0 };
  const bubbleTimers = { host: 0, guest: 0 };
  const friendStateByRole = { host: 'none', guest: 'none' };

  // Rhythm global simulation state (shared across active panes/stage)
  const rhythmState = {
    activeRole: null,
    lanes: 4,
    layout: 'dfjk',
    codes: [],
    labels: [],
    downLanes: new Set(),
  };

  // Virtual desktop stage state
  const vStage = {
    acquired: false,
    windowMode: 'panel',
    clickThrough: false,
    overlayBounds: { x: 220, y: 90, width: 520, height: 360 },
    cursorX: 480,
    cursorY: 270,
    winX: 380,
    winY: 220,
    winW: 160,
    winH: 160,
    facing: 1,
    gazeX: 0,
    gazeY: 0,
    preset: 'idle',
    pose: {},
    poseTimer: 0,
    peerActive: false,
    peerFacing: -1,
    peerPreset: 'idle',
    peerPose: {},
    peerPoseTimer: 0,
    prop: null,
    ropeX: 480,
    ropeY: 310,
    ropeVx: 0,
    ropeVy: 0,
    particles: [],
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function finiteOr(raw, fb) { return typeof raw === 'number' && Number.isFinite(raw) ? raw : fb; }

  // Cached mock avatarDataUrl & pawDataUrl for 2D/3D skins
  const mockSpriteCache = {};
  function getMockAvatarAndPaw(breed) {
    if (mockSpriteCache[breed]) return mockSpriteCache[breed];
    const fur = breed === 'black' ? '#1c1d26' : '#f59e0b';
    const ear = breed === 'black' ? '#f472b6' : '#fde68a';
    const eye = breed === 'black' ? '#fde047' : '#22c55e';

    const ac = document.createElement('canvas');
    ac.width = 128; ac.height = 128;
    const ag = ac.getContext('2d');
    ag.fillStyle = fur;
    ag.beginPath(); ag.moveTo(26, 56); ag.lineTo(18, 16); ag.lineTo(56, 36); ag.closePath(); ag.fill();
    ag.beginPath(); ag.moveTo(102, 56); ag.lineTo(110, 16); ag.lineTo(72, 36); ag.closePath(); ag.fill();
    ag.fillStyle = ear;
    ag.beginPath(); ag.moveTo(31, 50); ag.lineTo(25, 26); ag.lineTo(48, 39); ag.closePath(); ag.fill();
    ag.beginPath(); ag.moveTo(97, 50); ag.lineTo(103, 26); ag.lineTo(80, 39); ag.closePath(); ag.fill();
    ag.fillStyle = fur;
    ag.beginPath(); ag.arc(64, 70, 44, 0, Math.PI * 2); ag.fill();
    ag.fillStyle = eye;
    ag.beginPath(); ag.arc(48, 66, 7, 0, Math.PI * 2); ag.arc(80, 66, 7, 0, Math.PI * 2); ag.fill();
    ag.fillStyle = '#0f111a';
    ag.beginPath(); ag.arc(48, 66, 3, 0, Math.PI * 2); ag.arc(80, 66, 3, 0, Math.PI * 2); ag.fill();
    ag.fillStyle = '#fb7185';
    ag.beginPath(); ag.arc(64, 78, 3.5, 0, Math.PI * 2); ag.fill();

    const pc = document.createElement('canvas');
    pc.width = 96; pc.height = 144;
    const pg = pc.getContext('2d');
    pg.fillStyle = fur;
    pg.beginPath(); pg.roundRect(22, 8, 52, 118, 26); pg.fill();
    pg.fillStyle = '#fda4af';
    pg.beginPath(); pg.ellipse(48, 100, 13, 10, 0, 0, Math.PI * 2); pg.fill();
    pg.beginPath(); pg.arc(34, 82, 5, 0, Math.PI * 2); pg.arc(48, 76, 5, 0, Math.PI * 2); pg.arc(62, 82, 5, 0, Math.PI * 2); pg.fill();

    mockSpriteCache[breed] = {
      avatarDataUrl: ac.toDataURL('image/png'),
      pawDataUrl: pc.toDataURL('image/png'),
    };
    return mockSpriteCache[breed];
  }

  function logLine(kind, title, detail) {
    const el = document.createElement('div');
    el.className = 'log-item ' + kind;
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    el.innerHTML = '<div class="log-meta">[' + ts + '] ' + title + '</div><div>' +
      String(detail || '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])) + '</div>';
    inspLog.prepend(el);
    while (inspLog.children.length > 160) inspLog.lastChild.remove();
  }

  function isSafeStrangerToken(raw) {
    const s = String(raw || '').trim();
    if (!s) return true;
    if (s.length > 32) return false;
    if (s.includes('://') || s.includes('http') || s.includes('www.') || s.includes('@')) return false;
    let digits = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      const ok = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || '_-:.'.includes(s[i]);
      if (c >= 48 && c <= 57) digits++;
      if (!ok) return false;
    }
    return digits < 6;
  }

  function hasStrangerFreeText(val, depth = 0) {
    if (depth > 8) return true;
    if (typeof val === 'string') return !isSafeStrangerToken(val);
    if (Array.isArray(val)) return val.length > 256 || val.some((x) => hasStrangerFreeText(x, depth + 1));
    if (val && typeof val === 'object') {
      const entries = Object.entries(val);
      if (entries.length > 64) return true;
      return entries.some(([k, v]) => !isSafeStrangerToken(k) || hasStrangerFreeText(v, depth + 1));
    }
    return false;
  }

  function sanitizeCustomPropDataUrl(raw) {
    if (typeof raw !== 'string') throw new Error('custom 光标挂件需要 imageDataUrl');
    const s = raw.trim();
    if (!s || s.length > MAX_CUSTOM_PROP_DATAURL_LEN) {
      throw new Error('custom 光标挂件 imageDataUrl 超过 64KB 限制');
    }
    const lower = s.toLowerCase();
    const isPng = lower.startsWith('data:image/png;base64,');
    const isWebp = lower.startsWith('data:image/webp;base64,');
    const isSvg = lower.startsWith('data:image/svg+xml');
    if (!isPng && !isWebp && !isSvg) {
      throw new Error('custom 光标挂件仅支持 PNG / WebP / SVG data URL');
    }
    if (isSvg) {
      let decoded = s;
      const commaIdx = s.indexOf(',');
      if (commaIdx > 0) {
        const body = s.slice(commaIdx + 1);
        try {
          decoded = lower.slice(0, commaIdx).includes(';base64') ? atob(body) : decodeURIComponent(body);
        } catch {
          throw new Error('custom SVG 编码无效');
        }
      }
      if (
        /<script\\b/i.test(decoded) ||
        /<foreignObject\\b/i.test(decoded) ||
        /\\bon[a-z]+\\s*=/i.test(decoded) ||
        /(?:href|src)\\s*=\\s*["']\\s*(?:https?:|javascript:)/i.test(decoded) ||
        /url\\(\\s*["']?\\s*https?:/i.test(decoded)
      ) {
        throw new Error('custom SVG 包含不安全元素或外链');
      }
    }
    return s;
  }

  function consumeToken(role) {
    const st = rateState[role];
    if (!st) return true;
    const now = performance.now();
    st.tokens = Math.min(40, st.tokens + ((now - st.ts) / 1000) * 20);
    st.ts = now;
    if (st.tokens < 1) return false;
    st.tokens -= 1;
    return true;
  }

  function makeNonce() {
    return Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function buildSdkScript(nonce) {
    return '<script>(function(){var NONCE=' + JSON.stringify(nonce) + ';var nextId=1,pending={},listeners={};' +
      'function callHost(m,p){return new Promise(function(res,rej){var id=nextId++;pending[id]={resolve:res,reject:rej};window.parent.postMessage({__kuroSkill:true,nonce:NONCE,reqId:id,method:m,params:p||{}},"*");});}' +
      'function addListener(ev,fn){if(typeof fn!=="function")return function(){};if(!listeners[ev])listeners[ev]=[];listeners[ev].push(fn);return function(){var a=listeners[ev];if(!a)return;var i=a.indexOf(fn);if(i>=0)a.splice(i,1);};}' +
      'window.addEventListener("message",function(e){var m=e.data;if(!m||!m.__kuroSkillHost||m.nonce!==NONCE)return;if(m.type==="response"){var en=pending[m.reqId];if(!en)return;delete pending[m.reqId];if(m.ok)en.resolve(m.result);else en.reject(new Error(m.error||"Error"));}else if(m.type==="event"){var l=listeners[m.event];if(Array.isArray(l))l.forEach(function(fn){try{fn(m.payload);}catch(_){}});}});' +
      'var RK={KeyS:1,KeyD:1,KeyF:1,KeyJ:1,KeyK:1,KeyL:1,ArrowLeft:1,ArrowDown:1,ArrowUp:1,ArrowRight:1};' +
      'window.addEventListener("keydown",function(e){if(RK[e.code])window.parent.postMessage({__kuroDevKey:true,nonce:NONCE,code:e.code,down:true},"*");});' +
      'window.addEventListener("keyup",function(e){if(RK[e.code])window.parent.postMessage({__kuroDevKey:true,nonce:NONCE,code:e.code,down:false},"*");});' +
      'window.KuroSkill=Object.freeze({apiVersion:3,ready:function(){return callHost("ready");},on:addListener,' +
      'activity:Object.freeze({getDay:function(d){return callHost("activity.getDay",{date:d||null});},getHistory:function(days){return callHost("activity.getHistory",{days:days||90});},getLiveState:function(){return callHost("activity.getLiveState");},clockOut:function(){return callHost("activity.clockOut");},clearClockOut:function(){return callHost("activity.clearClockOut");},getWorkdayConfig:function(){return callHost("activity.getWorkdayConfig");},setWorkdayConfig:function(c){return callHost("activity.setWorkdayConfig",{config:c});}}),' +
      'pet:Object.freeze({getMeta:function(){return callHost("pet.getMeta");},getMemory:function(){return callHost("pet.getMemory");},captureSnapshot:function(o){return callHost("pet.captureSnapshot",o||{});},react:function(a,o){return callHost("pet.react",Object.assign({action:a},o||{}));},playSfx:function(s){return callHost("pet.playSfx",{sound:s});},setLookAt:function(nx,ny){return callHost("pet.setLookAt",{nx:nx,ny:ny});},setFacing:function(dir){return callHost("pet.setFacing",{dir:dir});},setPose:function(ch){return callHost("pet.setPose",{channels:ch||{}});},playMotion:function(p,o){return callHost("pet.playMotion",Object.assign({preset:p},o||{}));},clearPose:function(){return callHost("pet.clearPose");},on:addListener}),' +
      'stage:Object.freeze({acquire:function(o){return callHost("stage.acquire",o||{});},release:function(){return callHost("stage.release");},getScreenState:function(){return callHost("stage.getScreenState");},moveTo:function(x,y){return callHost("stage.moveTo",{x:x,y:y});},setOverlayBounds:function(b){return callHost("stage.setOverlayBounds",b||{});},setClickThrough:function(ig){return callHost("stage.setClickThrough",{ignore:Boolean(ig)});}}),' +
      'overlay:Object.freeze({setCursorProp:function(o){return callHost("overlay.setCursorProp",o||{});},clearCursorProp:function(){return callHost("overlay.clearCursorProp");},spawnVfx:function(o){return callHost("overlay.spawnVfx",o||{});}}),' +
      'rhythm:Object.freeze({start:function(o){return callHost("rhythm.start",o||{});},stop:function(){return callHost("rhythm.stop");},onLane:function(fn){return addListener("rhythm:lane",fn);}}),' +
      'visit:Object.freeze({getRoom:function(){return callHost("visit.getRoom");},invite:function(m){return callHost("visit.invite",{meta:m||{}});},acceptInvite:function(){return callHost("visit.acceptInvite");},declineInvite:function(){return callHost("visit.declineInvite");},cancelInvite:function(){return callHost("visit.cancelInvite");},send:function(p){return callHost("visit.send",{payload:p});},exit:function(r){return callHost("visit.exit",{reason:r||"exit"});},getPresets:function(){return callHost("visit.getPresets");},sendBubble:function(o){return callHost("visit.sendBubble",o||{});},requestFriend:function(){return callHost("visit.requestFriend");},acceptFriend:function(){return callHost("visit.acceptFriend");},declineFriend:function(){return callHost("visit.declineFriend");},setPeerPose:function(ch){return callHost("visit.setPeerPose",{channels:ch||null});},playPeerMotion:function(p,o){return callHost("visit.playPeerMotion",Object.assign({preset:p},o||{}));},clearPeerPose:function(){return callHost("visit.clearPeerPose");},on:function(ev,fn){return addListener("visit:"+ev,fn);}}),' +
      'system:Object.freeze({getStatus:function(){return callHost("system.getStatus");}}),' +
      'reminder:Object.freeze({set:function(r){return callHost("reminder.set",{rule:r});},list:function(){return callHost("reminder.list");},remove:function(id){return callHost("reminder.remove",{ruleId:id});},clear:function(){return callHost("reminder.clear");}}),' +
      'storage:Object.freeze({get:function(k){return callHost("storage.get",{key:k});},set:function(k,v){return callHost("storage.set",{key:k,value:v});},remove:function(k){return callHost("storage.remove",{key:k});},listKeys:function(){return callHost("storage.listKeys");}}),' +
      'file:Object.freeze({pickText:function(o){return callHost("file.pickText",o||{});},saveText:function(o){return callHost("file.saveText",o||{});}}),' +
      'image:Object.freeze({savePng:function(d,f){return callHost("image.savePng",{dataUrl:d,filename:f});},copyPng:function(d){return callHost("image.copyPng",{dataUrl:d});}}),' +
      'dock:Object.freeze({supportsCountdown:true,supportsProgress:true,supportsQuickAction:true,supportsLiveRate:true,set:function(o){return callHost("dock.set",o||{});},clear:function(){return callHost("dock.clear");}}),' +
      'bubble:Object.freeze({show:function(o){return callHost("bubble.show",o||{});},dismiss:function(){return callHost("bubble.dismiss");}}),' +
      'window:Object.freeze({openSource:function(){return callHost("window.openSource");},close:function(){return callHost("window.close");}})' +
      '});})();</scr'+'ipt>';
  }

  function injectBundle(rawHtml, nonce) {
    const prelude = '<meta http-equiv="Content-Security-Policy" content="' + STRICT_CSP + '">' + buildSdkScript(nonce);
    return /<head[^>]*>/i.test(rawHtml) ? rawHtml.replace(/<head[^>]*>/i, (m) => m + prelude) : '<!doctype html><html><head>' + prelude + '</head><body>' + rawHtml + '</body></html>';
  }

  function postTo(role, payload) {
    const frame = role === 'host' ? frameHost : role === 'guest' ? frameGuest : frameStageRunner;
    if (!frame.contentWindow || !nonces[role]) return;
    frame.contentWindow.postMessage({ __kuroSkillHost: true, nonce: nonces[role], ...payload }, '*');
  }

  function syncFriendBadges() {
    hostFriendEl.textContent = 'friend: ' + friendStateByRole.host;
    guestFriendEl.textContent = 'friend: ' + friendStateByRole.guest;
    hostFriendEl.className = 'badge' + (friendStateByRole.host === 'friends' ? ' ok' : friendStateByRole.host === 'received' ? ' warn' : '');
    guestFriendEl.className = 'badge' + (friendStateByRole.guest === 'friends' ? ' ok' : friendStateByRole.guest === 'received' ? ' warn' : '');
    btnStranger.textContent = freeChatUnlocked ? '💬 好友模式 (允许文字)' : '🛡️ 陌生人模式 (严格校验)';
    btnStranger.classList.toggle('active', freeChatUnlocked);
  }

  function broadcastRoomChanged() {
    syncFriendBadges();
    if (nonces.host) postTo('host', { type: 'event', event: 'visit:roomChanged', payload: getRoom('host') });
    if (nonces.guest) postTo('guest', { type: 'event', event: 'visit:roomChanged', payload: getRoom('guest') });
    if (nonces.stage && currentPermissions.has('visit.coop')) {
      postTo('stage', { type: 'event', event: 'visit:roomChanged', payload: getRoom('host') });
    }
  }

  function showPaneBubble(role, text) {
    const el = role === 'guest' ? guestBubbleEl : hostBubbleEl;
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    clearTimeout(bubbleTimers[role]);
    bubbleTimers[role] = setTimeout(() => { el.style.display = 'none'; }, 4200);
  }

  function getRoom(role) {
    if (!roomConnected) return null;
    const effectiveRole = role === 'guest' ? 'guest' : 'host';
    const hostSprites = getMockAvatarAndPaw('black');
    const guestSprites = getMockAvatarAndPaw('orange-tabby');
    const hostProfile = { uid: 'DEV-HOST', nick: '小黑猫 (Host)', breed: 'black', ...hostSprites };
    const guestProfile = { uid: 'DEV-GUEST', nick: '橘猫 (Guest)', breed: 'orange-tabby', ...guestSprites };
    return {
      roomId: 'sim-room-01',
      role: effectiveRole,
      self: effectiveRole === 'host' ? hostProfile : guestProfile,
      peer: effectiveRole === 'host' ? guestProfile : hostProfile,
      freeChatUnlocked,
      anonymous: !freeChatUnlocked,
      friendState: friendStateByRole[effectiveRole],
      loopback: true,
    };
  }

  function deliverRelay(fromRole, eventName, packet) {
    const toRole = fromRole === 'host' ? 'guest' : 'host';
    const latency = Number(latencySelect.value || 0);
    const bytes = new TextEncoder().encode(JSON.stringify(packet)).length;
    logLine('ok', fromRole.toUpperCase() + ' → ' + toRole.toUpperCase() + ' · ' + eventName + ' (' + bytes + ' B)', JSON.stringify(packet));
    setTimeout(() => {
      if (!roomConnected) return;
      postTo(toRole, { type: 'event', event: 'visit:' + eventName, payload: packet });
    }, latency);
  }

  function makeMockCatSnapshot(breed) {
    const c = document.createElement('canvas');
    c.width = 480; c.height = 360;
    const g = c.getContext('2d');
    g.fillStyle = breed === 'black' ? '#1c1828' : '#2a1d14';
    g.fillRect(0, 0, 480, 360);
    g.fillStyle = breed === 'black' ? '#141418' : '#f59e0b';
    g.beginPath(); g.arc(240, 190, 92, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fde047';
    g.beginPath(); g.arc(208, 180, 12, 0, Math.PI * 2); g.arc(272, 180, 12, 0, Math.PI * 2); g.fill();
    return { dataUrl: c.toDataURL('image/png'), mode: '3d', breed };
  }

  function syncStageOverlayFrameStyle() {
    const isOverlay = viewMode === 'stage' && vStage.windowMode === 'stage-overlay';
    stageOverlayEsc.classList.toggle('visible', isOverlay);
    if (!isOverlay) {
      frameStageRunner.className = '';
      frameStageRunner.style.cssText = 'width:1px;height:1px;opacity:0;position:fixed;left:-9999px;';
      overlayReadout.textContent = 'Mode: ' + vStage.windowMode;
      return;
    }
    const b = vStage.overlayBounds;
    const leftPct = (b.x / stageCanvas.width) * 100;
    const topPct = (b.y / stageCanvas.height) * 100;
    const widthPct = (b.width / stageCanvas.width) * 100;
    const heightPct = (b.height / stageCanvas.height) * 100;
    frameStageRunner.className = 'stage-overlay-frame' + (vStage.clickThrough ? ' click-through' : '');
    frameStageRunner.style.cssText =
      'position:absolute;left:' + leftPct.toFixed(2) + '%;top:' + topPct.toFixed(2) +
      '%;width:' + widthPct.toFixed(2) + '%;height:' + heightPct.toFixed(2) +
      '%;opacity:1;background:transparent;';
    overlayReadout.textContent =
      'Overlay: ' + Math.round(b.width) + 'x' + Math.round(b.height) + (vStage.clickThrough ? ' (透传)' : ' (可交互)');
  }

  function renderRhythmHud() {
    if (!rhythmState.activeRole) {
      rhythmHud.classList.remove('visible');
      return;
    }
    rhythmHud.classList.add('visible');
    rhythmLabel.textContent = '🎹 Rhythm ' + rhythmState.lanes + 'K (' + rhythmState.layout + ') · ' + rhythmState.activeRole;
    rhythmKeysEl.innerHTML = '';
    rhythmState.labels.forEach((lbl, idx) => {
      const k = document.createElement('span');
      k.className = 'rhythm-key' + (rhythmState.downLanes.has(idx) ? ' down' : '');
      k.textContent = idx + ':' + lbl;
      rhythmKeysEl.appendChild(k);
    });
  }

  function handleRhythmKey(code, down) {
    if (!rhythmState.activeRole || privacyActive) return;
    const lane = rhythmState.codes.indexOf(code);
    if (lane < 0) return;
    if (down) {
      if (rhythmState.downLanes.has(lane)) return;
      rhythmState.downLanes.add(lane);
    } else {
      if (!rhythmState.downLanes.delete(lane)) return;
    }
    renderRhythmHud();
    postTo(rhythmState.activeRole, {
      type: 'event',
      event: 'rhythm:lane',
      payload: { lane, down, ts: Date.now() },
    });
  }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'Escape' && (vStage.acquired || vStage.windowMode === 'stage-overlay')) {
      triggerEscRelease();
      return;
    }
    handleRhythmKey(e.code, true);
  });
  window.addEventListener('keyup', (e) => {
    handleRhythmKey(e.code, false);
  });

  function bumpLocalPoseWatchdog() {
    clearTimeout(vStage.poseTimer);
    vStage.poseTimer = setTimeout(() => {
      vStage.preset = 'idle';
      vStage.pose = {};
    }, 520);
  }

  function bumpPeerPoseWatchdog() {
    clearTimeout(vStage.peerPoseTimer);
    vStage.peerPoseTimer = setTimeout(() => {
      vStage.peerPreset = 'idle';
      vStage.peerPose = {};
      vStage.peerActive = false;
    }, 560);
  }

  function handleCall(role, method, params) {
    const reqPerm = (p) => { if (!currentPermissions.has(p)) throw new Error('Permission denied: ' + p); };
    const isGuest = role === 'guest';
    const breed = isGuest ? 'orange-tabby' : 'black';
    const sprites = getMockAvatarAndPaw(breed);
    const meta = {
      breed,
      name: isGuest ? '橘猫' : '小黑猫',
      renderMode: '3d',
      locale: 'zh-CN',
      avatarDataUrl: sprites.avatarDataUrl,
      pawDataUrl: sprites.pawDataUrl,
    };

    switch (method) {
      case 'ready':
        return {
          apiVersion: 3,
          locale: 'zh-CN',
          mode: vStage.windowMode,
          loopbackRole: role === 'stage' ? null : role,
          skill: currentSkill ? {
            id: currentSkill.manifest.id,
            code: currentSkill.manifest.code,
            version: currentSkill.manifest.version,
            permissions: Array.from(currentPermissions),
          } : null,
          petMeta: meta,
          room: currentPermissions.has('visit.coop') ? getRoom(role) : null,
        };

      case 'pet.getMeta': reqPerm('pet.meta'); return meta;
      case 'pet.getMemory':
        reqPerm('pet.memory');
        return { daysTogether: 42, totalKeys: 128400, totalClicks: 54200, level: 7, mood: 'happy' };
      case 'pet.captureSnapshot': reqPerm('pet.snapshot'); return makeMockCatSnapshot(meta.breed);
      case 'pet.react': {
        reqPerm('pet.react');
        const action = String(params.action || '').trim().toLowerCase();
        if (!ALLOWED_PET_REACTIONS.has(action)) throw new Error('Unsupported pet reaction: ' + action);
        logLine('ok', role + ' · pet.react', action);
        return { ok: true };
      }
      case 'pet.playSfx': {
        reqPerm('pet.react');
        const sound = String(params.sound || '').trim().toLowerCase();
        if (!ALLOWED_PET_SFX.has(sound)) throw new Error('Unsupported pet sfx: ' + sound);
        logLine('ok', role + ' · pet.playSfx', sound);
        return { ok: true };
      }

      case 'activity.getDay':
        reqPerm('activity.daily_stats');
        return { date: params.date || new Date().toISOString().slice(0, 10), keys: 3240, clicks: 1180, hourlyKeys: new Array(24).fill(135) };
      case 'activity.getHistory': reqPerm('activity.daily_stats'); return [];
      case 'activity.getLiveState':
        reqPerm('activity.daily_stats');
        return { keysLast10s: 12, keysLast60s: 68, cpm: 68, activeSessionSecs: 920, idleSecs: 2 };
      case 'system.getStatus':
        reqPerm('system.status');
        return { gaming: false, tablet: false, gamepad: false, idleSecs: 2, batteryPct: 88, charging: true, hour: new Date().getHours(), minute: new Date().getMinutes(), weekday: new Date().getDay() };

      case 'reminder.set': reqPerm('pet.reminder'); reminders[role].push(params.rule || params); return { ok: true };
      case 'reminder.list': reqPerm('pet.reminder'); return reminders[role];
      case 'reminder.remove': reqPerm('pet.reminder'); reminders[role] = reminders[role].filter((r) => r.id !== params.ruleId); return { ok: true };
      case 'reminder.clear': reqPerm('pet.reminder'); reminders[role] = []; return { ok: true };

      case 'storage.get': reqPerm('storage.local'); return storages[role][params.key] ?? null;
      case 'storage.set': reqPerm('storage.local'); storages[role][params.key] = params.value; return { ok: true };
      case 'storage.remove': reqPerm('storage.local'); delete storages[role][params.key]; return { ok: true };
      case 'storage.listKeys': reqPerm('storage.local'); return Object.keys(storages[role]);

      case 'file.pickText':
        reqPerm('file.local');
        logLine('warn', role + ' · file.pickText', 'Browser sandbox mock: returning sample JSON chart');
        return { cancelled: false, name: 'sample-chart.json', content: JSON.stringify({ title: 'Demo Chart', bpm: 120, notes: [{ t: 1000, lane: 0 }, { t: 1500, lane: 1 }, { t: 2000, lane: 2 }, { t: 2500, lane: 3 }] }), bytes: 128 };
      case 'file.saveText':
        reqPerm('file.local');
        logLine('ok', role + ' · file.saveText', (params.defaultName || 'export.txt') + ' (' + String(params.content || '').length + ' chars)');
        return { cancelled: false, name: params.defaultName || 'export.txt', bytes: String(params.content || '').length };

      case 'image.savePng':
      case 'image.copyPng':
        reqPerm('image.export');
        logLine('ok', role + ' · ' + method, (params.filename || 'clipboard') + ' (' + String(params.dataUrl || '').length + ' chars)');
        return { ok: true, path: 'sandbox://' + (params.filename || 'poster.png') };

      case 'stage.acquire':
        reqPerm('pet.stage');
        vStage.acquired = true;
        stageReadout.textContent = 'Stage: ACQUIRED';
        logLine('ok', 'stage.acquire', JSON.stringify(params));
        return { ok: true };
      case 'stage.release':
        reqPerm('pet.stage');
        vStage.acquired = false;
        vStage.prop = null;
        vStage.preset = 'idle';
        vStage.pose = {};
        stageReadout.textContent = 'Stage: released';
        logLine('warn', 'stage.release', 'released');
        return { ok: true };
      case 'stage.getScreenState':
        reqPerm('pet.stage');
        return {
          cursorX: vStage.cursorX, cursorY: vStage.cursorY,
          winX: vStage.winX, winY: vStage.winY, winW: vStage.winW, winH: vStage.winH,
          monitorLeft: 0, monitorTop: 0, monitorRight: stageCanvas.width, monitorBottom: stageCanvas.height,
          scaleFactor: 1,
        };
      case 'stage.moveTo':
        reqPerm('pet.stage');
        if (!vStage.acquired) throw new Error('Stage not acquired. Call KuroSkill.stage.acquire() first.');
        vStage.winX = clamp(finiteOr(params.x, 0), 0, stageCanvas.width - vStage.winW);
        vStage.winY = clamp(finiteOr(params.y, 0), 0, stageCanvas.height - vStage.winH);
        return { ok: true };
      case 'stage.setOverlayBounds': {
        reqPerm('pet.stage');
        if (vStage.windowMode !== 'stage-overlay') {
          throw new Error('stage.setOverlayBounds is only available in window.mode="stage-overlay".');
        }
        const width = clamp(finiteOr(params.width, 520), 200, 1280);
        const height = clamp(finiteOr(params.height, 420), 140, 900);
        const fitW = Math.min(width, stageCanvas.width);
        const fitH = Math.min(height, stageCanvas.height);
        const x = clamp(Math.round(finiteOr(params.x, 0)), 0, Math.max(0, stageCanvas.width - fitW));
        const y = clamp(Math.round(finiteOr(params.y, 0)), 0, Math.max(0, stageCanvas.height - fitH));
        vStage.overlayBounds = { x, y, width: fitW, height: fitH };
        syncStageOverlayFrameStyle();
        logLine('ok', 'stage.setOverlayBounds', JSON.stringify({ x, y, width, height }));
        return { ok: true };
      }
      case 'stage.setClickThrough': {
        reqPerm('pet.stage');
        if (vStage.windowMode !== 'stage-overlay') {
          throw new Error('stage.setClickThrough is only available in window.mode="stage-overlay".');
        }
        vStage.clickThrough = Boolean(params.ignore);
        syncStageOverlayFrameStyle();
        logLine('ok', 'stage.setClickThrough', 'ignore=' + vStage.clickThrough);
        return { ok: true };
      }

      case 'pet.setLookAt':
        reqPerm('pet.pose');
        vStage.gazeX = clamp(finiteOr(params.nx, 0), -1, 1);
        vStage.gazeY = clamp(finiteOr(params.ny, 0), -1, 1);
        bumpLocalPoseWatchdog();
        return { ok: true };
      case 'pet.setFacing':
        reqPerm('pet.pose');
        vStage.facing = finiteOr(params.dir, 1) < 0 ? -1 : 1;
        bumpLocalPoseWatchdog();
        return { ok: true };
      case 'pet.playMotion': {
        reqPerm('pet.pose');
        const preset = String(params.preset || 'watch').trim().toLowerCase();
        if (!ALLOWED_MOTION_PRESETS.has(preset)) throw new Error('Unsupported motion preset: ' + preset);
        vStage.preset = preset;
        vStage.facing = finiteOr(params.facing, 1) < 0 ? -1 : 1;
        vStage.pose = {};
        bumpLocalPoseWatchdog();
        return { ok: true };
      }
      case 'pet.setPose':
        reqPerm('pet.pose');
        vStage.pose = params.channels && typeof params.channels === 'object' ? params.channels : {};
        bumpLocalPoseWatchdog();
        return { ok: true };
      case 'pet.clearPose':
        reqPerm('pet.pose');
        vStage.preset = 'idle';
        vStage.pose = {};
        clearTimeout(vStage.poseTimer);
        return { ok: true };

      case 'overlay.setCursorProp': {
        reqPerm('pet.overlay');
        const style = String(params.style || 'laser').trim().toLowerCase();
        if (!ALLOWED_OVERLAY_STYLES.has(style)) throw new Error('Unsupported cursor prop style: ' + style);
        const color = typeof params.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(params.color.trim()) ? params.color.trim() : '#ff2e63';
        const rawSize = finiteOr(params.size, style === 'custom' ? 48 : 26);
        const radius = style === 'custom'
          ? clamp(rawSize <= 4 ? rawSize * 48 : rawSize, 18, 96)
          : clamp(rawSize <= 4 ? rawSize * 24 : rawSize, 12, 54);
        const physics = params.physics === 'fixed' ? 'fixed' : params.physics === 'rope' ? 'rope' : (style === 'laser' ? 'fixed' : 'rope');
        const rod = typeof params.rod === 'boolean' ? params.rod : (physics === 'rope' && style !== 'laser');
        const tetherColor = typeof params.tetherColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(params.tetherColor.trim()) ? params.tetherColor.trim() : '#e2e8f0';
        let imgEl = null;
        if (style === 'custom') {
          const cleanUrl = sanitizeCustomPropDataUrl(params.imageDataUrl);
          imgEl = new Image();
          imgEl.src = cleanUrl;
        }
        vStage.prop = { style, color, radius, physics, rod, tetherColor, imgEl };
        vStage.ropeX = vStage.cursorX;
        vStage.ropeY = vStage.cursorY + (physics === 'rope' ? 42 : 0);
        logLine('ok', 'overlay.setCursorProp', JSON.stringify({ style, color, radius, physics, rod, tetherColor, customImg: Boolean(imgEl) }));
        return { ok: true };
      }
      case 'overlay.clearCursorProp':
        reqPerm('pet.overlay');
        vStage.prop = null;
        return { ok: true };
      case 'overlay.spawnVfx': {
        reqPerm('pet.overlay');
        const kind = String(params.kind || 'spark').trim().toLowerCase();
        if (!ALLOWED_VFX_KINDS.has(kind)) throw new Error('Unsupported VFX kind: ' + kind);
        vStage.particles.push({
          kind,
          x: vStage.winX + vStage.winW * clamp(finiteOr(params.x, 0.5), 0.05, 0.95),
          y: vStage.winY + vStage.winH * clamp(finiteOr(params.y, 0.4), 0.05, 0.95),
          color: typeof params.color === 'string' ? params.color : '#fb7185',
          life: 1,
        });
        return { ok: true };
      }

      case 'rhythm.start': {
        reqPerm('pet.rhythm');
        const lanes = params.lanes === 6 ? 6 : 4;
        const layout = lanes === 6 ? 'sdfjkl' : params.layout === 'arrows' ? 'arrows' : 'dfjk';
        const spec = RHYTHM_LAYOUT_CODES[layout];
        rhythmState.activeRole = role;
        rhythmState.lanes = lanes;
        rhythmState.layout = layout;
        rhythmState.codes = spec.codes;
        rhythmState.labels = spec.labels;
        rhythmState.downLanes.clear();
        renderRhythmHud();
        logLine('ok', role + ' · rhythm.start', JSON.stringify({ lanes, layout }));
        return { ok: true, lanes, layout };
      }
      case 'rhythm.stop': {
        reqPerm('pet.rhythm');
        if (!rhythmState.activeRole || rhythmState.activeRole === role) {
          rhythmState.activeRole = null;
          rhythmState.downLanes.clear();
          renderRhythmHud();
        }
        logLine('warn', role + ' · rhythm.stop', 'stopped');
        return { ok: true };
      }

      case 'visit.getRoom': reqPerm('visit.coop'); return getRoom(role);
      case 'visit.getPresets':
        reqPerm('visit.coop');
        return VISIT_STRANGER_PRESETS.map((p) => ({ ...p }));
      case 'visit.sendBubble': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        const now = performance.now();
        if (now - (lastBubbleAt[role] || 0) < 1200) return { ok: false, throttled: true };
        const presetId = typeof params.presetId === 'string' ? params.presetId.trim() : '';
        const text = typeof params.text === 'string' ? params.text.replace(/\\s+/g, ' ').trim().slice(0, 80) : '';
        if (presetId) {
          const hit = VISIT_STRANGER_PRESETS.find((p) => p.id === presetId);
          if (!hit) throw new Error('Unsupported preset bubble id: ' + presetId);
          lastBubbleAt[role] = now;
          showPaneBubble(role, hit.text);
          logLine('ok', role.toUpperCase() + ' · visit.sendBubble (preset)', presetId + ' -> ' + hit.text);
          return { ok: true };
        }
        if (!text) throw new Error('visit.sendBubble requires presetId or text');
        if (!freeChatUnlocked) {
          logLine('err', role.toUpperCase() + ' BLOCKED · PLUGIN_STRANGER_TEXT_BLOCKED', 'sendBubble text: ' + text);
          throw new Error('PLUGIN_STRANGER_TEXT_BLOCKED');
        }
        lastBubbleAt[role] = now;
        showPaneBubble(role, '💬 ' + text);
        logLine('ok', role.toUpperCase() + ' · visit.sendBubble (custom)', text);
        return { ok: true };
      }
      case 'visit.requestFriend': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        const sender = role === 'guest' ? 'guest' : 'host';
        const target = sender === 'host' ? 'guest' : 'host';
        friendStateByRole[sender] = 'sent';
        friendStateByRole[target] = 'received';
        logLine('ok', sender.toUpperCase() + ' · visit.requestFriend', 'friendState: host=' + friendStateByRole.host + ', guest=' + friendStateByRole.guest);
        broadcastRoomChanged();
        return { ok: true };
      }
      case 'visit.acceptFriend': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        friendStateByRole.host = 'friends';
        friendStateByRole.guest = 'friends';
        freeChatUnlocked = true;
        logLine('ok', role.toUpperCase() + ' · visit.acceptFriend', 'Mutual friends! freeChatUnlocked = true');
        broadcastRoomChanged();
        return { ok: true };
      }
      case 'visit.declineFriend': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        friendStateByRole.host = 'declined';
        friendStateByRole.guest = 'declined';
        logLine('warn', role.toUpperCase() + ' · visit.declineFriend', 'friendState = declined');
        broadcastRoomChanged();
        return { ok: true };
      }
      case 'visit.setPeerPose': {
        reqPerm('visit.coop');
        reqPerm('pet.pose');
        if (!roomConnected) return { ok: false, reason: 'NOT_IN_ROOM' };
        if (params.channels && typeof params.channels === 'object') {
          vStage.peerActive = true;
          vStage.peerPose = params.channels;
          bumpPeerPoseWatchdog();
        } else {
          vStage.peerPose = {};
          vStage.peerActive = false;
          clearTimeout(vStage.peerPoseTimer);
        }
        return { ok: true };
      }
      case 'visit.playPeerMotion': {
        reqPerm('visit.coop');
        reqPerm('pet.pose');
        if (!roomConnected) return { ok: false, reason: 'NOT_IN_ROOM' };
        const preset = String(params.preset || 'watch').trim().toLowerCase();
        if (!ALLOWED_MOTION_PRESETS.has(preset)) throw new Error('Unsupported motion preset: ' + preset);
        vStage.peerActive = true;
        vStage.peerPreset = preset;
        vStage.peerFacing = finiteOr(params.facing, -1) < 0 ? -1 : 1;
        vStage.peerPose = {};
        bumpPeerPoseWatchdog();
        return { ok: true };
      }
      case 'visit.clearPeerPose':
        reqPerm('visit.coop');
        reqPerm('pet.pose');
        vStage.peerActive = false;
        vStage.peerPreset = 'idle';
        vStage.peerPose = {};
        clearTimeout(vStage.peerPoseTimer);
        return { ok: true };

      case 'visit.invite': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        if (!consumeToken(role)) throw new Error('PLUGIN_RATE_LIMIT');
        if (new TextEncoder().encode(JSON.stringify(params.meta || {})).length > 2048) {
          throw new Error('PLUGIN_PAYLOAD_TOO_LARGE');
        }
        if (!freeChatUnlocked && hasStrangerFreeText(params.meta)) {
          logLine('err', role.toUpperCase() + ' BLOCKED · PLUGIN_STRANGER_TEXT_BLOCKED', JSON.stringify(params.meta));
          throw new Error('PLUGIN_STRANGER_TEXT_BLOCKED');
        }
        deliverRelay(role, 'invite', {
          t: 'v_plugin_invite',
          pluginId: currentSkill.manifest.id,
          skillCode: currentSkill.manifest.code,
          skillName: currentSkill.manifest.name?.['zh-CN'] || currentSkill.manifest.id,
          version: currentSkill.manifest.version,
          meta: params.meta || {},
        });
        return { ok: true };
      }
      case 'visit.acceptInvite':
        reqPerm('visit.coop');
        deliverRelay(role, 'inviteReply', { t: 'v_plugin_invite_reply', pluginId: currentSkill.manifest.id, accept: true });
        return { ok: true };
      case 'visit.declineInvite':
        reqPerm('visit.coop');
        deliverRelay(role, 'inviteReply', { t: 'v_plugin_invite_reply', pluginId: currentSkill.manifest.id, accept: false });
        return { ok: true };
      case 'visit.cancelInvite':
        reqPerm('visit.coop');
        deliverRelay(role, 'inviteCancel', { t: 'v_plugin_invite_cancel', pluginId: currentSkill.manifest.id });
        return { ok: true };
      case 'visit.send': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        if (!consumeToken(role)) throw new Error('PLUGIN_RATE_LIMIT');
        const bytes = new TextEncoder().encode(JSON.stringify(params.payload ?? {})).length;
        if (bytes > 4096) {
          logLine('err', role.toUpperCase() + ' BLOCKED · PLUGIN_PAYLOAD_TOO_LARGE', bytes + ' B > 4096 B');
          throw new Error('PLUGIN_PAYLOAD_TOO_LARGE');
        }
        if (!freeChatUnlocked && hasStrangerFreeText(params.payload)) {
          logLine('err', role.toUpperCase() + ' BLOCKED · PLUGIN_STRANGER_TEXT_BLOCKED', JSON.stringify(params.payload));
          throw new Error('PLUGIN_STRANGER_TEXT_BLOCKED');
        }
        deliverRelay(role, 'msg', params.payload ?? {});
        return { ok: true, bytes };
      }
      case 'visit.exit':
        reqPerm('visit.coop');
        deliverRelay(role, 'exit', { t: 'v_plugin_exit', pluginId: currentSkill.manifest.id, reason: params.reason || 'exit' });
        return { ok: true };

      case 'dock.set':
      case 'dock.clear':
      case 'bubble.show':
      case 'bubble.dismiss':
        logLine('ok', role + ' · ' + method, JSON.stringify(params));
        return { ok: true };
      default:
        return { ok: true };
    }
  }

  window.addEventListener('message', (ev) => {
    const req = ev.data;
    if (!req) return;
    if (req.__kuroDevKey) {
      const okNonce =
        (ev.source === frameHost.contentWindow && req.nonce === nonces.host) ||
        (ev.source === frameGuest.contentWindow && req.nonce === nonces.guest) ||
        (ev.source === frameStageRunner.contentWindow && req.nonce === nonces.stage);
      if (okNonce) handleRhythmKey(req.code, Boolean(req.down));
      return;
    }
    if (!req.__kuroSkill || typeof req.reqId !== 'number') return;
    let role = null;
    if (ev.source === frameHost.contentWindow && req.nonce === nonces.host) role = 'host';
    else if (ev.source === frameGuest.contentWindow && req.nonce === nonces.guest) role = 'guest';
    else if (ev.source === frameStageRunner.contentWindow && req.nonce === nonces.stage) role = 'stage';
    if (!role) return;
    try {
      const result = handleCall(role, req.method, req.params || {});
      postTo(role, { type: 'response', reqId: req.reqId, ok: true, result });
    } catch (err) {
      postTo(role, { type: 'response', reqId: req.reqId, ok: false, error: err.message || String(err) });
    }
  });

  function setViewMode(next) {
    viewMode = next;
    coopPanes.classList.toggle('hidden', next !== 'coop');
    stageWrap.classList.toggle('visible', next === 'stage');
    btnModeCoop.classList.toggle('primary', next === 'coop');
    btnModeStage.classList.toggle('primary', next === 'stage');
    if (currentSkill) mountSkill();
  }

  function mountSkill() {
    if (!currentSkill) return;
    vStage.acquired = false;
    vStage.prop = null;
    vStage.preset = 'idle';
    vStage.pose = {};
    vStage.peerActive = false;
    vStage.peerPreset = 'idle';
    vStage.peerPose = {};
    vStage.clickThrough = false;
    vStage.windowMode = currentSkill.manifest?.window?.mode || 'panel';
    const mw = clamp(Number(currentSkill.manifest?.window?.width) || 520, 220, 920);
    const mh = clamp(Number(currentSkill.manifest?.window?.height) || 360, 160, 500);
    vStage.overlayBounds = {
      x: Math.round((stageCanvas.width - mw) / 2),
      y: Math.round((stageCanvas.height - mh) / 2),
      width: mw,
      height: mh,
    };
    rhythmState.activeRole = null;
    rhythmState.downLanes.clear();
    renderRhythmHud();
    syncStageOverlayFrameStyle();

    if (viewMode === 'coop') {
      nonces.host = makeNonce();
      nonces.guest = makeNonce();
      nonces.stage = '';
      frameStageRunner.srcdoc = '';
      frameHost.srcdoc = injectBundle(currentSkill.bundleHtml, nonces.host);
      frameGuest.srcdoc = injectBundle(currentSkill.bundleHtml, nonces.guest);
    } else {
      nonces.stage = makeNonce();
      nonces.host = '';
      nonces.guest = '';
      frameHost.srcdoc = '';
      frameGuest.srcdoc = '';
      frameStageRunner.srcdoc = injectBundle(currentSkill.bundleHtml, nonces.stage);
    }
  }

  async function loadSelectedSkill() {
    const id = skillSelect.value;
    if (!id) return;
    auditErr.style.display = 'none';
    const res = await fetch('/api/bundle?id=' + encodeURIComponent(id));
    const data = await res.json();
    if (!res.ok) {
      auditErr.textContent = data.error || '加载失败';
      auditErr.style.display = 'block';
      logLine('err', 'AUDIT / LOAD FAILED', data.error);
      return;
    }
    currentSkill = data;
    currentPermissions = new Set(data.manifest.permissions || []);
    const winMode = data.manifest?.window?.mode || 'panel';
    logLine('ok', 'LOADED ' + data.manifest.id + '@' + data.manifest.version + ' [' + winMode + ']', 'perms: ' + Array.from(currentPermissions).join(', '));
    const preferStage = winMode === 'interactive' || winMode === 'stage-overlay' || currentPermissions.has('pet.stage') || currentPermissions.has('pet.pose');
    setViewMode(preferStage && !currentPermissions.has('visit.coop') ? 'stage' : 'coop');
  }

  // Virtual desktop mouse tracking (also works when stage-overlay is click-through)
  stageCanvasBox.addEventListener('mousemove', (e) => {
    const r = stageCanvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    vStage.cursorX = ((e.clientX - r.left) / r.width) * stageCanvas.width;
    vStage.cursorY = ((e.clientY - r.top) / r.height) * stageCanvas.height;
  });

  function drawVirtualCat(ctx, opts) {
    const { x, y, w, h, facing, gazeX, gazeY, preset, pose, fur, stroke, eyeColor, label } = opts;
    const p = pose || {};
    const weight = typeof p.weight === 'number' ? clamp(p.weight, 0, 1) : (Object.keys(p).length ? 1 : 0);
    const ox = (Number(p.rootOffsetX) || 0) * 58 * weight;
    const oy = -(Number(p.rootOffsetY) || 0) * 58 * weight;
    const roll = (Number(p.rootRoll) || 0) * 0.55 * weight;
    const scale = 1 + ((Number(p.rootScale) || 1) - 1) * weight;
    const squash = (Number(p.squash) || 0) * weight;
    const stretchY = (Number(p.torsoStretchY) || 0) * weight;
    const happy = (Number(p.catchHappy) || 0) * weight;
    const crouchY = preset === 'stalk' || preset === 'creep' ? 14 : preset === 'pounce' ? -14 : 0;

    ctx.save();
    ctx.strokeStyle = vStage.acquired ? 'rgba(52,211,153,0.65)' : 'rgba(167,139,250,0.35)';
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();

    const cx = x + w * 0.5 + ox;
    const cy = y + h * 0.56 + oy + crouchY;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    ctx.scale(facing * scale * (1 + squash * 0.24 - stretchY * 0.12), scale * (1 - squash * 0.22 + stretchY * 0.28));
    ctx.fillStyle = fur;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 10, 44, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(8, -22, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -40); ctx.lineTo(-18, -62); ctx.lineTo(4, -46); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -46); ctx.lineTo(30, -62); ctx.lineTo(30, -36); ctx.closePath(); ctx.fill();

    const gx = clamp(gazeX * 5 * facing, -5, 5);
    const gy = clamp(-gazeY * 4, -4, 4);
    ctx.fillStyle = privacyActive ? '#64748b' : eyeColor;
    if (privacyActive || happy > 0.45) {
      ctx.strokeStyle = privacyActive ? '#94a3b8' : eyeColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(2, -23, 5, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(19, -23, 5, Math.PI, 0); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(2 + gx, -24 + gy, 5.5, 0, Math.PI * 2); ctx.arc(19 + gx, -24 + gy, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    if (p.pawActive === true) {
      ctx.fillStyle = fur;
      ctx.strokeStyle = stroke;
      const lx = (Number(p.pawLX) || -0.25) * 80 * facing;
      const ly = 18 - (Number(p.pawLY) || 0.2) * 70;
      const rx = (Number(p.pawRX) || 0.25) * 80 * facing;
      const ry = 18 - (Number(p.pawRY) || 0.2) * 70;
      ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx, ry, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px monospace';
    ctx.fillText(label + ' pose=' + preset + ' facing=' + facing, x + 6, y + 14);
  }

  function drawVirtualDesktop() {
    const ctx = stageCtx;
    const w = stageCanvas.width, h = stageCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    drawVirtualCat(ctx, {
      x: vStage.winX, y: vStage.winY, w: vStage.winW, h: vStage.winH,
      facing: vStage.facing, gazeX: vStage.gazeX, gazeY: vStage.gazeY,
      preset: vStage.preset, pose: vStage.pose,
      fur: '#181820', stroke: '#a78bfa', eyeColor: '#fde047', label: 'Host',
    });

    if (vStage.peerActive) {
      drawVirtualCat(ctx, {
        x: Math.min(w - 170, vStage.winX + vStage.winW + 18), y: vStage.winY, w: 150, h: 150,
        facing: vStage.peerFacing, gazeX: 0, gazeY: 0,
        preset: vStage.peerPreset, pose: vStage.peerPose,
        fur: '#d97706', stroke: '#fde68a', eyeColor: '#4ade80', label: 'Guest',
      });
    }

    // Draw cursor prop (with rope tether + rod + custom sprite)
    if (vStage.prop) {
      const { style, color, radius, physics, rod, tetherColor, imgEl } = vStage.prop;
      let px = vStage.cursorX;
      let py = vStage.cursorY;
      if (physics === 'rope') {
        const targetX = vStage.cursorX;
        const targetY = vStage.cursorY + 52;
        vStage.ropeVx = (vStage.ropeVx + (targetX - vStage.ropeX) * 0.14) * 0.82;
        vStage.ropeVy = (vStage.ropeVy + (targetY - vStage.ropeY) * 0.14) * 0.82;
        vStage.ropeX += vStage.ropeVx;
        vStage.ropeY += vStage.ropeVy;
        px = vStage.ropeX;
        py = vStage.ropeY;

        if (rod) {
          ctx.save();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(vStage.cursorX + 42, vStage.cursorY - 38);
          ctx.lineTo(vStage.cursorX, vStage.cursorY);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = tetherColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(vStage.cursorX, vStage.cursorY);
        ctx.quadraticCurveTo((vStage.cursorX + px) * 0.5, Math.max(vStage.cursorY, py) + 12, px, py);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(px, py);
      if (style === 'custom' && imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        const side = Math.min(96, radius);
        ctx.drawImage(imgEl, -side * 0.5, -side * 0.5, side, side);
      } else if (style === 'laser') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, color);
        g.addColorStop(1, 'rgba(255,46,99,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const icon = style === 'feather' ? '🪶' : style === 'butterfly' ? '🦋' : style === 'yarn' ? '🧶' : style === 'fish' ? '🐟' : '✨';
        ctx.fillText(icon, 0, 0);
      }
      ctx.restore();
    }

    // Draw VFX particles
    for (let i = vStage.particles.length - 1; i >= 0; i--) {
      const p = vStage.particles[i];
      p.life -= 0.025;
      p.y -= 1.2;
      if (p.life <= 0) { vStage.particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.font = '18px sans-serif';
      const glyph = p.kind === 'heart' ? '❤' : p.kind === 'bonk' ? '💥' : p.kind === 'sweat' ? '💦' : p.kind === 'exclamation' ? '❗' : p.kind === 'question' ? '❓' : p.kind === 'star' ? '⭐' : '✨';
      ctx.fillText(glyph, p.x, p.y);
      ctx.restore();
    }
    requestAnimationFrame(drawVirtualDesktop);
  }
  requestAnimationFrame(drawVirtualDesktop);

  function triggerEscRelease() {
    vStage.acquired = false;
    vStage.prop = null;
    vStage.preset = 'idle';
    vStage.pose = {};
    vStage.clickThrough = false;
    rhythmState.activeRole = null;
    rhythmState.downLanes.clear();
    renderRhythmHud();
    syncStageOverlayFrameStyle();
    stageReadout.textContent = 'Stage: ESC RELEASED';
    postTo('stage', { type: 'event', event: 'stageReleased', payload: { reason: 'escape' } });
    logLine('warn', 'stageReleased', 'reason=escape');
  }

  btnModeCoop.onclick = () => setViewMode('coop');
  btnModeStage.onclick = () => setViewMode('stage');
  btnReload.onclick = () => void loadSelectedSkill();
  skillSelect.onchange = () => void loadSelectedSkill();
  document.getElementById('btn-clear-log').onclick = () => { inspLog.innerHTML = ''; };
  btnStranger.onclick = () => {
    freeChatUnlocked = !freeChatUnlocked;
    friendStateByRole.host = freeChatUnlocked ? 'friends' : 'none';
    friendStateByRole.guest = freeChatUnlocked ? 'friends' : 'none';
    broadcastRoomChanged();
    logLine('warn', 'ROOM MODE SWITCHED', freeChatUnlocked ? 'freeChatUnlocked = true (friends)' : 'freeChatUnlocked = false (stranger guard ON)');
  };
  btnDisconnect.onclick = () => {
    roomConnected = !roomConnected;
    btnDisconnect.textContent = roomConnected ? '⚡ 模拟断线' : '🔌 恢复连线';
    document.getElementById('host-status').textContent = roomConnected ? '已连入' : '已断线';
    document.getElementById('guest-status').textContent = roomConnected ? '已连入' : '已断线';
    broadcastRoomChanged();
    logLine(roomConnected ? 'ok' : 'err', 'CONNECTION', roomConnected ? 'Reconnected' : 'Simulated network disconnect');
  };
  document.getElementById('sim-key-l').onclick = () => postTo('stage', { type: 'event', event: 'keyPulse', payload: { hand: 'L', zone: 0, ts: Date.now() } });
  document.getElementById('sim-key-r').onclick = () => postTo('stage', { type: 'event', event: 'keyPulse', payload: { hand: 'R', zone: 2, ts: Date.now() } });
  document.getElementById('sim-pet-head').onclick = () => postTo('stage', { type: 'event', event: 'interact', payload: { zone: 'head', ts: Date.now() } });
  document.getElementById('sim-pet-treat').onclick = () => postTo('stage', { type: 'event', event: 'interact', payload: { zone: 'treat', extra: 'tuna', ts: Date.now() } });
  document.getElementById('sim-privacy').onclick = () => {
    privacyActive = !privacyActive;
    postTo('stage', { type: 'event', event: 'privacyChanged', payload: { active: privacyActive, ts: Date.now() } });
    if (privacyActive) {
      vStage.acquired = false;
      vStage.prop = null;
      rhythmState.downLanes.clear();
      renderRhythmHud();
      stageReadout.textContent = 'Stage: PRIVACY PAUSED';
    }
    logLine('warn', 'privacyChanged', 'active=' + privacyActive);
  };
  document.getElementById('sim-esc').onclick = triggerEscRelease;
  stageOverlayEsc.onclick = triggerEscRelease;

  async function boot() {
    syncFriendBadges();
    const res = await fetch('/api/skills');
    const skills = await res.json();
    skillSelect.innerHTML = '';
    for (const s of skills) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = '[v' + s.apiVersion + ' · ' + s.windowMode + '] ' + s.name + ' (' + s.id + ')';
      skillSelect.appendChild(opt);
    }
    if (INITIAL_SKILL && skills.some((s) => s.id === INITIAL_SKILL)) {
      skillSelect.value = INITIAL_SKILL;
    }
    await loadSelectedSkill();
  }
  void boot();
})();
</script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderWorkbenchHtml());
    return;
  }
  if (url.pathname === '/api/skills') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(listLocalSkills()));
    return;
  }
  if (url.pathname === '/api/bundle') {
    const id = url.searchParams.get('id') || '';
    try {
      const data = buildSkillBundle(id);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
    }
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[KuroCat Dev Sandbox] Running at http://127.0.0.1:${PORT}/`);
  if (SMOKE_MODE) {
    const skills = listLocalSkills();
    for (const target of ['daily-typing-report', 'dual-gomoku']) {
      if (skills.some((s) => s.id === target)) {
        const b = buildSkillBundle(target);
        console.log(`[SMOKE OK] ${target}@${b.manifest.version} (${b.bundleHtml.length} chars)`);
      }
    }
    server.close(() => process.exit(0));
  }
});
