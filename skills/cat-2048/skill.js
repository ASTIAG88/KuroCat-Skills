/* 猫猫 2048 (KCS-CAT-2048) · MIT · 纯本地离线，零网络请求 */
(function () {
  'use strict';

  // === ENGINE START（纯规则，不碰界面和宿主）===
  // 棋盘是长度 16 的数组，元素为 null 或 { id, rank }；rank 1 = 2，rank 11 = 2048。
  const DIRS = ['left', 'right', 'up', 'down'];

  function lineOf(dir, n) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const k = dir === 'right' || dir === 'down' ? 3 - i : i;
      out.push(dir === 'left' || dir === 'right' ? n * 4 + k : k * 4 + n);
    }
    return out;
  }

  // 返回 { moved, gained, cells, moves: [{id, to}], merges: [{from, to, tile}] }
  function slide(cells, dir, nextId) {
    const next = new Array(16).fill(null);
    const moves = [];
    const merges = [];
    let gained = 0;
    let moved = false;
    for (let n = 0; n < 4; n++) {
      const line = lineOf(dir, n);
      const queue = line.filter((i) => cells[i]);
      let slot = 0;
      for (let q = 0; q < queue.length; q++) {
        const a = cells[queue[q]];
        const b = q + 1 < queue.length ? cells[queue[q + 1]] : null;
        const to = line[slot++];
        moves.push({ id: a.id, to: to });
        if (b && b.rank === a.rank) {
          // 每个方块一次滑动只合一次：合成后的方块不再参与比较
          moves.push({ id: b.id, to: to });
          const tile = { id: nextId(), rank: a.rank + 1 };
          next[to] = tile;
          merges.push({ from: [a.id, b.id], to: to, tile: tile });
          gained += Math.pow(2, tile.rank);
          moved = true;
          q++;
        } else {
          next[to] = a;
          if (queue[q] !== to) moved = true;
        }
      }
    }
    return { moved: moved, gained: gained, cells: next, moves: moves, merges: merges };
  }

  function canMove(cells) {
    for (let i = 0; i < 16; i++) {
      if (!cells[i]) return true;
      if (i % 4 < 3 && cells[i + 1] && cells[i + 1].rank === cells[i].rank) return true;
      if (i < 12 && cells[i + 4] && cells[i + 4].rank === cells[i].rank) return true;
    }
    return false;
  }

  function spawn(cells, nextId, random) {
    const free = [];
    for (let i = 0; i < 16; i++) if (!cells[i]) free.push(i);
    if (!free.length) return -1;
    const at = free[Math.floor(random() * free.length)];
    cells[at] = { id: nextId(), rank: random() < 0.9 ? 1 : 2 };
    return at;
  }

  function topRank(cells) {
    return cells.reduce((m, t) => (t ? Math.max(m, t.rank) : m), 0);
  }
  // === ENGINE END ===

  // ---------- 文案 ----------
  const TEXT = {
    zh: {
      score: '分数', best: '最高', fresh: '新开一局', sure: '再点一次重开', undo: '撤销', busy: '先忙',
      soundOn: '声音已开，点击关闭', soundOff: '声音已关，点击打开',
      back: '摸摸猫，或把鼠标停在这里，棋盘就回来',
      over: '没路可走了', overText: '这局 {s} 分，最大合到 {n}。', again: '再来一局', undoOne: '撤销一步',
      paused: '先停一下', pausedText: '棋局已经存好，随时接着玩。', resume: '接着玩',
      privacy: '正在输密码，棋盘先藏起来了。',
      won: '合出 2048 了，还能继续往上合', record: '新纪录，第一次合到 {n}',
      refill: '猫猫送你 1 次撤销', full: '撤销次数已经是满的', wait: '猫猫刚送过，过一会儿再摸',
      help: '2048 棋盘，用方向键或 WASD 滑动', gain: '加 {n} 分',
    },
    en: {
      score: 'Score', best: 'Best', fresh: 'New game', sure: 'Click to restart', undo: 'Undo', busy: 'Busy',
      soundOn: 'Sound on, click to mute', soundOff: 'Sound off, click to unmute',
      back: 'Pet your cat or rest the pointer here to return',
      over: 'No moves left', overText: 'You scored {s} and reached {n}.', again: 'Play again', undoOne: 'Undo a move',
      paused: 'Paused', pausedText: 'Your game is saved. Pick it up any time.', resume: 'Resume',
      privacy: 'The board is hidden while you type a password.',
      won: 'You made 2048. Keep going!', record: 'New record: first {n}',
      refill: 'Your cat gave you 1 undo', full: 'Your undos are already full', wait: 'Too soon, pet again in a bit',
      help: '2048 board. Slide with arrow keys or WASD', gain: 'Plus {n} points',
    },
    ja: {
      score: '得点', best: '最高', fresh: '新しく', sure: 'もう一度押す', undo: '戻す', busy: '作業中',
      soundOn: '音はオン。押すと消音', soundOff: '音はオフ。押すと再生',
      back: '猫をなでるか、ここにカーソルを置くと戻ります',
      over: 'もう動かせません', overText: '{s} 点、最大は {n} でした。', again: 'もう一回', undoOne: '一手戻す',
      paused: '一時停止中', pausedText: '盤面は保存済み。いつでも再開できます。', resume: '再開',
      privacy: 'パスワード入力中のため盤を隠しています。',
      won: '2048 達成。まだ続けられます', record: '新記録、初めての {n}',
      refill: '猫が 1 回分の戻すをくれました', full: '戻すはもう満タンです', wait: '少し待ってからなでてね',
      help: '2048 の盤。矢印キーか WASD で動かします', gain: '{n} 点追加',
    },
    ko: {
      score: '점수', best: '최고', fresh: '새 게임', sure: '한 번 더 클릭', undo: '되돌리기', busy: '잠깐 일',
      soundOn: '소리 켜짐, 누르면 꺼져요', soundOff: '소리 꺼짐, 누르면 켜져요',
      back: '고양이를 쓰다듬거나 여기에 마우스를 올려두면 돌아와요',
      over: '더 움직일 수 없어요', overText: '{s}점, 최고 {n}까지 합쳤어요.', again: '다시 하기', undoOne: '한 수 되돌리기',
      paused: '잠시 멈춤', pausedText: '판은 저장됐어요. 언제든 이어서 하세요.', resume: '이어서 하기',
      privacy: '비밀번호 입력 중이라 판을 숨겼어요.',
      won: '2048 완성! 계속 합칠 수 있어요', record: '신기록, 첫 {n}',
      refill: '고양이가 되돌리기 1번을 줬어요', full: '되돌리기가 이미 가득해요', wait: '방금 받았어요. 조금 뒤에 쓰다듬어 주세요',
      help: '2048 판. 방향키나 WASD로 움직이세요', gain: '{n}점 추가',
    },
  };
  let T = TEXT.zh;
  const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k]);

  // ---------- 小猫方块 ----------
  const DARK = '#17323b';
  const LIGHT = '#fffaf0';
  // [毛色, 五官和数字颜色, 表情]
  const CATS = [
    null,
    ['#f4efe6', DARK, 'teary'],
    ['#d3e0e5', DARK, 'worried'],
    ['#a9d9c4', DARK, 'plain'],
    ['#62bfa0', DARK, 'smile'],
    ['#1f8080', LIGHT, 'wink'],
    ['#66b1e3', DARK, 'smile'],
    ['#4169cf', LIGHT, 'joy'],
    ['#7a5fd3', LIGHT, 'joy'],
    ['#a94cbb', LIGHT, 'cool'],
    ['#d23a76', LIGHT, 'stars'],
    ['#ffdc4d', DARK, 'crown'],
    ['#0c171c', '#ffdc4d', 'crown'],
  ];

  function faceSvg(kind, ink) {
    const line = 'fill="none" stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
    const dots = '<circle cx="25" cy="29" r="3.2" fill="' + ink + '"/><circle cx="50" cy="29" r="3.2" fill="' + ink + '"/>';
    const happyEyes = '<path d="M20.500 30q4.500-6 9 0M45.500 30q4.500-6 9 0" ' + line + '/>';
    const smile = '<path d="M32 34.500q2.750 3.500 5.500 0q2.750 3.500 5.500 0" ' + line + '/>';
    const blush = '<circle cx="17" cy="36" r="3.4" fill="#f58ba8" opacity=".75"/><circle cx="58" cy="36" r="3.4" fill="#f58ba8" opacity=".75"/>';
    switch (kind) {
      case 'teary':
        return '<path d="M19 24.500l8.500-3.500M56 24.500l-8.500-3.500" ' + line + '/>' + dots +
          '<path d="M33.500 38q4-4 8 0" ' + line + '/>' +
          '<path d="M22 33.500q-3.500 5 0 6.500q3.500-1.500 0-6.500zM53 33.500q-3.500 5 0 6.500q3.500-1.500 0-6.500z" fill="#58a9d8"/>';
      case 'worried':
        return '<path d="M20 23l7-2M55 23l-7-2" ' + line + '/>' + dots + '<path d="M34 36.500h7" ' + line + '/>';
      case 'plain':
        return dots + '<path d="M34 35.500q3.500 2 7 0" ' + line + '/>';
      case 'smile':
        return dots + smile;
      case 'wink':
        return '<circle cx="25" cy="29" r="3.2" fill="' + ink + '"/><path d="M45.500 30q4.500-6 9 0" ' + line + '/>' + smile;
      case 'joy':
        return happyEyes + smile + blush;
      case 'cool':
        return '<path d="M15 24.500h45v2.500q-1 8-9.500 8t-10-8h-6q-1.500 8-10 8t-9.500-8z" fill="' + DARK + '"/>' +
          '<path d="M21 28l4-1.500M46 28l4-1.500" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".7"/>' +
          '<path d="M34 38.500q3.500 2.500 7 0" ' + line + '/>';
      case 'stars': {
        const star = 'l1.700 3.600 3.900.500-2.900 2.700.750 3.900-3.450-1.950-3.450 1.950.750-3.900-2.900-2.700 3.900-.500z';
        return '<path d="M25 23' + star + 'M50 23' + star + '" fill="#ffdc4d"/>' + smile + blush;
      }
      default:
        return happyEyes + smile + blush +
          '<path d="M26 14l-2.500-12 8 5.500 6-7.500 6 7.500 8-5.500-2.500 12z" fill="#fff3b8" stroke="' + DARK + '" stroke-width="1.800" stroke-linejoin="round"/>';
    }
  }

  function tileSvg(rank) {
    const cat = CATS[Math.min(rank, CATS.length - 1)];
    const value = String(Math.pow(2, rank));
    const size = value.length <= 2 ? 26 : value.length === 3 ? 25 : value.length === 4 ? 23 : value.length === 5 ? 19 : 16;
    return '<svg viewBox="0 0 75 75">' +
      '<path d="M5 28 9 3 31 14ZM70 28 66 3 44 14Z" fill="' + cat[0] + '" stroke="' + cat[0] + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M11 18 12.500 9 21 13.500ZM64 18 62.500 9 54 13.500Z" fill="#f3b9c6"/>' +
      '<rect x="3" y="12" width="69" height="60" rx="18" fill="' + cat[0] + '"/>' +
      faceSvg(cat[2], cat[1]) +
      '<text x="37.500" y="64" font-size="' + size + '" fill="' + cat[1] + '">' + value + '</text></svg>';
  }

  // ---------- 状态 ----------
  const STORE_KEY = 'cat2048-v1';
  const MAX_UNDO = 3;
  const REFILL_MS = 30000;
  const SLIDE_MS = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 110;

  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const board = $('board');
  const tilesEl = $('tiles');

  let idSeed = 1;
  const nextId = () => idSeed++;
  let cells = new Array(16).fill(null);
  let score = 0;
  let best = 0;
  let bestRank = 0;
  let undos = MAX_UNDO;
  let history = [];
  let muted = false;
  let over = false;

  const nodes = new Map(); // 方块 id -> DOM
  let settle = null;       // 还没收尾的滑动动画
  let settleTimer = 0;

  // ---------- 宿主调用：舞台随时可能被收回，失败一律静默 ----------
  const host = window.KuroSkill || null;
  async function ask(fn) {
    if (!host) return null;
    try { return await fn(host); } catch (_) { return null; }
  }

  // ---------- 存档 ----------
  let saveTimer = 0;
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    const data = { ranks: cells.map((t) => (t ? t.rank : 0)), score, best, bestRank, undos, history, muted };
    void ask((k) => k.storage.set(STORE_KEY, data));
  }
  function saveSoon() {
    if (!saveTimer) saveTimer = setTimeout(saveNow, 400);
  }

  const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
  const isBoard = (a) => Array.isArray(a) && a.length === 16 && a.every((r) => isCount(r) && r <= 17);

  function load(data) {
    if (!data || typeof data !== 'object') return false;
    if (isCount(data.best)) best = data.best;
    if (isCount(data.bestRank)) bestRank = Math.min(17, data.bestRank);
    muted = data.muted === true;
    if (!isBoard(data.ranks) || !data.ranks.some(Boolean) || !isCount(data.score)) return false;
    cells = data.ranks.map((r) => (r ? { id: nextId(), rank: r } : null));
    score = data.score;
    undos = isCount(data.undos) ? Math.min(MAX_UNDO, data.undos) : MAX_UNDO;
    history = Array.isArray(data.history)
      ? data.history.filter((h) => h && isBoard(h.ranks) && isCount(h.score)).slice(-MAX_UNDO)
      : [];
    return true;
  }

  // ---------- 渲染 ----------
  const at = (i) => 'translate(' + (i % 4) * 83 + 'px,' + Math.floor(i / 4) * 83 + 'px)';

  function addNode(tile, i, cls) {
    const el = document.createElement('div');
    el.className = 'tile' + (cls ? ' ' + cls : '');
    el.style.transform = at(i);
    el.innerHTML = tileSvg(tile.rank);
    tilesEl.appendChild(el);
    nodes.set(tile.id, el);
  }

  function finishSlide() {
    clearTimeout(settleTimer);
    const fn = settle;
    settle = null;
    if (fn) fn();
  }

  function redraw() {
    clearTimeout(settleTimer);
    settle = null;
    tilesEl.textContent = '';
    nodes.clear();
    cells.forEach((t, i) => { if (t) addNode(t, i, 'new'); });
    syncHud();
  }

  function syncHud() {
    $('score').textContent = String(score);
    $('best').textContent = String(best);
    const btn = $('btn-undo');
    btn.textContent = T.undo + ' ' + undos;
    btn.disabled = suspended || !undos || !history.length;
    $('btn-new').disabled = suspended;
    $('btn-busy').disabled = suspended;
    if (suspended) $('toast').classList.remove('show');
  }

  let toastTimer = 0;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    $('live').textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function showCard(kind) {
    const card = $('card');
    card.hidden = !kind;
    if (!kind) return;
    const isOver = kind === 'over';
    $('card-title').textContent = isOver ? T.over : T.paused;
    $('card-text').textContent = isOver
      ? fill(T.overText, { s: score, n: Math.pow(2, topRank(cells)) })
      : privacy ? T.privacy : T.pausedText;
    $('card-main').textContent = isOver ? T.again : T.resume;
    $('card-main').disabled = !isOver && privacy;
    $('card-undo').textContent = T.undoOne;
    $('card-undo').hidden = !(isOver && undos && history.length);
  }

  // ---------- 声音（WebAudio 本地合成）----------
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175];
  let audio = null;
  function pluck(freq, delay, volume) {
    if (muted || suspended) return;
    try {
      if (!audio) audio = new AudioContext();
      if (audio.state === 'suspended') void audio.resume();
      const t = audio.currentTime + (delay || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.94, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume || 0.12, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    } catch (_) { /* 没有音频设备时静音继续玩 */ }
  }

  // ---------- 桌面小猫 ----------
  // 看门狗 520ms 会自动复位姿态，所以只在有动作时每 110ms 续一帧，演完就停。
  let side = 1;              // 棋盘在猫的右边 1 / 左边 -1
  let act = null;            // { kind, until, start, dir, power }
  let gaze = { x: 0.7, y: 0 };
  let petTimer = 0;
  let petBusy = false;

  function play(kind, ms, extra) {
    if (suspended || busy) return;
    const now = performance.now();
    act = Object.assign({ kind, start: now, until: now + ms }, extra);
    if (!petTimer) petTimer = setInterval(petFrame, 110);
    void petFrame();
  }

  function stopPet() {
    clearInterval(petTimer);
    petTimer = 0;
    act = null;
  }

  async function petFrame() {
    if (petBusy || !act) return;
    const now = performance.now();
    if (now > act.until) {
      if (act.kind === 'watch') {
        stopPet();
        void ask((k) => k.pet.clearPose());
        return;
      }
      act = { kind: 'watch', start: now, until: now + 4000 };
    }
    const a = act;
    const p = Math.min(1, (now - a.start) / Math.max(1, a.until - a.start));
    petBusy = true;
    if (a.kind === 'paw') {
      const x = a.dir === 'left' ? -1 : a.dir === 'right' ? 1 : side * 0.45;
      const y = a.dir === 'up' ? 1 : a.dir === 'down' ? -1 : 0;
      const swing = Math.sin(Math.PI * Math.min(1, p * 1.15));
      const leftPaw = x < 0;
      const reach = 0.4 + y * 0.35;
      await ask((k) => k.pet.setPose({
        weight: 1,
        rootRoll: x * 0.12 * swing * a.power,
        rootOffsetX: x * 0.08 * swing,
        squash: y < 0 ? 0.16 * swing : 0,
        torsoStretchY: y > 0 ? 0.2 * swing : 0,
        earPerk: 0.25,
        catchHappy: a.power > 1 ? 0.7 : 0,
        pawActive: true,
        pawLX: leftPaw ? -0.2 - 0.4 * swing : -0.18,
        pawLY: leftPaw ? 0.15 + reach * swing : 0.1,
        pawRX: leftPaw ? 0.18 : 0.2 + 0.4 * swing,
        pawRY: leftPaw ? 0.1 : 0.15 + reach * swing,
      }));
    } else if (a.kind === 'cheer') {
      await ask((k) => k.pet.playMotion('celebrate', { facing: side, progress: p, intensity: a.power }));
    } else if (a.kind === 'sad') {
      await ask((k) => k.pet.setPose({
        weight: Math.min(1, p * 6), squash: 0.2, headPitch: 0.35, airplaneEars: 1, tailY: -0.4,
      }));
    } else {
      await ask((k) => k.pet.setLookAt(gaze.x, gaze.y));
    }
    petBusy = false;
  }

  function lookAtCell(i) {
    gaze = {
      x: side > 0 ? 0.45 + (i % 4) * 0.17 : -0.96 + (i % 4) * 0.17,
      y: 0.35 - Math.floor(i / 4) * 0.22,
    };
  }

  const vfx = (kind, color) => void ask((k) => k.overlay.spawnVfx({ kind, x: 0.5, y: 0.25, color }));

  // ---------- 走一步 ----------
  function move(dir) {
    if (suspended || busy || over) return;
    finishSlide();
    disarmNew();
    const before = { ranks: cells.map((t) => (t ? t.rank : 0)), score };
    const res = slide(cells, dir, nextId);
    if (!res.moved) return;

    history.push(before);
    if (history.length > MAX_UNDO) history.shift();
    cells = res.cells;
    score += res.gained;
    best = Math.max(best, score);
    const born = spawn(cells, nextId, Math.random);
    const bornTile = cells[born];

    res.moves.forEach((m) => {
      const el = nodes.get(m.id);
      if (el) el.style.transform = at(m.to);
    });
    settle = () => {
      res.merges.forEach((m) => {
        m.from.forEach((id) => {
          const el = nodes.get(id);
          if (el) el.remove();
          nodes.delete(id);
        });
        addNode(m.tile, m.to, 'merged');
      });
      addNode(bornTile, born, 'new');
    };
    settleTimer = setTimeout(finishSlide, SLIDE_MS);

    react(dir, res);
    syncHud();
    saveSoon();
  }

  function react(dir, res) {
    const top = res.merges.reduce((m, x) => (!m || x.tile.rank > m.tile.rank ? x : m), null);
    if (!top) {
      pluck(196, 0, 0.05);
      play('paw', 330, { dir, power: 0.8 });
    } else {
      const rank = top.tile.rank;
      lookAtCell(top.to);
      pluck(SCALE[Math.min(rank, SCALE.length) - 1], 0.05);
      $('live').textContent = fill(T.gain, { n: res.gained });
      const record = rank > bestRank;
      if (record) bestRank = rank;
      if (rank === 11) {
        [523, 659, 784, 1047].forEach((f, i) => pluck(f, 0.12 + i * 0.09));
        vfx('heart', '#f58ba8');
        play('cheer', 2600, { power: 1.4 });
        toast(T.won);
        void ask((k) => k.bubble.show({ icon: '👑', title: T.won, ttlMs: 5000 }));
      } else if (record && rank >= 7) {
        [523, 784].forEach((f, i) => pluck(f, 0.12 + i * 0.09));
        vfx('star', '#ffdc4d');
        play('cheer', 1500, { power: 1 });
        toast(fill(T.record, { n: Math.pow(2, rank) }));
      } else {
        if (rank >= 5) vfx(rank >= 8 ? 'star' : 'spark', CATS[Math.min(rank, 11)][0]);
        play('paw', 380, { dir, power: rank >= 6 ? 1.3 : 1 });
      }
    }
    if (!canMove(cells)) {
      over = true;
      setTimeout(() => {
        if (!over || suspended) return;
        finishSlide();
        showCard('over');
        vfx('sweat', '#66b1e3');
        play('sad', 2600, {});
        pluck(294, 0, 0.09);
        pluck(220, 0.16, 0.09);
      }, 420);
    }
  }

  function newGame() {
    cells = new Array(16).fill(null);
    score = 0;
    undos = MAX_UNDO;
    history = [];
    over = false;
    spawn(cells, nextId, Math.random);
    spawn(cells, nextId, Math.random);
    showCard(null);
    redraw();
    saveSoon();
    board.focus({ preventScroll: true });
  }

  function undo() {
    if (suspended || busy || !undos || !history.length) return;
    const prev = history.pop();
    undos--;
    over = false;
    cells = prev.ranks.map((r) => (r ? { id: nextId(), rank: r } : null));
    score = prev.score;
    showCard(null);
    redraw();
    pluck(330, 0, 0.06);
    saveSoon();
    board.focus({ preventScroll: true });
  }

  // 摸猫或喂零食补一次撤销，30 秒内只算一次
  let refilledAt = -REFILL_MS;
  function refill() {
    if (suspended) return;
    if (undos >= MAX_UNDO) { toast(T.full); return; }
    const now = performance.now();
    if (now - refilledAt < REFILL_MS) { toast(T.wait); return; }
    refilledAt = now;
    undos++;
    toast(T.refill);
    vfx('heart', '#f58ba8');
    syncHud();
    if (over) showCard('over');
    saveSoon();
  }

  // ---------- 棋盘位置：贴着猫，猫被拖走就跟过去 ----------
  const W = 360;
  const H = 456;
  const GAP = 8;
  let rect = null;
  let lastWin = null;
  let pollTimer = 0;
  let polling = false;

  function place(st) {
    const roomR = st.monitorRight - (st.winX + st.winW);
    const roomL = st.winX - st.monitorLeft;
    const need = W + GAP;
    const fits = side > 0 ? roomR >= need : roomL >= need;
    if (!fits) side = roomR >= roomL ? 1 : -1;
    const x = side > 0 ? st.winX + st.winW + GAP : st.winX - need;
    const y = st.winY + st.winH - H;
    rect = {
      x: Math.round(Math.max(st.monitorLeft, Math.min(st.monitorRight - W, x))),
      y: Math.round(Math.max(st.monitorTop, Math.min(st.monitorBottom - H, y))),
      width: W,
      height: H,
    };
    gaze = { x: side * 0.7, y: 0 };
    return ask((k) => k.stage.setOverlayBounds(rect));
  }

  async function poll() {
    if (polling || suspended) return;
    polling = true;
    const st = await ask((k) => k.stage.getScreenState());
    if (st && !suspended) {
      const far = (a) => Math.abs(a.x - st.winX) > 4 || Math.abs(a.y - st.winY) > 4;
      // 连续两次坐标一致才搬，避免拖猫途中棋盘跟着抖
      if (rect && lastWin && !far(lastWin) && far(rect.anchor)) {
        await place(st);
        rect.anchor = { x: st.winX, y: st.winY };
      }
      lastWin = { x: st.winX, y: st.winY };
      if (busy) dwell(st);
    }
    polling = false;
  }

  // ---------- 先忙：变淡 + 鼠标穿透 ----------
  let busy = false;
  let dwellSince = 0;

  async function setBusy(on) {
    if (busy === on) return;
    busy = on;
    dwellSince = 0;
    $('return-bar').style.transform = 'scaleX(0)';
    app.classList.toggle('is-busy', on);
    $('scores').hidden = on;
    $('return-hint').hidden = !on;
    if (on) {
      stopPet();
      void ask((k) => k.pet.clearPose());
      saveNow();
    } else {
      board.focus({ preventScroll: true });
    }
    await ask((k) => k.stage.setClickThrough(on));
  }

  // 穿透时收不到鼠标事件，所以用屏幕坐标判断鼠标是否停在左上角提示条上
  function dwell(st) {
    const inside = rect && st.cursorX >= rect.x + 8 && st.cursorX <= rect.x + 230 &&
      st.cursorY >= rect.y + 6 && st.cursorY <= rect.y + 50;
    if (!inside) {
      dwellSince = 0;
      $('return-bar').style.transform = 'scaleX(0)';
      return;
    }
    const now = performance.now();
    if (!dwellSince) dwellSince = now;
    const p = Math.min(1, (now - dwellSince) / 1000);
    $('return-bar').style.transform = 'scaleX(' + p + ')';
    if (p >= 1) void setBusy(false);
  }

  // ---------- 暂停、收回舞台、恢复 ----------
  let suspended = true;
  let privacy = false;
  let resuming = false;

  function suspend() {
    if (!suspended) {
      finishSlide();
      suspended = true;
      clearInterval(pollTimer);
      pollTimer = 0;
      stopPet();
      disarmNew();
      if (busy) void setBusy(false);
      if (audio) void audio.suspend();
      saveNow();
      void ask((k) => k.pet.clearPose());
      void ask((k) => k.stage.release());
    }
    app.classList.toggle('is-private', privacy);
    syncHud();
    showCard('paused');
  }

  async function resume() {
    if (!suspended || privacy || resuming) return;
    resuming = true;
    await ask((k) => k.stage.acquire({ restoreOnRelease: true }));
    const st = await ask((k) => k.stage.getScreenState());
    if (st) {
      await place(st);
      rect.anchor = { x: st.winX, y: st.winY };
      lastWin = null;
    }
    resuming = false;
    if (privacy) { void ask((k) => k.stage.release()); return; }
    suspended = false;
    if (audio) void audio.resume();
    app.classList.remove('is-private');
    clearInterval(pollTimer);
    if (st) pollTimer = setInterval(poll, 250);
    syncHud();
    showCard(over ? 'over' : null);
    board.focus({ preventScroll: true });
    play('watch', 3000, {});
  }

  // ---------- 输入 ----------
  const KEYS = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  };

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      undo();
      return;
    }
    const dir = KEYS[e.code];
    if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) move(dir);
  });

  let drag = null;
  board.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.card')) return;
    drag = { x: e.clientX, y: e.clientY };
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    drag = null; // 一次拖动只走一步
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  ['pointerup', 'pointercancel'].forEach((n) => board.addEventListener(n, () => { drag = null; }));

  // 重开会丢掉当前棋局，要点两次
  let armTimer = 0;
  function disarmNew() {
    clearTimeout(armTimer);
    armTimer = 0;
    const btn = $('btn-new');
    btn.classList.remove('ask');
    btn.textContent = T.fresh;
  }
  $('btn-new').addEventListener('click', () => {
    if (suspended) return;
    if (armTimer || over || score === 0) {
      disarmNew();
      newGame();
      return;
    }
    const btn = $('btn-new');
    btn.classList.add('ask');
    btn.textContent = T.sure;
    armTimer = setTimeout(disarmNew, 2500);
  });
  $('btn-undo').addEventListener('click', undo);
  $('btn-busy').addEventListener('click', () => { if (!suspended) void setBusy(true); });
  $('btn-sound').addEventListener('click', () => {
    muted = !muted;
    syncSound();
    pluck(523);
    saveSoon();
  });
  $('card-main').addEventListener('click', () => { if (suspended) void resume(); else newGame(); });
  $('card-undo').addEventListener('click', undo);

  function syncSound() {
    const btn = $('btn-sound');
    const label = muted ? T.soundOff : T.soundOn;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/>' +
      (muted ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9q2 3 0 6M18.500 6.500q4 5.500 0 11"/>') + '</svg>';
  }

  function applyLocale(locale) {
    const lang = String(locale || 'en').slice(0, 2).toLowerCase();
    T = TEXT[lang] || TEXT.en;
    document.documentElement.lang = locale || 'en';
    $('lbl-score').textContent = T.score;
    $('lbl-best').textContent = T.best;
    $('btn-new').textContent = T.fresh;
    $('btn-busy').textContent = T.busy;
    $('return-text').textContent = T.back;
    board.setAttribute('aria-label', T.help);
    syncSound();
  }

  function fit() {
    const s = Math.min(1, innerWidth / W, innerHeight / H);
    app.style.transform = s < 1 ? 'scale(' + s + ')' : '';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('pagehide', () => { if (!suspended) saveNow(); });

  // ---------- 启动 ----------
  async function start() {
    for (let i = 0; i < 16; i++) {
      const cell = document.createElement('i');
      cell.style.transform = at(i);
      $('cells').appendChild(cell);
    }
    fit();
    const init = await ask((k) => k.ready());
    applyLocale((init && init.locale) || navigator.language);

    if (host) {
      host.on('stageReleased', suspend);
      host.pet.on('privacyChanged', (e) => {
        privacy = Boolean(e && e.active);
        // 密码框关掉后不自动抢回舞台，等用户点「接着玩」
        if (privacy || suspended) suspend();
      });
      host.pet.on('interact', () => {
        if (busy) void setBusy(false);
        else refill();
      });
    }

    const saved = await ask((k) => k.storage.get(STORE_KEY));
    if (load(saved)) {
      over = !canMove(cells);
      redraw();
    } else {
      newGame();
    }
    syncSound();
    await resume();
  }
  void start();
})();
