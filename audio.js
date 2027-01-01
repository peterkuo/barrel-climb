'use strict';

(function (root) {
  let ctx = null;
  let muted = false;
  let unlocked = false;
  let bgmTimer = 0;
  let bgmStep = 0;
  // Punchy 1981 industrial platformer bassline
  const BGM_BASS = [147, 0, 175, 196, 220, 0, 196, 175, 147, 0, 131, 147, 175, 0, 165, 0];

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof AudioContext !== 'undefined') {
      try { ctx = new AudioContext(); } catch { return null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'square', gainVal = 0.06, endFreq = null, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function startBgm() {
    if (muted || !unlocked || bgmTimer || typeof setInterval !== 'function') return;
    bgmTimer = setInterval(() => {
      if (muted || (typeof document !== 'undefined' && document.hidden)) return;
      const ac = ensureContext();
      if (!ac) return;
      const f = BGM_BASS[bgmStep % BGM_BASS.length];
      if (f) tone(f, 0.1, 'square', 0.02);
      bgmStep = (bgmStep + 1) % BGM_BASS.length;
    }, 170);
  }
  function stopBgm() { if (bgmTimer) clearInterval(bgmTimer); bgmTimer = 0; }

  const api = {
    setMuted(val) { muted = Boolean(val); if (muted) stopBgm(); else if (unlocked) startBgm(); },
    pauseBgm() { stopBgm(); },
    resumeBgm() { if (!muted && unlocked) startBgm(); },
    unlock() { unlocked = true; ensureContext(); startBgm(); },
    jump() { tone(260, 0.12, 'square', 0.06, 560); },
    vault() { tone(660, 0.07, 'square', 0.06, 880); },
    mallet() { tone(440, 0.07, 'square', 0.07, null, 0); tone(660, 0.11, 'square', 0.08, null, 0.07); },
    smash() { tone(180, 0.14, 'sawtooth', 0.09, 60); },
    hit() { tone(220, 0.28, 'sawtooth', 0.1, 70); },
    stageClear() {
      tone(523, 0.08, 'square', 0.07, null, 0);
      tone(659, 0.08, 'square', 0.07, null, 0.09);
      tone(784, 0.08, 'square', 0.07, null, 0.18);
      tone(1046, 0.2, 'square', 0.08, null, 0.27);
    },
    release() {
      stopBgm();
      if (!ctx) return;
      try {
        if (typeof ctx.close === 'function') ctx.close().catch(() => {});
        else if (typeof ctx.suspend === 'function') ctx.suspend().catch(() => {});
      } catch {}
      ctx = null;
    }
  };

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('pagehide', () => api.release());
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BarrelClimbAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
