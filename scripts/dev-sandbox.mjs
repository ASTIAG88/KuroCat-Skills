#!/usr/bin/env node
/**
 * KuroCat Skills API v3 Local Dev Sandbox
 * Zero external dependencies — pure Node.js HTTP server.
 *
 * Features:
 * 1. Dual-Pane Host / Guest Co-op Simulator (`visit.coop`) with exact visit-relay-rs
 *    4KB / 20Hz / Stranger Free-Text Guard enforcement, latency slider, disconnect sim,
 *    and live JSON packet inspector.
 * 2. Interactive Virtual Desktop Stage (`pet.stage`, `pet.pose`, `pet.overlay`, `pet.events`)
 *    for testing desktop interactive toys directly in the browser before sideloading into KuroCat.
 *
 * Usage:
 *   npm run dev
 *   npm run dev -- coop-gomoku
 *   npm run dev -- laser-pointer-toy --port=4177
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
<title>KuroCat Skills API v3 · 本地双开与桌面玩具模拟器</title>
<style>
  :root { color-scheme: dark; --bg: #0f111a; --card: #171a26; --border: rgba(167,139,250,0.22); --accent: #a78bfa; --ok: #34d399; --err: #fb7185; --warn: #fbbf24; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; background: var(--bg); color: #ede9fe; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
  header { display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: #141724; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
  .logo { font-weight: 800; font-size: 14px; color: #ddd6fe; display: flex; align-items: center; gap: 6px; }
  .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(167,139,250,0.2); border: 1px solid rgba(167,139,250,0.45); color: #ddd6fe; }
  select, button { background: #1e2235; color: #f3f0ff; border: 1px solid var(--border); border-radius: 8px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
  button:hover { border-color: var(--accent); background: #262b42; }
  button.primary { background: rgba(167,139,250,0.22); border-color: rgba(167,139,250,0.6); font-weight: 600; }
  button.active { background: rgba(52,211,153,0.2); border-color: rgba(52,211,153,0.6); color: #a7f3d0; }
  button.danger { background: rgba(244,63,94,0.18); border-color: rgba(244,63,94,0.55); color: #fecdd3; }
  .spacer { flex: 1; }
  main { flex: 1; display: grid; grid-template-columns: 1fr 340px; min-height: 0; }
  .workspace { display: flex; flex-direction: column; min-height: 0; padding: 12px; gap: 10px; overflow: hidden; }
  .panes { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; min-height: 0; }
  .pane { display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; min-height: 0; }
  .pane-head { display: flex; align-items: center; justify-content: space-between; padding: 7px 12px; font-size: 12px; background: rgba(255,255,255,0.03); border-bottom: 1px solid rgba(255,255,255,0.07); }
  .pane iframe { flex: 1; width: 100%; border: 0; background: #16141d; }
  .stage-wrap { flex: 1; display: none; flex-direction: column; gap: 10px; min-height: 0; }
  .stage-wrap.visible { display: flex; }
  .panes.hidden { display: none; }
  .stage-canvas-box { position: relative; flex: 1; background: radial-gradient(circle at 30% 25%, #1e2438, #0e1019); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }
  #virtual-desktop { width: 100%; height: 100%; display: block; cursor: crosshair; }
  .stage-toolbar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding: 8px 10px; background: var(--card); border: 1px solid var(--border); border-radius: 10px; font-size: 12px; }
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
  <span class="logo">🐾 KuroCat Skills Dev Sandbox <span class="badge">API v3</span></span>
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
    <div id="coop-panes" class="panes">
      <div class="pane">
        <div class="pane-head"><span>🐱 房主端 · Host (小黑猫 · DEV-HOST)</span><span id="host-status" class="badge">已连入房间</span></div>
        <iframe id="frame-host" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>
      </div>
      <div class="pane">
        <div class="pane-head"><span>🍊 访客端 · Guest (橘猫 · DEV-GUEST)</span><span id="guest-status" class="badge">已连入房间</span></div>
        <iframe id="frame-guest" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>
      </div>
    </div>
    <div id="stage-wrap" class="stage-wrap">
      <div class="stage-canvas-box">
        <canvas id="virtual-desktop" width="960" height="540"></canvas>
      </div>
      <div class="stage-toolbar">
        <span id="stage-readout" class="badge">Stage: idle</span>
        <button id="sim-key-l">⌨️ 左手敲键 (keyPulse)</button>
        <button id="sim-key-r">⌨️ 右手敲键 (keyPulse)</button>
        <button id="sim-pet-head">🤚 摸头 (interact)</button>
        <button id="sim-pet-treat">🐟 喂零食 (interact)</button>
        <button id="sim-privacy" class="danger">🔒 切换密码框隐私</button>
        <button id="sim-esc" class="danger">Esc 强制释放</button>
      </div>
      <iframe id="frame-stage-runner" sandbox="allow-scripts" referrerpolicy="no-referrer" style="width:1px;height:1px;opacity:0;position:fixed;left:-9999px;"></iframe>
    </div>
  </section>
  <aside class="inspector">
    <div class="insp-head">
      <span>📡 协议与 API 抓包监控</span>
      <button id="btn-clear-log" style="padding:3px 7px;font-size:11px;">清空</button>
    </div>
    <div id="insp-log" class="insp-log"></div>
  </aside>
</main>
<script>
(function () {
  const INITIAL_SKILL = ${JSON.stringify(INITIAL_SKILL)};
  const STRICT_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none';";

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
  const frameHost = document.getElementById('frame-host');
  const frameGuest = document.getElementById('frame-guest');
  const frameStageRunner = document.getElementById('frame-stage-runner');
  const inspLog = document.getElementById('insp-log');
  const stageCanvas = document.getElementById('virtual-desktop');
  const stageCtx = stageCanvas.getContext('2d');
  const stageReadout = document.getElementById('stage-readout');

  let viewMode = 'coop';
  let freeChatUnlocked = false;
  let roomConnected = true;
  let privacyActive = false;
  let currentSkill = null;
  let currentPermissions = new Set();
  const nonces = { host: '', guest: '', stage: '' };
  const storages = { host: {}, guest: {}, stage: {} };
  const rateState = { host: { tokens: 40, ts: performance.now() }, guest: { tokens: 40, ts: performance.now() } };

  // Virtual desktop stage state
  const vStage = {
    acquired: false,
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
    prop: null,
    particles: [],
  };

  function logLine(kind, title, detail) {
    const el = document.createElement('div');
    el.className = 'log-item ' + kind;
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    el.innerHTML = '<div class="log-meta">[' + ts + '] ' + title + '</div><div>' +
      String(detail || '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])) + '</div>';
    inspLog.prepend(el);
    while (inspLog.children.length > 140) inspLog.lastChild.remove();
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

  function consumeToken(role) {
    const st = rateState[role];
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
      'window.KuroSkill=Object.freeze({apiVersion:3,ready:function(){return callHost("ready");},on:addListener,' +
      'pet:Object.freeze({getMeta:function(){return callHost("pet.getMeta");},getMemory:function(){return callHost("pet.getMemory");},captureSnapshot:function(o){return callHost("pet.captureSnapshot",o||{});},react:function(a,o){return callHost("pet.react",Object.assign({action:a},o||{}));},playSfx:function(s){return callHost("pet.playSfx",{sound:s});},setLookAt:function(nx,ny){return callHost("pet.setLookAt",{nx:nx,ny:ny});},setFacing:function(dir){return callHost("pet.setFacing",{dir:dir});},setPose:function(ch){return callHost("pet.setPose",{channels:ch||{}});},playMotion:function(p,o){return callHost("pet.playMotion",Object.assign({preset:p},o||{}));},clearPose:function(){return callHost("pet.clearPose");},on:addListener}),' +
      'stage:Object.freeze({acquire:function(o){return callHost("stage.acquire",o||{});},release:function(){return callHost("stage.release");},getScreenState:function(){return callHost("stage.getScreenState");},moveTo:function(x,y){return callHost("stage.moveTo",{x:x,y:y});}}),' +
      'overlay:Object.freeze({setCursorProp:function(o){return callHost("overlay.setCursorProp",o||{});},clearCursorProp:function(){return callHost("overlay.clearCursorProp");},spawnVfx:function(o){return callHost("overlay.spawnVfx",o||{});}}),' +
      'visit:Object.freeze({getRoom:function(){return callHost("visit.getRoom");},invite:function(m){return callHost("visit.invite",{meta:m||{}});},acceptInvite:function(){return callHost("visit.acceptInvite");},declineInvite:function(){return callHost("visit.declineInvite");},cancelInvite:function(){return callHost("visit.cancelInvite");},send:function(p){return callHost("visit.send",{payload:p});},exit:function(r){return callHost("visit.exit",{reason:r||"exit"});},on:function(ev,fn){return addListener("visit:"+ev,fn);}}),' +
      'storage:Object.freeze({get:function(k){return callHost("storage.get",{key:k});},set:function(k,v){return callHost("storage.set",{key:k,value:v});},remove:function(k){return callHost("storage.remove",{key:k});},listKeys:function(){return callHost("storage.listKeys");}}),' +
      'image:Object.freeze({savePng:function(d,f){return callHost("image.savePng",{dataUrl:d,filename:f});},copyPng:function(d){return callHost("image.copyPng",{dataUrl:d});}}),' +
      'dock:Object.freeze({set:function(o){return callHost("dock.set",o||{});},clear:function(){return callHost("dock.clear");}}),' +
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

  function getRoom(role) {
    if (!roomConnected) return null;
    return {
      roomId: 'sim-room-01',
      role,
      peer: role === 'host'
        ? { uid: 'DEV-GUEST', nick: '橘猫 (Guest)', breed: 'orange-tabby' }
        : { uid: 'DEV-HOST', nick: '小黑猫 (Host)', breed: 'black' },
      freeChatUnlocked,
      anonymous: !freeChatUnlocked,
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

  function handleCall(role, method, params) {
    const reqPerm = (p) => { if (!currentPermissions.has(p)) throw new Error('Permission denied: ' + p); };
    const meta = role === 'guest'
      ? { breed: 'orange-tabby', name: '橘猫', renderMode: '3d', locale: 'zh-CN' }
      : { breed: 'black', name: '小黑猫', renderMode: '3d', locale: 'zh-CN' };
    switch (method) {
      case 'ready':
        return {
          apiVersion: 3,
          locale: 'zh-CN',
          mode: currentSkill?.manifest?.window?.mode || 'panel',
          skill: currentSkill ? { id: currentSkill.manifest.id, code: currentSkill.manifest.code, version: currentSkill.manifest.version, permissions: Array.from(currentPermissions) } : null,
          petMeta: meta,
          room: currentPermissions.has('visit.coop') && role !== 'stage' ? getRoom(role) : null,
        };
      case 'pet.getMeta': reqPerm('pet.meta'); return meta;
      case 'pet.captureSnapshot': reqPerm('pet.snapshot'); return makeMockCatSnapshot(meta.breed);
      case 'pet.react': reqPerm('pet.react'); logLine('ok', role + ' · pet.react', params.action); return { ok: true };
      case 'pet.playSfx': reqPerm('pet.react'); logLine('ok', role + ' · pet.playSfx', params.sound); return { ok: true };
      case 'storage.get': reqPerm('storage.local'); return storages[role][params.key] ?? null;
      case 'storage.set': reqPerm('storage.local'); storages[role][params.key] = params.value; return { ok: true };
      case 'storage.remove': reqPerm('storage.local'); delete storages[role][params.key]; return { ok: true };
      case 'storage.listKeys': reqPerm('storage.local'); return Object.keys(storages[role]);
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
        if (!vStage.acquired) throw new Error('Stage not acquired');
        vStage.winX = Math.max(0, Math.min(stageCanvas.width - vStage.winW, Number(params.x) || 0));
        vStage.winY = Math.max(0, Math.min(stageCanvas.height - vStage.winH, Number(params.y) || 0));
        return { ok: true };
      case 'pet.setLookAt': reqPerm('pet.pose'); vStage.gazeX = Number(params.nx) || 0; vStage.gazeY = Number(params.ny) || 0; return { ok: true };
      case 'pet.setFacing': reqPerm('pet.pose'); vStage.facing = Number(params.dir) < 0 ? -1 : 1; return { ok: true };
      case 'pet.playMotion': reqPerm('pet.pose'); vStage.preset = String(params.preset || 'watch'); vStage.facing = Number(params.facing) < 0 ? -1 : 1; return { ok: true };
      case 'pet.setPose': reqPerm('pet.pose'); vStage.pose = params.channels || {}; return { ok: true };
      case 'pet.clearPose': reqPerm('pet.pose'); vStage.preset = 'idle'; vStage.pose = {}; return { ok: true };
      case 'overlay.setCursorProp':
        reqPerm('pet.overlay');
        vStage.prop = { style: params.style || 'laser', color: params.color || '#ff2e63', size: Number(params.size) || 24 };
        logLine('ok', 'overlay.setCursorProp', JSON.stringify(vStage.prop));
        return { ok: true };
      case 'overlay.clearCursorProp': reqPerm('pet.overlay'); vStage.prop = null; return { ok: true };
      case 'overlay.spawnVfx':
        reqPerm('pet.overlay');
        vStage.particles.push({ kind: params.kind || 'spark', x: vStage.winX + vStage.winW * (params.x ?? 0.5), y: vStage.winY + vStage.winH * (params.y ?? 0.4), color: params.color || '#fb7185', life: 1 });
        return { ok: true };
      case 'visit.getRoom': reqPerm('visit.coop'); return getRoom(role);
      case 'visit.invite': {
        reqPerm('visit.coop');
        if (!roomConnected) throw new Error('NOT_IN_ROOM');
        if (!consumeToken(role)) throw new Error('PLUGIN_RATE_LIMIT');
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
      default:
        return { ok: true };
    }
  }

  window.addEventListener('message', (ev) => {
    const req = ev.data;
    if (!req || !req.__kuroSkill || typeof req.reqId !== 'number') return;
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
    logLine('ok', 'LOADED ' + data.manifest.id + '@' + data.manifest.version, 'perms: ' + Array.from(currentPermissions).join(', '));
    const preferStage = currentPermissions.has('pet.stage') || currentPermissions.has('pet.pose');
    setViewMode(preferStage && !currentPermissions.has('visit.coop') ? 'stage' : 'coop');
  }

  // Virtual desktop render loop
  stageCanvas.addEventListener('mousemove', (e) => {
    const r = stageCanvas.getBoundingClientRect();
    vStage.cursorX = ((e.clientX - r.left) / r.width) * stageCanvas.width;
    vStage.cursorY = ((e.clientY - r.top) / r.height) * stageCanvas.height;
  });

  function drawVirtualDesktop() {
    const ctx = stageCtx;
    const w = stageCanvas.width, h = stageCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Draw virtual pet window
    ctx.save();
    ctx.strokeStyle = vStage.acquired ? 'rgba(52,211,153,0.65)' : 'rgba(167,139,250,0.35)';
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(vStage.winX, vStage.winY, vStage.winW, vStage.winH);
    ctx.restore();

    // Draw cute virtual KuroCat inside pet window
    const cx = vStage.winX + vStage.winW * 0.5;
    const cy = vStage.winY + vStage.winH * 0.56;
    const crouchY = vStage.preset === 'stalk' || vStage.preset === 'creep' ? 14 : vStage.preset === 'pounce' ? -14 : 0;
    ctx.save();
    ctx.translate(cx, cy + crouchY);
    ctx.scale(vStage.facing, 1);
    ctx.fillStyle = '#181820';
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 10, 44, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(8, -22, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Ears
    ctx.beginPath(); ctx.moveTo(-10, -40); ctx.lineTo(-18, -62); ctx.lineTo(4, -46); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -46); ctx.lineTo(30, -62); ctx.lineTo(30, -36); ctx.closePath(); ctx.fill();
    // Eyes following gaze
    const gx = Math.max(-5, Math.min(5, vStage.gazeX * 5 * vStage.facing));
    const gy = Math.max(-4, Math.min(4, -vStage.gazeY * 4));
    ctx.fillStyle = privacyActive ? '#64748b' : '#fde047';
    if (privacyActive) {
      ctx.fillRect(-4, -24, 10, 3); ctx.fillRect(14, -24, 10, 3);
    } else {
      ctx.beginPath(); ctx.arc(2 + gx, -24 + gy, 5.5, 0, Math.PI * 2); ctx.arc(19 + gx, -24 + gy, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px monospace';
    ctx.fillText('pose=' + vStage.preset + ' facing=' + vStage.facing, vStage.winX + 6, vStage.winY + 14);

    // Draw cursor prop
    if (vStage.prop) {
      const { style, color, size } = vStage.prop;
      ctx.save();
      ctx.translate(vStage.cursorX, vStage.cursorY);
      if (style === 'laser') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, size);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, color);
        g.addColorStop(1, 'rgba(255,46,99,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2); ctx.fill();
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
      ctx.fillText(p.kind === 'heart' ? '❤' : p.kind === 'bonk' ? '💥' : '✨', p.x, p.y);
      ctx.restore();
    }
    requestAnimationFrame(drawVirtualDesktop);
  }
  requestAnimationFrame(drawVirtualDesktop);

  btnModeCoop.onclick = () => setViewMode('coop');
  btnModeStage.onclick = () => setViewMode('stage');
  btnReload.onclick = () => void loadSelectedSkill();
  skillSelect.onchange = () => void loadSelectedSkill();
  document.getElementById('btn-clear-log').onclick = () => { inspLog.innerHTML = ''; };
  btnStranger.onclick = () => {
    freeChatUnlocked = !freeChatUnlocked;
    btnStranger.textContent = freeChatUnlocked ? '💬 好友模式 (允许文字)' : '🛡️ 陌生人模式 (严格校验)';
    btnStranger.classList.toggle('active', freeChatUnlocked);
    postTo('host', { type: 'event', event: 'visit:roomChanged', payload: getRoom('host') });
    postTo('guest', { type: 'event', event: 'visit:roomChanged', payload: getRoom('guest') });
    logLine('warn', 'ROOM MODE SWITCHED', freeChatUnlocked ? 'freeChatUnlocked = true' : 'freeChatUnlocked = false (stranger guard ON)');
  };
  btnDisconnect.onclick = () => {
    roomConnected = !roomConnected;
    btnDisconnect.textContent = roomConnected ? '⚡ 模拟断线' : '🔌 恢复连线';
    document.getElementById('host-status').textContent = roomConnected ? '已连入房间' : '已断线';
    document.getElementById('guest-status').textContent = roomConnected ? '已连入房间' : '已断线';
    postTo('host', { type: 'event', event: 'visit:roomChanged', payload: getRoom('host') });
    postTo('guest', { type: 'event', event: 'visit:roomChanged', payload: getRoom('guest') });
    logLine(roomConnected ? 'ok' : 'err', 'CONNECTION', roomConnected ? 'Reconnected' : 'Simulated network disconnect');
  };
  document.getElementById('sim-key-l').onclick = () => postTo('stage', { type: 'event', event: 'keyPulse', payload: { hand: 'L', zone: 0, ts: Date.now() } });
  document.getElementById('sim-key-r').onclick = () => postTo('stage', { type: 'event', event: 'keyPulse', payload: { hand: 'R', zone: 2, ts: Date.now() } });
  document.getElementById('sim-pet-head').onclick = () => postTo('stage', { type: 'event', event: 'interact', payload: { zone: 'head', ts: Date.now() } });
  document.getElementById('sim-pet-treat').onclick = () => postTo('stage', { type: 'event', event: 'interact', payload: { zone: 'treat', extra: 'tuna', ts: Date.now() } });
  document.getElementById('sim-privacy').onclick = () => {
    privacyActive = !privacyActive;
    postTo('stage', { type: 'event', event: 'privacyChanged', payload: { active: privacyActive, ts: Date.now() } });
    if (privacyActive) { vStage.acquired = false; vStage.prop = null; stageReadout.textContent = 'Stage: PRIVACY PAUSED'; }
    logLine('warn', 'privacyChanged', 'active=' + privacyActive);
  };
  document.getElementById('sim-esc').onclick = () => {
    vStage.acquired = false; vStage.prop = null; vStage.preset = 'idle';
    stageReadout.textContent = 'Stage: ESC RELEASED';
    postTo('stage', { type: 'event', event: 'stageReleased', payload: { reason: 'escape' } });
    logLine('warn', 'stageReleased', 'reason=escape');
  };

  async function boot() {
    const res = await fetch('/api/skills');
    const skills = await res.json();
    skillSelect.innerHTML = '';
    for (const s of skills) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = '[v' + s.apiVersion + '] ' + s.name + ' (' + s.id + ')';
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
    for (const target of ['laser-pointer-toy', 'coop-gomoku']) {
      if (skills.some((s) => s.id === target)) {
        const b = buildSkillBundle(target);
        console.log(`[SMOKE OK] ${target}@${b.manifest.version} (${b.bundleHtml.length} chars)`);
      }
    }
    server.close(() => process.exit(0));
  }
});
