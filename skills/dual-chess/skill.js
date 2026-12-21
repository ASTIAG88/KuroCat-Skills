/*!
 * KuroCat 双猫国际象棋 · 技能主程序
 * 适配 KuroCat Skills API v3（客户端 v5.2.7+）
 * MIT License · 作者：派小星
 */
(function () {
  'use strict';

  var KC = window.KC_CHESS;
  var SDK = window.KuroSkill;
  var WHITE = KC.WHITE;
  var BLACK = KC.BLACK;
  var KING = KC.KING;
  var QUEEN = KC.QUEEN;
  var ROOK = KC.ROOK;
  var BISHOP = KC.BISHOP;
  var KNIGHT = KC.KNIGHT;
  var PAWN = KC.PAWN;

  var PROFILE_KEY = 'dual-chess.profile.v1';
  var BASE_MS = 10 * 60 * 1000;
  var INCREMENT_MS = 3000;
  var RECONNECT_GRACE_MS = 30000;

  var SKILL_META = {
    1: { key: 'stealth', name: '猫咪隐身', cd: 9, uses: 2, tip: '己方非王棋子隐身 1 回合，敌不可吃；本回合该棋子不能移动' },
    2: { key: 'tangle', name: '毛球干扰', cd: 7, uses: 3, tip: '敌方非王棋子下一回合禁止移动；不可连续锁同一枚' },
    3: { key: 'rush', name: '小鱼提速', cd: 8, uses: 2, tip: '己方一枚棋子本回合可走两步；第二步不可吃子、不可回原点' },
    4: { key: 'shield', name: '罐头护盾', cd: 12, uses: 1, tip: '接下来 1 回合己方全队免疫吃子；不挡将军、不挡将死' },
    5: { key: 'sight', name: '猫目透视', cd: 6, uses: 999, tip: '高亮敌方所有可动 / 可吃棋子 3 秒，无限次' },
  };

  var TIERS = [
    { min: 0, name: '菜鸟幼猫' },
    { min: 1100, name: '乖巧奶猫' },
    { min: 1250, name: '灵动家猫' },
    { min: 1400, name: '勇武战猫' },
    { min: 1600, name: '棋艺猫王' },
  ];

  var PAL_WHITE = {
    fur: '#FFF7EC', fur2: '#F1DFC8', line: '#C7A57D', ear: '#F3C9C4',
    eye: '#5B4432', accent: '#C9A27B', accent2: '#A9814F',
  };
  var PAL_BLACK = {
    fur: '#7C6353', fur2: '#5F4A3C', line: '#463226', ear: '#D8A199',
    eye: '#2E2118', accent: '#D2A97F', accent2: '#8A6A4E',
  };

  // --------------------------------------------------------------------------
  // 工具
  // --------------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function nowMs() { return window.performance && window.performance.now ? window.performance.now() : Date.now(); }
  function fmtClock(ms) {
    if (ms < 0) ms = 0;
    var total = Math.ceil(ms / 1000);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function colorKeyOf(color) { return color === WHITE ? 'w' : 'b'; }
  function tierOf(rating) {
    var t = TIERS[0];
    for (var i = 0; i < TIERS.length; i++) if (rating >= TIERS[i].min) t = TIERS[i];
    return t;
  }
  function rankText(rating) { return tierOf(rating).name + ' · ' + Math.round(rating); }
  function makeRoomCode(seed) {
    var v = (seed * 7919 + 13579) % 900000;
    return String(100000 + v);
  }
  function rr(g, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.arcTo(x + w, y, x + w, y + h, rad);
    g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad);
    g.arcTo(x, y, x + w, y, rad);
    g.closePath();
  }

  // --------------------------------------------------------------------------
  // 音效（WebAudio 纯合成，零外部资源）
  // --------------------------------------------------------------------------
  function createAudio(getMuted) {
    var ctx = null;
    function ensure() {
      if (getMuted && getMuted()) return null;
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      if (!ctx) {
        try { ctx = new Ctor(); } catch (_e) { return null; }
      }
      if (ctx.state === 'suspended') {
        try { Promise.resolve(ctx.resume()).catch(function () {}); } catch (_e) { /* ignore */ }
      }
      return ctx;
    }
    function tone(o) {
      var ac = ensure();
      if (!ac) return;
      var t0 = ac.currentTime + (o.delay || 0);
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.from, t0);
      if (o.to && o.to !== o.from) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + (o.dur || 0.12));
      }
      var vol = clamp(o.vol == null ? 0.14 : o.vol, 0.001, 0.6);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.12));
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + (o.dur || 0.12) + 0.02);
    }
    function noise(dur, vol, freq) {
      var ac = ensure();
      if (!ac) return;
      var len = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ac.createBufferSource();
      src.buffer = buf;
      var filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq || 1400;
      filter.Q.value = 0.9;
      var gain = ac.createGain();
      gain.gain.value = vol || 0.1;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start();
    }
    function meow(pitch) {
      var base = pitch || 720;
      tone({ type: 'sine', from: base, to: base * 1.35, dur: 0.12, vol: 0.12 });
      tone({ type: 'triangle', from: base * 1.3, to: base * 0.72, dur: 0.2, vol: 0.09, delay: 0.1 });
    }
    return {
      move: function (capture) {
        tone({ type: 'triangle', from: capture ? 300 : 420, to: capture ? 110 : 170, dur: 0.07, vol: 0.14 });
        noise(0.04, 0.05, capture ? 900 : 2200);
      },
      select: function () { tone({ type: 'sine', from: 620, to: 760, dur: 0.05, vol: 0.07 }); },
      capture: function () { meow(560); noise(0.12, 0.07, 700); },
      check: function () {
        meow(880);
        tone({ type: 'sine', from: 990, to: 1320, dur: 0.14, vol: 0.11, delay: 0.05 });
      },
      skill: function () {
        meow(760);
        tone({ type: 'sine', from: 880, to: 1760, dur: 0.2, vol: 0.1, delay: 0.08 });
      },
      win: function () {
        var n = [523.25, 659.25, 783.99, 1046.5];
        for (var i = 0; i < n.length; i++) tone({ type: 'sine', from: n[i], dur: 0.26, vol: 0.09, delay: i * 0.09 });
      },
      lose: function () {
        var n = [392, 349.23, 293.66];
        for (var i = 0; i < n.length; i++) tone({ type: 'triangle', from: n[i], dur: 0.3, vol: 0.08, delay: i * 0.14 });
      },
      count: function () { tone({ type: 'sine', from: 520, to: 700, dur: 0.1, vol: 0.1 }); },
      dispose: function () {
        if (ctx) {
          try { Promise.resolve(ctx.close()).catch(function () {}); } catch (_e) { /* ignore */ }
          ctx = null;
        }
      },
    };
  }

  // --------------------------------------------------------------------------
  // 猫咪棋子精灵
  // --------------------------------------------------------------------------
  function drawCatPiece(g, type, color, px) {
    var P = color === WHITE ? PAL_WHITE : PAL_BLACK;
    g.save();
    g.scale(px / 100, px / 100);
    g.lineJoin = 'round';
    g.lineCap = 'round';

    g.beginPath();
    g.ellipse(50, 94, 26, 5, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(107,78,54,0.14)';
    g.fill();

    if (type === ROOK) {
      rr(g, 15, 74, 70, 17, 8);
      g.fillStyle = P.accent;
      g.fill();
      g.strokeStyle = P.line;
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = P.accent2;
      g.beginPath();
      g.arc(27, 92, 6, 0, Math.PI * 2);
      g.arc(73, 92, 6, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = P.line;
      g.beginPath(); g.arc(27, 92, 6, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(73, 92, 6, 0, Math.PI * 2); g.stroke();
    }

    g.beginPath();
    g.ellipse(50, 80, type === PAWN ? 21 : 23, type === PAWN ? 14 : 16, 0, 0, Math.PI * 2);
    g.fillStyle = P.fur;
    g.fill();
    g.strokeStyle = P.line;
    g.lineWidth = 1.2;
    g.stroke();

    g.beginPath();
    g.moveTo(70, 84);
    g.quadraticCurveTo(88, 78, 84, 62);
    g.quadraticCurveTo(82, 54, 76, 58);
    g.strokeStyle = P.line;
    g.lineWidth = 4;
    g.stroke();

    function ear(sx) {
      g.beginPath();
      g.moveTo(sx * 20, 34);
      g.quadraticCurveTo(sx * 22, 12, sx * 34, 14);
      g.quadraticCurveTo(sx * 40, 26, sx * 40, 36);
      g.closePath();
      g.fillStyle = P.fur;
      g.fill();
      g.strokeStyle = P.line;
      g.lineWidth = 1.2;
      g.stroke();
      g.beginPath();
      g.moveTo(sx * 24, 31);
      g.quadraticCurveTo(sx * 26, 19, sx * 32, 20);
      g.quadraticCurveTo(sx * 35, 26, sx * 35, 33);
      g.closePath();
      g.fillStyle = P.ear;
      g.fill();
    }
    ear(1);
    ear(-1);

    if (type === KNIGHT) {
      g.fillStyle = P.accent2;
      g.beginPath();
      g.moveTo(30, 30);
      g.quadraticCurveTo(26, 6, 34, 2);
      g.quadraticCurveTo(42, 12, 40, 30);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(70, 30);
      g.quadraticCurveTo(74, 6, 66, 2);
      g.quadraticCurveTo(58, 12, 60, 30);
      g.closePath();
      g.fill();
      g.fillStyle = P.fur2;
      g.beginPath();
      g.moveTo(33, 6);
      g.quadraticCurveTo(39, 12, 37, 26);
      g.lineTo(33, 26);
      g.closePath();
      g.fill();
    }

    g.beginPath();
    g.arc(50, 46, type === PAWN ? 26 : 28, 0, Math.PI * 2);
    g.fillStyle = P.fur;
    g.fill();
    g.strokeStyle = P.line;
    g.lineWidth = 1.4;
    g.stroke();

    g.fillStyle = P.eye;
    g.beginPath();
    g.ellipse(41, 45, 3.6, 4.6, 0, 0, Math.PI * 2);
    g.ellipse(59, 45, 3.6, 4.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath();
    g.arc(42.2, 43.4, 1.3, 0, Math.PI * 2);
    g.arc(60.2, 43.4, 1.3, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.ellipse(50, 58, 10, 8, 0, 0, Math.PI * 2);
    g.fillStyle = P.fur2;
    g.fill();
    g.fillStyle = P.ear;
    g.beginPath();
    g.moveTo(50, 53);
    g.lineTo(46.5, 57.5);
    g.lineTo(53.5, 57.5);
    g.closePath();
    g.fill();
    g.strokeStyle = P.eye;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(50, 57.5); g.lineTo(50, 60.5);
    g.moveTo(50, 60.5); g.quadraticCurveTo(46.5, 63.5, 44.5, 60.8);
    g.moveTo(50, 60.5); g.quadraticCurveTo(53.5, 63.5, 55.5, 60.8);
    g.stroke();

    g.fillStyle = 'rgba(242,198,194,0.55)';
    g.beginPath();
    g.ellipse(31, 55, 4.4, 2.6, 0, 0, Math.PI * 2);
    g.ellipse(69, 55, 4.4, 2.6, 0, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(107,78,54,0.45)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(37, 56); g.lineTo(24, 52);
    g.moveTo(37, 59); g.lineTo(24, 59);
    g.moveTo(63, 56); g.lineTo(76, 52);
    g.moveTo(63, 59); g.lineTo(76, 59);
    g.stroke();

    if (type === PAWN) {
      g.fillStyle = P.accent2;
      g.beginPath();
      g.arc(45, 84, 1.8, 0, Math.PI * 2);
      g.arc(55, 84, 1.8, 0, Math.PI * 2);
      g.fill();
    }

    if (type === KNIGHT) {
      g.fillStyle = P.fur;
      g.beginPath();
      g.arc(74, 72, 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = P.line;
      g.lineWidth = 1.1;
      g.stroke();
      g.fillStyle = P.ear;
      g.beginPath();
      g.arc(74, 72, 3.4, 0, Math.PI * 2);
      g.fill();
    }

    if (type === BISHOP) {
      g.fillStyle = '#A8BFA0';
      g.beginPath();
      g.moveTo(50, 6);
      g.lineTo(66, 30);
      g.lineTo(34, 30);
      g.closePath();
      g.fill();
      g.strokeStyle = '#8BA681';
      g.lineWidth = 1.2;
      g.stroke();
      rr(g, 31, 28, 38, 5, 2.5);
      g.fillStyle = '#93AF8A';
      g.fill();
      g.fillStyle = '#FFF9EF';
      g.beginPath();
      g.arc(50, 12, 2.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#E9A96B';
      g.beginPath();
      g.ellipse(52, 82, 10, 5, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(60, 82); g.lineTo(68, 77); g.lineTo(68, 87); g.closePath();
      g.fill();
      g.fillStyle = '#7A5A3D';
      g.beginPath();
      g.arc(46, 81, 1.5, 0, Math.PI * 2);
      g.fill();
    }

    if (type === QUEEN) {
      g.fillStyle = 'rgba(242,198,194,0.55)';
      g.beginPath();
      g.moveTo(24, 76);
      g.quadraticCurveTo(50, 96, 76, 76);
      g.quadraticCurveTo(50, 88, 24, 76);
      g.fill();
      g.fillStyle = '#E8C46A';
      g.beginPath();
      g.moveTo(32, 24); g.lineTo(35, 8); g.lineTo(43, 17); g.lineTo(50, 5);
      g.lineTo(57, 17); g.lineTo(65, 8); g.lineTo(68, 24);
      g.closePath();
      g.fill();
      g.strokeStyle = '#C9A24B';
      g.lineWidth = 1.1;
      g.stroke();
      g.fillStyle = '#FFF3CF';
      g.beginPath();
      g.arc(35, 7, 1.6, 0, Math.PI * 2);
      g.arc(50, 4, 1.8, 0, Math.PI * 2);
      g.arc(65, 7, 1.6, 0, Math.PI * 2);
      g.fill();
    }

    if (type === KING) {
      g.fillStyle = '#E8C46A';
      g.beginPath();
      g.arc(50, 22, 17, Math.PI, 0);
      g.closePath();
      g.fill();
      rr(g, 31, 19, 38, 7, 3);
      g.fillStyle = '#EFCF7C';
      g.fill();
      g.strokeStyle = '#C9A24B';
      g.lineWidth = 1.1;
      g.stroke();
      g.fillStyle = '#FFF3CF';
      g.beginPath();
      g.arc(50, 4, 2.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#C9A27B';
      g.beginPath();
      g.arc(78, 82, 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#8A6A4E';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(78, 82, 5, 0.4, 3.4);
      g.moveTo(72, 80);
      g.quadraticCurveTo(78, 86, 84, 80);
      g.stroke();
    }

    if (color === WHITE) {
      g.fillStyle = P.accent;
      g.beginPath();
      g.moveTo(50, 68); g.lineTo(38, 62); g.lineTo(38, 74); g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(50, 68); g.lineTo(62, 62); g.lineTo(62, 74); g.closePath();
      g.fill();
      g.beginPath();
      g.arc(50, 68, 3.1, 0, Math.PI * 2);
      g.fillStyle = P.accent2;
      g.fill();
    } else {
      g.fillStyle = P.accent;
      rr(g, 30, 66, 40, 8, 4);
      g.fill();
      g.strokeStyle = P.accent2;
      g.lineWidth = 0.9;
      g.stroke();
      g.beginPath();
      g.moveTo(66, 74);
      g.quadraticCurveTo(74, 82, 68, 88);
      g.lineTo(62, 84);
      g.closePath();
      g.fillStyle = P.accent;
      g.fill();
    }

    g.restore();
  }

  function buildSprite(type, color, px) {
    var c = document.createElement('canvas');
    c.width = px;
    c.height = px;
    drawCatPiece(c.getContext('2d'), type, color, px);
    return c;
  }

  function skillIconSvg(id) {
    if (id === 1) {
      return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 14c0-3 1-6 2-7l3 3c1.5-.6 3-.9 4-.9s2.5.3 4 .9l3-3c1 1 2 4 2 7 0 3-1 6-3 8-1.6 1.6-4 2.4-6 2.4s-4.4-.8-6-2.4c-2-2-3-5-3-8z" fill="#C9A27B" opacity=".55"/><circle cx="12.5" cy="16" r="1.3" fill="#6B4E36"/><circle cx="19.5" cy="16" r="1.3" fill="#6B4E36"/></svg>';
    }
    if (id === 2) {
      return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="17" r="9" fill="#C9CFC9" stroke="#8A928A" stroke-width="1.2"/><path d="M7 17c4-6 8 3 9 9M16 8c-3 4-4 10-2 17M25 17c-4-6-8 3-9 9" stroke="#7E877E" stroke-width="1.1" fill="none"/><path d="M16 26l5 4" stroke="#8A928A" stroke-width="1.6"/></svg>';
    }
    if (id === 3) {
      return '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="15" cy="16" rx="9" ry="5.4" fill="#E9A96B" stroke="#C98544" stroke-width="1.1"/><path d="M24 16l6-4.6v9.2z" fill="#E9A96B" stroke="#C98544" stroke-width="1.1"/><circle cx="11" cy="15" r="1.5" fill="#7A5A3D"/><path d="M15 13.5c2 1 2 3 0 4" stroke="#FFF3E2" stroke-width="1.1" fill="none"/></svg>';
    }
    if (id === 4) {
      return '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="8" y="9" width="16" height="18" rx="3" fill="#B9C6CE" stroke="#7C8A93" stroke-width="1.2"/><rect x="7" y="6" width="18" height="4" rx="2" fill="#D4DEE4" stroke="#7C8A93" stroke-width="1.1"/><path d="M12 15h8M12 19h8" stroke="#8A98A1" stroke-width="1.1"/><circle cx="16" cy="23.5" r="1.6" fill="#7C8A93"/></svg>';
    }
    return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 16c4-6 8-9 12-9s8 3 12 9c-4 6-8 9-12 9S8 22 4 16z" fill="#FFF7EC" stroke="#C7A57D" stroke-width="1.2"/><ellipse cx="16" cy="16" rx="3.6" ry="5.6" fill="#6B4E36"/><ellipse cx="16" cy="16" rx="1.6" ry="3.2" fill="#2E2118"/><circle cx="17.4" cy="13.8" r="1.1" fill="#FFF9EF"/></svg>';
  }

  // --------------------------------------------------------------------------
  // 棋盘视图
  // --------------------------------------------------------------------------
  function createBoardView(canvas) {
    var B = {
      canvas: canvas,
      ctx: canvas.getContext('2d'),
      dpr: 1,
      size: 0,
      cell: 0,
      border: 0,
      sprites: {},
      spritePx: 0,
      view: null,
      anim: null,
      particles: [],
      paw: null,
      dirty: true,
      hoverSq: -1,
      lastDraw: 0,
    };

    B.layout = function () {
      var wrap = canvas.parentElement;
      B.dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
      var availW = Math.max(180, wrap.clientWidth - 6);
      var availH = Math.max(180, wrap.clientHeight - 6);
      var size = Math.floor(Math.min(availW, availH));
      if (size === B.size) return;
      B.size = size;
      canvas.style.width = size + 'px';
      canvas.style.height = size + 'px';
      canvas.width = Math.round(size * B.dpr);
      canvas.height = Math.round(size * B.dpr);
      B.ctx.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
      B.cell = Math.floor(size / 9);
      B.border = (size - B.cell * 8) / 2;
      B.buildSprites();
      B.dirty = true;
    };

    B.buildSprites = function () {
      var px = Math.max(24, Math.round(B.cell * 0.96 * B.dpr));
      if (px === B.spritePx) return;
      B.spritePx = px;
      B.sprites = {};
      for (var t = 1; t <= 6; t++) {
        B.sprites[t + 'w'] = buildSprite(t, WHITE, px);
        B.sprites[t + 'b'] = buildSprite(t, BLACK, px);
      }
    };

    B.setView = function (view) {
      B.view = view;
      B.dirty = true;
    };
    B.markDirty = function () { B.dirty = true; };

    B.centerOf = function (sq) {
      var orient = B.view ? B.view.orientation : WHITE;
      var col = orient === WHITE ? KC.fileOf(sq) : 7 - KC.fileOf(sq);
      var row = orient === WHITE ? 7 - KC.rankOf(sq) : KC.rankOf(sq);
      return { x: B.border + col * B.cell + B.cell / 2, y: B.border + row * B.cell + B.cell / 2 };
    };

    B.squareAt = function (clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var col = Math.floor((clientX - rect.left - B.border) / B.cell);
      var row = Math.floor((clientY - rect.top - B.border) / B.cell);
      if (col < 0 || col > 7 || row < 0 || row > 7) return -1;
      var orient = B.view ? B.view.orientation : WHITE;
      var f = orient === WHITE ? col : 7 - col;
      var r = orient === WHITE ? 7 - row : row;
      return KC.sqOf(f, r);
    };

    B.startMove = function (move, piece) {
      B.anim = { from: move.from, to: move.to, piece: piece, start: nowMs(), dur: 300 };
      B.dirty = true;
    };

    B.spawnCapture = function (sq, color) {
      var c = B.centerOf(sq);
      for (var i = 0; i < 9; i++) {
        var a = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
        B.particles.push({
          x: c.x,
          y: c.y,
          vx: Math.cos(a) * (18 + Math.random() * 26),
          vy: Math.sin(a) * (18 + Math.random() * 26) - 30,
          life: 620,
          born: nowMs(),
          r: 3 + Math.random() * 4,
          color: color === WHITE ? PAL_WHITE.fur : PAL_BLACK.fur,
          kind: i % 3 === 0 ? 'heart' : 'puff',
        });
      }
      B.dirty = true;
    };

    B.spawnPaw = function (dataUrl, isSelf, sq) {
      if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.indexOf('data:image/') !== 0) return;
      var img = new window.Image();
      img.onload = function () {
        var c = B.centerOf(sq);
        B.paw = { img: img, isSelf: isSelf, x: c.x, y: c.y, start: nowMs(), dur: 460 };
        B.dirty = true;
      };
      img.src = dataUrl;
    };

    function drawFrame(ctx, size) {
      var grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, '#FFF9EF');
      grad.addColorStop(0.45, '#F9EAD6');
      grad.addColorStop(1, '#F1DCC1');
      rr(ctx, 0, 0, size, size, 14);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#E2CBAF';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.06;
      ctx.strokeStyle = '#A9814F';
      ctx.lineWidth = 1;
      for (var i = 0; i < 7; i++) {
        var y = 12 + i * (size / 8);
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.bezierCurveTo(size * 0.3, y - 3, size * 0.6, y + 4, size - 8, y - 1);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawWatermark(ctx, size) {
      if (B.border * 0.5 < 12) return;
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = '#8A6A4E';
      function paw(x, y, s) {
        ctx.beginPath();
        ctx.ellipse(x, y, 5 * s, 4.4 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x - 4.6 * s, y - 5 * s, 2.1 * s, 2.6 * s, -0.5, 0, Math.PI * 2);
        ctx.ellipse(x - 1.5 * s, y - 7 * s, 2.1 * s, 2.6 * s, -0.2, 0, Math.PI * 2);
        ctx.ellipse(x + 1.5 * s, y - 7 * s, 2.1 * s, 2.6 * s, 0.2, 0, Math.PI * 2);
        ctx.ellipse(x + 4.6 * s, y - 5 * s, 2.1 * s, 2.6 * s, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      var p = B.border * 0.5;
      paw(p + 4, size - p - 4, 1.1);
      paw(size - p - 4, p + 6, 1.1);
      ctx.restore();
    }

    function drawSquares(ctx) {
      var orient = B.view ? B.view.orientation : WHITE;
      for (var f = 0; f < 8; f++) {
        for (var r = 0; r < 8; r++) {
          var col = orient === WHITE ? f : 7 - f;
          var row = orient === WHITE ? 7 - r : r;
          var x = B.border + col * B.cell;
          var y = B.border + row * B.cell;
          ctx.fillStyle = (f + r) % 2 === 1 ? '#F3E2CC' : '#C9A27B';
          rr(ctx, x + 0.6, y + 0.6, B.cell - 1.2, B.cell - 1.2, 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(138,106,78,0.32)';
      ctx.lineWidth = 1;
      rr(ctx, B.border - 2.5, B.border - 2.5, B.cell * 8 + 5, B.cell * 8 + 5, 8);
      ctx.stroke();
    }

    function drawCoords(ctx, size) {
      var orient = B.view ? B.view.orientation : WHITE;
      ctx.save();
      ctx.fillStyle = 'rgba(107,78,54,0.55)';
      ctx.font = '600 ' + Math.max(8, Math.round(B.cell * 0.2)) + 'px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var i = 0; i < 8; i++) {
        var letter = orient === WHITE ? 'abcdefgh'.charAt(i) : 'abcdefgh'.charAt(7 - i);
        ctx.fillText(letter, B.border + i * B.cell + B.cell / 2, size - B.border / 2 + 1);
        var num = orient === WHITE ? String(8 - i) : String(i + 1);
        ctx.fillText(num, B.border / 2 - 1, B.border + i * B.cell + B.cell / 2);
      }
      ctx.restore();
    }

    function cellXY(sq) {
      var orient = B.view.orientation;
      var col = orient === WHITE ? KC.fileOf(sq) : 7 - KC.fileOf(sq);
      var row = orient === WHITE ? 7 - KC.rankOf(sq) : KC.rankOf(sq);
      return { x: B.border + col * B.cell, y: B.border + row * B.cell };
    }

    function fillCell(ctx, sq, color, alpha) {
      var p = cellXY(sq);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      rr(ctx, p.x + 1, p.y + 1, B.cell - 2, B.cell - 2, 4);
      ctx.fill();
      ctx.restore();
    }

    function strokeCell(ctx, sq, color, width) {
      var p = cellXY(sq);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width || 2;
      rr(ctx, p.x + 2, p.y + 2, B.cell - 4, B.cell - 4, 5);
      ctx.stroke();
      ctx.restore();
    }

    function drawCheckGlow(ctx, sq, ts) {
      var c = B.centerOf(sq);
      var pulse = 0.55 + 0.45 * Math.sin(ts / 420);
      var rad = B.cell * (0.66 + 0.06 * pulse);
      var grad = ctx.createRadialGradient(c.x, c.y, B.cell * 0.18, c.x, c.y, rad);
      grad.addColorStop(0, 'rgba(242,198,194,' + (0.5 * pulse + 0.22).toFixed(3) + ')');
      grad.addColorStop(0.62, 'rgba(242,198,194,' + (0.28 * pulse).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(242,198,194,0)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(c.x, c.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    B.render = function (ts) {
      var ctx = B.ctx;
      var view = B.view;
      if (!view || !B.size) return;
      var size = B.size;

      ctx.clearRect(0, 0, size, size);
      drawFrame(ctx, size);
      drawSquares(ctx);
      drawWatermark(ctx, size);
      drawCoords(ctx, size);

      var state = view.state;
      if (!state) return;

      if (view.lastMove) {
        fillCell(ctx, view.lastMove.from, '#FFF3D6', 0.5);
        fillCell(ctx, view.lastMove.to, '#FFF3D6', 0.62);
      }
      if (view.threatened && view.threatened.length) {
        for (var i = 0; i < view.threatened.length; i++) {
          strokeCell(ctx, view.threatened[i], 'rgba(226,160,154,0.85)', 1.6);
        }
      }
      if (view.selected >= 0) {
        fillCell(ctx, view.selected, '#FBEBC2', 0.92);
        strokeCell(ctx, view.selected, 'rgba(201,162,123,0.95)', 2);
      }
      var targets = view.targets || [];
      for (var t = 0; t < targets.length; t++) {
        var tc = B.centerOf(targets[t].sq);
        if (targets[t].capture) {
          ctx.save();
          ctx.strokeStyle = 'rgba(226,160,154,0.95)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(tc.x, tc.y, B.cell * 0.42, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.fillStyle = 'rgba(107,78,54,0.34)';
          ctx.beginPath();
          ctx.arc(tc.x, tc.y, B.cell * 0.13, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      if (view.checkSq >= 0) drawCheckGlow(ctx, view.checkSq, ts);

      var anim = B.anim;
      for (var sq = 0; sq < 64; sq++) {
        var p = state.board[sq];
        if (!p) continue;
        if (anim && sq === anim.to) continue;
        var c = B.centerOf(sq);
        var key = Math.abs(p) + (p > 0 ? 'w' : 'b');
        var sprite = B.sprites[key];
        if (!sprite) continue;
        var sz = B.cell * 0.96;
        var yOff = view.selected === sq ? Math.sin(ts / 260) * B.cell * 0.055 : 0;
        var xOff = view.checkSq === sq && state.inCheck ? Math.sin(ts / 48) * 1.8 : 0;
        ctx.drawImage(sprite, c.x - sz / 2 + xOff, c.y - sz / 2 + yOff, sz, sz);
      }

      if (anim) {
        var prog = clamp((ts - anim.start) / anim.dur, 0, 1);
        var a = B.centerOf(anim.from);
        var b = B.centerOf(anim.to);
        var e = easeOutCubic(prog);
        var x = a.x + (b.x - a.x) * e;
        var y = a.y + (b.y - a.y) * e - Math.sin(prog * Math.PI) * B.cell * 0.16;
        var akey = Math.abs(anim.piece) + (anim.piece > 0 ? 'w' : 'b');
        var asp = B.sprites[akey];
        if (asp) {
          var asz = B.cell * 0.96;
          ctx.drawImage(asp, x - asz / 2, y - asz / 2, asz, asz);
        }
        if (prog >= 1) B.anim = null;
      }

      if (B.particles.length) {
        var still = [];
        for (var k = 0; k < B.particles.length; k++) {
          var pt = B.particles[k];
          var age = ts - pt.born;
          if (age > pt.life) continue;
          var k2 = age / pt.life;
          var px = pt.x + pt.vx * k2 * 0.9;
          var py = pt.y + pt.vy * k2 * 0.9;
          ctx.save();
          ctx.globalAlpha = 1 - k2;
          if (pt.kind === 'heart') {
            ctx.fillStyle = 'rgba(226,160,154,0.9)';
            ctx.beginPath();
            ctx.moveTo(px, py + pt.r * 0.5);
            ctx.bezierCurveTo(px - pt.r, py - pt.r * 0.4, px - pt.r * 0.4, py - pt.r * 1.2, px, py - pt.r * 0.5);
            ctx.bezierCurveTo(px + pt.r * 0.4, py - pt.r * 1.2, px + pt.r, py - pt.r * 0.4, px, py + pt.r * 0.5);
            ctx.fill();
          } else {
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(px, py, pt.r * (1 - k2 * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          still.push(pt);
        }
        B.particles = still;
      }

      if (B.paw) {
        var pp = clamp((ts - B.paw.start) / B.paw.dur, 0, 1);
        var enter = pp < 0.45 ? pp / 0.45 : 1;
        var leave = pp > 0.7 ? (pp - 0.7) / 0.3 : 0;
        var alpha2 = pp > 0.7 ? 1 - leave : 1;
        var sign = B.paw.isSelf ? 1 : -1;
        var drop = ((1 - easeOutCubic(enter)) * 1.6 + easeOutCubic(leave) * 1.2) * B.cell * sign;
        var img = B.paw.img;
        var ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        var h = B.cell * 2.1;
        var w = h * ratio;
        if (w > B.cell * 2.4) { w = B.cell * 2.4; h = w / ratio; }
        ctx.save();
        ctx.globalAlpha = alpha2 * 0.95;
        ctx.translate(B.paw.x, B.paw.y + B.cell * 0.15 * sign + drop);
        if (B.paw.isSelf) ctx.rotate(Math.PI);
        ctx.drawImage(img, -w / 2, -h, w, h);
        ctx.restore();
        if (pp >= 1) B.paw = null;
      }

      if (B.hoverSq >= 0 && !B.anim) fillCell(ctx, B.hoverSq, 'rgba(255,255,255,0.18)', 0.4);
    };

    B.tick = function (ts) {
      if (!B.size) B.layout();
      var busy = B.dirty || B.anim || B.particles.length || B.paw ||
        (B.view && B.view.selected >= 0) || (B.view && B.view.checkSq >= 0);
      if (ts - B.lastDraw < (busy ? 16 : 40)) {
        window.requestAnimationFrame(B.tick);
        return;
      }
      B.lastDraw = ts;
      B.render(ts);
      B.dirty = false;
      window.requestAnimationFrame(B.tick);
    };

    return B;
  }

  // --------------------------------------------------------------------------
  // 运行时状态
  // --------------------------------------------------------------------------
  var el = {};
  var audio = null;
  var boardView = null;

  var G = {
    state: null,
    baseState: null,
    history: [],
    myColor: WHITE,
    peerColor: BLACK,
    mode: 'solo',
    phase: 'idle',
    room: null,
    live: false,
    role: 'solo',
    selected: -1,
    targets: [],
    armedSkill: -1,
    sightUntil: 0,
    seq: 0,
    myRating: 1000,
    peerRating: 1000,
    ratingDelta: null,
    skillCasts: 0,
    undoLeft: 1,
    pendingPromo: null,
    resultShown: false,
    startedAt: 0,
    endedAt: 0,
    seed: 0,
    code: '',
    clock: { w: BASE_MS, b: BASE_MS, run: null, last: 0 },
    muted: false,
    profile: { rating: 1000, wins: 0, losses: 0, draws: 0, best: 1000, soloWins: 0, soloLosses: 0 },
    selfMeta: null,
    peerMeta: null,
    selfAvatar: '',
    peerAvatar: '',
    selfPaw: '',
    peerPaw: '',
    graceTimer: 0,
    aiBusy: false,
    bannerAction: null,
    presets: [],
  };

  // --------------------------------------------------------------------------
  // Toast / Modal
  // --------------------------------------------------------------------------
  function showToast(text, ms) {
    if (!el.toast) return;
    el.toast.textContent = text;
    el.toast.hidden = false;
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(function () { el.toast.hidden = true; }, ms || 2200);
  }

  function openModal(title, html) {
    if (!el.modal) return;
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = html;
    el.modal.hidden = false;
    if (el.modalBody) el.modalBody.scrollTop = 0;
  }
  function closeModal() {
    if (el.modal) el.modal.hidden = true;
  }

  function confirmModal(title, text, onYes, yesLabel) {
    openModal(
      title,
      '<p>' + text + '</p>' +
        '<div class="dc-modal-actions">' +
        '<button type="button" class="dc-btn dc-btn-warn" id="dc-confirm-yes">' + (yesLabel || '确定') + '</button>' +
        '<button type="button" class="dc-btn" id="dc-confirm-no">取消</button>' +
        '</div>',
    );
    var yes = $('dc-confirm-yes');
    var no = $('dc-confirm-no');
    if (yes) yes.onclick = function () { closeModal(); onYes(); };
    if (no) no.onclick = closeModal;
  }

  // --------------------------------------------------------------------------
  // 本地档案
  // --------------------------------------------------------------------------
  function loadProfile() {
    if (!SDK || !SDK.storage || typeof SDK.storage.get !== 'function') return;
    try {
      Promise.resolve(SDK.storage.get(PROFILE_KEY))
        .then(function (data) {
          if (!data || typeof data !== 'object') return;
          G.profile.rating = Number(data.rating) || 1000;
          G.profile.wins = Number(data.wins) || 0;
          G.profile.losses = Number(data.losses) || 0;
          G.profile.draws = Number(data.draws) || 0;
          G.profile.best = Number(data.best) || G.profile.rating;
          G.profile.soloWins = Number(data.soloWins) || 0;
          G.profile.soloLosses = Number(data.soloLosses) || 0;
          G.muted = !!data.muted;
          G.myRating = G.profile.rating;
          refreshChrome();
          if (G.state) refreshPlayers();
        })
        .catch(function () {});
    } catch (_e) { /* ignore */ }
  }

  function saveProfile() {
    if (!SDK || !SDK.storage || typeof SDK.storage.set !== 'function') return;
    try {
      Promise.resolve(SDK.storage.set(PROFILE_KEY, {
        rating: Math.round(G.profile.rating),
        wins: G.profile.wins,
        losses: G.profile.losses,
        draws: G.profile.draws,
        best: Math.round(G.profile.best),
        soloWins: G.profile.soloWins,
        soloLosses: G.profile.soloLosses,
        muted: G.muted,
      })).catch(function () {});
    } catch (_e) { /* ignore */ }
  }

  // --------------------------------------------------------------------------
  // 顶栏 / 玩家条
  // --------------------------------------------------------------------------
  function refreshChrome() {
    if (el.muteBtn) el.muteBtn.textContent = G.muted ? '🔇' : '🔊';
    if (el.livePill) {
      el.livePill.className = 'dc-pill';
      if (G.phase === 'countdown') {
        el.livePill.classList.add('waiting');
        el.livePill.textContent = '⏱ 准备开局';
      } else if (G.phase === 'waiting') {
        el.livePill.classList.add('waiting');
        el.livePill.textContent = '⏳ 等待对方加入';
      } else if (G.live && G.room && G.room.peer) {
        el.livePill.classList.add('live');
        el.livePill.textContent = '● 联机中 · ' + (G.room.peer.nick || '好友');
      } else {
        el.livePill.classList.add('solo');
        el.livePill.textContent = '🐾 单人练习';
      }
    }
    if (el.inviteBtn) {
      el.inviteBtn.disabled = !G.room || (G.live && (G.phase === 'playing' || G.phase === 'countdown'));
      el.inviteBtn.textContent = G.phase === 'waiting' ? '⏳ 取消邀请' : '🎮 邀请好友';
      el.inviteBtn.title = G.room
        ? '向当前串门好友发起对局（对方未装也会自动安全安装）'
        : '先进入串门房间，再点这里邀请好友下棋';
    }
    if (el.friendBtn) {
      var show = false;
      var label = '加好友';
      if (G.room && G.room.peer && !G.room.freeChatUnlocked) {
        if (G.room.friendState === 'received') { show = true; label = '同意好友'; }
        else if (!G.room.friendState || G.room.friendState === 'none') { show = true; }
      }
      el.friendBtn.hidden = !show;
      el.friendBtn.textContent = label;
    }
  }

  function setAvatar(imgEl, faceEl, url, color) {
    if (!imgEl || !faceEl) return;
    if (url && url.indexOf('data:image/') === 0) {
      imgEl.src = url;
      imgEl.hidden = false;
      faceEl.hidden = true;
    } else {
      imgEl.hidden = true;
      faceEl.hidden = false;
      faceEl.textContent = color === WHITE ? '🐈' : '🐈‍⬛';
    }
  }

  var INITIAL_COUNTS = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1 };
  var GLYPHS = { 1: { w: '♙', b: '♟' }, 2: { w: '♘', b: '♞' }, 3: { w: '♗', b: '♝' }, 4: { w: '♖', b: '♜' }, 5: { w: '♕', b: '♛' } };

  function renderCaptured(container, capturedColor, state) {
    if (!container) return;
    var counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (var i = 0; i < 64; i++) {
      var p = state.board[i];
      if (p !== 0 && KC.colorOf(p) === capturedColor) {
        var t = KC.typeOf(p);
        if (counts[t] != null) counts[t] += 1;
      }
    }
    var html = '';
    for (var t2 = 5; t2 >= 1; t2--) {
      for (var k = 0; k < INITIAL_COUNTS[t2] - counts[t2]; k++) {
        html += '<span>' + GLYPHS[t2][capturedColor === WHITE ? 'w' : 'b'] + '</span>';
      }
    }
    container.innerHTML = html;
  }

  function updateClocks() {
    var peerMs = G.peerColor === WHITE ? G.clock.w : G.clock.b;
    var selfMs = G.myColor === WHITE ? G.clock.w : G.clock.b;
    if (el.peerClock) {
      el.peerClock.textContent = fmtClock(peerMs);
      el.peerClock.classList.toggle('active', G.clock.run === G.peerColor && G.phase === 'playing');
      el.peerClock.classList.toggle('low', peerMs <= 30000);
    }
    if (el.selfClock) {
      el.selfClock.textContent = fmtClock(selfMs);
      el.selfClock.classList.toggle('active', G.clock.run === G.myColor && G.phase === 'playing');
      el.selfClock.classList.toggle('low', selfMs <= 30000);
    }
  }

  function refreshPlayers() {
    var s = G.state;
    var myTurn = s && s.turn === G.myColor && G.phase === 'playing';
    var peerTurn = s && s.turn === G.peerColor && G.phase === 'playing';
    if (el.peerRow) el.peerRow.classList.toggle('active', peerTurn);
    if (el.selfRow) el.selfRow.classList.toggle('active', myTurn);

    var peerLabel = G.live && G.room && G.room.peer && G.room.peer.nick ? G.room.peer.nick : '橘猫 AI 陪练';
    if (el.peerName) el.peerName.textContent = peerLabel;
    if (el.selfName) el.selfName.textContent = (G.selfMeta && G.selfMeta.name) || '我的猫';
    if (el.peerRank) el.peerRank.textContent = G.live ? rankText(G.peerRating) : '本地陪练 · 无段位';
    if (el.selfRank) el.selfRank.textContent = rankText(G.myRating);

    setAvatar(el.peerAvatar, el.peerFace, G.peerAvatar, G.peerColor);
    setAvatar(el.selfAvatar, el.selfFace, G.selfAvatar, G.myColor);

    if (s) {
      renderCaptured(el.peerCaptured, G.peerColor, s);
      renderCaptured(el.selfCaptured, G.myColor, s);
    } else {
      if (el.peerCaptured) el.peerCaptured.innerHTML = '';
      if (el.selfCaptured) el.selfCaptured.innerHTML = '';
    }
    updateClocks();
  }

  // --------------------------------------------------------------------------
  // 技能栏
  // --------------------------------------------------------------------------
  function refreshSkills() {
    if (!el.skills) return;
    var s = G.state;
    if (!s || G.mode === 'solo') {
      el.skills.innerHTML =
        '<div class="dc-skill dc-skill-note"><span class="dc-skill-name">纯正统棋规练习 · 猫咪技能仅在联机对局开放</span></div>';
      return;
    }
    var key = colorKeyOf(G.myColor);
    var list = s.skills[key] || [];
    var turnNo = s.turnNo[key] || 0;
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var slot = list[i];
      var meta = SKILL_META[slot.id];
      if (!meta) continue;
      var cd = Math.max(0, slot.readyAt - turnNo);
      var usable = slot.uses > 0 && cd === 0 && s.turn === G.myColor && G.phase === 'playing' && !KC.rushBonusActive(s);
      html +=
        '<button type="button" class="dc-skill' + (usable ? '' : ' off') + (G.armedSkill === i ? ' armed' : '') + '"' +
        ' data-skill="' + i + '" title="' + meta.tip + '">' +
        '<span class="dc-skill-icon">' + skillIconSvg(slot.id) +
        (cd > 0 ? '<span class="dc-skill-cd">' + cd + '</span>' : '') + '</span>' +
        '<span class="dc-skill-name">' + meta.name + '</span>' +
        '<span class="dc-skill-uses">' + (slot.uses >= 900 ? '∞ 次' : '剩 ' + slot.uses + ' 次') + '</span>' +
        '</button>';
    }
    el.skills.innerHTML = html;
  }

  // --------------------------------------------------------------------------
  // 棋盘数据
  // --------------------------------------------------------------------------
  function refreshBoard() {
    if (!G.state || !boardView) return;
    var s = G.state;
    var targets = [];
    for (var i = 0; i < G.targets.length; i++) {
      var m = G.targets[i];
      targets.push({ sq: m.to, capture: m.ep || s.board[m.to] !== 0 });
    }
    var checkSq = -1;
    if (s.inCheck || s.status === 'checkmate') {
      var ks = KC.kingSquare(s.board, s.turn);
      if (ks >= 0) checkSq = ks;
    }
    var threatened = [];
    if (nowMs() < G.sightUntil) {
      var moves = KC.legalMoves(s, G.peerColor);
      var seen = {};
      for (var k = 0; k < moves.length; k++) {
        if (!seen[moves[k].from]) { seen[moves[k].from] = 1; threatened.push(moves[k].from); }
      }
    }
    boardView.setView({
      state: s,
      orientation: G.myColor,
      selected: G.selected,
      targets: targets,
      threatened: threatened,
      checkSq: checkSq,
      lastMove: s.lastMove || null,
    });
  }

  function refreshActions() {
    var playing = G.phase === 'playing';
    if (el.undoBtn) el.undoBtn.disabled = !playing || G.history.length <= 1 || (G.live && G.undoLeft <= 0);
    if (el.drawBtn) el.drawBtn.disabled = !(playing && G.live);
    if (el.resignBtn) el.resignBtn.disabled = !playing;
    if (el.rematchBtn) el.rematchBtn.hidden = !(G.phase === 'over' && G.live);
    if (el.skipBtn) el.skipBtn.hidden = !(playing && G.state && KC.rushBonusActive(G.state));
  }

  function refresh() {
    refreshChrome();
    refreshPlayers();
    refreshSkills();
    refreshBoard();
    refreshActions();
    if (el.boardHint) {
      if (G.armedSkill >= 0 && G.state) {
        var slot = KC.skillList(G.state, G.myColor)[G.armedSkill];
        var meta = slot ? SKILL_META[slot.id] : null;
        el.boardHint.hidden = false;
        el.boardHint.textContent = meta
          ? (meta.key === 'tangle' ? '点一枚敌方非王棋子' : '点一枚己方棋子')
          : '选择目标';
      } else {
        el.boardHint.hidden = true;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 时钟
  // --------------------------------------------------------------------------
  function clockAccumulate() {
    if (G.clock.run == null) return;
    var dt = nowMs() - G.clock.last;
    if (dt > 0) {
      if (G.clock.run === WHITE) G.clock.w -= dt;
      else G.clock.b -= dt;
    }
    G.clock.last = nowMs();
  }
  function clockStart(color) {
    clockAccumulate();
    G.clock.run = color;
    G.clock.last = nowMs();
  }
  function clockStop() {
    clockAccumulate();
    G.clock.run = null;
  }
  function clockAdd(color, ms) {
    if (color === WHITE) G.clock.w += ms;
    else G.clock.b += ms;
  }
  function checkTimeout() {
    if (G.phase !== 'playing' || G.clock.run == null) return;
    clockAccumulate();
    var left = G.clock.run === WHITE ? G.clock.w : G.clock.b;
    if (left <= 0) {
      if (G.clock.run === WHITE) G.clock.w = 0; else G.clock.b = 0;
      finishGame('timeout', KC.otherColor(G.clock.run), 'timeout');
    }
  }

  // --------------------------------------------------------------------------
  // 对局生命周期
  // --------------------------------------------------------------------------
  function buildLoadoutPair(seed) {
    var w = KC.rollLoadout(seed, 17);
    var b = KC.rollLoadout(seed, 91);
    return {
      idsW: w.map(function (x) { return x.id; }),
      idsB: b.map(function (x) { return x.id; }),
      jW: w.map(function (x) { return x.readyAt; }),
      jB: b.map(function (x) { return x.readyAt; }),
    };
  }

  var countdownTimer = 0;

  function startGame(opts) {
    opts = opts || {};
    window.clearInterval(countdownTimer);
    G.mode = opts.mode || 'solo';
    G.myColor = opts.myColor || WHITE;
    G.peerColor = KC.otherColor(G.myColor);
    G.seed = opts.seed || Math.floor(10000 + Math.random() * 89999);
    G.code = makeRoomCode(G.seed);
    G.role = opts.role || (opts.mode === 'solo' ? 'solo' : G.role);
    G.live = G.role === 'host' || G.role === 'guest';
    G.phase = 'countdown';
    G.skillCasts = 0;
    G.undoLeft = G.mode === 'fun' ? 99 : 1;
    G.resultShown = false;
    G.armedSkill = -1;
    G.selected = -1;
    G.targets = [];
    G.sightUntil = 0;
    G.pendingPromo = null;
    G.ratingDelta = null;
    G.seq = 0;

    var loadout = opts.loadout || buildLoadoutPair(G.seed);
    G.state = KC.newGame({
      seed: G.seed,
      mode: G.mode,
      skillIds: { w: loadout.idsW, b: loadout.idsB },
      cdJitter: { w: loadout.jW, b: loadout.jB },
    });
    G.baseState = G.state;
    G.history = [G.state];
    G.clock = { w: BASE_MS, b: BASE_MS, run: null, last: nowMs() };
    G.startedAt = 0;
    G.endedAt = 0;
    if (el.result) el.result.hidden = true;
    if (opts.instant) {
      G.phase = 'playing';
      G.startedAt = nowMs();
      if (el.counter) el.counter.hidden = true;
      clockStart(G.state.turn);
      refresh();
      if (!G.live && G.state.turn !== G.myColor) scheduleAi();
      return;
    }
    refresh();

    var n = 3;
    if (el.counter) {
      el.counter.hidden = false;
      el.counter.innerHTML = '<span>3</span>';
    }
    if (audio) audio.count();
    countdownTimer = window.setInterval(function () {
      n -= 1;
      if (n > 0) {
        if (el.counter) el.counter.innerHTML = '<span>' + n + '</span>';
        if (audio) audio.count();
        return;
      }
      window.clearInterval(countdownTimer);
      if (el.counter) {
        el.counter.innerHTML = '<span>开始</span>';
        window.setTimeout(function () { el.counter.hidden = true; }, 420);
      }
      if (G.phase !== 'countdown') return;
      G.phase = 'playing';
      G.startedAt = nowMs();
      clockStart(G.state.turn);
      refresh();
      if (!G.live && G.state.turn !== G.myColor) scheduleAi();
    }, 720);
  }

  function finishGame(status, winner, reason) {
    if (G.phase === 'over' || !G.state) return;
    G.phase = 'over';
    G.endedAt = nowMs();
    clockStop();
    G.state = KC.finishGame(G.state, status, winner, reason);
    var outcome = winner === 0 ? 'draw' : winner === G.myColor ? 'win' : 'loss';
    applyResult(outcome);
    refresh();
    showResult(outcome, reason);
  }

  function applyResult(outcome) {
    if (G.mode === 'solo') {
      if (outcome === 'win') G.profile.soloWins += 1;
      if (outcome === 'loss') G.profile.soloLosses += 1;
      saveProfile();
      return;
    }
    if (G.mode !== 'ranked') return;
    var k = 24;
    var expected = 1 / (1 + Math.pow(10, (G.peerRating - G.myRating) / 400));
    var score = outcome === 'win' ? 1 : outcome === 'loss' ? 0 : 0.5;
    var delta = Math.round(k * (score - expected));
    if (outcome === 'win') delta = Math.max(8, delta);
    if (outcome === 'loss') delta = Math.min(-8, delta);
    if (outcome === 'draw') delta += 2;
    G.ratingDelta = delta;
    G.profile.rating = clamp(G.profile.rating + delta, 0, 3000);
    G.myRating = G.profile.rating;
    if (G.profile.rating > G.profile.best) G.profile.best = G.profile.rating;
    if (outcome === 'win') G.profile.wins += 1;
    if (outcome === 'loss') G.profile.losses += 1;
    if (outcome === 'draw') G.profile.draws += 1;
    saveProfile();
  }

  function showResult(outcome, reason) {
    if (!el.result) return;
    G.resultShown = true;
    var titles = { win: '获胜啦喵！', loss: '惜败喵…', draw: '和棋喵～' };
    var cats = { win: '🐱', loss: '😿', draw: '🐾' };
    if (el.resultTitle) el.resultTitle.textContent = titles[outcome] || '对局结束';
    if (el.resultCat) el.resultCat.textContent = cats[outcome] || '🐱';
    if (el.resultReason) el.resultReason.textContent = KC.reasonText(reason);

    var dur = Math.max(0, ((G.endedAt || nowMs()) - (G.startedAt || nowMs())) / 1000);
    var mins = Math.floor(dur / 60);
    var secs = Math.floor(dur % 60);
    var ply = G.state ? G.state.ply : 0;
    var ratingLine = '';
    if (G.mode === 'ranked' && G.live && typeof G.ratingDelta === 'number') {
      var d = G.ratingDelta;
      ratingLine = '<div class="dc-result-stat"><b>' + (d > 0 ? '+' + d : String(d)) + '</b><span>积分</span></div>';
    }
    if (el.resultStats) {
      el.resultStats.innerHTML =
        '<div class="dc-result-stat"><b>' + Math.max(1, Math.ceil(ply / 2)) + '</b><span>回合</span></div>' +
        '<div class="dc-result-stat"><b>' + mins + ':' + (secs < 10 ? '0' : '') + secs + '</b><span>用时</span></div>' +
        '<div class="dc-result-stat"><b>' + G.skillCasts + '</b><span>技能</span></div>' +
        ratingLine;
    }
    el.result.hidden = false;

    if (audio) {
      if (outcome === 'win') audio.win();
      else if (outcome === 'loss') audio.lose();
    }
    try {
      if (SDK && SDK.bubble && typeof SDK.bubble.show === 'function') {
        Promise.resolve(SDK.bubble.show({
          icon: outcome === 'win' ? '🏆' : outcome === 'loss' ? '🐾' : '🐟',
          title: titles[outcome] || '对局结束',
          sub: '双猫国际象棋 · ' + KC.reasonText(reason),
          accent: outcome === 'win' ? 'amber' : 'violet',
          ttlMs: 4200,
        })).catch(function () {});
      }
      if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react(outcome === 'loss' ? 'curious' : 'cheer', { durationMs: 2600 })).catch(function () {});
      }
      if (SDK && SDK.visit && typeof SDK.visit.sendBubble === 'function' && G.live) {
        Promise.resolve(SDK.visit.sendBubble({ presetId: outcome === 'win' ? 'cheer' : 'pat' })).catch(function () {});
      }
    } catch (_e) { /* ignore */ }
  }

  // --------------------------------------------------------------------------
  // 选子 / 走子
  // --------------------------------------------------------------------------
  function myTurn() {
    return G.phase === 'playing' && !!G.state && G.state.turn === G.myColor;
  }

  function clearSelection() {
    G.selected = -1;
    G.targets = [];
    refreshBoard();
  }

  function selectSquare(sq) {
    var s = G.state;
    if (!s || sq < 0) { clearSelection(); return; }

    if (G.selected >= 0) {
      var hit = null;
      for (var i = 0; i < G.targets.length; i++) {
        if (G.targets[i].to === sq) { hit = G.targets[i]; break; }
      }
      if (hit) {
        if (hit.promo) askPromotion(hit);
        else doMove(hit, false);
        return;
      }
      if (s.board[sq] !== 0 && KC.colorOf(s.board[sq]) === G.myColor) {
        G.selected = -1;
        G.targets = [];
        selectSquare(sq);
        return;
      }
      clearSelection();
      return;
    }

    if (s.board[sq] === 0 || KC.colorOf(s.board[sq]) !== G.myColor) return;
    if (!myTurn()) { showToast('还没轮到你出手喵～'); return; }
    if (KC.rushBonusActive(s)) { showToast('提速的第二步只能走刚才那枚棋子'); return; }
    var moves = KC.movesFrom(s, G.myColor, sq);
    if (!moves.length) { showToast('这枚小猫现在走不了'); return; }
    G.selected = sq;
    G.targets = moves;
    if (audio) audio.select();
    refreshBoard();
  }

  function askPromotion(move) {
    G.pendingPromo = move;
    if (!el.promo || !el.promoList) return;
    var opts = [
      { type: QUEEN, name: '后' },
      { type: ROOK, name: '车' },
      { type: BISHOP, name: '象' },
      { type: KNIGHT, name: '马' },
    ];
    var html = '';
    for (var i = 0; i < opts.length; i++) {
      var key = opts[i].type + (G.myColor === WHITE ? 'w' : 'b');
      var sp = boardView && boardView.sprites[key];
      var src = sp ? sp.toDataURL('image/png') : '';
      html +=
        '<button type="button" class="dc-promo-item" data-promo="' + opts[i].type + '">' +
        (src ? '<img alt="" src="' + src + '">' : '') +
        '<span>' + opts[i].name + '</span></button>';
    }
    el.promoList.innerHTML = html;
    el.promo.hidden = false;
  }

  function resolvePromotion(type) {
    if (el.promo) el.promo.hidden = true;
    var pending = G.pendingPromo;
    G.pendingPromo = null;
    if (!pending) return;
    var move = null;
    for (var i = 0; i < G.targets.length; i++) {
      var m = G.targets[i];
      if (m.from === pending.from && m.to === pending.to && m.promo === type) { move = m; break; }
    }
    if (move) doMove(move, false);
  }

  function doMove(move, fromNet) {
    var s = G.state;
    if (!s || G.phase !== 'playing') return;
    var mover = s.turn;
    var piece = s.board[move.from];
    var next = KC.commitMove(s, move);
    if (!next) return;

    clockStop();
    if (!fromNet) clockAdd(mover, INCREMENT_MS);

    G.state = next;
    G.history.push(next);
    G.selected = -1;
    G.targets = [];
    G.armedSkill = -1;

    if (boardView) {
      boardView.startMove(move, piece);
      if (next.lastCaptured) {
        boardView.spawnCapture(next.lastCapturedSq, mover === WHITE ? BLACK : WHITE);
      }
      boardView.spawnPaw(mover === G.myColor ? G.selfPaw : G.peerPaw, mover === G.myColor, move.to);
    }

    if (audio) {
      if (next.lastCaptured) audio.capture();
      else audio.move(false);
      if (next.inCheck && next.status === 'playing') audio.check();
    }

    if (next.status === 'playing') clockStart(next.turn);

    if (!fromNet && G.live) {
      var payload = { t: 'mv', a: move.from, b: move.to, s: ++G.seq };
      if (move.promo) payload.p = move.promo;
      var remain = mover === WHITE ? G.clock.w : G.clock.b;
      payload.c = Math.max(0, Math.round(remain / 1000));
      send(payload);
    }

    refresh();

    if (next.status !== 'playing') {
      finishGame(next.status, next.winner, next.reason);
      return;
    }
    if (next.inCheck) showToast('将军喵！');
    if (G.live && next.turn === G.myColor && KC.rushBonusActive(next)) {
      showToast('小鱼提速：再走一步，不可吃子');
    }
    if (!G.live && next.turn !== G.myColor) scheduleAi();
  }

  function scheduleAi() {
    if (G.aiBusy || G.phase !== 'playing' || G.live) return;
    G.aiBusy = true;
    window.setTimeout(function () {
      G.aiBusy = false;
      if (G.phase !== 'playing' || !G.state || G.state.turn === G.myColor) return;
      var move = null;
      try { move = KC.chooseMove(G.state, 1); } catch (_e) { move = null; }
      if (move) doMove(move, false);
    }, 260);
  }

  // --------------------------------------------------------------------------
  // 技能
  // --------------------------------------------------------------------------
  function tryUseSkill(index) {
    var s = G.state;
    if (!s) return;
    if (G.mode === 'solo') {
      showToast('单人练习是纯正统棋规，技能只在联机对局开放');
      return;
    }
    if (!myTurn()) { showToast('还没轮到你出手喵～'); return; }
    var slot = KC.skillList(s, G.myColor)[index];
    if (!slot) return;
    var meta = SKILL_META[slot.id];
    if (G.armedSkill === index) {
      G.armedSkill = -1;
      refreshSkills();
      refreshBoard();
      return;
    }
    if (slot.uses <= 0) { showToast('这个技能本局次数用完了'); return; }
    var turnNo = s.turnNo[colorKeyOf(G.myColor)] || 0;
    if (turnNo < slot.readyAt) {
      showToast('技能冷却中，还要等 ' + (slot.readyAt - turnNo) + ' 回合');
      return;
    }
    if (meta.key === 'stealth') {
      G.armedSkill = index;
      showToast('选一枚己方非王棋子隐身（本回合它不能移动）');
    } else if (meta.key === 'tangle') {
      G.armedSkill = index;
      showToast('选一枚敌方非王棋子，锁住它下一回合');
    } else if (meta.key === 'rush') {
      G.armedSkill = index;
      showToast('选一枚己方棋子，本回合可走两步');
    } else {
      castSkill(index, -1);
      return;
    }
    refreshSkills();
    refreshBoard();
  }

  function castSkill(index, targetSq) {
    var res = KC.useSkill(G.state, G.myColor, index, targetSq);
    if (!res.ok) { showToast(res.message || '技能无法释放'); return; }
    var slot = KC.skillList(res.state, G.myColor)[index];
    var meta = slot ? SKILL_META[slot.id] : null;
    G.state = res.state;
    G.history.push(G.state);
    G.armedSkill = -1;
    G.selected = -1;
    G.targets = [];
    G.skillCasts += 1;

    if (meta && meta.key === 'sight') {
      G.sightUntil = nowMs() + 3000;
      window.setTimeout(function () { if (G.state) refreshBoard(); }, 3060);
    }
    if (audio) audio.skill();
    try {
      if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('curious', { durationMs: 1600 })).catch(function () {});
      }
    } catch (_e) { /* ignore */ }

    if (G.live && slot) {
      var payload = { t: 'sk', k: slot.id, s: ++G.seq };
      if (targetSq >= 0) payload.i = targetSq;
      send(payload);
    }
    showToast((meta ? meta.name : '技能') + ' 生效喵！');
    refresh();
  }

  function targetForArmedSkill(sq) {
    var s = G.state;
    var index = G.armedSkill;
    var slot = KC.skillList(s, G.myColor)[index];
    if (!slot) { G.armedSkill = -1; refreshSkills(); return; }
    var meta = SKILL_META[slot.id];
    var piece = s.board[sq];
    if (meta.key === 'stealth') {
      if (piece === 0 || KC.colorOf(piece) !== G.myColor || KC.typeOf(piece) === KING) {
        showToast('隐身只能选自己的非王小猫');
        return;
      }
    } else if (meta.key === 'tangle') {
      if (piece === 0 || KC.colorOf(piece) === G.myColor || KC.typeOf(piece) === KING) {
        showToast('毛球只能丢向敌方非王棋子');
        return;
      }
    } else if (meta.key === 'rush') {
      if (piece === 0 || KC.colorOf(piece) !== G.myColor) {
        showToast('提速只能选自己的棋子');
        return;
      }
    }
    castSkill(index, sq);
  }

  // --------------------------------------------------------------------------
  // 联机收发
  // --------------------------------------------------------------------------
  function send(payload) {
    if (!G.live || !SDK || !SDK.visit || typeof SDK.visit.send !== 'function') return;
    var bytes = 0;
    try { bytes = JSON.stringify(payload).length; } catch (_e) { bytes = 0; }
    if (bytes > 4096) { showToast('数据包超过 4KB，已拦截'); return; }
    try {
      Promise.resolve(SDK.visit.send(payload)).catch(function (err) {
        showToast('同步受限：' + (err && err.message ? err.message : '发送失败'), 3000);
      });
    } catch (_e) { /* ignore */ }
  }

  function startAsHost() {
    if (!G.state && !G.room) return;
    var seed = Math.floor(10000 + Math.random() * 89999);
    var loadout = buildLoadoutPair(seed);
    var hostIsWhite = seed % 2 === 0;
    G.live = true;
    G.role = 'host';
    send({
      t: 'st',
      sd: seed,
      w: hostIsWhite ? 1 : 0,
      md: G.mode === 'fun' ? 1 : 0,
      sk: [loadout.idsW, loadout.idsB],
      cj: [loadout.jW, loadout.jB],
      rt: Math.round(G.myRating),
      s: ++G.seq,
    });
    startGame({
      mode: G.mode,
      myColor: hostIsWhite ? WHITE : BLACK,
      seed: seed,
      role: 'host',
      loadout: loadout,
    });
  }

  function startAsGuest(msg) {
    if (!msg || typeof msg.sd !== 'number') return;
    var loadout = {
      idsW: (msg.sk && msg.sk[0]) || [1, 2, 3],
      idsB: (msg.sk && msg.sk[1]) || [1, 2, 3],
      jW: (msg.cj && msg.cj[0]) || [0, 0, 0],
      jB: (msg.cj && msg.cj[1]) || [0, 0, 0],
    };
    G.peerRating = typeof msg.rt === 'number' && msg.rt > 0 ? msg.rt : 1000;
    G.live = true;
    G.role = 'guest';
    startGame({
      mode: msg.md === 1 ? 'fun' : 'ranked',
      myColor: msg.w === 1 ? BLACK : WHITE,
      seed: msg.sd,
      role: 'guest',
      loadout: loadout,
    });
  }

  function sendSync() {
    if (!G.state || !G.live) return;
    var payload = KC.exportSync(G.state);
    payload.t = 'sy';
    payload.s = ++G.seq;
    payload.cw = Math.max(0, Math.round(G.clock.w / 1000));
    payload.cb = Math.max(0, Math.round(G.clock.b / 1000));
    send(payload);
  }

  function applyNetMove(a, b, promo, clockSec) {
    if (!G.state || G.state.turn === G.myColor) return;
    var move = KC.findMove(G.state, G.state.turn, a, b, promo);
    if (!move) {
      send({ t: 'ss', s: ++G.seq });
      showToast('棋局不同步，正在重新对齐…', 3000);
      return;
    }
    var peerKey = colorKeyOf(G.peerColor);
    doMove(move, true);
    if (typeof clockSec === 'number') {
      G.clock[peerKey] = Math.max(0, clockSec) * 1000;
      updateClocks();
    }
  }

  function showBanner(text, okLabel, noLabel, onOk, onNo) {
    if (!el.banner) return;
    if (el.bannerText) el.bannerText.textContent = text;
    if (el.bannerAccept) el.bannerAccept.textContent = okLabel;
    if (el.bannerDecline) el.bannerDecline.textContent = noLabel;
    el.banner.hidden = false;
    G.bannerAction = { ok: onOk, no: onNo };
  }

  function hideBanner() {
    if (el.banner) el.banner.hidden = true;
    G.bannerAction = null;
  }

  function handleMsg(msg) {
    if (!msg || typeof msg !== 'object') return;
    var t = msg.t;
    if (t === 'hi') {
      if (typeof msg.rt === 'number' && msg.rt > 0) G.peerRating = msg.rt;
      if (G.phase === 'waiting' && G.role === 'host') {
        clearHelloRetry();
        startAsHost();
      } else if (G.phase === 'waiting' && G.role === 'guest') {
        sendHello();
      } else if (G.phase === 'playing' && G.state && G.live) {
        sendSync();
      }
      return;
    }
    if (t === 'st') { clearHelloRetry(); startAsGuest(msg); return; }
    if (t === 'mv') { applyNetMove(msg.a, msg.b, msg.p || 0, msg.c); return; }
    if (t === 'sb') {
      if (G.state && KC.rushBonusActive(G.state)) {
        var ns = KC.skipBonus(G.state);
        if (ns) { G.state = ns; G.history.push(ns); refresh(); }
      }
      return;
    }
    if (t === 'sk') {
      var list = KC.skillList(G.state, G.peerColor);
      var idx = -1;
      for (var i = 0; i < list.length; i++) if (list[i].id === msg.k) idx = i;
      if (idx < 0) return;
      var res = KC.useSkill(G.state, G.peerColor, idx, typeof msg.i === 'number' ? msg.i : -1);
      if (res.ok) {
        G.state = res.state;
        G.history.push(G.state);
        if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
          Promise.resolve(SDK.pet.react('curious', { durationMs: 1500 })).catch(function () {});
        }
        refresh();
      }
      return;
    }
    if (t === 'sy') {
      var imported = KC.importSync(msg);
      if (!imported) return;
      G.state = imported;
      G.history = [imported];
      if (typeof msg.cw === 'number') G.clock.w = msg.cw * 1000;
      if (typeof msg.cb === 'number') G.clock.b = msg.cb * 1000;
      G.phase = 'playing';
      G.resultShown = false;
      if (el.result) el.result.hidden = true;
      clockStart(imported.turn);
      refresh();
      showToast('已与对手重新对齐棋局');
      return;
    }
    if (t === 'ss') { sendSync(); return; }
    if (t === 'rz') { finishGame('resign', G.myColor, 'resign'); return; }
    if (t === 'dr') {
      showBanner('对手提和，接受这局和棋吗？', '接受和棋', '拒绝',
        function () { send({ t: 'da', s: ++G.seq }); finishGame('draw', 0, 'draw-agree'); },
        function () { send({ t: 'dd', s: ++G.seq }); });
      return;
    }
    if (t === 'da') { finishGame('draw', 0, 'draw-agree'); return; }
    if (t === 'dd') { showToast('对手拒绝了和棋'); return; }
    if (t === 'ud') {
      if (G.mode === 'fun' || G.undoLeft > 0) {
        var n = typeof msg.n === 'number' ? clamp(msg.n, 1, 4) : 2;
        showBanner('对手请求悔棋，同意吗？', '同意', '拒绝',
          function () { applyUndo(n); send({ t: 'ua', n: n, s: ++G.seq }); },
          function () { send({ t: 'uno', s: ++G.seq }); });
      } else {
        send({ t: 'uno', s: ++G.seq });
      }
      return;
    }
    if (t === 'ua') {
      applyUndo(typeof msg.n === 'number' ? clamp(msg.n, 1, 4) : 2);
      showToast('悔棋成功');
      return;
    }
    if (t === 'uno') { showToast('对手不同意悔棋'); return; }
    if (t === 'rm') {
      showBanner('对手想再来一局，接受吗？', '再来一局', '稍后',
        function () {
          send({ t: 'ra', s: ++G.seq });
          if (G.role === 'host') startAsHost();
        },
        function () { send({ t: 'rn', s: ++G.seq }); });
      return;
    }
    if (t === 'ra') { if (G.role === 'host') startAsHost(); return; }
    if (t === 'rn') { showToast('对手暂时不想再来一局'); return; }
    if (t === 'x') { finishGame('resign', G.myColor, 'exit'); return; }
  }

  // --------------------------------------------------------------------------
  // 房间
  // --------------------------------------------------------------------------
  function isDataUrl(v) {
    return typeof v === 'string' && v.indexOf('data:image/') === 0;
  }

  function applyRoom(room) {
    if (!room) return;
    if (room.self) {
      if (isDataUrl(room.self.avatarDataUrl)) G.selfAvatar = room.self.avatarDataUrl;
      if (isDataUrl(room.self.pawDataUrl)) G.selfPaw = room.self.pawDataUrl;
      if (room.self.nick || room.self.breed) {
        G.selfMeta = G.selfMeta || {};
        if (room.self.nick) G.selfMeta.name = room.self.nick;
        if (room.self.breed) G.selfMeta.breed = room.self.breed;
      }
    }
    if (room.peer) {
      G.peerAvatar = isDataUrl(room.peer.avatarDataUrl) ? room.peer.avatarDataUrl : '';
      G.peerPaw = isDataUrl(room.peer.pawDataUrl) ? room.peer.pawDataUrl : '';
      G.peerMeta = { name: room.peer.nick, breed: room.peer.breed };
    }
  }

  var helloRetryTimer = 0;
  function clearHelloRetry() {
    if (helloRetryTimer) {
      window.clearInterval(helloRetryTimer);
      helloRetryTimer = 0;
    }
  }

  function enterCoopWaiting(role) {
    G.live = true;
    G.role = role === 'host' ? 'host' : 'guest';
    G.mode = G.mode === 'fun' ? 'fun' : 'ranked';
    G.phase = 'waiting';
    refreshChrome();
    refreshPlayers();
    sendHello();
    clearHelloRetry();
    var tries = 0;
    helloRetryTimer = window.setInterval(function () {
      tries += 1;
      if (!G.live || G.phase !== 'waiting' || tries > 8) {
        clearHelloRetry();
        return;
      }
      sendHello();
    }, 900);
  }

  function onRoomChanged(room) {
    var hadRoom = !!G.room;
    G.room = room || null;
    if (G.room) {
      window.clearTimeout(G.graceTimer);
      applyRoom(G.room);
      if ((G.room.autoJoined || G.room.loopback) && !(G.live && (G.phase === 'playing' || G.phase === 'countdown'))) {
        enterCoopWaiting(G.room.role === 'host' ? 'host' : 'guest');
      }
    } else {
      clearHelloRetry();
      if (hadRoom && G.live && G.phase === 'playing') {
        clockStop();
        showToast('连接中断，30 秒内回到房间可继续对局', 3600);
        G.graceTimer = window.setTimeout(function () {
          if (!G.room && G.phase === 'playing') finishGame('timeout', G.peerColor, 'disconnect');
        }, RECONNECT_GRACE_MS);
      }
      if (G.phase === 'waiting') {
        G.live = false;
        G.role = 'solo';
        startGame({ mode: 'solo', myColor: WHITE, role: 'solo', instant: true });
      }
    }
    refreshChrome();
    refreshPlayers();
  }

  function sendHello() {
    send({ t: 'hi', v: 3, rt: Math.round(G.myRating), s: ++G.seq });
  }

  function isMine(nick) {
    return G.selfMeta && G.selfMeta.name && nick && G.selfMeta.name === nick;
  }

  function findPeer(room) {
    if (!room) return null;
    if (room.peer) return room.peer;
    if (Array.isArray(room.participants)) {
      for (var i = 0; i < room.participants.length; i++) {
        var p = room.participants[i];
        if (!p) continue;
        if (isMine(p.nick)) continue;
        return p;
      }
    }
    return null;
  }

  function normalizeRoom(room) {
    if (!room) return null;
    if (!room.peer) room.peer = findPeer(room);
    return room;
  }

  // --------------------------------------------------------------------------
  // 交互：悔棋 / 和棋 / 认输 / 重开 / 气泡
  // --------------------------------------------------------------------------
  function applyUndo(n) {
    if (!G.state) return;
    var target = G.history.length - 1 - n;
    if (target < 0) target = 0;
    G.state = G.history[target];
    G.history = G.history.slice(0, target + 1);
    G.undoLeft = Math.max(0, G.undoLeft - 1);
    G.selected = -1;
    G.targets = [];
    G.armedSkill = -1;
    if (G.state.status === 'playing') G.phase = 'playing';
    clockStart(G.state.turn);
    refresh();
  }

  function requestUndo() {
    if (G.phase !== 'playing' || !G.state) return;
    if (!G.live) { applyUndo(2); showToast('已悔棋一步'); return; }
    if (G.undoLeft <= 0) { showToast('本局悔棋次数已用完'); return; }
    if (G.mode === 'fun') G.undoLeft = 99;
    send({ t: 'ud', n: 2, s: ++G.seq });
    showToast('已向对手发出悔棋请求…');
  }

  function requestDraw() {
    if (G.phase !== 'playing' || !G.live) return;
    send({ t: 'dr', s: ++G.seq });
    showToast('已向对手提出和棋');
  }

  function resignGame() {
    if (G.phase !== 'playing') return;
    confirmModal('确认认输？', '认输后本局判负，排位赛会结算积分。', function () {
      if (G.live) send({ t: 'rz', s: ++G.seq });
      finishGame('resign', G.peerColor, 'resign');
    }, '认输');
  }

  function requestRematch() {
    if (!G.live) { startGame({ mode: 'solo', myColor: WHITE, role: 'solo' }); return; }
    send({ t: 'rm', s: ++G.seq });
    showToast('已邀请对手再来一局');
  }

  var FALLBACK_BUBBLES = [
    { id: 'cheer', label: '加油喵' },
    { id: 'pat', label: '摸摸头' },
    { id: 'tease', label: '调皮' },
    { id: 'oops', label: '手滑了' },
    { id: 'gg', label: '好局' },
    { id: 'bye', label: '再见喵' },
  ];

  function openBubblePicker() {
    if (!SDK || !SDK.visit || typeof SDK.visit.sendBubble !== 'function') {
      showToast('当前客户端不支持气泡');
      return;
    }
    if (!G.live) { showToast('联机对局里才能给对手扔气泡'); return; }
    var list = G.presets.length ? G.presets : FALLBACK_BUBBLES;
    var html = '<div class="dc-bubble-grid">';
    for (var i = 0; i < list.length; i++) {
      html += '<button type="button" class="dc-btn" data-bubble="' + list[i].id + '">' + (list[i].label || list[i].id) + '</button>';
    }
    html += '</div><p class="dc-modal-hint">气泡使用官方预设，陌生人房不发送任何自由文本。</p>';
    openModal('给对面那只猫一个气泡', html);
    if (el.modalBody) {
      el.modalBody.onclick = function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-bubble]') : null;
        if (!btn) return;
        var id = btn.getAttribute('data-bubble');
        closeModal();
        Promise.resolve(SDK.visit.sendBubble({ presetId: id })).catch(function () {
          showToast('气泡没送出去，稍后再试');
        });
      };
    }
  }

  function openRules() {
    var rows = '';
    for (var i = 1; i <= 5; i++) {
      var m = SKILL_META[i];
      rows += '<li><strong>' + m.name + '</strong>：冷却 ' + m.cd + ' 回合，' +
        (m.uses > 100 ? '无限次' : '单局 ' + m.uses + ' 次') + '。' + m.tip + '。</li>';
    }
    openModal('双猫国际象棋 · 完整玩法',
      '<h4>棋盘与棋子</h4>' +
      '<p>8×8 标准棋盘（a–h / 1–8），双方各 16 枚猫咪拟人棋子，白猫先手。白后占白格、黑后占黑格，摆位与 FIDE 完全一致。</p>' +
      '<h4>正统走法</h4>' +
      '<ul>' +
      '<li>兵：直走一格，首步可两格，斜吃；保留升变与吃过路兵。</li>' +
      '<li>马：L 型走位，唯一可越子。</li>' +
      '<li>象：斜线无限，终身同色格。</li>' +
      '<li>车：横竖直线无限。</li>' +
      '<li>后：车 + 象全部能力。</li>' +
      '<li>王：八方向一格，不得送将、不得走入被攻击格；保留易位。</li>' +
      '</ul>' +
      '<h4>特殊规则</h4>' +
      '<ul>' +
      '<li>升变：兵到底线必须立即升变为后 / 车 / 象 / 马（不可留兵、不可升王）。</li>' +
      '<li>吃过路兵：仅限对方兵首步两格后紧邻的当前回合，过期失效。</li>' +
      '<li>易位：王车均未移动、中间无子、王未被将军、途经与落点不被攻击。</li>' +
      '</ul>' +
      '<h4>胜负与和棋</h4>' +
      '<ul>' +
      '<li>将死：对方王被将军且无任何合法解将走法，直接获胜。</li>' +
      '<li>超时、认输、断线 30 秒未归：判负。</li>' +
      '<li>逼和：未被将军但无合法走法，和棋。</li>' +
      '<li>三次重复局面：同一局面出现三次，可判和。</li>' +
      '<li>五十步规则：连续 50 回合无吃子、无兵移动，自动和棋。</li>' +
      '<li>子力不足：单王、王+单象、王+单马、同色双象等无法将死，判和。</li>' +
      '</ul>' +
      '<h4>猫咪技能（每局 5 选 3 随机携带）</h4>' +
      '<ul>' + rows + '</ul>' +
      '<h4>回合与时限</h4>' +
      '<p>每方 10 分钟局时 + 每步 3 秒，超时判负；落子、技能、倒计时全程同步，禁止悔棋（娱乐房可开 1 次或无限悔棋）。</p>' +
      '<h4>模式</h4>' +
      '<ul>' +
      '<li>标准排位：正统棋规 + 技能平衡，计入段位积分。</li>' +
      '<li>娱乐好友房：可无限悔棋、技能不限次数，纯休闲不计分。</li>' +
      '</ul>' +
      '<h4>段位</h4>' +
      '<p>菜鸟幼猫 &lt;1100 · 乖巧奶猫 1100–1249 · 灵动家猫 1250–1399 · 勇武战猫 1400–1599 · 棋艺猫王 ≥1600。技能使用不影响积分，纯棋力判定段位。</p>' +
      '<h4>隐私与权限</h4>' +
      '<p>仅用 4 项权限：visit.coop（串门联机与对局同步）、pet.meta（读取双方真实头像与猫爪贴图）、pet.react（落子 / 将军 / 结算时桌宠反应）、storage.local（只存段位与战绩，≤512KB）。全程本地沙箱运行，不发起任何网络请求，不记录按键，不保存聊天内容。</p>');
  }

  // --------------------------------------------------------------------------
  // 交互绑定
  // --------------------------------------------------------------------------
  function bindBoard() {
    if (!el.board) return;

    el.board.addEventListener('click', function (ev) {
      if (!G.state || !boardView) return;
      if (G.phase !== 'playing') {
        if (G.phase === 'over' && el.result) el.result.hidden = false;
        return;
      }
      var sq = boardView.squareAt(ev.clientX, ev.clientY);
      if (sq < 0) return;

      if (G.armedSkill >= 0) { targetForArmedSkill(sq); return; }

      if (KC.rushBonusActive(G.state) && G.state.turn === G.myColor) {
        var rushSq = G.state.effects.rush[colorKeyOf(G.myColor)].sq;
        var list = KC.movesFrom(G.state, G.myColor, rushSq);
        var pick = null;
        for (var i = 0; i < list.length; i++) if (list[i].to === sq) { pick = list[i]; break; }
        if (!pick) { showToast('提速第二步不能吃子，也不能回起点'); return; }
        if (G.live) {
          var pl = { t: 'mv', a: pick.from, b: pick.to, s: ++G.seq };
          var left = G.myColor === WHITE ? G.clock.w : G.clock.b;
          pl.c = Math.max(0, Math.round(left / 1000));
          send(pl);
        }
        doMove(pick, false);
        return;
      }

      selectSquare(sq);
    });

    el.board.addEventListener('mousemove', function (ev) {
      if (!boardView) return;
      var sq = boardView.squareAt(ev.clientX, ev.clientY);
      if (sq !== boardView.hoverSq) {
        boardView.hoverSq = sq;
        boardView.markDirty();
      }
    });

    el.board.addEventListener('mouseleave', function () {
      if (!boardView) return;
      boardView.hoverSq = -1;
      boardView.markDirty();
    });

    el.board.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
      G.armedSkill = -1;
      clearSelection();
      refreshSkills();
    });
  }

  function bindUi() {
    if (el.inviteBtn) {
      el.inviteBtn.addEventListener('click', function () {
        if (!SDK || !SDK.visit) { showToast('串门模块还没准备好'); return; }
        if (!G.room) { showToast('先在桌宠里进入串门房间，再邀请好友对弈'); return; }
        if (G.live && (G.phase === 'playing' || G.phase === 'countdown')) return;
        if (G.phase === 'waiting') {
          clearHelloRetry();
          Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
          G.live = false;
          G.role = 'solo';
          startGame({ mode: 'solo', myColor: WHITE, role: 'solo', instant: true });
          showToast('已取消邀请');
          return;
        }
        G.mode = G.mode === 'fun' ? 'fun' : 'ranked';
        G.role = 'host';
        G.phase = 'waiting';
        G.live = true;
        refreshChrome();
        Promise.resolve(SDK.visit.invite({ m: 'dc1' }))
          .then(function () { showToast('邀请已发出，等对面那只猫入座…', 3200); })
          .catch(function (err) {
            clearHelloRetry();
            G.live = false;
            G.role = 'solo';
            startGame({ mode: 'solo', myColor: WHITE, role: 'solo', instant: true });
            showToast('邀请失败：' + (err && err.message ? err.message : '未知原因'), 3200);
          });
      });
    }

    if (el.friendBtn) {
      el.friendBtn.addEventListener('click', function () {
        if (!SDK || !SDK.visit || !G.room) return;
        if (G.room.friendState === 'received') {
          Promise.resolve(SDK.visit.acceptFriend()).then(function () {
            showToast('已是好友，气泡自由啦');
          }).catch(function () {});
        } else {
          Promise.resolve(SDK.visit.requestFriend()).then(function () {
            showToast('好友申请已发送');
          }).catch(function () {});
        }
      });
    }

    if (el.bubbleBtn) el.bubbleBtn.addEventListener('click', openBubblePicker);
    if (el.muteBtn) {
      el.muteBtn.addEventListener('click', function () {
        G.muted = !G.muted;
        refreshChrome();
        saveProfile();
      });
    }
    if (el.ruleBtn) el.ruleBtn.addEventListener('click', openRules);

    if (el.bannerAccept) {
      el.bannerAccept.addEventListener('click', function () {
        var act = G.bannerAction;
        hideBanner();
        if (act && act.ok) act.ok();
      });
    }
    if (el.bannerDecline) {
      el.bannerDecline.addEventListener('click', function () {
        var act = G.bannerAction;
        hideBanner();
        if (act && act.no) act.no();
      });
    }

    if (el.skills) {
      el.skills.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-skill]') : null;
        if (!btn) return;
        var idx = parseInt(btn.getAttribute('data-skill'), 10);
        if (idx >= 0) tryUseSkill(idx);
      });
    }

    if (el.promoList) {
      el.promoList.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-promo]') : null;
        if (!btn) return;
        resolvePromotion(parseInt(btn.getAttribute('data-promo'), 10));
      });
    }

    if (el.undoBtn) el.undoBtn.addEventListener('click', requestUndo);
    if (el.drawBtn) el.drawBtn.addEventListener('click', requestDraw);
    if (el.resignBtn) el.resignBtn.addEventListener('click', resignGame);
    if (el.rematchBtn) el.rematchBtn.addEventListener('click', requestRematch);

    if (el.skipBtn) {
      el.skipBtn.addEventListener('click', function () {
        if (!G.state || !KC.rushBonusActive(G.state)) return;
        var next = KC.skipBonus(G.state);
        if (!next) return;
        G.state = next;
        G.history.push(next);
        if (G.live) send({ t: 'sb', s: ++G.seq });
        refresh();
        showToast('已结束这次提速');
      });
    }

    if (el.modalClose) el.modalClose.addEventListener('click', closeModal);
    if (el.modal) {
      el.modal.addEventListener('click', function (ev) {
        if (ev.target === el.modal) closeModal();
      });
    }

    if (el.resultAgain) {
      el.resultAgain.addEventListener('click', function () {
        if (!G.live) { startGame({ mode: 'solo', myColor: WHITE, role: 'solo' }); return; }
        if (G.role === 'host') startAsHost();
        else { send({ t: 'rm', s: ++G.seq }); showToast('已邀请对手再来一局'); }
      });
    }
    if (el.resultClose) {
      el.resultClose.addEventListener('click', function () { el.result.hidden = true; });
    }

    if (el.soloBtn) {
      el.soloBtn.addEventListener('click', function () {
        var go = function () {
          if (G.live && G.phase === 'playing') send({ t: 'x', s: ++G.seq });
          G.mode = 'solo';
          G.live = false;
          G.role = 'solo';
          startGame({ mode: 'solo', myColor: WHITE, role: 'solo' });
        };
        if (G.live && (G.phase === 'playing' || G.phase === 'countdown')) {
          confirmModal('开始单人练习？', '当前联机对局会被放弃，对手判胜。', go, '放弃对局');
          return;
        }
        go();
      });
    }
  }

  // --------------------------------------------------------------------------
  // 邀请
  // --------------------------------------------------------------------------
  function onInvite(payload) {
    var who = '对面那只猫';
    if (payload) {
      if (payload.fromNick) who = payload.fromNick;
      else if (payload.nick) who = payload.nick;
      else if (payload.from && payload.from.nick) who = payload.from.nick;
    }
    showBanner(who + ' 邀请你下一盘双猫象棋', '入座开下', '婉拒', function () {
      Promise.resolve(SDK.visit.acceptInvite())
        .then(function () {
          enterCoopWaiting('guest');
          showToast('已入座，正在同步棋盘…');
        })
        .catch(function () { showToast('入座失败，请重试'); });
    }, function () {
      Promise.resolve(SDK.visit.declineInvite()).catch(function () {});
    });
  }

  function onInviteReply(payload) {
    var st = payload && (payload.status || payload.result);
    if (payload && (payload.accept === true || st === 'accepted' || st === 'accept' || st === 'ok')) {
      if (G.phase === 'waiting' && G.role === 'host') {
        clearHelloRetry();
        startAsHost();
      }
      return;
    }
    if (payload && (payload.accept === false || st === 'declined' || st === 'decline' || st === 'rejected')) {
      clearHelloRetry();
      G.live = false;
      G.role = 'solo';
      startGame({ mode: 'solo', myColor: WHITE, role: 'solo', instant: true });
      showToast('对方婉拒了这局棋');
    }
  }

  function normalizePresets(list) {
    var out = [];
    if (!list || !list.length) return out;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (typeof p === 'string') out.push({ id: p, label: p });
      else if (p && (p.id || p.presetId || p.key)) {
        out.push({
          id: p.id || p.presetId || p.key,
          label: p.label || p.name || p.title || p.id || p.presetId || '',
        });
      }
    }
    return out;
  }

  // --------------------------------------------------------------------------
  // 元素收集
  // --------------------------------------------------------------------------
  function collectEls() {
    el = {
      toast: $('dc-toast'),
      banner: $('dc-banner'),
      bannerText: $('dc-banner-text'),
      bannerAccept: $('dc-banner-accept'),
      bannerDecline: $('dc-banner-decline'),
      livePill: $('dc-live-pill'),
      inviteBtn: $('dc-btn-invite'),
      soloBtn: $('dc-btn-solo'),
      friendBtn: $('dc-btn-friend'),
      bubbleBtn: $('dc-btn-bubble'),
      muteBtn: $('dc-btn-mute'),
      ruleBtn: $('dc-btn-rule'),
      peerRow: $('dc-peer-row'),
      peerAvatar: $('dc-peer-avatar'),
      peerFace: $('dc-peer-face'),
      peerName: $('dc-peer-name'),
      peerRank: $('dc-peer-rank'),
      peerCaptured: $('dc-peer-captured'),
      peerClock: $('dc-peer-clock'),
      selfRow: $('dc-self-row'),
      selfAvatar: $('dc-self-avatar'),
      selfFace: $('dc-self-face'),
      selfName: $('dc-self-name'),
      selfRank: $('dc-self-rank'),
      selfCaptured: $('dc-self-captured'),
      selfClock: $('dc-self-clock'),
      board: $('dc-board'),
      boardWrap: $('dc-board-wrap'),
      boardHint: $('dc-board-hint'),
      counter: $('dc-counter'),
      promo: $('dc-promo'),
      promoList: $('dc-promo-list'),
      result: $('dc-result'),
      resultCat: $('dc-result-cat'),
      resultTitle: $('dc-result-title'),
      resultReason: $('dc-result-reason'),
      resultStats: $('dc-result-stats'),
      resultAgain: $('dc-result-again'),
      resultClose: $('dc-result-close'),
      skills: $('dc-skills'),
      undoBtn: $('dc-act-undo'),
      drawBtn: $('dc-act-draw'),
      resignBtn: $('dc-act-resign'),
      rematchBtn: $('dc-act-rematch'),
      skipBtn: $('dc-act-skip'),
      modal: $('dc-modal'),
      modalTitle: $('dc-modal-title'),
      modalBody: $('dc-modal-body'),
      modalClose: $('dc-modal-close'),
    };
  }

  // --------------------------------------------------------------------------
  // SDK 接线
  // --------------------------------------------------------------------------
  function bootSdk() {
    if (!SDK) return;

    try {
      var ready = typeof SDK.ready === 'function' ? SDK.ready() : null;
      Promise.resolve(ready).then(function (data) {
        if (data && data.petMeta) {
          G.selfMeta = data.petMeta;
          if (isDataUrl(data.petMeta.avatarDataUrl)) G.selfAvatar = data.petMeta.avatarDataUrl;
          if (isDataUrl(data.petMeta.pawDataUrl)) G.selfPaw = data.petMeta.pawDataUrl;
        }
        if (data && data.room) onRoomChanged(normalizeRoom(data.room));
        refreshPlayers();
      }).catch(function () {});
    } catch (_e) { /* ignore */ }

    if (!SDK.visit || typeof SDK.visit.on !== 'function') return;

    SDK.visit.on('msg', function (m) {
      handleMsg(m && m.payload && !m.t ? m.payload : m);
    });
    SDK.visit.on('roomChanged', function (room) {
      onRoomChanged(normalizeRoom(room));
    });
    SDK.visit.on('invite', onInvite);
    SDK.visit.on('inviteReply', onInviteReply);
    SDK.visit.on('error', function (e) {
      if (e && e.message) showToast(e.message, 2600);
    });

    if (typeof SDK.visit.getRoom === 'function') {
      Promise.resolve(SDK.visit.getRoom()).then(function (room) {
        if (room) onRoomChanged(normalizeRoom(room));
      }).catch(function () {});
    }
    if (typeof SDK.visit.getPresets === 'function') {
      Promise.resolve(SDK.visit.getPresets()).then(function (list) {
        G.presets = normalizePresets(list);
      }).catch(function () {});
    }
  }

  // --------------------------------------------------------------------------
  // 启动
  // --------------------------------------------------------------------------
  var heartbeat = 0;
  var resizeObserver = null;

  function relayout() {
    if (!boardView) return;
    boardView.layout();
    boardView.markDirty();
    if (G.state) refreshBoard();
  }

  function boot() {
    if (!KC) return;
    collectEls();
    audio = createAudio(function () { return G.muted; });

    if (el.board) {
      boardView = createBoardView(el.board);
      boardView.layout();
      window.requestAnimationFrame(boardView.tick);
    }

    loadProfile();
    bindBoard();
    bindUi();

    // 开窗即刻进入可落子的单人练习对局（不再卡在 idle 点不动）
    startGame({ mode: 'solo', myColor: WHITE, role: 'solo', instant: true });

    bootSdk();

    if (window.ResizeObserver && el.boardWrap) {
      resizeObserver = new window.ResizeObserver(function () { relayout(); });
      resizeObserver.observe(el.boardWrap);
    } else {
      window.addEventListener('resize', relayout);
    }
    window.addEventListener('orientationchange', relayout);
    window.setTimeout(relayout, 60);

    heartbeat = window.setInterval(function () {
      checkTimeout();
      updateClocks();
    }, 400);

    window.addEventListener('pagehide', function () {
      if (heartbeat) window.clearInterval(heartbeat);
      if (resizeObserver) resizeObserver.disconnect();
      if (audio) audio.dispose();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
