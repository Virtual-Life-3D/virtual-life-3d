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
    loading.innerHTML = '<div class="load-box"><b>Three.js yüklənmədi</b><p>İnternet bağlantısını yoxlayın.</p></div>';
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
    say('Qrafik konteksti bərpa edilir...');
  });

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.15, 240);

  const tex = createTextures(T, renderer);
  if (tex.envMap) scene.environment = tex.envMap;

  const sound = new SoundEngine();
  const models = createModelBuilders(T, tex);
  const world = createWorld(T, scene, tex, models, isSoftwareGl);

  const OUTFITS = [
    { name: 'Klassik Mavi', price: 0, shirt: 0x2563eb, pants: 0x1e293b, cap: 0xef4444 },
    { name: 'Qara Kuryer Dəri', price: 30, shirt: 0x111827, pants: 0x0f172a, cap: null },
    { name: 'Qızılı VIP Kostyum', price: 55, shirt: 0xb45309, pants: 0x1e293b, cap: null },
    { name: 'Yaşıl Küçə Stili', price: 25, shirt: 0x10b981, pants: 0x334155, cap: 0xf8fafc },
    { name: 'Qırmızı İdman Dəsti', price: 35, shirt: 0xdc2626, pants: 0x111827, cap: 0x111827 },
  ];

  const player = models.createCharacter({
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

  const defaults = {
    energy: 85,
    mood: 80,
    hunger: 75,
    money: 350,
    questStep: 0,
    stars: 0,
    timeHours: 9.25,
    outfitIdx: 0,
    ownedOutfits: [0],
  };
  let state = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem('vl-save-v10') || '{}');
    state = { ...defaults, ...saved };
    if (!Array.isArray(state.ownedOutfits)) state.ownedOutfits = [0];
  } catch (_) {}

  models.applyOutfit(player, OUTFITS[state.outfitIdx] || OUTFITS[0]);

  const clamp100 = (v) => Math.max(0, Math.min(100, v));
  function save() {
    try {
      localStorage.setItem('vl-save-v10', JSON.stringify(state));
    } catch (_) {}
  }

  function getQuestText() {
    switch (state.questStep) {
      case 0: return 'Şəhər sakini ilə tanış ol (E)';
      case 1: return 'Avtomobilə min və sür (E)';
      case 2: return 'Öz evinin (Villa) içinə gir (E)';
      case 3: return `Qızıl ulduzları topla (${Math.min(3, state.stars)}/3)`;
      default: return 'Taksi sür, Drive-Thru sifariş et, kəşf et!';
    }
  }

  function getQuestPct() {
    if (state.questStep === 0) return 10;
    if (state.questStep === 1) return 35;
    if (state.questStep === 2) return 60;
    if (state.questStep === 3) return 60 + Math.min(3, state.stars) * 13;
    return 100;
  }

  function updateHud() {
    ['energy', 'mood', 'hunger'].forEach((k) => {
      $(`${k}-v`).textContent = Math.round(state[k]);
      $(k).style.width = `${state[k]}%`;
    });
    $('money').textContent = Math.round(state.money);
    $('quest').textContent = getQuestText();
    $('progress').style.width = `${getQuestPct()}%`;
  }

  function say(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(say._timer);
    say._timer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  // Runtime Mode State
  let activeCar = null;
  let activeInterior = null;
  let near = null;
  let inDriveThru = false;
  let camMode = 0;
  let camYaw = 0.0;
  let camPitch = 0.25;
  let camPos = new T.Vector3(-12, 6, 20);
  let camLook = new T.Vector3(player.x, 1.3, player.z);
  let needsTimer = 0;
  let driftRewardTimer = 0;
  let zenMode = false;

  // Taxi Mission State
  let taxiMission = null; // { stage: 'pickup'|'dropoff', pickup, dropoff, fare }
  const taxiStatusEl = $('taxi-status');

  function startTaxiFare() {
    const stops = world.taxiStops;
    const pIdx = Math.floor(Math.random() * stops.length);
    let dIdx = Math.floor(Math.random() * stops.length);
    if (dIdx === pIdx) dIdx = (pIdx + 3) % stops.length;
    const pickup = stops[pIdx];
    const dropoff = stops[dIdx];
    const dist = Math.hypot(dropoff.x - pickup.x, dropoff.z - pickup.z);
    const fare = Math.round(45 + dist * 0.65);

    taxiMission = { stage: 'pickup', pickup, dropoff, fare };
    world.taxiPickupBeacon.group.position.set(pickup.x, 0, pickup.z);
    world.taxiPickupBeacon.group.visible = true;
    world.taxiDropoffBeacon.group.visible = false;
    world.taxiPassengerNpc.group.position.set(pickup.x + 1.1, 0, pickup.z);
    world.taxiPassengerNpc.group.visible = true;

    taxiStatusEl.classList.remove('hidden');
    taxiStatusEl.textContent = `Taksi: Sərnişini götür — ${pickup.name}`;
    say(`Yeni sifariş! ${pickup.name} məntəqəsindən sərnişin götür (+${fare} AZN)`);
  }

  function clearTaxiFare() {
    taxiMission = null;
    world.taxiPickupBeacon.group.visible = false;
    world.taxiDropoffBeacon.group.visible = false;
    world.taxiPassengerNpc.group.visible = false;
    taxiStatusEl.classList.add('hidden');
  }

  // Baku Burger Drive-Thru Orders
  const DRIVETHRU_ITEMS = {
    burger: { cost: 16, hunger: 42, energy: 6, mood: 14, label: 'Burger + Kola' },
    combo: { cost: 24, hunger: 65, energy: 15, mood: 20, label: 'Böyük Kombo Menyu' },
    drink: { cost: 8, hunger: 8, energy: 18, mood: 12, label: 'Buzlu İçki' },
  };

  function orderDriveThru(itemKey) {
    const item = DRIVETHRU_ITEMS[itemKey];
    if (!item) return;
    if (state.money < item.cost) {
      say(`${item.cost} AZN lazımdır.`);
      return;
    }
    state.money -= item.cost;
    state.hunger = clamp100(state.hunger + item.hunger);
    state.energy = clamp100(state.energy + item.energy);
    state.mood = clamp100(state.mood + item.mood);
    sound.playCoin();
    say(`${item.label} təhvil verildi! (Maşından düşmədən)`);
    updateHud();
    save();
  }

  document.querySelectorAll('[data-dt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      orderDriveThru(btn.getAttribute('data-dt'));
    });
  });

  // Clothing Shop Outfit Selector
  function openClothesPanel() {
    $('clothes-panel').classList.remove('hidden');
  }
  function closeClothesPanel() {
    $('clothes-panel').classList.add('hidden');
  }
  $('btn-close-clothes').onclick = closeClothesPanel;

  document.querySelectorAll('[data-outfit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudioOnce();
      const idx = Number(btn.getAttribute('data-outfit'));
      const outfit = OUTFITS[idx];
      if (!outfit) return;
      const owned = state.ownedOutfits.includes(idx);
      if (!owned) {
        if (state.money < outfit.price) {
          say(`Bu geyim üçün ${outfit.price} AZN lazımdır.`);
          return;
        }
        state.money -= outfit.price;
        state.ownedOutfits.push(idx);
      }
      state.outfitIdx = idx;
      state.mood = clamp100(state.mood + 15);
      models.applyOutfit(player, outfit);
      sound.playCoin();
      say(`Yeni stil geyinildi: ${outfit.name}!`);
      updateHud();
      save();
      closeClothesPanel();
    });
  });

  // Touch / Mobile / Keyboard Input
  const keys = {};
  const touchFlags = { nitro: false, drift: false };

  function unlockAudioOnce() {
    sound.unlock();
  }

  window.addEventListener('keydown', (e) => {
    unlockAudioOnce();
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e' || k === 'f') {
      if (inDriveThru && activeCar) orderDriveThru('burger');
      else interact();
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
    if (k === 'm') toggleMute();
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
    const names = ['Standart Kamera', 'Yaxın / Aksiyon Kamera', 'Yuxarıdan GTA Kamera'];
    say(names[camMode]);
  }

  function toggleMute() {
    sound.unlock();
    sound.setMuted(!sound.muted);
    $('btn-audio').textContent = sound.muted ? 'Səs: Bağlı' : 'Səs: Açıq';
  }

  function advanceTime(hours) {
    state.timeHours = (state.timeHours + hours) % 24;
    say(`Vaxt: ${world.getPeriodName(state.timeHours)}`);
    save();
  }

  $('btn-time').onclick = () => { unlockAudioOnce(); advanceTime(4); };
  $('btn-cam').onclick = () => { unlockAudioOnce(); cycleCamera(); };
  $('btn-audio').onclick = toggleMute;
  $('btn-hud').onclick = toggleZenMode;
  $('hud-restore').onclick = toggleZenMode;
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

  // === HIGH-PRECISION VIRTUAL JOYSTICK (Fixed center, deadzone, window fallback, zero camera bleed) ===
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

  // Camera Drag Orbit on Canvas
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
    closeClothesPanel();
    transitionFade(() => {
      activeInterior = { key, zone, exitReturnPos: exitReturnPos.clone() };
      player.x = zone.spawnPos.x;
      player.z = zone.spawnPos.z;
      player.heading = Math.PI;
      player.group.position.set(player.x, 0, player.z);
      camYaw = 0;
      camPos.set(player.x, 4.2, player.z + 5.5);
      camLook.set(player.x, 1.3, player.z);
      if (key === 'home' && state.questStep === 2) {
        state.questStep = 3;
        state.money += 50;
        say('Evə xoş gəldin! (+50 AZN) İndi qızıl ulduzları topla.');
      } else {
        const titles = { home: 'Villa daxili', shop: 'Supermarket', cafe: 'Kafe Xəzər', clothes: 'Paltar Dükanı' };
        say(`${titles[key] || 'Məkan'} — İçəri daxil oldun.`);
      }
      updateHud();
      save();
    });
  }

  function exitInterior() {
    if (!activeInterior) return;
    closeClothesPanel();
    const ret = activeInterior.exitReturnPos;
    transitionFade(() => {
      activeInterior = null;
      player.x = ret.x;
      player.z = ret.z;
      player.heading = 0;
      player.group.position.set(player.x, 0, player.z);
      camPos.set(player.x, 5, player.z + 9);
      say('Şəhərə çıxdın.');
    });
  }

  function interact() {
    if (activeCar) {
      const sideX = Math.cos(activeCar.heading) * 2.3;
      const sideZ = -Math.sin(activeCar.heading) * 2.3;
      player.x = T.MathUtils.clamp(activeCar.x - sideX, -64, 64);
      player.z = T.MathUtils.clamp(activeCar.z + sideZ, -64, 64);
      player.group.visible = true;
      player.group.position.set(player.x, 0, player.z);
      activeCar.occupied = false;
      const wasTaxi = activeCar.name.includes('Taksi');
      activeCar = null;
      if (wasTaxi) clearTaxiFare();
      $('drive-hud').classList.add('hidden');
      $('car-btns').classList.add('hidden');
      $('action').textContent = 'Qarşılıqlı əlaqə (E)';
      sound.updateDriving(false, 0, false, false);
      say('Avtomobildən düşdün.');
      return;
    }

    if (!near) {
      say('Yaxınlıqda qarşılıqlı əlaqə yoxdur.');
      return;
    }

    if (near.type === 'car') {
      const car = near.car;
      activeCar = car;
      car.occupied = true;
      player.group.visible = false;
      $('drive-hud').classList.remove('hidden');
      $('car-btns').classList.remove('hidden');
      $('action').textContent = 'Maşından düş (E)';
      if (state.questStep === 1) {
        state.questStep = 2;
        state.money += 40;
        say(`${car.name} — Sükan arxasına keçdin! (+40 AZN)`);
      } else {
        say(`${car.name} — Qaza bas! (Shift: Nitro, Space: Drift)`);
      }
      if (car.name.includes('Taksi')) {
        startTaxiFare();
      }
      updateHud();
      save();
      return;
    }

    if (near.type === 'enter_interior') {
      enterInterior(near.interiorKey, near.exitReturnPos);
      return;
    }
    if (near.type === 'exit_interior') {
      exitInterior();
      return;
    }
    if (near.type === 'clothes_rack') {
      openClothesPanel();
      return;
    }

    if (near.type === 'home_bed') {
      state.energy = clamp100(state.energy + 45);
      state.timeHours = (state.timeHours + 3) % 24;
      say('Rahat yataqda dincəldin! Enerji +45');
    } else if (near.type === 'home_kitchen') {
      state.hunger = clamp100(state.hunger + 40);
      say('Evdə dadlı yemək hazırladın! Aclıq +40');
    } else if (near.type === 'home_tv') {
      state.mood = clamp100(state.mood + 30);
      say('Divanda film izlədin! Əhval +30');
    } else if (near.type === 'home_pc') {
      state.mood = clamp100(state.mood + 25);
      state.money += 25;
      say('Kompüterdə layihə tamamladın! Əhval +25, +25 AZN');
    } else if (near.type === 'shop_buy') {
      if (state.money >= 18) {
        state.money -= 18;
        state.hunger = clamp100(state.hunger + 38);
        say('Marketdən təzə ərzaq aldın! Aclıq +38');
      } else {
        say('18 AZN lazımdır.');
      }
    } else if (near.type === 'cafe_buy') {
      if (state.money >= 14) {
        state.money -= 14;
        state.mood = clamp100(state.mood + 30);
        state.energy = clamp100(state.energy + 15);
        say('İsti qəhvə və desert! Əhval +30, Enerji +15');
      } else {
        say('14 AZN lazımdır.');
      }
    } else if (near.type === 'park') {
      state.mood = clamp100(state.mood + 16);
      state.energy = clamp100(state.energy + 10);
      say('Fəvvarə kənarında təmiz hava aldın!');
    } else if (near.type === 'npc') {
      state.mood = clamp100(state.mood + 15);
      if (state.questStep === 0) {
        state.questStep = 1;
        state.money += 50;
        say(`${near.npcName || 'Şəhər sakini'} ilə tanış oldun! (+50 AZN) İndi bir maşına min.`);
      } else {
        say(`${near.npcName || 'Sakin'}: Şəhərimizdə hava bu gün möhtəşəmdir!`);
      }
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

  // === MIDDLE-RIGHT MINIMAP RENDERER ===
  const mapCanvas = $('minimap');
  const mapCtx = mapCanvas.getContext('2d');
  const mapCoordsEl = $('map-coords');
  let mapTimer = 0;

  function drawMinimap() {
    const W = mapCanvas.width;
    const H = mapCanvas.height;
    const half = W / 2;
    const span = 140; // covers -70..+70 world coordinates
    const toMapX = (wx) => ((wx + 70) / span) * W;
    const toMapY = (wz) => ((wz + 70) / span) * H;

    if (activeInterior) {
      mapCtx.fillStyle = '#182430';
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
      mapCtx.font = '600 11px sans-serif';
      mapCtx.textAlign = 'center';
      mapCtx.fillText('Daxili Məkan', half, 17);
      mapCoordsEl.textContent = 'İçəri';
      return;
    }

    // Background grass
    mapCtx.fillStyle = '#1d3a2c';
    mapCtx.fillRect(0, 0, W, H);

    // East River
    mapCtx.fillStyle = '#1d4ed8';
    mapCtx.fillRect(toMapX(66), 0, W - toMapX(66), H);

    // Central Park square
    mapCtx.fillStyle = '#2d5a3b';
    mapCtx.fillRect(toMapX(6), toMapY(6), toMapX(30) - toMapX(6), toMapY(30) - toMapY(6));

    // Road Grid
    mapCtx.fillStyle = '#334155';
    const rw = (9 / span) * W;
    for (const ro of world.roadOffsets) {
      mapCtx.fillRect(toMapX(ro) - rw / 2, 0, rw, H);
      mapCtx.fillRect(0, toMapY(ro) - rw / 2, W, rw);
    }

    // Landmarks
    mapCtx.font = 'bold 9px sans-serif';
    mapCtx.textAlign = 'center';
    for (const loc of world.mapLocations) {
      const mx = toMapX(loc.x);
      const my = toMapY(loc.z);
      mapCtx.fillStyle = loc.color;
      mapCtx.fillRect(mx - 4, my - 4, 8, 8);
      mapCtx.fillStyle = '#f8fafc';
      mapCtx.fillText(loc.label, mx, my - 6);
    }

    // Golden Stars
    mapCtx.fillStyle = '#facc15';
    for (const st of world.collectibles) {
      if (st.collected) continue;
      mapCtx.fillRect(toMapX(st.mesh.position.x) - 1.5, toMapY(st.mesh.position.z) - 1.5, 3, 3);
    }

    // Parked / Drivable Cars
    for (const car of world.cars) {
      if (car.occupied) continue;
      const cx = toMapX(car.x);
      const cy = toMapY(car.z);
      mapCtx.fillStyle = car.name.includes('Taksi') ? '#facc15' : '#94a3b8';
      mapCtx.fillRect(cx - 2.5, cy - 2.5, 5, 5);
    }

    // Taxi Mission Target + Route Guide Line
    const px = activeCar ? activeCar.x : player.x;
    const pz = activeCar ? activeCar.z : player.z;
    if (taxiMission) {
      const tgt = taxiMission.stage === 'pickup' ? taxiMission.pickup : taxiMission.dropoff;
      const tx = toMapX(tgt.x);
      const ty = toMapY(tgt.z);
      mapCtx.strokeStyle = taxiMission.stage === 'pickup' ? '#22c55e' : '#facc15';
      mapCtx.lineWidth = 1.5;
      mapCtx.setLineDash([4, 3]);
      mapCtx.beginPath();
      mapCtx.moveTo(toMapX(px), toMapY(pz));
      mapCtx.lineTo(tx, ty);
      mapCtx.stroke();
      mapCtx.setLineDash([]);

      mapCtx.fillStyle = taxiMission.stage === 'pickup' ? '#22c55e' : '#facc15';
      mapCtx.beginPath();
      mapCtx.arc(tx, ty, 5.5, 0, Math.PI * 2);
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
    mapCtx.moveTo(0, -6);
    mapCtx.lineTo(4.5, 5);
    mapCtx.lineTo(0, 2.5);
    mapCtx.lineTo(-4.5, 5);
    mapCtx.closePath();
    mapCtx.fill();
    mapCtx.restore();

    mapCoordsEl.textContent = `${Math.round(px)}, ${Math.round(pz)}`;
  }

  // Scratch vectors
  const _targetPos = new T.Vector3();
  const _desiredCamPos = new T.Vector3();
  const clock = new T.Clock();
  let elapsed = 0;

  function step(dt) {
    elapsed += dt;
    needsTimer += dt;
    mapTimer += dt;

    // Day/night clock
    state.timeHours = (state.timeHours + dt * 0.16) % 24;
    const hInt = Math.floor(state.timeHours);
    const mInt = Math.floor((state.timeHours - hInt) * 60);
    $('time').textContent = `${String(hInt).padStart(2, '0')}:${String(mInt).padStart(2, '0')}`;
    $('period').textContent = world.getPeriodName(state.timeHours);

    const fwdIn = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joy.y;
    const strIn = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;

    const focusX = activeInterior ? activeInterior.zone.originX : (activeCar ? activeCar.x : player.x);
    const focusZ = activeInterior ? activeInterior.zone.originZ : (activeCar ? activeCar.z : player.z);
    const nightAmt = world.updateAtmosphere(state.timeHours, elapsed, focusX, focusZ);

    if (activeInterior?.zone.fireLight) {
      activeInterior.zone.fireLight.intensity = 1.35 + Math.sin(elapsed * 14) * 0.25 + Math.cos(elapsed * 23) * 0.15;
    }
    if (activeInterior?.zone.tvScreen) {
      const hue = (elapsed * 0.08) % 1;
      activeInterior.zone.tvScreen.emissive.setHSL(hue, 0.7, 0.45);
    }

    // Taxi Beacons Animation & Passenger Boarding/Dropoff
    if (taxiMission) {
      if (taxiMission.stage === 'pickup') {
        world.taxiPickupBeacon.arrow.rotation.y += dt * 3;
        world.taxiPickupBeacon.arrow.position.y = 3.2 + Math.sin(elapsed * 4) * 0.35;
        world.taxiPassengerNpc.al.rotation.x = -2.4 + Math.sin(elapsed * 8) * 0.35;
        if (activeCar) {
          const d = Math.hypot(activeCar.x - taxiMission.pickup.x, activeCar.z - taxiMission.pickup.z);
          if (d < 4.4 && Math.abs(activeCar.speed) < 10) {
            taxiMission.stage = 'dropoff';
            world.taxiPickupBeacon.group.visible = false;
            world.taxiPassengerNpc.group.visible = false;
            world.taxiDropoffBeacon.group.position.set(taxiMission.dropoff.x, 0, taxiMission.dropoff.z);
            world.taxiDropoffBeacon.group.visible = true;
            sound.playDoor();
            taxiStatusEl.textContent = `Sərnişin mindi → ${taxiMission.dropoff.name} (+${taxiMission.fare} AZN)`;
            say(`Sərnişin mindi! ${taxiMission.dropoff.name} tərəfə sür.`);
          }
        }
      } else if (taxiMission.stage === 'dropoff') {
        world.taxiDropoffBeacon.arrow.rotation.y += dt * 3;
        world.taxiDropoffBeacon.arrow.position.y = 3.2 + Math.sin(elapsed * 4) * 0.35;
        if (activeCar) {
          const d = Math.hypot(activeCar.x - taxiMission.dropoff.x, activeCar.z - taxiMission.dropoff.z);
          if (d < 4.8 && Math.abs(activeCar.speed) < 11) {
            const reward = taxiMission.fare;
            state.money += reward;
            state.mood = clamp100(state.mood + 12);
            sound.playStunt();
            say(`Sərnişin çatdırıldı! +${reward} AZN qazandın!`);
            updateHud();
            save();
            startTaxiFare();
          }
        }
      }
    }

    // Driving or On-Foot Physics
    if (activeCar && !activeInterior) {
      const car = activeCar;
      const throttle = T.MathUtils.clamp(fwdIn, -1, 1);
      const steerInput = T.MathUtils.clamp(strIn, -1, 1);
      const handbrake = !!keys[' '] || touchFlags.drift;
      const wantNitro = (!!keys.shift || touchFlags.nitro) && car.nitro > 4 && throttle > 0.1;

      if (wantNitro && car.speed > 2) {
        if (!car._wasNitro) sound.playTurboBurst();
        car._wasNitro = true;
        car.nitro = Math.max(0, car.nitro - 28 * dt);
      } else {
        car._wasNitro = false;
        car.nitro = Math.min(100, car.nitro + 12 * dt);
      }

      const topSpd = car.maxSpeed * (wantNitro ? 1.48 : 1.0);
      const accel = wantNitro ? 36 : 21;

      if (Math.abs(throttle) > 0.05) {
        car.speed += throttle * accel * dt;
      } else {
        car.speed *= Math.exp(-2.6 * dt);
      }
      if (handbrake) {
        car.speed *= Math.exp(-1.9 * dt);
      }
      car.speed = T.MathUtils.clamp(car.speed, -12, topSpd);

      const targetSteer = -steerInput * 0.52;
      car.steerAngle = T.MathUtils.damp(car.steerAngle, targetSteer, 10, dt);
      const speedFactor = Math.min(1, Math.abs(car.speed) / 5.5);
      const dirSign = car.speed >= -0.1 ? 1 : -1;
      const turnRate = (handbrake ? 3.2 : 2.2) * speedFactor * dirSign;
      car.heading += -steerInput * turnRate * dt;

      const vx = Math.sin(car.heading) * car.speed;
      const vz = Math.cos(car.heading) * car.speed;
      let nx = T.MathUtils.clamp(car.x + vx * dt, -64, 64);
      let nz = T.MathUtils.clamp(car.z + vz * dt, -64, 64);

      const col = resolveRectColliders(nx, nz, 1.85, world.buildingColliders);
      if (col.hit) car.speed *= 0.45;
      car.x = col.x;
      car.z = col.z;

      // Stunt Jump Ramps
      let onRampHeight = 0;
      for (const r of world.ramps) {
        const dx = car.x - r.x;
        const dz = car.z - r.z;
        const c = Math.cos(-r.rotY);
        const s = Math.sin(-r.rotY);
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;
        if (Math.abs(lx) < r.halfW && Math.abs(lz) < r.halfL) {
          const t = T.MathUtils.clamp((lz + r.halfL) / (r.halfL * 2), 0, 1);
          const rampY = t * 1.65;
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
            say(`Möhtəşəm tullanış! +${bonus} AZN`);
            updateHud();
            save();
          }
          car.vy = 0;
          car.airborne = false;
        }
      } else {
        car.y = onRampHeight;
      }

      car.group.position.set(car.x, car.y, car.z);
      car.group.rotation.y = car.heading;
      const pitchTilt = car.airborne ? T.MathUtils.clamp(-car.vy * 0.03, -0.25, 0.25) : -throttle * 0.025;
      car.group.rotation.x = T.MathUtils.damp(car.group.rotation.x, pitchTilt, 8, dt);
      car.group.rotation.z = T.MathUtils.damp(car.group.rotation.z, steerInput * speedFactor * 0.045, 8, dt);

      for (const fs of car.frontSteers) fs.rotation.y = car.steerAngle;
      for (const w of car.wheels) w.rotation.x += car.speed * dt * 2.2;

      const braking = (throttle < -0.1 && car.speed > 1) || handbrake;
      car.taillightMat.emissiveIntensity = braking ? 1.8 : 0.45;
      car.flameMat.opacity = wantNitro ? (0.7 + Math.random() * 0.25) : 0;
      car.flameL.scale.setScalar(wantNitro ? 0.85 + Math.random() * 0.4 : 0.01);
      car.flameR.scale.setScalar(wantNitro ? 0.85 + Math.random() * 0.4 : 0.01);

      const isDrifting = (handbrake || Math.abs(steerInput) > 0.72) && Math.abs(car.speed) > 9 && !car.airborne;
      if (isDrifting) {
        const bx = car.x - Math.sin(car.heading) * 1.65;
        const bz = car.z - Math.cos(car.heading) * 1.65;
        if (Math.random() < 0.75) {
          world.spawnParticle(bx + (Math.random() - 0.5) * 1.2, 0.2, bz + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.4, 1.3, (Math.random() - 0.5) * 1.4, 0xdbe2e8, 0.55, 0.75);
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
      $('speed-val').textContent = Math.round(Math.abs(car.speed) * 4.2);
      $('nitro-pct').textContent = `${Math.round(car.nitro)}%`;
      $('nitro-bar').style.width = `${car.nitro}%`;

      sound.updateDriving(true, Math.min(1, Math.abs(car.speed) / 36), wantNitro, isDrifting);
      sound.updateFootstep(false, dt);
    } else {
      // On-Foot Walking with Corrected Camera-Relative Axes!
      const len = Math.hypot(fwdIn, strIn);
      const moving = len > 0.06;
      sound.updateDriving(false, 0, false, false);
      sound.updateFootstep(moving, dt);

      if (moving) {
        const fw = fwdIn / Math.max(1, len);
        const sd = strIn / Math.max(1, len);
        // Camera forward = (-sin(camYaw), -cos(camYaw)); Camera right = (+cos(camYaw), -sin(camYaw))
        const dx = sd * Math.cos(camYaw) - fw * Math.sin(camYaw);
        const dz = -sd * Math.sin(camYaw) - fw * Math.cos(camYaw);
        const walkSpeed = keys.shift ? 7.2 : 4.7;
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
          nx = T.MathUtils.clamp(nx, -66, 66);
          nz = T.MathUtils.clamp(nz, -66, 66);
          const col = resolveRectColliders(nx, nz, 0.48, world.buildingColliders);
          nx = col.x;
          nz = col.z;
        }

        player.x = nx;
        player.z = nz;
        player.heading = Math.atan2(dx, dz);
      }

      const walkRate = keys.shift ? 14 : 9.5;
      const walkAmp = moving ? (keys.shift ? 0.65 : 0.45) : 0;
      const sw = Math.sin(elapsed * walkRate) * walkAmp;
      player.ll.rotation.x = sw;
      player.lr.rotation.x = -sw;
      player.al.rotation.x = -sw * 0.65;
      player.ar.rotation.x = sw * 0.65;
      player.group.position.set(player.x, moving ? Math.abs(Math.sin(elapsed * walkRate)) * 0.04 : 0, player.z);
      player.group.rotation.y = player.heading;
    }

    // Check Baku Burger Drive-Thru Lane proximity (Works inside Car OR on foot!)
    if (!activeInterior) {
      const dtPos = world.driveThru.driveThruPos;
      const dDriveThru = Math.hypot(player.x - dtPos.x, player.z - dtPos.z);
      const nowInLane = dDriveThru < 5.2;
      if (nowInLane !== inDriveThru) {
        inDriveThru = nowInLane;
        $('drivethru-panel').classList.toggle('hidden', !inDriveThru);
        if (inDriveThru && activeCar) {
          say('Baku Burger Drive-Thru! Maşından düşmədən sifariş ver (1, 2, 3 və ya kliklə).');
        }
      }
    } else if (inDriveThru) {
      inDriveThru = false;
      $('drivethru-panel').classList.add('hidden');
    }

    // Update Traffic & Auto-Dodging Pedestrians
    world.updateTrafficAndPedestrians(dt, elapsed, activeCar);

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
            say('Bütün tapşırıqlar tamamlandı! (+100 AZN Bonus)');
          } else {
            say(`Qızıl ulduz toplandı! +50 AZN (${state.stars}/12)`);
          }
          updateHud();
          save();
        }
      }
    }

    // Nearest Interactable
    near = null;
    if (!activeCar) {
      let best = 999;
      if (activeInterior) {
        for (const item of activeInterior.zone.interactables) {
          const d = Math.hypot(player.x - item.x, player.z - item.z);
          if (d < item.r && d < best) {
            near = item;
            best = d;
          }
        }
        const intNames = {
          home: 'Öz Evin (Daxili)',
          shop: 'Supermarket (Daxili)',
          cafe: 'Kafe Xəzər (Daxili)',
          clothes: 'Paltar Dükanı (Daxili)',
        };
        $('place').textContent = intNames[activeInterior.key] || 'Daxili Məkan';
      } else {
        for (const car of world.cars) {
          const d = Math.hypot(player.x - car.x, player.z - car.z);
          if (d < 3.4 && d < best) {
            near = { type: 'car', name: `${car.name} — Maşına min`, car };
            best = d;
          }
        }
        for (const pl of world.outsidePlaces) {
          const d = Math.hypot(player.x - pl.x, player.z - pl.z);
          if (d < pl.r && d < best) {
            near = pl;
            best = d;
          }
        }
        for (const n of world.npcs) {
          const d = Math.hypot(player.x - n.x, player.z - n.z);
          if (d < 2.6 && d < best) {
            near = { type: 'npc', name: `${n.name} ilə danış`, npcName: n.name };
            best = d;
          }
        }
        const inPark = Math.hypot(player.x - 18, player.z - 18) < 12;
        $('place').textContent = inDriveThru
          ? 'Baku Burger · Drive-Thru'
          : near
            ? near.name.split(' — ')[0]
            : inPark
              ? 'Mərkəzi Park'
              : 'Şəhər Küçələri';
      }
    } else {
      $('place').textContent = inDriveThru ? 'Baku Burger · Drive-Thru' : activeCar.name;
    }

    const nearEl = $('near');
    nearEl.classList.toggle('on', !!near && !activeCar && !inDriveThru);
    nearEl.textContent = near ? `E — ${near.name}` : '';
    if (!activeCar) {
      $('action').textContent = near ? `${near.name.split(' (')[0]} (E)` : 'Qarşılıqlı əlaqə (E)';
    } else if (inDriveThru) {
      $('action').textContent = 'Burger Sifariş Et (E)';
    } else {
      $('action').textContent = 'Maşından düş (E)';
    }

    // Needs Decay
    if (needsTimer > 22) {
      needsTimer = 0;
      state.hunger = clamp100(state.hunger - 1.4);
      state.energy = clamp100(state.energy - 0.9);
      updateHud();
      save();
    }

    // Update Minimap (~20 fps)
    if (mapTimer >= 0.05) {
      mapTimer = 0;
      drawMinimap();
    }

    // Smooth Damped Camera
    const targetX = activeCar ? activeCar.x : player.x;
    const targetY = activeCar ? activeCar.y + 1.15 : 1.45;
    const targetZ = activeCar ? activeCar.z : player.z;
    _targetPos.set(targetX, targetY, targetZ);

    let desiredFov = 58;
    if (activeInterior) {
      _desiredCamPos.set(
        targetX + Math.sin(camYaw) * 6.2,
        Math.min(4.1, 2.3 + camPitch * 2.8),
        targetZ + Math.cos(camYaw) * 6.2
      );
      desiredFov = 62;
    } else if (camMode === 2) {
      const dist = activeCar ? 18 : 13;
      _desiredCamPos.set(targetX + Math.sin(camYaw) * 4, dist, targetZ + Math.cos(camYaw) * 9);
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

  updateHud();
  drawMinimap();
  loading.style.display = 'none';
  say('Şəhərə xoş gəldin! Taksi sür, Baku Burger-də sifariş ver və Paltar dükanına baş çək.');
  tick();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();