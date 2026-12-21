(function () {
  'use strict';

  /* =========================================================
   * 双猫黑八 · Dual-Cat 8-Ball
   * KuroCat Skills API v3.1 · schemaVersion 1 · window.mode panel
   * 作者：又一冬 · MIT
   * 纯本地沙箱：无外部网络请求、不记录任何按键内容
   * ========================================================= */

  var SDK = typeof window !== 'undefined' && window.KuroSkill ? window.KuroSkill : null;

  /* ---------- 球桌几何（逻辑坐标） ---------- */
  var W = 1000;
  var H = 540;
  var FELT = { x: 44, y: 44, w: 912, h: 452 };
  var R = 11.5;
  var POCKET_R = 25;
  var POCKET_CATCH = 19.5;
  var POCKETS = [
    { x: FELT.x, y: FELT.y, kind: 'corner' },
    { x: 500, y: FELT.y - 6, kind: 'side' },
    { x: FELT.x + FELT.w, y: FELT.y, kind: 'corner' },
    { x: FELT.x, y: FELT.y + FELT.h, kind: 'corner' },
    { x: 500, y: FELT.y + FELT.h + 6, kind: 'side' },
    { x: FELT.x + FELT.w, y: FELT.y + FELT.h, kind: 'corner' }
  ];
  var CUE_HOME = { x: FELT.x + FELT.w * 0.24, y: 270 };
  var FOOT_SPOT = { x: FELT.x + FELT.w * 0.72, y: 270 };

  var STEP = 1 / 240;
  var FRICTION = 165;
  var DRAG = 0.48;
  var CUSHION = 0.84;
  var BALL_REST = 0.955;
  var MIN_SPEED = 320;
  var MAX_SPEED = 3050;
  var STOP_EPS = 6;

  var BALL_COLORS = [
    null,
    '#f0c14b', '#3a6ea5', '#c0483c', '#7a4f9e', '#e08a35', '#2f7d5b', '#8d3446',
    '#23232b',
    '#f0c14b', '#3a6ea5', '#c0483c', '#7a4f9e', '#e08a35', '#2f7d5b', '#8d3446'
  ];

  /* ---------- 文案 ---------- */
  var L = {
    zh: {
      title: '双猫黑八',
      sub: '3D 可爱动漫球房 · 又一冬',
      solo: '🤖 单人练习',
      live: '🐾 联机对战',
      wait: '⏳ 等待好友',
      invite: '邀请好友',
      inviteSent: '邀请已发出，等好友进桌…',
      needRoom: '先在 KuroCat 里和好友串门，再邀请开桌',
      notHost: '让房主重新摆球喵',
      turnYou: '轮到你了',
      turnPeer: '等待对方',
      handYou: '自由球 · 拖动白球',
      rolling: '球在滚…',
      groupNone: '球组待定',
      groupSolid: '全色 1–7',
      groupStripe: '花色 9–15',
      groupEight: '打黑八',
      round: '第 {n} 局',
      hintAim: '移动鼠标悬停瞄准 · 按住左键向后拉杆蓄力，松手出球',
      hintPull: '向后拉杆蓄力，松手出球（回推或右键取消）',
      hintWait: '等对方出杆喵～',
      hintHand: '自由球：把白球拖到合适位置',
      hintRoll: '球还在滚，稳住喵…',
      hintEnd: '这局结束啦，再来一局？',
      pot: '漂亮，进袋！',
      turnSwitch: '换对方出杆',
      foulCue: '白球落袋，对方自由球',
      foulAir: '空杆了，对方自由球',
      foulWrong: '先碰到不该碰的球，犯规',
      foulRail: '碰球后没有球碰库，犯规',
      foulEight: '先碰黑八，犯规',
      foulMust8: '该打黑八啦，犯规',
      breakEight: '开球黑八进袋，重新摆回',
      win: '清台成功！',
      winSub: '黑八稳稳落袋，桌面小猫为你欢呼。',
      lose: '这局输了喵',
      loseSub: '黑八被对手收走，再来一局翻盘。',
      peerWon: '好友赢下这一局',
      selfWon: '你赢下这一局',
      again: '再来一局',
      rack: '重新摆球',
      yield: '认输',
      yieldArm: '再点一次确认',
      invited: '邀请你打一局双猫黑八！',
      inviteBanner: '好友邀请你来一局双猫黑八！',
      waitHost: '等待房主开局…',
      friendAdd: '加好友',
      friendSent: '好友申请已发送',
      friendAccept: '接受好友',
      friendDone: '已是好友',
      friendReceive: '对方想加你好友',
      left: '好友离开球房，已切回练习',
      sync: '正在同步球桌…',
      resync: '重新同步球桌',
      aiName: 'AI 小猫',
      selfName: '我的小猫',
      peerName: '好友猫',
      muteOn: '音效已开',
      muteOff: '音效已关',
      stats: '胜 {w} · 负 {l}',
      breakHint: '开球啦！移动鼠标瞄准，按住左键向后拉杆蓄力',
      err: '联机提示：'
    },
    en: {
      title: 'Dual-Cat 8-Ball',
      sub: '3D cute anime billiards · by 又一冬',
      solo: '🤖 Solo practice',
      live: '🐾 Live match',
      wait: '⏳ Waiting',
      invite: 'Invite',
      inviteSent: 'Invite sent. Waiting for your friend…',
      needRoom: 'Visit a friend in KuroCat first, then invite them',
      notHost: 'Only the host can re-rack',
      turnYou: 'Your turn',
      turnPeer: 'Their turn',
      handYou: 'Ball in hand · drag the cue ball',
      rolling: 'Balls rolling…',
      groupNone: 'Group open',
      groupSolid: 'Solids 1–7',
      groupStripe: 'Stripes 9–15',
      groupEight: 'On the 8',
      round: 'Rack {n}',
      hintAim: 'Hover to aim · hold left-click and pull back to charge, release to shoot',
      hintPull: 'Pull back to charge, release to shoot (push forward or right-click to cancel)',
      hintWait: 'Waiting for the other cat…',
      hintHand: 'Ball in hand: drag the cue ball to a good spot',
      hintRoll: 'Still rolling…',
      hintEnd: 'Rack over. Another one?',
      pot: 'Clean pot!',
      turnSwitch: 'Turn passes',
      foulCue: 'Cue ball potted — ball in hand',
      foulAir: 'Air shot — ball in hand',
      foulWrong: 'Wrong ball first — foul',
      foulRail: 'No rail after contact — foul',
      foulEight: 'Hit the 8 first — foul',
      foulMust8: 'You are on the 8 — foul',
      breakEight: '8 on the break — re-spotted',
      win: 'Table cleared!',
      winSub: 'The 8 dropped clean. Your desktop cat is cheering.',
      lose: 'Lost this rack',
      loseSub: 'Your friend took the 8. Run it back?',
      peerWon: 'Your friend wins this rack',
      selfWon: 'You win this rack',
      again: 'Rematch',
      rack: 'Re-rack',
      yield: 'Concede',
      yieldArm: 'Tap again',
      invited: 'invites you to a dual-cat 8-ball game!',
      inviteBanner: 'Your friend invites you to dual-cat 8-ball!',
      waitHost: 'Waiting for the host to break…',
      friendAdd: 'Add friend',
      friendSent: 'Friend request sent',
      friendAccept: 'Accept friend',
      friendDone: 'Friends',
      friendReceive: 'They want to be friends',
      left: 'Friend left. Back to practice.',
      sync: 'Syncing table…',
      resync: 'Sync table',
      aiName: 'AI Cat',
      selfName: 'My Cat',
      peerName: 'Friend Cat',
      muteOn: 'Sound on',
      muteOff: 'Sound off',
      stats: 'W {w} · L {l}',
      breakHint: 'Break! Hover to aim, hold and pull back to shoot',
      err: 'Relay: '
    }
  };

  var lang = 'zh';
  function t(key, vars) {
    var dict = L[lang] || L.zh;
    var s = dict[key] || L.zh[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.replace('{' + k + '}', String(vars[k]));
      });
    }
    return s;
  }

  /* ---------- DOM ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    canvas: $('db-table'),
    wrap: $('db-board-wrap'),
    title: $('db-title'),
    sub: $('db-sub'),
    live: $('db-live'),
    invite: $('db-invite'),
    solo: $('db-solo'),
    rules: $('db-rules'),
    mute: $('db-mute'),
    selfCard: $('db-card-self'),
    peerCard: $('db-card-peer'),
    selfAvatar: $('db-self-avatar'),
    selfFallback: $('db-self-fallback'),
    peerAvatar: $('db-peer-avatar'),
    peerFallback: $('db-peer-fallback'),
    selfName: $('db-self-name'),
    peerName: $('db-peer-name'),
    selfGroup: $('db-self-group'),
    peerGroup: $('db-peer-group'),
    selfBalls: $('db-self-balls'),
    peerBalls: $('db-peer-balls'),
    turnText: $('db-turn-text'),
    round: $('db-round'),
    hint: $('db-hint'),
    emotes: $('db-emotes'),
    friend: $('db-friend'),
    rack: $('db-rack'),
    yield: $('db-yield'),
    foot: $('db-foot'),
    banner: $('db-banner'),
    bannerText: $('db-banner-text'),
    accept: $('db-accept'),
    decline: $('db-decline'),
    result: $('db-result'),
    resultTitle: $('db-result-title'),
    resultSub: $('db-result-sub'),
    resultBall: $('db-result-ball'),
    again: $('db-again'),
    closeResult: $('db-close-result'),
    toast: $('db-toast'),
    rulesModal: $('db-rules-modal'),
    rulesClose: $('db-rules-close')
  };

  var ctx = el.canvas ? el.canvas.getContext('2d') : null;
  var view = { cssW: 1, cssH: 1, scale: 1, ox: 0, oy: 0, dpr: 1 };
  var lastFrame = 0;

  /* ---------- 游戏状态 ---------- */
  var G = {
    balls: [],
    turn: 'a',
    groups: { a: 0, b: 0 },
    open: true,
    phase: 'aim',
    hand: false,
    winner: 0,
    round: 1,
    seed: 1,
    isBreak: true,
    shotNo: 0,
    shot: null,
    acc: 0,
    aim: { angle: 0, power: 0, dragging: false, hovering: false, dragOrigin: null },
    handDrag: false,
    handPreview: null,
    sinkFx: [],
    confetti: [],
    resultFor: -1,
    yieldArmed: 0,
    lastClack: 0,
    lastCushion: 0,
    toastTimer: 0,
    bubbleTimer: { a: 0, b: 0 }
  };

  var net = {
    live: false,
    matchOn: false,
    room: null,
    mySeat: 'a',
    peerSeat: 'b',
    pendingState: null,
    syncTimer: 0,
    lastErrorAt: 0
  };

  var meta = { name: '', avatar: '', paw: '', breed: '' };
  var stats = { wins: 0, losses: 0, pots: 0, muted: false };
  var pawCache = {};
  var statsSaveTimer = 0;
  var aiTimer = 0;

  /* ---------- 工具 ---------- */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
  function other(seat) { return seat === 'a' ? 'b' : 'a'; }
  function groupOf(id) { return id === 8 ? 0 : id < 8 ? 1 : 2; }
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var tmp = Math.imul(a ^ (a >>> 15), 1 | a);
      tmp = (tmp + Math.imul(tmp ^ (tmp >>> 7), 61 | tmp)) ^ tmp;
      return ((tmp ^ (tmp >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
  function isMyTurn() { return G.turn === net.mySeat; }

  function rr(x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /* ---------- 真实台球音效引擎（Apache-2.0 ekiefl/pooltool 实录采样 + 防爆音限幅） ---------- */
  var audio = {
    ctx: null,
    bus: null,
    buffers: {},
    decoding: false,
    ready: false
  };

  function panOfX(x) {
    if (typeof x !== 'number' || !isFinite(x)) return 0;
    return clamp((x - W * 0.5) / (FELT.w * 0.52), -0.68, 0.68);
  }

  function decodeBase64ToArrayBuffer(b64) {
    var bin = atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function audioCtx() {
    if (!audio.ctx) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        var ac = new Ctor();
        var comp = ac.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 14;
        comp.ratio.value = 6;
        comp.attack.value = 0.002;
        comp.release.value = 0.09;
        var master = ac.createGain();
        master.gain.value = 0.92;
        comp.connect(master);
        master.connect(ac.destination);
        audio.ctx = ac;
        audio.bus = comp;
      } catch (e) {
        audio.ctx = null;
        audio.bus = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') {
      try { audio.ctx.resume(); } catch (e) { /* ignore */ }
    }
    if (audio.ctx && !audio.decoding && !audio.ready) {
      primeSampleBuffers();
    }
    return audio.ctx;
  }

  function primeSampleBuffers() {
    var ac = audio.ctx;
    var bank = typeof window !== 'undefined' ? window.__DUAL_BILLIARDS_SFX__ : null;
    if (!ac || !bank || audio.decoding || audio.ready) return;
    audio.decoding = true;
    var keys = ['ball', 'cue', 'cushion', 'pocket'];
    var left = keys.length;
    keys.forEach(function (k) {
      var b64 = bank[k];
      if (!b64) {
        if (--left <= 0) { audio.decoding = false; audio.ready = true; }
        return;
      }
      try {
        var ab = decodeBase64ToArrayBuffer(b64);
        var done = function (buf) {
          if (buf) audio.buffers[k] = buf;
          if (--left <= 0) { audio.decoding = false; audio.ready = true; }
        };
        var fail = function () {
          if (--left <= 0) { audio.decoding = false; audio.ready = true; }
        };
        var p = ac.decodeAudioData(ab, done, fail);
        if (p && typeof p.catch === 'function') p.catch(fail);
      } catch (e) {
        if (--left <= 0) { audio.decoding = false; audio.ready = true; }
      }
    });
  }

  function playSample(key, vol, rate, pan) {
    var ac = audioCtx();
    if (!ac || !audio.bus) return false;
    var buf = audio.buffers[key];
    if (!buf) return false;
    try {
      var src = ac.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = clamp(rate || 1, 0.75, 1.32);
      var g = ac.createGain();
      g.gain.value = clamp(vol || 0.6, 0.02, 1.0);
      src.connect(g);
      if (typeof ac.createStereoPanner === 'function' && pan) {
        var pNode = ac.createStereoPanner();
        pNode.pan.value = clamp(pan, -0.7, 0.7);
        g.connect(pNode);
        pNode.connect(audio.bus);
      } else {
        g.connect(audio.bus);
      }
      src.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function softTone(freq, dur, gain, slideTo) {
    if (stats.muted) return;
    var ac = audioCtx();
    if (!ac || !audio.bus) return;
    try {
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), ac.currentTime + dur);
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(gain || 0.08, ac.currentTime + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(audio.bus);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  function sfx(name, amount, pan) {
    if (stats.muted) return;
    var jitter = 1 + (Math.random() - 0.5) * 0.09;
    if (name === 'clack') {
      var now = Date.now();
      if (now - G.lastClack < 14) return;
      G.lastClack = now;
      var a = clamp(amount || 0.5, 0.05, 1);
      var vol = 0.14 + Math.pow(a, 0.78) * 0.84;
      var rate = (0.94 + a * 0.1) * jitter;
      if (!playSample('ball', vol, rate, pan)) {
        // 首次解码未就绪时的极简干净纯正弦敲击兜底（零方波/锯齿电流声）
        softTone(2650 * rate, 0.024, vol * 0.16, 1800);
        softTone(4150 * rate, 0.014, vol * 0.09, 2900);
      }
    } else if (name === 'cue') {
      var p = clamp(amount == null ? 0.6 : amount, 0.08, 1);
      var cVol = 0.24 + Math.pow(p, 0.72) * 0.72;
      var cRate = (0.94 + p * 0.1) * jitter;
      if (!playSample('cue', cVol, cRate, pan)) {
        softTone(240, 0.05, cVol * 0.14, 110);
      }
    } else if (name === 'cushion') {
      var nowC = Date.now();
      if (nowC - G.lastCushion < 24) return;
      G.lastCushion = nowC;
      var ca = clamp(amount || 0.4, 0.06, 1);
      var kVol = 0.12 + Math.pow(ca, 0.8) * 0.62;
      var kRate = (0.95 + ca * 0.08) * jitter;
      if (!playSample('cushion', kVol, kRate, pan)) {
        softTone(145, 0.065, kVol * 0.12, 72);
      }
    } else if (name === 'pot') {
      if (!playSample('pocket', 0.85, jitter, pan)) {
        softTone(320, 0.1, 0.1, 140);
      }
    } else if (name === 'foul') {
      softTone(210, 0.14, 0.07, 150);
      setTimeout(function () { softTone(155, 0.16, 0.065, 115); }, 95);
    } else if (name === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        setTimeout(function () { softTone(f, 0.24, 0.08, f * 1.005); }, i * 105);
      });
    } else if (name === 'lose') {
      [392, 329.63, 261.63].forEach(function (f, i) {
        setTimeout(function () { softTone(f, 0.26, 0.065, f * 0.99); }, i * 135);
      });
    }
  }

  /* ---------- 球堆 ---------- */
  function buildRack(seed) {
    var rnd = mulberry32(seed >>> 0);
    var solids = [1, 2, 3, 4, 5, 6, 7];
    var stripes = [9, 10, 11, 12, 13, 14, 15];
    shuffle(solids, rnd);
    shuffle(stripes, rnd);
    var order = new Array(15).fill(0);
    order[4] = 8;
    order[10] = solids.pop();
    order[14] = stripes.pop();
    var rest = solids.concat(stripes);
    shuffle(rest, rnd);
    for (var i = 0; i < 15; i++) if (!order[i]) order[i] = rest.pop();

    var balls = [];
    var cue = { id: 0, x: CUE_HOME.x, y: CUE_HOME.y, vx: 0, vy: 0, on: true };
    balls[0] = cue;
    var dx = R * 1.78;
    var dy = R * 2.06;
    for (var row = 0; row < 5; row++) {
      for (var col = 0; col <= row; col++) {
        var idx = (row * (row + 1)) / 2 + col;
        var id = order[idx];
        balls[id] = {
          id: id,
          x: FOOT_SPOT.x + row * dx,
          y: 270 + (col - row / 2) * dy,
          vx: 0,
          vy: 0,
          on: true
        };
      }
    }
    return balls;
  }

  function newRack(seed) {
    G.seed = seed >>> 0;
    G.balls = buildRack(G.seed);
    G.groups = { a: 0, b: 0 };
    G.open = true;
    G.winner = 0;
    G.phase = 'aim';
    G.hand = false;
    G.isBreak = true;
    G.shot = null;
    G.shotNo = 0;
    G.sinkFx = [];
    G.confetti = [];
    G.aim.angle = 0;
    G.aim.power = 0;
    G.aim.dragging = false;
    G.handDrag = false;
    G.handPreview = null;
    G.resultFor = -1;
    G.yieldArmed = 0;
    hideResult();
    updateUI();
  }

  function ball(id) { return G.balls[id]; }

  function remainingCount(seat) {
    var g = G.groups[seat];
    if (!g) return 99;
    var n = 0;
    for (var id = 1; id <= 15; id++) {
      if (id === 8) continue;
      if (groupOf(id) === g && G.balls[id].on) n++;
    }
    return n;
  }

  function onEight(seat) {
    return G.groups[seat] !== 0 && remainingCount(seat) === 0;
  }

  /* ---------- 物理 ---------- */
  function nearPocket(b) {
    for (var i = 0; i < POCKETS.length; i++) {
      if (dist(b.x, b.y, POCKETS[i].x, POCKETS[i].y) < 52) return true;
    }
    return false;
  }

  function onCushion(b, impactSpeed) {
    if (impactSpeed >= 34) {
      sfx('cushion', Math.min(1, impactSpeed / 1200), b ? panOfX(b.x) : 0);
    }
    if (!G.shot) return;
    if (G.shot.first !== null) G.shot.rail = true;
  }

  function sinkBall(b) {
    var px = b.x;
    b.on = false;
    b.vx = 0;
    b.vy = 0;
    G.sinkFx.push({ id: b.id, x: px, y: b.y, t: 0 });
    if (G.shot) {
      if (b.id === 0) G.shot.cuePotted = true;
      else G.shot.pots.push(b.id);
    }
    sfx('pot', 1, panOfX(px));
    if (b.id !== 0 && G.shot) {
      var seat = G.turn;
      if (seat === net.mySeat) {
        stats.pots++;
        saveStatsLater();
      }
    }
  }

  function stepPhysics(dt) {
    var i, j, b, o;
    for (i = 0; i < G.balls.length; i++) {
      b = G.balls[i];
      if (!b.on) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      var sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        var dec = (FRICTION + sp * DRAG) * dt;
        var ns = sp - dec;
        if (ns < STOP_EPS * 0.6) {
          b.vx = 0;
          b.vy = 0;
        } else {
          b.vx *= ns / sp;
          b.vy *= ns / sp;
        }
      }
    }

    for (i = 0; i < G.balls.length; i++) {
      b = G.balls[i];
      if (!b.on) continue;
      var outside =
        b.x < FELT.x || b.x > FELT.x + FELT.w || b.y < FELT.y || b.y > FELT.y + FELT.h;
      for (j = 0; j < POCKETS.length; j++) {
        var pd = dist(b.x, b.y, POCKETS[j].x, POCKETS[j].y);
        if (pd < POCKET_CATCH || (outside && pd < 46)) {
          sinkBall(b);
          break;
        }
      }
    }

    for (i = 0; i < G.balls.length; i++) {
      var a = G.balls[i];
      if (!a.on) continue;
      for (j = i + 1; j < G.balls.length; j++) {
        b = G.balls[j];
        if (!b.on) continue;
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var d2 = dx * dx + dy * dy;
        var minD = R * 2;
        if (d2 >= minD * minD || d2 <= 0.0001) continue;
        var d = Math.sqrt(d2);
        var nx = dx / d;
        var ny = dy / d;
        var overlap = minD - d;
        a.x -= (nx * overlap) / 2;
        a.y -= (ny * overlap) / 2;
        b.x += (nx * overlap) / 2;
        b.y += (ny * overlap) / 2;
        var rvx = b.vx - a.vx;
        var rvy = b.vy - a.vy;
        var vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          var imp = (-(1 + BALL_REST) * vn) / 2;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;
          if (G.shot && (a.id === 0 || b.id === 0)) {
            var hit = a.id === 0 ? b.id : a.id;
            if (G.shot.first === null) G.shot.first = hit;
          }
          if (Math.abs(vn) >= 24) {
            sfx('clack', Math.min(1, Math.abs(vn) / 1450), panOfX((a.x + b.x) * 0.5));
          }
        }
      }
    }

    var left = FELT.x + R;
    var right = FELT.x + FELT.w - R;
    var top = FELT.y + R;
    var bottom = FELT.y + FELT.h - R;
    for (i = 0; i < G.balls.length; i++) {
      b = G.balls[i];
      if (!b.on) continue;
      if (b.x < left && !nearPocket(b)) {
        var svxL = Math.abs(b.vx);
        b.x = left;
        b.vx = svxL * CUSHION;
        onCushion(b, svxL);
      } else if (b.x > right && !nearPocket(b)) {
        var svxR = Math.abs(b.vx);
        b.x = right;
        b.vx = -svxR * CUSHION;
        onCushion(b, svxR);
      }
      if (b.y < top && !nearPocket(b)) {
        var svyT = Math.abs(b.vy);
        b.y = top;
        b.vy = svyT * CUSHION;
        onCushion(b, svyT);
      } else if (b.y > bottom && !nearPocket(b)) {
        var svyB = Math.abs(b.vy);
        b.y = bottom;
        b.vy = -svyB * CUSHION;
        onCushion(b, svyB);
      }
      // 兜底：任何情况下都不允许球飞出球台
      if (b.x < FELT.x - 34) {
        var fvxL = Math.abs(b.vx);
        b.x = left;
        b.vx = fvxL * CUSHION;
        onCushion(b, fvxL);
      } else if (b.x > FELT.x + FELT.w + 34) {
        var fvxR = Math.abs(b.vx);
        b.x = right;
        b.vx = -fvxR * CUSHION;
        onCushion(b, fvxR);
      }
      if (b.y < FELT.y - 34) {
        var fvyT = Math.abs(b.vy);
        b.y = top;
        b.vy = fvyT * CUSHION;
        onCushion(b, fvyT);
      } else if (b.y > FELT.y + FELT.h + 34) {
        var fvyB = Math.abs(b.vy);
        b.y = bottom;
        b.vy = -fvyB * CUSHION;
        onCushion(b, fvyB);
      }
    }
  }

  function allStopped() {
    for (var i = 0; i < G.balls.length; i++) {
      var b = G.balls[i];
      if (!b.on) continue;
      if (Math.hypot(b.vx, b.vy) > STOP_EPS) return false;
    }
    return true;
  }

  function shoot(angle, power, remote) {
    var cue = ball(0);
    if (!cue || !cue.on) return;
    if (G.phase === 'shot' || G.phase === 'end') return;
    G.phase = 'shot';
    G.hand = false;
    G.handPreview = null;
    G.acc = 0;
    var me = G.turn;
    G.shot = {
      first: null,
      pots: [],
      rail: false,
      cuePotted: false,
      preOpen: G.open,
      preGroup: G.groups[me],
      preRemain: remainingCount(me),
      preBreak: G.isBreak,
      remote: !!remote
    };
    var v = MIN_SPEED + clamp(power, 0, 1) * (MAX_SPEED - MIN_SPEED);
    cue.vx = Math.cos(angle) * v;
    cue.vy = Math.sin(angle) * v;
    G.shotNo++;
    sfx('cue', power, panOfX(cue.x));
    if (!remote) {
      netSend({ t: 'sh', a: Number(angle.toFixed(4)), p: Number(power.toFixed(3)), q: G.shotNo });
      if (SDK && SDK.pet && !net.live) {
        callPet('react', ['curious', { durationMs: 900 }]);
      }
    }
    G.aim.dragging = false;
    G.aim.power = 0;
    updateUI();
  }

  function settleShot() {
    var s = G.shot;
    if (!s) {
      G.phase = 'aim';
      return;
    }
    G.phase = 'aim';

    if (s.remote && net.pendingState) {
      var snap = net.pendingState;
      net.pendingState = null;
      G.shot = null;
      applyState(snap, true);
      return;
    }

    var me = G.turn;
    var opp = other(me);
    var foul = '';
    var on8 = !s.preOpen && s.preRemain === 0;

    if (s.cuePotted) foul = 'cue';
    else if (s.first === null) foul = 'air';
    else if (s.preOpen) {
      if (s.first === 8) foul = 'eight';
    } else if (on8) {
      if (s.first !== 8) foul = 'must8';
    } else if (groupOf(s.first) !== s.preGroup) {
      foul = 'wrong';
    }
    if (!foul && s.pots.length === 0 && !s.rail) foul = 'rail';

    var pot8 = s.pots.indexOf(8) >= 0;

    if (pot8) {
      if (s.preBreak) {
        respotEight();
        G.isBreak = false;
        if (foul) {
          if (s.cuePotted) respawnCue();
          G.turn = opp;
          G.phase = 'hand';
          G.hand = true;
          toast(t('foulCue'));
          sfx('foul');
        } else {
          G.phase = 'aim';
          toast(t('breakEight'));
        }
        G.shot = null;
        updateUI();
        afterSettle(s, false);
        return;
      }
      if (on8 && !foul) {
        endGame(me, s);
      } else {
        endGame(opp, s);
      }
      G.shot = null;
      return;
    }

    if (foul) {
      if (s.cuePotted) respawnCue();
      G.turn = opp;
      G.phase = 'hand';
      G.hand = true;
      G.isBreak = false;
      sfx('foul');
      var fk = 'foulCue';
      if (foul === 'air') fk = 'foulAir';
      else if (foul === 'wrong') fk = 'foulWrong';
      else if (foul === 'rail') fk = 'foulRail';
      else if (foul === 'eight') fk = 'foulEight';
      else if (foul === 'must8') fk = 'foulMust8';
      toast(t(fk));
      G.shot = null;
      updateUI();
      afterSettle(s, false);
      return;
    }

    if (s.preOpen && !s.preBreak) {
      var firstPot = 0;
      for (var i = 0; i < s.pots.length; i++) {
        if (s.pots[i] !== 8) { firstPot = s.pots[i]; break; }
      }
      if (firstPot) {
        var g = groupOf(firstPot);
        G.groups[me] = g;
        G.groups[opp] = g === 1 ? 2 : 1;
        G.open = false;
      }
    }

    var myGroup = G.groups[me];
    var potMine = false;
    for (var k = 0; k < s.pots.length; k++) {
      var id = s.pots[k];
      if (id === 0 || id === 8) continue;
      if (!myGroup || groupOf(id) === myGroup) potMine = true;
    }

    G.isBreak = false;
    G.shot = null;

    if (potMine) {
      G.phase = 'aim';
      G.hand = false;
      toast(t('pot'));
      if (net.live && me === net.mySeat) callPet('react', ['happy', { durationMs: 1400 }]);
    } else {
      G.turn = opp;
      G.phase = 'aim';
      G.hand = false;
    }

    updateUI();
    afterSettle(s, potMine);
  }

  function afterSettle(s, potMine) {
    if (!s.remote) netSend(encodeState());
    updateUI();
  }

  function respawnCue() {
    var cue = ball(0);
    cue.on = true;
    cue.vx = 0;
    cue.vy = 0;
    if (canPlace(CUE_HOME.x, CUE_HOME.y)) {
      cue.x = CUE_HOME.x;
      cue.y = CUE_HOME.y;
    } else {
      var spot = findFreeSpot();
      cue.x = spot.x;
      cue.y = spot.y;
    }
  }

  function respotEight() {
    var b8 = ball(8);
    b8.on = true;
    b8.vx = 0;
    b8.vy = 0;
    if (canPlace(FOOT_SPOT.x, FOOT_SPOT.y)) {
      b8.x = FOOT_SPOT.x;
      b8.y = FOOT_SPOT.y;
    } else {
      var spot = findFreeSpot();
      b8.x = spot.x;
      b8.y = spot.y;
    }
  }

  function endGame(winner, s) {
    G.phase = 'end';
    G.winner = winner;
    G.shot = null;
    sfx(winner === net.mySeat ? 'win' : 'lose');
    if (!net.live || winner === net.mySeat) spawnConfetti();
    if (G.resultFor !== G.round) {
      G.resultFor = G.round;
      if (winner === net.mySeat) stats.wins++;
      else stats.losses++;
      saveStatsLater();
    }
    showResult(winner);
    updateUI();
    if (net.live && s && !s.remote) netSend(encodeState());
    if (winner === net.mySeat && SDK && SDK.pet) {
      callPet('react', ['cheer', { durationMs: 2200 }]);
      callPet('playSfx', ['meow']);
    }
  }

  /* ---------- 摆球与自由球 ---------- */
  function canPlace(x, y) {
    if (x < FELT.x + R + 2 || x > FELT.x + FELT.w - R - 2) return false;
    if (y < FELT.y + R + 2 || y > FELT.y + FELT.h - R - 2) return false;
    for (var i = 0; i < POCKETS.length; i++) {
      if (dist(x, y, POCKETS[i].x, POCKETS[i].y) < POCKET_R + 4) return false;
    }
    for (var id = 1; id < 16; id++) {
      var b = G.balls[id];
      if (b.on && dist(x, y, b.x, b.y) < R * 2 + 1.5) return false;
    }
    return true;
  }

  function findFreeSpot() {
    for (var i = 0; i < 80; i++) {
      var x = FELT.x + 40 + Math.random() * (FELT.w - 80);
      var y = FELT.y + 30 + Math.random() * (FELT.h - 60);
      if (canPlace(x, y)) return { x: x, y: y };
    }
    return { x: CUE_HOME.x, y: CUE_HOME.y };
  }

  /* ---------- 渲染 ---------- */
  function resize() {
    if (!el.canvas) return;
    var rect = el.canvas.getBoundingClientRect();
    var cssW = Math.max(1, rect.width);
    var cssH = Math.max(1, rect.height);
    view.cssW = cssW;
    view.cssH = cssH;
    view.scale = Math.min(cssW / W, cssH / H);
    view.ox = (cssW - W * view.scale) / 2;
    view.oy = (cssH - H * view.scale) / 2;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(cssW * dpr);
    var ph = Math.round(cssH * dpr);
    if (el.canvas.width !== pw || el.canvas.height !== ph) {
      el.canvas.width = pw;
      el.canvas.height = ph;
    }
    view.dpr = dpr;
  }

  function drawLoop(ts) {
    requestAnimationFrame(drawLoop);
    var dt = lastFrame ? Math.min(0.05, (ts - lastFrame) / 1000) : 0.016;
    lastFrame = ts;
    if (G.phase === 'shot') {
      G.acc += dt;
      var guard = 0;
      while (G.acc >= STEP && guard < 18) {
        stepPhysics(STEP);
        G.acc -= STEP;
        guard++;
      }
      if (guard >= 18) G.acc = 0;
      if (allStopped()) {
        for (var i = 0; i < G.balls.length; i++) {
          G.balls[i].vx = 0;
          G.balls[i].vy = 0;
        }
        settleShot();
      }
    }
    updateFx(dt);
    if (ctx) {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.clearRect(0, 0, view.cssW, view.cssH);
      ctx.save();
      ctx.translate(view.ox, view.oy);
      ctx.scale(view.scale, view.scale);
      drawScene(ts, dt);
      ctx.restore();
    }
  }

  function updateFx(dt) {
    for (var i = G.sinkFx.length - 1; i >= 0; i--) {
      G.sinkFx[i].t += dt * 3.6;
      if (G.sinkFx[i].t >= 1) G.sinkFx.splice(i, 1);
    }
    for (var j = G.confetti.length - 1; j >= 0; j--) {
      var p = G.confetti[j];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
      if (p.life <= 0) G.confetti.splice(j, 1);
    }
  }

  function drawScene(ts, dt) {
    drawTable(ts);
    if (isMyTurn() && G.phase === 'aim') drawAimGuide();
    drawBallShadows();
    for (var id = 1; id <= 15; id++) {
      var b = G.balls[id];
      if (b && b.on) drawBall(b, false);
    }
    if (ball(0).on) drawBall(ball(0), true);
    drawSinkFx();
    if (G.phase === 'hand') drawHandHint(ts);
    if (G.phase === 'aim' && isMyTurn()) {
      drawCue(ts);
      drawPowerMeter();
    }
    drawConfetti();
  }

  function drawTable(ts) {
    // 投影
    ctx.save();
    ctx.shadowColor = 'rgba(92, 48, 30, 0.32)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 15;
    rr(16, 14, W - 32, H - 28, 30);
    ctx.fillStyle = '#a9663f';
    ctx.fill();
    ctx.restore();

    // 木质外框
    var wood = ctx.createLinearGradient(0, 14, 0, H - 14);
    wood.addColorStop(0, '#d59a68');
    wood.addColorStop(0.35, '#bc7d50');
    wood.addColorStop(0.7, '#a3643c');
    wood.addColorStop(1, '#8a5030');
    rr(16, 14, W - 32, H - 28, 30);
    ctx.fillStyle = wood;
    ctx.fill();

    ctx.save();
    rr(16, 14, W - 32, H - 28, 30);
    ctx.clip();
    ctx.globalAlpha = 0.16;
    for (var i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 ? '#ffe8c8' : '#7a4426';
      ctx.lineWidth = 2.2;
      ctx.moveTo(18, 22 + i * 9);
      ctx.bezierCurveTo(240, 14 + i * 12, 700, 36 + i * 8, W - 18, 20 + i * 11);
      ctx.stroke();
    }
    ctx.restore();

    rr(22, 20, W - 44, H - 40, 25);
    ctx.strokeStyle = 'rgba(255, 232, 200, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 内圈深色收边
    rr(FELT.x - 9, FELT.y - 9, FELT.w + 18, FELT.h + 18, 17);
    ctx.fillStyle = '#6c3d24';
    ctx.fill();
    rr(FELT.x - 5, FELT.y - 5, FELT.w + 10, FELT.h + 10, 14);
    ctx.strokeStyle = 'rgba(255, 214, 178, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 绒布
    var felt = ctx.createRadialGradient(500, 238, 50, 500, 280, 590);
    felt.addColorStop(0, '#46bc8d');
    felt.addColorStop(0.5, '#2f9d78');
    felt.addColorStop(1, '#1c6c51');
    rr(FELT.x, FELT.y, FELT.w, FELT.h, 12);
    ctx.fillStyle = felt;
    ctx.fill();

    ctx.save();
    rr(FELT.x, FELT.y, FELT.w, FELT.h, 12);
    ctx.clip();
    var vg = ctx.createRadialGradient(500, 270, 90, 500, 270, 560);
    vg.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
    vg.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(0, 40, 28, 0.38)');
    ctx.fillStyle = vg;
    ctx.fillRect(FELT.x, FELT.y, FELT.w, FELT.h);

    // 绒布细点纹理
    ctx.globalAlpha = 0.055;
    ctx.fillStyle = '#ffffff';
    for (var gx = 60; gx < FELT.x + FELT.w; gx += 17) {
      for (var gy = 58; gy < FELT.y + FELT.h; gy += 17) {
        ctx.fillRect(gx, gy, 1.1, 1.1);
      }
    }
    ctx.globalAlpha = 1;

    // 猫爪暗纹
    drawPawMark(500, 268, 2.6, 0.05);
    drawPawMark(150, 128, 1.1, 0.04);
    drawPawMark(852, 408, 1.2, 0.04);
    ctx.restore();

    // 开球线与球点
    ctx.save();
    ctx.setLineDash([5, 9]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(CUE_HOME.x, FELT.y + 6);
    ctx.lineTo(CUE_HOME.x, FELT.y + FELT.h - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(FOOT_SPOT.x, FOOT_SPOT.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 库边钻石标记
    ctx.fillStyle = 'rgba(255, 240, 214, 0.72)';
    for (var d = 1; d < 8; d++) {
      if (d === 4) continue;
      var dx = FELT.x + (FELT.w * d) / 8;
      diamond(dx, 31, 3.4, 2.1);
      diamond(dx, H - 31, 3.4, 2.1);
    }
    for (var s = 1; s < 4; s++) {
      var sy = FELT.y + (FELT.h * s) / 4;
      diamond(31, sy, 2.1, 3.4);
      diamond(W - 31, sy, 2.1, 3.4);
    }

    // 台球俱乐部刻字
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 10px "PingFang SC", "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255, 238, 212, 0.52)';
    ctx.fillText('KURO CAT · BILLIARDS CLUB', 278, H - 21);
    ctx.fillStyle = 'rgba(255, 226, 196, 0.4)';
    for (var tp = 0; tp < 3; tp++) {
      ctx.beginPath();
      ctx.arc(392 + tp * 7, H - 26, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(403, H - 21, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (var p = 0; p < POCKETS.length; p++) drawPocket(POCKETS[p], ts);
  }

  function diamond(x, y, rx, ry) {
    ctx.beginPath();
    ctx.moveTo(x, y - ry);
    ctx.lineTo(x + rx, y);
    ctx.lineTo(x, y + ry);
    ctx.lineTo(x - rx, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawPocket(p, ts) {
    ctx.save();
    var g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, POCKET_R + 5);
    g.addColorStop(0, '#03060a');
    g.addColorStop(0.62, '#08111a');
    g.addColorStop(1, 'rgba(9, 22, 25, 0)');
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R + 5, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R - 1, 0, Math.PI * 2);
    ctx.fillStyle = '#050a0e';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, p.y - 1, POCKET_R - 3, Math.PI * 1.05, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(255, 236, 208, 0.14)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R + 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(58, 34, 22, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawPawMark(x, y, scale, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.22);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 6, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-13, -6, 5, 6.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-3, -12, 5, 6.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7, -12, 5, 6.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(16, -5, 4.6, 6, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBallShadows() {
    for (var id = 0; id <= 15; id++) {
      var b = G.balls[id];
      if (!b || !b.on) continue;
      ctx.save();
      ctx.translate(b.x + 3.4, b.y + 5.6);
      ctx.scale(1, 0.62);
      var g = ctx.createRadialGradient(0, 0, 1, 0, 0, R * 1.35);
      g.addColorStop(0, 'rgba(0, 18, 12, 0.34)');
      g.addColorStop(0.7, 'rgba(0, 18, 12, 0.16)');
      g.addColorStop(1, 'rgba(0, 18, 12, 0)');
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.35, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBall(b, isCue) {
    var id = b.id;
    var color = BALL_COLORS[id] || '#f4f1e8';
    ctx.save();
    ctx.translate(b.x, b.y);

    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    if (isCue) {
      var cg = ctx.createRadialGradient(-R * 0.3, -R * 0.38, R * 0.15, 0, 0, R * 1.25);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.55, '#fbf6ea');
      cg.addColorStop(1, '#d8cdba');
      ctx.fillStyle = cg;
    } else if (id === 8) {
      var eg = ctx.createRadialGradient(-R * 0.32, -R * 0.36, R * 0.1, 0, 0, R * 1.2);
      eg.addColorStop(0, '#55545f');
      eg.addColorStop(0.45, '#23232b');
      eg.addColorStop(1, '#0a0a0f');
      ctx.fillStyle = eg;
    } else if (id > 8) {
      ctx.fillStyle = '#fffaf0';
    } else {
      ctx.fillStyle = color;
    }
    ctx.fill();

    if (id > 8) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(-R, -R * 0.54, R * 2, R * 1.08);
      ctx.restore();
    }

    // 球体明暗
    var shade = ctx.createRadialGradient(-R * 0.34, -R * 0.4, R * 0.05, 0, 0, R * 1.18);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    shade.addColorStop(0.32, 'rgba(255, 255, 255, 0.06)');
    shade.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, R - 0.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.26)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    if (!isCue) {
      ctx.beginPath();
      ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = '#fffcf4';
      ctx.fill();
      ctx.fillStyle = '#2b2a32';
      ctx.font = '700 7.6px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(id), 0, 0.4);
    }

    ctx.save();
    ctx.translate(-R * 0.36, -R * 0.42);
    ctx.rotate(-0.52);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.3, 2.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, R - 2.2, Math.PI * 0.15, Math.PI * 0.78);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  }

  function drawSinkFx() {
    for (var i = 0; i < G.sinkFx.length; i++) {
      var f = G.sinkFx[i];
      var k = clamp(f.t, 0, 1);
      var sc = 1 - k * 0.82;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.translate(f.x, f.y);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fillStyle = BALL_COLORS[f.id] || '#fff';
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.beginPath();
      ctx.arc(f.x, f.y, R * (1 + k * 1.4), 0, Math.PI * 2);
      ctx.strokeStyle = '#ffe6b0';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------- 瞄准 ---------- */
  function predict(angle) {
    var cue = ball(0);
    var dx = Math.cos(angle);
    var dy = Math.sin(angle);
    var best = null;
    for (var id = 1; id <= 15; id++) {
      var b = G.balls[id];
      if (!b.on) continue;
      var ox = cue.x - b.x;
      var oy = cue.y - b.y;
      var bq = ox * dx + oy * dy;
      var c = ox * ox + oy * oy - 4 * R * R;
      var disc = bq * bq - c;
      if (disc < 0) continue;
      var tt = -bq - Math.sqrt(disc);
      if (tt > 1.5 && (!best || tt < best.t)) best = { t: tt, ball: b };
    }
    var tw = 4000;
    if (dx > 0.0001) tw = Math.min(tw, (FELT.x + FELT.w - R - cue.x) / dx);
    if (dx < -0.0001) tw = Math.min(tw, (FELT.x + R - cue.x) / dx);
    if (dy > 0.0001) tw = Math.min(tw, (FELT.y + FELT.h - R - cue.y) / dy);
    if (dy < -0.0001) tw = Math.min(tw, (FELT.y + R - cue.y) / dy);
    if (tw < 0) tw = 0;
    if (!best || tw < best.t) {
      return { x: cue.x + dx * tw, y: cue.y + dy * tw, ball: null, d: tw };
    }
    return {
      x: cue.x + dx * best.t,
      y: cue.y + dy * best.t,
      ball: best.ball,
      d: best.t
    };
  }

  function drawAimGuide() {
    var cue = ball(0);
    if (!cue.on) return;
    var a = G.aim.angle;
    var hit = predict(a);
    var dx = Math.cos(a);
    var dy = Math.sin(a);
    ctx.save();
    ctx.setLineDash([7, 8]);
    ctx.lineDashOffset = (performance.now() * 0.02) % 15;
    ctx.strokeStyle = 'rgba(255, 251, 232, 0.62)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cue.x + dx * (R + 4), cue.y + dy * (R + 4));
    ctx.lineTo(hit.x, hit.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(hit.x, hit.y, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (hit.ball) {
      var nx = hit.ball.x - hit.x;
      var ny = hit.ball.y - hit.y;
      var nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      ctx.beginPath();
      ctx.moveTo(hit.ball.x + nx * R, hit.ball.y + ny * R);
      ctx.lineTo(hit.ball.x + nx * (R + 68), hit.ball.y + ny * (R + 68));
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.72)';
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // 白球撞击后的切线走位参考线
      var dotIn = dx * nx + dy * ny;
      var tx = dx - dotIn * nx;
      var ty = dy - dotIn * ny;
      var tl = Math.hypot(tx, ty);
      if (tl > 0.08) {
        var cueLen = 46 * Math.min(1, tl);
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(hit.x, hit.y);
        ctx.lineTo(hit.x + (tx / tl) * cueLen, hit.y + (ty / tl) * cueLen);
        ctx.strokeStyle = 'rgba(255, 251, 232, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawCue() {
    var cue = ball(0);
    if (!cue.on) return;
    var ang = G.aim.angle;
    var power = G.aim.power;
    var back = R + 10 + power * 36;
    var len = 232;
    var grip = back + len * 0.48;

    drawGripPaw(cue, ang, grip);

    ctx.save();
    ctx.translate(cue.x, cue.y);
    ctx.rotate(ang);

    // 杆影
    ctx.save();
    ctx.translate(5, 7);
    rr(-back - len, -3.6, len, 7.2, 3.6);
    ctx.fillStyle = 'rgba(0, 25, 15, 0.22)';
    ctx.fill();
    ctx.restore();

    var shaft = ctx.createLinearGradient(0, -4.8, 0, 4.8);
    shaft.addColorStop(0, '#f9e6c4');
    shaft.addColorStop(0.35, '#e9c28d');
    shaft.addColorStop(0.68, '#c8925a');
    shaft.addColorStop(1, '#8a552c');
    rr(-back - len, -4.6, len, 9.2, 4.6);
    ctx.fillStyle = shaft;
    ctx.fill();

    rr(-back - len, -5.1, 62, 10.2, 5);
    ctx.fillStyle = '#5d3a29';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 168, 0.28)';
    ctx.lineWidth = 1;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-back - len + 12 + i * 12, -5);
      ctx.lineTo(-back - len + 12 + i * 12, 5);
      ctx.stroke();
    }

    rr(-back - 9, -4.8, 6, 9.6, 2.6);
    ctx.fillStyle = '#f4efe2';
    ctx.fill();
    rr(-back - 4, -3.1, 6, 6.2, 2.4);
    ctx.fillStyle = '#7fcfe6';
    ctx.fill();

    // 杆尾小爪挂饰
    ctx.beginPath();
    ctx.arc(-back - len - 3, 0, 6.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd0dc';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-back - len - 3, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ff9fb4';
    ctx.fill();
    ctx.restore();
  }

  function drawGripPaw(cue, ang, grip) {
    var peerPaw = net.live && net.room && net.room.peer ? net.room.peer.pawDataUrl : '';
    var selfPaw = meta.paw || (net.live && net.room && net.room.self ? net.room.self.pawDataUrl : '');
    var url = G.turn === net.mySeat ? selfPaw : peerPaw;
    var img = getSprite(url);
    var bx = cue.x - Math.cos(ang) * grip;
    var by = cue.y - Math.sin(ang) * grip;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang - Math.PI / 2);
    if (img) {
      ctx.globalAlpha = 0.95;
      ctx.drawImage(img, -27, -76, 54, 76);
      ctx.globalAlpha = 1;
    } else {
      // 无贴图时的内置猫爪：小臂 + 袖口 + 握杆肉垫
      ctx.globalAlpha = 0.96;
      // 毛绒小臂（沿着球杆向杆尾延伸）
      rr(-13, -70, 26, 62, 13);
      ctx.fillStyle = '#fff2e2';
      ctx.fill();
      ctx.strokeStyle = '#efc7b2';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // 袖口条纹
      rr(-13.5, -20, 27, 8, 4);
      ctx.fillStyle = '#ffd3dd';
      ctx.fill();
      ctx.strokeStyle = '#f2a9bb';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // 肉垫
      ctx.fillStyle = '#ffe1e9';
      ctx.strokeStyle = '#f79cb2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 四颗小趾垫，朝球杆前方
      [[-8.4, 8.6, -0.35], [-2.8, 11.2, -0.1], [3, 11.2, 0.12], [8.4, 8.4, 0.35]].forEach(function (p) {
        ctx.beginPath();
        ctx.ellipse(p[0], p[1], 3.5, 4.2, p[2], 0, Math.PI * 2);
        ctx.fillStyle = '#ffc9d8';
        ctx.fill();
        ctx.strokeStyle = '#f79cb2';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
      // 掌心高光
      ctx.beginPath();
      ctx.ellipse(-3.5, -3.5, 4, 2.8, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawPowerMeter() {
    var cue = ball(0);
    if (!cue.on) return;
    var p = clamp(G.aim.power, 0, 1);
    if (p <= 0.005) return;
    var start = -Math.PI / 2;
    var end = start + Math.PI * 2 * p;
    var color = p < 0.5 ? '#b9f2da' : p < 0.8 ? '#ffe19a' : '#ff8b7a';
    ctx.save();
    ctx.beginPath();
    ctx.arc(cue.x, cue.y, R + 8, start, end);
    ctx.strokeStyle = 'rgba(0, 30, 18, 0.3)';
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cue.x, cue.y, R + 8, start, end);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.font = '700 9px "PingFang SC", "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255, 250, 236, 0.9)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(Math.round(p * 100) + '%', cue.x, cue.y - R - 19);
    ctx.restore();
  }

  function drawHandHint(ts) {
    var cue = ball(0);
    if (!cue.on) return;
    var pulse = 0.5 + 0.5 * Math.sin(ts * 0.006);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cue.x, cue.y, R + 10 + pulse * 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 231, 160, ' + (0.35 + pulse * 0.35) + ')';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (G.handPreview && !G.handPreview.valid) {
      ctx.beginPath();
      ctx.arc(G.handPreview.x, G.handPreview.y, R + 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 110, 100, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(G.handPreview.x - 7, G.handPreview.y - 7);
      ctx.lineTo(G.handPreview.x + 7, G.handPreview.y + 7);
      ctx.moveTo(G.handPreview.x + 7, G.handPreview.y - 7);
      ctx.lineTo(G.handPreview.x - 7, G.handPreview.y + 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function spawnConfetti() {
    var colors = ['#ffb5c8', '#ffd98e', '#b9f2da', '#bcdcff', '#d6c4ff', '#ffffff'];
    for (var i = 0; i < 90; i++) {
      G.confetti.push({
        x: 120 + Math.random() * 760,
        y: -20 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 80,
        vy: 60 + Math.random() * 120,
        r: 2.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 2.2 + Math.random() * 1.6
      });
    }
  }

  function drawConfetti() {
    if (!G.confetti.length) return;
    for (var i = 0; i < G.confetti.length; i++) {
      var p = G.confetti[i];
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
      ctx.restore();
    }
  }

  /* ---------- 贴图 ---------- */
  function getSprite(url) {
    if (!url || typeof url !== 'string' || url.indexOf('data:image/') !== 0) return null;
    if (!pawCache[url]) {
      var img = new Image();
      img.src = url;
      pawCache[url] = img;
    }
    var im = pawCache[url];
    return im.complete && im.naturalWidth > 0 ? im : null;
  }

  function setAvatar(imgEl, fallbackEl, url) {
    if (!imgEl) return;
    var ok = typeof url === 'string' && url.indexOf('data:image/') === 0;
    if (ok) {
      if (imgEl.getAttribute('src') !== url) imgEl.setAttribute('src', url);
      imgEl.hidden = false;
      if (fallbackEl) fallbackEl.style.display = 'none';
    } else {
      imgEl.hidden = true;
      if (fallbackEl) fallbackEl.style.display = '';
    }
  }

  /* ---------- UI ---------- */
  function updateUI() {
    var myName = meta.name || t('selfName');
    if (!meta.name && net.live && net.room && net.room.self && net.room.self.nick) {
      myName = net.room.self.nick;
    }
    var peerName = net.live && net.room && net.room.peer && net.room.peer.nick
      ? net.room.peer.nick
      : t('aiName');

    el.selfName.textContent = myName;
    el.peerName.textContent = peerName;

    var selfAvatarUrl = meta.avatar || (net.live && net.room && net.room.self ? net.room.self.avatarDataUrl : '');
    setAvatar(el.selfAvatar, el.selfFallback, selfAvatarUrl);
    setAvatar(
      el.peerAvatar,
      el.peerFallback,
      net.live && net.room && net.room.peer ? net.room.peer.avatarDataUrl : ''
    );

    var myGroup = G.groups[net.mySeat];
    var peerGroup = G.groups[net.peerSeat];
    paintGroup(el.selfGroup, myGroup, net.mySeat);
    paintGroup(el.peerGroup, peerGroup, net.peerSeat);
    paintMiniBalls(el.selfBalls, net.mySeat);
    paintMiniBalls(el.peerBalls, net.peerSeat);

    el.selfCard.classList.toggle('active', isMyTurn() && G.phase !== 'end');
    el.peerCard.classList.toggle('active', !isMyTurn() && G.phase !== 'end');
    el.selfCard.classList.toggle('winner', G.phase === 'end' && G.winner === net.mySeat);
    el.peerCard.classList.toggle('winner', G.phase === 'end' && G.winner === net.peerSeat);

    el.live.textContent = net.live ? (net.matchOn ? t('live') : t('wait')) : t('solo');
    el.live.className = 'db-pill ' + (net.live ? (net.matchOn ? 'live' : 'wait') : 'solo');

    var room = net.room;
    el.invite.disabled = !(net.live && room) || net.matchOn;
    el.solo.classList.toggle('hidden', !net.live);
    el.friend.classList.toggle('hidden', !(net.live && room));
    if (room) {
      var fs = room.friendState;
      if (fs === 'friends') {
        el.friend.textContent = t('friendDone');
        el.friend.disabled = true;
      } else if (fs === 'received') {
        el.friend.textContent = t('friendAccept');
        el.friend.disabled = false;
      } else if (fs === 'sent') {
        el.friend.textContent = t('friendSent');
        el.friend.disabled = true;
      } else {
        el.friend.textContent = t('friendAdd');
        el.friend.disabled = false;
      }
    }

    el.round.textContent = t('round', { n: G.round }) + ' · ' + t('stats', { w: stats.wins, l: stats.losses });

    if (G.phase === 'end') {
      el.turnText.textContent = G.winner === net.mySeat ? t('selfWon') : t('peerWon');
    } else if (!net.live || net.matchOn) {
      if (G.phase === 'shot') {
        el.turnText.textContent = t('rolling');
      } else if (isMyTurn()) {
        el.turnText.textContent = G.phase === 'hand' ? t('handYou') : t('turnYou');
      } else {
        el.turnText.textContent = t('turnPeer') + ' · ' + peerName;
      }
    } else {
      el.turnText.textContent = t('waitHost');
    }

    var hint = t('hintAim');
    if (G.phase === 'shot') hint = t('hintRoll');
    else if (G.phase === 'end') hint = t('hintEnd');
    else if (!isMyTurn()) hint = t('hintWait');
    else if (G.phase === 'hand') hint = t('hintHand');
    else if (G.aim.dragging) hint = t('hintPull');
    else if (G.isBreak) hint = t('breakHint');
    el.hint.textContent = hint;

    scheduleAI();
  }

  function paintGroup(node, g, seat) {
    if (!node) return;
    node.className = 'db-tag';
    if (onEight(seat)) {
      node.textContent = t('groupEight');
      node.classList.add('eight');
    } else if (g === 1) {
      node.textContent = t('groupSolid');
      node.classList.add('solid');
    } else if (g === 2) {
      node.textContent = t('groupStripe');
      node.classList.add('stripe');
    } else {
      node.textContent = t('groupNone');
    }
  }

  function paintMiniBalls(node, seat) {
    if (!node) return;
    node.innerHTML = '';
    var g = G.groups[seat];
    var ids = [];
    if (g) {
      for (var id = 1; id <= 15; id++) {
        if (id === 8) continue;
        if (groupOf(id) === g && G.balls[id] && G.balls[id].on) ids.push(id);
      }
      if (!ids.length) ids.push(8);
    } else {
      for (var k = 0; k < 7; k++) {
        var slot = document.createElement('span');
        slot.className = 'db-mini-ball empty';
        node.appendChild(slot);
      }
      return;
    }
    ids.slice(0, 7).forEach(function (bid) {
      var s = document.createElement('span');
      s.className = 'db-mini-ball' + (bid === 8 ? ' eight' : bid > 8 ? ' stripe' : '');
      s.style.setProperty('--ball', BALL_COLORS[bid]);
      s.textContent = String(bid);
      node.appendChild(s);
    });
  }

  function showResult(winner) {
    if (!el.result) return;
    var win = winner === net.mySeat;
    el.resultTitle.textContent = win ? t('win') : t('lose');
    el.resultSub.textContent = net.live
      ? win ? t('winSub') : t('loseSub')
      : win ? t('winSub') : t('loseSub');
    el.resultBall.textContent = win ? '8' : '💤';
    el.result.classList.remove('hidden');
  }

  function hideResult() {
    if (el.result) el.result.classList.add('hidden');
  }

  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(G.toastTimer);
    G.toastTimer = setTimeout(function () {
      el.toast.hidden = true;
    }, 2600);
  }

  function speech(seat, text) {
    var card = seat === 'a' ? el.selfCard : el.peerCard;
    if (!card) return;
    var node = card.querySelector('.db-speech');
    if (!node) {
      node = document.createElement('span');
      node.className = 'db-speech';
      card.appendChild(node);
    }
    node.textContent = text;
    node.classList.add('on');
    clearTimeout(G.bubbleTimer[seat]);
    G.bubbleTimer[seat] = setTimeout(function () {
      node.classList.remove('on');
    }, 2600);
  }

  /* ---------- 联机 ---------- */
  function netSend(payload) {
    if (!net.live || !SDK || !SDK.visit || typeof SDK.visit.send !== 'function') return;
    try {
      var r = SDK.visit.send(payload);
      if (r && typeof r.catch === 'function') {
        r.catch(function (err) { onNetError(err); });
      }
    } catch (e) {
      onNetError(e);
    }
  }

  function onNetError(err) {
    var now = Date.now();
    if (now - net.lastErrorAt < 1500) return;
    net.lastErrorAt = now;
    var msg = (err && (err.message || err.code)) || 'error';
    toast(t('err') + String(msg).slice(0, 40));
  }

  function encodeState() {
    var b = [];
    for (var i = 0; i <= 15; i++) {
      var ball = G.balls[i];
      if (ball && ball.on) {
        b.push(Math.round(ball.x * 2), Math.round(ball.y * 2));
      } else {
        b.push(-1, -1);
      }
    }
    var p = G.phase === 'hand' ? 1 : G.phase === 'end' ? 2 : 0;
    return {
      t: 'ss',
      b: b,
      r: G.turn === 'a' ? 0 : 1,
      g: [G.groups.a, G.groups.b],
      o: G.open ? 1 : 0,
      p: p,
      w: G.winner === 'a' ? 1 : G.winner === 'b' ? 2 : 0,
      rc: G.round,
      n: G.shotNo
    };
  }

  function applyState(s, silent) {
    if (!s || !Array.isArray(s.b) || s.b.length < 32) return;
    for (var i = 0; i <= 15; i++) {
      var b = G.balls[i];
      if (!b) continue;
      var x = s.b[i * 2];
      var y = s.b[i * 2 + 1];
      if (typeof x !== 'number' || x < 0) {
        b.on = false;
        b.vx = 0;
        b.vy = 0;
      } else {
        b.on = true;
        b.x = x / 2;
        b.y = y / 2;
        b.vx = 0;
        b.vy = 0;
      }
    }
    G.turn = s.r === 1 ? 'b' : 'a';
    G.groups = { a: s.g ? s.g[0] : 0, b: s.g ? s.g[1] : 0 };
    G.open = !!s.o;
    G.phase = ['aim', 'hand', 'end'][s.p] || 'aim';
    G.hand = G.phase === 'hand';
    G.winner = s.w === 1 ? 'a' : s.w === 2 ? 'b' : 0;
    G.round = typeof s.rc === 'number' ? s.rc : G.round;
    G.shotNo = typeof s.n === 'number' ? s.n : G.shotNo;
    G.shot = null;
    G.isBreak = false;
    G.sinkFx = [];
    G.aim.dragging = false;
    G.aim.power = 0;
    if (G.phase === 'end') {
      if (G.resultFor !== G.round) {
        G.resultFor = G.round;
        if (G.winner === net.mySeat) stats.wins++;
        else if (G.winner === net.peerSeat) stats.losses++;
        saveStatsLater();
      }
      showResult(G.winner);
      sfx(G.winner === net.mySeat ? 'win' : 'lose');
      if (G.winner === net.mySeat && !silent) spawnConfetti();
    } else {
      hideResult();
    }
    updateUI();
  }

  function applyRemoteShot(p) {
    if (!net.live) return;
    if (G.phase === 'shot' || G.phase === 'end') return;
    if (G.turn === net.mySeat) return;
    var ang = Number(p.a);
    var pow = Number(p.p);
    if (!isFinite(ang) || !isFinite(pow)) return;
    if (typeof p.q === 'number') {
      if (p.q <= G.shotNo) return;
      G.shotNo = p.q - 1;
    }
    shoot(ang, clamp(pow, 0, 1), true);
  }

  function handleMsg(payload) {
    if (!payload || typeof payload !== 'object') return;
    var type = payload.t;
    if (type === 'hi') {
      if (net.live && net.mySeat === 'a' && !net.matchOn) startLiveMatch(G.round || 1);
      return;
    }
    if (type === 'rk') {
      if (!net.live || net.mySeat !== 'b') return;
      G.round = typeof payload.n === 'number' ? payload.n : G.round;
      G.turn = 'a';
      newRack(typeof payload.d === 'number' ? payload.d : 1);
      net.matchOn = true;
      toast(t('sync'));
      updateUI();
      return;
    }
    if (type === 'sh') {
      applyRemoteShot(payload);
      return;
    }
    if (type === 'ss') {
      if (!net.live) return;
      if (G.phase === 'shot') {
        net.pendingState = payload;
      } else {
        applyState(payload, false);
      }
      return;
    }
    if (type === 'rs') {
      if (net.live) netSend(encodeState());
      return;
    }
    if (type === 'em') {
      var ids = { hi: 'hi', focus: 'focus', cute: 'cute', bye: 'bye' };
      if (ids[payload.id]) speech('b', emoteText(payload.id));
      return;
    }
    if (type === 'ng') {
      if (net.live && net.mySeat === 'a') startLiveMatch(G.round + 1);
      return;
    }
    if (type === 'by') {
      handlePeerLeft();
    }
  }

  function emoteText(id) {
    var map = {
      zh: { hi: '喵～来一局！', focus: '稳住，能进！', cute: '好球喵！', bye: '下次再打～' },
      en: { hi: 'Meow! Let’s play!', focus: 'Steady…', cute: 'Nice shot!', bye: 'See you!' }
    };
    var m = map[lang] || map.zh;
    return m[id] || m.hi;
  }

  function startLiveMatch(round) {
    if (!net.live) return;
    net.matchOn = true;
    G.round = round || 1;
    G.turn = 'a';
    newRack((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    netSend({ t: 'rk', n: G.round, d: G.seed });
    hideResult();
    toast(t('sync'));
    updateUI();
  }

  function enterLive(room) {
    if (!room) return;
    net.room = room;
    net.live = true;
    net.mySeat = room.role === 'guest' ? 'b' : 'a';
    net.peerSeat = other(net.mySeat);
    net.matchOn = false;
    net.pendingState = null;
    if (room.peer) {
      setAvatar(el.peerAvatar, el.peerFallback, room.peer.avatarDataUrl);
    }
    updateUI();
    if (room.autoJoined) {
      net.matchOn = true;
      if (net.mySeat === 'a') startLiveMatch(G.round || 1);
      else {
        netSend({ t: 'hi', s: 0 });
        armSyncRequest();
      }
      return;
    }
    if (room.inviting) {
      toast(t('inviteSent'));
    }
    armSyncRequest();
  }

  function armSyncRequest() {
    clearTimeout(net.syncTimer);
    net.syncTimer = setTimeout(function () {
      if (net.live && !net.matchOn) netSend({ t: 'rs' });
    }, 1800);
  }

  function handlePeerLeft() {
    if (!net.live) return;
    net.live = false;
    net.matchOn = false;
    net.room = null;
    if (G.turn === net.peerSeat) G.turn = net.mySeat;
    if (G.phase === 'shot') {
      G.phase = 'aim';
      G.shot = null;
    }
    if (G.phase === 'hand' && G.turn !== net.mySeat) {
      G.turn = net.mySeat;
      G.phase = 'aim';
    }
    toast(t('left'));
    updateUI();
  }

  /* ---------- AI ---------- */
  function scheduleAI() {
    if (net.live) return;
    if (G.turn !== 'b' || G.phase === 'end' || G.phase === 'shot') return;
    clearTimeout(aiTimer);
    var delay = G.phase === 'hand' ? 650 : 950;
    aiTimer = setTimeout(aiTurn, delay);
  }

  function aiTurn() {
    if (net.live || G.turn !== 'b' || G.phase === 'end' || G.phase === 'shot') return;
    if (G.phase === 'hand') {
      var spot = findFreeSpot();
      var cue = ball(0);
      cue.on = true;
      cue.x = spot.x;
      cue.y = spot.y;
      cue.vx = 0;
      cue.vy = 0;
      G.phase = 'aim';
      G.hand = false;
      updateUI();
      return;
    }
    var plan = planAI();
    G.aim.angle = plan.angle;
    G.aim.power = plan.power;
    updateUI();
    setTimeout(function () {
      if (net.live || G.turn !== 'b' || G.phase !== 'aim') return;
      shoot(plan.angle, plan.power, true);
    }, 420);
  }

  function segmentClear(x1, y1, x2, y2, ignore) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    if (len2 < 0.001) return true;
    for (var id = 0; id <= 15; id++) {
      if (ignore.indexOf(id) >= 0) continue;
      var b = G.balls[id];
      if (!b.on) continue;
      var tt = ((b.x - x1) * dx + (b.y - y1) * dy) / len2;
      tt = clamp(tt, 0, 1);
      var px = x1 + dx * tt;
      var py = y1 + dy * tt;
      if (dist(b.x, b.y, px, py) < R * 2 - 1.6) return false;
    }
    return true;
  }

  function planAI() {
    var cue = ball(0);
    var myGroup = G.groups.b;
    var targets = [];
    var id;
    if (myGroup && remainingCount('b') === 0) {
      targets = [8];
    } else if (myGroup) {
      for (id = 1; id <= 15; id++) {
        if (id !== 8 && groupOf(id) === myGroup && G.balls[id].on) targets.push(id);
      }
    } else {
      for (id = 1; id <= 15; id++) {
        if (id !== 8 && G.balls[id].on) targets.push(id);
      }
    }
    if (!targets.length) targets = [8];

    var best = null;
    for (var ti = 0; ti < targets.length; ti++) {
      var tb = G.balls[targets[ti]];
      if (!tb.on) continue;
      for (var pi = 0; pi < POCKETS.length; pi++) {
        var pocket = POCKETS[pi];
        var bdx = pocket.x - tb.x;
        var bdy = pocket.y - tb.y;
        var bd = Math.hypot(bdx, bdy) || 1;
        var ux = bdx / bd;
        var uy = bdy / bd;
        var gx = tb.x - ux * (R * 2 + 0.4);
        var gy = tb.y - uy * (R * 2 + 0.4);
        if (gx < FELT.x + R || gx > FELT.x + FELT.w - R) continue;
        if (gy < FELT.y + R || gy > FELT.y + FELT.h - R) continue;
        var cdx = gx - cue.x;
        var cdy = gy - cue.y;
        var cd = Math.hypot(cdx, cdy) || 1;
        var cosCut = (cdx / cd) * ux + (cdy / cd) * uy;
        if (cosCut < 0.28) continue;
        if (!segmentClear(cue.x, cue.y, gx, gy, [0, tb.id])) continue;
        if (!segmentClear(tb.x, tb.y, pocket.x, pocket.y, [tb.id])) continue;
        var score = cd + bd * 0.9 + (1 - cosCut) * 520;
        if (!best || score < best.score) {
          best = { score: score, angle: Math.atan2(cdy, cdx), dist: cd + bd };
        }
      }
    }

    if (!best) {
      var nearest = null;
      for (var k = 0; k < targets.length; k++) {
        var nb = G.balls[targets[k]];
        var dd = dist(cue.x, cue.y, nb.x, nb.y);
        if (!nearest || dd < nearest.d) nearest = { b: nb, d: dd };
      }
      if (nearest) {
        best = {
          angle: Math.atan2(nearest.b.y - cue.y, nearest.b.x - cue.x),
          dist: nearest.d,
          score: 9999
        };
      } else {
        best = { angle: 0, dist: 600 };
      }
    }

    var angle = best.angle + (Math.random() - 0.5) * 0.026;
    var power = clamp(0.32 + best.dist / 2300, 0.34, 0.94);
    if (G.isBreak) power = 0.96;
    power = clamp(power + (Math.random() - 0.5) * 0.06, 0.3, 0.98);
    return { angle: angle, power: power };
  }

  /* ---------- 交互 ---------- */
  function toWorld(e) {
    var rect = el.canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left - view.ox) / (view.scale || 1);
    var y = (e.clientY - rect.top - view.oy) / (view.scale || 1);
    return { x: x, y: y };
  }

  function setHoverAimFromPoint(p) {
    var cue = ball(0);
    if (!cue || !cue.on) return;
    var dx = p.x - cue.x;
    var dy = p.y - cue.y;
    var d = Math.hypot(dx, dy);
    if (d > 4) {
      G.aim.angle = Math.atan2(dy, dx);
      G.aim.hovering = true;
    }
  }

  function setPowerFromPull(p) {
    if (!G.aim.dragOrigin) return;
    var fx = Math.cos(G.aim.angle);
    var fy = Math.sin(G.aim.angle);
    // 沿瞄准方向反向拉杆蓄力（无论起点在目标球还是球杆后方都自然跟手）
    var pull = (G.aim.dragOrigin.x - p.x) * fx + (G.aim.dragOrigin.y - p.y) * fy;
    G.aim.power = clamp((pull - 6) / 210, 0, 1);
  }

  function cancelAimDrag(e) {
    if (!G.aim.dragging) return;
    G.aim.dragging = false;
    G.aim.power = 0;
    G.aim.dragOrigin = null;
    if (e && el.canvas && el.canvas.releasePointerCapture) {
      try { el.canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    updateUI();
  }

  function onPointerDown(e) {
    if (!el.canvas) return;
    if (!stats.muted) audioCtx();
    if (e.button === 2) {
      if (G.aim.dragging) {
        e.preventDefault();
        cancelAimDrag(e);
      }
      return;
    }
    if (typeof e.button === 'number' && e.button !== 0) return;
    if (!net.matchOn && net.live) {
      toast(t('waitHost'));
      return;
    }
    if (G.phase === 'end') return;
    if (!isMyTurn()) {
      toast(t('hintWait'));
      return;
    }
    if (G.phase === 'shot') return;
    e.preventDefault();
    var p = toWorld(e);
    if (G.phase === 'hand') {
      G.handDrag = true;
      updateHandPreview(p);
    } else {
      setHoverAimFromPoint(p);
      G.aim.dragging = true;
      G.aim.dragOrigin = { x: p.x, y: p.y };
      G.aim.power = 0;
    }
    if (el.canvas.setPointerCapture) {
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    updateUI();
  }

  function onPointerMove(e) {
    var p = toWorld(e);
    if (G.handDrag) {
      e.preventDefault();
      updateHandPreview(p);
      return;
    }
    if (G.aim.dragging) {
      e.preventDefault();
      setPowerFromPull(p);
      return;
    }
    // 鼠标悬停实时瞄准：无需按下左键即可显示并旋转白球辅助线、幽灵球与球杆
    if (G.phase === 'aim' && isMyTurn() && (!net.live || net.matchOn)) {
      setHoverAimFromPoint(p);
    }
  }

  function onPointerUp(e) {
    if (G.handDrag) {
      G.handDrag = false;
      var prev = G.handPreview;
      G.handPreview = null;
      if (prev && prev.valid) {
        G.phase = 'aim';
        G.hand = false;
        netSend(encodeState());
      } else if (prev) {
      }
      updateUI();
      return;
    }
    if (!G.aim.dragging) return;
    G.aim.dragging = false;
    G.aim.dragOrigin = null;
    var power = G.aim.power;
    G.aim.power = 0;
    if (power >= 0.05 && G.phase === 'aim' && isMyTurn()) {
      shoot(G.aim.angle, power, false);
    } else {
      if (e && G.phase === 'aim' && isMyTurn()) {
        setHoverAimFromPoint(toWorld(e));
      }
      updateUI();
    }
    if (el.canvas && el.canvas.releasePointerCapture) {
      try { el.canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
  }

  function updateHandPreview(p) {
    var cue = ball(0);
    var x = clamp(p.x, FELT.x + R + 2, FELT.x + FELT.w - R - 2);
    var y = clamp(p.y, FELT.y + R + 2, FELT.y + FELT.h - R - 2);
    var valid = canPlace(x, y);
    G.handPreview = { x: x, y: y, valid: valid };
    if (valid) {
      cue.x = x;
      cue.y = y;
      cue.vx = 0;
      cue.vy = 0;
    }
  }

  function emoteClick(id) {
    speech('a', emoteText(id));
    if (net.live && net.matchOn) {
      netSend({ t: 'em', id: id });
      if (SDK && SDK.visit && typeof SDK.visit.sendBubble === 'function') {
        try {
          var r = SDK.visit.sendBubble({ presetId: id });
          if (r && typeof r.catch === 'function') r.catch(function () {});
        } catch (err) { /* ignore */ }
      }
    } else {
      toast(emoteText(id));
    }
  }

  /* ---------- 社交 ---------- */
  function invitePeer() {
    if (!net.live || !SDK || !SDK.visit) {
      toast(t('needRoom'));
      return;
    }
    if (net.matchOn) {
      toast(t('inviteSent'));
      return;
    }
    try {
      var r = SDK.visit.invite({});
      if (r && typeof r.then === 'function') {
        r.then(function () { toast(t('inviteSent')); }).catch(onNetError);
      } else {
        toast(t('inviteSent'));
      }
    } catch (e) {
      onNetError(e);
    }
  }

  function friendAction() {
    if (!net.live || !SDK || !SDK.visit || !net.room) return;
    var fs = net.room.friendState;
    try {
      var r = fs === 'received' ? SDK.visit.acceptFriend() : SDK.visit.requestFriend();
      if (r && typeof r.then === 'function') {
        r.then(function () { updateUI(); }).catch(onNetError);
      }
    } catch (e) {
      onNetError(e);
    }
  }

  /* ---------- 统计存储 ---------- */
  function loadStats() {
    if (!SDK || !SDK.storage || typeof SDK.storage.get !== 'function') return;
    try {
      var r = SDK.storage.get('db_stats_v1');
      if (r && typeof r.then === 'function') {
        r.then(function (saved) {
          if (saved && typeof saved === 'object') {
            stats.wins = Number(saved.wins) || 0;
            stats.losses = Number(saved.losses) || 0;
            stats.pots = Number(saved.pots) || 0;
            stats.muted = !!saved.muted;
          }
          applyMute();
          updateUI();
        }).catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }

  function saveStatsLater() {
    clearTimeout(statsSaveTimer);
    statsSaveTimer = setTimeout(function () {
      if (!SDK || !SDK.storage || typeof SDK.storage.set !== 'function') return;
      try {
        var r = SDK.storage.set('db_stats_v1', {
          wins: stats.wins,
          losses: stats.losses,
          pots: stats.pots,
          muted: stats.muted
        });
        if (r && typeof r.catch === 'function') r.catch(function () {});
      } catch (e) { /* ignore */ }
    }, 400);
  }

  function applyMute() {
    if (el.mute) {
      el.mute.textContent = stats.muted ? '🔇' : '🔊';
      el.mute.title = stats.muted ? t('muteOff') : t('muteOn');
    }
  }

  /* ---------- 桌面宠物 ---------- */
  var lastPetAt = 0;
  function callPet(method, args) {
    if (!SDK || !SDK.pet || typeof SDK.pet[method] !== 'function') return;
    if (method === 'react') {
      var now = Date.now();
      if (now - lastPetAt < 1300) return;
      lastPetAt = now;
    }
    try {
      var r = SDK.pet[method].apply(SDK.pet, args || []);
      if (r && typeof r.catch === 'function') r.catch(function () {});
    } catch (e) { /* ignore */ }
  }

  /* ---------- 启动 ---------- */
  function startSolo() {
    net.live = false;
    net.matchOn = false;
    net.room = null;
    net.pendingState = null;
    net.mySeat = 'a';
    net.peerSeat = 'b';
    G.round = 1;
    G.turn = 'a';
    G.acc = 0;
    G.handDrag = false;
    newRack((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    updateUI();
  }

  function leaveLive() {
    if (SDK && SDK.visit && typeof SDK.visit.exit === 'function') {
      try {
        var r = SDK.visit.exit('solo');
        if (r && typeof r.catch === 'function') r.catch(function () {});
      } catch (e) { /* ignore */ }
    }
    startSolo();
  }

  function yieldGame() {
    if (G.phase === 'end') return;
    if (Date.now() > G.yieldArmed) {
      G.yieldArmed = Date.now() + 2600;
      el.yield.textContent = t('yieldArm');
      setTimeout(function () {
        if (el.yield) el.yield.textContent = t('yield');
      }, 2600);
      return;
    }
    G.yieldArmed = 0;
    el.yield.textContent = t('yield');
    var loser = net.mySeat;
    var winner = other(loser);
    G.phase = 'end';
    G.winner = winner;
    G.resultFor = -1;
    endGame(winner, null);
    netSend(encodeState());
  }

  function bindEvents() {
    if (el.canvas) {
      el.canvas.addEventListener('pointerdown', onPointerDown);
      el.canvas.addEventListener('pointermove', onPointerMove);
      el.canvas.addEventListener('pointerup', onPointerUp);
      el.canvas.addEventListener('pointercancel', onPointerUp);
      el.canvas.addEventListener('contextmenu', function (e) {
        if (G.aim.dragging) {
          e.preventDefault();
          cancelAimDrag(e);
        }
      });
    }

    window.addEventListener('resize', resize);
    if (typeof ResizeObserver === 'function' && el.wrap) {
      new ResizeObserver(resize).observe(el.wrap);
    }

    el.invite.addEventListener('click', invitePeer);
    el.solo.addEventListener('click', leaveLive);
    el.rules.addEventListener('click', function () {
      el.rulesModal.classList.remove('hidden');
    });
    el.rulesClose.addEventListener('click', function () {
      el.rulesModal.classList.add('hidden');
    });
    el.rulesModal.addEventListener('click', function (e) {
      if (e.target === el.rulesModal) el.rulesModal.classList.add('hidden');
    });
    el.mute.addEventListener('click', function () {
      stats.muted = !stats.muted;
      applyMute();
      saveStatsLater();
    });

    el.emotes.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-emote]') : null;
      if (btn) emoteClick(btn.getAttribute('data-emote'));
    });

    el.friend.addEventListener('click', friendAction);
    el.rack.addEventListener('click', function () {
      if (net.live) {
        if (net.mySeat === 'a') startLiveMatch(G.round + 1);
        else {
          netSend({ t: 'ng' });
          toast(t('sync'));
        }
      } else {
        startSolo();
      }
    });
    el.yield.addEventListener('click', yieldGame);
    el.again.addEventListener('click', function () {
      hideResult();
      if (net.live) {
        if (net.mySeat === 'a') startLiveMatch(G.round + 1);
        else {
          netSend({ t: 'ng' });
          toast(t('sync'));
        }
      } else {
        startSolo();
      }
    });
    el.closeResult.addEventListener('click', hideResult);

    el.accept.addEventListener('click', function () {
      el.banner.classList.add('hidden');
      if (SDK && SDK.visit && typeof SDK.visit.acceptInvite === 'function') {
        try {
          var r = SDK.visit.acceptInvite();
          if (r && typeof r.catch === 'function') r.catch(onNetError);
        } catch (e) { onNetError(e); }
      }
      if (net.room) enterLive(net.room);
      if (net.mySeat === 'a') startLiveMatch(G.round || 1);
      else {
        netSend({ t: 'hi', s: 0 });
        armSyncRequest();
      }
    });
    el.decline.addEventListener('click', function () {
      el.banner.classList.add('hidden');
      if (SDK && SDK.visit && typeof SDK.visit.declineInvite === 'function') {
        try {
          var r = SDK.visit.declineInvite();
          if (r && typeof r.catch === 'function') r.catch(function () {});
        } catch (e) { /* ignore */ }
      }
    });
  }

  function bindSdk() {
    if (!SDK) return;

    if (typeof SDK.on === 'function') {
      SDK.on('pet-changed', function (next) {
        if (!next || typeof next !== 'object') return;
        if (typeof next.name === 'string' && next.name.trim()) meta.name = next.name.trim();
        if (typeof next.avatarDataUrl === 'string') meta.avatar = next.avatarDataUrl;
        if (typeof next.pawDataUrl === 'string') meta.paw = next.pawDataUrl;
        if (typeof next.breed === 'string') meta.breed = next.breed;
        updateUI();
      });
    }

    if (!SDK.visit || typeof SDK.visit.on !== 'function') return;

    SDK.visit.on('roomChanged', function (room) {
      if (!room) {
        handlePeerLeft();
        return;
      }
      if (!net.live || !net.room || net.room.roomId !== room.roomId) {
        enterLive(room);
        return;
      }
      net.room = room;
      net.mySeat = room.role === 'guest' ? 'b' : 'a';
      net.peerSeat = other(net.mySeat);
      updateUI();
    });

    SDK.visit.on('invite', function (ev) {
      var who = (net.room && net.room.peer && net.room.peer.nick) || '';
      if (el.bannerText) {
        el.bannerText.textContent = (who ? who + ' ' : '') + t('invited');
      }
      el.banner.classList.remove('hidden');
      speech('b', '🎱 ' + t('invited'));
    });

    SDK.visit.on('inviteReply', function (ev) {
      if (ev && ev.accept) {
        el.banner.classList.add('hidden');
        if (net.mySeat === 'a') startLiveMatch(G.round || 1);
        else toast(t('waitHost'));
      } else {
        toast(t('hintWait'));
      }
    });

    SDK.visit.on('inviteCancel', function () {
      el.banner.classList.add('hidden');
    });

    SDK.visit.on('msg', handleMsg);

    SDK.visit.on('exit', function () {
      handlePeerLeft();
    });

    SDK.visit.on('error', function (err) {
      onNetError(err);
    });
  }

  function applyLang(locale) {
    if (typeof locale === 'string' && locale.toLowerCase().indexOf('zh') !== 0) lang = 'en';
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    el.title.textContent = t('title');
    el.sub.textContent = t('sub');
    el.invite.textContent = t('invite');
    el.rules.textContent = lang === 'zh' ? '规则' : 'Rules';
    el.rack.textContent = t('rack');
    el.yield.textContent = t('yield');
    el.foot.textContent = lang === 'zh'
      ? 'MIT · 又一冬 · 纯本地零外网 · 不记录任何按键内容'
      : 'MIT · by 又一冬 · fully local · never reads what you type';
    el.emotes.innerHTML = '';
    [
      ['hi', lang === 'zh' ? '🐾 嗨' : '🐾 Hi'],
      ['focus', lang === 'zh' ? '🎯 稳住' : '🎯 Focus'],
      ['cute', lang === 'zh' ? '💗 好球' : '💗 Nice'],
      ['bye', lang === 'zh' ? '👋 拜拜' : '👋 Bye']
    ].forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'db-emote';
      b.setAttribute('data-emote', pair[0]);
      b.textContent = pair[1];
      el.emotes.appendChild(b);
    });
    applyMute();
  }

  async function boot() {
    bindEvents();
    resize();
    bindSdk();
    requestAnimationFrame(drawLoop);

    startSolo();
    applyLang('zh-CN');

    if (!SDK) return;

    var init = null;
    try {
      init = await SDK.ready();
    } catch (e) {
      init = null;
    }

    if (init && init.locale) applyLang(init.locale);

    try {
      var fresh = await SDK.pet.getMeta();
      if (fresh) {
        if (typeof fresh.name === 'string' && fresh.name.trim()) meta.name = fresh.name.trim();
        if (typeof fresh.avatarDataUrl === 'string') meta.avatar = fresh.avatarDataUrl;
        if (typeof fresh.pawDataUrl === 'string') meta.paw = fresh.pawDataUrl;
        if (typeof fresh.breed === 'string') meta.breed = fresh.breed;
      }
    } catch (e) { /* ignore */ }

    loadStats();

    var room = (init && init.room) || null;
    if (!room && SDK.visit && typeof SDK.visit.getRoom === 'function') {
      try {
        room = await SDK.visit.getRoom();
      } catch (e) {
        room = null;
      }
    }
    if (room) {
      enterLive(room);
      if (!room.autoJoined && !room.inviting) {
        toast(t('inviteSent').replace('…', '') + ' · ' + t('waitHost'));
      }
    }
    updateUI();
  }

  boot();
})();
