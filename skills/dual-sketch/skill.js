(() => {
  'use strict';
  const sdk = window.KuroSkill,
    visit = sdk?.visit,
    $ = (id) => document.getElementById(id);
  const canvas = $('canvas'),
    ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.lineCap = ctx.lineJoin = 'round';
  const now = () => performance.now();
  const int = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const optional = async (fn) => {
    try {
      return await fn();
    } catch {
      return null;
    }
  };

  const prefs = { solo: 0, duo: 0, sound: true };
  const WAIT = 0,
    PICK = 1,
    PLAY = 2,
    ROUND_DONE = 3,
    MATCH_DONE = 4;
  const TOTAL_ROUNDS = 3,
    PICK_LIMIT = 10000,
    WORD_LIMIT = 60000,
    FREE_LIMIT = 45000,
    SOLO_LIMIT = 45000,
    CHOICE_COUNT = 12,
    MAX_TRIES = 3,
    ROUND_PAUSE_MS = 2800,
    REVEAL_PAUSE_MS = 3600;
  const OP_READY = 0,
    OP_SWAP = 1,
    OP_SWAP_CANCEL = 2,
    OP_CHOICE_BASE = 3, // 3..14 -> 12 choices, 15 -> unmatched typed guess
    OP_FREE_GUESS = 20,
    OP_FREE_YES = 21,
    OP_FREE_AGAIN = 22,
    OP_FREE_SEAL = 23,
    OP_GIVE_UP = 24,
    OP_REMATCH_ACCEPT = 25,
    OP_REMATCH_DECLINE = 26,
    OP_REMATCH_CANCEL = 27,
    OP_TOGGLE_MODE = 28,
    OP_PICK_BASE = 29, // 29..31 -> pick 0..2
    OP_NEXT_ROUND = 32;

  let mode = 'solo',
    room = null,
    pet = {},
    me = 0,
    phase = WAIT,
    artist = 0,
    next = 0,
    proposal = 2,
    ready = 0,
    gameMode = 0; // 0 = 词库模式 (12选1), 1 = 自由模式 (好友专属)
  let words = [],
    pickOpts = [],
    answer = 0,
    guesses = [],
    points = 0,
    matchRound = 0,
    matchScore = 0,
    matchHits = 0,
    end = 0,
    remaining = WORD_LIMIT,
    round = 0,
    roundAdvanceAt = 0;
  let session = 0,
    seq = 0,
    received = 0,
    lastSeen = 0,
    lastOut = 0,
    nextSend = 0;
  let choicesOpen = false;
  let usedWords = [];
  // 自由模式状态：仅好友互加解锁后使用，答案本地保密直至对方点「猜不到」
  let sealed = false,
    editing = false,
    secret = '',
    gaveUp = false,
    seen = false;
  function resetSecret() {
    sealed = editing = gaveUp = seen = false;
    secret = '';
    $('solution').value = '';
    text($('result'), '');
  }
  let custom = false,
    attempt = 0,
    waiting = false,
    currentGuess = '',
    outbox = '',
    delivered = 0;
  const unlocked = () => live() && room?.freeChatUnlocked === true;
  function validGuess(value) {
    return (
      typeof value === 'string' &&
      value.length <= 24 &&
      value.trim().length > 0 &&
      !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value)
    );
  }
  function clearGuess() {
    currentGuess = outbox = '';
    waiting = false;
    $('guess').value = '';
    text($('title'), '');
  }
  let pending = null,
    ack = 0,
    busy = false,
    revision = 0,
    toastTimer,
    previous = -1;
  const live = () => mode === 'duo';
  const pad = () => mode === 'pad';
  const drawing = () => pad() || (phase === PLAY && me === artist && !editing && !sealed);
  const key = () => (live() ? 'duo' : 'solo');
  const seconds = () => Math.ceil(remaining / 1000);
  const word = (i) => dictionary[words[i]] || '';
  const wordInfo = (id) => wordBank[id] || ['', 0, 1];
  const profiles = [{}, {}];

  function peerName() {
    const peer = profiles[1 - me];
    const chars = Array.from(String(peer.nick || peer.name || '伙伴').trim() || '伙伴');
    return chars.length <= 8 ? chars.join('') : chars.slice(0, 7).join('') + '…';
  }
  function text(el, str) {
    const nextStr = String(str);
    if (el && el.textContent !== nextStr) el.textContent = nextStr;
  }
  function toast(message, ms = 2000) {
    clearTimeout(toastTimer);
    text($('toast'), message);
    $('toast').hidden = false;
    toastTimer = setTimeout(() => {
      $('toast').hidden = true;
    }, ms);
  }
  function sound(effect) {
    if (prefs.sound && sdk) void optional(() => sdk.pet.playSfx(effect));
  }
  function save() {
    if (sdk) void optional(() => sdk.storage.set('sketch_v2', { ...prefs }));
  }
  function safeImage(s) {
    return typeof s === 'string' && /^data:image\/(png|webp|jpeg);base64,/i.test(s) ? s : '';
  }

  // ---------- 猫咪头像、彩色画笔与猫爪对齐 ----------
  function updatePets() {
    profiles[me] = { ...pet, ...room?.self };
    profiles[1 - me] = mode === 'solo' || pad() ? {} : room?.peer || {};
    document.querySelectorAll('.face').forEach((face, s) => {
      const p = profiles[s],
        image = face.querySelector('img'),
        fallback = face.querySelector('svg');
      const url = safeImage(p.avatarDataUrl);
      image.hidden = true;
      fallback.style.display = '';
      image.onload = () => {
        if (url) {
          image.hidden = false;
          fallback.style.display = 'none';
        }
      };
      image.onerror = () => {
        image.hidden = true;
        fallback.style.display = '';
      };
      if (url) image.src = url;
      const name = p.nick || p.name || (s === me ? '小黑猫' : mode === 'solo' || pad() ? '橘子' : '伙伴');
      text($('name' + s), String(name).slice(0, 32) + (s === me ? ' · 我' : ''));
    });
    setPaw();
  }
  function activeDrawerSide() {
    return pad() ? me : artist;
  }
  function setPaw() {
    const who = activeDrawerSide();
    const url = safeImage(profiles[who]?.pawDataUrl);
    $('paw').hidden = $('tip').hidden = true;
    const isRight = who === 1;
    $('paw').classList.toggle('right', isRight);
    $('tip').classList.toggle('right', isRight);
    $('paw').onerror = () => {
      $('paw').removeAttribute('src');
      $('paw').hidden = true;
    };
    if (url) $('paw').src = url;
    else $('paw').removeAttribute('src');
  }
  let tipColor = palette[0],
    tipErase = false,
    pawUntil = 0;
  function syncTipVisual(color, isErasing) {
    tipColor = color || palette[0];
    tipErase = !!isErasing;
    $('tipPencil').hidden = tipErase;
    $('tipEraser').hidden = !tipErase;
    if (!tipErase) {
      $('tipLead').setAttribute('fill', tipColor);
      $('tipBody').setAttribute('fill', tipColor === palette[0] ? '#ffcc52' : tipColor);
    }
  }
  function cursor(x, y) {
    const isRight = activeDrawerSide() === 1;
    $('tip').classList.toggle('right', isRight);
    $('tip').hidden = false;
    $('tip').style.left = x / 5.6 + '%';
    $('tip').style.top = y / 3 + '%';
    if ($('paw').hasAttribute('src')) {
      $('paw').classList.toggle('right', isRight);
      $('paw').hidden = false;
      $('paw').style.left = (x + (isRight ? 10 : -10)) / 5.6 + '%';
      $('paw').style.top = (y - 10) / 3 + '%';
    }
    pawUntil = now() + 420;
  }

  // ---------- 笔画压缩编码与抗乱序同步 ----------
  // 每个整数包含 561×301 坐标和可选起笔样式：1..18 为 6色×3粗细，19 为橡皮，0 为连笔
  const UNIT = 170000,
    MAX = 12000,
    widths = [3, 6, 11];
  let ink = 0,
    size = 1,
    erase = false,
    pointer = null,
    lastPoint = 0;
  let path = [],
    version = 0,
    confirmed = 0,
    from = null;
  function validPoint(n) {
    return int(n, 20 * UNIT - 1) && n % UNIT < 561 * 301;
  }
  function mark(n) {
    const style = Math.floor(n / UNIT),
      x = (n % UNIT) % 561,
      y = Math.floor((n % UNIT) / 561);
    if (style) {
      const isErasing = style === 19;
      const col = isErasing ? 'black' : palette[(style - 1) % 6];
      ctx.globalCompositeOperation = isErasing ? 'destination-out' : 'source-over';
      ctx.strokeStyle = col;
      ctx.lineWidth = isErasing ? 25 : widths[Math.floor((style - 1) / 6)];
      syncTipVisual(col, isErasing);
      from = { x, y };
    }
    if (!from) return;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x + 0.001, y);
    ctx.stroke();
    from = { x, y };
  }
  function redraw() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, 560, 300);
    from = null;
    if (phase === WAIT && !pad()) drawCover(ctx);
    else for (const n of path) mark(n);
    $('paw').hidden = $('tip').hidden = true;
  }
  function resetDrawing() {
    pointer = null;
    version = confirmed = 0;
    path = [];
    erase = false;
    syncTipVisual(palette[ink], false);
    redraw();
    setPaw();
    tools();
  }
  function edit(clear) {
    if (!drawing() || !path.length) return;
    pointer = null;
    if (clear) path = [];
    else
      while (path.length && path.pop() < UNIT) {
        /* 退回到上一笔起笔 */
      }
    version++;
    confirmed = 0;
    nextSend = 0;
    redraw();
    tools();
  }
  function append(e, start) {
    if (!drawing() || pointer !== e.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(560, Math.round(((e.clientX - rect.left) * 560) / rect.width)));
    const y = Math.max(0, Math.min(300, Math.round(((e.clientY - rect.top) * 300) / rect.height)));
    if (!start && from && from.x === x && from.y === y) return;
    if (path.length >= MAX) {
      pointer = null;
      toast('画板已满，请撤销或清空');
      return;
    }
    const style = start ? (erase ? 19 : 1 + size * 6 + ink) : 0;
    const n = style * UNIT + y * 561 + x;
    path.push(n);
    mark(n);
    cursor(x, y);
    lastPoint = now();
    if (start) {
      tools();
      nextSend = 0;
    }
  }
  canvas.onpointerdown = (e) => {
    if (!drawing() || pointer !== null || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    append(e, true);
  };
  canvas.onpointermove = (e) => {
    if (now() - lastPoint >= 6) append(e, false);
  };
  canvas.onpointerup = (e) => {
    if (pointer === e.pointerId) {
      append(e, false);
      pointer = null;
    }
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) pointer = null;
  };
  function tools() {
    Array.from($('colors').children).forEach((b, i) =>
      b.setAttribute('aria-pressed', String(i === ink && !erase)),
    );
    $('eraser').setAttribute('aria-pressed', String(erase));
    $('width').querySelector('i').style.width = widths[size] + 2 + 'px';
    $('undoBtn').disabled = $('clearBtn').disabled = !path.length;
    syncTipVisual(palette[ink], erase);
  }
  palette.forEach((color, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = ['墨黑', '珊瑚红', '金黄', '草绿', '海蓝', '紫罗兰'][i];
    b.setAttribute('aria-label', b.title);
    b.style.background = color;
    b.onclick = () => {
      erase = false;
      ink = i;
      tools();
    };
    $('colors').append(b);
  });
  $('width').onclick = () => {
    size = (size + 1) % 3;
    erase = false;
    tools();
  };
  $('eraser').onclick = () => {
    erase = !erase;
    tools();
  };
  $('undoBtn').onclick = () => edit(false);
  $('clearBtn').onclick = () => edit(true);

  // ---------- 单人 24 幅手绘动画 ----------
  let demo = [],
    demoFrame = -1;
  function makeDemo() {
    demo = sketches[words[answer]].slice(1).map((source) => {
      const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      curve.setAttribute('d', source.slice(1));
      return { curve, length: curve.getTotalLength(), color: palette[Number(source[0])] };
    });
    demoFrame = -1;
  }
  function animateDemo() {
    const frame = Math.min(180, Math.floor((SOLO_LIMIT - remaining) / 50));
    if (frame === demoFrame) return;
    demoFrame = frame;
    ctx.clearRect(0, 0, 560, 300);
    ctx.save();
    ctx.translate(145, 22);
    ctx.scale(1.35, 1.35);
    ctx.lineWidth = 5;
    let distance = (frame / 180) * demo.reduce((sum, p) => sum + p.length, 0);
    for (const { curve, length, color } of demo) {
      const n = Math.min(length, distance);
      ctx.strokeStyle = color;
      if (n >= length) ctx.stroke(new Path2D(curve.getAttribute('d')));
      else {
        syncTipVisual(color, false);
        ctx.beginPath();
        let p = curve.getPointAtLength(0);
        ctx.moveTo(p.x, p.y);
        for (let j = 1; j <= n; j++) {
          const q = curve.getPointAtLength(j);
          if (Math.hypot(q.x - p.x, q.y - p.y) > 3) ctx.moveTo(q.x, q.y);
          else ctx.lineTo(q.x, q.y);
          p = q;
        }
        ctx.stroke();
        cursor(145 + p.x * 1.35, 22 + p.y * 1.35);
        break;
      }
      distance -= length;
    }
    ctx.restore();
  }

  // ---------- 180 词抽题与同类别 6 选 1 ----------
  function shuffleArr(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
  function pickCandidateIds() {
    if (usedWords.length > wordBank.length - 24) usedWords = usedWords.slice(-30);
    const avail = (pred) => {
      const list = [];
      for (let i = 0; i < wordBank.length; i++) {
        if (!usedWords.includes(i) && pred(wordBank[i])) list.push(i);
      }
      return list;
    };
    const chosen = [];
    const pickOne = (pool) => {
      const filtered = pool.filter((id) => !chosen.includes(id));
      if (!filtered.length) return -1;
      const pick = filtered[Math.floor(Math.random() * filtered.length)];
      chosen.push(pick);
      return pick;
    };
    // 固定三档梯度：简单(1) + 常规/猫梗(2) + 脑洞/动作(3)
    pickOne(avail((w) => w[2] === 1));
    pickOne(avail((w) => w[2] === 2));
    pickOne(avail((w) => w[2] === 3));
    while (chosen.length < 3) {
      const all = [];
      for (let i = 0; i < wordBank.length; i++) if (!chosen.includes(i)) all.push(i);
      chosen.push(all[Math.floor(Math.random() * all.length)]);
    }
    return chosen;
  }
  function buildSameCategoryChoices(targetId) {
    const cat = wordInfo(targetId)[1];
    const bucket = (categoryBuckets[cat] || []).filter((id) => id !== targetId);
    const distractors = shuffleArr(bucket).slice(0, CHOICE_COUNT - 1);
    const opts = shuffleArr([targetId, ...distractors]);
    return { options: opts, correct: opts.indexOf(targetId) };
  }

  // ---------- 状态机与 3 回合流程 ----------
  function enter(to) {
    if (to === 'duo' && live()) return;
    mode = to;
    me = room?.role === 'guest' && to !== 'solo' && !pad() ? 1 : 0;
    if (!room?.freeChatUnlocked) gameMode = 0;
    resetSecret();
    clearGuess();
    custom = false;
    attempt = delivered = 0;
    phase = WAIT;
    artist = next = ready = points = round = ack = received = nextSend = 0;
    matchRound = matchScore = matchHits = roundAdvanceAt = 0;
    proposal = 2;
    pending = null;
    guesses = [];
    words = [];
    pickOpts = [];
    session = live() && !me ? Date.now() : 0;
    lastSeen = now();
    $('toast').hidden = true;
    $('bubbleBar').hidden = true;
    updatePets();
    resetDrawing();
    ui();
  }

  function startPickPhase(id, mRound, drawer, candidates, time) {
    resetSecret();
    clearGuess();
    custom = false;
    attempt = delivered = 0;
    choicesOpen = false;
    phase = PICK;
    round = id;
    matchRound = mRound;
    artist = drawer;
    pickOpts = candidates.slice();
    words = [];
    answer = 0;
    remaining = time;
    end = now() + time;
    proposal = 2;
    ready = points = roundAdvanceAt = 0;
    guesses = [];
    nextSend = 0;
    if ($('rules').open) $('rules').close();
    $('toast').hidden = true;
    resetDrawing();
    ui();
    if (live()) {
      toast(
        '第 ' +
          matchRound +
          ' / ' +
          TOTAL_ROUNDS +
          ' 回合 · ' +
          (artist === me ? '请你挑一个词来画' : peerName() + '正在挑词…'),
      );
    }
  }

  function startPlayPhase(id, mRound, drawer, options, correct, time, isFree) {
    resetSecret();
    clearGuess();
    custom = isFree;
    attempt = delivered = 0;
    choicesOpen = live() && !isFree; // 联机词库默认直接展 6 选 1 网格；单人默认手输可切看选项
    phase = PLAY;
    round = id;
    matchRound = mRound;
    artist = drawer;
    pickOpts = [];
    words = options.slice();
    answer = correct;
    remaining = time;
    end = now() + time;
    proposal = 2;
    ready = points = roundAdvanceAt = 0;
    guesses = [];
    nextSend = 0;
    if ($('rules').open) $('rules').close();
    $('toast').hidden = true;
    resetDrawing();
    if (!live()) makeDemo();
    ui();
    if (live()) {
      toast(
        '第 ' +
          matchRound +
          ' / ' +
          TOTAL_ROUNDS +
          ' 回合 · ' +
          (artist === me ? '轮到你执笔' : peerName() + '执笔，你来猜'),
      );
    }
  }

  function launchMatch() {
    if (!live()) {
      // 单人模式：从 24 幅手绘动画随机抽题 + 同源 6 选 1
      const options = [];
      while (options.length < CHOICE_COUNT) {
        const x = Math.floor(Math.random() * sketches.length);
        if (!options.includes(x) && x !== previous) options.push(x);
      }
      const correct = Math.floor(Math.random() * CHOICE_COUNT);
      previous = options[correct];
      matchRound = 1;
      matchScore = 0;
      matchHits = 0;
      startPlayPhase(round + 1, 1, 1, options, correct, SOLO_LIMIT, false);
      return;
    }
    if (gameMode === 1 && !unlocked()) gameMode = 0;
    matchRound = 1;
    matchScore = 0;
    matchHits = 0;
    launchDuoRound(1, next);
  }

  function launchDuoRound(mRound, drawer) {
    if (gameMode === 1 && unlocked()) {
      startPlayPhase(round + 1, mRound, drawer, [], 0, FREE_LIMIT, true);
      return;
    }
    const cands = pickCandidateIds();
    startPickPhase(round + 1, mRound, drawer, cands, PICK_LIMIT);
  }

  function commitPickWord(choiceIndex) {
    if (phase !== PICK || !int(choiceIndex, 2) || pickOpts.length !== 3) return;
    const chosenId = pickOpts[choiceIndex];
    if (!int(chosenId, wordBank.length - 1)) return;
    if (!usedWords.includes(chosenId)) usedWords.push(chosenId);
    const built = buildSameCategoryChoices(chosenId);
    startPlayPhase(round, matchRound, artist, built.options, built.correct, WORD_LIMIT, false);
  }

  function finish(score, forcedPhase, remoteMatchScore, remoteMatchHits) {
    if (phase !== PLAY) return;
    clearGuess();
    points = score;
    pointer = null;
    nextSend = 0;
    ready = 0;
    proposal = 2;
    $('paw').hidden = $('tip').hidden = true;
    if (!live()) {
      remaining = 0;
      animateDemo();
      phase = MATCH_DONE;
      matchScore = score;
      matchHits = score > 0 ? 1 : 0;
      next = 1;
    } else {
      if (typeof remoteMatchScore === 'number') {
        matchScore = remoteMatchScore;
        matchHits = remoteMatchHits;
      } else {
        matchScore += score;
        if (score > 0) matchHits += 1;
      }
      next = 1 - artist;
      phase =
        forcedPhase || (matchRound < TOTAL_ROUNDS ? ROUND_DONE : MATCH_DONE);
      if (phase === ROUND_DONE && !me) {
        roundAdvanceAt = now() + (custom && gaveUp ? REVEAL_PAUSE_MS : ROUND_PAUSE_MS);
      }
    }
    if (phase === MATCH_DONE) {
      const bestTarget = live() ? matchScore : points;
      if (bestTarget > prefs[key()]) {
        prefs[key()] = bestTarget;
        save();
      }
    }
    if (!gaveUp) secret = '';
    if (sdk) void optional(() => sdk.pet.react(points ? 'cheer' : 'curious'));
    sound(points ? 'chime' : 'notice');
    ui();
  }

  function judge(side, op, value) {
    if (!unlocked()) return;
    if (!sealed) {
      if (op === OP_FREE_SEAL && side === artist) {
        sealed = true;
        editing = false;
        remaining = FREE_LIMIT;
        end = now() + FREE_LIMIT;
      }
      return;
    }
    remaining = Math.max(0, end - now());
    if (side !== artist && op === OP_FREE_GUESS && !waiting && remaining > 0 && validGuess(value)) {
      attempt++;
      currentGuess = value;
      waiting = true;
      sound('click');
    } else if (side === artist && waiting) {
      if (op === OP_FREE_YES) finish(seconds() + (attempt === 1 ? 20 : 10));
      if (op === OP_FREE_AGAIN) {
        clearGuess();
        if (!remaining) finish(0);
      }
    }
  }

  function apply(side, op, value) {
    if (phase === PICK) {
      if (side === artist && op >= OP_PICK_BASE && op <= OP_PICK_BASE + 2) {
        commitPickWord(op - OP_PICK_BASE);
      }
      nextSend = 0;
      return;
    }
    if (phase === PLAY) {
      if (op === OP_GIVE_UP && side !== artist && (!custom || sealed)) {
        gaveUp = true;
        finish(0);
        return;
      }
      if (custom) return judge(side, op, value);
      const pick = op - OP_CHOICE_BASE;
      if (!int(pick, CHOICE_COUNT) || side === artist || (pick < CHOICE_COUNT && guesses.includes(pick)))
        return;
      remaining = Math.max(0, end - now());
      if (!remaining) {
        finish(0);
        return;
      }
      guesses.push(pick);
      if (pick === answer) {
        const tryBonus = guesses.length === 1 ? 20 : guesses.length === 2 ? 10 : 5;
        const diffBonus = live() && wordInfo(words[answer])[2] === 3 ? 10 : 0;
        finish(seconds() + tryBonus + diffBonus);
      } else if (guesses.length >= MAX_TRIES) finish(0);
      else sound('click');
      nextSend = 0;
      return;
    }
    if (phase === ROUND_DONE) {
      if (op === OP_NEXT_ROUND && live() && matchRound < TOTAL_ROUNDS) {
        launchDuoRound(matchRound + 1, next);
      }
      nextSend = 0;
      return;
    }
    // WAIT 或 MATCH_DONE 阶段
    if (op === OP_TOGGLE_MODE && proposal === 2 && unlocked()) {
      gameMode = gameMode === 0 ? 1 : 0;
      ready = 0;
      nextSend = 0;
      return;
    }
    if (
      phase === MATCH_DONE &&
      proposal === 2 &&
      (op === OP_READY || (op >= OP_REMATCH_ACCEPT && op <= OP_REMATCH_CANCEL))
    ) {
      const mine = 1 << side,
        theirs = 1 << (1 - side);
      if (op === OP_READY && ready === 0) ready = mine;
      else if ((op === OP_READY || op === OP_REMATCH_ACCEPT) && ready === theirs) launchMatch();
      else if (
        (op === OP_REMATCH_DECLINE && ready === theirs) ||
        (op === OP_REMATCH_CANCEL && ready === mine)
      )
        ready = 0;
    } else if (phase === WAIT && op === OP_READY && proposal === 2) {
      ready ^= 1 << side;
      if (ready === 3) launchMatch();
    } else if (op === OP_SWAP && !(phase === MATCH_DONE && ready)) {
      ready = 0;
      if (proposal === 2) proposal = side;
      else if (proposal !== side) {
        next = 1 - next;
        proposal = 2;
      }
    } else if (op === OP_SWAP_CANCEL) {
      proposal = 2;
    }
    nextSend = 0;
  }

  function act(op, value) {
    if (pending) return;
    if (live() && me) {
      pending = [ack + 1, round, op, next, proposal, phase, gameMode];
      if (op === OP_FREE_GUESS && unlocked()) outbox = value;
    } else apply(me, op, value);
    nextSend = 0;
    ui();
  }

  // ---------- 联机同步协议（陌生人房 100% 纯数字零文本） ----------
  function transmit(t) {
    if (!live() || !session || t < nextSend || t - lastOut < 80) return;
    lastOut = t;
    const sending = artist === me && phase >= PLAY;
    const active = phase === PICK || (phase === PLAY && (!custom || sealed)) || phase === ROUND_DONE;
    nextSend = t + (active || pending || (sending && confirmed < path.length) ? 85 : 600);
    const m = { v: 2, h: session, n: ++seq, r: round, u: version, o: sending ? confirmed : path.length };
    if (sending) m.l = path.slice(confirmed, confirmed + 180);
    if (me) m.e = pending || [];
    else
      Object.assign(m, {
        a: ack,
        p: phase,
        d: artist,
        gm: gameMode,
        mr: matchRound,
        mh: matchHits,
        ms: matchScore,
        pk: phase === PICK && artist === 1 ? pickOpts : [],
        w: words,
        c: !custom && phase === PLAY && artist === 0 ? CHOICE_COUNT : answer,
        g: guesses.slice(),
        t: Math.ceil(remaining),
        s: points,
        b: ready,
        x: next,
        y: proposal,
        i: +sealed,
        q: +gaveUp,
      });
    // 自由猜词文本仅在互加好友解锁后发送
    if (custom && unlocked() && phase === PLAY) {
      if (me) {
        if (artist === 1 && waiting && currentGuess) m.k = attempt;
        if (artist === 0 && pending?.[2] === OP_FREE_GUESS && validGuess(outbox)) m.z = outbox;
      } else {
        m.j = attempt;
        m.f = +waiting;
        if (artist === 1 && waiting && delivered < attempt && validGuess(currentGuess)) m.z = currentGuess;
      }
    }
    if (custom && unlocked() && (phase === ROUND_DONE || phase === MATCH_DONE) && gaveUp) {
      if (artist === me && !seen && validGuess(secret)) m.sol = secret;
      if (artist !== me && secret) m.got = 1;
    }
    void optional(() => visit.send(m));
  }

  function syncReveal(m) {
    if ((phase !== ROUND_DONE && phase !== MATCH_DONE) || !custom || !unlocked() || !gaveUp) return;
    if (me === artist && m.got === 1) seen = true;
    if (me !== artist && !secret && validGuess(m.sol)) {
      secret = m.sol;
      nextSend = 0;
    }
  }

  function syncPath(m) {
    if (phase < PLAY || !int(m.u, 1000000) || !int(m.o, MAX)) return;
    if (artist === me) {
      if (m.u === version && m.o <= path.length) confirmed = Math.max(confirmed, m.o);
      return;
    }
    if (
      m.u < version ||
      !Array.isArray(m.l) ||
      m.l.length > 180 ||
      m.o + m.l.length > MAX ||
      !m.l.every(validPoint) ||
      (!m.o && m.l.length && m.l[0] < UNIT)
    )
      return;
    if (m.u > version) {
      if (m.o) return;
      version = m.u;
      path = [];
      redraw();
    }
    if (m.o > path.length) return;
    const chunk = m.l.slice(path.length - m.o);
    for (const n of chunk) {
      path.push(n);
      mark(n);
    }
    if (chunk.length && from && phase === PLAY) cursor(from.x, from.y);
    if (chunk.length) nextSend = 0;
  }

  function snapshot(m) {
    const mustHaveWords = m.gm === 0 && m.p === PLAY;
    return (
      int(m.i, 1) &&
      int(m.q, 1) &&
      int(m.p, MATCH_DONE) &&
      int(m.d, 1) &&
      int(m.gm, 1) &&
      (m.gm === 0 || unlocked()) &&
      int(m.mr, TOTAL_ROUNDS) &&
      int(m.mh, TOTAL_ROUNDS) &&
      int(m.ms, 300) &&
      int(m.b, 3) &&
      int(m.x, 1) &&
      int(m.y, 2) &&
      int(m.a, 1000000) &&
      int(m.s, 95) &&
      int(m.t, WORD_LIMIT) &&
      Array.isArray(m.pk) &&
      (m.pk.length === 0 || (m.pk.length === 3 && m.pk.every((i) => int(i, wordBank.length - 1)))) &&
      Array.isArray(m.w) &&
      (m.p < PLAY
        ? m.w.length === 0
        : mustHaveWords
          ? m.w.length === CHOICE_COUNT
          : m.w.length === 0 || m.w.length === CHOICE_COUNT) &&
      new Set(m.w).size === m.w.length &&
      m.w.every((i) => int(i, wordBank.length - 1)) &&
      (mustHaveWords && m.d === 0 ? m.c === CHOICE_COUNT : int(m.c, CHOICE_COUNT)) &&
      Array.isArray(m.g) &&
      m.g.length <= MAX_TRIES &&
      m.g.every((i) => int(i, CHOICE_COUNT)) &&
      (m.p === WAIT) === (m.r === 0)
    );
  }

  function receive(m) {
    if (
      !live() ||
      !m ||
      m.v !== 2 ||
      !int(m.h, Number.MAX_SAFE_INTEGER) ||
      !m.h ||
      !int(m.n, Number.MAX_SAFE_INTEGER) ||
      !int(m.r, 1000000)
    )
      return;
    if (me) {
      if (m.h < session || !snapshot(m)) return;
      if (m.h > session) {
        if (session) {
          enter('lobby');
          enter('duo');
        }
        session = m.h;
        received = 0;
      }
      if (m.n <= received || m.r < round || (m.r === round && m.p < phase)) return;
      gameMode = m.gm;
      if (m.r > round) {
        matchScore = m.ms;
        matchHits = m.mh;
        if (m.p === PICK) startPickPhase(m.r, m.mr, m.d, m.pk, m.t);
        else if (m.p >= PLAY) {
          startPlayPhase(m.r, m.mr, m.d, m.w, m.c, m.t, m.gm === 1);
        }
      } else if (m.r === round && m.p >= PLAY && phase === PICK) {
        startPlayPhase(m.r, m.mr, m.d, m.w, m.c, m.t, m.gm === 1);
      }
      ack = m.a;
      sealed = !!m.i;
      gaveUp = !!m.q;
      if (sealed) editing = false;
      if (pending && (pending[0] <= ack || pending[1] !== round)) {
        pending = null;
        outbox = '';
      }
      if (custom && m.p === PLAY && unlocked() && int(m.j, 1000000) && int(m.f, 1)) {
        if (!m.f && waiting) {
          clearGuess();
          sound('click');
        }
        if (m.f && artist === 1 && validGuess(m.z)) {
          if (!waiting) sound('click');
          currentGuess = m.z;
        }
        attempt = m.j;
        waiting = !!m.f;
      }
      if (m.g.length > guesses.length && m.p === PLAY) sound('click');
      answer = m.c;
      guesses = m.g.slice();
      remaining = m.t;
      end = now() + remaining;
      if ((m.p === ROUND_DONE || m.p === MATCH_DONE) && phase === PLAY) {
        finish(m.s, m.p, m.ms, m.mh);
      } else if (m.p === MATCH_DONE && phase === ROUND_DONE) {
        phase = MATCH_DONE;
        matchScore = m.ms;
        matchHits = m.mh;
      }
      syncReveal(m);
      matchRound = m.mr;
      matchScore = m.ms;
      matchHits = m.mh;
      next = m.x;
      proposal = m.y;
      ready = m.b;
      syncPath(m);
    } else {
      if (m.h !== session || m.n <= received || m.r !== round || !Array.isArray(m.e)) return;
      syncPath(m);
      syncReveal(m);
      if (custom && unlocked() && artist === 1 && m.k === attempt) delivered = attempt;
      const [id, r, op, x, y, p, gm] = m.e;
      if (m.e.length === 7 && id === ack + 1 && int(op, OP_NEXT_ROUND)) {
        ack = id;
        const okState =
          r === round &&
          phase === p &&
          (op === OP_TOGGLE_MODE
            ? gameMode === gm
            : op >= OP_PICK_BASE
              ? true
              : next === x && proposal === y);
        if (okState) apply(1, op, unlocked() ? m.z : undefined);
        nextSend = 0;
      }
    }
    received = m.n;
    lastSeen = now();
    ui();
  }

  // ---------- 串门房间、加好友与快捷猫语气泡 ----------
  function changeRoom(nextRoom) {
    revision++;
    const changed =
      room?.roomId !== nextRoom?.roomId ||
      room?.role !== nextRoom?.role ||
      room?.peer?.uid !== nextRoom?.peer?.uid;
    room = nextRoom || null;
    if (live() && (custom || gameMode === 1) && (!unlocked() || changed)) {
      gameMode = 0;
      enter(room ? 'lobby' : 'solo');
      toast('房间状态变化，自由画画已结束');
      if (!changed && room) void optional(() => visit.exit('room_changed'));
      if (!changed) return;
    }
    if (!room) {
      gameMode = 0;
      if (mode !== 'solo') {
        enter('solo');
        toast('连接已断开，可单人练习');
      }
      ui();
      return;
    }
    if (changed || room.autoJoined || room.inviting) {
      if (changed && live()) enter('lobby');
      if (room.autoJoined || room.loopback) enter('duo');
      else if (room.inviting && !live()) enter('sent');
      else if (changed) enter('lobby');
    }
    updatePets();
    ui();
  }

  async function control(method, target, arg) {
    if (busy || !room) return;
    busy = true;
    const prev = mode,
      id = room.roomId;
    if (method === 'invite') enter('sent');
    try {
      const result = await visit[method](arg);
      if (result?.ok === false) throw Error();
      if (room?.roomId === id && mode === prev && method !== 'invite') enter(target);
    } catch {
      if (room?.roomId === id) {
        if (method === 'invite' && mode === 'sent') enter(prev);
        toast('操作失败，请重试');
      }
    } finally {
      busy = false;
      ui();
    }
  }
  function leave() {
    if (live()) void optional(() => visit.exit('leave'));
    enter(room ? 'lobby' : 'solo');
  }

  const FALLBACK_PRESETS = [
    { id: 'hi', emoji: '👋', shortLabel: '打招呼' },
    { id: 'focus', emoji: '💪', shortLabel: '一起冲' },
    { id: 'cute', emoji: '✨', shortLabel: '夸可爱' },
    { id: 'coffee', emoji: '☕', shortLabel: '喝口水' },
    { id: 'piano', emoji: '🎹', shortLabel: '约弹琴' },
    { id: 'bye', emoji: '👋', shortLabel: '先撤啦' },
  ];
  function renderBubblePresets(list) {
    const bar = $('bubbleBar');
    bar.replaceChildren();
    const items = Array.isArray(list) && list.length ? list : FALLBACK_PRESETS;
    items.slice(0, 6).forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = (p.emoji || '🐾') + ' ' + (p.shortLabel || p.id);
      b.onclick = () => {
        bar.hidden = true;
        if (!room || !visit?.sendBubble) return;
        void optional(() => visit.sendBubble({ presetId: p.id }));
        toast('已发送猫语：' + (p.shortLabel || p.id), 1400);
      };
      bar.append(b);
    });
  }
  renderBubblePresets(null);
  $('bubbleBtn').onclick = (e) => {
    e.stopPropagation();
    $('bubbleBar').hidden = !$('bubbleBar').hidden;
  };
  document.addEventListener('click', (e) => {
    if (!$('bubbleBar').hidden && !$('bubbleBar').contains(e.target) && e.target !== $('bubbleBtn')) {
      $('bubbleBar').hidden = true;
    }
  });

  function requestOrAcceptFriend() {
    if (!room || !visit) return;
    if (room.freeChatUnlocked || room.friendState === 'friends') return;
    if (room.friendState === 'received') {
      void optional(() => visit.acceptFriend());
      toast('已同意好友申请，解锁自由画画！');
    } else if (room.friendState === 'sent') {
      toast('已发过好友申请，等待对方同意');
    } else {
      void optional(() => visit.requestFriend());
      toast('已发送好友申请，对方同意后即可开启自由模式');
    }
  }
  $('friendBtn').onclick = requestOrAcceptFriend;

  // ---------- 6 选 1 按钮、3 选 1 挑词与模式切换 ----------
  function button(el, label) {
    el.hidden = !label;
    text(el.querySelector('span') || el, label || '');
    el.disabled = busy || !!pending;
  }
  function show(title, sub, primary, other, swap) {
    text($('title'), title);
    text($('sub'), sub);
    button($('primary'), primary);
    button($('other'), other);
    button($('swap'), swap);
  }
  for (let i = 0; i < CHOICE_COUNT; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'option';
    b.onclick = () => act(OP_CHOICE_BASE + i);
    $('choices').append(b);
  }
  function canType() {
    return !live() || unlocked();
  }
  $('typeAgain').onclick = () => {
    choicesOpen = false;
    ui();
    $('guess').focus();
  };
  $('useChoices').onclick = () => {
    choicesOpen = true;
    ui();
  };

  function selectGameMode(targetMode) {
    if (targetMode === 1 && !room?.freeChatUnlocked) {
      requestOrAcceptFriend();
      return;
    }
    if (gameMode === targetMode) return;
    if (live()) {
      if ((phase === WAIT || phase === MATCH_DONE) && proposal === 2) {
        act(OP_TOGGLE_MODE);
      }
      return;
    }
    gameMode = targetMode;
    ui();
  }
  $('modeWord').onclick = () => selectGameMode(0);
  $('modeFree').onclick = () => selectGameMode(1);

  const aliases = {
    小猫: ['猫', '猫咪', '小猫咪'],
    小狗: ['狗', '狗狗'],
    兔子: ['兔', '小兔', '小兔子'],
    雨伞: ['伞'],
    帆船: ['船', '小船'],
    小鱼: ['鱼', '鱼儿'],
    小树: ['树', '大树'],
    花朵: ['花', '小花', '鲜花'],
    汽车: ['车', '小汽车', '轿车'],
    冰淇淋: ['冰激凌', '甜筒'],
    大熊猫: ['熊猫'],
    小鸡: ['鸡'],
    甜甜圈: ['甜圈'],
    荷包蛋: ['煎蛋'],
    闹钟: ['钟', '时钟'],
    自行车: ['单车', '脚踏车'],
    樱桃: ['车厘子'],
    雪人: ['小雪人'],
    汉堡: ['汉堡包'],
    珍珠奶茶: ['奶茶'],
    照相机: ['相机'],
    机械键盘: ['键盘'],
    游戏手柄: ['手柄'],
    咖啡杯: ['咖啡'],
    快递箱: ['纸箱', '箱子'],
  };

  $('submitGuess').onclick = () => {
    if (!canType() || phase !== PLAY || artist === me || pending || choicesOpen || (custom && !sealed))
      return;
    if (custom) {
      const raw = $('guess').value.trim();
      if (!validGuess(raw)) {
        toast('请输入 1 至 24 个字符');
        return;
      }
      if (!waiting && unlocked()) {
        $('guess').value = '';
        act(OP_FREE_GUESS, raw);
      }
      return;
    }
    const value = $('guess').value.normalize('NFKC').replace(/\s+/g, '');
    $('guess').value = '';
    if (!value) {
      toast('先输入一个答案吧');
      return;
    }
    const i = words.findIndex(
      (id) => dictionary[id] === value || aliases[dictionary[id]]?.includes(value),
    );
    if (i >= 0 && guesses.includes(i)) {
      toast('这个答案已经猜过了');
      return;
    }
    act(i < 0 ? OP_CHOICE_BASE + CHOICE_COUNT : OP_CHOICE_BASE + i);
    if (phase === PLAY) $('guess').focus();
  };

  $('complete').onclick = () => {
    if (!path.length) {
      toast('先画点什么吧');
      return;
    }
    pointer = null;
    editing = true;
    ui();
    $('solution').focus();
  };
  $('backDraw').onclick = () => {
    editing = false;
    ui();
  };
  $('seal').onclick = () => {
    if (!unlocked() || !editing || pending || me !== artist) return;
    const value = $('solution').value.trim();
    if (!validGuess(value)) {
      toast('请先写下答案，最多 24 个字符');
      return;
    }
    secret = value;
    $('solution').value = '';
    act(OP_FREE_SEAL);
  };
  for (const [field, buttonId] of [
    ['guess', 'submitGuess'],
    ['solution', 'seal'],
  ]) {
    $(field).onkeydown = (event) => {
      if (event.key === 'Enter' && !event.isComposing && !event.repeat) {
        event.preventDefault();
        $(buttonId).click();
      }
    };
  }
  $('giveUp').onclick = () => act(OP_GIVE_UP);
  $('yes').onclick = () => act(OP_FREE_YES);
  $('again').onclick = () => act(OP_FREE_AGAIN);

  let previousInvite = 0;
  function rematchUI() {
    const invite = live() && phase === MATCH_DONE ? ready : 0;
    const receivedInvite = invite === 1 << (1 - me);
    const notice = $('rematch');
    if (invite !== previousInvite) {
      if (receivedInvite) {
        $('toast').hidden = true;
        sound('notice');
      } else if (!invite && previousInvite && live() && phase === MATCH_DONE) {
        const wasSender = previousInvite === 1 << me;
        toast(wasSender ? '再来一局的邀请已结束' : '再来一局的邀请已取消');
      }
      previousInvite = invite;
    }
    notice.hidden = !receivedInvite;
    text($('rematchText'), receivedInvite ? peerName() + '邀请你再来一局（3 回合）' : '');
  }

  let renderedPickKey = '';
  function renderPickCards() {
    const showPick = live() && phase === PICK && artist === me && pickOpts.length === 3;
    $('pickOverlay').hidden = !showPick;
    if (!showPick) return;
    text($('pickTitle'), '第 ' + matchRound + ' / ' + TOTAL_ROUNDS + ' 回合 · 挑一个词来画');
    text($('pickClock'), seconds() + ' s');
    const pkKey = round + ':' + pickOpts.join(',');
    if (pkKey === renderedPickKey) {
      Array.from($('pickCards').children).forEach((btn) => {
        btn.disabled = !!pending;
      });
      return;
    }
    renderedPickKey = pkKey;
    const box = $('pickCards');
    box.replaceChildren();
    const diffLabels = ['', '简单 ★', '常规 ★★', '脑洞 ★★★ +10'];
    pickOpts.forEach((id, idx) => {
      const info = wordInfo(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick-card' + (info[2] === 3 ? ' hard' : '');
      const tag = document.createElement('span');
      tag.className = 'pick-tag';
      tag.textContent = diffLabels[info[2]] || '常规';
      const w = document.createElement('span');
      w.className = 'pick-word';
      w.textContent = info[0];
      const cat = document.createElement('span');
      cat.className = 'pick-cat';
      cat.textContent = categories[info[1]] || '';
      b.append(tag, w, cat);
      b.onclick = () => act(OP_PICK_BASE + idx);
      box.append(b);
    });
  }

  function ui() {
    const picking = phase === PICK,
      active = phase === PLAY,
      roundDone = phase === ROUND_DONE,
      matchDone = phase === MATCH_DONE,
      done = roundDone || matchDone,
      draw = drawing(),
      partner = 1 - me;
    const drawer = picking || active || done ? artist : live() ? next : 1;
    rematchUI();
    renderPickCards();

    // 顶栏状态与加好友/猫语按钮
    text(
      $('mode'),
      live()
        ? unlocked()
          ? '好友共玩'
          : '双猫联机'
        : pad()
          ? '自由画板'
          : mode === 'solo'
            ? '单人练习'
            : '串门房间',
    );
    $('mode').classList.toggle('live', live());
    $('bubbleBtn').hidden = !room || !visit?.sendBubble;
    const showFriend = !!room && !room.freeChatUnlocked && room.friendState !== 'friends';
    $('friendBtn').hidden = !showFriend;
    if (showFriend) {
      const fs = room.friendState || 'none';
      text(
        $('friendBtn'),
        fs === 'received' ? '🤝 同意好友' : fs === 'sent' ? '⏳ 已申请' : '🤝 加好友',
      );
      $('friendBtn').disabled = fs === 'sent';
    }

    for (let i = 0; i < 2; i++) {
      let role = i === drawer ? '画画' : '猜词';
      const holdsPen = live() && i === drawer;
      $('player' + i).classList.toggle('artist', holdsPen);
      if (holdsPen) role = '本局执笔';
      if (live() && phase === WAIT && ready & (1 << i)) role += ' · 已准备';
      if (pad()) role = i === me ? '自由画画' : '陪你画';
      if (mode === 'solo' && i === partner) role = '电脑猫 · 画画';
      text($('role' + i), role);
    }

    text($('score'), live() ? matchScore : points);
    text(
      $('round'),
      live() && matchRound > 0
        ? '第 ' + matchRound + '/' + TOTAL_ROUNDS + ' 回合 · 最佳 ' + prefs[key()]
        : '最佳 ' + prefs[key()],
    );

    const showBadge = live() && matchRound > 0 && phase !== WAIT;
    $('roundBadge').hidden = !showBadge;
    if (showBadge) {
      text(
        $('roundBadge'),
        '第 ' + matchRound + '/' + TOTAL_ROUNDS + ' 回合 · ' + (gameMode === 1 ? '✏️ 自由' : '🎲 词库'),
      );
    }

    $('controls').classList.toggle('active', picking || active || pad());
    $('board').classList.toggle('draw', draw);
    $('result').hidden = !done;
    if (done && custom) {
      const base = gaveUp
        ? secret
          ? '答案是「' + secret + '」'
          : '正在揭晓答案…'
        : points
          ? '猜对了！ +' + points + ' 分'
          : '时间到啦';
      text(
        $('result'),
        matchDone && live()
          ? '3 回合结束 · 总分 ' + matchScore + '（猜中 ' + matchHits + '/' + TOTAL_ROUNDS + '）· ' + base
          : '第 ' + matchRound + '/' + TOTAL_ROUNDS + ' 回合 · ' + base,
      );
    }
    if (done && !custom) {
      const base =
        (gaveUp
          ? '本回合放弃'
          : points
            ? '猜对了！ +' + points + ' 分'
            : guesses.length >= MAX_TRIES
              ? '机会用完了'
              : '时间到啦') +
        '　答案「' +
        word(answer) +
        '」';
      text(
        $('result'),
        matchDone && live()
          ? '3 回合完结 · 总分 ' + matchScore + '（猜中 ' + matchHits + '/' + TOTAL_ROUNDS + '）· ' + base
          : live()
            ? '第 ' + matchRound + '/' + TOTAL_ROUNDS + ' 回合 · ' + base
            : base,
      );
    }

    text(
      $('hint'),
      picking
        ? artist === me
          ? ''
          : '等待伙伴挑词…'
        : draw
          ? '在这里画出线索'
          : '等待伙伴落笔…',
    );

    const writer = active && artist === me;
    const canGuess = active && !writer && (!custom || sealed);
    $('timer').hidden = !active || (custom && !sealed);
    $('complete').hidden = !(custom && draw);
    $('secretForm').hidden = !editing;
    $('seal').disabled = $('backDraw').disabled = !!pending;
    $('giveUp').hidden = !canGuess;
    $('giveUp').disabled = !!pending;
    const deciding = writer && custom && waiting && !!currentGuess;
    $('judge').hidden = !deciding;
    $('yes').disabled = $('again').disabled = !!pending;
    $('tools').hidden = !draw || deciding;
    $('useChoices').hidden = custom;
    text($('submitGuess'), custom ? '发送' : '猜一下');
    $('guess').placeholder = custom ? '输入猜词，发送给画家' : '输入你的答案';
    const typing = canGuess && canType() && !choicesOpen;
    $('guessForm').hidden = !typing;
    if (!typing) $('guess').value = '';
    $('submitGuess').disabled = $('guess').disabled = !!pending || waiting;
    if (waiting) $('guess').placeholder = '等待画家判断…';
    $('choices').hidden = !canGuess || typing;
    $('typeAgain').hidden = !canGuess || typing || !canType();
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.classList.toggle('has-choices', !$('choices').hidden);

    // 模式切换分段胶囊（大厅 / 准备页 / 3 回合结算页直接显示）
    const canPickMode =
      mode === 'lobby' ||
      (live() && (phase === WAIT || (phase === MATCH_DONE && !ready)) && proposal === 2);
    $('modeSwitch').hidden = !canPickMode;
    if (canPickMode) {
      const canFree = room?.freeChatUnlocked === true;
      $('modeWord').setAttribute('aria-pressed', String(gameMode === 0));
      $('modeFree').setAttribute('aria-pressed', String(gameMode === 1));
      $('modeFree').classList.toggle('locked', !canFree);
      text($('modeFree'), canFree ? '✏️ 自由' : '✏️ 自由 🔒');
      $('modeWord').disabled = busy || !!pending;
      $('modeFree').disabled = busy || !!pending;
    }

    if (picking) {
      show(
        artist === me ? '第 ' + matchRound + '/' + TOTAL_ROUNDS + ' 回合 · 请选词' : peerName() + '正在选词…',
        '3 个梯度任选 1 个，10 秒内确认',
        '',
        '退出',
      );
      return;
    }
    if (active) {
      if (custom) {
        if (editing) show('写下答案', '对方点「猜不到」才会发送', '', '退出');
        else if (writer && sealed && !deciding) show('画好了！', '等待伙伴猜词…', '', '退出');
        else if (!writer && !sealed) show('伙伴正在自由画画', '画好后进入 45 秒猜词', '', '退出');
        else if (deciding) show('伙伴猜「' + currentGuess + '」', '', '', '退出');
        else if (draw) show('自由发挥！画完点「画好了」', '再写下你的答案', '', '退出');
        else if (waiting || pending) show('已发送', '等待画家判断', '', '退出');
        else show(attempt ? '再猜猜看' : '猜猜画的是什么？', '45 秒内可多次猜', '', '退出');
      } else if (draw) {
        const info = wordInfo(words[answer]);
        const triesLeft = MAX_TRIES - guesses.length;
        show(
          '请画「' + info[0] + '」',
          (categories[info[1]] || '') +
            (info[2] === 3 ? ' · 脑洞 +10' : '') +
            (guesses.length ? ' · 伙伴还剩 ' + triesLeft + ' 次机会' : ' · 只画图不写字'),
          '',
          '退出',
        );
      } else {
        const catName = live() && words.length ? categories[wordInfo(words[0])[1]] || '' : '';
        const triesLeft = MAX_TRIES - guesses.length;
        show(
          guesses.length
            ? '再猜一次吧'
            : live()
              ? '同类别 12 选 1' + (catName ? ' · ' + catName : '')
              : '猜猜画的是什么？',
          guesses.length ? '还剩 ' + triesLeft + ' 次机会' : '共 ' + MAX_TRIES + ' 次机会',
          '',
          '退出',
        );
        Array.from($('choices').querySelectorAll('.option')).forEach((b, i) => {
          text(b, word(i));
          b.disabled = !!pending || guesses.includes(i);
        });
      }
      return;
    }
    if (roundDone) {
      const nextTurn = next === me ? '下回合由你执笔' : '下回合由' + peerName() + '执笔';
      show(
        nextTurn + '（第 ' + (matchRound + 1) + '/' + TOTAL_ROUNDS + ' 回合）',
        '即将自动进入下一回合',
        '下一回合',
        '退出',
      );
      return;
    }
    if (pad()) {
      show('自由画板', '画作仅当局展示，不会保存', '', '返回');
    } else if (mode === 'ask') {
      show('伙伴邀请你一起画', '3 回合制 · 词库 / 自由双模式', '接受邀请', '婉拒');
    } else if (mode === 'sent') {
      show('已发出邀请', '等待伙伴加入', '取消邀请');
    } else if (mode === 'lobby') {
      show(
        '一只猫画，一只猫猜',
        gameMode === 1 ? '3 回合 · 自由画画 + 打字猜词' : '3 回合 · 180 词库 12 选 1',
        '邀请伙伴',
        '单人练习',
      );
    } else if (live()) {
      const mine = proposal === me,
        proposed = proposal !== 2;
      if (matchDone && !proposed) {
        const nextTurn = next === me ? '下局先手：你画' : '下局先手：' + peerName() + '画';
        if (ready === 1 << partner) show(nextTurn, '对方邀你再来一局 3 回合', '接受邀请', '婉拒');
        else if (ready === 1 << me) show(nextTurn, '等待对方回应', '取消邀请', '退出');
        else
          show(
            nextTurn,
            gameMode === 1 ? '自由画画 · 3 回合' : '180 词库 12 选 1 · 3 回合',
            '再来一局',
            '退出',
            '交换角色',
          );
        return;
      }
      const modeDesc =
        gameMode === 1
          ? '自由画画 · 3 回合 · 猜词 45 秒'
          : '180 词库 12 选 1 · 3 回合 · 60 秒';
      const detail = proposed
        ? mine
          ? '等待对方同意'
          : '同意后双方换位'
        : ready === 0
          ? modeDesc
          : '等待另一只猫准备';
      const title = proposed
        ? mine
          ? '已提议交换角色'
          : '伙伴想交换角色'
        : next === me
          ? '你画，伙伴猜'
          : '伙伴画，你猜';
      show(
        title,
        detail,
        proposed ? (mine ? '撤回提议' : '同意交换') : ready & (1 << me) ? '取消准备' : '准备开始',
        '退出',
        proposed ? (mine ? '' : '婉拒') : '交换角色',
      );
    } else {
      show(
        matchDone ? '再猜一张？' : '看橘子画画，猜猜是什么？',
        '24 幅手绘简笔画 · 12 选 1 或手输',
        matchDone ? '再来一局' : '开始猜图',
        room ? '邀请伙伴' : '自由画板',
      );
    }
  }

  $('primary').onclick = () => {
    if (mode === 'lobby') return control('invite', 'sent', { v: 2 });
    if (mode === 'sent') return control('cancelInvite', 'lobby');
    if (mode === 'ask') return control('acceptInvite', 'duo');
    if (live() && phase === ROUND_DONE) return act(OP_NEXT_ROUND);
    if (live() && phase === MATCH_DONE && ready)
      return act(ready === 1 << me ? OP_REMATCH_CANCEL : OP_REMATCH_ACCEPT);
    if (live()) return act(proposal === 2 ? OP_READY : proposal === me ? OP_SWAP_CANCEL : OP_SWAP);
    launchMatch();
  };
  $('swap').onclick = () => act(proposal === 2 ? OP_SWAP : OP_SWAP_CANCEL);
  $('other').onclick = () => {
    if (mode === 'ask') return control('declineInvite', 'lobby');
    if (live() && phase === MATCH_DONE && ready === 1 << (1 - me)) return act(OP_REMATCH_DECLINE);
    if (live()) leave();
    else if (mode === 'lobby' || pad() || phase === PLAY) enter('solo');
    else if (room) control('invite', 'sent', { v: 2 });
    else enter('pad');
  };
  $('help').onclick = () => $('rules').showModal();
  $('close').onclick = () => $('rules').close();

  function soundIcon() {
    $('sound')
      .querySelector('use')
      .setAttribute('href', prefs.sound ? '#audio' : '#quiet');
    $('sound').title = prefs.sound ? '关闭音效' : '打开音效';
    $('sound').setAttribute('aria-pressed', String(prefs.sound));
  }
  $('sound').onclick = () => {
    prefs.sound = !prefs.sound;
    soundIcon();
    save();
    sound('click');
  };

  new ResizeObserver(() => {
    const w = Math.max(
      1,
      Math.min($('paper').clientWidth - 6, (($('paper').clientHeight - 6) * 560) / 300),
    );
    $('board').style.width = w + 'px';
    $('board').style.height = (w * 300) / 560 + 'px';
  }).observe($('paper'));

  function tick(t) {
    if (live() && now() - lastSeen > 20000) {
      leave();
      toast('连接超时，请重新邀请');
    }
    if (phase === PICK) {
      remaining = Math.max(0, end - now());
      text($('pickClock'), seconds() + ' s');
      if (!remaining && live() && !me) {
        commitPickWord(0);
      }
    }
    if (phase === PLAY) {
      remaining = custom && !sealed ? FREE_LIMIT : Math.max(0, end - now());
      text($('timer'), seconds() + ' s');
      $('timer').classList.toggle('hurry', remaining < 10000);
      if (!live()) animateDemo();
      if (!remaining && (!live() || !me) && (!custom || !waiting || now() >= end + 5000)) finish(0);
    }
    if (phase === ROUND_DONE && live() && !me && roundAdvanceAt && now() >= roundAdvanceAt) {
      roundAdvanceAt = 0;
      launchDuoRound(matchRound + 1, next);
    }
    $('hint').hidden = !(
      (live() && phase === PICK && artist !== me) ||
      (live() && phase === PLAY && !path.length)
    );
    if (pawUntil && t > pawUntil) {
      $('paw').hidden = $('tip').hidden = true;
      pawUntil = 0;
    }
    transmit(t);
    requestAnimationFrame(tick);
  }

  async function boot() {
    enter('solo');
    soundIcon();
    requestAnimationFrame(tick);
    if (!sdk || !visit) return;
    visit.on('roomChanged', changeRoom);
    visit.on('msg', receive);
    visit.on('invite', () => {
      if (room && !live()) enter('ask');
    });
    visit.on('inviteReply', (e) => {
      if (mode !== 'sent') return;
      if (e?.accept) enter('duo');
      else {
        enter('lobby');
        toast('伙伴暂时不方便');
      }
    });
    visit.on('inviteCancel', () => {
      if (mode === 'ask') enter('lobby');
    });
    visit.on('exit', () => {
      if (live()) {
        enter(room ? 'lobby' : 'solo');
        toast('伙伴已退出');
      }
    });
    visit.on('error', () => toast('联机异常，请检查连接'));
    sdk.on('pet-changed', (meta) => {
      if (!meta) return;
      pet = meta;
      if (room) room = { ...room, self: { ...room.self, ...meta } };
      updatePets();
    });
    const init = await optional(() => sdk.ready());
    const rev = revision;
    const [snapshotRoom, meta, saved, presets] = await Promise.all([
      optional(() => visit.getRoom()),
      optional(() => sdk.pet.getMeta()),
      optional(() => sdk.storage.get('sketch_v2')),
      optional(() => visit.getPresets?.()),
    ]);
    if (presets) renderBubblePresets(presets);
    pet = meta || init?.petMeta || {};
    if (saved) {
      for (const k of ['solo', 'duo']) if (int(saved[k], 300)) prefs[k] = saved[k];
      if (typeof saved.sound === 'boolean') prefs.sound = saved.sound;
    }
    if (rev === revision && (snapshotRoom || (!rev && init?.room))) {
      changeRoom(snapshotRoom || init.room);
    }
    updatePets();
    soundIcon();
    ui();
  }
  void boot();
})();
