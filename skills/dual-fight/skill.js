// Dual-Cat Brawl v2.0 (KCS-DUAL-FIGHT) — KuroCat Skills API v3.1
// Windowless stage-overlay co-op brawl: two real visiting cats crouch, wiggle their butts,
// pounce and swipe paws at each other right on the desktop, with only a compact translucent HUD.
(function () {
  'use strict';

  // =========================================================================
  // 1. Pure fight core (deterministic from a numeric seed; no DOM/SDK access)
  // =========================================================================

  var MAX_HP = 750;
  var RAGE_HP = 150;
  // Extra outward spacing (each cat) so the two stalking/pouncing cats never overlap on screen.
  var STANCE_SPREAD = 0.4;

  // Windup (butt-wiggle stalk), strike (pounce/swipe) and reaction timings in ms.
  var KIND_CFG = {
    slap: { W: 620, strike: 380, react: 420, base: 52, gap: 300 },
    bonk: { W: 650, strike: 400, react: 440, base: 60, gap: 320 },
    lunge: { W: 700, strike: 420, react: 460, base: 70, gap: 360 },
    hook: { W: 650, strike: 400, react: 430, base: 52, gap: 290 },
    tail: { W: 630, strike: 390, react: 430, base: 56, gap: 300 },
    pounce: { W: 780, strike: 470, react: 470, base: 80, gap: 360 },
    fish: { W: 660, strike: 400, react: 440, base: 66, gap: 320 },
    super: { W: 900, strike: 520, react: 560, base: 115, gap: 420 },
    counter: { W: 240, strike: 300, react: 380, base: 42, gap: 260 },
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smooth(e0, e1, x) {
    var k = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
    return k * k * (3 - 2 * k);
  }

  function round3(v) {
    return Math.round(v * 1000) / 1000;
  }

  function otherSide(side) {
    return side === 'h' ? 'g' : 'h';
  }

  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildFight(seed) {
    var s = ((Math.floor(Math.abs(Number(seed) || 1)) >>> 0) || 1) >>> 0;
    var rng = mulberry32(s);
    var hp = { h: MAX_HP, g: MAX_HP };
    var events = [];
    var rageAt = { h: null, g: null };
    var superUsed = { h: false, g: false };
    var combo = { h: 0, g: 0 };
    var comboLast = { h: -99999, g: -99999 };
    var attacker = rng() < 0.5 ? 'h' : 'g';
    var cursor = 140; // earliest time the next windup may start
    var guard = 0;

    function pickKind(idx, atk) {
      if (idx === 0) return 'slap';
      if (rageAt[atk] !== null && !superUsed[atk] && hp[atk] > 0) return 'super';
      var roll = rng();
      if (roll < 0.13) return 'fish';
      if (roll < 0.26) return 'pounce';
      if (roll < 0.4) return 'hook';
      if (roll < 0.53) return 'tail';
      if (roll < 0.68) return 'lunge';
      if (roll < 0.82) return 'bonk';
      return 'slap';
    }

    function pushHit(atk, def, ws, at, kind, opts) {
      opts = opts || {};
      if (def === atk || hp[def] <= 0 || hp[atk] <= 0) return null;
      var cfg = KIND_CFG[kind] || KIND_CFG.slap;
      var isSuper = kind === 'super';
      var isCounter = kind === 'counter';
      var crit =
        opts.crit !== undefined
          ? !!opts.crit
          : !isCounter && !isSuper && rng() < (rageAt[atk] !== null ? 0.24 : 0.16);
      var miss = false;
      if (!opts.forceHit && !crit && !isSuper && !isCounter && events.length > 2 && hp[def] > 14) {
        miss = rng() < 0.12;
      }
      var dmg = 0;
      if (!miss) {
        if (isSuper) dmg = Math.round(cfg.base + rng() * 16 + (hp[atk] <= 60 ? 20 : 0));
        else if (isCounter) dmg = Math.round(cfg.base + rng() * 20);
        else dmg = Math.round(cfg.base + rng() * 22 + (crit ? 30 : 0));
        dmg = Math.max(1, dmg);
        if (dmg >= hp[def]) dmg = hp[def];
      }
      var ev = {
        ws: Math.round(ws),
        t: Math.round(at),
        atk: atk,
        def: def,
        kind: kind,
        hit: !miss,
        crit: crit && !miss,
        dmg: dmg,
        paw: rng() < 0.5 ? 'L' : 'R',
        combo: 0,
        counter: isCounter,
        super: isSuper && !miss,
        triggersRage: null,
        strike: cfg.strike,
        react: cfg.react,
      };
      if (!miss) {
        if (!isCounter) {
          if (at - comboLast[atk] <= 1900) combo[atk] += 1;
          else combo[atk] = 1;
          comboLast[atk] = at;
          ev.combo = combo[atk];
        }
        hp[def] -= dmg;
        if (isSuper) superUsed[atk] = true;
        if (rageAt[def] === null && hp[def] > 0 && hp[def] <= RAGE_HP && !isCounter) {
          rageAt[def] = at + 120;
          ev.triggersRage = def;
        }
      } else {
        combo[atk] = 0;
      }
      events.push(ev);
      return ev;
    }

    while (hp.h > 0 && hp.g > 0 && events.length < 90 && cursor < 42000 && guard < 130) {
      guard++;
      var defender = otherSide(attacker);
      var kind = pickKind(events.length, attacker);
      var cfg = KIND_CFG[kind];
      var raged = rageAt[attacker] !== null && hp[attacker] > 0;
      var W = Math.round(cfg.W * (raged && kind !== 'super' ? 0.86 : 1));
      var ws = Math.round(cursor + 140);
      var at = ws + W;
      var burst = 1;
      if (kind !== 'super' && kind !== 'lunge' && kind !== 'pounce' && events.length > 1) {
        var bRoll = rng();
        burst = bRoll < 0.08 ? 3 : bRoll < 0.34 ? 2 : 1;
      }
      var last = null;
      for (var i = 0; i < burst; i++) {
        if (hp[defender] <= 0) break;
        var evKind = i > 0 ? (rng() < 0.3 ? 'hook' : 'slap') : kind;
        var evWs = i === 0 ? ws : last.t + 40;
        var evAt = i === 0 ? at : last.t + 290;
        var ev = pushHit(attacker, defender, evWs, evAt, evKind, evKind === 'super' ? { forceHit: true } : null);
        if (!ev) break;
        last = ev;
        if (!ev.hit) {
          if (rng() < 0.68 && hp[attacker] > 0 && hp[defender] > 0) {
            // Snappy counter right on top of the whiffed pounce: both cats are briefly animated
            // together (the first one finishing the pounce, the other already winding up), so the
            // outcome stays unpredictable until the very last moment.
            var cw = ev.t + 230;
            var cev = pushHit(defender, attacker, cw, cw + 260, 'counter', { forceHit: true });
            if (cev) last = cev;
          }
          break;
        }
        if (hp[defender] <= 0) break;
      }
      if (!last) break;
      cursor = last.t + last.react + Math.round(rng() * 160);
      if (rng() < (raged ? 0.62 : 0.68)) attacker = defender;
    }

    // Safety finisher: guarantee a KO even if limits were reached first.
    if (hp.h > 0 && hp.g > 0) {
      var finisher = hp.h >= hp.g ? 'h' : 'g';
      var victim = otherSide(finisher);
      var finKind = rageAt[finisher] !== null && !superUsed[finisher] ? 'super' : 'pounce';
      var prevEv = events.length ? events[events.length - 1] : null;
      var fws = prevEv ? prevEv.t + prevEv.react + 180 : 200;
      var fat = fws + KIND_CFG[finKind].W;
      pushHit(finisher, victim, fws, fat, finKind, { forceHit: true, crit: true });
      hp[victim] = 0;
    }

    var koEvent = events[events.length - 1];
    var koAt = koEvent.t + 260;
    var resultAt = koEvent.t + 950;
    var peaceAt = koEvent.t + 3900;
    var endAt = peaceAt + 2500;

    return {
      seed: s,
      maxHp: MAX_HP,
      rageHp: RAGE_HP,
      events: events,
      rageAt: rageAt,
      koAt: koAt,
      resultAt: resultAt,
      peaceAt: peaceAt,
      endAt: endAt,
      winner: koEvent.atk,
      loser: koEvent.def,
      firstImpactAt: events.length ? events[0].t : 1450,
      lastImpactAt: koEvent.t,
    };
  }

  function computeHp(t, tl) {
    var hp = { h: tl.maxHp, g: tl.maxHp };
    if (!tl || !tl.events) return hp;
    for (var i = 0; i < tl.events.length; i++) {
      var ev = tl.events[i];
      if (ev.t > t) break;
      if (ev.hit) hp[ev.def] = Math.max(0, hp[ev.def] - ev.dmg);
    }
    return hp;
  }

  // Choreography for one cat at time t: which built-in KuroCat motion preset to play
  // (stalk = crouch + butt wiggle, pounce = leap & paw swipe, celebrate/catch, bonk)
  // plus a few extra pose-override channels (pushback, dodge hop, rage tremble).
  // faceDir: +1 when this cat faces right (towards its rival on screen), -1 when left.
  function motionForSide(side, t, tl, faceDir) {
    var f = faceDir < 0 ? -1 : 1;
    function ox(v) {
      return round3(clamp(v, -0.4, 0.4));
    }
    // KuroCat's built-in presets already give natural postures (watch = upright alert sit,
    // pounce = leap, bonk = recoil, catch/celebrate = happy). We deliberately do NOT use the
    // built-in `stalk` preset: its baked-in channels (torsoStretchY -0.32 + torsoRumpLift +0.58 +
    // 1.06 rad floor-bow) fold the cat into a head-down butt-up bow that looks crooked at a desk.
    // Instead the butt-wiggle windup is layered on top of `watch` with our own mild channels
    // (small forward crouch + rump wiggle + tail sway). A pose override is not blended 50/50 —
    // the engine converges each supplied channel to the override value — so every override value
    // here is the final pose we want. Distance changes only via lunge/recoil/dodge offsets.
    function wiggleExtra(u, t, raged, over) {
      // Mirrors the built-in stalk cadence (15–25 rad/s snappy claymation butt rock) but keeps the
      // cat upright and compact: no deep bow, no head-down fold.
      var settle = clamp((u - 0.08) / 0.16, 0, 1);
      var phase = t * (0.015 + u * 0.010);
      var snappy = Math.tanh(Math.sin(phase) * 2.1);
      var e = {
        weight: 1,
        pawActive: true,
        rootOffsetX: 0,
        rootOffsetY: -0.05,
        rootPitch: round3(0.16 + (raged ? 0.015 * Math.sin(t * 0.05) : 0)),
        rootYaw: round3(f * 0.16),
        headPitch: -0.14,
        squash: round3(0.08 + (raged ? 0.03 * Math.sin(t * 0.04) : 0)),
        torsoStretchY: -0.1,
        torsoRumpLift: 0.2,
        torsoSlim: 0.02,
        rumpWiggleX: round3(snappy * settle * (0.26 + u * 0.08)),
        tailUpright: 0.4,
        tailX: round3(snappy * settle * 0.24),
        airplaneEars: round3(0.28 + u * 0.25),
        earPerk: 0.12,
      };
      if (over) {
        for (var kk in over) {
          if (Object.prototype.hasOwnProperty.call(over, kk)) e[kk] = over[kk];
        }
      }
      return e;
    }
    if (!tl) {
      return { preset: 'watch', progress: 0.5, facing: f, gazeX: f, gazeYUp: 0.05, velX: 0, velY: 0, extra: null };
    }

    if (t >= tl.koAt) {
      if (t >= tl.peaceAt) {
        var sway = Math.abs(Math.sin((t - tl.peaceAt) * 0.006));
        return {
          preset: 'catch',
          progress: 0.5,
          facing: f,
          gazeX: 0,
          gazeYUp: 0,
          velX: 0,
          velY: 0,
          extra: { weight: 1, rootOffsetY: round3(0.05 * sway) },
        };
      }
      if (side === tl.winner) {
        var hop = Math.abs(Math.sin((t - tl.koAt) * 0.011));
        return {
          preset: 'celebrate',
          progress: 0.5,
          facing: f,
          gazeX: 0,
          gazeYUp: 0.1,
          velX: 0,
          velY: 0,
          extra: { weight: 1, pawActive: true, rootOffsetY: round3(0.16 * hop) },
        };
      }
      return {
        preset: 'bonk',
        progress: 0.5,
        facing: f,
        gazeX: 0,
        gazeYUp: -0.3,
        velX: 0,
        velY: 0,
        extra: {
          weight: 1,
          pawActive: true,
          rootOffsetX: 0,
          rootOffsetY: -0.1,
          airplaneEars: 0.9,
          squash: 0.26,
          tailUpright: 0.1,
          earPerk: -0.3,
        },
      };
    }

    var atkEv = null;
    var defEv = null;
    for (var i = 0; i < tl.events.length; i++) {
      var ev = tl.events[i];
      if (ev.atk === side) {
        if (t >= ev.ws && t < ev.t + ev.strike) atkEv = ev;
      } else if (ev.def === side) {
        if (ev.hit) {
          if (t >= ev.t && t < ev.t + ev.react) defEv = ev;
        } else if (t >= ev.t - 60 && t < ev.t + 320) {
          defEv = ev;
        }
      }
    }
    var raged = tl.rageAt && tl.rageAt[side] !== null && tl.rageAt[side] !== undefined && t >= tl.rageAt[side];

    if (atkEv) {
      if (t < atkEv.t) {
        // Crouch + butt wiggle windup (built-in stalk crouch_wiggle animation)
        var k = clamp((t - atkEv.ws) / Math.max(1, atkEv.t - atkEv.ws), 0, 1);
        var prog = 0.34 + 0.66 * k;
        // stay well spaced out in the compact crouch-wiggle windup; wiggle intensifies with progress
        return {
          preset: 'watch',
          progress: round3(prog),
          facing: f,
          gazeX: f,
          gazeYUp: 0,
          velX: 0,
          velY: 0,
          extra: wiggleExtra(prog, t, raged),
        };
      }
      // Pounce / paw swipe strike: built-in leap/paws + forward lunge toward the rival
      var u = clamp((t - atkEv.t) / Math.max(1, atkEv.strike), 0, 1);
      var push = Math.sin(Math.PI * Math.min(1, u * 1.02));
      var reach = atkEv.super ? 0.34 : atkEv.counter ? 0.18 : atkEv.kind === 'pounce' ? 0.28 : 0.24;
      var extra = { weight: 1, pawActive: true, rootOffsetX: ox(f * reach * push) };
      if (atkEv.super) {
        extra.rootScale = round3(1.05 + 0.08 * push);
      }
      return {
        preset: 'pounce',
        progress: round3(u),
        facing: f,
        gazeX: f,
        gazeYUp: 0,
        velX: round3(f * (0.45 + 0.35 * push)),
        velY: 0,
        extra: extra,
      };
    }

    if (defEv) {
      if (defEv.hit) {
        var dk = clamp((t - defEv.t) / Math.max(1, defEv.react), 0, 1);
        var decay = (1 - dk) * (1 - dk);
        var back = (defEv.super ? 0.34 : defEv.crit ? 0.28 : 0.2) * decay;
        return {
          preset: 'bonk',
          progress: 0.5,
          facing: f,
          gazeX: 0,
          gazeYUp: -0.1,
          velX: round3(-f * (0.3 + 0.3 * decay)),
          velY: 0,
          extra: {
            weight: 1,
            pawActive: true,
            // knocked back: slides away from the rival
            rootOffsetX: ox(-f * back),
            rootOffsetY: round3(-0.04 - 0.12 * decay),
            squash: round3(0.36 * decay),
            airplaneEars: 1,
            tailUpright: round3(0.8 * decay),
          },
        };
      }
      // Dodged: springy hop upward/away from the rival (starts as the paw arrives)
      var dkk = clamp((t - (defEv.t - 60)) / 380, 0, 1);
      var hop = Math.sin(Math.PI * dkk);
      return {
        preset: 'watch',
        progress: 0.3,
        facing: f,
        gazeX: f,
        gazeYUp: 0,
        velX: round3(-f * 0.2 * hop),
        velY: round3(0.2 * hop),
        extra: wiggleExtra(0.5, t, raged, {
          rootOffsetX: ox(-f * 0.22 * hop),
          rootOffsetY: round3(-0.06 + 0.42 * hop),
          rootRoll: round3(-f * 0.12 * hop),
          rumpWiggleX: 0,
        }),
      };
    }

    // While the rival is winding up, the defender ALSO crouches and wiggles its butt (on a slightly
    // desynced rhythm), so both cats are revving at each other and it stays unclear who will
    // actually pounce until the lunge itself.
    if (atkEv === null) {
      var windEv = null;
      for (var j = 0; j < tl.events.length; j++) {
        var we = tl.events[j];
        if (we.def === side && t >= we.ws && t < we.t) windEv = we;
      }
      if (windEv) {
        var fprog = clamp((t - windEv.ws) / Math.max(1, windEv.t - windEv.ws), 0, 1);
        return {
          preset: 'watch',
          progress: round3(0.42 + 0.5 * fprog),
          facing: f,
          gazeX: f,
          gazeYUp: 0,
          velX: 0,
          velY: 0,
          extra: wiggleExtra(0.45 + 0.5 * fprog, t + 230, raged),
        };
      }
    }

    // Neutral: natural alert sitting pose (built-in watch: slight forward lean, perked ears, tail
    // twitch) at the cat's own spot; just a little breathing bob. Distance changes only through
    // lunges / recoils / dodges, never a constant offset.
    var breathe = 0.5 + 0.5 * Math.sin(t * 0.0042 + (side === 'h' ? 0 : 1.8));
    var neutralExtra = { weight: 1, rootOffsetY: round3(-0.015 * breathe) };
    if (raged) {
      neutralExtra.squash = round3(0.04 * Math.sin(t * 0.042));
      neutralExtra.rootScale = 1.03;
    }
    return {
      preset: 'watch',
      progress: 0.5,
      facing: f,
      gazeX: f,
      gazeYUp: 0.04,
      velX: 0,
      velY: 0,
      extra: neutralExtra,
    };
  }

  var Core = {
    MAX_HP: MAX_HP,
    RAGE_HP: RAGE_HP,
    STANCE_SPREAD: STANCE_SPREAD,
    KIND_CFG: KIND_CFG,
    clamp: clamp,
    smooth: smooth,
    otherSide: otherSide,
    mulberry32: mulberry32,
    buildFight: buildFight,
    computeHp: computeHp,
    motionForSide: motionForSide,
  };

  if (typeof window !== 'undefined') {
    window.DualFightCore = Core;
  }
  if (typeof window !== 'undefined' && window.__DF_TEST__) {
    return;
  }

  // =========================================================================
  // 2. Localization (ru / en)
  // =========================================================================

  var STR = {
    ru: {
      nameSelf: 'Твой кот',
      namePeer: 'Соперник',
      resultWin: 'ПОБЕДА!',
      resultLose: 'ПОРАЖЕНИЕ',
      resultWinSub: 'Твой кот победил! 🏆',
      resultLoseSub: 'Сегодня друг оказался шустрее!',
      again: '🔁 Ещё раз',
      close: '✖ Закрыть',
      toastNoRoom: 'Чтобы подраться, зайдите в гости к другу и нажмите плитку «Дуэль котов» в меню взаимодействия.',
      toastWaiting: 'Зовём друга на дуэль…',
      toastBusy: 'Друг сейчас в другом бою. Попробуй чуть позже.',
      toastTimeout: 'Друг не отвечает. Проверь, что у него открыт KuroCat.',
      toastDeclined: 'Друг отклонил вызов.',
      toastPeerLeft: 'Друг вышел из дуэли.',
      toastError: 'Не получилось отправить вызов: {err}',
      hits: ['ХЛОП!', 'ШЛЁП!', 'БАМ!', 'МЯУ!', 'ТЯП!', 'ХВАТЬ!', 'ШМЯК!'],
      crit: 'КРИТ!',
      miss: 'МИМО!',
      super: 'СУПЕР!',
      counter: 'КОНТРА!',
      combo: 'КОМБО x{n}',
      ko: 'K.O.!',
      go: 'БОЙ!',
      barksTaunt: ['Мяу! Погнали!', 'Ну, держись!', 'Хвост на память!'],
      barksCrit: ['Получи!', 'Вот так!', 'Ха! Слабак!'],
      barksCombo: ['Комбо!', 'Серия!', 'Не отставай!'],
      barksRage: ['Гр-р-р! Ярость!', 'Всё, ты меня разозлил!', 'Р-р-р-мяу!'],
      barksSuper: ['Шерстяной вихрь!', 'Удар века!', 'Получай, соперник!'],
      barksWin: ['Победа! Мяу-ха!', 'Я король когтей!', 'Ещё разок?'],
      barksLose: ['Ой-ой-ой...', 'Ну ты и быстрый...', 'Реванш!'],
      barksPeace: ['Мир? Обнимашки!', 'Ладно, ничья дружба!', 'Мурр?'],
    },
    en: {
      nameSelf: 'Your cat',
      namePeer: 'Rival',
      resultWin: 'VICTORY!',
      resultLose: 'DEFEAT',
      resultWinSub: 'Your cat won! 🏆',
      resultLoseSub: 'Your friend was faster today!',
      again: '🔁 Rematch',
      close: '✖ Close',
      toastNoRoom: 'To brawl, visit a friend and tap the Brawl tile in the interaction menu.',
      toastWaiting: 'Calling your friend to brawl…',
      toastBusy: 'Your friend is in another brawl right now. Try a bit later.',
      toastTimeout: 'No answer. Make sure KuroCat is open on your friend\'s PC.',
      toastDeclined: 'Your friend declined the challenge.',
      toastPeerLeft: 'Your friend left the brawl.',
      toastError: 'Could not send the challenge: {err}',
      hits: ['WHAP!', 'BONK!', 'SLAP!', 'MEOW!', 'POW!', 'THWACK!', 'SMACK!'],
      crit: 'CRIT!',
      miss: 'MISS!',
      super: 'SUPER!',
      counter: 'COUNTER!',
      combo: 'COMBO x{n}',
      ko: 'K.O.!',
      go: 'BRAWL!',
      barksTaunt: ['Meow! Let\'s go!', 'Bring it on!', 'Tail\'s ready!'],
      barksCrit: ['Gotcha!', 'Take that!', 'Ha! Weakling!'],
      barksCombo: ['Combo!', 'Flurry!', 'Keep up!'],
      barksRage: ['Grrr! Rage!', 'You made me angry!', 'Rrr-meow!'],
      barksSuper: ['Fur Whirlwind!', 'Paw of the Ages!', 'Take this!'],
      barksWin: ['Victory! Meow-ha!', 'I am the Paw King!', 'Rematch?'],
      barksLose: ['Oof-ouch-ouch...', 'You are too fast...', 'Rematch!'],
      barksPeace: ['Peace? Hugs!', 'Okay, friends again!', 'Purrr?'],
    },
  };

  var LANG = 'ru';

  function T(key) {
    var d = STR[LANG] || STR.ru;
    if (d[key] !== undefined) return d[key];
    if (STR.en[key] !== undefined) return STR.en[key];
    return key;
  }

  function fmt(tpl, vars) {
    var out = String(tpl);
    if (vars) {
      for (var k in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, k)) {
          out = out.split('{' + k + '}').join(String(vars[k]));
        }
      }
    }
    return out;
  }

  function detectLang(code) {
    return /^ru\b/i.test(String(code || '')) ? 'ru' : 'en';
  }

  function pickBark(key, seed) {
    var arr = T(key);
    if (!arr || !arr.length) return '';
    var idx = Math.abs(Math.floor(Number(seed) || 0)) % arr.length;
    return String(arr[idx]).slice(0, 24);
  }

  // Deterministic comic speech lines for both cats (only own-side lines are sent as visit bubbles).
  function buildBarks(tl) {
    var list = [];
    var sd = tl.seed >>> 0;
    list.push({ t: 300, side: 'h', text: pickBark('barksTaunt', sd) });
    list.push({ t: 420, side: 'g', text: pickBark('barksTaunt', sd + 1) });
    var seenRage = { h: false, g: false };
    var seenSuper = false;
    var seenCombo = false;
    var seenCrit = false;
    for (var i = 0; i < tl.events.length; i++) {
      var ev = tl.events[i];
      if (ev.super && !seenSuper) {
        seenSuper = true;
        list.push({ t: Math.max(100, ev.t - 620), side: ev.atk, text: pickBark('barksSuper', sd + i) });
      }
      if (ev.crit && !seenCrit) {
        seenCrit = true;
        list.push({ t: ev.t + 180, side: ev.atk, text: pickBark('barksCrit', sd + i) });
      }
      if (ev.combo >= 3 && !seenCombo) {
        seenCombo = true;
        list.push({ t: ev.t + 140, side: ev.atk, text: pickBark('barksCombo', sd + i) });
      }
      if (ev.triggersRage === 'h' && !seenRage.h) {
        seenRage.h = true;
        list.push({ t: ev.t + 300, side: 'h', text: pickBark('barksRage', sd + i) });
      }
      if (ev.triggersRage === 'g' && !seenRage.g) {
        seenRage.g = true;
        list.push({ t: ev.t + 300, side: 'g', text: pickBark('barksRage', sd + i) });
      }
    }
    list.push({ t: tl.koAt + 160, side: tl.winner, text: pickBark('barksWin', sd) });
    list.push({ t: tl.koAt + 640, side: tl.loser, text: pickBark('barksLose', sd) });
    list.push({ t: tl.peaceAt + 120, side: 'h', text: pickBark('barksPeace', sd) });
    list.push({ t: tl.peaceAt + 640, side: 'g', text: pickBark('barksPeace', sd + 1) });
    list.sort(function (a, b) {
      return a.t - b.t;
    });
    return list;
  }

  // =========================================================================
  // 3. Runtime state & SDK helpers
  // =========================================================================

  var SDK = typeof window !== 'undefined' && window.KuroSkill ? window.KuroSkill : null;

  var LEAD_MS = 2400;
  var COUNT_STEP_MS = 800;
  var CHALLENGE_TIMEOUT_MS = 12000;
  var POSE_INTERVAL_MS = 60;
  var RESULT_AUTOCLOSE_MS = 14000;

  var els = {};
  var initInfo = null;
  var petMeta = { name: '', breed: '', avatarDataUrl: '' };
  var currentRoom = null;
  var phase = 'boot'; // boot | waiting | idle | challenging | arena | countdown | fight | result | done
  var fight = null;
  var resultRecorded = false;
  var stats = { w: 0, l: 0, streak: 0, best: 0 };
  var inviteTimer = null;
  var overallTimer = null;
  var handshakeTimer = null;
  var retryTimer = null;
  var poseTimer = null;
  var poseBusy = false;
  var resultCloseTimer = null;
  var helloTimer = null;
  var inviteCancelled = false;
  var inviteAccepted = false;
  // Layout per PC: false = own cat sits on the LEFT of the visiting guest, true = own cat is on the RIGHT.
  // Loaded from skill storage key df_layout_v1 ({ ownRight: true/false }).
  var ownRight = false;
  var lastBarkAt = 0;
  var lastSfxAt = 0;
  var lastVfxAt = 0;

  var audioCtx = null;
  var tickTimer = null;
  var rafStarted = false;
  var hostAutoStarted = false;
  var closing = false;

  function nowMs() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  function randomSeed() {
    var s = Math.floor(Math.random() * 0x7fffffff) ^ Math.floor(nowMs() * 1000);
    return (s & 0x7fffffff) || 1;
  }

  function callSdk(fn) {
    try {
      var p = fn();
      if (p && typeof p.then === 'function') {
        return p.then(
          function (v) {
            return v;
          },
          function () {
            return undefined;
          }
        );
      }
      return Promise.resolve(p);
    } catch (e) {
      return Promise.resolve(undefined);
    }
  }

  function sendVisit(payload) {
    if (!SDK || !SDK.visit || !currentRoom) return;
    callSdk(function () {
      return SDK.visit.send(payload);
    });
  }

  function isRoomHost() {
    return Boolean(currentRoom && currentRoom.role === 'host');
  }

  function peerNick() {
    if (currentRoom && currentRoom.peer && currentRoom.peer.nick && String(currentRoom.peer.nick).trim()) {
      return String(currentRoom.peer.nick).trim();
    }
    return T('namePeer');
  }

  function vfx(kind, x, y, color) {
    var n = nowMs();
    if (n - lastVfxAt < 90) return;
    lastVfxAt = n;
    if (SDK && SDK.overlay && SDK.overlay.spawnVfx) {
      callSdk(function () {
        return SDK.overlay.spawnVfx({ kind: kind, x: x, y: y, color: color });
      });
    }
  }

  // =========================================================================
  // 4. Tiny WebAudio synth (layered on top of KuroCat's built-in SFX)
  // =========================================================================

  function getAudio() {
    if (typeof window === 'undefined') return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AC();
      } catch (e) {
        audioCtx = null;
      }
    }
    return audioCtx;
  }

  function synthTone(ac, t0, f0, f1, dur, type, vol) {
    var o = ac.createOscillator();
    var g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) {
      try {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      } catch (e) {}
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.04);
  }

  function synthNoise(ac, t0, dur, vol, freq) {
    var len = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buf;
    var f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 900;
    f.Q.value = 0.8;
    var g = ac.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start(t0);
  }

  function synth(name) {
    try {
      var ac = getAudio();
      if (!ac) return;
      if (ac.state === 'suspended' && ac.resume) {
        try {
          ac.resume();
        } catch (e0) {}
      }
      var t0 = ac.currentTime + 0.005;
      switch (name) {
        case 'count':
          synthTone(ac, t0, 620, 620, 0.09, 'square', 0.07);
          break;
        case 'go':
          synthTone(ac, t0, 520, 780, 0.16, 'sawtooth', 0.09);
          synthTone(ac, t0 + 0.1, 780, 1180, 0.2, 'sawtooth', 0.09);
          break;
        case 'hit':
          synthNoise(ac, t0, 0.09, 0.28, 720);
          synthTone(ac, t0, 170, 70, 0.11, 'sine', 0.3);
          break;
        case 'crit':
          synthNoise(ac, t0, 0.11, 0.3, 1500);
          synthTone(ac, t0, 900, 260, 0.14, 'square', 0.12);
          synthTone(ac, t0 + 0.03, 1320, 1320, 0.16, 'triangle', 0.1);
          break;
        case 'meow':
          synthTone(ac, t0, 640, 960, 0.16, 'sawtooth', 0.06);
          synthTone(ac, t0 + 0.14, 960, 520, 0.16, 'sawtooth', 0.055);
          break;
        case 'whoosh':
          synthNoise(ac, t0, 0.2, 0.16, 2200);
          break;
        case 'counter':
          synthTone(ac, t0, 760, 760, 0.07, 'square', 0.1);
          synthTone(ac, t0 + 0.07, 1080, 1080, 0.09, 'square', 0.1);
          break;
        case 'combo':
          synthTone(ac, t0, 1180, 1180, 0.06, 'triangle', 0.09);
          synthTone(ac, t0 + 0.06, 1560, 1560, 0.07, 'triangle', 0.08);
          break;
        case 'rage':
          synthTone(ac, t0, 95, 150, 0.4, 'sawtooth', 0.14);
          synthNoise(ac, t0, 0.35, 0.12, 320);
          break;
        case 'super':
          synthNoise(ac, t0, 0.36, 0.36, 420);
          synthTone(ac, t0, 120, 55, 0.36, 'sine', 0.34);
          synthTone(ac, t0 + 0.08, 660, 1320, 0.3, 'sawtooth', 0.1);
          break;
        case 'ko':
          synthNoise(ac, t0, 0.25, 0.4, 260);
          synthTone(ac, t0, 85, 38, 0.4, 'sine', 0.36);
          synthTone(ac, t0 + 0.05, 990, 220, 0.24, 'square', 0.06);
          break;
        case 'win':
          synthTone(ac, t0, 523, 523, 0.16, 'triangle', 0.11);
          synthTone(ac, t0 + 0.11, 659, 659, 0.16, 'triangle', 0.11);
          synthTone(ac, t0 + 0.22, 784, 784, 0.18, 'triangle', 0.11);
          synthTone(ac, t0 + 0.35, 1047, 1047, 0.3, 'triangle', 0.12);
          break;
        case 'peace':
          synthTone(ac, t0, 660, 660, 0.18, 'sine', 0.07);
          synthTone(ac, t0 + 0.14, 880, 880, 0.22, 'sine', 0.07);
          break;
      }
    } catch (e) {}
  }

  function sfx(name, force) {
    var n = nowMs();
    if (!force && n - lastSfxAt < 840) return;
    lastSfxAt = n;
    if (SDK && SDK.pet && SDK.pet.playSfx) {
      callSdk(function () {
        return SDK.pet.playSfx(name);
      });
    }
    var map = { land: 'hit', meow: 'crit', chime: 'win', click: 'count', notice: 'go' };
    synth(map[name] || name);
  }

  // =========================================================================
  // 5. Stage overlay bounds / click-through / close
  // =========================================================================

  function acquireStage() {
    if (SDK && SDK.stage && SDK.stage.acquire) {
      callSdk(function () {
        return SDK.stage.acquire({ restoreOnRelease: true, hidePeripherals: false });
      });
    }
  }

  function releaseStage() {
    if (SDK && SDK.stage && SDK.stage.release) {
      callSdk(function () {
        return SDK.stage.release();
      });
    }
  }

  // NOTE: programmatic window moving does NOT seat the cats together in KuroCat 5.2.7:
  // when the main window moves, the independent guest window re-docks beside it (both move together).
  // Shared-keyboard seating is KuroCat's own pose menu ("靠键盘" / co-type); the skill plays its
  // fight on top of whatever pose the visit is already in, without moving windows or nudging cats.
  function seatCats() {}
  function unseatCats() {}

  // v2.0.1 runs in the compact interactive strip mode: no overlay window positioning or click-through.
  function setClickThrough(_ignore) {}

  function layoutOverlay() {}

  function closeOverlay() {
    if (closing) return;
    closing = true;
    cleanupRuntime();
    if (SDK && SDK.window && SDK.window.close) {
      callSdk(function () {
        return SDK.window.close();
      });
    }
  }

  function clearHelloTimer() {
    if (helloTimer !== null) {
      clearInterval(helloTimer);
      helloTimer = null;
    }
  }

  function cleanupRuntime() {
    clearInviteTimer();
    clearOverallTimer();
    stopHandshake();
    clearHelloTimer();
    stopPoseLoop();
    unseatCats();
    if (resultCloseTimer !== null) {
      clearTimeout(resultCloseTimer);
      resultCloseTimer = null;
    }
    if (SDK && SDK.pet && SDK.pet.clearPose) {
      try {
        SDK.pet.clearPose();
      } catch (e) {}
    }
    if (SDK && SDK.visit && SDK.visit.clearPeerPose) {
      try {
        SDK.visit.clearPeerPose();
      } catch (e2) {}
    }
    releaseStage();
  }

  // =========================================================================
  // 6. Pose / motion driving
  // =========================================================================

  function stopPoseLoop() {
    if (poseTimer !== null) {
      clearInterval(poseTimer);
      poseTimer = null;
    }
    poseBusy = false;
  }

  function startPoseLoop() {
    stopPoseLoop();
    poseTimer = setInterval(poseTick, POSE_INTERVAL_MS);
  }

  function clearPoseAll() {
    stopPoseLoop();
    if (SDK && SDK.pet && SDK.pet.clearPose) {
      callSdk(function () {
        return SDK.pet.clearPose();
      });
    }
    if (SDK && SDK.visit && SDK.visit.clearPeerPose) {
      callSdk(function () {
        return SDK.visit.clearPeerPose();
      });
    }
  }

  function faceDirFor(side) {
    // NOTE: in KuroCat's 3D engine `facing`/`gazeX` are mirrored relative to screen coordinates
    // (facing +1 turns the cat toward screen-LEFT, -1 toward screen-RIGHT; same for gazeX and the
    // pounce paw reach which is offset by facing). The own cat sits on the right when ownRight is
    // set, so to face/gaze/reach at the rival on the left it needs +1; the guest on the left needs -1.
    var ownDir = ownRight ? 1 : -1;
    return fight && side === fight.ownSide ? ownDir : -ownDir;
  }

  function motionParamsFor(side, t) {
    var tl = fight.tl;
    var dir = faceDirFor(side);
    if (t < 0) {
      // Countdown: BOTH cats crouch and wiggle their butts together, the wiggle ramping up to
      // "БОЙ!" — nobody can tell who will strike first until the very last moment.
      var k = clamp(1 + t / LEAD_MS, 0, 1);
      var f = dir < 0 ? -1 : 1;
      var cu = 0.42 + 0.52 * k;
      var settle = clamp((cu - 0.08) / 0.16, 0, 1);
      var snappy = Math.tanh(Math.sin(t * (0.015 + cu * 0.010)) * 2.1);
      return {
        preset: 'watch',
        progress: round3(cu),
        facing: dir,
        gazeX: dir,
        gazeYUp: 0.04,
        velX: 0,
        velY: 0,
        extra: {
          weight: 1,
          pawActive: true,
          rootOffsetX: 0,
          rootOffsetY: -0.05,
          rootPitch: 0.16,
          rootYaw: round3(f * 0.16),
          headPitch: -0.14,
          squash: 0.08,
          torsoStretchY: -0.1,
          torsoRumpLift: 0.2,
          torsoSlim: 0.02,
          rumpWiggleX: round3(snappy * settle * (0.26 + cu * 0.08)),
          tailUpright: 0.4,
          tailX: round3(snappy * settle * 0.24),
          airplaneEars: round3(0.28 + cu * 0.25),
          earPerk: 0.12,
        },
      };
    }
    return motionForSide(side, t, tl, dir);
  }

  var lastMotionInfo = { own: { key: '', at: 0 }, peer: { key: '', at: 0 } };

  function driveMotion(own, m) {
    if (!own && !(fight && fight.mode === 'online')) return;
    var opts = {
      facing: m.facing,
      progress: m.progress,
      velX: m.velX,
      velY: m.velY,
      gazeX: m.gazeX,
      gazeYUp: m.gazeYUp,
    };
    var extra = m.extra ? Object.assign({ weight: 1 }, m.extra) : null;
    var info = own ? lastMotionInfo.own : lastMotionInfo.peer;
    var n = nowMs();
    var key = m.preset + '|' + m.facing;
    // playMotion resets skillPoseOverride each time it is handled, so only re-send it when the motion
    // state really changes (or every tick for pounce, which needs its progress animated).
    var sendMotion = key !== info.key || m.preset === 'pounce' || n - info.at > 350;
    if (own) {
      if (sendMotion && SDK.pet && SDK.pet.playMotion) {
        info.key = key;
        info.at = n;
        callSdk(function () {
          return SDK.pet.playMotion(m.preset, opts);
        });
      }
      if (extra && SDK.pet && SDK.pet.setPose) {
        callSdk(function () {
          return SDK.pet.setPose(extra);
        });
      }
    } else if (SDK.visit) {
      if (sendMotion && SDK.visit.playPeerMotion) {
        info.key = key;
        info.at = n;
        callSdk(function () {
          return SDK.visit.playPeerMotion(m.preset, opts);
        });
      }
      if (extra && SDK.visit.setPeerPose) {
        callSdk(function () {
          return SDK.visit.setPeerPose(extra);
        });
      }
    }
  }

  function poseTick() {
    if (!fight || poseBusy) return;
    var t = nowMs() - fight.startAt;
    if (t < -LEAD_MS - 400 || t >= fight.tl.endAt) return;
    poseBusy = true;
    try {
      var ownSide = fight.ownSide;
      var peerSide = otherSide(ownSide);
      driveMotion(true, motionParamsFor(ownSide, t));
      driveMotion(false, motionParamsFor(peerSide, t));
    } finally {
      poseBusy = false;
    }
  }

  // =========================================================================
  // 7. Protocol / session lifecycle
  // =========================================================================

  function clearInviteTimer() {
    if (inviteTimer !== null) {
      clearTimeout(inviteTimer);
      inviteTimer = null;
    }
  }

  function clearOverallTimer() {
    if (overallTimer !== null) {
      clearTimeout(overallTimer);
      overallTimer = null;
    }
  }

  function stopHandshake() {
    if (handshakeTimer !== null) {
      clearInterval(handshakeTimer);
      handshakeTimer = null;
    }
    if (retryTimer !== null) {
      clearInterval(retryTimer);
      retryTimer = null;
    }
  }

  function resetToIdle() {
    clearInviteTimer();
    clearOverallTimer();
    stopHandshake();
    clearHelloTimer();
    if (resultCloseTimer !== null) {
      clearTimeout(resultCloseTimer);
      resultCloseTimer = null;
    }
    clearPoseAll();
    unseatCats();
    releaseStage();
    fight = null;
    phase = currentRoom ? 'idle' : 'waiting';
  }

  function scheduleClose(ms) {
    if (resultCloseTimer !== null) clearTimeout(resultCloseTimer);
    resultCloseTimer = setTimeout(function () {
      resultCloseTimer = null;
      closeOverlay();
    }, ms);
  }

  function showToast(text) {
    if (els.toast && els.toastText) {
      els.toastText.textContent = text || '';
      els.toast.classList.toggle('hidden', !text);
    }
  }

  function hideToast() {
    if (els.toast) els.toast.classList.add('hidden');
  }

  function startArenaHandshake() {
    stopHandshake();
    if (isRoomHost()) {
      sendVisit({ t: 'f_req' });
      handshakeTimer = setInterval(function () {
        if (phase !== 'arena') return;
        sendVisit({ t: 'f_req' });
      }, 600);
    } else {
      sendVisit({ t: 'f_ready' });
      handshakeTimer = setInterval(function () {
        if (phase !== 'arena') return;
        sendVisit({ t: 'f_ready' });
      }, 500);
    }
    overallTimer = setTimeout(function () {
      overallTimer = null;
      if (phase === 'arena' || phase === 'challenging') {
        stopHandshake();
        sendVisit({ t: 'f_bye' });
        resetToIdle();
        showToast(T('toastTimeout'));
        scheduleClose(2600);
      }
    }, CHALLENGE_TIMEOUT_MS);
  }

  function enterArenaPending() {
    if (!currentRoom || !SDK || !SDK.visit) {
      showToast(T('toastNoRoom'));
      scheduleClose(3600);
      return;
    }
    clearInviteTimer();
    clearOverallTimer();
    stopHandshake();
    clearPoseAll();
    hideToast();
    hideResult();
    fight = null;
    phase = 'arena';
    startArenaHandshake();
  }

  function challenge() {
    if (!SDK || !SDK.visit || !currentRoom) {
      showToast(T('toastNoRoom'));
      scheduleClose(4200);
      return;
    }
    if (phase === 'challenging' || phase === 'arena' || phase === 'countdown' || phase === 'fight') return;
    clearPoseAll();
    hideResult();
    hideToast();
    if (resultCloseTimer !== null) {
      clearTimeout(resultCloseTimer);
      resultCloseTimer = null;
    }
    clearHelloTimer();
    inviteCancelled = false;
    inviteAccepted = false;
    fight = null;
    phase = 'challenging';
    sendVisit({ t: 'f_challenge' });
    if (isRoomHost()) sendVisit({ t: 'f_req' });
    else sendVisit({ t: 'f_ready' });
    retryTimer = setInterval(function () {
      if (phase !== 'challenging') return;
      sendVisit({ t: 'f_challenge' });
      if (isRoomHost()) sendVisit({ t: 'f_req' });
      else sendVisit({ t: 'f_ready' });
    }, 750);
    overallTimer = setTimeout(function () {
      overallTimer = null;
      if (phase === 'challenging' || phase === 'arena') {
        stopHandshake();
        sendVisit({ t: 'f_bye' });
        resetToIdle();
        showToast(T('toastTimeout'));
        scheduleClose(2800);
      }
    }, CHALLENGE_TIMEOUT_MS);
  }

  function startFightAsHost() {
    if (!isRoomHost() || !currentRoom) return;
    if (phase !== 'arena' && phase !== 'challenging') return;
    clearInviteTimer();
    clearOverallTimer();
    stopHandshake();
    var seed = randomSeed();
    sendVisit({ t: 'f_start', s: seed, l: LEAD_MS });
    beginFight(seed, LEAD_MS + 80, 'online');
  }

  function beginFight(seed, lead, mode) {
    clearInviteTimer();
    clearOverallTimer();
    stopHandshake();
    clearHelloTimer();
    stopPoseLoop();
    var tl = buildFight(seed);
    var ownSide = isRoomHost() ? 'h' : 'g';
    fight = {
      tl: tl,
      seed: tl.seed,
      mode: mode,
      ownSide: ownSide,
      startAt: nowMs() + Math.max(300, Number(lead) || 0),
      effectIdx: 0,
      barks: buildBarks(tl),
      barkIdx: 0,
      resultShown: false,
      ended: false,
      koFx: false,
      peaceFx: false,
      goFx: false,
      lastCount: 0,
    };
    resultRecorded = false;
    lastBarkAt = 0;
    lastMotionInfo.own = { key: '', at: 0 };
    lastMotionInfo.peer = { key: '', at: 0 };
    phase = 'countdown';
    acquireStage();
    startPoseLoop();
    setTimeout(function () {
      if (fight && (phase === 'countdown' || phase === 'fight' || phase === 'result')) seatCats();
    }, 170);
  }

  function recordResultOnce() {
    if (resultRecorded || !fight || fight.mode !== 'online') return;
    resultRecorded = true;
    if (fight.tl.winner === fight.ownSide) {
      stats.w += 1;
      stats.streak = (stats.streak || 0) + 1;
      if (stats.streak > (stats.best || 0)) stats.best = stats.streak;
    } else {
      stats.l += 1;
      stats.streak = 0;
    }
    if (SDK && SDK.storage && SDK.storage.set) {
      callSdk(function () {
        return SDK.storage.set('df_stats_v1', { w: stats.w, l: stats.l, streak: stats.streak, best: stats.best });
      });
    }
  }

  function fireFightEffects(t) {
    if (!fight) return;
    var tl = fight.tl;
    while (fight.effectIdx < tl.events.length && tl.events[fight.effectIdx].t <= t) {
      var ev = tl.events[fight.effectIdx];
      fight.effectIdx++;
      if (ev.hit) {
        if (ev.super) {
          sfx('meow', true);
          synth('super');
        } else if (ev.crit) {
          sfx('meow', false);
        } else {
          sfx('land', false);
        }
        if (ev.counter) synth('counter');
        if (ev.combo >= 2 && ev.combo <= 4) synth('combo');
        if (ev.triggersRage) {
          synth('rage');
          if (ev.triggersRage === fight.ownSide) vfx('exclamation', 0.5, 0.3, '#fb7185');
        }
        if (ev.def === fight.ownSide) vfx('bonk', 0.5, 0.34, '#fb923c');
        else if (ev.atk === fight.ownSide) {
          vfx(ev.super || ev.crit ? 'star' : 'spark', 0.56, 0.36, ev.crit || ev.super ? '#fde047' : '#fca5a5');
        }
      } else {
        synth('whoosh');
        if (ev.def === fight.ownSide) vfx('sweat', 0.44, 0.3, '#7dd3fc');
        else vfx('dust', 0.5, 0.42, '#93c5fd');
      }
    }
    if (fight.barks) {
      while (fight.barkIdx < fight.barks.length && fight.barks[fight.barkIdx].t <= t) {
        var bk = fight.barks[fight.barkIdx];
        fight.barkIdx++;
        if (bk.side === fight.ownSide && fight.mode === 'online' && currentRoom) {
          var bn = nowMs();
          if (bn - lastBarkAt >= 1150) {
            lastBarkAt = bn;
            if (SDK && SDK.visit && SDK.visit.sendBubble) {
              (function (txt) {
                callSdk(function () {
                  return SDK.visit.sendBubble({ text: txt });
                });
              })(bk.text);
            }
          }
        }
      }
    }
    if (t >= tl.koAt && !fight.koFx) {
      fight.koFx = true;
      sfx('chime', true);
      synth('ko');
      vfx('star', 0.5, 0.28, '#fde047');
    }
    if (t >= tl.peaceAt && !fight.peaceFx) {
      fight.peaceFx = true;
      synth('peace');
      vfx('heart', 0.5, 0.26, '#fb7185');
    }
  }

  function onResultShown() {
    if (!fight) return;
    if (phase === 'fight' || phase === 'countdown' || phase === 'arena') phase = 'result';
    recordResultOnce();
  }

  function tick() {
    if (!fight) return;
    var t = nowMs() - fight.startAt;
    var tl = fight.tl;

    if (phase === 'countdown' && t >= 0) {
      phase = 'fight';
      hideToast();
    }
    if (t < 0 && t >= -LEAD_MS - 250) {
      var n = Math.min(3, Math.ceil(-t / COUNT_STEP_MS));
      if (n >= 1 && n <= 3 && n !== fight.lastCount) {
        fight.lastCount = n;
        sfx('click', true);
      }
    }
    if (t >= 0 && !fight.goFx) {
      fight.goFx = true;
      sfx('notice', true);
    }
    if (t >= 0 && !fight.ended) fireFightEffects(t);
    updateHpDom(t);

    if (t >= tl.resultAt && !fight.resultShown) {
      fight.resultShown = true;
      onResultShown();
    }
    if (t >= tl.endAt && !fight.ended) {
      fight.ended = true;
      stopPoseLoop();
      clearPoseAll();
      unseatCats();
      releaseStage();
      clearHelloTimer();
      clearOverallTimer();
      stopHandshake();
      fight = null;
      phase = currentRoom ? 'idle' : 'waiting';
      inviteAccepted = false;
      inviteCancelled = false;
      hideToast();
      // BOTH PCs keep the tiny strip alive as a listener: whoever taps the «🐾 Драться» tile next
      // gets an instant auto-accept on the other PC (no KuroCat invite card / no manual click).
    }
  }

  function startRelayKeepAlive() {
    setInterval(function () {
      if (!currentRoom || !SDK || !SDK.visit || !SDK.visit.send) return;
      sendVisit({ t: 'f_ka' });
    }, 6500);
  }

  // =========================================================================
  // 8. Incoming protocol events
  // =========================================================================

  function onPluginInvite() {
    if (!currentRoom) return;
    if (phase === 'idle' || phase === 'waiting' || phase === 'result') {
      if (!inviteAccepted) {
        inviteAccepted = true;
        if (SDK && SDK.visit && SDK.visit.acceptInvite) {
          callSdk(function () {
            return SDK.visit.acceptInvite();
          });
        }
      }
      // Announce to the inviter's skill that our listener is already here:
      // it cancels the pending invite card and starts the handshake immediately.
      clearHelloTimer();
      sendVisit({ t: 'f_ready' });
      helloTimer = setInterval(function () {
        if (!currentRoom) {
          clearHelloTimer();
          return;
        }
        if (phase === 'idle' || phase === 'result' || phase === 'arena' || phase === 'challenging') {
          sendVisit({ t: 'f_ready' });
        } else {
          clearHelloTimer();
        }
      }, 420);
      setTimeout(clearHelloTimer, 9000);
    }
  }

  // The peer accepted our invite from their already-running listener: start the duel ourselves.
  function onInviteAccepted() {
    if (!currentRoom) return;
    if (phase === 'idle' || phase === 'result') {
      setTimeout(function () {
        if (currentRoom && (phase === 'idle' || phase === 'result')) challenge();
      }, 80);
    }
  }

  function onPeerChallenge() {
    if (!currentRoom) return;
    if (phase === 'countdown' || phase === 'fight' || phase === 'arena' || phase === 'challenging') {
      if (phase === 'countdown' || phase === 'fight' || phase === 'arena') sendVisit({ t: 'f_busy' });
      return;
    }
    // Friend tile invite = consent: auto-enter the arena.
    enterArenaPending();
  }

  function onPeerReady() {
    if (!currentRoom) return;
    if (isRoomHost() && (phase === 'arena' || phase === 'challenging')) startFightAsHost();
  }

  function onRelayMsg(m) {
    if (!m || typeof m !== 'object' || !currentRoom) return;
    var tt = m.t;
    if (tt === 'f_ka') return;
    if (tt === 'f_challenge') {
      onPeerChallenge();
      return;
    }
    if (tt === 'f_ready' || tt === 'f_accept') {
      // The peer's skill listener is active: cancel our pending invite card on their side.
      if (!inviteCancelled && (phase === 'idle' || phase === 'challenging' || phase === 'arena' || phase === 'result')) {
        inviteCancelled = true;
        if (SDK && SDK.visit && SDK.visit.cancelInvite) {
          callSdk(function () {
            return SDK.visit.cancelInvite();
          });
        }
      }
      onPeerReady();
      return;
    }
    if (tt === 'f_req') {
      if (!isRoomHost() && (phase === 'arena' || phase === 'challenging')) sendVisit({ t: 'f_ready' });
      return;
    }
    if (tt === 'f_start') {
      if (!isRoomHost() && (phase === 'arena' || phase === 'challenging') && typeof m.s === 'number' && m.s > 0) {
        beginFight(Math.floor(m.s), clamp(Number(m.l) || LEAD_MS, 400, 4000), 'online');
      }
      return;
    }
    if (tt === 'f_busy') {
      if (phase === 'challenging' || phase === 'arena') {
        resetToIdle();
        showToast(T('toastBusy'));
        scheduleClose(2800);
      }
      return;
    }
    if (tt === 'f_decline') {
      if (phase === 'challenging' || phase === 'arena') {
        resetToIdle();
        showToast(T('toastDeclined'));
        scheduleClose(2400);
      }
      return;
    }
    if (tt === 'f_bye') {
      if (phase !== 'idle' && phase !== 'waiting' && phase !== 'boot' && phase !== 'done') {
        resetToIdle();
        showToast(T('toastPeerLeft'));
        scheduleClose(2000);
      }
      return;
    }
  }

  function onRoomChanged(room) {
    currentRoom = room || null;
    if (!currentRoom) {
      clearPoseAll();
      unseatCats();
      releaseStage();
      clearHelloTimer();
      clearInviteTimer();
      clearOverallTimer();
      stopHandshake();
      fight = null;
      phase = 'waiting';
      return;
    }
    if (phase === 'boot' || phase === 'waiting' || phase === 'idle') {
      phase = 'idle';
      hideToast();
      // Freshly opened/reloaded skill after the peer accepted our invite -> start the duel.
      if (currentRoom.autoJoined && !hostAutoStarted) {
        hostAutoStarted = true;
        setTimeout(function () {
          if (currentRoom && phase === 'idle') challenge();
        }, 420);
      } else if (isRoomHost() && !hostAutoStarted) {
        hostAutoStarted = true;
        setTimeout(function () {
          if (currentRoom && phase === 'idle') challenge();
        }, 550);
      }
    }
    updateNames();
  }

  function onPeerExit() {
    if (phase === 'arena' || phase === 'challenging' || phase === 'countdown' || phase === 'fight') {
      resetToIdle();
    }
  }

  function onPageHide() {
    try {
      if (currentRoom && SDK && SDK.visit) {
        if (fight && (phase === 'countdown' || phase === 'fight' || phase === 'arena')) {
          try {
            SDK.visit.send({ t: 'f_bye' });
          } catch (e1) {}
        }
        try {
          SDK.visit.clearPeerPose();
        } catch (e2) {}
      }
      if (SDK && SDK.pet && SDK.pet.clearPose) {
        try {
          SDK.pet.clearPose();
        } catch (e3) {}
      }
      if (SDK && SDK.stage && SDK.stage.release) {
        try {
          SDK.stage.release();
        } catch (e4) {}
      }
    } catch (e) {}
  }

  // =========================================================================
  // 9. DOM helpers & result / HUD
  // =========================================================================

  function $(id) {
    return document.getElementById(id);
  }

  function cacheEls() {
    els.hud = $('df-hud');
    els.nameLeft = $('df-name-left');
    els.nameRight = $('df-name-right');
    els.hpLeft = $('df-hp-left');
    els.hpRight = $('df-hp-right');
    els.canvas = $('df-fx');
    els.result = $('df-result');
    els.resultTitle = $('df-result-title');
    els.resultSub = $('df-result-sub');
    els.again = $('df-again');
    els.close = $('df-close');
    els.toast = $('df-toast');
    els.toastText = $('df-toast-text');
  }

  function showHud() {
    if (els.hud) els.hud.classList.remove('hidden');
  }

  function hideHud() {
    if (els.hud) els.hud.classList.add('hidden');
  }

  function updateNames() {
    if (els.nameLeft) els.nameLeft.textContent = petMeta && petMeta.name ? String(petMeta.name) : T('nameSelf');
    if (els.nameRight) els.nameRight.textContent = peerNick();
  }

  function setHpBar(el, pct) {
    if (!el) return;
    var p = clamp(pct, 0, 100);
    el.style.width = p.toFixed(1) + '%';
    el.classList.toggle('low', p <= 25 && p > 0);
    el.classList.toggle('rage', p <= 25 && p > 0);
    el.classList.toggle('zero', p <= 0);
  }

  function updateHpDom(t) {
    if (!fight) return;
    var hp = { h: fight.tl.maxHp, g: fight.tl.maxHp };
    if (t >= 0) hp = computeHp(Math.min(t, fight.tl.endAt), fight.tl);
    var peer = otherSide(fight.ownSide);
    setHpBar(els.hpLeft, (hp[fight.ownSide] / fight.tl.maxHp) * 100);
    setHpBar(els.hpRight, (hp[peer] / fight.tl.maxHp) * 100);
  }

  function showResult(win) {
    if (!els.result) return;
    hideHud();
    els.resultTitle.textContent = win ? T('resultWin') : T('resultLose');
    var sub = win ? T('resultWinSub') : T('resultLoseSub');
    if (win && stats.streak > 1) sub += ' · 🔥 ' + stats.streak;
    els.resultSub.textContent = sub;
    if (els.again) els.again.textContent = T('again');
    if (els.close) els.close.textContent = T('close');
    els.result.classList.toggle('lose', !win);
    els.result.classList.remove('hidden');
    void els.result.offsetWidth;
    els.result.classList.add('show');
  }

  function hideResult() {
    if (!els.result) return;
    els.result.classList.remove('show');
    els.result.classList.add('hidden');
  }

  // =========================================================================
  // 10. Canvas overlay FX (comic bursts, particles, countdown, K.O., combo)
  // =========================================================================

  function resizeCanvas() {
    var c = els.canvas;
    if (!c) return;
    var W = Math.max(220, window.innerWidth || 620);
    var H = Math.max(160, window.innerHeight || 480);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(W * dpr);
    var ph = Math.round(H * dpr);
    if (c.width !== pw || c.height !== ph) {
      c.width = pw;
      c.height = ph;
    }
  }

  function drawSoon() {
    // The RAF loop runs continuously; this is kept for clarity/testability.
  }

  function drawBurst(ctx, x, y, age, color, word, size, seedK) {
    var life = 560;
    if (age < -40 || age > life) return;
    var k = clamp((age + 40) / life, 0, 1);
    var alpha = 1 - Math.pow(k, 2.2);
    var pop = 0.55 + 0.55 * Math.sin(Math.PI * clamp(k * 1.35, 0, 1));
    var spikes = 11;
    var r1 = size * 1.45 * pop;
    var r2 = r1 * 0.58;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((seedK % 7) - 3) * 0.11);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (var i = 0; i < spikes * 2; i++) {
      var ang = (Math.PI * i) / spikes - Math.PI / 2;
      var rr = i % 2 === 0 ? r1 : r2;
      var px = Math.cos(ang) * rr;
      var py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.stroke();
    ctx.font = '900 ' + Math.round(size * 0.78) + 'px "Segoe UI", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.lineJoin = 'round';
    ctx.strokeText(word, 0, 1);
    ctx.fillStyle = '#fff7ed';
    ctx.fillText(word, 0, 1);
    ctx.restore();
  }

  function drawParticles(ctx, ev, age, x, y, seed, j) {
    if (age < 0 || age > 540) return;
    var k = clamp(age / 540, 0, 1);
    var n = ev.super ? 18 : ev.crit ? 12 : ev.counter ? 6 : 8;
    var span = ev.super ? 72 : ev.crit ? 48 : 32;
    ctx.save();
    ctx.translate(x, y);
    for (var i = 0; i < n; i++) {
      var ang = (Math.PI * 2 * i) / n + ((seed + j) % 7) * 0.4;
      var dist = span * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, k * 1.2)));
      var px = Math.cos(ang) * dist;
      var py = Math.sin(ang) * dist + 8 * k * k;
      ctx.globalAlpha = (1 - k) * (1 - k) * 0.95;
      ctx.fillStyle = ev.super
        ? '#fde047'
        : ev.crit
          ? '#fca5a5'
          : ev.counter
            ? '#93c5fd'
            : ['#fbbf24', '#fb7185', '#f472b6', '#fde68a'][(i + j) % 4];
      ctx.beginPath();
      ctx.arc(px, py, (1.6 + (i % 3)) * (1 - 0.45 * k), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFxScene() {
    var canvas = els.canvas;
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var W = Math.max(220, window.innerWidth || 620);
    var H = Math.max(160, window.innerHeight || 480);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (!fight) return;
    var tl = fight.tl;
    var rawT = fight.ended ? tl.endAt : nowMs() - fight.startAt;
    if (rawT < -LEAD_MS - 400) return;

    var ownLeft = true; // own cat is drawn to the left, rival to the right
    var xLeft = W * 0.31;
    var xRight = W * 0.69;
    var baseY = H * 0.56;
    var unit = clamp(Math.min(W / 620, H / 480), 0.78, 1.35);

    // subtle arena focus vignette during the fight
    if (rawT >= 0 && rawT < tl.resultAt) {
      var vg = ctx.createRadialGradient(W * 0.5, baseY, 40, W * 0.5, baseY, Math.max(W, H) * 0.62);
      vg.addColorStop(0, 'rgba(251, 191, 36, 0.05)');
      vg.addColorStop(0.55, 'rgba(2, 6, 23, 0)');
      vg.addColorStop(1, 'rgba(2, 6, 23, 0.22)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    // countdown 3..2..1
    if (rawT < 0 && rawT >= -LEAD_MS - 300) {
      var remaining = -rawT;
      var num = Math.min(3, Math.ceil(remaining / COUNT_STEP_MS));
      var frac = (remaining % COUNT_STEP_MS) / COUNT_STEP_MS;
      var popN = 0.82 + 0.36 * frac;
      ctx.save();
      ctx.translate(W * 0.5, H * 0.42);
      ctx.scale(popN, popN);
      ctx.globalAlpha = 0.35 + 0.65 * frac;
      ctx.font = '900 ' + Math.round(92 * unit) + 'px "Segoe UI", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 10 * unit;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeText(String(num), 0, 0);
      var ng = ctx.createLinearGradient(0, -48 * unit, 0, 48 * unit);
      ng.addColorStop(0, '#fef08a');
      ng.addColorStop(1, '#fb7185');
      ctx.fillStyle = ng;
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    }

    // "БОЙ!" flash
    if (rawT >= 0 && rawT < 760) {
      var ga = 1 - rawT / 760;
      var gs = 1.25 - 0.2 * clamp(rawT / 500, 0, 1);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.38);
      ctx.scale(gs, gs);
      ctx.globalAlpha = Math.min(1, ga * 1.7);
      ctx.font = '900 ' + Math.round(48 * unit) + 'px "Segoe UI", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 9 * unit;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeText(T('go'), 0, 0);
      var gg = ctx.createLinearGradient(0, -28 * unit, 0, 28 * unit);
      gg.addColorStop(0, '#fff7ed');
      gg.addColorStop(0.5, '#fde047');
      gg.addColorStop(1, '#fb7185');
      ctx.fillStyle = gg;
      ctx.fillText(T('go'), 0, 0);
      ctx.restore();
    }

    if (rawT >= 0) {
      // event bursts + particles + combo counters
      for (var j = 0; j < tl.events.length; j++) {
        var ev = tl.events[j];
        var age = rawT - ev.t;
        if (age < -40 || age > 620) continue;
        var defLeft = ev.def === fight.ownSide ? ownLeft : !ownLeft;
        var ax = ev.atk === fight.ownSide ? xLeft : xRight;
        var dx = ev.def === fight.ownSide ? xLeft : xRight;
        var bx = dx + (defLeft ? 1 : -1) * 16 * unit + (((j * 37 + tl.seed) % 21) - 10) * 1.2 * unit;
        var by = baseY - 30 * unit + (((j * 53 + tl.seed) % 15) - 7) * 1.3 * unit;
        bx = clamp(bx, 60 * unit, W - 60 * unit);
        var word;
        var color;
        var size;
        if (!ev.hit) {
          word = T('miss');
          color = '#7dd3fc';
          size = 14 * unit;
        } else if (ev.super) {
          word = T('super');
          color = '#fde047';
          size = 26 * unit;
        } else if (ev.counter) {
          word = T('counter');
          color = '#93c5fd';
          size = 15 * unit;
        } else if (ev.crit) {
          word = T('crit');
          color = '#fde047';
          size = 20 * unit;
        } else {
          var hits = T('hits');
          word = hits[(j + tl.seed) % hits.length];
          color = ['#fb923c', '#fb7185', '#fbbf24', '#f472b6'][(j + tl.seed) % 4];
          size = 17 * unit;
        }
        drawBurst(ctx, bx, by, age, color, word, size, j + (tl.seed % 5));
        if (age >= 0) {
          drawParticles(ctx, ev, age, bx, by, tl.seed, j);
          if (ev.super && age < 560) {
            var rk = clamp(age / 560, 0, 1);
            ctx.save();
            ctx.globalAlpha = (1 - rk) * 0.85;
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = (4 - 2.5 * rk) * unit;
            ctx.beginPath();
            ctx.ellipse(bx, by + 26 * unit, (18 + 120 * rk) * unit, (8 + 46 * rk) * unit, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.5 * unit;
            ctx.beginPath();
            ctx.ellipse(bx, by + 26 * unit, (10 + 82 * rk) * unit, (5 + 30 * rk) * unit, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        if (ev.hit && ev.combo >= 2 && age >= 0 && age < 900) {
          var ck = clamp(age / 900, 0, 1);
          ctx.save();
          ctx.globalAlpha = (1 - ck) * 0.95;
          ctx.translate(clamp(ax, 40 * unit, W - 40 * unit), baseY - 120 * unit - 10 * unit * ck);
          ctx.font = '900 ' + Math.round((ev.combo >= 3 ? 19 : 15) * unit) + 'px "Segoe UI", "Arial Black", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 4.5 * unit;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
          var ctxt = 'x' + ev.combo + (ev.combo >= 3 ? '! 🔥' : '');
          ctx.strokeText(ctxt, 0, 0);
          ctx.fillStyle = ev.combo >= 3 ? '#fde047' : '#fda4af';
          ctx.fillText(ctxt, 0, 0);
          ctx.restore();
        }
      }

      // center combo banner for x3+
      var comboEv = null;
      for (var cj = 0; cj < tl.events.length; cj++) {
        var ce = tl.events[cj];
        if (ce.hit && ce.combo >= 3 && rawT - ce.t >= 0 && rawT - ce.t < 1050) comboEv = ce;
      }
      if (comboEv) {
        var ck2 = clamp((rawT - comboEv.t) / 1050, 0, 1);
        var cs = 0.8 + 0.35 * Math.sin(Math.PI * Math.min(1, ck2 * 1.4));
        ctx.save();
        ctx.translate(W * 0.5, H * 0.27);
        ctx.scale(cs, cs);
        ctx.globalAlpha = 1 - ck2 * ck2;
        ctx.font = '900 ' + Math.round(23 * unit) + 'px "Segoe UI", "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6 * unit;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
        var cbTxt = fmt(T('combo'), { n: comboEv.combo });
        ctx.strokeText(cbTxt, 0, 0);
        var cgr = ctx.createLinearGradient(0, -16 * unit, 0, 16 * unit);
        cgr.addColorStop(0, '#fff7ed');
        cgr.addColorStop(0.5, '#fde047');
        cgr.addColorStop(1, '#fb923c');
        ctx.fillStyle = cgr;
        ctx.fillText(cbTxt, 0, 0);
        ctx.restore();
      }

      // super-move golden flash
      for (var sf = 0; sf < tl.events.length; sf++) {
        var sev = tl.events[sf];
        if (!sev.super) continue;
        var sage = rawT - sev.t;
        if (sage >= -100 && sage < 420) {
          var sa = sage < 0 ? (sage + 100) / 100 : 1 - sage / 420;
          ctx.save();
          ctx.fillStyle = 'rgba(253, 224, 71, ' + (0.2 * sa).toFixed(3) + ')';
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      }

      // K.O. slow-mo stamp
      if (rawT >= tl.lastImpactAt) {
        var koAge = rawT - tl.lastImpactAt;
        if (koAge >= 0 && koAge < 1150) {
          var kf = 1 - Math.min(1, koAge / 1150);
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,' + (0.45 * kf * kf).toFixed(3) + ')';
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = 0.5 * kf;
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2 * unit;
          for (var ln = 0; ln < 14; ln++) {
            var la = ln * 0.449 + (tl.seed % 10) * 0.1;
            var r0 = W * 0.17;
            var r1 = r0 + (55 + (ln % 4) * 24) * unit * kf;
            ctx.beginPath();
            ctx.moveTo(W * 0.5 + Math.cos(la) * r0, H * 0.4 + Math.sin(la) * r0 * 0.62);
            ctx.lineTo(W * 0.5 + Math.cos(la) * r1, H * 0.4 + Math.sin(la) * r1 * 0.62);
            ctx.stroke();
          }
          ctx.restore();
          var kAlpha = Math.min(1, koAge / 110) * (koAge > 820 ? Math.max(0, 1 - (koAge - 820) / 330) : 1);
          if (kAlpha > 0.01) {
            var ks = 1.55 - 0.55 * smooth(0, 360, koAge);
            ctx.save();
            ctx.translate(W * 0.5, H * 0.36);
            ctx.rotate(-0.07);
            ctx.scale(ks, ks);
            ctx.globalAlpha = kAlpha;
            ctx.font = '900 ' + Math.round(52 * unit) + 'px "Segoe UI", "Arial Black", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 10 * unit;
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.strokeText(T('ko'), 0, 0);
            var kg = ctx.createLinearGradient(0, -28 * unit, 0, 28 * unit);
            kg.addColorStop(0, '#fff7ed');
            kg.addColorStop(0.5, '#fde047');
            kg.addColorStop(1, '#f97316');
            ctx.fillStyle = kg;
            ctx.fillText(T('ko'), 0, 0);
            ctx.restore();
          }
        }
      }
    }
  }

  function drawLoop() {
    try {
      drawFxScene();
    } catch (e) {}
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(drawLoop);
  }

  function startDrawLoop() {
    if (rafStarted) return;
    rafStarted = true;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(drawLoop);
  }

  // =========================================================================
  // 11. Wiring & boot
  // =========================================================================

  function onFightAgain() {
    if (!currentRoom) {
      showToast(T('toastNoRoom'));
      scheduleClose(3600);
      return;
    }
    hideResult();
    setClickThrough(true);
    challenge();
  }

  function bindUi() {
    if (els.again) els.again.addEventListener('click', onFightAgain);
    if (els.close) els.close.addEventListener('click', closeOverlay);
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
  }

  function registerVisitListeners() {
    if (!SDK || !SDK.visit || typeof SDK.visit.on !== 'function') return;
    SDK.visit.on('roomChanged', function (room) {
      onRoomChanged(room);
    });
    SDK.visit.on('invite', function () {
      onPluginInvite();
    });
    SDK.visit.on('inviteReply', function (ev) {
      if (ev && ev.accept) onInviteAccepted();
    });
    SDK.visit.on('msg', function (payload) {
      onRelayMsg(payload);
    });
    SDK.visit.on('exit', function () {
      onPeerExit();
    });
    SDK.visit.on('error', function (err) {
      if (phase === 'challenging' || phase === 'arena') {
        var detail = (err && (err.msg || err.code)) || '';
        resetToIdle();
        showToast(detail ? fmt(T('toastError'), { err: detail }) : T('toastTimeout'));
        scheduleClose(2600);
      }
    });
  }

  async function boot() {
    cacheEls();
    LANG = detectLang((typeof navigator !== 'undefined' && (navigator.language || navigator.userLanguage)) || 'ru');

    if (!SDK) {
      scheduleClose(600);
      return;
    }

    registerVisitListeners();

    try {
      initInfo = await SDK.ready();
    } catch (e) {
      initInfo = null;
    }
    if (initInfo && initInfo.locale) LANG = detectLang(initInfo.locale);
    if (initInfo && initInfo.petMeta) petMeta = initInfo.petMeta;
    try {
      if (SDK.pet && typeof SDK.pet.getMeta === 'function') {
        var fresh = await SDK.pet.getMeta();
        if (fresh && typeof fresh === 'object') petMeta = fresh;
      }
    } catch (e1) {}
    try {
      if (SDK.storage && typeof SDK.storage.get === 'function') {
        var saved = await SDK.storage.get('df_stats_v1');
        if (saved && typeof saved === 'object') {
          stats.w = Math.max(0, Number(saved.w) || 0);
          stats.l = Math.max(0, Number(saved.l) || 0);
          stats.streak = Math.max(0, Number(saved.streak) || 0);
          stats.best = Math.max(stats.streak, Number(saved.best) || 0);
        }
        var layoutCfg = await SDK.storage.get('df_layout_v1');
        if (layoutCfg && typeof layoutCfg === 'object') {
          ownRight = Boolean(layoutCfg.ownRight);
        }
      }
    } catch (e2) {}

    var room = (initInfo && initInfo.room) || null;
    if (!room && SDK.visit && typeof SDK.visit.getRoom === 'function') {
      try {
        room = await SDK.visit.getRoom();
      } catch (e3) {
        room = null;
      }
    }
    currentRoom = room || null;
    if (typeof document !== 'undefined') document.documentElement.lang = LANG === 'ru' ? 'ru' : 'en';
    updateNames();

    if (currentRoom) {
      phase = 'idle';
      if ((currentRoom.autoJoined || isRoomHost()) && !hostAutoStarted) {
        hostAutoStarted = true;
        setTimeout(function () {
          if (currentRoom && phase === 'idle') challenge();
        }, 480);
      }
    } else {
      phase = 'waiting';
      // Opened outside a visit room: nothing to fight with — close the strip quietly.
      scheduleClose(900);
    }

    tickTimer = setInterval(tick, 50);
    startRelayKeepAlive();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        void boot();
      });
    } else {
      void boot();
    }
  }
})();
