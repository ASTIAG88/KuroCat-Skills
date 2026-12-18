(function () {
  'use strict';

  const statusEl = document.getElementById('status-text');
  const setStatus = (txt) => {
    if (statusEl) statusEl.textContent = txt;
  };

  let running = false;
  let pausedPrivacy = false;
  let rafId = 0;
  let lastTs = 0;
  let polling = false;

  // Cat physics & behavior state machine (strictly phase-accumulated!)
  let state = 'watch'; // watch | stalk | chase | catch
  let stateTimer = 0;
  let facing = 1;
  let vx = 0;
  let vy = 0;
  let catX = 0;
  let catY = 0;
  let hasPos = false;
  let turboEnergy = 0;
  let turboColorActive = false;
  let pulsePhase = 0;
  let catchCount = 0;
  let lastVfxAt = 0;

  let screen = {
    cursorX: 480,
    cursorY: 270,
    winX: 360,
    winY: 220,
    winW: 180,
    winH: 180,
    monitorLeft: 0,
    monitorTop: 0,
    monitorRight: 1920,
    monitorBottom: 1080,
    scaleFactor: 1,
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  async function syncLaserProp(turbo) {
    try {
      await KuroSkill.overlay.setCursorProp({
        style: 'laser',
        color: turbo ? '#22d3ee' : '#ff2e63',
        size: turbo ? 28 : 22,
      });
      turboColorActive = turbo;
    } catch {
      // ignore if released
    }
  }

  async function refreshScreen() {
    if (polling || !running || pausedPrivacy) return;
    polling = true;
    try {
      const next = await KuroSkill.stage.getScreenState();
      if (next && typeof next.cursorX === 'number') {
        screen = next;
        if (!hasPos) {
          catX = next.winX;
          catY = next.winY;
          hasPos = true;
        }
      }
    } catch {
      // ignore transient poll errors
    } finally {
      polling = false;
    }
  }

  function stepFrame(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;

    if (pausedPrivacy) {
      rafId = requestAnimationFrame(stepFrame);
      return;
    }

    void refreshScreen();

    // Decay turbo typing energy & strictly accumulate phase
    turboEnergy = Math.max(0, turboEnergy - dt * 0.45);
    const wantTurbo = turboEnergy > 0.35;
    if (wantTurbo !== turboColorActive) {
      void syncLaserProp(wantTurbo);
    }
    const oscFreq = wantTurbo ? 14.0 : 6.0;
    pulsePhase = (pulsePhase + dt * oscFreq) % (Math.PI * 2);

    const centerX = catX + screen.winW * 0.5;
    const centerY = catY + screen.winH * 0.55;
    const dx = screen.cursorX - centerX;
    const dy = screen.cursorY - centerY;
    const dist = Math.hypot(dx, dy);

    if (Math.abs(dx) > 18) {
      facing = dx >= 0 ? 1 : -1;
    }
    const gazeX = clamp(dx / 240, -1, 1);
    const gazeYUp = clamp(-dy / 220, -1, 1);

    stateTimer += dt;

    if (state === 'watch') {
      vx *= Math.exp(-9 * dt);
      vy *= Math.exp(-9 * dt);
      void KuroSkill.pet.playMotion('watch', {
        facing,
        gazeX,
        gazeYUp,
        progress: 0.5 + 0.5 * Math.sin(pulsePhase),
      });
      if (dist > 110 && stateTimer > 0.32) {
        state = 'stalk';
        stateTimer = 0;
        setStatus('蹲伏瞄准激光点中…');
      } else if (dist <= 65 && stateTimer > 0.45) {
        triggerCatch();
      }
    } else if (state === 'stalk') {
      vx *= Math.exp(-12 * dt);
      vy *= Math.exp(-12 * dt);
      const stalkDur = wantTurbo ? 0.42 : 0.72;
      const u = clamp(stateTimer / stalkDur, 0, 1);
      void KuroSkill.pet.playMotion('stalk', {
        facing,
        gazeX,
        gazeYUp,
        progress: u,
      });
      if (stateTimer >= stalkDur) {
        state = 'chase';
        stateTimer = 0;
        setStatus(wantTurbo ? '⚡ 霓虹加速扑抓！' : '全速追光中！');
        if (ts - lastVfxAt > 350) {
          lastVfxAt = ts;
          void KuroSkill.overlay.spawnVfx({
            kind: 'dust',
            x: facing > 0 ? 0.3 : 0.7,
            y: 0.78,
            color: '#f8fafc',
          });
        }
      }
    } else if (state === 'chase') {
      const maxSpeed = wantTurbo ? 980 : 660;
      const accel = wantTurbo ? 2600 : 1750;
      const nx = dist > 1 ? dx / dist : 0;
      const ny = dist > 1 ? dy / dist : 0;
      vx += nx * accel * dt;
      vy += ny * accel * dt;
      const spd = Math.hypot(vx, vy);
      if (spd > maxSpeed) {
        vx = (vx / spd) * maxSpeed;
        vy = (vy / spd) * maxSpeed;
      }
      catX += vx * dt;
      catY += vy * dt;

      const minX = screen.monitorLeft;
      const minY = screen.monitorTop;
      const maxX = Math.max(minX, screen.monitorRight - screen.winW);
      const maxY = Math.max(minY, screen.monitorBottom - screen.winH);
      let bonked = false;
      if (catX < minX) { catX = minX; vx = Math.abs(vx) * 0.35; bonked = true; }
      if (catX > maxX) { catX = maxX; vx = -Math.abs(vx) * 0.35; bonked = true; }
      if (catY < minY) { catY = minY; vy = Math.abs(vy) * 0.35; bonked = true; }
      if (catY > maxY) { catY = maxY; vy = -Math.abs(vy) * 0.35; bonked = true; }

      void KuroSkill.stage.moveTo(Math.round(catX), Math.round(catY));

      const velXNorm = clamp(vx / maxSpeed, -1, 1);
      const velYNorm = clamp(vy / maxSpeed, -1, 1);
      const preset = bonked ? 'bonk' : dist < 110 ? 'skid' : stateTimer < 0.25 ? 'pounce' : 'chase';
      void KuroSkill.pet.playMotion(preset, {
        facing,
        gazeX,
        gazeYUp,
        velX: velXNorm,
        velY: velYNorm,
        progress: clamp(stateTimer * 2.2, 0, 1),
      });

      if (bonked && ts - lastVfxAt > 400) {
        lastVfxAt = ts;
        void KuroSkill.overlay.spawnVfx({ kind: 'bonk', x: 0.5, y: 0.32, color: '#fde047' });
        void KuroSkill.pet.playSfx('land');
      }

      if (dist <= 64) {
        triggerCatch();
      } else if (stateTimer > 3.2) {
        state = 'watch';
        stateTimer = 0;
      }
    } else if (state === 'catch') {
      vx *= Math.exp(-10 * dt);
      vy *= Math.exp(-10 * dt);
      catX += vx * dt;
      catY += vy * dt;
      void KuroSkill.stage.moveTo(Math.round(catX), Math.round(catY));
      void KuroSkill.pet.playMotion('catch', {
        facing,
        gazeX,
        gazeYUp,
        progress: clamp(stateTimer / 0.85, 0, 1),
      });
      if (stateTimer > 0.85 && dist > 85) {
        state = 'watch';
        stateTimer = 0;
      }
    }

    rafId = requestAnimationFrame(stepFrame);
  }

  function triggerCatch() {
    state = 'catch';
    stateTimer = 0;
    catchCount += 1;
    setStatus('抓到激光点啦！累计 ' + catchCount + ' 次 ✨');
    void KuroSkill.overlay.spawnVfx({ kind: 'heart', x: 0.5, y: 0.36, color: '#fb7185' });
    void KuroSkill.pet.playSfx(catchCount % 3 === 0 ? 'meow' : 'purr');
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  async function boot() {
    try {
      await KuroSkill.ready();
      await KuroSkill.stage.acquire({ restoreOnRelease: true, hidePeripherals: true });
      await syncLaserProp(false);

      KuroSkill.pet.on('keyPulse', () => {
        if (!running || pausedPrivacy) return;
        turboEnergy = clamp(turboEnergy + 0.22, 0, 1.4);
      });

      KuroSkill.pet.on('interact', (ev) => {
        if (!running || pausedPrivacy) return;
        if (ev && (ev.zone === 'head' || ev.zone === 'chin' || ev.zone === 'treat')) {
          void KuroSkill.overlay.spawnVfx({ kind: 'heart', x: 0.5, y: 0.34, color: '#f472b6' });
          void KuroSkill.pet.playSfx('purr');
        }
      });

      KuroSkill.pet.on('privacyChanged', (ev) => {
        pausedPrivacy = Boolean(ev && ev.active);
        if (pausedPrivacy) {
          setStatus('密码隐私保护中，已暂停激光笔');
        }
      });

      KuroSkill.on('stageReleased', () => {
        stopLoop();
        setStatus('已退出激光笔互动');
      });

      running = true;
      lastTs = 0;
      rafId = requestAnimationFrame(stepFrame);
    } catch (err) {
      setStatus('启动失败：' + (err && err.message ? err.message : String(err)));
    }
  }

  void boot();
})();
