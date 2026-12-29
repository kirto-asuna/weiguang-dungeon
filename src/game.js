(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  const TAU = Math.PI * 2;
  const FONT = '"Fusion Pixel 12", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", "SimHei", sans-serif';
  const STEP = 1 / 60;
  const SETTINGS_KEY = 'microDungeon.v5.settings';
  const META_KEY = 'microDungeon.v1.meta';

  // Lobby progression. Numbers are deliberately small so permanent power stays modest.
  const TALENT = Object.freeze({
    pointCost: 40,
    maxRank: 2,
    hpPerRank: 1,
    speedPerRank: 0.02,
    attackSpeedPerRank: 0.04,
    skillCooldownPerRank: 0.05,
    coinGainPerRank: 0.06,
  });

  const TALENT_DEFS = [
    { kind: 'hp', key: 'hpRanks', name: '生命强化', desc: '生命上限 +1 · 每级', announce: '生命强化提升' },
    { kind: 'speed', key: 'speedRanks', name: '轻灵步伐', desc: '移动速度 +2% · 每级', announce: '轻灵步伐提升' },
    { kind: 'attack', key: 'attackRanks', name: '疾速连击', desc: '攻击速度 +4% · 每级', announce: '疾速连击提升' },
    { kind: 'skill', key: 'skillRanks', name: '星辉专注', desc: '技能冷却 -5% · 每级', announce: '星辉专注提升' },
    { kind: 'wealth', key: 'wealthRanks', name: '寻宝直觉', desc: '金币获取 +6% · 每级', announce: '寻宝直觉提升' },
  ];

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
  ctx.imageSmoothingEnabled = false;
  const stage = document.getElementById('stage');
  const liveStatus = document.getElementById('live-status');

  const screens = {
    title: document.getElementById('screen-title'),
    pause: document.getElementById('screen-pause'),
    talent: document.getElementById('screen-talent'),
    upgrade: document.getElementById('screen-upgrade'),
    result: document.getElementById('screen-result'),
  };

  const ui = {
    start: document.getElementById('btn-start'),
    talentTitle: document.getElementById('btn-talent-title'),
    muteTitle: document.getElementById('btn-mute-title'),
    resume: document.getElementById('btn-resume'),
    restartPause: document.getElementById('btn-restart-pause'),
    mutePause: document.getElementById('btn-mute-pause'),
    titlePause: document.getElementById('btn-title-pause'),
    retry: document.getElementById('btn-retry'),
    titleResult: document.getElementById('btn-title-result'),
    upgradeCards: document.getElementById('upgrade-cards'),
    upgradeSubtitle: document.getElementById('upgrade-subtitle'),
    bestLine: document.getElementById('best-line'),
    metaLine: document.getElementById('meta-line'),
    resultEyebrow: document.getElementById('result-eyebrow'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultStats: document.getElementById('result-stats'),
    talentCoins: document.getElementById('talent-coins'),
    talentPoints: document.getElementById('talent-points'),
    talentHpRank: document.getElementById('talent-hp-rank'),
    talentSpeedRank: document.getElementById('talent-speed-rank'),
    talentAttackRank: document.getElementById('talent-attack-rank'),
    talentSkillRank: document.getElementById('talent-skill-rank'),
    talentWealthRank: document.getElementById('talent-wealth-rank'),
    talentHp: document.getElementById('btn-talent-hp'),
    talentSpeed: document.getElementById('btn-talent-speed'),
    talentAttack: document.getElementById('btn-talent-attack'),
    talentSkill: document.getElementById('btn-talent-skill'),
    talentWealth: document.getElementById('btn-talent-wealth'),
    buyPoint: document.getElementById('btn-buy-point'),
    talentClose: document.getElementById('btn-talent-close'),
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
  const TORCHES = [
    { x: ROOM_X + 92, y: ROOM_Y + 18 },
    { x: ROOM_X + ROOM_W - 92, y: ROOM_Y + 18 },
  ];

  const CHARACTER_ART = {
    slime: 'swampy',
    bat: 'chort',
    fireImp: 'imp',
    iceMage: 'ice_zombie',
    boss: 'big_demon',
  };

  const SKILL = {
    name: '星辉新星',
    cooldown: 7.5,
    radius: 78,
    damage: 28,
    invuln: 0.35,
    duration: 0.4,
    killRefund: 1.2,
  };

  const THEME_PALETTES = {
    fire: {
      glow: '255, 139, 65',
      center: '255, 112, 68',
      ember: '255, 177, 96',
      flame: { dark: '#7a1f31', mid: '#ff6b35', light: '#ffd166', core: '#fff4d0' },
    },
    ice: {
      glow: '112, 204, 255',
      center: '96, 176, 255',
      ember: '170, 235, 255',
      flame: { dark: '#1d3766', mid: '#3aa8e8', light: '#9be9ff', core: '#effcff' },
    },
    boss: {
      glow: '255, 139, 65',
      center: '146, 92, 255',
      ember: '255, 174, 90',
      flame: { dark: '#4a1f6a', mid: '#a56bff', light: '#ffb86b', core: '#fff1c9' },
    },
  };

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
    TALENT: 'talent',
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
    pyro: {
      id: 'pyro',
      name: '炎心法杖',
      tag: '爆裂火球',
      cooldown: 0.62,
      damage: 18,
      speed: 300,
      pellets: 1,
      spread: 0,
      life: 1.05,
      size: 6,
      color: '#ff9a55',
      sound: 'shootPyro',
      splashRadius: 30,
      splashMult: 0.5,
    },
    frost: {
      id: 'frost',
      name: '霜刃',
      tag: '近战快斩',
      cooldown: 0.34,
      damage: 17,
      color: '#8fe9ff',
      sound: 'slashFrost',
      melee: true,
      range: 52,
      arc: 2.05,
      slashDuration: 0.2,
    },
    sword: {
      id: 'sword',
      name: '试炼长剑',
      tag: '近战重斩',
      cooldown: 0.46,
      damage: 24,
      color: '#ffe08a',
      sound: 'slashSword',
      melee: true,
      range: 60,
      arc: 1.75,
      slashDuration: 0.24,
    },
  };

  const CHEST_WEAPONS = ['scatter', 'pyro', 'frost'];
  const WEAPON_ICONS = {
    staff: 'weapon_green_magic_staff',
    scatter: 'weapon_baton_with_spikes',
    pyro: 'weapon_red_magic_staff',
    frost: 'weapon_regular_sword',
    sword: 'weapon_golden_sword',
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
      type: 'combat',
      theme: 'fire',
      title: '余烬前庭',
      hint: '击败精英火灵，清场后打开宝箱选择加成',
      spawns: [
        { type: 'slime', x: 152, y: 128 },
        { type: 'slime', x: 320, y: 104 },
        { type: 'slime', x: 476, y: 138 },
        { type: 'bat', x: 228, y: 208 },
        { type: 'bat', x: 412, y: 204 },
        { type: 'fireImp', x: 374, y: 118 },
        { type: 'fireImp', x: 236, y: 142, elite: true },
      ],
    },
    {
      type: 'combat',
      theme: 'ice',
      title: '霜封回廊',
      hint: '精英冰灵会射出五连冰锥，注意冰缓',
      spawns: [
        { type: 'slime', x: 154, y: 122 },
        { type: 'slime', x: 320, y: 112 },
        { type: 'slime', x: 490, y: 150 },
        { type: 'bat', x: 238, y: 212 },
        { type: 'bat', x: 402, y: 212 },
        { type: 'iceMage', x: 168, y: 130 },
        { type: 'iceMage', x: 474, y: 126, elite: true },
      ],
    },
    {
      type: 'boss',
      theme: 'boss',
      title: '深渊王座',
      hint: '先清守卫再战深渊看守，精英冰灵会封路',
      spawns: [
        { type: 'slime', x: 188, y: 124 },
        { type: 'slime', x: 452, y: 124 },
        { type: 'slime', x: 320, y: 110 },
        { type: 'bat', x: 238, y: 196 },
        { type: 'bat', x: 402, y: 196 },
        { type: 'iceMage', x: 320, y: 100, elite: true },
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
      shootPyro() {
        noise(0.15, 0.045, 850);
        tone(150, 0.2, 'sawtooth', 0.045, 60);
      },
      shootFrost() {
        tone(1250, 0.07, 'triangle', 0.024, 700);
        noise(0.06, 0.018, 3000);
      },
      slashSword() {
        noise(0.1, 0.05, 2400);
        tone(420, 0.09, 'triangle', 0.03, 160);
      },
      slashFrost() {
        noise(0.08, 0.035, 3200);
        tone(960, 0.1, 'sine', 0.028, 340);
      },
      talent() {
        motif([67, 72, 76, 79], 'triangle', 0.035, 0.08);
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
      fireShot() {
        noise(0.1, 0.03, 1000);
        tone(210, 0.16, 'sawtooth', 0.032, 90);
      },
      iceShot() {
        tone(940, 0.12, 'sine', 0.026, 520);
        noise(0.07, 0.018, 2600);
      },
      thunder() {
        noise(0.28, 0.04, 520);
        tone(72, 0.26, 'sawtooth', 0.04, 42);
      },
      burn() {
        noise(0.12, 0.025, 850);
        tone(170, 0.1, 'sawtooth', 0.022, 80);
      },
      skillNova() {
        noise(0.24, 0.045, 1400);
        motif([72, 79, 84, 91], 'triangle', 0.034, 0.055);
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
  const meta = { coins: 0, points: 0, hpRanks: 0, speedRanks: 0, attackRanks: 0, skillRanks: 0, wealthRanks: 0 };
  const debugEnabled = new URLSearchParams(window.location.search).has('debug');

  let sheetReady = false;
  let roomBg = null;
  let backdropStars = [];
  let tintCache = new Map();
  let lightBuffer = null;
  let ambientMotes = [];

  let state = ST.TITLE;
  let run = null;
  let enemies = [];
  let bullets = [];
  let hazards = [];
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
    skill: false,
  };

  const img = new Image();
  const ART = {};
  const artTintCache = new Map();
  let fontReady = false;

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

  function loadMeta() {
    try {
      const raw = window.localStorage.getItem(META_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      meta.coins = Math.max(0, Math.floor(Number(parsed.coins) || 0));
      meta.points = Math.max(0, Math.floor(Number(parsed.points) || 0));
      for (const def of TALENT_DEFS) {
        meta[def.key] = clamp(Math.floor(Number(parsed[def.key]) || 0), 0, TALENT.maxRank);
      }
    } catch (err) {
      // Ignore storage failures.
    }
  }

  function saveMeta() {
    try {
      window.localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch (err) {
      // Ignore storage failures.
    }
  }

  function maxHpWithMeta() {
    return 5 + meta.hpRanks * TALENT.hpPerRank;
  }

  function speedMultWithMeta() {
    return 1 + meta.speedRanks * TALENT.speedPerRank;
  }

  function attackSpeedMultWithMeta() {
    return 1 + meta.attackRanks * TALENT.attackSpeedPerRank;
  }

  function skillCooldownWithMeta() {
    return SKILL.cooldown * (1 - meta.skillRanks * TALENT.skillCooldownPerRank);
  }

  function coinGainMultWithMeta() {
    return 1 + meta.wealthRanks * TALENT.coinGainPerRank;
  }

  function addCoins(amount) {
    const base = Math.max(0, Math.floor(Number(amount) || 0));
    const value = Math.floor(base * coinGainMultWithMeta());
    if (!run || value === 0) return 0;
    run.coins += value;
    meta.coins += value;
    saveMeta();
    return value;
  }

  function updateMetaLine() {
    if (ui.metaLine) ui.metaLine.textContent = `大厅金币 ${meta.coins} · 天赋点 ${meta.points}`;
  }

  function updateTalentScreen() {
    if (!ui.talentCoins) return;
    ui.talentCoins.textContent = String(meta.coins);
    ui.talentPoints.textContent = String(meta.points);

    const rows = [
      [ui.talentHpRank, ui.talentHp, 'hpRanks'],
      [ui.talentSpeedRank, ui.talentSpeed, 'speedRanks'],
      [ui.talentAttackRank, ui.talentAttack, 'attackRanks'],
      [ui.talentSkillRank, ui.talentSkill, 'skillRanks'],
      [ui.talentWealthRank, ui.talentWealth, 'wealthRanks'],
    ];
    for (const [rankEl, buttonEl, key] of rows) {
      const rank = meta[key];
      rankEl.textContent = `${rank} / ${TALENT.maxRank}`;
      buttonEl.disabled = meta.points <= 0 || rank >= TALENT.maxRank;
      buttonEl.textContent = rank >= TALENT.maxRank ? '已满级' : '升级';
    }

    ui.buyPoint.disabled = meta.coins < TALENT.pointCost;
    ui.buyPoint.textContent = `兑换天赋点（${TALENT.pointCost} 金币）`;
  }

  function openTalentScreen() {
    if (state !== ST.TITLE) return;
    state = ST.TALENT;
    clearInput();
    Sfx.init();
    Sfx.click();
    updateTalentScreen();
    setVisibleScreen('talent');
    announce('天赋修炼');
  }

  function closeTalentScreen() {
    if (state !== ST.TALENT) return;
    state = ST.TITLE;
    Sfx.click();
    updateMetaLine();
    setVisibleScreen('title');
    announce('返回标题');
  }

  function buyTalentPoint() {
    if (state !== ST.TALENT || meta.coins < TALENT.pointCost) return;
    meta.coins -= TALENT.pointCost;
    meta.points += 1;
    saveMeta();
    Sfx.coin();
    updateTalentScreen();
    updateMetaLine();
  }

  function buyTalentRank(kind) {
    if (state !== ST.TALENT) return;
    const def = TALENT_DEFS.find((item) => item.kind === kind);
    if (!def) return;
    if (meta.points <= 0 || meta[def.key] >= TALENT.maxRank) return;
    meta.points -= 1;
    meta[def.key] += 1;
    saveMeta();
    Sfx.talent();
    updateTalentScreen();
    updateMetaLine();
    announce(def.announce);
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
      talent: ui.talentClose,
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
      skillCd: 0,
      burnTimer: 0,
      slowTimer: 0,
      novaTimer: 0,
      slashTime: 0,
      slashDuration: 0.2,
      slashAngle: 0,
      slashRange: 0,
      slashArc: 0,
      slashColor: '#ffffff',
      anim: 0,
      walking: false,
      trail: [],
    };
  }

  function createRunState() {
    const maxHp = maxHpWithMeta();
    return {
      roomIndex: 0,
      hp: maxHp,
      maxHp,
      weapons: ['staff', 'sword'],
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
      chestSpawned: false,
      chestOpened: false,
      chestLoot: null,
      upgradeOptions: [],
      upgradeRoomIndex: 0,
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
    player.skillCd = 0;
    player.burnTimer = 0;
    player.slowTimer = 0;
    player.novaTimer = 0;
    player.slashTime = 0;
    player.slashDuration = 0.2;
    player.slashAngle = 0;
    player.slashRange = 0;
    player.slashArc = 0;
    player.slashColor = '#ffffff';
    player.anim = 0;
    player.walking = false;
    player.trail = [];
  }

  function spawnEnemy(type, x, y, elite = false) {
    const base = {
      x,
      y,
      flash: 0,
      dead: false,
      anim: Math.random() * TAU,
      seed: Math.random() * TAU,
      knockX: 0,
      knockY: 0,
      elite: Boolean(elite),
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

    if (type === 'fireImp' || type === 'iceMage') {
      const isFire = type === 'fireImp';
      const eliteScale = base.elite ? 1.4 : 1;
      const baseHp = isFire ? 30 : 36;
      enemies.push({
        ...base,
        type,
        r: (isFire ? 6 : 7) * eliteScale,
        hp: Math.round(baseHp * (base.elite ? 2 : 1)),
        maxHp: Math.round(baseHp * (base.elite ? 2 : 1)),
        speed: isFire ? 42 : 31,
        contact: 1,
        artScale: eliteScale,
        element: isFire ? 'fire' : 'ice',
        shootTimer: (isFire ? 1.2 : 1.5) + Math.random() * 0.6,
        shootCd: (isFire ? 2.2 : 2.9) * (base.elite ? 0.85 : 1),
        castTime: 0,
        castMax: isFire ? 0.55 : 0.65,
        castElement: isFire ? 'fire' : 'ice',
        preferredRange: isFire ? 112 : 140,
      });
      return;
    }

    if (type === 'boss') {
      boss = {
        ...base,
        type: 'boss',
        tile: TILES.boss,
        isBoss: true,
        r: 22,
        hp: 280,
        maxHp: 280,
        speed: 34,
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
        volley: 0,
        stormTimer: 4.2,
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
    run.chestSpawned = false;
    run.chestOpened = false;
    run.chestLoot = null;
    run.upgradeOptions = [];
    run.upgradeRoomIndex = index;
    run.waveActive = room.spawns.length > 0;
    run.bossSpawned = false;
    run.bossSpawnTimer = 0;
    run.victoryTimer = 0;

    enemies = [];
    bullets = [];
    hazards = [];
    particles = [];
    coins = [];
    damageNumbers = [];
    boss = null;
    resetPlayer(run.player);

    room.spawns.forEach((spawn) => spawnEnemy(spawn.type, spawn.x, spawn.y, spawn.elite));

    if (room.type === 'rest') {
      if (run.hp < run.maxHp) run.hp += 1;
      run.pendingUpgradeTimer = 0.7;
    }

    if (!options.silent) {
      const bannerTitle = `第 ${index + 1} 关 · ${room.title}`;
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
    updateMetaLine();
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
      ? (newRecord ? '新的最快通关纪录！金币已存入大厅。' : '你击败了深渊看守，三关元素试炼完成。金币已存入大厅。')
      : `你倒在了第 ${run.roomIndex + 1} 关 · ${ROOMS[run.roomIndex].title}。金币已存入大厅。`;

    ui.resultStats.innerHTML = [
      `<div class="stat"><span>用时</span><strong>${formatTime(run.time)}</strong></div>`,
      `<div class="stat"><span>击倒</span><strong>${run.kills}</strong></div>`,
      `<div class="stat"><span>金币</span><strong>${run.coins}</strong></div>`,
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

  function spawnEnemyBullet(x, y, angle, speed, element = 'void', options = {}) {
    const styles = {
      fire: { r: 4, color: '#ff8d3a' },
      ice: { r: 3.3, color: '#7fe7ff' },
      shock: { r: 4, color: '#ffe36b' },
      void: { r: 3.8, color: '#c08bff' },
    };
    const style = styles[element] || styles.void;
    const life = options.life ?? 5;
    const bullet = {
      team: 'enemy',
      element,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: options.r ?? style.r,
      damage: options.damage ?? 1,
      life,
      maxLife: life,
      color: options.color ?? style.color,
    };
    bullets.push(bullet);
    return bullet;
  }

  function spawnHazard(x, y, radius = 27, delay = 0.85, element = 'shock') {
    const hx = clamp(x, PLAY.left + 8, PLAY.right - 8);
    const hy = clamp(y, PLAY.top + 8, PLAY.bottom - 8);
    hazards.push({ x: hx, y: hy, radius, life: delay, maxLife: delay, element });
    addBurst(hx, hy, 4, element === 'shock' ? '#ffe36b' : '#8af7ff');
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
      showBanner('通路已开启', '走进顶部的传送门，前往下一关', 1.9);
      announce('通路已开启，前往下一关');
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

  function resolveRoomRewardChoice() {
    if (!run) return;
    const room = currentRoom();
    run.pendingUpgradeTimer = 0;
    if (room && room.type === 'boss') {
      run.victoryTimer = 0.9;
    } else {
      activatePortal(0.35, { announce: false });
    }
  }

  function openUpgradeScreen() {
    if (state !== ST.PLAYING || !run) return;
    const available = UPGRADES.filter((upgrade) => !run.upgrades.includes(upgrade.id));
    if (available.length === 0) {
      run.hp = Math.min(run.maxHp, run.hp + 2);
      showBanner('没有新的加成了', '回复 2 点生命，继续前进', 1.7);
      resolveRoomRewardChoice();
      return;
    }

    run.upgradeOptions = shuffle(available).slice(0, 3);
    ui.upgradeSubtitle.textContent = currentRoom().type === 'boss'
      ? '击败深渊看守后，选择一项加成作为本次试炼的最后奖励。'
      : `完成第 ${run.roomIndex + 1} 关后，从三项加成中选择一项。`;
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
    announce('在关卡奖励中选择一项加成');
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
    showBanner(`获得加成 · ${def.name}`, def.desc, 2.1);
    resolveRoomRewardChoice();
    announce(`获得加成：${def.name}`);
  }

  function spawnSettlementChest() {
    if (!run || run.chestSpawned) return;
    run.chestSpawned = true;
    run.chestOpened = false;
    run.roomCleared = true;
    run.pendingUpgradeTimer = 0;
    run.portalActive = false;
    for (const bullet of bullets) bullet.life = 0;
    hazards = [];
    run.player.burnTimer = 0;
    run.player.slowTimer = 0;
    run.player.invuln = Math.max(run.player.invuln, 0.7);

    const room = currentRoom();
    if (room && room.type === 'combat' && run.hp < run.maxHp) {
      run.hp += 1;
      addDamageNumber(run.player.x, run.player.y - 20, '清场 +1', '#7dffa6');
      addBurst(run.player.x, run.player.y, 8, '#7dffa6');
      Sfx.heal();
    }

    addBurst(ROOM_CENTER.x, ROOM_CENTER.y, 22, '#ffd66b');
    addBurst(ROOM_CENTER.x, ROOM_CENTER.y, 10, '#b996ff');
    showBanner('结算宝箱', '走到中央宝箱旁按 E，获得武器与金币', 2.2);
    announce('结算宝箱出现，走到宝箱旁按 E 打开');
  }

  function chestNearPlayer() {
    if (!run || !run.chestSpawned || run.chestOpened || state !== ST.PLAYING) return false;
    return Math.hypot(run.player.x - ROOM_CENTER.x, run.player.y - ROOM_CENTER.y) < 40;
  }

  function tryOpenChestNearby() {
    if (!chestNearPlayer()) return false;
    openChest();
    return true;
  }

  function openChest() {
    if (!run || !run.chestSpawned || run.chestOpened) return;
    run.chestOpened = true;

    const rewardCoins = [25, 30, 40][run.roomIndex] ?? 30;
    let looseCoins = 0;
    for (const coin of coins) {
      if (!coin.collected) {
        coin.collected = true;
        looseCoins += coin.value;
      }
    }
    coins = [];
    let totalCoins = addCoins(rewardCoins + looseCoins) || 0;

    const remaining = CHEST_WEAPONS.filter((id) => !run.weapons.includes(id));
    let weapon = null;
    if (remaining.length > 0) {
      weapon = WEAPONS[remaining[Math.floor(Math.random() * remaining.length)]];
      run.weapons.push(weapon.id);
      run.weaponIndex = run.weapons.length - 1;
      run.player.fireCd = 0;
    } else {
      totalCoins += addCoins(15) || 0;
    }
    run.chestLoot = { coins: totalCoins, weaponId: weapon ? weapon.id : null };

    Sfx.chest();
    addBurst(ROOM_CENTER.x, ROOM_CENTER.y, 18, '#ffd66b');
    addBurst(ROOM_CENTER.x, ROOM_CENTER.y, 10, '#8af7ff');
    if (weapon) {
      showBanner(`获得武器 · ${weapon.name}`, `${weapon.tag} · 金币 +${totalCoins}`, 2.2);
      announce(`获得武器 ${weapon.name}，金币加 ${totalCoins}，即将选择关卡加成`);
    } else {
      showBanner('获得额外金币', `金币 +${totalCoins}`, 2.2);
      announce('获得额外金币，即将选择关卡加成');
    }
    updateMetaLine();
    run.pendingUpgradeTimer = 0.7;
  }

  function cycleWeapon() {
    if (!run || run.weapons.length < 2) return;
    run.weaponIndex = (run.weaponIndex + 1) % run.weapons.length;
    run.player.fireCd = Math.max(run.player.fireCd, 0.08);
    Sfx.click();
  }

  function performMeleeAttack(weapon, base) {
    const player = run.player;
    player.slashTime = weapon.slashDuration;
    player.slashDuration = weapon.slashDuration;
    player.slashAngle = base;
    player.slashRange = weapon.range;
    player.slashArc = weapon.arc;
    player.slashColor = weapon.color;

    const cosLimit = Math.cos(weapon.arc / 2);
    let connected = 0;

    for (const enemy of enemies.slice()) {
      if (enemy.dead) continue;
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > weapon.range + enemy.r) continue;
      if ((dx * player.aimX + dy * player.aimY) / dist < cosLimit) continue;
      damageEnemy(enemy, weapon.damage * run.stats.damageMult, player.x, player.y);
      addBurst(enemy.x, enemy.y, 4, weapon.color);
      connected += 1;
    }

    // A sword swing also cuts down enemy projectiles inside the arc.
    for (const bullet of bullets) {
      if (bullet.team !== 'enemy') continue;
      const dx = bullet.x - player.x;
      const dy = bullet.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > weapon.range + 8) continue;
      if ((dx * player.aimX + dy * player.aimY) / dist < cosLimit) continue;
      bullet.life = 0;
      addBurst(bullet.x, bullet.y, 3, weapon.color);
    }

    for (let i = 0; i < 5; i += 1) {
      const angle = base + (Math.random() - 0.5) * weapon.arc * 0.7;
      const speed = 55 + Math.random() * 55;
      addParticle(
        player.x + Math.cos(angle) * weapon.range * 0.62,
        player.y + Math.sin(angle) * weapon.range * 0.62,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.12 + Math.random() * 0.08,
        weapon.color,
        2
      );
    }

    if (connected > 0) addShake(2, 0.05);
    if (weapon.sound === 'slashFrost') Sfx.slashFrost();
    else Sfx.slashSword();
  }

  function fireWeapon() {
    const player = run.player;
    const weapon = WEAPONS[run.weapons[run.weaponIndex]];
    player.fireCd = Math.max(
      0.05,
      (weapon.cooldown * run.stats.cooldownMult) / attackSpeedMultWithMeta()
    );

    const base = Math.atan2(player.aimY, player.aimX);
    if (weapon.melee) {
      performMeleeAttack(weapon, base);
      return;
    }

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
        pierce: weapon.pierce || 0,
        splashRadius: weapon.splashRadius || 0,
        splashDamage: (weapon.damage * (weapon.splashMult || 0)) * run.stats.damageMult,
        hitEnemies: null,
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
    else if (weapon.sound === 'shootPyro') Sfx.shootPyro();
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

  function applyElementStatus(element) {
    if (!run || state !== ST.PLAYING || !element) return;
    const player = run.player;
    if (element === 'fire') {
      player.burnTimer = 1.6;
      addDamageNumber(player.x, player.y - 22, '灼烧', '#ffb05f');
    } else if (element === 'ice') {
      player.slowTimer = 2.1;
      addDamageNumber(player.x, player.y - 22, '冰缓', '#8be9ff');
    }
  }

  function tryUseSkill() {
    if (!run || state !== ST.PLAYING) return false;
    const player = run.player;
    if (player.skillCd > 0) return false;

    player.skillCd = skillCooldownWithMeta();
    player.novaTimer = SKILL.duration;
    player.invuln = Math.max(player.invuln, SKILL.invuln);
    player.flash = Math.max(player.flash, 0.08);

    addBurst(player.x, player.y, 26, '#8af7ff');
    addBurst(player.x, player.y, 14, '#ffe36b');
    addShake(4, 0.16);
    Sfx.skillNova();
    addDamageNumber(player.x, player.y - 30, SKILL.name, '#d8fbff');

    for (const enemy of enemies.slice()) {
      if (enemy.dead) continue;
      if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < SKILL.radius + enemy.r) {
        damageEnemy(enemy, SKILL.damage * run.stats.damageMult, player.x, player.y);
      }
    }
    for (const bullet of bullets) {
      if (bullet.team !== 'enemy') continue;
      if (Math.hypot(bullet.x - player.x, bullet.y - player.y) < SKILL.radius + bullet.r + 4) bullet.life = 0;
    }
    return true;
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
    if (run.player.skillCd > 0) {
      run.player.skillCd = Math.max(0, run.player.skillCd - SKILL.killRefund);
    }

    if (enemy.isBoss) {
      handleBossDeath(enemy);
      return;
    }

    dropCoins(enemy.x, enemy.y, enemy.elite ? 3 : 1);
    const deathColor =
      enemy.element === 'fire' ? '#ff9a55' : enemy.element === 'ice' ? '#8fe9ff' : enemy.type === 'slime' ? '#6df5a0' : '#c9b9ff';
    addBurst(enemy.x, enemy.y, 12, deathColor);
    if (enemy.element) addBurst(enemy.x, enemy.y, 5, '#fff1c2');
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
    hazards = [];

    for (let i = 0; i < 12; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 40 + Math.random() * 95;
      spawnCoin(bossEnemy.x, bossEnemy.y, Math.cos(angle) * speed, Math.sin(angle) * speed, 0.3);
    }

    addBurst(bossEnemy.x, bossEnemy.y, 40, '#ff7a9c');
    addBurst(bossEnemy.x, bossEnemy.y, 20, '#8af7ff');
    spawnSettlementChest();
    showBanner('深渊看守已倒下', '打开结算宝箱，领取最后的武器与加成', 2.2);
    announce('深渊看守已倒下，打开结算宝箱领取最后的奖励');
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
      bossEnemy.stormTimer = 2.2;
      bossEnemy.flash = 0.3;
      spawnEnemy('slime', bossEnemy.x - 92, bossEnemy.y + 28);
      spawnEnemy('slime', bossEnemy.x + 92, bossEnemy.y + 28);
      showBanner('深渊看守 · 狂暴', '火冰弹幕、雷击与史莱姆召唤', 2.0);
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
      const speed = bossEnemy.phase === 2 ? 170 : 145;
      const element = bossEnemy.volley % 2 === 0 ? 'fire' : 'ice';
      bossEnemy.volley += 1;
      for (let i = 0; i < count; i += 1) {
        const angle = base + (i - (count - 1) / 2) * (spread / (count - 1));
        spawnEnemyBullet(
          bossEnemy.x + Math.cos(base) * 18,
          bossEnemy.y + Math.sin(base) * 18,
          angle,
          speed,
          element,
          { r: 4.2, life: 5 }
        );
      }
      Sfx.bossShoot();
      bossEnemy.shootTimer = bossEnemy.phase === 2 ? 1.25 : 2.0;
      addParticle(bossEnemy.x, bossEnemy.y, 0, 0, 0.2, element === 'fire' ? '#ff9b52' : '#8fe9ff', 4);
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

    bossEnemy.stormTimer -= dt;
    if (bossEnemy.stormTimer <= 0) {
      bossEnemy.stormTimer = bossEnemy.phase === 2 ? 3.6 : 6.0;
      const offsets = bossEnemy.phase === 2 ? [0, -54, 54] : [0, 44];
      for (let i = 0; i < offsets.length; i += 1) {
        spawnHazard(player.x + offsets[i], player.y + (i % 2 === 0 ? -6 : 16), 26, 0.9);
      }
      Sfx.bossCast();
      addBurst(player.x, player.y, 8, '#ffe36b');
    }
  }

  function castEnemySpell(enemy) {
    const player = run.player;
    const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    const ox = enemy.x + Math.cos(angle) * 8;
    const oy = enemy.y - 12 + Math.sin(angle) * 8;
    const elite = Boolean(enemy.elite);
    if (enemy.element === 'fire') {
      const count = elite ? 3 : 1;
      const spread = elite ? 0.28 : 0;
      for (let i = 0; i < count; i += 1) {
        const offset = count > 1 ? (i - (count - 1) / 2) * spread : 0;
        spawnEnemyBullet(ox, oy, angle + offset, 146, 'fire', { r: 4.2, life: 4.6 });
      }
      Sfx.fireShot();
      addBurst(ox, oy, 8, '#ff9a55');
    } else {
      const count = elite ? 5 : 3;
      for (let i = 0; i < count; i += 1) {
        const offset = (i - (count - 1) / 2) * 0.2;
        spawnEnemyBullet(ox, oy, angle + offset, 132, 'ice', { r: 3.5, life: 4.8 });
      }
      Sfx.iceShot();
      addBurst(ox, oy, 8, '#8fe9ff');
    }
  }

  function updateCaster(enemy, dt, nx, ny, distance) {
    if (enemy.castTime > 0) {
      enemy.castTime = Math.max(0, enemy.castTime - dt);
      if (enemy.castTime === 0) {
        enemy.flash = 0.25;
        castEnemySpell(enemy);
      }
      return;
    }

    const preferred = enemy.preferredRange;
    if (distance > preferred + 28) {
      enemy.x += nx * enemy.speed * dt;
      enemy.y += ny * enemy.speed * dt;
    } else if (distance < preferred - 26) {
      enemy.x -= nx * enemy.speed * 0.8 * dt;
      enemy.y -= ny * enemy.speed * 0.8 * dt;
    } else {
      const strafe = Math.sin(enemy.anim * 1.8 + enemy.seed) >= 0 ? 1 : -1;
      enemy.x += -ny * enemy.speed * 0.55 * strafe * dt;
      enemy.y += nx * enemy.speed * 0.55 * strafe * dt;
    }

    enemy.shootTimer -= dt;
    if (enemy.shootTimer <= 0) {
      enemy.castTime = enemy.castMax;
      enemy.castElement = enemy.element;
      enemy.shootTimer = enemy.shootCd;
      addBurst(enemy.x, enemy.y - 16, 6, enemy.element === 'fire' ? '#ffb05f' : '#9fe9ff');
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

        if (enemy.type === 'fireImp' || enemy.type === 'iceMage') {
          updateCaster(enemy, dt, nx, ny, distance);
        } else if (enemy.type === 'slime') {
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
          if (bullet.hitEnemies && bullet.hitEnemies.has(enemy)) continue;
          if (Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < enemy.r + bullet.r) {
            hit = enemy;
            break;
          }
        }
        if (hit) {
          damageEnemy(hit, bullet.damage, player.x, player.y);
          if (bullet.splashRadius > 0) {
            for (const enemy of enemies) {
              if (enemy.dead || enemy === hit) continue;
              if (Math.hypot(enemy.x - hit.x, enemy.y - hit.y) <= bullet.splashRadius + enemy.r) {
                damageEnemy(enemy, bullet.splashDamage, hit.x, hit.y);
              }
            }
            addBurst(bullet.x, bullet.y, 14, '#ffb266');
            addShake(2, 0.08);
            Sfx.fireShot();
          }
          if (bullet.pierce > 0) {
            bullet.pierce -= 1;
            if (!bullet.hitEnemies) bullet.hitEnemies = new Set();
            bullet.hitEnemies.add(hit);
          } else {
            bullets.splice(i, 1);
          }
        }
      } else {
        const distance = Math.hypot(player.x - bullet.x, player.y - bullet.y);
        if (distance < player.r + bullet.r + 1) {
          if (player.invuln <= 0) {
            hurtPlayer(bullet.damage, bullet.x, bullet.y);
            applyElementStatus(bullet.element);
          }
          // A bullet is always consumed on contact, even during dash i-frames.
          bullets.splice(i, 1);
        }
      }
    }

    bullets = bullets.filter((bullet) => bullet.life > 0);
  }

  function updateHazards(dt) {
    const player = run.player;
    for (let i = hazards.length - 1; i >= 0; i -= 1) {
      const hazard = hazards[i];
      hazard.life -= dt;
      if (hazard.life > 0) continue;
      hazards.splice(i, 1);
      addBurst(hazard.x, hazard.y, 22, '#ffe36b');
      addBurst(hazard.x, hazard.y, 10, '#fff4c8');
      Sfx.thunder();
      addShake(5, 0.18);
      if (
        Math.hypot(player.x - hazard.x, player.y - hazard.y) < hazard.radius + player.r &&
        player.invuln <= 0
      ) {
        hurtPlayer(1, hazard.x, hazard.y);
      }
    }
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
      // Keep dropped coins inside the reachable floor instead of letting them bounce into walls.
      if (coin.x < PLAY.left + 4) {
        coin.x = PLAY.left + 4;
        coin.vx = Math.abs(coin.vx) * 0.55;
      } else if (coin.x > PLAY.right - 4) {
        coin.x = PLAY.right - 4;
        coin.vx = -Math.abs(coin.vx) * 0.55;
      }
      if (coin.y < PLAY.top + 4) {
        coin.y = PLAY.top + 4;
        coin.vy = Math.abs(coin.vy) * 0.55;
      } else if (coin.y > PLAY.bottom - 4) {
        coin.y = PLAY.bottom - 4;
        coin.vy = -Math.abs(coin.vy) * 0.55;
      }

      if (coin.pickupDelay <= 0 && distance < 10) {
        coin.collected = true;
        addCoins(coin.value);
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
    player.skillCd = Math.max(0, player.skillCd - dt);
    player.novaTimer = Math.max(0, player.novaTimer - dt);
    player.slashTime = Math.max(0, player.slashTime - dt);
    player.slowTimer = Math.max(0, player.slowTimer - dt);
    if (player.burnTimer > 0) {
      player.burnTimer = Math.max(0, player.burnTimer - dt);
      if (player.burnTimer === 0) {
        run.hp = Math.max(0, run.hp - 1);
        run.damageTaken += 1;
        player.flash = Math.max(player.flash, 0.12);
        hurtFlash = Math.max(hurtFlash, 0.2);
        addDamageNumber(player.x, player.y - 20, '灼烧 -1', '#ffb05f');
        addBurst(player.x, player.y, 8, '#ff8c42');
        Sfx.burn();
        if (run.hp <= 0) {
          finishRun(false);
          return;
        }
      }
    }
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
      player.walking = true;
      player.x += player.dashDirX * DASH_SPEED * dt;
      player.y += player.dashDirY * DASH_SPEED * dt;
      player.dashTime -= dt;
      if (player.trail.length > 12) player.trail.shift();
      const trailBody = playerArtBody(player);
      player.trail.push({
        x: player.x,
        y: player.y,
        life: 0.16,
        key: characterFrame('wizzard_m', trailBody.animation, trailBody.frame),
        flipX: player.aimX > 0.05,
      });
      if (player.dashTime <= 0) player.dashTime = 0;
    } else {
      player.walking = false;
      let moveX = 0;
      let moveY = 0;
      if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) moveX -= 1;
      if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) moveX += 1;
      if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) moveY -= 1;
      if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) moveY += 1;

      if (moveX !== 0 || moveY !== 0) {
        player.walking = true;
        const length = Math.hypot(moveX, moveY);
        moveX /= length;
        moveY /= length;
        const slowFactor = player.slowTimer > 0 ? 0.64 : 1;
        const speed = PLAYER_SPEED * speedMultWithMeta() * (player.speedBoostTimer > 0 ? 1.3 : 1) * slowFactor;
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
        player.walking = true;
        player.dashCd = DASH_COOLDOWN * run.stats.dashCdMult;
        player.invuln = Math.max(player.invuln, DASH_IFRAMES);
        input.dashBuffer = 0;
        Sfx.dash();
        addBurst(player.x, player.y, 7, '#8af7ff');
      }
    }

    player.anim += dt * (player.walking ? 10 : 4);
    clampPlayer(player);

    // Fire while the left mouse button is held.
    if (input.mouse.down && input.mouse.inside && player.fireCd <= 0) {
      fireWeapon();
    }

    if (input.skill) {
      input.skill = false;
      if (!tryOpenChestNearby()) tryUseSkill();
    }

    // After opening the settlement chest, open the bonus choice shortly after.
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
    updateHazards(dt);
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
        showBanner('深渊看守降临', '最终关开始', 1.25);
        announce('深渊看守降临');
      }
      if (!run.bossSpawned && run.bossSpawnTimer > 0) {
        run.bossSpawnTimer = Math.max(0, run.bossSpawnTimer - dt);
        if (run.bossSpawnTimer === 0) {
          run.bossSpawned = true;
          spawnEnemy('boss', room.boss.x, room.boss.y);
          addBurst(room.boss.x, room.boss.y, 24, '#ff7a9c');
          showBanner('深渊看守', '击败它，完成三关试炼', 1.9);
          announce('深渊看守出现');
        }
      }
    }

    if (room.type === 'combat' && !run.chestSpawned && enemies.length === 0) {
      spawnSettlementChest();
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

  function getArtTint(key, color) {
    const cacheKey = `${key}|${color}`;
    const cached = artTintCache.get(cacheKey);
    if (cached) return cached;
    const image = ART[key];
    if (!image) return null;
    const tinted = document.createElement('canvas');
    tinted.width = image.width;
    tinted.height = image.height;
    const g = tinted.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(image, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, image.width, image.height);
    artTintCache.set(cacheKey, tinted);
    return tinted;
  }

  // Draw one of the 0x72 sprites with its feet on a shared baseline. All values
  // are rounded to whole view pixels so the 16px art keeps crisp pixel edges.
  function drawArtAt(key, centerX, footY, scale = 1, flipX = false, alpha = 1) {
    const image = ART[key];
    if (!image) return;
    const w = Math.round(image.width * scale);
    const h = Math.round(image.height * scale);
    const x = Math.round(centerX - w / 2);
    const y = Math.round(footY - h);
    if (alpha <= 0) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= Math.min(1, alpha);
    if (flipX) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(image, 0, 0, w, h);
    } else {
      ctx.drawImage(image, x, y, w, h);
    }
    ctx.restore();
  }

  function drawArtTintAt(key, centerX, footY, scale = 1, color = '#ffffff', alpha = 1, flipX = false) {
    if (alpha <= 0) return;
    const tinted = getArtTint(key, color);
    if (!tinted) return;
    const w = Math.round(tinted.width * scale);
    const h = Math.round(tinted.height * scale);
    const x = Math.round(centerX - w / 2);
    const y = Math.round(footY - h);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= Math.min(1, alpha);
    if (flipX) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(tinted, 0, 0, w, h);
    } else {
      ctx.drawImage(tinted, x, y, w, h);
    }
    ctx.restore();
  }

  function characterFrame(character, animation, frame) {
    const index = ((Math.floor(frame) % 4) + 4) % 4;
    return `${character}_${animation}_anim_f${index}`;
  }

  function playerArtBody(player) {
    const animation = player.walking ? 'run' : 'idle';
    return { prefix: 'wizzard_m', animation, frame: Math.floor(player.anim) % 4 };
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

  function fillPixelEllipse(g, cx, cy, rx, ry, color, alpha = 1) {
    g.save();
    g.globalAlpha *= alpha;
    g.fillStyle = color;
    for (let y = -ry; y < ry; y += 2) {
      const ny = (y + 1) / ry;
      const half = Math.sqrt(Math.max(0, 1 - ny * ny)) * rx;
      if (half <= 0) continue;
      const x0 = Math.round(cx - half);
      g.fillRect(x0, Math.round(cy + y), Math.round(half * 2), 2);
    }
    g.restore();
  }

  function buildRoomBackground() {
    const bg = document.createElement('canvas');
    bg.width = ROOM_W;
    bg.height = ROOM_H;
    const g = bg.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rng = mulberry32(20260629);
    const floors = ['floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
    const floorWeights = [0.34, 0.15, 0.12, 0.09, 0.1, 0.08, 0.07, 0.05];
    const pickFloor = () => {
      const roll = rng();
      let sum = 0;
      for (let i = 0; i < floors.length; i += 1) {
        sum += floorWeights[i];
        if (roll <= sum) return floors[i];
      }
      return floors[0];
    };

    g.fillStyle = '#09060f';
    g.fillRect(0, 0, ROOM_W, ROOM_H);

    for (let y = 0; y < ROOM_ROWS; y += 1) {
      for (let x = 0; x < ROOM_COLS; x += 1) {
        const border = x === 0 || y === 0 || x === ROOM_COLS - 1 || y === ROOM_ROWS - 1;
        if (border) {
          g.drawImage(ART.wall_mid, x * TILE, y * TILE);
          if (y === 0) {
            const top = x === 0 ? 'wall_top_left' : x === ROOM_COLS - 1 ? 'wall_top_right' : 'wall_top_mid';
            g.drawImage(ART[top], x * TILE, y * TILE);
          }
        } else {
          g.drawImage(ART[pickFloor()], x * TILE, y * TILE);
        }
      }
    }

    // Hanging banners and a worn inner shadow give the room a frame without
    // blocking gameplay. The two torch sconces are drawn dynamically on top.
    g.drawImage(ART.wall_banner_red, 4 * TILE, 0);
    g.drawImage(ART.wall_banner_blue, 23 * TILE, 0);

    for (let i = 0; i < 4; i += 1) {
      g.fillStyle = `rgba(5, 3, 11, ${0.28 - i * 0.055})`;
      g.fillRect(TILE, TILE + i * 2, ROOM_W - TILE * 2, 2);
      g.fillRect(TILE + i * 2, TILE, 2, ROOM_H - TILE * 2);
      g.fillRect(ROOM_W - TILE - i * 2 - 2, TILE, 2, ROOM_H - TILE * 2);
      g.fillRect(TILE, ROOM_H - TILE - i * 2 - 2, ROOM_W - TILE * 2, 2);
    }

    // A dark summoning dais anchors the boss arena in the middle of the room.
    const cx = ROOM_W / 2;
    const cy = ROOM_H / 2 - 8;
    fillPixelEllipse(g, cx, cy + 4, 86, 47, '#07050d', 0.6);
    fillPixelEllipse(g, cx, cy, 84, 45, '#2b1b34');
    fillPixelEllipse(g, cx, cy, 78, 41, '#1b1125');
    fillPixelEllipse(g, cx, cy, 70, 36, '#3c254d');
    fillPixelEllipse(g, cx, cy, 63, 32, '#170f22');
    fillPixelEllipse(g, cx, cy, 42, 21, '#251630');
    fillPixelEllipse(g, cx, cy, 30, 15, '#120c1b');
    g.fillStyle = '#5e3a79';
    g.fillRect(Math.round(cx - 2), Math.round(cy - 12), 4, 24);
    g.fillRect(Math.round(cx - 12), Math.round(cy - 2), 24, 4);
    g.fillStyle = '#b785dc';
    g.fillRect(Math.round(cx - 1), Math.round(cy - 9), 2, 18);
    g.fillRect(Math.round(cx - 9), Math.round(cy - 1), 18, 2);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * TAU;
      const px = Math.round(cx + Math.cos(angle) * 73);
      const py = Math.round(cy + Math.sin(angle) * 37);
      g.fillStyle = i % 2 === 0 ? '#ffd66b' : '#83e9ff';
      g.fillRect(px - 1, py - 1, 2, 2);
      g.fillStyle = 'rgba(8, 5, 14, 0.7)';
      g.fillRect(px - 1, py + 3, 2, 2);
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

  function buildAmbientDust() {
    const rng = mulberry32(991);
    ambientMotes = [];
    for (let i = 0; i < 34; i += 1) {
      ambientMotes.push({
        x: ROOM_X + 26 + rng() * (ROOM_W - 52),
        y: rng() * 130,
        speed: 3 + rng() * 7,
        drift: 5 + rng() * 12,
        phase: rng() * TAU,
        size: rng() < 0.22 ? 2 : 1,
        warm: rng() < 0.58,
      });
    }
  }

  function getLightBuffer() {
    if (lightBuffer) return lightBuffer;
    lightBuffer = document.createElement('canvas');
    lightBuffer.width = VIEW_W;
    lightBuffer.height = VIEW_H;
    return lightBuffer;
  }

  function drawTorches() {
    if (!run) return;
    const time = run.time;
    const palette = THEME_PALETTES[currentRoom().theme] || THEME_PALETTES.boss;
    const flame = palette.flame;
    for (let index = 0; index < TORCHES.length; index += 1) {
      const torch = TORCHES[index];
      const flicker = Math.round((Math.sin(time * 11 + index * 2.3) * 0.5 + 0.5) * 3);

      ctx.save();
      // Iron wall bracket.
      ctx.fillStyle = '#09060f';
      ctx.fillRect(torch.x - 5, torch.y - 1, 10, 7);
      ctx.fillStyle = '#3e2825';
      ctx.fillRect(torch.x - 4, torch.y, 8, 3);
      ctx.fillStyle = '#805437';
      ctx.fillRect(torch.x - 3, torch.y + 3, 6, 2);
      ctx.fillStyle = `rgba(${palette.glow}, 0.16)`;
      ctx.fillRect(torch.x - 10, torch.y - 14, 20, 22);

      // Pixel flame, animated in three small layers.
      ctx.fillStyle = flame.dark;
      ctx.fillRect(torch.x - 3, torch.y - 4, 6, 5);
      ctx.fillRect(torch.x - 2, torch.y - 8 - flicker, 4, 5 + flicker);
      ctx.fillRect(torch.x - 1, torch.y - 11 - flicker, 2, 4);
      ctx.fillStyle = flame.mid;
      ctx.fillRect(torch.x - 2, torch.y - 4, 4, 4);
      ctx.fillRect(torch.x - 1, torch.y - 7 - flicker, 2, 4 + flicker);
      ctx.fillStyle = flame.light;
      ctx.fillRect(torch.x - 1, torch.y - 2, 2, 2);
      ctx.fillRect(torch.x, torch.y - 6 - Math.floor(flicker / 2), 1, 3);
      ctx.fillStyle = flame.core;
      ctx.fillRect(torch.x, torch.y - 1, 1, 1);
      ctx.restore();
    }
  }

  function cutLight(g, x, y, radius, strength) {
    if (radius <= 0) return;
    const grad = g.createRadialGradient(x, y, radius * 0.04, x, y, radius);
    grad.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    grad.addColorStop(0.48, `rgba(0, 0, 0, ${strength * 0.62})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function addScreenGlow(x, y, radius, rgb, alpha) {
    if (radius <= 0 || alpha <= 0) return;
    const grad = ctx.createRadialGradient(x, y, radius * 0.04, x, y, radius);
    grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    grad.addColorStop(0.5, `rgba(${rgb}, ${alpha * 0.45})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawLighting() {
    if (!run) return;
    const time = run.time;
    const palette = THEME_PALETTES[currentRoom().theme] || THEME_PALETTES.boss;
    const buffer = getLightBuffer();
    const g = buffer.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = 'rgba(5, 3, 12, 0.56)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.globalCompositeOperation = 'destination-out';

    for (let index = 0; index < TORCHES.length; index += 1) {
      const torch = TORCHES[index];
      const flicker = Math.sin(time * 13 + index * 2.1) * 0.5 + Math.sin(time * 7 + index) * 0.5;
      cutLight(g, torch.x, torch.y + 6, 132 + flicker * 10, 0.96);
    }
    cutLight(g, run.player.x, run.player.y, 148 + Math.sin(time * 3.4) * 4, 0.86);
    if (boss && !boss.dead) cutLight(g, boss.x, boss.y, boss.phase === 2 ? 200 : 176, 0.82);
    cutLight(g, ROOM_CENTER.x, ROOM_CENTER.y, 116 + Math.sin(time * 2.2) * 5, 0.56);

    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(buffer, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let index = 0; index < TORCHES.length; index += 1) {
      const torch = TORCHES[index];
      const flicker = 0.86 + 0.14 * Math.sin(time * 9 + index * 1.9);
      addScreenGlow(torch.x, torch.y + 8, 104, palette.glow, 0.2 * flicker);
    }
    addScreenGlow(run.player.x, run.player.y - 4, 96, '92, 226, 255', 0.11);
    addScreenGlow(ROOM_CENTER.x, ROOM_CENTER.y, 92, palette.center, 0.12 + Math.sin(time * 2.2) * 0.02);
    if (boss && !boss.dead) {
      addScreenGlow(boss.x, boss.y + 8, 118, boss.phase === 2 ? '255, 67, 101' : '191, 115, 255', boss.phase === 2 ? 0.16 : 0.08);
    }
    ctx.restore();
  }

  function drawAmbientMotes() {
    if (!run) return;
    const time = run.time;
    const palette = THEME_PALETTES[currentRoom().theme] || THEME_PALETTES.boss;
    ctx.save();
    for (const mote of ambientMotes) {
      const drift = Math.sin(time * 0.5 + mote.phase) * mote.drift;
      const rise = (time * mote.speed + mote.phase * 23) % 132;
      const x = Math.round(mote.x + drift);
      const y = Math.round(ROOM_Y + 60 + rise);
      const alpha = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(time * 1.9 + mote.phase));
      ctx.fillStyle = mote.warm ? `rgba(${palette.ember}, ${alpha})` : `rgba(151, 235, 255, ${alpha})`;
      ctx.fillRect(x, y, mote.size, mote.size);
    }

    // A few embers lift off each torch.
    for (let index = 0; index < TORCHES.length; index += 1) {
      const torch = TORCHES[index];
      for (let j = 0; j < 3; j += 1) {
        const progress = (time * 0.42 + j * 0.33 + index * 0.17) % 1;
        const x = Math.round(torch.x + Math.sin(time * 2.1 + j * 5 + index) * (5 + progress * 7));
        const y = Math.round(torch.y - 7 - progress * 34);
        ctx.fillStyle = `rgba(${palette.ember}, ${(1 - progress) * 0.65})`;
        ctx.fillRect(x, y, j === 1 ? 2 : 1, j === 1 ? 2 : 1);
      }
    }
    ctx.restore();
  }

  function drawBossPhaseWarning(bossEnemy) {
    if (!bossEnemy || bossEnemy.warnTime <= 0) return;
    const progress = clamp(1 - bossEnemy.warnTime / 0.9, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(run.time * 34);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 82, 112, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bossEnemy.x, bossEnemy.y + 22, 30 + progress * 18 + pulse * 2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 221, 133, ${0.35 + pulse * 0.3})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(bossEnemy.x, bossEnemy.y + 22, 24 + progress * 12, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * TAU + run.time * 1.2;
      const px = bossEnemy.x + Math.cos(angle) * (40 + progress * 8);
      const py = bossEnemy.y + 22 + Math.sin(angle) * (18 + progress * 4);
      ctx.fillStyle = i % 2 === 0 ? '#ffd66b' : '#ff6b8a';
      ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
    }
    ctx.restore();
  }

  function drawHazards() {
    if (!run || !hazards.length) return;
    const time = run.time;
    for (const hazard of hazards) {
      const progress = clamp(1 - hazard.life / hazard.maxLife, 0, 1);
      const palette =
        hazard.element === 'fire'
          ? { main: '#ff8d3a', light: '#ffe0a8' }
          : hazard.element === 'ice'
            ? { main: '#7fe7ff', light: '#e6fdff' }
            : { main: '#ffe36b', light: '#fffbe0' };
      const x = Math.round(hazard.x);
      const y = Math.round(hazard.y);
      const radius = hazard.radius;
      const urgent = progress > 0.78;
      ctx.save();
      ctx.fillStyle = 'rgba(5, 3, 12, 0.56)';
      ctx.beginPath();
      ctx.arc(x, y, radius + 2, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.14 + progress * 0.16;
      ctx.fillStyle = palette.main;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.16 + progress * 0.2;
      ctx.beginPath();
      ctx.arc(x, y, radius * (0.22 + 0.66 * progress), 0, TAU);
      ctx.fill();

      ctx.globalAlpha = 0.85 + 0.15 * Math.sin(time * 26);
      ctx.strokeStyle = urgent ? palette.light : palette.main;
      ctx.lineWidth = urgent ? 2.4 : 2;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -time * 20;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = palette.light;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, radius * (0.34 + 0.6 * progress), 0, TAU);
      ctx.stroke();

      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * TAU + time * (urgent ? 1.6 : 0.6);
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = i % 2 === 0 ? palette.light : palette.main;
        const size = urgent ? 3 : 2;
        ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, size, size);
      }

      ctx.globalAlpha = 0.9;
      ctx.fillStyle = palette.light;
      if (hazard.element === 'shock') {
        ctx.fillRect(x - 1, y - 11, 2, 5);
        ctx.fillRect(x + 1, y - 7, 2, 6);
        ctx.fillRect(x - 2, y - 2, 2, 6);
        ctx.fillRect(x - 3, y + 4, 2, 6);
        ctx.fillRect(x - 3, y, 4, 2);
      } else {
        drawDiamond(x, y, 4, palette.main);
      }
      ctx.restore();
    }
  }

  function drawSkillNova() {
    if (!run) return;
    const player = run.player;
    if (player.novaTimer <= 0) return;
    const ratio = clamp(player.novaTimer / SKILL.duration, 0, 1);
    const progress = 1 - ratio;
    const eased = 1 - Math.pow(1 - progress, 2.4);
    const radius = 18 + (SKILL.radius - 18) * eased;
    const x = Math.round(player.x);
    const y = Math.round(player.y - 2);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = ratio * 0.26;
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = clamp(ratio * 1.4, 0, 1);
    ctx.strokeStyle = '#e9feff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#8af7ff';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.lineDashOffset = run.time * 30;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 227, 107, 0.6)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * TAU + run.time * 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      ctx.fillStyle = i % 4 === 0 ? '#ffe36b' : '#8af7ff';
      ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
    }
    ctx.restore();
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
        drawText('E 打开结算宝箱', centerX, centerY - 38 + Math.sin(run.time * 4) * 1.5, {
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
    const player = run ? run.player : null;
    const flipX = Boolean(player && player.x > enemy.x);

    if (isBoss) {
      const frameRate = enemy.phase === 2 ? 10 : 7;
      const attacking = enemy.dashTime > 0 || enemy.castTime > 0 || enemy.warnTime > 0;
      const animation = attacking ? 'run' : 'idle';
      const key = characterFrame('big_demon', animation, enemy.anim * frameRate + enemy.seed);
      const bob = Math.sin(enemy.anim * 2.6) * 1.5;
      const footY = enemy.y + 28 + bob;
      const alpha = enemy.warnTime > 0 ? 0.78 + 0.22 * Math.sin(run.time * 26) : 1;

      if (enemy.phase === 2) {
        const pulse = 0.5 + 0.5 * Math.sin(run.time * 5);
        fillPixelEllipse(ctx, enemy.x, enemy.y + 24, 34 + pulse * 4, 12, 'rgba(255, 74, 112, 0.24)');
        fillPixelEllipse(ctx, enemy.x, enemy.y + 23, 24 + pulse * 3, 8, 'rgba(255, 126, 92, 0.28)');
      }

      drawShadow(enemy.x, enemy.y + 26, 25, 7.5, 0.5);
      drawArtAt(key, enemy.x, footY, 2, flipX, alpha);
      if (enemy.flash > 0) {
        drawArtTintAt(key, enemy.x, footY, 2, '#ffffff', Math.min(0.85, enemy.flash * 3.2), flipX);
      }
      if (enemy.warnTime > 0) {
        drawArtTintAt(key, enemy.x, footY, 2, '#ff6b8a', 0.16 + 0.14 * Math.sin(run.time * 26), flipX);
      }
      if (enemy.castTime > 0) {
        drawText('!', enemy.x, enemy.y - 54, { size: 24, weight: '900', align: 'center', color: '#ff9bb0' });
      }
      return;
    }

    const artName = CHARACTER_ART[enemy.type] || 'swampy';
    const isBat = enemy.type === 'bat';
    const isCaster = enemy.type === 'fireImp' || enemy.type === 'iceMage';
    const castColor = enemy.element === 'fire' ? '#ffd08b' : '#b9f4ff';
    if (isCaster && enemy.castTime > 0) {
      const castProgress = clamp(1 - enemy.castTime / enemy.castMax, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.35 * Math.sin(run.time * 24);
      ctx.strokeStyle = castColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(
        Math.round(enemy.x),
        Math.round(enemy.y + 8),
        11 + castProgress * 7,
        5 + castProgress * 3,
        0,
        0,
        TAU
      );
      ctx.stroke();
      ctx.restore();
    }
    const frameRate = isBat ? 9 : 5;
    const key = characterFrame(artName, 'run', enemy.anim * frameRate + enemy.seed);
    const bob = isBat
      ? Math.sin(enemy.anim * 9 + enemy.seed) * 2.2
      : -Math.abs(Math.sin(enemy.anim * 5 + enemy.seed)) * 2.2;
    const artScale = enemy.artScale || 1;
    const footY = enemy.y + (isBat ? 12 : 8) + bob;

    drawShadow(
      enemy.x,
      enemy.y + (isBat ? 10 : 8),
      (isBat ? 5.5 : 7) * artScale,
      (isBat ? 2 : 2.7) * artScale,
      isBat ? 0.32 : 0.42
    );
    drawArtAt(key, enemy.x, footY, artScale, flipX);
    if (isCaster && enemy.castTime > 0) {
      drawArtTintAt(key, enemy.x, footY, artScale, castColor, 0.2 + 0.1 * Math.sin(run.time * 22), flipX);
    }
    if (enemy.flash > 0) {
      drawArtTintAt(key, enemy.x, footY, artScale, '#ffffff', Math.min(0.85, enemy.flash * 4.5), flipX);
    }
    if (isCaster && enemy.castTime > 0) {
      drawText('!', enemy.x, enemy.y - 30 * artScale, { size: 16, weight: '900', align: 'center', color: castColor });
    }

    if (enemy.hp < enemy.maxHp) {
      const width = Math.round(20 * artScale);
      const x = Math.round(enemy.x - width / 2);
      const y = Math.round(enemy.y - (isBat ? 25 : 19) * artScale);
      ctx.save();
      ctx.fillStyle = 'rgba(7, 5, 14, 0.9)';
      ctx.fillRect(x - 2, y - 2, width + 4, 6);
      ctx.fillStyle = '#3a1a44';
      ctx.fillRect(x, y, width, 2);
      ctx.fillStyle = '#ff6b8a';
      ctx.fillRect(x, y, Math.max(1, Math.round(width * clamp(enemy.hp / enemy.maxHp, 0, 1))), 2);
      ctx.restore();
    }

    if (enemy.elite) {
      drawText('精英', enemy.x, enemy.y - 37 * artScale, {
        size: 9,
        weight: '800',
        align: 'center',
        color: '#ffe08a',
      });
    }
  }

  function drawPlayer() {
    const player = run.player;
    const flipX = player.aimX > 0.05;
    const body = playerArtBody(player);
    const key = characterFrame('wizzard_m', body.animation, body.frame);
    const footY = player.y + 10;

    for (const trail of player.trail) {
      drawArtTintAt(
        trail.key || characterFrame('wizzard_m', 'run', 0),
        trail.x,
        trail.y + 10,
        1,
        '#78f6ff',
        (trail.life / 0.16) * 0.34,
        trail.flipX
      );
    }

    drawShadow(player.x, footY - 1, 7, 2.6, 0.48);

    const blinking = player.dashTime <= 0 && player.invuln > 0;
    const alpha = blinking ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(run.time * 45)) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    drawArtAt(key, player.x, footY, 1, flipX);
    if (player.slowTimer > 0) {
      drawArtTintAt(key, player.x, footY, 1, '#8fe9ff', 0.18 + 0.05 * Math.sin(run.time * 10), flipX);
    }
    if (player.flash > 0 && !blinking) {
      drawArtTintAt(key, player.x, footY, 1, '#ffffff', Math.min(0.8, player.flash * 4), flipX);
    }
    ctx.restore();

    if (player.burnTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 3; i += 1) {
        const bob = Math.sin(run.time * 14 + i * 2.1) * 2;
        const fx = Math.round(player.x - 5 + i * 4);
        const fy = Math.round(player.y - 22 - (i === 1 ? 4 : 0) + bob);
        ctx.fillStyle = '#ff6b35';
        ctx.fillRect(fx - 1, fy, 3, 5);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(fx, fy + 1, 1, 3);
      }
      ctx.restore();
    }
    if (player.slowTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      for (let i = 0; i < 4; i += 1) {
        const side = i % 2 === 0 ? -1 : 1;
        const bx = Math.round(player.x + side * (9 + (i > 1 ? 3 : 0)));
        const by = Math.round(player.y - 2 + Math.sin(run.time * 2 + i) * 2);
        ctx.fillStyle = '#b9f4ff';
        ctx.fillRect(bx - 1, by - 2, 2, 2);
        ctx.fillRect(bx, by - 4, 1, 2);
        ctx.fillRect(bx - 2, by, 4, 1);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = 'rgba(138, 247, 255, 0.95)';
    ctx.fillRect(
      Math.round(player.x + player.aimX * 11) - 1,
      Math.round(player.y - 3 + player.aimY * 11) - 1,
      2,
      2
    );
    ctx.restore();
  }

  function drawPlayerSlash() {
    const player = run.player;
    if (!player || player.slashTime <= 0 || !player.slashRange) return;
    const progress = clamp(1 - player.slashTime / player.slashDuration, 0, 1);
    const fade = 1 - progress;
    const half = player.slashArc / 2;
    const radius = player.slashRange * (0.84 + 0.16 * progress);
    const reveal = clamp(0.5 + progress * 2.4, 0, 1);
    const arcStart = player.slashAngle - half;
    const arcEnd = arcStart + player.slashArc * reveal;

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = fade * 0.72;
    ctx.strokeStyle = player.slashColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, radius, arcStart, arcEnd);
    ctx.stroke();

    ctx.globalAlpha = fade * 0.95;
    ctx.strokeStyle = '#fff8dd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, radius - 2, arcStart + 0.05, arcEnd - 0.03);
    ctx.stroke();

    const tipX = Math.round(player.x + Math.cos(arcEnd) * radius);
    const tipY = Math.round(player.y + Math.sin(arcEnd) * radius);
    ctx.fillStyle = '#fff3bd';
    ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
    ctx.fillStyle = player.slashColor;
    ctx.fillRect(tipX - 4, tipY - 1, 2, 2);
    ctx.fillRect(tipX + 2, tipY - 1, 2, 2);
    ctx.restore();
  }

  function drawBullets() {
    for (const bullet of bullets) {
      const isPlayer = bullet.team === 'player';
      const color = bullet.color;
      const x = Math.round(bullet.x);
      const y = Math.round(bullet.y);
      const size = Math.max(3, Math.round(bullet.r * 2));
      const half = Math.floor(size / 2);
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, bullet.r * 2.2, 0, TAU);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(5, 3, 10, 0.92)';
      ctx.fillRect(x - half - 1, y - half - 1, size + 2, size + 2);
      ctx.fillStyle = color;
      ctx.fillRect(x - half, y - half, size, size);
      ctx.fillStyle = isPlayer ? '#fff8dc' : 'rgba(255, 244, 244, 0.9)';
      ctx.fillRect(x - 1, y - 1, 2, 2);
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
    drawTorches();
    drawLighting();
    drawAmbientMotes();

    const room = currentRoom();
    if (room.type === 'rest') drawRestAltar();
    if (run.portalActive) drawPortal();
    if (run.chestSpawned) drawChest();
    drawCoins();
    drawHazards();

    if (boss && !boss.dead) {
      drawBossTelegraph(boss);
      drawBossPhaseWarning(boss);
    }

    const actors = enemies.filter((enemy) => !enemy.dead).map((enemy) => ({
      y: enemy.y,
      draw: () => drawEnemy(enemy),
    }));
    actors.push({ y: run.player.y, draw: drawPlayer });
    actors.sort((a, b) => a.y - b.y);
    for (const actor of actors) actor.draw();

    drawPlayerSlash();
    drawSkillNova();
    drawBullets();
    drawParticles();
    drawDamageNumbers();
  }

  function drawHeart(x, y, full) {
    const key = full ? 'ui_heart_full' : 'ui_heart_empty';
    const image = ART[key];
    if (!image) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, Math.round(x), Math.round(y));
    ctx.restore();
  }

  function drawDiamond(x, y, radius, color) {
    const r = Math.round(radius);
    ctx.save();
    ctx.fillStyle = 'rgba(5, 3, 10, 0.92)';
    for (let dy = -r - 1; dy <= r + 1; dy += 1) {
      const width = (r + 1 - Math.abs(dy)) * 2;
      if (width > 0) ctx.fillRect(Math.round(x - width / 2), Math.round(y + dy), width, 1);
    }
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy += 1) {
      const width = (r - Math.abs(dy)) * 2;
      if (width > 0) ctx.fillRect(Math.round(x - width / 2), Math.round(y + dy), width, 1);
    }
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - Math.max(1, r - 2), 1, 2);
    ctx.restore();
  }

  function drawSkillGlyph(cx, cy, color) {
    ctx.save();
    ctx.fillStyle = 'rgba(138, 247, 255, 0.14)';
    ctx.fillRect(cx - 12, cy - 12, 24, 24);
    ctx.fillStyle = '#e9feff';
    ctx.fillRect(cx - 1, cy - 9, 2, 18);
    ctx.fillRect(cx - 9, cy - 1, 18, 2);
    ctx.fillStyle = color;
    for (let i = 2; i < 8; i += 1) {
      ctx.fillRect(cx - i, cy - i, 2, 2);
      ctx.fillRect(cx + i - 1, cy - i, 2, 2);
      ctx.fillRect(cx - i, cy + i - 1, 2, 2);
      ctx.fillRect(cx + i - 1, cy + i - 1, 2, 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.restore();
  }

  function drawHud() {
    const room = currentRoom();
    if (!room) return;

    ctx.save();
    // Top rail: hard-edged strips, tiny corner studs, no blur.
    ctx.fillStyle = '#07050d';
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.fillStyle = '#0d0918';
    for (let x = 0; x < VIEW_W; x += 16) ctx.fillRect(x, 0, 8, 2);
    ctx.fillStyle = '#241838';
    ctx.fillRect(0, 4, VIEW_W, 24);
    ctx.fillStyle = '#2c1e47';
    ctx.fillRect(0, HUD_H - 4, VIEW_W, 2);
    ctx.fillStyle = '#6c519a';
    ctx.fillRect(0, HUD_H - 2, VIEW_W, 1);
    ctx.fillStyle = '#e8bd63';
    ctx.fillRect(0, HUD_H - 6, 4, 2);
    ctx.fillRect(4, HUD_H - 4, 2, 2);
    ctx.fillRect(VIEW_W - 4, HUD_H - 6, 4, 2);
    ctx.fillRect(VIEW_W - 6, HUD_H - 4, 2, 2);

    const heartX = 12;
    ctx.fillStyle = 'rgba(8, 6, 15, 0.82)';
    ctx.fillRect(heartX - 3, 4, run.maxHp * 16 + 6, 24);
    ctx.fillStyle = '#3a2a5d';
    ctx.fillRect(heartX - 3, 4, run.maxHp * 16 + 6, 1);
    ctx.fillRect(heartX - 3, 27, run.maxHp * 16 + 6, 1);
    for (let i = 0; i < run.maxHp; i += 1) {
      drawHeart(heartX + i * 16, 8, i < run.hp);
    }

    const coinX = heartX + run.maxHp * 16 + 9;
    drawDiamond(coinX + 4, 16, 4, '#ffd66b');
    drawText(String(run.coins), coinX + 12, 16, { size: 12, weight: '700', color: '#ffe19a' });

    drawText(`${run.roomIndex + 1}/${ROOMS.length} · ${room.title}`, 320, 16, {
      size: 11,
      weight: '700',
      align: 'center',
      color: '#f6f0e4',
    });
    drawText(formatTime(run.time), 624, 16, { size: 12, weight: '700', align: 'right', color: '#d9ceef' });

    // Active elemental status, just under the top rail.
    let statusX = 12;
    if (run.player.burnTimer > 0) {
      drawText(`灼烧 ${run.player.burnTimer.toFixed(1)}s`, statusX, 40, {
        size: 9,
        weight: '700',
        color: '#ffb05f',
      });
      statusX += 72;
    }
    if (run.player.slowTimer > 0) {
      drawText(`冰缓 ${run.player.slowTimer.toFixed(1)}s`, statusX, 40, {
        size: 9,
        weight: '700',
        color: '#8be9ff',
      });
    }

    // Bottom strip: banded darkening instead of a soft gradient.
    for (let band = 0; band < 8; band += 1) {
      ctx.fillStyle = `rgba(7, 5, 14, ${0.12 + band * 0.105})`;
      ctx.fillRect(0, 302 + band * 3, VIEW_W, 3);
    }
    ctx.fillStyle = 'rgba(7, 5, 14, 0.93)';
    ctx.fillRect(0, 326, VIEW_W, 34);
    ctx.fillStyle = '#2c1e47';
    ctx.fillRect(0, 326, VIEW_W, 2);
    ctx.fillStyle = '#6c519a';
    ctx.fillRect(0, 328, VIEW_W, 1);
    ctx.fillStyle = '#e8bd63';
    ctx.fillRect(0, 329, 8, 1);
    ctx.fillRect(VIEW_W - 8, 329, 8, 1);

    // Weapon information (bottom-left) with a real pixel icon box.
    const weapon = WEAPONS[run.weapons[run.weaponIndex]];
    const weaponKey = WEAPON_ICONS[weapon.id];
    ctx.fillStyle = '#09060f';
    ctx.fillRect(10, 314, 32, 36);
    ctx.fillStyle = '#1c1430';
    ctx.fillRect(12, 316, 28, 32);
    ctx.fillStyle = '#3f2d61';
    ctx.fillRect(12, 316, 28, 1);
    ctx.fillRect(12, 316, 1, 32);
    ctx.fillStyle = '#0b0715';
    ctx.fillRect(12, 347, 28, 1);
    ctx.fillRect(39, 316, 1, 32);
    if (weaponKey) drawArtAt(weaponKey, 26, 346, 1, false);
    drawText(run.weapons.length > 1 ? '武器 · Q 切换' : '武器', 48, 320, { size: 10, color: '#a99cc0' });
    drawText(weapon.name, 48, 339, { size: 14, weight: '800', color: weapon.color });

    // Active skill slot: E / 星辉新星.
    const skillX = 144;
    const skillY = 314;
    const skillReady = run.player.skillCd <= 0;
    ctx.fillStyle = '#09060f';
    ctx.fillRect(skillX, skillY, 32, 36);
    ctx.fillStyle = '#1c1430';
    ctx.fillRect(skillX + 2, skillY + 2, 28, 32);
    ctx.fillStyle = '#3f2d61';
    ctx.fillRect(skillX + 2, skillY + 2, 28, 1);
    ctx.fillRect(skillX + 2, skillY + 2, 1, 32);
    ctx.fillStyle = '#0b0715';
    ctx.fillRect(skillX + 2, skillY + 33, 28, 1);
    ctx.fillRect(skillX + 29, skillY + 2, 1, 32);
    if (skillReady) {
      ctx.fillStyle = `rgba(138, 247, 255, ${0.1 + 0.06 * Math.sin(run.time * 5)})`;
      ctx.fillRect(skillX + 2, skillY + 2, 28, 32);
    }
    ctx.save();
    if (!skillReady) ctx.globalAlpha = 0.35;
    drawSkillGlyph(skillX + 16, skillY + 17, skillReady ? '#8af7ff' : '#7d6da3');
    ctx.restore();
    drawText('E', skillX + 5, skillY + 7, {
      size: 8,
      weight: '800',
      color: skillReady ? '#ffe19a' : '#9a8bbb',
      shadow: false,
    });
    if (!skillReady) {
      const charge = clamp(1 - run.player.skillCd / skillCooldownWithMeta(), 0, 1);
      ctx.fillStyle = '#241a3a';
      ctx.fillRect(skillX + 4, skillY + 30, 24, 3);
      ctx.fillStyle = '#8af7ff';
      ctx.fillRect(skillX + 4, skillY + 30, Math.max(1, Math.round(24 * charge)), 3);
      drawText(run.player.skillCd.toFixed(1), skillX + 16, skillY + 18, {
        size: 9,
        weight: '800',
        align: 'center',
        color: '#e2d8f4',
      });
    }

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
    const meterY = 346;
    const dashFill = clamp(1 - run.player.dashCd / dashTotal, 0, 1);
    ctx.fillStyle = '#08050f';
    ctx.fillRect(meterX - 2, meterY - 2, meterW + 4, 8);
    for (let segment = 0; segment < 8; segment += 1) {
      const sx = meterX + segment * 9;
      ctx.fillStyle = '#2a1f43';
      ctx.fillRect(sx, meterY, 8, 4);
      if (dashFill > segment / 8) {
        ctx.fillStyle = dashReady ? '#8af7ff' : '#ffd66b';
        ctx.fillRect(sx, meterY, 8, 4);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(sx, meterY, 8, 1);
      }
    }

    // Boss health bar: a chunky pixel frame with notched ends.
    if (boss && !boss.dead) {
      const barW = 236;
      const barX = 320 - barW / 2;
      const label = boss.phase === 2 ? '深渊看守 · 狂暴' : '深渊看守';
      const ratio = clamp(boss.hp / boss.maxHp, 0, 1);
      drawText(label, 320, 320, {
        size: 11,
        weight: '800',
        align: 'center',
        color: boss.phase === 2 ? '#ff8da4' : '#e3c9ff',
      });
      ctx.fillStyle = '#07050d';
      ctx.fillRect(barX - 4, 328, barW + 8, 14);
      ctx.fillStyle = '#0c0816';
      ctx.fillRect(barX - 2, 330, barW + 4, 10);
      ctx.fillStyle = '#3a2a5d';
      ctx.fillRect(barX - 2, 330, barW + 4, 1);
      ctx.fillRect(barX - 2, 339, barW + 4, 1);
      ctx.fillStyle = '#241a3a';
      ctx.fillRect(barX, 333, barW, 5);
      ctx.fillStyle = boss.phase === 2 ? '#ff5c7a' : '#b184ff';
      const filledW = Math.round(barW * ratio);
      ctx.fillRect(barX, 333, filledW, 5);
      ctx.fillStyle = boss.phase === 2 ? '#ffa0b2' : '#e3c9ff';
      ctx.fillRect(barX, 333, filledW, 1);
      ctx.fillStyle = 'rgba(9, 6, 16, 0.56)';
      for (let x = barX + 12; x < barX + barW; x += 24) ctx.fillRect(x, 333, 1, 5);
      ctx.fillStyle = '#ffd66b';
      ctx.fillRect(barX - 4, 330, 2, 2);
      ctx.fillRect(barX + barW + 2, 330, 2, 2);
      ctx.fillRect(barX - 4, 338, 2, 2);
      ctx.fillRect(barX + barW + 2, 338, 2, 2);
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
    ctx.fillStyle = '#06040b';
    ctx.fillRect(146, 50, 348, 48);
    ctx.fillStyle = 'rgba(12, 9, 22, 0.94)';
    ctx.fillRect(150, 54, 340, 40);
    ctx.fillStyle = '#3b2960';
    ctx.fillRect(150, 54, 340, 2);
    ctx.fillRect(150, 54, 2, 40);
    ctx.fillRect(488, 54, 2, 40);
    ctx.fillRect(150, 92, 340, 2);
    ctx.fillStyle = '#e8bd63';
    ctx.fillRect(150, 54, 8, 2);
    ctx.fillRect(482, 54, 8, 2);
    ctx.fillRect(150, 92, 8, 2);
    ctx.fillRect(482, 92, 8, 2);
    ctx.fillRect(176, 73, 5, 2);
    ctx.fillRect(459, 73, 5, 2);
    drawText(banner.title, 320, 68, { size: 14, weight: '800', align: 'center', color: '#ffe19a', shadow: true });
    drawText(banner.sub, 320, 84, { size: 10, weight: '600', align: 'center', color: '#d6c9ef', shadow: true });
    ctx.restore();
  }

  function drawCrosshair() {
    const mx = Math.round(input.mouse.x);
    const my = Math.round(input.mouse.y);
    const dark = 'rgba(4, 3, 10, 0.92)';
    const cyan = '#8af7ff';
    const bars = [
      [mx - 10, my - 1, 5, 2],
      [mx + 5, my - 1, 5, 2],
      [mx - 1, my - 10, 2, 5],
      [mx - 1, my + 5, 2, 5],
    ];
    const corners = [
      [mx - 13, my - 6, 2, 2],
      [mx + 11, my - 6, 2, 2],
      [mx - 13, my + 4, 2, 2],
      [mx + 11, my + 4, 2, 2],
    ];
    ctx.save();
    for (const [x, y, w, h] of [...bars, ...corners]) {
      ctx.fillStyle = dark;
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    }
    ctx.fillStyle = cyan;
    for (const [x, y, w, h] of bars) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#e9feff';
    for (const [x, y, w, h] of corners) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = dark;
    ctx.fillRect(mx - 2, my - 2, 5, 5);
    ctx.fillStyle = '#ffffff';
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
    input.skill = false;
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
      } else if (state === ST.TALENT) {
        event.preventDefault();
        closeTalentScreen();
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
      else if (code === 'KeyE') input.skill = true;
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
    ui.talentTitle.addEventListener('click', () => {
      openTalentScreen();
    });
    ui.talentHp.addEventListener('click', () => buyTalentRank('hp'));
    ui.talentSpeed.addEventListener('click', () => buyTalentRank('speed'));
    ui.talentAttack.addEventListener('click', () => buyTalentRank('attack'));
    ui.talentSkill.addEventListener('click', () => buyTalentRank('skill'));
    ui.talentWealth.addEventListener('click', () => buyTalentRank('wealth'));
    ui.buyPoint.addEventListener('click', buyTalentPoint);
    ui.talentClose.addEventListener('click', closeTalentScreen);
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
      speedMult: speedMultWithMeta(),
      attackSpeedMult: attackSpeedMultWithMeta(),
      coinGainMult: coinGainMultWithMeta(),
      roomCount: ROOMS.length,
      theme: run ? currentRoom().theme : null,
      player: run ? {
        x: Math.round(run.player.x),
        y: Math.round(run.player.y),
        invuln: run.player.invuln,
        dashCd: run.player.dashCd,
        speedBoostTimer: run.player.speedBoostTimer,
        skillCd: run.player.skillCd,
        burnTimer: run.player.burnTimer,
        slowTimer: run.player.slowTimer,
        novaTimer: run.player.novaTimer,
        slashTime: run.player.slashTime,
        slashAngle: run.player.slashAngle,
        slashRange: run.player.slashRange,
        slashArc: run.player.slashArc,
      } : null,
      enemies: enemies.filter((enemy) => !enemy.dead).map((enemy) => ({
        type: enemy.type,
        x: Math.round(enemy.x),
        y: Math.round(enemy.y),
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        r: enemy.r,
        phase: enemy.phase || 1,
        warnTime: enemy.warnTime || 0,
        element: enemy.element || null,
        castTime: enemy.castTime || 0,
        castMax: enemy.castMax || 0,
        shootTimer: enemy.shootTimer || 0,
        stormTimer: enemy.stormTimer || 0,
        elite: Boolean(enemy.elite),
        artScale: enemy.artScale || 1,
      })),
      hazards: hazards.map((hazard) => ({
        x: Math.round(hazard.x),
        y: Math.round(hazard.y),
        radius: hazard.radius,
        life: hazard.life,
        maxLife: hazard.maxLife,
        element: hazard.element,
      })),
      skill: {
        name: SKILL.name,
        cooldown: SKILL.cooldown,
        cooldownEffective: skillCooldownWithMeta(),
        radius: SKILL.radius,
        damage: SKILL.damage,
      },
      bullets: bullets.length,
      playerBullets: bullets.filter((bullet) => bullet.team === 'player').length,
      enemyBullets: bullets.filter((bullet) => bullet.team === 'enemy').length,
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
      chestSpawned: run ? run.chestSpawned : false,
      chestOpened: run ? run.chestOpened : false,
      chestLoot: run ? run.chestLoot : null,
      roomCleared: run ? run.roomCleared : false,
      pendingUpgradeTimer: run ? run.pendingUpgradeTimer : 0,
      upgradeOptions: run ? run.upgradeOptions.map((upgrade) => upgrade.id) : [],
      upgradePool: UPGRADES.map((upgrade) => upgrade.id),
      coins: run ? run.coins : 0,
      coinDrops: coins.filter((coin) => !coin.collected).map((coin) => ({
        x: Math.round(coin.x),
        y: Math.round(coin.y),
        value: coin.value,
      })),
      kills: run ? run.kills : 0,
      time: run ? run.time : 0,
      damageTaken: run ? run.damageTaken : 0,
      leechHits: run ? run.leechHits : 0,
      bestTimeMs: settings.bestTimeMs,
      muted: settings.muted,
      meta: {
        coins: meta.coins,
        points: meta.points,
        hpRanks: meta.hpRanks,
        speedRanks: meta.speedRanks,
        attackRanks: meta.attackRanks,
        skillRanks: meta.skillRanks,
        wealthRanks: meta.wealthRanks,
      },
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
        if (run && run.chestSpawned && !run.chestOpened) openChest();
      },
      addCoins: (amount) => addCoins(amount),
      setMeta: (patch = {}) => {
        if (!patch || typeof patch !== 'object') return;
        if (Number.isFinite(Number(patch.coins))) meta.coins = Math.max(0, Math.floor(Number(patch.coins)));
        if (Number.isFinite(Number(patch.points))) meta.points = Math.max(0, Math.floor(Number(patch.points)));
        for (const def of TALENT_DEFS) {
          if (Number.isFinite(Number(patch[def.key]))) {
            meta[def.key] = clamp(Math.floor(Number(patch[def.key])), 0, TALENT.maxRank);
          }
        }
        if (run) {
          const nextMax = maxHpWithMeta();
          if (run.maxHp !== nextMax) {
            run.maxHp = nextMax;
            run.hp = Math.min(run.maxHp, run.hp);
          }
        }
        saveMeta();
        updateTalentScreen();
        updateMetaLine();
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
      setHp: (amount) => {
        if (run) run.hp = clamp(amount, 1, run.maxHp);
      },
      setInvuln: (seconds) => {
        if (run) run.player.invuln = Math.max(0, seconds);
      },
      spawnEnemy: (type, x = 320, y = 150, elite = false) => {
        if (!run) return false;
        spawnEnemy(type, x, y, elite);
        return true;
      },
      castFirstCaster: (eliteOnly = false, type = '') => {
        if (!run) return null;
        const enemy = enemies.find((candidate) => !candidate.dead
          && (candidate.type === 'fireImp' || candidate.type === 'iceMage')
          && (!eliteOnly || candidate.elite)
          && (!type || candidate.type === type));
        if (!enemy) return null;
        const before = bullets.filter((bullet) => bullet.team === 'enemy').length;
        castEnemySpell(enemy);
        const after = bullets.filter((bullet) => bullet.team === 'enemy').length;
        return { type: enemy.type, elite: Boolean(enemy.elite), created: after - before };
      },
      useSkill: () => tryUseSkill(),
      setSkillCooldown: (seconds) => {
        if (run) run.player.skillCd = Math.max(0, seconds);
      },
      shootPlayer: (element = 'void', speed = 220) => {
        if (!run) return false;
        const angle = Math.atan2(30, 16);
        spawnEnemyBullet(run.player.x - 16, run.player.y - 30, angle, speed, element, { damage: 1 });
        return true;
      },
      spawnHazardAtPlayer: (element = 'shock', delay = 0.85) => {
        if (!run) return false;
        spawnHazard(run.player.x, run.player.y, 26, delay, element);
        return true;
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

  function loadArt() {
    const names = [];
    for (const character of ['wizzard_m', 'big_demon', 'swampy', 'chort', 'imp', 'ice_zombie']) {
      for (const animation of ['idle', 'run']) {
        for (let frame = 0; frame < 4; frame += 1) names.push(`${character}_${animation}_anim_f${frame}`);
      }
    }
    for (let i = 1; i <= 8; i += 1) names.push(`floor_${i}`);

    names.push(
      'wall_mid',
      'wall_top_left',
      'wall_top_mid',
      'wall_top_right',
      'wall_left',
      'wall_right',
      'wall_banner_blue',
      'wall_banner_red',
      'wall_column_top',
      'wall_column_mid',
      'ui_heart_full',
      'ui_heart_empty',
      'ui_heart_half',
      'weapon_red_magic_staff',
      'weapon_green_magic_staff',
      'weapon_baton_with_spikes',
      'weapon_regular_sword',
      'weapon_golden_sword'
    );

    return Promise.all(
      names.map(
        (name) =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.addEventListener(
              'load',
              () => {
                ART[name] = image;
                resolve();
              },
              { once: true }
            );
            image.addEventListener('error', () => reject(new Error(`Failed to load assets/0x72/${name}.png`)), { once: true });
            image.src = `assets/0x72/${name}.png`;
          })
      )
    );
  }

  function loadPixelFont() {
    if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
    return Promise.all([
      document.fonts.load('400 12px "Fusion Pixel 12"', '微光地牢'),
      document.fonts.load('700 12px "Fusion Pixel 12"', '微光地牢'),
      document.fonts.load('800 24px "Fusion Pixel 12"', '微光地牢'),
    ])
      .then(() => document.fonts.ready)
      .catch(() => {});
  }

  function boot() {
    fontReady = Boolean(document.fonts && typeof document.fonts.check === 'function' && document.fonts.check('12px "Fusion Pixel 12"', '微光地牢'));
    sheetReady = true;
    roomBg = buildRoomBackground();
    buildBackdropStars();
    buildAmbientDust();
    fitStage();
    updateMuteLabels();
    updateBestLine();
    ui.start.disabled = false;
    ui.start.textContent = '开始试炼';
    ui.talentTitle.disabled = false;
    prepareTitleScene();
    window.requestAnimationFrame(frame);
  }

  function handleImageError(error) {
    ui.start.textContent = '素材加载失败';
    ui.bestLine.textContent = '无法载入像素素材或字体，请检查 assets 目录是否完整。';
    // eslint-disable-next-line no-console
    console.error('Failed to load visual assets:', error ? error.message : 'unknown error');
  }

  function init() {
    loadSettings();
    loadMeta();
    Sfx.setMuted(settings.muted);
    updateMuteLabels();
    updateBestLine();
    fitStage();
    attachEvents();
    attachDebug();

    const tilePromise = new Promise((resolve, reject) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', () => reject(new Error('Failed to load assets/tilemap_packed.png')), { once: true });
      img.src = 'assets/tilemap_packed.png';
    });

    Promise.all([tilePromise, loadArt(), loadPixelFont()]).then(boot).catch(handleImageError);
  }

  init();
})();
