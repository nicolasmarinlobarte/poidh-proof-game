/* PROOF! — a 90-second poidh arcade.
   Catch real photo proof, tap out AI fakes, bank 30 pics.
   Vanilla JS, canvas, no dependencies, no network. */
(() => {
  'use strict';

  /* ============================================================
     Constants & helpers
     ============================================================ */

  const RUN_SECONDS = 90;
  const GOAL_PICS = 30;
  const MAX_STRIKES = 3;
  const MAX_PARTICLES = 240;
  const STORE_BEST = 'poidh1584.best.v1';
  const STORE_MUTE = 'poidh1584.mute.v1';

  const MONO = 'ui-monospace, "SFMono-Regular", "Cascadia Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';
  const DISPLAY = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif';

  const TAU = Math.PI * 2;
  const C = {
    ink: '#0b0b0c',
    ink2: '#151517',
    paper: '#f2eee3',
    paperDim: '#a9a294',
    acid: '#e8ff3c',
    red: '#ff4030',
    redDeep: '#8f1710',
    white: '#ffffff'
  };

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (low, high) => low + Math.random() * (high - low);
  const pick = (list) => list[(Math.random() * list.length) | 0];
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const pad2 = (n) => String(n).padStart(2, '0');

  function timeText(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }

  function readStore(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* storage can be private, full or disabled — the game still runs. */
    }
  }

  function seededRandom(seed) {
    let t = seed >>> 0;
    return function next() {
      t += 0x6d2b79f5;
      let r = t;
      r = Math.imul(r ^ (r >>> 15), r | 1);
      r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rr(g, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.arcTo(x + w, y, x + w, y + h, radius);
    g.arcTo(x + w, y + h, x, y + h, radius);
    g.arcTo(x, y + h, x, y, radius);
    g.arcTo(x, y, x + w, y, radius);
    g.closePath();
  }

  function fitText(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = String(text);
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  }

  /* ============================================================
     Persistence & preferences
     ============================================================ */

  let bestScore = 0;
  const storedBest = readStore(STORE_BEST, 0);
  if (typeof storedBest === 'number' && Number.isFinite(storedBest) && storedBest > 0) {
    bestScore = Math.floor(storedBest);
  }

  let muted = readStore(STORE_MUTE, false) === true;

  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = !!(motionQuery && motionQuery.matches);
  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (event) => {
      reduceMotion = event.matches;
    });
  }

  /* ============================================================
     Photo scene data
     ============================================================ */

  const REAL_PHOTOS = [
    { emoji: '🛹', subject: 'DOG ON A SKATEBOARD', place: 'VENICE · 6:12 PM', sky: ['#f7c36b', '#c96c3e'], ground: '#3a2620' },
    { emoji: '🌮', subject: 'TACO TUESDAY, 2AM', place: 'KITCHEN FLOOR', sky: ['#f3a95a', '#8f3f24'], ground: '#2c1a12' },
    { emoji: '🐈', subject: 'CAT IN A BOX', place: 'LIVING ROOM', sky: ['#d8bd8f', '#8a6a49'], ground: '#3b2c1f' },
    { emoji: '🍕', subject: 'LAST SLICE CLAIMED', place: 'OFFICE · 12:49 PM', sky: ['#f6b25f', '#b4502b'], ground: '#332016' },
    { emoji: '🌇', subject: 'NO FILTER SUNSET', place: 'ROOFTOP · 8:03 PM', sky: ['#f19a63', '#7c3a44'], ground: '#241a22' },
    { emoji: '🦆', subject: 'DUCK CROSSING', place: 'PARK POND', sky: ['#b6cfae', '#5f7f62'], ground: '#2c3a2b' },
    { emoji: '🎸', subject: 'GARAGE BAND, LIVE', place: 'BASEMENT', sky: ['#d69b62', '#5f3124'], ground: '#221410' },
    { emoji: '🧋', subject: 'BOBA, EXTRA ICE', place: 'CORNER SHOP', sky: ['#e4b48f', '#8f5f4a'], ground: '#3a241b' },
    { emoji: '🐸', subject: 'FROG ON THE PATIO', place: 'BACKYARD', sky: ['#b3cf93', '#527052'], ground: '#253425' },
    { emoji: '🎂', subject: 'CAKE, ONE CANDLE', place: 'OFFICE KITCHEN', sky: ['#f3c8ad', '#b06c61'], ground: '#38221f' },
    { emoji: '🚲', subject: 'BIKE ON THE ROOF', place: 'DOWNTOWN', sky: ['#a9c4d4', '#5a7487'], ground: '#243039' },
    { emoji: '🥑', subject: 'AVOCADO TOAST', place: 'BRUNCH · 11:58 AM', sky: ['#d5d9a0', '#7d8a52'], ground: '#2d3320' },
    { emoji: '🪩', subject: 'DISCO AT 3AM', place: 'THE KITCHEN', sky: ['#e8c56b', '#6e4a63'], ground: '#241826' },
    { emoji: '🐢', subject: 'TURTLE, LATE AGAIN', place: 'CROSSWALK', sky: ['#b9d1c5', '#577b6c'], ground: '#20312b' }
  ];

  const FAKE_PHOTOS = [
    { emoji: '🐕', subject: 'DOG WITH 6 FINGERS', place: 'NO EXIF · GENERATED' },
    { emoji: '🖐️', subject: 'PERFECT HANDS, 0 PORES', place: 'SYNTHETIC · SEED 8841' },
    { emoji: '🍝', subject: 'SPAGHETTI, HANDS MERGED', place: 'NO CAMERA DATA' },
    { emoji: '🏖️', subject: 'BEACH: THREE SUNS', place: 'LIGHTING: WRONG' },
    { emoji: '🐈', subject: 'CAT WITH TWO TAILS', place: 'SYNTHETIC · SEED 1584' },
    { emoji: '☕', subject: 'CUP FLOATS. NO SHADOW.', place: 'NO EXIF · GENERATED' },
    { emoji: '👀', subject: 'EYES: SEVEN, ALL OPEN', place: 'TOO MANY TEETH' },
    { emoji: '🚪', subject: 'DOOR OPENS TO ITSELF', place: 'PHYSICS: NOPE' },
    { emoji: '🍔', subject: 'BURGER SIGNED “P0IDH”', place: 'TEXT: MANGLED' },
    { emoji: '🦆', subject: 'DUCK, LABELED “DUKC”', place: 'SYNTHETIC · SEED 0042' }
  ];

  /* ============================================================
     DOM
     ============================================================ */

  const $ = (id) => document.getElementById(id);
  const play = $('play');
  const canvas = $('gameCanvas');
  const ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
  const toastEl = $('toast');
  const liveEl = $('liveRegion');
  const hudProof = $('proofValue');
  const hudScore = $('scoreValue');
  const hudClock = $('clockValue');
  const hudBar = $('goalBar');
  const hudLives = $('lives');
  const goalTotal = $('goalTotal');
  const clockCell = hudClock ? hudClock.closest('.hud__cell--clock') : null;

  const screenEls = {
    menu: $('screenMenu'),
    howto: $('screenHowto'),
    pause: $('screenPause'),
    over: $('screenOver')
  };

  const buttons = {
    start: $('startBtn'),
    howto: $('howtoBtn'),
    closeHow: $('closeHowBtn'),
    gotIt: $('gotItBtn'),
    resume: $('resumeBtn'),
    pauseRestart: $('pauseRestartBtn'),
    pauseHow: $('pauseHowBtn'),
    quit: $('quitBtn'),
    again: $('againBtn'),
    overHow: $('overHowBtn'),
    overMenu: $('overMenuBtn'),
    mute: $('muteBtn'),
    pause: $('pauseBtn')
  };

  const labels = {
    menuBest: $('menuBest'),
    pauseClock: $('pauseClock'),
    resultKicker: $('resultKicker'),
    resultStamp: $('resultStamp'),
    resultTitle: $('resultTitle'),
    resultSub: $('resultSub'),
    finalScore: $('finalScore'),
    statPics: $('statPics'),
    statStreak: $('statStreak'),
    statRejects: $('statRejects'),
    statStrikes: $('statStrikes'),
    resultBest: $('resultBest'),
    newBest: $('newBestBadge')
  };

  /* ============================================================
     Sound — tiny WebAudio kit, no files
     ============================================================ */

  const Sound = (() => {
    let actx = null;
    let master = null;
    let noiseBuffer = null;

    function ensure() {
      if (actx) {
        if (actx.state === 'suspended') actx.resume().catch(() => {});
        return actx;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        actx = new AudioCtx();
        master = actx.createGain();
        master.gain.value = muted ? 0 : 0.42;
        const comp = actx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 24;
        comp.ratio.value = 6;
        master.connect(comp);
        comp.connect(actx.destination);
        const length = Math.floor(actx.sampleRate * 0.35);
        noiseBuffer = actx.createBuffer(1, length, actx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
        if (actx.state === 'suspended') actx.resume().catch(() => {});
        return actx;
      } catch (error) {
        actx = null;
        master = null;
        noiseBuffer = null;
        return null;
      }
    }

    function tone(freq, dur, options = {}) {
      if (muted) return;
      const audio = ensure();
      if (!audio) return;
      const start = audio.currentTime + (options.delay || 0);
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = options.type || 'sine';
      const from = Math.max(25, freq);
      oscillator.frequency.setValueAtTime(from, start);
      if (options.slide) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(25, from + options.slide), start + dur);
      }
      const volume = Math.max(0.0002, options.vol == null ? 0.12 : options.vol);
      gain.gain.setValueAtTime(0.0002, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + (options.attack || 0.004));
      gain.gain.exponentialRampToValueAtTime(0.0002, start + dur);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + dur + 0.03);
    }

    function noise(dur, options = {}) {
      if (muted) return;
      const audio = ensure();
      if (!audio || !noiseBuffer) return;
      const start = audio.currentTime + (options.delay || 0);
      const source = audio.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = audio.createBiquadFilter();
      filter.type = options.type || 'bandpass';
      filter.frequency.value = options.freq || 1400;
      filter.Q.value = 0.8;
      const gain = audio.createGain();
      const volume = Math.max(0.0002, options.vol == null ? 0.12 : options.vol);
      gain.gain.setValueAtTime(0.0002, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0002, start + dur);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(start);
      source.stop(start + dur + 0.03);
    }

    return {
      init: ensure,
      setMuted(value) {
        if (master && actx) {
          try {
            master.gain.setTargetAtTime(value ? 0 : 0.42, actx.currentTime, 0.015);
          } catch (error) {
            /* noop */
          }
        }
      },
      ui() {
        tone(640, 0.045, { type: 'square', vol: 0.035 });
      },
      start() {
        noise(0.11, { vol: 0.13, freq: 1300, type: 'highpass' });
        tone(280, 0.16, { type: 'triangle', vol: 0.09, slide: 220 });
      },
      claim(level) {
        noise(0.055, { vol: 0.12, freq: 2400, type: 'highpass' });
        const base = 500 + Math.min(10, level) * 22;
        tone(base, 0.085, { type: 'triangle', vol: 0.12, delay: 0.01 });
        tone(base * 1.5, 0.1, { type: 'sine', vol: 0.08, delay: 0.055 });
      },
      reject() {
        noise(0.08, { vol: 0.14, freq: 700, type: 'lowpass' });
        tone(155, 0.1, { type: 'square', vol: 0.08, slide: -70 });
      },
      bad() {
        tone(250, 0.24, { type: 'sawtooth', vol: 0.1, slide: -185 });
        noise(0.2, { vol: 0.14, freq: 900, type: 'lowpass', delay: 0.02 });
      },
      miss() {
        tone(175, 0.12, { type: 'sine', vol: 0.05, slide: -55 });
      },
      gold() {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
          tone(freq, 0.16, { type: 'triangle', vol: 0.09, delay: index * 0.07 });
        });
        noise(0.14, { vol: 0.06, freq: 3200, type: 'highpass' });
      },
      goal() {
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
          tone(freq, 0.2, { type: 'triangle', vol: 0.08, delay: index * 0.085 });
        });
      },
      tick() {
        tone(1180, 0.03, { type: 'square', vol: 0.02 });
      },
      end(win) {
        const notes = win ? [392, 523.25, 659.25, 783.99] : [349.23, 293.66, 233.08, 174.61];
        notes.forEach((freq, index) => {
          tone(freq, 0.22, { type: 'triangle', vol: 0.085, delay: index * 0.1 });
        });
      }
    };
  })();

  /* ============================================================
     State
     ============================================================ */

  const state = {
    phase: 'menu',
    screen: 'menu',
    howtoReturn: 'menu',
    elapsed: 0,
    score: 0,
    pics: 0,
    strikes: 0,
    streak: 0,
    bestStreak: 0,
    rejects: 0,
    goalReached: false,
    goalStamp: 0,
    milestone: 0,
    spawnIn: 0.45,
    goldenIn: 10,
    demoIn: 1.2,
    cards: [],
    particles: [],
    popups: [],
    shake: 0,
    flash: 0,
    flashColor: C.paper,
    toastTime: 0,
    endTimer: 0,
    endReason: '',
    endWin: false,
    newBest: false,
    guard: 0,
    cardSeq: 0,
    lastPhoto: null,
    lastFake: null,
    keys: { left: false, right: false },
    lastClock: '',
    lastWhole: -1,
    bgCanvas: null,
    frame: { x: 0, y: 0, w: 96, h: 65, target: 0, danger: 0 }
  };

  const view = { w: 1, h: 1, dpr: 1 };
  const activePointers = new Set();

  /* ============================================================
     UI plumbing
     ============================================================ */

  function applyMuteUI() {
    if (!buttons.mute) return;
    buttons.mute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    buttons.mute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }

  function toggleMute() {
    muted = !muted;
    writeStore(STORE_MUTE, muted);
    if (!muted) Sound.init();
    Sound.setMuted(muted);
    applyMuteUI();
    Sound.ui();
  }

  function announce(text) {
    if (liveEl) liveEl.textContent = text;
  }

  function showToast(text, tone = 'plain', seconds = 2.2) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.dataset.tone = tone;
    toastEl.classList.add('is-on');
    state.toastTime = seconds;
  }

  function hideToast() {
    if (!toastEl) return;
    toastEl.classList.remove('is-on');
    state.toastTime = 0;
  }

  function updateBestLabels() {
    const text = `${fmt(bestScore)} PTS`;
    if (labels.menuBest) labels.menuBest.textContent = text;
    if (labels.resultBest) labels.resultBest.textContent = text;
  }

  function buildLives() {
    if (!hudLives) return;
    hudLives.innerHTML = '';
    for (let i = 0; i < MAX_STRIKES; i += 1) {
      const chip = document.createElement('span');
      chip.className = 'life';
      chip.setAttribute('aria-hidden', 'true');
      hudLives.appendChild(chip);
    }
  }

  function renderLives() {
    if (!hudLives) return;
    Array.from(hudLives.children).forEach((chip, index) => {
      chip.classList.toggle('is-lost', index < state.strikes);
    });
    hudLives.setAttribute('aria-label', `${MAX_STRIKES - state.strikes} of ${MAX_STRIKES} strikes left`);
  }

  function updateClockHud(force = false) {
    if (!hudClock) return;
    const left = Math.max(0, RUN_SECONDS - state.elapsed);
    const text = timeText(left);
    if (force || text !== state.lastClock) {
      state.lastClock = text;
      hudClock.textContent = text;
    }
    const urgent = state.phase === 'playing' && left <= 15 && left > 0;
    if (clockCell) clockCell.classList.toggle('is-urgent', urgent);
    if (urgent) {
      const whole = Math.ceil(left);
      if (whole !== state.lastWhole) {
        state.lastWhole = whole;
        if (whole <= 5 && whole > 0) Sound.tick();
      }
    } else if (force) {
      state.lastWhole = Math.ceil(left);
    }
  }

  function updateHud() {
    if (hudProof) hudProof.textContent = String(state.pics);
    if (hudScore) hudScore.textContent = `${fmt(state.score)} PTS`;
    if (hudBar) {
      hudBar.style.width = `${(clamp(state.pics / GOAL_PICS, 0, 1) * 100).toFixed(1)}%`;
      hudBar.classList.toggle('is-complete', state.pics >= GOAL_PICS);
    }
    renderLives();
    updateClockHud(true);
  }

  function setPhase(phase) {
    state.phase = phase;
    document.body.dataset.phase = phase;
    syncPauseButton();
  }

  function syncPauseButton() {
    if (!buttons.pause) return;
    const howtoOpen = screenEls.howto ? !screenEls.howto.hidden : false;
    const allowed = (state.phase === 'playing' || state.phase === 'paused') && !howtoOpen;
    buttons.pause.disabled = !allowed;
    buttons.pause.setAttribute('aria-label', state.phase === 'paused' ? 'Resume run' : 'Pause run');
  }

  function showScreen(name, moveFocus = true) {
    Object.keys(screenEls).forEach((key) => {
      if (screenEls[key]) screenEls[key].hidden = key !== name;
    });
    state.screen = name || null;
    document.body.dataset.screen = name || 'game';
    syncPauseButton();
    if (!name || !moveFocus) return;
    const focusMap = {
      menu: buttons.start,
      howto: buttons.gotIt,
      pause: buttons.resume,
      over: buttons.again
    };
    const target = focusMap[name];
    if (target) {
      requestAnimationFrame(() => {
        try {
          target.focus({ preventScroll: true });
        } catch (error) {
          target.focus();
        }
      });
    }
  }

  function openHowto() {
    if (!screenEls.howto || !screenEls.howto.hidden) return;
    state.howtoReturn = state.phase === 'paused' ? 'pause' : state.phase === 'over' ? 'over' : 'menu';
    hideToast();
    showScreen('howto');
    Sound.ui();
  }

  function closeHowto() {
    if (!screenEls.howto || screenEls.howto.hidden) return;
    showScreen(state.howtoReturn || 'menu');
    Sound.ui();
  }

  /* ============================================================
     Measurement & backing store
     ============================================================ */

  function paintBackground(g) {
    g.fillStyle = C.ink;
    g.fillRect(0, 0, view.w, view.h);

    try {
      const tile = document.createElement('canvas');
      tile.width = 18;
      tile.height = 18;
      const td = tile.getContext('2d');
      if (td) {
        td.fillStyle = 'rgba(242,238,227,0.055)';
        td.beginPath();
        td.arc(2.5, 2.5, 1, 0, TAU);
        td.fill();
        td.fillStyle = 'rgba(232,255,60,0.04)';
        td.fillRect(12, 11, 1.5, 1.5);
        const pattern = g.createPattern(tile, 'repeat');
        if (pattern) {
          g.fillStyle = pattern;
          g.fillRect(0, 0, view.w, view.h);
        }
      }
    } catch (error) {
      /* pattern is decorative */
    }

    try {
      const glow = g.createRadialGradient(view.w / 2, -view.h * 0.08, 12, view.w / 2, view.h * 0.24, view.h * 0.9);
      glow.addColorStop(0, 'rgba(232,255,60,0.055)');
      glow.addColorStop(0.55, 'rgba(232,255,60,0.018)');
      glow.addColorStop(1, 'rgba(232,255,60,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, view.w, view.h);
    } catch (error) {
      /* glow is decorative */
    }

    g.save();
    g.translate(view.w / 2, view.h * 0.46);
    g.rotate(-0.085);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${Math.round(Math.min(view.w * 0.48, 175))}px ${DISPLAY}`;
    g.fillStyle = 'rgba(242,238,227,0.03)';
    g.fillText('1584', 0, 0);
    g.font = `700 ${Math.max(6.5, Math.round(view.w * 0.016))}px ${MONO}`;
    g.fillStyle = 'rgba(242,238,227,0.14)';
    g.fillText('P O I D H   ·   P R O O F   D E P T', 0, Math.min(view.w * 0.4, 150) * 0.5);
    g.restore();

    g.fillStyle = 'rgba(242,238,227,0.05)';
    for (let y = 18; y < view.h; y += 36) {
      rr(g, 6, y, 9, 15, 2);
      g.fill();
      rr(g, view.w - 15, y, 9, 15, 2);
      g.fill();
    }

    g.strokeStyle = 'rgba(242,238,227,0.2)';
    g.lineWidth = 1;
    const m = 15;
    const len = 9;
    g.beginPath();
    g.moveTo(m, m + len);
    g.lineTo(m, m);
    g.lineTo(m + len, m);
    g.moveTo(view.w - m - len, m);
    g.lineTo(view.w - m, m);
    g.lineTo(view.w - m, m + len);
    g.moveTo(m, view.h - m - len);
    g.lineTo(m, view.h - m);
    g.lineTo(m + len, view.h - m);
    g.moveTo(view.w - m - len, view.h - m);
    g.lineTo(view.w - m, view.h - m);
    g.lineTo(view.w - m, view.h - m - len);
    g.stroke();

    g.fillStyle = 'rgba(255,64,48,0.8)';
    g.beginPath();
    g.arc(view.w - 27, 18, 2.8, 0, TAU);
    g.fill();
    g.font = `700 6.5px ${MONO}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(242,238,227,0.3)';
    g.fillText('FEED LIVE', view.w - 34, 19);

    g.font = `700 6.5px ${MONO}`;
    g.textAlign = 'left';
    g.fillStyle = 'rgba(242,238,227,0.22)';
    g.fillText('POIDH / ROLL 1584', 19, view.h - 10);
    g.textAlign = 'right';
    g.fillText('90 SEC', view.w - 19, view.h - 10);
  }

  function buildBackgroundCache() {
    if (!ctx) return;
    try {
      const cache = document.createElement('canvas');
      cache.width = Math.max(1, Math.round(view.w * view.dpr));
      cache.height = Math.max(1, Math.round(view.h * view.dpr));
      const g = cache.getContext('2d');
      if (!g) {
        state.bgCanvas = null;
        return;
      }
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      paintBackground(g);
      state.bgCanvas = cache;
    } catch (error) {
      state.bgCanvas = null;
    }
  }
  function measure() {
    if (!ctx || !play) return;
    const rect = play.getBoundingClientRect();
    view.w = Math.max(240, Math.round(rect.width));
    view.h = Math.max(280, Math.round(rect.height));
    view.dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    buildBackgroundCache();

    state.frame.w = clamp(view.w * 0.255, 84, 132);
    state.frame.h = Math.round(state.frame.w * 0.68);
    state.frame.y = Math.round(view.h - state.frame.h - clamp(view.h * 0.105, 30, 78));
    const frameMin = state.frame.w / 2 + 8;
    const frameMax = view.w - state.frame.w / 2 - 8;
    state.frame.x = state.frame.x ? clamp(state.frame.x, frameMin, frameMax) : view.w / 2;
    state.frame.target = state.frame.x;

    state.cards.forEach((card) => {
      card.x = clamp(card.x, card.w / 2 + 8, view.w - card.w / 2 - 8);
    });

    draw();
  }

  /* ============================================================
     Run lifecycle
     ============================================================ */

  function multiplierFor(streak) {
    return 1 + Math.min(4, Math.floor(streak / 3));
  }

  function resetRun() {
    state.elapsed = 0;
    state.score = 0;
    state.pics = 0;
    state.strikes = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.rejects = 0;
    state.goalReached = false;
    state.goalStamp = 0;
    state.milestone = 0;
    state.spawnIn = 0.4;
    state.goldenIn = 10;
    state.demoIn = 1.2;
    state.cards = [];
    state.particles = [];
    state.popups = [];
    state.shake = 0;
    state.flash = 0;
    state.endTimer = 0;
    state.endReason = '';
    state.endWin = false;
    state.newBest = false;
    activePointers.clear();
    state.keys.left = false;
    state.keys.right = false;
    state.lastClock = '';
    state.lastWhole = -1;
    state.lastPhoto = null;
    state.lastFake = null;
    state.guard = 0;
    state.frame.x = view.w / 2;
    state.frame.target = view.w / 2;
    state.frame.danger = 0;
    hideToast();
    updateHud();
  }

  function startRun() {
    if (!ctx) return;
    Sound.init();
    resetRun();
    setPhase('playing');
    showScreen(null);
    updateBestLabels();
    state.frame.x = view.w / 2;
    state.frame.target = view.w / 2;
    updateHud();
    showToast(`CATCH WHITE · TAP RED · BANK ${GOAL_PICS}`, 'plain', 2.6);
    Sound.start();
    announce(`Run started. Bank ${GOAL_PICS} real pics in ${RUN_SECONDS} seconds. Three strikes allowed.`);
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function pauseRun(silent = false) {
    if (state.phase !== 'playing') return;
    hideToast();
    setPhase('paused');
    if (labels.pauseClock) labels.pauseClock.textContent = `${timeText(Math.max(0, RUN_SECONDS - state.elapsed))} LEFT`;
    showScreen('pause');
    activePointers.clear();
    if (!silent) Sound.ui();
    announce('Run paused.');
  }

  function resumeRun() {
    if (state.phase !== 'paused') return;
    showScreen(null);
    setPhase('playing');
    updateClockHud(true);
    Sound.ui();
    announce('Run resumed.');
  }

  function quitToMenu() {
    resetRun();
    setPhase('menu');
    showScreen('menu');
    updateBestLabels();
    enterMenu();
    Sound.ui();
  }

  function endRun(reason) {
    if (state.phase !== 'playing') return;
    state.endReason = reason;
    state.endWin = state.pics >= GOAL_PICS;
    state.endTimer = reduceMotion ? 0.3 : 0.95;
    setPhase('ending');
    showToast(reason === 'time' ? 'TIME. THE WINDOW IS CLOSED.' : 'THREE STRIKES. YOU ARE OFF THE FEED.', reason === 'time' ? 'plain' : 'warn', 1.6);
    Sound.end(state.endWin);
    announce(reason === 'time' ? 'The claim window closed.' : 'Three strikes. Run over.');
  }

  function presentResults() {
    const win = state.pics >= GOAL_PICS;
    state.newBest = state.score > bestScore && state.score > 0;
    if (state.newBest) {
      bestScore = state.score;
      writeStore(STORE_BEST, bestScore);
    }
    updateBestLabels();

    if (labels.resultKicker) labels.resultKicker.textContent = `EVIDENCE REVIEW · ${timeText(state.elapsed)} ON FEED`;
    if (labels.resultStamp) {
      labels.resultStamp.textContent = win ? 'VERIFIED' : state.endReason === 'strikes' ? 'BUSTED' : 'VOID';
      labels.resultStamp.dataset.tone = win ? 'win' : 'loss';
    }
    if (labels.resultTitle) {
      labels.resultTitle.textContent = win ? 'BOUNTY CLAIMED.' : state.endReason === 'strikes' ? 'THE FEED GOT YOU.' : 'NOT ENOUGH PROOF.';
    }
    if (labels.resultSub) {
      if (win && state.endReason === 'strikes') {
        labels.resultSub.textContent = 'Three fakes got through, but the bounty was already banked. The proof stands.';
      } else if (win) {
        labels.resultSub.textContent = 'Thirty real pics banked before the window shut. The feed never stood a chance.';
      } else if (state.endReason === 'strikes') {
        labels.resultSub.textContent = `Three fake claims on your record. ${state.pics}/${GOAL_PICS} pics will not pay out.`;
      } else {
        labels.resultSub.textContent = `The window closed at ${state.pics}/${GOAL_PICS} pics. Close only counts with proof.`;
      }
    }
    if (labels.finalScore) labels.finalScore.textContent = fmt(state.score);
    if (labels.statPics) labels.statPics.textContent = `${state.pics}/${GOAL_PICS}`;
    if (labels.statStreak) labels.statStreak.textContent = String(state.bestStreak);
    if (labels.statRejects) labels.statRejects.textContent = String(state.rejects);
    if (labels.statStrikes) labels.statStrikes.textContent = `${state.strikes}/${MAX_STRIKES}`;
    if (labels.newBest) labels.newBest.hidden = !state.newBest;

    hideToast();
    setPhase('over');
    showScreen('over');
    announce(`${win ? 'Bounty claimed.' : 'Bounty rejected.'} Score ${fmt(state.score)} proof points. ${state.pics} of ${GOAL_PICS} pics.`);
  }

  /* ============================================================
     Cards
     ============================================================ */

  function nextRealPhoto() {
    let photo = pick(REAL_PHOTOS);
    let guard = 0;
    while (photo === state.lastPhoto && guard < 5) {
      photo = pick(REAL_PHOTOS);
      guard += 1;
    }
    state.lastPhoto = photo;
    return photo;
  }

  function nextFakePhoto() {
    let photo = pick(FAKE_PHOTOS);
    let guard = 0;
    while (photo === state.lastFake && guard < 5) {
      photo = pick(FAKE_PHOTOS);
      guard += 1;
    }
    state.lastFake = photo;
    return photo;
  }

  function createCard(kind, progress) {
    const gold = kind === 'gold';
    const w = Math.round(clamp(view.w * (gold ? 0.255 : 0.23), 70, 108));
    const h = Math.round(w * 1.3);
    const margin = 10;
    const x = rand(w / 2 + margin, Math.max(w / 2 + margin + 1, view.w - w / 2 - margin));
    const fall = lerp(3.4, 1.7, clamp(progress, 0, 1)) * rand(0.92, 1.1);
    const distance = state.frame.y + h + 22;
    const card = {
      id: ++state.cardSeq,
      kind,
      photo: kind === 'gold' ? null : kind === 'fake' ? nextFakePhoto() : nextRealPhoto(),
      x,
      w,
      h,
      y: -h - rand(0, 26),
      vy: distance / fall,
      baseRot: rand(-0.07, 0.07),
      wobble: rand(0, TAU),
      t: rand(0, 3),
      t2: 0,
      state: 'live',
      alpha: 1,
      scale: 1,
      demo: false,
      seed: Math.floor(rand(0, 10000)),
      startX: 0,
      startY: 0
    };
    card.startX = card.x;
    card.startY = card.y;
    return card;
  }

  function chooseKind(progress) {
    state.guard += 1;
    if (state.guard <= 2) return 'real';
    const fakeChance = lerp(0.17, 0.47, clamp(progress, 0, 1));
    return Math.random() < fakeChance ? 'fake' : 'real';
  }

  function spawnGameCard(kind, progress) {
    const card = createCard(kind, progress);
    state.cards.push(card);
    return card;
  }

  function spawnDemoCard() {
    const card = createCard(Math.random() < 0.3 ? 'fake' : 'real', 0);
    card.demo = true;
    card.alpha = 0.9;
    card.vy = rand(24, 46);
    card.y = -card.h - rand(0, 90);
    card.startY = card.y;
    state.cards.push(card);
  }

  function enterMenu() {
    state.cards = [];
    state.demoIn = 1.1;
    if (reduceMotion) {
      const kinds = ['real', 'fake', 'real'];
      kinds.forEach((kind, index) => {
        const card = createCard(kind, 0);
        card.demo = true;
        card.alpha = 0.8;
        card.vy = 0;
        card.x = view.w * (0.26 + index * 0.24);
        card.y = view.h * (0.16 + index * 0.18);
        state.cards.push(card);
      });
    } else {
      for (let i = 0; i < 3; i += 1) {
        const card = createCard(i === 1 ? 'fake' : 'real', 0);
        card.demo = true;
        card.alpha = 0.85;
        card.vy = rand(22, 40);
        card.y = view.h * (0.02 + i * 0.24) - card.h;
        card.x = view.w * (0.28 + i * 0.22);
        state.cards.push(card);
      }
    }
  }

  function updateMenu(dt) {
    if (!reduceMotion) {
      state.demoIn -= dt;
      if (state.demoIn <= 0 && state.cards.length < 6) {
        spawnDemoCard();
        state.demoIn = rand(1.3, 2.3);
      }
      state.cards.forEach((card) => {
        card.t += dt;
        card.y += card.vy * dt;
      });
      state.cards = state.cards.filter((card) => card.y < view.h + card.h * 1.2 && !card.dead);
    } else {
      state.cards = state.cards.filter((card) => card.demo);
    }
  }

  /* ============================================================
     Scoring events
     ============================================================ */

  function bumpStreak() {
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
  }

  function checkGoal() {
    if (!state.goalReached && state.pics >= GOAL_PICS) {
      state.goalReached = true;
      state.goalStamp = 1.8;
      showToast('BOUNTY CLAIMED · KEEP STACKING', 'acid', 2.6);
      Sound.goal();
      announce('Bounty claimed. Thirty pics banked. The clock is still running.');
    }
  }

  function addPopup(text, sub, x, y, color, size) {
    state.popups.push({
      text,
      sub: sub || '',
      x: clamp(x, 56, view.w - 56),
      y,
      color,
      size: size || 13,
      life: 0.9,
      maxLife: 0.9
    });
  }

  function addBurst(x, y, count, colors, power = 1) {
    if (reduceMotion) count = Math.ceil(count * 0.35);
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= MAX_PARTICLES) return;
      const angle = rand(0, TAU);
      const speed = rand(50, 260) * power;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(40, 100),
        size: rand(2, 6),
        color: pick(colors),
        rot: rand(0, TAU),
        vr: rand(-9, 9),
        life: rand(0.45, 0.95),
        maxLife: 0,
        gravity: rand(320, 560),
        shape: Math.random() < 0.28 ? 'dot' : 'rect'
      });
      const particle = state.particles[state.particles.length - 1];
      particle.maxLife = particle.life;
    }
  }

  function claimReal(card) {
    if (state.phase !== 'playing') return;
    card.state = 'claim';
    card.t2 = 0;
    card.startX = card.x;
    card.startY = card.y;
    state.pics += 1;
    bumpStreak();
    const mult = multiplierFor(state.streak);
    const pts = 100 * mult;
    state.score += pts;
    state.flash = 0.18;
    state.flashColor = C.paper;
    state.shake = reduceMotion ? 0 : 2;
    addBurst(card.x, card.y + card.h / 2, 16, [C.paper, C.acid, C.white], 0.9);
    addPopup(`+${fmt(pts)}`, state.streak % 3 === 0 ? `STREAK ×${mult}` : '', card.x, card.y + card.h / 2, C.acid, 13);
    Sound.claim(mult);
    try {
      if (navigator.vibrate) navigator.vibrate(8);
    } catch (error) {
      /* haptics are optional */
    }
    updateHud();
    checkGoal();
  }

  function rejectFake(card) {
    if (state.phase !== 'playing') return;
    card.state = 'reject';
    card.t2 = 0;
    state.rejects += 1;
    bumpStreak();
    const mult = multiplierFor(state.streak);
    const pts = 40 * mult;
    state.score += pts;
    state.shake = reduceMotion ? 0 : 3;
    addBurst(card.x, card.y + card.h / 2, 12, [C.red, '#ff8b7e', C.paper], 0.8);
    addPopup('REJECTED', `+${fmt(pts)}`, card.x, card.y + card.h / 2, C.red, 12);
    Sound.reject();
    try {
      if (navigator.vibrate) navigator.vibrate(12);
    } catch (error) {
      /* noop */
    }
    updateHud();
  }

  function caughtFake(card) {
    if (state.phase !== 'playing') return;
    card.state = 'bad';
    card.t2 = 0;
    state.strikes += 1;
    state.streak = 0;
    state.shake = reduceMotion ? 0 : 13;
    state.flash = 0.34;
    state.flashColor = C.red;
    addBurst(card.x, card.y + card.h / 2, 26, [C.red, '#7d1712', C.paper], 1.15);
    addPopup('FAKE!', `STRIKE ${state.strikes}/${MAX_STRIKES}`, card.x, card.y + card.h / 2, C.red, 17);
    Sound.bad();
    try {
      if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
    } catch (error) {
      /* noop */
    }
    updateHud();
    announce(`Strike ${state.strikes} of ${MAX_STRIKES}. A fake was claimed.`);
    if (state.strikes >= MAX_STRIKES) endRun('strikes');
  }

  function caughtGold(card) {
    if (state.phase !== 'playing') return;
    card.state = 'claim';
    card.t2 = 0;
    card.startX = card.x;
    card.startY = card.y;
    state.pics += 2;
    state.strikes = Math.max(0, state.strikes - 1);
    bumpStreak();
    const mult = multiplierFor(state.streak);
    const pts = 400 * mult;
    state.score += pts;
    state.flash = 0.3;
    state.flashColor = C.acid;
    state.shake = reduceMotion ? 0 : 4;
    addBurst(card.x, card.y + card.h / 2, 26, [C.acid, C.paper, C.white], 1.1);
    addPopup(`+${fmt(pts)}`, 'BOUNTY · +2 PICS · STRIKE CLEARED', card.x, card.y + card.h / 2, C.acid, 15);
    showToast('GOLD BOUNTY · +2 PICS', 'acid', 2.1);
    Sound.gold();
    try {
      if (navigator.vibrate) navigator.vibrate([10, 25, 10]);
    } catch (error) {
      /* noop */
    }
    updateHud();
    checkGoal();
  }

  function missReal(card) {
    if (card.state !== 'live') return;
    card.state = 'missed';
    state.streak = 0;
    state.shake = reduceMotion ? 0 : 2;
    addPopup('MISSED', '', card.x, card.y + card.h / 2, C.paperDim, 11);
    Sound.miss();
    updateHud();
  }

  function tapAt(x, y) {
    for (let i = state.cards.length - 1; i >= 0; i -= 1) {
      const card = state.cards[i];
      if (card.state !== 'live' || card.kind !== 'fake') continue;
      const pad = 10;
      if (x > card.x - card.w / 2 - pad && x < card.x + card.w / 2 + pad && y > card.y - pad && y < card.y + card.h + pad) {
        rejectFake(card);
        return true;
      }
    }
    return false;
  }

  /* ============================================================
     Update loop
     ============================================================ */

  function updatePlaying(dt) {
    state.elapsed += dt;
    if (state.elapsed >= RUN_SECONDS) {
      state.elapsed = RUN_SECONDS;
      updateHud();
      endRun('time');
      return;
    }

    const progress = clamp(state.elapsed / RUN_SECONDS, 0, 1);
    if (state.milestone < 1 && state.elapsed >= 30) {
      state.milestone = 1;
      showToast('FEED SHIFT · MORE FAKES INCOMING', 'warn', 2.2);
    } else if (state.milestone < 2 && state.elapsed >= 60) {
      state.milestone = 2;
      showToast("LAST 30 · DON'T BLINK", 'warn', 2.2);
    }

    const frame = state.frame;
    const minX = frame.w / 2 + 8;
    const maxX = view.w - frame.w / 2 - 8;

    if (state.keys.left) frame.target -= 640 * dt;
    if (state.keys.right) frame.target += 640 * dt;
    frame.target = clamp(frame.target, minX, maxX);
    frame.x += (frame.target - frame.x) * Math.min(1, dt * 17);
    frame.x = clamp(frame.x, minX, maxX);

    state.spawnIn -= dt;
    if (state.spawnIn <= 0) {
      spawnGameCard(chooseKind(progress), progress);
      if (progress > 0.45 && Math.random() < 0.16) {
        const second = createCard(chooseKind(progress), progress);
        const last = state.cards[state.cards.length - 1];
        if (last) {
          const minGap = (last.w + second.w) * 0.62;
          if (Math.abs(second.x - last.x) < minGap) {
            second.x = last.x < view.w / 2 ? Math.min(view.w - second.w / 2 - 10, last.x + minGap) : Math.max(second.w / 2 + 10, last.x - minGap);
          }
        }
        second.startX = second.x;
        state.cards.push(second);
        state.spawnIn = lerp(1.0, 0.6, progress) * 1.45;
      } else {
        state.spawnIn = lerp(1.0, 0.58, progress) * rand(0.82, 1.18);
      }
    }

    state.goldenIn -= dt;
    if (state.goldenIn <= 0) {
      const liveGold = state.cards.some((card) => card.kind === 'gold' && card.state === 'live');
      if (!liveGold) spawnGameCard('gold', progress);
      state.goldenIn = rand(12.5, 16.5);
    }

    updateCards(dt, false);
    updateClockHud(false);
  }

  function updateCards(dt, frozen) {
    const frame = state.frame;
    let nearFake = false;

    state.cards.forEach((card) => {
      card.t += dt;
      if (card.state === 'live') {
        if (frozen) return;
        card.y += card.vy * dt;

        if (card.kind === 'fake' && card.y + card.h > frame.y - 170 && card.y < frame.y + frame.h + 30 && Math.abs(card.x - frame.x) < 80) {
          nearFake = true;
        }

        const inZone = card.y < frame.y + frame.h + 14 && card.y + card.h > frame.y;
        const xOverlap = Math.abs(card.x - frame.x) < (card.w + frame.w) * 0.5 - 14;
        if (inZone && xOverlap) {
          if (card.kind === 'fake') caughtFake(card);
          else if (card.kind === 'gold') caughtGold(card);
          else claimReal(card);
        } else if (card.y > frame.y + frame.h + 14) {
          if (card.kind === 'real') {
            missReal(card);
          } else if (card.kind === 'gold') {
            card.state = 'passed';
            addPopup('BOUNTY LOST', '', card.x, card.y + card.h / 2, C.paperDim, 10);
          } else {
            card.state = 'passed';
          }
        }
      } else if (card.state === 'claim') {
        card.t2 += dt;
        const p = clamp(card.t2 / 0.24, 0, 1);
        card.x = lerp(card.startX, frame.x, p);
        card.y = lerp(card.startY, frame.y + frame.h * 0.5 - card.h * 0.5, p);
        card.scale = 1 - 0.72 * p;
        card.alpha = 1 - 0.68 * p;
        if (card.t2 >= 0.24) card.dead = true;
      } else if (card.state === 'reject') {
        card.t2 += dt;
        const p = clamp(card.t2 / 0.34, 0, 1);
        card.scale = 1 + 0.12 * Math.sin(p * Math.PI);
        card.alpha = 1 - p;
        if (card.t2 >= 0.34) card.dead = true;
      } else if (card.state === 'bad') {
        card.t2 += dt;
        const p = clamp(card.t2 / 0.5, 0, 1);
        card.scale = 1 + 0.06 * Math.sin(card.t2 * 38);
        card.alpha = 1 - p * 0.92;
        if (card.t2 >= 0.5) card.dead = true;
      } else if (card.state === 'missed') {
        card.y += card.vy * dt * 1.12;
        card.alpha = Math.max(0, card.alpha - dt * 1.1);
        if (card.y > view.h + card.h) card.dead = true;
      } else if (card.state === 'passed') {
        card.y += card.vy * dt;
        card.alpha = Math.max(0.3, card.alpha - dt * 0.35);
        if (card.y > view.h + card.h) card.dead = true;
      }
    });

    frame.danger = clamp(frame.danger + (nearFake ? dt * 7 : -dt * 7), 0, 1);
    state.cards = state.cards.filter((card) => !card.dead);
  }

  function updateParticles(dt) {
    state.particles.forEach((particle) => {
      particle.life -= dt;
      particle.vy += particle.gravity * dt;
      particle.vx *= 0.994;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.rot += particle.vr * dt;
    });
    state.particles = state.particles.filter((particle) => particle.life > 0 && particle.y < view.h + 60);
  }

  function updatePopups(dt) {
    state.popups.forEach((popup) => {
      popup.life -= dt;
    });
    state.popups = state.popups.filter((popup) => popup.life > 0);
  }

  function update(dt) {
    if (state.phase === 'paused') return;

    state.shake = Math.max(0, state.shake - dt * 45);
    state.flash = Math.max(0, state.flash - dt * 2.4);
    state.goalStamp = Math.max(0, state.goalStamp - dt);
    if (state.toastTime > 0) {
      state.toastTime -= dt;
      if (state.toastTime <= 0) hideToast();
    }
    updateParticles(dt);
    updatePopups(dt);

    if (state.phase === 'menu') {
      updateMenu(dt);
      return;
    }
    if (state.phase === 'playing') {
      updatePlaying(dt);
      return;
    }
    if (state.phase === 'ending') {
      updateCards(dt, true);
      state.endTimer -= dt;
      if (state.endTimer <= 0) presentResults();
    }
  }

  /* ============================================================
     Drawing helpers
     ============================================================ */

  function drawTag(text, x, y, bg, fg, angle = 0, size = 6.5) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.font = `700 ${size}px ${MONO}`;
    const textWidth = ctx.measureText(text).width;
    const padX = 2.5;
    const height = size + 3;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, textWidth + padX * 2, height);
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, padX, height / 2 + 0.4);
    ctx.restore();
  }

  function drawRealPhoto(card, w, h) {
    const pad = Math.max(4, w * 0.06);
    const px = -w / 2 + pad;
    const py = -h / 2 + pad;
    const pw = w - pad * 2;
    const ph = pw;
    const photo = card.photo;

    ctx.save();
    rr(ctx, px, py, pw, ph, 1.5);
    ctx.clip();

    const sky = ctx.createLinearGradient(px, py, px, py + ph);
    sky.addColorStop(0, photo.sky[0]);
    sky.addColorStop(1, photo.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(px, py, pw, ph);

    ctx.fillStyle = 'rgba(255,246,214,0.72)';
    ctx.beginPath();
    ctx.arc(px + pw * 0.74, py + ph * 0.24, pw * 0.075, 0, TAU);
    ctx.fill();

    const groundH = ph * 0.22;
    ctx.fillStyle = photo.ground;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(px, py + ph - groundH, pw, groundH);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(px, py + ph - groundH, pw, 1);

    ctx.fillStyle = 'rgba(11,11,12,0.10)';
    for (let yy = py + 6; yy < py + ph; yy += 7) {
      for (let xx = px + 5; xx < px + pw; xx += 7) {
        ctx.beginPath();
        ctx.arc(xx + (Math.floor(yy / 7) % 2) * 2, yy, 0.6, 0, TAU);
        ctx.fill();
      }
    }

    ctx.font = `${Math.round(pw * 0.5)}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(photo.emoji, px + pw / 2, py + ph * 0.52);

    const shade = ctx.createLinearGradient(px, py + ph * 0.45, px, py + ph);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = shade;
    ctx.fillRect(px, py, pw, ph);

    ctx.font = `700 ${Math.max(4, pw * 0.06)}px ${MONO}`;
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('EXIF OK', px + pw - 3.5, py + ph - 3.5);

    drawTag('PROOF', px + 3, py + 3, C.acid, C.ink, -0.05, Math.max(4.5, pw * 0.075));
    ctx.restore();
  }

  function drawFakePhoto(card, w, h) {
    const pad = Math.max(4, w * 0.06);
    const px = -w / 2 + pad;
    const py = -h / 2 + pad;
    const pw = w - pad * 2;
    const ph = pw;
    const photo = card.photo;

    ctx.save();
    rr(ctx, px, py, pw, ph, 1.5);
    ctx.clip();

    const gradient = ctx.createLinearGradient(px, py, px + pw, py + ph);
    gradient.addColorStop(0, '#3a1017');
    gradient.addColorStop(1, '#11070a');
    ctx.fillStyle = gradient;
    ctx.fillRect(px, py, pw, ph);

    const random = seededRandom(card.seed);
    for (let i = 0; i < 8; i += 1) {
      const y = py + random() * Math.max(1, ph - 4);
      ctx.fillStyle = i % 2 ? 'rgba(255,64,48,0.24)' : 'rgba(0,224,255,0.13)';
      ctx.fillRect(px, y, pw, 1 + random() * 2);
    }
    ctx.fillStyle = 'rgba(255,64,48,0.12)';
    ctx.fillRect(px + pw * 0.08, py + ph * 0.14, pw * 0.42, ph * 0.08);
    ctx.fillStyle = 'rgba(0,224,255,0.08)';
    ctx.fillRect(px + pw * 0.54, py + ph * 0.66, pw * 0.32, ph * 0.12);

    ctx.font = `${Math.round(pw * 0.5)}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.3;
    ctx.fillText(photo.emoji, px + pw * 0.5 - 2.4, py + ph * 0.51);
    ctx.globalAlpha = 0.22;
    ctx.fillText(photo.emoji, px + pw * 0.5 + 2.6, py + ph * 0.52);
    ctx.globalAlpha = 1;
    ctx.fillText(photo.emoji, px + pw * 0.5, py + ph * 0.51);

    ctx.fillStyle = 'rgba(255,64,48,0.22)';
    ctx.fillRect(px, py + ph * 0.73, pw, 2);

    ctx.font = `700 ${Math.max(4, pw * 0.055)}px ${MONO}`;
    ctx.fillStyle = 'rgba(255,140,128,0.78)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('NO EXIF', px + pw - 3.5, py + ph - 3.5);

    drawTag('AI FAKE', px + 3, py + 3, C.red, '#180508', 0.04, Math.max(4.5, pw * 0.07));
    ctx.restore();
  }

  function drawGoldPhoto(card, w, h) {
    const pad = Math.max(4, w * 0.06);
    const px = -w / 2 + pad;
    const py = -h / 2 + pad;
    const pw = w - pad * 2;
    const ph = pw;
    const cx = px + pw / 2;
    const cy = py + ph * 0.47;

    ctx.save();
    rr(ctx, px, py, pw, ph, 1.5);
    ctx.clip();
    ctx.fillStyle = '#0b0b0c';
    ctx.fillRect(px, py, pw, ph);

    ctx.strokeStyle = 'rgba(232,255,60,0.62)';
    ctx.lineWidth = 1;
    [0.42, 0.3, 0.17].forEach((ratio, index) => {
      ctx.beginPath();
      if (index === 1) ctx.setLineDash([3, 3]);
      else ctx.setLineDash([]);
      ctx.arc(cx, cy, pw * ratio, 0, TAU);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(232,255,60,0.22)';
    ctx.beginPath();
    ctx.moveTo(cx - pw * 0.46, cy);
    ctx.lineTo(cx + pw * 0.46, cy);
    ctx.moveTo(cx, cy - pw * 0.3);
    ctx.lineTo(cx, cy + pw * 0.3);
    ctx.stroke();

    ctx.fillStyle = C.acid;
    ctx.font = `900 ${Math.round(pw * 0.2)}px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1584', cx, cy);

    ctx.font = `700 ${Math.max(4, pw * 0.06)}px ${MONO}`;
    ctx.fillStyle = 'rgba(232,255,60,0.62)';
    ctx.fillText('0.004 ETH', cx, cy + pw * 0.23);

    ctx.fillStyle = 'rgba(232,255,60,0.9)';
    [[0.18, 0.2], [0.82, 0.24], [0.76, 0.78], [0.22, 0.8]].forEach(([x, y]) => {
      const sx = px + pw * x;
      const sy = py + ph * y;
      ctx.fillRect(sx - 2.5, sy - 0.5, 5, 1);
      ctx.fillRect(sx - 0.5, sy - 2.5, 1, 5);
    });

    drawTag('BOUNTY', px + 3, py + 3, C.acid, C.ink, -0.04, Math.max(4.5, pw * 0.068));
    ctx.restore();
  }

  function drawRealMeta(card, w, h) {
    const pad = Math.max(4, w * 0.06);
    const photoW = w - pad * 2;
    const metaTop = -h / 2 + pad + photoW;
    const maxW = photoW;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#27231d';
    ctx.font = `700 ${Math.max(5.4, w * 0.078)}px ${MONO}`;
    const subject = fitText(card.photo.subject, maxW);
    ctx.fillText(subject, -w / 2 + pad, metaTop + Math.max(7, w * 0.115));
    ctx.fillStyle = 'rgba(39,35,29,0.6)';
    ctx.font = `600 ${Math.max(4.6, w * 0.058)}px ${MONO}`;
    const place = fitText(card.photo.place, maxW);
    ctx.fillText(place, -w / 2 + pad, metaTop + Math.max(7, w * 0.115) + Math.max(6, w * 0.082));
    ctx.restore();
  }

  function drawFakeMeta(card, w, h) {
    const pad = Math.max(4, w * 0.06);
    const photoW = w - pad * 2;
    const metaTop = -h / 2 + pad + photoW;
    const maxW = photoW;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffc9c2';
    ctx.font = `700 ${Math.max(5.2, w * 0.072)}px ${MONO}`;
    const subject = fitText(card.photo.subject, maxW);
    ctx.fillText(subject, -w / 2 + pad, metaTop + Math.max(7, w * 0.115));
    ctx.fillStyle = 'rgba(255,120,107,0.78)';
    ctx.font = `600 ${Math.max(4.4, w * 0.054)}px ${MONO}`;
    const place = fitText(card.photo.place, maxW);
    ctx.fillText(place, -w / 2 + pad, metaTop + Math.max(7, w * 0.115) + Math.max(6, w * 0.078));
    ctx.restore();
  }

  function drawGoldMeta(card, w, h) {
    const pad = Math.max(4, w * 0.06);
    const photoW = w - pad * 2;
    const metaTop = -h / 2 + pad + photoW;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#0b0b0c';
    ctx.font = `700 ${Math.max(5.4, w * 0.076)}px ${MONO}`;
    ctx.fillText('OPEN BOUNTY · 1584', -w / 2 + pad, metaTop + Math.max(7, w * 0.115));
    ctx.fillStyle = 'rgba(11,11,12,0.66)';
    ctx.font = `600 ${Math.max(4.6, w * 0.054)}px ${MONO}`;
    ctx.fillText('0.004 ETH · +2 PICS', -w / 2 + pad, metaTop + Math.max(7, w * 0.115) + Math.max(6, w * 0.08));
    ctx.restore();
  }

  function drawStateStamp(card, w, h) {
    if (card.state === 'missed') {
      ctx.save();
      ctx.translate(0, -h * 0.04);
      ctx.rotate(-0.16);
      ctx.strokeStyle = 'rgba(255,64,48,0.9)';
      ctx.lineWidth = Math.max(2, w * 0.025);
      ctx.strokeRect(-w * 0.36, -h * 0.075, w * 0.72, h * 0.15);
      ctx.fillStyle = C.red;
      ctx.font = `900 ${Math.round(w * 0.17)}px ${DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MISSED', 0, 0.5);
      ctx.restore();
    } else if (card.state === 'reject' || card.state === 'bad') {
      ctx.save();
      ctx.translate(0, -h * 0.04);
      ctx.rotate(-0.14);
      const text = card.state === 'bad' ? 'STRIKE!' : 'REJECTED';
      ctx.font = `900 ${Math.round(w * 0.145)}px ${DISPLAY}`;
      const textWidth = ctx.measureText(text).width;
      ctx.strokeStyle = 'rgba(255,64,48,0.95)';
      ctx.lineWidth = Math.max(2, w * 0.022);
      ctx.strokeRect(-textWidth / 2 - w * 0.05, -h * 0.065, textWidth + w * 0.1, h * 0.13);
      ctx.fillStyle = C.red;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1);
      ctx.restore();
    }
  }

  function drawCard(card) {
    const w = card.w;
    const h = card.h;
    const wobble = reduceMotion ? 0 : Math.sin(card.t * 1.6 + card.wobble) * 0.022;
    let shakeX = 0;
    if (card.state === 'bad') shakeX = Math.sin(card.t2 * 48) * 2.4;

    ctx.save();
    ctx.globalAlpha = clamp(card.alpha * (card.demo ? 0.82 : 1), 0, 1);
    ctx.translate(card.x + shakeX, card.y + h / 2);
    ctx.rotate(card.baseRot + wobble);
    ctx.scale(card.scale || 1, card.scale || 1);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    rr(ctx, -w / 2 + 3, -h / 2 + 5, w, h, 2.5);
    ctx.fill();

    if (card.kind === 'real') {
      ctx.fillStyle = C.paper;
      rr(ctx, -w / 2, -h / 2, w, h, 2.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(11,11,12,0.24)';
      ctx.lineWidth = 0.8;
      rr(ctx, -w / 2 + 0.4, -h / 2 + 0.4, w - 0.8, h - 0.8, 2.5);
      ctx.stroke();
      drawRealPhoto(card, w, h);
      drawRealMeta(card, w, h);
    } else if (card.kind === 'fake') {
      ctx.fillStyle = '#1b0e11';
      rr(ctx, -w / 2, -h / 2, w, h, 2.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,64,48,0.9)';
      ctx.lineWidth = 1.4;
      rr(ctx, -w / 2 + 0.7, -h / 2 + 0.7, w - 1.4, h - 1.4, 2.2);
      ctx.stroke();
      drawFakePhoto(card, w, h);
      drawFakeMeta(card, w, h);
      if (card.state === 'live') {
        const pad = Math.max(4, w * 0.06);
        const photoW = w - pad * 2;
        const barY = -h / 2 + pad + ((card.t * 55 + card.seed * 3) % photoW);
        ctx.fillStyle = 'rgba(255,64,48,0.25)';
        ctx.fillRect(-w / 2 + pad, barY, photoW, 1.5);
      }
    } else {
      ctx.fillStyle = C.acid;
      rr(ctx, -w / 2, -h / 2, w, h, 2.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(11,11,12,0.85)';
      ctx.lineWidth = 1;
      rr(ctx, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, 2.5);
      ctx.stroke();
      drawGoldPhoto(card, w, h);
      drawGoldMeta(card, w, h);
      const pulse = 0.4 + 0.3 * Math.sin(card.t * 5 + card.wobble);
      ctx.strokeStyle = `rgba(232,255,60,${pulse.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      rr(ctx, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 4);
      ctx.stroke();
    }

    drawStateStamp(card, w, h);
    ctx.restore();
  }

  /* ============================================================
     Frame & background
     ============================================================ */

  function drawFrame() {
    const f = state.frame;
    const left = f.x - f.w / 2;
    const right = f.x + f.w / 2;
    const top = f.y;
    const bottom = f.y + f.h;
    const danger = f.danger;
    const base = danger > 0.5 ? C.red : C.acid;

    ctx.save();
    ctx.setLineDash([3, 7]);
    ctx.strokeStyle = danger > 0.5 ? 'rgba(255,64,48,0.35)' : 'rgba(232,255,60,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(view.w, top);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = `700 6.5px ${MONO}`;
    ctx.fillStyle = 'rgba(242,238,227,0.3)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('CLAIM LINE', view.w - 15, top - 4);

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, bottom + 10, f.w * 0.6, 5.5, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = danger > 0.5 ? 'rgba(255,64,48,0.05)' : 'rgba(232,255,60,0.035)';
    ctx.fillRect(left, top, f.w, f.h);

    ctx.strokeStyle = base;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'square';
    const arm = Math.max(13, f.w * 0.16);
    ctx.beginPath();
    ctx.moveTo(left, top + arm);
    ctx.lineTo(left, top);
    ctx.lineTo(left + arm, top);
    ctx.moveTo(right - arm, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, top + arm);
    ctx.moveTo(left, bottom - arm);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left + arm, bottom);
    ctx.moveTo(right - arm, bottom);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right, bottom - arm);
    ctx.stroke();

    ctx.strokeStyle = danger > 0.5 ? 'rgba(255,64,48,0.6)' : 'rgba(232,255,60,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(f.x, top + f.h / 2, Math.min(15, f.h * 0.22), 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(f.x - 21, top + f.h / 2);
    ctx.lineTo(f.x - 9, top + f.h / 2);
    ctx.moveTo(f.x + 9, top + f.h / 2);
    ctx.lineTo(f.x + 21, top + f.h / 2);
    ctx.stroke();

    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(left + 3, top - 12, 2.4, 0, TAU);
    ctx.fill();
    ctx.font = `700 7px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(242,238,227,0.46)';
    ctx.fillText('PROOF CAM 01', left + 9, top - 11);

    if (state.streak >= 3) {
      const mult = multiplierFor(state.streak);
      ctx.font = `700 8px ${MONO}`;
      const label = `×${mult} STREAK`;
      const labelWidth = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(11,11,12,0.72)';
      ctx.fillRect(right - labelWidth - 6, top - 38, labelWidth + 6, 14);
      ctx.textAlign = 'right';
      ctx.fillStyle = base;
      ctx.fillText(label, right - 2, top - 27);
    }
    ctx.restore();
  }

  function drawGoalStamp() {
    if (state.goalStamp <= 0) return;
    const alpha = Math.min(1, state.goalStamp * 1.6);
    const size = Math.min(view.w * 0.095, 54);
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.translate(view.w / 2, view.h * 0.4);
    ctx.rotate(-0.075);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(size)}px ${DISPLAY}`;
    ctx.fillStyle = 'rgba(11,11,12,0.65)';
    ctx.fillText('BOUNTY CLAIMED', 2, 2);
    ctx.fillStyle = C.acid;
    ctx.fillText('BOUNTY CLAIMED', 0, 0);
    ctx.font = `700 ${Math.max(7, Math.round(size * 0.22))}px ${MONO}`;
    ctx.fillStyle = C.paper;
    ctx.fillText('KEEP STACKING · CLOCK STILL RUNNING', 0, size * 1.05);
    ctx.restore();
  }


  function drawParticles() {
    state.particles.forEach((particle) => {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rot);
      ctx.fillStyle = particle.color;
      if (particle.shape === 'dot') {
        ctx.beginPath();
        ctx.arc(0, 0, particle.size * 0.55, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillRect(-particle.size / 2, -particle.size * 0.32, particle.size, particle.size * 0.64);
      }
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  function drawPopups() {
    state.popups.forEach((popup) => {
      const elapsed = 1 - popup.life / popup.maxLife;
      const alpha = clamp(popup.life / (popup.maxLife * 0.55), 0, 1);
      const y = popup.y - 18 - elapsed * 28;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${popup.size}px ${MONO}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(11,11,12,0.7)';
      ctx.strokeText(popup.text, popup.x, y);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, y);
      if (popup.sub) {
        ctx.font = `700 ${Math.max(7, Math.round(popup.size * 0.58))}px ${MONO}`;
        ctx.strokeText(popup.sub, popup.x, y + popup.size + 3);
        ctx.fillStyle = C.paper;
        ctx.fillText(popup.sub, popup.x, y + popup.size + 3);
      }
      ctx.restore();
    });
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, view.w, view.h);

    let offsetX = 0;
    let offsetY = 0;
    if (!reduceMotion && state.shake > 0.1) {
      offsetX = rand(-state.shake, state.shake);
      offsetY = rand(-state.shake, state.shake);
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    if (state.bgCanvas) {
      ctx.drawImage(state.bgCanvas, 0, 0, view.w, view.h);
    } else {
      paintBackground(ctx);
    }
    state.cards.forEach((card) => {
      if (card.kind !== 'gold') drawCard(card);
    });
    state.cards.forEach((card) => {
      if (card.kind === 'gold') drawCard(card);
    });
    if (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'ending') drawFrame();
    drawGoalStamp();
    drawParticles();
    drawPopups();
    ctx.restore();

    if (state.flash > 0.001) {
      ctx.globalAlpha = Math.min(0.4, state.flash);
      ctx.fillStyle = state.flashColor;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalAlpha = 1;
    }
  }

  /* ============================================================
     Input & keyboard
     ============================================================ */

  function pointFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event) {
    if (state.phase !== 'playing') return;
    Sound.init();
    event.preventDefault();
    activePointers.add(event.pointerId);
    const point = pointFromEvent(event);
    const hitFake = tapAt(point.x, point.y);
    if (!hitFake) state.frame.target = point.x;
    try {
      if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      /* pointer capture is optional */
    }
  }

  function onPointerMove(event) {
    if (state.phase !== 'playing') return;
    if (event.pointerType === 'mouse' || activePointers.has(event.pointerId)) {
      const point = pointFromEvent(event);
      state.frame.target = point.x;
      event.preventDefault();
    }
  }

  function releasePointer(event) {
    activePointers.delete(event.pointerId);
  }

  function trapFocus(event) {
    const screen = document.querySelector('.screen:not([hidden])');
    if (!screen) return;
    const focusables = Array.from(screen.querySelectorAll('button:not([disabled]), a[href]')).filter(
      (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!screen.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  function onKeyDown(event) {
    const key = event.key;

    if (key === 'Tab') {
      trapFocus(event);
      return;
    }

    if (key === 'Escape') {
      if (!screenEls.howto.hidden) {
        event.preventDefault();
        closeHowto();
        return;
      }
      if (state.phase === 'paused') {
        event.preventDefault();
        resumeRun();
        return;
      }
      if (state.phase === 'playing') {
        event.preventDefault();
        pauseRun();
        return;
      }
    }

    if (key === 'p' || key === 'P') {
      if (!screenEls.howto.hidden) return;
      if (state.phase === 'playing') {
        event.preventDefault();
        pauseRun();
      } else if (state.phase === 'paused') {
        event.preventDefault();
        resumeRun();
      }
      return;
    }

    if (key === 'm' || key === 'M') {
      event.preventDefault();
      toggleMute();
      return;
    }

    if (state.phase !== 'playing') return;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      state.keys.left = true;
      event.preventDefault();
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      state.keys.right = true;
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const key = event.key;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') state.keys.left = false;
    if (key === 'ArrowRight' || key === 'd' || key === 'D') state.keys.right = false;
  }

  /* ============================================================
     Wiring
     ============================================================ */

  function bindEvents() {
    buttons.start.addEventListener('click', () => {
      Sound.init();
      startRun();
    });
    buttons.howto.addEventListener('click', openHowto);
    buttons.pauseHow.addEventListener('click', openHowto);
    buttons.overHow.addEventListener('click', openHowto);
    buttons.closeHow.addEventListener('click', closeHowto);
    buttons.gotIt.addEventListener('click', closeHowto);
    buttons.resume.addEventListener('click', resumeRun);
    buttons.pauseRestart.addEventListener('click', () => {
      Sound.ui();
      startRun();
    });
    buttons.quit.addEventListener('click', quitToMenu);
    buttons.again.addEventListener('click', startRun);
    buttons.overMenu.addEventListener('click', quitToMenu);
    buttons.mute.addEventListener('click', toggleMute);
    buttons.pause.addEventListener('click', () => {
      if (state.phase === 'playing') pauseRun();
      else if (state.phase === 'paused') resumeRun();
    });

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => {
      state.keys.left = false;
      state.keys.right = false;
      });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.phase === 'playing') pauseRun(true);
    });

    let resizeTimer = 0;
    const scheduleMeasure = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 80);
    };
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('orientationchange', () => setTimeout(measure, 260));
    if (typeof ResizeObserver !== 'undefined' && play) {
      try {
        new ResizeObserver(scheduleMeasure).observe(play);
      } catch (error) {
        /* older engines keep the resize listener */
      }
    }
  }

  /* ============================================================
     Main loop & boot
     ============================================================ */

  let lastTs = 0;

  function loop(timestamp) {
    const dt = lastTs ? Math.min(0.05, Math.max(0.0001, (timestamp - lastTs) / 1000)) : 0.016;
    lastTs = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function init() {
    if (!ctx) return;
    buildLives();
    applyMuteUI();
    updateBestLabels();
    if (goalTotal) goalTotal.textContent = String(GOAL_PICS);
    Object.entries(screenEls).forEach(([key, el]) => {
      if (el && key !== 'menu') {
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
      }
    });
    measure();
    bindEvents();
    setPhase('menu');
    showScreen('menu', false);
    enterMenu();
    updateHud();
    draw();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
