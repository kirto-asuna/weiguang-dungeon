(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  const TAU = Math.PI * 2;
  const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "SimHei", sans-serif';
  const STEP = 1 / 60;
  const SETTINGS_KEY = 'microDungeon.v3.settings';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  // ---------------------------------------------------------------------------
  // UI references
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('stage');
  const liveStatus = document.getElementById('live-status');

  const screens = {
    title: document.getElementById('screen-title'),
    pause: document.getElementById('screen-pause'),
    upgrade: document.getElementById('screen-upgrade'),
    result: document.getElementById('screen-result'),
  };

  const ui = {
    start: document.getElementById('btn-start'),
    muteTitle: document.getElementById('btn-mute-title'),
    resume: document.getElementById('btn-resume'),
    restartPause: document.getElementById('btn-restart-pause'),
    mutePause: document.getElementById('btn-mute-pause'),
    titlePause: document.getElementById('btn-title-pause'),
    retry: document.getElementById('btn-retry'),
    titleResult: document.getElementById('btn-title-result'),
    upgradeCards: document.getElementById('upgrade-cards'),
    bestLine: document.getElementById('best-line'),
    resultEyebrow: document.getElementById('result-eyebrow'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultStats: document.getElementById('result-stats'),
  };

  // ---------------------------------------------------------------------------
  // Game constants
  // ---------------------------------------------------------------------------
  const VIEW_W = 640;
  const VIEW_H = 360;

  const TILE = 16;
  const ROOM_COLS = 28;
  const ROOM_ROWS = 16;
  const ROOM_W = ROOM_COLS * TILE;
  const ROOM_H = ROOM_ROWS * TILE;
  const ROOM_X = (VIEW_W - ROOM_W) / 2;
  const ROOM_Y = 46;

  const PLAY = {
    left: ROOM_X + TILE,
    top: ROOM_Y + TILE,
    right: ROOM_X + ROOM_W - TILE,
    bottom: ROOM_Y + ROOM_H - TILE,
  };

  const PORTAL = { x: 320, y: ROOM_Y + 38 };
  const SPAWN = { x: 320, y: ROOM_Y + ROOM_H - 47 };
  const ROOM_CENTER = { x: 320, y: ROOM_Y + ROOM_H / 2 };

  const HUD_H = 32;
  const DASH_TIME = 0.16;
  const DASH_SPEED = 500;
  const DASH_COOLDOWN = 1.1;
  const DASH_IFRAMES = 0.2;
  const IFRAMES = 0.9;
  const PLAYER_SPEED = 115;

  const TILEMAP_COLS = 12;

  const TILES = {
    floor: [49, 50, 51, 52],
    brick: 14,
    wallTop: 38,
    skullWall: 20,
    player: 84,
    slime: 108,
    bat: 124,
    boss: 110,
    chestClosed: 89,
    chestOpen: 90,
    potionGreen: 114,
    potionRed: 115,
    potionBlue: 116,
    dagger: 105,
  };

  const ST = Object.freeze({
    TITLE: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    UPGRADE: 'upgrade',
    VICTORY: 'victory',
    DEFEAT: 'defeat',
  });

  const WEAPONS = {
    staff: {
      id: 'staff',
      name: '微光法杖',
      tag: '稳定单发',
      cooldown: 0.24,
      damage: 10,
      speed: 380,
      pellets: 1,
      spread: 0,
      life: 1.15,
      size: 3,
      color: '#8af7ff',
      sound: 'shootStaff',
    },
    scatter: {
      id: 'scatter',
      name: '星屑霰弹',
      tag: '近距爆发',
      cooldown: 0.68,
      damage: 5,
      speed: 340,
      pellets: 5,
      spread: 0.42,
      life: 0.44,
      size: 2.5,
      color: '#ffd66b',
      sound: 'shootScatter',
    },
  };

  const UPGRADES = [
    { id: 'vigor', name: '强健', tile: TILES.potionRed, desc: '生命上限 +2，并回复 2 点生命' },
    { id: 'arcane', name: '奥能', tile: TILES.potionBlue, desc: '所有伤害提高 25%' },
    { id: 'haste', name: '迅捷', tile: TILES.potionGreen, desc: '攻击间隔缩短 20%' },
    { id: 'light', name: '轻盈', tile: TILES.dagger, desc: '冲刺冷却缩短 25%' },
    { id: 'leech', name: '汲血锋刃', iconSrc: 'assets/icons/upgrade-leech.png', desc: '每命中 6 次，回复 1 点生命' },
    { id: 'adrenaline', name: '濒死疾走', iconSrc: 'assets/icons/upgrade-adrenaline.png', desc: '受击后 2 秒内，移动速度 +30%' },
  ];

  const ROOMS = [
    {
      type: 'boss',
      title: '深渊王座',
      hint: '清理先遣怪，击败深渊看守',
      spawns: [
        { type: 'slime', x: 188, y: 124 },
        { type: 'slime', x: 452, y: 124 },
        { type: 'bat', x: 238, y: 196 },
        { type: 'bat', x: 402, y: 196 },
      ],
      boss: { x: 320, y: 146 },
    },
  ];

  // ---------------------------------------------------------------------------
  // Audio (all sounds are generated, no audio files needed)
  // ---------------------------------------------------------------------------
  const Sfx = (() => {
    let audio = null;
    let master = null;
    let musicTimer = null;
    let musicStep = 0;
    let musicPlaying = false;
    let muted = false;

    function ensure() {
      if (audio) return;
      try {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        audio = new AudioCtor();
        master = audio.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(audio.destination);
        musicTimer = window.setInterval(tickMusic, 245);
      } catch (err) {
        audio = null;
        master = null;
      }
    }

    function tone(freq, dur, type = 'square', vol = 0.04, slideTo = null, delay = 0) {
      if (!audio || muted) return;
      try {
        const start = audio.currentTime + delay;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freq), start);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
        }
        gain.gain.setValueAtTime(vol, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + dur + 0.03);
      } catch (err) {
        // Audio is optional; never let it break the game.
      }
    }

    function noise(dur, vol = 0.03, cutoff = 1800, delay = 0) {
      if (!audio || muted) return;
      try {
        const start = audio.currentTime + delay;
        const length = Math.max(1, Math.floor(audio.sampleRate * dur));
        const buffer = audio.createBuffer(1, length, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        const gain = audio.createGain();
        gain.gain.setValueAtTime(vol, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start(start);
      } catch (err) {
        // Audio is optional.
      }
    }

    function motif(notes, type = 'triangle', vol = 0.035, gap = 0.09) {
      notes.forEach((note, i) => tone(MIDI(note), 0.26, type, vol, null, i * gap));
    }

    function tickMusic() {
      if (!audio || !musicPlaying || muted) return;
      const melody = [57, 64, 69, 64, 55, 62, 67, 62, 53, 60, 65, 60, 52, 59, 64, 59];
      const step = musicStep % melody.length;
      musicStep += 1;
      tone(MIDI(melody[step]), 0.42, 'triangle', 0.014);
      if (step % 4 === 0) {
        tone(MIDI([45, 43, 41, 40][Math.floor(step / 4)]), 0.86, 'sine', 0.032);
      }
    }

    return {
      init() {
        ensure();
        if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
      },
      setMuted(value) {
        muted = Boolean(value);
        if (master) master.gain.value = muted ? 0 : 0.55;
        if (!muted && audio && audio.state === 'suspended') audio.resume().catch(() => {});
      },
      startMusic() {
        ensure();
        musicPlaying = true;
        if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
      },
      pauseMusic() {
        musicPlaying = false;
      },
      shootStaff() {
        tone(720, 0.055, 'square', 0.028, 1080);
      },
      shootScatter() {
        noise(0.08, 0.04, 1900);
        tone(150, 0.12, 'square', 0.038, 70);
      },
      hit() {
        tone(520, 0.035, 'square', 0.022, 300);
      },
      heal() {
        tone(MIDI(72), 0.09, 'triangle', 0.03);
        tone(MIDI(76), 0.1, 'triangle', 0.03, null, 0.06);
        tone(MIDI(79), 0.14, 'triangle', 0.03, null, 0.12);
      },
      enemyDie() {
        tone(300, 0.12, 'sawtooth', 0.034, 90);
        noise(0.08, 0.027, 1300);
      },
      hurt() {
        tone(140, 0.18, 'sawtooth', 0.06, 60);
        noise(0.1, 0.04, 800);
      },
      dash() {
        tone(380, 0.08, 'sine', 0.024, 900);
        noise(0.07, 0.026, 2300);
      },
      portal() {
        tone(MIDI(64), 0.16, 'triangle', 0.035, null, 0);
        tone(MIDI(69), 0.16, 'triangle', 0.035, null, 0.09);
        tone(MIDI(76), 0.24, 'triangle', 0.035, null, 0.18);
      },
      chest() {
        tone(880, 0.08, 'triangle', 0.035);
        tone(1320, 0.14, 'triangle', 0.035, null, 0.08);
      },
      upgrade() {
        motif([72, 76, 79, 84]);
      },
      bossCast() {
        tone(110, 0.3, 'sawtooth', 0.045, 300);
      },
      bossDash() {
        noise(0.2, 0.045, 900);
        tone(90, 0.25, 'square', 0.035, 50);
      },
      bossShoot() {
        tone(240, 0.12, 'square', 0.026, 170);
      },
      bossPhase() {
        noise(0.25, 0.05, 600);
        tone(62, 0.45, 'sawtooth', 0.05, 40);
      },
      bossDown() {
        noise(0.4, 0.055, 520);
        tone(180, 0.6, 'sawtooth', 0.05, 48);
        motif([64, 67, 72], 'triangle', 0.04, 0.12);
      },
      coin() {
        tone(1320, 0.045, 'square', 0.012, 1760);
      },
      click() {
        tone(600, 0.03, 'square', 0.015);
      },
      victory() {
        motif([72, 76, 79, 84, 79, 84], 'triangle', 0.042, 0.12);
      },
      defeat() {
        motif([64, 60, 57, 52], 'triangle', 0.042, 0.16);
      },
    };
  })();

  // ---------------------------------------------------------------------------
  // Runtime state
  // ---------------------------------------------------------------------------
  const settings = { muted: false, bestTimeMs: null };
  const debugEnabled = new URLSearchParams(window.location.search).has('debug');

  let sheetReady = false;
  let roomBg = null;
  let backdropStars = [];
  let tintCache = new Map();

  let state = ST.TITLE;
  let run = null;
  let enemies = [];
  let bullets = [];
  let particles = [];
  let coins = [];
  let damageNumbers = [];
  let boss = null;

  let shake = { time: 0, mag: 0 };
  let banner = { title: '', sub: '', life: 0, total: 1 };
  let hurtFlash = 0;
  let acc = 0;
  let lastTs = 0;

  const input = {
    keys: new Set(),
    mouse: { x: 320, y: 180, inside: false, down: false },
    dashBuffer: 0,
    interact: false,
  };

  const img = new Image();

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------
  function loadSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        settings.muted = Boolean(parsed.muted);
        settings.bestTimeMs = Number.isFinite(parsed.bestTimeMs) ? Math.max(0, Math.round(parsed.bestTimeMs)) : null;
      }
    } catch (err) {
      // localStorage may be blocked under file:// in some browsers.
    }
  }

  function saveSettings() {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (err) {
      // Ignore storage failures; the game still works for this session.
    }
  }

  function updateMuteLabels() {
    const label = settings.muted ? '音效：关' : '音效：开';
    ui.muteTitle.textContent = label;
    ui.mutePause.textContent = label;
  }

  function updateBestLine() {
    if (settings.bestTimeMs == null) {
      ui.bestLine.textContent = '尚无通关纪录';
    } else {
      ui.bestLine.textContent = `最佳通关：${formatTime(settings.bestTimeMs / 1000)}`;
    }
  }

  function toggleMute() {
    settings.muted = !settings.muted;
    Sfx.setMuted(settings.muted);
    if (!settings.muted) {
      Sfx.init();
      Sfx.click();
    }
    updateMuteLabels();
    saveSettings();
  }

  // ---------------------------------------------------------------------------
  // Screens / focus / announcements
  // ---------------------------------------------------------------------------
  function blurActive() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function focusAfter(el) {
    if (!el) return;
    window.requestAnimationFrame(() => {
      if (!el.closest('.hidden') && !el.disabled) el.focus({ preventScroll: true });
    });
  }

  function setVisibleScreen(name) {
    Object.entries(screens).forEach(([key, screen]) => {
      screen.classList.toggle('hidden', key !== name);
    });
    if (name === null) {
      blurActive();
      return;
    }
    const focusTarget = {
      title: ui.start,
      pause: ui.resume,
      upgrade: ui.upgradeCards.querySelector('button'),
      result: ui.retry,
    }[name];
    focusAfter(focusTarget);
  }

  function announce(text) {
    if (!liveStatus) return;
    liveStatus.textContent = text;
  }

  function showBanner(title, sub = '', duration = 2.3) {
    banner = { title, sub, life: duration, total: duration };
  }

  // ---------------------------------------------------------------------------
  // Run / room lifecycle
  // ---------------------------------------------------------------------------
  function createPlayer() {
    return {
      x: SPAWN.x,
      y: SPAWN.y,
      r: 5.5,
      aimX: 0,
      aimY: -1,
      fireCd: 0,
      dashCd: 0,
      dashTime: 0,
      dashDirX: 0,
      dashDirY: 0,
      invuln: 0,
      flash: 0,
      speedBoostTimer: 0,
      trail: [],
    };
  }

  function createRunState() {
    return {
      roomIndex: 0,
      hp: 5,
      maxHp: 5,
      weapons: ['staff', 'scatter'],
      weaponIndex: 0,
      upgrades: [],
      stats: { damageMult: 1, cooldownMult: 1, dashCdMult: 1 },
      leechHits: 0,
      coins: 0,
      kills: 0,
      time: 0,
      damageTaken: 0,
      portalActive: false,
      portalGrace: 0,
      pendingUpgradeTimer: 0,
      roomCleared: false,
      chestOpened: false,
      upgradeOptions: [],
      waveActive: false,
      bossSpawned: false,
      bossSpawnTimer: 0,
      victoryTimer: 0,
      player: createPlayer(),
    };
  }

  function currentRoom() {
    return run ? ROOMS[run.roomIndex] : null;
  }

  function resetPlayer(player) {
    player.x = SPAWN.x;
    player.y = SPAWN.y;
    player.aimX = 0;
    player.aimY = -1;
    player.fireCd = 0;
    player.dashCd = 0;
    player.dashTime = 0;
    player.invuln = 0;
    player.flash = 0;
    player.speedBoostTimer = 0;
    player.trail = [];
  }

  function spawnEnemy(type, x, y) {
    const base = {
      x,
      y,
      flash: 0,
      dead: false,
      anim: Math.random() * TAU,
      seed: Math.random() * TAU,
      knockX: 0,
      knockY: 0,
    };

    if (type === 'slime') {
      enemies.push({
        ...base,
        type: 'slime',
        tile: TILES.slime,
        r: 6.5,
        hp: 18,
        maxHp: 18,
        speed: 36,
        contact: 1,
      });
      return;
    }

    if (type === 'bat') {
      enemies.push({
        ...base,
        type: 'bat',
        tile: TILES.bat,
        r: 5,
        hp: 10,
        maxHp: 10,
        speed: 68,
        contact: 1,
      });
      return;
    }

    if (type === 'boss') {
      boss = {
        ...base,
        type: 'boss',
        tile: TILES.boss,
        isBoss: true,
        r: 18,
        hp: 240,
        maxHp: 240,
        speed: 32,
        contact: 1,
        phase: 1,
        shootTimer: 1.4,
        dashTimer: 4.0,
        castTime: 0,
        dashTime: 0,
        dashVx: 0,
        dashVy: 0,
        aimX: 0,
        aimY: 1,
        warnTime: 0,
      };
      enemies.push(boss);
    }
  }

  function enterRoom(index, options = {}) {
    const room = ROOMS[index];
    run.roomIndex = index;
    run.portalActive = room.type === 'start';
    run.portalGrace = 0.3;
    run.pendingUpgradeTimer = 0;
    run.roomCleared = false;
    run.chestOpened = false;
    run.upgradeOptions = [];
    run.waveActive = room.spawns.length > 0;
    run.bossSpawned = false;
    run.bossSpawnTimer = 0;
    run.victoryTimer = 0;

    enemies = [];
    bullets = [];
    particles = [];
    coins = [];
    damageNumbers = [];
    boss = null;
    resetPlayer(run.player);

    room.spawns.forEach((spawn) => spawnEnemy(spawn.type, spawn.x, spawn.y));

    if (room.type === 'rest') {
      if (run.hp < run.maxHp) run.hp += 1;
      run.pendingUpgradeTimer = 0.7;
    }

    if (!options.silent) {
      const bannerTitle = ROOMS.length === 1 ? `最终试炼 · ${room.title}` : `第 ${index + 1} 间 · ${room.title}`;
      showBanner(bannerTitle, room.hint, 2.3);
      announce(`${bannerTitle}，${room.hint}`);
    }
  }

  function prepareTitleScene() {
    clearInput();
    state = ST.TITLE;
    acc = 0;
    run = createRunState();
    banner = { title: '', sub: '', life: 0, total: 1 };
    hurtFlash = 0;
    shake = { time: 0, mag: 0 };
    enterRoom(0, { silent: true });
    Sfx.pauseMusic();
    setVisibleScreen('title');
    updateBestLine();
    updateMuteLabels();
  }

  function startRun() {
    if (!sheetReady) return;
    Sfx.init();
    clearInput();
    acc = 0;
    run = createRunState();
    state = ST.PLAYING;
    banner = { title: '', sub: '', life: 0, total: 1 };
    hurtFlash = 0;
    shake = { time: 0, mag: 0 };
    enterRoom(0, { silent: false });
    setVisibleScreen(null);
    updateMuteLabels();
    Sfx.startMusic();
    announce('试炼开始');
  }

  function pauseGame() {
    if (state !== ST.PLAYING) return;
    state = ST.PAUSED;
    clearInput();
    acc = 0;
    Sfx.pauseMusic();
    setVisibleScreen('pause');
    updateMuteLabels();
    announce('游戏暂停');
  }

  function resumeGame() {
    if (state !== ST.PAUSED) return;
    state = ST.PLAYING;
    clearInput();
    acc = 0;
    setVisibleScreen(null);
    Sfx.startMusic();
    announce('继续游戏');
  }

  function returnToTitle() {
    prepareTitleScene();
  }

  function finishRun(victory) {
    if (state !== ST.PLAYING) return;
    state = victory ? ST.VICTORY : ST.DEFEAT;
    clearInput();
    acc = 0;
    Sfx.pauseMusic();

    let newRecord = false;
    if (victory) {
      const ms = Math.round(run.time * 1000);
      if (settings.bestTimeMs == null || ms < settings.bestTimeMs) {
        settings.bestTimeMs = ms;
        saveSettings();
        newRecord = true;
      }
      Sfx.victory();
    } else {
      Sfx.defeat();
    }

    ui.resultEyebrow.textContent = victory ? '试炼完成' : '试炼结束';
    ui.resultTitle.textContent = victory ? '凯旋' : '陨落';
    ui.resultTitle.className = victory ? 'win' : 'lose';
    ui.resultSubtitle.textContent = victory
      ? (newRecord ? '新的最快通关纪录！' : '你击败了深渊看守，单关试炼完成。')
      : '你倒在了深渊王座。';

    ui.resultStats.innerHTML = [
      `<div class="stat"><span>用时</span><strong>${formatTime(run.time)}</strong></div>`,
      `<div class="stat"><span>击倒</span><strong>${run.kills}</strong></div>`,
      `<div class="stat"><span>星尘</span><strong>${run.coins}</strong></div>`,
      `<div class="stat"><span>承受伤害</span><strong>${run.damageTaken}</strong></div>`,
    ].join('');

    updateBestLine();
    setVisibleScreen('result');
    announce(victory ? '试炼完成，凯旋' : '试炼失败');
  }

  // ---------------------------------------------------------------------------
  // Combat helpers
  // ---------------------------------------------------------------------------
  function addParticle(x, y, vx, vy, life, color, size = 2) {
    if (particles.length > 500) particles.splice(0, particles.length - 500);
    particles.push({ x, y, vx, vy, life, maxLife: life, color, size });
  }

  function addBurst(x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 20 + Math.random() * 85;
      addParticle(
        x + (Math.random() * 6 - 3),
        y + (Math.random() * 6 - 3),
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.25 + Math.random() * 0.35,
        color,
        Math.random() < 0.3 ? 3 : 2
      );
    }
  }

  function addDamageNumber(x, y, text, color) {
    damageNumbers.push({ x, y, text, color, life: 0.6, maxLife: 0.6, vy: -26 });
  }

  function addShake(mag, time) {
    if (mag >= shake.mag || shake.time <= 0) shake.mag = mag;
    shake.time = Math.max(shake.time, time);
  }

  function spawnCoin(x, y, vx, vy, pickupDelay = 0.25, value = 1) {
    coins.push({
      x,
      y,
      vx,
      vy,
      value,
      life: 12,
      pickupDelay,
      collected: false,
    });
  }

  function dropCoins(x, y, count = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 35 + Math.random() * 60;
      spawnCoin(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 0.25 + Math.random() * 0.15);
    }
  }

  function clampPlayer(player) {
    player.x = clamp(player.x, PLAY.left + player.r, PLAY.right - player.r);
    player.y = clamp(player.y, PLAY.top + player.r, PLAY.bottom - player.r);
  }

  function clampEntity(entity) {
    entity.x = clamp(entity.x, PLAY.left + entity.r, PLAY.right - entity.r);
    entity.y = clamp(entity.y, PLAY.top + entity.r, PLAY.bottom - entity.r);
  }

  function insidePlayBounds(x, y, margin = 0) {
    return x >= PLAY.left - margin && x <= PLAY.right + margin && y >= PLAY.top - margin && y <= PLAY.bottom + margin;
  }

  function activatePortal(grace = 0.45, options = {}) {
    if (!run || run.portalActive) return;
    run.portalActive = true;
    run.portalGrace = grace;
    run.roomCleared = true;
    run.pendingUpgradeTimer = 0;
    Sfx.portal();
    addBurst(PORTAL.x, PORTAL.y, 16, '#b996ff');
    addBurst(PORTAL.x, PORTAL.y, 8, '#8af7ff');
    if (options.announce !== false) {
      showBanner('通路已开启', '走进顶部的传送门，前往下一间', 1.9);
      announce('通路已开启');
    }
  }

  function applyUpgrade(def) {
    if (def.id === 'vigor') {
      run.maxHp += 2;
      run.hp = Math.min(run.maxHp, run.hp + 2);
    } else if (def.id === 'arcane') {
      run.stats.damageMult *= 1.25;
    } else if (def.id === 'haste') {
      run.stats.cooldownMult *= 0.8;
    } else if (def.id === 'light') {
      run.stats.dashCdMult *= 0.75;
    }
    // 汲血锋刃与濒死疾走是运行时判定，见 damageEnemy / hurtPlayer。
  }

  function openUpgradeScreen() {
    if (state !== ST.PLAYING || !run) return;
    const available = UPGRADES.filter((upgrade) => !run.upgrades.includes(upgrade.id));
    if (available.length === 0) {
      activatePortal(0.4, { announce: true });
      return;
    }

    run.upgradeOptions = shuffle(available).slice(0, 3);
    ui.upgradeCards.innerHTML = '';

    run.upgradeOptions.forEach((def, index) => {
      let iconMarkup;
      if (def.iconSrc) {
        iconMarkup = `<img class="upgrade-icon-img" src="${def.iconSrc}" alt="" draggable="false">`;
      } else {
        const col = def.tile % TILEMAP_COLS;
        const row = Math.floor(def.tile / TILEMAP_COLS);
        iconMarkup = `<span class="tile-icon" style="background-position: -${col * 48}px -${row * 48}px"></span>`;
      }
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card';
      card.dataset.upgradeId = def.id;
      card.innerHTML = [
        iconMarkup,
        `<span class="card-name">${def.name}</span>`,
        `<span class="card-desc">${def.desc}</span>`,
        `<span class="card-key">按 ${index + 1} 选择</span>`,
      ].join('');
      card.addEventListener('click', () => chooseUpgrade(def.id));
      ui.upgradeCards.appendChild(card);
    });

    state = ST.UPGRADE;
    clearInput();
    acc = 0;
    Sfx.pauseMusic();
    setVisibleScreen('upgrade');
    announce('在微光祭坛选择一项祝福');
  }

  function chooseUpgrade(id) {
    if (state !== ST.UPGRADE || !run) return;
    const def = UPGRADES.find((upgrade) => upgrade.id === id);
    if (!def || run.upgrades.includes(id)) return;

    applyUpgrade(def);
    run.upgrades.push(id);
    run.pendingUpgradeTimer = 0;
    state = ST.PLAYING;
    clearInput();
    acc = 0;
    setVisibleScreen(null);
    Sfx.startMusic();
    Sfx.upgrade();
    showBanner(`获得祝福 · ${def.name}`, def.desc, 2.1);
    activatePortal(0.35, { announce: false });
    announce(`获得祝福：${def.name}`);
  }

  function openChest() {
    if (!run || run.chestOpened) return;
    run.chestOpened = true;
    if (!run.weapons.includes('scatter')) run.weapons.push('scatter');
    Sfx.chest();
    addBurst(ROOM_CENTER.x, ROOM_CENTER.y, 18, '#ffd66b');
    addBurst(ROOM_CENTER.x, ROOM_CENTER.y, 10, '#8af7ff');
    showBanner('获得新武器 · 星屑霰弹', '按 Q 切换武器，近距离五连爆发', 2.4);
    activatePortal(0.45, { announce: false });
    announce('获得新武器星屑霰弹，按 Q 切换');
  }

  function cycleWeapon() {
    if (!run || run.weapons.length < 2) return;
    run.weaponIndex = (run.weaponIndex + 1) % run.weapons.length;
    run.player.fireCd = Math.max(run.player.fireCd, 0.08);
    Sfx.click();
  }

  function fireWeapon() {
    const player = run.player;
    const weapon = WEAPONS[run.weapons[run.weaponIndex]];
    player.fireCd = Math.max(0.05, weapon.cooldown * run.stats.cooldownMult);

    const base = Math.atan2(player.aimY, player.aimX);
    const count = weapon.pellets;
    for (let i = 0; i < count; i += 1) {
      let angle = base;
      if (count > 1) {
        angle += (i / (count - 1) - 0.5) * weapon.spread;
        angle += (Math.random() - 0.5) * 0.025;
      }
      bullets.push({
        team: 'player',
        x: player.x + player.aimX * 10,
        y: player.y + player.aimY * 10,
        vx: Math.cos(angle) * weapon.speed,
        vy: Math.sin(angle) * weapon.speed,
        r: weapon.size,
        damage: weapon.damage * run.stats.damageMult,
        life: weapon.life,
        maxLife: weapon.life,
        color: weapon.color,
      });
    }

    for (let i = 0; i < 3; i += 1) {
      const angle = base + Math.PI + (Math.random() - 0.5) * 0.9;
      addParticle(
        player.x + player.aimX * 8,
        player.y + player.aimY * 8,
        Math.cos(angle) * (25 + Math.random() * 35),
        Math.sin(angle) * (25 + Math.random() * 35),
        0.18 + Math.random() * 0.1,
        weapon.color,
        2
      );
    }

    if (weapon.sound === 'shootScatter') Sfx.shootScatter();
    else Sfx.shootStaff();
  }

  function hurtPlayer(amount, sourceX, sourceY) {
    if (!run || state !== ST.PLAYING || run.player.invuln > 0) return;
    const player = run.player;
    run.hp -= amount;
    run.damageTaken += amount;
    player.invuln = IFRAMES;
    player.flash = 0.2;
    if (run.upgrades.includes('adrenaline')) {
      player.speedBoostTimer = 2;
      addDamageNumber(player.x, player.y - 24, '疾走', '#8af7ff');
      addBurst(player.x, player.y, 6, '#8af7ff');
    }

    const dx = player.x - sourceX;
    const dy = player.y - sourceY;
    const distance = Math.hypot(dx, dy) || 1;
    player.x += (dx / distance) * 10;
    player.y += (dy / distance) * 10;
    clampPlayer(player);

    hurtFlash = 0.28;
    addShake(5, 0.18);
    addBurst(player.x, player.y, 12, '#ff7a9c');
    addDamageNumber(player.x, player.y - 14, `-${amount}`, '#ff99ad');
    Sfx.hurt();

    if (run.hp < 0) run.hp = 0;
  }

  function damageEnemy(enemy, amount, sourceX, sourceY) {
    if (!enemy || enemy.dead) return;
    if (enemy.isBoss && enemy.warnTime > 0) {
      addBurst(enemy.x, enemy.y, 3, '#ffd66b');
      return;
    }
    enemy.hp -= amount;
    enemy.flash = 0.18;

    const dx = enemy.x - sourceX;
    const dy = enemy.y - sourceY;
    const distance = Math.hypot(dx, dy) || 1;
    if (!enemy.isBoss) {
      enemy.knockX += (dx / distance) * 170;
      enemy.knockY += (dy / distance) * 170;
    }

    addDamageNumber(enemy.x + (Math.random() * 8 - 4), enemy.y - enemy.r - 3, `${Math.round(amount)}`, '#8af7ff');
    addBurst(enemy.x, enemy.y, 5, '#b9fbff');
    Sfx.hit();

    if (run && run.upgrades.includes('leech') && run.hp > 0) {
      run.leechHits += 1;
      if (run.leechHits >= 6) {
        run.leechHits = 0;
        if (run.hp < run.maxHp) {
          run.hp += 1;
          addDamageNumber(run.player.x, run.player.y - 20, '+1', '#7dffa6');
          addBurst(run.player.x, run.player.y, 10, '#7dffa6');
          Sfx.heal();
        }
      }
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      killEnemy(enemy);
    }
  }

  function killEnemy(enemy) {
    if (!enemy || enemy.dead) return;
    enemy.dead = true;
    run.kills += 1;

    if (enemy.isBoss) {
      handleBossDeath(enemy);
      return;
    }

    dropCoins(enemy.x, enemy.y, 1);
    addBurst(enemy.x, enemy.y, 12, enemy.type === 'slime' ? '#6df5a0' : '#c9b9ff');
    Sfx.enemyDie();
  }

  function handleBossDeath(bossEnemy) {
    Sfx.bossDown();
    addShake(10, 0.55);
    hurtFlash = 0;

    // The remaining adds fade away and all hostile bullets are neutralised.
    for (const enemy of enemies) {
      if (enemy !== bossEnemy && !enemy.dead) {
        enemy.dead = true;
        addBurst(enemy.x, enemy.y, 8, '#8af7ff');
      }
    }
    for (const bullet of bullets) {
      if (bullet.team === 'enemy') bullet.life = 0;
    }

    for (let i = 0; i < 12; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 40 + Math.random() * 95;
      spawnCoin(bossEnemy.x, bossEnemy.y, Math.cos(angle) * speed, Math.sin(angle) * speed, 0.3);
    }

    addBurst(bossEnemy.x, bossEnemy.y, 40, '#ff7a9c');
    addBurst(bossEnemy.x, bossEnemy.y, 20, '#8af7ff');
    run.victoryTimer = 1.4;
    showBanner('深渊看守已倒下', '单关试炼完成', 1.4);
    announce('深渊看守已倒下，单关试炼完成');
  }

  function updateBoss(bossEnemy, dt) {
    const player = run.player;

    if (bossEnemy.warnTime > 0) {
      bossEnemy.warnTime = Math.max(0, bossEnemy.warnTime - dt);
      bossEnemy.flash = Math.max(bossEnemy.flash, 0.1);
      if (bossEnemy.warnTime > 0) return;
      bossEnemy.castTime = 0;
      bossEnemy.dashTime = 0;
      bossEnemy.dashVx = 0;
      bossEnemy.dashVy = 0;
      bossEnemy.phase = 2;
      bossEnemy.shootTimer = 0.9;
      bossEnemy.dashTimer = 2.2;
      bossEnemy.flash = 0.3;
      spawnEnemy('slime', bossEnemy.x - 92, bossEnemy.y + 28);
      spawnEnemy('slime', bossEnemy.x + 92, bossEnemy.y + 28);
      showBanner('深渊看守 · 狂暴', '弹幕更密集，还会召唤史莱姆', 2.0);
      addShake(8, 0.4);
      addBurst(bossEnemy.x, bossEnemy.y, 30, '#ff5c7a');
      return;
    }

    if (bossEnemy.castTime > 0) {
      bossEnemy.castTime -= dt;
      bossEnemy.flash = Math.max(bossEnemy.flash, 0.12);
      if (bossEnemy.castTime <= 0) {
        bossEnemy.castTime = 0;
        bossEnemy.dashTime = 0.32;
        bossEnemy.flash = 0.3;
        Sfx.bossDash();
        addShake(4, 0.12);
        addBurst(bossEnemy.x, bossEnemy.y, 10, '#ff5c7a');
      }
      return;
    }

    if (bossEnemy.dashTime > 0) {
      bossEnemy.dashTime -= dt;
      bossEnemy.x += bossEnemy.dashVx * dt;
      bossEnemy.y += bossEnemy.dashVy * dt;
      if (Math.random() < 0.75) {
        addParticle(
          bossEnemy.x + (Math.random() * 22 - 11),
          bossEnemy.y + (Math.random() * 22 - 11),
          0,
          0,
          0.25,
          '#ff5c7a',
          2
        );
      }
      if (bossEnemy.dashTime <= 0) {
        bossEnemy.dashTime = 0;
        bossEnemy.dashVx = 0;
        bossEnemy.dashVy = 0;
        bossEnemy.dashTimer = bossEnemy.phase === 2 ? 3.4 : 4.8;
        bossEnemy.flash = 0.2;
        addShake(3, 0.14);
      }
      return;
    }

    // 0.9 秒狂暴预警：暂停行动、清除弹幕，期间首领短暂无敌。
    if (bossEnemy.phase === 1 && bossEnemy.hp <= bossEnemy.maxHp * 0.5) {
      bossEnemy.warnTime = 0.9;
      bossEnemy.flash = 0.3;
      for (const bullet of bullets) {
        if (bullet.team === 'enemy') bullet.life = 0;
      }
      Sfx.bossPhase();
      addShake(6, 0.35);
      showBanner('首领狂暴了', '保持走位！', 1.25);
      addBurst(bossEnemy.x, bossEnemy.y, 20, '#ffd66b');
      announce('首领狂暴了，保持走位');
      return;
    }

    const dx = player.x - bossEnemy.x;
    const dy = player.y - bossEnemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    const nx = dx / distance;
    const ny = dy / distance;

    if (distance > 132) {
      bossEnemy.x += nx * bossEnemy.speed * dt;
      bossEnemy.y += ny * bossEnemy.speed * dt;
    } else {
      bossEnemy.x += -ny * bossEnemy.speed * 0.8 * dt;
      bossEnemy.y += nx * bossEnemy.speed * 0.8 * dt;
    }

    bossEnemy.shootTimer -= dt;
    if (bossEnemy.shootTimer <= 0) {
      const count = bossEnemy.phase === 2 ? 5 : 3;
      const spread = bossEnemy.phase === 2 ? 0.62 : 0.4;
      const base = Math.atan2(dy, dx);
      const speed = bossEnemy.phase === 2 ? 165 : 145;
      for (let i = 0; i < count; i += 1) {
        const angle = base + (i - (count - 1) / 2) * (spread / (count - 1));
        bullets.push({
          team: 'enemy',
          x: bossEnemy.x + Math.cos(base) * 18,
          y: bossEnemy.y + Math.sin(base) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 3.8,
          damage: 1,
          life: 5,
          maxLife: 5,
          color: bossEnemy.phase === 2 ? '#ff6b9d' : '#c08bff',
        });
      }
      Sfx.bossShoot();
      bossEnemy.shootTimer = bossEnemy.phase === 2 ? 1.35 : 2.15;
      addParticle(bossEnemy.x, bossEnemy.y, 0, 0, 0.2, '#ff8fb5', 4);
    }

    bossEnemy.dashTimer -= dt;
    if (bossEnemy.dashTimer <= 0) {
      bossEnemy.aimX = nx;
      bossEnemy.aimY = ny;
      bossEnemy.castTime = 0.65;
      bossEnemy.dashTimer = 999;
      bossEnemy.flash = 0.15;
      Sfx.bossCast();
    }
  }

  function updateEnemies(dt) {
    const player = run.player;

    for (const enemy of [...enemies]) {
      if (enemy.dead) continue;
      enemy.anim += dt;
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.knockX *= Math.pow(0.0005, dt);
      enemy.knockY *= Math.pow(0.0005, dt);

      if (enemy.isBoss) {
        updateBoss(enemy, dt);
      } else {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const distance = Math.hypot(dx, dy) || 1;
        const nx = dx / distance;
        const ny = dy / distance;

        if (enemy.type === 'slime') {
          enemy.x += nx * enemy.speed * dt;
          enemy.y += ny * enemy.speed * dt;
        } else {
          const angle = Math.atan2(dy, dx) + Math.sin(enemy.anim * 4 + enemy.seed) * 0.7;
          enemy.x += Math.cos(angle) * enemy.speed * dt;
          enemy.y += Math.sin(angle) * enemy.speed * dt;
        }

        enemy.x += enemy.knockX * dt;
        enemy.y += enemy.knockY * dt;
      }

      clampEntity(enemy);
    }

    // Keep small enemies from perfectly stacking on top of each other.
    for (let i = 0; i < enemies.length; i += 1) {
      const a = enemies[i];
      if (a.dead || a.isBoss) continue;
      for (let j = i + 1; j < enemies.length; j += 1) {
        const b = enemies[j];
        if (b.dead || b.isBoss) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        const minimum = a.r + b.r;
        if (distance > 0 && distance < minimum) {
          const push = (minimum - distance) * 0.5;
          const ux = dx / distance;
          const uy = dy / distance;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }

    // Contact damage.
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
      if (distance < enemy.r + player.r && player.invuln <= 0) {
        const damage = enemy.isBoss && enemy.dashTime > 0 ? 2 : enemy.contact;
        hurtPlayer(damage, enemy.x, enemy.y);
      }
    }

    for (const enemy of enemies) {
      if (!enemy.dead) clampEntity(enemy);
    }
  }

  function updateBullets(dt) {
    const player = run.player;

    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const bullet = bullets[i];
      if (bullet.life <= 0) {
        bullets.splice(i, 1);
        continue;
      }

      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;

      if (bullet.life <= 0 || !insidePlayBounds(bullet.x, bullet.y, 2)) {
        bullets.splice(i, 1);
        continue;
      }

      if (bullet.team === 'player') {
        let hit = null;
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          if (Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < enemy.r + bullet.r) {
            hit = enemy;
            break;
          }
        }
        if (hit) {
          damageEnemy(hit, bullet.damage, player.x, player.y);
          bullets.splice(i, 1);
        }
      } else {
        const distance = Math.hypot(player.x - bullet.x, player.y - bullet.y);
        if (distance < player.r + bullet.r + 1) {
          if (player.invuln <= 0) hurtPlayer(bullet.damage, bullet.x, bullet.y);
          // A bullet is always consumed on contact, even during dash i-frames.
          bullets.splice(i, 1);
        }
      }
    }

    bullets = bullets.filter((bullet) => bullet.life > 0);
  }

  function updateParticles(dt) {
    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.pow(0.08, dt);
      particle.vy *= Math.pow(0.08, dt);
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);
  }

  function updateCoins(dt) {
    const player = run.player;
    for (const coin of coins) {
      if (coin.collected) continue;
      coin.life -= dt;
      if (coin.pickupDelay > 0) coin.pickupDelay -= dt;

      const dx = player.x - coin.x;
      const dy = player.y - coin.y;
      const distance = Math.hypot(dx, dy) || 1;

      if (coin.pickupDelay <= 0 && distance < 86) {
        const pull = 200 + (86 - distance) * 4.5;
        coin.vx = (dx / distance) * pull;
        coin.vy = (dy / distance) * pull;
      } else {
        coin.vx *= Math.pow(0.03, dt);
        coin.vy *= Math.pow(0.03, dt);
      }

      coin.x += coin.vx * dt;
      coin.y += coin.vy * dt;

      if (coin.pickupDelay <= 0 && distance < 10) {
        coin.collected = true;
        run.coins += coin.value;
        addParticle(coin.x, coin.y, 0, 0, 0.2, '#ffe19a', 3);
        Sfx.coin();
      }
    }
    coins = coins.filter((coin) => !coin.collected && coin.life > 0);
  }

  function updateDamageNumbers(dt) {
    for (const number of damageNumbers) {
      number.y += number.vy * dt;
      number.vy *= Math.pow(0.2, dt);
      number.life -= dt;
    }
    damageNumbers = damageNumbers.filter((number) => number.life > 0);
  }

  function handleInteract() {
    const room = currentRoom();
    if (!room || room.type !== 'chest' || run.chestOpened) return;
    const distance = Math.hypot(run.player.x - ROOM_CENTER.x, run.player.y - ROOM_CENTER.y);
    if (distance < 40) openChest();
  }

  // ---------------------------------------------------------------------------
  // Main simulation step
  // ---------------------------------------------------------------------------
  function update(dt) {
    if (state !== ST.PLAYING || !run) return;

    run.time += dt;
    const player = run.player;

    player.invuln = Math.max(0, player.invuln - dt);
    player.fireCd = Math.max(0, player.fireCd - dt);
    player.dashCd = Math.max(0, player.dashCd - dt);
    player.flash = Math.max(0, player.flash - dt);
    player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt);
    run.portalGrace = Math.max(0, run.portalGrace - dt);
    hurtFlash = Math.max(0, hurtFlash - dt);
    if (shake.time > 0) {
      shake.time = Math.max(0, shake.time - dt);
      if (shake.time === 0) shake.mag = 0;
    }
    banner.life = Math.max(0, banner.life - dt);

    // Aim.
    if (input.mouse.inside) {
      const adx = input.mouse.x - player.x;
      const ady = input.mouse.y - player.y;
      const alen = Math.hypot(adx, ady);
      if (alen > 1) {
        player.aimX = adx / alen;
        player.aimY = ady / alen;
      }
    }

    // Dash afterimages.
    for (const trail of player.trail) trail.life -= dt;
    player.trail = player.trail.filter((trail) => trail.life > 0);

    if (input.dashBuffer > 0) input.dashBuffer = Math.max(0, input.dashBuffer - dt);

    if (player.dashTime > 0) {
      player.x += player.dashDirX * DASH_SPEED * dt;
      player.y += player.dashDirY * DASH_SPEED * dt;
      player.dashTime -= dt;
      if (player.trail.length > 12) player.trail.shift();
      player.trail.push({ x: player.x, y: player.y, life: 0.16 });
      if (player.dashTime <= 0) player.dashTime = 0;
    } else {
      let moveX = 0;
      let moveY = 0;
      if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) moveX -= 1;
      if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) moveX += 1;
      if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) moveY -= 1;
      if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) moveY += 1;

      if (moveX !== 0 || moveY !== 0) {
        const length = Math.hypot(moveX, moveY);
        moveX /= length;
        moveY /= length;
        const speed = PLAYER_SPEED * (player.speedBoostTimer > 0 ? 1.3 : 1);
        player.x += moveX * speed * dt;
        player.y += moveY * speed * dt;
      }

      if (input.dashBuffer > 0 && player.dashCd <= 0) {
        let dashX = moveX;
        let dashY = moveY;
        if (dashX === 0 && dashY === 0) {
          dashX = player.aimX;
          dashY = player.aimY;
        }
        player.dashDirX = dashX;
        player.dashDirY = dashY;
        player.dashTime = DASH_TIME;
        player.dashCd = DASH_COOLDOWN * run.stats.dashCdMult;
        player.invuln = Math.max(player.invuln, DASH_IFRAMES);
        input.dashBuffer = 0;
        Sfx.dash();
        addBurst(player.x, player.y, 7, '#8af7ff');
      }
    }

    clampPlayer(player);

    // Fire while the left mouse button is held.
    if (input.mouse.down && input.mouse.inside && player.fireCd <= 0) {
      fireWeapon();
    }

    if (input.interact) {
      input.interact = false;
      handleInteract();
      if (state !== ST.PLAYING) return;
    }

    // The rest room opens its blessing choice shortly after entry.
    if (run.pendingUpgradeTimer > 0) {
      run.pendingUpgradeTimer -= dt;
      if (run.pendingUpgradeTimer <= 0) {
        run.pendingUpgradeTimer = 0;
        openUpgradeScreen();
        return;
      }
    }

    updateEnemies(dt);
    if (state !== ST.PLAYING) return;

    updateBullets(dt);
    updateParticles(dt);
    updateCoins(dt);
    updateDamageNumbers(dt);

    enemies = enemies.filter((enemy) => !enemy.dead);

    if (run.hp <= 0) {
      finishRun(false);
      return;
    }

    if (run.victoryTimer > 0) {
      run.victoryTimer = Math.max(0, run.victoryTimer - dt);
      if (run.victoryTimer === 0) {
        finishRun(true);
        return;
      }
    }

    const room = currentRoom();
    if (room.type === 'boss') {
      // After the opening wave is cleared, the boss enters after a short beat.
      if (run.waveActive && enemies.length === 0) {
        run.waveActive = false;
        run.bossSpawnTimer = 0.9;
        showBanner('深渊看守降临', '最终试炼开始', 1.25);
        announce('深渊看守降临');
      }
      if (!run.bossSpawned && run.bossSpawnTimer > 0) {
        run.bossSpawnTimer = Math.max(0, run.bossSpawnTimer - dt);
        if (run.bossSpawnTimer === 0) {
          run.bossSpawned = true;
          spawnEnemy('boss', room.boss.x, room.boss.y);
          addBurst(room.boss.x, room.boss.y, 24, '#ff7a9c');
          showBanner('深渊看守', '击败它，完成单关试炼', 1.9);
          announce('深渊看守出现');
        }
      }
    }

    if (currentRoom().type === 'combat' && !run.portalActive && enemies.length === 0) {
      activatePortal(0.45, { announce: true });
    }

    if (run.portalActive && run.portalGrace <= 0 && run.pendingUpgradeTimer <= 0) {
      if (Math.hypot(player.x - PORTAL.x, player.y - PORTAL.y) < 19) {
        if (run.roomIndex === ROOMS.length - 1) {
          finishRun(true);
        } else {
          enterRoom(run.roomIndex + 1, { silent: false });
        }
        return;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering helpers
  // ---------------------------------------------------------------------------
  function drawText(text, x, y, options = {}) {
    const { size = 12, color = '#f6f0e4', weight = '600', align = 'left', shadow = true } = options;
    ctx.save();
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (shadow) {
      ctx.fillStyle = 'rgba(4, 3, 10, 0.82)';
      ctx.fillText(text, x + 1, y + 1);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawSpriteAt(tileIndex, centerX, centerY, scale = 1, flipX = false) {
    const sx = (tileIndex % TILEMAP_COLS) * TILE;
    const sy = Math.floor(tileIndex / TILEMAP_COLS) * TILE;
    const size = TILE * scale;
    const x = Math.round(centerX - size / 2);
    const y = Math.round(centerY - size / 2);
    ctx.save();
    if (flipX) {
      ctx.translate(x + size, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, TILE, TILE, 0, 0, size, size);
    } else {
      ctx.drawImage(img, sx, sy, TILE, TILE, x, y, size, size);
    }
    ctx.restore();
  }

  function getTint(tileIndex, color) {
    const key = `${tileIndex}|${color}`;
    const cached = tintCache.get(key);
    if (cached) return cached;
    const tintCanvas = document.createElement('canvas');
    tintCanvas.width = TILE;
    tintCanvas.height = TILE;
    const g = tintCanvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(
      img,
      (tileIndex % TILEMAP_COLS) * TILE,
      Math.floor(tileIndex / TILEMAP_COLS) * TILE,
      TILE,
      TILE,
      0,
      0,
      TILE,
      TILE
    );
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, TILE, TILE);
    tintCache.set(key, tintCanvas);
    return tintCanvas;
  }

  function drawTintAt(tileIndex, centerX, centerY, scale = 1, color = '#ffffff', alpha = 1) {
    if (alpha <= 0) return;
    const tinted = getTint(tileIndex, color);
    const size = TILE * scale;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    ctx.drawImage(tinted, Math.round(centerX - size / 2), Math.round(centerY - size / 2), size, size);
    ctx.restore();
  }

  function drawTileOn(g, tileIndex, x, y) {
    g.drawImage(
      img,
      (tileIndex % TILEMAP_COLS) * TILE,
      Math.floor(tileIndex / TILEMAP_COLS) * TILE,
      TILE,
      TILE,
      x,
      y,
      TILE,
      TILE
    );
  }

  function drawShadow(x, y, rx, ry, alpha = 0.35) {
    ctx.save();
    ctx.fillStyle = `rgba(5, 3, 12, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function buildRoomBackground() {
    const bg = document.createElement('canvas');
    bg.width = ROOM_W;
    bg.height = ROOM_H;
    const g = bg.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rng = mulberry32(20260629);

    for (let y = 0; y < ROOM_ROWS; y += 1) {
      for (let x = 0; x < ROOM_COLS; x += 1) {
        const border = x === 0 || y === 0 || x === ROOM_COLS - 1 || y === ROOM_ROWS - 1;
        let tileIndex;

        if (border) {
          if (y === 0) {
            if (x === 0 || x === ROOM_COLS - 1) tileIndex = TILES.brick;
            else if (x === 4 || x === 23) tileIndex = TILES.skullWall;
            else tileIndex = TILES.wallTop;
          } else {
            tileIndex = TILES.brick;
          }
        } else {
          const roll = rng();
          if (roll < 0.64) tileIndex = 49;
          else if (roll < 0.82) tileIndex = 50;
          else if (roll < 0.94) tileIndex = 51;
          else tileIndex = 52;
        }

        drawTileOn(g, tileIndex, x * TILE, y * TILE);
      }
    }

    return bg;
  }

  function buildBackdropStars() {
    const rng = mulberry32(417);
    backdropStars = [];
    for (let i = 0; i < 90; i += 1) {
      backdropStars.push({
        x: Math.floor(rng() * VIEW_W),
        y: Math.floor(rng() * VIEW_H),
        alpha: 0.1 + rng() * 0.28,
        color: rng() < 0.3 ? '#8af7ff' : '#b59bff',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // World rendering
  // ---------------------------------------------------------------------------
  function drawPortal() {
    const x = PORTAL.x;
    const y = PORTAL.y;
    const room = currentRoom();
    const active = run.portalActive;

    ctx.save();
    if (!active) {
      ctx.fillStyle = 'rgba(7, 5, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 11, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 92, 122, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 11, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      // Padlock.
      ctx.strokeStyle = '#ff6b86';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 2, 3, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#ff5c7a';
      ctx.fillRect(x - 4, y - 2, 8, 7);
      ctx.fillStyle = '#3a1022';
      ctx.fillRect(x - 1, y + 1, 2, 2);
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(run.time * 4);
      const halo = ctx.createRadialGradient(x, y, 2, x, y, 28);
      halo.addColorStop(0, `rgba(154, 247, 255, ${0.36 + pulse * 0.12})`);
      halo.addColorStop(0.5, 'rgba(150, 104, 255, 0.25)');
      halo.addColorStop(1, 'rgba(150, 104, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(x, y, 29, 20, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = '#190d2e';
      ctx.beginPath();
      ctx.ellipse(x, y, 17, 10.5, 0, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = '#a781ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 17, 10.5, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(138, 247, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y, 11.5, 6.5, 0, 0, TAU);
      ctx.stroke();

      for (let i = 0; i < 6; i += 1) {
        const angle = run.time * 1.7 + i * (TAU / 6);
        const px = x + Math.cos(angle) * 14;
        const py = y + Math.sin(angle) * 8;
        ctx.fillStyle = i % 2 === 0 ? '#8af7ff' : '#ffffff';
        ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
      }

      ctx.fillStyle = 'rgba(190, 250, 255, 0.95)';
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 6, y + 1);
      ctx.lineTo(x + 2, y + 1);
      ctx.lineTo(x, y - 2);
      ctx.lineTo(x - 2, y + 1);
      ctx.lineTo(x - 6, y + 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    let label = '';
    if (active) {
      label = room.type === 'boss' ? '走进传送门，完成试炼' : '走进传送门';
    } else if (room.type === 'combat') {
      label = '清除所有敌人';
    } else if (room.type === 'chest') {
      label = '打开宝箱';
    } else if (room.type === 'rest') {
      label = '选择一项祝福';
    } else if (room.type === 'boss') {
      label = '击败深渊看守';
    }

    if (label) {
      drawText(label, x, y + 27, {
        size: 10,
        align: 'center',
        color: active ? '#aef9ff' : '#b8a5cf',
        weight: '600',
      });
    }
  }

  function drawChest() {
    const opened = run.chestOpened;
    const centerX = ROOM_CENTER.x;
    const centerY = ROOM_CENTER.y;
    const pulse = 0.5 + 0.5 * Math.sin(run.time * 3);

    ctx.save();
    ctx.fillStyle = `rgba(255, 214, 107, ${opened ? 0.08 : 0.12 + pulse * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 8, 34, 18, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    drawShadow(centerX, centerY + 13, 15, 5, 0.4);
    drawSpriteAt(opened ? TILES.chestOpen : TILES.chestClosed, centerX, centerY, 2);

    if (!opened) {
      const distance = Math.hypot(run.player.x - centerX, run.player.y - centerY);
      if (distance < 40) {
        drawText('E 打开宝箱', centerX, centerY - 38 + Math.sin(run.time * 4) * 1.5, {
          size: 11,
          weight: '700',
          align: 'center',
          color: '#ffe19a',
        });
      }
    }
  }

  function drawRestAltar() {
    const cx = ROOM_CENTER.x;
    const cy = ROOM_CENTER.y;
    const t = run.time;

    ctx.save();
    ctx.strokeStyle = 'rgba(173, 133, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 56, 28, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(138, 247, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 40, 19, 0, 0, TAU);
    ctx.stroke();

    for (let i = 0; i < 8; i += 1) {
      const angle = t * 0.7 + i * (TAU / 8);
      ctx.fillStyle = i % 2 === 0 ? '#b58bff' : '#8af7ff';
      ctx.fillRect(Math.round(cx + Math.cos(angle) * 50) - 1, Math.round(cy + 20 + Math.sin(angle) * 25) - 1, 2, 2);
    }
    ctx.restore();

    if (!run.upgrades.length) {
      const bob = Math.sin(t * 2) * 2;
      drawSpriteAt(TILES.potionRed, cx - 58, cy - 4 + bob, 1);
      drawSpriteAt(TILES.potionBlue, cx, cy - 38 - bob, 1);
      drawSpriteAt(TILES.dagger, cx + 58, cy - 4 + Math.sin(t * 2 + 1) * 2, 1);
    }
  }

  function drawBossTelegraph(bossEnemy) {
    if (bossEnemy.castTime <= 0) return;
    const pulse = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(run.time * 30));
    ctx.save();
    ctx.strokeStyle = `rgba(255, 92, 122, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(bossEnemy.x, bossEnemy.y);
    ctx.lineTo(bossEnemy.x + bossEnemy.aimX * 116, bossEnemy.y + bossEnemy.aimY * 116);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255, 92, 122, ${pulse + 0.2})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bossEnemy.x, bossEnemy.y, 25 + Math.sin(run.time * 20) * 2, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(enemy) {
    const isBoss = enemy.isBoss;
    const bob = isBoss
      ? Math.sin(enemy.anim * 2) * 1.5
      : enemy.type === 'bat'
        ? Math.sin(enemy.anim * 7 + enemy.seed) * 2.2
        : -Math.abs(Math.sin(enemy.anim * 4 + enemy.seed)) * 2.4;

    drawShadow(
      enemy.x,
      enemy.y + (isBoss ? 20 : enemy.type === 'bat' ? 8 : 7),
      isBoss ? 20 : 6,
      isBoss ? 7 : 2.5,
      0.36
    );

    if (isBoss) {
      drawSpriteAt(enemy.tile, enemy.x, enemy.y + bob, 3);
      if (enemy.flash > 0) {
        drawTintAt(enemy.tile, enemy.x, enemy.y + bob, 3, '#ffffff', Math.min(0.85, enemy.flash * 4));
      }
      if (enemy.castTime > 0) {
        drawText('!', enemy.x, enemy.y - 36, { size: 18, weight: '900', align: 'center', color: '#ff7d95' });
      }
      return;
    }

    drawSpriteAt(enemy.tile, enemy.x, enemy.y + bob, 1);
    if (enemy.flash > 0) {
      drawTintAt(enemy.tile, enemy.x, enemy.y + bob, 1, '#ffffff', Math.min(0.85, enemy.flash * 4.5));
    }

    if (enemy.hp < enemy.maxHp) {
      const width = 18;
      const x = Math.round(enemy.x - width / 2);
      const y = Math.round(enemy.y - enemy.r - 10);
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 16, 0.8)';
      ctx.fillRect(x - 1, y - 1, width + 2, 4);
      ctx.fillStyle = '#ff6b8a';
      ctx.fillRect(x, y, Math.max(1, width * clamp(enemy.hp / enemy.maxHp, 0, 1)), 2);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const player = run.player;

    for (const trail of player.trail) {
      drawTintAt(TILES.player, trail.x, trail.y, 1, '#8af7ff', (trail.life / 0.16) * 0.32);
    }

    drawShadow(player.x, player.y + 6, 6, 2.5, 0.36);

    const blinking = player.dashTime <= 0 && player.invuln > 0;
    const alpha = blinking ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(run.time * 45)) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    drawSpriteAt(TILES.player, player.x, player.y, 1);
    if (player.flash > 0 && !blinking) {
      drawTintAt(TILES.player, player.x, player.y, 1, '#ffffff', Math.min(0.8, player.flash * 4));
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(138, 247, 255, 0.95)';
    ctx.fillRect(Math.round(player.x + player.aimX * 9) - 1, Math.round(player.y + player.aimY * 9) - 1, 2, 2);
    ctx.restore();
  }

  function drawBullets() {
    for (const bullet of bullets) {
      const isPlayer = bullet.team === 'player';
      const color = bullet.color;
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.r * 2.2, 0, TAU);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.r, 0, TAU);
      ctx.fill();

      if (isPlayer) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillRect(Math.round(bullet.x) - 1, Math.round(bullet.y) - 1, 2, 2);
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.r - 0.5, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const particle of particles) {
      ctx.save();
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.color;
      ctx.fillRect(
        Math.round(particle.x - particle.size / 2),
        Math.round(particle.y - particle.size / 2),
        particle.size,
        particle.size
      );
      ctx.restore();
    }
  }

  function drawDamageNumbers() {
    for (const number of damageNumbers) {
      ctx.save();
      ctx.globalAlpha = clamp(number.life / number.maxLife, 0, 1);
      drawText(number.text, number.x, number.y, {
        size: 10,
        weight: '800',
        align: 'center',
        color: number.color,
        shadow: true,
      });
      ctx.restore();
    }
  }

  function drawCoins() {
    for (const coin of coins) {
      const bob = Math.sin((coin.life + coin.x) * 5) * 1.5;
      const x = Math.round(coin.x);
      const y = Math.round(coin.y + bob);
      ctx.save();
      ctx.fillStyle = 'rgba(255, 214, 107, 0.2)';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd66b';
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 3.5, y);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 3.5, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff4c4';
      ctx.fillRect(x - 1, y - 2, 1, 2);
      ctx.restore();
    }
  }

  function drawWorld() {
    ctx.fillStyle = '#080611';
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    for (const star of backdropStars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = star.color;
      ctx.fillRect(star.x, star.y, 1, 1);
    }
    ctx.globalAlpha = 1;

    ctx.drawImage(roomBg, ROOM_X, ROOM_Y);

    const room = currentRoom();
    if (room.type === 'rest') drawRestAltar();
    if (run.portalActive) drawPortal();
    if (room.type === 'chest') drawChest();
    drawCoins();

    if (boss && !boss.dead) drawBossTelegraph(boss);

    for (const enemy of enemies) {
      if (!enemy.dead) drawEnemy(enemy);
    }

    drawPlayer();
    drawBullets();
    drawParticles();
    drawDamageNumbers();
  }

  function drawHeart(x, y, full) {
    const pattern = ['0110110', '1111111', '1111111', '1111111', '0111110', '0011100', '0001000'];
    // Drop shadow first.
    ctx.fillStyle = 'rgba(3, 2, 8, 0.65)';
    for (let row = 0; row < pattern.length; row += 1) {
      for (let col = 0; col < pattern[row].length; col += 1) {
        if (pattern[row][col] === '1') ctx.fillRect(x + col * 2 + 1, y + row * 2 + 1, 2, 2);
      }
    }
    ctx.fillStyle = full ? '#ff5c7a' : '#392444';
    for (let row = 0; row < pattern.length; row += 1) {
      for (let col = 0; col < pattern[row].length; col += 1) {
        if (pattern[row][col] === '1') ctx.fillRect(x + col * 2, y + row * 2, 2, 2);
      }
    }
    if (full) {
      ctx.fillStyle = '#ffc0cb';
      ctx.fillRect(x + 2, y + 2, 2, 2);
      ctx.fillRect(x + 4, y + 2, 2, 2);
    }
  }

  function drawDiamond(x, y, radius, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius, y);
    ctx.lineTo(x, y + radius);
    ctx.lineTo(x - radius, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHud() {
    const room = currentRoom();
    if (!room) return;

    ctx.save();
    // Top strip.
    ctx.fillStyle = 'rgba(8, 6, 16, 0.93)';
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.fillStyle = 'rgba(240, 199, 106, 0.5)';
    ctx.fillRect(0, HUD_H - 1, VIEW_W, 1);

    const heartX = 14;
    for (let i = 0; i < run.maxHp; i += 1) {
      drawHeart(heartX + i * 16, 9, i < run.hp);
    }

    const coinX = heartX + run.maxHp * 16 + 9;
    drawDiamond(coinX + 4, 16, 4, '#ffd66b');
    drawText(String(run.coins), coinX + 12, 16, { size: 11, weight: '700', color: '#ffe19a' });

    drawText(`${run.roomIndex + 1}/${ROOMS.length} · ${room.title}`, 320, 16, {
      size: 11,
      weight: '700',
      align: 'center',
      color: '#f6f0e4',
    });
    drawText(formatTime(run.time), 624, 16, { size: 12, weight: '700', align: 'right', color: '#d9ceef' });

    // Bottom strip backdrop.
    const grad = ctx.createLinearGradient(0, 302, 0, 360);
    grad.addColorStop(0, 'rgba(8, 6, 16, 0)');
    grad.addColorStop(0.35, 'rgba(8, 6, 16, 0.65)');
    grad.addColorStop(1, 'rgba(8, 6, 16, 0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 302, VIEW_W, 58);
    ctx.fillStyle = 'rgba(240, 199, 106, 0.28)';
    ctx.fillRect(0, 304, VIEW_W, 1);

    // Weapon information (bottom-left).
    const weapon = WEAPONS[run.weapons[run.weaponIndex]];
    drawText(run.weapons.length > 1 ? '武器 · Q 切换' : '武器', 16, 320, { size: 10, color: '#a99cc0' });
    drawText(weapon.name, 16, 339, { size: 14, weight: '800', color: weapon.color });

    // Dash information (bottom-right).
    drawText('空格 冲刺', 624, 320, { size: 10, align: 'right', color: '#a99cc0' });
    const dashTotal = DASH_COOLDOWN * run.stats.dashCdMult;
    const dashReady = run.player.dashCd <= 0;
    drawText(dashReady ? '冲刺就绪' : `冷却 ${run.player.dashCd.toFixed(1)}s`, 624, 339, {
      size: 12,
      weight: '700',
      align: 'right',
      color: dashReady ? '#8ef7c1' : '#c9bce0',
    });
    const meterW = 72;
    const meterX = 624 - meterW;
    const meterY = 349;
    ctx.fillStyle = 'rgba(40, 30, 62, 0.9)';
    ctx.fillRect(meterX, meterY, meterW, 3);
    ctx.fillStyle = dashReady ? '#8af7ff' : '#ffd66b';
    ctx.fillRect(meterX, meterY, meterW * clamp(1 - run.player.dashCd / dashTotal, 0, 1), 3);

    // Boss health bar.
    if (boss && !boss.dead) {
      const barW = 240;
      const barX = 320 - barW / 2;
      const label = boss.phase === 2 ? '深渊看守 · 狂暴' : '深渊看守';
      drawText(label, 320, 320, {
        size: 11,
        weight: '800',
        align: 'center',
        color: boss.phase === 2 ? '#ff8da4' : '#e3c9ff',
      });
      ctx.fillStyle = 'rgba(8, 6, 16, 0.9)';
      ctx.fillRect(barX - 1, 329, barW + 2, 10);
      ctx.fillStyle = '#2c2042';
      ctx.fillRect(barX, 330, barW, 8);
      ctx.fillStyle = boss.phase === 2 ? '#ff5c7a' : '#b184ff';
      ctx.fillRect(barX, 330, barW * clamp(boss.hp / boss.maxHp, 0, 1), 8);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(barX, 330, barW * clamp(boss.hp / boss.maxHp, 0, 1), 2);
    }

    ctx.restore();
  }

  function drawBanner() {
    if (banner.life <= 0) return;
    const fadeIn = clamp((banner.total - banner.life) / 0.18, 0, 1);
    const fadeOut = clamp(banner.life / 0.35, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8, 6, 16, 0.84)';
    ctx.fillRect(150, 54, 340, 40);
    ctx.fillStyle = 'rgba(240, 199, 106, 0.5)';
    ctx.fillRect(150, 54, 340, 1);
    ctx.fillRect(150, 93, 340, 1);
    drawText(banner.title, 320, 68, { size: 13, weight: '800', align: 'center', color: '#ffe19a', shadow: false });
    drawText(banner.sub, 320, 84, { size: 10, weight: '600', align: 'center', color: '#d6c9ef', shadow: false });
    ctx.restore();
  }

  function drawCrosshair() {
    const mx = Math.round(input.mouse.x);
    const my = Math.round(input.mouse.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(138, 247, 255, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 11, my);
    ctx.lineTo(mx - 4, my);
    ctx.moveTo(mx + 4, my);
    ctx.lineTo(mx + 11, my);
    ctx.moveTo(mx, my - 11);
    ctx.lineTo(mx, my - 4);
    ctx.moveTo(mx, my + 4);
    ctx.lineTo(mx, my + 11);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(mx - 1, my - 1, 2, 2);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (!sheetReady || !run || !roomBg) return;

    ctx.save();
    if (shake.time > 0 && shake.mag > 0) {
      const strength = Math.min(1, shake.time / 0.12);
      ctx.translate(
        (Math.random() * 2 - 1) * shake.mag * strength,
        (Math.random() * 2 - 1) * shake.mag * strength
      );
    }
    drawWorld();
    ctx.restore();

    if (hurtFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 45, 85, ${Math.min(0.32, hurtFlash * 1.1)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    if (state !== ST.TITLE) drawHud();
    drawBanner();
    if (state === ST.PLAYING && input.mouse.inside) drawCrosshair();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function clearInput() {
    input.keys.clear();
    input.mouse.down = false;
    input.dashBuffer = 0;
    input.interact = false;
  }

  function updateMousePosition(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
    input.mouse.inside =
      input.mouse.x >= 0 && input.mouse.x <= VIEW_W && input.mouse.y >= 0 && input.mouse.y <= VIEW_H;
  }

  function fitStage() {
    const availableW = window.innerWidth;
    const availableH = window.innerHeight;
    const raw = Math.min(availableW / VIEW_W, availableH / VIEW_H);
    const scale = raw >= 1 ? Math.max(1, Math.min(4, Math.floor(raw))) : Math.max(0.35, raw);
    stage.style.setProperty('--scale', String(scale));
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const code = event.code;

    if (code === 'KeyM' && !event.repeat) {
      toggleMute();
      return;
    }

    if (code === 'Escape') {
      if (state === ST.PLAYING) {
        event.preventDefault();
        pauseGame();
      } else if (state === ST.PAUSED) {
        event.preventDefault();
        resumeGame();
      }
      return;
    }

    if (state === ST.PLAYING) {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyQ'].includes(code)) {
        event.preventDefault();
      }
      input.keys.add(code);
      if (event.repeat) return;
      if (code === 'Space') input.dashBuffer = 0.12;
      else if (code === 'KeyE') input.interact = true;
      else if (code === 'KeyQ') cycleWeapon();
      return;
    }

    if (state === ST.UPGRADE) {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        event.preventDefault();
        const index = Number(code.slice(-1)) - 1;
        const def = run && run.upgradeOptions[index];
        if (def) chooseUpgrade(def.id);
      }
      return;
    }

    if (state === ST.VICTORY || state === ST.DEFEAT) {
      if (code === 'KeyR' && !event.repeat) {
        event.preventDefault();
        startRun();
      }
    }
  }

  function onKeyUp(event) {
    input.keys.delete(event.code);
  }

  function attachEvents() {
    window.addEventListener('resize', fitStage);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', updateMousePosition);
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) input.mouse.down = false;
    });
    window.addEventListener('blur', () => {
      clearInput();
      if (state === ST.PLAYING) pauseGame();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearInput();
        if (state === ST.PLAYING) pauseGame();
      }
    });

    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      updateMousePosition(event);
      if (state === ST.PLAYING) input.mouse.down = true;
    });
    canvas.addEventListener('mouseleave', () => {
      input.mouse.inside = false;
    });
    canvas.addEventListener('mouseenter', (event) => {
      updateMousePosition(event);
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    ui.start.addEventListener('click', () => {
      Sfx.click();
      startRun();
    });
    ui.muteTitle.addEventListener('click', toggleMute);
    ui.mutePause.addEventListener('click', toggleMute);
    ui.resume.addEventListener('click', resumeGame);
    ui.restartPause.addEventListener('click', () => {
      Sfx.click();
      startRun();
    });
    ui.titlePause.addEventListener('click', () => {
      Sfx.click();
      returnToTitle();
    });
    ui.retry.addEventListener('click', () => {
      Sfx.click();
      startRun();
    });
    ui.titleResult.addEventListener('click', () => {
      Sfx.click();
      returnToTitle();
    });
  }

  // ---------------------------------------------------------------------------
  // Debug hook (only with ?debug=1)
  // ---------------------------------------------------------------------------
  function debugSnapshot() {
    return {
      state,
      sheetReady,
      roomIndex: run ? run.roomIndex : -1,
      roomType: run ? ROOMS[run.roomIndex].type : null,
      roomTitle: run ? ROOMS[run.roomIndex].title : null,
      hp: run ? run.hp : null,
      maxHp: run ? run.maxHp : null,
      player: run ? { x: Math.round(run.player.x), y: Math.round(run.player.y), invuln: run.player.invuln, dashCd: run.player.dashCd, speedBoostTimer: run.player.speedBoostTimer } : null,
      enemies: enemies.filter((enemy) => !enemy.dead).map((enemy) => ({
        type: enemy.type,
        x: Math.round(enemy.x),
        y: Math.round(enemy.y),
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        phase: enemy.phase || 1,
        warnTime: enemy.warnTime || 0,
      })),
      bullets: bullets.length,
      mouse: { x: Math.round(input.mouse.x), y: Math.round(input.mouse.y), inside: input.mouse.inside, down: input.mouse.down },
      fireCd: run ? run.player.fireCd : 0,
      portalActive: run ? run.portalActive : false,
      portalGrace: run ? run.portalGrace : 0,
      waveActive: run ? run.waveActive : false,
      bossSpawned: run ? run.bossSpawned : false,
      bossSpawnTimer: run ? run.bossSpawnTimer : 0,
      victoryTimer: run ? run.victoryTimer : 0,
      weapons: run ? run.weapons.slice() : [],
      weaponIndex: run ? run.weaponIndex : 0,
      upgrades: run ? run.upgrades.slice() : [],
      chestOpened: run ? run.chestOpened : false,
      pendingUpgradeTimer: run ? run.pendingUpgradeTimer : 0,
      upgradeOptions: run ? run.upgradeOptions.map((upgrade) => upgrade.id) : [],
      upgradePool: UPGRADES.map((upgrade) => upgrade.id),
      coins: run ? run.coins : 0,
      kills: run ? run.kills : 0,
      time: run ? run.time : 0,
      damageTaken: run ? run.damageTaken : 0,
      leechHits: run ? run.leechHits : 0,
      bestTimeMs: settings.bestTimeMs,
      muted: settings.muted,
      banner: banner.life > 0 ? banner.title : '',
      visibleScreen: Object.entries(screens).find(([, screen]) => !screen.classList.contains('hidden'))?.[0] || null,
    };
  }

  function attachDebug() {
    if (!debugEnabled) return;
    window.__microDungeonDebug = {
      snapshot: debugSnapshot,
      start: () => startRun(),
      killAll: () => {
        for (const enemy of enemies.slice()) {
          if (!enemy.dead) killEnemy(enemy);
        }
      },
      teleport: (x, y) => {
        if (!run) return;
        run.player.x = x;
        run.player.y = y;
      },
      goPortal: () => {
        if (!run) return;
        run.player.x = PORTAL.x;
        run.player.y = PORTAL.y + 16;
      },
      openChest: () => {
        if (run && currentRoom().type === 'chest' && !run.chestOpened) openChest();
      },
      chooseUpgrade: (id) => chooseUpgrade(id),
      grantUpgrade: (id) => {
        if (!run) return false;
        const def = UPGRADES.find((upgrade) => upgrade.id === id);
        if (!def || run.upgrades.includes(id)) return false;
        applyUpgrade(def);
        run.upgrades.push(id);
        return true;
      },
      hitEnemy: (amount = 1) => {
        if (!run) return false;
        const enemy = enemies.find((candidate) => !candidate.dead && !candidate.isBoss);
        if (!enemy) return false;
        damageEnemy(enemy, amount, run.player.x, run.player.y);
        return true;
      },
      damageBoss: (amount) => {
        if (boss && !boss.dead) damageEnemy(boss, amount, run.player.x, run.player.y);
      },
      hurtPlayer: (amount) => {
        if (run) hurtPlayer(amount, run.player.x, run.player.y - 10);
      },
      toggleMute,
    };
  }

  // ---------------------------------------------------------------------------
  // Frame loop / boot
  // ---------------------------------------------------------------------------
  function frame(ts) {
    window.requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    let delta = (ts - lastTs) / 1000;
    lastTs = ts;
    if (delta > 0.1) delta = 0.1;

    if (state === ST.PLAYING) {
      acc += delta;
      let steps = 0;
      while (acc >= STEP && steps < 6 && state === ST.PLAYING) {
        update(STEP);
        acc -= STEP;
        steps += 1;
      }
      if (acc > STEP * 6) acc = 0;
    } else {
      acc = 0;
    }

    render();
  }

  function boot() {
    sheetReady = true;
    roomBg = buildRoomBackground();
    buildBackdropStars();
    fitStage();
    updateMuteLabels();
    updateBestLine();
    ui.start.disabled = false;
    ui.start.textContent = '开始试炼';
    prepareTitleScene();
    window.requestAnimationFrame(frame);
  }

  function handleImageError() {
    ui.start.textContent = '素材加载失败';
    ui.bestLine.textContent = '无法载入 assets/tilemap_packed.png，请检查文件是否完整。';
    // eslint-disable-next-line no-console
    console.error('Failed to load CC0 tilemap.');
  }

  function init() {
    loadSettings();
    Sfx.setMuted(settings.muted);
    updateMuteLabels();
    updateBestLine();
    fitStage();
    attachEvents();
    attachDebug();

    img.addEventListener('load', boot, { once: true });
    img.addEventListener('error', handleImageError, { once: true });
    img.src = 'assets/tilemap_packed.png';
  }

  init();
})();
