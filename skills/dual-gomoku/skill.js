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
    var pawStyleCache = Object.create(null);
    var aiTimer = null;

    var PAW_REACH_MS = 165;
    var PAW_HOLD_MS = 75;
    var PAW_RETRACT_MS = 210;
    var PAW_TOTAL_MS = PAW_REACH_MS + PAW_HOLD_MS + PAW_RETRACT_MS;

    function isSafeImageDataUrl(url) {
      return typeof url === 'string' && url.indexOf('data:image/') === 0 && url.length < 350000;
    }

    function rgbHex(r, g, b) {
      var h = function (n) {
        var c = Math.max(0, Math.min(255, Math.round(n)));
        return (c < 16 ? '0' : '') + c.toString(16);
      };
      return '#' + h(r) + h(g) + h(b);
    }

    function isDarkHex(hex) {
      if (typeof hex !== 'string' || hex.length !== 7 || hex.charAt(0) !== '#') return false;
      var r = parseInt(hex.slice(1, 3), 16);
      var g = parseInt(hex.slice(3, 5), 16);
      var b = parseInt(hex.slice(5, 7), 16);
      return r * 0.299 + g * 0.587 + b * 0.114 < 118;
    }

    function samplePortraitPawStyle(dataUrl) {
      if (!isSafeImageDataUrl(dataUrl)) return null;
      if (pawStyleCache[dataUrl]) return pawStyleCache[dataUrl];
      var entry = { ready: false, armColor: null, pawColor: null };
      pawStyleCache[dataUrl] = entry;
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement('canvas');
            c.width = 24;
            c.height = 24;
            var cx = c.getContext('2d', { willReadFrequently: true });
            if (!cx) return;
            cx.drawImage(img, 0, 0, 24, 24);
            var d = cx.getImageData(0, 0, 24, 24).data;
            // Sample upper-center face/head color for paw tip, lower-center collar/hoodie for sleeve cuff
            var pR = 0, pG = 0, pB = 0, pN = 0;
            var aR = 0, aG = 0, aB = 0, aN = 0;
            for (var y = 4; y < 14; y++) {
              for (var x = 6; x < 18; x++) {
                var off = (y * 24 + x) * 4;
                if (d[off + 3] > 140) {
                  pR += d[off]; pG += d[off + 1]; pB += d[off + 2]; pN++;
                }
              }
            }
            for (var y2 = 16; y2 < 23; y2++) {
              for (var x2 = 4; x2 < 20; x2++) {
                var off2 = (y2 * 24 + x2) * 4;
                if (d[off2 + 3] > 140) {
                  aR += d[off2]; aG += d[off2 + 1]; aB += d[off2 + 2]; aN++;
                }
              }
            }
            if (pN >= 6) {
              entry.pawColor = rgbHex(pR / pN, pG / pN, pB / pN);
              entry.armColor = aN >= 6 ? rgbHex(aR / aN, aG / aN, aB / aN) : entry.pawColor;
              entry.ready = true;
            }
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
      var avatarUrl = isSelf ? (cfg && cfg.hostAvatarDataUrl) : (cfg && cfg.peerAvatarDataUrl);
      var sampled = avatarUrl ? samplePortraitPawStyle(avatarUrl) : null;
      var baseCoat = (sampled && sampled.ready && sampled.pawColor) || skin.coat || '#22242c';
      var armCoat = (sampled && sampled.ready && sampled.armColor) || skin.coat || baseCoat;
      var dark = isDarkHex(baseCoat);
      return {
        arm: armCoat,
        paw: baseCoat,
        stripe: skin.stripe || null,
        pad: skin.cheek || '#f4a3b5',
        outline: dark ? 'rgba(222, 226, 236, 0.56)' : 'rgba(84, 64, 46, 0.52)',
        cleft: dark ? 'rgba(226, 230, 240, 0.62)' : 'rgba(88, 66, 48, 0.56)',
        dark: dark,
      };
    }

    function drawStoneAt(g, cx, cy, stoneR, color, lifted) {
      g.save();
      g.shadowColor = lifted ? 'rgba(25, 14, 4, 0.24)' : 'rgba(30, 18, 6, 0.34)';
      g.shadowBlur = lifted ? 7 : 3.5;
      g.shadowOffsetX = lifted ? 2.5 : 1;
      g.shadowOffsetY = lifted ? 4.5 : 1.8;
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

    function drawPlumpGomokuPaw(g, ax, ay, px, py, liftPx, squash, palette, step, alpha) {
      var dx = px - ax;
      var dy = py - ay;
      var dist = Math.max(12, Math.hypot(dx, dy));
      var angle = Math.atan2(dy, dx);
      var pawRx = Math.max(13, step * 0.72);
      var pawRy = Math.max(11, step * 0.6);
      var armHalfW = Math.max(9.5, step * 0.52);

      g.save();
      g.globalAlpha = alpha;

      // Grounded board shadow (spreads softer when paw is lifted)
      g.save();
      g.translate(ax + liftPx * 0.38 + 2.5, ay + liftPx * 0.65 + 4);
      g.rotate(angle);
      g.fillStyle = 'rgba(38, 22, 8, ' + (0.2 - Math.min(0.09, liftPx * 0.005)).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(0, -armHalfW * 1.14);
      g.quadraticCurveTo(dist * 0.55, -armHalfW * 0.98, dist, -pawRy * 0.78);
      g.arc(dist, 0, pawRy * 0.92, -Math.PI * 0.45, Math.PI * 0.45);
      g.quadraticCurveTo(dist * 0.55, armHalfW * 0.98, 0, armHalfW * 1.14);
      g.closePath();
      g.fill();
      g.restore();

      // Main cat arm + plush KuroCat mitten paw
      g.save();
      g.translate(ax, ay - liftPx * 0.55);
      g.rotate(angle);

      // Tapered plush forearm
      g.fillStyle = palette.arm;
      g.beginPath();
      g.moveTo(-12, -armHalfW * 1.18);
      g.quadraticCurveTo(dist * 0.52, -armHalfW * 0.96, dist - pawRx * 0.25, -pawRy * 0.86);
      g.lineTo(dist - pawRx * 0.25, pawRy * 0.86);
      g.quadraticCurveTo(dist * 0.52, armHalfW * 0.96, -12, armHalfW * 1.18);
      g.closePath();
      g.fill();

      // Optional tabby forearm stripes
      if (palette.stripe) {
        g.save();
        g.clip();
        g.strokeStyle = palette.stripe;
        g.lineWidth = Math.max(2.6, step * 0.16);
        g.lineCap = 'round';
        for (var si = 1; si <= 2; si++) {
          var sx = dist - pawRx * (1.2 + si * 0.95);
          if (sx > 4) {
            g.beginPath();
            g.moveTo(sx, -armHalfW * 0.95);
            g.quadraticCurveTo(sx + 3.5, 0, sx, armHalfW * 0.95);
            g.stroke();
          }
        }
        g.restore();
      }

      // Forearm soft contour
      g.strokeStyle = palette.outline;
      g.lineWidth = 1.45;
      g.beginPath();
      g.moveTo(-10, -armHalfW * 1.16);
      g.quadraticCurveTo(dist * 0.52, -armHalfW * 0.95, dist - pawRx * 0.25, -pawRy * 0.85);
      g.moveTo(-10, armHalfW * 1.16);
      g.quadraticCurveTo(dist * 0.52, armHalfW * 0.95, dist - pawRx * 0.25, pawRy * 0.85);
      g.stroke();

      // Plump rounded paw dome with typing-key impactSquash
      g.save();
      g.translate(dist, 0);
      g.scale(1 + squash * 0.72, 1 + squash * 0.95);

      g.fillStyle = palette.paw;
      g.beginPath();
      g.ellipse(0, 0, pawRx, pawRy, 0, 0, Math.PI * 2);
      g.fill();

      // Subtle glossy fur highlight along upper paw ridge
      g.fillStyle = palette.dark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.28)';
      g.beginPath();
      g.ellipse(-pawRx * 0.16, -pawRy * 0.34, pawRx * 0.48, pawRy * 0.26, -0.15, 0, Math.PI * 2);
      g.fill();

      // Crisp paw dome outer arc
      g.strokeStyle = palette.outline;
      g.lineWidth = 1.55;
      g.lineCap = 'round';
      g.beginPath();
      g.ellipse(0, 0, pawRx, pawRy, 0, -Math.PI * 0.56, Math.PI * 0.56);
      g.stroke();

      // Signature KuroCat curved toe-cleft lines near paw tip
      g.strokeStyle = palette.cleft;
      g.lineWidth = 1.45;
      g.beginPath();
      g.moveTo(pawRx - 1.2, -pawRy * 0.34);
      g.quadraticCurveTo(pawRx * 0.62, -pawRy * 0.28, pawRx * 0.34, -pawRy * 0.24);
      g.moveTo(pawRx - 1.2, pawRy * 0.34);
      g.quadraticCurveTo(pawRx * 0.62, pawRy * 0.28, pawRx * 0.34, pawRy * 0.24);
      g.stroke();

      // Cute subtle pink paw pad peek at the tip when paw is lifted
      if (liftPx > 3) {
        g.fillStyle = palette.pad;
        g.globalAlpha = alpha * Math.min(0.75, (liftPx - 3) / 10);
        g.beginPath();
        g.ellipse(pawRx * 0.52, 0, pawRx * 0.16, pawRy * 0.24, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      g.restore();
      g.restore();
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
      drawBoard();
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

      // Placement pulse ripple + extending KuroCat paw placing the stone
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

      if (pawAnim) {
        var pElapsed = nowMs - pawAnim.start;
        if (pElapsed < PAW_TOTAL_MS) {
          var tx = pad + pawAnim.c * step;
          var ty = pad + pawAnim.r * step;
          var ax = pawAnim.isSelf
            ? Math.max(-size * 0.08, Math.min(size * 0.84, tx - size * 0.22))
            : Math.max(size * 0.16, Math.min(size * 1.08, tx + size * 0.22));
          var ay = pawAnim.isSelf ? size + size * 0.18 : -size * 0.18;
          var pProg = 0;
          var lift = 0;
          var squash = 0;
          var holdingStone = false;
          var smearProg = -1;

          if (pElapsed < PAW_REACH_MS) {
            var u = pElapsed / PAW_REACH_MS;
            pProg = 1 - Math.pow(1 - u, 3);
            lift = (1 - pProg) * 14 + Math.sin(u * Math.PI) * 5;
            holdingStone = true;
            if (u > 0.15 && u < 0.85) smearProg = Math.max(0, pProg - 0.14);
          } else if (pElapsed < PAW_REACH_MS + PAW_HOLD_MS) {
            var hU = (pElapsed - PAW_REACH_MS) / PAW_HOLD_MS;
            pProg = 1;
            lift = 0;
            squash = Math.sin(hU * Math.PI) * 0.18;
          } else {
            var rU = (pElapsed - PAW_REACH_MS - PAW_HOLD_MS) / PAW_RETRACT_MS;
            var easeBack = rU < 0.5 ? 2 * rU * rU : 1 - Math.pow(-2 * rU + 2, 2) / 2;
            pProg = 1 - easeBack;
            lift = Math.sin(rU * Math.PI) * 11;
            if (rU > 0.12 && rU < 0.82) smearProg = Math.min(1, pProg + 0.14);
          }

          var tipX = ax + (tx - ax) * pProg;
          var tipY = ay + (ty - ay) * pProg;
          var pawPalette = resolvePawPalette(pawAnim.isSelf);

          // Draw carried stone slightly ahead/underneath paw tip during reach-in
          if (holdingStone) {
            var dirLen = Math.max(1, Math.hypot(tx - ax, ty - ay));
            var stoneOffset = Math.max(4, step * 0.24) * (1 - pProg * 0.45);
            var stX = tipX + ((tx - ax) / dirLen) * stoneOffset;
            var stY = tipY + ((ty - ay) / dirLen) * stoneOffset - lift * 0.45;
            drawStoneAt(g, stX, stY, stoneR, pawAnim.color, lift > 2);
          }

          // Subtle KuroCat typing-style motion smear echo during rapid stroke
          if (smearProg >= 0) {
            var smX = ax + (tx - ax) * smearProg;
            var smY = ay + (ty - ay) * smearProg;
            drawPlumpGomokuPaw(g, ax, ay, smX, smY, lift * 0.8, 0, pawPalette, step, 0.2);
          }

          // Main plump cat paw
          var fadeAlpha = pElapsed > PAW_REACH_MS + PAW_HOLD_MS + PAW_RETRACT_MS * 0.65
            ? Math.max(0, 1 - (pElapsed - (PAW_REACH_MS + PAW_HOLD_MS + PAW_RETRACT_MS * 0.65)) / (PAW_RETRACT_MS * 0.35))
            : 1;
          drawPlumpGomokuPaw(g, ax, ay, tipX, tipY, lift, squash, pawPalette, step, fadeAlpha);
          needsNextFrame = true;
        } else {
          pawAnim = null;
        }
      }

      if (needsNextFrame) {
        window.requestAnimationFrame(drawBoard);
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
      if (patch.peerNick) cfg.peerNick = patch.peerNick;
      if (patch.peerBreed) cfg.peerBreed = patch.peerBreed;
      if (typeof patch.peerAvatarDataUrl === 'string') cfg.peerAvatarDataUrl = patch.peerAvatarDataUrl;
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
      peerNick: aiNick,
      peerBreed: aiBreed,
      peerAvatarDataUrl: '',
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
    var peerNick = (room.peer && room.peer.nick) || '好友猫';
    var peerBreed = (room.peer && room.peer.breed) || (hostBreed === 'orange-tabby' ? 'black' : 'orange-tabby');
    var peerAvatarDataUrl = (room.peer && typeof room.peer.avatarDataUrl === 'string') ? room.peer.avatarDataUrl : '';
    mod.mount(mountEl, {
      role: room.role === 'guest' ? 'guest' : 'host',
      hostNick: hostNick,
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      peerNick: peerNick,
      peerBreed: peerBreed,
      peerAvatarDataUrl: peerAvatarDataUrl,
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
    var peerNick = (room.peer && room.peer.nick) || '好友猫';
    var peerBreed = (room.peer && room.peer.breed) || (hostBreed === 'orange-tabby' ? 'black' : 'orange-tabby');
    var peerAvatarDataUrl = (room.peer && typeof room.peer.avatarDataUrl === 'string') ? room.peer.avatarDataUrl : '';
    mod.mount(mountEl, {
      role: room.role === 'guest' ? 'guest' : 'host',
      hostNick: hostNick,
      hostBreed: hostBreed,
      hostAvatarDataUrl: hostAvatarDataUrl,
      peerNick: peerNick,
      peerBreed: peerBreed,
      peerAvatarDataUrl: peerAvatarDataUrl,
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
        mod.updateParticipants({ hostNick: hostNick, hostBreed: hostBreed, hostAvatarDataUrl: hostAvatarDataUrl });
        syncBridgeUi();
      }
      return;
    }

    var nextPeerAvatar = (currentRoom.peer && typeof currentRoom.peer.avatarDataUrl === 'string') ? currentRoom.peer.avatarDataUrl : '';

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
        peerNick: (currentRoom.peer && currentRoom.peer.nick) || '好友猫',
        peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
        peerAvatarDataUrl: nextPeerAvatar,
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
          peerNick: (currentRoom.peer && currentRoom.peer.nick) || '好友猫',
          peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
          peerAvatarDataUrl: nextPeerAvatar,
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
        peerNick: (currentRoom.peer && currentRoom.peer.nick) || '好友猫',
        peerBreed: (currentRoom.peer && currentRoom.peer.breed) || 'orange-tabby',
        peerAvatarDataUrl: nextPeerAvatar,
        waitingInvited: waitingInvite,
      });
    } else {
      mod.updateParticipants({ hostNick: hostNick, hostBreed: hostBreed, hostAvatarDataUrl: hostAvatarDataUrl });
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
        mod.updateParticipants({
          hostNick: hostNick,
          hostBreed: hostBreed,
          hostAvatarDataUrl: hostAvatarDataUrl,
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
