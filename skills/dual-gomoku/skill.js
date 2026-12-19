/**
 * Dual-Cat Gomoku (双猫五子棋 · KCS-DUAL-GOMOKU)
 * Community contribution by @YuanXia119 (KuroCat PR #323),
 * bridged to KuroCat Skills API v3 (`visit.coop`, `pet.react`, `pet.meta`, `storage.local`).
 *
 * Features:
 * - Warm Kaya wood 15x15 canvas board with star points, coordinates, move numbers & pulse ripple
 * - Optional Renju forbidden-move checker (三三 / 四四 / 长连) with red X hover indicator
 * - Custom-skin SVG cat avatars with dynamic moods & 4 quick cat-speech bubbles
 * - 90ms real-time peer hover aim ring, deadlock-free undo/rematch negotiation, resign & compact state resync
 * - Stranger-room safe wire payloads (short ASCII tokens only, compact integer move sync < 1 KB)
 * - Built-in AI sparring partner, Web Audio stone clack sounds & local W/L stats persistence
 */
(function () {
  'use strict';

  var BOARD_SIZE = 15;
  var EMPTY = 0;
  var BLACK = 1;
  var WHITE = 2;

  var DIRS = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  var COL_LETTERS = 'ABCDEFGHIJKLMNO';
  var STAR_POINTS = [
    [3, 3],
    [3, 11],
    [7, 7],
    [11, 3],
    [11, 11],
  ];

  var QUICK_EMOTES = [
    { id: 'hi', label: '👋 请多指教', text: '👋 请多指教喵~', mood: 'happy' },
    { id: 'think', label: '🤔 让我想想', text: '🤔 这手有点东西，让我想想…', mood: 'think' },
    { id: 'nice', label: '✨ 好棋！', text: '✨ 哇，这步棋下得真妙！', mood: 'surprised' },
    { id: 'gg', label: '🐾 承让啦', text: '🐾 嘿嘿，承让承让~', mood: 'happy' },
  ];

  var EMOTE_BY_ID = {};
  for (var ei = 0; ei < QUICK_EMOTES.length; ei++) {
    EMOTE_BY_ID[QUICK_EMOTES[ei].id] = QUICK_EMOTES[ei];
  }

  // Inline breed palettes aligned with KuroCat BUILTIN_WEB_CATS
  var DEMO_SKINS = {
    black: {
      id: 'black',
      name: '小黑猫',
      furColor: '#141314',
      earOuterColor: '#141314',
      earInnerColor: '#4c3e47',
      eyeColorTop: '#d4f044',
      eyeColorBottom: '#d4f044',
      pupilColor: '#0e0e10',
      noseColor: '#f472b6',
      blushColor: '#fda4af',
      outlineColor: '#46434b',
    },
    'orange-tabby': {
      id: 'orange-tabby',
      name: '大橘猫',
      furColor: '#f2a452',
      earOuterColor: '#e38c38',
      earInnerColor: '#f3b9b5',
      stripeColor: '#b85d19',
      eyeColorTop: '#b86b14',
      eyeColorBottom: '#ffd369',
      pupilColor: '#141210',
      noseColor: '#ee8d98',
      blushColor: '#f596a2',
      outlineColor: '#6b4322',
    },
    white: {
      id: 'white',
      name: '白团子',
      furColor: '#fcfbf8',
      earOuterColor: '#f2ece2',
      earInnerColor: '#f5b8c2',
      eyeColorTop: '#3b82f6',
      eyeColorBottom: '#93c5fd',
      pupilColor: '#0f172a',
      noseColor: '#f48ea0',
      blushColor: '#fda4af',
      outlineColor: '#6e6258',
    },
    tuxedo: {
      id: 'tuxedo',
      name: '奶牛猫',
      furColor: '#1d1f24',
      earOuterColor: '#1d1f24',
      earInnerColor: '#dfb6bc',
      maskColor: '#faf9f5',
      eyeColorTop: '#6db840',
      eyeColorBottom: '#d8f568',
      pupilColor: '#0e1012',
      noseColor: '#ee9aa6',
      blushColor: '#f492a6',
      outlineColor: '#484c56',
    },
    calico: {
      id: 'calico',
      name: '三花猫',
      furColor: '#fcfaf5',
      earOuterColor: '#3c3634',
      earInnerColor: '#f2bfc4',
      maskColor: '#ea9446',
      eyeColorTop: '#5a8f3d',
      eyeColorBottom: '#c9e87c',
      pupilColor: '#101412',
      noseColor: '#ef95a2',
      blushColor: '#f498a8',
      outlineColor: '#4f4640',
    },
    siamese: {
      id: 'siamese',
      name: '暹罗猫',
      furColor: '#f3eadb',
      earOuterColor: '#3e2e24',
      earInnerColor: '#bfa494',
      maskColor: '#4a382c',
      eyeColorTop: '#245ab8',
      eyeColorBottom: '#8ad4ff',
      pupilColor: '#0e1320',
      noseColor: '#3c2b22',
      blushColor: '#e89aa6',
      outlineColor: '#4c3b30',
    },
    ragdoll: {
      id: 'ragdoll',
      name: '布偶猫',
      furColor: '#f6f0e6',
      earOuterColor: '#968579',
      earInnerColor: '#f4c0c7',
      maskColor: '#9a897d',
      eyeColorTop: '#244b8f',
      eyeColorBottom: '#92d6ff',
      pupilColor: '#101624',
      noseColor: '#ee8e9e',
      blushColor: '#f492a6',
      outlineColor: '#5d5148',
    },
    dafeiyu: {
      id: 'dafeiyu',
      name: '大肥鱼',
      furColor: '#2957a4',
      earOuterColor: '#1d3269',
      earInnerColor: '#5cc8ff',
      eyeColorTop: '#2563eb',
      eyeColorBottom: '#5cc8ff',
      pupilColor: '#101b36',
      noseColor: '#ff6e94',
      blushColor: '#ff6e94',
      outlineColor: '#16203d',
    },
    naiwa: {
      id: 'naiwa',
      name: '奶蛙',
      furColor: '#f8df49',
      earOuterColor: '#e5c62c',
      earInnerColor: '#fff5b8',
      eyeColorTop: '#334155',
      eyeColorBottom: '#64748b',
      pupilColor: '#0f172a',
      noseColor: '#d99f18',
      blushColor: '#fda4af',
      outlineColor: '#7c5d12',
    },
  };

  function resolveDemoCatSkin(breedId, fallbackId) {
    if (breedId && typeof breedId === 'string' && DEMO_SKINS[breedId]) {
      return DEMO_SKINS[breedId];
    }
    if (fallbackId && DEMO_SKINS[fallbackId]) {
      return DEMO_SKINS[fallbackId];
    }
    return DEMO_SKINS.black;
  }

  // ===========================================================================
  // 1. PURE GOMOKU ENGINE + RENJU CHECKER + AI SPARRING PARTNER
  // ===========================================================================

  function inBounds(r, c) {
    return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
  }

  function oppOf(c) {
    return c === BLACK ? WHITE : BLACK;
  }

  function createBoard() {
    var b = new Array(BOARD_SIZE);
    for (var r = 0; r < BOARD_SIZE; r++) {
      b[r] = new Uint8Array(BOARD_SIZE);
    }
    return b;
  }

  function buildBoardFromMoves(moveList) {
    var b = createBoard();
    for (var i = 0; i < moveList.length; i++) {
      var m = moveList[i];
      if (inBounds(m.r, m.c)) b[m.r][m.c] = m.color;
    }
    return b;
  }

  function formatCoord(r, c) {
    return inBounds(r, c) ? COL_LETTERS[c] + String(BOARD_SIZE - r) : '--';
  }

  function getLineAt(board, r, c, dr, dc, color) {
    var cells = [{ r: r, c: c }];
    var nr = r + dr;
    var nc = c + dc;
    while (inBounds(nr, nc) && board[nr][nc] === color) {
      cells.push({ r: nr, c: nc });
      nr += dr;
      nc += dc;
    }
    nr = r - dr;
    nc = c - dc;
    while (inBounds(nr, nc) && board[nr][nc] === color) {
      cells.unshift({ r: nr, c: nc });
      nr -= dr;
      nc -= dc;
    }
    return cells;
  }

  function checkWinAt(board, r, c, renjuStrict) {
    if (!inBounds(r, c)) return null;
    var color = board[r][c];
    if (color !== BLACK && color !== WHITE) return null;
    for (var i = 0; i < DIRS.length; i++) {
      var dr = DIRS[i][0];
      var dc = DIRS[i][1];
      var line = getLineAt(board, r, c, dr, dc, color);
      if (renjuStrict && color === BLACK) {
        if (line.length === 5) return { winner: color, line: line };
      } else if (line.length >= 5) {
        return { winner: color, line: line };
      }
    }
    return null;
  }

  function extractLineStr(board, r, c, dr, dc, color) {
    var out = '';
    for (var k = -5; k <= 5; k++) {
      var nr = r + dr * k;
      var nc = c + dc * k;
      if (!inBounds(nr, nc)) out += 'O';
      else if (board[nr][nc] === color) out += 'X';
      else if (board[nr][nc] === EMPTY) out += '.';
      else out += 'O';
    }
    return out;
  }

  function analyzeDir(board, r, c, dr, dc, color) {
    var s = extractLineStr(board, r, c, dr, dc, color);
    var contig = 1;
    var i = 6;
    while (i < s.length && s[i] === 'X') {
      contig++;
      i++;
    }
    var j = 4;
    while (j >= 0 && s[j] === 'X') {
      contig++;
      j--;
    }
    if (contig > 5) return 'overline';
    if (contig === 5) return 'five';

    var idxOpen4 = s.indexOf('.XXXX.');
    var open4 = idxOpen4 !== -1 && idxOpen4 <= 4 && idxOpen4 + 5 >= 6;
    var winSpots = 0;
    for (var k = -4; k <= 4; k++) {
      if (k === 0) continue;
      var p = 5 + k;
      if (s[p] !== '.') continue;
      var test = s.slice(0, p) + 'X' + s.slice(p + 1);
      var run = 1;
      var a = 6;
      while (a < test.length && test[a] === 'X') {
        run++;
        a++;
      }
      var b = 4;
      while (b >= 0 && test[b] === 'X') {
        run++;
        b--;
      }
      if (run === 5 || (color === WHITE && run >= 5)) winSpots++;
    }
    if (open4 || winSpots >= 2) return 'open_four';
    if (winSpots === 1) return 'four';

    for (var m = -3; m <= 3; m++) {
      if (m === 0) continue;
      var p2 = 5 + m;
      if (s[p2] !== '.') continue;
      var t2 = s.slice(0, p2) + 'X' + s.slice(p2 + 1);
      var idx4 = t2.indexOf('.XXXX.');
      while (idx4 !== -1) {
        if (idx4 < 5 && 5 < idx4 + 5 && idx4 < p2 && p2 < idx4 + 5) return 'open_three';
        idx4 = t2.indexOf('.XXXX.', idx4 + 1);
      }
    }

    var openEnds = 0;
    if (i < s.length && s[i] === '.') openEnds++;
    if (j >= 0 && s[j] === '.') openEnds++;
    if (contig === 3 && openEnds === 1) return 'sleep_three';
    if (contig === 2 && openEnds === 2) return 'open_two';
    if (contig === 2 && openEnds === 1) return 'sleep_two';
    return 'none';
  }

  function checkRenjuForbidden(board, r, c) {
    if (!inBounds(r, c) || board[r][c] !== EMPTY) return null;
    board[r][c] = BLACK;
    var exactFive = false;
    var overline = false;
    var fours = 0;
    var openThrees = 0;
    for (var i = 0; i < DIRS.length; i++) {
      var dr = DIRS[i][0];
      var dc = DIRS[i][1];
      var kind = analyzeDir(board, r, c, dr, dc, BLACK);
      if (kind === 'five') exactFive = true;
      else if (kind === 'overline') overline = true;
      else if (kind === 'open_four' || kind === 'four') {
        var s = extractLineStr(board, r, c, dr, dc, BLACK);
        fours += s.indexOf('X.XXX.X') !== -1 || s.indexOf('XX.XX.XX') !== -1 ? 2 : 1;
      } else if (kind === 'open_three') {
        openThrees += 1;
      }
    }
    board[r][c] = EMPTY;
    if (exactFive) return null;
    if (overline) return '长连禁手';
    if (fours >= 2) return '四四禁手';
    if (openThrees >= 2) return '三三禁手';
    return null;
  }

  function detectThreat(board, r, c, color) {
    var openFour = 0;
    var four = 0;
    var openThree = 0;
    for (var i = 0; i < DIRS.length; i++) {
      var k = analyzeDir(board, r, c, DIRS[i][0], DIRS[i][1], color);
      if (k === 'five' || (color === WHITE && k === 'overline')) return 'five';
      if (k === 'open_four') openFour++;
      else if (k === 'four') four++;
      else if (k === 'open_three') openThree++;
    }
    if (openFour > 0) return 'open_four';
    if (four >= 2) return 'double_four';
    if (four >= 1 && openThree >= 1) return 'four_three';
    if (openThree >= 2) return 'double_three';
    if (four >= 1) return 'four';
    return null;
  }

  function scoreCell(board, r, c, color) {
    board[r][c] = color;
    var s = 0;
    var fours = 0;
    var openThrees = 0;
    for (var i = 0; i < DIRS.length; i++) {
      var k = analyzeDir(board, r, c, DIRS[i][0], DIRS[i][1], color);
      if (k === 'five') s += 1000000;
      else if (k === 'overline') s += color === WHITE ? 1000000 : 10;
      else if (k === 'open_four') s += 120000;
      else if (k === 'four') {
        s += 14000;
        fours++;
      } else if (k === 'open_three') {
        s += 10000;
        openThrees++;
      } else if (k === 'sleep_three') s += 1200;
      else if (k === 'open_two') s += 800;
      else if (k === 'sleep_two') s += 160;
      else s += 12;
    }
    if (fours >= 2) s += 90000;
    if (fours >= 1 && openThrees >= 1) s += 85000;
    if (openThrees >= 2) s += 55000;
    s += Math.max(0, 14 - (Math.abs(r - 7) + Math.abs(c - 7))) * 4;
    board[r][c] = EMPTY;
    return s;
  }

  function chooseDemoAiMove(board, aiColor, renjuStrict) {
    var opp = oppOf(aiColor);
    var mark = new Uint8Array(BOARD_SIZE * BOARD_SIZE);
    var hasStone = false;
    for (var r = 0; r < BOARD_SIZE; r++) {
      for (var c = 0; c < BOARD_SIZE; c++) {
        if (board[r][c] !== EMPTY) {
          hasStone = true;
          var rLo = Math.max(0, r - 2);
          var rHi = Math.min(BOARD_SIZE - 1, r + 2);
          var cLo = Math.max(0, c - 2);
          var cHi = Math.min(BOARD_SIZE - 1, c + 2);
          for (var nr = rLo; nr <= rHi; nr++) {
            for (var nc = cLo; nc <= cHi; nc++) {
              if (board[nr][nc] === EMPTY) mark[nr * BOARD_SIZE + nc] = 1;
            }
          }
        }
      }
    }
    if (!hasStone) return { r: 7, c: 7 };
    var best = null;
    for (var idx = 0; idx < mark.length; idx++) {
      if (!mark[idx]) continue;
      var rr = Math.floor(idx / BOARD_SIZE);
      var cc = idx % BOARD_SIZE;
      if (renjuStrict && aiColor === BLACK && checkRenjuForbidden(board, rr, cc)) continue;
      var a = scoreCell(board, rr, cc, aiColor);
      var d = scoreCell(board, rr, cc, opp);
      var val =
        a >= 1000000
          ? 10000000 + a
          : d >= 1000000
            ? 5000000 + d + a * 0.2
            : a * 1.06 + d * 0.98;
      if (!best || val > best.val) best = { r: rr, c: cc, val: val };
    }
    return best ? { r: best.r, c: best.c } : null;
  }

  // ===========================================================================
  // 2. LIGHTWEIGHT CUSTOM-SKIN SVG CAT AVATAR RENDERER
  // ===========================================================================

  function safeColor(raw, fallback) {
    if (!raw || typeof raw !== 'string') return fallback;
    var s = raw.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^rgba?\([^)]{3,40}\)$/.test(s)) return s;
    return fallback;
  }

  var COLLAR_HEX = {
    red: '#ef4444',
    blue: '#3b82f6',
    pink: '#f472b6',
    green: '#22c55e',
  };

  var avatarGradSeq = 1;

  function buildCatAvatarSvg(skin, mood, collar) {
    var fur = safeColor(skin && skin.furColor, '#1f2937');
    var earOuter = safeColor(skin && skin.earOuterColor, fur);
    var earInner = safeColor(skin && skin.earInnerColor, '#f4a6b8');
    var eyeTop = safeColor(skin && skin.eyeColorTop, '#facc15');
    var eyeBot = safeColor(skin && skin.eyeColorBottom, eyeTop);
    var pupil = safeColor(skin && skin.pupilColor, '#0f172a');
    var nose = safeColor(skin && skin.noseColor, '#f472b6');
    var blush = safeColor(skin && skin.blushColor, '#fda4af');
    var mask = skin && skin.maskColor ? safeColor(skin.maskColor, '') : '';
    var stripe = skin && skin.stripeColor ? safeColor(skin.stripeColor, '') : '';
    var outline = safeColor(skin && skin.outlineColor, 'rgba(30,20,10,0.28)');
    var collarColor = collar && COLLAR_HEX[collar] ? COLLAR_HEX[collar] : '';
    var gradId = 'ey_' + String(avatarGradSeq++);

    var eyesSvg = '';
    if (mood === 'happy') {
      var happyStroke = eyeTop.toLowerCase() === '#ffffff' ? '#1f2937' : eyeTop;
      eyesSvg =
        '<path d="M16 29 Q20 24 24 29" fill="none" stroke="' +
        happyStroke +
        '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M32 29 Q36 24 40 29" fill="none" stroke="' +
        happyStroke +
        '" stroke-width="2.6" stroke-linecap="round"/>';
    } else if (mood === 'surprised') {
      eyesSvg =
        '<circle cx="20" cy="28" r="4.6" fill="url(#' +
        gradId +
        ')" stroke="#1f2937" stroke-width="0.9"/>' +
        '<circle cx="36" cy="28" r="4.6" fill="url(#' +
        gradId +
        ')" stroke="#1f2937" stroke-width="0.9"/>' +
        '<circle cx="20" cy="28" r="1.8" fill="' +
        pupil +
        '"/>' +
        '<circle cx="36" cy="28" r="1.8" fill="' +
        pupil +
        '"/>' +
        '<circle cx="18.6" cy="26.4" r="1.1" fill="#ffffff"/>' +
        '<circle cx="34.6" cy="26.4" r="1.1" fill="#ffffff"/>';
    } else if (mood === 'think') {
      eyesSvg =
        '<ellipse cx="20" cy="28" rx="4.2" ry="3.3" fill="url(#' +
        gradId +
        ')"/>' +
        '<ellipse cx="36" cy="28" rx="4.2" ry="3.3" fill="url(#' +
        gradId +
        ')"/>' +
        '<circle cx="21.3" cy="27.2" r="2.0" fill="' +
        pupil +
        '"/>' +
        '<circle cx="37.3" cy="27.2" r="2.0" fill="' +
        pupil +
        '"/>' +
        '<circle cx="19.6" cy="26.3" r="1.0" fill="#ffffff"/>' +
        '<circle cx="35.6" cy="26.3" r="1.0" fill="#ffffff"/>';
    } else {
      eyesSvg =
        '<circle cx="20" cy="28" r="4.1" fill="url(#' +
        gradId +
        ')"/>' +
        '<circle cx="36" cy="28" r="4.1" fill="url(#' +
        gradId +
        ')"/>' +
        '<circle cx="20.3" cy="28.2" r="2.1" fill="' +
        pupil +
        '"/>' +
        '<circle cx="36.3" cy="28.2" r="2.1" fill="' +
        pupil +
        '"/>' +
        '<circle cx="18.9" cy="26.6" r="1.2" fill="#ffffff"/>' +
        '<circle cx="34.9" cy="26.6" r="1.2" fill="#ffffff"/>';
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="44" height="44" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="' +
      gradId +
      '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' +
      eyeTop +
      '"/>' +
      '<stop offset="100%" stop-color="' +
      eyeBot +
      '"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<path d="M10 25 L13 8 L24 17 Z" fill="' +
      earOuter +
      '" stroke="' +
      outline +
      '" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M46 25 L43 8 L32 17 Z" fill="' +
      earOuter +
      '" stroke="' +
      outline +
      '" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<path d="M13 21 L15 12 L21 18 Z" fill="' +
      earInner +
      '" opacity="0.82"/>' +
      '<path d="M43 21 L41 12 L35 18 Z" fill="' +
      earInner +
      '" opacity="0.82"/>' +
      '<ellipse cx="28" cy="30" rx="19" ry="16.5" fill="' +
      fur +
      '" stroke="' +
      outline +
      '" stroke-width="1.4"/>' +
      (mask ? '<ellipse cx="28" cy="32" rx="12" ry="9" fill="' + mask + '" opacity="0.58"/>' : '') +
      (stripe
        ? '<path d="M24 15 L25 20 M28 14 L28 20 M32 15 L31 20" stroke="' +
          stripe +
          '" stroke-width="2" stroke-linecap="round" opacity="0.72"/>'
        : '') +
      '<ellipse cx="14.5" cy="33.5" rx="3.4" ry="2.1" fill="' +
      blush +
      '" opacity="' +
      (mood === 'happy' ? '0.68' : '0.38') +
      '"/>' +
      '<ellipse cx="41.5" cy="33.5" rx="3.4" ry="2.1" fill="' +
      blush +
      '" opacity="' +
      (mood === 'happy' ? '0.68' : '0.38') +
      '"/>' +
      eyesSvg +
      '<polygon points="28,31.5 25.7,34 30.3,34" fill="' +
      nose +
      '"/>' +
      '<path d="M24 36.2 Q26 38.2 28 36.2 Q30 38.2 32 36.2" fill="none" stroke="' +
      outline +
      '" stroke-width="1.35" stroke-linecap="round"/>' +
      '<path d="M8 31 L14 32 M8 35 L14 35 M48 31 L42 32 M48 35 L42 35" stroke="' +
      outline +
      '" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>' +
      (collarColor
        ? '<path d="M16 45 Q28 49.5 40 45" fill="none" stroke="' +
          collarColor +
          '" stroke-width="3.2" stroke-linecap="round"/><circle cx="28" cy="48.5" r="2.2" fill="#facc15"/>'
        : '') +
      '</svg>'
    );
  }

  // ===========================================================================
  // 3. SUBTLE WEB AUDIO STONE CLACK & CHIME
  // ===========================================================================

  function createGomokuAudio(isMuted, getVolume) {
    var ctx = null;

    function ensureCtx() {
      if (isMuted()) return null;
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!ctx && typeof AudioCtor === 'function') {
        try {
          ctx = new AudioCtor();
        } catch (_e) {
          return null;
        }
      }
      if (ctx && ctx.state === 'suspended') {
        try {
          Promise.resolve(ctx.resume()).catch(function () {});
        } catch (_e) {
          // ignore
        }
      }
      return ctx;
    }

    function playStone(isBlack) {
      var ac = ensureCtx();
      if (!ac) return;
      var vol = Math.max(0.05, Math.min(1, getVolume())) * 0.22;
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isBlack ? 340 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(isBlack ? 95 : 130, now + 0.055);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    function playWin() {
      var ac = ensureCtx();
      if (!ac) return;
      var vol = Math.max(0.05, Math.min(1, getVolume())) * 0.16;
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var idx = 0; idx < notes.length; idx++) {
        var t0 = ac.currentTime + idx * 0.085;
        var osc = ac.createOscillator();
        var gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[idx], t0);
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.28);
      }
    }

    function playNotice() {
      var ac = ensureCtx();
      if (!ac) return;
      var vol = Math.max(0.05, Math.min(1, getVolume())) * 0.12;
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    function dispose() {
      if (ctx) {
        try {
          Promise.resolve(ctx.close()).catch(function () {});
        } catch (_e) {
          // ignore
        }
        ctx = null;
      }
    }

    return {
      playStone: playStone,
      playWin: playWin,
      playNotice: playNotice,
      dispose: dispose,
    };
  }

  // ===========================================================================
  // 4. DUAL-CAT GOMOKU MODULE FACTORY
  // ===========================================================================

  function createDualGomokuModule() {
    var mounted = false;
    var rootEl = null;
    var cfg = null;
    var audio = null;
    var resizeObserver = null;

    // Match state
    var roundSeq = 1;
    var renju = false;
    var showCoords = true;
    var showNums = true;
    var moves = [];
    var finished = false;
    var winner = 0;
    var resignedBy = 0;
    var winLine = null;
    var selfScore = 0;
    var peerScore = 0;

    // Live hover & animation state
    var localHover = null;
    var peerHover = null;
    var lastHoverSentAt = 0;
    var lastHoverSentKey = '';
    var pulseAnim = null;
    var pawAnim = null;
    var animRafId = null;
    var pawOverlayCanvas = null;
    var pawOverlayCtx = null;
    var pawOverlayDirty = false;
    var pawStyleCache = Object.create(null);
    var pawSpriteCache = Object.create(null);
    var aiTimer = null;

    function loadPawSprite(dataUrl) {
      if (!isSafeImageDataUrl(dataUrl)) return null;
      if (pawSpriteCache[dataUrl]) return pawSpriteCache[dataUrl];
      var entry = { ready: false, failed: false, img: null, w: 0, h: 0 };
      pawSpriteCache[dataUrl] = entry;
      try {
        var img = new Image();
        img.onload = function () {
          if (img.naturalWidth >= 8 && img.naturalHeight >= 8) {
            entry.img = img;
            entry.w = img.naturalWidth;
            entry.h = img.naturalHeight;
            entry.ready = true;
          } else {
            entry.failed = true;
          }
        };
        img.onerror = function () {
          entry.failed = true;
        };
        img.src = dataUrl;
      } catch (_e) {
        entry.failed = true;
      }
      return entry;
    }

    function drawRealCharacterPawSprite(
      g,
      p0,
      p1,
      p2,
      p3,
      prog,
      lift,
      squash,
      pawR,
      alpha,
      isSmear,
      stoneSpec,
      sprite,
    ) {
      if (!sprite || !sprite.ready || !sprite.img || prog <= 0.015 || alpha <= 0.01) return;
      var tipBase = evalCubic(p0, p1, p2, p3, prog);
      var tipX = tipBase.x;
      var tipY = tipBase.y - lift * 0.56;
      var vx = tipX - p0.x;
      var vy = tipY - p0.y;
      var dist = Math.sqrt(vx * vx + vy * vy);
      if (dist < 4) return;
      var angle = Math.atan2(vy, vx) - Math.PI * 0.5;

      // Carry the glossy 3D Go stone right beneath the real 3D paw tip during Phase 1 descent!
      if (!isSmear && stoneSpec) {
        var ux = vx / dist;
        var uy = vy / dist;
        var stoneLead = clampNum(pawR * 0.24, 4, 7) * (1 - prog * 0.45);
        drawStoneAt(
          g,
          tipX + ux * stoneLead,
          tipY + uy * stoneLead + lift * 0.14,
          stoneSpec.stoneR,
          stoneSpec.color,
          lift > 2,
        );
      }

      var sw = sprite.w;
      var sh = sprite.h;
      var splitRatio = 0.68; // top 68% forearm/sleeve, bottom 32% real 3D paw & toes
      var splitSrcY = Math.max(4, Math.round(sh * splitRatio));
      var pawSrcH = Math.max(4, sh - splitSrcY);
      // Gentle volume-conserving stretch thinning matching catEngine3d.ts
      var stretchThin = clampNum(Math.pow(130 / Math.max(dist, 130), 0.14), 0.86, 1.02);
      var drawW = clampNum(pawR * 2.15, 36, 54) * stretchThin;
      var pawDrawH = drawW * (pawSrcH / Math.max(1, sw));
      // Anchor paw center near the stone target (slight overhang so toes cover the stone naturally)
      var totalLen = dist + pawDrawH * 0.34;
      var overlap = Math.max(2, pawDrawH * 0.12);

      g.save();
      g.globalAlpha = alpha;
      g.translate(p0.x, p0.y);
      g.rotate(angle);

      if (!isSmear) {
        g.shadowColor = 'rgba(36, 18, 6, ' + (0.28 - Math.min(0.11, lift * 0.005)).toFixed(3) + ')';
        g.shadowBlur = 5 + lift * 0.45;
        g.shadowOffsetX = 2.5 + lift * 0.25;
        g.shadowOffsetY = 4.5 + lift * 0.48;
      }

      if (totalLen <= pawDrawH * 1.08) {
        // Emerging right out of the avatar frame: draw proportionally without crushing
        var emergeW = drawW;
        var emergeH = Math.max(8, totalLen);
        var srcStartY = Math.max(0, Math.round(sh * (1 - emergeH / Math.max(emergeH, drawW * (sh / sw)))));
        g.drawImage(
          sprite.img,
          0,
          srcStartY,
          sw,
          Math.max(4, sh - srcStartY),
          -emergeW * 0.5,
          0,
          emergeW,
          emergeH,
        );
      } else {
        // 2-part natural render: real forearm stretches smoothly from avatar to wrist,
        // while the real 3D paw & toes stay 100% crisp & un-distorted 1:1 with impactSquash!
        var armDrawH = Math.max(4, totalLen - pawDrawH + overlap);
        g.drawImage(
          sprite.img,
          0,
          0,
          sw,
          splitSrcY,
          -drawW * 0.5,
          -2,
          drawW,
          armDrawH + 2,
        );

        g.save();
        var pawTopY = totalLen - pawDrawH;
        g.translate(0, pawTopY + pawDrawH * 0.5);
        g.scale(1 + squash * 0.62, 1 - squash * 0.36);
        g.drawImage(
          sprite.img,
          0,
          splitSrcY,
          sw,
          pawSrcH,
          -drawW * 0.5,
          -pawDrawH * 0.5,
          drawW,
          pawDrawH,
        );
        g.restore();
      }

      g.restore();
    }

    var PAW_REACH_MS = 195;
    var PAW_HOLD_MS = 80;
    var PAW_RETRACT_MS = 215;
    var PAW_TOTAL_MS = PAW_REACH_MS + PAW_HOLD_MS + PAW_RETRACT_MS;

    function isSafeImageDataUrl(url) {
      return typeof url === 'string' && url.indexOf('data:image/') === 0 && url.length < 350000;
    }

    function clampNum(v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    }

    function rgbHex(r, g, b) {
      var h = function (n) {
        var c = Math.max(0, Math.min(255, Math.round(n)));
        return (c < 16 ? '0' : '') + c.toString(16);
      };
      return '#' + h(r) + h(g) + h(b);
    }

    function parseHexRgb(hex) {
      if (typeof hex !== 'string' || hex.charAt(0) !== '#') return { r: 34, g: 36, b: 44 };
      var clean = hex.slice(1);
      if (clean.length === 3) {
        clean =
          clean.charAt(0) + clean.charAt(0) +
          clean.charAt(1) + clean.charAt(1) +
          clean.charAt(2) + clean.charAt(2);
      }
      if (clean.length < 6) return { r: 34, g: 36, b: 44 };
      var r = parseInt(clean.slice(0, 2), 16);
      var g = parseInt(clean.slice(2, 4), 16);
      var b = parseInt(clean.slice(4, 6), 16);
      if (isNaN(r) || isNaN(g) || isNaN(b)) return { r: 34, g: 36, b: 44 };
      return { r: r, g: g, b: b };
    }

    function rgbLum(r, g, b) {
      return r * 0.299 + g * 0.587 + b * 0.114;
    }

    function isDarkHex(hex) {
      var c = parseHexRgb(hex);
      return rgbLum(c.r, c.g, c.b) < 118;
    }

    function mixHex(hexA, hexB, t) {
      var a = parseHexRgb(hexA);
      var b = parseHexRgb(hexB);
      var k = clampNum(t, 0, 1);
      return rgbHex(
        a.r + (b.r - a.r) * k,
        a.g + (b.g - a.g) * k,
        a.b + (b.b - a.b) * k,
      );
    }

    function shadeHex(hex, amount) {
      return amount >= 0 ? mixHex(hex, '#ffffff', amount) : mixHex(hex, '#100c08', -amount);
    }

    function rgbToHsl(r, g, b) {
      var rn = r / 255;
      var gn = g / 255;
      var bn = b / 255;
      var max = Math.max(rn, gn, bn);
      var min = Math.min(rn, gn, bn);
      var l = (max + min) * 0.5;
      var h = 0;
      var s = 0;
      if (max !== min) {
        var d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h /= 6;
      }
      return { h: h, s: s, l: l };
    }

    function hslToRgb(h, s, l) {
      if (s === 0) {
        var v = Math.round(l * 255);
        return { r: v, g: v, b: v };
      }
      var hue2rgb = function (p, q, t) {
        var tt = t;
        if (tt < 0) tt += 1;
        if (tt > 1) tt -= 1;
        if (tt < 1 / 6) return p + (q - p) * 6 * tt;
        if (tt < 0.5) return q;
        if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
        return p;
      };
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      return {
        r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
        g: Math.round(hue2rgb(p, q, h) * 255),
        b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
      };
    }

    function colorDistSq(a, b) {
      var dr = a.r - b.r;
      var dg = a.g - b.g;
      var db = a.b - b.b;
      return dr * dr + dg * dg + db * db;
    }

    function cleanSampledHex(r, g, b, boostPastel) {
      var lum = rgbLum(r, g, b);
      var hsl = rgbToHsl(r, g, b);
      if (lum > 195 && hsl.s < 0.18) return '#fbf8f3';
      if (lum < 65 && hsl.s < 0.24) return '#202229';
      if (boostPastel && hsl.s >= 0.08) {
        var boostedS = clampNum(hsl.s * 1.26 + 0.06, hsl.s, 0.82);
        var cleanL = hsl.l > 0.36 && hsl.l < 0.86 ? clampNum(hsl.l + 0.02, 0.38, 0.86) : hsl.l;
        var out = hslToRgb(hsl.h, boostedS, cleanL);
        return rgbHex(out.r, out.g, out.b);
      }
      if (hsl.s < 0.1 && lum >= 165) {
        return mixHex(rgbHex(r, g, b), '#fbf8f3', 0.45);
      }
      if (hsl.s < 0.12 && lum <= 88) {
        return mixHex(rgbHex(r, g, b), '#202229', 0.42);
      }
      return rgbHex(r, g, b);
    }

    function samplePortraitPawStyle(dataUrl) {
      if (!isSafeImageDataUrl(dataUrl)) return null;
      if (pawStyleCache[dataUrl]) return pawStyleCache[dataUrl];
      var entry = {
        ready: false,
        armColor: null,
        pawColor: null,
        hasCuff: false,
        isTuxedoPhoto: false,
      };
      pawStyleCache[dataUrl] = entry;
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var S = 32;
            var c = document.createElement('canvas');
            c.width = S;
            c.height = S;
            var cx = c.getContext('2d', { willReadFrequently: true });
            if (!cx) return;
            cx.drawImage(img, 0, 0, S, S);
            var d = cx.getImageData(0, 0, S, S).data;

            // Detect uniform corner background so solid backdrops don't muddy fur/hoodie color
            var corners = [
              [1, 1],
              [S - 2, 1],
              [1, S - 2],
              [S - 2, S - 2],
            ];
            var bgList = [];
            for (var ci = 0; ci < corners.length; ci++) {
              var coff = (corners[ci][1] * S + corners[ci][0]) * 4;
              if (d[coff + 3] > 180) {
                bgList.push({ r: d[coff], g: d[coff + 1], b: d[coff + 2] });
              }
            }
            var bgColor = null;
            if (bgList.length >= 3) {
              var bgR = 0, bgG = 0, bgB = 0;
              for (var bi = 0; bi < bgList.length; bi++) {
                bgR += bgList[bi].r; bgG += bgList[bi].g; bgB += bgList[bi].b;
              }
              var avgBg = { r: bgR / bgList.length, g: bgG / bgList.length, b: bgB / bgList.length };
              var bgUniform = true;
              for (var bj = 0; bj < bgList.length; bj++) {
                if (colorDistSq(bgList[bj], avgBg) > 900) {
                  bgUniform = false;
                  break;
                }
              }
              if (bgUniform) bgColor = avgBg;
            }

            var isBgPixel = function (r, g, b) {
              if (!bgColor) return false;
              return colorDistSq({ r: r, g: g, b: b }, bgColor) < 520;
            };

            // 1) Upper-center face/fur region
            var facePixels = [];
            var darkFaceN = 0;
            var lightFaceN = 0;
            var satFaceSum = 0;
            for (var y = 5; y < 19; y++) {
              for (var x = 8; x < 24; x++) {
                var off = (y * S + x) * 4;
                if (d[off + 3] <= 150) continue;
                var fr = d[off], fg = d[off + 1], fb = d[off + 2];
                if (isBgPixel(fr, fg, fb)) continue;
                var lum = rgbLum(fr, fg, fb);
                var maxC = Math.max(fr, fg, fb);
                var minC = Math.min(fr, fg, fb);
                var sat = maxC > 0 ? (maxC - minC) / maxC : 0;
                facePixels.push({ r: fr, g: fg, b: fb, lum: lum, sat: sat });
                if (lum < 76) darkFaceN++;
                if (lum > 192 && sat < 0.22) lightFaceN++;
                satFaceSum += sat;
              }
            }

            // 2) Lower-center hoodie/collar/chest region
            var lowPixels = [];
            var chromaLow = [];
            var lowDarkN = 0;
            var lowLightN = 0;
            for (var y2 = 20; y2 < 31; y2++) {
              for (var x2 = 5; x2 < 27; x2++) {
                var off2 = (y2 * S + x2) * 4;
                if (d[off2 + 3] <= 150) continue;
                var lr = d[off2], lg = d[off2 + 1], lb = d[off2 + 2];
                if (isBgPixel(lr, lg, lb)) continue;
                var llum = rgbLum(lr, lg, lb);
                var lmax = Math.max(lr, lg, lb);
                var lmin = Math.min(lr, lg, lb);
                var lsat = lmax > 0 ? (lmax - lmin) / lmax : 0;
                var pObj = { r: lr, g: lg, b: lb, lum: llum, sat: lsat };
                lowPixels.push(pObj);
                if (lsat > 0.14 && llum > 45 && llum < 245) chromaLow.push(pObj);
                if (llum < 72) lowDarkN++;
                if (llum > 192 && lsat < 0.22) lowLightN++;
              }
            }

            if (facePixels.length < 10) return;

            var faceN = facePixels.length;
            var avgFaceSat = satFaceSum / faceN;
            var isTuxedoFace =
              darkFaceN / faceN >= 0.22 &&
              lightFaceN / faceN >= 0.2 &&
              avgFaceSat < 0.16;

            // Compute clean face/paw color without dark eye pixels graying light fur
            var pawHex;
            if (isTuxedoFace) {
              pawHex = '#fbf8f3';
            } else if (lightFaceN / faceN >= 0.42 && avgFaceSat < 0.18) {
              pawHex = '#fbf8f3';
            } else if (darkFaceN / faceN >= 0.48 && avgFaceSat < 0.22) {
              pawHex = '#202229';
            } else {
              facePixels.sort(function (a, b) {
                return a.lum - b.lum;
              });
              // Trim darkest 18% (eyes/pupils/outlines) and top 6% specular glints
              var loIdx = Math.floor(faceN * 0.18);
              var hiIdx = Math.max(loIdx + 1, Math.ceil(faceN * 0.94));
              var pR = 0, pG = 0, pB = 0, pW = 0;
              for (var fi = loIdx; fi < hiIdx; fi++) {
                var fp = facePixels[fi];
                var wt = 1 + fp.sat * 0.45;
                pR += fp.r * wt; pG += fp.g * wt; pB += fp.b * wt; pW += wt;
              }
              pawHex = cleanSampledHex(pR / pW, pG / pW, pB / pW, false);
            }

            // Compute sleeve / forearm color
            var armHex = pawHex;
            var hasCuff = false;
            var isTuxedoPhoto = isTuxedoFace;

            if (lowPixels.length >= 10) {
              if (chromaLow.length >= 6 && chromaLow.length / lowPixels.length >= 0.18) {
                // Distinct pastel/colorful hoodie, sweater, or collar!
                var cR = 0, cG = 0, cB = 0, cW = 0;
                for (var chi = 0; chi < chromaLow.length; chi++) {
                  var cp = chromaLow[chi];
                  var cw = 0.6 + cp.sat * 1.4;
                  cR += cp.r * cw; cG += cp.g * cw; cB += cp.b * cw; cW += cw;
                }
                armHex = cleanSampledHex(cR / cW, cG / cW, cB / cW, true);
                var pawRgb = parseHexRgb(pawHex);
                var armRgb = parseHexRgb(armHex);
                if (colorDistSq(pawRgb, armRgb) > 900) {
                  hasCuff = true;
                  isTuxedoPhoto = false;
                }
              } else if (isTuxedoFace) {
                armHex = '#202229';
                pawHex = '#fbf8f3';
                isTuxedoPhoto = true;
              } else if (lowDarkN / lowPixels.length >= 0.44 && !isDarkHex(pawHex)) {
                armHex = '#202229';
                isTuxedoPhoto = true;
              } else if (lowLightN / lowPixels.length >= 0.46 && isDarkHex(pawHex)) {
                // Dark head + white chest tuxedo portrait -> velvet black arm + snowy white mitten!
                armHex = '#202229';
                pawHex = '#fbf8f3';
                isTuxedoPhoto = true;
              } else {
                var aR = 0, aG = 0, aB = 0;
                for (var li = 0; li < lowPixels.length; li++) {
                  aR += lowPixels[li].r; aG += lowPixels[li].g; aB += lowPixels[li].b;
                }
                armHex = cleanSampledHex(aR / lowPixels.length, aG / lowPixels.length, aB / lowPixels.length, true);
                if (colorDistSq(parseHexRgb(pawHex), parseHexRgb(armHex)) > 1500) {
                  hasCuff = true;
                }
              }
            } else if (isTuxedoFace) {
              armHex = '#202229';
              pawHex = '#fbf8f3';
            }

            entry.pawColor = pawHex;
            entry.armColor = armHex;
            entry.hasCuff = hasCuff;
            entry.isTuxedoPhoto = isTuxedoPhoto;
            entry.ready = true;
          } catch (_e) {
            // ignore
          }
        };
        img.src = dataUrl;
      } catch (_e) {
        // ignore
      }
      return entry;
    }

    function resolvePawPalette(isSelf) {
      var skin = isSelf ? getSelfSkin() : getPeerSkin();
      var skinId = (skin && skin.id) || 'black';
      var avatarUrl = isSelf ? (cfg && cfg.hostAvatarDataUrl) : (cfg && cfg.peerAvatarDataUrl);
      var sampled = avatarUrl ? samplePortraitPawStyle(avatarUrl) : null;
      var hasPhoto = Boolean(sampled && sampled.ready && sampled.pawColor);

      var furHex = safeColor(skin && skin.furColor, '#202229');
      var stripeHex = skin && skin.stripeColor ? safeColor(skin.stripeColor, '') : '';
      var maskHex = skin && skin.maskColor ? safeColor(skin.maskColor, '') : '';
      var padBase = safeColor(skin && (skin.blushColor || skin.noseColor), '#f48fa8');
      // Keep toe beans velvety berry-pink rather than dark/muddy
      if (isDarkHex(padBase)) padBase = '#f28ca8';

      var armBase = furHex;
      var pawBase = furHex;
      var cuffMode = 'none'; // 'none' | 'hoodie' | 'tuxedo'
      var cuffColor = null;
      var pattern = 'solid'; // 'solid' | 'tabby' | 'calico' | 'point'
      var pointTip = null;
      var patchA = null;
      var patchB = null;

      if (hasPhoto) {
        pawBase = sampled.pawColor;
        if (sampled.hasCuff && sampled.armColor) {
          cuffMode = 'hoodie';
          cuffColor = sampled.armColor;
          armBase = pawBase;
        } else if (sampled.isTuxedoPhoto) {
          cuffMode = 'tuxedo';
          armBase = '#202229';
          pawBase = '#fbf8f3';
        } else {
          armBase = sampled.armColor || pawBase;
        }
      } else if (skinId === 'tuxedo') {
        armBase = '#202229';
        pawBase = '#fbf8f3';
        cuffMode = 'tuxedo';
      } else if (skinId === 'orange-tabby') {
        armBase = '#f2a452';
        pawBase = '#fae0ba';
        pattern = 'tabby';
        stripeHex = stripeHex || '#b45312';
      } else if (skinId === 'calico') {
        armBase = '#fbf8f3';
        pawBase = '#fbf8f3';
        pattern = 'calico';
        patchA = '#ea9446';
        patchB = '#3e3835';
        stripeHex = '#c56b26';
      } else if (skinId === 'siamese') {
        armBase = '#f4ebdc';
        pawBase = '#eee2ce';
        pattern = 'point';
        pointTip = '#4b3528';
        padBase = '#cf8592';
      } else if (skinId === 'ragdoll') {
        armBase = '#f7f1e7';
        pawBase = '#f6efe4';
        pattern = 'point';
        pointTip = '#88766a';
      } else if (skinId === 'white') {
        armBase = '#fbf8f3';
        pawBase = '#fbf8f3';
      } else if (skinId === 'black') {
        armBase = '#202229';
        pawBase = '#202229';
        padBase = '#f484b4';
      } else if (skinId === 'dafeiyu') {
        armBase = '#2957a4';
        pawBase = '#3d74cc';
        padBase = '#ff85a6';
      } else if (skinId === 'naiwa') {
        armBase = '#f8df49';
        pawBase = '#fce979';
        padBase = '#f79ab0';
      } else if (maskHex && isDarkHex(furHex) && !isDarkHex(maskHex)) {
        armBase = '#202229';
        pawBase = '#fbf8f3';
        cuffMode = 'tuxedo';
      }

      var armDark = isDarkHex(armBase);
      var pawDark = isDarkHex(pawBase);

      var outlineArm = armDark
        ? 'rgba(12, 13, 18, 0.82)'
        : mixHex(armBase, '#3d2817', 0.56);
      var outlinePaw = pawDark
        ? 'rgba(12, 13, 18, 0.86)'
        : mixHex(pawBase, '#432d1c', 0.54);

      return {
        armBase: armBase,
        armLight: armDark ? shadeHex(armBase, 0.16) : shadeHex(armBase, 0.24),
        armShadow: armDark ? shadeHex(armBase, -0.34) : mixHex(armBase, '#6e4e35', 0.22),
        armDeep: armDark ? '#0d0e13' : mixHex(armBase, '#523822', 0.34),
        armRim: armDark ? 'rgba(226, 232, 248, 0.24)' : 'rgba(255, 255, 255, 0.45)',
        pawBase: pawBase,
        pawLight: pawDark ? shadeHex(pawBase, 0.18) : shadeHex(pawBase, 0.28),
        pawShadow: pawDark ? shadeHex(pawBase, -0.32) : mixHex(pawBase, '#74563d', 0.20),
        pawRim: pawDark ? 'rgba(228, 234, 248, 0.36)' : 'rgba(255, 255, 255, 0.52)',
        outlineArm: outlineArm,
        outlinePaw: outlinePaw,
        cleft: pawDark ? 'rgba(224, 230, 245, 0.58)' : mixHex(pawBase, '#47301e', 0.58),
        cleftShadow: pawDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(120, 86, 56, 0.24)',
        cuffMode: cuffMode,
        cuffColor: cuffColor,
        cuffLight: cuffColor ? shadeHex(cuffColor, 0.26) : null,
        cuffShadow: cuffColor ? mixHex(cuffColor, '#3f2230', 0.24) : null,
        cuffOutline: cuffColor ? mixHex(cuffColor, '#3a222b', 0.46) : null,
        pattern: pattern,
        stripe: stripeHex || null,
        pointTip: pointTip,
        patchA: patchA,
        patchB: patchB,
        pad: padBase,
        padLight: shadeHex(padBase, 0.44),
        padDeep: mixHex(padBase, '#8f2948', 0.36),
        armDark: armDark,
        pawDark: pawDark,
      };
    }

    function drawStoneAt(g, cx, cy, stoneR, color, lifted) {
      g.save();
      g.shadowColor = lifted ? 'rgba(25, 14, 4, 0.22)' : 'rgba(30, 18, 6, 0.34)';
      g.shadowBlur = lifted ? 8 : 3.5;
      g.shadowOffsetX = lifted ? 3 : 1;
      g.shadowOffsetY = lifted ? 5.5 : 1.8;
      var sg = g.createRadialGradient(
        cx - stoneR * 0.3,
        cy - stoneR * 0.3,
        stoneR * 0.1,
        cx,
        cy,
        stoneR,
      );
      if (color === BLACK) {
        sg.addColorStop(0, '#5a5f6b');
        sg.addColorStop(0.55, '#1b1b1f');
        sg.addColorStop(1, '#09090b');
      } else {
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.72, '#f3efe6');
        sg.addColorStop(1, '#cec4b3');
      }
      g.beginPath();
      g.arc(cx, cy, stoneR, 0, Math.PI * 2);
      g.fillStyle = sg;
      g.fill();
      g.restore();

      if (color === WHITE) {
        g.beginPath();
        g.arc(cx, cy, stoneR, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(130, 114, 92, 0.56)';
        g.lineWidth = 0.9;
        g.stroke();
      }
    }

    // -------------------------------------------------------------------------
    // Studio-Grade Plush Cat Paw Renderer (Full-Window Overlay, Emerges From Avatar)
    // -------------------------------------------------------------------------

    function evalCubic(p0, p1, p2, p3, t) {
      var mt = 1 - t;
      var mt2 = mt * mt;
      var t2 = t * t;
      return {
        x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
        y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
      };
    }

    function evalCubicDeriv(p0, p1, p2, p3, t) {
      var mt = 1 - t;
      return {
        x: 3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
        y: 3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
      };
    }

    function subdivideCubicPrefix(p0, p1, p2, p3, u) {
      var lerpPt = function (a, b, k) {
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      };
      var q1 = lerpPt(p0, p1, u);
      var m = lerpPt(p1, p2, u);
      var q2 = lerpPt(q1, m, u);
      var r2 = lerpPt(p2, p3, u);
      var r1 = lerpPt(m, r2, u);
      var q3 = lerpPt(q2, r1, u);
      return [p0, q1, q2, q3];
    }

    function approxCubicLength(p0, p1, p2, p3) {
      var prev = p0;
      var len = 0;
      for (var i = 1; i <= 12; i++) {
        var cur = evalCubic(p0, p1, p2, p3, i / 12);
        var ddx = cur.x - prev.x;
        var ddy = cur.y - prev.y;
        len += Math.sqrt(ddx * ddx + ddy * ddy);
        prev = cur;
      }
      return len;
    }

    function buildArmSplinePoints(q0, q1, q2, q3, steps, shoulderW, wristW, liftPx, isShadow, sideSign) {
      var pts = [];
      var left = [];
      var right = [];
      var tangents = [];
      var normals = [];
      var widths = [];

      for (var i = 0; i <= steps; i++) {
        var s = i / steps;
        var base = evalCubic(q0, q1, q2, q3, s);
        var dv = evalCubicDeriv(q0, q1, q2, q3, s);
        var dLen = Math.sqrt(dv.x * dv.x + dv.y * dv.y);
        if (dLen < 0.001) {
          dv = { x: q3.x - q0.x, y: q3.y - q0.y };
          dLen = Math.sqrt(dv.x * dv.x + dv.y * dv.y) || 1;
        }
        var tx = dv.x / dLen;
        var ty = dv.y / dLen;
        var nx = -ty;
        var ny = tx;

        // Smooth shoulder-anchored lift envelope: 0 inside avatar, full lift at wrist
        var liftEnv = s * s * (3 - 2 * s);
        var px = base.x;
        var py = base.y;
        if (isShadow) {
          px += (2.8 + liftPx * 0.42) * liftEnv;
          py += (4.2 + liftPx * 0.72) * liftEnv;
        } else {
          py -= liftPx * 0.72 * liftEnv;
        }

        // Smooth shoulder-anchored taper: fits comfortably inside avatar rim, swells gently mid-forearm, tapers to sleek wrist
        var easeT = s * s * (3 - 2 * s);
        var swell = Math.sin(s * Math.PI) * 1.85;
        var shoulderPinch = (1 - s) * (1 - s) * 1.4;
        var hw = shoulderW + (wristW - shoulderW) * easeT + swell - shoulderPinch;
        if (isShadow) hw *= 1.05;

        pts.push({ x: px, y: py });
        tangents.push({ x: tx, y: ty });
        normals.push({ x: nx, y: ny });
        widths.push(hw);
        left.push({ x: px + nx * hw, y: py + ny * hw });
        right.push({ x: px - nx * hw, y: py - ny * hw });
      }

      // Determine which side (left vs right) is the outer visible elbow/wrist silhouette
      var mid = Math.floor(steps / 2);
      var outDirX = -sideSign;
      var outDirY = -0.35;
      var leftDot = normals[mid].x * outDirX + normals[mid].y * outDirY;
      var outerIsLeft = leftDot >= 0;

      return {
        pts: pts,
        left: left,
        right: right,
        tangents: tangents,
        normals: normals,
        widths: widths,
        outerIsLeft: outerIsLeft,
      };
    }

    function traceEdgeWithOptionalTufts(g, edgePts, tangents, normals, sideMult, startAtZero, addTufts, armLen) {
      var n = edgePts.length - 1;
      var elbowIdx = Math.round(n * 0.42);
      var wristIdx = Math.round(n * 0.74);
      var doElbow = addTufts && armLen > 46;
      var doWrist = addTufts && armLen > 72;

      if (startAtZero) {
        for (var i = 1; i <= n; i++) {
          var prev = edgePts[i - 1];
          var cur = edgePts[i];
          if ((doElbow && i === elbowIdx) || (doWrist && i === wristIdx)) {
            var tuftH = i === elbowIdx ? 5.0 : 4.1;
            var tVec = tangents[i];
            var nVec = normals[i];
            var tipX = prev.x + (cur.x - prev.x) * 0.48 + nVec.x * sideMult * tuftH - tVec.x * (tuftH * 0.72);
            var tipY = prev.y + (cur.y - prev.y) * 0.48 + nVec.y * sideMult * tuftH - tVec.y * (tuftH * 0.72);
            var ctrl1X = prev.x + (cur.x - prev.x) * 0.15 + nVec.x * sideMult * (tuftH * 0.72);
            var ctrl1Y = prev.y + (cur.y - prev.y) * 0.15 + nVec.y * sideMult * (tuftH * 0.72);
            var ctrl2X = prev.x + (cur.x - prev.x) * 0.85 + nVec.x * sideMult * (tuftH * 0.25);
            var ctrl2Y = prev.y + (cur.y - prev.y) * 0.85 + nVec.y * sideMult * (tuftH * 0.25);
            g.quadraticCurveTo(ctrl1X, ctrl1Y, tipX, tipY);
            g.quadraticCurveTo(ctrl2X, ctrl2Y, cur.x, cur.y);
          } else {
            g.lineTo(cur.x, cur.y);
          }
        }
      } else {
        for (var j = n - 1; j >= 0; j--) {
          var prevR = edgePts[j + 1];
          var curR = edgePts[j];
          if ((doElbow && j === elbowIdx - 1) || (doWrist && j === wristIdx - 1)) {
            var tuftHR = j === elbowIdx - 1 ? 5.0 : 4.1;
            var tVecR = tangents[j + 1];
            var nVecR = normals[j + 1];
            var tipXR = curR.x + (prevR.x - curR.x) * 0.48 + nVecR.x * sideMult * tuftHR - tVecR.x * (tuftHR * 0.72);
            var tipYR = curR.y + (prevR.y - curR.y) * 0.48 + nVecR.y * sideMult * tuftHR - tVecR.y * (tuftHR * 0.72);
            g.quadraticCurveTo(
              curR.x + (prevR.x - curR.x) * 0.85 + nVecR.x * sideMult * (tuftHR * 0.25),
              curR.y + (prevR.y - curR.y) * 0.85 + nVecR.y * sideMult * (tuftHR * 0.25),
              tipXR,
              tipYR,
            );
            g.quadraticCurveTo(
              curR.x + (prevR.x - curR.x) * 0.15 + nVecR.x * sideMult * (tuftHR * 0.72),
              curR.y + (prevR.y - curR.y) * 0.15 + nVecR.y * sideMult * (tuftHR * 0.72),
              curR.x,
              curR.y,
            );
          } else {
            g.lineTo(curR.x, curR.y);
          }
        }
      }
    }

    function traceForearmRibbonPath(g, geom, addTufts, armLen) {
      var n = geom.pts.length - 1;
      g.beginPath();
      g.moveTo(geom.left[0].x, geom.left[0].y);
      traceEdgeWithOptionalTufts(
        g,
        geom.left,
        geom.tangents,
        geom.normals,
        1,
        true,
        addTufts && geom.outerIsLeft,
        armLen,
      );
      // Rounded wrist cap tucking smoothly into paw palm
      var endPt = geom.pts[n];
      var endT = geom.tangents[n];
      var endW = geom.widths[n];
      g.quadraticCurveTo(
        endPt.x + endT.x * (endW * 0.48),
        endPt.y + endT.y * (endW * 0.48),
        geom.right[n].x,
        geom.right[n].y,
      );
      traceEdgeWithOptionalTufts(
        g,
        geom.right,
        geom.tangents,
        geom.normals,
        -1,
        false,
        addTufts && !geom.outerIsLeft,
        armLen,
      );
      // Rounded shoulder anchor cap inside avatar
      var startPt = geom.pts[0];
      var startT = geom.tangents[0];
      var startW = geom.widths[0];
      g.quadraticCurveTo(
        startPt.x - startT.x * (startW * 0.42),
        startPt.y - startT.y * (startW * 0.42),
        geom.left[0].x,
        geom.left[0].y,
      );
      g.closePath();
    }

    function traceScallopedPawPath(g, R, closeBack) {
      // Unified plush 3-lobe scalloped kitten paw (center toe + two snug flanking toes)
      g.beginPath();
      g.moveTo(-0.68 * R, -0.56 * R);
      // Upper palm -> outer contour of left flanking toe -> front dome -> upper scallop dip
      g.bezierCurveTo(-0.34 * R, -0.75 * R, 0.08 * R, -0.87 * R, 0.44 * R, -0.80 * R);
      g.bezierCurveTo(0.76 * R, -0.75 * R, 0.94 * R, -0.56 * R, 0.87 * R, -0.37 * R);
      g.quadraticCurveTo(0.83 * R, -0.30 * R, 0.72 * R, -0.27 * R);
      // Proud chubby center toe dome
      g.bezierCurveTo(0.93 * R, -0.34 * R, 1.16 * R, -0.20 * R, 1.16 * R, 0);
      g.bezierCurveTo(1.16 * R, 0.20 * R, 0.93 * R, 0.34 * R, 0.72 * R, 0.27 * R);
      // Lower scallop dip -> right flanking toe dome -> lower palm -> bottom wrist
      g.quadraticCurveTo(0.83 * R, 0.30 * R, 0.87 * R, 0.37 * R);
      g.bezierCurveTo(0.94 * R, 0.56 * R, 0.76 * R, 0.75 * R, 0.44 * R, 0.80 * R);
      g.bezierCurveTo(0.08 * R, 0.87 * R, -0.34 * R, 0.75 * R, -0.68 * R, 0.56 * R);
      if (closeBack) {
        g.quadraticCurveTo(-0.92 * R, 0, -0.68 * R, -0.56 * R);
        g.closePath();
      }
    }

    function traceHeartPalmPad(g, cx, cy, rx, ry) {
      g.beginPath();
      g.moveTo(cx + rx * 0.88, cy);
      g.bezierCurveTo(
        cx + rx * 0.86, cy - ry * 0.62,
        cx + rx * 0.10, cy - ry * 1.08,
        cx - rx * 0.46, cy - ry * 0.84,
      );
      g.bezierCurveTo(
        cx - rx * 0.92, cy - ry * 0.64,
        cx - rx * 0.82, cy - ry * 0.08,
        cx - rx * 0.36, cy,
      );
      g.bezierCurveTo(
        cx - rx * 0.82, cy + ry * 0.08,
        cx - rx * 0.92, cy + ry * 0.64,
        cx - rx * 0.46, cy + ry * 0.84,
      );
      g.bezierCurveTo(
        cx + rx * 0.10, cy + ry * 1.08,
        cx + rx * 0.86, cy + ry * 0.62,
        cx + rx * 0.88, cy,
      );
      g.closePath();
    }

    function drawScallopedKittenPaw(g, cx, cy, angle, R, squash, beanPeek, palette, isSmear) {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      // Squash on tap impact, subtle foreshortened curl when lifting to reveal toe beans
      var sx = 1 + squash * 0.55 - beanPeek * 0.08;
      var sy = 1 + squash * 0.88 + beanPeek * 0.04;
      g.scale(sx, sy);

      // Rotate world studio key light (-0.65, -0.76) into local paw coordinates
      var cosA = Math.cos(angle);
      var sinA = Math.sin(angle);
      var lx = -0.65 * cosA + -0.76 * sinA;
      var ly = 0.65 * sinA + -0.76 * cosA;

      traceScallopedPawPath(g, R, true);

      if (isSmear) {
        g.fillStyle = palette.pawBase;
        g.fill();
        g.restore();
        return;
      }

      // 1) Volumetric 3D plush radial fur gradient
      var pawGrad = g.createRadialGradient(
        lx * 0.32 * R,
        ly * 0.32 * R,
        R * 0.12,
        0.08 * R,
        0,
        R * 1.28,
      );
      pawGrad.addColorStop(0, palette.pawLight);
      pawGrad.addColorStop(0.54, palette.pawBase);
      pawGrad.addColorStop(1, palette.pawShadow);
      g.fillStyle = pawGrad;
      g.fill();

      // 2) Clipped interior details (seal-point tips, pillowy toe shading, specular sheens, toe beans)
      g.save();
      traceScallopedPawPath(g, R, true);
      g.clip();

      // Ragdoll / Siamese delicate cocoa/slate seal-point paw tips
      if (palette.pattern === 'point' && palette.pointTip) {
        var ptGrad = g.createLinearGradient(-0.35 * R, 0, 1.16 * R, 0);
        ptGrad.addColorStop(0, 'rgba(0,0,0,0)');
        ptGrad.addColorStop(0.24, 'rgba(0,0,0,0)');
        ptGrad.addColorStop(0.64, mixHex(palette.pawBase, palette.pointTip, 0.72));
        ptGrad.addColorStop(1, palette.pointTip);
        g.fillStyle = ptGrad;
        g.fillRect(-R, -R, R * 2.4, R * 2);
      }

      // Soft ambient shadow along the shadowed lower-rear rim of the palm
      var bellyGrad = g.createLinearGradient(
        lx * R,
        ly * R,
        -lx * R,
        -ly * R,
      );
      bellyGrad.addColorStop(0, 'rgba(255,255,255,0)');
      bellyGrad.addColorStop(0.62, 'rgba(0,0,0,0)');
      bellyGrad.addColorStop(1, palette.pawDark ? 'rgba(0,0,0,0.34)' : 'rgba(92, 62, 38, 0.16)');
      g.fillStyle = bellyGrad;
      g.fillRect(-R * 1.2, -R * 1.2, R * 2.6, R * 2.4);

      // Subtle plush back-of-paw silk sheen
      g.fillStyle = palette.pawDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.36)';
      g.beginPath();
      g.ellipse(-0.08 * R + lx * 0.14 * R, ly * 0.22 * R, 0.42 * R, 0.25 * R, 0.18 * ly, 0, Math.PI * 2);
      g.fill();

      // Individual delicate specular fur sheens on each of the 3 plush toe crowns
      var toeSheens = [
        { x: 0.46 * R, y: -0.50 * R, rx: 0.22 * R, ry: 0.11 * R, rot: -0.22 },
        { x: 0.72 * R, y: -0.02 * R, rx: 0.25 * R, ry: 0.12 * R, rot: 0 },
        { x: 0.46 * R, y: 0.48 * R, rx: 0.22 * R, ry: 0.11 * R, rot: 0.22 },
      ];
      g.fillStyle = palette.pawDark ? 'rgba(240, 245, 255, 0.14)' : 'rgba(255, 255, 255, 0.44)';
      for (var ti = 0; ti < toeSheens.length; ti++) {
        var ts = toeSheens[ti];
        g.beginPath();
        g.ellipse(ts.x + lx * 0.06 * R, ts.y + ly * 0.06 * R, ts.rx, ts.ry, ts.rot, 0, Math.PI * 2);
        g.fill();
      }

      // Subtle rim bounce light along front toe domes for velvet-dark coats
      if (palette.pawDark) {
        traceScallopedPawPath(g, R * 0.94, false);
        g.strokeStyle = palette.pawRim;
        g.lineWidth = 1.1;
        g.stroke();
      }

      // Velvety pink/berry toe beans (1 heart-shaped palm pad + 3 tiny oval toe pads) peeking on lift-off!
      if (beanPeek > 0.04) {
        var beanAlpha = clampNum(beanPeek * 0.96, 0, 0.96);
        g.save();
        g.globalAlpha = beanAlpha;

        // Soft warm cushioned sole tint behind the beans
        var soleGrad = g.createRadialGradient(0.24 * R, 0, 0.08 * R, 0.24 * R, 0, 0.88 * R);
        soleGrad.addColorStop(0, palette.pawDark ? 'rgba(255, 200, 218, 0.14)' : 'rgba(190, 128, 128, 0.10)');
        soleGrad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = soleGrad;
        g.beginPath();
        g.arc(0.24 * R, 0, 0.88 * R, 0, Math.PI * 2);
        g.fill();

        // 1) Heart-shaped metacarpal palm pad
        var palmCx = 0.02 * R;
        var palmRx = 0.27 * R;
        var palmRy = 0.28 * R;
        var palmGrad = g.createRadialGradient(
          palmCx - 0.07 * R,
          -0.07 * R,
          0.03 * R,
          palmCx,
          0,
          0.33 * R,
        );
        palmGrad.addColorStop(0, palette.padLight);
        palmGrad.addColorStop(0.55, palette.pad);
        palmGrad.addColorStop(1, palette.padDeep);
        traceHeartPalmPad(g, palmCx, 0, palmRx, palmRy);
        g.fillStyle = palmGrad;
        g.fill();
        g.strokeStyle = palette.padDeep;
        g.lineWidth = 0.75;
        g.stroke();

        // Tiny glossy cushion dot on palm pad
        g.fillStyle = 'rgba(255, 255, 255, 0.56)';
        g.beginPath();
        g.ellipse(palmCx + 0.04 * R, -0.07 * R, 0.08 * R, 0.045 * R, -0.25, 0, Math.PI * 2);
        g.fill();

        // 2) Three tiny oval toe beans nestled inside each scalloped toe
        var toeBeans = [
          { x: 0.50 * R, y: -0.49 * R, rx: 0.175 * R, ry: 0.12 * R, rot: -0.24 },
          { x: 0.74 * R, y: 0, rx: 0.195 * R, ry: 0.132 * R, rot: 0 },
          { x: 0.50 * R, y: 0.49 * R, rx: 0.175 * R, ry: 0.12 * R, rot: 0.24 },
        ];
        for (var bi = 0; bi < toeBeans.length; bi++) {
          var tb = toeBeans[bi];
          var tbGrad = g.createRadialGradient(
            tb.x - 0.04 * R,
            tb.y - 0.04 * R,
            0.02 * R,
            tb.x,
            tb.y,
            tb.rx * 1.15,
          );
          tbGrad.addColorStop(0, palette.padLight);
          tbGrad.addColorStop(0.58, palette.pad);
          tbGrad.addColorStop(1, palette.padDeep);
          g.beginPath();
          g.ellipse(tb.x, tb.y, tb.rx, tb.ry, tb.rot, 0, Math.PI * 2);
          g.fillStyle = tbGrad;
          g.fill();
          g.strokeStyle = palette.padDeep;
          g.lineWidth = 0.65;
          g.stroke();

          g.fillStyle = 'rgba(255, 255, 255, 0.55)';
          g.beginPath();
          g.ellipse(tb.x - 0.02 * R, tb.y - 0.03 * R, tb.rx * 0.34, tb.ry * 0.28, tb.rot, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      g.restore(); // end paw interior clip

      // 3) Crisp scalloped kitten paw outer contour (open smoothly at the wrist join)
      traceScallopedPawPath(g, R, false);
      g.strokeStyle = palette.outlinePaw;
      g.lineWidth = 1.55;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();

      // 4) Crisp tapered inner toe-cleft curves with soft pillowy dimple shading
      var cleftSign = [-1, 1];
      for (var ci = 0; ci < 2; ci++) {
        var sg = cleftSign[ci];
        // Soft shadow beside cleft
        g.strokeStyle = palette.cleftShadow;
        g.lineWidth = 2.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0.72 * R, sg * 0.27 * R);
        g.quadraticCurveTo(0.50 * R, sg * 0.25 * R, 0.30 * R, sg * 0.21 * R);
        g.stroke();

        // Crisp tapered inner toe-cleft silhouette (filled micro-taper so tip is needle-fine!)
        g.fillStyle = palette.cleft;
        g.beginPath();
        g.moveTo(0.75 * R, sg * (0.27 * R + 0.9));
        g.quadraticCurveTo(0.52 * R, sg * (0.25 * R + 0.55), 0.27 * R, sg * 0.20 * R);
        g.quadraticCurveTo(0.52 * R, sg * (0.25 * R - 0.55), 0.75 * R, sg * (0.27 * R - 0.9));
        g.closePath();
        g.fill();
      }

      g.restore();
    }

    function drawForearmLayer(g, geom, palette, armLen, isSmear) {
      var n = geom.pts.length - 1;
      var mid = Math.floor(n * 0.5);
      var midPt = geom.pts[mid];
      var midN = geom.normals[mid];
      var midW = geom.widths[mid];

      // Orient cross-axis cylindrical gradient so lit ridge faces upper-left studio light
      var lightDot = midN.x * -0.65 + midN.y * -0.76;
      var litSign = lightDot >= 0 ? 1 : -1;
      var gx0 = midPt.x + midN.x * litSign * midW * 1.15;
      var gy0 = midPt.y + midN.y * litSign * midW * 1.15;
      var gx1 = midPt.x - midN.x * litSign * midW * 1.15;
      var gy1 = midPt.y - midN.y * litSign * midW * 1.15;

      traceForearmRibbonPath(g, geom, !isSmear, armLen);

      if (isSmear) {
        g.fillStyle = palette.cuffMode === 'hoodie' && palette.cuffColor ? palette.cuffColor : palette.armBase;
        g.fill();
        return;
      }

      // Base cylindrical 3D shaded fur fill
      var armGrad = g.createLinearGradient(gx0, gy0, gx1, gy1);
      armGrad.addColorStop(0.0, palette.armShadow);
      armGrad.addColorStop(0.26, palette.armLight);
      armGrad.addColorStop(0.58, palette.armBase);
      armGrad.addColorStop(0.88, palette.armShadow);
      armGrad.addColorStop(1.0, palette.armDeep);
      g.fillStyle = armGrad;
      g.fill();

      // Clipped forearm patterns, cuffs, stripes & specular fur rim
      g.save();
      traceForearmRibbonPath(g, geom, true, armLen);
      g.clip();

      // 1) Orange-tabby soft warm curved cuff stripes + creamy wrist sock blend
      if (palette.pattern === 'tabby' && palette.stripe && armLen > 24) {
        var stripeFracs = [0.26, 0.48, 0.68];
        for (var si = 0; si < stripeFracs.length; si++) {
          var sIdx = Math.max(1, Math.min(n - 1, Math.round(n * stripeFracs[si])));
          var sp = geom.pts[sIdx];
          var st = geom.tangents[sIdx];
          var sn = geom.normals[sIdx];
          var sw = geom.widths[sIdx] * 1.15;
          var bandThick = Math.max(4.0, sw * 0.42);

          // Soft painterly tiger-tabby band with gentle tapered tips
          var stGrad = g.createLinearGradient(
            sp.x + sn.x * sw,
            sp.y + sn.y * sw,
            sp.x - sn.x * sw,
            sp.y - sn.y * sw,
          );
          stGrad.addColorStop(0.0, 'rgba(180, 83, 18, 0.12)');
          stGrad.addColorStop(0.24, palette.stripe);
          stGrad.addColorStop(0.76, palette.stripe);
          stGrad.addColorStop(1.0, 'rgba(180, 83, 18, 0.12)');

          g.fillStyle = stGrad;
          g.globalAlpha = 0.62;
          g.beginPath();
          g.moveTo(sp.x + sn.x * sw - st.x * (bandThick * 0.35), sp.y + sn.y * sw - st.y * (bandThick * 0.35));
          g.quadraticCurveTo(
            sp.x + st.x * (bandThick * 1.1),
            sp.y + st.y * (bandThick * 1.1),
            sp.x - sn.x * sw - st.x * (bandThick * 0.35),
            sp.y - sn.y * sw - st.y * (bandThick * 0.35),
          );
          g.lineTo(sp.x - sn.x * sw + st.x * (bandThick * 0.35), sp.y - sn.y * sw + st.y * (bandThick * 0.35));
          g.quadraticCurveTo(
            sp.x + st.x * (bandThick * 1.85),
            sp.y + st.y * (bandThick * 1.85),
            sp.x + sn.x * sw + st.x * (bandThick * 0.35),
            sp.y + sn.y * sw + st.y * (bandThick * 0.35),
          );
          g.closePath();
          g.fill();
        }
        g.globalAlpha = 1;

        // Soft warm creamy wrist fade into the mitten paw
        var tabStart = geom.pts[Math.round(n * 0.72)];
        var tabEnd = geom.pts[n];
        var tabGrad = g.createLinearGradient(tabStart.x, tabStart.y, tabEnd.x, tabEnd.y);
        tabGrad.addColorStop(0, 'rgba(250, 224, 186, 0)');
        tabGrad.addColorStop(1, 'rgba(250, 224, 186, 0.92)');
        g.fillStyle = tabGrad;
        g.fillRect(
          Math.min(tabStart.x, tabEnd.x) - 42,
          Math.min(tabStart.y, tabEnd.y) - 42,
          Math.abs(tabEnd.x - tabStart.x) + 84,
          Math.abs(tabEnd.y - tabStart.y) + 84,
        );
      }

      // 2) Calico organic warm ginger + soft charcoal patches
      if (palette.pattern === 'calico' && armLen > 22) {
        var pIdx1 = Math.max(1, Math.min(n - 1, Math.round(n * 0.36)));
        var p1 = geom.pts[pIdx1];
        var n1 = geom.normals[pIdx1];
        var w1 = geom.widths[pIdx1];
        g.fillStyle = palette.patchA || '#ea9446';
        g.beginPath();
        g.ellipse(
          p1.x + n1.x * w1 * 0.45,
          p1.y + n1.y * w1 * 0.45,
          w1 * 1.15,
          w1 * 0.78,
          Math.atan2(geom.tangents[pIdx1].y, geom.tangents[pIdx1].x),
          0,
          Math.PI * 2,
        );
        g.fill();

        var pIdx2 = Math.max(1, Math.min(n - 1, Math.round(n * 0.68)));
        var p2 = geom.pts[pIdx2];
        var n2 = geom.normals[pIdx2];
        var w2 = geom.widths[pIdx2];
        g.fillStyle = palette.patchB || '#3e3835';
        g.beginPath();
        g.ellipse(
          p2.x - n2.x * w2 * 0.52,
          p2.y - n2.y * w2 * 0.52,
          w2 * 0.96,
          w2 * 0.66,
          Math.atan2(geom.tangents[pIdx2].y, geom.tangents[pIdx2].x),
          0,
          Math.PI * 2,
        );
        g.fill();
      }

      // 3) Ragdoll / Siamese gentle wrist shading into seal-point tips
      if (palette.pattern === 'point' && palette.pointTip && armLen > 22) {
        var wStart = geom.pts[Math.round(n * 0.58)];
        var wEnd = geom.pts[n];
        var pGrad = g.createLinearGradient(wStart.x, wStart.y, wEnd.x, wEnd.y);
        pGrad.addColorStop(0, 'rgba(0,0,0,0)');
        pGrad.addColorStop(1, mixHex(palette.armBase, palette.pointTip, 0.38));
        g.fillStyle = pGrad;
        g.fillRect(
          Math.min(wStart.x, wEnd.x) - 36,
          Math.min(wStart.y, wEnd.y) - 36,
          Math.abs(wEnd.x - wStart.x) + 72,
          Math.abs(wEnd.y - wStart.y) + 72,
        );
      }

      // 4) Tuxedo snowy-white mitten sock transition at the wrist
      if (palette.cuffMode === 'tuxedo' && armLen > 18) {
        var sockIdx = Math.max(1, Math.min(n - 1, Math.round(n * 0.80)));
        var skPt = geom.pts[sockIdx];
        var skEnd = geom.pts[n];
        var skT = geom.tangents[sockIdx];
        var skN = geom.normals[sockIdx];
        var skW = geom.widths[sockIdx] * 1.2;

        g.fillStyle = palette.pawBase;
        g.beginPath();
        g.moveTo(skPt.x + skN.x * skW, skPt.y + skN.y * skW);
        // Cute scalloped fur-sock edge
        g.quadraticCurveTo(
          skPt.x + skN.x * (skW * 0.45) - skT.x * 3.2,
          skPt.y + skN.y * (skW * 0.45) - skT.y * 3.2,
          skPt.x + skT.x * 1.4,
          skPt.y + skT.y * 1.4,
        );
        g.quadraticCurveTo(
          skPt.x - skN.x * (skW * 0.45) - skT.x * 3.2,
          skPt.y - skN.y * (skW * 0.45) - skT.y * 3.2,
          skPt.x - skN.x * skW,
          skPt.y - skN.y * skW,
        );
        g.lineTo(skEnd.x - skN.x * skW * 1.3 + skT.x * 16, skEnd.y - skN.y * skW * 1.3 + skT.y * 16);
        g.lineTo(skEnd.x + skN.x * skW * 1.3 + skT.x * 16, skEnd.y + skN.y * skW * 1.3 + skT.y * 16);
        g.closePath();
        g.fill();
      }

      // 5) Sampled custom hoodie / sweater sleeve + cute plush ribbed cuff band!
      if (palette.cuffMode === 'hoodie' && palette.cuffColor && armLen > 24) {
        var cuffIdx = Math.max(2, Math.min(n - 2, Math.round(n * 0.60)));
        var cfPt = geom.pts[cuffIdx];
        var cfT = geom.tangents[cuffIdx];
        var cfN = geom.normals[cuffIdx];
        var cfW = geom.widths[cuffIdx] * 1.2;

        // Upper hoodie sleeve body (0 .. cuffIdx)
        var sleeveGrad = g.createLinearGradient(gx0, gy0, gx1, gy1);
        sleeveGrad.addColorStop(0.0, palette.cuffShadow);
        sleeveGrad.addColorStop(0.28, palette.cuffLight);
        sleeveGrad.addColorStop(0.60, palette.cuffColor);
        sleeveGrad.addColorStop(1.0, palette.cuffShadow);

        g.fillStyle = sleeveGrad;
        g.beginPath();
        g.moveTo(geom.left[0].x, geom.left[0].y);
        for (var s1 = 1; s1 <= cuffIdx; s1++) {
          g.lineTo(geom.left[s1].x, geom.left[s1].y);
        }
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 5.0,
          cfPt.y + cfT.y * 5.0,
          geom.right[cuffIdx].x,
          geom.right[cuffIdx].y,
        );
        for (var s2 = cuffIdx - 1; s2 >= 0; s2--) {
          g.lineTo(geom.right[s2].x, geom.right[s2].y);
        }
        g.closePath();
        g.fill();

        // Soft cast shadow from sleeve cuff onto the fur wrist right below it
        g.strokeStyle = 'rgba(42, 24, 18, 0.26)';
        g.lineWidth = 4.0;
        g.beginPath();
        g.moveTo(cfPt.x + cfN.x * cfW + cfT.x * 3.0, cfPt.y + cfN.y * cfW + cfT.y * 3.0);
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 8.0,
          cfPt.y + cfT.y * 8.0,
          cfPt.x - cfN.x * cfW + cfT.x * 3.0,
          cfPt.y - cfN.y * cfW + cfT.y * 3.0,
        );
        g.stroke();

        // Cute plush ribbed cuff band with cozy knit stitches
        g.strokeStyle = palette.cuffLight;
        g.lineWidth = 7.4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cfPt.x + cfN.x * cfW - cfT.x * 1.2, cfPt.y + cfN.y * cfW - cfT.y * 1.2);
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 4.0,
          cfPt.y + cfT.y * 4.0,
          cfPt.x - cfN.x * cfW - cfT.x * 1.2,
          cfPt.y - cfN.y * cfW - cfT.y * 1.2,
        );
        g.stroke();

        // Delicate ribbed knit stitch lines along the cuff band
        g.strokeStyle = palette.cuffShadow;
        g.lineWidth = 1.05;
        g.globalAlpha = 0.55;
        for (var rk = -3; rk <= 3; rk++) {
          var rf = rk * 0.24;
          var rx0 = cfPt.x + cfN.x * (cfW * rf) - cfT.x * 3.2;
          var ry0 = cfPt.y + cfN.y * (cfW * rf) - cfT.y * 3.2;
          g.beginPath();
          g.moveTo(rx0, ry0);
          g.lineTo(rx0 + cfT.x * 5.2, ry0 + cfT.y * 5.2);
          g.stroke();
        }
        g.globalAlpha = 1;

        g.strokeStyle = palette.cuffOutline;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(cfPt.x + cfN.x * cfW + cfT.x * 1.8, cfPt.y + cfN.y * cfW + cfT.y * 1.8);
        g.quadraticCurveTo(
          cfPt.x + cfT.x * 6.8,
          cfPt.y + cfT.y * 6.8,
          cfPt.x - cfN.x * cfW + cfT.x * 1.8,
          cfPt.y - cfN.y * cfW + cfT.y * 1.8,
        );
        g.stroke();
      }

      // Subtle glossy highlight along the lit outer edge of the forearm
      var litEdge = litSign > 0 ? geom.left : geom.right;
      g.strokeStyle = palette.armRim;
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      g.beginPath();
      for (var ri = 1; ri <= n - 1; ri++) {
        var rpx = litEdge[ri].x - geom.normals[ri].x * litSign * 2.0;
        var rpy = litEdge[ri].y - geom.normals[ri].y * litSign * 2.0;
        if (ri === 1) g.moveTo(rpx, rpy);
        else g.lineTo(rpx, rpy);
      }
      g.stroke();

      g.restore(); // end forearm clip

      // Crisp soft illustrated forearm contour (both sides including 2 cute outer fur-tufts)
      g.strokeStyle = palette.outlineArm;
      g.lineWidth = 1.45;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(geom.left[0].x, geom.left[0].y);
      traceEdgeWithOptionalTufts(
        g,
        geom.left,
        geom.tangents,
        geom.normals,
        1,
        true,
        geom.outerIsLeft,
        armLen,
      );
      g.moveTo(geom.right[n].x, geom.right[n].y);
      traceEdgeWithOptionalTufts(
        g,
        geom.right,
        geom.tangents,
        geom.normals,
        -1,
        false,
        !geom.outerIsLeft,
        armLen,
      );
      g.stroke();
    }

    function drawStudioCatPaw(
      g,
      p0,
      p1,
      p2,
      p3,
      fullLen,
      pProg,
      liftPx,
      squash,
      beanPeek,
      palette,
      pawR,
      sideSign,
      alpha,
      isSmear,
      carriedStone,
    ) {
      if (pProg <= 0.015 || alpha <= 0.01) return;

      var stonePt = evalCubic(p0, p1, p2, p3, pProg);
      var tipDeriv = evalCubicDeriv(p0, p1, p2, p3, pProg);
      var tdLen = Math.sqrt(tipDeriv.x * tipDeriv.x + tipDeriv.y * tipDeriv.y);
      if (tdLen < 0.001) {
        tipDeriv = { x: p3.x - p0.x, y: p3.y - p0.y };
        tdLen = Math.sqrt(tipDeriv.x * tipDeriv.x + tipDeriv.y * tipDeriv.y) || 1;
      }
      var tipTx = tipDeriv.x / tdLen;
      var tipTy = tipDeriv.y / tdLen;
      var pawAngle = Math.atan2(tipTy, tipTx);

      // Paw palm center sits behind stonePt so the 3 plush front toes rest snugly on the stone while the glossy 3D stone stays clearly visible!
      var pawLead = pawR * 0.88;
      var pressDip = squash * 7.5;
      var pawCx = stonePt.x - tipTx * pawLead;
      var pawCy = stonePt.y - tipTy * pawLead - liftPx * 0.72 + pressDip;

      // Forearm connects smoothly from avatar shoulder (t=0) right into the paw wrist (exact 0.56*R width match)
      var uWrist = clampNum(pProg - (pawR * 1.40) / Math.max(28, fullLen), 0, pProg);
      var hasArm = uWrist > 0.018;
      var sub = hasArm ? subdivideCubicPrefix(p0, p1, p2, p3, uWrist) : null;
      var armLen = hasArm ? approxCubicLength(sub[0], sub[1], sub[2], sub[3]) : 0;
      var shortScale = clampNum(0.86 + armLen / 110, 0.86, 1);
      var shoulderW = pawR * 0.74 * shortScale;
      var wristW = pawR * 0.56;

      g.save();
      g.globalAlpha = alpha;

      // 1) Dynamic grounded cast shadow beneath BOTH curved forearm and 3-lobe paw
      if (!isSmear) {
        var shAlpha = clampNum(0.22 - liftPx * 0.0055, 0.09, 0.23);
        g.save();
        g.fillStyle = 'rgba(38, 22, 8, ' + shAlpha.toFixed(3) + ')';
        if (hasArm) {
          var shGeom = buildArmSplinePoints(sub[0], sub[1], sub[2], sub[3], 14, shoulderW, wristW, liftPx, true, sideSign);
          traceForearmRibbonPath(g, shGeom, false, armLen);
          g.fill();
        }
        g.save();
        g.translate(
          stonePt.x - tipTx * pawLead + 2.8 + liftPx * 0.42,
          stonePt.y - tipTy * pawLead + 4.2 + liftPx * 0.72,
        );
        g.rotate(pawAngle);
        g.scale(1.03 + squash * 0.4, 1.03 + squash * 0.6);
        traceScallopedPawPath(g, pawR, true);
        g.fill();
        g.restore();
        g.restore();
      }

      // 2) Carried 3D Go stone beneath the front toes (above board cast shadow, underneath paw toes!)
      if (!isSmear && carriedStone) {
        drawStoneAt(
          g,
          stonePt.x,
          stonePt.y - liftPx * 0.62,
          carriedStone.stoneR,
          carriedStone.color,
          liftPx > 2,
        );
      }

      // 3) Curved 3D-shaded plush forearm
      if (hasArm) {
        var armGeom = buildArmSplinePoints(sub[0], sub[1], sub[2], sub[3], 18, shoulderW, wristW, liftPx, false, sideSign);
        drawForearmLayer(g, armGeom, palette, armLen, isSmear);
      }

      // 4) Studio-grade 3-lobe scalloped kitten paw
      drawScallopedKittenPaw(g, pawCx, pawCy, pawAngle, pawR, squash, beanPeek, palette, isSmear);

      g.restore();
    }

    function syncPawOverlaySize() {
      if (!pawOverlayCanvas) return null;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = pawOverlayCanvas.getBoundingClientRect();
      var vw = Math.max(1, Math.round(rect.width || window.innerWidth || 540));
      var vh = Math.max(1, Math.round(rect.height || window.innerHeight || 540));
      var pw = Math.round(vw * dpr);
      var ph = Math.round(vh * dpr);
      if (pawOverlayCanvas.width !== pw || pawOverlayCanvas.height !== ph) {
        pawOverlayCanvas.width = pw;
        pawOverlayCanvas.height = ph;
      }
      return { dpr: dpr, width: vw, height: vh };
    }

    function clearPawOverlay() {
      if (pawOverlayCanvas && pawOverlayCtx) {
        pawOverlayCtx.save();
        pawOverlayCtx.setTransform(1, 0, 0, 1, 0, 0);
        pawOverlayCtx.clearRect(0, 0, pawOverlayCanvas.width, pawOverlayCanvas.height);
        pawOverlayCtx.restore();
      }
      pawOverlayDirty = false;
    }

    function setAvatarReaching(who) {
      if (selfAvatarEl) selfAvatarEl.classList.toggle('is-reaching', who === 'self');
      if (peerAvatarEl) peerAvatarEl.classList.toggle('is-reaching', who === 'peer');
    }

    function scheduleAnimFrame() {
      if (!mounted || animRafId !== null) return;
      animRafId = window.requestAnimationFrame(function () {
        animRafId = null;
        if (!mounted) return;
        drawBoard();
        drawPawOverlay();
        if (pulseAnim || pawAnim) {
          scheduleAnimFrame();
        }
      });
    }

    function drawPawOverlay() {
      if (!pawOverlayCanvas || !pawOverlayCtx) return;
      if (!pawAnim || !canvas) {
        setAvatarReaching(null);
        if (pawOverlayDirty) clearPawOverlay();
        return;
      }

      var nowMs = performance.now();
      var pElapsed = nowMs - pawAnim.start;
      if (pElapsed >= PAW_TOTAL_MS) {
        pawAnim = null;
        setAvatarReaching(null);
        clearPawOverlay();
        return;
      }

      var ov = syncPawOverlaySize();
      if (!ov) return;
      var g = pawOverlayCtx;
      var m = getMetrics();
      var canvasRect = canvas.getBoundingClientRect();
      var step = m.step;
      var stoneR = step * 0.44;
      var pawR = clampNum(step * 0.90, 17.5, 24.0);

      // Measure target (tx, ty) dynamically in viewport coordinates
      var tx = canvasRect.left + m.pad + pawAnim.c * step;
      var ty = canvasRect.top + m.pad + pawAnim.r * step;

      // Measure origin (ax, ay) dynamically from the active player's avatar lower-center inner edge
      var avEl = pawAnim.isSelf ? selfAvatarEl : peerAvatarEl;
      var avRect = avEl ? avEl.getBoundingClientRect() : null;
      var hasAvRect = Boolean(avRect && avRect.width > 4 && avRect.height > 4);
      var ax = hasAvRect
        ? avRect.left + avRect.width * 0.5
        : pawAnim.isSelf
          ? canvasRect.left + 28
          : canvasRect.right - 28;
      var ay = hasAvRect
        ? avRect.bottom - avRect.height * 0.22
        : Math.max(24, canvasRect.top - 16);

      // Graceful expressive feline S-curve: emerges downward from avatar bottom rim, then sweeps smoothly inward to target
      var dx = tx - ax;
      var dy = ty - ay;
      var chordDist = Math.sqrt(dx * dx + dy * dy);
      var sideSign = pawAnim.isSelf ? 1 : -1;
      var bowIn = clampNum(chordDist * 0.14, 14, 38);
      var p0 = { x: ax, y: ay };
      var p1 = { x: ax + dx * 0.12 - sideSign * clampNum(chordDist * 0.04, 4, 14), y: ay + Math.max(46, dy * 0.56) };
      var p2 = { x: ax + dx * 0.68 + sideSign * bowIn, y: ay + Math.max(32, dy * 0.76) };
      var p3 = { x: tx, y: ty };
      var fullLen = Math.max(28, approxCubicLength(p0, p1, p2, p3));

      // 3-Phase KuroCat Tap Physics (0->195ms reach, 195->275ms impact hold, 275->490ms lift & retract)
      var pProg = 0;
      var lift = 0;
      var squash = 0;
      var beanPeek = 0;
      var holdingStone = false;
      var smearProg = -1;
      var fadeAlpha = 1;

      if (pElapsed < PAW_REACH_MS) {
        var u = clampNum(pElapsed / PAW_REACH_MS, 0, 1);
        pProg = 1 - Math.pow(1 - u, 3);
        lift = Math.sin(u * Math.PI) * 14 + (1 - pProg) * 5;
        beanPeek = Math.sin(u * Math.PI) * 0.18;
        holdingStone = true;
        if (u > 0.14 && u < 0.82) smearProg = Math.max(0.03, pProg - 0.13);
        setAvatarReaching(pawAnim.isSelf ? 'self' : 'peer');
      } else if (pElapsed < PAW_REACH_MS + PAW_HOLD_MS) {
        var hU = clampNum((pElapsed - PAW_REACH_MS) / PAW_HOLD_MS, 0, 1);
        pProg = 1;
        lift = 0;
        squash = Math.sin(hU * Math.PI) * 0.20;
        beanPeek = 0;
        setAvatarReaching(pawAnim.isSelf ? 'self' : 'peer');
      } else {
        var rU = clampNum((pElapsed - PAW_REACH_MS - PAW_HOLD_MS) / PAW_RETRACT_MS, 0, 1);
        var easeBack = rU < 0.5 ? 2 * rU * rU : 1 - Math.pow(-2 * rU + 2, 2) / 2;
        pProg = 1 - easeBack;
        lift = Math.sin(rU * Math.PI) * 16 + Math.min(1, rU * 3.2) * 3.5 * (1 - rU);
        // Show velvety pink toe beans clearly as paw lifts off the stone!
        beanPeek = Math.sin(clampNum(rU * 1.18, 0, 1) * Math.PI) * 0.94;
        if (rU > 0.10 && rU < 0.78) smearProg = Math.min(0.99, pProg + 0.13);
        if (rU > 0.72) {
          fadeAlpha = clampNum(1 - (rU - 0.72) / 0.28, 0, 1);
        }
        setAvatarReaching(null);
      }

      var pawPalette = resolvePawPalette(pawAnim.isSelf);
      var rawPawUrl = pawAnim.isSelf ? (cfg && cfg.hostPawDataUrl) : (cfg && cfg.peerPawDataUrl);
      var realPawSprite = rawPawUrl ? loadPawSprite(rawPawUrl) : null;
      var useRealPaw = Boolean(realPawSprite && realPawSprite.ready && realPawSprite.img);

      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, pawOverlayCanvas.width, pawOverlayCanvas.height);
      g.setTransform(ov.dpr, 0, 0, ov.dpr, 0, 0);

      // Soft circular sleeve emergence shadow tucked under the avatar lower border
      if (hasAvRect && pProg > 0.04) {
        var portalAlpha = clampNum(Math.min(1, pProg * 4.2) * fadeAlpha * 0.24, 0, 0.26);
        var portalGrad = g.createRadialGradient(
          ax,
          avRect.bottom + 0.5,
          1,
          ax,
          avRect.bottom + 1.5,
          pawR * 1.15,
        );
        portalGrad.addColorStop(0, 'rgba(64, 36, 12, ' + portalAlpha.toFixed(3) + ')');
        portalGrad.addColorStop(1, 'rgba(64, 36, 12, 0)');
        g.fillStyle = portalGrad;
        g.beginPath();
        g.ellipse(ax, avRect.bottom + 1.5, pawR * 1.15, pawR * 0.42, 0, 0, Math.PI * 2);
        g.fill();
      }

      if (useRealPaw) {
        if (smearProg > 0.04) {
          drawRealCharacterPawSprite(
            g,
            p0,
            p1,
            p2,
            p3,
            smearProg,
            lift * 0.82,
            0,
            pawR,
            0.16 * fadeAlpha,
            true,
            null,
            realPawSprite,
          );
        }
        drawRealCharacterPawSprite(
          g,
          p0,
          p1,
          p2,
          p3,
          pProg,
          lift,
          squash,
          pawR,
          fadeAlpha,
          false,
          holdingStone && pProg > 0.02 ? { stoneR: stoneR, color: pawAnim.color } : null,
          realPawSprite,
        );
      } else {
        // Whisper-soft motion smear trail during rapid extension/retraction
        if (smearProg > 0.04) {
          drawStudioCatPaw(
            g,
            p0,
            p1,
            p2,
            p3,
            fullLen,
            smearProg,
            lift * 0.82,
            0,
            0,
            pawPalette,
            pawR,
            sideSign,
            0.14 * fadeAlpha,
            true,
            null,
          );
        }

        // Main studio-grade plush cat paw (carrying glossy 3D Go stone beneath front toes in Phase 1)
        drawStudioCatPaw(
          g,
          p0,
          p1,
          p2,
          p3,
          fullLen,
          pProg,
          lift,
          squash,
          beanPeek,
          pawPalette,
          pawR,
          sideSign,
          fadeAlpha,
          false,
          holdingStone && pProg > 0.02 ? { stoneR: stoneR, color: pawAnim.color } : null,
        );
      }

      // Soft emergence mask right at the avatar lower rim so the arm emerges OUT of the portrait frame,
      // keeping the cat's eyes, nose, cheeks and entire upper face 100% crisp and uncovered!
      if (hasAvRect) {
        g.save();
        g.globalCompositeOperation = 'destination-out';
        var maskTop = avRect.top - 14;
        var maskCutY = avRect.bottom - 2.5;
        var maskBot = avRect.bottom + 5.5;
        var mGrad = g.createLinearGradient(0, maskCutY, 0, maskBot);
        mGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
        mGrad.addColorStop(0.50, 'rgba(0, 0, 0, 0.36)');
        mGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        g.fillStyle = 'rgba(0, 0, 0, 1)';
        g.fillRect(avRect.left - 22, maskTop, avRect.width + 44, Math.max(0, maskCutY - maskTop));
        g.fillStyle = mGrad;
        g.fillRect(avRect.left - 22, maskCutY, avRect.width + 44, Math.max(1, maskBot - maskCutY));
        g.restore();
      }

      g.restore();
      pawOverlayDirty = true;
    }

    // Consent state (undo / rematch)
    var pendingUndoIn = false;
    var pendingUndoOut = false;
    var pendingUndoSeq = -1;
    var pendingRematchIn = false;
    var pendingRematchOut = false;

    // Appearance & moods
    var selfMood = 'normal';
    var peerMood = 'normal';
    var selfMoodTimer = null;
    var peerMoodTimer = null;
    var selfBubbleTimer = null;
    var peerBubbleTimer = null;

    // DOM refs
    var mainAreaEl = null;
    var boardWrapEl = null;
    var sideEl = null;
    var canvas = null;
    var ctx2d = null;
    var selfCardEl = null;
    var peerCardEl = null;
    var selfAvatarEl = null;
    var peerAvatarEl = null;
    var selfNameEl = null;
    var peerNameEl = null;
    var selfRoleEl = null;
    var peerRoleEl = null;
    var selfBubbleEl = null;
    var peerBubbleEl = null;
    var scoreNumEl = null;
    var roundSubEl = null;
    var statusTitleEl = null;
    var statusSubEl = null;
    var btnUndoEl = null;
    var btnResignEl = null;
    var btnRematchEl = null;
    var btnCoordsEl = null;
    var btnNumsEl = null;
    var chkRenjuEl = null;
    var moveInfoEl = null;
    var consentEl = null;
    var consentTextEl = null;
    var consentOkEl = null;
    var consentNoEl = null;

    function isLiveMode() {
      return Boolean(cfg && typeof cfg.sendRelay === 'function');
    }

    function isWaitingPeer() {
      return Boolean(cfg && cfg.waitingPeer);
    }

    function isHostRole() {
      return !cfg || cfg.role !== 'guest';
    }

    function getSelfColor() {
      // Round 1: Host = Black, Guest = White; swaps every rematch!
      var hostIsBlack = roundSeq % 2 === 1;
      if (isHostRole()) return hostIsBlack ? BLACK : WHITE;
      return hostIsBlack ? WHITE : BLACK;
    }

    function getPeerColor() {
      return oppOf(getSelfColor());
    }

    function getCurrentTurn() {
      return moves.length % 2 === 0 ? BLACK : WHITE;
    }

    function getSelfSkin() {
      return resolveDemoCatSkin(cfg && cfg.hostBreed, 'black');
    }

    function getPeerSkin() {
      return resolveDemoCatSkin(cfg && cfg.peerBreed, 'orange-tabby');
    }

    function sendRelay(payload) {
      if (cfg && typeof cfg.sendRelay === 'function') {
        cfg.sendRelay(payload);
      }
    }

    function showAvatarBubble(who, text, ms) {
      var el = who === 'self' ? selfBubbleEl : peerBubbleEl;
      if (!el) return;
      var duration = typeof ms === 'number' ? ms : 2800;
      el.textContent = text;
      el.classList.add('show');
      if (who === 'self') {
        if (selfBubbleTimer !== null) window.clearTimeout(selfBubbleTimer);
        selfBubbleTimer = window.setTimeout(function () {
          selfBubbleTimer = null;
          el.classList.remove('show');
        }, duration);
      } else {
        if (peerBubbleTimer !== null) window.clearTimeout(peerBubbleTimer);
        peerBubbleTimer = window.setTimeout(function () {
          peerBubbleTimer = null;
          el.classList.remove('show');
        }, duration);
      }
    }

    function setMood(who, mood, durationMs) {
      var dur = typeof durationMs === 'number' ? durationMs : 2600;
      if (who === 'self') {
        selfMood = mood;
        if (selfMoodTimer !== null) window.clearTimeout(selfMoodTimer);
        if (mood !== 'normal' && dur > 0) {
          selfMoodTimer = window.setTimeout(function () {
            selfMoodTimer = null;
            selfMood = 'normal';
            renderAvatars();
          }, dur);
        }
      } else {
        peerMood = mood;
        if (peerMoodTimer !== null) window.clearTimeout(peerMoodTimer);
        if (mood !== 'normal' && dur > 0) {
          peerMoodTimer = window.setTimeout(function () {
            peerMoodTimer = null;
            peerMood = 'normal';
            renderAvatars();
          }, dur);
        }
      }
      renderAvatars();
    }

    function renderAvatars() {
      if (cfg && cfg.hostPawDataUrl) loadPawSprite(cfg.hostPawDataUrl);
      if (cfg && cfg.peerPawDataUrl) loadPawSprite(cfg.peerPawDataUrl);
      var applyAvatar = function (el, dataUrl, skin, mood, collar) {
        if (!el) return;
        el.classList.toggle('mood-happy', mood === 'happy');
        el.classList.toggle('mood-surprised', mood === 'surprised');
        if (isSafeImageDataUrl(dataUrl)) {
          samplePortraitPawStyle(dataUrl);
          var existingImg = el.querySelector('img.dg-avatar-photo');
          if (existingImg) {
            if (existingImg.getAttribute('src') !== dataUrl) {
              existingImg.setAttribute('src', dataUrl);
            }
          } else {
            el.textContent = '';
            var img = document.createElement('img');
            img.className = 'dg-avatar-photo';
            img.alt = '';
            img.draggable = false;
            img.src = dataUrl;
            el.appendChild(img);
          }
          return;
        }
        el.innerHTML = buildCatAvatarSvg(skin, mood, collar);
      };
      applyAvatar(selfAvatarEl, cfg && cfg.hostAvatarDataUrl, getSelfSkin(), selfMood, cfg && cfg.hostCollar);
      applyAvatar(peerAvatarEl, cfg && cfg.peerAvatarDataUrl, getPeerSkin(), peerMood, cfg && cfg.peerCollar);
    }

    function renderConsentBar() {
      if (!consentEl || !consentTextEl || !consentOkEl || !consentNoEl) return;
      var peerNick = (cfg && cfg.peerNick) || '好友猫';
      if (pendingUndoIn) {
        consentTextEl.textContent = '↩️ ' + peerNick + ' 请求悔棋一步，是否同意？';
        consentOkEl.textContent = '同意悔棋';
        consentNoEl.textContent = '拒绝';
        consentEl.classList.remove('hidden');
        return;
      }
      if (pendingRematchIn) {
        consentTextEl.textContent = '🔄 ' + peerNick + ' 邀请换先再来一局！';
        consentOkEl.textContent = '再来一局';
        consentNoEl.textContent = '稍等';
        consentEl.classList.remove('hidden');
        return;
      }
      consentEl.classList.add('hidden');
    }

    function layoutBoardBox() {
      if (!mainAreaEl || !boardWrapEl) return;
      var areaRect = mainAreaEl.getBoundingClientRect();
      var sideW = sideEl ? sideEl.getBoundingClientRect().width : 150;
      var gap = areaRect.width < 460 ? 7 : 10;
      var availW = Math.max(200, Math.floor(areaRect.width - sideW - gap));
      var availH = Math.max(200, Math.floor(areaRect.height));
      var sq = Math.max(200, Math.min(availW, availH));
      boardWrapEl.style.width = sq + 'px';
      boardWrapEl.style.height = sq + 'px';
      if (sideEl) {
        sideEl.style.maxHeight = Math.max(260, sq) + 'px';
      }
      syncPawOverlaySize();
      drawBoard();
      drawPawOverlay();
    }

    function renderUi() {
      var selfColor = getSelfColor();
      var peerColor = getPeerColor();
      var turn = getCurrentTurn();
      var waitingPeerNow = isWaitingPeer();
      var isMyTurn = !waitingPeerNow && !finished && turn === selfColor;
      var peerNick = (cfg && cfg.peerNick) || (isLiveMode() || waitingPeerNow ? '好友猫' : '橘猫 AI 陪练');

      if (selfNameEl) selfNameEl.textContent = (cfg && cfg.hostNick) || '小黑猫';
      if (peerNameEl) peerNameEl.textContent = peerNick;

      if (selfRoleEl) {
        selfRoleEl.innerHTML =
          '<span class="dg-stone-dot ' +
          (selfColor === BLACK ? 'black' : 'white') +
          '"></span>' +
          (selfColor === BLACK ? '你执黑' : '你执白');
      }
      if (peerRoleEl) {
        if (waitingPeerNow) {
          peerRoleEl.textContent = cfg && cfg.waitingInvited ? '⏳ 等待接受邀请…' : '🟢 串门待开局';
        } else {
          peerRoleEl.innerHTML =
            '<span class="dg-stone-dot ' +
            (peerColor === BLACK ? 'black' : 'white') +
            '"></span>' +
            (peerColor === BLACK ? '执黑' : '执白');
        }
      }

      if (selfCardEl) selfCardEl.classList.toggle('is-turn', !waitingPeerNow && !finished && turn === selfColor);
      if (peerCardEl) peerCardEl.classList.toggle('is-turn', !waitingPeerNow && !finished && turn === peerColor);

      if (scoreNumEl) scoreNumEl.textContent = selfScore + ' : ' + peerScore;
      if (roundSubEl) roundSubEl.textContent = '第 ' + roundSeq + ' 局';

      if (statusTitleEl && statusSubEl) {
        if (waitingPeerNow) {
          if (cfg && cfg.waitingInvited) {
            statusTitleEl.textContent = '⏳ 等待 ' + peerNick + ' 接受邀请…';
            statusSubEl.textContent = '对方未安装也会收到一键下载弹窗，接受后立即开局！';
          } else {
            statusTitleEl.textContent = '🎮 已连线 ' + peerNick + '，准备开局';
            statusSubEl.textContent = '点右上角「邀请好友对弈」开局，或点「单人 AI」先练手';
          }
        } else if (finished) {
          if (resignedBy) {
            var iWonResign = winner === selfColor;
            statusTitleEl.textContent = iWonResign ? '🎉 对方认输，你赢啦！' : '🏳️ 你已认输';
            statusSubEl.textContent = '点击「换先再来」立即开启下一局！';
          } else if (winner) {
            var iWon = winner === selfColor;
            statusTitleEl.textContent = iWon
              ? '🏆 五子连珠，你赢啦！'
              : '😿 ' + peerNick + ' 获胜';
            statusSubEl.textContent = '共 ' + moves.length + ' 手 · 下一局自动互换黑白先手';
          } else {
            statusTitleEl.textContent = '🤝 满盘和棋！';
            statusSubEl.textContent = '旗鼓相当，再来一局分高下~';
          }
        } else if (isMyTurn) {
          var last1 = moves.length > 0 ? moves[moves.length - 1] : null;
          statusTitleEl.textContent = '轮到你落子（' + (selfColor === BLACK ? '黑棋' : '白棋') + '）';
          statusSubEl.textContent = last1
            ? '对方刚下 ' + formatCoord(last1.r, last1.c) + '，点击棋盘落子'
            : '黑棋先手，点击天元或任意交点开局';
        } else {
          var last2 = moves.length > 0 ? moves[moves.length - 1] : null;
          statusTitleEl.textContent = '等待 ' + peerNick + ' 落子…';
          statusSubEl.textContent = last2
            ? '你刚落子 ' +
              formatCoord(last2.r, last2.c) +
              (isLiveMode() ? '，实时同步中' : '，猫咪思考中')
            : '等待执黑方落第一子';
        }
      }

      if (moveInfoEl) {
        var lastMoveInfo = moves.length > 0 ? moves[moves.length - 1] : null;
        moveInfoEl.textContent = lastMoveInfo
          ? '第 ' + moves.length + ' 手 · ' + formatCoord(lastMoveInfo.r, lastMoveInfo.c)
          : '第 0 手 · 未开局';
      }

      if (btnUndoEl) {
        var canUndo = !waitingPeerNow && !finished && moves.length > 0 && !pendingUndoOut && !pendingUndoIn;
        btnUndoEl.disabled = !canUndo;
        btnUndoEl.textContent = pendingUndoOut ? '等对方同意…' : '↩️ 悔棋';
      }
      if (btnResignEl) {
        btnResignEl.disabled = waitingPeerNow || finished || moves.length === 0;
      }
      if (btnRematchEl) {
        btnRematchEl.disabled = waitingPeerNow || (!finished && moves.length === 0);
        btnRematchEl.textContent = pendingRematchOut ? '等待对方接受…' : '🔄 换先再来一局';
      }
      if (chkRenjuEl) {
        chkRenjuEl.checked = renju;
        chkRenjuEl.disabled = waitingPeerNow || moves.length > 0;
      }
      if (btnCoordsEl) btnCoordsEl.classList.toggle('active', showCoords);
      if (btnNumsEl) btnNumsEl.classList.toggle('active', showNums);

      renderConsentBar();
      drawBoard();
    }

    // =========================================================================
    // 5. CANVAS BOARD RENDERER
    // =========================================================================

    function getMetrics() {
      if (!canvas) return { dpr: 1, size: 320, pad: 22, step: 20 };
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      var cssSize = Math.max(190, Math.round(rect.width || 320));
      var px = Math.round(cssSize * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      var pad = showCoords ? cssSize * 0.072 : cssSize * 0.05;
      var step = (cssSize - pad * 2) / (BOARD_SIZE - 1);
      return { dpr: dpr, size: cssSize, pad: pad, step: step };
    }

    function drawBoard() {
      if (!canvas || !ctx2d) return;
      var m = getMetrics();
      var dpr = m.dpr;
      var size = m.size;
      var pad = m.pad;
      var step = m.step;
      var g = ctx2d;
      var board = buildBoardFromMoves(moves);

      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Warm Kaya wood surface
      var wood = g.createLinearGradient(0, 0, size, size);
      wood.addColorStop(0, '#f3d7a3');
      wood.addColorStop(0.5, '#e8c17e');
      wood.addColorStop(1, '#d6a45d');
      g.fillStyle = wood;
      g.fillRect(0, 0, size, size);

      // Subtle wood grain
      g.strokeStyle = 'rgba(130, 82, 26, 0.05)';
      g.lineWidth = 1;
      for (var y = 7; y < size; y += 10) {
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(size * 0.35, y + 1.8, size * 0.65, y - 1.8, size, y);
        g.stroke();
      }

      // Grid lines
      g.strokeStyle = 'rgba(84, 52, 18, 0.72)';
      g.lineWidth = 0.95;
      for (var i = 0; i < BOARD_SIZE; i++) {
        var p = pad + i * step;
        g.beginPath();
        g.moveTo(pad, p);
        g.lineTo(size - pad, p);
        g.stroke();
        g.beginPath();
        g.moveTo(p, pad);
        g.lineTo(p, size - pad);
        g.stroke();
      }
      g.strokeStyle = 'rgba(84, 52, 18, 0.86)';
      g.lineWidth = 1.4;
      g.strokeRect(pad, pad, step * (BOARD_SIZE - 1), step * (BOARD_SIZE - 1));

      // Coordinates
      if (showCoords) {
        g.fillStyle = 'rgba(84, 52, 18, 0.76)';
        g.font = '600 ' + Math.max(8, Math.round(step * 0.36)) + 'px Consolas, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (var ci = 0; ci < BOARD_SIZE; ci++) {
          g.fillText(COL_LETTERS[ci], pad + ci * step, pad * 0.45);
          g.fillText(String(BOARD_SIZE - ci), pad * 0.45, pad + ci * step);
        }
      }

      // Star points
      g.fillStyle = '#543412';
      for (var si = 0; si < STAR_POINTS.length; si++) {
        var sr = STAR_POINTS[si][0];
        var sc = STAR_POINTS[si][1];
        g.beginPath();
        g.arc(pad + sc * step, pad + sr * step, Math.max(2.2, step * 0.11), 0, Math.PI * 2);
        g.fill();
      }

      // Win line highlight
      if (winLine && winLine.length >= 2) {
        var first = winLine[0];
        var lastCell = winLine[winLine.length - 1];
        g.save();
        g.strokeStyle = 'rgba(245, 158, 11, 0.82)';
        g.lineWidth = step * 0.4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(pad + first.c * step, pad + first.r * step);
        g.lineTo(pad + lastCell.c * step, pad + lastCell.r * step);
        g.stroke();
        g.restore();
      }

      // Stones
      var stoneR = step * 0.44;
      var nowMs = performance.now();
      var activePawHoldingLast =
        pawAnim && nowMs - pawAnim.start < PAW_REACH_MS;
      var lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
      for (var idx = 0; idx < moves.length; idx++) {
        var mv = moves[idx];
        var isLast = lastMove === mv;
        if (
          activePawHoldingLast &&
          isLast &&
          pawAnim &&
          mv.r === pawAnim.r &&
          mv.c === pawAnim.c
        ) {
          // Stone is currently being carried in mid-air by the extending cat paw!
          continue;
        }
        var cx = pad + mv.c * step;
        var cy = pad + mv.r * step;
        drawStoneAt(g, cx, cy, stoneR, mv.color, false);

        if (showNums) {
          g.fillStyle = isLast
            ? '#fbbf24'
            : mv.color === BLACK
              ? 'rgba(255,255,255,0.84)'
              : 'rgba(42,31,20,0.8)';
          var num = idx + 1;
          g.font =
            (isLast ? '800 ' : '600 ') +
            Math.max(8, Math.round(stoneR * (num >= 100 ? 0.74 : 0.9))) +
            'px Consolas, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(String(num), cx, cy + 0.5);
        } else if (isLast) {
          g.beginPath();
          g.arc(cx, cy, stoneR * 0.28, 0, Math.PI * 2);
          g.fillStyle = '#ef4444';
          g.fill();
        }
        if (isLast) {
          g.beginPath();
          g.arc(cx, cy, stoneR + 2, 0, Math.PI * 2);
          g.strokeStyle = '#ef4444';
          g.lineWidth = 1.8;
          g.stroke();
        }
      }

      // Live peer hover aim ring (90ms real-time multiplayer presence)
      if (peerHover && !finished && board[peerHover.r][peerHover.c] === EMPTY) {
        var px = pad + peerHover.c * step;
        var py = pad + peerHover.r * step;
        g.save();
        g.setLineDash([3, 3]);
        g.beginPath();
        g.arc(px, py, stoneR * 0.92, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(217, 119, 6, 0.8)';
        g.lineWidth = 1.8;
        g.stroke();
        g.restore();
      }

      // Local hover ghost stone (when it's my turn)
      var selfColor = getSelfColor();
      if (
        localHover &&
        !isWaitingPeer() &&
        !finished &&
        getCurrentTurn() === selfColor &&
        board[localHover.r][localHover.c] === EMPTY
      ) {
        var hx = pad + localHover.c * step;
        var hy = pad + localHover.r * step;
        var forb =
          renju && selfColor === BLACK
            ? checkRenjuForbidden(board, localHover.r, localHover.c)
            : null;
        if (forb) {
          g.strokeStyle = '#dc2626';
          g.lineWidth = 2.2;
          var off = stoneR * 0.5;
          g.beginPath();
          g.moveTo(hx - off, hy - off);
          g.lineTo(hx + off, hy + off);
          g.moveTo(hx + off, hy - off);
          g.lineTo(hx - off, hy + off);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(hx, hy, stoneR, 0, Math.PI * 2);
          g.fillStyle = selfColor === BLACK ? 'rgba(18,18,22,0.38)' : 'rgba(255,255,255,0.65)';
          g.fill();
          g.strokeStyle =
            selfColor === BLACK ? 'rgba(0,0,0,0.45)' : 'rgba(120,104,84,0.6)';
          g.lineWidth = 1;
          g.stroke();
        }
      }

      // Placement pulse ripple (extending cat paw renders on full-window #dg-paw-overlay!)
      var needsNextFrame = false;
      if (pulseAnim) {
        var elapsed = nowMs - pulseAnim.start;
        if (elapsed >= 0 && elapsed < 520) {
          var t = elapsed / 520;
          g.beginPath();
          g.arc(
            pad + pulseAnim.c * step,
            pad + pulseAnim.r * step,
            stoneR + t * step * 0.7,
            0,
            Math.PI * 2,
          );
          g.strokeStyle = 'rgba(239, 68, 68, ' + ((1 - t) * 0.72).toFixed(3) + ')';
          g.lineWidth = 2 * (1 - t * 0.5);
          g.stroke();
          needsNextFrame = true;
        } else if (elapsed < 0) {
          needsNextFrame = true;
        } else {
          pulseAnim = null;
        }
      }

      if (needsNextFrame || pawAnim) {
        scheduleAnimFrame();
      }

      g.restore();
    }

    function pointerToCell(ev) {
      if (!canvas) return null;
      var rect = canvas.getBoundingClientRect();
      var m = getMetrics();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;
      var c = Math.round((x - m.pad) / m.step);
      var r = Math.round((y - m.pad) / m.step);
      if (!inBounds(r, c)) return null;
      if (Math.hypot(x - (m.pad + c * m.step), y - (m.pad + r * m.step)) > m.step * 0.52) {
        return null;
      }
      return { r: r, c: c };
    }

    // =========================================================================
    // 6. MOVE APPLICATION & REAL-TIME SYNC HANDLERS
    // =========================================================================

    function notifyGameResult(outcome) {
      if (cfg && typeof cfg.onGameResult === 'function') {
        cfg.onGameResult(outcome);
      }
    }

    function applyMove(r, c, color, fromRemote) {
      if (finished || !inBounds(r, c)) return false;
      if (getCurrentTurn() !== color) return false;
      var board = buildBoardFromMoves(moves);
      if (board[r][c] !== EMPTY) return false;

      if (renju && color === BLACK) {
        var forb = checkRenjuForbidden(board, r, c);
        if (forb) {
          if (!fromRemote) {
            showAvatarBubble('self', '⛔ ' + forb + '，请换个落点！', 2400);
            if (audio) audio.playNotice();
          }
          return false;
        }
      }

      moves.push({ r: r, c: c, color: color });
      board[r][c] = color;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      if (fromRemote) peerHover = null;

      var isSelfMove = color === getSelfColor();
      var moveNow = performance.now();
      pawAnim = {
        r: r,
        c: c,
        color: color,
        isSelf: isSelfMove,
        start: moveNow,
      };
      // Trigger placement ripple right as the paw taps the stone onto the wood board!
      pulseAnim = { r: r, c: c, start: moveNow + PAW_REACH_MS };
      if (audio) audio.playStone(color === BLACK);
      var win = checkWinAt(board, r, c, renju);
      if (win) {
        finished = true;
        winner = win.winner;
        winLine = win.line;
        if (isSelfMove) {
          selfScore += 1;
          setMood('self', 'happy', 6000);
          setMood('peer', 'surprised', 6000);
          showAvatarBubble('self', '🏆 五子连珠！承让啦喵~', 3600);
          notifyGameResult('win');
        } else {
          peerScore += 1;
          setMood('peer', 'happy', 6000);
          setMood('self', 'surprised', 6000);
          showAvatarBubble('peer', '🏆 耶！五连拿下这局！', 3600);
          notifyGameResult('loss');
        }
        if (audio) audio.playWin();
      } else if (moves.length >= BOARD_SIZE * BOARD_SIZE) {
        finished = true;
        winner = 0;
        showAvatarBubble('self', '🤝 满盘和棋！', 3200);
        notifyGameResult('draw');
      } else {
        var threat = detectThreat(board, r, c, color);
        if (threat === 'open_four' || threat === 'four_three' || threat === 'double_four') {
          setMood(isSelfMove ? 'self' : 'peer', 'happy', 2600);
          setMood(isSelfMove ? 'peer' : 'self', 'surprised', 2600);
          showAvatarBubble(isSelfMove ? 'self' : 'peer', '⚡ 杀招已出，小心接招！', 2400);
        }
      }

      renderUi();
      drawPawOverlay();
      scheduleAnimFrame();

      if (!fromRemote) {
        sendRelay({
          t: 'v_gomoku_move',
          round: roundSeq,
          seq: moves.length - 1,
          r: r,
          c: c,
          color: color,
        });
        if (!isLiveMode() && !finished) {
          scheduleDemoAiReply();
        }
      }
      return true;
    }

    function scheduleDemoAiReply() {
      if (aiTimer !== null) window.clearTimeout(aiTimer);
      setMood('peer', 'think', 1500);
      aiTimer = window.setTimeout(function () {
        aiTimer = null;
        if (!mounted || finished || isLiveMode()) return;
        var aiColor = getPeerColor();
        if (getCurrentTurn() !== aiColor) return;
        var board = buildBoardFromMoves(moves);
        var mv = chooseDemoAiMove(board, aiColor, renju);
        if (mv) applyMove(mv.r, mv.c, aiColor, true);
      }, 360);
    }

    function resetForRound(nextRound, nextRenju) {
      if (aiTimer !== null) {
        window.clearTimeout(aiTimer);
        aiTimer = null;
      }
      roundSeq = nextRound;
      renju = nextRenju;
      moves = [];
      finished = false;
      winner = 0;
      resignedBy = 0;
      winLine = null;
      peerHover = null;
      pulseAnim = null;
      pawAnim = null;
      setAvatarReaching(null);
      clearPawOverlay();
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      selfMood = 'normal';
      peerMood = 'normal';
      renderAvatars();
      renderUi();

      if (!isLiveMode() && getCurrentTurn() === getPeerColor()) {
        scheduleDemoAiReply();
      }
    }

    function performUndo(fromRemote) {
      if (moves.length === 0 || finished) return;
      if (!isLiveMode()) {
        // Solo AI mode: pop peer reply + self move so it returns to player's turn
        var popped = moves.pop();
        if (popped && popped.color !== getSelfColor() && moves.length > 0) {
          moves.pop();
        }
      } else {
        moves.pop();
      }
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      peerHover = null;
      pulseAnim = null;
      pawAnim = null;
      setAvatarReaching(null);
      clearPawOverlay();
      showAvatarBubble(fromRemote ? 'peer' : 'self', '↩️ 已悔棋一步~', 2200);
      if (audio) audio.playNotice();
      renderUi();
    }

    function sendHoverThrottled(cell) {
      if (!isLiveMode() || finished) return;
      if (cell === null) {
        if (lastHoverSentKey !== '') {
          lastHoverSentKey = '';
          sendRelay({ t: 'v_gomoku_hover', round: roundSeq, off: 1 });
        }
        return;
      }
      var key = cell.r + ',' + cell.c;
      var now = performance.now();
      if (key === lastHoverSentKey || now - lastHoverSentAt < 90) return;
      lastHoverSentKey = key;
      lastHoverSentAt = now;
      sendRelay({ t: 'v_gomoku_hover', round: roundSeq, r: cell.r, c: cell.c });
    }

    function buildCompactStateSyncPayload() {
      // Compact integer encoding (r * 15 + c, 0..224): <= 910 bytes even for full 225-stone board!
      // Strictly numeric + ASCII tokens so stranger-room guard never rejects state sync.
      var compact = [];
      for (var i = 0; i < moves.length; i++) {
        compact.push(moves[i].r * BOARD_SIZE + moves[i].c);
      }
      return {
        t: 'v_gomoku_state_sync',
        round: roundSeq,
        renju: renju,
        m: compact,
        resignedBy: resignedBy,
        hostScore: isHostRole() ? selfScore : peerScore,
        guestScore: isHostRole() ? peerScore : selfScore,
      };
    }

    function handleRemoteRelay(msg) {
      if (!mounted || !msg || typeof msg !== 'object') return;
      var t = String(msg.t || '');

      if (t === 'v_gomoku_exit') {
        detachLive('🚪 好友已结束本次双猫五子棋~');
        if (cfg && typeof cfg.onPeerExited === 'function') {
          cfg.onPeerExited();
        }
        return;
      }

      if (t === 'v_gomoku_hover') {
        var hRound = Number(msg.round != null ? msg.round : roundSeq);
        if (hRound !== roundSeq) return;
        if (msg.off) {
          peerHover = null;
        } else {
          var hr = Number(msg.r);
          var hc = Number(msg.c);
          peerHover = inBounds(hr, hc) ? { r: hr, c: hc } : null;
        }
        drawBoard();
        return;
      }

      if (t === 'v_gomoku_move') {
        var mRound = Number(msg.round != null ? msg.round : 1);
        var seq = Number(msg.seq != null ? msg.seq : -1);
        var mr = Number(msg.r);
        var mc = Number(msg.c);
        var color = Number(msg.color) === WHITE ? WHITE : BLACK;

        if (mRound > roundSeq) {
          sendRelay({ t: 'v_gomoku_state_req' });
          return;
        }
        if (mRound !== roundSeq) return;
        if (seq !== moves.length) {
          sendRelay({ t: 'v_gomoku_state_req' });
          return;
        }
        applyMove(mr, mc, color, true);
        return;
      }

      if (t === 'v_gomoku_rule') {
        var rRound = Number(msg.round != null ? msg.round : roundSeq);
        if (rRound === roundSeq && moves.length === 0) {
          renju = Boolean(msg.renju);
          showAvatarBubble(
            'peer',
            renju ? '⚖️ 切换为黑方禁手规则' : '🎲 切换为自由无禁手规则',
            2200,
          );
          renderUi();
        }
        return;
      }

      if (t === 'v_gomoku_undo_req') {
        var uRound = Number(msg.round != null ? msg.round : roundSeq);
        if (uRound !== roundSeq || finished || moves.length === 0) return;
        var reqSeq = Number(msg.seq != null ? msg.seq : moves.length);
        if (reqSeq !== moves.length) {
          sendRelay({ t: 'v_gomoku_state_req' });
          return;
        }
        if (pendingUndoOut) {
          // Simultaneous undo click -> resolve immediately without deadlock or double-pop
          sendRelay({ t: 'v_gomoku_undo_res', round: roundSeq, accepted: true, seq: moves.length });
          performUndo(true);
          return;
        }
        pendingUndoIn = true;
        pendingUndoSeq = moves.length;
        if (audio) audio.playNotice();
        renderUi();
        return;
      }

      if (t === 'v_gomoku_undo_res') {
        var urRound = Number(msg.round != null ? msg.round : roundSeq);
        if (urRound !== roundSeq) return;
        var wasPending = pendingUndoOut;
        pendingUndoOut = false;
        if (msg.accepted) {
          var ackSeq = typeof msg.seq === 'number' ? msg.seq : moves.length;
          if (!wasPending || ackSeq !== moves.length) return;
          performUndo(false);
        } else if (wasPending) {
          showAvatarBubble('peer', '😼 落子无悔，继续下吧~', 2400);
          renderUi();
        }
        return;
      }

      if (t === 'v_gomoku_resign') {
        var gRound = Number(msg.round != null ? msg.round : roundSeq);
        if (gRound !== roundSeq || finished) return;
        var by = Number(msg.byColor) === WHITE ? WHITE : BLACK;
        resignedBy = by;
        finished = true;
        winner = oppOf(by);
        if (winner === getSelfColor()) {
          selfScore += 1;
          notifyGameResult('win');
        } else {
          peerScore += 1;
          notifyGameResult('loss');
        }
        setMood('self', winner === getSelfColor() ? 'happy' : 'normal', 4000);
        showAvatarBubble('peer', '🏳️ 这盘认输啦，下局再战！', 3200);
        if (audio) audio.playWin();
        renderUi();
        return;
      }

      if (t === 'v_gomoku_rematch_req') {
        var nextRound = Number(msg.nextRound != null ? msg.nextRound : roundSeq + 1);
        var nextRenju = typeof msg.renju === 'boolean' ? msg.renju : renju;
        if (nextRound <= roundSeq) {
          // Already on this round; acknowledge without re-advancing
          sendRelay({
            t: 'v_gomoku_rematch_res',
            accepted: true,
            nextRound: roundSeq,
            renju: renju,
          });
          return;
        }
        if (pendingRematchOut) {
          // Simultaneous rematch click -> accept immediately without deadlock!
          var targetRound = Math.max(roundSeq + 1, nextRound);
          sendRelay({
            t: 'v_gomoku_rematch_res',
            accepted: true,
            nextRound: targetRound,
            renju: nextRenju,
          });
          resetForRound(targetRound, nextRenju);
          showAvatarBubble('peer', '🔥 默契再来一局，已互换先手！', 2600);
          return;
        }
        pendingRematchIn = true;
        if (audio) audio.playNotice();
        renderUi();
        return;
      }

      if (t === 'v_gomoku_rematch_res') {
        var wasWaitingRematch = pendingRematchOut;
        pendingRematchOut = false;
        if (msg.accepted) {
          var targetR = Number(msg.nextRound != null ? msg.nextRound : roundSeq + 1);
          if (targetR <= roundSeq) {
            renderUi();
            return;
          }
          var nextRj = typeof msg.renju === 'boolean' ? msg.renju : renju;
          resetForRound(targetR, nextRj);
          showAvatarBubble('peer', '🔄 新一局开始，已互换黑白！', 2600);
        } else if (wasWaitingRematch) {
          showAvatarBubble('peer', '稍等一下再开下一局喵~', 2200);
          renderUi();
        }
        return;
      }

      if (t === 'v_gomoku_emote') {
        // Stranger-safe local lookup by short ASCII id only
        var emoteId = typeof msg.id === 'string' ? msg.id : 'hi';
        var em = EMOTE_BY_ID[emoteId] || QUICK_EMOTES[0];
        setMood('peer', em.mood, 2600);
        showAvatarBubble('peer', em.text, 2800);
        if (audio) audio.playNotice();
        return;
      }

      if (t === 'v_gomoku_state_req') {
        sendRelay(buildCompactStateSyncPayload());
        return;
      }

      if (t === 'v_gomoku_state_sync') {
        var rSeq = Math.max(1, Number(msg.round != null ? msg.round : 1));
        var parsedMoves = [];
        if (Array.isArray(msg.m)) {
          for (var mi = 0; mi < msg.m.length; mi++) {
            var code = Number(msg.m[mi]);
            if (!Number.isInteger(code) || code < 0 || code >= BOARD_SIZE * BOARD_SIZE) continue;
            parsedMoves.push({
              r: Math.floor(code / BOARD_SIZE),
              c: code % BOARD_SIZE,
              color: parsedMoves.length % 2 === 0 ? BLACK : WHITE,
            });
          }
        } else if (Array.isArray(msg.moves)) {
          for (var mj = 0; mj < msg.moves.length; mj++) {
            var item = msg.moves[mj];
            if (!item || typeof item !== 'object') continue;
            var pr = Number(item.r);
            var pc = Number(item.c);
            if (!inBounds(pr, pc)) continue;
            parsedMoves.push({
              r: pr,
              c: pc,
              color: parsedMoves.length % 2 === 0 ? BLACK : WHITE,
            });
          }
        }
        var incomingResign =
          Number(msg.resignedBy) === BLACK
            ? BLACK
            : Number(msg.resignedBy) === WHITE
              ? WHITE
              : 0;
        var shouldAdopt =
          rSeq > roundSeq ||
          (rSeq === roundSeq && parsedMoves.length > moves.length) ||
          (rSeq === roundSeq && parsedMoves.length === moves.length && !finished && incomingResign !== 0);

        if (shouldAdopt) {
          roundSeq = rSeq;
          renju = Boolean(msg.renju);
          moves = parsedMoves;
          resignedBy = incomingResign;
          var bSync = buildBoardFromMoves(moves);
          var lastM = moves.length > 0 ? moves[moves.length - 1] : null;
          var winSync = lastM ? checkWinAt(bSync, lastM.r, lastM.c, renju) : null;
          if (resignedBy) {
            finished = true;
            winner = oppOf(resignedBy);
            winLine = null;
          } else if (winSync) {
            finished = true;
            winner = winSync.winner;
            winLine = winSync.line;
          } else {
            finished = moves.length >= BOARD_SIZE * BOARD_SIZE;
            winner = 0;
            winLine = null;
          }
          var hScore = Number(msg.hostScore);
          var gScore = Number(msg.guestScore);
          if (Number.isFinite(hScore) && Number.isFinite(gScore)) {
            selfScore = isHostRole() ? hScore : gScore;
            peerScore = isHostRole() ? gScore : hScore;
          }
          pendingUndoIn = false;
          pendingUndoOut = false;
          pendingRematchIn = false;
          pendingRematchOut = false;
          renderUi();
        }
      }
    }

    // =========================================================================
    // 7. MOUNT / UNMOUNT / LIVE BRIDGE HELPERS
    // =========================================================================

    function mount(container, mountCfg) {
      unmount();
      mounted = true;
      cfg = mountCfg || {};

      audio = createGomokuAudio(
        function () {
          return Boolean(cfg && cfg.isSoundMuted && cfg.isSoundMuted());
        },
        function () {
          return cfg && cfg.getSoundVolume ? cfg.getSoundVolume() : 0.8;
        },
      );

      rootEl = document.createElement('div');
      rootEl.className = 'dg-root';
      rootEl.innerHTML =
        '<div class="dg-players">' +
        '  <div class="dg-player self" id="dg-self-card">' +
        '    <div class="dg-avatar" id="dg-self-avatar"></div>' +
        '    <div class="dg-pinfo">' +
        '      <div class="dg-pname" id="dg-self-name">小黑猫</div>' +
        '      <div class="dg-prole" id="dg-self-role"></div>' +
        '    </div>' +
        '    <div class="dg-bubble" id="dg-self-bubble"></div>' +
        '  </div>' +
        '  <div class="dg-score-mid">' +
        '    <div class="dg-score-num" id="dg-score-num">0 : 0</div>' +
        '    <div class="dg-round-sub" id="dg-round-sub">第 1 局</div>' +
        '  </div>' +
        '  <div class="dg-player peer" id="dg-peer-card">' +
        '    <div class="dg-avatar" id="dg-peer-avatar"></div>' +
        '    <div class="dg-pinfo">' +
        '      <div class="dg-pname" id="dg-peer-name">橘猫 AI 陪练</div>' +
        '      <div class="dg-prole" id="dg-peer-role"></div>' +
        '    </div>' +
        '    <div class="dg-bubble" id="dg-peer-bubble"></div>' +
        '  </div>' +
        '</div>' +
        '<div class="dg-main-area" id="dg-main-area">' +
        '  <div class="dg-board-wrap" id="dg-board-wrap">' +
        '    <canvas class="dg-canvas" id="dg-canvas" width="340" height="340" aria-label="双猫五子棋棋盘"></canvas>' +
        '  </div>' +
        '  <div class="dg-side" id="dg-side">' +
        '    <div class="dg-status-box">' +
        '      <div class="dg-status-title" id="dg-status-title">准备开局…</div>' +
        '      <div class="dg-status-sub" id="dg-status-sub">点击棋盘落子</div>' +
        '    </div>' +
        '    <div class="dg-emotes" id="dg-emotes"></div>' +
        '    <div class="dg-view-row">' +
        '      <button type="button" class="dg-mini-btn active" id="dg-btn-coords" title="切换坐标显示">坐标</button>' +
        '      <button type="button" class="dg-mini-btn active" id="dg-btn-nums" title="切换手数编号">手数</button>' +
        '    </div>' +
        '    <div class="dg-actions">' +
        '      <div class="dg-act-row">' +
        '        <button type="button" class="dg-btn" id="dg-btn-undo">↩️ 悔棋</button>' +
        '        <button type="button" class="dg-btn danger" id="dg-btn-resign">🏳️ 认输</button>' +
        '      </div>' +
        '      <button type="button" class="dg-btn primary" id="dg-btn-rematch">🔄 换先再来一局</button>' +
        '    </div>' +
        '  </div>' +
        '</div>' +
        '<div class="dg-footer">' +
        '  <label class="dg-chk">' +
        '    <input type="checkbox" id="dg-chk-renju" />' +
        '    <span>黑方禁手（三三/四四/长连）</span>' +
        '  </label>' +
        '  <span id="dg-move-info">第 0 手 · 未开局</span>' +
        '</div>' +
        '<div class="dg-consent hidden" id="dg-consent">' +
        '  <span id="dg-consent-text"></span>' +
        '  <div class="dg-consent-btns">' +
        '    <button type="button" class="dg-cbtn ok" id="dg-consent-ok">同意</button>' +
        '    <button type="button" class="dg-cbtn" id="dg-consent-no">拒绝</button>' +
        '  </div>' +
        '</div>';

      container.appendChild(rootEl);

      function q(id) {
        return rootEl ? rootEl.querySelector('#' + id) : null;
      }
      mainAreaEl = q('dg-main-area');
      boardWrapEl = q('dg-board-wrap');
      sideEl = q('dg-side');
      canvas = q('dg-canvas');
      ctx2d = canvas ? canvas.getContext('2d') : null;
      pawOverlayCanvas = document.getElementById('dg-paw-overlay');
      pawOverlayCtx = pawOverlayCanvas ? pawOverlayCanvas.getContext('2d') : null;
      syncPawOverlaySize();
      clearPawOverlay();
      selfCardEl = q('dg-self-card');
      peerCardEl = q('dg-peer-card');
      selfAvatarEl = q('dg-self-avatar');
      peerAvatarEl = q('dg-peer-avatar');
      selfNameEl = q('dg-self-name');
      peerNameEl = q('dg-peer-name');
      selfRoleEl = q('dg-self-role');
      peerRoleEl = q('dg-peer-role');
      selfBubbleEl = q('dg-self-bubble');
      peerBubbleEl = q('dg-peer-bubble');
      scoreNumEl = q('dg-score-num');
      roundSubEl = q('dg-round-sub');
      statusTitleEl = q('dg-status-title');
      statusSubEl = q('dg-status-sub');
      btnUndoEl = q('dg-btn-undo');
      btnResignEl = q('dg-btn-resign');
      btnRematchEl = q('dg-btn-rematch');
      btnCoordsEl = q('dg-btn-coords');
      btnNumsEl = q('dg-btn-nums');
      chkRenjuEl = q('dg-chk-renju');
      moveInfoEl = q('dg-move-info');
      consentEl = q('dg-consent');
      consentTextEl = q('dg-consent-text');
      consentOkEl = q('dg-consent-ok');
      consentNoEl = q('dg-consent-no');

      if (btnCoordsEl) {
        btnCoordsEl.addEventListener('click', function () {
          showCoords = !showCoords;
          renderUi();
        });
      }
      if (btnNumsEl) {
        btnNumsEl.addEventListener('click', function () {
          showNums = !showNums;
          renderUi();
        });
      }

      // Quick emote buttons (strictly short ASCII token over the wire!)
      var emotesWrap = q('dg-emotes');
      if (emotesWrap) {
        for (var i = 0; i < QUICK_EMOTES.length; i++) {
          (function (em) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'dg-emote-btn';
            b.textContent = em.label;
            b.addEventListener('click', function () {
              setMood('self', em.mood, 2400);
              showAvatarBubble('self', em.text, 2600);
              sendRelay({ t: 'v_gomoku_emote', id: em.id });
            });
            emotesWrap.appendChild(b);
          })(QUICK_EMOTES[i]);
        }
      }

      // Board interactions
      if (canvas) {
        canvas.addEventListener('mousemove', function (ev) {
          var cell = pointerToCell(ev);
          var changed =
            (!localHover && cell) ||
            (localHover && !cell) ||
            (localHover && cell && (localHover.r !== cell.r || localHover.c !== cell.c));
          if (changed) {
            localHover = cell;
            drawBoard();
            if (!finished && getCurrentTurn() === getSelfColor()) {
              sendHoverThrottled(cell);
            }
          }
        });
        canvas.addEventListener('mouseleave', function () {
          if (localHover) {
            localHover = null;
            drawBoard();
            sendHoverThrottled(null);
          }
        });
        canvas.addEventListener('click', function (ev) {
          var cell = pointerToCell(ev);
          if (!cell || finished) return;
          if (isWaitingPeer()) {
            showAvatarBubble(
              'self',
              cfg && cfg.waitingInvited
                ? '⏳ 正在等对方接受邀请，想先练手可点右上角「🤖 单人 AI」'
                : '🎮 点右上角「邀请好友对弈」开始联机，或点「🤖 单人 AI」先练手',
              2600,
            );
            return;
          }
          if (getCurrentTurn() !== getSelfColor()) {
            showAvatarBubble('self', '还没轮到你落子喵~', 1800);
            return;
          }
          sendHoverThrottled(null);
          applyMove(cell.r, cell.c, getSelfColor(), false);
        });
      }

      // Undo / Resign / Rematch / Renju
      if (btnUndoEl) {
        btnUndoEl.addEventListener('click', function () {
          if (finished || moves.length === 0 || pendingUndoOut || pendingUndoIn) return;
          if (!isLiveMode()) {
            performUndo(false);
            return;
          }
          pendingUndoOut = true;
          sendRelay({ t: 'v_gomoku_undo_req', round: roundSeq, seq: moves.length });
          showAvatarBubble('self', '↩️ 向对方申请悔棋中…', 2200);
          renderUi();
        });
      }

      if (btnResignEl) {
        btnResignEl.addEventListener('click', function () {
          if (finished || moves.length === 0) return;
          resignedBy = getSelfColor();
          finished = true;
          winner = getPeerColor();
          peerScore += 1;
          notifyGameResult('loss');
          sendRelay({ t: 'v_gomoku_resign', round: roundSeq, byColor: resignedBy });
          showAvatarBubble('self', '🏳️ 这局认输，换先再来！', 2800);
          renderUi();
        });
      }

      if (btnRematchEl) {
        btnRematchEl.addEventListener('click', function () {
          if (!finished && moves.length === 0) return;
          if (!isLiveMode()) {
            resetForRound(roundSeq + 1, renju);
            showAvatarBubble('self', '🔄 换先开始新一局！', 2200);
            return;
          }
          if (pendingRematchIn) {
            pendingRematchIn = false;
            sendRelay({
              t: 'v_gomoku_rematch_res',
              accepted: true,
              nextRound: roundSeq + 1,
              renju: renju,
            });
            resetForRound(roundSeq + 1, renju);
            return;
          }
          if (pendingRematchOut) return;
          pendingRematchOut = true;
          sendRelay({ t: 'v_gomoku_rematch_req', nextRound: roundSeq + 1, renju: renju });
          showAvatarBubble('self', '🔄 邀请对方换先再来一局~', 2400);
          renderUi();
        });
      }

      if (chkRenjuEl) {
        chkRenjuEl.addEventListener('change', function () {
          if (moves.length > 0) return;
          renju = Boolean(chkRenjuEl && chkRenjuEl.checked);
          sendRelay({ t: 'v_gomoku_rule', round: roundSeq, renju: renju });
          renderUi();
        });
      }

      if (consentOkEl) {
        consentOkEl.addEventListener('click', function () {
          if (pendingUndoIn) {
            pendingUndoIn = false;
            var undoSeq = pendingUndoSeq > 0 ? pendingUndoSeq : moves.length;
            pendingUndoSeq = -1;
            sendRelay({ t: 'v_gomoku_undo_res', round: roundSeq, accepted: true, seq: undoSeq });
            performUndo(true);
          } else if (pendingRematchIn) {
            pendingRematchIn = false;
            sendRelay({
              t: 'v_gomoku_rematch_res',
              accepted: true,
              nextRound: roundSeq + 1,
              renju: renju,
            });
            resetForRound(roundSeq + 1, renju);
          }
        });
      }

      if (consentNoEl) {
        consentNoEl.addEventListener('click', function () {
          if (pendingUndoIn) {
            pendingUndoIn = false;
            pendingUndoSeq = -1;
            sendRelay({ t: 'v_gomoku_undo_res', round: roundSeq, accepted: false });
            renderUi();
          } else if (pendingRematchIn) {
            pendingRematchIn = false;
            sendRelay({ t: 'v_gomoku_rematch_res', accepted: false });
            renderUi();
          }
        });
      }

      // Reset session state
      roundSeq = 1;
      renju = false;
      moves = [];
      finished = false;
      winner = 0;
      resignedBy = 0;
      winLine = null;
      localHover = null;
      peerHover = null;
      lastHoverSentAt = 0;
      lastHoverSentKey = '';
      pulseAnim = null;
      pawAnim = null;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      selfScore = 0;
      peerScore = 0;
      selfMood = 'normal';
      peerMood = 'normal';

      if (typeof ResizeObserver === 'function' && mainAreaEl) {
        resizeObserver = new ResizeObserver(function () {
          layoutBoardBox();
        });
        resizeObserver.observe(mainAreaEl);
      }

      renderAvatars();
      renderUi();
      layoutBoardBox();

      if (!isLiveMode() && !isWaitingPeer() && getCurrentTurn() === getPeerColor()) {
        scheduleDemoAiReply();
      }
    }

    function updateParticipants(patch) {
      if (!mounted || !cfg) return;
      if (patch.hostNick) cfg.hostNick = patch.hostNick;
      if (patch.hostBreed) cfg.hostBreed = patch.hostBreed;
      if (typeof patch.hostAvatarDataUrl === 'string') cfg.hostAvatarDataUrl = patch.hostAvatarDataUrl;
      if (typeof patch.hostPawDataUrl === 'string') cfg.hostPawDataUrl = patch.hostPawDataUrl;
      if (patch.peerNick) cfg.peerNick = patch.peerNick;
      if (patch.peerBreed) cfg.peerBreed = patch.peerBreed;
      if (typeof patch.peerAvatarDataUrl === 'string') cfg.peerAvatarDataUrl = patch.peerAvatarDataUrl;
      if (typeof patch.peerPawDataUrl === 'string') cfg.peerPawDataUrl = patch.peerPawDataUrl;
      if (typeof patch.waitingInvited === 'boolean') cfg.waitingInvited = patch.waitingInvited;
      renderAvatars();
      renderUi();
    }

    function detachLive(noticeText) {
      if (!mounted || !cfg) return;
      cfg.sendRelay = null;
      pendingUndoIn = false;
      pendingUndoOut = false;
      pendingUndoSeq = -1;
      pendingRematchIn = false;
      pendingRematchOut = false;
      peerHover = null;
      if (noticeText) {
        showAvatarBubble('peer', noticeText, 3600);
      }
      renderUi();
    }

    function notifyBubble(who, text, ms) {
      if (!mounted) return;
      showAvatarBubble(who, text, ms);
    }

    function playNoticeSound() {
      if (audio) audio.playNotice();
    }

    function unmount() {
      if (!mounted) return;
      mounted = false;
      if (animRafId !== null) {
        window.cancelAnimationFrame(animRafId);
        animRafId = null;
      }
      pulseAnim = null;
      pawAnim = null;
      setAvatarReaching(null);
      clearPawOverlay();
      if (aiTimer !== null) {
        window.clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (selfMoodTimer !== null) window.clearTimeout(selfMoodTimer);
      if (peerMoodTimer !== null) window.clearTimeout(peerMoodTimer);
      if (selfBubbleTimer !== null) window.clearTimeout(selfBubbleTimer);
      if (peerBubbleTimer !== null) window.clearTimeout(peerBubbleTimer);
      selfMoodTimer = null;
      peerMoodTimer = null;
      selfBubbleTimer = null;
      peerBubbleTimer = null;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (audio) {
        audio.dispose();
        audio = null;
      }
      if (rootEl && rootEl.parentNode) {
        rootEl.parentNode.removeChild(rootEl);
      }
      rootEl = null;
      mainAreaEl = null;
      boardWrapEl = null;
      sideEl = null;
      canvas = null;
      ctx2d = null;
      pawOverlayCanvas = null;
      pawOverlayCtx = null;
      selfAvatarEl = null;
      peerAvatarEl = null;
      cfg = null;
    }

    return {
      mount: mount,
      unmount: unmount,
      handleRemoteRelay: handleRemoteRelay,
      updateParticipants: updateParticipants,
      detachLive: detachLive,
      notifyBubble: notifyBubble,
      playNoticeSound: playNoticeSound,
      layoutBoardBox: layoutBoardBox,
    };
  }

  // ===========================================================================
  // 5. KUROCAT SKILLS API V3 BRIDGE & LIFECYCLE
  // ===========================================================================

  var SDK = typeof window.KuroSkill !== 'undefined' ? window.KuroSkill : null;
  var STATS_STORAGE_KEY = 'dual_gomoku_stats_v1';

  var mountEl = document.getElementById('dg-mount');
  var livePillEl = document.getElementById('dg-live-pill');
  var statsPillEl = document.getElementById('dg-stats-pill');
  var btnInviteEl = document.getElementById('dg-btn-invite');
  var btnSoloEl = document.getElementById('dg-btn-solo');
  var btnMuteEl = document.getElementById('dg-btn-mute');
  var inviteBannerEl = document.getElementById('dg-invite-banner');
  var inviteTextEl = document.getElementById('dg-invite-text');
  var inviteAcceptEl = document.getElementById('dg-invite-accept');
  var inviteDeclineEl = document.getElementById('dg-invite-decline');

  var mod = createDualGomokuModule();
  var hostNick = '小黑猫';
  var hostBreed = 'black';
  var hostAvatarDataUrl = '';
  var hostPawDataUrl = '';
  var currentRoom = null;
  var liveCoop = false;
  var waitingMode = false;
  var waitingInvite = false;
  var userChoseSolo = false;
  var soundMuted = false;
  var stats = { wins: 0, losses: 0, draws: 0, muted: false };

  function renderStatsPill() {
    if (statsPillEl) {
      statsPillEl.textContent = '胜 ' + stats.wins + ' · 负 ' + stats.losses;
    }
    if (btnMuteEl) {
      btnMuteEl.textContent = soundMuted ? '🔇' : '🔊';
      btnMuteEl.title = soundMuted ? '音效已静音（点击开启）' : '点击静音落子音效';
    }
  }

  function saveStats() {
    renderStatsPill();
    if (!SDK || !SDK.storage || typeof SDK.storage.set !== 'function') return;
    try {
      Promise.resolve(
        SDK.storage.set(STATS_STORAGE_KEY, {
          wins: stats.wins,
          losses: stats.losses,
          draws: stats.draws,
          muted: soundMuted,
        }),
      ).catch(function () {});
    } catch (_e) {
      // ignore storage errors
    }
  }

  function triggerWinReaction() {
    try {
      if (!SDK) return;
      if (SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('happy', { durationMs: 3200 })).catch(function () {});
      }
      if (SDK.pet && typeof SDK.pet.playSfx === 'function') {
        Promise.resolve(SDK.pet.playSfx('chime')).catch(function () {});
      }
      if (SDK.bubble && typeof SDK.bubble.show === 'function') {
        Promise.resolve(
          SDK.bubble.show({
            icon: '🏆',
            title: '🏆 五子棋获胜啦喵！',
            sub: liveCoop ? '双猫五子棋 · 联机五子连珠' : '双猫五子棋 · 战胜 AI 陪练',
            accent: 'amber',
            ttlMs: 4500,
          }),
        ).catch(function () {});
      }
    } catch (_e) {
      // ignore host bridge errors
    }
  }

  function triggerLossReaction() {
    try {
      if (SDK && SDK.pet && typeof SDK.pet.react === 'function') {
        Promise.resolve(SDK.pet.react('curious', { durationMs: 2200 })).catch(function () {});
      }
    } catch (_e) {
      // ignore
    }
  }

  function onGameResult(outcome) {
    if (outcome === 'win') {
      stats.wins += 1;
      saveStats();
      triggerWinReaction();
    } else if (outcome === 'loss') {
      stats.losses += 1;
      saveStats();
      triggerLossReaction();
    } else if (outcome === 'draw') {
      stats.draws += 1;
      saveStats();
    }
  }

  function sendVisitPayload(payload) {
    if (!liveCoop || !currentRoom || !SDK || !SDK.visit || typeof SDK.visit.send !== 'function') {
      return;
    }
    try {
      Promise.resolve(SDK.visit.send(payload)).catch(function (err) {
        if (payload && payload.t === 'v_gomoku_hover') return;
        mod.notifyBubble(
          'self',
          '⚠️ 同步受限：' + (err && err.message ? err.message : '发送失败'),
          2800,
        );
      });
    } catch (_e) {
      // ignore
    }
  }

  function syncBridgeUi() {
    var peerLabel = (currentRoom && currentRoom.peer && currentRoom.peer.nick) || '好友';
    if (livePillEl) {
      if (liveCoop && currentRoom) {
        livePillEl.textContent = '● 联机中 · ' + peerLabel;
        livePillEl.classList.remove('demo');
      } else if (waitingInvite && currentRoom) {
        livePillEl.textContent = '⏳ 等待 ' + peerLabel + ' 加入…';
        livePillEl.classList.add('demo');
      } else if (waitingMode && currentRoom) {
        livePillEl.textContent = '🟢 联机就绪 · ' + peerLabel;
        livePillEl.classList.remove('demo');
      } else {
        livePillEl.textContent = '🐾 单人 AI 陪练';
        livePillEl.classList.add('demo');
      }
    }

    if (btnInviteEl) {
      btnInviteEl.classList.toggle('hidden', liveCoop);
      btnInviteEl.disabled = !currentRoom;
      btnInviteEl.classList.toggle('waiting', waitingInvite);
      if (!currentRoom) {
        btnInviteEl.textContent = '🎮 邀请好友对弈';
        btnInviteEl.title = '请先进入串门房间再邀请好友对弈';
      } else if (waitingInvite) {
        btnInviteEl.textContent = '⏳ 取消邀请';
        btnInviteEl.title = '点击取消本次联机邀请';
      } else {
        btnInviteEl.textContent = '🎮 邀请好友对弈';
        btnInviteEl.title = '向当前串门好友发送实时五子棋邀请（对方未安装也能一键安全加入）';
      }
    }

    if (btnSoloEl) {
      btnSoloEl.classList.toggle('hidden', !(liveCoop || waitingMode));
    }

    renderStatsPill();
  }

  function mountSoloMode() {
    liveCoop = false;
    waitingMode = false;
    waitingInvite = false;
    if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
    var aiBreed = hostBreed === 'orange-tabby' ? 'ragdoll' : 'orange-tabby';
    var aiNick = aiBreed === 'ragdoll' ? '布偶 AI 陪练' : '橘猫 AI 陪练';
    mod.mount(mountEl, {
      role: 'host',
      hostNick: hostNick,
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      hostPawDataUrl: hostPawDataUrl,
      peerNick: aiNick,
      peerBreed: aiBreed,
      peerAvatarDataUrl: '',
      peerPawDataUrl: '',
      sendRelay: null,
      waitingPeer: false,
      waitingInvited: false,
      isSoundMuted: function () {
        return soundMuted;
      },
      getSoundVolume: function () {
        return 0.8;
      },
      onGameResult: onGameResult,
    });
    syncBridgeUi();
  }

  function mountWaitingMode(room, invited) {
    if (!room) {
      mountSoloMode();
      return;
    }
    currentRoom = room;
    liveCoop = false;
    waitingMode = true;
    waitingInvite = Boolean(invited);
    userChoseSolo = false;
    if (room.self && typeof room.self.nick === 'string' && room.self.nick.trim()) {
      hostNick = room.self.nick.trim();
    }
    if (room.self && typeof room.self.breed === 'string' && room.self.breed.trim()) {
      hostBreed = room.self.breed.trim();
    }
    if (room.self && typeof room.self.avatarDataUrl === 'string' && room.self.avatarDataUrl.indexOf('data:image/') === 0) {
      hostAvatarDataUrl = room.self.avatarDataUrl;
    }
    if (room.self && typeof room.self.pawDataUrl === 'string' && room.self.pawDataUrl.indexOf('data:image/') === 0) {
      hostPawDataUrl = room.self.pawDataUrl;
    }
    var peerNick = (room.peer && room.peer.nick) || '好友猫';
    var peerBreed = (room.peer && room.peer.breed) || (hostBreed === 'orange-tabby' ? 'black' : 'orange-tabby');
    var peerAvatarDataUrl = (room.peer && typeof room.peer.avatarDataUrl === 'string') ? room.peer.avatarDataUrl : '';
    var peerPawDataUrl = (room.peer && typeof room.peer.pawDataUrl === 'string') ? room.peer.pawDataUrl : '';
    mod.mount(mountEl, {
      role: room.role === 'guest' ? 'guest' : 'host',
      hostNick: hostNick,
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      hostPawDataUrl: hostPawDataUrl,
      peerNick: peerNick,
      peerBreed: peerBreed,
      peerAvatarDataUrl: peerAvatarDataUrl,
      peerPawDataUrl: peerPawDataUrl,
      sendRelay: null,
      waitingPeer: true,
      waitingInvited: Boolean(invited),
      isSoundMuted: function () {
        return soundMuted;
      },
      getSoundVolume: function () {
        return 0.8;
      },
      onGameResult: onGameResult,
    });
    syncBridgeUi();
  }

  function mountLiveMode(room) {
    if (!room) {
      mountSoloMode();
      return;
    }
    currentRoom = room;
    liveCoop = true;
    waitingMode = false;
    waitingInvite = false;
    userChoseSolo = false;
    if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
    if (room.self && typeof room.self.nick === 'string' && room.self.nick.trim()) {
      hostNick = room.self.nick.trim();
    }
    if (room.self && typeof room.self.breed === 'string' && room.self.breed.trim()) {
      hostBreed = room.self.breed.trim();
    }
    if (room.self && typeof room.self.avatarDataUrl === 'string' && room.self.avatarDataUrl.indexOf('data:image/') === 0) {
      hostAvatarDataUrl = room.self.avatarDataUrl;
    }
    if (room.self && typeof room.self.pawDataUrl === 'string' && room.self.pawDataUrl.indexOf('data:image/') === 0) {
      hostPawDataUrl = room.self.pawDataUrl;
    }
    var peerNick = (room.peer && room.peer.nick) || '好友猫';
    var peerBreed = (room.peer && room.peer.breed) || (hostBreed === 'orange-tabby' ? 'black' : 'orange-tabby');
    var peerAvatarDataUrl = (room.peer && typeof room.peer.avatarDataUrl === 'string') ? room.peer.avatarDataUrl : '';
    var peerPawDataUrl = (room.peer && typeof room.peer.pawDataUrl === 'string') ? room.peer.pawDataUrl : '';
    mod.mount(mountEl, {
      role: room.role === 'guest' ? 'guest' : 'host',
      hostNick: hostNick,
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      hostPawDataUrl: hostPawDataUrl,
      peerNick: peerNick,
      peerBreed: peerBreed,
      peerAvatarDataUrl: peerAvatarDataUrl,
      peerPawDataUrl: peerPawDataUrl,
      sendRelay: sendVisitPayload,
      waitingPeer: false,
      waitingInvited: false,
      isSoundMuted: function () {
        return soundMuted;
      },
      getSoundVolume: function () {
        return 0.8;
      },
      onGameResult: onGameResult,
      onPeerExited: function () {
        liveCoop = false;
        waitingMode = false;
        waitingInvite = false;
        syncBridgeUi();
      },
    });
    syncBridgeUi();
  }

  // Bridge button bindings
  if (btnInviteEl) {
    btnInviteEl.addEventListener('click', function () {
      if (!currentRoom || !SDK || !SDK.visit) {
        mod.notifyBubble('self', '请先进入串门房间再邀请好友哦~', 2400);
        return;
      }
      if (waitingInvite) {
        waitingInvite = false;
        if (waitingMode) {
          mod.updateParticipants({ waitingInvited: false });
        }
        syncBridgeUi();
        Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
        mod.notifyBubble('self', '已取消联机邀请', 2000);
        return;
      }
      userChoseSolo = false;
      if (!waitingMode) {
        mountWaitingMode(currentRoom, true);
      } else {
        waitingInvite = true;
        mod.updateParticipants({ waitingInvited: true });
        syncBridgeUi();
      }
      Promise.resolve(SDK.visit.invite({ mode: 'gomoku15' }))
        .then(function () {
          mod.notifyBubble('self', '🎮 已向好友发送五子棋邀请，等待加入…', 3000);
        })
        .catch(function (err) {
          waitingInvite = false;
          if (waitingMode) {
            mod.updateParticipants({ waitingInvited: false });
          }
          syncBridgeUi();
          mod.notifyBubble(
            'self',
            '⚠️ 邀请失败：' + (err && err.message ? err.message : String(err)),
            3200,
          );
        });
    });
  }

  if (btnSoloEl) {
    btnSoloEl.addEventListener('click', function () {
      userChoseSolo = true;
      if (waitingInvite && currentRoom && SDK && SDK.visit) {
        Promise.resolve(SDK.visit.cancelInvite()).catch(function () {});
      }
      if (liveCoop && currentRoom && SDK && SDK.visit) {
        sendVisitPayload({ t: 'v_gomoku_exit' });
        Promise.resolve(SDK.visit.exit('solo_switch')).catch(function () {});
      }
      mountSoloMode();
      mod.notifyBubble('self', '🤖 已切回单人 AI 陪练模式', 2200);
    });
  }

  if (btnMuteEl) {
    btnMuteEl.addEventListener('click', function () {
      soundMuted = !soundMuted;
      saveStats();
    });
  }

  if (inviteAcceptEl) {
    inviteAcceptEl.addEventListener('click', function () {
      if (!SDK || !SDK.visit || !currentRoom) {
        if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
        return;
      }
      if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
      Promise.resolve(SDK.visit.acceptInvite())
        .then(function () {
          mountLiveMode(currentRoom);
          mod.notifyBubble('self', '🎮 已接受邀请，实时双猫对弈开局！', 2600);
        })
        .catch(function (err) {
          mod.notifyBubble(
            'self',
            '⚠️ 加入失败：' + (err && err.message ? err.message : String(err)),
            3000,
          );
        });
    });
  }

  if (inviteDeclineEl) {
    inviteDeclineEl.addEventListener('click', function () {
      if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
      if (SDK && SDK.visit) {
        Promise.resolve(SDK.visit.declineInvite()).catch(function () {});
      }
    });
  }

  window.addEventListener('resize', function () {
    mod.layoutBoardBox();
  });

  function handleRoomUpdate(nextRoom) {
    var prevRoomId = currentRoom ? currentRoom.roomId : '';
    currentRoom = nextRoom || null;

    if (currentRoom && currentRoom.self) {
      if (typeof currentRoom.self.nick === 'string' && currentRoom.self.nick.trim()) {
        hostNick = currentRoom.self.nick.trim();
      }
      if (typeof currentRoom.self.breed === 'string' && currentRoom.self.breed.trim()) {
        hostBreed = currentRoom.self.breed.trim();
      }
      if (typeof currentRoom.self.avatarDataUrl === 'string' && currentRoom.self.avatarDataUrl.indexOf('data:image/') === 0) {
        hostAvatarDataUrl = currentRoom.self.avatarDataUrl;
      }
      if (typeof currentRoom.self.pawDataUrl === 'string' && currentRoom.self.pawDataUrl.indexOf('data:image/') === 0) {
        hostPawDataUrl = currentRoom.self.pawDataUrl;
      }
    }

    if (!currentRoom) {
      waitingInvite = false;
      if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
      if (liveCoop) {
        liveCoop = false;
        mod.detachLive('⚡ 好友已离开串门房间，当前棋局已保留');
        syncBridgeUi();
      } else if (waitingMode) {
        mountSoloMode();
        mod.notifyBubble('self', '⚡ 好友已离开串门房间，已切回单人练手', 2600);
      } else {
        mod.updateParticipants({
          hostNick: hostNick,
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
          hostPawDataUrl: hostPawDataUrl,
        });
        syncBridgeUi();
      }
      return;
    }

    var nextPeerAvatar = (currentRoom.peer && typeof currentRoom.peer.avatarDataUrl === 'string') ? currentRoom.peer.avatarDataUrl : '';
    var nextPeerPaw = (currentRoom.peer && typeof currentRoom.peer.pawDataUrl === 'string') ? currentRoom.peer.pawDataUrl : '';

    // Auto-enter live co-op when accepted from Visit invite card or loopback dual-window
    if ((currentRoom.autoJoined || (currentRoom.loopback && !userChoseSolo)) && !liveCoop) {
      mountLiveMode(currentRoom);
      if (currentRoom.autoJoined) {
        mod.notifyBubble('self', '🎮 已自动加入双猫五子棋联机！', 2800);
      }
      return;
    }

    if (liveCoop) {
      if (prevRoomId && prevRoomId !== currentRoom.roomId) {
        mountLiveMode(currentRoom);
        return;
      }
      mod.updateParticipants({
        hostNick: hostNick,
        hostBreed: hostBreed,
        hostAvatarDataUrl: hostAvatarDataUrl,
        hostPawDataUrl: hostPawDataUrl,
        peerNick: (currentRoom.peer && currentRoom.peer.nick) || '好友猫',
        peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
        peerAvatarDataUrl: nextPeerAvatar,
        peerPawDataUrl: nextPeerPaw,
      });
      syncBridgeUi();
      return;
    }

    // Explicit invite sent from Visit menu / toy bar while already open
    if (currentRoom.inviting) {
      userChoseSolo = false;
      if (!waitingMode || (prevRoomId && prevRoomId !== currentRoom.roomId)) {
        mountWaitingMode(currentRoom, true);
      } else {
        waitingInvite = true;
        mod.updateParticipants({
          hostNick: hostNick,
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
          hostPawDataUrl: hostPawDataUrl,
          peerNick: (currentRoom.peer && currentRoom.peer.nick) || '好友猫',
          peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
          peerAvatarDataUrl: nextPeerAvatar,
          peerPawDataUrl: nextPeerPaw,
          waitingInvited: true,
        });
        syncBridgeUi();
      }
      return;
    }

    if (!userChoseSolo) {
      if (!waitingMode || (prevRoomId && prevRoomId !== currentRoom.roomId)) {
        mountWaitingMode(currentRoom, waitingInvite);
        return;
      }
      mod.updateParticipants({
        hostNick: hostNick,
        hostBreed: hostBreed,
        hostAvatarDataUrl: hostAvatarDataUrl,
        hostPawDataUrl: hostPawDataUrl,
        peerNick: (currentRoom.peer && currentRoom.peer.nick) || '好友猫',
        peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
        peerAvatarDataUrl: nextPeerAvatar,
        peerPawDataUrl: nextPeerPaw,
        waitingInvited: waitingInvite,
      });
    } else {
      mod.updateParticipants({
        hostNick: hostNick,
        hostBreed: hostBreed,
        hostAvatarDataUrl: hostAvatarDataUrl,
        hostPawDataUrl: hostPawDataUrl,
      });
    }
    syncBridgeUi();
  }

  async function boot() {
    if (!SDK) {
      mountSoloMode();
      return;
    }

    // Register event listeners before ready() so zero early host pushes are missed
    if (typeof SDK.on === 'function') {
      SDK.on('pet-changed', function (meta) {
        if (!meta || typeof meta !== 'object') return;
        if (typeof meta.name === 'string' && meta.name.trim()) hostNick = meta.name.trim();
        if (typeof meta.breed === 'string' && meta.breed.trim()) hostBreed = meta.breed.trim();
        if (typeof meta.avatarDataUrl === 'string' && meta.avatarDataUrl.indexOf('data:image/') === 0) {
          hostAvatarDataUrl = meta.avatarDataUrl;
        }
        if (typeof meta.pawDataUrl === 'string' && meta.pawDataUrl.indexOf('data:image/') === 0) {
          hostPawDataUrl = meta.pawDataUrl;
        }
        mod.updateParticipants({
          hostNick: hostNick,
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
          hostPawDataUrl: hostPawDataUrl,
        });
      });
    }

    if (SDK.visit && typeof SDK.visit.on === 'function') {
      SDK.visit.on('roomChanged', function (nextRoom) {
        handleRoomUpdate(nextRoom);
      });

      SDK.visit.on('invite', function () {
        var peerName = (currentRoom && currentRoom.peer && currentRoom.peer.nick) || '好友';
        if (inviteTextEl) {
          inviteTextEl.textContent = '🎮 ' + peerName + ' 邀请你来一局双猫五子棋！';
        }
        if (inviteBannerEl) inviteBannerEl.classList.remove('hidden');
        mod.playNoticeSound();
      });

      SDK.visit.on('inviteReply', function (ev) {
        waitingInvite = false;
        if (ev && ev.accept && currentRoom) {
          mountLiveMode(currentRoom);
          mod.notifyBubble('self', '🎉 好友已接受邀请，实时对弈开局！', 2800);
          try {
            if (SDK.pet && typeof SDK.pet.react === 'function') {
              Promise.resolve(SDK.pet.react('happy', { durationMs: 2000 })).catch(function () {});
            }
          } catch (_e) {
            // ignore
          }
        } else {
          if (waitingMode) {
            mod.updateParticipants({ waitingInvited: false });
          }
          syncBridgeUi();
          mod.notifyBubble('self', '😅 好友暂时婉拒了五子棋邀请', 2600);
        }
      });

      SDK.visit.on('inviteCancel', function () {
        if (inviteBannerEl) inviteBannerEl.classList.add('hidden');
        mod.notifyBubble('peer', '好友取消了五子棋邀请', 2400);
      });

      SDK.visit.on('msg', function (payload) {
        if (!payload || typeof payload !== 'object') return;
        if (!liveCoop && currentRoom && typeof payload.t === 'string' && payload.t.indexOf('v_gomoku_') === 0) {
          mountLiveMode(currentRoom);
        }
        if (liveCoop) {
          mod.handleRemoteRelay(payload);
        }
      });

      SDK.visit.on('exit', function () {
        if (liveCoop) {
          liveCoop = false;
          waitingInvite = false;
          mod.detachLive('🚪 好友退出了双猫五子棋窗口，棋局已保留');
          syncBridgeUi();
        }
      });

      SDK.visit.on('error', function (err) {
        if (waitingInvite) {
          waitingInvite = false;
          if (waitingMode) {
            mod.updateParticipants({ waitingInvited: false });
          }
          syncBridgeUi();
        }
        var detail = (err && (err.msg || err.code)) || '联机同步提示';
        mod.notifyBubble('self', '⚠️ ' + detail, 3200);
      });
    }

    var init = null;
    try {
      init = await SDK.ready();
    } catch (_e) {
      init = null;
    }

    var meta = (init && init.petMeta) || null;
    try {
      if (SDK.pet && typeof SDK.pet.getMeta === 'function') {
        var freshMeta = await SDK.pet.getMeta();
        if (freshMeta) meta = freshMeta;
      }
    } catch (_e) {
      // fallback to init.petMeta or defaults
    }

    if (meta && typeof meta === 'object') {
      if (typeof meta.name === 'string' && meta.name.trim()) hostNick = meta.name.trim();
      if (typeof meta.breed === 'string' && meta.breed.trim()) hostBreed = meta.breed.trim();
      if (typeof meta.avatarDataUrl === 'string' && meta.avatarDataUrl.indexOf('data:image/') === 0) {
        hostAvatarDataUrl = meta.avatarDataUrl;
      }
      if (typeof meta.pawDataUrl === 'string' && meta.pawDataUrl.indexOf('data:image/') === 0) {
        hostPawDataUrl = meta.pawDataUrl;
      }
    }

    try {
      if (SDK.storage && typeof SDK.storage.get === 'function') {
        var saved = await SDK.storage.get(STATS_STORAGE_KEY);
        if (saved && typeof saved === 'object') {
          if (typeof saved.wins === 'number' && Number.isFinite(saved.wins)) stats.wins = saved.wins;
          if (typeof saved.losses === 'number' && Number.isFinite(saved.losses)) stats.losses = saved.losses;
          if (typeof saved.draws === 'number' && Number.isFinite(saved.draws)) stats.draws = saved.draws;
          if (typeof saved.muted === 'boolean') soundMuted = saved.muted;
        }
      }
    } catch (_e) {
      // ignore storage load error
    }
    renderStatsPill();

    var room = (init && init.room) || currentRoom || null;
    if (!room && SDK.visit && typeof SDK.visit.getRoom === 'function') {
      try {
        room = await SDK.visit.getRoom();
      } catch (_e) {
        room = null;
      }
    }
    currentRoom = room || null;

    if (currentRoom && (currentRoom.autoJoined || currentRoom.loopback)) {
      mountLiveMode(currentRoom);
      if (currentRoom.autoJoined) {
        mod.notifyBubble('self', '🎮 已自动加入双猫五子棋联机！', 2800);
      }
    } else if (currentRoom) {
      mountWaitingMode(currentRoom, Boolean(currentRoom.inviting));
      if (currentRoom.inviting) {
        mod.notifyBubble('self', '🎮 已发出联机邀请，等待对方加入…', 3200);
      }
    } else {
      mountSoloMode();
    }
  }

  void boot();
})();
