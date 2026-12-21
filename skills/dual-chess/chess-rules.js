/*!
 * KuroCat 双猫联机象棋 · 规则引擎
 * 完全遵循 FIDE 正统走法、特殊规则与胜负判定，并叠加猫咪技能状态机。
 * MIT License · 作者：派小星
 */
(function (root) {
  'use strict';

  var KC = root.KC_CHESS || (root.KC_CHESS = {});

  // ===========================================================================
  // 1. 常量
  // ===========================================================================
  var WHITE = 1;
  var BLACK = -1;

  var PAWN = 1;
  var KNIGHT = 2;
  var BISHOP = 3;
  var ROOK = 4;
  var QUEEN = 5;
  var KING = 6;

  var FILES = 'abcdefgh';
  var TYPE_LETTER = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q', 6: 'k' };

  var CASTLE_WK = 1;
  var CASTLE_WQ = 2;
  var CASTLE_BK = 4;
  var CASTLE_BQ = 8;
  var CASTLE_ALL = 15;

  var SKILL_DEFS = {
    1: { id: 1, key: 'stealth', name: '猫咪隐身', cd: 9, uses: 2, target: 'own-not-king' },
    2: { id: 2, key: 'tangle', name: '毛球干扰', cd: 7, uses: 3, target: 'enemy-not-king' },
    3: { id: 3, key: 'rush', name: '小鱼提速', cd: 8, uses: 2, target: 'own-any' },
    4: { id: 4, key: 'shield', name: '罐头护盾', cd: 12, uses: 1, target: 'none' },
    5: { id: 5, key: 'sight', name: '猫目透视', cd: 6, uses: 999, target: 'none' },
  };

  var PIECE_VALUE = { 1: 100, 2: 320, 3: 332, 4: 500, 5: 900, 6: 20000 };
  var MATE_SCORE = 900000;

  var KNIGHT_DELTAS = [
    [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2],
  ];
  var BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var KING_DIRS = [[1, 1], [1, 0], [1, -1], [0, 1], [0, -1], [-1, 1], [-1, 0], [-1, -1]];

  // ===========================================================================
  // 2. 坐标与基础工具
  // ===========================================================================
  function fileOf(sq) {
    return sq & 7;
  }
  function rankOf(sq) {
    return sq >> 3;
  }
  function sqOf(f, r) {
    return r * 8 + f;
  }
  function inBoard(f, r) {
    return f >= 0 && f < 8 && r >= 0 && r < 8;
  }
  function isSq(sq) {
    return typeof sq === 'number' && sq >= 0 && sq < 64 && (sq | 0) === sq;
  }
  function algebraic(sq) {
    return FILES[fileOf(sq)] + (rankOf(sq) + 1);
  }
  function parseSquare(name) {
    if (typeof name !== 'string' || name.length !== 2) return -1;
    var f = FILES.indexOf(name.charAt(0));
    var r = parseInt(name.charAt(1), 10) - 1;
    if (f < 0 || r < 0 || r > 7) return -1;
    return sqOf(f, r);
  }
  function colorOf(piece) {
    if (piece > 0) return WHITE;
    if (piece < 0) return BLACK;
    return 0;
  }
  function typeOf(piece) {
    return Math.abs(piece);
  }
  function colorKey(color) {
    return color === WHITE ? 'w' : 'b';
  }
  function enemyKey(color) {
    return color === WHITE ? 'b' : 'w';
  }
  function otherColor(color) {
    return color === WHITE ? BLACK : WHITE;
  }

  function makeRng(seed) {
    var s = (seed >>> 0) || 0x2f6b1;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // ===========================================================================
  // 3. 状态构造 / 克隆
  // ===========================================================================
  function emptyEffects() {
    return {
      stealth: { w: null, b: null },
      lock: { w: null, b: null },
      shield: { w: null, b: null },
      rush: { w: null, b: null },
      sight: { w: null, b: null },
    };
  }

  function cloneEffects(src) {
    var out = emptyEffects();
    var groups = ['stealth', 'lock', 'shield', 'rush', 'sight'];
    var keys = ['w', 'b'];
    for (var g = 0; g < groups.length; g++) {
      for (var k = 0; k < keys.length; k++) {
        var item = src && src[groups[g]] ? src[groups[g]][keys[k]] : null;
        out[groups[g]][keys[k]] = item ? Object.assign({}, item) : null;
      }
    }
    return out;
  }

  function cloneSkills(src) {
    function one(list) {
      var out = [];
      for (var i = 0; i < list.length; i++) {
        out.push({ id: list[i].id, uses: list[i].uses, readyAt: list[i].readyAt });
      }
      return out;
    }
    return { w: one(src.w), b: one(src.b) };
  }

  function rollLoadout(seed, offset) {
    var rng = makeRng((seed >>> 0) + offset);
    var pool = [1, 2, 3, 4, 5];
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    var picked = pool.slice(0, 3);
    var slots = [];
    for (var n = 0; n < picked.length; n++) {
      var def = SKILL_DEFS[picked[n]];
      slots.push({
        id: picked[n],
        uses: def.uses,
        readyAt: Math.floor(rng() * 3),
      });
    }
    return slots;
  }

  function createState(opts) {
    opts = opts || {};
    var board = new Array(64).fill(0);
    var back = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];
    for (var f = 0; f < 8; f++) {
      board[sqOf(f, 0)] = WHITE * back[f];
      board[sqOf(f, 1)] = WHITE * PAWN;
      board[sqOf(f, 6)] = BLACK * PAWN;
      board[sqOf(f, 7)] = BLACK * back[f];
    }

    var seed = typeof opts.seed === 'number' ? opts.seed >>> 0 : 20260821;
    var skills;
    if (opts.skillIds && opts.skillIds.w && opts.skillIds.b) {
      skills = {
        w: buildSlots(opts.skillIds.w, opts.cdJitter && opts.cdJitter.w),
        b: buildSlots(opts.skillIds.b, opts.cdJitter && opts.cdJitter.b),
      };
    } else {
      skills = { w: rollLoadout(seed, 17), b: rollLoadout(seed, 91) };
    }

    var state = {
      board: board,
      turn: WHITE,
      castling: CASTLE_ALL,
      ep: -1,
      half: 0,
      full: 1,
      ply: 0,
      turnNo: { w: 1, b: 0 },
      skills: skills,
      effects: emptyEffects(),
      lastLock: { w: -1, b: -1 },
      status: 'playing',
      winner: 0,
      reason: '',
      inCheck: false,
      legalCount: 0,
      repCounts: {},
      keys: [],
      history: [],
      lastMove: null,
      lastCaptured: 0,
      lastCapturedSq: -1,
      lastSkill: null,
      mode: opts.mode === 'fun' ? 'fun' : 'ranked',
      rushUsed: false,
    };
    state.repCounts[positionKey(state)] = 1;
    return state;
  }

  function buildSlots(ids, jitter) {
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var def = SKILL_DEFS[ids[i]];
      if (!def) continue;
      out.push({
        id: def.id,
        uses: def.uses,
        readyAt: jitter && typeof jitter[i] === 'number' ? jitter[i] : 0,
      });
    }
    return out;
  }

  function cloneStateLite(state) {
    return {
      board: state.board,
      turn: state.turn,
      castling: state.castling,
      ep: state.ep,
      half: state.half,
      full: state.full,
      ply: state.ply,
      turnNo: { w: state.turnNo.w, b: state.turnNo.b },
      skills: cloneSkills(state.skills),
      effects: cloneEffects(state.effects),
      lastLock: { w: state.lastLock.w, b: state.lastLock.b },
      status: state.status,
      winner: state.winner,
      reason: state.reason,
      inCheck: state.inCheck,
      legalCount: state.legalCount,
      repCounts: Object.assign({}, state.repCounts),
      keys: state.keys.slice(-40),
      history: state.history,
      lastMove: state.lastMove,
      lastCaptured: state.lastCaptured,
      lastCapturedSq: state.lastCapturedSq,
      lastSkill: state.lastSkill,
      mode: state.mode,
      rushUsed: state.rushUsed,
    };
  }

  // ===========================================================================
  // 4. 攻击检测（技能不参与将军判定）
  // ===========================================================================
  function isAttacked(board, sq, byColor) {
    if (!isSq(sq)) return false;
    var f = fileOf(sq);
    var r = rankOf(sq);

    // 兵：白兵向上（rank +1），故攻击 (f,r) 的白兵在 (f±1, r-1)
    var pawnRank = byColor === WHITE ? r - 1 : r + 1;
    var pawnVal = byColor * PAWN;
    if (inBoard(f - 1, pawnRank) && board[sqOf(f - 1, pawnRank)] === pawnVal) return true;
    if (inBoard(f + 1, pawnRank) && board[sqOf(f + 1, pawnRank)] === pawnVal) return true;

    // 马
    for (var n = 0; n < 8; n++) {
      var nf = f + KNIGHT_DELTAS[n][0];
      var nr = r + KNIGHT_DELTAS[n][1];
      if (inBoard(nf, nr) && board[sqOf(nf, nr)] === byColor * KNIGHT) return true;
    }

    // 直线：车 / 后
    for (var rs = 0; rs < 4; rs++) {
      var df = ROOK_DIRS[rs][0];
      var dr = ROOK_DIRS[rs][1];
      var f2 = f + df;
      var r2 = r + dr;
      while (inBoard(f2, r2)) {
        var p = board[sqOf(f2, r2)];
        if (p !== 0) {
          if (colorOf(p) === byColor) {
            var t = typeOf(p);
            if (t === ROOK || t === QUEEN) return true;
          }
          break;
        }
        f2 += df;
        r2 += dr;
      }
    }

    // 斜线：象 / 后
    for (var bs = 0; bs < 4; bs++) {
      var bdf = BISHOP_DIRS[bs][0];
      var bdr = BISHOP_DIRS[bs][1];
      var bf = f + bdf;
      var br = r + bdr;
      while (inBoard(bf, br)) {
        var bp = board[sqOf(bf, br)];
        if (bp !== 0) {
          if (colorOf(bp) === byColor) {
            var bt = typeOf(bp);
            if (bt === BISHOP || bt === QUEEN) return true;
          }
          break;
        }
        bf += bdf;
        br += bdr;
      }
    }

    // 王
    for (var k = 0; k < 8; k++) {
      var kf = f + KING_DIRS[k][0];
      var kr = r + KING_DIRS[k][1];
      if (inBoard(kf, kr) && board[sqOf(kf, kr)] === byColor * KING) return true;
    }

    return false;
  }

  function kingSquare(board, color) {
    var target = color * KING;
    for (var i = 0; i < 64; i++) {
      if (board[i] === target) return i;
    }
    return -1;
  }

  function inCheck(state, color) {
    var ks = kingSquare(state.board, color);
    if (ks < 0) return false;
    return isAttacked(state.board, ks, otherColor(color));
  }

  // ===========================================================================
  // 5. 伪合法走法
  // ===========================================================================
  function pseudoMoves(state, color) {
    var board = state.board;
    var moves = [];
    var enemy = otherColor(color);
    var ck = colorKey(color);
    var ek = enemyKey(color);

    var shieldRec = state.effects.shield[ek];
    var shieldOnEnemy = !!shieldRec && state.ply < shieldRec.until;

    var stealthRec = state.effects.stealth[ek];
    var stealthSq = stealthRec && state.ply < stealthRec.until ? stealthRec.sq : -1;

    var lockRec = state.effects.lock[ck];
    var lockSq = lockRec && state.ply < lockRec.until ? lockRec.sq : -1;

    var selfStealth = state.effects.stealth[ck];
    var selfBlockSq =
      selfStealth && state.ply < selfStealth.blockUntil ? selfStealth.sq : -1;

    var rushRec = state.effects.rush[ck];
    var bonusActive = !!rushRec && rushRec.bonus && state.ply < rushRec.until;
    var bonusSq = bonusActive ? rushRec.sq : -1;
    var bonusOrigin = bonusActive ? rushRec.origin : -1;

    function isEnemyAt(to) {
      return board[to] !== 0 && colorOf(board[to]) === enemy;
    }

    function blocked(to, capturing, isEp) {
      if (to === stealthSq) return true;
      if (shieldOnEnemy && (capturing || isEp)) return true;
      return false;
    }

    function push(from, to, extra) {
      // 王永远不会被「吃掉」，只用于将军判定
      if (board[to] !== 0 && typeOf(board[to]) === KING && colorOf(board[to]) === enemy) return;
      if (bonusSq >= 0) {
        if (from !== bonusSq) return;
        if (to === bonusOrigin) return;
        if (isEnemyAt(to)) return;
        if (extra && extra.ep) return;
      }
      var capturing = isEnemyAt(to) || (extra && extra.ep);
      if (blocked(to, capturing, extra && extra.ep)) return;
      var m = { from: from, to: to, promo: 0, ep: false, double: false, castle: '' };
      if (extra) {
        if (extra.promo) m.promo = extra.promo;
        if (extra.ep) m.ep = true;
        if (extra.double) m.double = true;
        if (extra.castle) m.castle = extra.castle;
      }
      moves.push(m);
    }

    function pushPawnTo(from, to, promote) {
      if (promote) {
        var promos = [QUEEN, ROOK, BISHOP, KNIGHT];
        for (var i = 0; i < promos.length; i++) {
          push(from, to, { promo: promos[i] });
        }
      } else {
        push(from, to, null);
      }
    }

    for (var from = 0; from < 64; from++) {
      var piece = board[from];
      if (piece === 0) continue;
      if (colorOf(piece) !== color) continue;
      if (from === lockSq) continue;
      if (from === selfBlockSq) continue;

      var type = typeOf(piece);
      var f = fileOf(from);
      var r = rankOf(from);

      if (type === PAWN) {
        var dir = color === WHITE ? 1 : -1;
        var startRank = color === WHITE ? 1 : 6;
        var lastRank = color === WHITE ? 7 : 0;
        var r1 = r + dir;
        if (inBoard(f, r1)) {
          var to1 = sqOf(f, r1);
          if (board[to1] === 0) {
            pushPawnTo(from, to1, r1 === lastRank);
            if (r === startRank) {
              var r2 = r + dir * 2;
              if (inBoard(f, r2)) {
                var to2 = sqOf(f, r2);
                if (board[to2] === 0) push(from, to2, { double: true });
              }
            }
          }
          var diagFiles = [f - 1, f + 1];
          for (var d = 0; d < 2; d++) {
            var df = diagFiles[d];
            if (!inBoard(df, r1)) continue;
            var dto = sqOf(df, r1);
            if (isEnemyAt(dto)) {
              pushPawnTo(from, dto, r1 === lastRank);
            } else if (state.ep === dto && board[dto] === 0) {
              var behind = dto + (color === WHITE ? -8 : 8);
              if (board[behind] === enemy * PAWN) push(from, dto, { ep: true });
            }
          }
        }
        continue;
      }

      if (type === KNIGHT) {
        for (var kn = 0; kn < 8; kn++) {
          var kf = f + KNIGHT_DELTAS[kn][0];
          var kr = r + KNIGHT_DELTAS[kn][1];
          if (!inBoard(kf, kr)) continue;
          var kto = sqOf(kf, kr);
          if (board[kto] === 0 || colorOf(board[kto]) === enemy) push(from, kto, null);
        }
        continue;
      }

      if (type === BISHOP || type === ROOK || type === QUEEN) {
        var dirSets = [];
        if (type === BISHOP || type === QUEEN) dirSets = dirSets.concat(BISHOP_DIRS);
        if (type === ROOK || type === QUEEN) dirSets = dirSets.concat(ROOK_DIRS);
        for (var ds = 0; ds < dirSets.length; ds++) {
          var sf = f + dirSets[ds][0];
          var sr = r + dirSets[ds][1];
          while (inBoard(sf, sr)) {
            var sto = sqOf(sf, sr);
            if (board[sto] === 0) {
              push(from, sto, null);
            } else {
              if (colorOf(board[sto]) === enemy) push(from, sto, null);
              break;
            }
            sf += dirSets[ds][0];
            sr += dirSets[ds][1];
          }
        }
        continue;
      }

      if (type === KING) {
        for (var kd = 0; kd < 8; kd++) {
          var ff = f + KING_DIRS[kd][0];
          var rr = r + KING_DIRS[kd][1];
          if (!inBoard(ff, rr)) continue;
          var kto2 = sqOf(ff, rr);
          if (board[kto2] === 0 || colorOf(board[kto2]) === enemy) push(from, kto2, null);
        }

        // 王车易位
        var kingHome = color === WHITE ? 4 : 60;
        if (from === kingHome) {
          var wk = color === WHITE ? CASTLE_WK : CASTLE_BK;
          var wq = color === WHITE ? CASTLE_WQ : CASTLE_BQ;
          var rookHomeK = color === WHITE ? 7 : 63;
          var rookHomeQ = color === WHITE ? 0 : 56;
          var security = otherColor(color);
          if (
            (state.castling & wk) !== 0 &&
            board[rookHomeK] === color * ROOK &&
            board[kingHome + 1] === 0 &&
            board[kingHome + 2] === 0 &&
            !isAttacked(board, kingHome, security) &&
            !isAttacked(board, kingHome + 1, security) &&
            !isAttacked(board, kingHome + 2, security)
          ) {
            push(from, kingHome + 2, { castle: 'k' });
          }
          if (
            (state.castling & wq) !== 0 &&
            board[rookHomeQ] === color * ROOK &&
            board[kingHome - 1] === 0 &&
            board[kingHome - 2] === 0 &&
            board[kingHome - 3] === 0 &&
            !isAttacked(board, kingHome, security) &&
            !isAttacked(board, kingHome - 1, security) &&
            !isAttacked(board, kingHome - 2, security)
          ) {
            push(from, kingHome - 2, { castle: 'q' });
          }
        }
        continue;
      }
    }

    return moves;
  }

  // ===========================================================================
  // 6. 合法性过滤
  // ===========================================================================
  function boardAfterMove(state, move) {
    var board = state.board.slice();
    var color = state.turn;
    var piece = board[move.from];
    board[move.from] = 0;
    if (move.castle === 'k' || move.castle === 'q') {
      var rf = move.castle === 'k' ? (color === WHITE ? 7 : 63) : (color === WHITE ? 0 : 56);
      var rt = move.castle === 'k' ? (color === WHITE ? 5 : 61) : (color === WHITE ? 3 : 59);
      board[move.to] = piece;
      board[rt] = board[rf];
      board[rf] = 0;
    } else if (move.ep) {
      var behind = move.to + (color === WHITE ? -8 : 8);
      board[behind] = 0;
      board[move.to] = piece;
    } else {
      board[move.to] = move.promo ? color * move.promo : piece;
    }
    return board;
  }

  function legalMoves(state, color) {
    var pseudo = pseudoMoves(state, color);
    var out = [];
    var enemy = otherColor(color);
    for (var i = 0; i < pseudo.length; i++) {
      var m = pseudo[i];
      var board = boardAfterMove(
        { board: state.board, turn: color },
        m,
      );
      var ks = m.castle ? m.to : kingSquare(board, color);
      if (!isAttacked(board, ks, enemy)) out.push(m);
    }
    return out;
  }

  function findMove(state, color, from, to, promo) {
    var list = legalMoves(state, color);
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.from !== from || m.to !== to) continue;
      if (promo && m.promo !== promo) continue;
      if (!promo && m.promo) continue;
      return m;
    }
    return null;
  }

  function movesFrom(state, color, from) {
    var list = legalMoves(state, color);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].from === from) out.push(list[i]);
    }
    return out;
  }

  // ===========================================================================
  // 7. 走子应用
  // =========================================================================
  function canEnPassant(board, landedSq, color) {
    var f = fileOf(landedSq);
    var r = rankOf(landedSq);
    var enemyPawn = otherColor(color) * PAWN;
    if (f > 0 && board[sqOf(f - 1, r)] === enemyPawn) return true;
    if (f < 7 && board[sqOf(f + 1, r)] === enemyPawn) return true;
    return false;
  }

  function applyRaw(state, move) {
    var board = state.board.slice();
    var color = state.turn;
    var piece = board[move.from];
    var type = typeOf(piece);
    var captured = 0;
    var capturedSq = -1;
    var castling = state.castling;

    board[move.from] = 0;

    if (move.castle === 'k' || move.castle === 'q') {
      var rf = move.castle === 'k' ? (color === WHITE ? 7 : 63) : (color === WHITE ? 0 : 56);
      var rt = move.castle === 'k' ? (color === WHITE ? 5 : 61) : (color === WHITE ? 3 : 59);
      board[move.to] = piece;
      board[rt] = board[rf];
      board[rf] = 0;
    } else if (move.ep) {
      capturedSq = move.to + (color === WHITE ? -8 : 8);
      captured = board[capturedSq];
      board[capturedSq] = 0;
      board[move.to] = piece;
    } else {
      captured = board[move.to];
      capturedSq = move.to;
      board[move.to] = move.promo ? color * move.promo : piece;
    }

    if (type === KING) {
      castling &= color === WHITE ? ~(CASTLE_WK | CASTLE_WQ) : ~(CASTLE_BK | CASTLE_BQ);
    }
    if (type === ROOK) {
      if (move.from === 0) castling &= ~CASTLE_WQ;
      if (move.from === 7) castling &= ~CASTLE_WK;
      if (move.from === 56) castling &= ~CASTLE_BQ;
      if (move.from === 63) castling &= ~CASTLE_BK;
    }
    if (capturedSq === 0) castling &= ~CASTLE_WQ;
    if (capturedSq === 7) castling &= ~CASTLE_WK;
    if (capturedSq === 56) castling &= ~CASTLE_BQ;
    if (capturedSq === 63) castling &= ~CASTLE_BK;

    var ep = -1;
    if (type === PAWN && Math.abs(move.to - move.from) === 16) {
      var mid = (move.from + move.to) / 2;
      if (canEnPassant(board, move.to, color)) ep = mid;
    }

    var half = type === PAWN || captured !== 0 ? 0 : state.half + 1;

    return {
      board: board,
      color: color,
      castling: castling,
      ep: ep,
      half: half,
      ply: state.ply + 1,
      captured: captured,
      capturedSq: capturedSq,
    };
  }

  function tidyEffects(state) {
    var keys = ['w', 'b'];
    var groups = ['stealth', 'lock', 'shield', 'rush', 'sight'];
    for (var g = 0; g < groups.length; g++) {
      for (var k = 0; k < keys.length; k++) {
        var rec = state.effects[groups[g]][keys[k]];
        if (rec && rec.until !== undefined && rec.until <= state.ply) {
          state.effects[groups[g]][keys[k]] = null;
        }
      }
    }
  }

  function positionKey(state) {
    var chars = [];
    for (var i = 0; i < 64; i++) {
      chars.push(String.fromCharCode(state.board[i] + 64));
    }
    chars.push(state.turn === WHITE ? 'w' : 'b');
    chars.push(String(state.castling));
    chars.push(state.ep >= 0 ? String(state.ep) : '-');
    return chars.join('');
  }

  function keyHash(key) {
    var h = 0;
    for (var i = 0; i < key.length; i++) {
      h = (h * 131 + key.charCodeAt(i)) & 0xffff;
    }
    return h === 0 ? 1 : h;
  }

  function isInsufficientMaterial(board) {
    var wN = 0;
    var wB = 0;
    var bN = 0;
    var bB = 0;
    var wBishopSquares = [];
    var bBishopSquares = [];
    var others = false;

    for (var i = 0; i < 64; i++) {
      var p = board[i];
      if (p === 0) continue;
      var c = colorOf(p);
      var t = typeOf(p);
      if (t === PAWN || t === ROOK || t === QUEEN) {
        others = true;
      } else if (t === KNIGHT) {
        if (c === WHITE) wN += 1;
        else bN += 1;
      } else if (t === BISHOP) {
        if (c === WHITE) {
          wB += 1;
          wBishopSquares.push(i);
        } else {
          bB += 1;
          bBishopSquares.push(i);
        }
      }
    }

    if (others) return false;

    var wMinor = wN + wB;
    var bMinor = bN + bB;

    if (wMinor === 0 && bMinor === 0) return true;
    if (wMinor <= 1 && bMinor === 0) return true;
    if (bMinor <= 1 && wMinor === 0) return true;

    if (wN === 0 && bN === 0 && wB === 1 && bB === 1) {
      var wColorComplex = (fileOf(wBishopSquares[0]) + rankOf(wBishopSquares[0])) & 1;
      var bColorComplex = (fileOf(bBishopSquares[0]) + rankOf(bBishopSquares[0])) & 1;
      return wColorComplex === bColorComplex;
    }

    return false;
  }

  function updateStatus(state) {
    state.status = 'playing';
    state.winner = 0;
    state.reason = '';
    var color = state.turn;
    var checking = inCheck(state, color);
    state.inCheck = checking;
    var legal = legalMoves(state, color);
    state.legalCount = legal.length;

    if (legal.length === 0) {
      if (checking) {
        state.status = 'checkmate';
        state.winner = otherColor(color);
        state.reason = 'checkmate';
      } else {
        state.status = 'stalemate';
        state.winner = 0;
        state.reason = 'stalemate';
      }
      return state;
    }

    if (state.half >= 100) {
      state.status = 'draw';
      state.reason = 'fifty';
      return state;
    }
    if (isInsufficientMaterial(state.board)) {
      state.status = 'draw';
      state.reason = 'material';
      return state;
    }
    var key = positionKey(state);
    if ((state.repCounts[key] || 0) >= 3) {
      state.status = 'draw';
      state.reason = 'repetition';
      return state;
    }
    return state;
  }

  function toMoveText(state, move) {
    var piece = state.board[move.from];
    var type = typeOf(piece);
    if (move.castle === 'k') return 'O-O';
    if (move.castle === 'q') return 'O-O-O';
    var letter = type === PAWN ? '' : TYPE_LETTER[type].toUpperCase();
    var captureMark = move.ep || (state.board[move.to] !== 0) ? 'x' : '-';
    var promoText = move.promo ? '=' + TYPE_LETTER[move.promo].toUpperCase() : '';
    return letter + algebraic(move.from) + captureMark + algebraic(move.to) + promoText;
  }

  function commitMove(state, move) {
    if (state.status !== 'playing') return null;
    var color = state.turn;
    var raw = applyRaw(state, move);

    var next = {
      board: raw.board,
      turn: state.turn,
      castling: raw.castling,
      ep: raw.ep,
      half: raw.half,
      full: state.full,
      ply: raw.ply,
      turnNo: { w: state.turnNo.w, b: state.turnNo.b },
      skills: cloneSkills(state.skills),
      effects: cloneEffects(state.effects),
      lastLock: { w: state.lastLock.w, b: state.lastLock.b },
      status: 'playing',
      winner: 0,
      reason: '',
      inCheck: false,
      legalCount: 0,
      repCounts: Object.assign({}, state.repCounts),
      keys: state.keys.slice(-40),
      history: state.history.concat([
        {
          move: {
            from: move.from,
            to: move.to,
            promo: move.promo || 0,
            ep: !!move.ep,
            castle: move.castle || '',
          },
          color: color,
          text: toMoveText(state, move),
        },
      ]),
      lastMove: move,
      lastCaptured: raw.captured,
      lastCapturedSq: raw.capturedSq,
      lastSkill: null,
      mode: state.mode,
      rushUsed: state.rushUsed,
    };

    var rush = next.effects.rush[colorKey(color)];
    var spendBonus = false;
    var startBonus = false;

    if (rush && state.ply < rush.until) {
      if (rush.bonus && move.from === rush.sq) {
        spendBonus = true;
      } else if (!rush.bonus && move.from === rush.sq) {
        startBonus = true;
      }
    }

    if (startBonus) {
      rush.bonus = true;
      rush.origin = move.from;
      rush.sq = move.to;
      next.rushUsed = true;
    } else {
      next.turn = otherColor(color);
      next.turnNo[colorKey(next.turn)] += 1;
      if (color === BLACK) next.full = state.full + 1;
      if (spendBonus && rush) rush.bonus = false;
      tidyEffects(next);
    }

    var key = positionKey(next);
    next.repCounts[key] = (next.repCounts[key] || 0) + 1;
    next.keys.push(keyHash(key));
    if (next.keys.length > 24) next.keys = next.keys.slice(-24);

    if (!startBonus) updateStatus(next);

    return next;
  }

  function skipBonus(state) {
    if (state.status !== 'playing') return null;
    var color = state.turn;
    var rush = state.effects.rush[colorKey(color)];
    if (!rush || !rush.bonus || state.ply >= rush.until) return null;
    var next = cloneStateLite(state);
    next.effects.rush[colorKey(color)] = null;
    next.turn = otherColor(color);
    next.turnNo[colorKey(next.turn)] += 1;
    if (color === BLACK) next.full = state.full + 1;
    tidyEffects(next);
    var key = positionKey(next);
    next.repCounts[key] = (next.repCounts[key] || 0) + 1;
    next.keys.push(keyHash(key));
    updateStatus(next);
    return next;
  }

  // ===========================================================================
  // 8. 技能
  // =========================================================================
  function skillList(state, color) {
    return state.skills[colorKey(color)] || [];
  }

  function skillReady(state, color, index) {
    var slot = skillList(state, color)[index];
    if (!slot) return false;
    if (slot.uses <= 0) return false;
    var turnNo = state.turnNo[colorKey(color)] || 0;
    return turnNo >= slot.readyAt;
  }

  function findSkillIndex(state, color, id) {
    var list = skillList(state, color);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return i;
    }
    return -1;
  }

  function rushBonusActive(state) {
    var rec = state.effects.rush[colorKey(state.turn)];
    return !!rec && rec.bonus && state.ply < rec.until;
  }

  function useSkill(state, color, index, targetSq) {
    if (!state || state.status !== 'playing') {
      return { ok: false, code: 'NOT_PLAYING', message: '对局已结束' };
    }
    if (color !== state.turn) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: '还没轮到你出手喵' };
    }
    if (rushBonusActive(state)) {
      return { ok: false, code: 'BONUS_TURN', message: '提速的第二步还没走完' };
    }
    var slot = skillList(state, color)[index];
    if (!slot) {
      return { ok: false, code: 'NO_SKILL', message: '没有这个技能' };
    }
    var def = SKILL_DEFS[slot.id];
    if (!def) return { ok: false, code: 'NO_SKILL', message: '技能配置异常' };
    if (slot.uses <= 0) {
      return { ok: false, code: 'USES_OUT', message: '本局次数已用完' };
    }
    if ((state.turnNo[colorKey(color)] || 0) < slot.readyAt) {
      return { ok: false, code: 'COOLDOWN', message: '技能还在冷却' };
    }

    var next = cloneStateLite(state);
    var key = colorKey(color);
    var ek = enemyKey(color);

    if (def.key === 'stealth') {
      if (!isSq(targetSq)) return { ok: false, code: 'BAD_TARGET', message: '请选择一枚己方棋子' };
      var sp = next.board[targetSq];
      if (sp === 0 || colorOf(sp) !== color) {
        return { ok: false, code: 'BAD_TARGET', message: '隐身只能给自己的棋子' };
      }
      if (typeOf(sp) === KING) {
        return { ok: false, code: 'KING_FORBIDDEN', message: '国王不能隐身' };
      }
      var cur = next.effects.stealth[key];
      if (cur && next.ply < cur.until) {
        return { ok: false, code: 'ALREADY', message: '这枚棋子已经隐身了' };
      }
      next.effects.stealth[key] = {
        sq: targetSq,
        until: next.ply + 2,
        blockUntil: next.ply + 1,
      };
    } else if (def.key === 'tangle') {
      if (!isSq(targetSq)) return { ok: false, code: 'BAD_TARGET', message: '请选择一枚敌方棋子' };
      var tp = next.board[targetSq];
      if (tp === 0 || colorOf(tp) !== otherColor(color)) {
        return { ok: false, code: 'BAD_TARGET', message: '毛球只能丢向敌方棋子' };
      }
      if (typeOf(tp) === KING) {
        return { ok: false, code: 'KING_FORBIDDEN', message: '国王不能被毛球缠住' };
      }
      if (next.lastLock[key] === targetSq) {
        return { ok: false, code: 'REPEAT_LOCK', message: '同一枚棋子不能连续被缠住' };
      }
      next.lastLock[key] = targetSq;
      next.effects.lock[ek] = { sq: targetSq, until: next.ply + 2 };
    } else if (def.key === 'rush') {
      if (!isSq(targetSq)) return { ok: false, code: 'BAD_TARGET', message: '请选择一枚己方棋子' };
      var rp = next.board[targetSq];
      if (rp === 0 || colorOf(rp) !== color) {
        return { ok: false, code: 'BAD_TARGET', message: '提速只能给自己的棋子' };
      }
      var rushCur = next.effects.rush[key];
      if (rushCur && next.ply < rushCur.until) {
        return { ok: false, code: 'ALREADY', message: '本回合已经有提速棋子了' };
      }
      next.effects.rush[key] = {
        sq: targetSq,
        until: next.ply + 2,
        bonus: false,
        origin: -1,
      };
    } else if (def.key === 'shield') {
      var shCur = next.effects.shield[key];
      if (shCur && next.ply < shCur.until) {
        return { ok: false, code: 'ALREADY', message: '罐头护盾已经开启了' };
      }
      next.effects.shield[key] = { until: next.ply + 2 };
    } else if (def.key === 'sight') {
      next.effects.sight[key] = { until: next.ply + 30 };
    }

    var list = next.skills[key];
    list[index] = {
      id: slot.id,
      uses: def.key === 'sight' ? slot.uses : slot.uses - 1,
      readyAt: (next.turnNo[key] || 0) + def.cd,
    };

    next.lastSkill = {
      color: color,
      id: def.id,
      name: def.name,
      targetSq: isSq(targetSq) ? targetSq : -1,
    };
    return { ok: true, state: next };
  }

  // ===========================================================================
  // 9. 终局 / 认输 / 和棋
  // =========================================================================
  function finishGame(state, status, winner, reason) {
    var next = cloneStateLite(state);
    next.status = status;
    next.winner = winner;
    next.reason = reason;
    return next;
  }

  function reasonText(reason) {
    switch (reason) {
      case 'checkmate':
        return '将死';
      case 'stalemate':
        return '逼和（无子可动）';
      case 'fifty':
        return '50 步无进展';
      case 'material':
        return '子力不足杀棋';
      case 'repetition':
        return '三次重复局面';
      case 'resign':
        return '认输';
      case 'timeout':
        return '超时';
      case 'disconnect':
        return '断线超时';
      case 'draw-agree':
        return '双方和棋';
      case 'exit':
        return '对手离开对局';
      default:
        return '对局结束';
    }
  }

  // ===========================================================================
  // 10. 搜索与评估（单人练习）
  // =========================================================================
  function evaluateBoard(board, color) {
    var score = 0;
    for (var i = 0; i < 64; i++) {
      var p = board[i];
      if (p === 0) continue;
      var c = colorOf(p);
      var t = typeOf(p);
      var value = PIECE_VALUE[t] || 0;
      var f = fileOf(i);
      var r = rankOf(i);
      var positional = 0;
      if (t === PAWN) {
        var adv = c === WHITE ? r : 7 - r;
        positional = adv * 8;
        positional += 4 - Math.abs(3.5 - f);
      } else if (t === KNIGHT || t === BISHOP) {
        positional = 6 - (Math.abs(3.5 - f) + Math.abs(3.5 - r)) * 2;
      } else if (t === ROOK) {
        positional = (c === WHITE ? r : 7 - r) * 2;
      } else if (t === QUEEN) {
        positional = 2;
      } else if (t === KING) {
        var homeRank = c === WHITE ? 0 : 7;
        positional = r === homeRank ? 0 : -18;
      }
      score += (c === color ? 1 : -1) * (value + positional);
    }
    return score;
  }

  function makeForSearch(state, move) {
    var raw = applyRaw(state, move);
    return {
      board: raw.board,
      turn: otherColor(state.turn),
      castling: raw.castling,
      ep: raw.ep,
      half: raw.half,
      full: state.full,
      ply: raw.ply,
      turnNo: state.turnNo,
      skills: state.skills,
      effects: state.effects,
      lastLock: state.lastLock,
      status: 'playing',
      winner: 0,
      reason: '',
      inCheck: false,
      legalCount: 0,
      repCounts: state.repCounts,
      keys: state.keys,
      history: state.history,
      lastMove: move,
      lastCaptured: raw.captured,
      lastCapturedSq: raw.capturedSq,
      lastSkill: null,
      mode: state.mode,
      rushUsed: state.rushUsed,
    };
  }

  function orderMoves(state, moves) {
    var scored = [];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var target = state.board[m.to];
      var score = 0;
      if (target !== 0) score = 10 * (PIECE_VALUE[typeOf(target)] || 0) - (PIECE_VALUE[typeOf(state.board[m.from])] || 0);
      if (m.promo) score += 800;
      if (m.castle) score += 60;
      if (m.ep) score += 100;
      scored.push({ m: m, score: score });
    }
    scored.sort(function (a, b) {
      return b.score - a.score;
    });
    var out = [];
    for (var j = 0; j < scored.length; j++) out.push(scored[j].m);
    return out;
  }

  function negamax(state, depth, alpha, beta, rootColor) {
    var moves = legalMoves(state, state.turn);
    if (moves.length === 0) {
      if (inCheck(state, state.turn)) return -MATE_SCORE + (10 - depth) * 100;
      return 0;
    }
    if (depth <= 0) {
      return evaluateBoard(state.board, rootColor);
    }
    var ordered = orderMoves(state, moves);
    var best = -Infinity;
    for (var i = 0; i < ordered.length; i++) {
      var child = makeForSearch(state, ordered[i]);
      var score = -negamax(child, depth - 1, -beta, -alpha, rootColor);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function chooseMove(state, level) {
    if (state.status !== 'playing') return null;
    var color = state.turn;
    var moves = legalMoves(state, color);
    if (moves.length === 0) return null;
    if (!level || level <= 0) {
      var idx = Math.floor(Math.random() * moves.length);
      return moves[idx];
    }
    var ordered = orderMoves(state, moves);
    var depth = level >= 2 ? 3 : 2;
    var best = null;
    var bestScore = -Infinity;
    var alpha = -Infinity;
    for (var i = 0; i < ordered.length; i++) {
      var child = makeForSearch(state, ordered[i]);
      var score = -negamax(child, depth - 1, -Infinity, -alpha, color);
      if (score > bestScore) {
        bestScore = score;
        best = ordered[i];
      }
      if (bestScore > alpha) alpha = bestScore;
    }
    if (!best) best = ordered[0];
    return best;
  }

  // ===========================================================================
  // 11. 序列化与联机同步
  // =========================================================================
  function exportSync(state) {
    function effectTriple(rec) {
      if (!rec) return [];
      var arr = [];
      var keys = Object.keys(rec);
      for (var i = 0; i < keys.length; i++) arr.push(rec[keys[i]]);
      return arr;
    }
    function packColor(k) {
      return [
        effectTriple(state.effects.stealth[k]),
        effectTriple(state.effects.lock[k]),
        effectTriple(state.effects.shield[k]),
        effectTriple(state.effects.rush[k]),
      ];
    }
    var rep = [];
    var repKeys = Object.keys(state.repCounts);
    for (var i = 0; i < repKeys.length && rep.length < 24; i++) {
      var count = state.repCounts[repKeys[i]];
      if (count > 1) {
        rep.push(keyHash(repKeys[i]));
        rep.push(count);
      }
    }
    return {
      b: state.board.slice(),
      u: state.turn === WHITE ? 0 : 1,
      c: state.castling,
      e: state.ep,
      h: state.half,
      f: state.full,
      p: state.ply,
      tn: [state.turnNo.w, state.turnNo.b],
      sk: [
        state.skills.w.map(function (s) {
          return [s.id, s.uses, s.readyAt];
        }),
        state.skills.b.map(function (s) {
          return [s.id, s.uses, s.readyAt];
        }),
      ],
      ef: [packColor('w'), packColor('b')],
      ll: [state.lastLock.w, state.lastLock.b],
      rp: rep,
    };
  }

  function importSync(payload) {
    if (!payload || !Array.isArray(payload.b) || payload.b.length !== 64) return null;
    var board = [];
    for (var i = 0; i < 64; i++) {
      var v = payload.b[i];
      if (typeof v !== 'number' || v < -6 || v > 6) return null;
      board.push(v | 0);
    }
    if (board.indexOf(KING) < 0 || board.indexOf(-KING) < 0) return null;

    function unpackColor(arr) {
      var out = emptyEffects();
      if (!Array.isArray(arr)) return out;
      var groups = ['stealth', 'lock', 'shield', 'rush'];
      var names = [
        ['sq', 'until', 'blockUntil'],
        ['sq', 'until'],
        ['until'],
        ['sq', 'until', 'bonus', 'origin'],
      ];
      for (var g = 0; g < groups.length; g++) {
        var rec = arr[g];
        if (!Array.isArray(rec) || rec.length === 0) continue;
        var obj = {};
        for (var f = 0; f < names[g].length && f < rec.length; f++) {
          obj[names[g][f]] = rec[f];
        }
        out[groups[g]] = obj;
      }
      return out;
    }

    var skills = { w: [], b: [] };
    if (Array.isArray(payload.sk)) {
      var sideKeys = ['w', 'b'];
      for (var s = 0; s < 2; s++) {
        var list = payload.sk[s];
        if (!Array.isArray(list)) continue;
        for (var n = 0; n < list.length; n++) {
          var item = list[n];
          if (!Array.isArray(item) || item.length < 3) continue;
          skills[sideKeys[s]].push({ id: item[0], uses: item[1], readyAt: item[2] });
        }
      }
    }

    var effectsW = unpackColor(payload.ef ? payload.ef[0] : null);
    var effectsB = unpackColor(payload.ef ? payload.ef[1] : null);
    var effects = emptyEffects();
    var groupsAll = ['stealth', 'lock', 'shield', 'rush'];
    for (var q = 0; q < groupsAll.length; q++) {
      effects[groupsAll[q]].w = effectsW[groupsAll[q]];
      effects[groupsAll[q]].b = effectsB[groupsAll[q]];
    }

    var repCounts = {};
    var state = {
      board: board,
      turn: payload.u === 0 ? WHITE : BLACK,
      castling: typeof payload.c === 'number' ? payload.c & CASTLE_ALL : 0,
      ep: isSq(payload.e) ? payload.e : -1,
      half: typeof payload.h === 'number' ? payload.h : 0,
      full: typeof payload.f === 'number' ? payload.f : 1,
      ply: typeof payload.p === 'number' ? payload.p : 0,
      turnNo: {
        w: Array.isArray(payload.tn) ? payload.tn[0] | 0 : 1,
        b: Array.isArray(payload.tn) ? payload.tn[1] | 0 : 1,
      },
      skills: skills,
      effects: effects,
      lastLock: {
        w: Array.isArray(payload.ll) ? payload.ll[0] : -1,
        b: Array.isArray(payload.ll) ? payload.ll[1] : -1,
      },
      status: 'playing',
      winner: 0,
      reason: '',
      inCheck: false,
      legalCount: 0,
      repCounts: repCounts,
      keys: [],
      history: [],
      lastMove: null,
      lastCaptured: 0,
      lastCapturedSq: -1,
      lastSkill: null,
      mode: 'ranked',
      rushUsed: false,
    };

    if (Array.isArray(payload.rp)) {
      for (var r = 0; r + 1 < payload.rp.length; r += 2) {
        repCounts[String(payload.rp[r])] = payload.rp[r + 1];
      }
    }

    updateStatus(state);
    return state;
  }

  // ===========================================================================
  // 12. 导出
  // =========================================================================
  KC.WHITE = WHITE;
  KC.BLACK = BLACK;
  KC.PAWN = PAWN;
  KC.KNIGHT = KNIGHT;
  KC.BISHOP = BISHOP;
  KC.ROOK = ROOK;
  KC.QUEEN = QUEEN;
  KC.KING = KING;
  KC.SKILL_DEFS = SKILL_DEFS;
  KC.TYPE_LETTER = TYPE_LETTER;

  KC.fileOf = fileOf;
  KC.rankOf = rankOf;
  KC.sqOf = sqOf;
  KC.algebraic = algebraic;
  KC.parseSquare = parseSquare;
  KC.colorOf = colorOf;
  KC.typeOf = typeOf;
  KC.colorKey = colorKey;
  KC.otherColor = otherColor;

  KC.makeRng = makeRng;
  KC.rollLoadout = rollLoadout;
  KC.newGame = createState;
  KC.positionKey = positionKey;
  KC.keyHash = keyHash;

  KC.isAttacked = isAttacked;
  KC.inCheck = inCheck;
  KC.kingSquare = kingSquare;
  KC.pseudoMoves = pseudoMoves;
  KC.legalMoves = legalMoves;
  KC.movesFrom = movesFrom;
  KC.findMove = findMove;
  KC.commitMove = commitMove;
  KC.skipBonus = skipBonus;
  KC.rushBonusActive = rushBonusActive;
  KC.updateStatus = updateStatus;
  KC.isInsufficientMaterial = isInsufficientMaterial;

  KC.skillList = skillList;
  KC.skillReady = skillReady;
  KC.findSkillIndex = findSkillIndex;
  KC.useSkill = useSkill;

  KC.finishGame = finishGame;
  KC.reasonText = reasonText;
  KC.toMoveText = toMoveText;

  KC.chooseMove = chooseMove;
  KC.evaluateBoard = evaluateBoard;

  KC.exportSync = exportSync;
  KC.importSync = importSync;

  // ===========================================================================
  // 13. FEN 读写（调试、复盘与规则自测）
  // ===========================================================================
  function fromFEN(fen, opts) {
    opts = opts || {};
    var parts = String(fen).trim().split(/\s+/);
    if (parts.length < 4) return null;
    var board = new Array(64).fill(0);
    var rows = parts[0].split('/');
    if (rows.length !== 8) return null;
    for (var r = 0; r < 8; r++) {
      var rank = 7 - r;
      var file = 0;
      var row = rows[r];
      for (var i = 0; i < row.length; i++) {
        var ch = row.charAt(i);
        if (ch >= '1' && ch <= '8') {
          file += parseInt(ch, 10);
          continue;
        }
        var lower = ch.toLowerCase();
        var type = { p: PAWN, n: KNIGHT, b: BISHOP, r: ROOK, q: QUEEN, k: KING }[lower];
        if (!type || file > 7) return null;
        board[sqOf(file, rank)] = ch === lower ? type * BLACK : type * WHITE;
        file += 1;
      }
      if (file !== 8) return null;
    }

    var castling = 0;
    if (parts[2].indexOf('K') >= 0) castling |= CASTLE_WK;
    if (parts[2].indexOf('Q') >= 0) castling |= CASTLE_WQ;
    if (parts[2].indexOf('k') >= 0) castling |= CASTLE_BK;
    if (parts[2].indexOf('q') >= 0) castling |= CASTLE_BQ;

    var state = createState({ seed: opts.seed || 20260821 });
    state.board = board;
    state.turn = parts[1] === 'b' ? BLACK : WHITE;
    state.castling = castling;
    state.ep = parts[3] === '-' ? -1 : parseSquare(parts[3]);
    state.half = parseInt(parts[4], 10) || 0;
    state.full = parseInt(parts[5], 10) || 1;
    state.ply = 0;
    state.turnNo = { w: state.turn === WHITE ? 1 : 0, b: state.turn === BLACK ? 1 : 0 };
    state.repCounts = {};
    state.keys = [];
    state.history = [];
    state.effects = emptyEffects();
    if (opts.skillIds) {
      state.skills = {
        w: buildSlots(opts.skillIds.w, opts.cdJitter && opts.cdJitter.w),
        b: buildSlots(opts.skillIds.b, opts.cdJitter && opts.cdJitter.b),
      };
    }
    state.repCounts[positionKey(state)] = 1;
    updateStatus(state);
    return state;
  }

  function toFEN(state) {
    var rows = [];
    for (var rank = 7; rank >= 0; rank--) {
      var row = '';
      var gap = 0;
      for (var file = 0; file < 8; file++) {
        var p = state.board[sqOf(file, rank)];
        if (p === 0) {
          gap += 1;
          continue;
        }
        if (gap > 0) {
          row += String(gap);
          gap = 0;
        }
        var letter = TYPE_LETTER[typeOf(p)];
        row += colorOf(p) === WHITE ? letter.toUpperCase() : letter;
      }
      if (gap > 0) row += String(gap);
      rows.push(row);
    }
    var castle = '';
    if (state.castling & CASTLE_WK) castle += 'K';
    if (state.castling & CASTLE_WQ) castle += 'Q';
    if (state.castling & CASTLE_BK) castle += 'k';
    if (state.castling & CASTLE_BQ) castle += 'q';
    return [
      rows.join('/'),
      state.turn === WHITE ? 'w' : 'b',
      castle || '-',
      state.ep >= 0 ? algebraic(state.ep) : '-',
      String(state.half),
      String(state.full),
    ].join(' ');
  }

  KC.fromFEN = fromFEN;
  KC.toFEN = toFEN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
