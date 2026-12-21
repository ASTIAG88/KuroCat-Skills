(function () {
  'use strict';

  var STORE_KEY = 'clock-out-ritual';
  var MAX_TITLE = 72;
  var MAX_SUB = 84;
  var MAX_TASK = 24;
  var DEF_OUT = '18:00';
  var DEF_IN = '09:30';
  var MORNING_WINDOW = 20 * 60 * 1000;
  var OVERTIME_WINDOW = 90 * 60 * 1000;
  var DOCK_GAP = 15000;
  var THREE = 3;
  var HISTORY_MAX = 46 * 1024;

  /* 法定放假区间与调休上班日（源自国务院办公厅通知，只存当年，跨年清空） */
  var HOLIDAYS = {
    2026: [
      '1:1-3:元旦',
      '2:15-23:春节',
      '4:4-6:清明',
      '5:1-5:劳动',
      '6:19-21:端午',
      '9:25-27:中秋',
      '10:1-7:国庆',
    ],
    2027: [
      '1:1-3:元旦',
      '2:5-13:春节',
      '4:3-5:清明',
      '5:1-5:劳动',
      '6:9:端午',
      '9:15:中秋',
      '10:1-7:国庆',
    ],
  };

  var MAKEUP = {
    2026: ['1:4', '2:14', '2:28', '5:9', '9:20', '10:10'],
    2027: ['1:31', '2:14', '5:8', '9:26', '10:9'],
  };

  /* 没有官方放假区间数据的年份，只标固定日期的节日 */
  var FIXED_FEST = [
    [1, 1, '元旦'],
    [2, 14, '情人节'],
    [3, 8, '妇女节'],
    [3, 12, '植树节'],
    [4, 1, '愚人节'],
    [5, 1, '劳动节'],
    [5, 4, '青年节'],
    [6, 1, '儿童节'],
    [7, 1, '建党节'],
    [8, 1, '建军节'],
    [9, 10, '教师节'],
    [10, 1, '国庆节'],
    [10, 24, '程序员节'],
    [12, 24, '平安夜'],
    [12, 25, '圣诞'],
  ];

  /* 公历浮动节日：[月份, 第几个, 星期几(0=周日), 名称] */
  var FLOAT_FEST = [
    [5, 2, 0, '母亲节'],
    [6, 3, 0, '父亲节'],
    [11, 4, 4, '感恩节'],
  ];

  var state = {
    lang: 'zh',
    out: DEF_OUT,
    in: DEF_IN,
    day: '',
    step: 0,
    stampAt: 0,
    doneAt: 0,
    tasks: ['', '', ''],
    doneThings: ['', '', ''],
    history: {},
    calOpen: false,
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth() + 1,
    calDate: '',
    bubbleOn: true,
    dockOn: true,
    soundOn: false,
    speech: 'speechIdle',
    hot: false,
    lastDock: '',
    lastDockAt: 0,
    dockActive: false,
    remindDay: '',
    greetDay: '',
    ticker: 0,
    toastTimer: 0,
    audio: null,
    ready: false,
  };

  var TEXT = {
    zh: {
      brand: '收工仪式',
      s1: '盖章打烊',
      s2: '三件事',
      s3: '盖被子',

      p1title: '第一步 · 给你自己盖个章',
      p1desc: '先记下今天真正做完的三件，再按下印章封存。',
      btnStamp: '按下印章 · CLOSED',
      doneLabel: '今日完成的三件要事',
      donePh0: '今天做完的第一件…',
      donePh1: '第二件…',
      donePh2: '第三件…',
      donePrevTip: '这是昨天你给今天留下的那件，照着改成今天真正做完的就行',
      receiptDoneLabel: '今日完成',
      emptyDone: '今天没记下完成的，也是一种完成',

      p2title: '第二步 · 明天最重要的三件事',
      p2desc: '写小的、写得完的，每件 24 字以内，只留在你自己的电脑里。',
      taskPh0: '第一件…',
      taskPh1: '第二件…',
      taskPh2: '第三件…',
      btnTasks: '收好，去熄灯',

      p3title: '第三步 · 盖被子熄灯',
      p3desc: '猫会趴下睡着，桌面气泡替你跟今天说再见。',
      btnSleep: '盖被子 · 熄灯',

      doneTitle: '今日已收工',
      doneDesc: '明天上班时间一到，我会在猫头顶叫醒你。',
      btnUndo: '撤销收工',
      receiptLabel: '明日三件事',
      emptyTask: '（这一格空着）',

      lblIn: '上班',
      lblOut: '下班',
      lblBubble: '猫头顶气泡',
      lblDock: 'Dock 小条',
      lblSound: '声音',
      note: '零联网 · 不读键鼠 · 只存你自己的字',
      glanceIn: '上班',
      glanceOut: '下班',
      glanceTasks: '已盖章',

      cdOut: '距收工',
      cdOver: '已超时',
      cdDone: '已收工',

      speechIdle: '再撑一会儿，我陪你。',
      speechNear: '快了，先把手里这件收尾。',
      speechOver: '到点啦，别再加了。',
      speechStamp: '今天到此为止。',
      speechTasks: '三件事我替你收好了。',
      speechSleep: '晚安，明天见。',
      speechDone: '灯灭了，我趴一会儿。',
      speechMorning: '早，昨天那三件事，先挑一件。',

      dockUnit: '距收工',
      dockOverUnit: '已超',
      dockDoneUnit: '今日',
      dockTip: '收工仪式 · 点我看看还要多久',
      dockTipDone: '收工仪式 · 今天已收工，明天见',

      bubbleStampTitle: '打烊盖章 ✔',
      bubbleStampSub: '今天到此为止，去写下明天吧',
      bubbleDueTitle: '到点收工啦',
      bubbleDueSub: '猫猫拉了下班铃，去按个章吧',
      bubbleDueAction: '去打烊',
      bubbleDoneTitle: '今日收工 ✔',
      bubbleDoneSub: '明天见，三件事我先替你收好',
      bubbleDoneAction: '看看回执',
      bubbleMorningTitle: '开工啦',
      bubbleMorningSubEmpty: '昨天没写三件事，今天先挑一件小的',

      toastSaved: '已存到本地',
      toastNeedTask: '至少写一件，再去熄灯',
      toastCleared: '已撤销收工，今天重新来',
      toastDockOff: '已收起 Dock 小条',
      toastDockOn: 'Dock 小条回来了',

      calHoliday: '法定假期',
      calTip: '点日期看当天记的事',
      calBack: '‹ 回到日历',
      calCount: '本年已打卡 {n} 天',
      calNextNote: '次年日历 · 还没开始',
      calWeek: '一二三四五六日',
      calEmpty: '这一天没有留下记录',
      calNoPlan: '放假安排以国务院当年通知为准',
      calMakeup: '调休上班',
      calChecked: '已打卡',
    },
    en: {
      brand: 'CLOCK-OUT RITUAL',
      s1: 'STAMP',
      s2: '3 THINGS',
      s3: 'TUCK IN',

      p1title: 'Step 1 · Stamp the day closed',
      p1desc: 'Write down the three things you actually finished, then press the stamp.',
      btnStamp: 'PRESS THE STAMP · CLOSED',
      doneLabel: 'THREE THINGS FINISHED TODAY',
      donePh0: 'Finished #1…',
      donePh1: 'Finished #2…',
      donePh2: 'Finished #3…',
      donePrevTip: 'This is what you left for today — edit it into what you actually finished',
      receiptDoneLabel: 'FINISHED TODAY',
      emptyDone: 'Nothing noted for today — that counts as done too',

      p2title: 'Step 2 · Tomorrow’s three things',
      p2desc: 'Small enough to finish. 24 characters each, kept on your own machine only.',
      taskPh0: 'First thing…',
      taskPh1: 'Second thing…',
      taskPh2: 'Third thing…',
      btnTasks: 'Save them, go dark',

      p3title: 'Step 3 · Blanket and lights out',
      p3desc: 'The cat lies down, and a desktop bubble says goodbye to today for you.',
      btnSleep: 'TUCK IN · LIGHTS OUT',

      doneTitle: 'Clocked out for today',
      doneDesc: 'At work-start time tomorrow, I will wake these three things up above the cat.',
      btnUndo: 'Undo clock-out',
      receiptLabel: 'THREE THINGS FOR TOMORROW',
      emptyTask: '(left empty)',

      lblIn: 'IN',
      lblOut: 'OUT',
      lblBubble: 'Head bubble',
      lblDock: 'Dock strip',
      lblSound: 'Sound',
      note: 'No network · no keystroke reading · only your own words',
      glanceIn: 'IN',
      glanceOut: 'OUT',
      glanceTasks: 'STAMPED',

      cdOut: 'UNTIL CLOCK-OUT',
      cdOver: 'OVERTIME',
      cdDone: 'CLOCKED OUT',

      speechIdle: 'Hold on a bit longer, I am here.',
      speechNear: 'Almost there — finish the one in your hands.',
      speechOver: 'Time is up. No more adding.',
      speechStamp: 'That is it for today.',
      speechTasks: 'Three things, safely kept.',
      speechSleep: 'Good night, see you tomorrow.',
      speechDone: 'Lights off. I will lie here a while.',
      speechMorning: 'Morning. Pick the smallest of yesterday’s three.',

      dockUnit: 'left',
      dockOverUnit: 'over',
      dockDoneUnit: 'today',
      dockTip: 'Clock-Out Ritual · tap to see the countdown',
      dockTipDone: 'Clock-Out Ritual · clocked out, see you tomorrow',

      bubbleStampTitle: 'Day stamped ✔',
      bubbleStampSub: 'That is it for today — go write tomorrow',
      bubbleDueTitle: 'Clock-out time',
      bubbleDueSub: 'The cat rang the bell. Go press the stamp.',
      bubbleDueAction: 'Stamp out',
      bubbleDoneTitle: 'Clocked out ✔',
      bubbleDoneSub: 'See you tomorrow. Your three things are kept.',
      bubbleDoneAction: 'See receipt',
      bubbleMorningTitle: 'Back to work',
      bubbleMorningSubEmpty: 'No three things written yesterday — pick one small task',

      toastSaved: 'Saved locally',
      toastNeedTask: 'Write at least one thing before lights out',
      toastCleared: 'Clock-out undone',
      toastDockOff: 'Dock strip hidden',
      toastDockOn: 'Dock strip is back',

      calHoliday: 'statutory holiday',
      calTip: 'tap a date to read that day',
      calBack: '‹ Back to calendar',
      calCount: '{n} days checked in this year',
      calNextNote: 'next year · not started yet',
      calWeek: 'MTWTFSS',
      calEmpty: 'Nothing recorded on this day',
      calNoPlan: 'Holiday plan follows the State Council notice of that year',
      calMakeup: 'make-up workday',
      calChecked: 'checked in',
    },
  };

  function dict() {
    return TEXT[state.lang] || TEXT.zh;
  }

  function s(key) {
    var table = dict();
    if (table && typeof table[key] === 'string') return table[key];
    return TEXT.zh[key] || '';
  }

  function el(id) {
    return document.getElementById(id);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function todayKey(d) {
    var now = d || new Date();
    return '' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate());
  }

  function clockText(ms) {
    var now = new Date(ms || Date.now());
    return pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
  }

  function hhmmText(ms) {
    var now = new Date(ms || Date.now());
    return pad2(now.getHours()) + ':' + pad2(now.getMinutes());
  }

  function minutesOf(value) {
    if (typeof value !== 'string') return null;
    var hit = /^(\d{1,2}):(\d{2})$/.exec(value);
    if (!hit) return null;
    var h = parseInt(hit[1], 10);
    var m = parseInt(hit[2], 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }

  function stampTimeText(value) {
    var mins = minutesOf(value);
    if (mins === null) return DEF_OUT;
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }

  function targetMs(value, base) {
    var mins = minutesOf(value);
    var d = new Date(base);
    if (mins === null) mins = 0;
    d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    return d.getTime();
  }

  function spanText(ms, withSeconds) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var sec = total % 60;
    if (!withSeconds) return pad2(h) + ':' + pad2(m);
    return pad2(h) + ':' + pad2(m) + ':' + pad2(sec);
  }

  function cut(text, max) {
    var str = typeof text === 'string' ? text : '';
    if (str.length <= max) return str;
    return str.slice(0, max - 1) + '…';
  }

  function noop() {}

  function setLang(locale) {
    if (typeof locale !== 'string') return;
    state.lang = locale.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  }

  function copyCount(step) {
    if (step === 1) return 1;
    if (step === 2) return 2;
    if (step === 3) return 3;
    return 0;
  }

  /* ---------- text ---------- */

  function applyText() {
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      var val = s(key);
      if (val) nodes[i].textContent = val;
    }
    var phs = document.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < phs.length; j++) {
      var pkey = phs[j].getAttribute('data-i18n-ph');
      var pval = s(pkey);
      if (pval) phs[j].setAttribute('placeholder', pval);
    }
  }

  function setSpeech(key, hot) {
    state.speech = key;
    state.hot = !!hot;
    var box = el('speech');
    var txt = el('speech-text');
    if (txt) txt.textContent = s(key);
    if (box) box.className = 'speech' + (hot ? ' is-hot' : '');
  }

  function toast(message) {
    var box = el('toast');
    if (!box) return;
    box.textContent = message;
    box.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      box.hidden = true;
    }, 2600);
  }

  /* ---------- storage ---------- */

  function persist() {
    var api = window.KuroSkill;
    if (!api || !api.storage || typeof api.storage.set !== 'function') return;
    var payload = {
      // 记的是这份状态「属于哪一天」，不是写入时的系统日期，避免跨天后旧内容被当成今天的
      day: state.day || todayKey(),
      out: state.out,
      in: state.in,
      step: state.step,
      stampAt: state.stampAt,
      doneAt: state.doneAt,
      tasks: state.tasks.slice(0, THREE),
      doneThings: state.doneThings.slice(0, THREE),
      history: state.history,
    };
    pruneHistory();
    trimHistory();
    try {
      var p = api.storage.set(STORE_KEY, payload);
      if (p && typeof p.then === 'function') p.then(noop).catch(noop);
    } catch (e) {}
  }

  /* 日期翻篇：昨天的事留在 history 里，今天的三格清空，昨天的「明日三件事」只作浅色提示 */
  function resetDay(day) {
    state.day = day;
    state.step = 0;
    state.stampAt = 0;
    state.doneAt = 0;
    state.tasks = ['', '', ''];
    state.doneThings = ['', '', ''];
    state.lastDock = '';
    state.remindDay = '';
    state.greetDay = '';
  }

  function applyStored(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (minutesOf(saved.out) !== null) state.out = stampTimeText(saved.out);
    if (minutesOf(saved.in) !== null) state.in = stampTimeText(saved.in);

    state.history = loadHistory(saved.history);
    pruneHistory();

    var today = todayKey();
    resetDay(today);

    // 只有「今天并且已经盖过章」的存档才恢复；未盖章的当日三格启动时一律空白（只留浅色提示）
    if (typeof saved.day === 'string' && saved.day === today) {
      var step = typeof saved.step === 'number' ? saved.step : 0;
      if (step === 3 && !(typeof saved.doneAt === 'number' && saved.doneAt)) step = 0;
      if (step >= 1 && step <= 3) {
        if (Array.isArray(saved.tasks)) {
          for (var i = 0; i < THREE; i++) {
            state.tasks[i] = typeof saved.tasks[i] === 'string' ? saved.tasks[i].slice(0, MAX_TASK) : '';
          }
        }
        if (Array.isArray(saved.doneThings)) {
          for (var d = 0; d < THREE; d++) {
            state.doneThings[d] = typeof saved.doneThings[d] === 'string' ? saved.doneThings[d].slice(0, MAX_TASK) : '';
          }
        }
        state.step = step;
        state.stampAt = typeof saved.stampAt === 'number' ? saved.stampAt : 0;
        state.doneAt = typeof saved.doneAt === 'number' ? saved.doneAt : 0;
      }
    }
  }

  /* ---------- desktop bridge ---------- */

  function bubble(title, sub, accent, ttl, action) {
    if (!state.bubbleOn) return;
    var api = window.KuroSkill;
    if (!api || !api.bubble || typeof api.bubble.show !== 'function') return;
    var payload = { title: cut(title, MAX_TITLE), ttlMs: ttl || 6000, accent: accent || 'amber' };
    if (sub) payload.sub = cut(sub, MAX_SUB);
    if (action) payload.actionLabel = action;
    try {
      api.bubble.show(payload);
    } catch (e) {}
  }

  function dismissBubble() {
    var api = window.KuroSkill;
    if (!api || !api.bubble || typeof api.bubble.dismiss !== 'function') return;
    try {
      api.bubble.dismiss();
    } catch (e) {}
  }

  function clearDock() {
    var api = window.KuroSkill;
    if (!api || !api.dock || typeof api.dock.clear !== 'function') return;
    try {
      api.dock.clear();
    } catch (e) {}
  }

  /* 铭牌（贴猫 Dock）：跟着系统时间走。
     5.2.5+ 宿主支持 dock.supportsCountdown → 传 countdownTo 让宿主自己按系统时间每秒倒数（关窗也不会停）；
     老宿主 / 超时正计时 → 技能自己每秒推一次带秒的文本。 */
  function renderDock(force) {
    var api = window.KuroSkill;
    if (!api || !api.dock || typeof api.dock.set !== 'function') return;

    if (!state.dockOn) {
      if (state.dockActive) {
        clearDock();
        state.dockActive = false;
        state.lastDock = '';
      }
      return;
    }

    var dock = api.dock;
    var nativeCd = !!dock.supportsCountdown;
    var now = Date.now();
    var done = !!state.doneAt;
    var target = done ? 0 : targetMs(state.out, now);
    var diff = done ? 0 : target - now;
    var hostCounts = nativeCd && !done && diff > 0;
    /* 宿主自己倒数的状态只需每 15 秒复核一次；JS 自己走的秒表要每秒推 */
    var gap = hostCounts ? DOCK_GAP : 1000;
    if (!force && now - state.lastDockAt < gap) return;

    var payload;
    var sig;
    if (done) {
      payload = {
        value: s('cdDone'),
        unit: s('dockDoneUnit'),
        badge: 'DONE',
        tooltip: s('dockTipDone'),
        accent: 'lime',
      };
      sig = 'done|' + payload.value;
    } else if (diff > 0) {
      payload = {
        value: spanText(diff, true),
        unit: s('dockUnit'),
        badge: 'OFF',
        tooltip: s('dockTip'),
        accent: 'violet',
      };
      if (hostCounts) {
        payload.countdownTo = target;
        if (state.bubbleOn) {
          payload.onFinishBubble = {
            title: cut(s('bubbleDueTitle'), MAX_TITLE),
            sub: cut(s('bubbleDueSub'), MAX_SUB),
            accent: 'amber',
            actionLabel: s('bubbleDueAction'),
            ttlMs: 12000,
          };
        }
        payload.onFinishNext = {
          value: '00:00:00',
          unit: s('dockOverUnit'),
          badge: 'OFF',
          tooltip: s('dockTip'),
          accent: 'amber',
          onFinish: 'keep',
        };
        sig = 'cd|' + target + '|' + payload.unit;
      } else {
        sig = 'left|' + payload.value + '|' + payload.unit;
      }
    } else {
      payload = {
        value: '+' + spanText(-diff, true),
        unit: s('dockOverUnit'),
        badge: 'OFF',
        tooltip: s('dockTip'),
        accent: 'amber',
      };
      sig = 'over|' + payload.value + '|' + payload.unit;
    }

    if (sig === state.lastDock) return;
    state.lastDock = sig;
    state.lastDockAt = now;
    state.dockActive = true;
    try {
      api.dock.set(payload);
    } catch (e) {}
  }

  /* ---------- sound ---------- */

  function beep(kind) {
    if (!state.soundOn) return;
    try {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      if (!state.audio) state.audio = new Ctor();
      var ctx = state.audio;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = kind === 'sleep' ? 196 : kind === 'stamp' ? 523 : 784;
      gain.gain.value = 0.045;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (e) {}
  }

  /* ---------- render ---------- */

  function renderClock() {
    var now = Date.now();
    var big = el('clock');
    if (big) big.textContent = clockText(now);
    var hud = el('hud-date');
    if (hud) {
      var d = new Date(now);
      hud.textContent = d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
    }
  }

  function renderCountdown() {
    var bar = el('clock-bar');
    var labelEl = el('cd-label');
    var valueEl = el('cd-value');
    var now = Date.now();

    if (state.doneAt) {
      if (bar) bar.setAttribute('data-phase', 'done');
      if (labelEl) labelEl.textContent = s('cdDone');
      if (valueEl) valueEl.textContent = hhmmText(state.doneAt) + ' · +' + spanText(now - state.doneAt, false);
      return;
    }

    var target = targetMs(state.out, now);
    var diff = target - now;
    if (diff > 0) {
      if (bar) bar.setAttribute('data-phase', 'wait');
      if (labelEl) labelEl.textContent = s('cdOut');
      if (valueEl) valueEl.textContent = spanText(diff, true);
    } else {
      if (bar) bar.setAttribute('data-phase', 'over');
      if (labelEl) labelEl.textContent = s('cdOver');
      if (valueEl) valueEl.textContent = '+' + spanText(-diff, true);
    }
  }

  function renderStage() {
    var stage = el('stage');
    if (!stage) return;
    var mood = 'work';
    if (state.step >= 3) mood = 'sleep';
    else if (state.step >= 1) mood = 'stamp';
    stage.setAttribute('data-mood', mood);
  }

  function renderSteps() {
    var chips = document.querySelectorAll('.step');
    var done = copyCount(state.step);
    var active = state.step >= 3 ? 0 : state.step + 1;
    for (var i = 0; i < chips.length; i++) {
      var idx = parseInt(chips[i].getAttribute('data-step'), 10);
      var cls = 'step';
      if (state.step >= 3) cls += ' is-done';
      else if (idx < active) cls += ' is-done';
      else if (idx === active) cls += ' is-active';
      chips[i].className = cls;
    }

    var p1 = el('p1');
    var p2 = el('p2');
    var p3 = el('p3');
    var pd = el('p-done');
    if (p1) p1.hidden = done >= 1;
    if (p2) p2.hidden = done !== 1;
    if (p3) p3.hidden = done !== 2;
    if (pd) pd.hidden = done !== 3;
    if (done === 3) renderReceipt();
  }

  function renderTasks() {
    for (var i = 0; i < THREE; i++) {
      var input = el('task-' + i);
      if (!input) continue;
      if (typeof state.tasks[i] === 'string' && input.value !== state.tasks[i]) {
        input.value = state.tasks[i];
      }
    }
  }

  /* 最近一次盖章留下的「明日三件事」，用作今日完成三格的浅色提示 */
  function prevTasks() {
    var today = todayKey();
    var keys = historyKeys();
    var out = ['', '', ''];
    var i;
    var t;
    for (i = keys.length - 1; i >= 0; i--) {
      if (keys[i] >= today) continue;
      var rec = state.history[keys[i]];
      if (!rec) continue;
      var any = false;
      for (t = 0; t < THREE; t++) {
        out[t] = typeof rec[t + THREE] === 'string' ? rec[t + THREE] : '';
        if (out[t].replace(/\s+/g, '')) any = true;
      }
      if (any) return out;
    }
    for (i = 0; i < THREE; i++) out[i] = typeof state.tasks[i] === 'string' ? state.tasks[i] : '';
    return out;
  }

  function renderDoneThings() {
    var prev = prevTasks();
    for (var i = 0; i < THREE; i++) {
      var input = el('done-' + i);
      if (!input) continue;
      if (typeof state.doneThings[i] === 'string' && input.value !== state.doneThings[i]) {
        input.value = state.doneThings[i];
      }
      var hasHint = !!(prev[i] && prev[i].replace(/\s+/g, ''));
      var hint = hasHint ? prev[i] : s('donePh' + i);
      if (input.placeholder !== hint) input.placeholder = hint;
      if (hasHint) {
        if (input.getAttribute('title') !== s('donePrevTip')) input.setAttribute('title', s('donePrevTip'));
      } else if (input.getAttribute('title')) {
        input.removeAttribute('title');
      }
    }
    // 计数按「盖章时会写进去的内容」算：自己写的，或者沿用浅色提示字
    var filled = 0;
    for (var j = 0; j < THREE; j++) {
      var own = typeof state.doneThings[j] === 'string' ? state.doneThings[j].replace(/\s+/g, '') : '';
      var carry = prev[j] && prev[j].replace(/\s+/g, '');
      if (own || carry) filled += 1;
    }
    var cnt = el('done-count');
    if (cnt) cnt.textContent = filled + ' / ' + THREE;
  }

  function fillList(listId, arr, emptyText) {
    var list = el(listId);
    if (!list) return;
    list.textContent = '';
    var shown = 0;
    for (var i = 0; i < THREE; i++) {
      var raw = typeof arr[i] === 'string' ? arr[i].trim() : '';
      if (!raw) continue;
      shown += 1;
      var li = document.createElement('li');
      var no = document.createElement('span');
      no.className = 'no';
      no.textContent = pad2(shown);
      var body = document.createElement('span');
      body.textContent = raw;
      li.appendChild(no);
      li.appendChild(body);
      list.appendChild(li);
    }
    if (!shown) {
      var empty = document.createElement('li');
      empty.className = 'is-empty';
      empty.textContent = emptyText;
      list.appendChild(empty);
    }
  }

  function renderReceipt() {
    var timeEl = el('done-time');
    if (timeEl) timeEl.textContent = hhmmText(state.doneAt || state.stampAt || Date.now());
    var todayAt = el('done-at');
    if (todayAt) todayAt.textContent = hhmmText(state.stampAt || state.doneAt || Date.now());
    fillList('done-list', state.tasks, s('emptyTask'));
    fillList('done-today-list', state.doneThings, s('emptyDone'));
  }

  function renderSettings() {
    var out = el('in-out');
    var inn = el('in-in');
    if (out && out.value !== state.out) out.value = state.out;
    if (inn && inn.value !== state.in) inn.value = state.in;

    var chips = document.querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      var target = chips[i].getAttribute('data-target');
      var time = chips[i].getAttribute('data-time');
      var active = target === 'out' && time === state.out;
      chips[i].className = 'chip' + (active ? ' is-on' : '');
    }

    var b1 = el('chk-bubble');
    var b2 = el('chk-dock');
    var b3 = el('chk-sound');
    if (b1) b1.checked = state.bubbleOn;
    if (b2) b2.checked = state.dockOn;
    if (b3) b3.checked = state.soundOn;

    var gi = el('glance-in');
    var go = el('glance-out');
    var gt = el('glance-tasks');
    if (gi) gi.textContent = state.in;
    if (go) go.textContent = state.out;
    if (gt) {
      var days = checkCount(new Date().getFullYear());
      gt.textContent = state.lang === 'en' ? '' + days : days + ' 天';
    }
  }

  function render() {
    renderClock();
    renderCountdown();
    renderStage();
    renderSteps();
    renderTasks();
    renderDoneThings();
    renderSettings();
    renderDock(true);
    renderCalIcon();
  }

  function renderCalIcon() {
    var node = el('cal-icon-day');
    if (node) node.textContent = '' + new Date().getDate();
  }

  /* ---------- 打卡历史：只留当年，跨年清空 ---------- */

  function cleanRecord(src) {
    var rec = [];
    for (var i = 0; i < 6; i++) {
      rec[i] = typeof src[i] === 'string' ? src[i].slice(0, MAX_TASK) : '';
    }
    rec[6] = typeof src[6] === 'string' ? src[6].slice(0, 5) : '';
    return rec;
  }

  function loadHistory(src) {
    var out = {};
    if (!src || typeof src !== 'object') return out;
    for (var key in src) {
      if (!src.hasOwnProperty(key)) continue;
      if (!/^\d{8}$/.test(key)) continue;
      if (!Array.isArray(src[key])) continue;
      out[key] = cleanRecord(src[key]);
    }
    return out;
  }

  function historyKeys() {
    var keys = [];
    for (var key in state.history) {
      if (state.history.hasOwnProperty(key)) keys.push(key);
    }
    keys.sort();
    return keys;
  }

  function pruneHistory() {
    var year = todayKey().slice(0, 4);
    var keys = historyKeys();
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].slice(0, 4) !== year) delete state.history[keys[i]];
    }
  }

  function trimHistory() {
    var keys = historyKeys();
    while (keys.length > 1 && JSON.stringify(state.history).length > HISTORY_MAX) {
      delete state.history[keys.shift()];
    }
  }

  function syncToday() {
    if (state.step < 1) return;
    var rec = [];
    var empty = true;
    for (var i = 0; i < THREE; i++) {
      var took = typeof state.doneThings[i] === 'string' ? state.doneThings[i].replace(/\s+$/g, '') : '';
      var todo = typeof state.tasks[i] === 'string' ? state.tasks[i].replace(/\s+$/g, '') : '';
      rec[i] = took.slice(0, MAX_TASK);
      rec[i + THREE] = todo.slice(0, MAX_TASK);
      if (rec[i] || rec[i + THREE]) empty = false;
    }
    if (empty) {
      delete state.history[todayKey()];
      return;
    }
    rec[6] = hhmmText(state.stampAt || Date.now());
    state.history[todayKey()] = rec;
  }

  /* ---------- 日历 ---------- */

  var MONTH_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var WEEK_ZH = ['一', '二', '三', '四', '五', '六', '日'];
  var WEEK_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  var holCache = {};

  /* ---------- 农历节日（内置换算表，2024–2045 逐年预生成，闰月已跳过） ---------- */
  var LUNAR_TABLE = {
    2024: '0210:春节|0224:元宵|0311:龙抬头|0610:端午|0810:七夕|0818:中元|0917:中秋|1011:重阳',
    2025: '0107:腊八|0128:除夕|0129:春节|0212:元宵|0301:龙抬头|0531:端午|0829:七夕|0906:中元|1006:中秋|1029:重阳',
    2026: '0126:腊八|0216:除夕|0217:春节|0303:元宵|0320:龙抬头|0619:端午|0819:七夕|0827:中元|0925:中秋|1018:重阳',
    2027: '0115:腊八|0205:除夕|0206:春节|0220:元宵|0309:龙抬头|0609:端午|0808:七夕|0816:中元|0915:中秋|1008:重阳',
    2028: '0104:腊八|0125:除夕|0126:春节|0209:元宵|0226:龙抬头|0528:端午|0826:七夕|0903:中元|1003:中秋|1026:重阳',
    2029: '0122:腊八|0212:除夕|0213:春节|0227:元宵|0316:龙抬头|0616:端午|0816:七夕|0824:中元|0922:中秋|1016:重阳',
    2030: '0111:腊八|0202:除夕|0203:春节|0217:元宵|0305:龙抬头|0605:端午|0805:七夕|0813:中元|0912:中秋|1005:重阳',
    2031: '0101:腊八|0122:除夕|0123:春节|0206:元宵|0222:龙抬头|0624:端午|0824:七夕|0901:中元|1001:中秋|1024:重阳',
    2032: '0120:腊八|0210:除夕|0211:春节|0225:元宵|0313:龙抬头|0612:端午|0812:七夕|0820:中元|0919:中秋|1012:重阳',
    2033: '0108:腊八|0130:除夕|0131:春节|0214:元宵|0302:龙抬头|0601:端午|0801:七夕|0809:中元|0908:中秋|1001:重阳',
    2034: '0127:腊八|0218:除夕|0219:春节|0305:元宵|0321:龙抬头|0620:端午|0820:七夕|0828:中元|0927:中秋|1020:重阳',
    2035: '0116:腊八|0207:除夕|0208:春节|0222:元宵|0311:龙抬头|0610:端午|0810:七夕|0818:中元|0916:中秋|1009:重阳',
    2036: '0105:腊八|0127:除夕|0128:春节|0211:元宵|0228:龙抬头|0530:端午|0828:七夕|0905:中元|1004:中秋|1027:重阳',
    2037: '0123:腊八|0214:除夕|0215:春节|0301:元宵|0318:龙抬头|0618:端午|0817:七夕|0825:中元|0924:中秋|1017:重阳',
    2038: '0112:腊八|0203:除夕|0204:春节|0218:元宵|0307:龙抬头|0607:端午|0807:七夕|0815:中元|0913:中秋|1007:重阳',
    2039: '0102:腊八|0123:除夕|0124:春节|0207:元宵|0224:龙抬头|0527:端午|0826:七夕|0903:中元|1002:中秋|1026:重阳',
    2040: '0121:腊八|0211:除夕|0212:春节|0226:元宵|0314:龙抬头|0614:端午|0814:七夕|0822:中元|0920:中秋|1014:重阳',
    2041: '0110:腊八|0131:除夕|0201:春节|0215:元宵|0303:龙抬头|0603:端午|0803:七夕|0811:中元|0910:中秋|1003:重阳|1230:腊八',
    2042: '0121:除夕|0122:春节|0205:元宵|0221:龙抬头|0622:端午|0822:七夕|0830:中元|0928:中秋|1022:重阳',
    2043: '0118:腊八|0209:除夕|0210:春节|0224:元宵|0312:龙抬头|0611:端午|0811:七夕|0819:中元|0917:中秋|1011:重阳',
    2044: '0107:腊八|0129:除夕|0130:春节|0213:元宵|0301:龙抬头|0531:端午|0731:七夕|0808:中元|1005:中秋|1029:重阳',
    2045: '0125:腊八|0216:除夕|0217:春节|0303:元宵|0320:龙抬头|0619:端午|0819:七夕|0827:中元|0925:中秋|1018:重阳',
    2046: '0114:腊八|0205:除夕',
  };

  var lunarFestCache = {};

  function lunarFestOf(year) {
    if (lunarFestCache[year]) return lunarFestCache[year];
    var map = {};
    var raw = LUNAR_TABLE[year];
    if (typeof raw === 'string') {
      var parts = raw.split('|');
      for (var i = 0; i < parts.length; i++) {
        var seg = parts[i].split(':');
        if (seg.length === 2) map[seg[0]] = seg[1];
      }
    }
    lunarFestCache[year] = map;
    return map;
  }

  function floatFestDay(year, month, nth, weekday) {
    var first = new Date(year, month - 1, 1);
    var shift = (weekday - first.getDay() + 7) % 7;
    return 1 + shift + (nth - 1) * 7;
  }

  /* 二十四节气·清明：21 世纪通用算式，误差年份由官方区间优先覆盖 */
  function qingmingDay(year) {
    var y = year % 100;
    var day = Math.floor(y * 0.2422 + 4.81) - Math.floor(y / 4);
    return day >= 4 && day <= 6 ? day : 5;
  }

  function holidaysOf(year) {
    if (holCache[year]) return holCache[year];
    var map = {};
    var i;
    var parts;
    var list = HOLIDAYS[year];
    if (list) {
      for (i = 0; i < list.length; i++) {
        parts = list[i].split(':');
        var seg = parts[1].split('-');
        var from = parseInt(seg[0], 10);
        var to = seg.length > 1 ? parseInt(seg[1], 10) : from;
        for (var d = from; d <= to; d++) {
          map[pad2(parseInt(parts[0], 10)) + pad2(d)] = { k: 'h', n: parts[2] };
        }
      }
      var wk = MAKEUP[year] || [];
      for (i = 0; i < wk.length; i++) {
        parts = wk[i].split(':');
        map[pad2(parseInt(parts[0], 10)) + pad2(parseInt(parts[1], 10))] = { k: 'w', n: s('calMakeup') };
      }
    }
    for (i = 0; i < FIXED_FEST.length; i++) {
      var fk = pad2(FIXED_FEST[i][0]) + pad2(FIXED_FEST[i][1]);
      if (!map[fk]) map[fk] = { k: 'f', n: FIXED_FEST[i][2] };
    }

    /* 农历节日：查内置表，官方假期已占用的日期保持法定标 */
    var lunarMap = lunarFestOf(year);
    for (var lk2 in lunarMap) {
      if (lunarMap.hasOwnProperty(lk2) && !map[lk2]) map[lk2] = { k: 'f', n: lunarMap[lk2] };
    }

    /* 公历浮动节日：母亲节 / 父亲节 / 感恩节 */
    for (i = 0; i < FLOAT_FEST.length; i++) {
      var ff = FLOAT_FEST[i];
      var ffk = pad2(ff[0]) + pad2(floatFestDay(year, ff[0], ff[1], ff[2]));
      if (!map[ffk]) map[ffk] = { k: 'f', n: ff[3] };
    }

    /* 清明（官方区间已覆盖时保持法定假期标） */
    var qk = '04' + pad2(qingmingDay(year));
    if (!map[qk]) map[qk] = { k: 'f', n: '清明' };

    holCache[year] = map;
    return map;
  }

  function checkCount(year) {
    var keys = historyKeys();
    var n = 0;
    var y = '' + year;
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].slice(0, 4) === y) n += 1;
    }
    return n;
  }

  function openCal() {
    var now = new Date();
    state.calOpen = true;
    state.calYear = now.getFullYear();
    state.calMonth = now.getMonth() + 1;
    state.calDate = '';
    var modal = el('cal-modal');
    if (modal) modal.hidden = false;
    showCalGrid();
    renderCalendar();
  }

  function closeCal() {
    state.calOpen = false;
    state.calDate = '';
    var modal = el('cal-modal');
    if (modal) modal.hidden = true;
  }

  function showCalGrid() {
    var grid = el('cal-grid');
    var week = el('cal-week');
    var legend = el('cal-legend');
    var detail = el('cal-detail');
    if (grid) grid.hidden = false;
    if (week) week.hidden = false;
    if (legend) legend.hidden = false;
    if (detail) detail.hidden = true;
    var prev = el('cal-prev');
    var next = el('cal-next');
    var back = el('cal-back');
    if (prev) prev.hidden = false;
    if (next) next.hidden = false;
    if (back) back.hidden = true;
  }

  function renderCalendar() {
    var now = new Date();
    var curYear = now.getFullYear();
    var year = state.calYear === curYear + 1 ? curYear + 1 : curYear;
    var month = state.calMonth;
    var title = el('cal-title');
    if (title) {
      title.textContent = state.lang === 'en'
        ? MONTH_EN[month - 1] + ' ' + year
        : year + ' 年 ' + month + ' 月';
    }
    var count = el('cal-count');
    if (count) {
      count.textContent = year === curYear
        ? s('calCount').replace('{n}', '' + checkCount(year))
        : s('calNextNote');
    }

    var week = el('cal-week');
    if (week) {
      week.textContent = '';
      var names = state.lang === 'en' ? WEEK_EN : WEEK_ZH;
      for (var w = 0; w < 7; w++) {
        var ws = document.createElement('span');
        ws.textContent = names[w];
        week.appendChild(ws);
      }
    }

    var legend = el('cal-legend');
    if (legend) {
      var en = state.lang === 'en';
      legend.textContent = '';
      var marks = [
        { cls: 'lg-h', m: en ? 'HOL' : '假', t: s('calHoliday') },
        { cls: 'lg-w', m: en ? 'WK' : '班', t: s('calMakeup') },
        { cls: 'lg-c', m: en ? 'CK' : '✓', t: s('calChecked') },
      ];
      for (var g = 0; g < marks.length; g++) {
        var mark = document.createElement('span');
        mark.className = 'lg-mark ' + marks[g].cls;
        mark.textContent = marks[g].m;
        var label = document.createElement('span');
        label.textContent = marks[g].t;
        legend.appendChild(mark);
        legend.appendChild(label);
        var sep = document.createElement('span');
        sep.className = 'lg-sep';
        sep.textContent = '·';
        legend.appendChild(sep);
      }
      var tip = document.createElement('span');
      tip.className = 'lg-tip';
      tip.textContent = s('calTip');
      legend.appendChild(tip);
      if (!HOLIDAYS[year]) {
        var warn = document.createElement('span');
        warn.className = 'lg-tip';
        warn.textContent = ' · ' + s('calNoPlan');
        legend.appendChild(warn);
      }
    }

    var grid = el('cal-grid');
    if (!grid) return;
    grid.textContent = '';
    var hol = holidaysOf(year);
    var lead = (new Date(year, month - 1, 1).getDay() + 6) % 7;
    var days = new Date(year, month, 0).getDate();
    var todayStr = todayKey();
    var total = Math.ceil((lead + days) / 7) * 7;

    for (var c = 0; c < total; c++) {
      var dayNo = c - lead + 1;
      if (dayNo < 1 || dayNo > days) {
        var voidCell = document.createElement('span');
        voidCell.className = 'cal-cell is-void';
        grid.appendChild(voidCell);
        continue;
      }

      var key = '' + year + pad2(month) + pad2(dayNo);
      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-cell';
      cell.setAttribute('data-key', key);

      var classExtra = '';
      var tip = '';
      var hit = hol[pad2(month) + pad2(dayNo)];
      if (key === todayStr) classExtra += ' is-today';
      if (hit) {
        tip = hit.n;
        if (hit.k === 'h') classExtra += ' is-holiday';
        else if (hit.k === 'w') classExtra += ' is-work';
        else classExtra += ' is-fest';
      }

      var rec = state.history[key];
      if (rec) {
        classExtra += ' is-check';
        tip = tip ? tip + ' · ' + s('calChecked') : s('calChecked');
      }
      if (classExtra) cell.className += classExtra;
      if (tip) cell.title = tip;

      var num = document.createElement('span');
      num.className = 'cal-num';
      num.textContent = '' + dayNo;
      var tag = document.createElement('span');
      tag.className = 'cal-tag';
      if (hit) {
        tag.textContent = hit.k === 'w'
          ? (state.lang === 'en' ? 'WK' : '班')
          : hit.n.slice(0, 2);
      }
      cell.appendChild(num);
      cell.appendChild(tag);
      if (rec) cell.addEventListener('click', onCalDay);
      grid.appendChild(cell);
    }
  }

  function onCalDay(ev) {
    var key = ev.currentTarget.getAttribute('data-key');
    if (!key) return;
    openCalDay(key);
  }

  function openCalDay(key) {
    var y = parseInt(key.slice(0, 4), 10);
    var m = parseInt(key.slice(4, 6), 10);
    var d = parseInt(key.slice(6, 8), 10);
    var wd = new Date(y, m - 1, d).getDay();
    var rec = state.history[key];

    var grid = el('cal-grid');
    var week = el('cal-week');
    var legend = el('cal-legend');
    var detail = el('cal-detail');
    if (grid) grid.hidden = true;
    if (week) week.hidden = true;
    if (legend) legend.hidden = true;
    if (detail) detail.hidden = false;
    var prev = el('cal-prev');
    var next = el('cal-next');
    var back = el('cal-back');
    if (prev) prev.hidden = true;
    if (next) next.hidden = true;
    if (back) back.hidden = false;

    state.calDate = key;
    var title = el('cal-detail-date');
    if (title) {
      title.textContent = state.lang === 'en'
        ? MONTH_EN[m - 1] + ' ' + d + ' · ' + WEEK_EN[(wd + 6) % 7]
        : m + ' 月 ' + d + ' 日 · 周' + WEEK_ZH[(wd + 6) % 7];
    }
    fillList('cal-done-list', rec ? [rec[0], rec[1], rec[2]] : [], s('calEmpty'));
    fillList('cal-task-list', rec ? [rec[3], rec[4], rec[5]] : [], s('calEmpty'));
  }

  function onCalPrev() {
    var curYear = new Date().getFullYear();
    if (state.calMonth <= 1) {
      if ((state.calYear || curYear) <= curYear) return;
      state.calYear = curYear;
      state.calMonth = 12;
    } else {
      state.calMonth -= 1;
    }
    showCalGrid();
    renderCalendar();
  }

  function onCalNext() {
    var curYear = new Date().getFullYear();
    if (state.calMonth >= 12) {
      if ((state.calYear || curYear) >= curYear + 1) return;
      state.calYear = curYear + 1;
      state.calMonth = 1;
    } else {
      state.calMonth += 1;
    }
    showCalGrid();
    renderCalendar();
  }

  function onCalBack() {
    state.calDate = '';
    showCalGrid();
    renderCalendar();
  }

  function onCalBackdrop(ev) {
    if (ev.target === el('cal-modal')) closeCal();
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape' && state.calOpen) closeCal();
  }

  /* ---------- ritual actions ---------- */

  /* 只读输入框里用户自己敲的字写进 state（空就是空，不拿浅色提示顶替） */
  function readDone() {
    for (var i = 0; i < THREE; i++) {
      var input = el('done-' + i);
      var val = input ? input.value : state.doneThings[i];
      state.doneThings[i] = String(val || '').replace(/\s+$/g, '').slice(0, MAX_TASK);
    }
  }

