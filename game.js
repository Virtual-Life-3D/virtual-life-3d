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

  // Software WebGL detection (SwiftShader / llvmpipe / WARP) — scales only rendering cost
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

  // Renderer & Scene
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

  // Player Avatar
  const player = models.createCharacter({
    shirt: 0x2563eb,
    pants: 0x1e293b,
    hair: 0x3b2820,
    cap: 0xef4444,
    backpack: true,
  });
  player.x = -12;
  player.z = 10;
  player.y = 0;
  player.heading = Math.PI * 0.75;
  player.group.position.set(player.x, 0, player.z);
  scene.add(player.group);

  // Persistent Game State
  const defaults = {
    energy: 85,
    mood: 80,
    hunger: 75,
    money: 350,
    questStep: 0, // 0: meet NPC, 1: drive car, 2: enter house, 3: collect 3 stars, 4: done
    stars: 0,
    timeHours: 9.25,
  };
  let state = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem('vl-save-v10') || '{}');
    state = { ...defaults, ...saved };
  } catch (_) {}

  const clamp100 = (v) => Math.max(0, Math.min(100, v));
  function save() {
    try {
      localStorage.setItem('vl-save-v10', JSON.stringify(state));
    } catch (_) {}
  }

  function getQuestText() {
    switch (state.questStep) {
      case 0: return 'Şəhər sakini ilə tanış ol (E)';
      case 1: return 'Avtomobilə min və şəhərdə sür (E)';
      case 2: return 'Öz evinin (Villa) içinə gir (E)';
      case 3: return `Qızıl ulduzları topla (${Math.min(3, state.stars)}/3)`;
      default: return 'Şəhər əfsanəsi! Sərbəst kəşf et';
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
    say._timer = setTimeout(() => toast.classList.remove('show'), 3000);
  }

  // Runtime Mode State
  let activeCar = null;
  let activeInterior = null; // null or { key, zone, exitReturnPos }
  let near = null;
  let camMode = 0; // 0: chase/orbit, 1: cinematic low/far, 2: top-down GTA classic
  let camYaw = 0.35;
  let camPitch = 0.25;
  let camPos = new T.Vector3(-6, 6, 18);
  let camLook = new T.Vector3(player.x, 1.3, player.z);
  let needsTimer = 0;
  let driftRewardTimer = 0;
  let zenMode = false;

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
    if (k === 'e' || k === 'f') interact();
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
    const period = world.getPeriodName(state.timeHours);
    say(`Vaxt: ${period}`);
    save();
  }

  $('btn-time').onclick = () => { unlockAudioOnce(); advanceTime(4); };
  $('btn-cam').onclick = () => { unlockAudioOnce(); cycleCamera(); };
  $('btn-audio').onclick = toggleMute;
  $('btn-hud').onclick = toggleZenMode;
  $('hud-restore').onclick = toggleZenMode;
  $('action').onclick = () => { unlockAudioOnce(); interact(); };

  // Car Action Touch Buttons
  $('btn-horn').onclick = () => { unlockAudioOnce(); sound.playHorn(); };
  const bindHold = (el, flag) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); unlockAudioOnce(); touchFlags[flag] = true; });
    el.addEventListener('pointerup', () => { touchFlags[flag] = false; });
    el.addEventListener('pointercancel', () => { touchFlags[flag] = false; });
    el.addEventListener('pointerleave', () => { touchFlags[flag] = false; });
  };
  bindHold($('btn-nitro'), 'nitro');
  bindHold($('btn-drift'), 'drift');

  // Virtual Joystick
  const joy = { x: 0, y: 0 };
  const joyEl = $('joy');
  const stickEl = $('stick');
  let joyId = null;

  function updateJoy(e) {
    const r = joyEl.getBoundingClientRect();
    let dx = e.clientX - r.left - r.width / 2;
    let dy = e.clientY - r.top - r.height / 2;
    const max = r.width * 0.34;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    joy.x = dx / max;
    joy.y = dy / max;
    stickEl.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function resetJoy() {
    joyId = null;
    joy.x = 0;
    joy.y = 0;
    stickEl.style.transform = 'translate(0, 0)';
  }

  joyEl.addEventListener('pointerdown', (e) => {
    unlockAudioOnce();
    joyId = e.pointerId;
    joyEl.setPointerCapture(joyId);
    updateJoy(e);
  });
  joyEl.addEventListener('pointermove', (e) => {
    if (e.pointerId === joyId) updateJoy(e);
  });
  joyEl.addEventListener('pointerup', resetJoy);
  joyEl.addEventListener('pointercancel', resetJoy);

  // Camera Drag Orbit on Canvas
  let drag = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    unlockAudioOnce();
    drag = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    camYaw -= (e.clientX - drag.x) * 0.0055;
    camPitch = T.MathUtils.clamp(camPitch + (e.clientY - drag.y) * 0.0035, 0.05, 0.72);
    drag = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointerup', () => { drag = null; });

  // Fade transition helper for entering/exiting buildings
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
    transitionFade(() => {
      activeInterior = { key, zone, exitReturnPos: exitReturnPos.clone() };
      player.x = zone.spawnPos.x;
      player.z = zone.spawnPos.z;
      player.heading = Math.PI;
      player.group.position.set(player.x, 0, player.z);
      camPos.set(player.x, 4.2, player.z + 5.5);
      camLook.set(player.x, 1.3, player.z);
      if (key === 'home' && state.questStep === 2) {
        state.questStep = 3;
        state.money += 50;
        say('Evə xoş gəldin! (+50 AZN) İndi qızıl ulduzları topla.');
      } else {
        say('İçəri daxil oldun. Geniş otaqları kəşf et!');
      }
      updateHud();
      save();
    });
  }

  function exitInterior() {
    if (!activeInterior) return;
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

  // Main Interaction Handler (E / Button)
  function interact() {
    if (activeCar) {
      // Exit vehicle safely onto left side
      const sideX = Math.cos(activeCar.heading) * 2.3;
      const sideZ = -Math.sin(activeCar.heading) * 2.3;
      player.x = T.MathUtils.clamp(activeCar.x - sideX, -64, 64);
      player.z = T.MathUtils.clamp(activeCar.z + sideZ, -64, 64);
      player.group.visible = true;
      player.group.position.set(player.x, 0, player.z);
      activeCar.occupied = false;
      activeCar = null;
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

    // Interior & City Activity Interactions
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

  // Collision Helper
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

  // Pre-allocated scratch vectors for render loop
  const _targetPos = new T.Vector3();
  const _desiredCamPos = new T.Vector3();
  const clock = new T.Clock();
  let elapsed = 0;

  function step(dt) {
    elapsed += dt;
    needsTimer += dt;

    // Advance 24h day/night clock (~144 seconds per full 24h cycle)
    state.timeHours = (state.timeHours + dt * 0.16) % 24;
    const hInt = Math.floor(state.timeHours);
    const mInt = Math.floor((state.timeHours - hInt) * 60);
    $('time').textContent = `${String(hInt).padStart(2, '0')}:${String(mInt).padStart(2, '0')}`;
    $('period').textContent = world.getPeriodName(state.timeHours);

    // Input axes
    const fwdIn = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joy.y;
    const strIn = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;

    // 1. Update Atmosphere & City World (only full shadows/sky when outdoors, or keep sky updated cheaply)
    const focusX = activeInterior ? activeInterior.zone.originX : (activeCar ? activeCar.x : player.x);
    const focusZ = activeInterior ? activeInterior.zone.originZ : (activeCar ? activeCar.z : player.z);
    const nightAmt = world.updateAtmosphere(state.timeHours, elapsed, focusX, focusZ);

    // Animate Villa fireplace & TV when inside Home
    if (activeInterior?.zone.fireLight) {
      activeInterior.zone.fireLight.intensity = 1.35 + Math.sin(elapsed * 14) * 0.25 + Math.cos(elapsed * 23) * 0.15;
    }
    if (activeInterior?.zone.tvScreen) {
      const hue = (elapsed * 0.08) % 1;
      activeInterior.zone.tvScreen.emissive.setHSL(hue, 0.7, 0.45);
    }

    // 2. Player On-Foot or Driving Physics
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

      // Steering (sharpens during drift!)
      const targetSteer = -steerInput * 0.52;
      car.steerAngle = T.MathUtils.damp(car.steerAngle, targetSteer, 10, dt);
      const speedFactor = Math.min(1, Math.abs(car.speed) / 6);
      const dirSign = car.speed >= -0.1 ? 1 : -1;
      const turnRate = (handbrake ? 3.2 : 2.15) * speedFactor * dirSign;
      car.heading += -steerInput * turnRate * dt;

      const vx = Math.sin(car.heading) * car.speed;
      const vz = Math.cos(car.heading) * car.speed;
      let nx = T.MathUtils.clamp(car.x + vx * dt, -64, 64);
      let nz = T.MathUtils.clamp(car.z + vz * dt, -64, 64);

      const col = resolveRectColliders(nx, nz, 1.85, world.buildingColliders);
      if (col.hit) {
        car.speed *= 0.45;
      }
      car.x = col.x;
      car.z = col.z;

      // Stunt Jump Ramp Physics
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

      // Visual Car Roll/Pitch + Spinning Wheels + Headlight/Brake/Nitro Effects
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

      // Sync player position with car & update Speedometer HUD
      player.x = car.x;
      player.z = car.z;
      const kmh = Math.round(Math.abs(car.speed) * 4.2);
      $('speed-val').textContent = kmh;
      $('nitro-pct').textContent = `${Math.round(car.nitro)}%`;
      $('nitro-bar').style.width = `${car.nitro}%`;

      sound.updateDriving(true, Math.min(1, Math.abs(car.speed) / 36), wantNitro, isDrifting);
      sound.updateFootstep(false, dt);
    } else {
      // On-foot Walking (Outdoors or Inside Spacious Interior)
      const len = Math.hypot(fwdIn, strIn);
      const moving = len > 0.08;
      sound.updateDriving(false, 0, false, false);
      sound.updateFootstep(moving, dt);

      if (moving) {
        const fw = fwdIn / Math.max(1, len);
        const sd = strIn / Math.max(1, len);
        const dx = sd * Math.cos(camYaw) + fw * Math.sin(camYaw);
        const dz = sd * Math.sin(camYaw) - fw * Math.cos(camYaw);
        const walkSpeed = keys.shift ? 7.2 : 4.5;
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

    // 3. Update Traffic & Auto-Dodging City Pedestrians (Always active outdoors!)
    world.updateTrafficAndPedestrians(dt, elapsed, activeCar);

    // 4. Collectibles Rotation & Pickup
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

    // 5. Find Nearest Interactable (Car / Door / Interior Item / NPC / Park)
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
        $('place').textContent = activeInterior.key === 'home' ? 'Öz Evin (Daxili)' : activeInterior.key === 'shop' ? 'Supermarket (Daxili)' : 'Kafe Xəzər (Daxili)';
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
        $('place').textContent = near ? near.name.split(' — ')[0] : inPark ? 'Mərkəzi Park' : 'Şəhər Küçələri';
      }
    } else {
      $('place').textContent = activeCar.name;
    }

    const nearEl = $('near');
    nearEl.classList.toggle('on', !!near && !activeCar);
    nearEl.textContent = near ? `E — ${near.name}` : '';
    if (!activeCar) {
      $('action').textContent = near ? `${near.name.split(' (')[0]} (E)` : 'Qarşılıqlı əlaqə (E)';
    }

    // 6. Needs Decay
    if (needsTimer > 22) {
      needsTimer = 0;
      state.hunger = clamp100(state.hunger - 1.4);
      state.energy = clamp100(state.energy - 0.9);
      updateHud();
      save();
    }

    // 7. Smooth Damped Camera Choreography
    const targetX = activeCar ? activeCar.x : player.x;
    const targetY = (activeCar ? activeCar.y + 1.15 : 1.45);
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
      // Classic GTA Top-Down angled camera
      const dist = activeCar ? 18 : 13;
      _desiredCamPos.set(targetX + Math.sin(camYaw) * 4, dist, targetZ + Math.cos(camYaw) * 9);
      desiredFov = 54;
    } else if (activeCar) {
      // Smooth dynamic chase camera behind car + speed FOV boost
      const followYaw = activeCar.heading + Math.PI + (camMode === 1 ? 0 : 0);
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

    // Subtle sky/night exposure balancing
    renderer.toneMappingExposure = 1.08 + nightAmt * 0.12;
  }

  // Software-WebGL Paced Render Loop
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
  loading.style.display = 'none';
  say('Şəhərə xoş gəldin! Maşın sür, evlərin içinə gir və kəşf et.');
  tick();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();