'use strict';

(function () {
  const E = window.BarrelClimbEngine;
  const A = window.BarrelClimbAudio;
  const STORE_KEY = 'barrel_climb_v1';
  const LANG_KEY = 'barrel_climb_lang';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const playCol = document.getElementById('playCol');
  const DIALOG = document.querySelector('dialog');
  const TOAST = document.getElementById('toast');
  const OVERLAY = document.getElementById('resultOverlay');

  const els = {
    version: document.getElementById('version'),
    activeVersion: document.getElementById('activeVersion'),
    scoreVal: document.getElementById('scoreVal'),
    bestVal: document.getElementById('bestVal'),
    stageVal: document.getElementById('stageVal'),
    livesVal: document.getElementById('livesVal'),
    mScore: document.getElementById('mScore'),
    mBest: document.getElementById('mBest'),
    mStage: document.getElementById('mStage'),
    mLives: document.getElementById('mLives'),
    btnLeft: document.getElementById('btnLeft'),
    btnRight: document.getElementById('btnRight'),
    btnUp: document.getElementById('btnUp'),
    btnDown: document.getElementById('btnDown'),
    btnJump: document.getElementById('btnJump'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    fsExitBtn: document.getElementById('fsExitBtn'),
    restartBtn: document.getElementById('restartBtn'),
    mRestartBtn: document.getElementById('mRestartBtn'),
    themeBtn: document.getElementById('themeBtn'),
    mThemeBtn: document.getElementById('mThemeBtn'),
    soundBtn: document.getElementById('soundBtn'),
    mSoundBtn: document.getElementById('mSoundBtn'),
    shareBtn: document.getElementById('shareBtn'),
    mShareBtn: document.getElementById('mShareBtn'),
    help: document.getElementById('help'),
    mHelpBtn: document.getElementById('mHelpBtn'),
    closeHelp: document.getElementById('close'),
    language: document.getElementById('language'),
    feedback: document.getElementById('feedback'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlayDesc: document.getElementById('overlayDesc'),
    overlayPrimaryBtn: document.getElementById('overlayPrimaryBtn'),
    overlayShareBtn: document.getElementById('overlayShareBtn')
  };

  let curLang = 'zh-TW';
  let bestScore = 0;
  let theme = 'steel';
  let muted = false;
  let state = E.createInitialState({ stage: 1 });
  let lastTs = 0;
  let acc = 0;
  let toastTimer = 0;
  const input = { left: false, right: false, up: false, down: false, jump: false };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (typeof d.best === 'number') bestScore = d.best;
        if (d.theme === 'geo' || d.theme === 'steel') theme = d.theme;
        if (typeof d.muted === 'boolean') muted = d.muted;
      }
    } catch {}
    document.body.dataset.theme = theme;
    A.setMuted(muted);
  }

  function savePrefs() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ best: bestScore, theme, muted })); } catch {}
  }

  function detectLang() {
    const qs = new URLSearchParams(location.search).get('lang');
    if (qs && messages[qs]) return qs;
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && saved !== 'auto' && messages[saved]) return saved;
    } catch {}
    const nav = (navigator.language || 'en').toLowerCase();
    if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-hant')) return 'zh-TW';
    if (nav.startsWith('zh')) return 'zh-CN';
    const base = nav.split('-')[0];
    return messages[base] ? base : 'en';
  }

  function t(key) {
    return (messages[curLang] && messages[curLang][key]) || (messages.en && messages.en[key]) || '';
  }

  function showToast(msg) {
    TOAST.textContent = msg;
    try {
      if (typeof TOAST.showPopover === 'function') {
        if (TOAST.matches(':popover-open')) TOAST.hidePopover();
        TOAST.showPopover();
      }
    } catch {}
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      try { if (typeof TOAST.hidePopover === 'function' && TOAST.matches(':popover-open')) TOAST.hidePopover(); } catch {}
    }, 2000);
  }

  function applyI18n() {
    document.documentElement.lang = curLang;
    document.documentElement.dir = curLang === 'ar' ? 'rtl' : 'ltr';
    const title = t('appTitle');
    document.title = title === 'Girder Climber' ? title : `${title} — Girder Climber`;
    document.querySelectorAll('[data-text]').forEach((node) => {
      const key = node.getAttribute('data-text');
      if (key) node.textContent = t(key);
    });
    if (els.feedback) {
      els.feedback.href = `https://peterkuo.github.io/webApps/feedback/?app=barrel-climb&lang=${encodeURIComponent(curLang)}`;
    }
    const more = document.getElementById('moreApps');
    if (more) more.setAttribute('aria-label', t('moreAppsAria'));
    updateSoundLabels();
    updateFullscreenLabel();
    if (els.language && els.language.options.length > 0) {
      els.language.options[0].textContent = `${t('auto')} (${messages[curLang].name})`;
    }
    syncOverlayText();
  }

  function initLanguageAndDialog() {
    const ver = (typeof RELEASE === 'string' && RELEASE) ? RELEASE : 'v001';
    if (els.version) els.version.textContent = ver;
    if (els.activeVersion) els.activeVersion.textContent = ver;

    if (els.language) {
      els.language.innerHTML = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = 'auto';
      autoOpt.textContent = t('auto');
      els.language.appendChild(autoOpt);
      Object.keys(messages).forEach((code) => {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = messages[code].name || code;
        els.language.appendChild(opt);
      });
      let saved = 'auto';
      try { saved = localStorage.getItem(LANG_KEY) || 'auto'; } catch {}
      curLang = detectLang();
      els.language.value = (saved !== 'auto' && messages[saved]) ? saved : 'auto';
      els.language.addEventListener('change', () => {
        const val = els.language.value;
        try { localStorage.setItem(LANG_KEY, val); } catch {}
        curLang = val === 'auto' ? detectLang() : val;
        applyI18n();
      });
    } else {
      curLang = detectLang();
    }

    applyI18n();

    const openHelp = () => {
      resetInput();
      A.pauseBgm();
      if (DIALOG && typeof DIALOG.showModal === 'function' && !DIALOG.open) DIALOG.showModal();
    };
    els.help.addEventListener('click', openHelp);
    els.mHelpBtn.addEventListener('click', openHelp);
    els.closeHelp.addEventListener('click', () => { if (DIALOG && DIALOG.open) DIALOG.close(); });
    DIALOG.addEventListener('click', (e) => { if (e.target === DIALOG) DIALOG.close(); });
    DIALOG.addEventListener('close', () => { A.resumeBgm(); });
  }

  function updateSoundLabels() {
    els.soundBtn.textContent = muted ? t('soundOff') : t('soundOn');
    els.mSoundBtn.textContent = muted ? '🔇' : '🔊';
  }

  function updateFullscreenLabel() {
    const supported = Boolean(document.fullscreenEnabled && playCol && typeof playCol.requestFullscreen === 'function');
    if (els.fullscreenBtn) {
      els.fullscreenBtn.hidden = !supported;
      els.fullscreenBtn.textContent = document.fullscreenElement ? t('exitFullscreen') : t('fullscreen');
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenEnabled || !playCol) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else playCol.requestFullscreen().catch(() => {});
  }

  function resetInput() {
    input.left = false;
    input.right = false;
    input.up = false;
    input.down = false;
    input.jump = false;
  }

  function syncHud() {
    if (state.score > bestScore) {
      bestScore = state.score;
      savePrefs();
    }
    els.scoreVal.textContent = String(state.score);
    els.bestVal.textContent = String(bestScore);
    els.stageVal.textContent = String(state.stage);
    els.livesVal.textContent = String(state.lives);
    els.mScore.textContent = String(state.score);
    els.mBest.textContent = String(bestScore);
    els.mStage.textContent = String(state.stage);
    els.mLives.textContent = String(state.lives);
  }

  function syncOverlayText() {
    if (state.status === 'stageclear') {
      els.overlayTitle.textContent = t('stageClearTitle');
      els.overlayDesc.textContent = `${t('stageLabel')} ${state.stage} · ${t('scoreLabel')} ${state.score}`;
      els.overlayPrimaryBtn.textContent = t('nextStageBtn');
      OVERLAY.hidden = false;
    } else if (state.status === 'gameover') {
      els.overlayTitle.textContent = t('gameOverTitle');
      els.overlayDesc.textContent = `${t('stageLabel')} ${state.stage} · ${t('scoreLabel')} ${state.score} · ${t('bestLabel')} ${bestScore}`;
      els.overlayPrimaryBtn.textContent = t('restart');
      OVERLAY.hidden = false;
    } else {
      OVERLAY.hidden = true;
    }
  }

  function restartGame() {
    A.unlock();
    state = E.createInitialState({ stage: 1 });
    resetInput();
    syncHud();
    syncOverlayText();
  }

  function handleOverlayPrimary() {
    A.unlock();
    state = state.status === 'stageclear' ? E.nextStage(state) : E.createInitialState({ stage: 1 });
    resetInput();
    syncHud();
    syncOverlayText();
  }

  async function doShare() {
    const shareText = `${t('appTitle')} — ${t('stageLabel')} ${state.stage} | ${t('scoreLabel')} ${state.score} (${t('bestLabel')} ${bestScore})`;
    const shareUrl = location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: t('appTitle'), text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const payload = `${shareText}\n${shareUrl}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(payload);
        showToast(t('shareCopied'));
        return;
      } catch {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(ok ? t('shareCopied') : t('shareFailed'));
    } catch {
      showToast(t('shareFailed'));
    }
  }

  function draw() {
    const isGeo = theme === 'geo';
    ctx.fillStyle = isGeo ? '#f8fafc' : '#07050f';
    ctx.fillRect(0, 0, E.W, E.H);

    // Steel girders
    for (const d of E.DECKS) {
      ctx.fillStyle = isGeo ? '#dc2626' : '#e11d48';
      ctx.fillRect(d.x1, d.y, d.x2 - d.x1, 10);
      ctx.strokeStyle = isGeo ? '#fecaca' : '#fda4af';
      ctx.lineWidth = 1.2;
      for (let x = d.x1 + 8; x < d.x2 - 8; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, d.y);
        ctx.lineTo(x + 8, d.y + 10);
        ctx.stroke();
      }
    }

    // Ladders
    ctx.strokeStyle = isGeo ? '#0284c7' : '#38bdf8';
    ctx.lineWidth = 2.2;
    for (const l of E.LADDERS) {
      ctx.beginPath();
      ctx.moveTo(l.x - 7, l.yTop);
      ctx.lineTo(l.x - 7, l.yBot);
      ctx.moveTo(l.x + 7, l.yTop);
      ctx.lineTo(l.x + 7, l.yBot);
      for (let y = l.yTop + 8; y < l.yBot; y += 10) {
        ctx.moveTo(l.x - 7, y);
        ctx.lineTo(l.x + 7, y);
      }
      ctx.stroke();
    }

    // Top-left mechanical barrel crane
    ctx.fillStyle = isGeo ? '#475569' : '#64748b';
    ctx.fillRect(26, 36, 34, 38);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(32, 42, 22, 10);

    // Top-right golden bell goal
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(E.GOAL.x, E.GOAL.y, 12, Math.PI, 0);
    ctx.lineTo(E.GOAL.x + 14, E.GOAL.y + 10);
    ctx.lineTo(E.GOAL.x - 14, E.GOAL.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(E.GOAL.x, E.GOAL.y + 11, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Power mallet pickup
    if (!state.mallet.taken) {
      ctx.save();
      ctx.translate(state.mallet.x, state.mallet.y);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-9, -9, 18, 9);
      ctx.fillStyle = isGeo ? '#334155' : '#e2e8f0';
      ctx.fillRect(-2, 0, 4, 12);
      ctx.restore();
    }

    // Rolling barrels
    for (const b of state.barrels) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, 0); ctx.lineTo(6, 0);
      ctx.moveTo(0, -6); ctx.lineTo(0, 6);
      ctx.stroke();
      ctx.restore();
    }

    // Smash sparks
    for (const sp of state.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life * 3);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * (1.2 - sp.life), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player climber (original safety-helmet engineer)
    const p = state.player;
    const blink = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.translate(p.x, p.y);
    // Body
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-6, -15, 12, 11);
    // Legs
    ctx.fillStyle = isGeo ? '#1e293b' : '#cbd5e1';
    ctx.fillRect(-5, -4, 4, 4);
    ctx.fillRect(1, -4, 4, 4);
    // Hard hat
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -18, 6.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-7, -18, 14, 2.5);
    // Active power mallet aura
    if (p.malletTimer > 0) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -12, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'jump') A.jump();
      else if (ev.type === 'vault') A.vault();
      else if (ev.type === 'mallet') A.mallet();
      else if (ev.type === 'smash') A.smash();
      else if (ev.type === 'hit') A.hit();
      else if (ev.type === 'stageclear') A.stageClear();
    }
  }

  function tick(ts) {
    if (DIALOG && DIALOG.open) {
      lastTs = 0;
      draw();
      requestAnimationFrame(tick);
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    acc += dt;
    while (acc >= E.FIXED_DT) {
      const prevStatus = state.status;
      E.stepFixed(state, input, E.FIXED_DT);
      handleEvents(state.events);
      if (state.status !== prevStatus) syncOverlayText();
      acc -= E.FIXED_DT;
    }
    syncHud();
    draw();
    requestAnimationFrame(tick);
  }

  function bindHold(el, key) {
    if (!el) return;
    const down = (e) => { e.preventDefault(); A.unlock(); input[key] = true; };
    const up = () => { input[key] = false; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
  bindHold(els.btnLeft, 'left');
  bindHold(els.btnRight, 'right');
  bindHold(els.btnUp, 'up');
  bindHold(els.btnDown, 'down');
  bindHold(els.btnJump, 'jump');

  window.addEventListener('keydown', (e) => {
    if (DIALOG && DIALOG.open) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    A.unlock();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = true;
    if (e.code === 'Space') input.jump = true;
    if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = false;
    if (e.code === 'Space') input.jump = false;
  });

  window.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetInput(); });
  document.addEventListener('fullscreenchange', updateFullscreenLabel);

  document.querySelectorAll('button').forEach((btn) => {
    if (!btn.closest('dialog')) btn.addEventListener('click', () => btn.blur());
  });

  els.fullscreenBtn.addEventListener('click', toggleFullscreen);
  els.fsExitBtn.addEventListener('click', toggleFullscreen);
  els.restartBtn.addEventListener('click', restartGame);
  els.mRestartBtn.addEventListener('click', restartGame);
  els.overlayPrimaryBtn.addEventListener('click', handleOverlayPrimary);
  els.shareBtn.addEventListener('click', doShare);
  els.mShareBtn.addEventListener('click', doShare);
  els.overlayShareBtn.addEventListener('click', doShare);

  const toggleTheme = () => {
    theme = theme === 'steel' ? 'geo' : 'steel';
    document.body.dataset.theme = theme;
    savePrefs();
  };
  els.themeBtn.addEventListener('click', toggleTheme);
  els.mThemeBtn.addEventListener('click', toggleTheme);

  const toggleSound = () => {
    muted = !muted;
    A.setMuted(muted);
    savePrefs();
    updateSoundLabels();
  };
  els.soundBtn.addEventListener('click', toggleSound);
  els.mSoundBtn.addEventListener('click', toggleSound);

  loadPrefs();
  initLanguageAndDialog();
  syncHud();
  syncOverlayText();
  requestAnimationFrame(tick);
})();

/* Retro Encyclopedia Fullscreen Max-Fill Fit v2 */
;(function () {
  function fitFsCanvas() {
    const fsEl = document.fullscreenElement;
    const all = document.querySelectorAll('canvas:not(#contactSheet)');
    if (!fsEl) {
      all.forEach(function (cv) {
        cv.style.removeProperty('width');
        cv.style.removeProperty('height');
      });
      return;
    }
    const cv = fsEl.querySelector('canvas:not(#contactSheet)');
    if (!cv) return;
    const wrap = cv.parentElement || fsEl;
    const availW = Math.max(100, wrap.clientWidth);
    const availH = Math.max(100, wrap.clientHeight);
    const cw = cv.width || 480;
    const ch = cv.height || 320;
    const scale = Math.min(availW / cw, availH / ch);
    cv.style.setProperty('width', Math.floor(cw * scale) + 'px', 'important');
    cv.style.setProperty('height', Math.floor(ch * scale) + 'px', 'important');
  }
  function scheduleFit() {
    fitFsCanvas();
    requestAnimationFrame(fitFsCanvas);
    setTimeout(fitFsCanvas, 120);
  }
  document.addEventListener('fullscreenchange', scheduleFit);
  window.addEventListener('resize', function () {
    if (document.fullscreenElement) fitFsCanvas();
  });
})();
