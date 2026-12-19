import { createTextures } from './src/textures.js';
import { SoundEngine } from './src/audio.js?v=3';
import { createModelBuilders } from './src/models.js?v=3';
import { createWorld } from './src/world.js?v=5';

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const loading = $('loading');
  const toast = $('toast');
  const fadeEl = $('fade');

  if (!window.THREE) {
    loading.innerHTML = '<div class="load-box"><b>Three.js failed to load</b><p>Please check your internet connection.</p></div>';
    return;
  }
  const T = window.THREE;

  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  const isSoftwareGl = (() => {
    try {
      const gl = renderer.getContext();
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch (_) {
      return false;
    }
  })();
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.15));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if ('outputColorSpace' in renderer && T.SRGBColorSpace) {
    renderer.outputColorSpace = T.SRGBColorSpace;
  } else if (T.sRGBEncoding) {
    renderer.outputEncoding = T.sRGBEncoding;
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  document.body.insertBefore(renderer.domElement, loading);

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    say('Restoring graphics context…');
  });

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.15, 760);

  const tex = createTextures(T, renderer);
  if (tex.envMap) scene.environment = tex.envMap;

  const sound = new SoundEngine();
  const models = createModelBuilders(T, tex, isSoftwareGl);
  const world = createWorld(T, scene, tex, models, isSoftwareGl);

  const OUTFITS = [
    { name: 'Classic Cobalt', price: 0, shirt: 0x2563eb, pants: 0x1e293b, cap: 0xef4444 },
    { name: 'Midnight Leather', price: 30, shirt: 0x111827, pants: 0x0f172a, cap: null },
    { name: 'Amber Executive', price: 55, shirt: 0xb45309, pants: 0x1e293b, cap: null },
    { name: 'Emerald Streetwear', price: 25, shirt: 0x10b981, pants: 0x334155, cap: 0xf8fafc },
    { name: 'Crimson Racing Suit', price: 35, shirt: 0xdc2626, pants: 0x111827, cap: 0x111827 },
  ];

  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const RADIO_STATIONS = [
    'Radio Off',
    '101.4 Novaterra Synth',
    '94.8 Apex Beats',
    '88.2 Velvet Lounge',
    '98.6 Coastal Sunset',
    '105.5 Alpine Rock',
    '91.0 News & Talk FM',
  ];

  const DEFAULT_INV = {
    passport: 1,
    permit: 0,
    econTicket: 0,
    vipTicket: 0,
    baton: 1,
    pistol: 0,
    smg: 0,
    deagle: 0,
    m4: 0,
    rpg7: 0,
    homing: 0,
    rockets: 0,
    ammo: 0,
    hammer: 1,
    rod: 1,
    tentKit: 1,
    wood: 2,
    iron: 1,
    rubber: 1,
    plastic: 1,
    fish: 0,
  };

  const DEFAULT_CHATS = {
    maya: [
      { from: 'them', text: 'Hey! Just finished inspecting the new Novaterra Grand Skyscraper — the 40F elevator view is unreal!' },
    ],
    liam: [
      { from: 'them', text: 'Grabbed my camera by the Harbor Marina. Yachts are docked and ready to sail!' },
    ],
    elena: [
      { from: 'them', text: 'Want to try the new Apex Go-Karting Arena later? 3 laps of pure speed!' },
    ],
    noah: [
      { from: 'them', text: 'Virtual Airlines counters are open! Economy and VIP flights go to all 15 cities.' },
    ],
    sophia: [
      { from: 'them', text: 'Remember to keep your Passport ready for inter-city border checks and grab a City Hall permit before building on the islands!' },
    ],
  };

  const defaults = {
    hp: 100,
    energy: 92,
    mood: 88,
    hunger: 90,
    money: 450,
    questStep: 0,
    stars: 0,
    wanted: 0,
    wantedScore: 0,
    evadeProgress: 0,
    charges: [],
    prisonLeft: 0,
    prisonCount: 0,
    inPrison: false,
    cityCrimes: {},
    radioStation: 0,
    liveMapOpen: false,
    liveMapCountry: false,
    routeHome: true,
    zooTicket: false,
    friends: [],
    girlfriendId: null,
    companionId: null,
    timeHours: (() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; })(),
    timeOffsetHours: 0,
    totalHours: 9.25,
    dayIndex: (new Date().getDay() + 6) % 7,
    atHome: true,
    outfitIdx: 0,
    ownedOutfits: [0],
    gender: 'male',
    quality: 'balanced',
    renderDist: 165,
    equippedItem: null,
    inv: { ...DEFAULT_INV },
    builtPlots: [],
    pitchedTents: [],
    chats: JSON.parse(JSON.stringify(DEFAULT_CHATS)),
  };
  let state = { ...defaults, inv: { ...DEFAULT_INV }, chats: JSON.parse(JSON.stringify(DEFAULT_CHATS)) };
  try {
    const saved = JSON.parse(localStorage.getItem('novaterra-save-v14') || localStorage.getItem('novaterra-save-v13') || '{}');
    state = {
      ...defaults,
      ...saved,
      inv: { ...DEFAULT_INV, ...(saved.inv || {}) },
      chats: { ...JSON.parse(JSON.stringify(DEFAULT_CHATS)), ...(saved.chats || {}) },
    };
    if (!Array.isArray(state.ownedOutfits)) state.ownedOutfits = [0];
    if (!Array.isArray(state.builtPlots)) state.builtPlots = [];
    if (!Array.isArray(state.pitchedTents)) state.pitchedTents = [];
    if (!Array.isArray(state.friends)) state.friends = [];
    if (!state.cityCrimes || typeof state.cityCrimes !== 'object') state.cityCrimes = {};
    if (!['smooth', 'balanced', 'ultra'].includes(state.quality)) state.quality = 'balanced';
    state.renderDist = Math.max(120, Math.min(220, Number(state.renderDist) || 165));
    state.prisonCount = Math.max(0, Number(state.prisonCount) || 0);
    state.totalHours = Math.max(0, Number(state.totalHours) || state.timeHours || 9.25);
    state.hp = Math.max(40, Math.min(100, Number(state.hp) || 100));
    state.wanted = 0;
    state.wantedScore = 0;
    state.evadeProgress = 0;
    state.charges = [];
    state.prisonLeft = 0;
    state.inPrison = false;
  } catch (_) {}

  let adaptiveDprCap = 1.5;
  function getTargetPixelRatio(q) {
    const raw = window.devicePixelRatio || 1;
    if (isSoftwareGl) return 1;
    if (q === 'smooth') return 1;
    if (q === 'ultra') return Math.min(raw, 1.5, adaptiveDprCap);
    return Math.min(raw, 1.15, adaptiveDprCap);
  }

  function applyGraphicsQuality(q) {
    const preset = ['smooth', 'balanced', 'ultra'].includes(q) ? q : 'balanced';
    renderer.setPixelRatio(getTargetPixelRatio(preset));
    const useShadows = !isSoftwareGl && preset !== 'smooth';
    renderer.shadowMap.enabled = useShadows;
    renderer.shadowMap.autoUpdate = false;
    if (world.sunLight) {
      world.sunLight.castShadow = useShadows;
      const sz = preset === 'ultra' ? 1536 : 1024;
      if (world.sunLight.shadow.mapSize.width !== sz) {
        world.sunLight.shadow.mapSize.width = sz;
        world.sunLight.shadow.mapSize.height = sz;
        if (world.sunLight.shadow.map) {
          world.sunLight.shadow.map.dispose();
          world.sunLight.shadow.map = null;
        }
      }
      renderer.shadowMap.needsUpdate = useShadows;
    }
  }
  applyGraphicsQuality(state.quality);

  // Sync clock to real-world local time on every load so day/night matches user's real clock
  state.timeOffsetHours = 0;
  function getLiveClockState() {
    const now = new Date();
    const baseHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const rawTotal = baseHour + (Number(state.timeOffsetHours) || 0);
    const wrapped = ((rawTotal % 24) + 24) % 24;
    const dayShift = Math.floor(rawTotal / 24);
    const realDay = (now.getDay() + 6) % 7; // 0 = Monday .. 6 = Sunday
    const dayIdx = ((realDay + dayShift) % 7 + 7) % 7;
    const hh = Math.floor(wrapped);
    const mm = Math.floor((wrapped - hh) * 60);
    const ss = Math.floor(((wrapped - hh) * 60 - mm) * 60);
    return { hour: wrapped, dayIdx, label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` };
  }
  const initClk = getLiveClockState();
  state.timeHours = initClk.hour;
  state.dayIndex = initClk.dayIdx;

  const player = models.createCharacter({
    gender: state.gender,
    shirt: OUTFITS[0].shirt,
    pants: OUTFITS[0].pants,
    hair: 0x3b2820,
    cap: OUTFITS[0].cap,
    backpack: true,
  });
  // Always return automatically to Home Villa porch on rejoin after closing the game!
  player.x = -18;
  player.z = -12.0;
  player.y = 0;
  player.vy = 0;
  player.grounded = true;
  player.heading = 0;
  player.group.position.set(player.x, 0, player.z);
  scene.add(player.group);
  models.applyOutfit(player, OUTFITS[state.outfitIdx] || OUTFITS[0]);
  if (['pistol', 'smg', 'baton', 'deagle', 'm4', 'rpg7', 'homing'].includes(state.equippedItem) && (state.inv[state.equippedItem] || 0) > 0) {
    models.setCharacterWeapon(player, state.equippedItem);
  } else if (['pistol', 'smg', 'deagle', 'm4', 'rpg7', 'homing'].includes(state.equippedItem)) {
    state.equippedItem = null;
  }
  if (world.zoo && world.zoo.gateMesh) {
    world.zoo.gateMesh.visible = !state.zooTicket;
  }

  // Restore Friendships & Companion Link on NPCs
  for (const n of world.npcs) {
    if (state.friends.includes(n.id)) {
      n.isFriend = true;
      n.friendship = Math.max(n.friendship, 60);
    }
    if (state.girlfriendId === n.id) {
      n.isGirlfriend = true;
      n.isFriend = true;
      n.friendship = Math.max(n.friendship, 90);
    }
    if (state.companionId === n.id) {
      n.companionActive = true;
    }
  }

  const clamp100 = (v) => Math.max(0, Math.min(100, v));
  function save() {
    try {
      localStorage.setItem('novaterra-save-v14', JSON.stringify(state));
    } catch (_) {}
  }

  function addGameHours(hours) {
    state.timeOffsetHours = (Number(state.timeOffsetHours) || 0) + hours;
    state.totalHours = (state.totalHours || 0) + Math.abs(hours);
    const clk = getLiveClockState();
    state.timeHours = clk.hour;
    state.dayIndex = clk.dayIdx;
  }

  function getStoryQuestText() {
    switch (state.questStep) {
      case 0: return 'Story: Meet a citizen or check ChatsApp on your Phone (P)';
      case 1: return 'Story: Ride a car, bicycle, ship, or aircraft (E)';
      case 2: return 'Story: Step inside a building (Auto 1st-Person View!)';
      case 3: return `Story: Collect Golden Stars across Novaterra (${Math.min(3, state.stars)}/3)`;
      default: return 'Free Roam: Build island cottages, fly Virtual Airlines, race Karts & explore!';
    }
  }

  const ITEM_META = {
    passport: { name: 'Republic Passport ID', desc: 'Official Novaterra ID for inter-city border checkpoints.', usable: true },
    permit: { name: 'Building Permit', desc: 'City Hall approval to construct houses on Island Plots.', usable: false },
    econTicket: { name: 'VA Economy Ticket', desc: 'Virtual Airlines standard flight pass (use at Counter).', usable: false },
    vipTicket: { name: 'VA VIP First-Class Ticket', desc: 'Virtual Airlines VIP lounge flight pass.', usable: false },
    pistol: { name: '9mm Tactical Pistol', desc: 'Semi-auto sidearm (Press X or Click to fire).', usable: true, isWeapon: true },
    smg: { name: 'Compact Rapid SMG', desc: 'Rapid submachine gun (Press X or Click to fire).', usable: true, isWeapon: true },
    deagle: { name: 'Desert Eagle .50 AE', desc: 'Heavy black-market hand cannon (Press X or Click).', usable: true, isWeapon: true },
    m4: { name: 'M4 Carbine', desc: 'High-powered assault rifle (Press X or Click).', usable: true, isWeapon: true },
    rpg7: { name: 'RPG-7 Launcher', desc: 'Unguided explosive rocket launcher (Press X or Click).', usable: true, isWeapon: true },
    homing: { name: 'Lock-On AA Launcher', desc: 'Homing missile launcher — locks aircraft & helis!', usable: true, isWeapon: true },
    baton: { name: 'Police Baton', desc: 'Close-range baton for self-defense (Press X or Click).', usable: true, isWeapon: true },
    ammo: { name: 'Ammo Cartridges', desc: 'Rounds for Pistol, SMG, Deagle & M4.', usable: false },
    rockets: { name: 'Heavy Rockets', desc: 'Warheads for RPG-7 & Lock-On AA Launcher.', usable: false },
    hammer: { name: 'Carpenter Hammer', desc: 'Construction tool for building cottages on island plots.', usable: true },
    rod: { name: 'Fishing Rod', desc: 'Cast near harbor piers, islands, or yacht deck to catch fish.', usable: true },
    tentKit: { name: 'Camping Tent Kit', desc: 'Pitch a survival camping tent outdoors or on islands.', usable: true },
    wood: { name: 'Wood Logs', desc: 'Harvested timber for building (Need 2 for cottage).', usable: false },
    iron: { name: 'Iron Ore', desc: 'Sturdy metal ore for construction (Need 1 for cottage).', usable: false },
    rubber: { name: 'Rubber Tires', desc: 'Insulation & roofing seal (Need 1 for cottage).', usable: false },
    plastic: { name: 'Recycled Plastic', desc: 'Composite siding panels (Need 1 for cottage).', usable: false },
    fish: { name: 'Fresh Fish', desc: 'Eat to restore Hunger +40 & Energy +15.', usable: true },
  };

  function isWeaponEquipped() {
    return ['pistol', 'smg', 'baton', 'deagle', 'm4', 'rpg7', 'homing'].includes(state.equippedItem) && (state.inv[state.equippedItem] || 0) > 0;
  }

  function updateHud() {
    $('hp-v').textContent = Math.round(state.hp);
    $('hp-bar').style.width = `${state.hp}%`;
    ['energy', 'mood', 'hunger'].forEach((k) => {
      $(`${k}-v`).textContent = Math.round(state[k]);
      $(k).style.width = `${state[k]}%`;
    });
    $('money').textContent = Math.round(state.money);
    $('weekday').textContent = WEEKDAYS[state.dayIndex] || 'Monday';
    $('active-quest-line').textContent = getStoryQuestText();
    const eqMeta = state.equippedItem ? ITEM_META[state.equippedItem] : null;
    const ammoTxt = ['pistol', 'smg', 'deagle', 'm4'].includes(state.equippedItem)
      ? ` (${state.inv.ammo || 0} ammo)`
      : (['rpg7', 'homing'].includes(state.equippedItem) ? ` (${state.inv.rockets || 0} rockets)` : '');
    $('equipped-chip').textContent = eqMeta ? `Tool: ${eqMeta.name}${ammoTxt}` : 'Tool: None';
    $('btn-fire').classList.toggle('hidden', !isWeaponEquipped());
    if ($('btn-punch')) $('btn-punch').classList.toggle('hidden', isWeaponEquipped());

    // Wanted HUD — Always show crisp 5-star badge prominently during dispatch & active chase!
    const wHud = $('wanted-hud');
    if (state.wanted > 0) {
      wHud.classList.remove('hidden');
      const blinkStar = (Math.floor(Date.now() * 0.004) % 2) === 0;
      const filled = '★'.repeat(Math.min(5, Math.max(1, state.wanted)));
      const empty = '☆'.repeat(Math.max(0, 5 - state.wanted));
      $('wanted-stars').textContent = filled + empty;
      $('wanted-stars').style.opacity = blinkStar ? '1' : '0.78';
      const isBusting = bustTimer > 0.25 && arrestGraceTimer <= 0;
      wHud.classList.toggle('busting', isBusting);
      if (isBusting) {
        const limit = activeCar ? 4.5 : 3.2;
        const left = Math.max(0.1, limit - bustTimer);
        $('wanted-evade-txt').textContent = `BUSTED IN ${left.toFixed(1)}s! ESCAPE!`;
        $('wanted-evade-bar').style.width = `${Math.min(100, Math.round((bustTimer / limit) * 100))}%`;
        $('wanted-evade-bar').style.background = '#facc15';
      } else if (dispatchTimer > 0) {
        $('wanted-evade-txt').textContent = `POLICE ALERTED (${Math.ceil(dispatchTimer)}s)`;
        $('wanted-evade-bar').style.width = '15%';
        $('wanted-evade-bar').style.background = '#fb923c';
      } else if (world.noltTaxi.phase === 'driving') {
        $('wanted-evade-txt').textContent = 'HIDDEN IN NOLT TAXI · LOSING POLICE…';
        $('wanted-evade-bar').style.width = `${Math.round(state.evadeProgress)}%`;
        $('wanted-evade-bar').style.background = '#38bdf8';
      } else if (policeStealthFromTaxi || policeSearchActive) {
        $('wanted-evade-txt').textContent = 'SEARCHING OLD CAR…';
        $('wanted-evade-bar').style.width = `${Math.round(state.evadeProgress)}%`;
        $('wanted-evade-bar').style.background = '#38bdf8';
      } else {
        $('wanted-evade-txt').textContent = state.wanted >= 5
          ? 'TANK & HELI PURSUIT!'
          : state.evadeProgress > 5 ? 'LOSING POLICE…' : 'POLICE PURSUIT';
        $('wanted-evade-bar').style.width = `${Math.round(state.evadeProgress)}%`;
        $('wanted-evade-bar').style.background = '#38bdf8';
      }
    } else {
      wHud.classList.add('hidden');
      wHud.classList.remove('busting');
    }

    // Companion HUD
    const comp = state.companionId ? world.npcs.find((n) => n.id === state.companionId) : null;
    if (comp && comp.companionActive) {
      $('companion-hud').classList.remove('hidden');
      $('companion-label').textContent = `${comp.isGirlfriend ? 'Girlfriend' : 'Friend'}: Hanging out with ${comp.name}`;
    } else {
      $('companion-hud').classList.add('hidden');
    }

    // Prison Countdown HUD
    const pHud = $('prison-hud');
    if (state.inPrison && state.prisonLeft > 0) {
      pHud.classList.remove('hidden');
      $('prison-timer').textContent = `Prison Sentence: ${Math.ceil(state.prisonLeft)}s`;
    } else {
      pHud.classList.add('hidden');
    }

    // Nolt HUD
    const nHud = $('nolt-hud');
    if (world.noltTaxi.active) {
      nHud.classList.remove('hidden');
      nHud.textContent = world.noltTaxi.phase === 'driving'
        ? `Nolt Ride → ${world.noltTaxi.destName}`
        : `Nolt Taxi En Route (${Math.round(Math.hypot(world.noltTaxi.x - player.x, world.noltTaxi.z - player.z))}m)`;
    } else {
      nHud.classList.add('hidden');
    }

    // Radio HUD
    const stName = RADIO_STATIONS[state.radioStation] || 'Radio Off';
    $('car-radio-name').textContent = stName;
    $('radio-now-playing').textContent = stName;
    if ($('btn-radio-off')) $('btn-radio-off').classList.toggle('is-off', state.radioStation === 0);
    document.querySelectorAll('[data-radio]').forEach((b) => {
      b.classList.toggle('active', Number(b.getAttribute('data-radio')) === state.radioStation);
    });
  }

  let _lastHudUpdateMs = 0;
  function updateHudThrottled() {
    const now = performance.now();
    if (now - _lastHudUpdateMs >= 160) {
      _lastHudUpdateMs = now;
      updateHud();
    }
  }
  const _walkColliders = [];
  let _lastClockLabel = '';
  let _lastPeriodLabel = '';
  let _lastDayLabel = '';

  function say(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(say._timer);
    say._timer = setTimeout(() => toast.classList.remove('show'), 3400);
  }

  // Country-wide ground elevation including Harbor Bridge, Marina Pier, 5 Islands, 40F Skydeck & Flat Building Rooftops
  function surfaceHeightAt(x, z, includeSkydeck = false) {
    if (includeSkydeck) {
      if (activeDeckBounds && x >= activeDeckBounds.minX - 0.8 && x <= activeDeckBounds.maxX + 0.8 && z >= activeDeckBounds.minZ - 0.8 && z <= activeDeckBounds.maxZ + 0.8) {
        return activeDeckY;
      }
      if (x >= -61 && x <= -42 && z >= -60 && z <= -44) return world.elevatorSystem.topY + 0.14;
      if (world.getRoofHeightAt) {
        const ry = world.getRoofHeightAt(x, z);
        if (ry !== null) return ry;
      }
    }
    if (x > 98 && x < 186 && Math.abs(z) < 5.9) return 0.92; // Harbor Bridge
    if (x >= 94 && x <= 122 && z >= 28 && z <= 42) return 0.68; // Harbor Marina Pier
    if (x >= 170 && x <= 300 && Math.abs(z) <= 65) return 0.86; // Emerald Port Island
    if (Math.abs(x - 460) <= 67 && Math.abs(z - 240) <= 67) return 0.82; // Sunvale Island
    if (x >= 377 && x <= 399 && Math.abs(z - 240) <= 4.2) return 0.68; // Sunvale Pier
    if (Math.abs(x - 520) <= 67 && Math.abs(z + 10) <= 67) return 0.82; // Sapphire Island
    if (x >= 437 && x <= 459 && Math.abs(z + 10) <= 4.2) return 0.68; // Sapphire Pier
    for (const isl of world.extraIslands) {
      if (Math.abs(x - isl.cx) <= isl.half && Math.abs(z - isl.cz) <= isl.half) return 0.82;
      const dockX = isl.cx - isl.half - 8;
      if (Math.abs(x - dockX) <= 11.5 && Math.abs(z - isl.cz) <= 4.2) return 0.68;
    }
    return world.getTerrainHeight(x, z);
  }

  function isWalkableLand(x, z) {
    if (!world.isWaterAt(x, z)) return true;
    return surfaceHeightAt(x, z, player.y > 20) > 0.3;
  }

  function findNearbyLand(x, z) {
    const dirs = [
      [0, 0], [3, 0], [-3, 0], [0, 3], [0, -3],
      [6, 0], [-6, 0], [0, 6], [0, -6],
      [8, 8], [-8, 8], [8, -8], [-8, -8],
    ];
    for (const [ox, oz] of dirs) {
      const tx = x + ox;
      const tz = z + oz;
      if (isWalkableLand(tx, tz)) return { x: tx, z: tz, y: surfaceHeightAt(tx, tz) };
    }
    return null;
  }

  // Exact 3D rotated bounding-box ground clearance (prevents ANY flipped/rolling car from sinking underground!)
  const _flipEuler = new T.Euler(0, 0, 0, 'YXZ');
  const _flipQuat = new T.Quaternion();
  const _flipMat = new T.Matrix4();
  function getCarBoxHeight(car) {
    if (car._boxMaxY) return car._boxMaxY;
    const v = car.variant;
    const h = v === 'monster' ? 3.25 : v === 'bus' ? 3.15 : (v === 'truck_fuel' || v === 'truck_log') ? 3.1
      : v === 'g6x6' ? 2.38 : (v === 'suv' || v === 'jeep') ? 2.05
      : (v === 'f1' || v === 'lamborghini' || v === 'koenigsegg' || v === 'mclaren') ? 1.24
      : v === 'kart' ? 0.95 : 1.56;
    car._boxMaxY = h;
    return h;
  }
  function getCarFlipClearance(car, pitch, yaw, roll) {
    _flipEuler.set(pitch, yaw, roll, 'YXZ');
    _flipQuat.setFromEuler(_flipEuler);
    _flipMat.makeRotationFromQuaternion(_flipQuat);
    const el = _flipMat.elements; // column-major: row 1 (world Y) = el[1], el[5], el[9]
    const ux = el[1], uy = el[5], uz = el[9];
    const hW = car.halfW || 1.05;
    const hL = car.halfL || 2.2;
    const boxH = getCarBoxHeight(car);
    const lowestLocalY = (ux >= 0 ? -hW : hW) * ux + (uy >= 0 ? 0 : boxH) * uy + (uz >= 0 ? -hL : hL) * uz;
    return { lowestLocalY, ux, uy, uz, boxH };
  }
  function resetCarFlipState(car) {
    car.flippedTimer = 0;
    car.flipMode = null;
    car.airPitch = 0;
    car.airRoll = 0;
    car.airYawSpin = 0;
    car.airAngVelX = 0;
    car.airAngVelZ = 0;
    car.airAngVelY = 0;
    car.bounceCount = 0;
    car.group.rotation.x = 0;
    car.group.rotation.z = 0;
  }
  function spawnLandingImpactFX(x, groundY, z, intensity) {
    const count = Math.min(24, Math.max(10, Math.round(intensity * 1.4)));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.6 + Math.random() * (4.2 + intensity * 0.35);
      const col = i % 4 === 0 ? 0xfbbf24 : (i % 3 === 0 ? 0x4d7c3f : 0x7c5c3e);
      world.spawnParticle(
        x + Math.cos(ang) * 1.4,
        groundY + 0.18,
        z + Math.sin(ang) * 1.4,
        Math.cos(ang) * spd,
        1.6 + Math.random() * (2.2 + intensity * 0.18),
        Math.sin(ang) * spd,
        col,
        0.48 + Math.random() * 0.32,
        0.34 + Math.random() * 0.30
      );
    }
  }

  // Runtime Mode State
  let activeCar = null;
  let activeBike = null;
  let activeShip = null;
  let activePlane = null;
  let activeHeli = null;
  let activeInterior = null;
  let entryAnim = null;
  let dispatchTimer = 0;
  let bustTimer = 0;
  let arrestGraceTimer = 0;
  let policeNotifyCd = 0;
  let policeBumpCrimeCd = 0;
  let airWarningTimer = 0;
  let airChaseActive = false;
  let lastPlayerCar = null;
  let policeSearchActive = false;
  let policeStealthFromTaxi = false;
  let lastKnownX = 0;
  let lastKnownZ = 0;
  let taxiDropoffSafeCd = 0;
  let lastCrimeCityId = 'capital';
  let activeCityId = 'capital';
  let nightLightsPrompted = false;
  let civHitCounter = 0;
  let civHitResetTimer = 0;
  let elevatorRide = null; // { dir: 1 | -1 }
  let activeElevator = null;
  let activeDeckBounds = null;
  let activeDeckY = 0;
  let punchTimer = 0;
  let punchSide = 1;
  let punchCooldown = 0;
  let sittingState = null;
  let sleepAnimTimer = 0;
  let skydiving = false;
  let near = null;
  let inDriveThru = false;
  let nearFuelStation = null;
  let nearRepairGarage = null;
  let nearRaceGrid = false;
  let nearKartGrid = false;
  let activeNpc = null;
  let activeWaypoint = null;
  let activeChatId = 'maya';

  let mapZoomMode = 'local'; // 'local' | 'country'
  let camMode = 0;
  let camYaw = 0.0;
  let camPitch = 0.25;
  let camPos = new T.Vector3(-12, 6, 20);
  let camLook = new T.Vector3(player.x, 1.3, player.z);
  let needsTimer = 0;
  let cullTimer = 0;
  let driftRewardTimer = 0;
  let skidTimer = 0;
  let sitRewardCd = 0;
  let zenMode = false;

  // 60-Second Mission Leave Auto-End Timers
  const LEAVE_LIMIT = 60;
  let taxiLeaveTimer = 0;
  let raceLeaveTimer = 0;
  let kartLeaveTimer = 0;
  let matchLeaveTimer = 0;

  // === TAXI PASSENGER & SPECIAL SIDE MISSIONS (COURIER / MOUNTAIN CLIMB / SEA RESCUE) ===
  let taxiMission = null;
  const taxiStatusEl = $('taxi-status');
  const missionHudEl = $('mission-hud');
  let activeSideMission = null;

  const questBeaconGroup = new T.Group();
  const qbRing = new T.Mesh(
    new T.RingGeometry(2.0, 2.75, 24),
    new T.MeshBasicMaterial({ color: 0x38bdf8, side: T.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
  );
  qbRing.rotation.x = -Math.PI / 2;
  qbRing.position.y = 0.14;
  questBeaconGroup.add(qbRing);
  const qbPillar = new T.Mesh(
    new T.CylinderGeometry(0.5, 0.5, 9, 12, 1, true),
    new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false })
  );
  qbPillar.position.y = 4.6;
  questBeaconGroup.add(qbPillar);
  const qbOrb = new T.Mesh(
    new T.OctahedronGeometry(0.68, 0),
    new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 })
  );
  qbOrb.position.y = 3.6;
  questBeaconGroup.add(qbOrb);
  questBeaconGroup.visible = false;
  scene.add(questBeaconGroup);

  const carHeadSpot = !isSoftwareGl ? new T.SpotLight(0xfff4d6, 0, 48, 0.56, 0.62, 1.35) : null;
  const carHeadTarget = !isSoftwareGl ? new T.Object3D() : null;
  if (carHeadSpot && carHeadTarget) {
    scene.add(carHeadSpot);
    scene.add(carHeadTarget);
    carHeadSpot.target = carHeadTarget;
  }

  function showSideBeacon(x, z, colorHex = 0x38bdf8) {
    const y = surfaceHeightAt(x, z);
    qbRing.material.color.setHex(colorHex);
    qbPillar.material.color.setHex(colorHex);
    qbOrb.material.color.setHex(colorHex);
    qbOrb.material.emissive.setHex(colorHex);
    questBeaconGroup.position.set(x, y, z);
    questBeaconGroup.visible = true;
  }

  function hideSideBeacon() {
    questBeaconGroup.visible = false;
    activeSideMission = null;
    missionHudEl.classList.add('hidden');
  }

  function startCourierMission() {
    const stops = world.taxiStops;
    const p = stops[Math.floor(Math.random() * stops.length)];
    let d = stops[Math.floor(Math.random() * stops.length)];
    if (d === p) d = stops[(stops.indexOf(p) + 4) % stops.length];
    activeSideMission = {
      type: 'courier',
      stage: 'pickup',
      pickup: p,
      dropoff: d,
      reward: 140,
      timeLeft: 130,
    };
    showSideBeacon(p.x, p.z, 0x38bdf8);
    activeWaypoint = { label: `Courier: ${p.name}`, x: p.x, z: p.z, color: '#38bdf8' };
    missionHudEl.classList.remove('hidden');
    missionHudEl.textContent = `Courier: Collect parcel at ${p.name} (130s)`;
    say(`Express Courier Started! Pick up priority parcel at ${p.name} (+$${activeSideMission.reward})`);
  }

  function startMountainMission() {
    const goal = { name: 'Timberpeak Alpine Lodge', x: 0, z: -195 };
    activeSideMission = {
      type: 'mountain',
      stage: 'climb',
      dropoff: goal,
      reward: 160,
      timeLeft: 150,
    };
    showSideBeacon(goal.x, goal.z, 0x22c55e);
    activeWaypoint = { label: goal.name, x: goal.x, z: goal.z, color: '#22c55e' };
    missionHudEl.classList.remove('hidden');
    missionHudEl.textContent = `Alpine Climb: Reach Timberpeak Summit (+$160)`;
    say('Timberpeak Alpine Challenge! Drive uphill via the mountain highway to the 18m Summit Lodge!');
  }

  function startRescueMission() {
    const goal = { name: 'Stranded Boater (Bay)', x: 162, z: 78 };
    activeSideMission = {
      type: 'rescue',
      stage: 'sail',
      dropoff: goal,
      reward: 190,
      timeLeft: 140,
    };
    showSideBeacon(goal.x, goal.z, 0xf97316);
    activeWaypoint = { label: goal.name, x: goal.x, z: goal.z, color: '#f97316' };
    missionHudEl.classList.remove('hidden');
    missionHudEl.textContent = `Sea Rescue: Sail Boat to Bay Coordinates (+$190)`;
    say('Coastal Sea Rescue! Board a Yacht at Harbor Marina (E) and reach the flare beacon!');
  }

  function startTaxiFare() {
    const stops = world.taxiStops;
    const pIdx = Math.floor(Math.random() * stops.length);
    let dIdx = Math.floor(Math.random() * stops.length);
    if (dIdx === pIdx) dIdx = (pIdx + 3) % stops.length;
    const pickup = stops[pIdx];
    const dropoff = stops[dIdx];
    const dist = Math.hypot(dropoff.x - pickup.x, dropoff.z - pickup.z);
    const fare = Math.round(60 + dist * 0.58);

    taxiMission = { stage: 'pickup', pickup, dropoff, fare };
    taxiLeaveTimer = 0;
    world.taxiPickupBeacon.group.position.set(pickup.x, surfaceHeightAt(pickup.x, pickup.z), pickup.z);
    world.taxiPickupBeacon.group.visible = true;
    world.taxiDropoffBeacon.group.visible = false;
    world.taxiPassengerNpc.group.position.set(pickup.x + 1.1, surfaceHeightAt(pickup.x + 1.1, pickup.z), pickup.z);
    world.taxiPassengerNpc.group.visible = true;

    taxiStatusEl.classList.remove('hidden');
    taxiStatusEl.textContent = `Metro Cab: Pick up at ${pickup.name}`;
    say(`New Fare: Pick up passenger at ${pickup.name} (+$${fare})`);
  }

  function clearTaxiFare() {
    taxiMission = null;
    taxiLeaveTimer = 0;
    world.taxiPickupBeacon.group.visible = false;
    world.taxiDropoffBeacon.group.visible = false;
    world.taxiPassengerNpc.group.visible = false;
    taxiStatusEl.classList.add('hidden');
  }

  // === NURBURG APEX RING RACE STATE ===
  const raceHudEl = $('race-hud');
  const raceState = {
    active: false,
    lap: 1,
    totalLaps: 2,
    sector: 0,
    timer: 0,
    lastProgress: 0.005,
  };

  function getCurveInfo(x, z) {
    let bestT = 0;
    let bestD2 = Infinity;
    const steps = 180;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const p = world.raceCurve.getPointAt(t);
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestT = t;
      }
    }
    const stepSpan = 1 / steps;
    for (let s = -5; s <= 5; s++) {
      const t = ((bestT + (s / 5) * stepSpan) % 1 + 1) % 1;
      const p = world.raceCurve.getPointAt(t);
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestT = t;
      }
    }
    return { t: bestT, dist: Math.sqrt(bestD2) };
  }

  function getUnwrappedRaceScore(lap, sector, tNow) {
    const adjustedT = (sector === 0 && tNow > 0.82) ? (tNow - 1) : tNow;
    return lap + adjustedT;
  }

  function startNurburgRace() {
    if (!activeCar) {
      if (activeBike) { activeBike.occupied = false; activeBike = null; }
      if (activeShip) { activeShip.occupied = false; activeShip = null; sound.updateBoat(false, 0); }
      if (activePlane) { activePlane.occupied = false; activePlane = null; sound.updateFlight(false, 0, false); }
      const raceCar = world.cars.find((c) => c.variant === 'f1') || world.cars[0];
      activeCar = raceCar;
      raceCar.occupied = true;
      player.group.visible = false;
      $('drive-hud').classList.remove('hidden');
      $('car-btns').classList.remove('hidden');
      $('foot-btns').classList.add('hidden');
      $('plane-btns').classList.add('hidden');
      $('bike-btns').classList.add('hidden');
      $('ship-btns').classList.add('hidden');
      $('alt-row').classList.add('hidden');
      $('speed-unit').textContent = 'KM/H';
    }
    models.repairCar(activeCar);
    activeCar.wrecked = false;
    const sp = world.raceStartPos;
    activeCar.x = sp.x;
    activeCar.z = sp.z;
    activeCar.y = surfaceHeightAt(sp.x, sp.z);
    activeCar.speed = 0;
    activeCar.fuel = Math.max(activeCar.fuel, 85);
    activeCar.health = activeCar.maxHealth || 100;
    activeCar.heading = world.startHeading;

    world.raceRivals.forEach((rv, i) => {
      rv.t = 0.012 - i * 0.0025;
      rv.lap = 1;
    });

    raceState.active = true;
    raceState.lap = 1;
    raceState.sector = 0;
    raceState.timer = 0;
    raceState.lastProgress = 0.004;
    raceLeaveTimer = 0;
    raceHudEl.classList.remove('hidden');
    sound.playRaceBeep(true);
    say('Nurburg Apex Ring GP Started! Complete 2 full laps!');
  }

  // === APEX GO-KARTING ARENA 3-LAP RACE STATE ===
  const kartHudEl = $('kart-hud');
  const kartState = {
    active: false,
    lap: 1,
    totalLaps: 3,
    sector: 0,
    timer: 0,
    lastProgress: 0.01,
  };

  function getKartCurveInfo(x, z) {
    let bestT = 0;
    let bestD2 = Infinity;
    const steps = 96;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const p = world.kartCurve.getPointAt(t);
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestT = t;
      }
    }
    return { t: bestT, dist: Math.sqrt(bestD2) };
  }

  function startKartRace() {
    if (!activeCar || activeCar.variant !== 'kart') {
      if (activeCar) { activeCar.occupied = false; activeCar = null; }
      const kart = world.cars.find((c) => c.variant === 'kart') || world.cars[0];
      activeCar = kart;
      kart.occupied = true;
      player.group.visible = false;
      $('drive-hud').classList.remove('hidden');
      $('car-btns').classList.remove('hidden');
      $('foot-btns').classList.add('hidden');
      $('plane-btns').classList.add('hidden');
      $('bike-btns').classList.add('hidden');
      $('ship-btns').classList.add('hidden');
      $('alt-row').classList.add('hidden');
      $('speed-unit').textContent = 'KM/H';
    }
    models.repairCar(activeCar);
    activeCar.wrecked = false;
    activeCar.x = -118;
    activeCar.z = 126;
    activeCar.y = surfaceHeightAt(-118, 126);
    activeCar.speed = 0;
    activeCar.fuel = 100;
    activeCar.health = activeCar.maxHealth || 100;
    activeCar.heading = -Math.PI / 2;

    world.kartRivals.forEach((kr, i) => {
      kr.t = 0.032 - i * 0.008;
      kr.lap = 1;
    });

    kartState.active = true;
    kartState.lap = 1;
    kartState.sector = 0;
    kartState.timer = 0;
    kartState.lastProgress = 0.01;
    kartLeaveTimer = 0;
    kartHudEl.classList.remove('hidden');
    sound.playRaceBeep(true);
    say('Apex Go-Karting 3-Lap Race Started!');
  }

  // === APEX ARENA 5v5 FOOTBALL MATCH STATE ===
  const matchHudEl = $('match-hud');
  const matchState = {
    active: false,
    joined: false,
    blue: 0,
    red: 0,
  };

  function updateMatchHudText(countdownSec = null) {
    if (countdownSec !== null) {
      matchHudEl.textContent = `Left Pitch · Auto-ending in ${countdownSec}s (Blue ${matchState.blue} - ${matchState.red} Red)`;
    } else {
      matchHudEl.textContent = `Apex Arena 5v5 · Blue ${matchState.blue} - ${matchState.red} Red (First to 3)`;
    }
  }

  function kickFootball() {
    if (activeCar || activePlane || activeInterior || sittingState) return;
    const ball = world.stadium.ball;
    const dist = Math.hypot(ball.position.x - player.x, ball.position.z - player.z);
    if (dist < 2.9) {
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      ball.position.x += fx * 0.4;
      ball.position.z += fz * 0.4;
      world.stadium.ball.userData.kickImpulse = { vx: fx * 19, vz: fz * 19 };
      sound.playKick();
    }
  }

  // === PHONE CHATSAAP, PASSPORT, INVENTORY, CITY HALL & VIRTUAL AIRLINES MODALS ===
  const CONTACTS = [
    { id: 'maya', name: 'Maya', role: 'Architect' },
    { id: 'liam', name: 'Liam', role: 'Photographer' },
    { id: 'elena', name: 'Elena', role: 'Musician' },
    { id: 'noah', name: 'Noah', role: 'Pilot' },
    { id: 'sophia', name: 'Sophia', role: 'Tech Lead' },
  ];

  function renderChatsApp() {
    const cList = $('chat-contacts');
    const thread = $('chat-messages');
    if (!cList || !thread) return;
    cList.innerHTML = '';
    for (const ct of CONTACTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chat-contact-btn${ct.id === activeChatId ? ' active' : ''}`;
      btn.innerHTML = `<b>${ct.name}</b><small>${ct.role}</small>`;
      btn.onclick = () => { activeChatId = ct.id; renderChatsApp(); };
      cList.appendChild(btn);
    }
    const peer = CONTACTS.find((c) => c.id === activeChatId) || CONTACTS[0];
    $('chat-peer-name').textContent = peer.name;
    $('chat-peer-status').textContent = `Online · ${peer.role}`;
    thread.innerHTML = '';
    const msgs = state.chats[activeChatId] || [];
    for (const m of msgs) {
      const div = document.createElement('div');
      div.className = `chat-bubble ${m.from === 'me' ? 'me' : 'them'}`;
      div.textContent = m.text;
      thread.appendChild(div);
    }
    thread.scrollTop = thread.scrollHeight;
  }

  function generateChatReply(peerId, userText) {
    const lower = userText.toLowerCase();
    if (lower.includes('kart')) return 'Apex Karting Arena is right by Sports Highway! Grab the #1 Turbo Kart and let us race 3 laps!';
    if (lower.includes('island') || lower.includes('ship') || lower.includes('boat') || lower.includes('sail')) {
      return 'Head to Harbor Marina Pier east of downtown — board a Yacht and sail to Palm Breeze, Timber Isle, or Coral Atoll!';
    }
    if (lower.includes('where')) return `I am hanging out near ${world.getDistrictName(player.x, player.z)}! Meet me soon.`;
    if (lower.includes('permit') || lower.includes('house') || lower.includes('build')) {
      return 'Visit Novaterra City Hall to pick up a Building Permit, then gather Wood, Iron, Rubber & Plastic to build an Island Cottage!';
    }
    if (lower.includes('fly') || lower.includes('plane') || lower.includes('ticket')) {
      return 'Virtual Airlines counters sell Economy ($45) & VIP ($110) tickets to all 15 cities!';
    }
    const map = {
      maya: 'Sounds awesome! Remember buildings automatically switch to 1st-person view inside.',
      liam: 'Count me in! Have you tried catching Fresh Fish off the Marina Pier yet?',
      elena: 'Nice! Ping me after you hit the 40F Skydeck on the Grand Skyscraper.',
      noah: 'Clear skies across all 15 cities today — fly safe!',
      sophia: 'Keep your Republic Passport handy at city borders for instant barrier clearance.',
    };
    return map[peerId] || 'See you around Novaterra!';
  }

  function sendChatMessage(text) {
    const clean = (text || '').trim();
    if (!clean) return;
    if (!state.chats[activeChatId]) state.chats[activeChatId] = [];
    state.chats[activeChatId].push({ from: 'me', text: clean });
    state.chats[activeChatId].push({ from: 'them', text: generateChatReply(activeChatId, clean) });
    if (state.chats[activeChatId].length > 24) {
      state.chats[activeChatId] = state.chats[activeChatId].slice(-24);
    }
    state.mood = clamp100(state.mood + 6);
    if (state.questStep === 0) {
      state.questStep = 1;
      state.money += 40;
      say('First social message sent (+$40)! Try driving, cycling, or sailing next.');
    }
    sound.playBeep(true);
    updateHud();
    save();
    renderChatsApp();
  }

  function syncPassportUI() {
    $('pass-gender').textContent = state.gender === 'female' ? 'Female' : 'Male';
    $('pass-permit').textContent = state.inv.permit > 0 ? 'Approved Active' : 'Not Issued';
    $('pass-tickets').textContent = `${state.inv.econTicket} Econ · ${state.inv.vipTicket} VIP`;
    const gfText = state.girlfriendId ? ' · Partner' : '';
    $('pass-social').textContent = `${state.friends.length} Friends${gfText}`;
    const prEl = $('pass-prison');
    if (prEl) prEl.textContent = state.prisonCount > 0 ? `${state.prisonCount} Time${state.prisonCount === 1 ? '' : 's'} Jailed` : 'Clean Record';
  }

  function renderInventoryModal() {
    const grid = $('inv-grid');
    if (!grid) return;
    grid.innerHTML = '';
    Object.keys(ITEM_META).forEach((key) => {
      const meta = ITEM_META[key];
      const qty = state.inv[key] || 0;
      const card = document.createElement('div');
      const isEq = state.equippedItem === key;
      card.className = `inv-card${isEq ? ' equipped' : ''}`;
      let btnLabel = 'Select Tool';
      if (key === 'fish') btnLabel = qty > 0 ? 'Eat Fish' : 'Empty';
      else if (key === 'tentKit') btnLabel = qty > 0 ? 'Pitch Tent Here' : 'Empty';
      else if (key === 'rod') btnLabel = 'Cast / Equip';
      else if (key === 'passport') btnLabel = 'Show ID';
      else if (meta.usable) btnLabel = isEq ? 'Unequip' : 'Equip';
      else btnLabel = 'Material / Pass';

      card.innerHTML = `
        <div class="inv-card-top">
          <b>${meta.name}</b>
          <span class="inv-qty">x${qty}</span>
        </div>
        <div class="inv-desc">${meta.desc}</div>
        ${meta.usable ? `<button type="button" class="app-btn small-btn" ${qty <= 0 ? 'disabled' : ''}>${btnLabel}</button>` : ''}
      `;
      const actBtn = card.querySelector('button');
      if (actBtn) {
        actBtn.onclick = () => { unlockAudioOnce(); useInventoryItem(key); };
      }
      grid.appendChild(card);
    });
  }

  function pitchTentAt(x, y, z, rotY, addSave = true) {
    const tentMesh = models.createTent(x, z, rotY);
    tentMesh.position.y = y;
    scene.add(tentMesh);
    world.tents.push({ x, y, z, group: tentMesh });
    world.outsidePlaces.push({ name: 'Sleep in Camping Tent / Rest', x, z: z + 1.8, r: 3.4, type: 'tent_camp' });
    if (addSave) {
      state.pitchedTents.push({ x: Number(x.toFixed(1)), y: Number(y.toFixed(2)), z: Number(z.toFixed(1)), rotY: Number(rotY.toFixed(2)) });
      save();
    }
  }

  function buildHouseAtPlot(plot, fromSave = false) {
    if (!plot || plot.built) return;
    plot.built = true;
    const ch = models.createCustomHouse(plot.x, plot.z);
    ch.group.position.y = plot.y;
    scene.add(ch.group);
    world.zIslands.colliders.push(ch.bounds);
    world.outsidePlaces.push({
      name: `Enter ${plot.id.replace('_', ' ')} Cottage`,
      x: ch.doorWorld.x,
      y: plot.y,
      z: ch.doorWorld.z,
      r: 2.8,
      type: 'enter_interior',
      interiorKey: 'house_multi',
      doorPivot: ch.doorPivot,
      exitReturnPos: new T.Vector3(ch.doorWorld.x, plot.y, ch.doorWorld.z + 1.6),
    });
    world.animatedDoors.push({ pivot: ch.doorPivot, x: ch.doorWorld.x, z: ch.doorWorld.z, open: 0 });
    if (!fromSave) {
      if (!state.builtPlots.includes(plot.id)) state.builtPlots.push(plot.id);
      save();
    }
  }

  function tryCatchFish() {
    if (state.inv.rod <= 0) { say('You need a Fishing Rod in your backpack!'); return; }
    const nearWaterSpot = activeShip || world.isWaterAt(player.x + Math.sin(player.heading) * 4, player.z + Math.cos(player.heading) * 4) || world.fishingSpots.some((fs) => Math.hypot(player.x - fs.x, player.z - fs.z) < 7);
    if (!nearWaterSpot) {
      say('Walk to a Harbor Dock, Island Beach, or board a Yacht to fish!');
      return;
    }
    sound.playSplash();
    state.inv.fish = (state.inv.fish || 0) + 1;
    state.mood = clamp100(state.mood + 10);
    say(`Caught a Fresh Fish! (In Bag: x${state.inv.fish})`);
    updateHud();
    save();
  }

  function useInventoryItem(key) {
    const qty = state.inv[key] || 0;
    if (qty <= 0) return;
    if (key === 'fish') {
      state.inv.fish -= 1;
      state.hunger = clamp100(state.hunger + 40);
      state.energy = clamp100(state.energy + 15);
      sound.playCoin();
      say('Ate Fresh Fish! Hunger +40, Energy +15');
      renderInventoryModal();
      updateHud();
      save();
      return;
    }
    if (key === 'passport') {
      closeAllModals();
      $('phone-modal').classList.remove('hidden');
      switchPhoneTab('passport');
      return;
    }
    if (key === 'tentKit') {
      if (activeCar || activePlane || activeShip || activeInterior || world.isWaterAt(player.x, player.z)) {
        say('Step onto solid island or park ground outside to pitch a camping tent!');
        return;
      }
      state.inv.tentKit -= 1;
      pitchTentAt(player.x + Math.sin(player.heading) * 2.8, player.y, player.z + Math.cos(player.heading) * 2.8, player.heading, true);
      sound.playHammer();
      closeAllModals();
      say('Pitched your Camping Tent! Press E near it anytime to rest.');
      updateHud();
      return;
    }
    if (key === 'rod') {
      state.equippedItem = 'rod';
      updateHud();
      closeAllModals();
      tryCatchFish();
      return;
    }
    state.equippedItem = state.equippedItem === key ? null : key;
    models.setCharacterWeapon(player, isWeaponEquipped() ? state.equippedItem : null);
    updateHud();
    renderInventoryModal();
    save();
    say(state.equippedItem ? `Equipped ${ITEM_META[key].name}` : 'Item unequipped.');
  }

  function renderAirlineModal() {
    $('airline-owned-line').textContent = `Owned Tickets: ${state.inv.econTicket} Economy · ${state.inv.vipTicket} VIP First-Class`;
    const grid = $('airline-dest-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const city of world.cities) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'city-btn';
      btn.innerHTML = `<span style="display:flex;align-items:center;gap:7px;"><i class="city-dot" style="background:${city.color}"></i><b>${city.name}</b></span><small>Fly</small>`;
      btn.onclick = () => {
        unlockAudioOnce();
        if (state.inv.vipTicket > 0) {
          state.inv.vipTicket -= 1;
          state.mood = clamp100(state.mood + 35);
          state.energy = clamp100(state.energy + 25);
          sound.playStunt();
          warpTo(city.cx, city.cz - 14, `Virtual Airlines VIP Flight landed in ${city.name}! (Mood +35, Energy +25)`);
        } else if (state.inv.econTicket > 0) {
          state.inv.econTicket -= 1;
          sound.playBeep(true);
          warpTo(city.cx, city.cz - 14, `Virtual Airlines Economy Flight arrived in ${city.name}!`);
        } else {
          say('Buy an Economy ($45) or VIP ($110) ticket above first!');
          return;
        }
        updateHud();
        save();
      };
      grid.appendChild(btn);
    }
  }

  function syncCityHallModal() {
    $('ch-pass-status').textContent = 'Republic Passport Verified (NVR-88421)';
    const btn = $('btn-buy-permit');
    if (state.inv.permit > 0) {
      btn.textContent = 'Permit Active';
      btn.disabled = true;
    } else {
      btn.textContent = 'Apply Permit ($60)';
      btn.disabled = false;
    }
  }

  function renderNoltModal() {
    const nt = world.noltTaxi;
    $('btn-nolt-cancel').classList.toggle('hidden', !nt.active);
    if (nt.active) {
      $('nolt-status-line').textContent = nt.phase === 'driving'
        ? `Chauffeur driving to ${nt.destName} — Relax and enjoy your ride!`
        : `Nolt Sedan arriving for pickup → Destination: ${nt.destName}`;
    } else {
      $('nolt-status-line').textContent = 'Ready to dispatch closest Nolt Sedan ($15 per ride).';
    }
    const grid = $('nolt-dest-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const spots = [
      { name: 'Home Villa', x: -18, z: -10, color: '#f59e0b' },
      { name: 'Harbor Marina Pier', x: 102, z: 35, color: '#0ea5e9' },
      { name: 'Apex Karting Arena', x: -115, z: 126, color: '#ef4444' },
      { name: 'Novaterra Police HQ', x: 58, z: 88, color: '#3b82f6' },
      ...world.cities.slice(0, 8).map((c) => ({ name: c.name, x: c.cx, z: c.cz - 14, color: c.color })),
    ];
    for (const sp of spots) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'city-btn';
      btn.innerHTML = `<span style="display:flex;align-items:center;gap:7px;"><i class="city-dot" style="background:${sp.color}"></i><b>${sp.name}</b></span><small>$15</small>`;
      btn.onclick = () => { unlockAudioOnce(); dispatchNoltTaxi(sp.x, sp.z, sp.name); };
      grid.appendChild(btn);
    }
  }

  function switchPhoneTab(tab) {
    document.querySelectorAll('[data-phone-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-phone-tab') === tab);
    });
    $('phone-tab-chatsapp').classList.toggle('hidden', tab !== 'chatsapp');
    $('phone-tab-nolt').classList.toggle('hidden', tab !== 'nolt');
    $('phone-tab-radio').classList.toggle('hidden', tab !== 'radio');
    $('phone-tab-passport').classList.toggle('hidden', tab !== 'passport');
    if (tab === 'chatsapp') renderChatsApp();
    else if (tab === 'nolt') renderNoltModal();
    else if (tab === 'radio') updateHud();
    else syncPassportUI();
  }

  function buildCityDirectory() {
    const dir = $('city-directory');
    if (!dir) return;
    dir.innerHTML = '';
    for (const city of world.cities) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'city-btn';
      btn.innerHTML = `<span style="display:flex;align-items:center;gap:7px;"><i class="city-dot" style="background:${city.color}"></i><b>${city.name}</b></span><small>GPS</small>`;
      btn.addEventListener('click', () => {
        unlockAudioOnce();
        activeWaypoint = { label: city.name, x: city.cx, z: city.cz, color: city.color };
        let tx = city.cx;
        let tz = city.cz - 14;
        if (city.id === 'timberpeak') { tx = 0; tz = -96; }
        else if (city.id === 'skyport') { tx = 256; tz = -245; }
        else if (city.id === 'nurburg') { tx = world.raceStartPos.x; tz = world.raceStartPos.z; }
        else if (city.id === 'sports') { tx = 0; tz = 196; }
        else if (city.id === 'emerald') { tx = 225; tz = -12; }
        warpTo(tx, tz, `Arrived at ${city.name}!`, !!activeCar);
      });
      dir.appendChild(btn);
    }
  }

  function closeAllModals() {
    $('drivethru-panel').classList.add('hidden');
    $('clothes-panel').classList.add('hidden');
    $('cinema-panel').classList.add('hidden');
    $('gunshop-panel').classList.add('hidden');
    if ($('mafia-panel')) $('mafia-panel').classList.add('hidden');
    $('npc-panel').classList.add('hidden');
    $('missions-modal').classList.add('hidden');
    $('settings-modal').classList.add('hidden');
    $('phone-modal').classList.add('hidden');
    $('inventory-modal').classList.add('hidden');
    $('airline-modal').classList.add('hidden');
    $('cityhall-modal').classList.add('hidden');
    if ($('elevator-panel')) $('elevator-panel').classList.add('hidden');
    activeNpc = null;
    activeElevator = null;
  }

  function openElevatorPanel(elevObj, curFloor = 1) {
    if (!elevObj || !$('elevator-panel')) return;
    closeAllModals();
    activeElevator = elevObj;
    $('elev-title').textContent = elevObj.name;
    const matchFl = elevObj.floors.find((f) => f.floor === curFloor) || elevObj.floors[0];
    $('elev-current').textContent = `Current: ${matchFl.label}`;
    const grid = $('elev-floor-grid');
    grid.innerHTML = '';
    elevObj.floors.forEach((fl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `elev-floor-btn${fl.floor === curFloor ? ' active' : ''}`;
      btn.textContent = fl.label;
      btn.onclick = () => {
        unlockAudioOnce();
        goToElevatorFloor(elevObj, fl);
      };
      grid.appendChild(btn);
    });
    $('elevator-panel').classList.remove('hidden');
  }

  function goToElevatorFloor(elevObj, fl) {
    if (!elevObj || !fl) return;
    sound.playElevator();
    if ($('elevator-panel')) $('elevator-panel').classList.add('hidden');
    activeElevator = null;
    activeInterior = null;
    if (fl.isGround) {
      activeDeckBounds = null;
      activeDeckY = 0;
      player.x = elevObj.groundX;
      player.z = elevObj.groundZ;
      player.y = elevObj.groundY;
      say(`${elevObj.name} — Arrived at Ground Lobby!`);
    } else if (fl.isDeck) {
      const h = fl.half || 5.0;
      activeDeckBounds = { minX: elevObj.topX - h, maxX: elevObj.topX + h, minZ: elevObj.topZ - h, maxZ: elevObj.topZ + h };
      activeDeckY = fl.y;
      player.x = elevObj.topX;
      player.z = elevObj.topZ + Math.min(h * 0.5, 2.2);
      player.y = fl.y;
      say(`${elevObj.name} — ${fl.label}! (Press E to pick another floor)`);
    } else if (fl.isTop) {
      activeDeckBounds = { ...elevObj.bounds };
      activeDeckY = fl.y;
      player.x = elevObj.topX;
      player.z = elevObj.topZ;
      player.y = fl.y;
      say(`${elevObj.name} — ${fl.label}! Enjoy the skyline!`);
    } else {
      activeDeckBounds = { ...elevObj.bounds };
      activeDeckY = fl.y;
      player.x = elevObj.topX;
      player.z = elevObj.topZ;
      player.y = fl.y;
      say(`${elevObj.name} — ${fl.label}! (Press E for Elevator)`);
    }
    player.vy = 0;
    player.grounded = true;
    player.group.position.set(player.x, player.y, player.z);
    // Add a return trigger at this deck floor if not already ground/top
    const existing = world.outsidePlaces.find((p) => p.type === 'elevator_panel' && p.elevatorId === elevObj.id && p.currentFloor === fl.floor);
    if (!existing) {
      world.outsidePlaces.push({
        name: `Elevator — ${elevObj.name} (${fl.floor}F)`,
        x: player.x,
        z: player.z,
        y: player.y,
        r: 4.5,
        type: 'elevator_panel',
        elevatorId: elevObj.id,
        currentFloor: fl.floor,
        minY: fl.y - 3.5,
        maxY: fl.y + 5.5,
      });
    }
  }

  function togglePhoneModal() {
    const el = $('phone-modal');
    const opening = el.classList.contains('hidden');
    closeAllModals();
    if (opening) {
      el.classList.remove('hidden');
      renderChatsApp();
      syncPassportUI();
    }
  }

  function toggleInventoryModal() {
    const el = $('inventory-modal');
    const opening = el.classList.contains('hidden');
    closeAllModals();
    if (opening) {
      el.classList.remove('hidden');
      renderInventoryModal();
    }
  }

  function toggleMissionsModal() {
    const el = $('missions-modal');
    const opening = el.classList.contains('hidden');
    closeAllModals();
    if (opening) el.classList.remove('hidden');
  }

  function toggleSettingsModal() {
    const el = $('settings-modal');
    const opening = el.classList.contains('hidden');
    closeAllModals();
    if (opening) {
      syncSettingsUI();
      el.classList.remove('hidden');
    }
  }

  function syncSettingsUI() {
    $('gen-male').classList.toggle('active', state.gender === 'male');
    $('gen-female').classList.toggle('active', state.gender === 'female');
    document.querySelectorAll('[data-quality]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-quality') === state.quality);
    });
    document.querySelectorAll('[data-render]').forEach((b) => {
      b.classList.toggle('active', Number(b.getAttribute('data-render')) === state.renderDist);
    });
    $('btn-audio').textContent = sound.muted ? 'Sound: Off' : 'Sound: On';
  }

  function toggleMapZoom() {
    mapZoomMode = mapZoomMode === 'local' ? 'country' : 'local';
    const btn = $('btn-map-zoom');
    btn.textContent = mapZoomMode === 'country' ? 'Country' : 'Local';
    btn.classList.toggle('country', mapZoomMode === 'country');
    drawMinimap();
  }

  function setRadioStation(idx) {
    state.radioStation = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    if (state.radioStation === 0) {
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    }
    sound.setRadioStation(state.radioStation, true);
    sound.playBeep(state.radioStation > 0);
    updateHud();
    save();
    say(state.radioStation === 0 ? 'Radio turned OFF.' : `FM Tuner: ${RADIO_STATIONS[state.radioStation]}`);
  }

  function toggleLiveMap() {
    state.liveMapOpen = !state.liveMapOpen;
    $('live-map-panel').classList.toggle('hidden', !state.liveMapOpen);
    $('btn-live-map').classList.toggle('active', state.liveMapOpen);
    if (state.liveMapOpen) drawLiveMap();
    save();
  }

  function dispatchNoltTaxi(x, z, destName) {
    if (state.inPrison) { say('Cannot call Nolt Taxi while serving a prison sentence!'); return; }
    if (activeInterior) { say('Step outside first so your Nolt driver can pick you up!'); return; }
    if (state.money < 15) { say('You need $15 for a Nolt Priority Ride.'); return; }
    state.money -= 15;
    const nt = world.noltTaxi;
    if (Math.hypot(nt.x - player.x, nt.z - player.z) > 125) {
      const rp = world.nearestRoadPoint ? world.nearestRoadPoint(player.x + 38, player.z + 24) : { x: player.x + 28, z: player.z + 28 };
      nt.x = rp.x;
      nt.z = rp.z;
    }
    nt.y = surfaceHeightAt(nt.x, nt.z);
    nt.active = true;
    nt.phase = 'coming';
    nt.targetX = x;
    nt.targetZ = z;
    nt.route = world.findRoadRoute ? world.findRoadRoute(nt.x, nt.z, player.x, player.z) : [{ x: player.x, z: player.z }];
    nt.routeIdx = 0;
    nt.speed = 0;
    nt.destName = destName;
    nt.fare = 15;
    sound.playDoor();
    closeAllModals();
    updateHud();
    save();
    say(`Nolt Priority Ride dispatched ($15) → Coming via roads to pick you up!`);
  }

  function cancelNoltTaxi(refund = true) {
    const nt = world.noltTaxi;
    if (!nt.active) return;
    if (refund && nt.phase !== 'driving') {
      state.money += 15;
    }
    if (nt.phase === 'driving') {
      player.group.visible = true;
      player.x = nt.x + 2.2;
      player.z = nt.z;
      player.y = surfaceHeightAt(player.x, player.z);
      player.group.position.set(player.x, player.y, player.z);
      if (state.wanted > 0) {
        policeSearchActive = true;
        policeStealthFromTaxi = true;
        taxiDropoffSafeCd = 6.0;
      }
    }
    nt.active = false;
    nt.phase = 'idle';
    nt.route = [];
    nt.routeIdx = 0;
    nt.speed = 0;
    updateHud();
    renderNoltModal();
    save();
    say('Nolt Ride cancelled.');
  }

  function resetInventoryOnArrest() {
    state.inv = {
      passport: 1,
      baton: 0,
      pistol: 0,
      smg: 0,
      deagle: 0,
      m4: 0,
      rpg7: 0,
      homing: 0,
      rockets: 0,
      ammo: 0,
      hammer: 0,
      rod: 0,
      tentKit: 0,
      wood: 0,
      iron: 0,
      rubber: 0,
      plastic: 0,
      fish: 0,
      permit: 0,
      econTicket: 0,
      vipTicket: 0,
    };
    state.equippedItem = null;
    if (models.setCharacterWeapon) models.setCharacterWeapon(player, null);
    updateHud();
  }

  function releaseFromPrison(paidBail = false) {
    state.inPrison = false;
    state.prisonLeft = 0;
    state.wanted = 0;
    state.wantedScore = 0;
    state.evadeProgress = 0;
    state.charges = [];
    dispatchTimer = 0;
    bustTimer = 0;
    arrestGraceTimer = 9.0;
    state.hp = Math.max(90, state.hp);
    const cm = $('court-modal');
    if (cm) cm.classList.add('hidden');
    const ys = world.prisonComplex.yardSpawn;
    // Guarantee avatar renders properly outside State Prison!
    activeCar = null;
    activeBike = null;
    activeShip = null;
    activePlane = null;
    activeHeli = null;
    activeInterior = null;
    entryAnim = null;
    sittingState = null;
    skydiving = false;
    if (world.interiors.prison_block) world.interiors.prison_block.group.visible = false;
    player.parachuteGroup.visible = false;
    player.group.visible = true;
    player.group.scale.set(1, 1, 1);
    player.group.rotation.set(0, 0, 0);
    models.setCharacterPose(player, 'stand');
    player.x = ys.x;
    player.z = ys.z;
    player.y = surfaceHeightAt(ys.x, ys.z);
    player.vy = 0;
    player.grounded = true;
    player.group.position.set(player.x, player.y, player.z);
    camPos.set(player.x, player.y + 3.0, player.z + 8.5);
    camLook.set(player.x, player.y + 1.4, player.z);
    warpTo(ys.x, ys.z, paidBail ? 'Released on parole outside State Prison! Cash kept, items confiscated.' : 'Sentence served! Released outside State Prison. Cash kept, items confiscated.');
    player.group.visible = true;
    player.group.scale.set(1, 1, 1);
    syncPassportUI();
    updateHud();
    save();
  }

  function openCourtVerdict() {
    if (!$('court-modal').classList.contains('hidden')) return;
    closeAllModals();
    if (activeCar) { activeCar.occupied = false; activeCar = null; $('drive-hud').classList.add('hidden'); $('car-btns').classList.add('hidden'); }
    if (activeBike) { activeBike.occupied = false; activeBike = null; $('bike-btns').classList.add('hidden'); }
    if (activeShip) { activeShip.occupied = false; activeShip = null; $('ship-btns').classList.add('hidden'); }
    if (activePlane) { activePlane.occupied = false; activePlane = null; $('plane-btns').classList.add('hidden'); }
    if (activeHeli) { activeHeli.occupied = false; activeHeli = null; $('plane-btns').classList.add('hidden'); $('drive-hud').classList.add('hidden'); $('alt-row').classList.add('hidden'); }
    if (world.noltTaxi.active) cancelNoltTaxi(false);

    const stars = Math.max(1, state.wanted || 1);
    const prisonSec = 10 + stars * 6;
    const chargesTxt = state.charges.length > 0 ? state.charges.join(', ') : 'Public Disturbance';
    const nextCount = (state.prisonCount || 0) + 1;

    $('court-case').textContent = `CASE #NV-${1000 + Math.floor(Math.random() * 8999)} · Term #${nextCount}`;
    $('court-defendant').textContent = `Citizen NVR-88421 (${state.gender === 'female' ? 'F' : 'M'})`;
    $('court-charges').textContent = chargesTxt;
    $('court-stars').textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
    $('court-fine').textContent = '$0 (Cash Kept — Items Confiscated)';
    $('court-sentence').textContent = `${prisonSec} seconds · Prison Record #${nextCount}`;
    $('court-note').textContent = 'Court Order: Your cash remains safe, but all collected items/weapons are confiscated and this term is logged on your Republic Passport.';
    $('btn-court-skip').textContent = 'Skip Sentence & Exit Prison Yard';

    $('court-modal').dataset.sec = String(prisonSec);
    $('court-modal').classList.remove('hidden');
    sound.playGavel();
  }

  $('btn-live-map').onclick = () => { unlockAudioOnce(); toggleLiveMap(); };
  if ($('minimap')) $('minimap').onclick = () => { unlockAudioOnce(); toggleLiveMap(); };
  $('btn-close-livemap').onclick = () => { unlockAudioOnce(); toggleLiveMap(); };
  $('btn-route-home').onclick = () => {
    unlockAudioOnce();
    state.routeHome = !state.routeHome;
    $('btn-route-home').classList.toggle('active', state.routeHome);
    drawLiveMap();
    save();
    say(state.routeHome ? 'Home Villa GPS route visible on map.' : 'Home Villa GPS route hidden.');
  };
  $('btn-live-map-zoom').onclick = () => {
    unlockAudioOnce();
    state.liveMapCountry = !state.liveMapCountry;
    $('btn-live-map-zoom').textContent = state.liveMapCountry ? 'Country' : 'City';
    $('btn-live-map-zoom').classList.toggle('active', state.liveMapCountry);
    drawLiveMap();
    save();
  };
  $('btn-car-radio').onclick = () => { unlockAudioOnce(); setRadioStation(state.radioStation + 1); };
  if ($('btn-radio-off')) {
    $('btn-radio-off').onclick = () => { unlockAudioOnce(); setRadioStation(0); };
  }
  document.querySelectorAll('[data-radio]').forEach((b) => {
    b.addEventListener('click', () => { unlockAudioOnce(); setRadioStation(Number(b.getAttribute('data-radio'))); });
  });
  $('btn-nolt-cancel').onclick = () => { unlockAudioOnce(); cancelNoltTaxi(true); };
  $('btn-skip-prison').onclick = () => {
    unlockAudioOnce();
    if (!state.inPrison) return;
    releaseFromPrison(false);
  };
  let courtActionBusy = false;
  const handleCourtServe = (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (courtActionBusy) return;
    courtActionBusy = true;
    setTimeout(() => { courtActionBusy = false; }, 500);
    unlockAudioOnce();
    const cm = $('court-modal');
    const sec = Number(cm?.dataset.sec || 15);
    if (cm) cm.classList.add('hidden');
    if (fadeEl) fadeEl.classList.remove('on');
    state.prisonCount = (state.prisonCount || 0) + 1;
    resetInventoryOnArrest();
    if (lastCrimeCityId && state.cityCrimes[lastCrimeCityId]) delete state.cityCrimes[lastCrimeCityId];
    state.hp = 100;
    state.wanted = 0;
    state.wantedScore = 0;
    state.evadeProgress = 0;
    state.charges = [];
    dispatchTimer = 0;
    bustTimer = 0;
    arrestGraceTimer = 10.0;
    state.inPrison = true;
    state.prisonLeft = sec;
    try {
      const ys = world.prisonComplex?.yardSpawn || new T.Vector3(-56, 0, 176);
      enterInterior('prison_block', ys);
    } catch (_) {
      releaseFromPrison(true);
      return;
    }
    syncPassportUI();
    updateHud();
    save();
    say(`Booked into State Prison (Record #${state.prisonCount}) for ${sec}s! Money kept, items cleared.`);
  };
  const handleCourtSkip = (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (courtActionBusy) return;
    courtActionBusy = true;
    setTimeout(() => { courtActionBusy = false; }, 500);
    unlockAudioOnce();
    const cm = $('court-modal');
    if (cm) cm.classList.add('hidden');
    if (fadeEl) fadeEl.classList.remove('on');
    state.prisonCount = (state.prisonCount || 0) + 1;
    resetInventoryOnArrest();
    if (lastCrimeCityId && state.cityCrimes[lastCrimeCityId]) delete state.cityCrimes[lastCrimeCityId];
    bustTimer = 0;
    arrestGraceTimer = 10.0;
    releaseFromPrison(true);
  };
  ['pointerdown', 'click'].forEach((evtName) => {
    $('btn-court-serve').addEventListener(evtName, handleCourtServe, true);
    $('btn-court-skip').addEventListener(evtName, handleCourtSkip, true);
  });

  $('btn-phone').onclick = () => { unlockAudioOnce(); togglePhoneModal(); };
  $('btn-close-phone').onclick = () => $('phone-modal').classList.add('hidden');
  $('btn-inventory').onclick = () => { unlockAudioOnce(); toggleInventoryModal(); };
  $('equipped-chip').onclick = () => { unlockAudioOnce(); toggleInventoryModal(); };
  $('btn-close-inventory').onclick = () => $('inventory-modal').classList.add('hidden');
  $('btn-close-airline').onclick = () => $('airline-modal').classList.add('hidden');
  $('btn-close-cityhall').onclick = () => $('cityhall-modal').classList.add('hidden');
  $('btn-missions').onclick = () => { unlockAudioOnce(); toggleMissionsModal(); };
  $('btn-close-missions').onclick = () => $('missions-modal').classList.add('hidden');
  $('btn-settings').onclick = () => { unlockAudioOnce(); toggleSettingsModal(); };
  $('btn-close-settings').onclick = () => $('settings-modal').classList.add('hidden');
  $('btn-map-zoom').onclick = () => { unlockAudioOnce(); toggleMapZoom(); };

  document.querySelectorAll('[data-phone-tab]').forEach((b) => {
    b.addEventListener('click', () => { unlockAudioOnce(); switchPhoneTab(b.getAttribute('data-phone-tab')); });
  });
  document.querySelectorAll('[data-quick]').forEach((b) => {
    b.addEventListener('click', () => { unlockAudioOnce(); sendChatMessage(b.getAttribute('data-quick')); });
  });
  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    unlockAudioOnce();
    sendChatMessage($('chat-input').value);
    $('chat-input').value = '';
  });

  $('btn-buy-econ').onclick = () => {
    unlockAudioOnce();
    if (state.money < 45) { say('You need $45 for an Economy Ticket.'); return; }
    state.money -= 45;
    state.inv.econTicket += 1;
    sound.playCoin();
    say('Purchased Virtual Airlines Economy Ticket!');
    renderAirlineModal();
    updateHud();
    save();
  };
  $('btn-buy-vip').onclick = () => {
    unlockAudioOnce();
    if (state.money < 110) { say('You need $110 for a VIP Ticket.'); return; }
    state.money -= 110;
    state.inv.vipTicket += 1;
    sound.playStunt();
    say('Purchased Virtual Airlines VIP First-Class Ticket!');
    renderAirlineModal();
    updateHud();
    save();
  };
  $('btn-buy-permit').onclick = () => {
    unlockAudioOnce();
    if (state.inv.permit > 0) return;
    if (state.money < 60) { say('You need $60 for the City Hall Building Permit.'); return; }
    state.money -= 60;
    state.inv.permit = 1;
    sound.playCoin();
    say('Approved! Building Permit added to your Pocket Bag.');
    syncCityHallModal();
    updateHud();
    save();
  };

  document.querySelectorAll('[data-gender]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      state.gender = btn.getAttribute('data-gender');
      models.setCharacterGender(player, state.gender);
      models.applyOutfit(player, OUTFITS[state.outfitIdx] || OUTFITS[0]);
      syncSettingsUI();
      save();
      say(`Avatar updated to ${state.gender === 'female' ? 'Female' : 'Male'}!`);
    });
  });

  document.querySelectorAll('[data-quality]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      state.quality = btn.getAttribute('data-quality') || 'balanced';
      adaptiveDprCap = 2.0;
      applyGraphicsQuality(state.quality);
      syncSettingsUI();
      save();
      const names = { smooth: 'Smooth (High FPS)', balanced: 'Balanced', ultra: 'Ultra' };
      say(`Graphics quality set to ${names[state.quality] || state.quality}`);
    });
  });

  document.querySelectorAll('[data-render]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      state.renderDist = Number(btn.getAttribute('data-render'));
      world.updateCulling(player.x, player.z, state.renderDist);
      syncSettingsUI();
      save();
      say(`Render distance set to ${state.renderDist}m`);
    });
  });

  function warpTo(x, z, msg, bringCar = false) {
    closeAllModals();
    sittingState = null;
    entryAnim = null;
    elevatorRide = null;
    skydiving = false;
    player.parachuteGroup.visible = false;
    models.setCharacterPose(player, 'stand');
    if (activeInterior) {
      if (activeInterior.zone) activeInterior.zone.group.visible = false;
      activeInterior = null;
      player.group.visible = true;
    }
    if (activeBike) { activeBike.occupied = false; activeBike = null; $('bike-btns').classList.add('hidden'); }
    if (activeShip) { activeShip.occupied = false; activeShip = null; $('ship-btns').classList.add('hidden'); sound.updateBoat(false, 0); }

    if (activeHeli) {
      activeHeli.occupied = false;
      activeHeli.speed = 0;
      activeHeli = null;
      $('plane-btns').classList.add('hidden');
      $('drive-hud').classList.add('hidden');
      $('alt-row').classList.add('hidden');
      $('speed-unit').textContent = 'KM/H';
      player.group.visible = true;
      sound.updateFlight(false, 0, false);
    }
    if (activePlane) {
      activePlane.occupied = false;
      activePlane.speed = 0;
      activePlane = null;
      $('plane-btns').classList.add('hidden');
      $('drive-hud').classList.add('hidden');
      $('alt-row').classList.add('hidden');
      $('speed-unit').textContent = 'KM/H';
      player.group.visible = true;
      sound.updateFlight(false, 0, false);
    }

    transitionFade(() => {
      const y = surfaceHeightAt(x, z);
      if (activeCar && bringCar) {
        activeCar.x = x;
        activeCar.z = z;
        activeCar.y = y;
        activeCar.speed = 0;
        player.x = x;
        player.z = z;
      } else {
        if (activeCar) {
          activeCar.occupied = false;
          activeCar = null;
          $('drive-hud').classList.add('hidden');
          $('car-btns').classList.add('hidden');
          player.group.visible = true;
          sound.updateDriving(false, 0, false, 'sedan');
        }
        player.x = x;
        player.z = z;
        player.y = y;
        player.group.position.set(x, y, z);
      }
      camPos.set(x, y + 6, z + 11);
      world.updateCulling(x, z, state.renderDist);
      say(msg);
    });
  }

  document.querySelectorAll('[data-mission-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const target = btn.getAttribute('data-mission-go');
      if (target === 'kart') {
        activeWaypoint = { label: 'Apex Karting Arena', x: -116, z: 126, color: '#ef4444' };
        warpTo(-115, 126, 'Welcome to Apex Go-Karting Arena! Press E to hop in a Kart or start racing!');
      } else if (target === 'marina') {
        activeWaypoint = { label: 'Harbor Yacht Marina', x: 118, z: 35, color: '#0ea5e9' };
        warpTo(106, 35, 'Arrived at Harbor Marina Pier! Board a Yacht (E) or Fish off the dock!');
      } else if (target === 'skyscraper') {
        activeWaypoint = { label: 'Novaterra Grand Skyscraper', x: -44.6, z: -52, color: '#f59e0b' };
        warpTo(-44.6, -48, 'At Novaterra Grand Skyscraper! Enter Lobby or Ride the 40F Glass Elevator (E)!');
      } else if (target === 'cityhall') {
        activeWaypoint = { label: 'Novaterra City Hall', x: 18, z: -44, color: '#60a5fa' };
        warpTo(16, -42, 'Outside Novaterra City Hall & Virtual Airlines Kiosk! Press E to apply for Permits or Tickets!');
      } else if (target === 'airport') {
        activeWaypoint = { label: 'Skyport Airport', x: 280, z: -245, color: '#38bdf8' };
        warpTo(260, -245, 'Welcome to Skyport International! Walk to Virtual Airlines Counter or fly a plane (E)!');
      } else if (target === 'taxi') {
        const cab = world.cars.find((c) => c.variant === 'taxi');
        if (cab) {
          closeAllModals();
          if (activeCar && activeCar !== cab) { activeCar.occupied = false; activeCar = null; }
          if (activeBike) { activeBike.occupied = false; activeBike = null; $('bike-btns').classList.add('hidden'); }
          if (activeShip) { activeShip.occupied = false; activeShip = null; $('ship-btns').classList.add('hidden'); sound.updateBoat(false, 0); }
          if (activePlane) { activePlane.occupied = false; activePlane = null; $('plane-btns').classList.add('hidden'); sound.updateFlight(false, 0, false); }
          cab.wrecked = false;
          cab.health = cab.maxHealth || 155;
          cab.fuel = Math.max(cab.fuel, 95);
          finishCarBoarding(cab);
          activeWaypoint = { label: 'Metro Cab', x: cab.x, z: cab.z, color: '#facc15' };
        }
      } else if (target === 'courier') {
        closeAllModals();
        startCourierMission();
      } else if (target === 'mountain') {
        closeAllModals();
        const jeep = world.cars.find((c) => c.variant === 'jeep') || world.cars[0];
        if (jeep) {
          jeep.x = 0; jeep.z = -92; jeep.y = surfaceHeightAt(0, -92); jeep.heading = Math.PI;
          jeep.wrecked = false; jeep.health = jeep.maxHealth || 200; jeep.fuel = 100;
          if (activeCar && activeCar !== jeep) { activeCar.occupied = false; }
          finishCarBoarding(jeep);
        }
        startMountainMission();
      } else if (target === 'rescue') {
        closeAllModals();
        startRescueMission();
        warpTo(114, 35, 'Board a Yacht at Harbor Marina (E) & sail to the Orange Sea Rescue flare!');
      } else if (target === 'race') {
        activeWaypoint = { label: 'Nurburg Grid', x: world.raceStartPos.x, z: world.raceStartPos.z, color: '#ef4444' };
        warpTo(world.raceStartPos.x, world.raceStartPos.z, 'Arrived at Nurburg Apex Ring Start Grid! Press E to race!', true);
      } else if (target === 'stadium') {
        activeWaypoint = { label: 'Apex Arena 5v5', x: 0, z: 225, color: '#34d399' };
        warpTo(0, 198, 'Welcome to Apex Arena 5v5! Step onto the pitch and press Space to shoot!');
      }
    });
  });

  // === DRIVE-THRU, CLOTHES, CINEMA & NPC SOCIAL HANDLERS ===
  const DRIVETHRU_ITEMS = {
    burger: { cost: 16, hunger: 45, energy: 6, mood: 14, label: 'Double Smash Burger' },
    combo: { cost: 24, hunger: 65, energy: 15, mood: 20, label: 'Hyper Meal Combo' },
    drink: { cost: 8, hunger: 8, energy: 20, mood: 14, label: 'Iced Espresso Shake' },
  };

  function orderDriveThru(itemKey) {
    const item = DRIVETHRU_ITEMS[itemKey];
    if (!item) return;
    if (state.money < item.cost) { say(`You need $${item.cost}.`); return; }
    state.money -= item.cost;
    state.hunger = clamp100(state.hunger + item.hunger);
    state.energy = clamp100(state.energy + item.energy);
    state.mood = clamp100(state.mood + item.mood);
    sound.playCoin();
    say(`${item.label} handed to your window!`);
    updateHud();
    save();
  }

  document.querySelectorAll('[data-dt]').forEach((btn) => {
    btn.addEventListener('click', () => { unlockAudioOnce(); orderDriveThru(btn.getAttribute('data-dt')); });
  });

  $('btn-close-clothes').onclick = () => $('clothes-panel').classList.add('hidden');
  document.querySelectorAll('[data-outfit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const idx = Number(btn.getAttribute('data-outfit'));
      const outfit = OUTFITS[idx];
      if (!outfit) return;
      if (!state.ownedOutfits.includes(idx)) {
        if (state.money < outfit.price) { say(`You need $${outfit.price} for this outfit.`); return; }
        state.money -= outfit.price;
        state.ownedOutfits.push(idx);
      }
      state.outfitIdx = idx;
      state.mood = clamp100(state.mood + 15);
      models.applyOutfit(player, outfit);
      sound.playCoin();
      say(`Equipped: ${outfit.name}!`);
      updateHud();
      save();
      $('clothes-panel').classList.add('hidden');
    });
  });

  $('btn-close-cinema').onclick = () => $('cinema-panel').classList.add('hidden');
  document.querySelectorAll('[data-cinema]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const act = btn.getAttribute('data-cinema');
      if (act === 'movie') {
        if (state.money < 15) { say('You need $15 for a movie ticket.'); return; }
        state.money -= 15;
        state.mood = clamp100(state.mood + 42);
        sound.playStunt();
        say('Enjoyed the Sci-Fi Blockbuster at Starlight Cinema! (Mood +42)');
      } else if (act === 'imax') {
        if (state.money < 22) { say('You need $22 for IMAX.'); return; }
        state.money -= 22;
        state.mood = clamp100(state.mood + 55);
        state.energy = clamp100(state.energy + 12);
        sound.playStunt();
        say('Grand Prix IMAX screening finished! (Mood +55)');
      } else if (act === 'popcorn') {
        if (state.money < 9) { say('You need $9 for Popcorn.'); return; }
        state.money -= 9;
        state.hunger = clamp100(state.hunger + 24);
        state.mood = clamp100(state.mood + 16);
        sound.playCoin();
        say('Grabbed Caramel Popcorn & Soda!');
      }
      $('cinema-panel').classList.add('hidden');
      updateHud();
      save();
    });
  });

  $('btn-close-gunshop').onclick = () => $('gunshop-panel').classList.add('hidden');
  document.querySelectorAll('[data-gun]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const item = btn.getAttribute('data-gun');
      if (item === 'pistol') {
        if (state.money < 85) { say('You need $85 for the Tactical 9mm Pistol.'); return; }
        state.money -= 85;
        state.inv.pistol = 1;
        state.inv.ammo += 18;
        state.equippedItem = 'pistol';
        models.setCharacterWeapon(player, 'pistol');
        sound.playLatch();
        say('Bought & Equipped 9mm Pistol (+18 Ammo)! Press X or Click to fire.');
      } else if (item === 'smg') {
        if (state.money < 165) { say('You need $165 for the Compact SMG.'); return; }
        state.money -= 165;
        state.inv.smg = 1;
        state.inv.ammo += 36;
        state.equippedItem = 'smg';
        models.setCharacterWeapon(player, 'smg');
        sound.playLatch();
        say('Bought & Equipped Rapid Compact SMG (+36 Ammo)!');
      } else if (item === 'ammo') {
        if (state.money < 35) { say('You need $35 for 40 rounds of ammo.'); return; }
        state.money -= 35;
        state.inv.ammo += 40;
        sound.playCoin();
        say(`Purchased +40 Ammo! (Total: ${state.inv.ammo})`);
      } else if (item === 'armor') {
        if (state.money < 55) { say('You need $55 for the Tactical Vest.'); return; }
        state.money -= 55;
        state.hp = clamp100(state.hp + 50);
        sound.playRepair();
        say('Equipped Tactical Vest! Health +50');
      }
      updateHud();
      save();
    });
  });

  if ($('btn-close-mafia')) $('btn-close-mafia').onclick = () => $('mafia-panel').classList.add('hidden');
  document.querySelectorAll('[data-mafia]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const item = btn.getAttribute('data-mafia');
      if (item === 'deagle') {
        if (state.money < 450) { say('You need $450 for the Desert Eagle .50 AE.'); return; }
        state.money -= 450;
        state.inv.deagle = 1;
        state.inv.ammo = (state.inv.ammo || 0) + 14;
        state.equippedItem = 'deagle';
        models.setCharacterWeapon(player, 'deagle');
        sound.playLatch();
        say('Bought Desert Eagle .50 AE (+14 Ammo)! Press X or Click to fire.');
      } else if (item === 'm4') {
        if (state.money < 950) { say('You need $950 for the M4 Carbine.'); return; }
        state.money -= 950;
        state.inv.m4 = 1;
        state.inv.ammo = (state.inv.ammo || 0) + 45;
        state.equippedItem = 'm4';
        models.setCharacterWeapon(player, 'm4');
        sound.playLatch();
        say('Bought M4 Carbine Assault Rifle (+45 Ammo)!');
      } else if (item === 'rpg7') {
        if (state.money < 1800) { say('You need $1,800 for the RPG-7 Rocket Launcher.'); return; }
        state.money -= 1800;
        state.inv.rpg7 = 1;
        state.inv.rockets = (state.inv.rockets || 0) + 3;
        state.equippedItem = 'rpg7';
        models.setCharacterWeapon(player, 'rpg7');
        sound.playLatch();
        say('Bought RPG-7 Rocket Launcher (+3 Rockets)! Beware blast radius.');
      } else if (item === 'homing') {
        if (state.money < 2600) { say('You need $2,600 for the Lock-On AA Missile Launcher.'); return; }
        state.money -= 2600;
        state.inv.homing = 1;
        state.inv.rockets = (state.inv.rockets || 0) + 3;
        state.equippedItem = 'homing';
        models.setCharacterWeapon(player, 'homing');
        sound.playLockTone();
        say('Bought Lock-On AA Missile Launcher (+3 Missiles)! Locks helicopters & planes.');
      } else if (item === 'rockets') {
        if (state.money < 320) { say('You need $320 for the Heavy Rocket Crate.'); return; }
        state.money -= 320;
        state.inv.rockets = (state.inv.rockets || 0) + 4;
        sound.playCoin();
        say(`Purchased +4 Heavy Rockets! (Total: ${state.inv.rockets})`);
      } else if (item === 'ammo') {
        if (state.money < 120) { say('You need $120 for the Black-Market Ammo Crate.'); return; }
        state.money -= 120;
        state.inv.ammo = (state.inv.ammo || 0) + 60;
        sound.playCoin();
        say(`Purchased +60 Ammo! (Total: ${state.inv.ammo})`);
      }
      updateHud();
      save();
    });
  });

  $('btn-close-npc').onclick = () => { $('npc-panel').classList.add('hidden'); activeNpc = null; };
  document.querySelectorAll('[data-social]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      if (!activeNpc) return;
      const mode = btn.getAttribute('data-social');
      const npcObj = activeNpc.npcObj || null;
      if (mode === 'chat') {
        state.mood = clamp100(state.mood + 15);
        if (npcObj) npcObj.friendship = clamp100(npcObj.friendship + 25);
        sound.playCoin();
        say(`Great conversation with ${activeNpc.npcName}! (Bond +25, Mood +15)`);
      } else if (mode === 'gig') {
        state.money += 20;
        state.mood = clamp100(state.mood + 8);
        if (npcObj) npcObj.friendship = clamp100(npcObj.friendship + 25);
        sound.playCoin();
        say(`Helped ${activeNpc.npcName}! (+$20, +25 Bond)`);
      } else if (mode === 'friend') {
        if (npcObj) {
          npcObj.friendship = clamp100(npcObj.friendship + 30);
          npcObj.isFriend = true;
          if (!state.friends.includes(npcObj.id)) state.friends.push(npcObj.id);
        }
        state.mood = clamp100(state.mood + 18);
        sound.playStunt();
        say(`You and ${activeNpc.npcName} are now Close Friends!`);
      } else if (mode === 'hangout') {
        if (npcObj) {
          npcObj.friendship = clamp100(Math.max(npcObj.friendship + 20, 60));
          npcObj.isFriend = true;
          if (!state.friends.includes(npcObj.id)) state.friends.push(npcObj.id);
          if (state.companionId) {
            const old = world.npcs.find((n) => n.id === state.companionId);
            if (old) old.companionActive = false;
          }
          state.companionId = npcObj.id;
          npcObj.companionActive = true;
          if (npcObj.gender === 'female') {
            npcObj.isGirlfriend = true;
            state.girlfriendId = npcObj.id;
            say(`${npcObj.name} is now your Girlfriend and is hanging out with you!`);
          } else {
            say(`${npcObj.name} joined your hangout!`);
          }
          sound.playDoor();
        } else {
          say(`${activeNpc.npcName} is on shift right now, but enjoyed chatting!`);
        }
      } else if (mode === 'dismiss') {
        if (npcObj) npcObj.companionActive = false;
        state.companionId = null;
        say(`Ended hang out with ${activeNpc.npcName}.`);
      }

      if (state.questStep === 0) {
        state.questStep = 1;
        state.money += 50;
        say('First contact complete (+$50)! Now enter any vehicle or airplane.');
      }
      $('npc-panel').classList.add('hidden');
      activeNpc = null;
      updateHud();
      save();
    });
  });

  // === KEYBOARD & TOUCH INPUT ===
  const keys = {};
  const touchFlags = { drift: false, climb: false, descend: false, boost: false };

  function unlockAudioOnce() {
    sound.unlock();
    sound.playWelcome();
  }

  function jumpPlayer() {
    if (activeCar || activePlane || activeBike || activeShip || skydiving || elevatorRide || sittingState) return;
    if (!player.grounded) return;
    player.vy = 8.8;
    player.grounded = false;
    // Kick arms immediately upward on push-off!
    player.al.rotation.x = -2.15;
    player.ar.rotation.x = -2.15;
    player.torso.rotation.x = -0.14;
    sound.playJump();
  }

  function punchPlayer() {
    if (activeCar || activePlane || activeHeli || activeBike || activeShip || skydiving || elevatorRide) return;
    if (isWeaponEquipped()) { fireWeapon(); return; }
    if (punchCooldown > 0) return;
    punchCooldown = 0.34;
    punchTimer = 0.24;
    punchSide = -punchSide; // alternate Left Jab / Right Hook!
    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);
    let landed = false;

    const targetGroups = [world.npcs, world.cityPeds || [], world.policeOfficers || [], world.mafiaDealers || []];
    for (const arr of targetGroups) {
      for (const a of arr) {
        if (!a || a.dead || a.companionActive) continue;
        const dx = a.x - player.x;
        const dz = a.z - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.55) {
          const dot = (dx * fx + dz * fz) / (dist || 1);
          if (dot > 0.1 || dist < 1.35) {
            landed = true;
            // Solid knockback away from punch!
            const nx = dx / (dist || 1);
            const nz = dz / (dist || 1);
            knockbackActor(a, nx, nz, 5.5, 0.75);
            hitActor(a, 28, a.isCop ? 'Assaulting a Police Officer' : 'Street Brawl');
            world.spawnParticle(a.x, (a.y || 0) + 1.45, a.z, nx * 2.5, 2.2, nz * 2.5, 0xfef08a, 0.32, 0.28);
            if (!a.dead && (!a.voiceCd || a.voiceCd <= 0)) {
              a.voiceCd = 2.8;
              const lines = a.isCop ? ['Hey! Step back, citizen!', 'Stop right there!'] : ['Ouch! What was that?!', 'Hey! Stop hitting me!', 'Help! Somebody call police!'];
              sound.speakPedestrian(lines[Math.floor(Math.random() * lines.length)], a.gender === 'female' ? 1.12 : 0.96);
            }
            break;
          }
        }
      }
      if (landed) break;
    }
    sound.playPunch(landed);
    if (landed) {
      // Subtle impact lunge & energy cost
      state.energy = Math.max(5, state.energy - 1);
    }
  }

  window.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
      if (e.key === 'Escape') { activeEl.blur(); closeAllModals(); }
      return;
    }
    unlockAudioOnce();
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (e.key === 'Tab') { e.preventDefault(); toggleLiveMap(); return; }
    if (k === 'v') { toggleLiveMap(); return; }
    if (k === 'y') { setRadioStation(state.radioStation + 1); return; }
    if (k === 'x') { fireWeapon(); return; }
    if (k === 'p') { togglePhoneModal(); return; }
    if (k === 'i') { toggleInventoryModal(); return; }
    if (k === 'm') { toggleMissionsModal(); return; }
    if (k === 'g') { toggleMapZoom(); return; }
    if (k === 'r') {
      if (activeCar && activeCar.flippedTimer > 0) {
        resetCarFlipState(activeCar);
        activeCar.y = surfaceHeightAt(activeCar.x, activeCar.z) + 0.2;
        say('Vehicle flipped upright!');
        return;
      }
      if (activeCar && (activeCar.wrecked || activeCar.health < (activeCar.maxHealth || 100) - 1)) {
        repairVehicleNow(activeCar, nearRepairGarage ? 35 : 45, nearRepairGarage ? 'MechBot Garage' : 'Roadside MechBot');
        return;
      }
    }
    if (k === 'escape') {
      const anySub = !['missions-modal', 'phone-modal', 'inventory-modal', 'airline-modal', 'cityhall-modal', 'clothes-panel', 'cinema-panel', 'gunshop-panel', 'mafia-panel', 'npc-panel'].every((id) => !$(id) || $(id).classList.contains('hidden'));
      if (anySub) closeAllModals();
      else toggleSettingsModal();
      return;
    }
    if (k === 'l' && activeCar) {
      activeCar.lightsOn = !activeCar.lightsOn;
      const lb = $('btn-lights');
      if (lb) lb.classList.toggle('active', activeCar.lightsOn);
      say(activeCar.lightsOn ? 'Headlights ON (L)' : 'Headlights OFF (L)');
      return;
    }
    if (k === 'f') {
      if (presentBorderPassport()) return;
      if (inDriveThru && activeCar) orderDriveThru('burger');
      else if (!activeCar && !activePlane && !activeHeli && !activeBike && !activeShip && !isWeaponEquipped()) punchPlayer();
      else interact();
      return;
    }
    if (k === 'e') {
      if (inDriveThru && activeCar) orderDriveThru('burger');
      else interact();
      return;
    }
    if (k === ' ' && !activeCar && !activePlane && !activeHeli && !activeBike && !activeShip) {
      e.preventDefault();
      if (matchState.active) kickFootball();
      else jumpPlayer();
    }
    if (inDriveThru) {
      if (k === '1') orderDriveThru('burger');
      if (k === '2') orderDriveThru('combo');
      if (k === '3') orderDriveThru('drink');
    }
    if (k === 'h') {
      if (activeCar) sound.playHorn();
      else if (activeBike) sound.playBell();
      else toggleZenMode();
    }
    if (k === 'c') cycleCamera();
    if (k === 't') advanceTime(4);
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
  });

  function toggleZenMode() {
    zenMode = !zenMode;
    $('ui').classList.toggle('zen', zenMode);
    $('hud-restore').classList.toggle('hidden', !zenMode);
  }

  function cycleCamera() {
    if (activeInterior) {
      say('First-Person View active automatically indoors.');
      return;
    }
    camMode = (camMode + 1) % 3;
    const names = ['Standard Follow Camera', 'Close Action Camera', 'Top-Down Overview Camera'];
    say(names[camMode]);
  }

  function toggleMute() {
    sound.unlock();
    sound.setMuted(!sound.muted);
    syncSettingsUI();
  }

  function advanceTime(hours) {
    addGameHours(hours);
    say(`${WEEKDAYS[state.dayIndex]} · ${world.getPeriodName(state.timeHours)}`);
    updateHud();
    save();
  }

  $('btn-time').onclick = () => { unlockAudioOnce(); advanceTime(4); };
  $('btn-cam').onclick = () => { unlockAudioOnce(); cycleCamera(); };
  $('btn-audio').onclick = toggleMute;
  $('btn-hud').onclick = toggleZenMode;
  $('hud-restore').onclick = toggleZenMode;
  $('btn-jump').onclick = () => { unlockAudioOnce(); jumpPlayer(); };
  if ($('btn-punch')) $('btn-punch').onclick = () => { unlockAudioOnce(); punchPlayer(); };
  if ($('btn-close-elev')) $('btn-close-elev').onclick = () => { closeAllModals(); };
  $('btn-fire').onclick = () => { unlockAudioOnce(); fireWeapon(); };
  $('btn-kick').onclick = () => { unlockAudioOnce(); kickFootball(); };
  $('btn-bell').onclick = () => { unlockAudioOnce(); sound.playBell(); };
  $('btn-ship-fish').onclick = () => { unlockAudioOnce(); tryCatchFish(); };
  $('action').onclick = () => {
    unlockAudioOnce();
    if (inDriveThru && activeCar) orderDriveThru('burger');
    else interact();
  };

  $('btn-horn').onclick = () => { unlockAudioOnce(); sound.playHorn(); };
  if ($('btn-lights')) {
    $('btn-lights').onclick = () => {
      unlockAudioOnce();
      if (!activeCar) return;
      activeCar.lightsOn = !activeCar.lightsOn;
      $('btn-lights').classList.toggle('active', activeCar.lightsOn);
      say(activeCar.lightsOn ? 'Headlights ON (L)' : 'Headlights OFF (L)');
    };
  }
  if ($('btn-install-nitro')) {
    $('btn-install-nitro').onclick = () => {
      unlockAudioOnce();
      if (!activeCar || !nearRepairGarage) { say('Drive into a MechBot Repair Garage to install Nitro.'); return; }
      if (activeCar.hasNitro) { say('Nitro Kit already installed! Hold Shift to boost.'); return; }
      if (state.money < 220) { say('You need $220 to install a Nitro Boost Kit.'); return; }
      state.money -= 220;
      activeCar.hasNitro = true;
      activeCar.nitro = 100;
      sound.playRepair();
      $('btn-install-nitro').classList.add('hidden');
      say('Nitro Boost Kit installed! Hold Shift while driving to unleash boost.');
      updateHud();
      save();
    };
  }
  if ($('btn-present-id')) {
    $('btn-present-id').onclick = () => { unlockAudioOnce(); presentBorderPassport(); };
  }
  const bindHold = (el, flag) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); unlockAudioOnce(); touchFlags[flag] = true; });
    el.addEventListener('pointerup', () => { touchFlags[flag] = false; });
    el.addEventListener('pointercancel', () => { touchFlags[flag] = false; });
    el.addEventListener('pointerleave', () => { touchFlags[flag] = false; });
  };
  bindHold($('btn-drift'), 'drift');
  bindHold($('btn-climb'), 'climb');
  bindHold($('btn-descend'), 'descend');
  bindHold($('btn-jet-boost'), 'boost');

  // === HIGH-PRECISION VIRTUAL JOYSTICK ===
  const joy = { x: 0, y: 0 };
  const joyEl = $('joy');
  const stickEl = $('stick');
  let joyId = null;

  function updateJoy(clientX, clientY) {
    const r = joyEl.getBoundingClientRect();
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const max = r.width * 0.41;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    const nx = dx / max;
    const ny = dy / max;
    joy.x = Math.abs(nx) < 0.06 ? 0 : nx;
    joy.y = Math.abs(ny) < 0.06 ? 0 : ny;
    stickEl.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }

  function resetJoy() {
    joyId = null;
    joy.x = 0;
    joy.y = 0;
    stickEl.style.transform = 'translate3d(0, 0, 0)';
  }

  joyEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    unlockAudioOnce();
    joyId = e.pointerId;
    try { joyEl.setPointerCapture(joyId); } catch (_) {}
    updateJoy(e.clientX, e.clientY);
  });

  window.addEventListener('pointermove', (e) => {
    if (joyId !== null && e.pointerId === joyId) {
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
      return;
    }
    if (drag && e.pointerId === drag.id) {
      camYaw -= (e.clientX - drag.x) * 0.0055;
      camPitch = T.MathUtils.clamp(camPitch + (e.clientY - drag.y) * 0.0035, 0.05, 0.72);
      drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });

  const endPointer = (e) => {
    if (joyId !== null && e.pointerId === joyId) resetJoy();
    if (drag && e.pointerId === drag.id) {
      if (drag.moved < 8 && !activeCar && !activePlane && !activeHeli && !activeBike && !activeShip) {
        if (isWeaponEquipped()) fireWeapon();
        else punchPlayer();
      }
      drag = null;
    }
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  let drag = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    unlockAudioOnce();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  });

  function transitionFade(fn) {
    fadeEl.classList.add('on');
    sound.playDoor();
    setTimeout(() => {
      fn();
      setTimeout(() => fadeEl.classList.remove('on'), 120);
    }, 200);
  }

  function enterInterior(key, exitReturnPos) {
    const zone = world.interiors[key];
    if (!zone) return;
    closeAllModals();
    sittingState = null;
    models.setCharacterPose(player, 'stand');
    transitionFade(() => {
      if (activeInterior?.zone) activeInterior.zone.group.visible = false;
      zone.group.visible = true;
      activeInterior = { key, zone, exitReturnPos: exitReturnPos.clone() };
      player.x = zone.spawnPos.x;
      player.z = zone.spawnPos.z;
      player.y = 0;
      player.vy = 0;
      player.grounded = true;
      player.heading = Math.PI;
      player.group.position.set(player.x, 0, player.z);
      player.group.visible = false; // Automatic 1st-Person Interior Camera!
      camYaw = 0;
      camPitch = 0.16;
      camPos.set(player.x, 1.66, player.z);
      camLook.set(player.x, 1.66, player.z - 8);
      if (key === 'home' && state.questStep === 2) {
        state.questStep = 3;
        state.money += 50;
        say('First-Person View Active Indoors! Welcome Home (+$50). Collect 3 Golden Stars.');
      } else {
        const titles = {
          home: 'Home Villa (2 Floors)',
          house_multi: 'Residence (2 Floors)',
          tower_multi: 'Tower Lobby (2 Floors)',
          police_hq: 'Novaterra Police HQ',
          prison_block: 'State Prison Cellblock',
          shop: 'FreshMart',
          cafe: 'Horizon Café',
          clothes: 'Aura Boutique',
          cinema: 'Starlight Cinema',
          cityhall: 'Novaterra City Hall',
          skyscraper: 'Grand Skyscraper Lobby',
        };
        say(`Entered ${titles[key] || 'Building'} (First-Person View)`);
      }
      updateHud();
      save();
    });
  }

  function exitInterior() {
    if (!activeInterior) return;
    if (activeInterior.key === 'prison_block' && state.inPrison && state.prisonLeft > 0) {
      say(`Cellblock Locked! ${Math.ceil(state.prisonLeft)}s remaining — wait or rest on Bunk to skip.`);
      return;
    }
    closeAllModals();
    sittingState = null;
    models.setCharacterPose(player, 'stand');
    const ret = activeInterior.exitReturnPos;
    const prevZone = activeInterior.zone;
    transitionFade(() => {
      if (prevZone) prevZone.group.visible = false;
      activeInterior = null;
      player.x = ret.x;
      player.z = ret.z;
      player.y = surfaceHeightAt(ret.x, ret.z);
      player.vy = 0;
      player.grounded = true;
      player.heading = 0;
      player.group.visible = true;
      player.group.position.set(player.x, player.y, player.z);
      camPitch = 0.25;
      camPos.set(player.x, player.y + 5, player.z + 9);
      say('Exited building (3rd-Person View restored).');
    });
  }

  function finishCarBoarding(car) {
    activeCar = car;
    car.occupied = true;
    car.doorOpen = 0;
    if (car.driverDoorPivot) car.driverDoorPivot.rotation.y = 0;
    player.group.visible = false;
    models.setCharacterPose(player, 'stand');
    sound.playLatch();
    sound.playEngineStart();

    $('drive-hud').classList.remove('hidden');
    $('car-btns').classList.remove('hidden');
    $('plane-btns').classList.add('hidden');
    $('alt-row').classList.add('hidden');
    $('speed-unit').textContent = 'KM/H';
    $('action').textContent = 'Exit Car (E)';
    const lb = $('btn-lights');
    if (lb) lb.classList.toggle('active', !!car.lightsOn);

    if (car.showroomCar && !car._stolenAlarmed) {
      car._stolenAlarmed = true;
      addCrime(30, 'Grand Theft Lamborghini');
      dispatchTimer = Math.max(dispatchTimer, 7.0);
      say('Showroom alarm triggered! Escape before police arrive!');
    } else if (state.questStep === 1) {
      state.questStep = 2;
      state.money += 40;
      say(`Driving ${car.name}! (+$40) Visit Home Villa next.`);
    } else {
      say(`Driving ${car.name} — Space: Drift · L: Lights · Y: FM Radio${car.hasNitro ? ' · Shift: Nitro' : ''}`);
    }
    if (car.variant === 'taxi' && !taxiMission) startTaxiFare();
    updateHud();
    save();
  }

  function finishHeliBoarding(heli) {
    activeHeli = heli;
    heli.occupied = true;
    player.group.visible = false;
    models.setCharacterPose(player, 'stand');
    sound.playLatch();
    $('drive-hud').classList.remove('hidden');
    $('car-btns').classList.add('hidden');
    $('bike-btns').classList.add('hidden');
    $('ship-btns').classList.add('hidden');
    $('plane-btns').classList.remove('hidden');
    $('alt-row').classList.remove('hidden');
    $('speed-unit').textContent = 'KM/H';
    $('action').textContent = 'Exit / Parachute (E)';
    say(`Piloting ${heli.name}! Q/Space: Ascend · Z: Descend · Land on ANY flat building rooftop!`);
  }

  function presentBorderPassport() {
    const fx = activeCar ? activeCar.x : (activeBike ? activeBike.x : player.x);
    const fz = activeCar ? activeCar.z : (activeBike ? activeBike.z : player.z);
    for (const bg of world.borderGates) {
      if (Math.hypot(fx - bg.x, fz - bg.z) < 20) {
        if (state.inv.passport > 0) {
          bg.verified = true;
          bg.passedIllegal = false;
          sound.playBeep(true);
          say(`Border Control (${bg.label}): Passport Verified — Gate Opening!`);
        } else {
          sound.playBeep(false);
          say('Border Control: Passport Missing!');
        }
        return true;
      }
    }
    return false;
  }

  function finishPlaneBoarding(plane) {
    activePlane = plane;
    plane.occupied = true;
    player.group.visible = false;
    models.setCharacterPose(player, 'stand');
    sound.playLatch();

    $('drive-hud').classList.remove('hidden');
    $('car-btns').classList.add('hidden');
    $('plane-btns').classList.remove('hidden');
    $('alt-row').classList.remove('hidden');
    $('speed-unit').textContent = 'KTS';
    $('action').textContent = 'Exit / Parachute (E)';

    if (state.questStep === 1) {
      state.questStep = 2;
      state.money += 40;
      updateHud();
      save();
    }
    say(`Flying ${plane.name}! W: Throttle · Q/Space: Ascend · Z: Descend · E in Air: Parachute!`);
  }

  function mountBicycle(bike) {
    activeBike = bike;
    bike.occupied = true;
    models.setCharacterPose(player, 'drive');
    player.group.visible = true;
    sound.playBell();
    $('bike-btns').classList.remove('hidden');
    $('action').textContent = 'Dismount Bike (E)';
    if (state.questStep === 1) {
      state.questStep = 2;
      state.money += 40;
      updateHud();
      save();
    }
    say(`Riding ${bike.name}! Press H to ring bell · E to dismount.`);
  }

  function boardShip(ship) {
    activeShip = ship;
    ship.occupied = true;
    models.setCharacterPose(player, 'stand');
    player.group.visible = true;
    sound.playSplash();
    $('drive-hud').classList.remove('hidden');
    $('car-btns').classList.add('hidden');
    $('plane-btns').classList.add('hidden');
    $('bike-btns').classList.add('hidden');
    $('ship-btns').classList.remove('hidden');
    $('alt-row').classList.add('hidden');
    $('speed-unit').textContent = 'KTS';
    $('action').textContent = 'Disembark Shore (E)';
    if (state.questStep === 1) {
      state.questStep = 2;
      state.money += 40;
      updateHud();
      save();
    }
    say(`Captaining ${ship.name}! Sail to Palm Breeze, Timber Isle, or Coral Atoll!`);
  }

  function interact() {
    if (entryAnim || elevatorRide) return;

    // Stand up cleanly if sitting
    if (sittingState) {
      sittingState = null;
      models.setCharacterPose(player, 'stand');
      say('Stood up.');
      return;
    }

    // Dismount Bicycle
    if (activeBike) {
      player.x = activeBike.x - Math.cos(activeBike.heading) * 1.1;
      player.z = activeBike.z + Math.sin(activeBike.heading) * 1.1;
      player.y = surfaceHeightAt(player.x, player.z);
      player.group.position.set(player.x, player.y, player.z);
      models.setCharacterPose(player, 'stand');
      activeBike.speed = 0;
      activeBike.occupied = false;
      activeBike = null;
      $('bike-btns').classList.add('hidden');
      $('action').textContent = 'Interact (E)';
      say('Dismounted bicycle.');
      return;
    }

    // Disembark Yacht / Ship near pier or island beach
    if (activeShip) {
      const land = findNearbyLand(activeShip.x, activeShip.z);
      if (!land) {
        say('Sail closer to a harbor dock or island beach to disembark!');
        return;
      }
      activeShip.speed = 0;
      activeShip.occupied = false;
      activeShip = null;
      sound.updateBoat(false, 0);
      player.x = land.x;
      player.z = land.z;
      player.y = land.y;
      player.group.position.set(player.x, player.y, player.z);
      $('drive-hud').classList.add('hidden');
      $('ship-btns').classList.add('hidden');
      $('speed-unit').textContent = 'KM/H';
      $('action').textContent = 'Interact (E)';
      say('Disembarked onto shore.');
      return;
    }

    // Airplane Controls (Exit on tarmac OR Parachute Eject mid-air!)
    if (activeHeli) {
      const groundY = surfaceHeightAt(activeHeli.x, activeHeli.z, true);
      const alt = activeHeli.y - groundY;
      if (alt > 3.5) {
        player.x = activeHeli.x - Math.cos(activeHeli.heading) * 2.8;
        player.z = activeHeli.z + Math.sin(activeHeli.heading) * 2.8;
        player.y = activeHeli.y - 0.5;
        player.vy = -2.0;
        player.heading = activeHeli.heading;
        player.group.visible = true;
        player.parachuteGroup.visible = true;
        player.group.position.set(player.x, player.y, player.z);
        skydiving = true;
        activeHeli.occupied = false;
        activeHeli = null;
        $('drive-hud').classList.add('hidden');
        $('plane-btns').classList.add('hidden');
        $('alt-row').classList.add('hidden');
        $('action').textContent = 'Interact (E)';
        sound.updateFlight(false, 0, false);
        say('Parachute deployed from helicopter!');
        return;
      }
      activeHeli.speed = 0;
      activeHeli.vy = 0;
      const sideX = Math.cos(activeHeli.heading) * 3.0;
      const sideZ = -Math.sin(activeHeli.heading) * 3.0;
      player.x = T.MathUtils.clamp(activeHeli.x - sideX, -1080, 1080);
      player.z = T.MathUtils.clamp(activeHeli.z + sideZ, -1080, 1080);
      player.y = surfaceHeightAt(player.x, player.z, true);
      player.grounded = true;
      player.group.visible = true;
      player.group.position.set(player.x, player.y, player.z);
      activeHeli.occupied = false;
      activeHeli = null;
      $('drive-hud').classList.add('hidden');
      $('plane-btns').classList.add('hidden');
      $('alt-row').classList.add('hidden');
      $('action').textContent = 'Interact (E)';
      sound.updateFlight(false, 0, false);
      sound.playLatch();
      say(player.y > 4 ? 'Stepped out onto Building Rooftop!' : 'Exited helicopter.');
      return;
    }

    if (activePlane) {
      const groundY = surfaceHeightAt(activePlane.x, activePlane.z, true);
      const alt = activePlane.y - groundY;
      if (alt > 3.5) {
        player.x = activePlane.x - Math.cos(activePlane.heading) * 3.0;
        player.z = activePlane.z + Math.sin(activePlane.heading) * 3.0;
        player.y = activePlane.y - 0.5;
        player.vy = -2.0;
        player.heading = activePlane.heading;
        player.group.visible = true;
        player.parachuteGroup.visible = true;
        player.group.position.set(player.x, player.y, player.z);
        skydiving = true;

        activePlane.occupied = false;
        activePlane = null;
        $('drive-hud').classList.add('hidden');
        $('plane-btns').classList.add('hidden');
        $('alt-row').classList.add('hidden');
        $('speed-unit').textContent = 'KM/H';
        $('action').textContent = 'Interact (E)';
        sound.updateFlight(false, 0, false);
        say('Parachute deployed! Steer glide with WASD / Joystick.');
        return;
      }

      activePlane.speed = 0;
      const sideX = Math.cos(activePlane.heading) * 4.2;
      const sideZ = -Math.sin(activePlane.heading) * 4.2;
      player.x = T.MathUtils.clamp(activePlane.x - sideX, -1080, 1080);
      player.z = T.MathUtils.clamp(activePlane.z + sideZ, -1080, 1080);
      player.y = surfaceHeightAt(player.x, player.z, true);
      player.group.visible = true;
      player.group.position.set(player.x, player.y, player.z);
      activePlane.occupied = false;
      activePlane = null;
      $('drive-hud').classList.add('hidden');
      $('plane-btns').classList.add('hidden');
      $('alt-row').classList.add('hidden');
      $('speed-unit').textContent = 'KM/H';
      $('action').textContent = 'Interact (E)';
      sound.updateFlight(false, 0, false);
      sound.playLatch();
      say('Exited aircraft.');
      return;
    }

    // Inside Car Actions: Fuel Station, Repair Garage, Nurburg Race, Kart Race, or GTA Exit
    if (activeCar) {
      if (nearFuelStation) {
        if (activeCar.fuel >= 99) { say('Tank is already full!'); return; }
        if (state.money < 20) { say('You need $20 to refuel.'); return; }
        state.money -= 20;
        activeCar.fuel = 100;
        sound.playRefuel();
        say('VoltFuel Robot topped up your tank to 100%!');
        updateHud();
        save();
        return;
      }
      if (nearRepairGarage) {
        repairVehicleNow(activeCar, 35, 'MechBot Garage');
        return;
      }
      if (nearRaceGrid && !raceState.active) {
        startNurburgRace();
        return;
      }
      if (nearKartGrid && !kartState.active) {
        startKartRace();
        return;
      }

      const sideX = Math.cos(activeCar.heading) * 2.25;
      const sideZ = -Math.sin(activeCar.heading) * 2.25;
      player.x = T.MathUtils.clamp(activeCar.x - sideX, -1080, 1080);
      player.z = T.MathUtils.clamp(activeCar.z + sideZ, -1080, 1080);
      player.y = surfaceHeightAt(player.x, player.z);
      player.group.visible = true;
      player.group.position.set(player.x, player.y, player.z);
      activeCar.occupied = false;
      activeCar.doorOpen = 1.08;
      if (activeCar.driverDoorPivot) activeCar.driverDoorPivot.rotation.y = 1.08;
      sound.playLatch();

      const wasTaxi = activeCar.variant === 'taxi';
      lastPlayerCar = activeCar;
      if (state.wanted > 0 && !policeStealthFromTaxi) {
        lastKnownX = activeCar.x;
        lastKnownZ = activeCar.z;
      }
      activeCar = null;
      if (wasTaxi && taxiMission) {
        say('Left Metro Cab — Return within 60s or fare cancels.');
      } else {
        say('Exited vehicle.');
      }
      $('drive-hud').classList.add('hidden');
      $('car-btns').classList.add('hidden');
      $('action').textContent = 'Interact (E)';
      sound.updateDriving(false, 0, false, 'sedan');
      return;
    }

    if (!near) {
      say('Nothing nearby to interact with.');
      return;
    }

    if (near.type === 'repair_wrecked') {
      repairVehicleNow(near.car, 45, 'Roadside MechBot');
      return;
    }
    if (near.type === 'car') {
      entryAnim = { kind: 'car', vehicle: near.car, stage: 'walk', timer: 0 };
      return;
    }
    if (near.type === 'bike') { mountBicycle(near.bike); return; }
    if (near.type === 'ship') { boardShip(near.ship); return; }
    if (near.type === 'plane') {
      entryAnim = { kind: 'plane', vehicle: near.plane, stage: 'walk', timer: 0 };
      return;
    }
    if (near.type === 'heli') {
      finishHeliBoarding(near.heli);
      return;
    }

    if (near.type === 'enter_interior') { enterInterior(near.interiorKey, near.exitReturnPos); return; }
    if (near.type === 'exit_interior') { exitInterior(); return; }
    if (near.type === 'clothes_rack') { $('clothes-panel').classList.remove('hidden'); return; }
    if (near.type === 'cinema_screen' || near.type === 'cinema_counter') { $('cinema-panel').classList.remove('hidden'); return; }
    if (near.type === 'gun_shop') { $('gunshop-panel').classList.remove('hidden'); return; }
    if (near.type === 'mafia_dealer') {
      if ($('mafia-panel')) $('mafia-panel').classList.remove('hidden');
      return;
    }
    if (near.type === 'zoo_kiosk') {
      if (state.zooTicket) { say('Your Zoo Ticket is already active — head inside!'); return; }
      if (state.money < 25) { say('Novaterra City Zoo admission is $25.'); return; }
      state.money -= 25;
      state.zooTicket = true;
      if (world.zoo && world.zoo.gateMesh) world.zoo.gateMesh.visible = false;
      sound.playCoin();
      say('City Zoo Ticket purchased ($25)! Gate unlocked — enjoy the wildlife!');
      updateHud();
      save();
      return;
    }
    if (near.type === 'prison_desk') {
      if (state.inPrison && state.prisonLeft > 0) {
        if (state.money >= 35) { state.money -= 35; releaseFromPrison(true); }
        else releaseFromPrison(false);
      } else {
        say('Warden Davis: Your record is clean — you are free to leave.');
      }
      return;
    }
    if (near.type === 'prison_bunk') {
      if (state.inPrison && state.prisonLeft > 0) releaseFromPrison(false);
      else {
        state.energy = clamp100(state.energy + 35);
        say('Rested on cell bunk. Energy +35');
        updateHud();
        save();
      }
      return;
    }

    if (near.type === 'airline_counter') {
      renderAirlineModal();
      $('airline-modal').classList.remove('hidden');
      return;
    }
    if (near.type === 'cityhall_desk') {
      syncCityHallModal();
      $('cityhall-modal').classList.remove('hidden');
      return;
    }
    if (near.type === 'skyscraper_up') {
      transitionFade(() => {
        if (activeInterior?.zone) activeInterior.zone.group.visible = false;
        activeInterior = null;
        player.group.visible = true;
        player.x = world.elevatorSystem.x;
        player.z = world.elevatorSystem.z;
        player.y = 0.25;
        world.elevatorSystem.y = 0.15;
        world.elevatorSystem.cab.position.y = 0.15;
        player.group.position.set(player.x, player.y, player.z);
        elevatorRide = { dir: 1 };
        sound.playElevator();
        say('Elevator ascending to 40F Skydeck Observatory!');
      });
      return;
    }
    if (near.type === 'elevator_outside') {
      const elev = world.elevatorSystem;
      player.x = elev.x;
      player.z = elev.z;
      const goingUp = elev.y < 10;
      elevatorRide = { dir: goingUp ? 1 : -1 };
      sound.playElevator();
      say(goingUp ? 'Glass Elevator going UP to 40F Skydeck!' : 'Glass Elevator going DOWN to Ground Plaza!');
      return;
    }
    if (near.type === 'elevator_panel') {
      const elevObj = (world.elevators || []).find((ev) => ev.id === near.elevatorId);
      if (elevObj) openElevatorPanel(elevObj, near.currentFloor || 1);
      return;
    }

    if (near.type === 'kart_start') {
      startKartRace();
      return;
    }

    if (near.type === 'resource') {
      const node = near.node;
      node.cooldown = 35;
      node.mesh.visible = false;
      state.inv[node.kind] = (state.inv[node.kind] || 0) + 1;
      sound.playHammer();
      const labels = { wood: 'Wood Log', iron: 'Iron Ore', rubber: 'Rubber Tire', plastic: 'Plastic Panel' };
      say(`Gathered ${labels[node.kind] || node.kind} (+1) into Pocket Bag!`);
      updateHud();
      save();
      return;
    }

    if (near.type === 'fish_spot') {
      tryCatchFish();
      return;
    }

    if (near.type === 'tent_camp') {
      sleepAnimTimer = 1.5;
      models.setCharacterPose(player, 'sleep');
      state.energy = clamp100(state.energy + 48);
      if (state.inv.fish > 0) {
        state.inv.fish -= 1;
        state.hunger = clamp100(state.hunger + 45);
        say('Grilled Fresh Fish & rested at camp! Energy +48, Hunger +45');
      } else {
        say('Rested inside Island Tent! Energy +48');
      }
      addGameHours(4);
      updateHud();
      save();
      return;
    }

    if (near.type === 'build_plot') {
      const plot = near.plot;
      if (plot.built) { say('Your Island Cottage is already built here!'); return; }
      const missing = [];
      if (state.inv.permit < 1) missing.push('Building Permit (City Hall)');
      if (state.inv.hammer < 1) missing.push('Carpenter Hammer');
      if (state.inv.wood < 2) missing.push(`Wood (${state.inv.wood}/2)`);
      if (state.inv.iron < 1) missing.push(`Iron (${state.inv.iron}/1)`);
      if (state.inv.rubber < 1) missing.push(`Rubber (${state.inv.rubber}/1)`);
      if (state.inv.plastic < 1) missing.push(`Plastic (${state.inv.plastic}/1)`);
      if (missing.length > 0) {
        say(`Missing to build cottage: ${missing.join(', ')}`);
        return;
      }
      state.inv.wood -= 2;
      state.inv.iron -= 1;
      state.inv.rubber -= 1;
      state.inv.plastic -= 1;
      buildHouseAtPlot(plot, false);
      state.money += 120;
      state.mood = clamp100(state.mood + 45);
      sound.playHammer();
      sound.playStunt();
      say('Constructed Custom Island Cottage! (+$120 Permit Completion Bonus!)');
      updateHud();
      save();
      return;
    }

    if (near.type === 'sit') {
      sittingState = { x: near.seatX, y: near.seatY, z: near.seatZ, rotY: near.seatRotY };
      player.x = near.seatX;
      player.z = near.seatZ;
      player.y = near.seatY - 0.14;
      player.heading = near.seatRotY;
      player.group.position.set(player.x, player.y, player.z);
      player.group.rotation.y = player.heading;
      models.setCharacterPose(player, 'sit');
      sound.playSit();
      if (sitRewardCd <= 0 && near.mood) {
        sitRewardCd = 12;
        state.mood = clamp100(state.mood + near.mood);
        updateHud();
        save();
      }
      say(`${near.label || 'Seated.'} (Move or press E to stand)`);
      return;
    }

    if (near.type === 'home_bed') {
      player.x = near.bedX ?? near.x;
      player.z = near.bedZ ?? near.z;
      player.group.position.set(player.x, 0.25, player.z);
      models.setCharacterPose(player, 'sleep');
      sleepAnimTimer = 1.6;
      state.energy = clamp100(state.energy + 45);
      addGameHours(3);
      say('Resting in bed! Energy +45');
    } else if (near.type === 'home_kitchen') {
      state.hunger = clamp100(state.hunger + 45);
      say('Cooked a fresh meal! Hunger +45');
    } else if (near.type === 'home_pc') {
      state.mood = clamp100(state.mood + 25);
      state.money += 25;
      say('Completed remote studio contract! +$25');
    } else if (near.type === 'shop_buy') {
      if (state.money >= 18) {
        state.money -= 18;
        state.hunger = clamp100(state.hunger + 42);
        sound.playCoin();
        say('Fresh groceries purchased! Hunger +42');
      } else say('You need $18.');
    } else if (near.type === 'cafe_buy') {
      if (state.money >= 14) {
        state.money -= 14;
        state.mood = clamp100(state.mood + 32);
        state.energy = clamp100(state.energy + 18);
        sound.playCoin();
        say('Ordered Artisan Latte & Croissant! Mood +32');
      } else say('You need $14.');
    } else if (near.type === 'park') {
      state.mood = clamp100(state.mood + 18);
      state.energy = clamp100(state.energy + 12);
      say('Refreshed by the Neon Fountain!');
    } else if (near.type === 'npc') {
      activeNpc = near;
      const nObj = near.npcObj;
      const bond = nObj ? Math.round(nObj.friendship) : 20;
      const status = nObj?.isGirlfriend ? 'Girlfriend' : (nObj?.isFriend ? 'Close Friend' : 'Citizen');
      $('npc-title').textContent = `${near.npcName} · ${near.npcRole || 'Citizen'}`;
      $('npc-rel').textContent = `${status} (${bond}/100)`;
      $('npc-quote').textContent = near.isRobot
        ? `Beep-boop! ${near.npcName} online and keeping Novaterra running smoothly.`
        : nObj?.isGirlfriend
          ? `Hey! Ready to explore Novaterra together? Let's grab coffee or cruise the highways!`
          : `Hey there! We can become friends, hang out around the city, or race at Apex Arena!`;
      $('btn-npc-hangout').textContent = nObj?.gender === 'female' ? 'Ask Out / Hang Out Together' : 'Hang Out Together';
      $('btn-npc-hangout').classList.toggle('hidden', !nObj || !!nObj.companionActive);
      $('btn-npc-dismiss').classList.toggle('hidden', !(nObj && nObj.companionActive));
      $('npc-panel').classList.remove('hidden');
    }
    updateHud();
    save();
  }

  function repairVehicleNow(car, cost = 35, label = 'MechBot Garage') {
    if (!car) return;
    const maxHp = car.maxHealth || 100;
    if (car.health >= maxHp - 1 && !car.wrecked) {
      say('Your vehicle is in mint condition!');
      return;
    }
    if (state.money < cost) {
      if (car.wrecked) {
        car.wrecked = false;
        car.health = Math.round(maxHp * 0.45);
        sound.playRepair();
        say('Emergency Roadside Tow restored starter power (45% HP)! Visit MechBot Garage later.');
        updateHud();
        save();
        return;
      }
      say(`You need $${cost} for ${label} repair.`);
      return;
    }
    state.money -= cost;
    models.repairCar(car);
    sound.playRepair();
    say(`${label} restored chassis & engine to 100%!`);
    updateHud();
    save();
  }

  function getInteriorFloorY(zone, x, z, curY) {
    if (!zone) return 0;
    if (zone.stairRegions) {
      for (const sr of zone.stairRegions) {
        if (x >= sr.minX && x <= sr.maxX) {
          const zMin = Math.min(sr.startZ, sr.endZ) - 0.35;
          const zMax = Math.max(sr.startZ, sr.endZ) + 0.35;
          if (z >= zMin && z <= zMax) {
            const t = T.MathUtils.clamp((z - sr.startZ) / (sr.endZ - sr.startZ), 0, 1);
            return t * sr.topY;
          }
        }
      }
    }
    if (zone.upperDecks) {
      for (const ud of zone.upperDecks) {
        if (curY >= ud.y - 1.5 && x >= ud.minX && x <= ud.maxX && z >= ud.minZ && z <= ud.maxZ) {
          return ud.y;
        }
      }
    }
    return 0;
  }

  function resolveRectColliders(x, z, radius, colliders) {
    let rx = x;
    let rz = z;
    let hit = false;
    for (const b of colliders) {
      if (b.maxY !== undefined && player.y >= b.maxY - 0.25) continue;
      const cx = T.MathUtils.clamp(rx, b.minX, b.maxX);
      const cz = T.MathUtils.clamp(rz, b.minZ, b.maxZ);
      const dx = rx - cx;
      const dz = rz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        hit = true;
        const d = Math.sqrt(d2) || 0.001;
        rx = cx + (dx / d) * radius;
        rz = cz + (dz / d) * radius;
      }
    }
    return { x: rx, z: rz, hit };
  }

  // Unified solid GTA-style actor knockback (launch velocity, airborne arc, ground tumble & rise-up!)
  function knockbackActor(a, dirX, dirZ, power = 8.5, duration = 1.65) {
    if (!a) return;
    const len = Math.hypot(dirX, dirZ) || 1;
    const ux = dirX / len;
    const uz = dirZ / len;
    a.vx = (a.vx || 0) * 0.25 + ux * power;
    a.vz = (a.vz || 0) * 0.25 + uz * power;
    a.vy = Math.max(a.vy || 0, Math.min(5.2, 1.8 + power * 0.28));
    a.knockTimer = Math.max(a.knockTimer || 0, duration);
    a.knockMax = Math.max(a.knockMax || 1, duration);
    a.knockSpin = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.45);
    a.knockHeading = Math.atan2(ux, uz);
  }

  // Unified spine-capsule collision against ALL vehicles (cars, traffic, police cruisers, police bikes, bicycles & tanks!)
  function resolveCircleVsAllVehicles(x, z, selfY = 0, radius = 0.65, skipObj = null, pushOther = true) {
    let rx = x;
    let rz = z;
    let hit = false;
    let normX = 0;
    let normZ = 0;
    let hitObj = null;
    const lists = [world.cars, world.trafficCars, world.policePatrols, world.policeBikes || [], world.bicycles || []];
    for (let li = 0; li < lists.length; li++) {
      const arr = lists[li];
      const isBikeList = li === 3 || li === 4;
      for (let i = 0; i < arr.length; i++) {
        const other = arr[i];
        if (!other || other === skipObj) continue;
        if (Math.abs((other.y || 0) - selfY) > 2.4) continue;
        const oFx = Math.sin(other.heading || 0);
        const oFz = Math.cos(other.heading || 0);
        const oHalf = isBikeList ? 0.55 : Math.max(0.5, (other.halfL || 2.15) - 0.65);
        const oRad = isBikeList ? 0.52 : Math.min((other.halfW || 1.05) * 0.94, 1.15);
        const relX = rx - other.x;
        const relZ = rz - other.z;
        const proj = T.MathUtils.clamp(relX * oFx + relZ * oFz, -oHalf, oHalf);
        const ox = other.x + oFx * proj;
        const oz = other.z + oFz * proj;
        const dx = rx - ox;
        const dz = rz - oz;
        const minD = radius + oRad;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          hit = true;
          const d = Math.sqrt(d2);
          const nx = d > 0.001 ? dx / d : Math.sin((other.heading || 0) + Math.PI * 0.5);
          const nz = d > 0.001 ? dz / d : Math.cos((other.heading || 0) + Math.PI * 0.5);
          const push = minD - d;
          rx += nx * push;
          rz += nz * push;
          normX = nx;
          normZ = nz;
          hitObj = other;
          if (pushOther && isBikeList && other !== skipObj) {
            other.x -= nx * push * 0.35;
            other.z -= nz * push * 0.35;
          }
        }
      }
    }
    for (const tk of world.policeTanks || []) {
      if (!(tk.active || tk.returning)) continue;
      const dx = rx - tk.x;
      const dz = rz - tk.z;
      const minD = radius + 2.3;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.0001) {
        hit = true;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        rx = tk.x + nx * minD;
        rz = tk.z + nz * minD;
        normX = nx;
        normZ = nz;
        hitObj = tk;
      }
    }
    return { x: rx, z: rz, hit, normX, normZ, hitObj };
  }

  function resolveVehicleCollisions(car, x, z, radius = 1.15) {
    const selfY = car ? (car.y || 0) : (player.y || 0);
    const res = resolveCircleVsAllVehicles(x, z, selfY, radius, car, false);
    return { x: res.x, z: res.z, hit: res.hit };
  }

  function getDynamicWorldColliders() {
    const out = [];
    if (world.zoo && !state.zooTicket && world.zoo.gateCollider) out.push(world.zoo.gateCollider);
    for (const rb of world.roadblocks || []) {
      if (rb.active && rb.collider) out.push(rb.collider);
    }
    for (const lg of world.spilledLogs || []) {
      if (lg.active && lg.collider) out.push(lg.collider);
    }
    return out;
  }

  // Oriented Front+Rear Capsule Collision: ignores grazing empty air near sides & computes true hit normal!
  function resolveCarWorldCollision(car, nx, nz, heading, colliders) {
    let rx = nx;
    let rz = nz;
    let hit = false;
    let normX = 0;
    let normZ = 0;
    let hitWorldX = rx;
    let hitWorldZ = rz;
    let otherCar = null;

    const probeR = Math.min((car.halfW || 1.0) * 0.80, 0.94);
    const axleOff = Math.max(0.55, (car.halfL || 2.2) - probeR - 0.14);
    const fX = Math.sin(heading);
    const fZ = Math.cos(heading);
    const selfY = car.y || 0;
    const dynCols = getDynamicWorldColliders();

    for (let pass = 0; pass < 2; pass++) {
      const sign = pass === 0 ? 1 : -1;
      const px = rx + fX * axleOff * sign;
      const pz = rz + fZ * axleOff * sign;

      for (const b of colliders) {
        const cx = T.MathUtils.clamp(px, b.minX, b.maxX);
        const cz = T.MathUtils.clamp(pz, b.minZ, b.maxZ);
        const dx = px - cx;
        const dz = pz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < probeR * probeR && d2 > 0.00001) {
          hit = true;
          const d = Math.sqrt(d2);
          const nxNorm = dx / d;
          const nzNorm = dz / d;
          const push = probeR - d;
          rx += nxNorm * push;
          rz += nzNorm * push;
          normX = nxNorm;
          normZ = nzNorm;
          hitWorldX = cx;
          hitWorldZ = cz;
        }
      }

      for (const b of dynCols) {
        const cx = T.MathUtils.clamp(px, b.minX, b.maxX);
        const cz = T.MathUtils.clamp(pz, b.minZ, b.maxZ);
        const dx = px - cx;
        const dz = pz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < probeR * probeR && d2 > 0.00001) {
          hit = true;
          const d = Math.sqrt(d2);
          const nxNorm = dx / d;
          const nzNorm = dz / d;
          const push = probeR - d;
          rx += nxNorm * push;
          rz += nzNorm * push;
          normX = nxNorm;
          normZ = nzNorm;
          hitWorldX = cx;
          hitWorldZ = cz;
        }
      }

      for (let listIdx = 0; listIdx < 5; listIdx++) {
        const arr = listIdx === 0 ? world.cars : listIdx === 1 ? world.trafficCars : listIdx === 2 ? world.policePatrols : listIdx === 3 ? (world.policeBikes || []) : (world.bicycles || []);
        const isTwoWheeler = listIdx === 3 || listIdx === 4;
        for (const other of arr) {
          if (!other || other === car) continue;
          if (Math.abs((other.y || 0) - selfY) > 2.4) continue;
          const oFx = Math.sin(other.heading || 0);
          const oFz = Math.cos(other.heading || 0);
          const oHalf = isTwoWheeler ? 0.55 : Math.max(0.45, (other.halfL || 2.1) - 0.8);
          const oRad = isTwoWheeler ? 0.52 : Math.min((other.halfW || 1.0) * 0.88, 1.02);
          const relX = px - other.x;
          const relZ = pz - other.z;
          const proj = T.MathUtils.clamp(relX * oFx + relZ * oFz, -oHalf, oHalf);
          const ox = other.x + oFx * proj;
          const oz = other.z + oFz * proj;
          const dx = px - ox;
          const dz = pz - oz;
          const minD = probeR + oRad;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD * minD && d2 > 0.0001) {
            hit = true;
            const d = Math.sqrt(d2);
            const nxNorm = dx / d;
            const nzNorm = dz / d;
            const push = minD - d;
            // Solid non-sticky separation: cars bounce bikes/police bikes aside sharply!
            if (isTwoWheeler) {
              rx += nxNorm * push * 0.28;
              rz += nzNorm * push * 0.28;
              other.x -= nxNorm * push * 1.15;
              other.z -= nzNorm * push * 1.15;
              const knockSpd = Math.max(7.5, Math.abs(car.speed || 0) * 0.85);
              other.vx = (other.vx || 0) - nxNorm * knockSpd;
              other.vz = (other.vz || 0) - nzNorm * knockSpd;
              other.wobbleTimer = 0.85;
              if (listIdx === 3) {
                other.crashTimer = Math.max(other.crashTimer || 0, 1.35);
                other.crashSide = (Math.random() < 0.5 ? -1 : 1);
                other.speed = -4.0;
              }
            } else {
              rx += nxNorm * push * 0.68;
              rz += nzNorm * push * 0.68;
              if (other.isPoliceUnit) {
                other.x -= nxNorm * push * 0.72;
                other.z -= nzNorm * push * 0.72;
                other.vx = (other.vx || 0) - nxNorm * 8.5;
                other.vz = (other.vz || 0) - nzNorm * 8.5;
                other.speed = -3.8;
              }
            }
            normX = nxNorm;
            normZ = nzNorm;
            hitWorldX = ox + nxNorm * oRad;
            hitWorldZ = oz + nzNorm * oRad;
            otherCar = other;
          }
        }
      }
      for (const tk of world.policeTanks || []) {
        if (!(tk.active || tk.returning)) continue;
        const dx = px - tk.x;
        const dz = pz - tk.z;
        const minD = probeR + 2.1;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD && d2 > 0.0001) {
          hit = true;
          const d = Math.sqrt(d2);
          const nxNorm = dx / d;
          const nzNorm = dz / d;
          const push = minD - d;
          rx += nxNorm * push * 0.9;
          rz += nzNorm * push * 0.9;
          normX = nxNorm;
          normZ = nzNorm;
          hitWorldX = tk.x + nxNorm * 2.1;
          hitWorldZ = tk.z + nzNorm * 2.1;
          otherCar = tk;
        }
      }
    }

    return { x: rx, z: rz, hit, normX, normZ, hitWorldX, hitWorldZ, otherCar };
  }

  // === DUAL-MODE GPS MAP RENDERER (MINIMAP + FLOATING LIVE MAP + HOME ROUTE) ===
  const mapCanvas = $('minimap');
  const mapCtx = mapCanvas.getContext('2d');
  const liveMapCanvas = $('live-map-canvas');
  const liveMapCtx = liveMapCanvas.getContext('2d');
  const mapCoordsEl = $('map-coords');
  let mapTimer = 0;

  function drawGpsCanvas(canvasEl, ctx, px, pz, heading, isCountry, showHomeRoute) {
    const W = canvasEl.width;
    const H = canvasEl.height;
    const half = W / 2;

    if (activeInterior) {
      ctx.fillStyle = '#131d29';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 26, W - 40, H - 52);
      const z = activeInterior.zone;
      const ipx = half + ((player.x - z.originX) / (z.halfW * 2)) * (W - 50);
      const ipy = half + ((player.z - z.originZ) / (z.halfD * 2)) * (H - 60);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(ipx, ipy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Interior · ${player.y > 2 ? '2F Upper Floor' : '1F Ground'}`, half, 17);
      return;
    }

    const span = isCountry ? 740 : 175;
    const minX = isCountry ? -820 : px - span;
    const maxX = isCountry ? 780 : px + span;
    const minZ = isCountry ? -720 : pz - span;
    const maxZ = isCountry ? 720 : pz + span;

    const toMapX = (wx) => ((wx - minX) / (maxX - minX)) * W;
    const toMapY = (wz) => ((wz - minZ) / (maxZ - minZ)) * H;

    ctx.fillStyle = '#193226';
    ctx.fillRect(0, 0, W, H);

    const seaX = toMapX(110);
    if (seaX < W) {
      ctx.fillStyle = '#134e7e';
      ctx.fillRect(Math.max(0, seaX), toMapY(95), W - Math.max(0, seaX), H);
      ctx.fillRect(toMapX(325), 0, W, H);
    }
    ctx.fillStyle = '#265c42';
    for (const isl of world.extraIslands) {
      ctx.fillRect(toMapX(isl.cx - isl.half), toMapY(isl.cz - isl.half), Math.max(4, toMapX(isl.cx + isl.half) - toMapX(isl.cx - isl.half)), Math.max(4, toMapY(isl.cz + isl.half) - toMapY(isl.cz - isl.half)));
    }
    for (const [icx, icz] of [[460, 240], [520, -10]]) {
      ctx.fillRect(toMapX(icx - 62), toMapY(icz - 62), Math.max(5, toMapX(icx + 62) - toMapX(icx - 62)), Math.max(5, toMapY(icz + 62) - toMapY(icz - 62)));
    }

    ctx.fillStyle = '#14497a';
    ctx.fillRect(toMapX(106), toMapY(-130), toMapX(178) - toMapX(106), toMapY(130) - toMapY(-130));
    ctx.fillStyle = '#265c42';
    ctx.fillRect(toMapX(170), toMapY(-65), toMapX(300) - toMapX(170), toMapY(65) - toMapY(-65));

    ctx.fillStyle = '#334844';
    ctx.fillRect(toMapX(-145), toMapY(-288), toMapX(145) - toMapX(-145), toMapY(-95) - toMapY(-288));

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = isCountry ? 1.8 : 3.4;
    const drawHw = (x1, z1, x2, z2) => {
      ctx.beginPath();
      ctx.moveTo(toMapX(x1), toMapY(z1));
      ctx.lineTo(toMapX(x2), toMapY(z2));
      ctx.stroke();
    };
    drawHw(-720, 0, 560, 0);
    drawHw(0, -600, 0, 560);
    drawHw(-520, -560, 500, -560);
    drawHw(-520, 540, 480, 540);
    drawHw(-500, -560, -500, 540);
    drawHw(480, -560, 480, 540);
    drawHw(0, -245, 280, -245);

    ctx.fillStyle = '#3b4a5e';
    for (const ro of world.roadOffsets) {
      ctx.fillRect(toMapX(ro) - 1.4, toMapY(-95), 2.8, toMapY(95) - toMapY(-95));
      ctx.fillRect(toMapX(-95), toMapY(ro) - 1.4, toMapX(95) - toMapX(-95), 2.8);
    }

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = world.raceCurve.getPointAt((i % 40) / 40);
      if (i === 0) ctx.moveTo(toMapX(p.x), toMapY(p.z));
      else ctx.lineTo(toMapX(p.x), toMapY(p.z));
    }
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(toMapX(269), toMapY(-350), Math.max(3, toMapX(291) - toMapX(269)), Math.max(8, toMapY(-140) - toMapY(-350)));
    ctx.fillStyle = '#15803d';
    ctx.fillRect(toMapX(-22), toMapY(211), Math.max(6, toMapX(22) - toMapX(-22)), Math.max(5, toMapY(239) - toMapY(211)));

    // VoltFuel stations + Police HQ + State Prison markers
    for (const fs of world.fuelStations) {
      const fx = toMapX(fs.triggerPos.x);
      const fy = toMapY(fs.triggerPos.z);
      if (fx >= 0 && fx <= W && fy >= 0 && fy <= H) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(fx - 2.5, fy - 2.5, 5, 5);
      }
    }
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(toMapX(58) - 3.5, toMapY(108) - 3.5, 7, 7);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(toMapX(-56) - 3.5, toMapY(166) - 3.5, 7, 7);

    // City labels
    ctx.font = isCountry ? '600 7px sans-serif' : '600 8px sans-serif';
    ctx.textAlign = 'center';
    for (const city of [...world.cities, ...world.extraIslands]) {
      const mx = toMapX(city.cx);
      const my = toMapY(city.cz);
      if (mx < -25 || mx > W + 25 || my < -15 || my > H + 15) continue;
      ctx.fillStyle = city.color || '#34d399';
      ctx.beginPath();
      ctx.arc(mx, my, isCountry ? 2.6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(city.name.replace(' City', '').replace(' Town', '').replace(' Island', ''), mx, my - 4.5);
    }

    for (const car of world.cars) {
      if (car.occupied) continue;
      const cx = toMapX(car.x);
      const cy = toMapY(car.z);
      if (cx < 0 || cx > W || cy < 0 || cy > H) continue;
      ctx.fillStyle = car.variant === 'taxi' ? '#facc15' : '#94a3b8';
      ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
    }
    for (const sh of world.ships) {
      if (sh.occupied) continue;
      const sx = toMapX(sh.x);
      const sy = toMapY(sh.z);
      if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
    for (const pl of world.flyablePlanes) {
      if (pl.occupied) continue;
      const ax = toMapX(pl.x);
      const ay = toMapY(pl.z);
      if (ax < 0 || ax > W || ay < 0 || ay > H) continue;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ax - 2, ay - 2, 4, 4);
    }

    // Active Nolt Taxi Blip
    if (world.noltTaxi.active) {
      const nx = toMapX(world.noltTaxi.x);
      const ny = toMapY(world.noltTaxi.z);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(nx, ny, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Police Cruiser & 5-Star Helicopter / Tank / Roadblock Blips
    if (state.wanted > 0) {
      for (const pc of world.policePatrols) {
        if (pc.disabled) continue;
        ctx.fillStyle = Math.floor(elapsed * 6) % 2 === 0 ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(toMapX(pc.x), toMapY(pc.z), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const ph of world.policeHelis || [world.policeHeli]) {
        if (!ph || !ph.active) continue;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(toMapX(ph.x), toMapY(ph.z), 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const tk of world.policeTanks || (world.policeTank ? [world.policeTank] : [])) {
        if (!tk || !tk.active) continue;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(toMapX(tk.x) - 4, toMapY(tk.z) - 4, 8, 8);
      }
      ctx.fillStyle = '#f97316';
      for (const rb of world.roadblocks || []) {
        if (!rb.active) continue;
        ctx.fillRect(toMapX(rb.x) - 2.5, toMapY(rb.z) - 2.5, 5, 5);
      }
    }
    if (world.zoo) {
      ctx.fillStyle = '#4ade80';
      ctx.fillText('Z', toMapX(world.zoo.x) - 3, toMapY(world.zoo.z) + 3);
    }
    if (world.mafiaDealers) {
      ctx.fillStyle = '#b91c1c';
      for (const md of world.mafiaDealers) {
        ctx.beginPath();
        ctx.arc(toMapX(md.x), toMapY(md.z), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (world.flyableHelis) {
      ctx.fillStyle = '#38bdf8';
      for (const h of world.flyableHelis) {
        ctx.fillText('H', toMapX(h.x) - 3, toMapY(h.z) + 3);
      }
    }

    // Home Villa GPS Marker & Route Line (-18, -19)
    const homeX = -18;
    const homeZ = -19;
    const hx = toMapX(homeX);
    const hy = toMapY(homeZ);
    if (showHomeRoute) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(toMapX(px), toMapY(pz));
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(hx - 4, hy - 3, 8, 6);
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 3);
    ctx.lineTo(hx, hy - 7);
    ctx.lineTo(hx + 5, hy - 3);
    ctx.closePath();
    ctx.fill();

    const missionPt = activeSideMission
      ? (activeSideMission.stage === 'pickup' ? activeSideMission.pickup : activeSideMission.dropoff)
      : null;
    const guideTarget = taxiMission
      ? (taxiMission.stage === 'pickup' ? taxiMission.pickup : taxiMission.dropoff)
      : (missionPt || activeWaypoint);
    if (guideTarget) {
      const tx = toMapX(guideTarget.x);
      const ty = toMapY(guideTarget.z);
      ctx.strokeStyle = taxiMission
        ? (taxiMission.stage === 'pickup' ? '#22c55e' : '#facc15')
        : (activeSideMission ? '#38bdf8' : (guideTarget.color || '#38bdf8'));
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(toMapX(px), toMapY(pz));
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(tx, ty, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    const mx = T.MathUtils.clamp(toMapX(px), 6, W - 6);
    const my = T.MathUtils.clamp(toMapY(pz), 6, H - 6);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(0, 2.0);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMinimap() {
    const px = activePlane ? activePlane.x : (activeShip ? activeShip.x : (activeCar ? activeCar.x : player.x));
    const pz = activePlane ? activePlane.z : (activeShip ? activeShip.z : (activeCar ? activeCar.z : player.z));
    const h = activePlane ? activePlane.heading : (activeShip ? activeShip.heading : (activeCar ? activeCar.heading : player.heading));
    drawGpsCanvas(mapCanvas, mapCtx, px, pz, h, mapZoomMode === 'country', state.routeHome);
    mapCoordsEl.textContent = activeInterior ? 'Indoors' : `${Math.round(px)}, ${Math.round(pz)}`;
  }

  function drawLiveMap() {
    if ($('live-map-panel').classList.contains('hidden')) return;
    const px = activePlane ? activePlane.x : (activeShip ? activeShip.x : (activeCar ? activeCar.x : player.x));
    const pz = activePlane ? activePlane.z : (activeShip ? activeShip.z : (activeCar ? activeCar.z : player.z));
    const h = activePlane ? activePlane.heading : (activeShip ? activeShip.heading : (activeCar ? activeCar.heading : player.heading));
    drawGpsCanvas(liveMapCanvas, liveMapCtx, px, pz, h, state.liveMapCountry, state.routeHome);
    const dxH = -18 - px;
    const dzH = -19 - pz;
    const dHome = Math.round(Math.hypot(dxH, dzH));
    const ns = dzH < -8 ? 'N' : dzH > 8 ? 'S' : '';
    const ew = dxH < -8 ? 'W' : dxH > 8 ? 'E' : '';
    const dir = (ns + ew) || 'Here';
    $('live-map-info').textContent = `Home Villa: ${dHome}m ${dir} · ${world.getDistrictName(px, pz)}`;
  }

  // === BULLET TRACERS, WEAPONS, 5-STAR POLICE, NOLT CHAUFFEUR & COMPANION ===
  const bullets = [];
  const bulletGeo = new T.SphereGeometry(0.08, 6, 5);
  const bulletMat = new T.MeshBasicMaterial({ color: 0xfef08a });
  for (let i = 0; i < 24; i++) {
    const bm = new T.Mesh(bulletGeo, bulletMat);
    bm.visible = false;
    scene.add(bm);
    bullets.push({ mesh: bm, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, fromPolice: false, dmg: 35 });
  }
  let bulletCursor = 0;
  let fireCooldown = 0;

  function spawnBullet(x, y, z, dx, dy, dz, fromPolice = false, dmg = 35) {
    const b = bullets[bulletCursor];
    bulletCursor = (bulletCursor + 1) % bullets.length;
    b.x = x; b.y = y; b.z = z;
    b.vx = dx * 68; b.vy = dy * 68; b.vz = dz * 68;
    b.life = 0.75;
    b.fromPolice = fromPolice;
    b.dmg = dmg;
    b.mesh.position.set(x, y, z);
    b.mesh.visible = true;
  }

  // Dodgeable glowing tracer missiles for airspace helicopter chases
  const airMissiles = [];
  const missileGeo = new T.SphereGeometry(0.45, 8, 6);
  const missileMat = new T.MeshBasicMaterial({ color: 0xf97316 });
  for (let i = 0; i < 12; i++) {
    const mm = new T.Mesh(missileGeo, missileMat);
    mm.visible = false;
    scene.add(mm);
    airMissiles.push({ mesh: mm, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });
  }
  let missileCursor = 0;

  function spawnAirMissile(x, y, z, targetX, targetY, targetZ) {
    const m = airMissiles[missileCursor];
    missileCursor = (missileCursor + 1) % airMissiles.length;
    const dx = targetX - x;
    const dy = targetY - y;
    const dz = targetZ - z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const spd = 34; // Intentionally dodgeable relative to plane cruising speed!
    m.x = x; m.y = y; m.z = z;
    m.vx = (dx / len) * spd;
    m.vy = (dy / len) * spd;
    m.vz = (dz / len) * spd;
    m.life = 4.2;
    m.mesh.position.set(x, y, z);
    m.mesh.visible = true;
    sound.playMissileLaunch();
  }

  // Player RPG-7 & Lock-On AA Homing Rockets pool
  const playerRockets = [];
  const pRocketGeo = new T.CylinderGeometry(0.11, 0.16, 1.05, 8);
  pRocketGeo.rotateX(Math.PI / 2);
  const pRocketMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xf97316, emissiveIntensity: 1.4 });
  for (let i = 0; i < 10; i++) {
    const rm = new T.Mesh(pRocketGeo, pRocketMat);
    rm.visible = false;
    scene.add(rm);
    playerRockets.push({ mesh: rm, active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, homing: false, target: null });
  }
  let pRocketCursor = 0;

  function findLockTarget(ox, oy, oz) {
    let best = null;
    let bestD = 160;
    const cands = [
      ...(world.policeHelis || []),
      ...(world.airHelis || []),
      ...(world.flyablePlanes || []),
    ];
    for (const c of cands) {
      if (!c) continue;
      if ('active' in c && !c.active) continue;
      if (c.downTimer > 0) continue;
      const d = Math.hypot(c.x - ox, (c.y || 0) - oy, c.z - oz);
      if (d < bestD && d > 4) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  function triggerExplosion(x, y, z, radius = 14) {
    sound.playExplosion();
    crashShake = Math.min(1.0, crashShake + 0.9);
    crashFlash = Math.min(1.0, crashFlash + 0.65);
    for (let i = 0; i < 28; i++) {
      const col = i % 3 === 0 ? 0xfbbf24 : (i % 2 === 0 ? 0xf97316 : 0x1e293b);
      world.spawnParticle(
        x + (Math.random() - 0.5) * 2.2,
        y + 0.8 + Math.random() * 1.4,
        z + (Math.random() - 0.5) * 2.2,
        (Math.random() - 0.5) * 14,
        3.5 + Math.random() * 9.5,
        (Math.random() - 0.5) * 14,
        col,
        0.65 + Math.random() * 0.65,
        0.85 + Math.random() * 0.85
      );
    }
    if (Math.hypot(player.x - x, player.z - z) < radius) {
      if (activeCar) {
        activeCar.health = Math.max(0, activeCar.health - 55);
        if (activeCar.health <= 0) activeCar.wrecked = true;
      } else if (!activeInterior) {
        applyPlayerDamage(45, 'Explosion Blast');
      }
    }
    for (const arr of [world.cars, world.policePatrols]) {
      for (const v of arr) {
        const d = Math.hypot(v.x - x, v.z - z);
        if (d < radius && d > 0.5) {
          const sx = (v.x - x) / d;
          const sz = (v.z - z) / d;
          if (v.isPoliceUnit) {
            v.vx = sx * 14;
            v.vz = sz * 14;
            v.speed = -4;
          }
          if ('health' in v && v !== activeCar) {
            v.health = Math.max(0, v.health - 85);
            if (v.health <= 0) v.wrecked = true;
            if (v.isFuelTanker && !v.exploded && v.fuseTimer <= 0) v.fuseTimer = 1.6;
            if (v.isLogHauler && !v.logsSpilled) spillLogsFromTruck(v);
          }
        }
      }
    }
    for (const arr of [world.npcs, world.policeOfficers]) {
      for (const a of arr) {
        if (!a.dead && !a.companionActive && Math.hypot(a.x - x, a.z - z) < radius * 0.85) {
          hitActor(a, 120, a.isCop ? 'Explosive Attack on Police' : 'Explosive Blast');
        }
      }
    }
  }

  function spillLogsFromTruck(tc) {
    if (!tc || tc.logsSpilled) return;
    tc.logsSpilled = true;
    sound.playLogCrash();
    let placed = 0;
    const perpX = Math.cos(tc.heading || 0);
    const perpZ = -Math.sin(tc.heading || 0);
    const fwdX = Math.sin(tc.heading || 0);
    const fwdZ = Math.cos(tc.heading || 0);
    for (const lg of world.spilledLogs || []) {
      if (placed >= 6) break;
      if (lg.active) continue;
      const spread = (placed - 2.5) * 2.2;
      const back = -1.5 - (placed % 2) * 2.4;
      const lx = tc.x + fwdX * back + perpX * spread;
      const lz = tc.z + fwdZ * back + perpZ * spread;
      const ly = surfaceHeightAt(lx, lz);
      lg.active = true;
      lg.x = lx;
      lg.y = ly;
      lg.z = lz;
      lg.yaw = (tc.heading || 0) + (Math.random() - 0.5) * 0.9;
      lg.mesh.position.set(lx, ly + 0.35, lz);
      lg.mesh.rotation.set(0, lg.yaw, 0);
      lg.mesh.visible = true;
      lg.collider = { minX: lx - 2.2, maxX: lx + 2.2, minZ: lz - 0.85, maxZ: lz + 0.85 };
      placed += 1;
    }
    say('Timber logs spilled across the road — pursuers blocked!');
  }

  let roadblockCursor = 0;
  function deployRoadblocksAhead(px, pz, heading) {
    const pool = world.roadblocks || [];
    if (!pool.length) return;
    const activeCount = pool.filter((r) => r.active).length;
    if (activeCount >= 4) return;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const rx = Math.cos(heading);
    const rz = -Math.sin(heading);
    const dist = 54;
    for (let i = 0; i < 2; i++) {
      const rb = pool[roadblockCursor];
      roadblockCursor = (roadblockCursor + 1) % pool.length;
      const bx = T.MathUtils.clamp(px + fx * dist + rx * (i === 0 ? -4.2 : 4.2), -980, 980);
      const bz = T.MathUtils.clamp(pz + fz * dist + rz * (i === 0 ? -4.2 : 4.2), -980, 980);
      if (!isWalkableLand(bx, bz)) continue;
      const by = surfaceHeightAt(bx, bz);
      rb.active = true;
      rb.x = bx;
      rb.y = by;
      rb.z = bz;
      rb.yaw = heading + (i === 0 ? 0.25 : -0.25);
      rb.mesh.position.set(bx, by, bz);
      rb.mesh.rotation.set(0, rb.yaw, 0);
      rb.mesh.visible = true;
      rb.collider = { minX: bx - 2.5, maxX: bx + 2.5, minZ: bz - 1.1, maxZ: bz + 1.1 };
    }
  }

  function clearRoadblocks() {
    for (const rb of world.roadblocks || []) {
      rb.active = false;
      rb.mesh.visible = false;
      rb.collider = null;
    }
  }

  function sayPoliceQuiet(msg, minGap = 8.0) {
    if (policeNotifyCd <= 0) {
      policeNotifyCd = minGap;
      say(msg);
    }
  }

  function addCrime(pts, charge, forcedCityId = null, maxStars = 5) {
    if (state.inPrison) return;
    const cityObj = forcedCityId
      ? world.cities.find((c) => c.id === forcedCityId)
      : world.getCityAt(player.x, player.z);
    const cid = cityObj ? cityObj.id : 'capital';
    lastCrimeCityId = cid;
    if (charge && !state.charges.includes(charge)) state.charges.push(charge);

    const maxScoreByCap = maxStars <= 1 ? 35 : maxStars === 2 ? 78 : maxStars === 3 ? 132 : maxStars === 4 ? 198 : 300;
    state.wantedScore = Math.min(maxScoreByCap, Math.min(300, (state.wantedScore || 0) + pts));
    state.evadeProgress = 0;
    policeSearchActive = false;
    policeStealthFromTaxi = false;
    taxiDropoffSafeCd = 0;
    lastKnownX = player.x;
    lastKnownZ = player.z;
    const prev = state.wanted;
    let next = 0;
    if (state.wantedScore >= 210) next = 5;
    else if (state.wantedScore >= 140) next = 4;
    else if (state.wantedScore >= 85) next = 3;
    else if (state.wantedScore >= 40) next = 2;
    else if (state.wantedScore >= 12) next = 1;
    state.wanted = Math.min(maxStars, Math.max(prev, next));

    // Save 12-hour (half game day) memory record for THIS city!
    state.cityCrimes[cid] = {
      wanted: state.wanted,
      wantedScore: state.wantedScore,
      charges: [...state.charges],
      expireAtHours: (state.totalHours || 0) + 12,
    };

    // Delayed Dispatch if NO police unit is close (<38m); Immediate chase if cop nearby!
    let nearCop = Infinity;
    for (const pc of world.policePatrols) {
      if (pc.cityId === cid) nearCop = Math.min(nearCop, Math.hypot(pc.x - player.x, pc.z - player.z));
    }
    for (const cop of world.policeOfficers) {
      if (!cop.dead && cop.cityId === cid) nearCop = Math.min(nearCop, Math.hypot(cop.x - player.x, cop.z - player.z));
    }
    if (prev === 0) arrestGraceTimer = Math.max(arrestGraceTimer, 4.0);
    else arrestGraceTimer = Math.max(arrestGraceTimer, 2.2);
    if (nearCop > 38 && prev === 0) {
      dispatchTimer = 6.5 + Math.random() * 2.5;
      sayPoliceQuiet(`Crime reported in ${cityObj ? cityObj.name : cid} — Police dispatched soon!`, 8.5);
    } else if (state.wanted > prev) {
      dispatchTimer = 0;
      sayPoliceQuiet(
        state.wanted >= 5
          ? 'WANTED ★★★★★ — Police Tank & Helicopter Deployed!'
          : `WANTED ${'★'.repeat(state.wanted)} in ${cityObj ? cityObj.name : cid} — Leave city to escape!`,
        8.0
      );
    }
    updateHud();
  }

  function triggerWasted(cause = 'Critical Injury') {
    if (state.inPrison) return;
    closeAllModals();
    if (activeCar) { activeCar.occupied = false; activeCar = null; $('drive-hud').classList.add('hidden'); $('car-btns').classList.add('hidden'); }
    if (activeBike) { activeBike.occupied = false; activeBike = null; $('bike-btns').classList.add('hidden'); }
    if (activeShip) { activeShip.occupied = false; activeShip = null; $('ship-btns').classList.add('hidden'); }
    if (activePlane) { activePlane.occupied = false; activePlane = null; $('plane-btns').classList.add('hidden'); $('drive-hud').classList.add('hidden'); $('alt-row').classList.add('hidden'); }
    if (activeHeli) { activeHeli.occupied = false; activeHeli = null; $('plane-btns').classList.add('hidden'); $('drive-hud').classList.add('hidden'); $('alt-row').classList.add('hidden'); }
    state.hp = 100;
    state.wanted = 0;
    state.wantedScore = 0;
    state.evadeProgress = 0;
    dispatchTimer = 0;
    // Revive safely outside Novaterra Hospital / Central Plaza with cash intact
    warpTo(-18, -14, `WASTED (${cause}) — Revived at Novaterra Medical Center!`);
    player.group.visible = true;
    player.group.scale.set(1, 1, 1);
    player.group.rotation.set(0, 0, 0);
    updateHud();
    save();
  }

  function applyPlayerDamage(amt, cause = 'Police Engagement') {
    if (state.inPrison || !$('court-modal').classList.contains('hidden')) return;
    // Tougher damage scaling so avatar can die, but not too quickly!
    state.hp = Math.max(0, state.hp - amt);
    crashFlash = Math.min(1, crashFlash + 0.38);
    updateHud();
    if (state.hp <= 0) {
      triggerWasted(cause);
    }
  }

  function hitActor(actor, dmg, chargeLabel) {
    if (!actor || actor.dead) return;
    actor.hp -= dmg;
    actor.hitCd = 0.3;
    world.spawnParticle(actor.x, 1.1, actor.z, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, 0xef4444, 0.35, 0.45);
    if (actor.hp <= 0) {
      actor.dead = true;
      actor.respawnTimer = 26;
      addCrime(actor.isCop ? 60 : 42, chargeLabel);
    } else {
      actor.knockTimer = 1.6;
      addCrime(24, chargeLabel);
    }
  }

  function fireWeapon() {
    if (activeCar || activePlane || activeBike || activeShip || skydiving || elevatorRide) return;
    if (!isWeaponEquipped() || fireCooldown > 0) return;
    const eq = state.equippedItem;
    if (eq === 'baton') {
      fireCooldown = 0.38;
      sound.playShot('baton');
      player.ar.rotation.x = -1.65;
      for (const arr of [world.npcs, world.policeOfficers]) {
        for (const a of arr) {
          if (a.dead || a.companionActive) continue;
          if (Math.hypot(a.x - player.x, a.z - player.z) < 2.9) {
            hitActor(a, 45, a.isCop ? 'Assaulting a Police Officer' : 'Street Assault');
          }
        }
      }
      return;
    }

    let fx, fz, fy = 0;
    if (activeInterior) {
      fx = -Math.sin(camYaw);
      fz = -Math.cos(camYaw);
    } else {
      fx = Math.sin(player.heading);
      fz = Math.cos(player.heading);
    }

    if (eq === 'rpg7' || eq === 'homing') {
      if ((state.inv.rockets || 0) <= 0) {
        say('Out of Rockets! Buy a Heavy Rocket Crate from a back-alley Mafia Dealer.');
        return;
      }
      const isHoming = eq === 'homing';
      const target = isHoming ? findLockTarget(player.x, player.y + 1.5, player.z) : null;
      if (isHoming && !target) {
        say('No aircraft or helicopter in lock-on range (160m)!');
        return;
      }
      state.inv.rockets -= 1;
      fireCooldown = isHoming ? 1.15 : 0.95;
      sound.playShot(eq);
      if (isHoming) sound.playLockTone();
      const rk = playerRockets[pRocketCursor];
      pRocketCursor = (pRocketCursor + 1) % playerRockets.length;
      rk.active = true;
      rk.homing = isHoming;
      rk.target = target;
      rk.x = player.x + fx * 1.1;
      rk.y = player.y + 1.55;
      rk.z = player.z + fz * 1.1;
      const spd = isHoming ? 42 : 38;
      if (target) {
        const dx = target.x - rk.x;
        const dy = (target.y + 1.0) - rk.y;
        const dz = target.z - rk.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        rk.vx = (dx / len) * spd;
        rk.vy = (dy / len) * spd;
        rk.vz = (dz / len) * spd;
      } else {
        rk.vx = fx * spd;
        rk.vy = 1.6;
        rk.vz = fz * spd;
      }
      rk.life = isHoming ? 5.5 : 3.2;
      rk.mesh.position.set(rk.x, rk.y, rk.z);
      rk.mesh.lookAt(rk.x + rk.vx, rk.y + rk.vy, rk.z + rk.vz);
      rk.mesh.visible = true;
      const prevW = state.wanted;
      addCrime(35, isHoming ? 'Anti-Air Missile Launch' : 'RPG-7 Explosive Discharge');
      if (prevW === 0) dispatchTimer = Math.max(dispatchTimer, 6.5 + Math.random() * 2.5);
      updateHud();
      return;
    }

    if ((state.inv.ammo || 0) <= 0) {
      say('Out of Ammo! Buy Ammo Boxes at Novaterra Armory or a Mafia Dealer.');
      return;
    }
    state.inv.ammo -= 1;
    fireCooldown = eq === 'smg' ? 0.12 : (eq === 'm4' ? 0.11 : (eq === 'deagle' ? 0.42 : 0.28));
    const dmg = eq === 'deagle' ? 85 : (eq === 'm4' ? 48 : (eq === 'smg' ? 36 : 54));
    sound.playShot(eq);
    updateHud();

    spawnBullet(player.x + fx * 0.7, player.y + 1.38, player.z + fz * 0.7, fx, fy, fz, false, dmg);
    const prevW = state.wanted;
    addCrime(eq === 'deagle' || eq === 'm4' ? 18 : 14, 'Unlawful Weapon Discharge');
    if (prevW === 0) dispatchTimer = Math.max(dispatchTimer, 6.5 + Math.random() * 2.5);
  }

  function updateBullets(dt) {
    for (const b of bullets) {
      if (!b.mesh.visible) continue;
      b.life -= dt;
      if (b.life <= 0) { b.mesh.visible = false; continue; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      if (b.fromPolice) {
        if (!activeInterior && Math.hypot(b.x - player.x, b.z - player.z) < (activeCar ? 1.85 : 0.9)) {
          b.mesh.visible = false;
          if (activeCar) {
            // Very low bullet damage to car body per request!
            activeCar.health = Math.max(0, activeCar.health - 0.9);
            if (activeCar.health <= 0 && !activeCar.wrecked) {
              activeCar.wrecked = true;
              sound.playEngineStall();
              say('Car disabled by gunfire!');
            }
          } else {
            applyPlayerDamage(b.dmg > 12 ? 12 : 4.5, 'Police Gunfire');
          }
        }
      } else {
        let hit = false;
        for (const arr of [world.npcs, world.policeOfficers]) {
          for (const a of arr) {
            if (a.dead || a.companionActive) continue;
            if (Math.hypot(b.x - a.x, b.z - a.z) < 0.95) {
              hitActor(a, b.dmg, a.isCop ? 'Attacking Police Officer' : 'Aggravated Assault');
              hit = true;
              break;
            }
          }
          if (hit) break;
        }
        if (hit) b.mesh.visible = false;
      }
    }
    // Update dodgeable airspace missiles with smoke trails!
    for (const m of airMissiles) {
      if (!m.mesh.visible) continue;
      m.life -= dt;
      if (m.life <= 0) { m.mesh.visible = false; continue; }
      // Mild gentle guidance only early so banking/turning dodges easily!
      if (activePlane && m.life > 3.1) {
        const dx = activePlane.x - m.x;
        const dy = (activePlane.y + 1.0) - m.y;
        const dz = activePlane.z - m.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        m.vx = T.MathUtils.lerp(m.vx, (dx / len) * 34, dt * 0.65);
        m.vy = T.MathUtils.lerp(m.vy, (dy / len) * 34, dt * 0.65);
        m.vz = T.MathUtils.lerp(m.vz, (dz / len) * 34, dt * 0.65);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.mesh.position.set(m.x, m.y, m.z);
      if (Math.random() < 0.55) {
        world.spawnParticle(m.x, m.y, m.z, 0, 0.2, 0, 0xfbbf24, 0.36, 0.72);
      }
      if (activePlane && Math.hypot(m.x - activePlane.x, m.y - (activePlane.y + 1.0), m.z - activePlane.z) < 3.4) {
        m.mesh.visible = false;
        activePlane.health = Math.max(20, activePlane.health - 9);
        crashShake = Math.min(0.7, crashShake + 0.45);
        sound.playCrash(0.55);
        world.spawnParticle(m.x, m.y, m.z, 0, 1.5, 0, 0xf97316, 0.5, 1.5);
        sayPoliceQuiet('Missile grazed your wing! Bank or climb to evade!', 5.0);
      }
    }

    // Update Player RPG-7 & Lock-On AA Homing Rockets!
    for (const rk of playerRockets) {
      if (!rk.active) continue;
      rk.life -= dt;
      if (rk.life <= 0) {
        rk.active = false;
        rk.mesh.visible = false;
        triggerExplosion(rk.x, rk.y, rk.z, 13);
        continue;
      }
      if (rk.homing && rk.target) {
        const tgt = rk.target;
        const dx = tgt.x - rk.x;
        const dy = (tgt.y + 1.0) - rk.y;
        const dz = tgt.z - rk.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const spd = 46;
        rk.vx = (dx / dist) * spd;
        rk.vy = (dy / dist) * spd;
        rk.vz = (dz / dist) * spd;
        if (dist < 4.5) {
          rk.active = false;
          rk.mesh.visible = false;
          triggerExplosion(tgt.x, tgt.y, tgt.z, 16);
          if ('downTimer' in tgt) {
            tgt.downTimer = 28;
            tgt.active = false;
            tgt.group.visible = false;
            say('Direct AA Missile Hit! Police helicopter downed!');
          } else {
            say('Direct AA Missile Hit on target!');
          }
          continue;
        }
      } else {
        rk.vy -= 1.8 * dt;
      }
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;
      rk.z += rk.vz * dt;
      rk.mesh.position.set(rk.x, rk.y, rk.z);
      rk.mesh.lookAt(rk.x + rk.vx, rk.y + rk.vy, rk.z + rk.vz);
      if (Math.random() < 0.7) {
        world.spawnParticle(rk.x, rk.y, rk.z, 0, 0.3, 0, 0xd6d3d1, 0.42, 0.72);
      }
      const gy = surfaceHeightAt(rk.x, rk.z);
      let impact = rk.y <= gy + 0.35;
      if (!impact && !rk.homing) {
        for (const arr of [world.cars, world.policePatrols, world.policeTanks || []]) {
          for (const v of arr) {
            if (!v || (v.active === false && !v.variant)) continue;
            if (Math.hypot(rk.x - v.x, rk.z - v.z) < 2.6 && Math.abs(rk.y - ((v.y || 0) + 1.2)) < 2.2) {
              impact = true;
              break;
            }
          }
          if (impact) break;
        }
      }
      if (impact) {
        rk.active = false;
        rk.mesh.visible = false;
        triggerExplosion(rk.x, rk.y, rk.z, 15);
      }
    }
  }

  function updatePoliceAndHeli(dt) {
    const tx = activeHeli ? activeHeli.x : (activePlane ? activePlane.x : (activeCar ? activeCar.x : player.x));
    const tz = activeHeli ? activeHeli.z : (activePlane ? activePlane.z : (activeCar ? activeCar.z : player.z));
    const pxSpeed = activeCar ? Math.abs(activeCar.speed) : (activeHeli ? Math.abs(activeHeli.speed) : 0);
    const blinkA = Math.sin(elapsed * 16) > 0;

    // 1. Check Per-City Territory & 12-Game-Hour Memory!
    const curCity = world.getCityAt(tx, tz);
    const newCityId = curCity ? curCity.id : null;
    if (newCityId !== activeCityId) {
      // Save old city's wanted status if active
      if (activeCityId && state.wanted > 0) {
        state.cityCrimes[activeCityId] = {
          wanted: state.wanted,
          wantedScore: state.wantedScore,
          charges: [...state.charges],
          expireAtHours: (state.totalHours || 0) + 12,
        };
        say(`Left ${activeCityId.toUpperCase()} border — local police halted chase!`);
      }
      activeCityId = newCityId;
      // Restore wanted status if entering a city that remembers us within 12h!
      const rec = newCityId ? state.cityCrimes[newCityId] : null;
      if (rec && (state.totalHours || 0) < rec.expireAtHours && rec.wanted > 0) {
        state.wanted = rec.wanted;
        state.wantedScore = rec.wantedScore;
        state.charges = [...(rec.charges || [])];
        state.evadeProgress = 0;
        dispatchTimer = 0;
        say(`Recognized in ${curCity.name}! Police resumed pursuit!`);
      } else {
        if (rec) delete state.cityCrimes[newCityId];
        state.wanted = 0;
        state.wantedScore = 0;
        state.evadeProgress = 0;
        dispatchTimer = 0;
      }
      updateHud();
    }
    // Clean expired 12-hour city memory entries
    for (const cid of Object.keys(state.cityCrimes)) {
      if ((state.totalHours || 0) >= state.cityCrimes[cid].expireAtHours) {
        delete state.cityCrimes[cid];
      }
    }

    if (dispatchTimer > 0) {
      dispatchTimer = Math.max(0, dispatchTimer - dt);
      if (dispatchTimer === 0 && state.wanted > 0) {
        say('Police dispatch arrived — Pursuit active!');
      }
    }

    if (arrestGraceTimer > 0) arrestGraceTimer = Math.max(0, arrestGraceTimer - dt);
    const wanted = (dispatchTimer > 0) ? 0 : state.wanted;
    let nearestDist = 999;
    let beingPinnedByPolice = false;

    if (policeNotifyCd > 0) policeNotifyCd = Math.max(0, policeNotifyCd - dt);
    if (policeBumpCrimeCd > 0) policeBumpCrimeCd = Math.max(0, policeBumpCrimeCd - dt);
    if (taxiDropoffSafeCd > 0) taxiDropoffSafeCd = Math.max(0, taxiDropoffSafeCd - dt);

    // Taxi stealth: police CANNOT detect the player inside Nolt Taxi OR after drop-off!
    // They instead circle & search around the player's last known car/spot until stars fade.
    const inNoltRide = world.noltTaxi.phase === 'driving';
    const playerHiddenFromPolice = inNoltRide || policeStealthFromTaxi || policeSearchActive;
    if (wanted > 0 && !playerHiddenFromPolice && !activeInterior) {
      lastKnownX = tx;
      lastKnownZ = tz;
    }
    const searchX = lastPlayerCar && (inNoltRide || policeStealthFromTaxi) ? lastPlayerCar.x : lastKnownX;
    const searchZ = lastPlayerCar && (inNoltRide || policeStealthFromTaxi) ? lastPlayerCar.z : lastKnownZ;

    // 2. City-Scoped Police Patrol Cruisers (Solid non-sticky bounce, road-grid patrol, return to station & dismount!)
    const allUnits = world.policePatrols;
    for (let pi = 0; pi < allUnits.length; pi++) {
      const pc = allUnits[pi];
      if (pc.shootCd > 0) pc.shootCd -= dt;
      if (pc.hitCd > 0) pc.hitCd = Math.max(0, pc.hitCd - dt);
      const isThisCity = activeCityId === pc.cityId || (playerHiddenFromPolice && Math.hypot(searchX - pc.cityCx, searchZ - pc.cityCz) <= pc.cityRadius + 24);
      const chasing = wanted > 0 && isThisCity && !activeInterior && !state.inPrison && !activePlane && !activeHeli;
      const searchingOldCar = chasing && playerHiddenFromPolice;
      if (chasing) pc.returning = true;
      if (pc.policeBarL) pc.policeBarL.emissiveIntensity = (chasing && blinkA) ? 2.4 : 0.15;
      if (pc.policeBarR) pc.policeBarR.emissiveIntensity = (chasing && !blinkA) ? 2.4 : 0.15;

      let goalX, goalZ, targetSpd;
      if (searchingOldCar) {
        // Circle around the old car / last known spot searching for the suspect!
        const ang = elapsed * 0.68 + pi * 2.1;
        goalX = searchX + Math.cos(ang) * 14.5;
        goalZ = searchZ + Math.sin(ang) * 14.5;
        targetSpd = 10.5;
        pc.dismounted = false;
      } else if (chasing) {
        // Tactical GTA-style box-in standoff arc (never aim directly into the center of player's car!)
        const flankAng = (pi * 2.094) + elapsed * 0.22;
        const rawD = Math.hypot(tx - pc.x, tz - pc.z);
        const standoffR = activeCar ? 9.5 : 7.5;
        goalX = rawD > 16 ? tx : tx + Math.cos(flankAng) * standoffR;
        goalZ = rawD > 16 ? tz : tz + Math.sin(flankAng) * standoffR;
        const d = Math.hypot(tx - pc.x, tz - pc.z);
        nearestDist = Math.min(nearestDist, d);
        targetSpd = rawD > 16 ? Math.min(pc.maxSpeed * 0.90, 29 + wanted * 4.2) : (rawD > standoffR + 1.5 ? 11 : 0);

        // Realistic non-sticky bumper impulse when police cruiser collides with player car!
        if (activeCar && d < 4.6 && pc.hitCd <= 0) {
          pc.hitCd = 1.6;
          arrestGraceTimer = Math.max(arrestGraceTimer, 3.0);
          const sepX = (activeCar.x - pc.x) / (d || 1);
          const sepZ = (activeCar.z - pc.z) / (d || 1);
          activeCar.x += sepX * 1.1;
          activeCar.z += sepZ * 1.1;
          pc.x -= sepX * 1.65;
          pc.z -= sepZ * 1.65;
          pc.speed = -5.8;
          pc.vx = -sepX * 9.5;
          pc.vz = -sepZ * 9.5;
          activeCar.health = Math.max(0, activeCar.health - 1.2);
          crashShake = Math.min(0.55, crashShake + 0.34);
          world.spawnParticle(pc.x + sepX * 1.6, pc.y + 0.65, pc.z + sepZ * 1.6, -sepX * 3, 2.2, -sepZ * 3, 0xfbbf24, 0.32, 0.35);
          sound.playCrash(0.45);
        }
        // Dismounted visible officer steps out with solid separation & tactical shooting distance!
        const dmCop = (world.dismountedCops || [])[pi];
        if (d < 24 && Math.abs(pc.speed) < 4.5 && !playerHiddenFromPolice) {
          pc.dismounted = true;
          if (dmCop) {
            if (!dmCop.active) {
              dmCop.active = true;
              dmCop.x = pc.x + Math.cos(pc.heading) * 2.4;
              dmCop.z = pc.z - Math.sin(pc.heading) * 2.4;
              dmCop.vx = 0; dmCop.vz = 0; dmCop.vy = 0; dmCop.knockTimer = 0;
              dmCop.y = surfaceHeightAt(dmCop.x, dmCop.z);
              dmCop.group.visible = true;
            }
            if (dmCop.knockTimer > 0) {
              dmCop.knockTimer -= dt;
              dmCop.x += (dmCop.vx || 0) * dt;
              dmCop.z += (dmCop.vz || 0) * dt;
              dmCop.vx = (dmCop.vx || 0) * Math.exp(-3.6 * dt);
              dmCop.vz = (dmCop.vz || 0) * Math.exp(-3.6 * dt);
              const kRatio = Math.max(0, dmCop.knockTimer / (dmCop.knockMax || 1.4));
              dmCop.group.rotation.set(-Math.PI / 2 * Math.min(1, kRatio * 2.4), dmCop.heading, (dmCop.knockSpin || 0.3) * kRatio);
              dmCop.group.position.set(dmCop.x, surfaceHeightAt(dmCop.x, dmCop.z) + 0.24, dmCop.z);
            } else {
              const cdx = tx - dmCop.x;
              const cdz = tz - dmCop.z;
              const cd = Math.hypot(cdx, cdz) || 1;
              dmCop.heading = Math.atan2(cdx, cdz);
              if (cd > 7.2) {
                dmCop.x += (cdx / cd) * 4.2 * dt;
                dmCop.z += (cdz / cd) * 4.2 * dt;
                const sw = Math.sin(elapsed * 11) * 0.45;
                if (dmCop.ll) dmCop.ll.rotation.x = sw;
                if (dmCop.lr) dmCop.lr.rotation.x = -sw;
              } else if (cd < 4.8) {
                // Step back smoothly — NEVER glue to player or car!
                dmCop.x -= (cdx / cd) * 2.8 * dt;
                dmCop.z -= (cdz / cd) * 2.8 * dt;
              }
              const dmVeh = resolveCircleVsAllVehicles(dmCop.x, dmCop.z, dmCop.y || 0, 0.65, null, false);
              dmCop.x = dmVeh.x;
              dmCop.z = dmVeh.z;
              dmCop.y = surfaceHeightAt(dmCop.x, dmCop.z);
              dmCop.group.position.set(dmCop.x, dmCop.y, dmCop.z);
              dmCop.group.rotation.set(0, dmCop.heading, 0);
              dmCop.shootCd -= dt;
              if (cd < 26 && dmCop.shootCd <= 0) {
                dmCop.shootCd = 1.9;
                spawnBullet(dmCop.x, dmCop.y + 1.35, dmCop.z, cdx / cd, 0, cdz / cd, true, 5);
              }
            }
          } else if (pc.shootCd <= 0) {
            pc.shootCd = 2.4;
            const dxS = tx - pc.x;
            const dzS = tz - pc.z;
            const lS = Math.hypot(dxS, dzS) || 1;
            spawnBullet(pc.x + (dxS / lS) * 1.6, pc.y + 1.25, pc.z + (dzS / lS) * 1.6, dxS / lS, 0, dzS / lS, true, 5);
          }
        } else {
          pc.dismounted = false;
          if (dmCop && dmCop.active) {
            dmCop.active = false;
            dmCop.group.visible = false;
          }
        }

        if (d < (activeCar ? 6.2 : 4.2) && pxSpeed < 2.2 && !activePlane && !activeShip && !activeHeli) {
          beingPinnedByPolice = true;
        }
      } else if (pc.returning) {
        // Drive smoothly BACK to Police Station when stars clear!
        goalX = pc.stationX ?? pc.homeX;
        goalZ = pc.stationZ ?? pc.homeZ;
        const dHome = Math.hypot(goalX - pc.x, goalZ - pc.z);
        targetSpd = dHome > 4 ? 11.5 : 0;
        if (dHome < 5.5) pc.returning = false;
      } else {
        // Road-only rectangular patrol (NEVER drives across plazas or grass!)
        const wps = pc.roadWps;
        const wp = wps && wps.length ? wps[pc.wpIdx % wps.length] : { x: pc.cityCx + 34, z: pc.cityCz };
        goalX = wp.x;
        goalZ = wp.z;
        if (Math.hypot(goalX - pc.x, goalZ - pc.z) < 4.5 && wps) {
          pc.wpIdx = (pc.wpIdx + 1) % wps.length;
        }
        targetSpd = 8.2;
      }

      const dx = goalX - pc.x;
      const dz = goalZ - pc.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.8) {
        const desH = Math.atan2(dx, dz);
        let diff = desH - pc.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pc.heading += diff * Math.min(1, dt * 4.2);
      }
      pc.speed = T.MathUtils.damp(pc.speed, targetSpd, 4.5, dt);
      let nx = pc.x + (Math.sin(pc.heading) * pc.speed + (pc.vx || 0)) * dt;
      let nz = pc.z + (Math.cos(pc.heading) * pc.speed + (pc.vz || 0)) * dt;
      pc.vx = (pc.vx || 0) * Math.pow(0.08, dt);
      pc.vz = (pc.vz || 0) * Math.pow(0.08, dt);

      // Keep every police car strictly inside its OWN city boundary!
      const dcX = nx - pc.cityCx;
      const dcZ = nz - pc.cityCz;
      const dcDist = Math.hypot(dcX, dcZ);
      if (dcDist > pc.cityRadius + 8) {
        nx = pc.cityCx + (dcX / dcDist) * (pc.cityRadius + 8);
        nz = pc.cityCz + (dcZ / dcDist) * (pc.cityRadius + 8);
        pc.heading += 1.4;
      }
      const colP = resolveRectColliders(nx, nz, 1.35, [...world.getCollidersNear(nx, nz), ...getDynamicWorldColliders()]);
      if (isWalkableLand(colP.x, colP.z)) {
        if (colP.hit) pc.speed *= 0.35;
        pc.x = colP.x;
        pc.z = colP.z;
      } else {
        pc.heading += 1.2;
      }

      // Solid Police-vs-Police & Police-vs-Traffic separation so vehicles NEVER overlap!
      for (let pj = 0; pj < pi; pj++) {
        const other = allUnits[pj];
        const sx = pc.x - other.x;
        const sz = pc.z - other.z;
        const sd = Math.hypot(sx, sz);
        if (sd < 4.2 && sd > 0.01) {
          const push = (4.2 - sd) * 0.5;
          pc.x += (sx / sd) * push;
          pc.z += (sz / sd) * push;
          other.x -= (sx / sd) * push;
          other.z -= (sz / sd) * push;
        }
      }
      for (const tc of world.trafficCars) {
        const sx = pc.x - tc.x;
        const sz = pc.z - tc.z;
        const sd = Math.hypot(sx, sz);
        const minD = tc.isBus ? 4.8 : 3.6;
        if (sd < minD && sd > 0.01) {
          const push = (minD - sd) * 0.65;
          pc.x += (sx / sd) * push;
          pc.z += (sz / sd) * push;
        }
      }
      // Solid separation vs ALL cars, cruisers, traffic, police bikes & bicycles!
      const pcVeh = resolveCircleVsAllVehicles(pc.x, pc.z, pc.y || 0, 1.38, pc, true);
      if (pcVeh.hit) {
        pc.x = pcVeh.x;
        pc.z = pcVeh.z;
        if (pcVeh.hitObj === activeCar && pc.hitCd <= 0) {
          pc.hitCd = 1.2;
          pc.vx = (pc.vx || 0) + pcVeh.normX * 7.5;
          pc.vz = (pc.vz || 0) + pcVeh.normZ * 7.5;
          pc.speed = -4.2;
        }
      }
      pc.y = surfaceHeightAt(pc.x, pc.z);
      pc.group.position.set(pc.x, pc.y, pc.z);
      pc.group.rotation.y = pc.heading;
      for (const w of pc.wheels) w.rotation.x += pc.speed * dt * 2.2;
    }

    // 2B. Police Pursuit Motorcycles (Flank pursuit, ZERO hood clipping, crash-lean recoil & return to station!)
    const allBikes = world.policeBikes || [];
    for (let bi = 0; bi < allBikes.length; bi++) {
      const pb = allBikes[bi];
      if (pb.shootCd > 0) pb.shootCd -= dt;
      if (pb.hitCd > 0) pb.hitCd = Math.max(0, pb.hitCd - dt);
      const isThisCity = activeCityId === pb.cityId || (playerHiddenFromPolice && Math.hypot(searchX - pb.cityCx, searchZ - pb.cityCz) <= pb.cityRadius + 24);
      const chasing = wanted > 0 && isThisCity && !activeInterior && !state.inPrison && !activePlane && !activeHeli;
      const searchingOldCar = chasing && playerHiddenFromPolice;
      if (chasing) pb.returning = true;
      if (pb.policeBarL) pb.policeBarL.emissiveIntensity = (chasing && blinkA) ? 2.6 : 0.15;
      if (pb.policeBarR) pb.policeBarR.emissiveIntensity = (chasing && !blinkA) ? 2.6 : 0.15;

      // GTA-style sideways crash/skid recovery when knocked by a car or bike!
      if (pb.crashTimer > 0) {
        pb.crashTimer = Math.max(0, pb.crashTimer - dt);
        pb.x += (pb.vx || 0) * dt;
        pb.z += (pb.vz || 0) * dt;
        pb.vx = (pb.vx || 0) * Math.exp(-3.4 * dt);
        pb.vz = (pb.vz || 0) * Math.exp(-3.4 * dt);
        const crashVeh = resolveCircleVsAllVehicles(pb.x, pb.z, pb.y || 0, 0.95, pb, false);
        pb.x = crashVeh.x; pb.z = crashVeh.z;
        const cCol = resolveRectColliders(pb.x, pb.z, 0.85, world.getCollidersNear(pb.x, pb.z));
        pb.x = cCol.x; pb.z = cCol.z;
        pb.y = surfaceHeightAt(pb.x, pb.z);
        pb.group.position.set(pb.x, pb.y, pb.z);
        const lean = Math.min(1, pb.crashTimer / 0.8) * 1.12 * (pb.crashSide || 1);
        pb.group.rotation.set(0, pb.heading, lean);
        if (Math.random() < 0.45) world.spawnParticle(pb.x, pb.y + 0.35, pb.z, 0, 1.1, 0, 0xfbbf24, 0.25, 0.24);
        continue;
      }

      let gx, gz, tspd;
      if (searchingOldCar) {
        const ang = -elapsed * 0.85 + bi * 2.1;
        gx = searchX + Math.cos(ang) * 12.0;
        gz = searchZ + Math.sin(ang) * 12.0;
        tspd = 11.5;
      } else if (chasing) {
        // Flanking arc keeps police motorcycles beside/behind the car — NEVER onto the hood!
        const flankAng = elapsed * 0.48 + bi * 2.4 + 0.9;
        const rawD = Math.hypot(tx - pb.x, tz - pb.z);
        const orbitR = activeCar ? 9.2 : 6.2;
        gx = rawD > 15 ? tx + Math.cos(flankAng) * 3.5 : tx + Math.cos(flankAng) * orbitR;
        gz = rawD > 15 ? tz + Math.sin(flankAng) * 3.5 : tz + Math.sin(flankAng) * orbitR;
        nearestDist = Math.min(nearestDist, rawD);
        tspd = rawD > 14 ? 23 : (rawD > orbitR + 1 ? 10 : 4);
        if (rawD < 22 && pb.shootCd <= 0) {
          pb.shootCd = 2.6;
          spawnBullet(pb.x, pb.y + 1.25, pb.z, (tx - pb.x) / (rawD || 1), 0, (tz - pb.z) / (rawD || 1), true, 4);
        }
        if (rawD < 4.0 && pxSpeed < 2.0 && !activeCar && !activePlane && !activeShip && !activeHeli) beingPinnedByPolice = true;
      } else if (pb.returning) {
        gx = pb.stationX; gz = pb.stationZ;
        const dH = Math.hypot(gx - pb.x, gz - pb.z);
        tspd = dH > 4 ? 12 : 0;
        if (dH < 5.5) pb.returning = false;
      } else {
        const wps = pb.roadWps;
        const wp = wps[pb.wpIdx % wps.length];
        gx = wp.x; gz = wp.z;
        if (Math.hypot(gx - pb.x, gz - pb.z) < 4.5) pb.wpIdx = (pb.wpIdx + 1) % wps.length;
        tspd = 9.5;
      }
      const dx = gx - pb.x;
      const dz = gz - pb.z;
      if (Math.hypot(dx, dz) > 1.5) {
        const desH = Math.atan2(dx, dz);
        let diff = desH - pb.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pb.heading += diff * Math.min(1, dt * 5.2);
      }
      pb.speed = T.MathUtils.damp(pb.speed, tspd, 5, dt);
      const nx = pb.x + (Math.sin(pb.heading) * pb.speed + (pb.vx || 0)) * dt;
      const nz = pb.z + (Math.cos(pb.heading) * pb.speed + (pb.vz || 0)) * dt;
      pb.vx = (pb.vx || 0) * Math.pow(0.08, dt);
      pb.vz = (pb.vz || 0) * Math.pow(0.08, dt);
      const colB = resolveRectColliders(nx, nz, 0.85, world.getCollidersNear(nx, nz));
      if (isWalkableLand(colB.x, colB.z)) { pb.x = colB.x; pb.z = colB.z; }
      // SOLID separation vs ALL cars, cruisers, traffic, other police bikes, bicycles & tanks!
      const pbVeh = resolveCircleVsAllVehicles(pb.x, pb.z, pb.y || 0, 0.92, pb, false);
      if (pbVeh.hit) {
        pb.x = pbVeh.x;
        pb.z = pbVeh.z;
        pb.vx = pbVeh.normX * 7.8;
        pb.vz = pbVeh.normZ * 7.8;
        pb.speed = -3.8;
        if (pbVeh.hitObj === activeCar && pb.hitCd <= 0) {
          pb.hitCd = 1.4;
          pb.crashTimer = 1.15;
          pb.crashSide = (Math.random() < 0.5 ? -1 : 1);
          sound.playScrape();
          world.spawnParticle(pb.x, pb.y + 0.5, pb.z, pbVeh.normX * 3, 2.1, pbVeh.normZ * 3, 0xfbbf24, 0.28, 0.28);
        }
      }
      pb.y = surfaceHeightAt(pb.x, pb.z);
      pb.group.position.set(pb.x, pb.y, pb.z);
      pb.group.rotation.set(0, pb.heading, 0);
      for (const w of pb.wheels) w.rotation.x += pb.speed * dt * 2.5;
    }

    // 3. City-Scoped Police Officers (Tactical spacing, solid separation & GTA knockback/stagger animations!)
    for (let oi = 0; oi < world.policeOfficers.length; oi++) {
      const cop = world.policeOfficers[oi];
      if (cop.hitCd > 0) cop.hitCd -= dt;
      if (cop.shootCd > 0) cop.shootCd -= dt;
      if (cop.dead) {
        cop.x += (cop.vx || 0) * dt;
        cop.z += (cop.vz || 0) * dt;
        cop.vx = (cop.vx || 0) * Math.exp(-3.8 * dt);
        cop.vz = (cop.vz || 0) * Math.exp(-3.8 * dt);
        cop.group.rotation.x = -Math.PI / 2;
        cop.group.position.set(cop.x, surfaceHeightAt(cop.x, cop.z) + 0.24, cop.z);
        cop.respawnTimer -= dt;
        if (cop.respawnTimer <= 0) {
          cop.dead = false;
          cop.hp = 120;
          cop.x = cop.homeX;
          cop.z = cop.homeZ;
          cop.vx = 0; cop.vz = 0; cop.vy = 0;
          cop.group.rotation.set(0, 0, 0);
        }
        continue;
      }
      if (cop.knockTimer > 0) {
        cop.knockTimer -= dt;
        cop.x += (cop.vx || 0) * dt;
        cop.z += (cop.vz || 0) * dt;
        cop.vx = (cop.vx || 0) * Math.exp(-3.2 * dt);
        cop.vz = (cop.vz || 0) * Math.exp(-3.2 * dt);
        cop.vy = (cop.vy || 0) - 18 * dt;
        const gY = surfaceHeightAt(cop.x, cop.z);
        cop.y = Math.max(gY, (cop.y || gY) + cop.vy * dt);
        if (cop.y <= gY + 0.01 && cop.vy < -1.5) {
          cop.vy = -cop.vy * 0.28; // realistic ground bounce!
          world.spawnParticle(cop.x, gY + 0.15, cop.z, 0, 0.9, 0, 0xd6d3d1, 0.35, 0.4);
        }
        const kVeh = resolveCircleVsAllVehicles(cop.x, cop.z, cop.y, 0.65, null, false);
        cop.x = kVeh.x; cop.z = kVeh.z;
        const kMax = cop.knockMax || 1.6;
        const kRem = Math.max(0, cop.knockTimer);
        // Phase 1: tumble back; Phase 2: lie down; Phase 3: smooth push-up rise!
        const fallAmt = kRem > kMax * 0.28 ? Math.min(1, (kMax - kRem) * 4.5 + 0.35) : (kRem / (kMax * 0.28));
        cop.group.position.set(cop.x, cop.y + fallAmt * 0.24, cop.z);
        cop.group.rotation.set(-Math.PI / 2 * fallAmt, cop.knockHeading || cop.heading, (cop.knockSpin || 0.3) * fallAmt);
        if (cop.ll) cop.ll.rotation.x = fallAmt * 0.45;
        if (cop.lr) cop.lr.rotation.x = -fallAmt * 0.35;
        if (cop.knockTimer <= 0) { cop.group.rotation.set(0, cop.heading, 0); cop.vy = 0; }
        continue;
      }

      if (wanted > 0 && (activeCityId === cop.cityId || playerHiddenFromPolice) && !activeInterior && !state.inPrison) {
        const tgtX = playerHiddenFromPolice ? searchX : tx;
        const tgtZ = playerHiddenFromPolice ? searchZ : tz;
        const dx = tgtX - cop.x;
        const dz = tgtZ - cop.z;
        const d = Math.hypot(dx, dz) || 1;
        if (!playerHiddenFromPolice) nearestDist = Math.min(nearestDist, d);
        // Tactical firing standoff (NEVER glue to player's ankles or car tires!)
        const stopR = playerHiddenFromPolice ? 6.5 : (activeCar ? 5.8 : 3.4);
        const tooCloseR = activeCar ? 4.4 : 2.3;
        if (d < 48 && d > stopR) {
          cop.heading = Math.atan2(dx, dz);
          const spd = playerHiddenFromPolice ? 3.2 : (wanted >= 3 ? 5.4 : 4.2);
          const nx = cop.x + (dx / d) * spd * dt;
          const nz = cop.z + (dz / d) * spd * dt;
          const cCol = resolveRectColliders(nx, nz, 0.5, world.getCollidersNear(nx, nz));
          cop.x = cCol.x;
          cop.z = cCol.z;
          const sw = Math.sin(elapsed * 11 + oi) * 0.48;
          cop.ll.rotation.x = sw;
          cop.lr.rotation.x = -sw;
        } else if (d < tooCloseR) {
          // Step back cleanly away from player / car bumper!
          cop.heading = Math.atan2(dx, dz);
          cop.x -= (dx / d) * 3.2 * dt;
          cop.z -= (dz / d) * 3.2 * dt;
          const sw = Math.sin(elapsed * 9 + oi) * 0.3;
          cop.ll.rotation.x = sw;
          cop.lr.rotation.x = -sw;
        } else {
          // Subtle lateral tactical strafe while aiming
          cop.heading = Math.atan2(dx, dz);
          const strafe = (oi % 2 === 0 ? 1 : -1) * 1.15;
          cop.x += (-dz / d) * strafe * dt;
          cop.z += (dx / d) * strafe * dt;
          cop.ll.rotation.x = 0;
          cop.lr.rotation.x = 0;
        }
        if (!playerHiddenFromPolice) {
          if (d < 3.4 && !activeCar && !activePlane && !activeHeli && !activeShip && pxSpeed < 2.2) {
            beingPinnedByPolice = true;
          }
          if (d < 32 && cop.shootCd <= 0 && wanted >= 1) {
            cop.shootCd = 1.65;
            spawnBullet(cop.x, cop.y + 1.35, cop.z, dx / d, 0, dz / d, true, 6);
          }
        }
      } else {
        cop.ll.rotation.x = 0;
        cop.lr.rotation.x = 0;
      }

      // Solid separation vs ALL vehicles so cops NEVER stand inside cars/bikes!
      const copVeh = resolveCircleVsAllVehicles(cop.x, cop.z, cop.y || 0, 0.68, null, false);
      cop.x = copVeh.x;
      cop.z = copVeh.z;
      // Solid squad separation vs other officers so cops spread out naturally!
      for (let oj = 0; oj < oi; oj++) {
        const other = world.policeOfficers[oj];
        if (!other || other.dead) continue;
        const sx = cop.x - other.x;
        const sz = cop.z - other.z;
        const sd = Math.hypot(sx, sz);
        if (sd < 1.25 && sd > 0.001) {
          const push = (1.25 - sd) * 0.5;
          cop.x += (sx / sd) * push;
          cop.z += (sz / sd) * push;
          other.x -= (sx / sd) * push;
          other.z -= (sz / sd) * push;
        }
      }
      cop.y = surfaceHeightAt(cop.x, cop.z);
      cop.group.position.set(cop.x, cop.y, cop.z);
      cop.group.rotation.set(0, cop.heading, 0);
    }

    // 3B. Tactical Police Roadblocks at 3+ Stars!
    if (wanted >= 3 && !state.inPrison && !activeInterior && !playerHiddenFromPolice && !activePlane && !activeHeli) {
      if (Math.random() < dt * 0.28) {
        deployRoadblocksAhead(tx, tz, activeCar ? activeCar.heading : player.heading);
      }
    } else if (wanted === 0) {
      clearRoadblocks();
      for (const dm of world.dismountedCops || []) {
        dm.active = false;
        dm.group.visible = false;
      }
    }

    // 4. 5-Star Police Armored Tanks (2 Heavy Tanks dispatching from & RETURNING smoothly to Police HQ!)
    for (const tank of world.policeTanks || (world.policeTank ? [world.policeTank] : [])) {
      if (!tank) continue;
      if (wanted >= 5 && !state.inPrison && !activeInterior && !playerHiddenFromPolice) {
        if (!tank.active) {
          tank.active = true;
          tank.returning = false;
          tank.group.visible = true;
        }
        const dx = tx - tank.x;
        const dz = tz - tank.z;
        const d = Math.hypot(dx, dz);
        tank.turretYaw = Math.atan2(dx, dz);
        tank.turret.rotation.y = tank.turretYaw - tank.heading;
        const desH = Math.atan2(dx, dz);
        let diff = desH - tank.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        tank.heading += diff * Math.min(1, dt * 1.4);
        if (d > 14) {
          tank.speed = T.MathUtils.damp(tank.speed, 12.8, 2.5, dt);
          tank.x += Math.sin(tank.heading) * tank.speed * dt;
          tank.z += Math.cos(tank.heading) * tank.speed * dt;
        } else tank.speed = 0;
        tank.y = surfaceHeightAt(tank.x, tank.z);
        tank.group.position.set(tank.x, tank.y, tank.z);
        tank.group.rotation.y = tank.heading;
        tank.strobeL.emissiveIntensity = blinkA ? 2.6 : 0.1;
        tank.strobeR.emissiveIntensity = !blinkA ? 2.6 : 0.1;
        tank.shootCd -= dt;
        if (d < 56 && tank.shootCd <= 0) {
          tank.shootCd = 3.2;
          spawnBullet(tank.x + Math.sin(tank.turretYaw) * 4.5, tank.y + 2.2, tank.z + Math.cos(tank.turretYaw) * 4.5, dx / (d || 1), 0, dz / (d || 1), true, 14);
          sound.playCrash(0.6);
          world.spawnParticle(tank.x + Math.sin(tank.turretYaw) * 4.8, tank.y + 2.2, tank.z + Math.cos(tank.turretYaw) * 4.8, 0, 1.2, 0, 0xf97316, 0.45, 1.1);
        }
        nearestDist = Math.min(nearestDist, d);
      } else if (tank.active || tank.returning) {
        tank.active = false;
        tank.returning = true;
        const dx = tank.stationX - tank.x;
        const dz = tank.stationZ - tank.z;
        const dH = Math.hypot(dx, dz);
        if (dH < 5.5) {
          tank.returning = false;
          tank.speed = 0;
          tank.group.visible = false;
        } else {
          const desH = Math.atan2(dx, dz);
          let diff = desH - tank.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          tank.heading += diff * Math.min(1, dt * 1.8);
          tank.speed = T.MathUtils.damp(tank.speed, 10.5, 2.5, dt);
          tank.x += Math.sin(tank.heading) * tank.speed * dt;
          tank.z += Math.cos(tank.heading) * tank.speed * dt;
          tank.y = surfaceHeightAt(tank.x, tank.z);
          tank.group.position.set(tank.x, tank.y, tank.z);
          tank.group.rotation.y = tank.heading;
          tank.strobeL.emissiveIntensity = 0.1;
          tank.strobeR.emissiveIntensity = 0.1;
        }
      }
    }

    // 4B. 5-Star Police Pursuit Helicopters (3 Choppers orbiting & tracking!)
    for (const heli of world.policeHelis || (world.policeHeli ? [world.policeHeli] : [])) {
      if (!heli) continue;
      if (heli.downTimer > 0) {
        heli.downTimer = Math.max(0, heli.downTimer - dt);
        heli.active = false;
        heli.group.visible = false;
        continue;
      }
      if (wanted >= 5 && !state.inPrison) {
        const hTgtX = playerHiddenFromPolice ? searchX : tx;
        const hTgtZ = playerHiddenFromPolice ? searchZ : tz;
        heli.active = true;
        heli.group.visible = true;
        heli.orbitAng += dt * 0.52;
        const oR = heli.orbitR || 18;
        const hx = hTgtX + Math.cos(heli.orbitAng) * oR;
        const hz = hTgtZ + Math.sin(heli.orbitAng) * oR;
        heli.x = T.MathUtils.damp(heli.x, hx, 2.2, dt);
        heli.z = T.MathUtils.damp(heli.z, hz, 2.2, dt);
        heli.y = surfaceHeightAt(hTgtX, hTgtZ) + (heli.altOffset || 25);
        heli.heading = Math.atan2(hTgtX - heli.x, hTgtZ - heli.z);
        heli.group.position.set(heli.x, heli.y, heli.z);
        heli.group.rotation.y = heli.heading;
        heli.group.rotation.x = 0.14;
        heli.mainRotor.rotation.y += dt * 26;
        heli.tailRotor.rotation.x += dt * 32;
        heli.strobeL.emissiveIntensity = blinkA ? 2.6 : 0.1;
        heli.strobeR.emissiveIntensity = !blinkA ? 2.6 : 0.1;
        if (!playerHiddenFromPolice) nearestDist = Math.min(nearestDist, Math.hypot(heli.x - tx, heli.z - tz) * 0.8);
      } else {
        heli.active = false;
        heli.group.visible = false;
      }
    }

    // 5. Airspace Intercept Helicopters (Plane flying over Wanted City → Warning → 2 slower helis + dodgeable missiles!)
    const overWantedCity = !!activePlane && activePlane.airborne && (
      state.wanted > 0 || (activeCityId && state.cityCrimes[activeCityId] && (state.totalHours || 0) < state.cityCrimes[activeCityId].expireAtHours)
    );
    if (overWantedCity && !state.inPrison) {
      if (!airChaseActive) {
        if (airWarningTimer <= 0) {
          airWarningTimer = 5.0;
          sayPoliceQuiet('RESTRICTED AIRSPACE! Police helicopters scrambling in 5s — climb or exit city!', 6.0);
        } else {
          airWarningTimer -= dt;
          if (airWarningTimer <= 0) {
            airChaseActive = true;
            sayPoliceQuiet('Airspace Intercept active! Outrun helicopters & bank to dodge missiles!', 7.0);
            (world.airHelis || []).forEach((ah, idx) => {
              ah.active = true;
              ah.x = activePlane.x - Math.sin(activePlane.heading) * 65 + (idx === 0 ? -24 : 24);
              ah.z = activePlane.z - Math.cos(activePlane.heading) * 65;
              ah.y = Math.max(26, activePlane.y + 4);
              ah.group.visible = true;
              ah.missileCd = 3.2 + idx * 1.8;
            });
          }
        }
      }
    } else {
      airWarningTimer = 0;
      if (airChaseActive) {
        airChaseActive = false;
        (world.airHelis || []).forEach((ah) => { ah.active = false; ah.group.visible = false; });
      }
    }

    for (const ah of world.airHelis || []) {
      if (!ah.active || !activePlane) continue;
      // Trail behind the plane at ~78% plane cruise speed so player can comfortably stay ahead!
      const trailX = activePlane.x - Math.sin(activePlane.heading + ah.offsetAng) * 44;
      const trailZ = activePlane.z - Math.cos(activePlane.heading + ah.offsetAng) * 44;
      const maxHeliSpd = Math.max(20, activePlane.speed * 0.78);
      const dx = trailX - ah.x;
      const dz = trailZ - ah.z;
      const d = Math.hypot(dx, dz) || 1;
      const step = Math.min(d, maxHeliSpd * dt);
      ah.x += (dx / d) * step;
      ah.z += (dz / d) * step;
      ah.y = T.MathUtils.damp(ah.y, Math.max(24, activePlane.y + 3), 1.8, dt);
      ah.heading = Math.atan2(activePlane.x - ah.x, activePlane.z - ah.z);
      ah.group.position.set(ah.x, ah.y, ah.z);
      ah.group.rotation.y = ah.heading;
      ah.group.rotation.x = 0.16;
      ah.mainRotor.rotation.y += dt * 26;
      ah.tailRotor.rotation.x += dt * 32;
      ah.strobeL.emissiveIntensity = blinkA ? 2.6 : 0.1;
      ah.strobeR.emissiveIntensity = !blinkA ? 2.6 : 0.1;
      ah.missileCd -= dt;
      if (ah.missileCd <= 0 && Math.hypot(activePlane.x - ah.x, activePlane.z - ah.z) < 120) {
        ah.missileCd = 4.6 + Math.random() * 1.4;
        spawnAirMissile(ah.x, ah.y - 0.5, ah.z, activePlane.x, activePlane.y + 1.0, activePlane.z);
      }
    }

    if (wanted > 0 && !state.inPrison && !activeInterior && $('court-modal').classList.contains('hidden')) {
      const bustLimit = activeCar ? 4.5 : 3.2;
      if (beingPinnedByPolice && arrestGraceTimer <= 0) {
        bustTimer += dt;
        if (bustTimer >= bustLimit) {
          bustTimer = 0;
          openCourtVerdict();
          return;
        }
      } else {
        bustTimer = Math.max(0, bustTimer - dt * 3.0);
      }

      const evadeRange = wanted >= 5 ? 56 : 36;
      if (playerHiddenFromPolice || activeInterior || activePlane || activeHeli || nearestDist > evadeRange) {
        const evadeRate = playerHiddenFromPolice ? 16.5 : (activeInterior ? 26 : 16);
        state.evadeProgress = Math.min(100, state.evadeProgress + evadeRate * dt);
        if (state.evadeProgress >= 100) {
          const wasHidden = playerHiddenFromPolice;
          state.wanted = 0;
          state.wantedScore = 0;
          state.evadeProgress = 0;
          state.charges = [];
          bustTimer = 0;
          policeSearchActive = false;
          policeStealthFromTaxi = false;
          if (activeCityId && state.cityCrimes[activeCityId]) delete state.cityCrimes[activeCityId];
          say(wasHidden ? 'Police gave up searching your old vehicle — wanted stars cleared!' : 'Active chase lost! Stay low or leave this city.');
        }
      } else {
        state.evadeProgress = Math.max(0, state.evadeProgress - 8 * dt);
      }
      updateHudThrottled();
    } else {
      bustTimer = 0;
      if (dispatchTimer > 0 && state.wanted > 0) updateHudThrottled();
    }

    const anyHeliActive = (world.policeHelis || (world.policeHeli ? [world.policeHeli] : [])).some((h) => h && h.active);
    const prox = playerHiddenFromPolice ? 0.18 : T.MathUtils.clamp(1 - nearestDist / 60, 0, 1);
    sound.updatePoliceAudio(wanted > 0 && !activeInterior && !inNoltRide, prox, anyHeliActive && !activeInterior && !inNoltRide, elapsed);
  }

  function updateNoltTaxi(dt) {
    const nt = world.noltTaxi;
    if (!nt.active) return;

    const advanceAlongRoute = (finalX, finalZ, cruiseSpd, turnRate) => {
      if (!nt.route || nt.route.length === 0) {
        nt.route = [{ x: finalX, z: finalZ }];
        nt.routeIdx = 0;
      }
      const wp = nt.route[Math.min(nt.routeIdx, nt.route.length - 1)];
      const wx = wp.x - nt.x;
      const wz = wp.z - nt.z;
      const wd = Math.hypot(wx, wz);
      if (wd < 6.5 && nt.routeIdx < nt.route.length - 1) {
        nt.routeIdx += 1;
      }
      const curWp = nt.route[Math.min(nt.routeIdx, nt.route.length - 1)];
      const dx = curWp.x - nt.x;
      const dz = curWp.z - nt.z;
      const d = Math.hypot(dx, dz);
      const desH = Math.atan2(dx, dz);
      let diff = desH - nt.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      nt.heading += diff * Math.min(1, dt * turnRate);
      // Slow gently for sharp road turns and final curb arrival!
      const isFinal = nt.routeIdx >= nt.route.length - 1;
      const turnSlow = Math.max(0.45, 1 - Math.abs(diff) * 0.55);
      const targetSpd = isFinal && d < 20 ? Math.max(8, cruiseSpd * 0.5) : cruiseSpd * turnSlow;
      nt.speed = T.MathUtils.damp(nt.speed || 0, targetSpd, 3.2, dt);
      nt.x += Math.sin(nt.heading) * nt.speed * dt;
      nt.z += Math.cos(nt.heading) * nt.speed * dt;
      nt.y = surfaceHeightAt(nt.x, nt.z);
      nt.group.position.set(nt.x, nt.y, nt.z);
      nt.group.rotation.y = nt.heading;
      for (const w of nt.wheels) w.rotation.x += nt.speed * dt * 2.2;
      return Math.hypot(finalX - nt.x, finalZ - nt.z);
    };

    if (nt.phase === 'coming') {
      const distToPlayer = Math.hypot(player.x - nt.x, player.z - nt.z);
      if (distToPlayer < 6.2 && !activeInterior && !activeCar && !activeBike && !activeShip && !activePlane) {
        nt.phase = 'driving';
        nt.route = world.findRoadRoute ? world.findRoadRoute(nt.x, nt.z, nt.targetX, nt.targetZ) : [{ x: nt.targetX, z: nt.targetZ }];
        nt.routeIdx = 0;
        nt.speed = 6;
        player.group.visible = false;
        if (state.wanted > 0) {
          if (!lastPlayerCar) {
            lastKnownX = player.x;
            lastKnownZ = player.z;
          } else {
            lastKnownX = lastPlayerCar.x;
            lastKnownZ = lastPlayerCar.z;
          }
          policeSearchActive = true;
          policeStealthFromTaxi = true;
          say(`Boarded Nolt Ride via roads! Hidden from police — they are searching your old car.`);
        } else {
          say(`Boarded Nolt Ride! Driving smoothly along roads to ${nt.destName}…`);
        }
        updateHud();
        return;
      }
      // Keep final route point synced with player's pickup spot
      if (nt.route && nt.route.length > 0) {
        nt.route[nt.route.length - 1] = { x: player.x, z: player.z };
      }
      advanceAlongRoute(player.x, player.z, 21, 5.2);
    } else if (nt.phase === 'driving') {
      const distToDest = advanceAlongRoute(nt.targetX, nt.targetZ, 23, 5.0);
      player.x = nt.x;
      player.z = nt.z;
      player.y = nt.y;
      if (distToDest < 6.8) {
        nt.active = false;
        nt.phase = 'idle';
        nt.route = [];
        nt.routeIdx = 0;
        nt.speed = 0;
        player.group.visible = true;
        player.x = nt.x + 2.3;
        player.z = nt.z;
        player.y = surfaceHeightAt(player.x, player.z);
        player.group.position.set(player.x, player.y, player.z);
        if (state.wanted > 0) {
          // Stay undetected after exiting Nolt Taxi while police keep searching the old car!
          policeSearchActive = true;
          policeStealthFromTaxi = true;
          taxiDropoffSafeCd = 8.0;
          say(`Arrived at ${nt.destName}! Still undetected — police are searching around your old vehicle.`);
        } else {
          say(`Arrived at ${nt.destName} via Nolt Ride! Thank you for riding.`);
        }
        sound.playDoor();
        updateHud();
      }
    }
  }

  function updateCompanion(dt) {
    if (!state.companionId) return;
    const comp = world.npcs.find((n) => n.id === state.companionId);
    if (!comp || !comp.companionActive || comp.dead) return;
    if (activeInterior || activeCar || activePlane || activeShip || activeBike || world.noltTaxi.phase === 'driving') {
      comp.group.visible = false;
      comp.x = player.x;
      comp.z = player.z;
      return;
    }
    comp.group.visible = true;
    const tx = player.x - Math.cos(player.heading) * 1.45 - Math.sin(player.heading) * 1.1;
    const tz = player.z + Math.sin(player.heading) * 1.45 - Math.cos(player.heading) * 1.1;
    const dx = tx - comp.x;
    const dz = tz - comp.z;
    const d = Math.hypot(dx, dz);
    if (d > 24) {
      comp.x = tx;
      comp.z = tz;
    } else if (d > 0.45) {
      const spd = d > 5 ? 9.5 : 5.4;
      comp.x += (dx / d) * spd * dt;
      comp.z += (dz / d) * spd * dt;
      comp.heading = Math.atan2(dx, dz);
      const sw = Math.sin(elapsed * 10) * 0.45;
      comp.ll.rotation.x = sw;
      comp.lr.rotation.x = -sw;
      comp.al.rotation.x = -sw * 0.6;
      comp.ar.rotation.x = sw * 0.6;
    } else {
      comp.heading = player.heading;
      comp.ll.rotation.x = 0;
      comp.lr.rotation.x = 0;
      comp.al.rotation.x = 0;
      comp.ar.rotation.x = 0;
    }
    comp.group.position.set(comp.x, surfaceHeightAt(comp.x, comp.z, player.y > 20), comp.z);
    comp.group.rotation.set(0, comp.heading, 0);
  }

  // === MAIN GAME LOOP ===
  const _targetPos = new T.Vector3();
  const _desiredCamPos = new T.Vector3();
  const clock = new T.Clock();
  const fxOverlayEl = $('fx-overlay');
  let elapsed = 0;
  let crashShake = 0;
  let crashFlash = 0;
  let fpsTime = 0;
  let fpsFrames = 0;

  function step(dt) {
    elapsed += dt;
    needsTimer += dt;
    mapTimer += dt;
    cullTimer += dt;
    if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);
    if (sitRewardCd > 0) sitRewardCd -= dt;
    if (crashShake > 0) crashShake = Math.max(0, crashShake - dt * 2.8);
    if (crashFlash > 0) crashFlash = Math.max(0, crashFlash - dt * 2.5);

    sound.updateRadio(dt, state.radioStation > 0 && !sound.muted);
    updateBullets(dt);

    if (state.inPrison && state.prisonLeft > 0) {
      const prevSec = Math.ceil(state.prisonLeft);
      state.prisonLeft = Math.max(0, state.prisonLeft - dt);
      if (Math.ceil(state.prisonLeft) !== prevSec) {
        $('prison-timer').textContent = `Prison Sentence: ${Math.ceil(state.prisonLeft)}s`;
      }
      if (state.prisonLeft <= 0) {
        $('prison-hud').classList.add('hidden');
        say('Sentence complete! Cellblock exit is now unlocked — step to the green exit door.');
      }
    }

    if (!isSoftwareGl && state.quality !== 'smooth') {
      fpsTime += dt;
      fpsFrames += 1;
      if (fpsTime >= 3.0) {
        const avgFps = fpsFrames / fpsTime;
        if (avgFps < 28 && adaptiveDprCap > 1.0) {
          adaptiveDprCap = 1.0;
          applyGraphicsQuality(state.quality);
        }
        fpsTime = 0;
        fpsFrames = 0;
      }
    }

    // Real-World 24-Hour Clock Sync (updates HUD DOM only once per second!)
    const liveClk = getLiveClockState();
    state.timeHours = liveClk.hour;
    state.dayIndex = liveClk.dayIdx;
    if (liveClk.label !== _lastClockLabel) {
      _lastClockLabel = liveClk.label;
      $('time').textContent = liveClk.label;
      const pName = world.getPeriodName(state.timeHours);
      if (pName !== _lastPeriodLabel) { _lastPeriodLabel = pName; $('period').textContent = pName; }
      const dName = WEEKDAYS[state.dayIndex] || 'Monday';
      if (dName !== _lastDayLabel) { _lastDayLabel = dName; $('weekday').textContent = dName; }
    }

    const fwdIn = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joy.y;
    const strIn = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;

    const focusX = activeInterior ? activeInterior.zone.originX : (activePlane ? activePlane.x : (activeShip ? activeShip.x : (activeCar ? activeCar.x : (activeBike ? activeBike.x : player.x))));
    const focusZ = activeInterior ? activeInterior.zone.originZ : (activePlane ? activePlane.z : (activeShip ? activeShip.z : (activeCar ? activeCar.z : (activeBike ? activeBike.z : player.z))));

    const effectiveRender = activePlane ? Math.max(state.renderDist, 460) : state.renderDist;
    if (cullTimer >= 0.14) {
      cullTimer = 0;
      if (!activeInterior) world.updateCulling(focusX, focusZ, effectiveRender);
    }

    const nightAmt = world.updateAtmosphere(state.timeHours, elapsed, focusX, focusZ, !!activePlane);

    // Tick Resource Node Respawn Cooldowns
    for (const rn of world.resourceNodes) {
      if (rn.cooldown > 0) {
        rn.cooldown -= dt;
        if (rn.cooldown <= 0) {
          rn.cooldown = 0;
          rn.mesh.visible = true;
        }
      } else {
        rn.mesh.rotation.y += dt * 0.4;
      }
    }

    // Inter-City Border Checkpoints (Manual ONE-BUTTON Passport Inspection!)
    let nearAnyBorder = false;
    for (const bg of world.borderGates) {
      const dist = Math.hypot(focusX - bg.x, focusZ - bg.z);
      if (dist < 18 && !activePlane && !activeHeli && !activeInterior) {
        nearAnyBorder = true;
        bg.armPivot.rotation.z = T.MathUtils.damp(bg.armPivot.rotation.z, bg.verified ? -1.35 : 0, 8, dt);
        const colHex = bg.verified ? 0x22c55e : (bg.passedIllegal ? 0xef4444 : 0xfacc15);
        bg.lightMat.color.setHex(colHex);
        bg.lightMat.emissive.setHex(colHex);
        // Trigger wanted if player drives/walks PAST the gate into the target city WITHOUT showing Passport!
        const crossDelta = bg.axis === 'x' ? (focusX - bg.x) * bg.crossSign : (focusZ - bg.z) * bg.crossSign;
        if (!bg.verified && !bg.passedIllegal && crossDelta > 3.2 && dist < 14) {
          bg.passedIllegal = true;
          sound.playBeep(false);
          addCrime(35, 'Illegal Border Crossing', bg.targetCityId);
        }
      } else {
        bg.armPivot.rotation.z = T.MathUtils.damp(bg.armPivot.rotation.z, 0, 6, dt);
        bg.lightMat.color.setHex(0xfacc15);
        bg.lightMat.emissive.setHex(0xfacc15);
        if (dist > 26) { bg.verified = false; bg.passedIllegal = false; }
      }
    }
    if ($('btn-present-id')) $('btn-present-id').classList.toggle('hidden', !nearAnyBorder);

    // Interior Animated Lights & Hinged Doors
    if (activeInterior?.zone.fireLight) {
      activeInterior.zone.fireLight.intensity = 1.35 + Math.sin(elapsed * 14) * 0.25 + Math.cos(elapsed * 23) * 0.15;
    }
    if (activeInterior?.zone.tvScreen) {
      activeInterior.zone.tvScreen.emissive.setHSL((elapsed * 0.08) % 1, 0.7, 0.45);
    }
    if (activeInterior?.zone.cinemaScreen) {
      activeInterior.zone.cinemaScreen.emissive.setHSL((elapsed * 0.12) % 1, 0.78, 0.48);
    }
    if (activeInterior?.zone.exitDoorPivot) {
      const sp = activeInterior.zone.spawnPos;
      const dDoor = Math.hypot(player.x - sp.x, player.z - (sp.z + 1.5));
      const targetRot = dDoor < 3.6 ? -1.45 : 0;
      activeInterior.zone.exitDoorPivot.rotation.y = T.MathUtils.damp(activeInterior.zone.exitDoorPivot.rotation.y, targetRot, 9, dt);
    }
    if (!activeInterior) {
      for (const ad of world.animatedDoors) {
        const dDoor = Math.hypot(focusX - ad.x, focusZ - ad.z);
        const targetRot = dDoor < 4.0 ? -1.42 : 0;
        ad.pivot.rotation.y = T.MathUtils.damp(ad.pivot.rotation.y, targetRot, 9, dt);
      }
      for (const car of world.cars) {
        if (!car.occupied && car.doorOpen > 0.01 && car.driverDoorPivot) {
          car.doorOpen = T.MathUtils.damp(car.doorOpen, 0, 7, dt);
          car.driverDoorPivot.rotation.y = car.doorOpen;
        }
      }
    }

    // === 60-SECOND AUTO-END FOR TAXI MISSION ===
    if (taxiMission) {
      const inCab = activeCar && activeCar.variant === 'taxi';
      if (!inCab) {
        taxiLeaveTimer += dt;
        const left = Math.max(0, Math.ceil(LEAVE_LIMIT - taxiLeaveTimer));
        taxiStatusEl.textContent = `Return to Metro Cab · Ending in ${left}s`;
        if (taxiLeaveTimer >= LEAVE_LIMIT) {
          clearTaxiFare();
          say('Metro Cab dispatch ended — left cab for 60 seconds.');
        }
      } else {
        taxiLeaveTimer = 0;
        if (taxiMission.stage === 'pickup') {
          taxiStatusEl.textContent = `Metro Cab: Pick up at ${taxiMission.pickup.name}`;
          world.taxiPickupBeacon.arrow.rotation.y += dt * 3;
          world.taxiPickupBeacon.arrow.position.y = 3.2 + Math.sin(elapsed * 4) * 0.35;
          world.taxiPassengerNpc.al.rotation.x = -2.4 + Math.sin(elapsed * 8) * 0.35;
          const d = Math.hypot(activeCar.x - taxiMission.pickup.x, activeCar.z - taxiMission.pickup.z);
          if (d < 4.8 && Math.abs(activeCar.speed) < 10) {
            taxiMission.stage = 'dropoff';
            world.taxiPickupBeacon.group.visible = false;
            world.taxiPassengerNpc.group.visible = false;
            world.taxiDropoffBeacon.group.position.set(taxiMission.dropoff.x, surfaceHeightAt(taxiMission.dropoff.x, taxiMission.dropoff.z), taxiMission.dropoff.z);
            world.taxiDropoffBeacon.group.visible = true;
            sound.playDoor();
            taxiStatusEl.textContent = `Drop off at ${taxiMission.dropoff.name} (+$${taxiMission.fare})`;
            say(`Passenger picked up! Drive to ${taxiMission.dropoff.name}.`);
          }
        } else if (taxiMission.stage === 'dropoff') {
          taxiStatusEl.textContent = `Drop off at ${taxiMission.dropoff.name} (+$${taxiMission.fare})`;
          world.taxiDropoffBeacon.arrow.rotation.y += dt * 3;
          world.taxiDropoffBeacon.arrow.position.y = 3.2 + Math.sin(elapsed * 4) * 0.35;
          const d = Math.hypot(activeCar.x - taxiMission.dropoff.x, activeCar.z - taxiMission.dropoff.z);
          if (d < 5.2 && Math.abs(activeCar.speed) < 11) {
            const reward = taxiMission.fare;
            state.money += reward;
            state.mood = clamp100(state.mood + 12);
            sound.playStunt();
            say(`Passenger dropped off! Earned +$${reward}!`);
            updateHud();
            save();
            startTaxiFare();
          }
        }
      }
    }

    // === SPECIAL PLAYABLE MISSIONS (COURIER / MOUNTAIN CLIMB / SEA RESCUE) ===
    if (activeSideMission) {
      qbOrb.rotation.y += dt * 3.2;
      qbOrb.position.y = 3.6 + Math.sin(elapsed * 4.2) * 0.4;
      activeSideMission.timeLeft -= dt;
      const tgt = activeSideMission.stage === 'pickup' ? activeSideMission.pickup : activeSideMission.dropoff;
      const d = Math.hypot(focusX - tgt.x, focusZ - tgt.z);
      const secLeft = Math.max(0, Math.ceil(activeSideMission.timeLeft));

      if (activeSideMission.timeLeft <= 0) {
        hideSideBeacon();
        say('Mission timer expired! Try again from Missions (M).');
      } else if (activeSideMission.type === 'courier') {
        if (activeSideMission.stage === 'pickup') {
          missionHudEl.textContent = `Courier: Collect at ${tgt.name} (${Math.round(d)}m · ${secLeft}s)`;
          if (d < 6.0) {
            activeSideMission.stage = 'dropoff';
            showSideBeacon(activeSideMission.dropoff.x, activeSideMission.dropoff.z, 0xfacc15);
            activeWaypoint = { label: `Deliver: ${activeSideMission.dropoff.name}`, x: activeSideMission.dropoff.x, z: activeSideMission.dropoff.z, color: '#facc15' };
            sound.playDoor();
            say(`Parcel picked up! Deliver to ${activeSideMission.dropoff.name}!`);
          }
        } else {
          missionHudEl.textContent = `Courier: Deliver to ${tgt.name} (${Math.round(d)}m · ${secLeft}s)`;
          if (d < 6.5) {
            const reward = activeSideMission.reward;
            state.money += reward;
            state.mood = clamp100(state.mood + 18);
            sound.playStunt();
            hideSideBeacon();
            say(`Courier Delivery Complete! Earned +$${reward}!`);
            updateHud();
            save();
          }
        }
      } else if (activeSideMission.type === 'mountain') {
        missionHudEl.textContent = `Alpine Climb: Timberpeak Summit (${Math.round(d)}m · ${secLeft}s)`;
        if (d < 9.5) {
          const reward = activeSideMission.reward;
          state.money += reward;
          state.mood = clamp100(state.mood + 22);
          sound.playStunt();
          hideSideBeacon();
          say(`Timberpeak Summit Reached! Earned +$${reward}!`);
          updateHud();
          save();
        }
      } else if (activeSideMission.type === 'rescue') {
        missionHudEl.textContent = `Sea Rescue: Sail to Bay Flare (${Math.round(d)}m · ${secLeft}s)`;
        if (d < 10.5 && activeShip) {
          const reward = activeSideMission.reward;
          state.money += reward;
          state.mood = clamp100(state.mood + 25);
          sound.playStunt();
          hideSideBeacon();
          say(`Stranded Boater Rescued Safely! Earned +$${reward}!`);
          updateHud();
          save();
        }
      }
    }

    // === NURBURG APEX RING RACE + ACCURATE LAP & POSITION CALCULATION ===
    if (raceState.active) {
      raceState.timer += dt;
      const trackInfo = activeCar ? getCurveInfo(activeCar.x, activeCar.z) : { t: raceState.lastProgress, dist: 999 };
      const offTrack = !activeCar || trackInfo.dist > 34;

      if (offTrack) {
        raceLeaveTimer += dt;
        const left = Math.max(0, Math.ceil(LEAVE_LIMIT - raceLeaveTimer));
        raceHudEl.textContent = `Off track! Auto-ending in ${left}s`;
        if (raceLeaveTimer >= LEAVE_LIMIT) {
          raceState.active = false;
          raceLeaveTimer = 0;
          raceHudEl.classList.add('hidden');
          say('Nurburg race ended — left track for 60 seconds.');
        }
      } else {
        raceLeaveTimer = 0;
        const tNow = trackInfo.t;
        if (tNow >= 0.18 && tNow <= 0.42 && raceState.sector === 0) raceState.sector = 1;
        else if (tNow >= 0.45 && tNow <= 0.68 && raceState.sector === 1) raceState.sector = 2;
        else if (tNow >= 0.72 && tNow <= 0.94 && raceState.sector === 2) raceState.sector = 3;
        else if (raceState.sector === 3 && tNow < 0.22 && raceState.lastProgress > 0.76) {
          raceState.sector = 0;
          if (raceState.lap < raceState.totalLaps) {
            raceState.lap += 1;
            sound.playRaceBeep(false);
            say(`Lap ${raceState.lap}/${raceState.totalLaps}!`);
          } else {
            const playerScore = raceState.totalLaps + 1 + tNow;
            let pos = 1;
            for (const rv of world.raceRivals) {
              if (rv.lap + rv.t > playerScore) pos += 1;
            }
            const prizes = [220, 130, 80, 40];
            const prize = prizes[pos - 1] || 40;
            state.money += prize;
            state.mood = clamp100(state.mood + 25);
            sound.playStunt();
            raceState.active = false;
            raceHudEl.classList.add('hidden');
            say(`Finished #${pos}/4 in ${raceState.timer.toFixed(1)}s! Won +$${prize}!`);
            updateHud();
            save();
          }
        }
        raceState.lastProgress = tNow;
        if (raceState.active) {
          const playerScore = getUnwrappedRaceScore(raceState.lap, raceState.sector, tNow);
          let pos = 1;
          for (const rv of world.raceRivals) {
            if (rv.lap + rv.t > playerScore) pos += 1;
          }
          raceHudEl.textContent = `Lap ${raceState.lap}/${raceState.totalLaps} · Pos ${pos}/4 · ${raceState.timer.toFixed(1)}s`;
        }
      }
    }

    // === APEX GO-KARTING ARENA 3-LAP RACE + 60-SECOND AUTO-END ===
    if (kartState.active) {
      kartState.timer += dt;
      const kInfo = (activeCar && activeCar.variant === 'kart') ? getKartCurveInfo(activeCar.x, activeCar.z) : { t: kartState.lastProgress, dist: 999 };
      const offKart = !activeCar || activeCar.variant !== 'kart' || kInfo.dist > 18;
      if (offKart) {
        kartLeaveTimer += dt;
        const left = Math.max(0, Math.ceil(LEAVE_LIMIT - kartLeaveTimer));
        kartHudEl.textContent = `Left Kart Track! Auto-ending in ${left}s`;
        if (kartLeaveTimer >= LEAVE_LIMIT) {
          kartState.active = false;
          kartLeaveTimer = 0;
          kartHudEl.classList.add('hidden');
          say('Go-Kart race ended — left arena for 60 seconds.');
        }
      } else {
        kartLeaveTimer = 0;
        const tNow = kInfo.t;
        if (tNow >= 0.18 && tNow <= 0.42 && kartState.sector === 0) kartState.sector = 1;
        else if (tNow >= 0.45 && tNow <= 0.68 && kartState.sector === 1) kartState.sector = 2;
        else if (tNow >= 0.72 && tNow <= 0.94 && kartState.sector === 2) kartState.sector = 3;
        else if (kartState.sector === 3 && tNow < 0.22 && kartState.lastProgress > 0.76) {
          kartState.sector = 0;
          if (kartState.lap < kartState.totalLaps) {
            kartState.lap += 1;
            sound.playRaceBeep(false);
            say(`Kart Lap ${kartState.lap}/${kartState.totalLaps}!`);
          } else {
            const pScore = kartState.totalLaps + 1 + tNow;
            let pos = 1;
            for (const kr of world.kartRivals) {
              if (kr.lap + kr.t > pScore) pos += 1;
            }
            const prizes = [180, 110, 65, 35];
            const prize = prizes[pos - 1] || 35;
            state.money += prize;
            state.mood = clamp100(state.mood + 24);
            sound.playStunt();
            kartState.active = false;
            kartHudEl.classList.add('hidden');
            say(`Karting P${pos}/4 in ${kartState.timer.toFixed(1)}s! Won +$${prize}!`);
            updateHud();
            save();
          }
        }
        kartState.lastProgress = tNow;
        if (kartState.active) {
          const pScore = getUnwrappedRaceScore(kartState.lap, kartState.sector, tNow);
          let pos = 1;
          for (const kr of world.kartRivals) {
            if (kr.lap + kr.t > pScore) pos += 1;
          }
          kartHudEl.textContent = `Kart Lap ${kartState.lap}/${kartState.totalLaps} · Pos ${pos}/4 · ${kartState.timer.toFixed(1)}s`;
        }
      }
    }

    // === GLASS ELEVATOR RIDE (GROUND <-> 40F SKYDECK) ===
    if (elevatorRide) {
      const elev = world.elevatorSystem;
      elev.y += elevatorRide.dir * 11.5 * dt;
      if (elevatorRide.dir > 0 && elev.y >= elev.topY) {
        elev.y = elev.topY;
        elevatorRide = null;
        say('Arrived at 40F Skydeck Observatory (36.6m)! Enjoy the panoramic city view!');
      } else if (elevatorRide.dir < 0 && elev.y <= 0.15) {
        elev.y = 0.15;
        elevatorRide = null;
        say('Elevator arrived at Ground Plaza.');
      }
      elev.cab.position.y = elev.y;
      player.x = elev.x;
      player.z = elev.z;
      player.y = elev.y + 0.14;
      player.group.position.set(player.x, player.y, player.z);
      sound.updateDriving(false, 0, false, 'sedan');
      sound.updateFlight(false, 0, false);
      sound.updateBoat(false, 0);
      sound.updateFootstep(false, dt, false);
    } else if (entryAnim) {
      const v = entryAnim.vehicle;
      entryAnim.timer += dt;
      if (entryAnim.kind === 'car') {
        const doorX = v.x - Math.cos(v.heading) * 1.5;
        const doorZ = v.z + Math.sin(v.heading) * 1.5;
        if (entryAnim.stage === 'walk') {
          const t = Math.min(1, entryAnim.timer / 0.24);
          player.x = T.MathUtils.lerp(player.x, doorX, 0.32);
          player.z = T.MathUtils.lerp(player.z, doorZ, 0.32);
          player.y = surfaceHeightAt(player.x, player.z);
          player.heading = Math.atan2(v.x - player.x, v.z - player.z);
          player.group.position.set(player.x, player.y, player.z);
          player.group.rotation.y = player.heading;
          const sw = Math.sin(elapsed * 18) * 0.7;
          player.ll.rotation.x = sw;
          player.lr.rotation.x = -sw;
          if (v.driverDoorPivot) v.driverDoorPivot.rotation.y = t * 1.12;
          if (t >= 1) {
            entryAnim.stage = 'enter';
            entryAnim.timer = 0;
            models.setCharacterPose(player, 'drive');
          }
        } else {
          const t = Math.min(1, entryAnim.timer / 0.22);
          const seatX = v.x - Math.cos(v.heading) * 0.32;
          const seatZ = v.z + Math.sin(v.heading) * 0.32;
          player.x = T.MathUtils.lerp(doorX, seatX, t);
          player.z = T.MathUtils.lerp(doorZ, seatZ, t);
          player.y = v.y + 0.54;
          player.heading = v.heading;
          player.group.position.set(player.x, player.y, player.z);
          player.group.rotation.y = player.heading;
          if (v.driverDoorPivot) v.driverDoorPivot.rotation.y = (1 - t) * 1.12;
          if (t >= 1) {
            entryAnim = null;
            finishCarBoarding(v);
          }
        }
      } else if (entryAnim.kind === 'plane') {
        const t = Math.min(1, entryAnim.timer / 0.28);
        player.x = T.MathUtils.lerp(player.x, v.x, 0.25);
        player.z = T.MathUtils.lerp(player.z, v.z, 0.25);
        player.y = surfaceHeightAt(player.x, player.z);
        player.group.position.set(player.x, player.y, player.z);
        if (t >= 1) {
          entryAnim = null;
          finishPlaneBoarding(v);
        }
      }
    } else if (activeShip && !activeInterior) {
      // === OCEAN SAILING YACHT & SHIP PHYSICS ===
      const sh = activeShip;
      const throttle = T.MathUtils.clamp(fwdIn, -1, 1);
      const steerIn = T.MathUtils.clamp(strIn, -1, 1);
      if (Math.abs(throttle) > 0.05) sh.speed += throttle * 11.5 * dt;
      else sh.speed *= Math.exp(-1.4 * dt);
      sh.speed = T.MathUtils.clamp(sh.speed, -6, sh.maxSpeed);

      const turnRate = 1.45 * Math.min(1, Math.abs(sh.speed) / 3.5 + 0.25);
      sh.heading += -steerIn * turnRate * dt;

      const nx = T.MathUtils.clamp(sh.x + Math.sin(sh.heading) * sh.speed * dt, -1080, 1080);
      const nz = T.MathUtils.clamp(sh.z + Math.cos(sh.heading) * sh.speed * dt, -1080, 1080);
      if (world.isWaterAt(nx, nz) && surfaceHeightAt(nx, nz) < 0.35) {
        sh.x = nx;
        sh.z = nz;
      } else {
        sh.speed *= -0.25;
      }
      sh.y = 0.1 + Math.sin(elapsed * 2.2) * 0.06;
      sh.group.position.set(sh.x, sh.y, sh.z);
      sh.group.rotation.y = sh.heading;
      sh.group.rotation.z = steerIn * 0.08 * Math.min(1, Math.abs(sh.speed) / 8);
      sh.group.rotation.x = Math.sin(elapsed * 2.8) * 0.025 - throttle * 0.02;

      player.x = sh.x - Math.sin(sh.heading) * 1.4;
      player.z = sh.z - Math.cos(sh.heading) * 1.4;
      player.y = sh.y + 0.88;
      player.heading = sh.heading;
      player.group.position.set(player.x, player.y, player.z);
      player.group.rotation.y = sh.heading;

      if (Math.abs(sh.speed) > 2 && Math.random() < 0.7) {
        const bx = sh.x - Math.sin(sh.heading) * 4.4;
        const bz = sh.z - Math.cos(sh.heading) * 4.4;
        world.spawnParticle(bx, 0.2, bz, (Math.random() - 0.5) * 1.2, 0.4, (Math.random() - 0.5) * 1.2, 0xe0f2fe, 0.55, 0.75);
      }

      $('speed-val').textContent = Math.round(Math.abs(sh.speed) * 4.2);
      $('fuel-pct').textContent = '100%';
      $('fuel-bar').style.width = '100%';
      $('car-hp-pct').textContent = '100%';
      $('car-hp-bar').style.width = '100%';

      sound.updateBoat(true, Math.min(1, Math.abs(sh.speed) / sh.maxSpeed));
      sound.updateDriving(false, 0, false, 'sedan');
      sound.updateFlight(false, 0, false);
      sound.updateFootstep(false, dt, false);
    } else if (activeBike && !activeInterior) {
      // === CITY BICYCLE RIDING PHYSICS ===
      const bk = activeBike;
      const throttle = T.MathUtils.clamp(fwdIn, -1, 1);
      const steerIn = T.MathUtils.clamp(strIn, -1, 1);
      if (Math.abs(throttle) > 0.05) bk.speed += throttle * 14 * dt;
      else bk.speed *= Math.exp(-2.8 * dt);
      bk.speed = T.MathUtils.clamp(bk.speed, -5, 13.5);

      const turnRate = 2.6 * Math.min(1, Math.abs(bk.speed) / 3.0 + 0.35);
      bk.heading += -steerIn * turnRate * dt;
      const nx = T.MathUtils.clamp(bk.x + Math.sin(bk.heading) * bk.speed * dt, -1080, 1080);
      const nz = T.MathUtils.clamp(bk.z + Math.cos(bk.heading) * bk.speed * dt, -1080, 1080);
      const colB = resolveRectColliders(nx, nz, 0.65, world.getCollidersNear(nx, nz));
      const colBVeh = resolveCircleVsAllVehicles(colB.x, colB.z, bk.y || 0, 0.68, bk, false);
      if (colBVeh.hit) {
        if (Math.abs(bk.speed) > 2.2) {
          sound.playScrape();
          world.spawnParticle(colBVeh.x - colBVeh.normX * 0.35, (bk.y || 0) + 0.55, colBVeh.z - colBVeh.normZ * 0.35, colBVeh.normX * 2.4, 1.8, colBVeh.normZ * 2.4, 0xfbbf24, 0.25, 0.22);
        }
        bk.speed *= -0.35;
        bk.wobbleTimer = 0.55;
      }
      if (isWalkableLand(colBVeh.x, colBVeh.z)) {
        bk.x = colBVeh.x;
        bk.z = colBVeh.z;
      } else {
        bk.speed = 0;
      }
      // Solid bicycle-vs-person bump & GTA knockback!
      for (const plist of [world.npcs, world.cityPeds || [], world.policeOfficers || []]) {
        for (const p of plist) {
          if (!p || p.dead || p.knockTimer > 0 || p.companionActive) continue;
          const pdx = bk.x - p.x;
          const pdz = bk.z - p.z;
          const pd = Math.hypot(pdx, pdz);
          if (pd < 1.05 && pd > 0.001) {
            const ux = pdx / pd;
            const uz = pdz / pd;
            bk.x += ux * (1.05 - pd) * 0.55;
            bk.z += uz * (1.05 - pd) * 0.55;
            if (Math.abs(bk.speed) > 4.2) {
              knockbackActor(p, -ux, -uz, Math.min(9, Math.abs(bk.speed) * 0.85), 1.3);
              bk.speed *= 0.65;
              sound.playPunch(true);
            } else {
              p.x -= ux * (1.05 - pd) * 0.55;
              p.z -= uz * (1.05 - pd) * 0.55;
            }
          }
        }
      }
      bk.wobbleTimer = Math.max(0, (bk.wobbleTimer || 0) - dt);
      const wobbleRoll = bk.wobbleTimer > 0 ? Math.sin(elapsed * 32) * 0.24 * (bk.wobbleTimer / 0.55) : 0;
      bk.y = surfaceHeightAt(bk.x, bk.z);
      bk.group.position.set(bk.x, bk.y, bk.z);
      bk.group.rotation.y = bk.heading;
      bk.group.rotation.z = steerIn * 0.2 * Math.min(1, Math.abs(bk.speed) / 8) + wobbleRoll;
      for (const w of bk.wheels) w.rotation.x += bk.speed * dt * 2.8;
      if (bk.crank) bk.crank.rotation.x += bk.speed * dt * 2.2;

      player.x = bk.x - Math.sin(bk.heading) * 0.12;
      player.z = bk.z - Math.cos(bk.heading) * 0.12;
      player.y = bk.y + 0.42;
      player.heading = bk.heading;
      player.group.position.set(player.x, player.y, player.z);
      player.group.rotation.y = bk.heading;
      player.ll.rotation.x = Math.sin(elapsed * 8 * Math.min(1, Math.abs(bk.speed) / 6)) * 0.35 - 0.85;
      player.lr.rotation.x = -Math.sin(elapsed * 8 * Math.min(1, Math.abs(bk.speed) / 6)) * 0.35 - 0.85;

      sound.updateDriving(false, 0, false, 'sedan');
      sound.updateBoat(false, 0);
      sound.updateFlight(false, 0, false);
      sound.updateBike(true, Math.min(1, Math.abs(bk.speed) / 13.5));
      sound.updateFootstep(false, dt, false);
    } else if (activeHeli && !activeInterior) {
      // === FLYABLE HELICOPTER (WITH SOLID ROOFTOP LANDING!) ===
      const h = activeHeli;
      const throttleIn = T.MathUtils.clamp(fwdIn, -1, 1);
      const yawIn = T.MathUtils.clamp(strIn, -1, 1);
      const climbBtn = !!keys.q || !!keys[' '] || touchFlags.climb;
      const diveBtn = !!keys.z || touchFlags.descend;

      const groundY = surfaceHeightAt(h.x, h.z, true);
      const isGround = h.y <= groundY + 0.12 && !climbBtn;
      h.rotorSpeed = T.MathUtils.damp(h.rotorSpeed, isGround ? 8 : 28, 3.5, dt);
      h.mainRotor.rotation.y += h.rotorSpeed * dt;
      h.tailRotor.rotation.x += h.rotorSpeed * 1.4 * dt;

      let targetVy = 0;
      if (climbBtn) targetVy = 16;
      else if (diveBtn) targetVy = -14;
      h.vy = T.MathUtils.damp(h.vy, targetVy, 5, dt);

      h.heading += -yawIn * 1.85 * dt;
      const maxSpd = h.maxSpeed;
      if (!isGround && Math.abs(throttleIn) > 0.05) h.speed += throttleIn * 24 * dt;
      else h.speed *= Math.exp(-1.5 * dt);
      h.speed = T.MathUtils.clamp(h.speed, -14, maxSpd);

      h.x = T.MathUtils.clamp(h.x + Math.sin(h.heading) * h.speed * dt, -1080, 1080);
      h.z = T.MathUtils.clamp(h.z + Math.cos(h.heading) * h.speed * dt, -1080, 1080);
      const nextGround = surfaceHeightAt(h.x, h.z, true);
      h.y = T.MathUtils.clamp(h.y + h.vy * dt, nextGround, 190);
      if (h.y <= nextGround + 0.05) {
        h.y = nextGround;
        h.vy = 0;
        h.airborne = false;
      } else {
        h.airborne = true;
      }
      if (h.airborne) h.fuel = Math.max(0, h.fuel - 0.12 * dt);

      h.group.position.set(h.x, h.y, h.z);
      h.group.rotation.order = 'YXZ';
      h.group.rotation.y = h.heading;
      h.group.rotation.x = T.MathUtils.damp(h.group.rotation.x, h.airborne ? throttleIn * 0.2 : 0, 6, dt);
      h.group.rotation.z = T.MathUtils.damp(h.group.rotation.z, h.airborne ? -yawIn * 0.16 : 0, 6, dt);

      player.x = h.x;
      player.z = h.z;
      player.y = h.y;
      const altM = Math.max(0, Math.round(h.y - nextGround));
      $('speed-val').textContent = Math.round(Math.abs(h.speed) * 4.2);
      $('alt-val').textContent = `${altM}m`;
      $('alt-bar').style.width = `${Math.min(100, (altM / 140) * 100)}%`;
      $('fuel-pct').textContent = `${Math.round(h.fuel)}%`;
      $('fuel-bar').style.width = `${h.fuel}%`;
      $('car-hp-pct').textContent = `${Math.round(h.health)}%`;
      $('car-hp-bar').style.width = `${h.health}%`;
      sound.updateFlight(false, 0, false);
      sound.updatePoliceAudio(false, 0, h.airborne, elapsed);
      sound.updateFootstep(false, dt, false);
    } else if (activePlane && !activeInterior) {
      // === FLYABLE AIRPLANE FLIGHT PHYSICS ===
      const p = activePlane;
      const throttleIn = T.MathUtils.clamp(fwdIn, -1, 1);
      const bankIn = T.MathUtils.clamp(strIn, -1, 1);
      const climbBtn = !!keys.q || !!keys[' '] || touchFlags.climb;
      const diveBtn = !!keys.z || touchFlags.descend;
      const boostBtn = (!!keys.shift || touchFlags.boost) && p.fuel > 1;

      const maxSpd = p.maxSpeed * (boostBtn ? 1.28 : 1.0);
      if (throttleIn > 0.05) p.speed += throttleIn * (p.isJet ? 28 : 18) * dt;
      else if (throttleIn < -0.05) p.speed += throttleIn * 22 * dt;
      else if (!p.airborne) p.speed *= Math.exp(-0.9 * dt);
      else p.speed *= Math.exp(-0.18 * dt);

      p.speed = T.MathUtils.clamp(p.speed, 0, maxSpd);
      if (p.speed > 2) p.fuel = Math.max(0, p.fuel - (boostBtn ? 0.45 : 0.2) * dt);

      const groundY = surfaceHeightAt(p.x, p.z);
      const turnRate = (p.airborne ? 1.35 : 1.65) * Math.min(1, p.speed / 12);
      p.heading += -bankIn * turnRate * dt;

      let targetVy = 0;
      if (climbBtn && p.speed > 13) {
        targetVy = Math.min(22, (p.speed - 11) * 0.72);
        p.airborne = true;
      } else if (diveBtn) {
        targetVy = -20;
      } else if (p.airborne) {
        targetVy = p.speed < 13 ? -8.5 : 0;
      }
      p.vy = T.MathUtils.damp(p.vy, targetVy, 5, dt);

      p.x = T.MathUtils.clamp(p.x + Math.sin(p.heading) * p.speed * dt, -1080, 1080);
      p.z = T.MathUtils.clamp(p.z + Math.cos(p.heading) * p.speed * dt, -1080, 1080);
      p.y = T.MathUtils.clamp(p.y + p.vy * dt, groundY, 210);
      if (p.y <= groundY + 0.05) {
        p.y = groundY;
        p.vy = 0;
        p.airborne = false;
      } else {
        p.airborne = true;
      }

      const targetRoll = p.airborne ? bankIn * 0.46 : bankIn * 0.05;
      const targetPitch = p.airborne ? T.MathUtils.clamp(-p.vy * 0.025, -0.35, 0.35) : 0;
      p.roll = T.MathUtils.damp(p.roll, targetRoll, 6, dt);
      p.pitch = T.MathUtils.damp(p.pitch, targetPitch, 6, dt);

      p.group.position.set(p.x, p.y, p.z);
      p.group.rotation.order = 'YXZ';
      p.group.rotation.y = p.heading;
      p.group.rotation.x = p.pitch;
      p.group.rotation.z = p.roll;

      if (p.prop) p.prop.rotation.z += (4 + p.speed * 1.1) * dt;
      if (boostBtn && p.speed > 10 && Math.random() < 0.85) {
        const bx = p.x - Math.sin(p.heading) * 4.2;
        const bz = p.z - Math.cos(p.heading) * 4.2;
        world.spawnParticle(bx, p.y + 1.1, bz, 0, 0.2, 0, 0x38bdf8, 0.4, 0.75);
      }

      player.x = p.x;
      player.z = p.z;
      player.y = p.y;
      const altM = Math.max(0, Math.round(p.y - groundY));
      $('speed-val').textContent = Math.round(p.speed * 5.2);
      $('alt-val').textContent = `${altM}m`;
      $('alt-bar').style.width = `${Math.min(100, (altM / 200) * 100)}%`;
      $('fuel-pct').textContent = `${Math.round(p.fuel)}%`;
      $('fuel-bar').style.width = `${p.fuel}%`;
      $('car-hp-pct').textContent = `${Math.round(p.health)}%`;
      $('car-hp-bar').style.width = `${p.health}%`;

      sound.updateFlight(true, Math.min(1, p.speed / p.maxSpeed), p.isJet);
      sound.updateFootstep(false, dt, false);
    } else if (activeCar && !activeInterior) {
      // === DRIVING PHYSICS + SPACE-ONLY DRIFT + 4-WHEEL MOUNTAIN CLIMBING & REAL CRUMPLING ===
      const car = activeCar;
      const isWrecked = !!car.wrecked;
      const throttle = isWrecked ? 0 : T.MathUtils.clamp(fwdIn, -1, 1);
      const steerInput = T.MathUtils.clamp(strIn, -1, 1);
      const handbrake = !!keys[' '] || touchFlags.drift;
      const hasFuel = car.fuel > 0.5;

      // Extended realistic tank range (~6x longer driving before refuel)
      if (Math.abs(throttle) > 0.1 && hasFuel) {
        car.fuel = Math.max(0, car.fuel - 0.08 * dt);
        if (car.fuel <= 0.5) say('Out of fuel! Visit any VoltFuel Station (limp mode active).');
      }

      const carMaxHp = car.maxHealth || 155;
      const carHpPct = (car.health / carMaxHp) * 100;
      const healthFactor = isWrecked ? 0 : (carHpPct < 15 ? 0.58 : 1.0);
      const fuelFactor = hasFuel ? 1.0 : 0.35;
      const is4x4 = ['g6x6', 'monster', 'jeep', 'suv'].includes(car.variant);
      const isSuper = ['f1', 'koenigsegg', 'mclaren', 'lamborghini'].includes(car.variant);
      const hAhead = surfaceHeightAt(car.x + Math.sin(car.heading) * 1.5, car.z + Math.cos(car.heading) * 1.5);
      const hBehind = surfaceHeightAt(car.x - Math.sin(car.heading) * 1.5, car.z - Math.cos(car.heading) * 1.5);
      const gradeSin = T.MathUtils.clamp((hAhead - hBehind) / 3.0, -0.55, 0.55);
      const climbGrip = is4x4 ? 1.0 : Math.max(0.76, 1 - Math.max(0, gradeSin) * 0.42);
      // Paid Nitro upgrade (default cars have NO nitro until purchased for $220 at MechBot Repair Garage!)
      car.hasNitro = !!car.hasNitro;
      car.nitro = typeof car.nitro === 'number' ? car.nitro : 0;
      const nitroActive = !isWrecked && car.hasNitro && !!keys.shift && Math.abs(throttle) > 0.1 && car.nitro > 1;
      if (nitroActive) {
        car.nitro = Math.max(0, car.nitro - 20 * dt);
        const fL = (car.halfL || 2.1) + 0.15;
        world.spawnParticle(
          car.x - Math.sin(car.heading) * fL,
          car.y + 0.48,
          car.z - Math.cos(car.heading) * fL,
          -Math.sin(car.heading) * 8 + (Math.random() - 0.5) * 1.4,
          0.35 + Math.random() * 0.6,
          -Math.cos(car.heading) * 8 + (Math.random() - 0.5) * 1.4,
          0x38bdf8,
          0.24,
          0.55
        );
      } else if (car.hasNitro && car.nitro < 100) {
        car.nitro = Math.min(100, car.nitro + 6.5 * dt);
      }
      const nitroBoost = nitroActive ? 1.24 : 1.0;
      const topSpd = car.maxSpeed * healthFactor * fuelFactor * climbGrip * nitroBoost;
      // Realistic progressive acceleration: brisk 0-100, slower 150-280, long aero-drag climb to 400 KM/H!
      const baseAccel = (car.variant === 'f1' ? 11.8 : isSuper ? 10.6 : car.variant === 'bus' ? 5.6 : car.variant === 'kart' ? 9.8 : is4x4 ? 8.2 : 8.6) * healthFactor * fuelFactor * nitroBoost;
      const spdRatio = Math.min(1, Math.abs(car.speed) / Math.max(12, topSpd));
      const brakingNow = (throttle < -0.05 && car.speed > 0.5) || (throttle > 0.05 && car.speed < -0.5);
      const powerCurve = brakingNow ? 1.65 : Math.max(0.10, 1 - Math.pow(spdRatio, 1.08) * 0.88);

      if (car.flippedTimer > 0) {
        car.flippedTimer = Math.max(0, car.flippedTimer - dt);
        car.speed *= Math.exp(-3.5 * dt);
        if (car.flippedTimer <= 0) {
          resetCarFlipState(car);
          car.y = surfaceHeightAt(car.x, car.z) + 0.2;
        }
      } else if (isWrecked) {
        car.speed *= Math.exp(-3.4 * dt);
        if (Math.abs(car.speed) < 0.08) car.speed = 0;
      } else if (Math.abs(throttle) > 0.05) {
        car.speed += (throttle * baseAccel * powerCurve - gradeSin * (is4x4 ? 3.0 : 5.8)) * dt;
      } else {
        // Authentic coasting inertia: releasing throttle lets the car glide smoothly instead of stopping abruptly!
        const coastDrag = 0.19 + spdRatio * 0.18;
        car.speed *= Math.exp(-coastDrag * dt);
        car.speed -= gradeSin * 4.8 * dt;
        if (Math.abs(car.speed) < 0.08) car.speed = 0;
      }
      // Subtle realistic speed scrub when steering left/right at speed (never harsh!)
      if (!handbrake && Math.abs(steerInput) > 0.08 && Math.abs(car.speed) > 8) {
        const turnScrub = Math.abs(steerInput) * (0.14 + spdRatio * 0.24);
        car.speed *= Math.exp(-turnScrub * dt);
      }
      // Longer realistic brake-drift slide when Space is held!
      if (handbrake) car.speed *= Math.exp(-0.62 * dt);
      car.speed = T.MathUtils.clamp(car.speed, -12, Math.max(0, topSpd));

      const speedFactor = Math.min(1, Math.abs(car.speed) / 5.5);
      const dirSign = car.speed >= -0.1 ? 1 : -1;
      // STRICTLY Space-Only Drift! Normal left/right turns stay planted and clean.
      const isDrifting = !isWrecked && handbrake && Math.abs(car.speed) > 7.5;
      const turnRate = (isDrifting ? 3.1 : 2.05) * speedFactor * dirSign;
      car.heading += -steerInput * turnRate * dt;

      // Lateral Drift Slip & Tail Yaw Kick ONLY when Space is held
      const targetDrift = isDrifting ? -steerInput * 0.36 * dirSign : 0;
      car.driftAngle = T.MathUtils.damp(car.driftAngle || 0, targetDrift, 8, dt);

      const moveHeading = car.heading - car.driftAngle * 0.48;
      const vx = Math.sin(moveHeading) * car.speed;
      const vz = Math.cos(moveHeading) * car.speed;
      const nx = T.MathUtils.clamp(car.x + vx * dt, -1080, 1080);
      const nz = T.MathUtils.clamp(car.z + vz * dt, -1080, 1080);

      // Oriented Dual-Probe Collision: smoothly grazes past objects without false stopping, crumples inward on true impact!
      const col = resolveCarWorldCollision(car, nx, nz, moveHeading, world.getCollidersNear(nx, nz));
      if (!isWalkableLand(col.x, col.z)) {
        car.speed *= -0.35;
      } else {
        if (col.hit && (col.normX !== 0 || col.normZ !== 0)) {
          const dirX = Math.sin(moveHeading) * dirSign;
          const dirZ = Math.cos(moveHeading) * dirSign;
          const impactRatio = Math.abs(dirX * col.normX + dirZ * col.normZ);
          const absSpd = Math.abs(car.speed);

          if (impactRatio < 0.32) {
            car.speed *= 0.96;
            if (absSpd > 6.5 && car.hitCd <= 0) {
              car.hitCd = 0.22;
              sound.playScrape();
              for (let s = 0; s < 3; s++) {
                world.spawnParticle(
                  col.hitWorldX,
                  car.y + 0.55,
                  col.hitWorldZ,
                  (Math.random() - 0.5) * 3 - vx * 0.12,
                  1.5 + Math.random() * 2,
                  (Math.random() - 0.5) * 3 - vz * 0.12,
                  0xfbbf24,
                  0.25,
                  0.28
                );
              }
            }
          } else {
            // Real angled or head-on collision with tree/wall/car: cave vertices inward at impacted corner/zone!
            const impactSpeed = absSpd * (0.48 + impactRatio * 0.65);
            if (impactSpeed > 3.6 && car.hitCd <= 0) {
              car.hitCd = 0.26;
              const vYaw = car.heading + (car.driftAngle || 0);
              const cosY = Math.cos(vYaw);
              const sinY = Math.sin(vYaw);
              const dxW = col.hitWorldX - car.x;
              const dzW = col.hitWorldZ - car.z;
              const lx = dxW * cosY - dzW * sinY;
              const lz = dxW * sinY + dzW * cosY;
              const ly = (car.rideY || 0.6) + 0.35;
              const isFrontHit = lz > (car.halfL || 2.0) * 0.25;
              const baseStrength = T.MathUtils.clamp((impactSpeed - 3.6) * 0.015, 0.08, 0.42);
              // Rear & side impacts deform DEEPER cosmetically while keeping engine HP safe!
              const dentStrength = isFrontHit ? baseStrength : Math.min(0.56, baseStrength * 1.45);
              models.deformCar(car, lx, ly, lz, dentStrength, 1.95);

              if (col.otherCar && col.otherCar.deformTargets && (col.otherCar.hitCd || 0) <= 0) {
                col.otherCar.hitCd = 0.3;
                const oYaw = col.otherCar.heading || 0;
                const oCos = Math.cos(oYaw);
                const oSin = Math.sin(oYaw);
                const odx = col.hitWorldX - col.otherCar.x;
                const odz = col.hitWorldZ - col.otherCar.z;
                const olx = odx * oCos - odz * oSin;
                const olz = odx * oSin + odz * oCos;
                if ('health' in col.otherCar) {
                  col.otherCar.health = Math.max(0, col.otherCar.health - Math.round(impactSpeed * 0.55));
                  if (col.otherCar.health <= 0) col.otherCar.wrecked = true;
                }
                models.deformCar(col.otherCar, olx, (col.otherCar.rideY || 0.6) + 0.35, olz, baseStrength * 0.85, 1.75);
                if (col.otherCar.isFuelTanker && !col.otherCar.exploded && col.otherCar.fuseTimer <= 0 && impactSpeed > 11) {
                  col.otherCar.fuseTimer = 5.0;
                  say('DANGER! Fuel Tanker ruptured — exploding in 5 seconds!');
                }
                if (col.otherCar.isLogHauler && !col.otherCar.logsSpilled && impactSpeed > 11) {
                  spillLogsFromTruck(col.otherCar);
                }
                // Chain-reaction momentum pushback on traffic & police cars!
                if ('stunTimer' in col.otherCar) {
                  col.otherCar.vx = -col.normX * impactSpeed * 0.72;
                  col.otherCar.vz = -col.normZ * impactSpeed * 0.72;
                  col.otherCar.stunTimer = Math.min(1.6, 0.4 + impactSpeed * 0.04);
                } else if ('patrolIdx' in col.otherCar || col.otherCar.isPoliceUnit) {
                  // Ramming police NEVER escalates beyond 2 stars & has a 10s cooldown (so NO instant tank!)
                  if (policeBumpCrimeCd <= 0) {
                    policeBumpCrimeCd = 10.0;
                    addCrime(18, 'Ramming a Police Cruiser', null, 2);
                  }
                }
                // Hitting civilian cars does NOT instantly alert police unless severe & repeated!
                if (!('patrolIdx' in col.otherCar) && impactSpeed > 14) {
                  civHitCounter += 1;
                  civHitResetTimer = 10;
                  if (civHitCounter >= 3) {
                    civHitCounter = 0;
                    addCrime(16, 'Reckless Hit-and-Run');
                  }
                }
              }

              // Directional damage: ONLY engine/front hits drain HP (tougher overall); rear/side = 0 HP loss!
              const armorMult = ['g6x6', 'monster', 'bus', 'truck_log'].includes(car.variant) ? 0.65 : (['suv', 'jeep', 'police', 'truck_fuel'].includes(car.variant) ? 0.80 : 1.0);
              const rawDmg = !isFrontHit
                ? 0
                : (impactSpeed < 7.5
                  ? (impactSpeed > 5.5 ? 1 : 0)
                  : Math.min(20, Math.round((impactSpeed - 6.5) * 0.72 * (0.45 + impactRatio))));
              const dmg = Math.round(rawDmg * armorMult);
              car.health = Math.max(0, car.health - dmg);
              if (car.isFuelTanker && !car.exploded && car.fuseTimer <= 0 && (impactSpeed > 13 || car.health <= 0)) {
                car.fuseTimer = 5.0;
                say('DANGER! Fuel Tanker ruptured — bail out (E)! Exploding in 5s!');
              }
              if (car.isLogHauler && !car.logsSpilled && (impactSpeed > 12 || car.health <= 0)) {
                spillLogsFromTruck(car);
              }
              const severity = T.MathUtils.clamp(impactSpeed / 26, 0.25, 1.0);
              sound.playCrash(severity);
              crashShake = Math.min(1.0, crashShake + severity * 0.82);
              crashFlash = Math.min(1.0, 0.35 + severity * 0.65);

              // Bark / Leaf / Spark debris at exact impact coordinate
              for (let s = 0; s < 10; s++) {
                const pCol = s % 4 === 0 ? 0x22c55e : (s % 3 === 0 ? 0x78350f : 0xfbbf24);
                world.spawnParticle(
                  col.hitWorldX,
                  car.y + 0.7,
                  col.hitWorldZ,
                  (Math.random() - 0.5) * 6.5,
                  2.2 + Math.random() * 3.4,
                  (Math.random() - 0.5) * 6.5,
                  pCol,
                  0.45,
                  s % 4 === 0 ? 0.34 : 0.26
                );
              }

              if (car.health <= 0 && !car.wrecked) {
                car.wrecked = true;
                car.health = 0;
                sound.playEngineStall();
                for (let s = 0; s < 10; s++) {
                  world.spawnParticle(
                    car.x + Math.sin(vYaw) * 1.4,
                    car.y + 0.95,
                    car.z + Math.cos(vYaw) * 1.4,
                    (Math.random() - 0.5) * 1.6,
                    1.6 + Math.random() * 1.8,
                    (Math.random() - 0.5) * 1.6,
                    0x1f242b,
                    0.95,
                    1.05
                  );
                }
                say('Vehicle totaled! Engine stalled — press R for Roadside Repair ($45) or E to exit.');
              } else if (car.health > 0 && (car.health / carMaxHp) < 0.30) {
                say('Heavy chassis damage! Visit MechBot Repair Garage.');
              }
            }
            car.speed *= (-0.22 * impactRatio + (1 - impactRatio) * 0.45);
          }
        }
        car.x = col.x;
        car.z = col.z;
      }

      // 4-Wheel Mountain & Slope Grounding (exact YXZ math — tires stay strictly ON TOP of terrain!)
      const visualYaw = car.heading + car.driftAngle;
      const sinV = Math.sin(visualYaw);
      const cosV = Math.cos(visualYaw);
      const trackW = (car.halfW || 0.95) * 0.88;
      const wheelBaseZ = (car.halfL || 2.1) * 0.62;

      let hFL, hFR, hRL, hRR, groundAvg, slopePitch, slopeRoll, maxReqY = -1e9;
      let sampleSpanZ = wheelBaseZ * 2.0;
      let sampleSpanX = trackW * 2.0;

      if (car.wheelMounts && car.wheelMounts.length >= 4) {
        let sumF = 0, cntF = 0, sumR = 0, cntR = 0;
        let sumPosX = 0, cntPosX = 0, sumNegX = 0, cntNegX = 0;
        let sumFZ = 0, sumRZ = 0, sumPX = 0, sumNX = 0, sumAll = 0;
        const wHeights = [];
        for (const wm of car.wheelMounts) {
          const wx = car.x + cosV * wm.baseX + sinV * wm.baseZ;
          const wz = car.z - sinV * wm.baseX + cosV * wm.baseZ;
          const wy = surfaceHeightAt(wx, wz);
          wHeights.push({ wm, wx, wz, wy });
          sumAll += wy;
          if (wm.baseZ >= 0) { sumF += wy; sumFZ += wm.baseZ; cntF++; } else { sumR += wy; sumRZ += wm.baseZ; cntR++; }
          if (wm.baseX >= 0) { sumPosX += wy; sumPX += wm.baseX; cntPosX++; } else { sumNegX += wy; sumNX += wm.baseX; cntNegX++; }
        }
        groundAvg = sumAll / car.wheelMounts.length;
        const avgF = cntF ? sumF / cntF : groundAvg;
        const avgR = cntR ? sumR / cntR : groundAvg;
        const avgPosX = cntPosX ? sumPosX / cntPosX : groundAvg;
        const avgNegX = cntNegX ? sumNegX / cntNegX : groundAvg;
        sampleSpanZ = Math.max(0.8, (cntF ? sumFZ / cntF : wheelBaseZ) - (cntR ? sumRZ / cntR : -wheelBaseZ));
        sampleSpanX = Math.max(0.8, (cntPosX ? sumPX / cntPosX : trackW) - (cntNegX ? sumNX / cntNegX : -trackW));

        // Exact Three.js YXZ right-handed Euler signs:
        // Front (+Z) higher => pitch < 0 ; Left (+X) higher => roll > 0 !
        slopePitch = T.MathUtils.clamp(-Math.atan2(avgF - avgR, sampleSpanZ), -0.62, 0.62);
        slopeRoll = T.MathUtils.clamp(Math.atan2(avgPosX - avgNegX, Math.max(0.6, sampleSpanX * Math.cos(slopePitch))), -0.62, 0.62);

        const sinP = Math.sin(slopePitch);
        const cosP = Math.cos(slopePitch);
        const sinR = Math.sin(slopeRoll);
        for (const wh of wHeights) {
          const planeY = wh.wm.baseX * sinR * cosP - wh.wm.baseZ * sinP;
          const reqY = wh.wy - planeY;
          if (reqY > maxReqY) maxReqY = reqY;
        }
        hFL = avgF; hFR = avgF; hRL = avgR; hRR = avgR;
        car._wheelSamples = wHeights;
      } else {
        hFL = surfaceHeightAt(car.x + cosV * trackW + sinV * wheelBaseZ, car.z - sinV * trackW + cosV * wheelBaseZ);
        hFR = surfaceHeightAt(car.x - cosV * trackW + sinV * wheelBaseZ, car.z + sinV * trackW + cosV * wheelBaseZ);
        hRL = surfaceHeightAt(car.x + cosV * trackW - sinV * wheelBaseZ, car.z - sinV * trackW - cosV * wheelBaseZ);
        hRR = surfaceHeightAt(car.x - cosV * trackW - sinV * wheelBaseZ, car.z + sinV * trackW - cosV * wheelBaseZ);
        groundAvg = (hFL + hFR + hRL + hRR) * 0.25;
        slopePitch = T.MathUtils.clamp(-Math.atan2((hFL + hFR) * 0.5 - (hRL + hRR) * 0.5, sampleSpanZ), -0.62, 0.62);
        slopeRoll = T.MathUtils.clamp(Math.atan2((hFL + hRL) * 0.5 - (hFR + hRR) * 0.5, Math.max(0.6, sampleSpanX * Math.cos(slopePitch))), -0.62, 0.62);
        maxReqY = groundAvg;
        car._wheelSamples = null;
      }

      const hCenter = surfaceHeightAt(car.x, car.z);
      // Small safety lift ONLY on steep slopes so wide tire edges never clip mountain triangles!
      const slopeMag = Math.abs(slopePitch) + Math.abs(slopeRoll);
      const slopePad = slopeMag > 0.04 ? Math.min(0.16, slopeMag * 0.24) : 0;
      const minGroundY = Math.max(groundAvg, hCenter - 0.03, maxReqY) + slopePad;

      // Real 3D airborne hill-jump launch: vertical pitch flip + horizontal barrel-roll & yaw spin!
      if (!car.airborne && !(car.flippedTimer > 0) && Math.abs(car.speed) > 12 && (slopePitch < -0.09 || Math.abs(slopeRoll) > 0.11) && car.y > minGroundY + 0.08) {
        car.airborne = true;
        car.bounceCount = 0;
        car.vy = Math.abs(car.speed) * Math.max(0.18, Math.sin(Math.max(0.09, -slopePitch))) * 0.92;
        car.airPitch = slopePitch;
        car.airRoll = slopeRoll;
        car.airYawSpin = 0;
        car.airAngVelX = -(slopePitch * 2.3) - Math.min(2.6, Math.abs(car.speed) * 0.055);
        car.airAngVelZ = slopeRoll * 3.8 + steerInput * 1.9 + (car.driftAngle || 0) * 3.2;
        car.airAngVelY = steerInput * 1.4 + (car.driftAngle || 0) * 2.1;
      }

      if (car.airborne) {
        car.vy = (car.vy || 0) - 22 * dt;
        car.y += car.vy * dt;
        car.airPitch = (car.airPitch || 0) + (car.airAngVelX || 0) * dt;
        car.airRoll = (car.airRoll || 0) + (car.airAngVelZ || 0) * dt;
        car.airYawSpin = (car.airYawSpin || 0) + (car.airAngVelY || 0) * dt;

        const clr = getCarFlipClearance(car, car.airPitch, visualYaw + car.airYawSpin, car.airRoll);
        const safeFloorY = minGroundY - clr.lowestLocalY;
        if (car.y <= safeFloorY) {
          const impactVy = Math.abs(car.vy || 0);
          const impactSpin = Math.abs(car.airAngVelX || 0) + Math.abs(car.airAngVelZ || 0);
          const impactIntensity = impactVy + impactSpin * 1.8;
          car.y = safeFloorY;
          spawnLandingImpactFX(car.x, minGroundY, car.z, impactIntensity);
          const sev = T.MathUtils.clamp(impactIntensity / 16, 0.25, 1.0);
          sound.playCrash(sev);
          crashShake = Math.min(1.0, crashShake + sev * 0.72);
          crashFlash = Math.min(0.85, crashFlash + sev * 0.42);

          if (clr.uy < -0.35 || Math.abs(clr.ux) > 0.65) {
            const sideHit = clr.uy >= -0.35;
            models.deformCar(car, sideHit ? (clr.ux > 0 ? -car.halfW : car.halfW) : 0, (car.rideY || 0.6) + (sideHit ? 0.45 : 0.95), 0, 0.34, 2.2);
            if (car.isFuelTanker && !car.exploded && car.fuseTimer <= 0) car.fuseTimer = 5.0;
            if (car.isLogHauler && !car.logsSpilled) spillLogsFromTruck(car);
          }

          if (impactVy > 5.2 && (car.bounceCount || 0) < 2) {
            car.bounceCount = (car.bounceCount || 0) + 1;
            car.vy = impactVy * 0.42;
            car.speed *= 0.72;
            car.airAngVelX = (car.airAngVelX || 0) * 0.62 + (Math.random() - 0.5) * 1.4;
            car.airAngVelZ = (car.airAngVelZ || 0) * 0.62 + (clr.ux > 0 ? -1.1 : 1.1);
            car.airAngVelY = (car.airAngVelY || 0) * 0.55;
          } else {
            car.vy = 0;
            car.airborne = false;
            if (clr.uy < -0.35) {
              car.speed *= 0.22;
              car.flippedTimer = 4.0;
              car.flipMode = 'roof';
              car.airPitch = Math.PI;
              car.airRoll = 0.05;
              const settled = getCarFlipClearance(car, car.airPitch, visualYaw + car.airYawSpin, car.airRoll);
              car.y = minGroundY - settled.lowestLocalY;
              say('Car flipped upside down! Press R to flip upright.');
            } else if (Math.abs(clr.ux) > 0.68 && Math.abs(clr.uy) <= 0.45) {
              car.speed *= 0.22;
              car.flippedTimer = 4.0;
              car.flipMode = 'side';
              car.airPitch = 0;
              car.airRoll = clr.ux > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
              const settled = getCarFlipClearance(car, car.airPitch, visualYaw + car.airYawSpin, car.airRoll);
              car.y = minGroundY - settled.lowestLocalY;
              say('Car rolled onto its side! Press R to flip upright.');
            } else {
              resetCarFlipState(car);
              car.y = minGroundY;
            }
          }
        }
      } else if (car.flippedTimer > 0) {
        // Keep roof or side door strictly resting ON TOP of the grass — never underground!
        const settled = getCarFlipClearance(car, car.airPitch || Math.PI, visualYaw + (car.airYawSpin || 0), car.airRoll || 0);
        car.y = minGroundY - settled.lowestLocalY;
        car.vy = 0;
      } else if (car.y < minGroundY) {
        // Never sink into hillsides when climbing — snap UP immediately, damp smoothly going down!
        car.y = minGroundY;
        car.vy = 0;
      } else if (car.y > minGroundY + 0.22 && Math.abs(car.speed) > 10) {
        car.airborne = true;
        car.bounceCount = 0;
        car.vy = Math.max(2.0, Math.abs(car.speed) * Math.sin(Math.max(0.08, -slopePitch)) * 0.78);
        car.airPitch = slopePitch;
        car.airRoll = slopeRoll;
        car.airYawSpin = 0;
        car.airAngVelX = -(slopePitch * 1.9) - Math.min(2.2, Math.abs(car.speed) * 0.045);
        car.airAngVelZ = slopeRoll * 3.4 + steerInput * 1.65 + (car.driftAngle || 0) * 2.8;
        car.airAngVelY = steerInput * 1.2 + (car.driftAngle || 0) * 1.8;
      } else if (car.y > minGroundY + 0.16) {
        car.vy = (car.vy || 0) - 26 * dt;
        car.y += car.vy * dt;
        if (car.y <= minGroundY) {
          car.y = minGroundY;
          car.vy = 0;
        }
      } else {
        car.y = T.MathUtils.damp(car.y, minGroundY, 28, dt);
        car.vy = 0;
      }

      car.group.position.set(car.x, car.y, car.z);
      car.group.rotation.order = 'YXZ';
      if (car.airborne || car.flippedTimer > 0) {
        car.group.rotation.y = visualYaw + (car.airYawSpin || 0);
        car.group.rotation.x = car.airPitch || 0;
        car.group.rotation.z = car.airRoll || 0;
      } else {
        car.group.rotation.y = visualYaw;
        car.group.rotation.x = T.MathUtils.damp(car.group.rotation.x, slopePitch, 26, dt);
        car.group.rotation.z = T.MathUtils.damp(car.group.rotation.z, slopeRoll, 26, dt);
      }

      // Adjust individual tire suspension strictly ABOVE the terrain surface (only when upright & grounded!)
      if (car._wheelSamples && !car.airborne && !(car.flippedTimer > 0)) {
        const curPitch = car.group.rotation.x;
        const curRoll = car.group.rotation.z;
        const sinCP = Math.sin(curPitch);
        const cosCP = Math.cos(curPitch);
        const sinCR = Math.sin(curRoll);
        for (const wh of car._wheelSamples) {
          const planeDeltaY = wh.wm.baseX * sinCR * cosCP - wh.wm.baseZ * sinCP;
          const rawResid = (wh.wy - car.y) - planeDeltaY;
          const resid = T.MathUtils.clamp(rawResid, -0.06, 0.34);
          wh.wm.steerPivot.position.y = T.MathUtils.damp(wh.wm.steerPivot.position.y, wh.wm.baseY + resid, 28, dt);
        }
      }

      // Realistic dirt & mud spray kicked up by rear tires on mountain slopes!
      if (!isWrecked && car.wheelMounts && groundAvg > 0.25 && (Math.abs(car.speed) > 1.4 || Math.abs(throttle) > 0.25) && slopeMag > 0.05) {
        const sprayProb = Math.min(0.9, 0.28 + Math.abs(car.speed) * 0.04 + slopeMag * 0.8);
        if (Math.random() < sprayProb) {
          const backWheels = car.wheelMounts.filter((w) => !w.isFront);
          if (backWheels.length > 0) {
            const bw = backWheels[Math.floor(Math.random() * backWheels.length)];
            const bwx = car.x + cosV * bw.baseX + sinV * (bw.baseZ - 0.35);
            const bwz = car.z - sinV * bw.baseX + cosV * (bw.baseZ - 0.35);
            const bwy = surfaceHeightAt(bwx, bwz) + 0.14;
            const mudColors = [0x6b4f35, 0x553c26, 0x7c6244, 0x4d7c3f];
            const mudCol = mudColors[Math.floor(Math.random() * mudColors.length)];
            world.spawnParticle(
              bwx + (Math.random() - 0.5) * 0.28,
              bwy,
              bwz + (Math.random() - 0.5) * 0.28,
              -sinV * (2.2 + Math.random() * 2.4) + (Math.random() - 0.5) * 1.4,
              1.6 + Math.random() * 1.9,
              -cosV * (2.2 + Math.random() * 2.4) + (Math.random() - 0.5) * 1.4,
              mudCol,
              0.38 + Math.random() * 0.22,
              0.24 + Math.random() * 0.18
            );
          }
        }
      }

      // Forward-pointing dynamic SpotLight — daytime OFF until player presses L!
      if (nightAmt > 0.45 && !car.lightsOn && !isWrecked && !nightLightsPrompted) {
        nightLightsPrompted = true;
        say('Nightfall — press L to turn on headlights!');
      } else if (nightAmt < 0.15) {
        nightLightsPrompted = false;
      }
      if (carHeadSpot && carHeadTarget) {
        const lightsAlive = !isWrecked && !!car.lightsOn && !(car.brokenHL && car.brokenHR);
        carHeadSpot.intensity = lightsAlive ? (1.6 + nightAmt * 2.1) : 0;
        const fL = (car.halfL || 2.1) + 0.1;
        carHeadSpot.position.set(car.x + sinV * fL, car.y + 0.95, car.z + cosV * fL);
        carHeadTarget.position.set(car.x + sinV * (fL + 18), car.y - 0.8, car.z + cosV * (fL + 18));
      }

      // Spring-damper chassis suspension squat/dive/roll (Amartizator effect!)
      const curY = car.y;
      const dHeight = curY - (car._prevGroundY ?? curY);
      car._prevGroundY = curY;
      car.suspY = car.suspY || 0;
      car.suspVel = (car.suspVel || 0) - dHeight * 3.2;
      const springF = -68 * car.suspY - 12.0 * car.suspVel;
      car.suspVel += springF * dt;
      car.suspY = T.MathUtils.clamp(car.suspY + car.suspVel * dt, -0.14, 0.14);

      const braking = !isWrecked && ((throttle < -0.1 && car.speed > 1) || handbrake);
      const accelSquat = isWrecked ? 0 : (braking ? 0.042 : (throttle < -0.05 ? 0.032 : -throttle * 0.034));
      const bodyRoll = steerInput * speedFactor * (isDrifting ? 0.075 : 0.042);
      if (car.chassisGroup) {
        car.chassisGroup.position.y = car.suspY;
        car.chassisGroup.rotation.x = T.MathUtils.damp(car.chassisGroup.rotation.x, accelSquat, 10, dt);
        car.chassisGroup.rotation.z = T.MathUtils.damp(car.chassisGroup.rotation.z, bodyRoll, 9, dt);
      }

      // Solid vehicular collisions with pedestrians & police officers (real knockback + push-out at ANY speed!)
      if (Math.abs(car.speed) > 1.2) {
        const hitGroups = [world.npcs, world.cityPeds || [], world.policeOfficers || [], world.dismountedCops || []];
        for (const arr of hitGroups) {
          for (const a of arr) {
            if (!a || a.dead || a.companionActive) continue;
            const adx = a.x - car.x;
            const adz = a.z - car.z;
            const ad = Math.hypot(adx, adz);
            const hitR = (car.halfW || 1.05) + 0.95;
            if (ad < hitR && ad > 0.001) {
              const ux = adx / ad;
              const uz = adz / ad;
              a.x = car.x + ux * (hitR + 0.35);
              a.z = car.z + uz * (hitR + 0.35);
              const absSpd = Math.abs(car.speed);
              knockbackActor(a, ux, uz, Math.min(14, 5.2 + absSpd * 0.72), absSpd > 9 ? 2.2 : 1.35);
              if (absSpd > 4.2 && (a.hitCd || 0) <= 0) {
                const impactDmg = Math.min(100, Math.round(absSpd * 5.2));
                sound.playCrash(Math.min(0.65, 0.28 + absSpd * 0.025));
                hitActor(a, impactDmg, 'Vehicular Assault');
              }
            }
          }
        }
      }

      const targetSteer = isDrifting ? steerInput * 0.38 : -steerInput * 0.52;
      car.steerAngle = T.MathUtils.damp(car.steerAngle, targetSteer, 10, dt);
      for (const fs of car.frontSteers) fs.rotation.y = car.steerAngle;
      for (const w of car.wheels) w.rotation.x += car.speed * dt * 2.2;

      car.taillightMat.emissiveIntensity = isWrecked ? 0.08 : (braking ? 1.85 : 0.45);

      if (!isWrecked && (car.health / carMaxHp) < 0.35 && Math.random() < 0.3) {
        const hx = car.x + Math.sin(visualYaw) * 1.6;
        const hz = car.z + Math.cos(visualYaw) * 1.6;
        world.spawnParticle(hx, car.y + 0.9, hz, 0, 1.5, 0, 0x475569, 0.55, 0.6);
      }

      // Cool Drift Skid Marks + Thick Twin Tire Smoke + Sparks (ONLY when Space is held!)
      skidTimer += dt;
      if (isDrifting) {
        const rz = car.rearWheelZ ?? -1.35;
        const trk = car.rearWheelTrack ?? 1.0;
        const lwX = car.x + cosV * (-trk) + sinV * rz;
        const lwZ = car.z - sinV * (-trk) + cosV * rz;
        const rwX = car.x + cosV * trk + sinV * rz;
        const rwZ = car.z - sinV * trk + cosV * rz;

        if (skidTimer >= 0.045) {
          skidTimer = 0;
          world.spawnSkidMark(lwX, car.y, lwZ, moveHeading);
          world.spawnSkidMark(rwX, car.y, rwZ, moveHeading);
        }
        if (Math.random() < 0.85) {
          world.spawnParticle(lwX, car.y + 0.18, lwZ, (Math.random() - 0.5) * 1.2, 1.4, (Math.random() - 0.5) * 1.2, 0xe2e8f0, 0.6, 0.8);
          world.spawnParticle(rwX, car.y + 0.18, rwZ, (Math.random() - 0.5) * 1.2, 1.4, (Math.random() - 0.5) * 1.2, 0xe2e8f0, 0.6, 0.8);
        }
        if (Math.random() < 0.35) {
          world.spawnParticle(lwX, car.y + 0.15, lwZ, -vx * 0.25, 2.2, -vz * 0.25, 0xfbbf24, 0.22, 0.25);
        }

        driftRewardTimer += dt;
        if (driftRewardTimer > 1.2) {
          driftRewardTimer = 0;
          state.money += 8;
          updateHud();
        }
      } else {
        driftRewardTimer = 0;
      }

      player.x = car.x;
      player.z = car.z;
      player.y = car.y;
      $('speed-val').textContent = Math.round(Math.abs(car.speed) * 4.2);
      $('fuel-pct').textContent = `${Math.round(car.fuel)}%`;
      $('fuel-bar').style.width = `${car.fuel}%`;
      const carHpDisplayPct = Math.round((car.health / carMaxHp) * 100);
      $('car-hp-pct').textContent = `${carHpDisplayPct}%`;
      $('car-hp-bar').style.width = `${carHpDisplayPct}%`;

      sound.updateDriving(!isWrecked, isWrecked ? 0 : Math.min(1, Math.abs(car.speed) / Math.max(12, car.maxSpeed)), isDrifting, car.variant);
      sound.updateBike(false, 0);
      sound.updateFootstep(false, dt, false);
    } else if (skydiving) {
      // === PARACHUTE SKYDIVING DESCENT ===
      const len = Math.hypot(fwdIn, strIn);
      if (len > 0.06) {
        const fw = fwdIn / Math.max(1, len);
        const sd = strIn / Math.max(1, len);
        const dx = sd * Math.cos(camYaw) - fw * Math.sin(camYaw);
        const dz = -sd * Math.sin(camYaw) - fw * Math.cos(camYaw);
        player.x = T.MathUtils.clamp(player.x + dx * 12.5 * dt, -1080, 1080);
        player.z = T.MathUtils.clamp(player.z + dz * 12.5 * dt, -1080, 1080);
        player.heading = Math.atan2(dx, dz);
      }
      player.y -= 6.5 * dt;
      const groundY = surfaceHeightAt(player.x, player.z);
      if (player.y <= groundY) {
        player.y = groundY;
        skydiving = false;
        player.parachuteGroup.visible = false;
        say('Touchdown! Safe parachute landing.');
      }
      player.group.position.set(player.x, player.y, player.z);
      player.group.rotation.y = player.heading;
      player.ll.rotation.x = 0.25;
      player.lr.rotation.x = -0.25;
      sound.updateDriving(false, 0, false, 'sedan');
      sound.updateFlight(false, 0, false);
      sound.updateFootstep(false, dt, false);
    } else {
      // === ON-FOOT WALK / SPRINT / SIT / SLEEP ===
      if (carHeadSpot) carHeadSpot.intensity = 0;
      sound.updateDriving(false, 0, false, 'sedan');
      sound.updateFlight(false, 0, false);
      sound.updateBike(false, 0);

      if (sleepAnimTimer > 0) {
        sleepAnimTimer -= dt;
        if (sleepAnimTimer <= 0) models.setCharacterPose(player, 'stand');
      }

      const len = Math.hypot(fwdIn, strIn);
      const moving = len > 0.06;

      if (sittingState && moving) {
        sittingState = null;
        models.setCharacterPose(player, 'stand');
      }

      if (sittingState) {
        sound.updateFootstep(false, dt, false);
        player.group.position.set(sittingState.x, sittingState.y - 0.14, sittingState.z);
        player.group.rotation.y = sittingState.rotY;
      } else if (sleepAnimTimer <= 0) {
        const sprinting = moving && !!keys.shift;
        sound.updateFootstep(moving && player.grounded, dt, sprinting);

        if (moving) {
          const fw = fwdIn / Math.max(1, len);
          const sd = strIn / Math.max(1, len);
          const dx = sd * Math.cos(camYaw) - fw * Math.sin(camYaw);
          const dz = -sd * Math.sin(camYaw) - fw * Math.cos(camYaw);
          const walkSpeed = sprinting ? 11.4 : 6.4;
          let nx = player.x + dx * walkSpeed * dt;
          let nz = player.z + dz * walkSpeed * dt;

          if (activeInterior) {
            const z = activeInterior.zone;
            nx = T.MathUtils.clamp(nx, z.originX - z.halfW, z.originX + z.halfW);
            nz = T.MathUtils.clamp(nz, z.originZ - z.halfD, z.originZ + z.halfD);
            // Keep on 2F deck safely away from drop except via stairs
            if (player.y > 2.5 && z.upperDecks) {
              for (const ud of z.upperDecks) {
                if (nz > ud.maxZ - 0.15 && (nx < ud.stairMinX || nx > ud.stairMaxX)) {
                  nz = ud.maxZ - 0.15;
                }
              }
            }
            const col = resolveRectColliders(nx, nz, 0.45, z.colliders);
            nx = col.x;
            nz = col.z;
          } else if (player.y > 16 && activeDeckBounds) {
            nx = T.MathUtils.clamp(nx, activeDeckBounds.minX, activeDeckBounds.maxX);
            nz = T.MathUtils.clamp(nz, activeDeckBounds.minZ, activeDeckBounds.maxZ);
          } else if (player.y > 20) {
            nx = T.MathUtils.clamp(nx, -59.5, -43.2);
            nz = T.MathUtils.clamp(nz, -58.5, -45.5);
          } else {
            nx = T.MathUtils.clamp(nx, -1080, 1080);
            nz = T.MathUtils.clamp(nz, -1080, 1080);
            _walkColliders.length = 0;
            const nearC = world.getCollidersNear(nx, nz);
            for (let ci = 0; ci < nearC.length; ci++) _walkColliders.push(nearC[ci]);
            const dynC = getDynamicWorldColliders();
            for (let ci = 0; ci < dynC.length; ci++) _walkColliders.push(dynC[ci]);
            const col = resolveRectColliders(nx, nz, 0.48, _walkColliders);
            const colCars = resolveVehicleCollisions(null, col.x, col.z, 0.55);
            if (isWalkableLand(colCars.x, colCars.z)) {
              nx = colCars.x;
              nz = colCars.z;
            } else {
              nx = player.x;
              nz = player.z;
            }

            // Solid Player-vs-Person collision (ZERO clipping through people — face-to-face bump & angry shout!)
            const minPersonDist = 0.88;
            const peopleLists = [world.npcs, world.cityPeds || [], world.policeOfficers || [], world.busCommuters || [], world.mafiaDealers || []];
            for (const plist of peopleLists) {
              for (const p of plist) {
                if (!p || p.dead || p.knockTimer > 0 || p.companionActive || p.ridingBus) continue;
                const pdx = nx - p.x;
                const pdz = nz - p.z;
                const pDist = Math.hypot(pdx, pdz);
                if (pDist < minPersonDist && pDist > 0.001) {
                  const ux = pdx / pDist;
                  const uz = pdz / pDist;
                  const push = minPersonDist - pDist;
                  nx += ux * push * 0.72;
                  nz += uz * push * 0.72;
                  if (Math.abs((p.y || 0) - player.y) < 2.2) {
                    p.x -= ux * push * 0.28;
                    p.z -= uz * push * 0.28;
                    p.heading = Math.atan2(player.x - p.x, player.z - p.z);
                    if (!p.voiceCd || p.voiceCd <= 0) {
                      p.voiceCd = 4.2 + Math.random() * 2.5;
                      const bumpLines = p.isCop
                        ? ['Watch it, citizen!', 'Easy there! Stay back!']
                        : ['Hey! Watch where you are going!', 'Whoa! Excuse me!', 'Hey, careful!', 'Seriously?! Look ahead!'];
                      const chosenLine = bumpLines[Math.floor(Math.random() * bumpLines.length)];
                      sound.speakPedestrian(chosenLine, p.gender === 'female' ? 1.1 : 0.95);
                      say(`${p.name || 'Pedestrian'}: "${chosenLine}"`);
                    }
                  }
                }
              }
            }
          }

          player.x = nx;
          player.z = nz;
          player.heading = Math.atan2(dx, dz);

          if (sprinting && player.grounded && Math.random() < 0.25 && !activeInterior) {
            world.spawnParticle(player.x, player.y + 0.1, player.z, -dx * 0.4, 0.7, -dz * 0.4, 0xd6d3d1, 0.35, 0.35);
          }
        }

        // Cooldowns for unarmed punch & NPC bump voice lines
        if (punchCooldown > 0) punchCooldown = Math.max(0, punchCooldown - dt);
        if (punchTimer > 0) punchTimer = Math.max(0, punchTimer - dt);
        for (const arr of [world.npcs, world.cityPeds || [], world.policeOfficers || []]) {
          for (const p of arr) if (p && p.voiceCd > 0) p.voiceCd = Math.max(0, p.voiceCd - dt);
        }

        const floorY = activeInterior
          ? getInteriorFloorY(activeInterior.zone, player.x, player.z, player.y)
          : surfaceHeightAt(player.x, player.z, player.y > 2.0 || !!activeDeckBounds);
        if (!player.grounded || player.y > floorY + 0.04) {
          player.vy -= 24 * dt;
          player.y += player.vy * dt;
          if (player.y <= floorY) {
            player.y = floorY;
            player.vy = 0;
            player.grounded = true;
          }
        } else {
          player.y = floorY;
          player.vy = 0;
          player.grounded = true;
        }

        const walkRate = keys.shift ? 14.0 : 9.2;
        const walkAmp = (!player.grounded) ? 0 : (moving ? (keys.shift ? 0.74 : 0.42) : 0);
        const sw = Math.sin(elapsed * walkRate) * walkAmp;

        if (punchTimer > 0) {
          // Crisp GTA-style alternating Left Jab / Right Hook torso twist & shoulder lunge!
          const pNorm = Math.sin((punchTimer / 0.24) * Math.PI);
          player.torso.rotation.y = punchSide * pNorm * 0.38;
          player.torso.rotation.x = pNorm * 0.22;
          if (punchSide > 0) {
            player.ar.rotation.x = -1.65 * pNorm - 0.35;
            player.al.rotation.x = -0.55;
          } else {
            player.al.rotation.x = -1.65 * pNorm - 0.35;
            player.ar.rotation.x = -0.55;
          }
          player.ll.rotation.x = -0.25 * pNorm;
          player.lr.rotation.x = 0.25 * pNorm;
        } else if (!player.grounded) {
          // Energetic arm-driven Jump kinematics! Push both arms up on takeoff, flare for balance mid-air!
          player.torso.rotation.y = T.MathUtils.damp(player.torso.rotation.y, 0, 12, dt);
          const upAmt = T.MathUtils.clamp(player.vy / 8.8, -1, 1);
          const targetArm = upAmt > 0 ? (-1.95 * upAmt - 0.25) : (-0.65 + upAmt * 0.35);
          player.al.rotation.x = T.MathUtils.damp(player.al.rotation.x, targetArm, 14, dt);
          player.ar.rotation.x = T.MathUtils.damp(player.ar.rotation.x, isWeaponEquipped() ? -1.05 : targetArm, 14, dt);
          player.torso.rotation.x = T.MathUtils.damp(player.torso.rotation.x, upAmt > 0 ? -0.14 : 0.12, 10, dt);
          player.ll.rotation.x = T.MathUtils.damp(player.ll.rotation.x, upAmt > 0 ? -0.45 : 0.28, 10, dt);
          player.lr.rotation.x = T.MathUtils.damp(player.lr.rotation.x, upAmt > 0 ? 0.38 : -0.35, 10, dt);
        } else {
          player.torso.rotation.y = T.MathUtils.damp(player.torso.rotation.y, 0, 12, dt);
          player.torso.rotation.x = T.MathUtils.damp(player.torso.rotation.x, (moving && keys.shift) ? 0.14 : (moving ? 0.03 : 0), 12, dt);
          player.ll.rotation.x = sw;
          player.lr.rotation.x = -sw;
          player.al.rotation.x = -sw * 0.65;
          if (fireCooldown <= 0.15) {
            player.ar.rotation.x = isWeaponEquipped() ? -0.95 : sw * 0.65;
          }
        }
        const bounce = (moving && player.grounded) ? Math.abs(Math.sin(elapsed * walkRate)) * (keys.shift ? 0.06 : 0.028) : 0;
        player.group.position.set(player.x, player.y + bounce, player.z);
        player.group.rotation.y = player.heading;
      }
    }

    // Parked bicycles react physically when bumped by cars/cruisers (no overlap, real slide & wobble!)
    for (const bk of world.bicycles || []) {
      if (bk === activeBike) continue;
      if (Math.abs(bk.vx || 0) > 0.04 || Math.abs(bk.vz || 0) > 0.04 || (bk.wobbleTimer || 0) > 0) {
        bk.x = T.MathUtils.clamp(bk.x + (bk.vx || 0) * dt, -1080, 1080);
        bk.z = T.MathUtils.clamp(bk.z + (bk.vz || 0) * dt, -1080, 1080);
        bk.vx = (bk.vx || 0) * Math.exp(-3.4 * dt);
        bk.vz = (bk.vz || 0) * Math.exp(-3.4 * dt);
        bk.wobbleTimer = Math.max(0, (bk.wobbleTimer || 0) - dt);
        const bc = resolveRectColliders(bk.x, bk.z, 0.55, world.getCollidersNear(bk.x, bk.z));
        bk.x = bc.x; bk.z = bc.z;
        const bv = resolveCircleVsAllVehicles(bk.x, bk.z, bk.y || 0, 0.58, bk, false);
        bk.x = bv.x; bk.z = bv.z;
        bk.y = surfaceHeightAt(bk.x, bk.z);
        bk.group.position.set(bk.x, bk.y, bk.z);
        bk.group.rotation.set(0, bk.heading, bk.wobbleTimer > 0 ? Math.sin(elapsed * 26) * 0.35 * (bk.wobbleTimer / 0.85) : 0);
      }
    }

    // Pulse iconic landmark aviation beacons (Nova-Tower & Burj Novaterra)
    if (world.novaTower?.beacon) {
      world.novaTower.beacon.material.emissiveIntensity = 1.2 + Math.sin(elapsed * 3.5) * 0.8;
    }
    if (world.burjTower?.beacon) {
      world.burjTower.beacon.material.emissiveIntensity = 1.3 + Math.sin(elapsed * 2.8 + 1.1) * 0.9;
    }

    // === STADIUM 5v5 FOOTBALL MATCH + 60-SECOND LEAVE AUTO-END ===
    const st = world.stadium;
    const onPitch = !activeInterior && !activeCar && !activePlane &&
      Math.abs(player.x - st.centerX) < st.halfW + 1.5 &&
      Math.abs(player.z - st.centerZ) < st.halfD + 1.5;

    if (onPitch) {
      if (!matchState.active) {
        matchState.active = true;
        matchState.joined = true;
        matchLeaveTimer = 0;
        matchHudEl.classList.remove('hidden');
        $('btn-kick').classList.remove('hidden');
        updateMatchHudText();
        say('Joined Apex Arena 5v5! Blue vs Red — First to 3 goals wins! (Space: Shoot)');
      }
      matchLeaveTimer = 0;
    } else {
      if (matchState.active) {
        matchState.active = false;
        $('btn-kick').classList.add('hidden');
      }
      if (matchState.joined) {
        matchLeaveTimer += dt;
        const left = Math.max(0, Math.ceil(LEAVE_LIMIT - matchLeaveTimer));
        updateMatchHudText(left);
        if (matchLeaveTimer >= LEAVE_LIMIT) {
          matchState.joined = false;
          matchState.blue = 0;
          matchState.red = 0;
          matchLeaveTimer = 0;
          matchHudEl.classList.add('hidden');
          say('5v5 match ended — left Apex Arena for 60 seconds.');
        }
      }
    }

    if (!activeInterior && Math.hypot(focusX - st.centerX, focusZ - st.centerZ) < 160) {
      world.updateFootballMatch(dt, elapsed, player, matchState.active, (scorerTeam) => {
        if (scorerTeam === 'blue') matchState.blue += 1;
        else matchState.red += 1;
        updateMatchHudText();
        if (matchState.active || matchState.joined) {
          if (matchState.active) sound.playGoal();
          if (matchState.blue >= 3) {
            if (matchState.active) {
              state.money += 150;
              state.mood = clamp100(state.mood + 35);
              say('BLUE TEAM WINS 5v5 MATCH! (+$150 Prize)');
              updateHud();
              save();
            }
            matchState.blue = 0;
            matchState.red = 0;
            updateMatchHudText();
          } else if (matchState.red >= 3) {
            if (matchState.active) say('Red Team wins 3 goals! New match starting…');
            matchState.blue = 0;
            matchState.red = 0;
            updateMatchHudText();
          } else if (matchState.active) {
            say(`GOAL! ${scorerTeam === 'blue' ? 'Blue' : 'Red'} Team scores! (${matchState.blue} - ${matchState.red})`);
          }
        } else if (matchState.blue >= 3 || matchState.red >= 3) {
          matchState.blue = 0;
          matchState.red = 0;
        }
      });
    }

    // Drive-Thru, Fuel Station, Repair Garage, Nurburg Grid & Kart Grid checks
    if (!activeInterior && !activePlane && !activeShip && !activeBike) {
      const dtPos = world.driveThru.driveThruPos;
      const nowInLane = Math.hypot(player.x - dtPos.x, player.z - dtPos.z) < 5.2;
      if (nowInLane !== inDriveThru) {
        inDriveThru = nowInLane;
        $('drivethru-panel').classList.toggle('hidden', !inDriveThru);
        if (inDriveThru && activeCar) say('ByteBurger Drive-Thru! Order from your window (1, 2, 3 or click).');
      }

      nearFuelStation = activeCar
        ? world.fuelStations.find((fs) => Math.hypot(activeCar.x - fs.triggerPos.x, activeCar.z - fs.triggerPos.z) < 5.5) || null
        : null;
      nearRepairGarage = activeCar
        ? world.repairGarages.find((rg) => Math.hypot(activeCar.x - rg.triggerPos.x, activeCar.z - rg.triggerPos.z) < 5.8) || null
        : null;
      if ($('btn-install-nitro')) {
        $('btn-install-nitro').classList.toggle('hidden', !(activeCar && nearRepairGarage && !activeCar.hasNitro));
      }
      nearRaceGrid = !!(activeCar && !raceState.active && Math.hypot(activeCar.x - world.raceStartPos.x, activeCar.z - world.raceStartPos.z) < 7.8);
      nearKartGrid = !!(activeCar && activeCar.variant === 'kart' && !kartState.active && Math.hypot(activeCar.x - (-116), activeCar.z - 126) < 7.2);
    } else {
      if (inDriveThru) {
        inDriveThru = false;
        $('drivethru-panel').classList.add('hidden');
      }
      if ($('btn-install-nitro')) $('btn-install-nitro').classList.add('hidden');
      nearFuelStation = null;
      nearRepairGarage = null;
      nearRaceGrid = false;
      nearKartGrid = false;
    }

    if (civHitResetTimer > 0) {
      civHitResetTimer -= dt;
      if (civHitResetTimer <= 0) civHitCounter = 0;
    }

    // Pedestrian English Voice Complaints when blocked or nearly hit by player!
    if (!activeInterior && !activePlane && !activeHeli && !activeShip) {
      const pxCheck = activeCar ? activeCar.x : player.x;
      const pzCheck = activeCar ? activeCar.z : player.z;
      const complainLines = activeCar
        ? ['Hey! Watch where you are driving!', 'Seriously? Move your car!', 'Get off the sidewalk!', 'Hey, I am walking here!']
        : ['Excuse me! Watch where you are going!', 'Hey, stop blocking the path!', 'Whoa, give me some space!', 'Mind yourself!'];
      for (const n of world.npcs) {
        if (n.voiceCd > 0) n.voiceCd -= dt;
        if (n.dead || n.isRobot || n.companionActive || n.voiceCd > 0) continue;
        const dPed = Math.hypot(n.x - pxCheck, n.z - pzCheck);
        if (dPed < (activeCar ? 4.4 : 2.3)) {
          n.voiceCd = 7.5 + Math.random() * 5.0;
          const line = complainLines[Math.floor(Math.random() * complainLines.length)];
          sound.speakPedestrian(line, n.gender === 'female' ? 1.18 : 0.92);
          break;
        }
      }
    }

    // Traffic, Buses, Race Rivals, Kart Rivals, Police, Helicopter, Tank, Nolt Taxi & Companion
    world.updateTrafficAndPedestrians(dt, elapsed, activeCar, raceState.active || kartState.active, focusX, focusZ);
    updatePoliceAndHeli(dt);
    updateNoltTaxi(dt);
    updateCompanion(dt);

    // NovaFreight Logistics Trucks AI + Fuel Tanker 5s Fuse Explosion + Log Hauler Spill!
    for (const tc of world.logisticsTrucks || []) {
      if (tc.fuseTimer > 0 && !tc.exploded) {
        const prevSec = Math.ceil(tc.fuseTimer);
        tc.fuseTimer = Math.max(0, tc.fuseTimer - dt);
        if (Math.random() < 0.7) {
          world.spawnParticle(tc.x, (tc.y || 0) + 1.8, tc.z, (Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2, 0xf97316, 0.45, 0.85);
        }
        if (Math.ceil(tc.fuseTimer) !== prevSec && tc.fuseTimer > 0) {
          say(`Fuel Tanker exploding in ${Math.ceil(tc.fuseTimer)}s!`);
        }
        if (tc.fuseTimer <= 0) {
          tc.exploded = true;
          tc.wrecked = true;
          tc.health = 0;
          triggerExplosion(tc.x, tc.y || 0, tc.z, 22);
        }
      }
      if (tc.isLogHauler && tc.wrecked && !tc.logsSpilled) {
        spillLogsFromTruck(tc);
      }
      if (!tc.occupied && !tc.wrecked && !tc.exploded && tc.aiTarget && tc.aiStart) {
        const dx = tc.aiTarget.x - tc.x;
        const dz = tc.aiTarget.z - tc.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 10) {
          const tmp = tc.aiTarget;
          tc.aiTarget = tc.aiStart;
          tc.aiStart = tmp;
        } else {
          tc.heading = Math.atan2(dx, dz);
          const spd = tc.aiSpeed || 11.5;
          tc.x += (dx / dist) * spd * dt;
          tc.z += (dz / dist) * spd * dt;
          tc.y = surfaceHeightAt(tc.x, tc.z);
          tc.group.position.set(tc.x, tc.y, tc.z);
          tc.group.rotation.y = tc.heading;
          for (const w of tc.wheels || []) w.rotation.x += spd * dt * 1.8;
        }
      }
    }

    // Forest Wildlife Wandering (Deer, Bears, Foxes)
    for (const an of world.wildlife || []) {
      an.timer -= dt;
      if (an.timer <= 0) {
        an.timer = 2.0 + Math.random() * 3.5;
        const dxH = an.homeX - an.x;
        const dzH = an.homeZ - an.z;
        if (Math.hypot(dxH, dzH) > an.radius) an.heading = Math.atan2(dxH, dzH);
        else an.heading += (Math.random() - 0.5) * 1.8;
      }
      const spd = an.kind === 'deer' ? 2.4 : (an.kind === 'fox' ? 2.1 : 1.3);
      an.x += Math.sin(an.heading) * spd * dt;
      an.z += Math.cos(an.heading) * spd * dt;
      an.y = surfaceHeightAt(an.x, an.z);
      an.group.position.set(an.x, an.y, an.z);
      an.group.rotation.y = an.heading;
    }

    // Novaterra City Zoo Animals Wandering inside enclosure
    if (world.zoo && world.zoo.animals) {
      for (const za of world.zoo.animals) {
        za.timer -= dt;
        if (za.timer <= 0) {
          za.timer = 2.2 + Math.random() * 3.0;
          const dxB = za.baseX - za.x;
          const dzB = za.baseZ - za.z;
          if (Math.hypot(dxB, dzB) > 6.5) za.heading = Math.atan2(dxB, dzB);
          else za.heading += (Math.random() - 0.5) * 1.6;
        }
        za.x += Math.sin(za.heading) * 1.15 * dt;
        za.z += Math.cos(za.heading) * 1.15 * dt;
        za.group.position.set(za.x, 0.08, za.z);
        za.group.rotation.y = za.heading;
      }
    }

    // Collectibles
    if (!activeInterior) {
      for (const c of world.collectibles) {
        if (c.collected) continue;
        c.mesh.rotation.y += dt * 2.3;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 3 + c.id) * 0.22;
        const d = Math.hypot(player.x - c.mesh.position.x, player.z - c.mesh.position.z);
        if (d < (activeCar ? 2.8 : 1.6)) {
          c.collected = true;
          c.mesh.visible = false;
          state.stars += 1;
          state.money += 50;
          state.mood = clamp100(state.mood + 8);
          sound.playCoin();
          if (state.questStep === 3 && state.stars >= 3) {
            state.questStep = 4;
            state.money += 100;
            say('All Story Quests Complete! (+$100 Bonus)');
          } else {
            say(`Golden Star Collected! +$50 (${state.stars}/12)`);
          }
          updateHud();
          save();
        }
      }
    }

    // Nearest Interactable & HUD Place Label
    near = null;
    if (!activeCar && !activePlane && !activeBike && !activeShip && !skydiving && !elevatorRide && world.noltTaxi.phase !== 'driving') {
      let best = 999;
      if (activeInterior) {
        for (const item of activeInterior.zone.interactables) {
          if (Math.abs((item.y || 0) - player.y) > 2.2) continue;
          const d = Math.hypot(player.x - item.x, player.z - item.z);
          if (d < item.r && d < best) { near = item; best = d; }
        }
        const intNames = {
          home: 'Home Villa (1st-Person)',
          house_multi: 'Residence (1st-Person)',
          tower_multi: 'Tower Interior (1st-Person)',
          police_hq: 'Police HQ (1st-Person)',
          prison_block: 'State Prison (1st-Person)',
          shop: 'FreshMart (1st-Person)',
          cafe: 'Horizon Café (1st-Person)',
          clothes: 'Aura Boutique (1st-Person)',
          cinema: 'Starlight Cinema (1st-Person)',
          cityhall: 'Novaterra City Hall (1st-Person)',
          skyscraper: 'Grand Skyscraper Lobby (1st-Person)',
        };
        $('place').textContent = intNames[activeInterior.key] || 'Indoors';
      } else {
        if (world.flyableHelis) {
          for (const hl of world.flyableHelis) {
            const d = Math.hypot(player.x - hl.x, player.z - hl.z);
            if (Math.abs(player.y - hl.y) < 3.5 && d < 4.8 && d < best) { near = { type: 'heli', name: `Fly ${hl.name}`, heli: hl }; best = d; }
          }
        }
        for (const pl of world.flyablePlanes) {
          const d = Math.hypot(player.x - pl.x, player.z - pl.z);
          if (d < 5.2 && d < best) { near = { type: 'plane', name: `Fly ${pl.name}`, plane: pl }; best = d; }
        }
        for (const sh of world.ships) {
          const d = Math.hypot(player.x - sh.x, player.z - sh.z);
          if (d < 6.4 && d < best) { near = { type: 'ship', name: `Board ${sh.name}`, ship: sh }; best = d; }
        }
        for (const bk of world.bicycles) {
          const d = Math.hypot(player.x - bk.x, player.z - bk.z);
          if (d < 2.6 && d < best) { near = { type: 'bike', name: `Ride ${bk.name}`, bike: bk }; best = d; }
        }
        for (const car of world.cars) {
          const d = Math.hypot(player.x - car.x, player.z - car.z);
          if (d < 3.4 && d < best) {
            near = car.wrecked
              ? { type: 'repair_wrecked', name: `Roadside Repair ${car.name} ($45)`, car }
              : { type: 'car', name: `Drive ${car.name}`, car };
            best = d;
          }
        }
        for (const rn of world.resourceNodes) {
          if (rn.cooldown > 0 || !rn.mesh.visible) continue;
          const d = Math.hypot(player.x - rn.x, player.z - rn.z);
          if (d < 2.8 && d < best) {
            const labels = { wood: 'Gather Wood Log', iron: 'Mine Iron Ore', rubber: 'Collect Rubber', plastic: 'Collect Plastic' };
            near = { type: 'resource', name: labels[rn.kind] || 'Gather Resource', node: rn };
            best = d;
          }
        }
        for (const md of world.mafiaDealers || []) {
          const d = Math.hypot(player.x - md.x, player.z - md.z);
          if (d < 3.4 && d < best) {
            near = { type: 'mafia_dealer', name: `Trade with ${md.name}` };
            best = d;
          }
        }
        if (world.zoo && !state.zooTicket) {
          const dZ = Math.hypot(player.x - world.zoo.kioskX, player.z - world.zoo.kioskZ);
          if (dZ < 4.5 && dZ < best) {
            near = { type: 'zoo_kiosk', name: 'Buy City Zoo Ticket ($25)' };
            best = dZ;
          }
        }
        for (const pl of world.outsidePlaces) {
          if (pl.minY !== undefined && (player.y < pl.minY || player.y > pl.maxY)) continue;
          const d = Math.hypot(player.x - pl.x, player.z - pl.z);
          if (d < pl.r && d < best) { near = pl; best = d; }
        }
        for (const n of world.npcs) {
          if (n.dead) continue;
          const d = Math.hypot(player.x - n.x, player.z - n.z);
          if (d < 2.7 && d < best) {
            near = { type: 'npc', name: `Talk to ${n.name}`, npcName: n.name, npcRole: n.role, isRobot: n.isRobot, npcObj: n };
            best = d;
          }
        }
        $('place').textContent = inDriveThru
          ? 'ByteBurger Drive-Thru'
          : sittingState
            ? 'Seated (Move to stand)'
            : player.y > 20
              ? 'Grand Skyscraper 40F Skydeck'
              : near
                ? near.name
                : world.getDistrictName(player.x, player.z);
      }
    } else if (elevatorRide) {
      $('place').textContent = `Glass Elevator · ${Math.round((world.elevatorSystem.y / world.elevatorSystem.topY) * 40)}F`;
    } else if (activeShip) {
      $('place').textContent = `Sea · ${activeShip.name}`;
    } else if (activeBike) {
      $('place').textContent = `${world.getDistrictName(activeBike.x, activeBike.z)} · ${activeBike.name}`;
    } else if (activeHeli) {
      const alt = Math.max(0, Math.round(activeHeli.y - surfaceHeightAt(activeHeli.x, activeHeli.z, true)));
      $('place').textContent = `Air · ${activeHeli.name} (${alt}m)`;
    } else if (activePlane) {
      const alt = Math.max(0, Math.round(activePlane.y - surfaceHeightAt(activePlane.x, activePlane.z, true)));
      $('place').textContent = `Sky · ${activePlane.name} (${alt}m)`;
    } else if (skydiving) {
      $('place').textContent = 'Skydiving · Parachute Active';
    } else if (world.noltTaxi.phase === 'driving') {
      $('place').textContent = `Nolt Ride → ${world.noltTaxi.destName || 'Destination'}`;
    } else if (activeCar) {
      $('place').textContent = inDriveThru
        ? 'ByteBurger Drive-Thru'
        : activeCar.wrecked
          ? `TOTALED · ${activeCar.name}`
          : nearFuelStation
            ? 'VoltFuel Station'
            : nearRepairGarage
              ? 'MechBot Repair Bay'
              : `${world.getDistrictName(activeCar.x, activeCar.z)} · ${activeCar.name}`;
    }

    const nearEl = $('near');
    const promptMsg = sittingState
      ? 'Move or Press E — Stand Up'
      : near
        ? `E — ${near.name}`
        : activeCar?.wrecked
          ? 'R — Roadside MechBot Repair ($45) · E — Exit Car'
          : nearFuelStation
            ? 'E — Refuel at VoltFuel ($20)'
            : nearRepairGarage
              ? 'E — Repair Vehicle at MechBot ($35)'
              : nearRaceGrid
                ? 'E — Start Nurburg 2-Lap Race'
                : nearKartGrid
                  ? 'E — Start Apex 3-Lap Kart Race'
                  : '';
    nearEl.classList.toggle('on', !!promptMsg && !inDriveThru);
    nearEl.textContent = promptMsg;

    if (activeShip) {
      $('action').textContent = 'Disembark Shore (E)';
    } else if (activeBike) {
      $('action').textContent = 'Dismount Bike (E)';
    } else if (activePlane) {
      const alt = activePlane.y - surfaceHeightAt(activePlane.x, activePlane.z);
      $('action').textContent = alt > 3.5 ? 'Parachute Eject (E)' : 'Exit Plane (E)';
    } else if (activeHeli) {
      const alt = activeHeli.y - surfaceHeightAt(activeHeli.x, activeHeli.z, true);
      $('action').textContent = alt > 3.5 ? 'Parachute (E)' : 'Exit Heli (E)';
    } else if (!activeCar) {
      $('action').textContent = sittingState ? 'Stand Up (E)' : (near ? `${near.name} (E)` : 'Interact (E)');
    } else if (inDriveThru) {
      $('action').textContent = 'Order Burger (E)';
    } else if (nearFuelStation) {
      $('action').textContent = 'Refuel $20 (E)';
    } else if (nearRepairGarage) {
      $('action').textContent = 'Repair $35 (E)';
    } else if (nearRaceGrid || nearKartGrid) {
      $('action').textContent = 'Start Race (E)';
    } else {
      $('action').textContent = 'Exit Car (E)';
    }

    // Slow Needs Decay
    if (needsTimer > 50) {
      needsTimer = 0;
      state.hunger = clamp100(state.hunger - 0.4);
      state.energy = clamp100(state.energy - 0.3);
      updateHud();
      save();
    }

    if (mapTimer >= 0.20) {
      mapTimer = 0;
      drawMinimap();
      if (state.liveMapOpen) drawLiveMap();
    }

    // Smooth Damped Camera (Automatic 1st-Person indoors!)
    const targetX = activeHeli ? activeHeli.x : (activePlane ? activePlane.x : (activeShip ? activeShip.x : (activeCar ? activeCar.x : (activeBike ? activeBike.x : player.x))));
    const targetY = activeHeli ? activeHeli.y + 1.8 : (activePlane ? activePlane.y + 1.4 : (activeShip ? activeShip.y + 1.5 : (activeCar ? activeCar.y + 1.15 : (activeBike ? activeBike.y + 1.3 : player.y + 1.45))));
    const targetZ = activeHeli ? activeHeli.z : (activePlane ? activePlane.z : (activeShip ? activeShip.z : (activeCar ? activeCar.z : (activeBike ? activeBike.z : player.z))));
    _targetPos.set(targetX, targetY, targetZ);

    let desiredFov = 58;
    if (activeInterior) {
      // Pure 1st-person eye-level camera indoors (tracks ground & 2nd floor stairs!)
      const eyeY = player.y + 1.66;
      const pitchOff = (camPitch - 0.25) * 4.5;
      _desiredCamPos.set(player.x, eyeY, player.z);
      _targetPos.set(
        player.x - Math.sin(camYaw) * 8,
        eyeY - pitchOff,
        player.z - Math.cos(camYaw) * 8
      );
      desiredFov = 68;
      camPos.copy(_desiredCamPos);
      camLook.copy(_targetPos);
    } else if (activeHeli) {
      const followYaw = activeHeli.heading + Math.PI;
      _desiredCamPos.set(
        targetX + Math.sin(followYaw) * 14.5,
        targetY + 5.6 + camPitch * 4.5,
        targetZ + Math.cos(followYaw) * 14.5
      );
      desiredFov = 64;
    } else if (activePlane) {
      const followYaw = activePlane.heading + Math.PI;
      const spdRatio = Math.min(1, activePlane.speed / activePlane.maxSpeed);
      const dist = camMode === 1 ? 13.5 : 17.5 + spdRatio * 3.5;
      _desiredCamPos.set(
        targetX + Math.sin(followYaw) * dist,
        targetY + 5.2 + camPitch * 4.5,
        targetZ + Math.cos(followYaw) * dist
      );
      desiredFov = 62 + spdRatio * 14;
    } else if (activeShip) {
      const followYaw = activeShip.heading + Math.PI;
      _desiredCamPos.set(
        targetX + Math.sin(followYaw) * 14.5,
        targetY + 5.0 + camPitch * 3.5,
        targetZ + Math.cos(followYaw) * 14.5
      );
      desiredFov = 64;
    } else if (camMode === 2) {
      const dist = activeCar ? 19 : 14;
      _desiredCamPos.set(targetX + Math.sin(camYaw) * 4, targetY + dist, targetZ + Math.cos(camYaw) * 9);
      desiredFov = 54;
    } else if (activeCar) {
      const followYaw = activeCar.heading + Math.PI;
      const spdRatio = Math.min(1, Math.abs(activeCar.speed) / 36);
      const dist = camMode === 1 ? 6.8 : 9.4 + spdRatio * 1.6;
      const height = camMode === 1 ? 2.5 : 3.7 + camPitch * 2.5;
      _desiredCamPos.set(
        targetX + Math.sin(followYaw) * dist,
        targetY + height,
        targetZ + Math.cos(followYaw) * dist
      );
      desiredFov = 58 + spdRatio * 14;
    } else {
      const dist = camMode === 1 ? 5.6 : (activeBike ? 7.2 : (skydiving ? 10.5 : 8.6));
      const sprinting = !!keys.shift;
      _desiredCamPos.set(
        targetX + Math.sin(camYaw) * dist,
        targetY + (skydiving ? 3.8 : 2.4) + camPitch * 4.5,
        targetZ + Math.cos(camYaw) * dist
      );
      desiredFov = skydiving ? 68 : (sprinting ? 65 : 58);
    }

    if (!activeInterior) {
      const dampLambda = activePlane ? 6.5 : (activeCar ? 7.5 : 9.5);
      camPos.x = T.MathUtils.damp(camPos.x, _desiredCamPos.x, dampLambda, dt);
      camPos.y = T.MathUtils.damp(camPos.y, _desiredCamPos.y, dampLambda, dt);
      camPos.z = T.MathUtils.damp(camPos.z, _desiredCamPos.z, dampLambda, dt);
      camLook.x = T.MathUtils.damp(camLook.x, _targetPos.x, 12, dt);
      camLook.y = T.MathUtils.damp(camLook.y, _targetPos.y, 12, dt);
      camLook.z = T.MathUtils.damp(camLook.z, _targetPos.z, 12, dt);
    }

    if (Math.abs(camera.fov - desiredFov) > 0.05) {
      camera.fov = T.MathUtils.damp(camera.fov, desiredFov, 6, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(camPos);
    if (crashShake > 0.01) {
      const sAmp = crashShake * 0.48;
      camera.position.x += (Math.random() - 0.5) * sAmp;
      camera.position.y += (Math.random() - 0.5) * sAmp * 0.7;
      camera.position.z += (Math.random() - 0.5) * sAmp;
    }
    camera.lookAt(camLook);

    if (fxOverlayEl) {
      const speedBlur = activeCar ? Math.max(0, (Math.abs(activeCar.speed) - 18) / 22) : (activePlane ? Math.max(0, (activePlane.speed - 25) / 35) : 0);
      const vigOpacity = Math.min(0.85, speedBlur * 0.45 + crashFlash * 0.72);
      fxOverlayEl.style.opacity = vigOpacity.toFixed(2);
      fxOverlayEl.style.background = crashFlash > 0.05
        ? `radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0) 48%, rgba(220, 38, 38, ${(crashFlash * 0.48).toFixed(2)}) 100%)`
        : 'radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0) 54%, rgba(5, 10, 18, 0.55) 100%)';
    }

    renderer.toneMappingExposure = 1.08 + nightAmt * 0.12;
  }

  let frameId = 0;
  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (!gl || !gl.fenceSync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  let _shadowFrame = 0;
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    step(dt);
    // Update shadow map every other frame (50% lower shadow-pass GPU cost with silky visuals!)
    if (renderer.shadowMap.enabled && ((_shadowFrame++ & 1) === 0 || state.quality === 'ultra')) {
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyGraphicsQuality(state.quality);
  });

  const markReturningHomeAndSave = () => {
    state.atHome = true;
    save();
  };
  window.addEventListener('pagehide', markReturningHomeAndSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markReturningHomeAndSave();
  });
  window.addEventListener('beforeunload', () => {
    markReturningHomeAndSave();
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  });

  if (!isSoftwareGl && renderer.compile) {
    renderer.compile(scene, camera);
  }

  // Restore saved custom cottages & pitched camping tents
  for (const plot of world.buildPlots) {
    if (state.builtPlots.includes(plot.id)) buildHouseAtPlot(plot, true);
  }
  for (const pt of state.pitchedTents) {
    pitchTentAt(pt.x, pt.y || 0, pt.z, pt.rotY || 0, false);
  }

  buildCityDirectory();
  sound.setRadioStation(state.radioStation, false);
  $('live-map-panel').classList.toggle('hidden', !state.liveMapOpen);
  $('btn-live-map').classList.toggle('active', state.liveMapOpen);
  $('btn-route-home').classList.toggle('active', state.routeHome);
  $('btn-live-map-zoom').textContent = state.liveMapCountry ? 'Country' : 'City';
  $('btn-live-map-zoom').classList.toggle('active', state.liveMapCountry);
  world.updateCulling(player.x, player.z, state.renderDist);
  updateHud();
  drawMinimap();
  if (state.liveMapOpen) drawLiveMap();
  loading.style.display = 'none';
  say('Welcome home to your Home Villa! Real-time 24h clock synced. P: Phone · I: Bag · V: Map');
  tick();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((r) => r.unregister().catch(() => {}));
    }).catch(() => {});
  }
  if ('caches' in window) {
    caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
  }
})();