(function () {
  'use strict';

  var KEY = 'biweekly-calendar.settings.v1';
  var state = { anchor: '', kind: 'big', query: '' };
  var labels = ['一', '二', '三', '四', '五', '六', '日'];
  var $ = function (id) { return document.getElementById(id); };

  function isoToday() {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function parseDate(value) {
    var parts = value.split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    var date = new Date(parts[0], parts[1] - 1, parts[2]);
    return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2] ? date : null;
  }
  function mondayIndex(date) { return (date.getDay() + 6) % 7; }
  function weekStart(date) { var d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); d.setDate(d.getDate() - mondayIndex(d)); return d; }
  function dayNumber(date) { return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000); }
  function classify() {
    var anchor = parseDate(state.anchor); var query = parseDate(state.query);
    if (!anchor || !query) return null;
    var distance = Math.round((dayNumber(weekStart(query)) - dayNumber(weekStart(anchor))) / 7);
    var isBig = (state.kind === 'big') === (Math.abs(distance % 2) === 0);
    return { date: query, isBig: isBig, distance: distance };
  }
  function niceDate(date) { return (date.getMonth() + 1) + '月' + date.getDate() + '日'; }
  function setStatus(message) { $('status').textContent = message || ''; }
  function update() {
    var result = classify();
    var date = parseDate(state.query);
    $('result-date-label').textContent = date ? ((state.query === isoToday() ? '今天 · ' : '') + niceDate(date)) : '请选择查询日期';
    $('result-type').textContent = result ? (result.isBig ? '大周' : '小周') : '—';
    $('result-type').classList.toggle('small', !!result && !result.isBig);
    $('result-desc').textContent = result ? (result.isBig ? '周末双休，记得好好休息' : '本周单休，也要照顾好自己') : '请先设置一个有效的基准日期';
    renderWeek(result);
    save();
  }
  function renderWeek(result) {
    var host = $('week-strip'); host.textContent = '';
    var base = result ? weekStart(result.date) : weekStart(new Date());
    for (var i = 0; i < 7; i += 1) {
      var date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      var chip = document.createElement('div'); chip.className = 'day-chip' + (result && date.getDate() === result.date.getDate() ? ' active' : '');
      var top = document.createElement('span'); top.textContent = '周' + labels[i];
      var bottom = document.createElement('b'); bottom.textContent = date.getMonth() + 1 + '/' + date.getDate();
      chip.appendChild(top); chip.appendChild(bottom); host.appendChild(chip);
    }
  }
  function save() {
    if (!window.KuroSkill || !window.KuroSkill.storage) return;
    window.KuroSkill.storage.set(KEY, state).catch(function () {});
  }
  function setKind(kind) {
    state.kind = kind;
    Array.prototype.forEach.call(document.querySelectorAll('.week-choice'), function (button) { button.classList.toggle('selected', button.dataset.week === kind); });
    update();
  }
  function snapshotPet() {
    var api = window.KuroSkill && window.KuroSkill.pet;
    if (!api || typeof api.captureSnapshot !== 'function') return;
    api.captureSnapshot({ pose: 'current', width: 360, height: 360 }).then(function (data) {
      if (!data) return;
      $('pet-image').src = typeof data === 'string' ? data : (data.dataUrl || data.src || '');
      if ($('pet-image').src) { $('pet-image').classList.add('visible'); $('pet-fallback').style.display = 'none'; }
    }).catch(function () {});
  }
  function tellByBubble() {
    var result = classify(); var bridge = window.KuroSkill && window.KuroSkill.bubble;
    if (!result) { setStatus('先设置基准日期和查询日期哦'); return; }
    if (!bridge || typeof bridge.show !== 'function') { setStatus(result.isBig ? '这天是大周 · 周末双休' : '这天是小周 · 本周单休'); return; }
    bridge.show({ title: result.isBig ? '这周是大周！' : '这周是小周', sub: state.query + ' · 周一开始计算', icon: result.isBig ? '☀️' : '🐾', accent: result.isBig ? 'amber' : 'teal', ttlMs: 7000 });
    setStatus('猫咪已经把结果告诉你啦');
  }
  function roundedRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function exportCard() {
    var result = classify(); if (!result) { setStatus('先设置基准日期和查询日期哦'); return; }
    var canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 1120;
    var ctx = canvas.getContext('2d');
    var gradient = ctx.createLinearGradient(0, 0, 900, 1120); gradient.addColorStop(0, '#fffdf8'); gradient.addColorStop(1, '#f4e8d4');
    ctx.fillStyle = gradient; roundedRect(ctx, 0, 0, 900, 1120, 48); ctx.fill();
    ctx.fillStyle = '#8b7960'; ctx.font = '700 27px sans-serif'; ctx.fillText('KUROCAT  ·  大小周计算器', 70, 90);
    ctx.fillStyle = '#a69682'; ctx.font = '24px sans-serif'; ctx.fillText(state.query.replace(/-/g, ' / '), 72, 176);
    ctx.fillStyle = result.isBig ? '#bb8050' : '#708e84'; ctx.font = '800 122px sans-serif'; ctx.fillText(result.isBig ? '大周' : '小周', 68, 360);
    ctx.fillStyle = '#897b69'; ctx.font = '32px sans-serif'; ctx.fillText(result.isBig ? '周末双休，记得好好休息' : '本周单休，也要照顾好自己', 75, 423);
    ctx.font = '112px sans-serif'; ctx.fillText('🐱', 665, 350);
    var start = weekStart(result.date); var days = ['一', '二', '三', '四', '五', '六', '日'];
    for (var i = 0; i < 7; i += 1) {
      var x = 64 + i * 112; var dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); var active = dt.getDate() === result.date.getDate();
      ctx.fillStyle = active ? '#e7f0e9' : '#ffffff'; roundedRect(ctx, x, 560, 96, 116, 16); ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#998b77'; ctx.font = '24px sans-serif'; ctx.fillText('周' + days[i], x + 48, 602);
      ctx.fillStyle = '#615749'; ctx.font = '700 26px sans-serif'; ctx.fillText((dt.getMonth() + 1) + '/' + dt.getDate(), x + 48, 649);
    }
    ctx.textAlign = 'left'; ctx.fillStyle = '#a09280'; ctx.font = '22px sans-serif'; ctx.fillText('以基准周为起点，每个自然周交替计算', 70, 1015); ctx.fillText('颖少 制作  ·  100% 本地计算', 70, 1060);
    var api = window.KuroSkill && window.KuroSkill.image;
    if (!api || typeof api.savePng !== 'function') { setStatus('图片导出接口暂不可用'); return; }
    api.savePng(canvas.toDataURL('image/png'), '大小周-' + state.query + '.png').then(function () { setStatus('分享图已保存'); }).catch(function () { setStatus('保存失败，请稍后重试'); });
  }
  function init() {
    var today = isoToday(); state.anchor = today; state.query = today;
    $('anchor-date').value = today; $('query-date').value = today;
    $('anchor-date').addEventListener('change', function (e) { state.anchor = e.target.value; update(); });
    $('query-date').addEventListener('change', function (e) { state.query = e.target.value; update(); });
    Array.prototype.forEach.call(document.querySelectorAll('.week-choice'), function (button) { button.addEventListener('click', function () { setKind(button.dataset.week); }); });
    $('notify-btn').addEventListener('click', tellByBubble); $('export-btn').addEventListener('click', exportCard);
    var storage = window.KuroSkill && window.KuroSkill.storage;
    var load = storage && typeof storage.get === 'function' ? storage.get(KEY).catch(function () { return null; }) : Promise.resolve(null);
    load.then(function (saved) {
      if (saved && typeof saved.anchor === 'string') state.anchor = saved.anchor;
      if (saved && (saved.kind === 'big' || saved.kind === 'small')) state.kind = saved.kind;
      if (saved && typeof saved.query === 'string') state.query = saved.query;
      $('anchor-date').value = state.anchor; $('query-date').value = state.query;
      setKind(state.kind); snapshotPet();
    });
  }
  init();
}());

