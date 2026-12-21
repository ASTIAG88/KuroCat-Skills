/**
 * 双猫象棋 · Dual-Cat Xiangqi (KCS-DUAL-XIANGQI)
 * 作者：鹿台阁 · 协议：MIT · 适配 KuroCat Skills API v3.1（客户端 v5.2.7+）
 *
 * 玩法：标准 9×10 中国象棋。串门房间里一键邀请好友，双方分别执红/黑，
 * 用各自真实 2D/3D 猫爪贴图在棋盘交叉点落子；未联机时可与内置 AI 陪练。
 *
 * 联机纪律（陌生人房零自由文本）：
 * 所有数据包只含短 ASCII 键名与 0~89 的整数坐标，例如
 *   { t: 'xq_mv', f: 84, d: 67, n: 12 }
 * 文字互动一律走宿主官方预设气泡 visit.sendBubble({ presetId })。
 */
(function () {
  'use strict';

  var E = window.XQEngine;
  var SDK = typeof window.KuroSkill !== 'undefined' ? window.KuroSkill : null;

  var RED = 1;
  var BLACK = 2;
  var TAU = Math.PI * 2;
  var STORE_KEY = 'dual_xiangqi_v1';

  var PAW_REACH = 170;
  var PAW_HOLD = 95;
  var PAW_BACK = 250;
  var PAW_TOTAL = PAW_REACH + PAW_HOLD + PAW_BACK;

  var SIDE_NAME = { 1: '红方', 2: '黑方' };

  function $(id) {
    return document.getElementById(id);
  }

  // ------------------------------------------------------------------ DOM

  var wrapEl = $('xq-board-wrap');
  var canvas = $('xq-board');
  var ctx = canvas ? canvas.getContext('2d') : null;
  var pawCanvas = $('xq-paw');
  var pawCtx = pawCanvas ? pawCanvas.getContext('2d') : null;

  var pillEl = $('xq-pill');
  var scoreEl = $('xq-score');
  var btnInvite = $('xq-btn-invite');
  var btnSolo = $('xq-btn-solo');
  var btnSound = $('xq-btn-sound');

  var bannerEl = $('xq-banner');
  var bannerTextEl = $('xq-banner-text');
  var bannerYesEl = $('xq-banner-yes');
  var bannerNoEl = $('xq-banner-no');

  var selfAvatarEl = $('xq-self-avatar');
  var selfFallbackEl = $('xq-self-fallback');
  var selfNameEl = $('xq-self-name');
  var selfSideEl = $('xq-self-side');
  var selfCapturedEl = $('xq-self-captured');

  var peerAvatarEl = $('xq-peer-avatar');
  var peerFallbackEl = $('xq-peer-fallback');
  var peerNameEl = $('xq-peer-name');
  var peerSideEl = $('xq-peer-side');
  var peerCapturedEl = $('xq-peer-captured');

  var turnEl = $('xq-turn');
  var statusEl = $('xq-status');
  var lastMoveEl = $('xq-lastmove');

  var toastEl = $('xq-toast');
  var resultEl = $('xq-result');
  var resultTitleEl = $('xq-result-title');
  var resultSubEl = $('xq-result-sub');
  var resultAgainEl = $('xq-result-again');

  var chatEl = $('xq-chat');
  var chatPresetsEl = $('xq-chat-presets');
  var chatInputEl = $('xq-chat-input');
  var chatSendEl = $('xq-chat-send');

  var btnUndo = $('xq-btn-undo');
  var btnDraw = $('xq-btn-draw');
  var btnResign = $('xq-btn-resign');
  var btnRematch = $('xq-btn-rematch');
  var btnFriend = $('xq-btn-friend');

  if (!E || !canvas || !ctx) {
    return;
  }

  // ---------------------------------------------------------------- 状态

  var G = {
    mode: 'solo', // 'solo' | 'wait' | 'live'
    role: null, // 'host' | 'guest'
    room: null,
    inviting: false,
    hostSide: RED,
    seatId: '', // 本机稳定随机座位号（12 位数字，持久化于隔离存储）
    peerSeatId: '', // 对手座位号，用于名字相同时的兜底比较
    gotSync: false, // 本局是否已收到对手的定局同步
    yielded: false, // 是否已主动让位给对手（抑制"升格"兜底，避免 host/guest 来回抖）

    board: E.initialBoard(),
    turn: RED,
    selfSide: RED,
    selected: -1,
    legal: [],
    history: [],
    repeats: {},
    halfmove: 0,
    basePly: 0,
    lastMove: null,
    over: null,
    resultCounted: false,
    inCheck: false,
    thinking: false,

    pendingUndo: 0,
    pendingRematch: false,
    pendingDraw: false,

    hover: -1,
    peerHover: -1,
    muted: false,
    stats: { wins: 0, losses: 0, draws: 0 },

    selfName: '我',
    peerName: '好友猫',
    selfAvatar: '',
    peerAvatar: '',
    selfPaw: '',
    peerPaw: '',

    geom: null,
    imgCache: {},

    askYes: null,
    askNo: null,
  };

  // ---------------------------------------------------------------- 工具

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : Number(v);
    return isFinite(n) ? n : fallback;
  }

  function sideName(side) {
    return side === BLACK ? '黑方' : '红方';
  }

  function absPlies() {
    return G.basePly + G.history.length;
  }

  function toast(text, ms) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.remove('hidden');
    if (G.toastTimer) window.clearTimeout(G.toastTimer);
    G.toastTimer = window.setTimeout(function () {
      toastEl.classList.add('hidden');
    }, ms || 2200);
  }

  function showBanner(text, onYes, onNo, yesLabel, noLabel) {
    if (!bannerEl) return;
    bannerTextEl.textContent = text;
    bannerYesEl.textContent = yesLabel || '接受';
    bannerNoEl.textContent = noLabel || '拒绝';
    G.askYes = onYes || null;
    G.askNo = onNo || null;
    bannerEl.classList.remove('hidden');
  }

  function hideBanner() {
    if (!bannerEl) return;
    bannerEl.classList.add('hidden');
    G.askYes = null;
    G.askNo = null;
  }

  // ---------------------------------------------------------------- 音效

  var Sfx = (function () {
    var actx = null;

    function ensure() {
      if (G.muted) return null;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!actx) actx = new AC();
        if (actx.state === 'suspended' && actx.resume) actx.resume();
        return actx;
      } catch (err) {
        return null;
      }
    }

    function tone(freq, dur, type, gain, endFreq) {
      var ac = ensure();
      if (!ac) return;
      try {
        var t0 = ac.currentTime;
        var osc = ac.createOscillator();
        var gainNode = ac.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
        gainNode.gain.setValueAtTime(0.0001, t0);
        gainNode.gain.linearRampToValueAtTime(gain, t0 + 0.008);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gainNode);
        gainNode.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      } catch (err) {
        // 静默失败即可，音效不是关键路径
      }
    }

    return {
      play: function (kind) {
        if (G.muted) return;
        if (kind === 'select') {
          tone(760, 0.05, 'sine', 0.05);
        } else if (kind === 'move') {
          tone(300, 0.09, 'triangle', 0.13, 168);
          tone(520, 0.04, 'sine', 0.04);
        } else if (kind === 'capture') {
          tone(196, 0.16, 'square', 0.1, 118);
          tone(92, 0.2, 'sawtooth', 0.05, 58);
        } else if (kind === 'check') {
          tone(720, 0.09, 'square', 0.06);
          window.setTimeout(function () {
            tone(980, 0.12, 'square', 0.06);
          }, 100);
        } else if (kind === 'win') {
          var notes = [523, 659, 784, 1047];
          for (var i = 0; i < notes.length; i++) {
            (function (f, idx) {
              window.setTimeout(function () {
                tone(f, 0.22, 'triangle', 0.09);
              }, idx * 110);
            })(notes[i], i);
          }
        } else if (kind === 'lose') {
          tone(420, 0.3, 'sine', 0.08, 210);
        } else {
          tone(660, 0.08, 'sine', 0.06);
        }
      },
    };
  })();

  // ------------------------------------------------------- 画布尺寸与绘制

  function sizeCanvas(cv, c2d, w, h, dpr) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    if (c2d) c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function layout() {
    if (!wrapEl) return;
    var rect = wrapEl.getBoundingClientRect();
    var w = Math.max(160, rect.width);
    var h = Math.max(180, rect.height);
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var step = Math.min(w / 9.75, h / 10.75);
    G.geom = {
      w: w,
      h: h,
      dpr: dpr,
      step: step,
      ox: (w - step * 8) / 2,
      oy: (h - step * 9) / 2,
    };
    sizeCanvas(canvas, ctx, w, h, dpr);
    if (pawCanvas && pawCtx) sizeCanvas(pawCanvas, pawCtx, w, h, dpr);
    requestDraw();
  }

  var drawQueued = false;
  function requestDraw() {
    if (drawQueued) return;
    drawQueued = true;
    window.requestAnimationFrame(function () {
      drawQueued = false;
      draw();
    });
  }

  function roundRectPath(c2d, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    c2d.beginPath();
    c2d.moveTo(x + radius, y);
    c2d.lineTo(x + w - radius, y);
    c2d.quadraticCurveTo(x + w, y, x + w, y + radius);
    c2d.lineTo(x + w, y + h - radius);
    c2d.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    c2d.lineTo(x + radius, y + h);
    c2d.quadraticCurveTo(x, y + h, x, y + h - radius);
    c2d.lineTo(x, y + radius);
    c2d.quadraticCurveTo(x, y, x + radius, y);
    c2d.closePath();
  }

  var MARK_POINTS = [
    [2, 1],
    [2, 7],
    [7, 1],
    [7, 7],
    [3, 0],
    [3, 2],
    [3, 4],
    [3, 6],
    [3, 8],
    [6, 0],
    [6, 2],
    [6, 4],
    [6, 6],
    [6, 8],
  ];

  function drawPositionMark(c2d, x, y, step, r, c) {
    var off = step * 0.12;
    var len = step * 0.15;
    var quads = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (var i = 0; i < quads.length; i++) {
      var sx = quads[i][0];
      var sy = quads[i][1];
      if (c + sx < 0 || c + sx > 8) continue;
      if (r + sy < 0 || r + sy > 9) continue;
      var px = x + sx * off;
      var py = y + sy * off;
      c2d.beginPath();
      c2d.moveTo(px + sx * len, py);
      c2d.lineTo(px, py);
      c2d.lineTo(px, py + sy * len);
      c2d.stroke();
    }
  }

  function drawBoardSurface(c2d) {
    var g = G.geom;
    var step = g.step;
    var ox = g.ox;
    var oy = g.oy;
    var pad = step * 0.56;
    var bx = ox - pad;
    var by = oy - pad;
    var bw = step * 8 + pad * 2;
    var bh = step * 9 + pad * 2;

    var bg = c2d.createLinearGradient(bx, by, bx + bw, by + bh);
    bg.addColorStop(0, '#f8ead0');
    bg.addColorStop(0.42, '#f0d9ae');
    bg.addColorStop(1, '#e3bf88');
    roundRectPath(c2d, bx, by, bw, bh, Math.min(20, step * 0.34));
    c2d.fillStyle = bg;
    c2d.fill();

    c2d.save();
    roundRectPath(c2d, bx, by, bw, bh, Math.min(20, step * 0.34));
    c2d.clip();
    var sheen = c2d.createLinearGradient(bx, by, bx, by + bh);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(120, 78, 30, 0.08)');
    c2d.fillStyle = sheen;
    c2d.fillRect(bx, by, bw, bh);
    c2d.restore();

    c2d.strokeStyle = 'rgba(122, 84, 42, 0.32)';
    c2d.lineWidth = 1;
    roundRectPath(c2d, bx + 0.5, by + 0.5, bw - 1, bh - 1, Math.min(20, step * 0.34));
    c2d.stroke();

    // 网格
    c2d.save();
    c2d.strokeStyle = 'rgba(94, 61, 27, 0.66)';
    c2d.lineWidth = Math.max(1, step * 0.022);
    c2d.lineCap = 'round';
    for (var r = 0; r < 10; r++) {
      c2d.beginPath();
      c2d.moveTo(ox, oy + r * step);
      c2d.lineTo(ox + step * 8, oy + r * step);
      c2d.stroke();
    }
    for (var c = 0; c < 9; c++) {
      var x = ox + c * step;
      c2d.beginPath();
      if (c === 0 || c === 8) {
        c2d.moveTo(x, oy);
        c2d.lineTo(x, oy + step * 9);
      } else {
        c2d.moveTo(x, oy);
        c2d.lineTo(x, oy + step * 4);
        c2d.moveTo(x, oy + step * 5);
        c2d.lineTo(x, oy + step * 9);
      }
      c2d.stroke();
    }

    // 外框
    c2d.lineWidth = Math.max(1.4, step * 0.05);
    c2d.strokeRect(ox - step * 0.15, oy - step * 0.15, step * 8 + step * 0.3, step * 9 + step * 0.3);

    // 九宫
    c2d.lineWidth = Math.max(1, step * 0.022);
    c2d.beginPath();
    c2d.moveTo(ox + step * 3, oy);
    c2d.lineTo(ox + step * 5, oy + step * 2);
    c2d.moveTo(ox + step * 5, oy);
    c2d.lineTo(ox + step * 3, oy + step * 2);
    c2d.moveTo(ox + step * 3, oy + step * 7);
    c2d.lineTo(ox + step * 5, oy + step * 9);
    c2d.moveTo(ox + step * 5, oy + step * 7);
    c2d.lineTo(ox + step * 3, oy + step * 9);
    c2d.stroke();

    // 兵行 / 炮位标记
    c2d.lineWidth = Math.max(1, step * 0.02);
    for (var m = 0; m < MARK_POINTS.length; m++) {
      var mr = MARK_POINTS[m][0];
      var mc = MARK_POINTS[m][1];
      drawPositionMark(c2d, ox + mc * step, oy + mr * step, step, mr, mc);
    }
    c2d.restore();

    // 楚河汉界
    c2d.save();
    c2d.fillStyle = 'rgba(112, 74, 32, 0.52)';
    c2d.font = '600 ' + (step * 0.4).toFixed(1) + 'px "STKaiti","KaiTi","Songti SC",serif';
    c2d.textAlign = 'center';
    c2d.textBaseline = 'middle';
    var riverY = oy + step * 4.5;
    c2d.fillText('楚 河', ox + step * 2, riverY);
    c2d.fillText('汉 界', ox + step * 6, riverY);
    c2d.restore();
  }

  // 视角归一化：无论执红还是执黑，自己的棋子永远画在下方（黑方视角整盘 180° 翻转）
  function isFlip() {
    return G.selfSide === BLACK;
  }

  function viewCol(sq) {
    return isFlip() ? 8 - E.colOf(sq) : E.colOf(sq);
  }

  function viewRow(sq) {
    return isFlip() ? 9 - E.rowOf(sq) : E.rowOf(sq);
  }

  function drawPiece(c2d, sq, v) {
    var g = G.geom;
    var step = g.step;
    var x = g.ox + viewCol(sq) * step;
    var y = g.oy + viewRow(sq) * step;
    var rad = step * 0.452;
    var color = E.colorOf(v) === RED ? '#b3261e' : '#26221d';

    c2d.save();
    c2d.shadowColor = 'rgba(88, 56, 22, 0.3)';
    c2d.shadowBlur = step * 0.14;
    c2d.shadowOffsetY = step * 0.05;
    var grad = c2d.createRadialGradient(x - rad * 0.34, y - rad * 0.38, rad * 0.16, x, y, rad);
    grad.addColorStop(0, '#fffdf7');
    grad.addColorStop(0.55, '#f9eed8');
    grad.addColorStop(1, '#e6cba1');
    c2d.beginPath();
    c2d.arc(x, y, rad, 0, TAU);
    c2d.fillStyle = grad;
    c2d.fill();
    c2d.restore();

    c2d.beginPath();
    c2d.arc(x, y, rad * 0.985, 0, TAU);
    c2d.strokeStyle = 'rgba(122, 86, 46, 0.5)';
    c2d.lineWidth = Math.max(1, step * 0.02);
    c2d.stroke();

    c2d.save();
    c2d.globalAlpha = 0.72;
    c2d.beginPath();
    c2d.arc(x, y, rad * 0.8, 0, TAU);
    c2d.strokeStyle = color;
    c2d.lineWidth = Math.max(1, step * 0.026);
    c2d.stroke();
    c2d.restore();

    c2d.fillStyle = color;
    c2d.font = '700 ' + (step * 0.5).toFixed(1) + 'px "STKaiti","KaiTi","Songti SC","SimSun",serif';
    c2d.textAlign = 'center';
    c2d.textBaseline = 'middle';
    c2d.fillText(E.GLYPH[E.colorOf(v)][E.typeOf(v)], x, y + step * 0.015);
  }

  function drawCornerMarker(c2d, sq, color) {
    var g = G.geom;
    var step = g.step;
    var x = g.ox + viewCol(sq) * step;
    var y = g.oy + viewRow(sq) * step;
    var rad = step * 0.52;
    var len = step * 0.17;
    var quads = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    c2d.save();
    c2d.strokeStyle = color;
    c2d.lineWidth = Math.max(1.4, step * 0.036);
    c2d.lineCap = 'round';
    for (var i = 0; i < quads.length; i++) {
      var sx = quads[i][0];
      var sy = quads[i][1];
      var cx = x + sx * rad;
      var cy = y + sy * rad;
      c2d.beginPath();
      c2d.moveTo(cx - sx * len, cy);
      c2d.lineTo(cx, cy);
      c2d.lineTo(cx, cy - sy * len);
      c2d.stroke();
    }
    c2d.restore();
  }

  function drawRing(c2d, sq, radiusFactor, color, width, dashed) {
    var g = G.geom;
    var x = g.ox + viewCol(sq) * g.step;
    var y = g.oy + viewRow(sq) * g.step;
    c2d.save();
    if (dashed) c2d.setLineDash([g.step * 0.12, g.step * 0.1]);
    c2d.beginPath();
    c2d.arc(x, y, g.step * radiusFactor, 0, TAU);
    c2d.strokeStyle = color;
    c2d.lineWidth = width;
    c2d.stroke();
    c2d.restore();
  }

  function draw() {
    if (!ctx || !G.geom) return;
    var g = G.geom;
    var step = g.step;

    ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    ctx.clearRect(0, 0, g.w, g.h);
    drawBoardSurface(ctx);

    // 上一步落点
    if (G.lastMove) {
      drawCornerMarker(ctx, G.lastMove.from, 'rgba(150, 104, 48, 0.5)');
      drawCornerMarker(ctx, G.lastMove.to, 'rgba(179, 38, 30, 0.72)');
    }

    // 可落点提示
    for (var i = 0; i < G.legal.length; i++) {
      var target = G.legal[i].to;
      var tx = g.ox + viewCol(target) * step;
      var ty = g.oy + viewRow(target) * step;
      if (G.board[target]) {
        drawRing(ctx, target, 0.5, 'rgba(179, 38, 30, 0.55)', Math.max(1.4, step * 0.036), true);
      } else {
        ctx.beginPath();
        ctx.arc(tx, ty, step * 0.1, 0, TAU);
        ctx.fillStyle = 'rgba(179, 38, 30, 0.34)';
        ctx.fill();
      }
    }

    // 棋子
    for (var sq = 0; sq < 90; sq++) {
      if (G.board[sq]) drawPiece(ctx, sq, G.board[sq]);
    }

    // 选中
    if (G.selected >= 0 && G.board[G.selected]) {
      drawRing(ctx, G.selected, 0.53, 'rgba(205, 146, 42, 0.95)', Math.max(2, step * 0.055));
      ctx.save();
      ctx.globalAlpha = 0.28;
      drawRing(ctx, G.selected, 0.55, 'rgba(240, 196, 96, 0.9)', step * 0.13);
      ctx.restore();
    }

    // 悬停
    if (G.hover >= 0 && G.hover !== G.selected && G.board[G.hover]) {
      drawRing(ctx, G.hover, 0.46, 'rgba(70, 60, 45, 0.28)', Math.max(1.2, step * 0.03));
    }

    // 对手悬停环
    if (G.peerHover >= 0 && G.peerHover < 90 && G.mode === 'live') {
      drawRing(ctx, G.peerHover, 0.5, 'rgba(52, 112, 190, 0.62)', Math.max(1.6, step * 0.04), true);
    }

    // 将军警示
    if (G.inCheck && !G.over) {
      var kingSq = E.findKing(G.board, G.turn);
      if (kingSq >= 0) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        drawRing(ctx, kingSq, 0.6, 'rgba(214, 48, 32, 0.8)', Math.max(2, step * 0.06));
        ctx.restore();
      }
    }
  }

  // ------------------------------------------------------------ 猫爪动画

  var pawAnim = null;
  var pawRunning = false;

  function preloadImage(url) {
    if (!url || typeof url !== 'string' || url.indexOf('data:image/') !== 0) return null;
    if (!G.imgCache[url]) {
      var img = new Image();
      img.src = url;
      G.imgCache[url] = img;
    }
    return G.imgCache[url];
  }

  function pawSprite(isSelf) {
    var img = preloadImage(isSelf ? G.selfPaw : G.peerPaw);
    if (img && img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  var pawRootCache = Object.create(null);
  var PAW_ANGLE = { top: -Math.PI / 2, right: 0, bottom: Math.PI / 2, left: Math.PI };

  // 手臂贴图哪一端是"腕"：爪垫一端更实更宽（alpha 更高），腕端常渐隐
  function pawRootOf(img, url) {
    if (url && pawRootCache[url]) return pawRootCache[url];
    var root = 'top';
    try {
      var w = 48;
      var h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
      if (img.naturalHeight > img.naturalWidth && h > 160) {
        h = 160;
      }
      var off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      var oc = off.getContext('2d');
      oc.drawImage(img, 0, 0, w, h);
      var data = oc.getImageData(0, 0, w, h).data;
      var vertical = img.naturalHeight >= img.naturalWidth;
      var bandY = Math.max(1, Math.round(h * 0.25));
      var bandX = Math.max(1, Math.round(w * 0.25));
      var sTop = 0;
      var sBottom = 0;
      var sLeft = 0;
      var sRight = 0;
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var a = data[(y * w + x) * 4 + 3];
          if (a <= 20) continue;
          if (y < bandY) sTop += a;
          if (y >= h - bandY) sBottom += a;
          if (x < bandX) sLeft += a;
          if (x >= w - bandX) sRight += a;
        }
      }
      if (vertical) {
        // 下端更实 = 爪垫在下 => 腕在上
        root = sBottom >= sTop ? 'top' : 'bottom';
      } else {
        root = sRight >= sLeft ? 'left' : 'right';
      }
    } catch (err) {
      root = 'top';
    }
    if (url) pawRootCache[url] = root;
    return root;
  }

  function clearPaw() {
    if (!pawCtx || !G.geom) return;
    pawCtx.setTransform(1, 0, 0, 1, 0, 0);
    pawCtx.clearRect(0, 0, pawCanvas.width, pawCanvas.height);
  }

  function startPaw(from, to, isSelf) {
    pawAnim = { from: from, to: to, isSelf: isSelf, start: performance.now() };
    if (!pawRunning) {
      pawRunning = true;
      window.requestAnimationFrame(pawFrame);
    }
  }

  function pawFrame(ts) {
    if (!pawAnim) {
      pawRunning = false;
      clearPaw();
      return;
    }
    var elapsed = ts - pawAnim.start;
    if (elapsed >= PAW_TOTAL) {
      pawAnim = null;
      pawRunning = false;
      clearPaw();
      return;
    }
    drawPaw(elapsed);
    window.requestAnimationFrame(pawFrame);
  }

  function drawPaw(elapsed) {
    if (!pawCtx || !G.geom || !pawAnim) return;
    var g = G.geom;
    var step = g.step;
    var tx = g.ox + viewCol(pawAnim.to) * step;
    var ty = g.oy + viewRow(pawAnim.to) * step;

    var ease = 0;
    var lift = 0;
    var alpha = 1;
    var squash = 0;

    if (elapsed < PAW_REACH) {
      var u = elapsed / PAW_REACH;
      ease = 1 - Math.pow(1 - u, 3);
      alpha = Math.min(1, u * 3);
      lift = step * 0.9 * (1 - ease);
      squash = Math.sin(u * Math.PI) * 0.05;
    } else if (elapsed < PAW_REACH + PAW_HOLD) {
      var hu = (elapsed - PAW_REACH) / PAW_HOLD;
      squash = Math.sin(hu * Math.PI) * 0.14;
    } else {
      var ru = (elapsed - PAW_REACH - PAW_HOLD) / PAW_BACK;
      lift = -step * 0.5 * ru;
      alpha = Math.max(0, 1 - ru);
      squash = 0;
    }

    // 己方的爪子从自己那一侧（红在下方、黑在上方）伸进来，收回时沿原路退出
    var sideSign = pawAnim.isSelf ? 1 : -1;

    pawCtx.setTransform(1, 0, 0, 1, 0, 0);
    pawCtx.clearRect(0, 0, pawCanvas.width, pawCanvas.height);
    pawCtx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);

    var sprite = pawSprite(pawAnim.isSelf);
    var root = sprite ? pawRootOf(sprite, pawAnim.isSelf ? G.selfPaw : G.peerPaw) : 'bottom';
    var targetAngle = pawAnim.isSelf ? Math.PI / 2 : -Math.PI / 2;
    var rot = targetAngle - PAW_ANGLE[root];

    pawCtx.save();
    pawCtx.globalAlpha = alpha;
    pawCtx.translate(tx, ty + lift * sideSign);
    pawCtx.rotate(rot);

    if (sprite) {
      // 以"爪垫直径 ≈ 一格"为基准缩放，腕部沿根方向延伸到棋盘之外
      var padSize = step * 0.95 * (1 - squash * 0.35);
      var k = padSize / Math.min(sprite.naturalWidth, sprite.naturalHeight);
      var dw = sprite.naturalWidth * k;
      var dh = sprite.naturalHeight * k;
      var maxLen = step * 4.6;
      if (dh > maxLen) {
        dw = dw * (maxLen / dh);
        dh = maxLen;
      }
      var alongLen = sprite.naturalHeight >= sprite.naturalWidth ? dh : dw;
      // 让爪垫中心正好压在落点格上，腕部朝自己一侧伸出
      pawCtx.translate(0, padSize / 2 - alongLen / 2);
      pawCtx.shadowColor = 'rgba(70, 44, 18, 0.22)';
      pawCtx.shadowBlur = step * 0.14;
      pawCtx.shadowOffsetY = step * 0.04;
      pawCtx.drawImage(sprite, -dw / 2, -dh / 2, dw, dh);
    } else {
      pawCtx.translate(0, step * 0.06);
      drawFallbackPaw(pawCtx, step, squash, pawAnim.isSelf);
    }
    pawCtx.restore();
  }

  function drawFallbackPaw(c2d, step, squash, isSelf) {
    var padR = step * 0.23 * (1 + squash);
    var fur = isSelf ? '#fdf2df' : '#f4e6d2';
    var line = 'rgba(118, 84, 46, 0.42)';

    c2d.save();
    c2d.shadowColor = 'rgba(70, 44, 18, 0.22)';
    c2d.shadowBlur = step * 0.14;
    c2d.shadowOffsetY = step * 0.04;
    c2d.fillStyle = fur;
    c2d.strokeStyle = line;
    c2d.lineWidth = Math.max(1, step * 0.02);

    c2d.beginPath();
    c2d.ellipse(0, -step * 0.02, padR * 1.12, padR * 0.94, 0, 0, TAU);
    c2d.fill();
    c2d.stroke();

    var toes = [
      [-0.78, 0.62, 0.4],
      [-0.28, 0.9, 0.42],
      [0.28, 0.9, 0.42],
      [0.78, 0.62, 0.4],
    ];
    for (var i = 0; i < toes.length; i++) {
      c2d.beginPath();
      c2d.ellipse(
        toes[i][0] * padR,
        -step * 0.02 - toes[i][1] * padR,
        padR * toes[i][2],
        padR * toes[i][2] * 1.15,
        0,
        0,
        TAU,
      );
      c2d.fill();
      c2d.stroke();
    }
    c2d.restore();
  }

  // ------------------------------------------------------------- 头像绑定

  function setAvatar(imgEl, fallbackEl, url) {
    if (!imgEl || !fallbackEl) return;
    if (url && typeof url === 'string' && url.indexOf('data:image/') === 0) {
      imgEl.src = url;
      imgEl.classList.remove('hidden');
      fallbackEl.classList.add('hidden');
    } else {
      imgEl.removeAttribute('src');
      imgEl.classList.add('hidden');
      fallbackEl.classList.remove('hidden');
    }
  }

  function bindRoomAvatars() {
    var room = G.room;
    var self = room && room.self ? room.self : null;
    var peer = room && room.peer ? room.peer : null;

    if (self) {
      if (typeof self.nick === 'string' && self.nick.trim()) G.selfName = self.nick.trim();
      if (typeof self.avatarDataUrl === 'string' && self.avatarDataUrl.indexOf('data:image/') === 0) {
        G.selfAvatar = self.avatarDataUrl;
      }
      if (typeof self.pawDataUrl === 'string' && self.pawDataUrl.indexOf('data:image/') === 0) {
        G.selfPaw = self.pawDataUrl;
      }
    }
    if (peer) {
      if (typeof peer.nick === 'string' && peer.nick.trim()) G.peerName = peer.nick.trim();
      else G.peerName = '好友猫';
      if (typeof peer.avatarDataUrl === 'string' && peer.avatarDataUrl.indexOf('data:image/') === 0) {
        G.peerAvatar = peer.avatarDataUrl;
      } else {
        G.peerAvatar = '';
      }
      if (typeof peer.pawDataUrl === 'string' && peer.pawDataUrl.indexOf('data:image/') === 0) {
        G.peerPaw = peer.pawDataUrl;
      } else {
        G.peerPaw = '';
      }
    }
    preloadImage(G.peerPaw);
    preloadImage(G.selfPaw);
    setAvatar(selfAvatarEl, selfFallbackEl, G.selfAvatar);
    setAvatar(peerAvatarEl, peerFallbackEl, G.peerAvatar);
  }

  // ------------------------------------------------------------- 界面刷新

  function capturedCount(side) {
    var n = 0;
    for (var i = 0; i < G.history.length; i++) {
      if (G.history[i].color === side && G.history[i].cap) n++;
    }
    return n;
  }

  function refreshChrome() {
    var myTurn = G.turn === G.selfSide;
    var room = G.room;

    // 顶部形态
    if (G.mode === 'live') {
      pillEl.textContent = '● 联机中 · ' + ((room && room.peer && room.peer.nick) || '好友');
      pillEl.classList.remove('is-demo');
    } else if (G.mode === 'wait') {
      pillEl.textContent = G.inviting ? '⏳ 等待好友接受…' : '⏳ 等待联机开局';
      pillEl.classList.add('is-demo');
    } else if (!SDK) {
      pillEl.textContent = '🧪 预览模式';
      pillEl.classList.add('is-demo');
    } else {
      pillEl.textContent = '🐾 单人 AI 陪练';
      pillEl.classList.add('is-demo');
    }

    scoreEl.textContent = '胜 ' + G.stats.wins + ' · 负 ' + G.stats.losses + ' · 和 ' + G.stats.draws;

    // 席位
    selfNameEl.textContent = G.selfName || '我';
    peerNameEl.textContent = (room && room.peer && room.peer.nick) || G.peerName || '好友猫';
    selfSideEl.textContent = sideName(G.selfSide);
    selfSideEl.className = 'xq-side-tag ' + (G.selfSide === RED ? 'is-red' : 'is-black');
    peerSideEl.textContent = sideName(E.other(G.selfSide));
    peerSideEl.className = 'xq-side-tag ' + (G.selfSide === RED ? 'is-black' : 'is-red');

    var selfCap = capturedCount(G.selfSide);
    var peerCap = capturedCount(E.other(G.selfSide));
    selfCapturedEl.textContent = selfCap ? '得子 ' + selfCap : '';
    peerCapturedEl.textContent = peerCap ? '得子 ' + peerCap : '';

    // 行棋指示
    turnEl.className = 'xq-turn';
    if (G.over) {
      turnEl.textContent = G.over.winner === 0 ? '和棋' : sideName(G.over.winner) + '胜';
    } else if (G.mode === 'wait') {
      turnEl.textContent = '等待开局';
    } else if (G.thinking) {
      turnEl.textContent = 'AI 思考中…';
    } else {
      turnEl.textContent = sideName(G.turn) + (myTurn ? ' · 你' : ' · 对手');
      turnEl.className = 'xq-turn ' + (G.turn === RED ? 'is-red' : 'is-black');
      if (G.inCheck) {
        turnEl.textContent = '将军！' + sideName(G.turn) + '应将';
        turnEl.className = 'xq-turn is-check';
      }
    }

    // 状态行
    if (G.over) {
      statusEl.textContent = resultText(G.over) + ' · 点「再来一局」继续';
    } else if (G.mode === 'wait') {
      statusEl.textContent = G.inviting ? '已发出邀请，等待好友加入…' : '好友就在房间，点「邀请好友」开局';
    } else if (G.thinking) {
      statusEl.textContent = 'AI 陪练正在思考…';
    } else if (myTurn) {
      statusEl.textContent = G.selected >= 0 ? '再点一个高亮落点即可落子' : '点选你的棋子，再点落点';
    } else {
      statusEl.textContent = '等待对手走棋…';
    }

    var last = G.history.length ? G.history[G.history.length - 1] : null;
    lastMoveEl.textContent = last ? '第 ' + absPlies() + ' 手 · ' + last.notation : '';

    // 按钮态
    btnInvite.classList.toggle('hidden', G.mode === 'live');
    btnInvite.disabled = !room || !SDK;
    btnInvite.textContent = G.inviting ? '取消邀请' : '邀请好友';
    btnInvite.title = room ? '向当前串门好友发起象棋邀请' : '请先进入串门房间';

    btnSolo.classList.toggle('hidden', G.mode === 'solo');
    btnUndo.disabled = G.over ? true : G.mode === 'wait';
    btnDraw.disabled = !!G.over || G.mode === 'wait';
    btnResign.disabled = !!G.over || G.mode === 'wait';
    btnRematch.disabled = false;

    var friendState = room && room.friendState;
    var showFriend = !!room && typeof friendState === 'string' && friendState !== 'friends';
    btnFriend.classList.toggle('hidden', !showFriend);
    if (friendState === 'received') btnFriend.textContent = '同意好友';
    else if (friendState === 'sent') btnFriend.textContent = '已申请';
    else if (friendState === 'declined') btnFriend.textContent = '再加好友';
    else btnFriend.textContent = '加好友';

    // 气泡区
    var canChat = !!room;
    chatEl.classList.toggle('hidden', !canChat);
    var freeChat = !!(room && room.freeChatUnlocked);
    chatInputEl.classList.toggle('hidden', !freeChat);
    chatSendEl.classList.toggle('hidden', !freeChat);

    btnSound.textContent = G.muted ? '🔇' : '🔊';
    btnSound.title = G.muted ? '音效已静音' : '点击静音';
  }

  function refreshAll() {
    G.inCheck = E.isInCheck(G.board, G.turn);
    refreshChrome();
    requestDraw();
  }

  function reasonText(reason) {
    if (reason === 'checkmate') return '将死';
    if (reason === 'stalemate') return '困毙无着';
    if (reason === 'repetition') return '三次重复局面';
    if (reason === 'fifty') return '自然限着 60 回合';
    if (reason === 'resign') return '认输';
    if (reason === 'drawAgree') return '双方同意';
    if (reason === 'peerLeft') return '对方离开';
    return '终局';
  }

  function resultText(st) {
    if (!st) return '';
    if (st.winner === 0) return '和棋 · ' + reasonText(st.reason);
    if (st.winner === G.selfSide) return '你赢了 · ' + reasonText(st.reason);
    return '你输了 · ' + reasonText(st.reason);
  }

  function showResult(st) {
    if (!resultEl) return;
    resultTitleEl.textContent = st.winner === 0 ? '和 棋' : st.winner === G.selfSide ? '你 赢 了' : '你 输 了';
    resultSubEl.textContent = reasonText(st.reason) + (st.winner ? ' · ' + sideName(st.winner) + '胜' : '');
    resultEl.classList.remove('hidden');
  }

  function hideResult() {
    if (resultEl) resultEl.classList.add('hidden');
  }

  // --------------------------------------------------------------- 对局

  function resetGame(opts) {
    var options = opts || {};
    G.board = E.initialBoard();
    G.turn = RED;
    G.selected = -1;
    G.legal = [];
    G.history = [];
    G.repeats = {};
    G.halfmove = 0;
    G.basePly = 0;
    G.lastMove = null;
    G.over = null;
    G.resultCounted = false;
    G.inCheck = false;
    G.thinking = false;
    G.pendingUndo = 0;
    G.pendingRematch = false;
    G.pendingDraw = false;
    G.hover = -1;
    G.peerHover = -1;
    if (options.selfSide === RED || options.selfSide === BLACK) G.selfSide = options.selfSide;
    G.repeats[E.positionKey(G.board, G.turn)] = 1;
    hideResult();
    refreshAll();
  }

  function canAct() {
    if (G.over) return false;
    if (G.mode === 'wait') return false;
    if (G.thinking) return false;
    return G.turn === G.selfSide;
  }

  function maybeAi() {
    if (G.mode !== 'solo' || G.over || G.thinking) return;
    if (G.turn === G.selfSide) return;
    G.thinking = true;
    refreshChrome();
    window.setTimeout(function () {
      if (G.mode !== 'solo' || G.over) {
        G.thinking = false;
        return;
      }
      var result = E.searchBestMove(G.board, G.turn, { depth: 3, timeMs: 620 });
      G.thinking = false;
      if (result && result.move) {
        commitMove(result.move.from, result.move.to, { remote: true });
      } else {
        settle({ over: true, winner: G.selfSide, reason: 'stalemate' });
      }
    }, 240);
  }

  function commitMove(from, to, opts) {
    var options = opts || {};
    var piece = G.board[from];
    if (!piece) return false;
    var mover = E.colorOf(piece);
    if (mover !== G.turn) return false;

    var notation = E.moveNotation(G.board, { from: from, to: to });
    var captured = E.applyMove(G.board, { from: from, to: to });

    G.history.push({
      from: from,
      to: to,
      cap: captured || 0,
      piece: piece,
      notation: notation,
      color: mover,
    });
    G.halfmove = captured ? 0 : G.halfmove + 1;
    G.turn = E.other(G.turn);

    var key = E.positionKey(G.board, G.turn);
    G.repeats[key] = (G.repeats[key] || 0) + 1;

    G.lastMove = { from: from, to: to };
    G.selected = -1;
    G.legal = [];
    G.hover = -1;
    G.peerHover = -1;

    if (!options.quiet) {
      startPaw(from, to, mover === G.selfSide);
      Sfx.play(captured ? 'capture' : 'move');
    }

    if (G.mode === 'live' && mover === G.selfSide && !options.remote) {
      sendRelay({ t: 'xq_mv', f: from, d: to, n: absPlies() - 1 });
    }

    refreshAll();
    settle();
    return true;
  }

  function settle(forced) {
    var st = forced || evaluateStatus();
    if (!st.over) {
      if (st.inCheck) Sfx.play('check');
      maybeAi();
      G.inCheck = !!st.inCheck;
      refreshChrome();
      requestDraw();
      return;
    }

    G.over = st;
    G.inCheck = !!st.inCheck;
    G.selected = -1;
    G.legal = [];
    showResult(st);
    if (!G.resultCounted) {
      G.resultCounted = true;
      recordResult(st);
    }
    refreshAll();
  }

  function evaluateStatus() {
    var legal = E.generateLegalMoves(G.board, G.turn);
    var inCheck = E.isInCheck(G.board, G.turn);
    if (!legal.length) {
      return {
        over: true,
        winner: E.other(G.turn),
        reason: inCheck ? 'checkmate' : 'stalemate',
        inCheck: inCheck,
      };
    }
    var key = E.positionKey(G.board, G.turn);
    if ((G.repeats[key] || 0) >= 3) {
      return { over: true, winner: 0, reason: 'repetition', inCheck: inCheck };
    }
    if (G.halfmove >= 120) {
      return { over: true, winner: 0, reason: 'fifty', inCheck: inCheck };
    }
    return { over: false, inCheck: inCheck };
  }

  function recordResult(st) {
    if (st.winner === 0) {
      G.stats.draws += 1;
      Sfx.play('notice');
    } else if (st.winner === G.selfSide) {
      G.stats.wins += 1;
      Sfx.play('win');
      celebrate();
    } else {
      G.stats.losses += 1;
      Sfx.play('lose');
      comfort();
    }
    saveStats();
    refreshChrome();
  }

  function celebrate() {
    try {
      if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('cheer', { durationMs: 2600 })).catch(function () {});
      }
      if (SDK && SDK.pet && typeof SDK.pet.playSfx === 'function') {
        Promise.resolve(SDK.pet.playSfx('chime')).catch(function () {});
      }
      if (SDK && SDK.bubble && typeof SDK.bubble.show === 'function') {
        Promise.resolve(
          SDK.bubble.show({
            icon: '🏆',
            title: '象棋赢啦喵！',
            sub: G.mode === 'live' ? '双猫象棋 · 联机对弈' : '双猫象棋 · 战胜 AI 陪练',
            accent: 'amber',
            ttlMs: 4200,
          }),
        ).catch(function () {});
      }
    } catch (err) {
      // 宿主接口异常不影响对局
    }
  }

  function comfort() {
    try {
      if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('curious', { durationMs: 2200 })).catch(function () {});
      }
    } catch (err) {
      // 同上
    }
  }

  // ---------------------------------------------------------- 落子与选中

  function cellFromPoint(clientX, clientY) {
    if (!G.geom) return -1;
    var rect = canvas.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    var g = G.geom;
    var c = Math.round((x - g.ox) / g.step);
    var r = Math.round((y - g.oy) / g.step);
    if (r < 0 || r > 9 || c < 0 || c > 8) return -1;
    var dx = Math.abs(x - (g.ox + c * g.step));
    var dy = Math.abs(y - (g.oy + r * g.step));
    if (dx > g.step * 0.62 || dy > g.step * 0.62) return -1;
    // 屏幕坐标 → 棋盘坐标（黑方视角同样整盘 180° 翻转）
    if (isFlip()) return E.idx(9 - r, 8 - c);
    return E.idx(r, c);
  }

  function clearSelection() {
    if (G.selected < 0 && !G.legal.length) return;
    G.selected = -1;
    G.legal = [];
    requestDraw();
    refreshChrome();
  }

  function selectCell(sq) {
    G.selected = sq;
    G.legal = E.generateLegalMoves(G.board, G.turn).filter(function (m) {
      return m.from === sq;
    });
    if (!G.legal.length) {
      G.selected = -1;
      toast('这只子当前无处可走');
    } else {
      Sfx.play('select');
    }
    requestDraw();
    refreshChrome();
  }

  function onBoardClick(ev) {
    if (!canAct()) {
      if (G.mode === 'wait') toast('等待开局，先邀请好友吧');
      else if (G.over) toast('本局已结束，可以再来一局');
      else if (G.thinking) toast('AI 正在思考…');
      else if (G.mode === 'live') toast('还没轮到你走棋');
      return;
    }
    var sq = cellFromPoint(ev.clientX, ev.clientY);
    if (sq < 0) {
      clearSelection();
      return;
    }
    var piece = G.board[sq];

    if (G.selected >= 0) {
      for (var i = 0; i < G.legal.length; i++) {
        if (G.legal[i].to === sq) {
          var from = G.selected;
          G.selected = -1;
          G.legal = [];
          commitMove(from, sq, {});
          return;
        }
      }
    }

    if (piece && E.colorOf(piece) === G.turn) {
      selectCell(sq);
      return;
    }

    clearSelection();
  }

  function onBoardMove(ev) {
    var sq = cellFromPoint(ev.clientX, ev.clientY);
    if (sq !== G.hover) {
      G.hover = sq;
      requestDraw();
    }
    if (G.mode !== 'live' || G.turn !== G.selfSide) return;
    var now = Date.now();
    if (now - G.hoverSentAt > 90) {
      G.hoverSentAt = now;
      sendRelay({ t: 'xq_hov', i: sq });
    } else {
      G.hoverPending = sq;
      if (!G.hoverTimer) {
        G.hoverTimer = window.setTimeout(function () {
          G.hoverTimer = 0;
          if (G.hoverPending >= 0) {
            G.hoverSentAt = Date.now();
            sendRelay({ t: 'xq_hov', i: G.hoverPending });
            G.hoverPending = -1;
          }
        }, 95);
      }
    }
  }

  G.hoverSentAt = 0;
  G.hoverPending = -1;
  G.hoverTimer = 0;

  // ----------------------------------------------------------- 悔棋/求和

  function rebuild(n) {
    var target = Math.max(0, Math.min(G.history.length, Math.floor(num(n, 0))));
    var keep = G.history.slice(0, target);
    G.board = E.initialBoard();
    G.turn = RED;
    G.repeats = {};
    G.halfmove = 0;
    G.history = [];
    G.lastMove = null;
    G.over = null;
    G.resultCounted = false;
    G.selected = -1;
    G.legal = [];
    G.peerHover = -1;
    G.repeats[E.positionKey(G.board, G.turn)] = 1;

    for (var i = 0; i < keep.length; i++) {
      var h = keep[i];
      var notation = E.moveNotation(G.board, { from: h.from, to: h.to });
      var cap = E.applyMove(G.board, { from: h.from, to: h.to });
      G.history.push({
        from: h.from,
        to: h.to,
        cap: cap || 0,
        piece: h.piece,
        notation: notation,
        color: h.color,
      });
      G.halfmove = cap ? 0 : G.halfmove + 1;
      G.turn = E.other(G.turn);
      var key = E.positionKey(G.board, G.turn);
      G.repeats[key] = (G.repeats[key] || 0) + 1;
      G.lastMove = { from: h.from, to: h.to };
    }
    hideResult();
    refreshAll();
    maybeAi();
  }

  function requestUndo() {
    if (G.over) {
      toast('本局已结束');
      return;
    }
    if (G.mode === 'wait') return;

    if (G.mode === 'solo') {
      var back = G.history.length >= 2 ? 2 : G.history.length ? 1 : 0;
      if (!back) {
        toast('还没有可悔的棋');
        return;
      }
      rebuild(G.history.length - back);
      toast('已悔棋 ' + back + ' 手');
      return;
    }

    if (G.basePly > 0) {
      toast('本局较长，重同步后暂不支持悔棋');
      return;
    }
    if (G.pendingUndo) {
      toast('悔棋请求已发送，等待对方回应');
      return;
    }
    var target = G.history.length >= 2 ? G.history.length - 2 : G.history.length - 1;
    if (target < 0 || target === G.history.length) {
      toast('还没有可悔的棋');
      return;
    }
    G.pendingUndo = target;
    sendRelay({ t: 'xq_undo_req', n: target });
    toast('已请求悔棋，等待对方同意…');
  }

  function offerDraw() {
    if (G.over) return;
    if (G.mode === 'live') {
      sendRelay({ t: 'xq_draw_req' });
      toast('已向对方求和');
      return;
    }
    if (G.mode === 'wait') return;
    var score = E.evaluate(G.board) * (G.selfSide === RED ? 1 : -1);
    if (score < -180) {
      toast('AI 觉得自己还占优，拒绝和棋');
      Sfx.play('notice');
      return;
    }
    settle({ over: true, winner: 0, reason: 'drawAgree', inCheck: G.inCheck });
  }

  function requestResign() {
    if (G.over) return;
    showBanner(
      '确定认输吗？本局将判负。',
      function () {
        if (G.mode === 'live') sendRelay({ t: 'xq_resign' });
        settle({ over: true, winner: E.other(G.selfSide), reason: 'resign', inCheck: G.inCheck });
      },
      null,
      '确认认输',
      '再想想',
    );
  }

  function requestRematch() {
    if (G.mode === 'live') {
      if (G.pendingRematch) {
        toast('已发送，等待对方回应');
        return;
      }
      G.pendingRematch = true;
      sendRelay({ t: 'xq_rematch_req' });
      toast('已发起「再来一局」');
      return;
    }
    resetGame({ selfSide: redSideForSelf() });
    toast('新的一局开始，你先走');
  }

  function redSideForSelf() {
    return G.mode === 'solo' ? RED : G.selfSide;
  }

  // ------------------------------------------------------------- 联机通信

  function sendRelay(payload) {
    if (G.mode !== 'live' || !SDK || !SDK.visit || typeof SDK.visit.send !== 'function') return;
    try {
      Promise.resolve(SDK.visit.send(payload)).catch(function (err) {
        if (payload && payload.t === 'xq_hov') return;
        toast('同步受限：' + ((err && err.message) || '发送失败'), 2600);
      });
    } catch (err) {
      // 忽略瞬时发送异常
    }
  }

  function sendSync() {
    if (G.mode !== 'live') return;
    var flat = [];
    for (var i = 0; i < G.history.length; i++) {
      flat.push(G.history[i].from, G.history[i].to);
    }
    if (flat.length <= 480) {
      sendRelay({ t: 'xq_sync', s: G.hostSide, m: flat, n: absPlies() });
    } else {
      sendRelay({
        t: 'xq_sync',
        s: G.hostSide,
        k: E.boardKey(G.board),
        u: G.turn,
        n: absPlies(),
      });
    }
  }

  // --------------------------------------------------- 座位协商（防"两边都当黑方"）
  // 不依赖 room.role 判定谁坐庄：双方各发一次 xq_seat，座位号（12 位定长随机数）
  // 字典序大的一方当 host（发 xq_sync 定先手色），小的一方当 guest，双方算出的结果必然一致。

  function advertiseSeat() {
    if (!G.seatId) G.seatId = newSeatId();
    sendRelay({ t: 'xq_seat', id: G.seatId, v: 1 });
  }

  function seatShouldHost() {
    // 1) 昵称比较：self.nick / peer.nick 是房间数据的两面镜像，双方算出的结论必然相反，
    //    因此即使对手是旧版本（不发 xq_seat）也能本地判出正确座位。
    var a = normNick(G.selfName);
    var b = normNick(G.peerName);
    if (a && b && a !== b && b !== normNick('好友猫')) return a > b;
    // 2) 昵称相同/缺失时，退回座位号字典序比较
    if (G.peerSeatId && G.seatId && G.peerSeatId !== G.seatId) return G.seatId > G.peerSeatId;
    // 3) 再退回宿主给的 role
    return G.role !== 'guest';
  }

  function normNick(v) {
    return typeof v === 'string' ? v.replace(/\s+/g, '').toLowerCase() : '';
  }

  function reconcileSeat(force) {
    if (G.mode !== 'live') return false;
    if (!force && absPlies() > 0) return false; // 不强拆已开走的对局
    var wantHost = seatShouldHost();
    var wantRole = wantHost ? 'host' : 'guest';
    if (G.role === wantRole) return false;
    if (wantHost) G.hostSide = Math.random() < 0.5 ? RED : BLACK; // 递补坐庄同样随机先手色
    G.role = wantRole;
    G.selfSide = wantRole === 'host' ? G.hostSide : E.other(G.hostSide);
    resetGame({ selfSide: G.selfSide });
    toast('座位已校准 · 你执' + sideName(G.selfSide), 2400);
    return true;
  }

  var seatTimer = 0;
  var syncTimer = 0;

  // 兜底 A：发了座位号 1.8s 仍没等到对手的座位号 —— 对手多半是旧版本（旧版恒为 host），
  // 此时我主动让位为 guest 并请求同步，对方会回 xq_sync，颜色立刻对齐。
  function scheduleSeatFallback() {
    if (seatTimer) window.clearTimeout(seatTimer);
    seatTimer = 0;
    if (G.mode !== 'live') return;
    seatTimer = window.setTimeout(function () {
      seatTimer = 0;
      if (G.mode !== 'live' || G.peerSeatId || absPlies() > 0) return;
      if (G.role !== 'host') return;
      G.yielded = true;
      G.role = 'guest';
      G.selfSide = E.other(G.hostSide);
      resetGame({ selfSide: G.selfSide });
      sendRelay({ t: 'xq_need' });
      toast('已对齐对手房间 · 你执' + sideName(G.selfSide), 2600);
      scheduleSyncFallback(); // 让位后把"升格"兜底推后，等对方回 xq_sync
    }, 1800);
  }

  // 兜底 B：我是 guest 却一直等不到对手定局（对面也是 guest 的死锁）——
  // 升为 host 自行开局；升格时间按座位号错开，避免双方同时升格。
  function scheduleSyncFallback() {
    if (syncTimer) window.clearTimeout(syncTimer);
    syncTimer = 0;
    if (G.mode !== 'live') return;
    var delay = (G.yielded ? 6000 : 2400) + (Number(G.seatId || 0) % 9) * 260;
    syncTimer = window.setTimeout(function () {
      syncTimer = 0;
      if (G.mode !== 'live' || G.role !== 'guest' || G.gotSync || absPlies() > 0) return;
      G.role = 'host';
      G.hostSide = Math.random() < 0.5 ? RED : BLACK;
      G.selfSide = G.hostSide;
      resetGame({ selfSide: G.selfSide });
      sendSync();
      toast('对面未定局，由你开局 · 你执' + sideName(G.selfSide), 2600);
    }, delay);
  }

  function applySync(msg) {
    var hostSide = num(msg.s, RED) === BLACK ? BLACK : RED;
    G.hostSide = hostSide;
    G.selfSide = G.role === 'host' ? hostSide : E.other(hostSide);
    G.gotSync = true;
    if (syncTimer) {
      window.clearTimeout(syncTimer);
      syncTimer = 0;
    }

    var flat = Array.isArray(msg.m) ? msg.m : null;
    var key = typeof msg.k === 'string' ? msg.k : '';

    G.board = E.initialBoard();
    G.turn = RED;
    G.history = [];
    G.repeats = {};
    G.halfmove = 0;
    G.basePly = 0;
    G.lastMove = null;
    G.selected = -1;
    G.legal = [];
    G.over = null;
    G.resultCounted = false;
    G.pendingUndo = 0;
    G.pendingRematch = false;
    hideResult();
    G.repeats[E.positionKey(G.board, G.turn)] = 1;

    if (flat) {
      for (var i = 0; i + 1 < flat.length; i += 2) {
        var from = num(flat[i], -1);
        var to = num(flat[i + 1], -1);
        if (from < 0 || from > 89 || to < 0 || to > 89) continue;
        var piece = G.board[from];
        if (!piece) break;
        var notation = E.moveNotation(G.board, { from: from, to: to });
        var cap = E.applyMove(G.board, { from: from, to: to });
        G.history.push({ from: from, to: to, cap: cap || 0, piece: piece, notation: notation, color: E.colorOf(piece) });
        G.halfmove = cap ? 0 : G.halfmove + 1;
        G.turn = E.other(G.turn);
        var pkey = E.positionKey(G.board, G.turn);
        G.repeats[pkey] = (G.repeats[pkey] || 0) + 1;
        G.lastMove = { from: from, to: to };
      }
    } else if (key) {
      G.board = E.parseBoardKey(key);
      G.turn = num(msg.u, RED) === BLACK ? BLACK : RED;
      G.basePly = Math.max(0, num(msg.n, 0));
      G.repeats[E.positionKey(G.board, G.turn)] = 1;
    }

    bindRoomAvatars();
    refreshAll();

    var st = evaluateStatus();
    if (st.over) {
      G.over = st;
      G.resultCounted = true;
      showResult(st);
      refreshChrome();
    } else {
      maybeAi();
    }
    toast('棋局已同步 · 你执' + sideName(G.selfSide));
  }

  function requestResync() {
    if (G.mode !== 'live') return;
    sendRelay({ t: 'xq_need' });
  }

  function applyRemoteMove(msg) {
    var from = num(msg.f, -1);
    var to = num(msg.d, -1);
    if (from < 0 || from > 89 || to < 0 || to > 89) return;
    var seq = num(msg.n, -1);
    if (seq >= 0 && seq !== absPlies()) {
      requestResync();
      return;
    }
    var legal = E.generateLegalMoves(G.board, G.turn);
    var ok = false;
    for (var i = 0; i < legal.length; i++) {
      if (legal[i].from === from && legal[i].to === to) {
        ok = true;
        break;
      }
    }
    if (!ok) {
      requestResync();
      return;
    }
    commitMove(from, to, { remote: true });
  }

  function handlePeerMessage(payload) {
    if (!payload || typeof payload !== 'object') return;
    var type = typeof payload.t === 'string' ? payload.t : '';
    if (type.indexOf('xq_') !== 0) return;

    if (G.mode !== 'live') {
      if (G.room && (type === 'xq_sync' || type === 'xq_mv')) startLive(G.room, true);
      if (G.mode !== 'live') return;
    }

    if (type === 'xq_sync') {
      applySync(payload);
      return;
    }
    if (type === 'xq_mv') {
      applyRemoteMove(payload);
      return;
    }
    if (type === 'xq_seat') {
      var seat = typeof payload.id === 'string' && /^\d{12}$/.test(payload.id) ? payload.id : '';
      if (seat) {
        G.peerSeatId = seat;
        if (reconcileSeat(true)) {
          if (G.role === 'host') sendSync();
          else sendRelay({ t: 'xq_need' });
        }
      }
      return;
    }
    if (type === 'xq_hov') {
      var idx = num(payload.i, -1);
      G.peerHover = idx >= 0 && idx < 90 ? idx : -1;
      requestDraw();
      return;
    }
    if (type === 'xq_undo_req') {
      var target = Math.max(0, Math.min(G.history.length, Math.floor(num(payload.n, 0))));
      showBanner(
        '对方请求悔棋（回到第 ' + target + ' 手），是否同意？',
        function () {
          rebuild(target);
          sendRelay({ t: 'xq_undo_res', ok: 1, n: target });
          toast('已同意悔棋');
        },
        function () {
          sendRelay({ t: 'xq_undo_res', ok: 0 });
          toast('已拒绝悔棋');
        },
        '同意',
        '拒绝',
      );
      return;
    }
    if (type === 'xq_undo_res') {
      G.pendingUndo = 0;
      if (num(payload.ok, 0) === 1) {
        rebuild(num(payload.n, 0));
        toast('对方同意，悔棋成功');
      } else {
        toast('对方拒绝了悔棋');
      }
      return;
    }
    if (type === 'xq_rematch_req') {
      showBanner(
        '对方邀请你再来一局（先后手互换）',
        function () {
          if (G.role === 'host') {
            hostRestart();
          } else {
            sendRelay({ t: 'xq_rematch_res', ok: 1 });
            G.pendingRematch = true;
            toast('已同意，等待新局同步…');
          }
        },
        function () {
          sendRelay({ t: 'xq_rematch_res', ok: 0 });
          toast('已婉拒再来一局');
        },
        '再来一局',
        '稍后',
      );
      return;
    }
    if (type === 'xq_rematch_res') {
      if (num(payload.ok, 0) === 1) {
        if (G.role === 'host') hostRestart();
      } else {
        G.pendingRematch = false;
        toast('对方暂时不想再来一局');
      }
      return;
    }
    if (type === 'xq_draw_req') {
      showBanner(
        '对方提议和棋，是否接受？',
        function () {
          sendRelay({ t: 'xq_draw_res', ok: 1 });
          settle({ over: true, winner: 0, reason: 'drawAgree', inCheck: G.inCheck });
        },
        function () {
          sendRelay({ t: 'xq_draw_res', ok: 0 });
          toast('已拒绝和棋');
        },
        '同意和棋',
        '继续下',
      );
      return;
    }
    if (type === 'xq_draw_res') {
      if (num(payload.ok, 0) === 1) {
        settle({ over: true, winner: 0, reason: 'drawAgree', inCheck: G.inCheck });
      } else {
        toast('对方拒绝了和棋');
      }
      return;
    }
    if (type === 'xq_resign') {
      settle({ over: true, winner: G.selfSide, reason: 'resign', inCheck: false });
      toast('对方认输，本局你胜');
      return;
    }
    if (type === 'xq_need') {
      if (G.role === 'host') sendSync();
      return;
    }
    if (type === 'xq_exit') {
      detachLive('对方退出了对局，棋局保留');
    }
  }

  function hostRestart() {
    G.hostSide = E.other(G.hostSide);
    G.selfSide = G.role === 'host' ? G.hostSide : E.other(G.hostSide);
    resetGame({ selfSide: G.selfSide });
    G.pendingRematch = false;
    sendSync();
    toast('新的一局：你执' + sideName(G.selfSide));
  }

  function detachLive(reason) {
    G.mode = 'solo';
    G.role = null;
    G.selfSide = RED;
    G.pendingUndo = 0;
    G.pendingRematch = false;
    G.peerHover = -1;
    refreshAll();
    toast(reason || '已退出联机');
  }

  // ------------------------------------------------------------- 模式挂载

  function startLive(room, silentSync) {
    var entered = G.mode !== 'live';
    G.room = room || G.room;
    G.inviting = false;
    hideBanner();
    // 先绑定房间身份：座位判定依赖 self.nick / peer.nick，必须早于任何座位计算
    bindRoomAvatars();
    G.role = G.room && G.room.role === 'guest' ? 'guest' : 'host';

    if (entered) {
      G.mode = 'live';
      G.gotSync = false;
      G.yielded = false;
      if (G.role === 'host') {
        // 新开一局：先手色随机（每次重开也重新掷，非固定房主执红）
        G.hostSide = Math.random() < 0.5 ? RED : BLACK;
      } else if (G.hostSide !== RED && G.hostSide !== BLACK) {
        G.hostSide = RED;
      }
      G.selfSide = G.role === 'host' ? G.hostSide : E.other(G.hostSide);
      resetGame({ selfSide: G.selfSide });

      // 先本地校准座位（昵称比较，双方结论必然相反），再广播座位号与定局
      reconcileSeat(true);
      advertiseSeat();
      if (G.role === 'host' && !silentSync) sendSync();
      scheduleSeatFallback();
      scheduleSyncFallback();
    }
    bindRoomAvatars();
    refreshAll();
  }

  function enterWaiting(room, invited) {
    G.room = room || G.room;
    G.role = G.room && G.room.role === 'guest' ? 'guest' : 'host';
    G.mode = 'wait';
    G.inviting = !!invited;
    G.selfSide = RED;
    resetGame({ selfSide: RED });
    bindRoomAvatars();
    refreshAll();
  }

  function goSolo() {
    if (G.mode === 'live' && SDK && SDK.visit) {
      sendRelay({ t: 'xq_exit' });
      try {
        Promise.resolve(SDK.visit.exit('solo')).catch(function () {});
      } catch (err) {
        // 忽略
      }
    }
    if (G.inviting && SDK && SDK.visit && typeof SDK.visit.cancelInvite === 'function') {
      try {
        Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
      } catch (err) {
        // 忽略
      }
    }
    G.inviting = false;
    G.mode = 'solo';
    G.role = null;
    G.selfSide = RED;
    resetGame({ selfSide: RED });
    toast('已切回单人 AI 陪练');
  }

  function handleRoomChange(next) {
    var prevId = G.room ? G.room.roomId : '';
    G.room = next || null;

    if (!G.room) {
      G.inviting = false;
      hideBanner();
      if (G.mode === 'live') {
        detachLive('好友已离开串门房间，已切回单人陪练');
      } else if (G.mode === 'wait') {
        G.mode = 'solo';
        resetGame({ selfSide: RED });
        toast('好友已离开房间，已切回单人陪练');
      } else {
        refreshAll();
      }
      return;
    }

    bindRoomAvatars();

    if (G.room.autoJoined || (G.room.loopback && G.mode !== 'live')) {
      startLive(G.room);
      return;
    }

    if (G.mode === 'live') {
      if (prevId && G.room.roomId && prevId !== G.room.roomId) {
        G.hostSide = RED;
        startLive(G.room);
        return;
      }
      refreshAll();
      return;
    }

    if (G.mode === 'wait') {
      if (G.room.inviting) G.inviting = true;
      refreshAll();
      return;
    }

    enterWaiting(G.room, !!G.room.inviting);
  }

  // ------------------------------------------------------------- 邀请/好友

  function onInviteClick() {
    if (!SDK || !SDK.visit) {
      toast('联机需在 KuroCat 客户端内运行');
      return;
    }
    if (!G.room) {
      toast('请先进入串门房间，再邀请好友对弈');
      return;
    }
    if (G.inviting) {
      G.inviting = false;
      try {
        Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
      } catch (err) {
        // 忽略
      }
      refreshChrome();
      toast('已取消邀请');
      return;
    }
    enterWaiting(G.room, true);
    try {
      Promise.resolve(SDK.visit.invite({ mode: 'xq10', v: 1 }))
        .then(function () {
          toast('已发出象棋邀请，等好友入座…', 3000);
        })
        .catch(function (err) {
          G.inviting = false;
          refreshChrome();
          toast('邀请失败：' + ((err && err.message) || '未知原因'), 3000);
        });
    } catch (err) {
      G.inviting = false;
      refreshChrome();
    }
  }

  function onFriendClick() {
    if (!SDK || !SDK.visit || !G.room) return;
    var state = G.room.friendState;
    try {
      if (state === 'received') {
        Promise.resolve(SDK.visit.acceptFriend()).then(function () {
          toast('已成为好友，可以自由聊天啦');
        }).catch(function () {});
      } else if (state === 'sent') {
        toast('好友申请已发出，等对方同意');
      } else {
        Promise.resolve(SDK.visit.requestFriend()).then(function () {
          toast('已发送好友申请');
        }).catch(function () {});
      }
    } catch (err) {
      // 忽略
    }
  }

  // ------------------------------------------------------------- 气泡预设

  var presets = [];

  function renderChatPresets() {
    if (!chatPresetsEl) return;
    chatPresetsEl.innerHTML = '';
    if (!G.room) return;
    for (var i = 0; i < presets.length && i < 4; i++) {
      var item = presets[i];
      if (!item || !item.id) continue;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'xq-chip';
      btn.textContent = (item.emoji || '🐾') + ' ' + (item.shortLabel || item.id);
      btn.title = item.text || '';
      btn.addEventListener(
        'click',
        (function (presetId) {
          return function () {
            if (!SDK || !SDK.visit || typeof SDK.visit.sendBubble !== 'function') return;
            try {
              Promise.resolve(SDK.visit.sendBubble({ presetId: presetId }))
                .then(function (res) {
                  if (res && res.throttled) toast('说得太快啦，缓一缓');
                })
                .catch(function () {});
            } catch (err) {
              // 忽略
            }
          };
        })(item.id),
      );
      chatPresetsEl.appendChild(btn);
    }
  }

  function loadPresets() {
    if (!SDK || !SDK.visit || typeof SDK.visit.getPresets !== 'function') return;
    try {
      Promise.resolve(SDK.visit.getPresets())
        .then(function (list) {
          presets = Array.isArray(list) ? list : [];
          renderChatPresets();
        })
        .catch(function () {});
    } catch (err) {
      // 忽略
    }
  }

  // ------------------------------------------------------------- 本地存储

  function loadStats() {
    if (!SDK || !SDK.storage || typeof SDK.storage.get !== 'function') return;
    try {
      Promise.resolve(SDK.storage.get(STORE_KEY))
        .then(function (saved) {
          if (!saved || typeof saved !== 'object') return;
          if (isFinite(saved.wins)) G.stats.wins = Math.max(0, saved.wins | 0);
          if (isFinite(saved.losses)) G.stats.losses = Math.max(0, saved.losses | 0);
          if (isFinite(saved.draws)) G.stats.draws = Math.max(0, saved.draws | 0);
          if (typeof saved.muted === 'boolean') G.muted = saved.muted;
          if (typeof saved.seatId === 'string' && /^\d{12}$/.test(saved.seatId)) {
            G.seatId = saved.seatId;
          }
          refreshChrome();
        })
        .catch(function () {});
    } catch (err) {
      // 忽略
    }
  }

  function newSeatId() {
    var r = Math.floor(Math.random() * 1000000000000);
    return String(r).padStart(12, '0');
  }

  function ensureSeatId() {
    if (G.seatId) return Promise.resolve(G.seatId);
    if (!SDK || !SDK.storage || typeof SDK.storage.get !== 'function') {
      G.seatId = newSeatId();
      return Promise.resolve(G.seatId);
    }
    return Promise.resolve(SDK.storage.get(STORE_KEY))
      .then(function (saved) {
        if (G.seatId) return G.seatId;
        var id = saved && typeof saved.seatId === 'string' ? saved.seatId : '';
        G.seatId = /^\d{12}$/.test(id) ? id : newSeatId();
        return G.seatId;
      })
      .catch(function () {
        if (!G.seatId) G.seatId = newSeatId();
        return G.seatId;
      });
  }

  function saveStats() {
    if (!SDK || !SDK.storage || typeof SDK.storage.set !== 'function') return;
    try {
      Promise.resolve(
        SDK.storage.set(STORE_KEY, {
          wins: G.stats.wins,
          losses: G.stats.losses,
          draws: G.stats.draws,
          muted: G.muted,
          seatId: G.seatId,
        }),
      ).catch(function () {});
    } catch (err) {
      // 忽略
    }
  }

  // --------------------------------------------------------------- 事件

  canvas.addEventListener('click', onBoardClick);
  canvas.addEventListener('mousemove', onBoardMove);
  canvas.addEventListener('mouseleave', function () {
    if (G.hover !== -1) {
      G.hover = -1;
      requestDraw();
    }
    if (G.mode === 'live' && G.turn === G.selfSide) sendRelay({ t: 'xq_hov', i: -1 });
  });

  btnInvite.addEventListener('click', onInviteClick);
  btnSolo.addEventListener('click', goSolo);
  btnSound.addEventListener('click', function () {
    G.muted = !G.muted;
    refreshChrome();
    saveStats();
    if (!G.muted) Sfx.play('select');
  });
  btnUndo.addEventListener('click', requestUndo);
  btnDraw.addEventListener('click', offerDraw);
  btnResign.addEventListener('click', requestResign);
  btnRematch.addEventListener('click', requestRematch);
  btnFriend.addEventListener('click', onFriendClick);
  resultAgainEl.addEventListener('click', requestRematch);

  bannerYesEl.addEventListener('click', function () {
    var cb = G.askYes;
    hideBanner();
    if (cb) cb();
  });
  bannerNoEl.addEventListener('click', function () {
    var cb = G.askNo;
    hideBanner();
    if (cb) cb();
  });

  chatSendEl.addEventListener('click', function () {
    var text = (chatInputEl.value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!text) return;
    if (!G.room || !G.room.freeChatUnlocked) {
      toast('仅好友房可自由聊天');
      return;
    }
    try {
      Promise.resolve(SDK.visit.sendBubble({ text: text })).then(function () {
        chatInputEl.value = '';
      }).catch(function () {
        toast('发送失败');
      });
    } catch (err) {
      toast('发送失败');
    }
  });

  chatInputEl.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      chatSendEl.click();
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (bannerEl && !bannerEl.classList.contains('hidden')) {
        hideBanner();
        return;
      }
      clearSelection();
    }
  });

  window.addEventListener('resize', layout);
  if (typeof ResizeObserver !== 'undefined' && wrapEl) {
    var ro = new ResizeObserver(function () {
      layout();
    });
    ro.observe(wrapEl);
  }

  // ---------------------------------------------------------------- 启动

  async function boot() {
    layout();
    refreshChrome();
    renderChatPresets();
    resetGame({ selfSide: RED });

    if (!SDK) {
      pillEl.textContent = '🧪 预览模式 · 无宿主接口';
      pillEl.classList.add('is-demo');
      return;
    }

    if (SDK.visit && typeof SDK.visit.on === 'function') {
      SDK.visit.on('roomChanged', function (next) {
        handleRoomChange(next);
      });
      SDK.visit.on('invite', function () {
        var peerName = (G.room && G.room.peer && G.room.peer.nick) || '好友';
        showBanner(
          peerName + ' 邀请你来一局双猫象棋！',
          function () {
            try {
              Promise.resolve(SDK.visit.acceptInvite())
                .then(function () {
                  startLive(G.room);
                  toast('已入座，联机开局！', 2400);
                })
                .catch(function () {});
            } catch (err) {
              // 忽略
            }
          },
          function () {
            try {
              Promise.resolve(SDK.visit.declineInvite()).catch(function () {});
            } catch (err) {
              // 忽略
            }
          },
          '入座对弈',
          '下次吧',
        );
        Sfx.play('notice');
      });
      SDK.visit.on('inviteReply', function (ev) {
        if (ev && ev.accept) {
          G.inviting = false;
          startLive(G.room);
          toast('好友已接受邀请，开局！', 2600);
        } else {
          G.inviting = false;
          if (G.mode === 'wait') {
            G.mode = 'solo';
            resetGame({ selfSide: RED });
          }
          refreshChrome();
          toast('对方暂时婉拒了对局邀请');
        }
      });
      SDK.visit.on('inviteCancel', function () {
        hideBanner();
        G.inviting = false;
        if (G.mode === 'wait') {
          G.mode = 'solo';
          resetGame({ selfSide: RED });
        }
        refreshChrome();
        toast('好友取消了邀请');
      });
      SDK.visit.on('msg', handlePeerMessage);
      SDK.visit.on('exit', function () {
        if (G.mode === 'live') detachLive('对方退出了对局，棋局保留');
      });
      SDK.visit.on('error', function (err) {
        var detail = (err && (err.msg || err.code)) || '联机同步提示';
        toast('⚠️ ' + detail, 3000);
      });
    }

    if (typeof SDK.on === 'function') {
      SDK.on('pet-changed', function (meta) {
        if (!meta || typeof meta !== 'object') return;
        if (typeof meta.name === 'string' && meta.name.trim()) G.selfName = meta.name.trim();
        if (typeof meta.avatarDataUrl === 'string' && meta.avatarDataUrl.indexOf('data:image/') === 0) {
          G.selfAvatar = meta.avatarDataUrl;
        }
        if (typeof meta.pawDataUrl === 'string' && meta.pawDataUrl.indexOf('data:image/') === 0) {
          G.selfPaw = meta.pawDataUrl;
          preloadImage(G.selfPaw);
        }
        setAvatar(selfAvatarEl, selfFallbackEl, G.selfAvatar);
        refreshChrome();
      });
    }

    var init = null;
    try {
      init = await SDK.ready();
    } catch (err) {
      init = null;
    }

    var meta = (init && init.petMeta) || null;
    try {
      if (SDK.pet && typeof SDK.pet.getMeta === 'function') {
        var fresh = await SDK.pet.getMeta();
        if (fresh) meta = fresh;
      }
    } catch (err) {
      // 用 init.petMeta 兜底
    }

    if (meta && typeof meta === 'object') {
      if (typeof meta.name === 'string' && meta.name.trim()) G.selfName = meta.name.trim();
      if (typeof meta.avatarDataUrl === 'string' && meta.avatarDataUrl.indexOf('data:image/') === 0) {
        G.selfAvatar = meta.avatarDataUrl;
      }
      if (typeof meta.pawDataUrl === 'string' && meta.pawDataUrl.indexOf('data:image/') === 0) {
        G.selfPaw = meta.pawDataUrl;
      }
      preloadImage(G.selfPaw);
      setAvatar(selfAvatarEl, selfFallbackEl, G.selfAvatar);
    }

    loadStats();
    loadPresets();
    await ensureSeatId();

    var room = (init && init.room) || null;
    if (!room && SDK.visit && typeof SDK.visit.getRoom === 'function') {
      try {
        room = await SDK.visit.getRoom();
      } catch (err) {
        room = null;
      }
    }
    G.room = room || null;

    if (G.room && (G.room.autoJoined || G.room.loopback)) {
      startLive(G.room);
    } else if (G.room && G.room.inviting) {
      enterWaiting(G.room, true);
    } else if (G.room) {
      enterWaiting(G.room, false);
    } else {
      G.mode = 'solo';
      resetGame({ selfSide: RED });
    }

    if (G.room) bindRoomAvatars();
    refreshAll();
  }

  void boot();
})();
