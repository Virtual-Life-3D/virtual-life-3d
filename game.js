import { createTextures } from './src/textures.js';
import { SoundEngine } from './src/audio.js';
import { createModelBuilders } from './src/models.js';
import { createWorld } from './src/world.js';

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

  const isSoftwareGl = (() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch (_) {
      return false;
    }
  })();

  const renderer = new T.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if ('outputColorSpace' in renderer && T.SRGBColorSpace) {
    renderer.outputColorSpace = T.SRGBColorSpace;
  } else if (T.sRGBEncoding) {
    renderer.outputEncoding = T.sRGBEncoding;
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  document.body.insertBefore(renderer.domElement, loading);

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    say('Restoring graphics context…');
  });

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.15, 380);

  const tex = createTextures(T, renderer);
  if (tex.envMap) scene.environment = tex.envMap;

  const sound = new SoundEngine();
  const models = createModelBuilders(T, tex);
  const world = createWorld(T, scene, tex, models, isSoftwareGl);

  const OUTFITS = [
    { name: 'Classic Cobalt', price: 0, shirt: 0x2563eb, pants: 0x1e293b, cap: 0xef4444 },
    { name: 'Midnight Leather', price: 30, shirt: 0x111827, pants: 0x0f172a, cap: null },
    { name: 'Amber Executive', price: 55, shirt: 0xb45309, pants: 0x1e293b, cap: null },
    { name: 'Emerald Streetwear', price: 25, shirt: 0x10b981, pants: 0x334155, cap: 0xf8fafc },
    { name: 'Crimson Racing Suit', price: 35, shirt: 0xdc2626, pants: 0x111827, cap: 0x111827 },
  ];

  const defaults = {
    energy: 92,
    mood: 88,
    hunger: 90,
    money: 450,
    questStep: 0,
    stars: 0,
    timeHours: 9.25,
    outfitIdx: 0,
    ownedOutfits: [0],
    gender: 'male',
    renderDist: 165,
  };
  let state = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem('novaterra-save-v12') || '{}');
    state = { ...defaults, ...saved };
    if (!Array.isArray(state.ownedOutfits)) state.ownedOutfits = [0];
  } catch (_) {}

  const player = models.createCharacter({
    gender: state.gender,
    shirt: OUTFITS[0].shirt,
    pants: OUTFITS[0].pants,
    hair: 0x3b2820,
    cap: OUTFITS[0].cap,
    backpack: true,
  });
  player.x = -12;
  player.z = 10;
  player.y = 0;
  player.heading = Math.PI * 0.75;
  player.group.position.set(player.x, 0, player.z);
  scene.add(player.group);
  models.applyOutfit(player, OUTFITS[state.outfitIdx] || OUTFITS[0]);

  const clamp100 = (v) => Math.max(0, Math.min(100, v));
  function save() {
    try {
      localStorage.setItem('novaterra-save-v12', JSON.stringify(state));
    } catch (_) {}
  }

  function getStoryQuestText() {
    switch (state.questStep) {
      case 0: return 'Story: Meet a citizen or service robot (E)';
      case 1: return 'Story: Enter any parked vehicle and drive (E)';
      case 2: return 'Story: Visit your Home Villa and step inside (E)';
      case 3: return `Story: Collect Golden Stars across districts (${Math.min(3, state.stars)}/3)`;
      default: return 'Free Roam: Race at Nurburg Ring, play 5v5 Football, or drive Metro Cab!';
    }
  }

  function updateHud() {
    ['energy', 'mood', 'hunger'].forEach((k) => {
      $(`${k}-v`).textContent = Math.round(state[k]);
      $(k).style.width = `${state[k]}%`;
    });
    $('money').textContent = Math.round(state.money);
    $('active-quest-line').textContent = getStoryQuestText();
  }

  function say(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(say._timer);
    say._timer = setTimeout(() => toast.classList.remove('show'), 3400);
  }

  // Ground Elevation helper including Emerald Harbor Bridge & Island
  function surfaceHeightAt(x, z) {
    if (x > 74 && x < 134 && Math.abs(z) < 6.0) return 0.92; // Harbor Bridge
    if (x >= 132 && x <= 204 && Math.abs(z) <= 52) return 0.85; // Emerald Island
    return world.getTerrainHeight(x, z);
  }

  // Runtime Mode State
  let activeCar = null;
  let activeInterior = null;
  let near = null;
  let inDriveThru = false;
  let nearFuelStation = null;
  let nearRepairGarage = null;
  let nearRaceGrid = false;
  let activeNpc = null;
  let activeWaypoint = null; // { label, x, z, color }

  let camMode = 0;
  let camYaw = 0.0;
  let camPitch = 0.25;
  let camPos = new T.Vector3(-12, 6, 20);
  let camLook = new T.Vector3(player.x, 1.3, player.z);
  let needsTimer = 0;
  let cullTimer = 0;
  let driftRewardTimer = 0;
  let zenMode = false;

  // === TAXI PASSENGER MISSION ===
  let taxiMission = null;
  const taxiStatusEl = $('taxi-status');

  function startTaxiFare() {
    const stops = world.taxiStops;
    const pIdx = Math.floor(Math.random() * stops.length);
    let dIdx = Math.floor(Math.random() * stops.length);
    if (dIdx === pIdx) dIdx = (pIdx + 3) % stops.length;
    const pickup = stops[pIdx];
    const dropoff = stops[dIdx];
    const dist = Math.hypot(dropoff.x - pickup.x, dropoff.z - pickup.z);
    const fare = Math.round(50 + dist * 0.65);

    taxiMission = { stage: 'pickup', pickup, dropoff, fare };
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
    sector: 0, // 0..3 progress around curve
    timer: 0,
    lastProgress: 0.06,
  };

  function getCurveProgress(x, z) {
    let bestT = 0;
    let bestD2 = Infinity;
    const steps = 60;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const p = world.raceCurve.getPointAt(t);
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestT = t;
      }
    }
    return bestT;
  }

  function startNurburgRace() {
    if (!activeCar) {
      // Auto-place player inside Apex Track GT if on foot!
      const raceCar = world.cars.find((c) => c.variant === 'f1') || world.cars[0];
      activeCar = raceCar;
      raceCar.occupied = true;
      player.group.visible = false;
      $('drive-hud').classList.remove('hidden');
      $('car-btns').classList.remove('hidden');
    }
    const sp = world.raceStartPos;
    activeCar.x = sp.x;
    activeCar.z = sp.z;
    activeCar.y = 0;
    activeCar.speed = 0;
    activeCar.fuel = Math.max(activeCar.fuel, 85);
    activeCar.health = 100;
    activeCar.heading = world.startHeading;

    world.raceRivals.forEach((rv, i) => {
      rv.t = 0.068 - i * 0.004;
      rv.lap = 1;
    });

    raceState.active = true;
    raceState.lap = 1;
    raceState.sector = 0;
    raceState.timer = 0;
    raceState.lastProgress = 0.06;
    raceHudEl.classList.remove('hidden');
    sound.playRaceBeep(true);
    say('Nurburg Apex Ring GP Started! Complete 2 laps!');
  }

  // === APEX ARENA 5v5 FOOTBALL MATCH STATE ===
  const matchHudEl = $('match-hud');
  const matchState = {
    active: false,
    blue: 0,
    red: 0,
  };

  function updateMatchHudText() {
    matchHudEl.textContent = `Apex Arena 5v5 · Blue ${matchState.blue} - ${matchState.red} Red (First to 3)`;
  }

  function kickFootball() {
    if (activeCar || activeInterior) return;
    const ball = world.stadium.ball;
    const dist = Math.hypot(ball.position.x - player.x, ball.position.z - player.z);
    if (dist < 2.8) {
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      // Direct kick via world update hook: nudge ball directly into stadium goal direction / player heading
      ball.position.x += fx * 0.4;
      ball.position.z += fz * 0.4;
      // Inject velocity via custom impulse property
      world.stadium.ball.userData.kickImpulse = { vx: fx * 19, vz: fz * 19 };
      sound.playKick();
    }
  }

  // === MODALS & SUB-MENUS ===
  function closeAllModals() {
    $('drivethru-panel').classList.add('hidden');
    $('clothes-panel').classList.add('hidden');
    $('cinema-panel').classList.add('hidden');
    $('npc-panel').classList.add('hidden');
    $('missions-modal').classList.add('hidden');
    $('settings-modal').classList.add('hidden');
    activeNpc = null;
  }

  function toggleMissionsModal() {
    const el = $('missions-modal');
    const opening = el.classList.contains('hidden');
    if (opening) {
      $('settings-modal').classList.add('hidden');
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  function toggleSettingsModal() {
    const el = $('settings-modal');
    const opening = el.classList.contains('hidden');
    if (opening) {
      $('missions-modal').classList.add('hidden');
      syncSettingsUI();
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  function syncSettingsUI() {
    $('gen-male').classList.toggle('active', state.gender === 'male');
    $('gen-female').classList.toggle('active', state.gender === 'female');
    document.querySelectorAll('[data-render]').forEach((b) => {
      b.classList.toggle('active', Number(b.getAttribute('data-render')) === state.renderDist);
    });
    $('btn-audio').textContent = sound.muted ? 'Sound: Off' : 'Sound: On';
  }

  $('btn-missions').onclick = () => { unlockAudioOnce(); toggleMissionsModal(); };
  $('btn-close-missions').onclick = () => $('missions-modal').classList.add('hidden');
  $('btn-settings').onclick = () => { unlockAudioOnce(); toggleSettingsModal(); };
  $('btn-close-settings').onclick = () => $('settings-modal').classList.add('hidden');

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

  // Mission Quick Navigation / Waypoint Handlers
  function warpTo(x, z, msg, bringCar = false) {
    closeAllModals();
    if (activeInterior) {
      activeInterior = null;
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
        }
        player.x = x;
        player.z = z;
        player.y = y;
        player.group.position.set(x, y, z);
      }
      camPos.set(x, y + 6, z + 11);
      say(msg);
    });
  }

  document.querySelectorAll('[data-mission-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const target = btn.getAttribute('data-mission-go');
      if (target === 'taxi') {
        const cab = world.cars.find((c) => c.variant === 'taxi');
        if (cab) {
          activeWaypoint = { label: 'Metro Cab', x: cab.x, z: cab.z, color: '#facc15' };
          warpTo(cab.x - 2.6, cab.z, 'Moved near Metro Cab #07 — press E to start driving fares!');
        }
      } else if (target === 'race') {
        activeWaypoint = { label: 'Nurburg Grid', x: world.raceStartPos.x, z: world.raceStartPos.z, color: '#ef4444' };
        warpTo(world.raceStartPos.x, world.raceStartPos.z, 'Arrived at Nurburg Apex Ring Start Grid! Press E to race!', true);
      } else if (target === 'stadium') {
        activeWaypoint = { label: 'Apex Arena 5v5', x: 55, z: 112, color: '#34d399' };
        warpTo(55, 101, 'Welcome to Apex Arena 5v5! Walk onto the pitch and press Space to shoot!');
      } else if (target === 'mountain') {
        activeWaypoint = { label: 'Timberpeak Summit', x: -12, z: -176, color: '#f8fafc' };
        $('missions-modal').classList.add('hidden');
        say('Waypoint set to Timberpeak Summit (North Mountain Highway)!');
      } else if (target === 'cinema') {
        activeWaypoint = { label: 'Starlight Cinema', x: -18, z: 46, color: '#c084fc' };
        $('missions-modal').classList.add('hidden');
        say('Waypoint set to Starlight Cinema in South Novaterra!');
      } else if (target === 'service') {
        activeWaypoint = { label: 'VoltFuel & Repair', x: 52, z: -50, color: '#22c55e' };
        $('missions-modal').classList.add('hidden');
        say('Waypoint set to VoltFuel Station (North-East) and MechBot Repair (South)!');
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

  $('btn-close-npc').onclick = () => { $('npc-panel').classList.add('hidden'); activeNpc = null; };
  document.querySelectorAll('[data-social]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      if (!activeNpc) return;
      const mode = btn.getAttribute('data-social');
      if (mode === 'chat') {
        state.mood = clamp100(state.mood + 15);
        sound.playCoin();
        say(`Great conversation with ${activeNpc.npcName}! (Mood +15)`);
      } else if (mode === 'gig') {
        state.money += 20;
        state.mood = clamp100(state.mood + 8);
        sound.playCoin();
        say(`Helped ${activeNpc.npcName} with a local task! (+$20)`);
      } else if (mode === 'tip') {
        state.mood = clamp100(state.mood + 8);
        say(`${activeNpc.npcName}: Try Nurburg Apex Ring in the West or 5v5 Football in Apex Arena!`);
      }
      if (state.questStep === 0) {
        state.questStep = 1;
        state.money += 50;
        say('First contact complete (+$50)! Now hop into any parked vehicle.');
      }
      $('npc-panel').classList.add('hidden');
      activeNpc = null;
      updateHud();
      save();
    });
  });

  // === KEYBOARD & TOUCH INPUT ===
  const keys = {};
  const touchFlags = { nitro: false, drift: false };

  function unlockAudioOnce() {
    sound.unlock();
  }

  window.addEventListener('keydown', (e) => {
    unlockAudioOnce();
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'm') { toggleMissionsModal(); return; }
    if (k === 'escape') {
      const anySub = !['missions-modal', 'clothes-panel', 'cinema-panel', 'npc-panel'].every((id) => $(id).classList.contains('hidden'));
      if (anySub) closeAllModals();
      else toggleSettingsModal();
      return;
    }
    if (k === 'e' || k === 'f') {
      if (inDriveThru && activeCar) orderDriveThru('burger');
      else interact();
    }
    if (k === ' ' && !activeCar && matchState.active) {
      e.preventDefault();
      kickFootball();
    }
    if (inDriveThru) {
      if (k === '1') orderDriveThru('burger');
      if (k === '2') orderDriveThru('combo');
      if (k === '3') orderDriveThru('drink');
    }
    if (k === 'h') {
      if (activeCar) sound.playHorn();
      else toggleZenMode();
    }
    if (k === 'c') cycleCamera();
    if (k === 't') advanceTime(4);
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  function toggleZenMode() {
    zenMode = !zenMode;
    $('ui').classList.toggle('zen', zenMode);
    $('hud-restore').classList.toggle('hidden', !zenMode);
  }

  function cycleCamera() {
    camMode = (camMode + 1) % 3;
    const names = ['Standard Follow Camera', 'Close Action Camera', 'Top-Down City Camera'];
    say(names[camMode]);
  }

  function toggleMute() {
    sound.unlock();
    sound.setMuted(!sound.muted);
    syncSettingsUI();
  }

  function advanceTime(hours) {
    state.timeHours = (state.timeHours + hours) % 24;
    say(`Time: ${world.getPeriodName(state.timeHours)}`);
    save();
  }

  $('btn-time').onclick = () => { unlockAudioOnce(); advanceTime(4); };
  $('btn-cam').onclick = () => { unlockAudioOnce(); cycleCamera(); };
  $('btn-audio').onclick = toggleMute;
  $('btn-hud').onclick = toggleZenMode;
  $('hud-restore').onclick = toggleZenMode;
  $('btn-kick').onclick = () => { unlockAudioOnce(); kickFootball(); };
  $('action').onclick = () => {
    unlockAudioOnce();
    if (inDriveThru && activeCar) orderDriveThru('burger');
    else interact();
  };

  $('btn-horn').onclick = () => { unlockAudioOnce(); sound.playHorn(); };
  const bindHold = (el, flag) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); unlockAudioOnce(); touchFlags[flag] = true; });
    el.addEventListener('pointerup', () => { touchFlags[flag] = false; });
    el.addEventListener('pointercancel', () => { touchFlags[flag] = false; });
    el.addEventListener('pointerleave', () => { touchFlags[flag] = false; });
  };
  bindHold($('btn-nitro'), 'nitro');
  bindHold($('btn-drift'), 'drift');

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
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });

  const endPointer = (e) => {
    if (joyId !== null && e.pointerId === joyId) resetJoy();
    if (drag && e.pointerId === drag.id) drag = null;
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  let drag = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    unlockAudioOnce();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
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
    transitionFade(() => {
      activeInterior = { key, zone, exitReturnPos: exitReturnPos.clone() };
      player.x = zone.spawnPos.x;
      player.z = zone.spawnPos.z;
      player.y = 0;
      player.heading = Math.PI;
      player.group.position.set(player.x, 0, player.z);
      camYaw = 0;
      camPos.set(player.x, 4.2, player.z + 5.5);
      camLook.set(player.x, 1.3, player.z);
      if (key === 'home' && state.questStep === 2) {
        state.questStep = 3;
        state.money += 50;
        say('Welcome Home! (+$50) Now collect 3 Golden Stars across the city.');
      } else {
        const titles = { home: 'Home Villa', shop: 'FreshMart', cafe: 'Horizon Café', clothes: 'Aura Boutique', cinema: 'Starlight Cinema' };
        say(`Entered ${titles[key] || 'Building'}`);
      }
      updateHud();
      save();
    });
  }

  function exitInterior() {
    if (!activeInterior) return;
    closeAllModals();
    const ret = activeInterior.exitReturnPos;
    transitionFade(() => {
      activeInterior = null;
      player.x = ret.x;
      player.z = ret.z;
      player.y = surfaceHeightAt(ret.x, ret.z);
      player.heading = 0;
      player.group.position.set(player.x, player.y, player.z);
      camPos.set(player.x, player.y + 5, player.z + 9);
      say('Returned to city streets.');
    });
  }

  function interact() {
    // Inside Car Actions: Fuel Station, Repair Garage, Race Start, or Exit Vehicle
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
        if (activeCar.health >= 99) { say('Your vehicle is in mint condition!'); return; }
        if (state.money < 35) { say('You need $35 for robot repair.'); return; }
        state.money -= 35;
        activeCar.health = 100;
        sound.playRepair();
        say('MechBot Garage repaired your vehicle to 100%!');
        updateHud();
        save();
        return;
      }
      if (nearRaceGrid && !raceState.active) {
        startNurburgRace();
        return;
      }

      const sideX = Math.cos(activeCar.heading) * 2.3;
      const sideZ = -Math.sin(activeCar.heading) * 2.3;
      player.x = T.MathUtils.clamp(activeCar.x - sideX, -212, 202);
      player.z = T.MathUtils.clamp(activeCar.z + sideZ, -192, 162);
      player.y = surfaceHeightAt(player.x, player.z);
      player.group.visible = true;
      player.group.position.set(player.x, player.y, player.z);
      activeCar.occupied = false;
      const wasTaxi = activeCar.variant === 'taxi';
      activeCar = null;
      if (wasTaxi) clearTaxiFare();
      if (raceState.active) {
        raceState.active = false;
        raceHudEl.classList.add('hidden');
        say('Left race vehicle.');
      } else {
        say('Exited vehicle.');
      }
      $('drive-hud').classList.add('hidden');
      $('car-btns').classList.add('hidden');
      $('action').textContent = 'Interact (E)';
      sound.updateDriving(false, 0, false, false);
      return;
    }

    if (!near) {
      say('Nothing nearby to interact with.');
      return;
    }

    if (near.type === 'car') {
      const car = near.car;
      activeCar = car;
      car.occupied = true;
      player.group.visible = false;
      $('drive-hud').classList.remove('hidden');
      $('car-btns').classList.remove('hidden');
      $('action').textContent = 'Exit Car (E)';
      if (state.questStep === 1) {
        state.questStep = 2;
        state.money += 40;
        say(`Driving ${car.name}! (+$40) Visit Home Villa next.`);
      } else {
        say(`Driving ${car.name} — Shift: Nitro · Space: Drift`);
      }
      if (car.variant === 'taxi') startTaxiFare();
      updateHud();
      save();
      return;
    }

    if (near.type === 'enter_interior') { enterInterior(near.interiorKey, near.exitReturnPos); return; }
    if (near.type === 'exit_interior') { exitInterior(); return; }
    if (near.type === 'clothes_rack') { $('clothes-panel').classList.remove('hidden'); return; }
    if (near.type === 'cinema_screen' || near.type === 'cinema_counter') { $('cinema-panel').classList.remove('hidden'); return; }

    if (near.type === 'home_bed') {
      state.energy = clamp100(state.energy + 45);
      state.timeHours = (state.timeHours + 3) % 24;
      say('Rested in luxury bed! Energy +45');
    } else if (near.type === 'home_kitchen') {
      state.hunger = clamp100(state.hunger + 45);
      say('Cooked a fresh meal! Hunger +45');
    } else if (near.type === 'home_tv') {
      state.mood = clamp100(state.mood + 30);
      say('Relaxed by the fireplace & TV! Mood +30');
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
      $('npc-title').textContent = `${near.npcName} · ${near.npcRole || 'Citizen'}`;
      $('npc-quote').textContent = near.isRobot
        ? `Beep-boop! ${near.npcName} online and keeping Novaterra clean.`
        : `Hey there! Novaterra is buzzing today — have you driven the Timberpeak Mountain pass yet?`;
      $('npc-panel').classList.remove('hidden');
    }
    updateHud();
    save();
  }

  function resolveRectColliders(x, z, radius, colliders) {
    let rx = x;
    let rz = z;
    let hit = false;
    for (const b of colliders) {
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

  // === RIGHT-MIDDLE CITY MAP RENDERER ===
  const mapCanvas = $('minimap');
  const mapCtx = mapCanvas.getContext('2d');
  const mapCoordsEl = $('map-coords');
  let mapTimer = 0;

  function drawMinimap() {
    const W = mapCanvas.width;
    const H = mapCanvas.height;
    const half = W / 2;

    if (activeInterior) {
      mapCtx.fillStyle = '#131d29';
      mapCtx.fillRect(0, 0, W, H);
      mapCtx.strokeStyle = '#38bdf8';
      mapCtx.lineWidth = 2;
      mapCtx.strokeRect(20, 26, W - 40, H - 52);
      const z = activeInterior.zone;
      const px = half + ((player.x - z.originX) / (z.halfW * 2)) * (W - 50);
      const py = half + ((player.z - z.originZ) / (z.halfD * 2)) * (H - 60);
      mapCtx.fillStyle = '#fbbf24';
      mapCtx.beginPath();
      mapCtx.arc(px, py, 5, 0, Math.PI * 2);
      mapCtx.fill();
      mapCtx.fillStyle = '#cbd5e1';
      mapCtx.font = '600 10px sans-serif';
      mapCtx.textAlign = 'center';
      mapCtx.fillText('Interior View', half, 17);
      mapCoordsEl.textContent = 'Indoors';
      return;
    }

    // Cover world -220..+210 in X and -200..+160 in Z
    const minX = -220;
    const maxX = 210;
    const minZ = -200;
    const maxZ = 160;
    const toMapX = (wx) => ((wx - minX) / (maxX - minX)) * W;
    const toMapY = (wz) => ((wz - minZ) / (maxZ - minZ)) * H;

    // Grass Base
    mapCtx.fillStyle = '#1b3428';
    mapCtx.fillRect(0, 0, W, H);

    // North Timberpeak Mountains Shading
    mapCtx.fillStyle = '#2d3f3c';
    mapCtx.fillRect(0, 0, toMapX(84), toMapY(-78));

    // East Ocean & Emerald Island
    mapCtx.fillStyle = '#14497a';
    mapCtx.fillRect(toMapX(80), 0, W - toMapX(80), H);
    mapCtx.fillStyle = '#265c42';
    mapCtx.fillRect(toMapX(132), toMapY(-52), toMapX(204) - toMapX(132), toMapY(52) - toMapY(-52));

    // Harbor Bridge
    mapCtx.fillStyle = '#64748b';
    mapCtx.fillRect(toMapX(74), toMapY(-5), toMapX(138) - toMapX(74), 4);

    // Downtown Road Grid
    mapCtx.fillStyle = '#334155';
    const rw = 3.5;
    for (const ro of world.roadOffsets) {
      mapCtx.fillRect(toMapX(ro) - rw / 2, toMapY(-90), rw, toMapY(90) - toMapY(-90));
      mapCtx.fillRect(toMapX(-90), toMapY(ro) - rw / 2, toMapX(90) - toMapX(-90), rw);
    }

    // Mountain Highway Line
    mapCtx.strokeStyle = '#94a3b8';
    mapCtx.lineWidth = 2;
    mapCtx.beginPath();
    for (let z = -76; z >= -176; z -= 10) {
      const rx = 26 * Math.sin((z + 76) * 0.036);
      if (z === -76) mapCtx.moveTo(toMapX(rx), toMapY(z));
      else mapCtx.lineTo(toMapX(rx), toMapY(z));
    }
    mapCtx.stroke();

    // Nurburg Apex Ring Loop
    mapCtx.strokeStyle = '#ef4444';
    mapCtx.lineWidth = 2.4;
    mapCtx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = world.raceCurve.getPointAt((i % 40) / 40);
      if (i === 0) mapCtx.moveTo(toMapX(p.x), toMapY(p.z));
      else mapCtx.lineTo(toMapX(p.x), toMapY(p.z));
    }
    mapCtx.stroke();

    // Apex Arena 5v5 Stadium Pitch
    mapCtx.fillStyle = '#15803d';
    mapCtx.fillRect(toMapX(33), toMapY(98), toMapX(77) - toMapX(33), toMapY(126) - toMapY(98));

    // District & Landmark Labels
    mapCtx.font = '600 8px sans-serif';
    mapCtx.textAlign = 'center';
    for (const loc of world.mapLocations) {
      const mx = toMapX(loc.x);
      const my = toMapY(loc.z);
      mapCtx.fillStyle = loc.color;
      mapCtx.fillRect(mx - 2.5, my - 2.5, 5, 5);
      mapCtx.fillStyle = '#e2e8f0';
      mapCtx.fillText(loc.label, mx, my - 4);
    }

    // Drivable Cars
    for (const car of world.cars) {
      if (car.occupied) continue;
      mapCtx.fillStyle = car.variant === 'taxi' ? '#facc15' : '#94a3b8';
      mapCtx.fillRect(toMapX(car.x) - 2, toMapY(car.z) - 2, 4, 4);
    }

    const px = activeCar ? activeCar.x : player.x;
    const pz = activeCar ? activeCar.z : player.z;

    // Active Mission Waypoint or Taxi Route
    const guideTarget = taxiMission
      ? (taxiMission.stage === 'pickup' ? taxiMission.pickup : taxiMission.dropoff)
      : activeWaypoint;
    if (guideTarget) {
      const tx = toMapX(guideTarget.x);
      const ty = toMapY(guideTarget.z);
      mapCtx.strokeStyle = taxiMission ? (taxiMission.stage === 'pickup' ? '#22c55e' : '#facc15') : (guideTarget.color || '#38bdf8');
      mapCtx.lineWidth = 1.5;
      mapCtx.setLineDash([4, 3]);
      mapCtx.beginPath();
      mapCtx.moveTo(toMapX(px), toMapY(pz));
      mapCtx.lineTo(tx, ty);
      mapCtx.stroke();
      mapCtx.setLineDash([]);
      mapCtx.fillStyle = mapCtx.strokeStyle;
      mapCtx.beginPath();
      mapCtx.arc(tx, ty, 4.2, 0, Math.PI * 2);
      mapCtx.fill();
    }

    // Player Directional Arrow
    const mx = toMapX(px);
    const my = toMapY(pz);
    const h = activeCar ? activeCar.heading : player.heading;
    mapCtx.save();
    mapCtx.translate(mx, my);
    mapCtx.rotate(-h + Math.PI);
    mapCtx.fillStyle = '#ffffff';
    mapCtx.beginPath();
    mapCtx.moveTo(0, -5.5);
    mapCtx.lineTo(4, 4.5);
    mapCtx.lineTo(0, 2.2);
    mapCtx.lineTo(-4, 4.5);
    mapCtx.closePath();
    mapCtx.fill();
    mapCtx.restore();

    mapCoordsEl.textContent = `${Math.round(px)}, ${Math.round(pz)}`;
  }

  // === MAIN GAME LOOP ===
  const _targetPos = new T.Vector3();
  const _desiredCamPos = new T.Vector3();
  const clock = new T.Clock();
  let elapsed = 0;

  function step(dt) {
    elapsed += dt;
    needsTimer += dt;
    mapTimer += dt;
    cullTimer += dt;

    // Day/Night Clock
    state.timeHours = (state.timeHours + dt * 0.14) % 24;
    const hInt = Math.floor(state.timeHours);
    const mInt = Math.floor((state.timeHours - hInt) * 60);
    $('time').textContent = `${String(hInt).padStart(2, '0')}:${String(mInt).padStart(2, '0')}`;
    $('period').textContent = world.getPeriodName(state.timeHours);

    const fwdIn = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joy.y;
    const strIn = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;

    const focusX = activeInterior ? activeInterior.zone.originX : (activeCar ? activeCar.x : player.x);
    const focusZ = activeInterior ? activeInterior.zone.originZ : (activeCar ? activeCar.z : player.z);

    if (cullTimer >= 0.15) {
      cullTimer = 0;
      if (!activeInterior) world.updateCulling(focusX, focusZ, state.renderDist);
    }

    const nightAmt = world.updateAtmosphere(state.timeHours, elapsed, focusX, focusZ);

    if (activeInterior?.zone.fireLight) {
      activeInterior.zone.fireLight.intensity = 1.35 + Math.sin(elapsed * 14) * 0.25 + Math.cos(elapsed * 23) * 0.15;
    }
    if (activeInterior?.zone.tvScreen) {
      activeInterior.zone.tvScreen.emissive.setHSL((elapsed * 0.08) % 1, 0.7, 0.45);
    }
    if (activeInterior?.zone.cinemaScreen) {
      const h1 = (elapsed * 0.12) % 1;
      activeInterior.zone.cinemaScreen.emissive.setHSL(h1, 0.78, 0.48);
    }

    // Taxi Mission Loop
    if (taxiMission) {
      if (taxiMission.stage === 'pickup') {
        world.taxiPickupBeacon.arrow.rotation.y += dt * 3;
        world.taxiPickupBeacon.arrow.position.y = 3.2 + Math.sin(elapsed * 4) * 0.35;
        world.taxiPassengerNpc.al.rotation.x = -2.4 + Math.sin(elapsed * 8) * 0.35;
        if (activeCar) {
          const d = Math.hypot(activeCar.x - taxiMission.pickup.x, activeCar.z - taxiMission.pickup.z);
          if (d < 4.5 && Math.abs(activeCar.speed) < 10) {
            taxiMission.stage = 'dropoff';
            world.taxiPickupBeacon.group.visible = false;
            world.taxiPassengerNpc.group.visible = false;
            world.taxiDropoffBeacon.group.position.set(taxiMission.dropoff.x, surfaceHeightAt(taxiMission.dropoff.x, taxiMission.dropoff.z), taxiMission.dropoff.z);
            world.taxiDropoffBeacon.group.visible = true;
            sound.playDoor();
            taxiStatusEl.textContent = `Drop off at ${taxiMission.dropoff.name} (+$${taxiMission.fare})`;
            say(`Passenger picked up! Drive to ${taxiMission.dropoff.name}.`);
          }
        }
      } else if (taxiMission.stage === 'dropoff') {
        world.taxiDropoffBeacon.arrow.rotation.y += dt * 3;
        world.taxiDropoffBeacon.arrow.position.y = 3.2 + Math.sin(elapsed * 4) * 0.35;
        if (activeCar) {
          const d = Math.hypot(activeCar.x - taxiMission.dropoff.x, activeCar.z - taxiMission.dropoff.z);
          if (d < 5.0 && Math.abs(activeCar.speed) < 11) {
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

    // Nurburg Apex Ring Race Telemetry & Lap Checkpoints
    if (raceState.active && activeCar) {
      raceState.timer += dt;
      const tNow = getCurveProgress(activeCar.x, activeCar.z);
      if (tNow > 0.25 && tNow < 0.45 && raceState.sector === 0) raceState.sector = 1;
      else if (tNow > 0.5 && tNow < 0.7 && raceState.sector === 1) raceState.sector = 2;
      else if (tNow > 0.75 && tNow < 0.92 && raceState.sector === 2) raceState.sector = 3;
      else if (raceState.sector === 3 && tNow >= 0.04 && tNow < 0.2 && raceState.lastProgress > 0.8) {
        raceState.sector = 0;
        if (raceState.lap < raceState.totalLaps) {
          raceState.lap += 1;
          sound.playRaceBeep(false);
          say(`Lap ${raceState.lap}/${raceState.totalLaps}!`);
        } else {
          // Finish Race! Calculate rank vs 3 rivals
          const playerScore = raceState.totalLaps + tNow;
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
        const playerScore = raceState.lap + tNow;
        let pos = 1;
        for (const rv of world.raceRivals) {
          if (rv.lap + rv.t > playerScore) pos += 1;
        }
        raceHudEl.textContent = `Lap ${raceState.lap}/${raceState.totalLaps} · Pos ${pos}/4 · ${raceState.timer.toFixed(1)}s`;
      }
    }

    // Driving OR Walking Physics
    if (activeCar && !activeInterior) {
      const car = activeCar;
      const throttle = T.MathUtils.clamp(fwdIn, -1, 1);
      const steerInput = T.MathUtils.clamp(strIn, -1, 1);
      const handbrake = !!keys[' '] || touchFlags.drift;
      const hasFuel = car.fuel > 0.5;
      const wantNitro = (!!keys.shift || touchFlags.nitro) && car.nitro > 4 && throttle > 0.1 && hasFuel;

      if (Math.abs(throttle) > 0.1 && hasFuel) {
        car.fuel = Math.max(0, car.fuel - (0.35 + (wantNitro ? 0.9 : 0.25)) * dt);
        if (car.fuel <= 0.5) say('Out of fuel! Visit VoltFuel Station (limp mode active).');
      }

      if (wantNitro && car.speed > 2) {
        if (!car._wasNitro) sound.playTurboBurst();
        car._wasNitro = true;
        car.nitro = Math.max(0, car.nitro - 26 * dt);
      } else {
        car._wasNitro = false;
        car.nitro = Math.min(100, car.nitro + 12 * dt);
      }

      const healthFactor = car.health < 15 ? 0.45 : 1.0;
      const fuelFactor = hasFuel ? 1.0 : 0.28;
      const topSpd = car.maxSpeed * (wantNitro ? 1.48 : 1.0) * healthFactor * fuelFactor;
      const accel = (wantNitro ? 36 : 22) * healthFactor * fuelFactor;

      if (Math.abs(throttle) > 0.05) {
        car.speed += throttle * accel * dt;
      } else {
        car.speed *= Math.exp(-2.6 * dt);
      }
      if (handbrake) car.speed *= Math.exp(-1.9 * dt);
      car.speed = T.MathUtils.clamp(car.speed, -12, topSpd);

      const targetSteer = -steerInput * 0.52;
      car.steerAngle = T.MathUtils.damp(car.steerAngle, targetSteer, 10, dt);
      const speedFactor = Math.min(1, Math.abs(car.speed) / 5.5);
      const dirSign = car.speed >= -0.1 ? 1 : -1;
      const turnRate = (handbrake ? 3.2 : 2.2) * speedFactor * dirSign;
      car.heading += -steerInput * turnRate * dt;

      const vx = Math.sin(car.heading) * car.speed;
      const vz = Math.cos(car.heading) * car.speed;
      let nx = T.MathUtils.clamp(car.x + vx * dt, -212, 202);
      let nz = T.MathUtils.clamp(car.z + vz * dt, -192, 162);

      const col = resolveRectColliders(nx, nz, 1.85, world.buildingColliders);
      if (col.hit) {
        if (Math.abs(car.speed) > 13 && !car._crashCd) {
          car._crashCd = 0.6;
          const dmg = Math.min(26, Math.round((Math.abs(car.speed) - 10) * 1.3));
          car.health = Math.max(5, car.health - dmg);
          sound.playCrash();
          for (let s = 0; s < 5; s++) {
            world.spawnParticle(car.x, car.y + 0.6, car.z, (Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4, 0xfbbf24, 0.35, 0.35);
          }
          if (car.health < 35) say('Vehicle damaged! Visit MechBot Repair Garage.');
        }
        car.speed *= 0.42;
      }
      if (car._crashCd > 0) car._crashCd -= dt;
      car.x = col.x;
      car.z = col.z;

      const groundY = surfaceHeightAt(car.x, car.z);
      let onRampHeight = groundY;
      for (const r of world.ramps) {
        const dx = car.x - r.x;
        const dz = car.z - r.z;
        const c = Math.cos(-r.rotY);
        const s = Math.sin(-r.rotY);
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;
        if (Math.abs(lx) < r.halfW && Math.abs(lz) < r.halfL) {
          const t = T.MathUtils.clamp((lz + r.halfL) / (r.halfL * 2), 0, 1);
          const rampY = groundY + t * 1.65;
          if (rampY > onRampHeight) onRampHeight = rampY;
          if (t > 0.82 && Math.abs(car.speed) > 14 && !car.airborne) {
            car.vy = Math.min(12.5, Math.abs(car.speed) * 0.36);
            car.airborne = true;
            car.airTime = 0;
          }
        }
      }

      if (car.airborne || car.y > onRampHeight) {
        car.vy -= 24 * dt;
        car.y += car.vy * dt;
        car.airTime += dt;
        if (car.y <= onRampHeight) {
          car.y = onRampHeight;
          if (car.airborne && car.airTime > 0.55) {
            const bonus = Math.round(car.airTime * 30);
            state.money += bonus;
            state.mood = clamp100(state.mood + 10);
            sound.playStunt();
            say(`Mega Stunt Jump! +$${bonus}`);
            updateHud();
            save();
          }
          car.vy = 0;
          car.airborne = false;
        }
      } else {
        car.y = onRampHeight;
      }

      // Slope Pitch/Roll on Mountain Roads
      const hFwd = surfaceHeightAt(car.x + Math.sin(car.heading) * 1.6, car.z + Math.cos(car.heading) * 1.6);
      const hBack = surfaceHeightAt(car.x - Math.sin(car.heading) * 1.6, car.z - Math.cos(car.heading) * 1.6);
      const slopePitch = -Math.atan2(hFwd - hBack, 3.2);

      car.group.position.set(car.x, car.y, car.z);
      car.group.rotation.y = car.heading;
      const pitchTilt = car.airborne ? T.MathUtils.clamp(-car.vy * 0.03, -0.25, 0.25) : slopePitch - throttle * 0.02;
      car.group.rotation.x = T.MathUtils.damp(car.group.rotation.x, pitchTilt, 10, dt);
      car.group.rotation.z = T.MathUtils.damp(car.group.rotation.z, steerInput * speedFactor * 0.045, 8, dt);

      for (const fs of car.frontSteers) fs.rotation.y = car.steerAngle;
      for (const w of car.wheels) w.rotation.x += car.speed * dt * 2.2;

      const braking = (throttle < -0.1 && car.speed > 1) || handbrake;
      car.taillightMat.emissiveIntensity = braking ? 1.8 : 0.45;
      car.flameMat.opacity = wantNitro ? (0.7 + Math.random() * 0.25) : 0;
      car.flameL.scale.setScalar(wantNitro ? 0.85 + Math.random() * 0.4 : 0.01);
      car.flameR.scale.setScalar(wantNitro ? 0.85 + Math.random() * 0.4 : 0.01);

      if (car.health < 45 && Math.random() < 0.3) {
        const hx = car.x + Math.sin(car.heading) * 1.6;
        const hz = car.z + Math.cos(car.heading) * 1.6;
        world.spawnParticle(hx, car.y + 0.9, hz, 0, 1.5, 0, 0x475569, 0.55, 0.6);
      }

      const isDrifting = (handbrake || Math.abs(steerInput) > 0.72) && Math.abs(car.speed) > 9 && !car.airborne;
      if (isDrifting) {
        const bx = car.x - Math.sin(car.heading) * 1.65;
        const bz = car.z - Math.cos(car.heading) * 1.65;
        if (Math.random() < 0.75) {
          world.spawnParticle(bx + (Math.random() - 0.5) * 1.2, car.y + 0.2, bz + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.4, 1.3, (Math.random() - 0.5) * 1.4, 0xdbe2e8, 0.55, 0.75);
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

      if (wantNitro && Math.random() < 0.85) {
        const bx = car.x - Math.sin(car.heading) * 2.2;
        const bz = car.z - Math.cos(car.heading) * 2.2;
        world.spawnParticle(bx, car.y + 0.3, bz, -vx * 0.15, 0.5, -vz * 0.15, 0x38bdf8, 0.35, 0.55);
      }

      player.x = car.x;
      player.z = car.z;
      player.y = car.y;
      $('speed-val').textContent = Math.round(Math.abs(car.speed) * 4.2);
      $('nitro-pct').textContent = `${Math.round(car.nitro)}%`;
      $('nitro-bar').style.width = `${car.nitro}%`;
      $('fuel-pct').textContent = `${Math.round(car.fuel)}%`;
      $('fuel-bar').style.width = `${car.fuel}%`;
      $('car-hp-pct').textContent = `${Math.round(car.health)}%`;
      $('car-hp-bar').style.width = `${car.health}%`;

      sound.updateDriving(true, Math.min(1, Math.abs(car.speed) / 38), wantNitro, isDrifting);
      sound.updateFootstep(false, dt);
    } else {
      const len = Math.hypot(fwdIn, strIn);
      const moving = len > 0.06;
      sound.updateDriving(false, 0, false, false);
      sound.updateFootstep(moving, dt);

      if (moving) {
        const fw = fwdIn / Math.max(1, len);
        const sd = strIn / Math.max(1, len);
        const dx = sd * Math.cos(camYaw) - fw * Math.sin(camYaw);
        const dz = -sd * Math.sin(camYaw) - fw * Math.cos(camYaw);
        const walkSpeed = keys.shift ? 7.6 : 4.9;
        let nx = player.x + dx * walkSpeed * dt;
        let nz = player.z + dz * walkSpeed * dt;

        if (activeInterior) {
          const z = activeInterior.zone;
          nx = T.MathUtils.clamp(nx, z.originX - z.halfW, z.originX + z.halfW);
          nz = T.MathUtils.clamp(nz, z.originZ - z.halfD, z.originZ + z.halfD);
          const col = resolveRectColliders(nx, nz, 0.45, z.colliders);
          nx = col.x;
          nz = col.z;
        } else {
          nx = T.MathUtils.clamp(nx, -214, 204);
          nz = T.MathUtils.clamp(nz, -194, 164);
          const col = resolveRectColliders(nx, nz, 0.48, world.buildingColliders);
          nx = col.x;
          nz = col.z;
        }

        player.x = nx;
        player.z = nz;
        player.heading = Math.atan2(dx, dz);
      }

      player.y = activeInterior ? 0 : surfaceHeightAt(player.x, player.z);
      const walkRate = keys.shift ? 14 : 9.5;
      const walkAmp = moving ? (keys.shift ? 0.65 : 0.45) : 0;
      const sw = Math.sin(elapsed * walkRate) * walkAmp;
      player.ll.rotation.x = sw;
      player.lr.rotation.x = -sw;
      player.al.rotation.x = -sw * 0.65;
      player.ar.rotation.x = sw * 0.65;
      player.group.position.set(player.x, player.y + (moving ? Math.abs(Math.sin(elapsed * walkRate)) * 0.04 : 0), player.z);
      player.group.rotation.y = player.heading;
    }

    // Stadium 5v5 Football Match Proximity & Update
    const st = world.stadium;
    const onPitch = !activeInterior && !activeCar &&
      Math.abs(player.x - st.centerX) < st.halfW + 1.5 &&
      Math.abs(player.z - st.centerZ) < st.halfD + 1.5;

    if (onPitch !== matchState.active) {
      matchState.active = onPitch;
      matchHudEl.classList.toggle('hidden', !onPitch);
      $('btn-kick').classList.toggle('hidden', !onPitch);
      if (onPitch) {
        updateMatchHudText();
        say('Joined Apex Arena 5v5! Blue vs Red — First to 3 goals wins! (Space: Shoot)');
      }
    }

    if (!activeInterior) {
      world.updateFootballMatch(dt, elapsed, player, matchState.active, (scorerTeam) => {
        if (scorerTeam === 'blue') matchState.blue += 1;
        else matchState.red += 1;
        updateMatchHudText();
        if (matchState.active) {
          sound.playGoal();
          if (matchState.blue >= 3) {
            state.money += 150;
            state.mood = clamp100(state.mood + 35);
            say('BLUE TEAM WINS 5v5 MATCH! (+$150 Prize)');
            matchState.blue = 0;
            matchState.red = 0;
            updateMatchHudText();
            updateHud();
            save();
          } else if (matchState.red >= 3) {
            say('Red Team wins 3 goals! New match starting…');
            matchState.blue = 0;
            matchState.red = 0;
            updateMatchHudText();
          } else {
            say(`GOAL! ${scorerTeam === 'blue' ? 'Blue' : 'Red'} Team scores! (${matchState.blue} - ${matchState.red})`);
          }
        } else if (matchState.blue >= 3 || matchState.red >= 3) {
          matchState.blue = 0;
          matchState.red = 0;
        }
      });
    }

    // Drive-Thru, Fuel Station, Repair Garage & Race Grid proximity checks
    if (!activeInterior) {
      const dtPos = world.driveThru.driveThruPos;
      const nowInLane = Math.hypot(player.x - dtPos.x, player.z - dtPos.z) < 5.2;
      if (nowInLane !== inDriveThru) {
        inDriveThru = nowInLane;
        $('drivethru-panel').classList.toggle('hidden', !inDriveThru);
        if (inDriveThru && activeCar) say('ByteBurger Drive-Thru! Order from your window (1, 2, 3 or click).');
      }

      nearFuelStation = activeCar
        ? world.fuelStations.find((fs) => Math.hypot(activeCar.x - fs.triggerPos.x, activeCar.z - fs.triggerPos.z) < 5.4) || null
        : null;
      nearRepairGarage = activeCar
        ? world.repairGarages.find((rg) => Math.hypot(activeCar.x - rg.triggerPos.x, activeCar.z - rg.triggerPos.z) < 5.6) || null
        : null;
      nearRaceGrid = !!(activeCar && !raceState.active && Math.hypot(activeCar.x - world.raceStartPos.x, activeCar.z - world.raceStartPos.z) < 7.5);
    } else {
      if (inDriveThru) {
        inDriveThru = false;
        $('drivethru-panel').classList.add('hidden');
      }
      nearFuelStation = null;
      nearRepairGarage = null;
      nearRaceGrid = false;
    }

    // Traffic, Race Rivals & Auto-Dodging Pedestrians/Robots
    world.updateTrafficAndPedestrians(dt, elapsed, activeCar, raceState.active);

    // Collectibles
    if (!activeInterior) {
      for (const c of world.collectibles) {
        if (c.collected) continue;
        c.mesh.rotation.y += dt * 2.3;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 3 + c.id) * 0.22;
        const d = Math.hypot(player.x - c.mesh.position.x, player.z - c.mesh.position.z);
        if (d < (activeCar ? 2.8 : 1.5)) {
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
    if (!activeCar) {
      let best = 999;
      if (activeInterior) {
        for (const item of activeInterior.zone.interactables) {
          const d = Math.hypot(player.x - item.x, player.z - item.z);
          if (d < item.r && d < best) { near = item; best = d; }
        }
        const intNames = {
          home: 'Home Villa (Indoors)',
          shop: 'FreshMart (Indoors)',
          cafe: 'Horizon Café (Indoors)',
          clothes: 'Aura Boutique (Indoors)',
          cinema: 'Starlight Cinema (Indoors)',
        };
        $('place').textContent = intNames[activeInterior.key] || 'Indoors';
      } else {
        for (const car of world.cars) {
          const d = Math.hypot(player.x - car.x, player.z - car.z);
          if (d < 3.4 && d < best) { near = { type: 'car', name: `Drive ${car.name}`, car }; best = d; }
        }
        for (const pl of world.outsidePlaces) {
          const d = Math.hypot(player.x - pl.x, player.z - pl.z);
          if (d < pl.r && d < best) { near = pl; best = d; }
        }
        for (const n of world.npcs) {
          const d = Math.hypot(player.x - n.x, player.z - n.z);
          if (d < 2.6 && d < best) {
            near = { type: 'npc', name: `Talk to ${n.name}`, npcName: n.name, npcRole: n.role, isRobot: n.isRobot };
            best = d;
          }
        }
        $('place').textContent = inDriveThru
          ? 'ByteBurger Drive-Thru'
          : near
            ? near.name
            : world.getDistrictName(player.x, player.z);
      }
    } else {
      $('place').textContent = inDriveThru
        ? 'ByteBurger Drive-Thru'
        : nearFuelStation
          ? 'VoltFuel Station'
          : nearRepairGarage
            ? 'MechBot Repair Bay'
            : `${world.getDistrictName(activeCar.x, activeCar.z)} · ${activeCar.name}`;
    }

    const nearEl = $('near');
    const promptMsg = near
      ? `E — ${near.name}`
      : nearFuelStation
        ? 'E — Refuel at VoltFuel ($20)'
        : nearRepairGarage
          ? 'E — Repair Vehicle at MechBot ($35)'
          : nearRaceGrid
            ? 'E — Start Nurburg 2-Lap Race'
            : '';
    nearEl.classList.toggle('on', !!promptMsg && !inDriveThru);
    nearEl.textContent = promptMsg;

    if (!activeCar) {
      $('action').textContent = near ? `${near.name} (E)` : 'Interact (E)';
    } else if (inDriveThru) {
      $('action').textContent = 'Order Burger (E)';
    } else if (nearFuelStation) {
      $('action').textContent = 'Refuel $20 (E)';
    } else if (nearRepairGarage) {
      $('action').textContent = 'Repair $35 (E)';
    } else if (nearRaceGrid) {
      $('action').textContent = 'Start Race (E)';
    } else {
      $('action').textContent = 'Exit Car (E)';
    }

    // Very Slow Needs Decay so players explore freely for a long time!
    if (needsTimer > 45) {
      needsTimer = 0;
      state.hunger = clamp100(state.hunger - 0.45);
      state.energy = clamp100(state.energy - 0.35);
      updateHud();
      save();
    }

    if (mapTimer >= 0.05) {
      mapTimer = 0;
      drawMinimap();
    }

    // Smooth Damped Camera
    const targetX = activeCar ? activeCar.x : player.x;
    const targetY = (activeCar ? activeCar.y + 1.15 : player.y + 1.45);
    const targetZ = activeCar ? activeCar.z : player.z;
    _targetPos.set(targetX, targetY, targetZ);

    let desiredFov = 58;
    if (activeInterior) {
      _desiredCamPos.set(
        targetX + Math.sin(camYaw) * 6.2,
        Math.min(4.8, 2.3 + camPitch * 2.8),
        targetZ + Math.cos(camYaw) * 6.2
      );
      desiredFov = 62;
    } else if (camMode === 2) {
      const dist = activeCar ? 19 : 14;
      _desiredCamPos.set(targetX + Math.sin(camYaw) * 4, targetY + dist, targetZ + Math.cos(camYaw) * 9);
      desiredFov = 54;
    } else if (activeCar) {
      const followYaw = activeCar.heading + Math.PI;
      const spdRatio = Math.min(1, Math.abs(activeCar.speed) / 38);
      const dist = camMode === 1 ? 6.8 : 9.4 + spdRatio * 1.6;
      const height = camMode === 1 ? 2.5 : 3.7 + camPitch * 2.5;
      _desiredCamPos.set(
        targetX + Math.sin(followYaw) * dist,
        targetY + height,
        targetZ + Math.cos(followYaw) * dist
      );
      desiredFov = 58 + spdRatio * 14 + (activeCar._wasNitro ? 6 : 0);
    } else {
      const dist = camMode === 1 ? 5.6 : 8.6;
      _desiredCamPos.set(
        targetX + Math.sin(camYaw) * dist,
        targetY + 2.4 + camPitch * 4.5,
        targetZ + Math.cos(camYaw) * dist
      );
    }

    const dampLambda = activeCar ? 7.5 : 9.5;
    camPos.x = T.MathUtils.damp(camPos.x, _desiredCamPos.x, dampLambda, dt);
    camPos.y = T.MathUtils.damp(camPos.y, _desiredCamPos.y, dampLambda, dt);
    camPos.z = T.MathUtils.damp(camPos.z, _desiredCamPos.z, dampLambda, dt);
    camLook.x = T.MathUtils.damp(camLook.x, _targetPos.x, 12, dt);
    camLook.y = T.MathUtils.damp(camLook.y, _targetPos.y, 12, dt);
    camLook.z = T.MathUtils.damp(camLook.z, _targetPos.z, 12, dt);

    if (Math.abs(camera.fov - desiredFov) > 0.05) {
      camera.fov = T.MathUtils.damp(camera.fov, desiredFov, 6, dt);
      camera.updateProjectionMatrix();
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);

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

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    step(dt);
    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  });

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  });

  if (!isSoftwareGl && renderer.compile) {
    renderer.compile(scene, camera);
  }

  world.updateCulling(player.x, player.z, state.renderDist);
  updateHud();
  drawMinimap();
  loading.style.display = 'none';
  say('Welcome to Novaterra! Press M for Missions or Esc for Settings.');
  tick();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();