/* 盖章时才把空字段用浅色提示（昨天留的明日任务）补上 */
  function collectDone() {
    readDone();
    var prev = prevTasks();
    for (var i = 0; i < THREE; i++) {
      if (state.doneThings[i].replace(/\s+/g, '')) continue;
      var hint = typeof prev[i] === 'string' ? prev[i].replace(/\s+$/g, '').slice(0, MAX_TASK) : '';
      if (hint.replace(/\s+/g, '')) state.doneThings[i] = hint;
    }
  }

  function stamp() {
    if (state.step >= 1) return;
    collectDone();
    state.step = 1;
    state.stampAt = Date.now();
    state.doneAt = 0;
    state.remindDay = todayKey();
    syncToday();
    persist();
    setSpeech('speechStamp', false);
    beep('stamp');
    render();
    bubble(s('bubbleStampTitle'), s('bubbleStampSub'), 'violet', 5000);
  }

  function saveTasks() {
    if (state.step !== 1) return;
    var filled = 0;
    for (var i = 0; i < THREE; i++) {
      var input = el('task-' + i);
      var val = input ? input.value : '';
      val = val.replace(/\s+$/g, '').slice(0, MAX_TASK);
      state.tasks[i] = val;
      if (val) filled += 1;
    }
    renderTasks();
    if (!filled) {
      toast(s('toastNeedTask'));
      state.step = 1;
      render();
      return;
    }
    state.step = 2;
    syncToday();
    persist();
    setSpeech('speechTasks', false);
    beep('tasks');
    render();
  }

  function sleep() {
    if (state.step !== 2) return;
    state.step = 3;
    state.doneAt = Date.now();
    syncToday();
    persist();
    setSpeech('speechDone', false);
    beep('sleep');
    render();
    bubble(s('bubbleDoneTitle'), s('bubbleDoneSub'), 'lime', 9000, s('bubbleDoneAction'));
  }

  function undo() {
    state.step = 0;
    state.stampAt = 0;
    state.doneAt = 0;
    state.lastDock = '';
    delete state.history[todayKey()];
    persist();
    setSpeech('speechIdle', false);
    render();
    dismissBubble();
    renderDock(true);
    toast(s('toastCleared'));
  }

  /* ---------- scheduled checks ---------- */

  function checkDue(now) {
    if (state.doneAt || state.step >= 2) {
      if (state.step >= 2) setSpeech('speechTasks', false);
      return;
    }
    var target = targetMs(state.out, now);
    var over = now - target;
    if (over < 0 || over > OVERTIME_WINDOW) return;
    var day = todayKey();
    if (state.remindDay === day) return;
    state.remindDay = day;
    setSpeech('speechOver', true);
    bubble(s('bubbleDueTitle'), s('bubbleDueSub'), 'amber', 12000, s('bubbleDueAction'));
  }

  function checkMorning(now) {
    var start = targetMs(state.in, now);
    var past = now - start;
    if (past < 0 || past > MORNING_WINDOW) return;
    var day = todayKey();
    if (state.greetDay === day) return;
    state.greetDay = day;
    if (state.doneAt && todayKey(new Date(state.doneAt)) === day) return;

    var kept = [];
    for (var i = 0; i < THREE; i++) {
      if (typeof state.tasks[i] === 'string' && state.tasks[i].trim()) kept.push(state.tasks[i].trim());
    }
    var sub = kept.length ? kept.join(' · ') : s('bubbleMorningSubEmpty');
    setSpeech('speechMorning', false);
    bubble(s('bubbleMorningTitle'), sub, 'sky', 9000);
  }

  function tick() {
    var now = Date.now();
    // 跨过午夜：自动翻篇，今天的格子清空，昨天的「明日三件事」变成浅色提示
    var day = todayKey(new Date(now));
    if (state.ready && state.day && state.day !== day) {
      resetDay(day);
      persist();
      render();
      renderDock(true);
      if (state.step === 0) setSpeech('speechIdle', false);
    }
    renderClock();
    renderCountdown();
    renderDock(false);

    if (!state.doneAt) {
      var target = targetMs(state.out, now);
      var diff = target - now;
      if (diff > 0 && diff < 15 * 60 * 1000 && state.step === 0) setSpeech('speechNear', false);
      else if (state.step === 0 && diff >= 0) setSpeech('speechIdle', false);
    }

    checkDue(now);
    checkMorning(now);
  }

  function startTicker() {
    if (state.ticker) clearInterval(state.ticker);
    state.ticker = setInterval(tick, 1000);
  }

  /* ---------- events ---------- */

  function onChipClick(ev) {
    var chip = ev.currentTarget;
    var time = chip.getAttribute('data-time');
    var target = chip.getAttribute('data-target');
    if (!time) return;
    if (target === 'out') state.out = time;
    renderSettings();
    renderCountdown();
    state.lastDock = '';
    renderDock(true);
    if (!state.doneAt) setSpeech('speechIdle', false);
    persist();
  }

  function onTimeChange() {
    var out = el('in-out');
    var inn = el('in-in');
    if (out && minutesOf(out.value) !== null) state.out = stampTimeText(out.value);
    if (inn && minutesOf(inn.value) !== null) state.in = stampTimeText(inn.value);
    state.lastDock = '';
    renderSettings();
    renderCountdown();
    renderDock(true);
    persist();
  }

  function onTaskInput(ev) {
    var id = ev.currentTarget.id || '';
    var idx = parseInt(id.replace('task-', ''), 10);
    if (isNaN(idx)) return;
    state.tasks[idx] = ev.currentTarget.value.slice(0, MAX_TASK);
  }

  function onDoneInput(ev) {
    var id = ev.currentTarget.id || '';
    var idx = parseInt(id.replace('done-', ''), 10);
    if (isNaN(idx)) return;
    state.doneThings[idx] = ev.currentTarget.value.slice(0, MAX_TASK);
    renderDoneThings();
  }

  function onDoneCommit() {
    readDone();
    syncToday();
    persist();
  }

  function onBubbleToggle(ev) {
    state.bubbleOn = !!ev.currentTarget.checked;
    if (!state.bubbleOn) dismissBubble();
  }

  function onDockToggle(ev) {
    state.dockOn = !!ev.currentTarget.checked;
    state.lastDock = '';
    renderDock(true);
    toast(state.dockOn ? s('toastDockOn') : s('toastDockOff'));
  }

  function onSoundToggle(ev) {
    state.soundOn = !!ev.currentTarget.checked;
    if (state.soundOn) beep('stamp');
  }

  function bind() {
    var stampBtn = el('btn-stamp');
    if (stampBtn) stampBtn.addEventListener('click', stamp);
    var tasksBtn = el('btn-tasks');
    if (tasksBtn) tasksBtn.addEventListener('click', saveTasks);
    var sleepBtn = el('btn-sleep');
    if (sleepBtn) sleepBtn.addEventListener('click', sleep);
    var undoBtn = el('btn-undo');
    if (undoBtn) undoBtn.addEventListener('click', undo);

    for (var i = 0; i < THREE; i++) {
      var input = el('task-' + i);
      if (input) input.addEventListener('input', onTaskInput);
      var dinput = el('done-' + i);
      if (dinput) {
        dinput.addEventListener('input', onDoneInput);
        dinput.addEventListener('change', onDoneCommit);
      }
    }

    var out = el('in-out');
    if (out) out.addEventListener('change', onTimeChange);
    var inn = el('in-in');
    if (inn) inn.addEventListener('change', onTimeChange);

    var chips = document.querySelectorAll('.chip');
    for (var c = 0; c < chips.length; c++) {
      chips[c].addEventListener('click', onChipClick);
    }

    var b1 = el('chk-bubble');
    if (b1) b1.addEventListener('change', onBubbleToggle);
    var b2 = el('chk-dock');
    if (b2) b2.addEventListener('change', onDockToggle);
    var b3 = el('chk-sound');
    if (b3) b3.addEventListener('change', onSoundToggle);

    var calIcon = el('svg-cal');
    if (calIcon) calIcon.addEventListener('click', openCal);
    var calCloseBtn = el('cal-close');
    if (calCloseBtn) calCloseBtn.addEventListener('click', closeCal);
    var calPrevBtn = el('cal-prev');
    if (calPrevBtn) calPrevBtn.addEventListener('click', onCalPrev);
    var calNextBtn = el('cal-next');
    if (calNextBtn) calNextBtn.addEventListener('click', onCalNext);
    var calBackBtn = el('cal-back');
    if (calBackBtn) calBackBtn.addEventListener('click', onCalBack);
    var calModal = el('cal-modal');
    if (calModal) calModal.addEventListener('click', onCalBackdrop);
    document.addEventListener('keydown', onKeyDown);
  }

  /* ---------- boot ---------- */

  async function hydrate() {
    var api = window.KuroSkill;

    try {
      if (api && typeof api.ready === 'function') {
        var info = await api.ready();
        if (info && typeof info.locale === 'string') setLang(info.locale);
      }
    } catch (e) {}

    try {
      if (api && api.storage && typeof api.storage.get === 'function') {
        var saved = await api.storage.get(STORE_KEY);
        applyStored(saved);
      }
    } catch (e) {}

    state.ready = true;
    state.day = todayKey();
    syncToday();
    persist();
    applyText();
    render();
    if (state.step === 0) setSpeech('speechIdle', false);
    else setSpeech(state.speech, state.hot);
    startTicker();
  }

  function init() {
    bind();
    applyText();
    render();
    hydrate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
