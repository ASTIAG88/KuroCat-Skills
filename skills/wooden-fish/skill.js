(function () {
  'use strict';

  var STORAGE_KEY = 'wooden-fish-state-v1';
  var $ = function (id) { return document.getElementById(id); };

  var DICT = {
    zh: {
      title: '小猫敲木鱼',
      sub: '功德 +1 · 心静自然凉',
      catTip: '小猫陪你一起攒功德',
      meritLabel: '今日功德',
      tap: '敲一下 · 功德 +1',
      quote: [
        '一声木鱼一声禅，敲走烦恼敲走烦。',
        '敲一下，烦心事少一件。',
        '木鱼声声，功德累加，心也慢慢静下来。',
        '猫咪看着你敲，功德double。',
        '打字也是修行，敲键即是敲鱼。',
        '不急不躁，今日功德稳步上涨。'
      ],
      settings: '⚙️ 敲击设置',
      expand: '展开 ▾',
      collapse: '收起 ▴',
      auto: '自动敲木鱼（按击键折算）',
      ratio: '每多少键 +1 功德',
      note: '仅读取小时聚合次数，不记录你按了什么键。',
      keysLabel: '今日击键',
      autoMeritLabel: '自动功德',
      copy: '复制功德图',
      save: '保存 PNG',
      reset: '重置今日',
      privacy: '🔒 零外网 · 不记录按键 · MIT',
      live: '🐾 桌猫联动',
      resetConfirm: '确定重置今日功德？（累计功德保留）',
      toastSaved: '已保存到本地',
      toastCopied: '功德图已复制到剪贴板',
      toastDemo: '当前为演示预览，安装到 KuroCat 后可用导出',
      toastReset: '今日功德已重置',
      toastCat: '已重新抓拍当前猫咪',
      chipTotal: '累计',
      chipCombo: '连击',
      chipAutoOn: '自动 开',
      chipAutoOff: '自动 关',
      autoOn: '自动敲木鱼已开启，每 {n} 键 +1 功德',
      autoOff: '自动敲木鱼已关闭',
      posterWho: '与',
      posterMerit: '今日功德',
      posterKeys: '今日击键',
      posterQuote: '木鱼声声 · 心静自然凉',
      posterBrand: 'KuroCat · 小猫敲木鱼',
      posterAuto: '自动折算已开启'
    },
    en: {
      title: 'Cat & Wooden Fish',
      sub: '+1 merit per tap · keep calm',
      catTip: 'Your cat counts merit with you',
      meritLabel: "Today's merit",
      tap: 'Tap · merit +1',
      quote: [
        'One tap, one breath, one less worry.',
        'Tap the fish, let the noise go.',
        'Merit adds up, and so does calm.',
        'Your cat is watching. Double merit.',
        'Typing is practice, too.',
        'Steady merit, steady mind.'
      ],
      settings: '⚙️ Tap settings',
      expand: 'Open ▾',
      collapse: 'Close ▴',
      auto: 'Auto tap (from keystrokes)',
      ratio: 'Keys per +1 merit',
      note: 'Only hourly totals are read. Key contents are never recorded.',
      keysLabel: 'Keys today',
      autoMeritLabel: 'Auto merit',
      copy: 'Copy merit card',
      save: 'Save PNG',
      reset: 'Reset today',
      privacy: '🔒 Offline · no key logs · MIT',
      live: '🐾 Cat linked',
      resetConfirm: 'Reset today merit? (lifetime merit is kept)',
      toastSaved: 'Saved locally',
      toastCopied: 'Merit card copied to clipboard',
      toastDemo: 'Demo preview. Export works after installing in KuroCat.',
      toastReset: 'Today merit reset',
      toastCat: 'Cat snapshot refreshed',
      chipTotal: 'Total',
      chipCombo: 'Combo',
      chipAutoOn: 'Auto on',
      chipAutoOff: 'Auto off',
      autoOn: 'Auto tap on: +1 merit per {n} keys',
      autoOff: 'Auto tap off',
      posterWho: 'with',
      posterMerit: "Today's merit",
      posterKeys: 'Keys today',
      posterQuote: 'Tap by tap · mind at ease',
      posterBrand: 'KuroCat · Cat & Wooden Fish',
      posterAuto: 'Auto conversion on'
    }
  };

  function todayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function fmtNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function clampInt(v, lo, hi, fallback) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  var state = {
    lang: 'zh',
    today: todayIso(),
    todayMerit: 0,
    autoMerit: 0,
    totalMerit: 0,
    combo: 0,
    ratio: 50,
    auto: false,
    baselineKeys: 0,
    keysToday: 0,
    catName: 'KuroCat',
    catSnapshotUrl: '',
    quoteIndex: 0,
    settingsOpen: true,
    demoMode: false
  };

  function dict() { return state.lang === 'zh' ? DICT.zh : DICT.en; }


  // KuroSkill v2（客户端 >=5.2.5）桌面桥接：真实桌猫挥爪 + 内置敲击音；老客户端静默跳过
  var petBridge = {
    pet: null,
    last: {},
    count: 0,
    windowAt: 0,
    init: function (api) {
      if (!api || !api.pet || typeof api.pet.react !== 'function') return;
      this.pet = api.pet;
      var pill = $('live-pill');
      if (pill) pill.classList.remove('hidden');
    },
    act: function (action, sound, durationMs) {
      var pet = this.pet;
      if (!pet) return;
      var now = Date.now();
      if (now - this.windowAt > 60000) { this.windowAt = now; this.count = 0; }
      try {
        if (typeof pet.react === 'function' && this.count < 8 &&
            !(this.last[action] && now - this.last[action] < 1500)) {
          this.last[action] = now;
          this.count += 1;
          var r = pet.react(action, { durationMs: durationMs || 800 });
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
        if (sound && typeof pet.playSfx === 'function') {
          var s = pet.playSfx(sound);
          if (s && typeof s.catch === 'function') s.catch(function () {});
        }
      } catch (e) {}
    }
  };

  function applyLang() {
    var d = dict();
    $('brand-title').textContent = d.title;
    $('brand-sub').textContent = d.sub;
    $('cat-tip').textContent = d.catTip;
    $('merit-label').textContent = d.meritLabel;
    $('fish-hint').textContent = d.tap;
    $('settings-title').textContent = d.settings;
    $('btn-settings-toggle').textContent = state.settingsOpen ? d.collapse : d.expand;
    $('lbl-auto').textContent = d.auto;
    $('lbl-ratio').textContent = d.ratio;
    $('setting-note').textContent = d.note;
    $('kpi-keys-label').textContent = d.keysLabel;
    $('kpi-auto-label').textContent = d.autoMeritLabel;
    $('lbl-copy').textContent = d.copy;
    $('lbl-save').textContent = d.save;
    $('btn-reset').textContent = d.reset;
    $('privacy-pill').textContent = d.privacy;
    var live = $('live-pill');
    if (live) live.textContent = d.live;
  }

  function meritToday() { return state.todayMerit + state.autoMerit; }

  function persist() {
    if (!window.KuroSkill || !window.KuroSkill.storage || state.demoMode) return;
    window.KuroSkill.storage.set(STORAGE_KEY, {
      today: state.today,
      todayMerit: state.todayMerit,
      autoMerit: state.autoMerit,
      totalMerit: state.totalMerit,
      ratio: state.ratio,
      auto: state.auto,
      baselineKeys: state.baselineKeys,
      keysToday: state.keysToday,
      quoteIndex: state.quoteIndex
    }).catch(function () {});
  }

  function showToast(text) {
    var el = $('toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { el.classList.add('hidden'); }, 2200);
  }

  function render() {
    var d = dict();
    $('merit-value').textContent = fmtNumber(meritToday());
    $('cat-name').textContent = state.catName || 'KuroCat';
    $('chip-total').textContent = d.chipTotal + ' ' + fmtNumber(state.totalMerit);
    $('chip-combo').textContent = d.chipCombo + ' ' + fmtNumber(state.combo);
    $('chip-auto').textContent = state.auto ? d.chipAutoOn : d.chipAutoOff;
    $('kpi-keys').textContent = fmtNumber(state.keysToday);
    $('kpi-auto-merit').textContent = fmtNumber(state.autoMerit);
    $('chk-auto').checked = !!state.auto;
    $('inp-ratio').value = String(state.ratio);
    $('zen-quote').textContent = d.quote[state.quoteIndex % d.quote.length];
    $('cat-name').title = d.posterWho + ' ' + (state.catName || 'KuroCat');
  }

  function renderCat() {
    var img = $('cat-img');
    var fallback = $('cat-fallback');
    var stageImg = $('knock-cat-img');
    var stageFallback = $('knock-cat-fallback');
    var have = !!state.catSnapshotUrl;
    [img, stageImg].forEach(function (el) {
      if (!el) return;
      if (have) { el.src = state.catSnapshotUrl; el.classList.remove('hidden'); }
      else { el.classList.add('hidden'); }
    });
    [fallback, stageFallback].forEach(function (el) {
      if (!el) return;
      el.classList.toggle('hidden', have);
    });
  }

  function refreshCat() {
    if (!window.KuroSkill || !window.KuroSkill.pet) return;
    window.KuroSkill.pet.captureSnapshot({ pose: 'current', width: 360, height: 360 })
      .then(function (res) {
        if (res && res.dataUrl) state.catSnapshotUrl = res.dataUrl;
        renderCat();
      })
      .catch(function () { renderCat(); });
  }

  function bumpMerit() {
    var el = $('merit-value');
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    setTimeout(function () { el.classList.remove('bump'); }, 130);
  }

  function knockAnimation(amountText) {
    var btn = $('btn-fish');
    btn.classList.remove('knock');
    void btn.offsetWidth;
    btn.classList.add('knock');
    setTimeout(function () { btn.classList.remove('knock'); }, 130);

    var cat = $('knock-cat');
    if (cat) {
      cat.classList.remove('knocking');
      void cat.offsetWidth;
      cat.classList.add('knocking');
      setTimeout(function () { cat.classList.remove('knocking'); }, 360);
    }

    var layer = $('ripple-layer');
    var ripple = document.createElement('span');
    ripple.className = 'ripple';
    layer.appendChild(ripple);
    setTimeout(function () { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); }, 800);

    var float = document.createElement('span');
    float.className = 'float-merit';
    float.textContent = amountText || '+1';
    layer.appendChild(float);
    setTimeout(function () { if (float.parentNode) float.parentNode.removeChild(float); }, 950);
  }

  function tapFish() {
    state.todayMerit += 1;
    state.totalMerit += 1;
    state.combo += 1;
    state.quoteIndex = (state.quoteIndex + 1) % dict().quote.length;
    petBridge.act(state.combo % 10 === 0 ? 'cheer' : 'wave', 'click', 900);
    knockAnimation('+1');
    bumpMerit();
    render();
    persist();
  }

  function rollDayIfNeeded() {
    var today = todayIso();
    if (state.today !== today) {
      state.today = today;
      state.todayMerit = 0;
      state.autoMerit = 0;
      state.combo = 0;
      state.keysToday = 0;
      state.baselineKeys = 0;
    }
  }

  function applyDay(day) {
    if (!day) return;
    var keys = typeof day.totalKeys === 'number'
      ? day.totalKeys
      : (typeof day.keys === 'number' ? day.keys : 0);
    state.keysToday = keys;
    if (state.auto && keys > state.baselineKeys) {
      var delta = keys - state.baselineKeys;
      var gained = Math.floor(delta / state.ratio);
      if (gained > 0) {
        state.autoMerit += gained;
        state.totalMerit += gained;
        state.baselineKeys += gained * state.ratio;
        petBridge.act('happy', 'click', 700);
        bumpMerit();
      }
    }
    render();
  }

  function loadDay() {
    if (!window.KuroSkill || !window.KuroSkill.activity || state.demoMode) return;
    window.KuroSkill.activity.getDay(state.today)
      .then(function (day) {
        applyDay(day);
        if (day && typeof day.totalKeys === 'number') {
          state.baselineKeys = day.totalKeys;
        }
      })
      .catch(function () {});
  }

  function renderPoster() {
    return new Promise(function (resolve) {
      var W = 1080, H = 1440;
      var canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext('2d');
      var d = dict();

      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#fbf6ec');
      bg.addColorStop(1, '#f0e2cc');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#fffdfa';
      roundRect(ctx, 48, 48, W - 96, H - 96, 40);
      ctx.fill();
      ctx.strokeStyle = '#eadcc6';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#8d5a2e';
      ctx.font = 'bold 52px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(d.title, W / 2, 150);
      ctx.fillStyle = '#a08b72';
      ctx.font = '26px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(d.posterQuote, W / 2, 198);

      var catSize = 380;
      var catX = (W - catSize) / 2, catY = 250;
      ctx.fillStyle = '#fff';
      roundRect(ctx, catX - 14, catY - 14, catSize + 28, catSize + 28, 28);
      ctx.fill();
      ctx.strokeStyle = '#e0cdaf';
      ctx.lineWidth = 2;
      ctx.stroke();

      var drawFishBehind = function () {
        ctx.save();
        ctx.translate(W / 2, catY + catSize + 130);
        ctx.fillStyle = '#c99258';
        ctx.beginPath();
        ctx.ellipse(0, 0, 230, 78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a86f3d';
        ctx.beginPath();
        ctx.ellipse(0, 16, 230, 72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6f4724';
        ctx.beginPath(); ctx.arc(-70, 18, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(70, 18, 10, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      drawFishBehind();

      var finish = function () {
        ctx.fillStyle = '#8a745d';
        ctx.font = '24px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(d.posterWho + ' ' + (state.catName || 'KuroCat'), W / 2, 690);

        ctx.fillStyle = '#8a745d';
        ctx.font = '28px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(d.posterMerit, W / 2, 810);
        ctx.fillStyle = '#8d5a2e';
        ctx.font = 'bold 168px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(fmtNumber(meritToday()), W / 2, 980);

        ctx.fillStyle = '#a08b72';
        ctx.font = '24px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(d.posterKeys + ': ' + fmtNumber(state.keysToday) + (state.auto ? '  ·  ' + d.posterAuto : ''), W / 2, 1042);

        ctx.strokeStyle = '#eadcc6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(180, 1120); ctx.lineTo(W - 180, 1120); ctx.stroke();

        ctx.fillStyle = '#8a745d';
        ctx.font = 'italic 30px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(d.quote[state.quoteIndex % d.quote.length], W / 2, 1200);

        ctx.fillStyle = '#b5a48f';
        ctx.font = '22px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(d.posterBrand, W / 2, 1320);

        resolve(canvas.toDataURL('image/png'));
      };

      if (state.catSnapshotUrl) {
        var img = new Image();
        img.onload = function () {
          var scale = Math.min(catSize / img.width, catSize / img.height);
          var w = img.width * scale, h = img.height * scale;
          ctx.drawImage(img, catX + (catSize - w) / 2, catY + (catSize - h) / 2, w, h);
          finish();
        };
        img.onerror = finish;
        img.src = state.catSnapshotUrl;
      } else {
        ctx.font = '180px sans-serif';
        ctx.fillText('🐈‍⬛', W / 2, catY + catSize / 2 + 60);
        finish();
      }
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function exportCard(mode) {
    var d = dict();
    renderPoster().then(function (dataUrl) {
      if (state.demoMode || !window.KuroSkill || !window.KuroSkill.image) {
        showToast(d.toastDemo);
        return;
      }
      if (mode === 'copy') {
        return window.KuroSkill.image.copyPng(dataUrl).then(function () {
          showToast(d.toastCopied);
        });
      }
      var name = 'KuroCat-Merit-' + state.today + '.png';
      return window.KuroSkill.image.savePng(dataUrl, name).then(function () {
        showToast(d.toastSaved);
      });
    }).catch(function (err) {
      showToast(String((err && err.message) ? err.message : err));
    });
  }

  function bindEvents() {
    $('btn-fish').addEventListener('click', tapFish);
    $('btn-refresh-cat').addEventListener('click', function () {
      refreshCat();
      showToast(dict().toastCat);
    });
    $('btn-settings-toggle').addEventListener('click', function () {
      state.settingsOpen = !state.settingsOpen;
      $('settings-body').classList.toggle('hidden', !state.settingsOpen);
      $('btn-settings-toggle').textContent = state.settingsOpen ? dict().collapse : dict().expand;
      $('btn-settings-toggle').setAttribute('aria-expanded', state.settingsOpen ? 'true' : 'false');
    });
    $('chk-auto').addEventListener('change', function () {
      state.auto = !!$('chk-auto').checked;
      if (state.auto) {
        state.baselineKeys = state.keysToday;
        showToast(dict().autoOn.replace('{n}', String(state.ratio)));
      } else {
        showToast(dict().autoOff);
      }
      render();
      persist();
    });
    $('inp-ratio').addEventListener('change', function () {
      state.ratio = clampInt($('inp-ratio').value, 10, 500, 50);
      $('inp-ratio').value = String(state.ratio);
      render();
      persist();
    });
    $('btn-copy-img').addEventListener('click', function () { exportCard('copy'); });
    $('btn-save-img').addEventListener('click', function () { exportCard('save'); });
    $('btn-reset').addEventListener('click', function () {
      if (!window.confirm(dict().resetConfirm)) return;
      state.todayMerit = 0;
      state.autoMerit = 0;
      state.combo = 0;
      state.baselineKeys = state.keysToday;
      render();
      persist();
      showToast(dict().toastReset);
    });
  }

  function bootstrap() {
    bindEvents();
    applyLang();
    renderCat();
    render();

    if (!window.KuroSkill) {
      state.demoMode = true;
      state.todayMerit = 108;
      state.totalMerit = 3260;
      state.keysToday = 4210;
      state.autoMerit = 12;
      render();
      return;
    }

    petBridge.init(window.KuroSkill);

    window.KuroSkill.ready()
      .then(function (init) {
        var loc = (init && init.locale) ? String(init.locale).toLowerCase() : 'zh-cn';
        state.lang = loc.indexOf('zh') === 0 ? 'zh' : 'en';
        if (init && init.petMeta) {
          state.catName = init.petMeta.name || init.petMeta.catName || 'KuroCat';
        }
        applyLang();
        return window.KuroSkill.storage.get(STORAGE_KEY).catch(function () { return null; });
      })
      .then(function (saved) {
        rollDayIfNeeded();
        if (saved && typeof saved === 'object') {
          state.todayMerit = Number(saved.todayMerit) || 0;
          state.autoMerit = Number(saved.autoMerit) || 0;
          state.totalMerit = Number(saved.totalMerit) || 0;
          state.ratio = clampInt(saved.ratio, 10, 500, 50);
          state.auto = !!saved.auto;
          state.baselineKeys = Number(saved.baselineKeys) || 0;
          state.keysToday = Number(saved.keysToday) || 0;
          state.quoteIndex = Number(saved.quoteIndex) || 0;
        }
        render();
        loadDay();
        refreshCat();
        if (window.KuroSkill.on) {
          window.KuroSkill.on('activity-tick', function (liveDay) {
            if (liveDay && (!liveDay.date || liveDay.date === state.today)) applyDay(liveDay);
          });
          window.KuroSkill.on('pet-changed', function () { refreshCat(); });
        }
        persist();
      })
      .catch(function () { render(); });
  }

  bootstrap();
})();
