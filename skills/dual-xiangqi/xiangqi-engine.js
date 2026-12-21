/**
 * 双猫象棋 · 中国象棋规则引擎（KCS-DUAL-XIANGQI · 鹿台阁）
 *
 * 纯离线、零依赖的 9×10 中国象棋内核：
 * - 全部七种棋子的走法生成（含马腿、象眼、炮架、过河兵、九宫限制）
 * - 将军 / 将死 / 困毙 / 将帅照面 判定（走子后自身不可被将军）
 * - 中文记谱（红方汉字、黑方阿拉伯数字，同名子「前/后」区分）
 * - 重复局面与自然限着素材（供上层判和）
 * - 带静态搜索的 Alpha-Beta 棋力 AI，供单人陪练
 *
 * 该文件不接触 DOM、不接触任何宿主接口，可在 Node 中直接单测。
 */
var XQEngine = (function () {
  'use strict';

  var COLS = 9;
  var ROWS = 10;
  var CELLS = 90;

  var RED = 1;
  var BLACK = 2;

  // 棋子类型（用正整数表示，黑方在棋盘上存为负值）
  var K = 1; // 帅 / 将
  var A = 2; // 仕 / 士
  var B = 3; // 相 / 象
  var N = 4; // 马
  var R = 5; // 车
  var C = 6; // 炮
  var P = 7; // 兵 / 卒

  var GLYPH = {
    1: { 1: '\u5e05', 2: '\u4ed5', 3: '\u76f8', 4: '\u9a6c', 5: '\u8f66', 6: '\u70ae', 7: '\u5175' },
    2: { 1: '\u5c06', 2: '\u58eb', 3: '\u8c61', 4: '\u9a6c', 5: '\u8f66', 6: '\u70ae', 7: '\u5352' },
  };

  var LETTER_TYPE = { k: K, a: A, b: B, n: N, r: R, c: C, p: P };
  var TYPE_KEY = ['', 'K', 'A', 'B', 'N', 'R', 'C', 'P'];

  var START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR';

  var KING_STEPS = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  var DIAG_STEPS = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  var HORSE_STEPS = [
    [-2, -1],
    [-2, 1],
    [2, -1],
    [2, 1],
    [-1, -2],
    [1, -2],
    [-1, 2],
    [1, 2],
  ];
  var LINE_DIRS = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  function idx(r, c) {
    return r * COLS + c;
  }
  function rowOf(sq) {
    return (sq / COLS) | 0;
  }
  function colOf(sq) {
    return sq % COLS;
  }
  function inside(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS;
  }
  function colorOf(v) {
    if (!v) return 0;
    return v > 0 ? RED : BLACK;
  }
  function typeOf(v) {
    return v < 0 ? -v : v;
  }
  function other(color) {
    return color === RED ? BLACK : RED;
  }

  function emptyBoard() {
    var board = new Array(CELLS);
    for (var i = 0; i < CELLS; i++) board[i] = 0;
    return board;
  }

  function parseBoard(fen) {
    var board = emptyBoard();
    var rows = String(fen || '')
      .trim()
      .split(/\s+/)[0]
      .split('/');
    for (var r = 0; r < ROWS; r++) {
      var line = rows[r] || '';
      var c = 0;
      for (var i = 0; i < line.length; i++) {
        var ch = line.charAt(i);
        if (ch >= '1' && ch <= '9') {
          c += Number(ch);
          continue;
        }
        var type = LETTER_TYPE[ch.toLowerCase()];
        if (type && c < COLS) {
          board[idx(r, c)] = ch === ch.toLowerCase() ? -type : type;
        }
        c++;
      }
    }
    return board;
  }

  function initialBoard() {
    return parseBoard(START_FEN);
  }

  function cloneBoard(board) {
    return board.slice(0);
  }

  function boardKey(board) {
    var out = '';
    for (var i = 0; i < CELLS; i++) {
      var v = board[i];
      out += v === 0 ? '.' : v > 0 ? TYPE_KEY[v] : TYPE_KEY[-v].toLowerCase();
    }
    return out;
  }

  function positionKey(board, turn) {
    return boardKey(board) + (turn === RED ? '|r' : '|b');
  }

  /** boardKey 的逆运算，用于极长对局时用 90 字符棋盘串做轻量重同步。 */
  function parseBoardKey(key) {
    var board = emptyBoard();
    if (typeof key !== 'string') return board;
    for (var i = 0; i < CELLS && i < key.length; i++) {
      var ch = key.charAt(i);
      if (!ch || ch === '.') continue;
      var type = TYPE_KEY.indexOf(ch.toUpperCase());
      if (type > 0) board[i] = ch === ch.toLowerCase() ? -type : type;
    }
    return board;
  }

  function inPalace(r, c, color) {
    if (c < 3 || c > 5) return false;
    return color === RED ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
  }

  function ownSide(r, color) {
    return color === RED ? r >= 5 : r <= 4;
  }

  function pushMove(board, moves, from, r, c, color) {
    if (!inside(r, c)) return false;
    var target = board[idx(r, c)];
    if (target && colorOf(target) === color) return false;
    moves.push({ from: from, to: idx(r, c) });
    return target === 0;
  }

  function genPieceMoves(board, from, v, moves) {
    var color = colorOf(v);
    var type = typeOf(v);
    var r = rowOf(from);
    var c = colOf(from);
    var i;
    var d;
    var nr;
    var nc;

    if (type === K) {
      for (i = 0; i < KING_STEPS.length; i++) {
        d = KING_STEPS[i];
        nr = r + d[0];
        nc = c + d[1];
        if (inPalace(nr, nc, color)) pushMove(board, moves, from, nr, nc, color);
      }
      return;
    }

    if (type === A) {
      for (i = 0; i < DIAG_STEPS.length; i++) {
        d = DIAG_STEPS[i];
        nr = r + d[0];
        nc = c + d[1];
        if (inPalace(nr, nc, color)) pushMove(board, moves, from, nr, nc, color);
      }
      return;
    }

    if (type === B) {
      for (i = 0; i < DIAG_STEPS.length; i++) {
        d = DIAG_STEPS[i];
        nr = r + d[0] * 2;
        nc = c + d[1] * 2;
        if (!inside(nr, nc)) continue;
        if (!ownSide(nr, color)) continue; // 象/相不过河
        if (board[idx(r + d[0], c + d[1])]) continue; // 塞象眼
        pushMove(board, moves, from, nr, nc, color);
      }
      return;
    }

    if (type === N) {
      for (i = 0; i < HORSE_STEPS.length; i++) {
        d = HORSE_STEPS[i];
        nr = r + d[0];
        nc = c + d[1];
        if (!inside(nr, nc)) continue;
        var legR = r + (d[0] === 2 ? 1 : d[0] === -2 ? -1 : 0);
        var legC = c + (d[1] === 2 ? 1 : d[1] === -2 ? -1 : 0);
        if (board[idx(legR, legC)]) continue; // 蹩马腿
        pushMove(board, moves, from, nr, nc, color);
      }
      return;
    }

    if (type === R) {
      for (i = 0; i < LINE_DIRS.length; i++) {
        d = LINE_DIRS[i];
        nr = r + d[0];
        nc = c + d[1];
        while (inside(nr, nc)) {
          var rv = board[idx(nr, nc)];
          if (!rv) {
            moves.push({ from: from, to: idx(nr, nc) });
          } else {
            if (colorOf(rv) !== color) moves.push({ from: from, to: idx(nr, nc) });
            break;
          }
          nr += d[0];
          nc += d[1];
        }
      }
      return;
    }

    if (type === C) {
      for (i = 0; i < LINE_DIRS.length; i++) {
        d = LINE_DIRS[i];
        nr = r + d[0];
        nc = c + d[1];
        var screened = false;
        while (inside(nr, nc)) {
          var cv = board[idx(nr, nc)];
          if (!screened) {
            if (!cv) moves.push({ from: from, to: idx(nr, nc) });
            else screened = true; // 找到炮架
          } else if (cv) {
            if (colorOf(cv) !== color) moves.push({ from: from, to: idx(nr, nc) });
            break; // 炮架之后第一子即目标
          }
          nr += d[0];
          nc += d[1];
        }
      }
      return;
    }

    if (type === P) {
      var forward = color === RED ? -1 : 1;
      pushMove(board, moves, from, r + forward, c, color);
      var crossed = color === RED ? r <= 4 : r >= 5;
      if (crossed) {
        pushMove(board, moves, from, r, c - 1, color);
        pushMove(board, moves, from, r, c + 1, color);
      }
    }
  }

  function generateMoves(board, color, out) {
    var moves = out || [];
    for (var sq = 0; sq < CELLS; sq++) {
      var v = board[sq];
      if (!v) continue;
      if (colorOf(v) !== color) continue;
      genPieceMoves(board, sq, v, moves);
    }
    return moves;
  }

  function findKing(board, color) {
    var target = color === RED ? K : -K;
    for (var i = 0; i < CELLS; i++) {
      if (board[i] === target) return i;
    }
    return -1;
  }

  /**
   * 目标格是否被 by 方攻击（含将帅照面）。
   * 只做反向探测，不生成整盘走法，速度快且与走法规则严格一致。
   */
  function isAttacked(board, sq, by) {
    if (sq < 0) return false;
    var r = rowOf(sq);
    var c = colOf(sq);
    var i;
    var nr;
    var nc;
    var v;

    // 1) 兵/卒：正面一格 + 过河后的左右一格
    var pawnFromRow = by === RED ? r + 1 : r - 1;
    if (inside(pawnFromRow, c)) {
      v = board[idx(pawnFromRow, c)];
      if (v && colorOf(v) === by && typeOf(v) === P) return true;
    }
    var pawnCrossed = by === RED ? r <= 4 : r >= 5;
    if (pawnCrossed) {
      v = board[idx(r, c - 1)] || 0;
      if (c - 1 >= 0 && v && colorOf(v) === by && typeOf(v) === P) return true;
      if (c + 1 < COLS) {
        v = board[idx(r, c + 1)];
        if (v && colorOf(v) === by && typeOf(v) === P) return true;
      }
    }

    // 2) 马：反向八个马位，注意马腿
    for (i = 0; i < HORSE_STEPS.length; i++) {
      var d = HORSE_STEPS[i];
      nr = r + d[0];
      nc = c + d[1];
      if (!inside(nr, nc)) continue;
      v = board[idx(nr, nc)];
      if (!v || colorOf(v) !== by || typeOf(v) !== N) continue;
      var legR = nr - (d[0] === 2 ? 1 : d[0] === -2 ? -1 : 0);
      var legC = nc - (d[1] === 2 ? 1 : d[1] === -2 ? -1 : 0);
      if (!board[idx(legR, legC)]) return true;
    }

    // 3) 车 / 将 / 炮：沿四条直线扫描
    for (i = 0; i < LINE_DIRS.length; i++) {
      var dir = LINE_DIRS[i];
      nr = r + dir[0];
      nc = c + dir[1];
      var firstSq = -1;
      while (inside(nr, nc)) {
        if (board[idx(nr, nc)]) {
          firstSq = idx(nr, nc);
          break;
        }
        nr += dir[0];
        nc += dir[1];
      }
      if (firstSq < 0) continue;
      var fv = board[firstSq];
      var ft = typeOf(fv);
      var sameSide = colorOf(fv) === by;
      if (sameSide) {
        if (ft === R) return true;
        // 将/帅：贴身一格攻击；同列远距离即「将帅照面」
        if (ft === K && (firstSq === sq + dir[0] * COLS + dir[1] || dir[0] !== 0)) return true;
      }
      // 炮：越过炮架后的第一子
      nr = rowOf(firstSq) + dir[0];
      nc = colOf(firstSq) + dir[1];
      while (inside(nr, nc)) {
        var cv = board[idx(nr, nc)];
        if (cv) {
          if (colorOf(cv) === by && typeOf(cv) === C) return true;
          break;
        }
        nr += dir[0];
        nc += dir[1];
      }
    }

    return false;
  }

  function isInCheck(board, color) {
    return isAttacked(board, findKing(board, color), other(color));
  }

  function generateLegalMoves(board, color) {
    var pseudo = generateMoves(board, color, []);
    var legal = [];
    var enemy = other(color);
    var kingSq = findKing(board, color);
    var kingVal = color === RED ? K : -K;
    for (var i = 0; i < pseudo.length; i++) {
      var mv = pseudo[i];
      var piece = board[mv.from];
      var captured = board[mv.to];
      board[mv.to] = piece;
      board[mv.from] = 0;
      var ksq = piece === kingVal ? mv.to : kingSq;
      var bad = ksq < 0 || isAttacked(board, ksq, enemy);
      board[mv.from] = piece;
      board[mv.to] = captured;
      if (!bad) legal.push(mv);
    }
    return legal;
  }

  /** 执行走子，返回被吃子（供悔棋还原）。 */
  function applyMove(board, mv) {
    var captured = board[mv.to];
    board[mv.to] = board[mv.from];
    board[mv.from] = 0;
    return captured;
  }

  function undoMove(board, mv, captured) {
    board[mv.from] = board[mv.to];
    board[mv.to] = captured || 0;
  }

  // ---------------------------------------------------------------- 中文记谱

  var CN_NUM = ['\u96f6', '\u4e00', '\u4e8c', '\u4e09', '\u56db', '\u4e94', '\u516d', '\u4e03', '\u516b', '\u4e5d'];

  function fileLabel(color, c) {
    return color === RED ? CN_NUM[9 - c] : String(c + 1);
  }
  function countLabel(color, n) {
    return color === RED ? CN_NUM[n] : String(n);
  }

  /**
   * 生成标准中文记谱，例如「炮二平五」「马8进7」「前兵进一」。
   * 需在走子之前调用（依赖走子前的棋盘做同名子判定）。
   */
  function moveNotation(board, mv) {
    var v = board[mv.from];
    if (!v) return '';
    var color = colorOf(v);
    var type = typeOf(v);
    var fr = rowOf(mv.from);
    var fc = colOf(mv.from);
    var tr = rowOf(mv.to);
    var tc = colOf(mv.to);
    var name = GLYPH[color][type];
    var head;

    var sameFile = [];
    for (var sq = 0; sq < CELLS; sq++) {
      var w = board[sq];
      if (w && colorOf(w) === color && typeOf(w) === type && colOf(sq) === fc) sameFile.push(sq);
    }
    if (sameFile.length > 1) {
      sameFile.sort(function (a, b) {
        return color === RED ? rowOf(a) - rowOf(b) : rowOf(b) - rowOf(a);
      });
      var pos = 0;
      for (var k = 0; k < sameFile.length; k++) {
        if (sameFile[k] === mv.from) pos = k;
      }
      var marks = sameFile.length === 2 ? ['\u524d', '\u540e'] : sameFile.length === 3 ? ['\u524d', '\u4e2d', '\u540e'] : ['\u524d', '\u4e8c', '\u4e09', '\u540e'];
      head = (marks[pos] || '\u524d') + name;
    } else {
      head = name + fileLabel(color, fc);
    }

    if (fr === tr) return head + '\u5e73' + fileLabel(color, tc);

    var forward = color === RED ? tr < fr : tr > fr;
    var verb = forward ? '\u8fdb' : '\u9000';
    if (type === K || type === A || type === B || type === N) {
      return head + verb + fileLabel(color, tc);
    }
    return head + verb + countLabel(color, Math.abs(tr - fr));
  }

  // ------------------------------------------------------------------ 评估

  var PIECE_VALUE = [0, 9000, 220, 220, 460, 1000, 520, 110];

  function evaluate(board) {
    var score = 0;
    var advCount = { 1: 0, 2: 0 };
    var eleCount = { 1: 0, 2: 0 };
    for (var sq = 0; sq < CELLS; sq++) {
      var v = board[sq];
      if (!v) continue;
      var color = colorOf(v);
      var type = typeOf(v);
      var r = rowOf(sq);
      var c = colOf(sq);
      var s = PIECE_VALUE[type];

      if (type === P) {
        var advance = color === RED ? 6 - r : r - 3;
        if (advance < 0) advance = 0;
        var crossed = color === RED ? r <= 4 : r >= 5;
        s += advance * 9 + (crossed ? 24 : 0);
        if (c >= 3 && c <= 5) s += 6;
      } else if (type === N || type === C) {
        s += (4 - Math.abs(c - 4)) * 5 + (color === RED ? (9 - r) : r) * 2;
      } else if (type === R) {
        s += (4 - Math.abs(c - 4)) * 3;
      } else if (type === A) {
        advCount[color] += 1;
      } else if (type === B) {
        eleCount[color] += 1;
      }

      score += (color === RED ? 1 : -1) * s;
    }
    score += (advCount[RED] - advCount[BLACK]) * 12;
    score += (eleCount[RED] - eleCount[BLACK]) * 8;
    return score;
  }

  // ------------------------------------------------------------------ 搜索

  var MATE = 900000;

  function orderMoves(board, moves) {
    for (var i = 0; i < moves.length; i++) {
      var mv = moves[i];
      var victim = board[mv.to];
      var attacker = board[mv.from];
      mv.score = victim ? PIECE_VALUE[typeOf(victim)] * 10 - PIECE_VALUE[typeOf(attacker)] : 0;
    }
    moves.sort(function (a, b) {
      return b.score - a.score;
    });
    return moves;
  }

  /**
   * 迭代加深 Alpha-Beta。返回 { move, score, depth, nodes }。
   * depth 建议 3~4，timeMs 建议 300~900（按桌面端算力自适应）。
   */
  function searchBestMove(board, color, options) {
    var opts = options || {};
    var maxDepth = Math.max(1, Math.min(4, opts.depth || 3));
    var budget = opts.timeMs || 650;
    var start = Date.now();
    var deadline = start + budget;
    var nodes = 0;
    var aborted = false;
    var bestMove = null;
    var bestScore = 0;
    var reachedDepth = 0;

    function outOfTime() {
      if (aborted) return true;
      if ((nodes & 511) === 0 && Date.now() > deadline) aborted = true;
      if (nodes > 260000) aborted = true;
      return aborted;
    }

    function evaluateFor(side) {
      var raw = evaluate(board);
      return side === RED ? raw : -raw;
    }

    function quiesce(side, alpha, beta, qdepth) {
      nodes++;
      var stand = evaluateFor(side);
      if (qdepth >= 3 || outOfTime()) return stand;
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;

      var all = generateLegalMoves(board, side);
      var caps = [];
      for (var i = 0; i < all.length; i++) {
        if (board[all[i].to]) caps.push(all[i]);
      }
      orderMoves(board, caps);
      for (var j = 0; j < caps.length; j++) {
        var mv = caps[j];
        var captured = applyMove(board, mv);
        var score = -quiesce(other(side), -beta, -alpha, qdepth + 1);
        undoMove(board, mv, captured);
        if (aborted) return alpha;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    function nega(side, depth, alpha, beta, ply) {
      nodes++;
      if (outOfTime()) return 0;
      if (depth <= 0) return quiesce(side, alpha, beta, 0);

      var moves = generateLegalMoves(board, side);
      if (!moves.length) return -MATE + ply; // 将死或困毙，均判负
      orderMoves(board, moves);

      var best = -Infinity;
      for (var i = 0; i < moves.length; i++) {
        var mv = moves[i];
        var captured = applyMove(board, mv);
        var score = -nega(other(side), depth - 1, -beta, -alpha, ply + 1);
        undoMove(board, mv, captured);
        if (aborted) return best === -Infinity ? 0 : best;
        if (score > best) best = score;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      return best;
    }

    for (var depth = 2; depth <= maxDepth; depth++) {
      var legal = generateLegalMoves(board, color);
      if (!legal.length) return { move: null, score: -MATE, depth: 0, nodes: nodes };
      orderMoves(board, legal);

      var alpha = -Infinity;
      var beta = Infinity;
      var localBest = null;
      var localScore = -Infinity;
      var bestPool = [];

      for (var i = 0; i < legal.length; i++) {
        var mv = legal[i];
        var captured = applyMove(board, mv);
        var score = -nega(other(color), depth - 1, -beta, -alpha, 1);
        undoMove(board, mv, captured);
        if (aborted) break;
        if (score > localScore + 0.5) {
          localScore = score;
          localBest = mv;
          bestPool = [mv];
        } else if (Math.abs(score - localScore) <= 0.5) {
          bestPool.push(mv);
        }
        if (score > alpha) alpha = score;
      }

      if (bestPool.length > 1) localBest = bestPool[Math.floor(Math.random() * bestPool.length)];
      if (!aborted && localBest) {
        bestMove = localBest;
        bestScore = localScore;
        reachedDepth = depth;
      }
      if (aborted) break;
      if (Math.abs(localScore) > MATE - 1000) break; // 已找到必杀
      if (Date.now() > deadline) break;
    }

    if (!bestMove) {
      var fallback = generateLegalMoves(board, color);
      bestMove = fallback.length ? fallback[Math.floor(Math.random() * fallback.length)] : null;
      bestScore = 0;
    }
    return { move: bestMove, score: bestScore, depth: reachedDepth, nodes: nodes };
  }

  return {
    COLS: COLS,
    ROWS: ROWS,
    CELLS: CELLS,
    RED: RED,
    BLACK: BLACK,
    K: K,
    A: A,
    B: B,
    N: N,
    R: R,
    C: C,
    P: P,
    GLYPH: GLYPH,
    START_FEN: START_FEN,
    idx: idx,
    rowOf: rowOf,
    colOf: colOf,
    inside: inside,
    colorOf: colorOf,
    typeOf: typeOf,
    other: other,
    emptyBoard: emptyBoard,
    parseBoard: parseBoard,
    initialBoard: initialBoard,
    cloneBoard: cloneBoard,
    boardKey: boardKey,
    parseBoardKey: parseBoardKey,
    positionKey: positionKey,
    inPalace: inPalace,
    generateMoves: generateMoves,
    generateLegalMoves: generateLegalMoves,
    findKing: findKing,
    isAttacked: isAttacked,
    isInCheck: isInCheck,
    applyMove: applyMove,
    undoMove: undoMove,
    moveNotation: moveNotation,
    evaluate: evaluate,
    searchBestMove: searchBestMove,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = XQEngine;
}
