(function () {
  'use strict';

  const SIZE = 15;
  const PAD = 22;
  const CELL = (450 - PAD * 2) / (SIZE - 1);
  const EMOTE_MAP = {
    nice: '👏 好棋！',
    think: '🤔 让猫想想…',
    wow: '🙀 哇塞这手绝了！',
    gg: '🤝 再来一局！',
  };

  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const roomPill = document.getElementById('room-pill');
  const statsPill = document.getElementById('stats-pill');
  const turnEl = document.getElementById('turn-indicator');
  const toastEl = document.getElementById('emote-toast');
  const inviteBanner = document.getElementById('invite-banner');
  const inviteText = document.getElementById('invite-text');
  const btnAccept = document.getElementById('btn-accept-invite');
  const btnDecline = document.getElementById('btn-decline-invite');
  const btnInvite = document.getElementById('btn-invite-coop');
  const btnSolo = document.getElementById('btn-solo-ai');
  const btnUndo = document.getElementById('btn-undo');
  const btnRematch = document.getElementById('btn-rematch');
  const btnExport = document.getElementById('btn-export');
  const chatBar = document.getElementById('friend-chat-bar');
  const chatInput = document.getElementById('chat-input');
  const btnSendChat = document.getElementById('btn-send-chat');

  let room = null;
  let mode = 'solo'; // 'solo' | 'coop'
  let myColor = 1; // 1 = black (host/solo), 2 = white (guest/AI)
  let turn = 1;
  let winner = 0; // 0 = playing, 1 = black, 2 = white, 3 = draw
  let winLine = null;
  let board = createEmptyBoard();
  let history = [];
  let hoverCell = null;
  let coopStarted = false;
  let waitingInvite = false;
  let stats = { wins: 0, losses: 0, draws: 0 };
  let toastTimer = 0;

  function createEmptyBoard() {
    return Array.from({ length: SIZE }, () => new Array(SIZE).fill(0));
  }

  function showToast(text, ms) {
    if (!toastEl) return;
    toastEl.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.textContent = '';
    }, ms || 3200);
  }

  async function saveStats() {
    statsPill.textContent = '胜 ' + stats.wins + ' · 负 ' + stats.losses;
    try {
      await KuroSkill.storage.set('gomoku_stats_v1', stats);
    } catch {
      // ignore
    }
  }

  function syncRoomUi() {
    if (room) {
      roomPill.textContent = '联机中 · ' + (room.peer?.nick || '好友') + (room.freeChatUnlocked ? ' 💬' : ' 🛡️');
      roomPill.classList.add('live');
      btnInvite.disabled = false;
      chatBar.classList.toggle('hidden', !room.freeChatUnlocked);
    } else {
      roomPill.textContent = '未串门 · 单人练手';
      roomPill.classList.remove('live');
      btnInvite.disabled = true;
      chatBar.classList.add('hidden');
      if (mode === 'coop') {
        coopStarted = false;
        showToast('⚡ 好友已离开房间，棋局已保留', 4000);
      }
    }
    syncTurnLabel();
  }

  function syncTurnLabel() {
    if (winner === 3) {
      turnEl.textContent = '🤝 棋逢对手 · 平局！';
      return;
    }
    if (winner === 1 || winner === 2) {
      const iWon = winner === myColor;
      turnEl.textContent = iWon
        ? '🏆 恭喜获胜！（' + (winner === 1 ? '黑棋' : '白棋') + '五连）'
        : '😺 对手获胜（' + (winner === 1 ? '黑棋' : '白棋') + '五连）';
      return;
    }
    if (mode === 'coop') {
      if (!coopStarted) {
        turnEl.textContent = waitingInvite
          ? '⏳ 已发送联机邀请，等待好友点击接受…'
          : '🎮 点击「邀请好友联机」开始双人对弈';
        return;
      }
      const myTurn = turn === myColor;
      const myLabel = myColor === 1 ? '黑棋' : '白棋';
      turnEl.textContent = myTurn
        ? '● 轮到你落子（你执' + myLabel + '）'
        : '○ 等待好友落子（你执' + myLabel + '）';
      return;
    }
    turnEl.textContent = turn === 1 ? '● 单人练手 · 轮到你（黑棋）' : '○ 猫咪思考中…';
  }

  function resetBoard(nextMode, color, started) {
    mode = nextMode;
    myColor = color;
    coopStarted = Boolean(started);
    waitingInvite = false;
    board = createEmptyBoard();
    history = [];
    turn = 1;
    winner = 0;
    winLine = null;
    inviteBanner.classList.add('hidden');
    syncTurnLabel();
    drawBoard();
  }

  function checkWin(r, c, color) {
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (const [dr, dc] of dirs) {
      const line = [[r, c]];
      for (const sign of [-1, 1]) {
        let nr = r + dr * sign;
        let nc = c + dc * sign;
        while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === color) {
          line.push([nr, nc]);
          nr += dr * sign;
          nc += dc * sign;
        }
      }
      if (line.length >= 5) {
        line.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
        return line;
      }
    }
    return null;
  }

  function applyMove(r, c, color, isRemote) {
    if (winner !== 0 || r < 0 || r >= SIZE || c < 0 || c >= SIZE || board[r][c] !== 0) {
      return false;
    }
    board[r][c] = color;
    history.push({ r, c, color });
    void KuroSkill.pet.playSfx('click').catch(() => {});

    const line = checkWin(r, c, color);
    if (line) {
      winner = color;
      winLine = line;
      if (color === myColor) {
        stats.wins += 1;
        void KuroSkill.pet.react('cheer', { durationMs: 3200 }).catch(() => {});
        void KuroSkill.pet.playSfx('chime').catch(() => {});
      } else {
        stats.losses += 1;
        void KuroSkill.pet.react('curious', { durationMs: 2200 }).catch(() => {});
      }
      void saveStats();
    } else if (history.length >= SIZE * SIZE) {
      winner = 3;
      stats.draws += 1;
      void saveStats();
    } else {
      turn = color === 1 ? 2 : 1;
    }

    syncTurnLabel();
    drawBoard();

    if (!isRemote && mode === 'solo' && winner === 0 && turn === 2) {
      setTimeout(runCatAiMove, 260);
    }
    return true;
  }

  function scoreCell(r, c, color) {
    let total = 0;
    const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (const [dr, dc] of dirs) {
      let count = 1;
      let open = 0;
      for (const sign of [-1, 1]) {
        let nr = r + dr * sign;
        let nc = c + dc * sign;
        while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === color) {
          count += 1;
          nr += dr * sign;
          nc += dc * sign;
        }
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === 0) {
          open += 1;
        }
      }
      if (count >= 5) total += 100000;
      else if (count === 4 && open === 2) total += 15000;
      else if (count === 4 && open === 1) total += 3200;
      else if (count === 3 && open === 2) total += 2400;
      else if (count === 3 && open === 1) total += 380;
      else if (count === 2 && open === 2) total += 260;
      else if (count === 2 && open === 1) total += 40;
    }
    return total;
  }

  function runCatAiMove() {
    if (mode !== 'solo' || winner !== 0 || turn !== 2) return;
    let best = { r: 7, c: 7, score: -1 };
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r][c] !== 0) continue;
        const atk = scoreCell(r, c, 2);
        const def = scoreCell(r, c, 1) * 0.96;
        const centerBias = 14 - Math.abs(r - 7) - Math.abs(c - 7);
        const score = atk + def + centerBias + Math.random() * 4;
        if (score > best.score) best = { r, c, score };
      }
    }
    applyMove(best.r, best.c, 2, false);
  }

  function drawBoard() {
    const w = canvas.width;
    const h = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#dfb57a');
    grad.addColorStop(1, '#c89658');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(72, 42, 16, 0.72)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < SIZE; i++) {
      const p = PAD + i * CELL;
      ctx.beginPath(); ctx.moveTo(PAD, p); ctx.lineTo(w - PAD, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, PAD); ctx.lineTo(p, h - PAD); ctx.stroke();
    }

    // Star points
    const stars = [3, 7, 11];
    ctx.fillStyle = '#5c3615';
    for (const sr of stars) {
      for (const sc of stars) {
        ctx.beginPath();
        ctx.arc(PAD + sc * CELL, PAD + sr * CELL, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hover preview
    const canPlaceNow =
      winner === 0 &&
      turn === myColor &&
      (mode === 'solo' || (mode === 'coop' && coopStarted && Boolean(room)));
    if (canPlaceNow && hoverCell && board[hoverCell.r][hoverCell.c] === 0) {
      const hx = PAD + hoverCell.c * CELL;
      const hy = PAD + hoverCell.r * CELL;
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = myColor === 1 ? '#18181b' : '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, CELL * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Stones
    const last = history[history.length - 1];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const stone = board[r][c];
        if (!stone) continue;
        const x = PAD + c * CELL;
        const y = PAD + r * CELL;
        const rad = CELL * 0.43;

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.34)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        const sg = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 1.5, x, y, rad);
        if (stone === 1) {
          sg.addColorStop(0, '#52525b');
          sg.addColorStop(1, '#111116');
        } else {
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(1, '#d4d4dc');
        }
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (last && last.r === r && last.c === c) {
          ctx.strokeStyle = stone === 1 ? '#fbbf24' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, rad * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Winning 5-in-a-row line
    if (winLine && winLine.length >= 5) {
      const first = winLine[0];
      const end = winLine[winLine.length - 1];
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(PAD + first[1] * CELL, PAD + first[0] * CELL);
      ctx.lineTo(PAD + end[1] * CELL, PAD + end[0] * CELL);
      ctx.stroke();
      ctx.restore();
    }
  }

  function eventToCell(ev) {
    const rect = canvas.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    const c = Math.round((px - PAD) / CELL);
    const r = Math.round((py - PAD) / CELL);
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return null;
    return { r, c };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const cell = eventToCell(ev);
    const changed =
      (cell?.r ?? -1) !== (hoverCell?.r ?? -1) ||
      (cell?.c ?? -1) !== (hoverCell?.c ?? -1);
    hoverCell = cell;
    if (changed) drawBoard();
  });

  canvas.addEventListener('mouseleave', () => {
    hoverCell = null;
    drawBoard();
  });

  canvas.addEventListener('click', (ev) => {
    const cell = eventToCell(ev);
    if (!cell || winner !== 0 || turn !== myColor) return;
    if (mode === 'coop') {
      if (!room || !coopStarted) return;
      if (applyMove(cell.r, cell.c, myColor, false)) {
        void KuroSkill.visit
          .send({ t: 'move', x: cell.c, y: cell.r, seq: history.length })
          .catch((err) => showToast('⚠️ 发送落子失败: ' + err.message, 3200));
      }
    } else {
      applyMove(cell.r, cell.c, 1, false);
    }
  });

  btnInvite.addEventListener('click', async () => {
    if (!room) {
      showToast('请先进入串门房间再邀请好友哦~');
      return;
    }
    try {
      resetBoard('coop', 1, false);
      waitingInvite = true;
      syncTurnLabel();
      await KuroSkill.visit.invite({ mode: 'gomoku15', board: 15 });
      showToast('🎮 已发出联机五子棋邀请！');
    } catch (err) {
      waitingInvite = false;
      syncTurnLabel();
      showToast('⚠️ 邀请失败：' + (err.message || String(err)), 3600);
    }
  });

  btnAccept.addEventListener('click', async () => {
    try {
      await KuroSkill.visit.acceptInvite();
      resetBoard('coop', 2, true);
      showToast('🎮 已加入对局！好友执黑先手');
    } catch (err) {
      showToast('⚠️ 加入失败：' + (err.message || String(err)));
    }
  });

  btnDecline.addEventListener('click', async () => {
    inviteBanner.classList.add('hidden');
    await KuroSkill.visit.declineInvite().catch(() => {});
  });

  btnSolo.addEventListener('click', () => {
    resetBoard('solo', 1, false);
    showToast('🤖 已切换至单人练手模式');
  });

  btnUndo.addEventListener('click', () => {
    if (history.length === 0 || winner !== 0) return;
    if (mode === 'solo') {
      const steps = history.length >= 2 && turn === 1 ? 2 : 1;
      for (let i = 0; i < steps; i++) {
        const last = history.pop();
        if (last) board[last.r][last.c] = 0;
      }
      turn = 1;
      syncTurnLabel();
      drawBoard();
      return;
    }
    if (room && coopStarted) {
      void KuroSkill.visit.send({ t: 'undo_req' }).catch(() => {});
      showToast('↩️ 已向好友发起悔棋请求');
    }
  });

  btnRematch.addEventListener('click', () => {
    if (mode === 'coop' && room && coopStarted) {
      const nextColor = myColor === 1 ? 2 : 1;
      resetBoard('coop', nextColor, true);
      void KuroSkill.visit.send({ t: 'rematch', hostColor: nextColor === 1 ? 2 : 1 }).catch(() => {});
      showToast('🔄 已发起新一局（互换黑白）！');
    } else {
      resetBoard('solo', 1, false);
    }
  });

  document.querySelectorAll('.emote-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-emote') || 'nice';
      showToast('你：' + (EMOTE_MAP[id] || '🐾'));
      if (mode === 'coop' && room) {
        void KuroSkill.visit.send({ t: 'emote', id }).catch(() => {});
      }
    });
  });

  function sendFriendChat() {
    if (!room || !room.freeChatUnlocked) return;
    const text = (chatInput.value || '').trim().slice(0, 40);
    if (!text) return;
    chatInput.value = '';
    showToast('你：' + text);
    void KuroSkill.visit.send({ t: 'chat', text }).catch((err) => {
      showToast('⚠️ 发送受限：' + (err.message || String(err)));
    });
  }

  btnSendChat.addEventListener('click', sendFriendChat);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendFriendChat();
  });

  btnExport.addEventListener('click', async () => {
    try {
      showToast('📸 正在生成战报图…');
      const snap = await KuroSkill.pet.captureSnapshot({ pose: winner === myColor ? 'cheer' : 'happy', width: 640, height: 420 }).catch(() => null);
      const poster = document.createElement('canvas');
      poster.width = 900;
      poster.height = 1120;
      const g = poster.getContext('2d');
      g.fillStyle = '#181424';
      g.fillRect(0, 0, 900, 1120);
      g.fillStyle = '#ede9fe';
      g.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText('🐾 KuroCat 双猫联机五子棋战报', 44, 68);
      g.fillStyle = '#a78bfa';
      g.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.fillText(turnEl.textContent + '  ·  累计胜 ' + stats.wins + ' / 负 ' + stats.losses, 44, 108);

      if (snap && snap.dataUrl) {
        await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            g.drawImage(img, 44, 134, 812, 290);
            resolve();
          };
          img.onerror = resolve;
          img.src = snap.dataUrl;
        });
      }
      g.drawImage(canvas, 130, 448, 640, 640);
      const dataUrl = poster.toDataURL('image/png');
      const saved = await KuroSkill.image.savePng(dataUrl, 'KuroCat-Gomoku-Victory.png');
      showToast('✅ 战报图已保存：' + (saved?.path || 'PNG'));
    } catch (err) {
      showToast('⚠️ 导出失败：' + (err.message || String(err)));
    }
  });

  async function boot() {
    const init = await KuroSkill.ready();
    room = init?.room || null;
    const savedStats = await KuroSkill.storage.get('gomoku_stats_v1').catch(() => null);
    if (savedStats && typeof savedStats.wins === 'number') {
      stats = savedStats;
    }
    statsPill.textContent = '胜 ' + stats.wins + ' · 负 ' + stats.losses;

    KuroSkill.visit.on('roomChanged', (nextRoom) => {
      room = nextRoom || null;
      if (room && room.autoJoined && !coopStarted) {
        resetBoard('coop', 2, true);
        showToast('🎮 已自动加入对局！好友执黑先手');
      }
      syncRoomUi();
    });

    KuroSkill.visit.on('invite', () => {
      inviteText.textContent = '🎮 ' + (room?.peer?.nick || '好友') + ' 邀请你开一局五子棋！';
      inviteBanner.classList.remove('hidden');
      void KuroSkill.pet.playSfx('notice').catch(() => {});
    });

    KuroSkill.visit.on('inviteReply', (ev) => {
      waitingInvite = false;
      if (ev && ev.accept) {
        resetBoard('coop', 1, true);
        showToast('🎉 好友已接受！你执黑先手');
        void KuroSkill.pet.react('happy', { durationMs: 2000 }).catch(() => {});
      } else {
        syncTurnLabel();
        showToast('😅 好友婉拒了邀请');
      }
    });

    KuroSkill.visit.on('inviteCancel', () => {
      inviteBanner.classList.add('hidden');
      showToast('好友取消了五子棋邀请');
    });

    KuroSkill.visit.on('msg', (p) => {
      if (!p || typeof p !== 'object') return;
      if (p.t === 'move' && typeof p.x === 'number' && typeof p.y === 'number') {
        const peerColor = myColor === 1 ? 2 : 1;
        if (!coopStarted) {
          mode = 'coop';
          coopStarted = true;
        }
        applyMove(p.y, p.x, peerColor, true);
      } else if (p.t === 'emote' && typeof p.id === 'string') {
        showToast('好友：' + (EMOTE_MAP[p.id] || '🐾'));
      } else if (p.t === 'chat' && typeof p.text === 'string' && room?.freeChatUnlocked) {
        showToast('好友：' + p.text.slice(0, 40), 4200);
      } else if (p.t === 'undo_req') {
        if (history.length > 0 && winner === 0) {
          const last = history.pop();
          if (last) {
            board[last.r][last.c] = 0;
            turn = last.color;
          }
          syncTurnLabel();
          drawBoard();
          void KuroSkill.visit.send({ t: 'undo_ok' }).catch(() => {});
          showToast('↩️ 已同意好友悔棋');
        }
      } else if (p.t === 'undo_ok') {
        if (history.length > 0 && winner === 0) {
          const last = history.pop();
          if (last) {
            board[last.r][last.c] = 0;
            turn = last.color;
          }
          syncTurnLabel();
          drawBoard();
          showToast('↩️ 好友同意了悔棋');
        }
      } else if (p.t === 'rematch') {
        const nextColor = p.hostColor === 1 ? 1 : 2;
        resetBoard('coop', nextColor, true);
        showToast('🔄 好友发起了新一局！');
      }
    });

    KuroSkill.visit.on('exit', () => {
      coopStarted = false;
      syncTurnLabel();
      showToast('👋 好友退出了五子棋窗口');
    });

    KuroSkill.visit.on('error', (err) => {
      showToast('⚠️ 联机提示：' + (err?.msg || err?.code || 'Error'), 4000);
    });

    syncRoomUi();
    if (room && room.autoJoined && !coopStarted) {
      resetBoard('coop', 2, true);
      showToast('🎮 已自动加入对局！好友执黑先手');
    } else {
      drawBoard();
    }
  }

  void boot();
})();
