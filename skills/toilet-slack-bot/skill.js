/*
 * 摸鱼bot · 带薪马桶 (KCS-TOILET-SLACK)
 * MIT License · 100% 本地离线运行，零网络请求。
 * 只保存「次数 / 日期 / 单次分钟数 / 提醒开关 / 音效开关」，不读取任何键鼠内容。
 * 冲水音效由 Web Audio 实时合成（滤波噪声 + 气泡下滑音），不加载任何外部音频文件。
 */
(function () {
  'use strict';

  var STORE_KEY = 'toilet';
  var KEEP_DAYS = 40;
  var MIN_LIMIT = 60;
  var CARD_W = 1080;
  var CARD_H = 1440;

  var TEXT = {
    zh: {
      title: '摸鱼bot',
      sub: '冲一次水，记一次带薪拉屎',
      subCat: '{name} 已经蹲好了，冲水就开始计时',
      today: '今日带薪次数',
      mins: '今日带薪时长',
      streak: '连续打卡',
      week: '近 7 天',
      weekTotal: '本周 {n} 次',
      flush: '冲一次水 +1',
      save: '保存分享图',
      copy: '复制到剪贴板',
      minPre: '单次按',
      minPost: '分钟计',
      remind: '冲水后让猫喊一句',
      sound: '冲水音效',
      total: '累计 {n} 次 · 单次按 {m} 分钟估算',
      note: '100% 本地离线 · 只记次数和日期 · 不读取任何键鼠内容 · 零网络请求',
      saved: '分享图已保存',
      copied: '分享图已复制，去粘贴吧',
      fail: '图片生成失败，请重试',
      tagOn: '带薪中',
      tagOff: '已收工',
      minutes: '{n} 分',
      hours: '{h} 小时 {m} 分',
      cardTitle: '带薪拉屎战报',
      cardToday: '今日冲水',
      cardWeek: '本周',
      cardAll: '累计',
      cardStreak: '连续天数',
      quips: [
        '水一冲，带薪又到手',
        '这一趟，算老板请的',
        '猫替你守着门，放心摸',
        '冲得干脆，摸得坦荡',
        '今日第 {n} 次，节奏很稳'
      ],
      cardQuip: '厕所是办公室里唯一带薪的私人空间',
      cardFoot: 'KuroCat Skills · MIT · 100% 本地离线',
      cardBy: '投稿 by 不喝百事',
      moods: [
        { e: '😌', t: '开心' },
        { e: '😣', t: '用力…' },
        { e: '😆', t: '拉爽了' },
        { e: '😖', t: '便秘…' },
        { e: '😏', t: '摸鱼中' },
        { e: '🥲', t: '没货了' },
        { e: '💤', t: '放空中' }
      ]
    },
    en: {
      title: 'Slack Bot',
      sub: 'One flush, one paid break',
      subCat: '{name} is already seated — flushing starts the clock',
      today: 'Paid breaks today',
      mins: 'Paid minutes today',
      streak: 'Day streak',
      week: 'Last 7 days',
      weekTotal: '{n} this week',
      flush: 'Flush +1',
      save: 'Save card',
      copy: 'Copy to clipboard',
      minPre: 'Count each trip as',
      minPost: 'min',
      remind: 'Let the cat comment after flushing',
      sound: 'Flush sound',
      total: '{n} total · {m} min per trip',
      note: '100% local and offline · counts and dates only · never reads keystrokes · zero network',
      saved: 'Card saved',
      copied: 'Card copied, go paste it',
      fail: 'Could not render the card',
      tagOn: 'On the clock',
      tagOff: 'Clocked out',
      minutes: '{n} min',
      hours: '{h} h {m} min',
      cardTitle: 'Paid Potty Report',
      cardToday: 'Flushes today',
      cardWeek: 'This week',
      cardAll: 'All time',
      cardStreak: 'Day streak',
      quips: [
        'Flush once, get paid twice',
        'This one is on the boss',
        'The cat guards the door, slack away',
        'Flush clean, slack proud',
        'Trip #{n} today, steady pace'
      ],
      cardQuip: 'The bathroom is the only paid private office',
      cardFoot: 'KuroCat Skills · MIT · 100% offline',
      cardBy: 'by 不喝百事',
      moods: [
        { e: '😌', t: 'Happy' },
        { e: '😣', t: 'Pushing…' },
        { e: '😆', t: 'So good' },
        { e: '😖', t: 'Stuck…' },
        { e: '😏', t: 'Slacking' },
        { e: '🥲', t: 'Out of luck' },
        { e: '💤', t: 'Zoning out' }
      ]
    }
  };

  var state = {
    days: {},
    total: 0,
    minutes: 8,
    remind: false,
    sound: true,
    lang: 'zh',
    catName: '',
    snap: null,
    demo: false,
    flushTimer: null,
    bubbleTimer: null,
    toastTimer: null,
    mood: 0,
    moodTimer: null,
    bars: []
  };

  function $(id) {
    return document.getElementById(id);
  }

  function d() {
    return TEXT[state.lang] || TEXT.zh;
  }

  function fill(str, map) {
    var out = String(str);
    Object.keys(map).forEach(function (k) {
      out = out.split('{' + k + '}').join(String(map[k]));
    });
    return out;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function isoOf(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function todayIso() {
    return isoOf(new Date());
  }

  function shiftIso(iso, delta) {
    var p = String(iso).split('-');
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + delta);
    return isoOf(dt);
  }

  function countOf(iso) {
    var v = state.days[iso];
    return typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0;
  }

  function minutesText(totalMinutes) {
    var t = d();
    var m = Math.max(0, Math.round(totalMinutes));
    if (m < 60) return fill(t.minutes, { n: m });
    var h = Math.floor(m / 60);
    return fill(t.hours, { h: h, m: m % 60 });
  }

  function withComma(n) {
    return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2400);
  }

  function showBubble(text) {
    var el = $('bubble');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    if (state.bubbleTimer) clearTimeout(state.bubbleTimer);
    state.bubbleTimer = setTimeout(function () {
      el.hidden = true;
    }, 2600);
  }

  function quip(index) {
    var list = d().quips;
    return fill(list[index % list.length], { n: index });
  }

  function prune() {
    var keys = Object.keys(state.days);
    if (keys.length <= KEEP_DAYS) return;
    keys.sort();
    while (keys.length > KEEP_DAYS) {
      var oldest = keys.shift();
      delete state.days[oldest];
    }
  }

  function persist() {
    if (!window.KuroSkill || !window.KuroSkill.storage) return;
    window.KuroSkill.storage
      .set(STORE_KEY, {
        days: state.days,
        total: state.total,
        minutes: state.minutes,
        remind: state.remind,
        sound: state.sound
      })
      .catch(function () {});
  }

  function applySaved(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.days && typeof saved.days === 'object') {
      var clean = {};
      Object.keys(saved.days).forEach(function (k) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
        var v = saved.days[k];
        if (typeof v === 'number' && isFinite(v) && v > 0) clean[k] = Math.min(200, Math.floor(v));
      });
      state.days = clean;
    }
    if (typeof saved.total === 'number' && isFinite(saved.total) && saved.total >= 0) {
      state.total = Math.floor(saved.total);
    }
    if (typeof saved.minutes === 'number' && isFinite(saved.minutes)) {
      state.minutes = Math.min(MIN_LIMIT, Math.max(1, Math.round(saved.minutes)));
    }
    if (typeof saved.remind === 'boolean') state.remind = saved.remind;
    if (typeof saved.sound === 'boolean') state.sound = saved.sound;
  }

  function renderTexts() {
    var t = d();
    var title = $('title');
    if (title) title.textContent = t.title;

    var sub = $('sub');
    if (sub) sub.textContent = state.catName ? fill(t.subCat, { name: state.catName }) : t.sub;

    var tag = $('seat-tag');
    if (tag) tag.textContent = countOf(todayIso()) > 0 ? t.tagOn : t.tagOff;

    var lblToday = $('lbl-today');
    if (lblToday) lblToday.textContent = t.today;
    var lblMins = $('lbl-mins');
    if (lblMins) lblMins.textContent = t.mins;
    var lblStreak = $('lbl-streak');
    if (lblStreak) lblStreak.textContent = t.streak;
    var lblWeek = $('lbl-week');
    if (lblWeek) lblWeek.textContent = t.week;
    var lblFlush = $('lbl-flush');
    if (lblFlush) lblFlush.textContent = t.flush;
    var btnSave = $('btn-save');
    if (btnSave) btnSave.textContent = t.save;
    var btnCopy = $('btn-copy');
    if (btnCopy) btnCopy.textContent = t.copy;
    var minPre = $('lbl-min');
    if (minPre) minPre.textContent = t.minPre;
    var minPost = $('lbl-min-2');
    if (minPost) minPost.textContent = t.minPost;
    var lblRemind = $('lbl-remind');
    if (lblRemind) lblRemind.textContent = t.remind;
    var lblSound = $('lbl-sound');
    if (lblSound) lblSound.textContent = t.sound;
    var note = $('note');
    if (note) note.textContent = t.note;

    setMood(state.mood);
  }

  // 手机屏上方的小状态牌：开心 / 用力 / 拉爽了 / 便秘… 随机换，纯本地文案
  function setMood(idx) {
    var list = d().moods || [];
    if (!list.length) return;
    var box = $('mood');
    var em = $('mood-emoji');
    var tx = $('mood-text');
    if (!box || !em || !tx) return;
    state.mood = ((idx | 0) + list.length) % list.length;
    var item = list[state.mood];
    em.textContent = item.e;
    tx.textContent = item.t;
    box.hidden = false;
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
  }

  function rollMood(bias) {
    var list = d().moods || [];
    if (!list.length) return;
    var next = typeof bias === 'number' ? bias : Math.floor(Math.random() * list.length);
    if (next === state.mood && list.length > 1) next = (next + 1) % list.length;
    setMood(next);
  }

  function startMoodLoop() {
    if (state.moodTimer) clearInterval(state.moodTimer);
    rollMood();
    state.moodTimer = setInterval(function () {
      if (document.hidden) return;
      rollMood();
    }, 7000);
  }

  function streakDays() {
    var iso = todayIso();
    var n = 0;
    if (countOf(iso) === 0) iso = shiftIso(iso, -1);
    while (n < 400 && countOf(iso) > 0) {
      n += 1;
      iso = shiftIso(iso, -1);
    }
    return n;
  }

  function weekTotal() {
    var sum = 0;
    for (var i = 0; i < 7; i += 1) sum += countOf(shiftIso(todayIso(), -i));
    return sum;
  }

  function buildBars() {
    var wrap = $('week');
    if (!wrap) return;
    wrap.innerHTML = '';
    state.bars = [];
    for (var i = 6; i >= 0; i -= 1) {
      var iso = shiftIso(todayIso(), -i);
      var bar = document.createElement('div');
      bar.className = 'bar';
      var fillEl = document.createElement('i');
      var label = document.createElement('em');
      label.textContent = String(Number(iso.slice(8, 10)));
      bar.appendChild(fillEl);
      bar.appendChild(label);
      if (i === 0) bar.className = 'bar is-today';
      wrap.appendChild(bar);
      state.bars.push({ iso: iso, el: fillEl, box: bar });
    }
  }

  function renderBars() {
    var max = 1;
    state.bars.forEach(function (item) {
      max = Math.max(max, countOf(item.iso));
    });
    state.bars.forEach(function (item) {
      var n = countOf(item.iso);
      item.el.style.height = Math.max(4, Math.round((n / max) * 100)) + '%';
      item.box.className = 'bar' + (item.iso === todayIso() ? ' is-today' : '') + (n === 0 ? ' is-zero' : '');
    });
  }

  function renderCat() {
    var img = $('cat-snap');
    var fb = $('cat-fallback');
    var seat = $('cat-seat');
    if (img && state.snap) {
      if (img.getAttribute('src') !== state.snap) img.setAttribute('src', state.snap);
      img.hidden = false;
      if (fb) fb.hidden = true;
      if (seat) seat.classList.remove('is-fallback');
    } else {
      if (img) img.hidden = true;
      if (fb) fb.hidden = false;
      if (seat) seat.classList.add('is-fallback');
    }
  }

  function render() {
    var t = d();
    var today = countOf(todayIso());
    var countEl = $('today-count');
    if (countEl) countEl.textContent = String(today);
    var minsEl = $('today-mins');
    if (minsEl) minsEl.textContent = minutesText(today * state.minutes);
    var streakEl = $('streak');
    if (streakEl) streakEl.textContent = streakDays() + (state.lang === 'zh' ? ' 天' : ' d');
    var weekEl = $('week-total');
    if (weekEl) weekEl.textContent = fill(t.weekTotal, { n: weekTotal() });
    var totalEl = $('total-line');
    if (totalEl) totalEl.textContent = fill(t.total, { n: withComma(state.total), m: state.minutes });

    renderTexts();
    renderBars();
    renderCat();
  }

  var audioCtx = null;

  function audio() {
    if (!state.sound) return null;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') audioCtx.resume();
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function noiseBuffer(ctx, seconds) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i += 1) {
      var fade = 1 - i / len;
      data[i] = (Math.random() * 2 - 1) * fade * fade;
    }
    return buf;
  }

  // 冲水音效：按键咔哒 + 带通噪声下扫的水流 + 3 声气泡咕噜，全部实时合成，零音频文件
  function flushSound() {
    try {
      flushSoundCore();
    } catch (e) {}
  }

  function flushSoundCore() {
    var ctx = audio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);

    var click = ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(240, now);
    var cg = ctx.createGain();
    cg.gain.setValueAtTime(0.14, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    click.connect(cg);
    cg.connect(master);
    click.start(now);
    click.stop(now + 0.07);

    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 1.4);
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(1500, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 1.25);
    var wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, now);
    wg.gain.exponentialRampToValueAtTime(0.5, now + 0.06);
    wg.gain.exponentialRampToValueAtTime(0.22, now + 0.6);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    src.connect(bp);
    bp.connect(wg);
    wg.connect(master);
    src.start(now);
    src.stop(now + 1.4);

    [0.33, 0.54, 0.76].forEach(function (offset, i) {
      var start = now + offset;
      var base = 520 - i * 90;
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, start);
      osc.frequency.exponentialRampToValueAtTime(base * 0.45, start + 0.17);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
      osc.connect(g);
      g.connect(master);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  function playFlush() {
    var scene = $('scene');
    var plus = $('plus');
    if (scene) {
      scene.classList.remove('is-flushing');
      void scene.offsetWidth;
      scene.classList.add('is-flushing');
      if (state.flushTimer) clearTimeout(state.flushTimer);
      state.flushTimer = setTimeout(function () {
        scene.classList.remove('is-flushing');
      }, 1000);
    }
    if (plus) {
      plus.hidden = true;
      void plus.offsetWidth;
      plus.hidden = false;
      setTimeout(function () {
        plus.hidden = true;
      }, 950);
    }
  }

  function remind(text) {
    if (!window.KuroSkill || !window.KuroSkill.pet || typeof window.KuroSkill.pet.remind !== 'function') return;
    try {
      window.KuroSkill.pet.remind(text).catch(function () {});
    } catch (e) {}
  }

  function flushOnce() {
    var iso = todayIso();
    var n = countOf(iso) + 1;
    state.days[iso] = n;
    state.total += 1;
    prune();
    persist();
    playFlush();
    flushSound();
    render();
    var line = quip(n);
    showBubble(line);
    rollMood();
    if (state.remind) remind(line);
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.arcTo(x + w, y, x + w, y + radius, radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
    ctx.lineTo(x + radius, y + h);
    ctx.arcTo(x, y + h, x, y + h - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
  }

  function text(ctx, str, x, y, size, weight, color, align) {
    ctx.font = weight + ' ' + size + 'px "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) {
        resolve(null);
        return;
      }
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        resolve(null);
      };
      img.src = src;
    });
  }

  function drawToilet(ctx, ox, oy, s) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';

    ctx.fillStyle = 'rgba(58,72,110,0.10)';
    ctx.beginPath();
    ctx.ellipse(160, 258, 98, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fbfe';
    ctx.strokeStyle = '#c7d4e8';
    ctx.lineWidth = 2;
    roundRect(ctx, 86, 12, 128, 16, 8);
    ctx.fill();
    ctx.stroke();

    var tank = ctx.createLinearGradient(94, 24, 206, 104);
    tank.addColorStop(0, '#fbfdff');
    tank.addColorStop(0.55, '#f1f5fc');
    tank.addColorStop(1, '#e2eaf7');
    ctx.fillStyle = tank;
    roundRect(ctx, 94, 24, 112, 80, 10);
    ctx.fill();
    ctx.strokeStyle = '#c7d4e8';
    ctx.stroke();

    ctx.fillStyle = 'rgba(120,148,198,0.08)';
    ctx.fillRect(95, 28, 110, 7);

    ctx.fillStyle = 'rgba(120,148,198,0.10)';
    roundRect(ctx, 246, 70, 48, 64, 14);
    ctx.fill();
    ctx.fillStyle = '#f9fbff';
    roundRect(ctx, 243, 67, 48, 64, 14);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#e6ecf7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(267, 92, 16, 0, Math.PI * 2);
    ctx.stroke();

    var chrome = ctx.createRadialGradient(263, 88, 1, 267, 92, 12);
    chrome.addColorStop(0, '#ffffff');
    chrome.addColorStop(0.45, '#c9d2e4');
    chrome.addColorStop(1, '#8e9ab5');
    ctx.fillStyle = chrome;
    ctx.beginPath();
    ctx.arc(267, 92, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a9b3ca';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    text(ctx, 'PUSH', 267, 121, 8, '400', '#9aa5bb', 'center');

    ctx.fillStyle = '#fdfdff';
    ctx.strokeStyle = '#c7d6ec';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 150);
    ctx.bezierCurveTo(80, 178, 88, 204, 100, 218);
    ctx.quadraticCurveTo(110, 226, 126, 226);
    ctx.lineTo(194, 226);
    ctx.quadraticCurveTo(210, 226, 220, 218);
    ctx.bezierCurveTo(232, 204, 240, 178, 240, 150);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(196,212,236,0.28)';
    ctx.beginPath();
    ctx.moveTo(86, 158);
    ctx.bezierCurveTo(86, 182, 93, 202, 103, 214);
    ctx.lineTo(109, 214);
    ctx.bezierCurveTo(99, 200, 93, 180, 93, 158);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f6f9ff';
    roundRect(ctx, 116, 222, 88, 16, 8);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(160, 160);
    ctx.scale(1, 14 / 76);
    var shade = ctx.createRadialGradient(0, 0, 12, 0, 0, 76);
    shade.addColorStop(0, 'rgba(88,110,152,0.22)');
    shade.addColorStop(1, 'rgba(88,110,152,0)');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(160, 146, 88, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e9f2fc';
    ctx.strokeStyle = '#eef3fa';
    ctx.beginPath();
    ctx.ellipse(160, 149, 70, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    var water = ctx.createLinearGradient(104, 138, 216, 164);
    water.addColorStop(0, '#d8ecfb');
    water.addColorStop(1, '#b9dcf5');
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.ellipse(160, 150, 53, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(133, 152);
    ctx.quadraticCurveTo(146, 145, 159, 150);
    ctx.quadraticCurveTo(171, 155, 182, 151);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(160, 152, 88, 26, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.restore();
  }

  function drawCat(ctx, img, seatX, seatY, maxW, maxH) {
    if (img && img.width > 0 && img.height > 0) {
      var scale = Math.min(maxW / img.width, maxH / img.height);
      var w = img.width * scale;
      var h = img.height * scale;
      ctx.save();
      ctx.shadowColor = 'rgba(44,64,106,0.18)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(img, seatX - w / 2, seatY - h, w, h);
      ctx.restore();
      return { w: w, h: h };
    }
    var bw = maxW * 0.72;
    var bh = maxH * 0.82;
    ctx.save();
    ctx.fillStyle = '#2f3346';
    ctx.beginPath();
    ctx.moveTo(seatX - bw * 0.46, seatY - bh * 0.62);
    ctx.lineTo(seatX - bw * 0.52, seatY - bh);
    ctx.lineTo(seatX - bw * 0.18, seatY - bh * 0.8);
    ctx.lineTo(seatX + bw * 0.18, seatY - bh * 0.8);
    ctx.lineTo(seatX + bw * 0.52, seatY - bh);
    ctx.lineTo(seatX + bw * 0.46, seatY - bh * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(seatX, seatY - bh * 0.42, bw * 0.46, bh * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.ellipse(seatX - bw * 0.17, seatY - bh * 0.52, bw * 0.07, bh * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(seatX + bw * 0.17, seatY - bh * 0.52, bw * 0.07, bh * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return { w: bw, h: bh };
  }

  function drawPhone(ctx, cx, cy, w, h) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#2a3042';
    roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.18);
    ctx.fill();
    ctx.fillStyle = '#cfe6ff';
    roundRect(ctx, -w / 2 + 4, -h / 2 + 5, w - 8, h - 12, w * 0.1);
    ctx.fill();
    ctx.fillStyle = 'rgba(96,132,190,0.55)';
    roundRect(ctx, -w / 2 + 9, -h / 2 + 14, w - 18, 4, 2);
    ctx.fill();
    roundRect(ctx, -w / 2 + 9, -h / 2 + 23, (w - 18) * 0.68, 4, 2);
    ctx.fill();
    roundRect(ctx, -w / 2 + 9, -h / 2 + 32, (w - 18) * 0.46, 4, 2);
    ctx.fill();
    ctx.restore();
  }

  async function buildCard() {
    var t = d();
    var canvas = document.createElement('canvas');
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    var ctx = canvas.getContext('2d');

    var bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    bg.addColorStop(0, '#f8fbff');
    bg.addColorStop(0.52, '#eef4fd');
    bg.addColorStop(1, '#e3ebf8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    ctx.fillStyle = 'rgba(160,196,240,0.22)';
    ctx.beginPath();
    ctx.arc(120, 150, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(980, 1260, 240, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.shadowColor = 'rgba(64,82,130,0.16)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 64, 64, 952, 1312, 46);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(86,112,168,0.16)';
    ctx.lineWidth = 2;
    roundRect(ctx, 64, 64, 952, 1312, 46);
    ctx.stroke();

    ctx.fillStyle = '#eef3fc';
    roundRect(ctx, 112, 118, 258, 42, 21);
    ctx.fill();
    text(ctx, 'KCS-TOILET-SLACK', 130, 147, 18, '600', '#4b6ba8');

    text(ctx, t.cardTitle, 112, 246, 52, '700', '#1d2438');

    var iso = todayIso();
    var who = state.catName ? state.catName + ' · ' + iso : iso;
    text(ctx, who, 112, 296, 23, '400', '#7c869e');

    ctx.fillStyle = '#f2f7ff';
    roundRect(ctx, 446, 232, 528, 508, 44);
    ctx.fill();
    ctx.strokeStyle = 'rgba(86,112,168,0.10)';
    ctx.lineWidth = 2;
    roundRect(ctx, 446, 232, 528, 508, 44);
    ctx.stroke();

    var halo = ctx.createRadialGradient(702, 470, 30, 702, 470, 330);
    halo.addColorStop(0, 'rgba(198,222,250,0.5)');
    halo.addColorStop(0.6, 'rgba(214,232,252,0.22)');
    halo.addColorStop(1, 'rgba(214,232,252,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(400, 220, 620, 560);

    drawToilet(ctx, 470, 296, 1.45);

    var today = countOf(iso);
    text(ctx, String(today), 118, 596, 190, '700', '#35528c');
    text(ctx, t.cardToday, 122, 648, 23, '400', '#7c869e');

    var img = await loadImage(state.snap);
    var seatX = 470 + 160 * 1.45;
    var seatY = 296 + 147 * 1.45;
    var catBox = drawCat(ctx, img, seatX, seatY, 232, 232);
    drawPhone(ctx, seatX + catBox.w * 0.04, seatY - catBox.h * 0.26, 40, 60);

    ctx.strokeStyle = 'rgba(86,112,168,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(112, 748);
    ctx.lineTo(968, 748);
    ctx.stroke();

    text(ctx, t.cardQuip, 112, 800, 24, '400', '#5a6785');

    var cells = [
      { label: t.cardWeek, value: String(weekTotal()) },
      { label: t.cardAll, value: withComma(state.total) },
      { label: t.cardStreak, value: String(streakDays()) }
    ];
    cells.forEach(function (cell, i) {
      var cx = 112 + i * 292;
      ctx.fillStyle = '#f5f8fd';
      roundRect(ctx, cx, 838, 264, 132, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(86,112,168,0.14)';
      ctx.lineWidth = 2;
      roundRect(ctx, cx, 838, 264, 132, 26);
      ctx.stroke();
      text(ctx, cell.value, cx + 26, 918, 52, '700', '#33406a');
      text(ctx, cell.label, cx + 26, 946, 20, '400', '#7c869e');
    });

    text(ctx, t.week, 112, 1022, 22, '500', '#5a6785');

    var max = 1;
    for (var k = 0; k < 7; k += 1) max = Math.max(max, countOf(shiftIso(iso, -k)));
    var baseY = 1250;
    var barW = 96;
    var gap = 28;
    for (var j = 0; j < 7; j += 1) {
      var dayIso = shiftIso(iso, -(6 - j));
      var val = countOf(dayIso);
      var bx = 112 + j * (barW + gap);
      var bh = Math.max(8, Math.round((val / max) * 150));
      var grad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
      if (val === 0) {
        grad.addColorStop(0, 'rgba(120,148,198,0.22)');
        grad.addColorStop(1, 'rgba(120,148,198,0.22)');
      } else if (dayIso === iso) {
        grad.addColorStop(0, '#62cbb2');
        grad.addColorStop(1, '#35a08b');
      } else {
        grad.addColorStop(0, '#9dc0f0');
        grad.addColorStop(1, '#6f9ee0');
      }
      ctx.fillStyle = grad;
      roundRect(ctx, bx, baseY - bh, barW, bh, 14);
      ctx.fill();
      text(ctx, String(Number(dayIso.slice(8, 10))), bx + barW / 2, 1290, 18, '400', '#8c96ad', 'center');
      if (val > 0) {
        text(ctx, String(val), bx + barW / 2, baseY - bh - 12, 18, '600', '#5a6785', 'center');
      }
    }

    ctx.strokeStyle = 'rgba(86,112,168,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(112, 1318);
    ctx.lineTo(968, 1318);
    ctx.stroke();

    text(ctx, t.cardFoot, 112, 1352, 18, '400', '#98a2b8');
    text(ctx, t.cardBy, 968, 1352, 18, '400', '#98a2b8', 'right');

    return canvas.toDataURL('image/png');
  }

  async function onSave() {
    var t = d();
    try {
      var dataUrl = await buildCard();
      if (window.KuroSkill && window.KuroSkill.image && typeof window.KuroSkill.image.savePng === 'function') {
        await window.KuroSkill.image.savePng(dataUrl, 'kurocat-toilet-' + todayIso() + '.png');
        toast(t.saved);
      } else {
        toast(t.fail);
      }
    } catch (e) {
      toast(t.fail);
    }
  }

  async function onCopy() {
    var t = d();
    try {
      var dataUrl = await buildCard();
      if (window.KuroSkill && window.KuroSkill.image && typeof window.KuroSkill.image.copyPng === 'function') {
        await window.KuroSkill.image.copyPng(dataUrl);
        toast(t.copied);
      } else {
        toast(t.fail);
      }
    } catch (e) {
      toast(t.fail);
    }
  }

  function onMinutes() {
    var el = $('inp-min');
    if (!el) return;
    var v = parseInt(String(el.value), 10);
    if (isNaN(v) || v < 1) v = 1;
    if (v > MIN_LIMIT) v = MIN_LIMIT;
    state.minutes = v;
    if (String(v) !== el.value) el.value = String(v);
    persist();
    render();
  }

  function onRemind() {
    var el = $('tgl-remind');
    if (!el) return;
    state.remind = !!el.checked;
    persist();
  }

  function onSound() {
    var el = $('tgl-sound');
    if (!el) return;
    state.sound = !!el.checked;
    persist();
    if (state.sound) flushSound();
  }

  function bind() {
    var flushBtn = $('flush');
    if (flushBtn) {
      flushBtn.addEventListener('click', flushOnce);
      flushBtn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
          ev.preventDefault();
          flushOnce();
        }
      });
    }
    var bigBtn = $('btn-flush');
    if (bigBtn) bigBtn.addEventListener('click', flushOnce);
    var saveBtn = $('btn-save');
    if (saveBtn) saveBtn.addEventListener('click', onSave);
    var copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', onCopy);
    var minInput = $('inp-min');
    if (minInput) {
      minInput.addEventListener('change', onMinutes);
      minInput.addEventListener('input', onMinutes);
    }
    var remindInput = $('tgl-remind');
    if (remindInput) {
      remindInput.addEventListener('change', onRemind);
    }
    var soundInput = $('tgl-sound');
    if (soundInput) {
      soundInput.addEventListener('change', onSound);
    }
  }

  function demoSeed() {
    var today = todayIso();
    state.demo = true;
    state.days[shiftIso(today, -6)] = 2;
    state.days[shiftIso(today, -5)] = 1;
    state.days[shiftIso(today, -4)] = 3;
    state.days[shiftIso(today, -2)] = 2;
    state.days[shiftIso(today, -1)] = 4;
    state.days[today] = 3;
    state.total = 27;
  }

  async function refreshSnapshot() {
    var api = window.KuroSkill;
    if (!api || !api.pet || typeof api.pet.captureSnapshot !== 'function') return;
    try {
      var snap = await api.pet.captureSnapshot({ pose: 'current', width: 640, height: 640 });
      if (snap && snap.dataUrl) {
        state.snap = snap.dataUrl;
        renderCat();
      }
    } catch (e) {}
  }

  async function init() {
    bind();
    buildBars();
    render();

    var api = window.KuroSkill;
    if (!api) {
      demoSeed();
      var minInput = $('inp-min');
      if (minInput) minInput.value = String(state.minutes);
      render();
      startMoodLoop();
      return;
    }

    try {
      if (typeof api.ready === 'function') {
        var info = await api.ready();
        if (info && typeof info.locale === 'string') {
          state.lang = info.locale.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
        }
        if (info && info.petMeta && info.petMeta.catName) state.catName = String(info.petMeta.catName);
      }
    } catch (e) {}

    try {
      if (api.storage) {
        var saved = await api.storage.get(STORE_KEY);
        applySaved(saved);
      }
    } catch (e) {}

    try {
      if (api.pet && typeof api.pet.getMeta === 'function') {
        var meta = await api.pet.getMeta();
        if (meta) {
          if (meta.catName) state.catName = String(meta.catName);
          if (typeof meta.locale === 'string') {
            state.lang = meta.locale.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
          }
        }
      }
    } catch (e) {}

    var minEl = $('inp-min');
    if (minEl) minEl.value = String(state.minutes);
    var remindEl = $('tgl-remind');
    if (remindEl) remindEl.checked = state.remind;
    var soundEl = $('tgl-sound');
    if (soundEl) soundEl.checked = state.sound;

    await refreshSnapshot();

    if (api.on) {
      try {
        api.on('pet-changed', function () {
          refreshSnapshot();
        });
      } catch (e) {}
    }

    render();
    startMoodLoop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();