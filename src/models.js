// Procedural multi-part 3D model builders: male/female avatars, robots, 6 cool cars, aircraft, buildings, gas/repair stations, cinema, stadium
export function createModelBuilders(T, tex) {
  const matCache = new Map();
  function stdMat(color, roughness = 0.72, metalness = 0.06, map = null, extra = {}) {
    const key = `${color}|${roughness}|${metalness}|${map ? map.uuid : ''}|${extra.emissive || 0}|${extra.emissiveIntensity || 0}`;
    if (!extra.unique && matCache.has(key)) return matCache.get(key);
    const m = new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      map: map || null,
      ...extra,
    });
    if (!extra.unique) matCache.set(key, m);
    return m;
  }

  function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addCyl(parent, rt, rb, h, seg, mat, x, y, z, shadow = true) {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(10,18,24,0.55)');
    g.addColorStop(0.6, 'rgba(10,18,24,0.22)');
    g.addColorStop(1, 'rgba(10,18,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();

  function addContactShadow(parent, sx, sz, y = 0.025) {
    const m = new T.Mesh(
      new T.PlaneGeometry(sx, sz),
      new T.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    parent.add(m);
    return m;
  }

  // 1. Male / Female Articulated Character with live gender & outfit switching
  function createCharacter({
    gender = 'male', // 'male' | 'female'
    shirt = 0x3b82f6,
    pants = 0x2a3b4e,
    skin = 0xe5b28a,
    hair = 0x3f2d22,
    cap = null,
    backpack = false,
  } = {}) {
    const g = new T.Group();
    const mShirt = stdMat(shirt, 0.76, 0.04, null, { unique: true });
    const mCollar = stdMat(0xf1f5f9, 0.7, 0.05);
    const mPants = stdMat(pants, 0.85, 0.03, null, { unique: true });
    const mSkin = stdMat(skin, 0.72, 0.02);
    const mHair = stdMat(hair, 0.88, 0.02, null, { unique: true });
    const mShoe = stdMat(0x232931, 0.6, 0.15);
    const mEye = stdMat(0x16202a, 0.3, 0.1);
    const mEyeWhite = stdMat(0xffffff, 0.4, 0.05);
    const mLip = stdMat(0xc96a73, 0.6, 0.05);

    addContactShadow(g, 0.95, 0.95, 0.02);

    const bodyGroup = new T.Group();
    g.add(bodyGroup);

    // Torso
    const torso = addBox(bodyGroup, 0.54, 0.68, 0.29, mShirt, 0, 1.12, 0);
    addBox(bodyGroup, 0.28, 0.1, 0.31, mCollar, 0, 1.43, 0);
    addBox(bodyGroup, 0.56, 0.08, 0.31, stdMat(0x1e293b, 0.5, 0.3), 0, 0.79, 0);

    if (backpack) {
      addBox(bodyGroup, 0.4, 0.48, 0.17, stdMat(0xd97706, 0.7, 0.05), 0, 1.15, -0.21);
    }

    // Neck & Head
    addBox(bodyGroup, 0.17, 0.12, 0.17, mSkin, 0, 1.5, 0);
    const head = new T.Group();
    head.position.set(0, 1.78, 0);
    bodyGroup.add(head);

    addBox(head, 0.46, 0.47, 0.45, mSkin, 0, 0, 0);
    addBox(head, 0.1, 0.08, 0.04, mEyeWhite, -0.11, 0.02, 0.22, false);
    addBox(head, 0.1, 0.08, 0.04, mEyeWhite, 0.11, 0.02, 0.22, false);
    addBox(head, 0.055, 0.065, 0.05, mEye, -0.1, 0.02, 0.228, false);
    addBox(head, 0.055, 0.065, 0.05, mEye, 0.1, 0.02, 0.228, false);

    const maleHairGroup = new T.Group();
    addBox(maleHairGroup, 0.49, 0.16, 0.48, mHair, 0, 0.2, -0.01);
    addBox(maleHairGroup, 0.48, 0.26, 0.14, mHair, 0, 0.06, -0.19);
    head.add(maleHairGroup);

    const femaleHairGroup = new T.Group();
    addBox(femaleHairGroup, 0.5, 0.16, 0.49, mHair, 0, 0.2, -0.01);
    addBox(femaleHairGroup, 0.52, 0.44, 0.16, mHair, 0, -0.02, -0.2);
    addBox(femaleHairGroup, 0.12, 0.36, 0.18, mHair, -0.24, -0.02, -0.05);
    addBox(femaleHairGroup, 0.12, 0.36, 0.18, mHair, 0.24, -0.02, -0.05);
    addBox(femaleHairGroup, 0.18, 0.28, 0.16, mHair, 0, 0.06, -0.32);
    addBox(femaleHairGroup, 0.12, 0.04, 0.04, mLip, 0, -0.12, 0.225, false);
    addBox(femaleHairGroup, 0.12, 0.03, 0.04, mEye, -0.11, 0.065, 0.225, false);
    addBox(femaleHairGroup, 0.12, 0.03, 0.04, mEye, 0.11, 0.065, 0.225, false);
    head.add(femaleHairGroup);

    const mCap = stdMat(cap || 0xef4444, 0.65, 0.08, null, { unique: true });
    const capGroup = new T.Group();
    addBox(capGroup, 0.52, 0.12, 0.5, mCap, 0, 0.26, 0);
    addBox(capGroup, 0.46, 0.05, 0.24, mCap, 0, 0.2, 0.28);
    capGroup.visible = !!cap;
    head.add(capGroup);

    // Arms
    const al = new T.Group();
    al.position.set(-0.36, 1.4, 0);
    bodyGroup.add(al);
    addBox(al, 0.18, 0.26, 0.21, mShirt, 0, -0.13, 0);
    addBox(al, 0.16, 0.36, 0.18, mSkin, 0, -0.43, 0);

    const ar = new T.Group();
    ar.position.set(0.36, 1.4, 0);
    bodyGroup.add(ar);
    addBox(ar, 0.18, 0.26, 0.21, mShirt, 0, -0.13, 0);
    addBox(ar, 0.16, 0.36, 0.18, mSkin, 0, -0.43, 0);

    // Legs
    const ll = new T.Group();
    ll.position.set(-0.145, 0.76, 0);
    bodyGroup.add(ll);
    addBox(ll, 0.22, 0.62, 0.24, mPants, 0, -0.32, 0);
    addBox(ll, 0.23, 0.14, 0.32, mShoe, 0, -0.68, 0.04);

    const lr = new T.Group();
    lr.position.set(0.145, 0.76, 0);
    bodyGroup.add(lr);
    addBox(lr, 0.22, 0.62, 0.24, mPants, 0, -0.32, 0);
    addBox(lr, 0.23, 0.14, 0.32, mShoe, 0, -0.68, 0.04);

    // Skydiving Parachute Canopy (hidden unless ejecting from aircraft)
    const parachuteGroup = new T.Group();
    parachuteGroup.position.set(0, 3.2, 0);
    addBox(parachuteGroup, 3.6, 0.28, 1.8, stdMat(0xef4444, 0.75, 0.05), 0, 0.35, 0, false);
    addBox(parachuteGroup, 2.0, 0.32, 1.82, stdMat(0xf8fafc, 0.75, 0.05), 0, 0.37, 0, false);
    const cordMat = stdMat(0xcbd5e1, 0.5, 0.3);
    addCyl(parachuteGroup, 0.02, 0.02, 2.0, 4, cordMat, -1.3, -0.8, 0, false).rotation.z = -0.35;
    addCyl(parachuteGroup, 0.02, 0.02, 2.0, 4, cordMat, 1.3, -0.8, 0, false).rotation.z = 0.35;
    parachuteGroup.visible = false;
    g.add(parachuteGroup);

    const charObj = {
      group: g,
      bodyGroup,
      torso,
      head,
      al,
      ar,
      ll,
      lr,
      mShirt,
      mPants,
      mHair,
      mCap,
      capGroup,
      maleHairGroup,
      femaleHairGroup,
      parachuteGroup,
      gender,
    };
    setCharacterGender(charObj, gender);
    return charObj;
  }

  function setCharacterGender(char, gender) {
    if (!char) return;
    char.gender = gender === 'female' ? 'female' : 'male';
    const isFem = char.gender === 'female';
    char.maleHairGroup.visible = !isFem;
    char.femaleHairGroup.visible = isFem;
    char.torso.scale.set(isFem ? 0.88 : 1.0, 1.0, isFem ? 0.92 : 1.0);
    char.al.position.x = isFem ? -0.33 : -0.36;
    char.ar.position.x = isFem ? 0.33 : 0.36;
    if (isFem) {
      char.capGroup.visible = false;
    }
  }

  function setCharacterPose(char, pose = 'stand') {
    if (!char) return;
    if (pose === 'sit' || pose === 'drive') {
      char.bodyGroup.position.set(0, -0.36, 0);
      char.bodyGroup.rotation.set(0, 0, 0);
      char.torso.rotation.x = pose === 'drive' ? 0.08 : -0.05;
      char.head.rotation.x = 0;
      char.ll.rotation.x = -1.48;
      char.lr.rotation.x = -1.48;
      char.al.rotation.x = pose === 'drive' ? -0.85 : -0.45;
      char.ar.rotation.x = pose === 'drive' ? -0.85 : -0.45;
    } else if (pose === 'sleep') {
      char.bodyGroup.position.set(0, 0.72, -0.5);
      char.bodyGroup.rotation.set(-Math.PI / 2, 0, 0);
      char.torso.rotation.x = 0;
      char.head.rotation.x = 0;
      char.ll.rotation.x = 0;
      char.lr.rotation.x = 0;
      char.al.rotation.x = 0;
      char.ar.rotation.x = 0;
    } else {
      char.bodyGroup.position.set(0, 0, 0);
      char.bodyGroup.rotation.set(0, 0, 0);
      char.torso.rotation.x = 0;
      char.head.rotation.x = 0;
    }
  }

  function applyOutfit(char, outfit) {
    if (!char || !outfit) return;
    char.mShirt.color.setHex(outfit.shirt);
    char.mPants.color.setHex(outfit.pants);
    if (outfit.cap && char.gender !== 'female') {
      char.capGroup.visible = true;
      char.mCap.color.setHex(outfit.cap);
    } else {
      char.capGroup.visible = false;
    }
  }

  // 1B. Articulated Service Robot (Civic Patrol Bot, Fuel Attendant Bot, Mechanic Repair Bot)
  function createRobot({
    color = 0x64748b,
    accent = 0x38bdf8,
    role = 'civic', // 'civic' | 'fuel' | 'mech'
  } = {}) {
    const g = new T.Group();
    const mHull = stdMat(color, 0.32, 0.68);
    const mDark = stdMat(0x1e293b, 0.5, 0.55);
    const mGlow = new T.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    const mChrome = stdMat(0xe2e8f0, 0.2, 0.9);

    addContactShadow(g, 1.0, 1.0, 0.02);

    // Torso chassis & Chest reactor core
    addBox(g, 0.62, 0.72, 0.38, mHull, 0, 1.12, 0);
    addBox(g, 0.5, 0.52, 0.41, mDark, 0, 1.12, 0);
    addCyl(g, 0.13, 0.13, 0.43, 12, mGlow, 0, 1.16, 0).rotation.x = Math.PI / 2;

    // Neck & Visor Head + Antenna
    addCyl(g, 0.11, 0.12, 0.16, 8, mChrome, 0, 1.54, 0);
    const head = new T.Group();
    head.position.set(0, 1.8, 0);
    g.add(head);
    addBox(head, 0.52, 0.4, 0.42, mHull, 0, 0, 0);
    addBox(head, 0.44, 0.16, 0.06, mDark, 0, 0.02, 0.21, false);
    addBox(head, 0.12, 0.07, 0.08, mGlow, -0.11, 0.02, 0.22, false);
    addBox(head, 0.12, 0.07, 0.08, mGlow, 0.11, 0.02, 0.22, false);
    addCyl(head, 0.025, 0.03, 0.28, 6, mChrome, 0, 0.32, 0);
    const tip = new T.Mesh(new T.SphereGeometry(0.06, 8, 8), mGlow);
    tip.position.set(0, 0.48, 0);
    head.add(tip);

    // Articulated Servo Arms
    const al = new T.Group();
    al.position.set(-0.42, 1.38, 0);
    g.add(al);
    addCyl(al, 0.09, 0.09, 0.55, 8, mChrome, 0, -0.26, 0);
    addBox(al, 0.14, 0.18, 0.16, mDark, 0, -0.56, 0);

    const ar = new T.Group();
    ar.position.set(0.42, 1.38, 0);
    g.add(ar);
    addCyl(ar, 0.09, 0.09, 0.55, 8, mChrome, 0, -0.26, 0);
    addBox(ar, 0.14, 0.18, 0.16, mDark, 0, -0.56, 0);

    if (role === 'mech') {
      // Heavy Laser Wrench in right hand
      addBox(ar, 0.08, 0.08, 0.45, mChrome, 0, -0.6, 0.22);
      addBox(ar, 0.2, 0.08, 0.12, mGlow, 0, -0.6, 0.44, false);
    } else if (role === 'fuel') {
      // Fuel Nozzle gun in right hand
      addBox(ar, 0.1, 0.18, 0.34, stdMat(0x22c55e, 0.4, 0.4), 0, -0.58, 0.18);
      addCyl(ar, 0.03, 0.03, 0.26, 6, mChrome, 0, -0.54, 0.4).rotation.x = Math.PI / 2;
    }

    // Mechanical Legs
    const ll = new T.Group();
    ll.position.set(-0.16, 0.76, 0);
    g.add(ll);
    addBox(ll, 0.2, 0.56, 0.24, mHull, 0, -0.28, 0);
    addBox(ll, 0.24, 0.18, 0.36, mDark, 0, -0.65, 0.05);

    const lr = new T.Group();
    lr.position.set(0.16, 0.76, 0);
    g.add(lr);
    addBox(lr, 0.2, 0.56, 0.24, mHull, 0, -0.28, 0);
    addBox(lr, 0.24, 0.18, 0.36, mDark, 0, -0.65, 0.05);

    return { group: g, head, al, ar, ll, lr, isRobot: true };
  }

  // 2. 9 Distinct Multi-Part Vehicles:
  //    'sedan' | 'taxi' | 'jeep' | 'suv' | 'monster' | 'g6x6' | 'mclaren' | 'koenigsegg' | 'f1'
  function createCar({
    color = 0xef4444,
    variant = 'sedan',
    name = 'Urban Cruiser',
    maxSpeed = 23,
  } = {}) {
    const g = new T.Group();
    const isF1 = variant === 'f1';
    const isKart = variant === 'kart';
    const isBus = variant === 'bus';
    const isMcLaren = variant === 'mclaren' || variant === 'hyper';
    const isKoenig = variant === 'koenigsegg' || variant === 'cyber';
    const isMonster = variant === 'monster';
    const isG6x6 = variant === 'g6x6';
    const isJeep = variant === 'jeep';
    const isSUV = variant === 'suv' || variant === 'raptor';
    const isTaxi = variant === 'taxi';

    const paint = new T.MeshStandardMaterial({
      color,
      roughness: isMonster || isJeep ? 0.42 : 0.16,
      metalness: isMcLaren || isKoenig || isF1 ? 0.65 : 0.48,
    });
    const carbon = stdMat(0x14181f, 0.52, 0.38);
    const chrome = stdMat(0xe2e8f0, 0.16, 0.94);
    const glass = new T.MeshStandardMaterial({
      color: 0x0f1c2b,
      roughness: 0.06,
      metalness: 0.85,
      transparent: true,
      opacity: 0.84,
    });
    const tireMat = stdMat(0x14171a, 0.94, 0.04);
    const rimMat = stdMat(isMcLaren || isKoenig || isF1 || isKart ? 0xfacc15 : isG6x6 ? 0x1e293b : 0xcbd5e1, 0.2, 0.9);

    const headlightMat = new T.MeshStandardMaterial({
      color: isKoenig ? 0xa5f3fc : 0xfff8dc,
      emissive: isKoenig ? 0x06b6d4 : 0xffefc0,
      emissiveIntensity: 0.55,
      roughness: 0.12,
    });
    const taillightMat = new T.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });

    const is6x6 = isG6x6;
    const bodyW = isKart ? 1.25 : isBus ? 2.55 : isMonster ? 2.4 : isG6x6 ? 2.34 : isF1 ? 1.55 : isSUV ? 2.22 : isJeep ? 2.08 : 2.04;
    const bodyH = isKart ? 0.26 : isBus ? 2.15 : isMonster ? 0.95 : isG6x6 ? 0.86 : isSUV ? 0.78 : isJeep ? 0.74 : isF1 ? 0.4 : 0.56;
    const bodyL = isKart ? 2.25 : isBus ? 8.2 : isG6x6 ? 5.65 : isF1 ? 4.85 : isMonster ? 4.75 : isKoenig ? 4.65 : isMcLaren ? 4.52 : 4.28;
    const rideY = isKart ? 0.26 : isBus ? 1.48 : isMonster ? 1.25 : isG6x6 ? 0.76 : isJeep ? 0.72 : isSUV ? 0.66 : isF1 ? 0.34 : 0.48;

    addContactShadow(g, bodyW + 1.2, bodyL + 1.1, 0.025);

    if (isKart) {
      // Go-Kart Tubular Bumper + Side Pods + Bucket Seat + Steering Column
      addBox(g, 0.92, 0.14, 1.85, paint, 0, 0.24, 0);
      addBox(g, 1.28, 0.22, 0.85, paint, 0, 0.26, -0.05); // side pods
      addBox(g, 1.32, 0.1, 0.16, carbon, 0, 0.24, 1.05); // front bumper
      addBox(g, 0.48, 0.16, 0.42, paint, 0, 0.42, 0.62); // nose fairing
      addBox(g, 0.48, 0.52, 0.14, carbon, 0, 0.56, -0.45); // bucket seat back
      addBox(g, 0.46, 0.12, 0.45, carbon, 0, 0.32, -0.22); // seat cushion
      addCyl(g, 0.04, 0.04, 0.45, 6, chrome, 0, 0.52, 0.28).rotation.x = -0.5;
      addBox(g, 0.35, 0.14, 0.38, carbon, 0, 0.42, -0.82); // rear engine block
    } else if (isBus) {
      // City Transit Bus Body + Panoramic Windows + Roof AC + LED Route Sign
      addBox(g, bodyW, bodyH, bodyL, paint, 0, rideY, 0);
      addBox(g, bodyW + 0.06, 0.28, bodyL + 0.06, chrome, 0, 0.52, 0);
      addBox(g, bodyW + 0.04, 0.88, bodyL - 1.1, glass, 0, rideY + 0.35, -0.1, false);
      addBox(g, bodyW - 0.18, 0.92, 0.14, glass, 0, rideY + 0.32, bodyL / 2 + 0.02, false);
      addBox(g, 1.4, 0.28, 0.16, stdMat(0xf59e0b, 0.3, 0.2, null, { emissive: 0xf59e0b, emissiveIntensity: 0.7 }), 0, rideY + 0.9, bodyL / 2 + 0.03, false);
      addBox(g, 1.5, 0.24, 2.1, stdMat(0xf8fafc, 0.5, 0.2), 0, rideY + bodyH / 2 + 0.12, 0.8);
      addBox(g, 1.5, 0.24, 2.1, stdMat(0xf8fafc, 0.5, 0.2), 0, rideY + bodyH / 2 + 0.12, -1.8);
    } else if (isF1) {
      // Open-Wheel Formula 1 Monocoque + Front/Rear Wings + Halo
      addBox(g, 1.05, 0.42, 4.4, paint, 0, 0.42, -0.1);
      addBox(g, 0.46, 0.28, 1.65, paint, 0, 0.34, 2.2); // nose cone
      addBox(g, 1.48, 0.38, 1.85, paint, 0, 0.42, -0.15); // sidepods
      addBox(g, 2.32, 0.09, 0.55, carbon, 0, 0.2, 2.75); // wide front wing
      addBox(g, 2.36, 0.09, 0.18, paint, 0, 0.26, 2.95);
      // Halo & Airbox
      addBox(g, 0.54, 0.36, 0.85, carbon, 0, 0.72, -0.45);
      addBox(g, 0.68, 0.08, 0.85, carbon, 0, 0.78, 0.15);
      addBox(g, 0.12, 0.25, 0.12, carbon, 0, 0.66, 0.52);
      // Tall F1 Rear Wing
      addBox(g, 0.08, 0.65, 0.3, carbon, -0.52, 0.76, -2.28);
      addBox(g, 0.08, 0.65, 0.3, carbon, 0.52, 0.76, -2.28);
      addBox(g, 1.62, 0.1, 0.46, paint, 0, 1.1, -2.32);
      // Suspension Wishbones
      addBox(g, 2.22, 0.07, 0.18, carbon, 0, 0.36, 1.65);
      addBox(g, 2.22, 0.07, 0.22, carbon, 0, 0.36, -1.62);
    } else {
      // Main Chassis Body
      addBox(g, bodyW, bodyH, bodyL, paint, 0, rideY, 0);
      addBox(g, bodyW + 0.12, 0.14, bodyL + 0.14, carbon, 0, rideY - bodyH / 2 - 0.04, 0);

      if (isMonster) {
        // Monster Truck Tubular Lift Frame + Twin Vertical Exhaust Stacks
        addBox(g, 1.5, 0.46, 3.6, carbon, 0, 0.72, 0);
        addCyl(g, 0.09, 0.09, 1.4, 8, chrome, -0.82, 1.85, -0.95);
        addCyl(g, 0.09, 0.09, 1.4, 8, chrome, 0.82, 1.85, -0.95);
        addBox(g, bodyW * 0.8, 0.34, 0.22, chrome, 0, rideY - 0.1, bodyL / 2 + 0.15);
      }

      if (isG6x6) {
        // Mercedes G-Wagon 6x6: Iconic boxy front cab + Rear Pickup Bed + Fender Flares + Roof Bar
        addBox(g, bodyW - 0.14, 0.78, 2.35, paint, 0, rideY + bodyH / 2 + 0.36, 0.55);
        addBox(g, bodyW - 0.22, 0.62, 2.4, glass, 0, rideY + bodyH / 2 + 0.36, 0.55, false);
        addBox(g, bodyW - 0.08, 0.64, 2.2, glass, 0, rideY + bodyH / 2 + 0.36, 0.55, false);
        // Pickup cargo bed walls + spare tire
        addBox(g, 0.22, 0.52, 2.05, paint, -bodyW / 2 + 0.12, rideY + bodyH / 2 + 0.22, -1.7);
        addBox(g, 0.22, 0.52, 2.05, paint, bodyW / 2 - 0.12, rideY + bodyH / 2 + 0.22, -1.7);
        addBox(g, bodyW, 0.52, 0.22, paint, 0, rideY + bodyH / 2 + 0.22, -bodyL / 2 + 0.12);
        addCyl(g, 0.46, 0.46, 0.32, 12, tireMat, 0, rideY + bodyH / 2 + 0.35, -1.75).rotation.z = Math.PI / 2;
        // Chrome bullbar + Roof LED Lightbar
        addBox(g, bodyW * 0.78, 0.36, 0.18, chrome, 0, rideY - 0.05, bodyL / 2 + 0.16);
        addBox(g, 1.65, 0.12, 0.2, carbon, 0, rideY + bodyH / 2 + 0.82, 1.4);
        addBox(g, 1.5, 0.08, 0.12, headlightMat, 0, rideY + bodyH / 2 + 0.82, 1.48, false);
        // Wide black fender flares above all 6 wheels
        for (const wz of [1.85, -0.55, -2.05]) {
          addBox(g, bodyW + 0.32, 0.18, 1.1, carbon, 0, rideY + 0.18, wz);
        }
      } else {
        const cabinL = isSUV ? 2.55 : isJeep ? 2.15 : isMcLaren || isKoenig ? 1.85 : 2.18;
        const cabinH = isSUV ? 0.68 : isJeep ? 0.68 : isMonster ? 0.72 : isMcLaren || isKoenig ? 0.46 : 0.54;
        const cabinZ = isSUV ? -0.1 : isJeep ? -0.15 : isMonster ? 0.25 : -0.12;
        const cabinBaseY = rideY + bodyH / 2 + cabinH / 2 - 0.04;

        if (isJeep) {
          // Open-air Jeep rollcage bars + 7-slot grille + tailgate spare tire
          addBox(g, bodyW - 0.28, 0.1, cabinL, paint, 0, cabinBaseY + cabinH / 2 - 0.05, cabinZ);
          for (const px of [-0.82, 0.82]) {
            addCyl(g, 0.06, 0.06, cabinH, 6, carbon, px, cabinBaseY, cabinZ + 0.9);
            addCyl(g, 0.06, 0.06, cabinH, 6, carbon, px, cabinBaseY, cabinZ - 0.9);
          }
          addBox(g, bodyW - 0.32, cabinH - 0.14, 0.1, glass, 0, cabinBaseY, cabinZ + 0.92, false);
          addCyl(g, 0.42, 0.42, 0.26, 12, tireMat, 0, rideY + 0.15, -bodyL / 2 - 0.16).rotation.x = Math.PI / 2;
        } else {
          addBox(g, bodyW - 0.26, cabinH, cabinL, paint, 0, cabinBaseY, cabinZ);
          addBox(g, bodyW - 0.34, cabinH - 0.1, cabinL + 0.04, glass, 0, cabinBaseY, cabinZ, false);
          addBox(g, bodyW - 0.18, cabinH - 0.12, cabinL - 0.22, glass, 0, cabinBaseY, cabinZ, false);
        }

        if (isSUV) {
          // Roof rails
          addBox(g, 0.08, 0.09, 2.2, chrome, -0.76, cabinBaseY + cabinH / 2 + 0.05, cabinZ);
          addBox(g, 0.08, 0.09, 2.2, chrome, 0.76, cabinBaseY + cabinH / 2 + 0.05, cabinZ);
        }

        if (isMcLaren) {
          // Sculpted side intake scoops + sleek aero rear wing
          addBox(g, bodyW + 0.2, 0.28, 1.35, carbon, 0, rideY + 0.02, -0.35);
          addBox(g, 0.08, 0.28, 0.2, carbon, -0.68, rideY + bodyH / 2 + 0.15, -bodyL / 2 + 0.25);
          addBox(g, 0.08, 0.28, 0.2, carbon, 0.68, rideY + bodyH / 2 + 0.15, -bodyL / 2 + 0.25);
          addBox(g, bodyW + 0.1, 0.07, 0.36, carbon, 0, rideY + bodyH / 2 + 0.3, -bodyL / 2 + 0.22);
        }

        if (isKoenig) {
          // Koenigsegg Jesko: Massive swan-neck rear GT wing + dorsal sharkfin + carbon front splitter
          addBox(g, bodyW + 0.24, 0.08, 0.42, carbon, 0, rideY - 0.22, bodyL / 2 + 0.18);
          addBox(g, 0.12, 0.52, 0.22, carbon, -0.42, rideY + bodyH / 2 + 0.28, -bodyL / 2 + 0.32);
          addBox(g, 0.12, 0.52, 0.22, carbon, 0.42, rideY + bodyH / 2 + 0.28, -bodyL / 2 + 0.32);
          addBox(g, bodyW + 0.26, 0.09, 0.46, carbon, 0, rideY + bodyH / 2 + 0.56, -bodyL / 2 + 0.28);
          addBox(g, 0.08, 0.36, 1.05, carbon, 0, cabinBaseY + 0.18, -1.25);
        }

        if (isTaxi) {
          const taxiSign = new T.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75 });
          addBox(g, 0.7, 0.22, 0.3, taxiSign, 0, cabinBaseY + cabinH / 2 + 0.11, 0.05);
          const chk = stdMat(0xffffff, 0.5, 0.1, tex.checkered);
          addBox(g, bodyW + 0.03, 0.16, 2.2, chk, 0, rideY + 0.02, 0, false);
        }
      }

      // Grille & Side Mirrors
      addBox(g, bodyW * 0.62, 0.22, 0.1, carbon, 0, rideY - 0.05, bodyL / 2 + 0.04);
      addBox(g, 0.18, 0.1, 0.14, paint, -bodyW / 2 - 0.08, rideY + bodyH / 2 + 0.12, 0.55);
      addBox(g, 0.18, 0.1, 0.14, paint, bodyW / 2 + 0.08, rideY + bodyH / 2 + 0.12, 0.55);
    }

    // Hinged Driver Door Pivot (left side, swings outward in GTA car entry!)
    const driverDoorPivot = new T.Group();
    driverDoorPivot.position.set(-bodyW / 2 - 0.01, rideY, 0.72);
    g.add(driverDoorPivot);
    if (!isF1 && !isKart) {
      addBox(driverDoorPivot, 0.08, Math.min(0.85, bodyH * 0.84), 1.05, paint, -0.02, 0, -0.52);
      addBox(driverDoorPivot, 0.1, 0.06, 0.18, chrome, -0.04, 0.12, -0.82, false);
    }

    // Headlights & Taillights
    addBox(g, 0.36, 0.14, 0.08, headlightMat, -bodyW * 0.33, rideY + 0.04, bodyL / 2 + 0.03, false);
    addBox(g, 0.36, 0.14, 0.08, headlightMat, bodyW * 0.33, rideY + 0.04, bodyL / 2 + 0.03, false);
    addBox(g, 0.4, 0.14, 0.08, taillightMat, -bodyW * 0.33, rideY + 0.06, -bodyL / 2 - 0.03, false);
    addBox(g, 0.4, 0.14, 0.08, taillightMat, bodyW * 0.33, rideY + 0.06, -bodyL / 2 - 0.03, false);

    // Exhaust Pipes & Nitro Flames
    const exL = addCyl(g, 0.065, 0.065, 0.26, 8, chrome, -0.52, Math.max(0.22, rideY - 0.24), -bodyL / 2 - 0.06);
    exL.rotation.x = Math.PI / 2;
    const exR = addCyl(g, 0.065, 0.065, 0.26, 8, chrome, 0.52, Math.max(0.22, rideY - 0.24), -bodyL / 2 - 0.06);
    exR.rotation.x = Math.PI / 2;

    const beamMat = new T.MeshBasicMaterial({
      color: isKoenig ? 0xa5f3fc : 0xfff3c4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const beamGeo = new T.ConeGeometry(2.8, 11, 14, 1, true);
    beamGeo.translate(0, -5.5, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamL = new T.Mesh(beamGeo, beamMat);
    beamL.position.set(-0.55, 0.45, bodyL / 2 + 0.12);
    g.add(beamL);
    const beamR = new T.Mesh(beamGeo, beamMat);
    beamR.position.set(0.55, 0.45, bodyL / 2 + 0.12);
    g.add(beamR);

    const flameMat = new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false });
    const flameGeo = new T.ConeGeometry(0.18, 0.95, 8);
    flameGeo.rotateX(-Math.PI / 2);
    const flameL = new T.Mesh(flameGeo, flameMat);
    flameL.position.set(-0.52, Math.max(0.22, rideY - 0.24), -bodyL / 2 - 0.52);
    g.add(flameL);
    const flameR = new T.Mesh(flameGeo, flameMat);
    flameR.position.set(0.52, Math.max(0.22, rideY - 0.24), -bodyL / 2 - 0.52);
    g.add(flameR);

    // Steering & Spinning Wheels (4 wheels standard, 6 wheels for Mercedes G6x6!)
    const wheels = [];
    const frontSteers = [];
    const wheelR = isKart ? 0.22 : isBus ? 0.46 : isMonster ? 0.85 : isG6x6 ? 0.48 : isJeep ? 0.45 : isSUV ? 0.42 : isF1 ? 0.36 : 0.35;
    const wheelW = isKart ? 0.22 : isBus ? 0.32 : isMonster ? 0.56 : isF1 ? 0.42 : isG6x6 || isJeep ? 0.34 : 0.27;
    const wheelGeo = new T.CylinderGeometry(wheelR, wheelR, wheelW, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new T.CylinderGeometry(wheelR * 0.58, wheelR * 0.58, wheelW + 0.02, 10);
    rimGeo.rotateZ(Math.PI / 2);

    const trackX = isKart ? 0.66 : isBus ? 1.28 : isF1 ? 1.12 : bodyW / 2 + (isMonster ? 0.22 : 0.05);
    const wPos = is6x6
      ? [
          [-trackX, wheelR, 1.85, true],
          [trackX, wheelR, 1.85, true],
          [-trackX, wheelR, -0.55, false],
          [trackX, wheelR, -0.55, false],
          [-trackX, wheelR, -2.05, false],
          [trackX, wheelR, -2.05, false],
        ]
      : [
          [-trackX, wheelR, isKart ? 0.72 : isBus ? 2.55 : isF1 ? 1.65 : bodyL * 0.32, true],
          [trackX, wheelR, isKart ? 0.72 : isBus ? 2.55 : isF1 ? 1.65 : bodyL * 0.32, true],
          [-trackX, wheelR, isKart ? -0.72 : isBus ? -2.45 : isF1 ? -1.62 : -bodyL * 0.32, false],
          [trackX, wheelR, isKart ? -0.72 : isBus ? -2.45 : isF1 ? -1.62 : -bodyL * 0.32, false],
        ];

    for (const [wx, wy, wz, isFront] of wPos) {
      const steerPivot = new T.Group();
      steerPivot.position.set(wx, wy, wz);
      g.add(steerPivot);
      if (isFront) frontSteers.push(steerPivot);

      const spinGroup = new T.Group();
      steerPivot.add(spinGroup);
      const tire = new T.Mesh(wheelGeo, tireMat);
      tire.castShadow = true;
      spinGroup.add(tire);
      const rim = new T.Mesh(rimGeo, rimMat);
      spinGroup.add(rim);
      addBox(spinGroup, wheelW + 0.03, 0.08, wheelR * 0.92, carbon, 0, 0, 0, false);
      wheels.push(spinGroup);
    }

    return {
      group: g,
      wheels,
      frontSteers,
      driverDoorPivot,
      headlightMat,
      taillightMat,
      beamMat,
      flameMat,
      flameL,
      flameR,
      name,
      variant,
      maxSpeed,
      halfW: trackX + wheelW * 0.5,
      halfL: bodyL / 2 + 0.25,
      rearWheelZ: is6x6 ? -2.05 : isKart ? -0.72 : isBus ? -2.45 : isF1 ? -1.62 : -bodyL * 0.32,
      rearWheelTrack: trackX,
    };
  }

  // 2B. City Road Bicycle
  function createBicycle({ color = 0xef4444, name = 'City Road Bike' } = {}) {
    const g = new T.Group();
    const paint = stdMat(color, 0.3, 0.55);
    const chrome = stdMat(0xe2e8f0, 0.2, 0.9);
    const tireMat = stdMat(0x16191e, 0.9, 0.05);

    addContactShadow(g, 0.75, 1.9, 0.02);

    const wheels = [];
    const wheelGeo = new T.TorusGeometry(0.34, 0.055, 8, 18);
    wheelGeo.rotateY(Math.PI / 2);
    const rimGeo = new T.TorusGeometry(0.27, 0.02, 6, 16);
    rimGeo.rotateY(Math.PI / 2);

    for (const wz of [0.62, -0.62]) {
      const wg = new T.Group();
      wg.position.set(0, 0.39, wz);
      wg.add(new T.Mesh(wheelGeo, tireMat));
      wg.add(new T.Mesh(rimGeo, chrome));
      addBox(wg, 0.03, 0.54, 0.03, chrome, 0, 0, 0, false);
      addBox(wg, 0.03, 0.03, 0.54, chrome, 0, 0, 0, false);
      g.add(wg);
      wheels.push(wg);
    }

    // Frame, Fork, Handlebars, Saddle
    addBox(g, 0.07, 0.07, 0.96, paint, 0, 0.66, -0.04); // top tube
    addBox(g, 0.07, 0.56, 0.07, paint, 0, 0.64, -0.22).rotation.x = -0.25; // seat post
    addBox(g, 0.18, 0.07, 0.3, tireMat, 0, 0.94, -0.26); // saddle
    addBox(g, 0.07, 0.66, 0.07, paint, 0, 0.68, 0.48).rotation.x = 0.28; // front fork
    addBox(g, 0.56, 0.05, 0.05, chrome, 0, 1.0, 0.42); // handlebars
    addCyl(g, 0.06, 0.06, 0.08, 6, chrome, 0, 0.38, -0.1);

    return {
      group: g,
      wheels,
      name,
      maxSpeed: 12.5,
      seatHeight: 0.72,
    };
  }

  // 2C. Ocean Yachts & Explorer Ships
  function createShip({ variant = 'yacht', color = 0xf8fafc, stripe = 0x0284c7, name = 'Oceanic Yacht', maxSpeed = 20 } = {}) {
    const g = new T.Group();
    const isBig = variant === 'ship';
    const L = isBig ? 13.5 : 8.2;
    const W = isBig ? 4.2 : 2.8;

    const mHull = stdMat(color, 0.25, 0.35);
    const mStripe = stdMat(stripe, 0.35, 0.3);
    const mTeak = stdMat(0x8c5b34, 0.78, 0.05, tex.woodPlanks);
    const mGlass = new T.MeshStandardMaterial({ color: 0x0f1c2b, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.85 });
    const mChrome = stdMat(0xe2e8f0, 0.15, 0.92);

    // Tapered Boat Hull + Bow
    addBox(g, W, 1.1, L * 0.72, mHull, 0, 0.45, -L * 0.08);
    addBox(g, W + 0.1, 0.22, L * 0.74, mStripe, 0, 0.85, -L * 0.08, false);
    const bow = new T.Mesh(new T.ConeGeometry(W * 0.52, L * 0.32, 4), mHull);
    bow.rotation.y = Math.PI / 4;
    bow.rotation.x = Math.PI / 2;
    bow.scale.set(1.0, 1.0, 0.55);
    bow.position.set(0, 0.45, L * 0.38);
    g.add(bow);

    // Teak Deck & Cabin Bridge
    addBox(g, W - 0.35, 0.14, L * 0.7, mTeak, 0, 1.02, -L * 0.05, false);
    addBox(g, W * 0.72, isBig ? 1.85 : 1.15, L * 0.36, mHull, 0, isBig ? 1.95 : 1.6, -L * 0.06);
    addBox(g, W * 0.74, isBig ? 0.8 : 0.55, L * 0.24, mGlass, 0, isBig ? 2.15 : 1.72, L * 0.02, false);

    // Mast, Radar & Navigation Lights
    addCyl(g, 0.08, 0.12, isBig ? 3.2 : 1.9, 8, mChrome, 0, isBig ? 3.9 : 2.9, -L * 0.08);
    addBox(g, 0.9, 0.12, 0.25, mChrome, 0, isBig ? 5.2 : 3.7, -L * 0.08, false);
    addBox(g, 0.25, 0.25, 0.25, stdMat(0x22c55e, 0.2, 0, null, { emissive: 0x22c55e, emissiveIntensity: 1.0 }), W * 0.4, 1.3, L * 0.15, false);
    addBox(g, 0.25, 0.25, 0.25, stdMat(0xef4444, 0.2, 0, null, { emissive: 0xef4444, emissiveIntensity: 1.0 }), -W * 0.4, 1.3, L * 0.15, false);

    return { group: g, name, variant, maxSpeed, length: L, width: W };
  }

  // 2D. Camping Tent, Campfire, Custom House, Resource Nodes, Border Gate & Bus Stop
  function createTent(x, z, rotY = 0) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mCanvas = stdMat(0xf97316, 0.85, 0.02);
    const mTrim = stdMat(0x0f172a, 0.85, 0.05);
    const mGround = stdMat(0x334155, 0.9, 0.02);
    addBox(g, 3.2, 0.12, 3.8, mGround, 0, 0.06, 0, false);
    // Triangular tent prism
    const prism = new T.Mesh(new T.ConeGeometry(2.15, 3.6, 3), mCanvas);
    prism.rotation.x = Math.PI / 2;
    prism.rotation.z = Math.PI;
    prism.position.set(0, 1.05, 0);
    prism.castShadow = true;
    g.add(prism);
    addBox(g, 1.1, 1.35, 0.12, mTrim, 0, 0.68, 1.78, false);

    // Glowing Campfire in front of tent
    addCyl(g, 0.6, 0.65, 0.18, 8, stdMat(0x64748b, 0.9, 0.05), 0, 0.09, 3.1, false);
    addBox(g, 0.55, 0.14, 0.14, stdMat(0x5c3a21, 0.9, 0), 0, 0.2, 3.1, false).rotation.y = 0.7;
    addBox(g, 0.55, 0.14, 0.14, stdMat(0x5c3a21, 0.9, 0), 0, 0.2, 3.1, false).rotation.y = -0.7;
    addBox(g, 0.28, 0.42, 0.28, new T.MeshStandardMaterial({ color: 0xf97316, emissive: 0xff5500, emissiveIntensity: 1.5 }), 0, 0.4, 3.1, false);
    return g;
  }

  function createCustomHouse(x, z) {
    return createBuilding({
      x,
      z,
      w: 8.6,
      h: 4.5,
      d: 7.0,
      wallMap: tex.woodPlanks,
      wallColor: 0xe6ccb2,
      roofColor: 0x0f766e,
      kind: 'house',
      doorZSide: 1,
      signLabel: 'My Island Cottage',
    });
  }

  function createResourceNode(kind, x, y, z) {
    const g = new T.Group();
    g.position.set(x, y, z);
    if (kind === 'wood') {
      const bark = stdMat(0x6b4423, 0.9, 0.02, tex.bark);
      addCyl(g, 0.24, 0.24, 1.8, 8, bark, 0, 0.24, 0).rotation.z = Math.PI / 2;
      addCyl(g, 0.22, 0.22, 1.7, 8, bark, 0.05, 0.22, 0.42).rotation.z = Math.PI / 2;
      addCyl(g, 0.22, 0.22, 1.7, 8, bark, -0.05, 0.56, 0.2).rotation.z = Math.PI / 2;
    } else if (kind === 'iron') {
      const rock = stdMat(0x64748b, 0.75, 0.45);
      const ore = stdMat(0x38bdf8, 0.35, 0.75);
      addBox(g, 1.4, 0.95, 1.2, rock, 0, 0.45, 0);
      addBox(g, 0.55, 0.55, 0.55, ore, 0.32, 0.8, 0.15, false);
    } else if (kind === 'rubber') {
      const mTire = stdMat(0x18181b, 0.92, 0.05);
      addCyl(g, 0.55, 0.55, 0.32, 12, mTire, 0, 0.16, 0);
      addCyl(g, 0.52, 0.52, 0.32, 12, mTire, 0.08, 0.48, -0.06);
    } else {
      const mCrate = stdMat(0x0284c7, 0.4, 0.2);
      const mCrate2 = stdMat(0xfacc15, 0.4, 0.2);
      addBox(g, 0.85, 0.7, 0.85, mCrate, -0.35, 0.35, 0);
      addBox(g, 0.75, 0.6, 0.75, mCrate2, 0.45, 0.3, 0.15);
    }
    return g;
  }

  function createBorderGate({ x, z, rotY = 0, label = 'Border Control' }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mBooth = stdMat(0xf1f5f9, 0.6, 0.2);
    const mRoof = stdMat(0x1e3a8a, 0.5, 0.3);
    const mMetal = stdMat(0x475569, 0.4, 0.7);
    const mArm = stdMat(0xef4444, 0.4, 0.2);

    // Guard Booth on right side of road + overhead gantry
    addBox(g, 3.2, 3.2, 3.0, mBooth, 7.2, 1.6, 0);
    addBox(g, 3.6, 0.4, 3.4, mRoof, 7.2, 3.3, 0);
    addBox(g, 13.5, 0.8, 1.4, mRoof, 0, 5.2, 0);
    addCyl(g, 0.22, 0.25, 5.0, 8, mMetal, -6.4, 2.5, 0);
    addCyl(g, 0.22, 0.25, 5.0, 8, mMetal, 6.0, 2.5, 0);

    // Status Light
    const lightMat = new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.9 });
    addBox(g, 0.7, 0.45, 1.5, lightMat, 0, 5.2, 0, false);

    // Pivoting Barrier Arm
    const armPivot = new T.Group();
    armPivot.position.set(5.4, 1.15, 0);
    addBox(armPivot, 10.6, 0.16, 0.16, mArm, -5.3, 0, 0);
    addBox(armPivot, 1.2, 0.18, 0.18, stdMat(0xffffff, 0.5, 0.1), -2.5, 0, 0, false);
    addBox(armPivot, 1.2, 0.18, 0.18, stdMat(0xffffff, 0.5, 0.1), -6.5, 0, 0, false);
    g.add(armPivot);

    // Border Officer NPC
    const officer = createCharacter({ gender: 'male', shirt: 0x1e3a8a, pants: 0x0f172a, cap: 0x1e3a8a });
    officer.group.position.set(4.8, 0, 1.4);
    officer.group.rotation.y = -Math.PI / 2;
    g.add(officer.group);

    return { group: g, armPivot, lightMat, label, x, z };
  }

  function createBusStop({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mMetal = stdMat(0x1e293b, 0.4, 0.75);
    const mGlass = new T.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.45 });
    const mSign = stdMat(0x2563eb, 0.3, 0.3, null, { emissive: 0x1d4ed8, emissiveIntensity: 0.45 });
    addBox(g, 3.8, 0.14, 1.6, mMetal, 0, 2.55, 0);
    addBox(g, 3.6, 2.5, 0.08, mGlass, 0, 1.3, -0.7, false);
    addCyl(g, 0.07, 0.07, 2.55, 6, mMetal, -1.7, 1.28, -0.7);
    addCyl(g, 0.07, 0.07, 2.55, 6, mMetal, 1.7, 1.28, -0.7);
    addBox(g, 2.1, 0.45, 0.55, stdMat(0xb45309, 0.7, 0.05), 0, 0.35, -0.35);
    addCyl(g, 0.06, 0.06, 2.9, 6, mMetal, 2.2, 1.45, 0);
    addBox(g, 0.65, 0.75, 0.12, mSign, 2.2, 2.65, 0, false);
    return g;
  }

  // 3. Airplanes (Scenic + Player-Flyable Aircraft with Landing Gear!)
  function createAirplane({ jet = true, color = 0xf8fafc, stripe = 0x2563eb, flyable = false, name = 'SkyJet', maxSpeed = 54 } = {}) {
    const g = new T.Group();
    const mBody = stdMat(color, 0.32, 0.35);
    const mStripe = stdMat(stripe, 0.4, 0.25);
    const mGlass = stdMat(0x0f1c2b, 0.08, 0.88);
    const mMetal = stdMat(0x94a3b8, 0.25, 0.85);
    const mTire = stdMat(0x16181c, 0.9, 0.05);

    const yBase = flyable ? 1.15 : 0;
    if (flyable) addContactShadow(g, 7.0, 7.2, 0.03);

    const fuse = addCyl(g, 0.68, 0.58, 7.6, 12, mBody, 0, yBase, 0, flyable);
    fuse.rotation.x = Math.PI / 2;
    const nose = new T.Mesh(new T.ConeGeometry(0.68, 1.7, 12), mBody);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, yBase, 4.65);
    g.add(nose);

    addBox(g, 1.38, 0.18, 5.4, mStripe, 0, yBase + 0.08, 0, false);
    addBox(g, 0.88, 0.38, 1.3, mGlass, 0, yBase + 0.46, 3.25, false);
    addBox(g, 9.6, 0.15, 1.65, mBody, 0, yBase - 0.05, 0.4, flyable);
    addBox(g, 3.6, 0.12, 0.9, mBody, 0, yBase + 0.15, -3.2, false);
    addBox(g, 0.18, 1.55, 1.25, mStripe, 0, yBase + 0.9, -3.1, flyable);

    if (flyable) {
      // Landing Gear Struts & Wheels
      for (const [gx, gz] of [[0, 3.2], [-1.35, -0.4], [1.35, -0.4]]) {
        addCyl(g, 0.07, 0.07, 0.9, 6, mMetal, gx, 0.62, gz);
        addCyl(g, 0.28, 0.28, 0.22, 10, mTire, gx, 0.28, gz).rotation.z = Math.PI / 2;
      }
    }

    let prop = null;
    if (jet) {
      addCyl(g, 0.3, 0.25, 1.35, 10, mMetal, -2.2, yBase - 0.34, 0.65, false).rotation.x = Math.PI / 2;
      addCyl(g, 0.3, 0.25, 1.35, 10, mMetal, 2.2, yBase - 0.34, 0.65, false).rotation.x = Math.PI / 2;
    } else {
      prop = new T.Group();
      prop.position.set(0, yBase, 5.55);
      addBox(prop, 2.5, 0.15, 0.07, mMetal, 0, 0, 0, false);
      addBox(prop, 0.15, 2.5, 0.07, mMetal, 0, 0, 0, false);
      g.add(prop);
    }

    const lStrobe = new T.Mesh(new T.SphereGeometry(0.17, 6, 6), new T.MeshBasicMaterial({ color: 0xff3b3b }));
    lStrobe.position.set(-4.8, yBase, 0.4);
    g.add(lStrobe);
    const rStrobe = new T.Mesh(new T.SphereGeometry(0.17, 6, 6), new T.MeshBasicMaterial({ color: 0x22ff66 }));
    rStrobe.position.set(4.8, yBase, 0.4);
    g.add(rStrobe);
    const tStrobe = new T.Mesh(new T.SphereGeometry(0.17, 6, 6), new T.MeshBasicMaterial({ color: 0xffffff }));
    tStrobe.position.set(0, yBase + 1.72, -3.3);
    g.add(tStrobe);

    return { group: g, prop, lStrobe, rStrobe, tStrobe, isJet: jet, name, maxSpeed };
  }

  // 4. Exterior Buildings (House / Shop / Cafe / Clothes / Cinema / Tower)
  function createBuilding({
    x,
    z,
    w = 7,
    h = 4.6,
    d = 6,
    wallMap = tex.plaster,
    wallColor = 0xf4ead5,
    roofColor = 0x8c4438,
    accentColor = 0x3b6e7c,
    kind = 'house', // 'house' | 'shop' | 'cafe' | 'clothes' | 'cinema' | 'tower'
    doorZSide = 1,
    rotY = 0,
    signLabel = '',
  }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mWall = stdMat(wallColor, 0.85, 0.04, wallMap, { unique: true });
    const mTrim = stdMat(0xe5dfd3, 0.78, 0.05);
    const mRoof = stdMat(roofColor, 0.75, 0.08, tex.roof);
    const mWood = stdMat(0x7c5335, 0.82, 0.05, tex.woodPlanks);
    const mStone = stdMat(0x7e858c, 0.88, 0.06, tex.cobble);
    const mWin = new T.MeshStandardMaterial({
      color: 0x8cc7db,
      emissive: 0xffc86b,
      emissiveIntensity: 0.05,
      roughness: 0.14,
      metalness: 0.55,
    });

    addBox(g, w + 0.4, 0.38, d + 0.4, mStone, 0, 0.19, 0);
    addBox(g, w, h, d, mWall, 0, 0.38 + h / 2, 0);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(g, 0.34, h + 0.08, 0.34, mTrim, sx * (w / 2 - 0.1), 0.38 + h / 2, sz * (d / 2 - 0.1));
      }
    }

    if (kind === 'tower' || kind === 'skyscraper') {
      const isSky = kind === 'skyscraper';
      addBox(g, w + 0.5, 0.45, d + 0.5, mTrim, 0, 0.38 + h + 0.2, 0);
      addBox(g, w * 0.72, isSky ? 3.2 : 1.4, d * 0.72, mStone, 0, 0.38 + h + (isSky ? 1.8 : 1.1), 0);
      if (isSky) {
        addBox(g, w * 0.85, 0.3, d * 0.85, stdMat(0x38bdf8, 0.2, 0.4, null, { emissive: 0x0284c7, emissiveIntensity: 0.65 }), 0, 0.38 + h + 0.45, 0, false);
        addBox(g, 0.35, 7.5, 0.35, stdMat(0xe2e8f0, 0.2, 0.9), 0, 0.38 + h + 6.8, 0);
      } else {
        addBox(g, 0.2, 2.2, 0.2, stdMat(0x94a3b8, 0.25, 0.85), 0, 0.38 + h + 2.8, 0);
      }
    } else if (kind === 'cityhall') {
      // Grand Neoclassical City Hall with Columns, Pediment & Dome
      addBox(g, w + 0.6, 0.45, d + 0.6, mTrim, 0, 0.38 + h + 0.22, 0);
      addCyl(g, 3.1, 3.4, 2.6, 16, stdMat(0xf8fafc, 0.5, 0.15), 0, 0.38 + h + 1.5, 0);
      const dome = new T.Mesh(new T.SphereGeometry(2.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), stdMat(0xf59e0b, 0.3, 0.65));
      dome.position.set(0, 0.38 + h + 2.7, 0);
      g.add(dome);
      for (const cx of [-4.2, -2.2, 2.2, 4.2]) {
        addCyl(g, 0.32, 0.36, h, 10, stdMat(0xf8fafc, 0.5, 0.1), cx, 0.38 + h / 2, doorZSide * (d / 2 + 0.65));
      }
      addBox(g, w * 0.65, 0.65, 0.24, stdMat(0x1e3a8a, 0.4, 0.3), 0, 3.85, doorZSide * (d / 2 + 0.72));
    } else if (kind === 'cinema') {
      // Grand Cinema Marquee + Neon Pillars
      addBox(g, w + 0.5, 0.45, d + 0.5, stdMat(0x1e1b4b, 0.5, 0.3), 0, 0.38 + h + 0.22, 0);
      const marqZ = doorZSide * (d / 2 + 1.1);
      addBox(g, w * 0.78, 0.9, 2.0, stdMat(0x312e81, 0.4, 0.4), 0, 3.2, marqZ);
      addBox(g, w * 0.72, 0.65, 2.06, stdMat(0xf43f5e, 0.3, 0.2, null, { emissive: 0xf43f5e, emissiveIntensity: 0.65 }), 0, 3.2, marqZ, false);
      // Red velvet carpet entrance
      addBox(g, 2.4, 0.06, 2.2, stdMat(0xb91c1c, 0.8, 0.05), 0, 0.23, doorZSide * (d / 2 + 1.2), false);
    } else if (kind === 'shop' || kind === 'cafe' || kind === 'clothes') {
      addBox(g, w + 0.45, 0.38, d + 0.45, mTrim, 0, 0.38 + h + 0.19, 0);
      const awZ = doorZSide * (d / 2 + 0.9);
      const aw = addBox(g, w * 0.88, 0.22, 1.75, stdMat(accentColor, 0.7, 0.08), 0, 2.95, awZ);
      aw.rotation.x = doorZSide * 0.18;
      const signGlow = kind === 'clothes' ? 0xec4899 : kind === 'shop' ? 0x38bdf8 : 0xf59e0b;
      addBox(g, w * 0.58, 0.58, 0.22, stdMat(0x1e293b, 0.5, 0.2), 0, 3.85, doorZSide * (d / 2 + 0.12));
      addBox(g, w * 0.52, 0.44, 0.24, stdMat(signGlow, 0.4, 0.15, null, { emissive: signGlow, emissiveIntensity: 0.35 }), 0, 3.85, doorZSide * (d / 2 + 0.13), false);
    } else {
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        const shrink = i * 1.15;
        addBox(
          g,
          Math.max(1.2, w + 0.7 - shrink),
          0.56,
          Math.max(1.2, d + 0.7 - shrink),
          mRoof,
          0,
          0.38 + h + 0.28 + i * 0.52,
          0
        );
      }
      addBox(g, 0.72, 1.8, 0.72, stdMat(0x7c453a, 0.9, 0.05, tex.brick), w * 0.26, 0.38 + h + 1.65, -d * 0.18);
    }

    const fz = doorZSide * (d / 2 + 0.04);
    addBox(g, 1.56, 2.45, 0.22, mTrim, 0, 1.58, fz);
    // Hinged Front Door Pivot that swings open on approach/enter!
    const doorPivot = new T.Group();
    doorPivot.position.set(-0.62, 1.48, fz);
    addBox(doorPivot, 1.24, 2.24, 0.24, mWood, 0.62, 0, 0);
    addBox(doorPivot, 0.12, 0.22, 0.3, stdMat(0xfbbf24, 0.2, 0.9), 1.04, -0.03, 0);
    g.add(doorPivot);
    addBox(g, 2.3, 0.2, 1.4, mStone, 0, 0.1, doorZSide * (d / 2 + 0.75));
    const matGlow = new T.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.5,
      roughness: 0.4,
    });
    addBox(g, 1.3, 0.05, 0.75, matGlow, 0, 0.22, doorZSide * (d / 2 + 0.72), false);

    const stories = Math.max(1, Math.floor((h - 0.5) / 3.2));
    for (let s = 0; s < stories; s++) {
      const wy = 1.85 + s * 3.1;
      for (const wx of [-w * 0.3, w * 0.3]) {
        addBox(g, 1.18, 1.15, 0.16, mTrim, wx, wy, doorZSide * (d / 2 + 0.02));
        addBox(g, 0.98, 0.95, 0.2, mWin, wx, wy, doorZSide * (d / 2 + 0.03), false);
      }
      for (const wz of [-d * 0.25, d * 0.25]) {
        addBox(g, 0.16, 1.15, 1.18, mTrim, -w / 2 - 0.02, wy, wz);
        addBox(g, 0.2, 0.95, 0.98, mWin, -w / 2 - 0.03, wy, wz, false);
        addBox(g, 0.16, 1.15, 1.18, mTrim, w / 2 + 0.02, wy, wz);
        addBox(g, 0.2, 0.95, 0.98, mWin, w / 2 + 0.03, wy, wz, false);
      }
    }

    const localDoorZ = doorZSide * (d / 2 + 1.15);
    const doorWorld = new T.Vector3(
      x + Math.sin(rotY) * localDoorZ,
      0,
      z + Math.cos(rotY) * localDoorZ
    );
    const exitVec = new T.Vector3(
      Math.sin(rotY) * doorZSide,
      0,
      Math.cos(rotY) * doorZSide
    );
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    const hw = (rot90 ? d : w) / 2 + 0.5;
    const hd = (rot90 ? w : d) / 2 + 0.5;

    return {
      group: g,
      winMat: mWin,
      doorPivot,
      doorWorld,
      exitVec,
      bounds: { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd },
      signLabel,
    };
  }

  // 4B. ByteBurger Drive-Thru Restaurant
  function createDriveThruBuilding({ x, z }) {
    const g = new T.Group();
    g.position.set(x, 0, z);

    const mRed = stdMat(0xdc2626, 0.7, 0.08, tex.brick, { unique: true });
    const mGold = new T.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.3,
    });
    const mTrim = stdMat(0xf8fafc, 0.6, 0.1);
    const mAsphalt = stdMat(0x3f464e, 0.85, 0.05, tex.asphalt);
    const mWin = new T.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xfde68a,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.5,
    });

    addBox(g, 9.2, 0.35, 11.0, stdMat(0x64748b, 0.85, 0.05, tex.cobble), 1.5, 0.175, 0);
    addBox(g, 8.6, 4.4, 10.2, mRed, 1.5, 2.38, 0);
    addBox(g, 9.2, 0.45, 10.8, mGold, 1.5, 4.75, 0);

    // Giant Voxel Burger Sculpture on the roof
    addCyl(g, 1.45, 1.45, 0.45, 14, stdMat(0xe5a95c, 0.8, 0.02), 1.5, 5.2, 0);
    addCyl(g, 1.52, 1.52, 0.32, 14, stdMat(0x5c3317, 0.9, 0.02), 1.5, 5.58, 0);
    addBox(g, 2.7, 0.16, 2.7, stdMat(0xfacc15, 0.5, 0.05), 1.5, 5.82, 0);
    addCyl(g, 1.5, 1.5, 0.2, 14, stdMat(0x22c55e, 0.8, 0.02), 1.5, 6.0, 0);
    addCyl(g, 1.15, 1.48, 0.65, 14, stdMat(0xe5a95c, 0.8, 0.02), 1.5, 6.42, 0);

    // Illuminated Drive-Thru Canopy & Service Window on West side
    addBox(g, 4.4, 0.25, 9.5, mGold, -5.0, 3.65, 0);
    addCyl(g, 0.16, 0.18, 3.65, 8, mTrim, -7.0, 1.825, -4.1);
    addCyl(g, 0.16, 0.18, 3.65, 8, mTrim, -7.0, 1.825, 4.1);
    addBox(g, 4.8, 0.06, 15.0, mAsphalt, -5.2, 0.04, 0, false);
    addBox(g, 3.4, 0.05, 5.2, new T.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.6 }), -5.2, 0.075, 0, false);

    addBox(g, 0.2, 1.5, 2.6, mWin, -2.85, 1.85, 0, false);
    addBox(g, 0.3, 1.9, 1.6, stdMat(0x0f172a, 0.4, 0.3), -6.9, 1.4, -5.6);
    addBox(g, 0.34, 1.5, 1.3, stdMat(0xfef08a, 0.3, 0, null, { emissive: 0xf59e0b, emissiveIntensity: 0.75 }), -6.88, 1.45, -5.6, false);

    return {
      group: g,
      winMat: mWin,
      driveThruPos: new T.Vector3(x - 5.2, 0, z),
      bounds: { minX: x - 2.9, maxX: x + 6.0, minZ: z - 5.4, maxZ: z + 5.4 },
    };
  }

  // 4C. VoltFuel Station (Gas Station with Robot Attendant!)
  function createFuelStation({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mCanopy = stdMat(0x0f172a, 0.35, 0.65);
    const mNeon = stdMat(0x22c55e, 0.2, 0.2, null, { emissive: 0x16a34a, emissiveIntensity: 0.75 });
    const mPillar = stdMat(0xe2e8f0, 0.3, 0.75);
    const mPump = stdMat(0x10b981, 0.4, 0.4);
    const mPad = stdMat(0x334155, 0.85, 0.08, tex.asphalt);

    // Concrete apron & glowing refuel zone
    addBox(g, 13, 0.08, 10, mPad, 0, 0.04, 0, false);
    addBox(g, 4.4, 0.04, 6.2, stdMat(0x16a34a, 0.4, 0.1, null, { emissive: 0x16a34a, emissiveIntensity: 0.5 }), 0, 0.09, 2.2, false);

    // High Canopy + Neon Trim
    addBox(g, 12.2, 0.48, 8.6, mCanopy, 0, 4.5, 0);
    addBox(g, 12.4, 0.14, 8.8, mNeon, 0, 4.32, 0, false);
    for (const px of [-4.6, 4.6]) {
      addCyl(g, 0.24, 0.28, 4.3, 8, mPillar, px, 2.15, -2.6);
      addCyl(g, 0.24, 0.28, 4.3, 8, mPillar, px, 2.15, 2.6);
    }

    // Fuel Dispensers & Digital Totem
    for (const fx of [-2.2, 2.2]) {
      addBox(g, 1.1, 1.9, 0.75, mPump, fx, 0.95, -1.2);
      addBox(g, 0.7, 0.55, 0.82, stdMat(0x0f172a, 0.2, 0.5), fx, 1.38, -1.2, false);
      addBox(g, 0.55, 0.35, 0.84, mNeon, fx, 1.38, -1.2, false);
    }
    // Price Pylon
    addBox(g, 1.4, 5.2, 0.55, mCanopy, -5.6, 2.6, 3.8);
    addBox(g, 1.1, 1.8, 0.6, mNeon, -5.6, 4.0, 3.8, false);

    // Robot Fuel Attendant
    const robot = createRobot({ color: 0x334155, accent: 0x22c55e, role: 'fuel' });
    robot.group.position.set(0, 0.08, -1.2);
    g.add(robot.group);

    const localPad = new T.Vector3(0, 0, 2.2).applyAxisAngle(new T.Vector3(0, 1, 0), rotY);
    return {
      group: g,
      robot,
      triggerPos: new T.Vector3(x + localPad.x, 0, z + localPad.z),
      bounds: { minX: x - 3.6, maxX: x + 3.6, minZ: z - 2.2, maxZ: z - 0.3 },
    };
  }

  // 4D. MechBot Auto Repair Garage (Robot Mechanics!)
  function createRepairGarage({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mWall = stdMat(0x334155, 0.7, 0.25, tex.brick);
    const mOrange = new T.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const mSteel = stdMat(0x94a3b8, 0.25, 0.85);
    const mFloor = stdMat(0x1e293b, 0.7, 0.15);

    // Open-front Garage Bay
    addBox(g, 11.4, 0.1, 10.6, mFloor, 0, 0.05, 0, false);
    addBox(g, 11.4, 4.8, 0.6, mWall, 0, 2.4, -5.0);
    addBox(g, 0.6, 4.8, 10.0, mWall, -5.4, 2.4, 0);
    addBox(g, 0.6, 4.8, 10.0, mWall, 5.4, 2.4, 0);
    addBox(g, 11.6, 0.5, 10.8, mSteel, 0, 4.9, 0);
    addBox(g, 9.0, 0.85, 0.4, mOrange, 0, 4.35, 5.2, false);

    // Hydraulic Service Ramp & Tool Chests
    addBox(g, 4.4, 0.06, 6.2, stdMat(0xf59e0b, 0.4, 0.2, null, { emissive: 0xd97706, emissiveIntensity: 0.55 }), 0, 0.11, 1.0, false);
    addBox(g, 2.4, 1.25, 0.9, stdMat(0xdc2626, 0.4, 0.4), -3.8, 0.65, -3.6);
    addBox(g, 2.4, 1.25, 0.9, stdMat(0xdc2626, 0.4, 0.4), 3.8, 0.65, -3.6);

    // Mechanic Robot
    const robot = createRobot({ color: 0x475569, accent: 0xf97316, role: 'mech' });
    robot.group.position.set(3.2, 0.1, 1.2);
    robot.group.rotation.y = -Math.PI / 2;
    g.add(robot.group);

    const localBay = new T.Vector3(0, 0, 1.2).applyAxisAngle(new T.Vector3(0, 1, 0), rotY);
    return {
      group: g,
      robot,
      triggerPos: new T.Vector3(x + localBay.x, 0, z + localBay.z),
      bounds: { minX: x - 5.8, maxX: x + 5.8, minZ: z - 5.4, maxZ: z - 3.6 },
    };
  }

  // 4E. Apex Arena (5v5 Open-Air Football Stadium!)
  function createFootballStadium({ x, z }) {
    const g = new T.Group();
    g.position.set(x, 0, z);

    const pitchW = 44;
    const pitchD = 28;
    const mStand = stdMat(0x334155, 0.82, 0.1);
    const mSeatBlue = stdMat(0x2563eb, 0.7, 0.1);
    const mSeatRed = stdMat(0xdc2626, 0.7, 0.1);
    const mGoalPost = stdMat(0xf8fafc, 0.25, 0.7);
    const mNet = new T.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.42, side: T.DoubleSide });
    const mSteel = stdMat(0x64748b, 0.35, 0.8);

    // Concrete Stadium Apron + Crisp Striped Grass Pitch
    addBox(g, pitchW + 16, 0.1, pitchD + 16, stdMat(0x475569, 0.85, 0.05, tex.cobble), 0, 0.03, 0, false);
    const pitch = new T.Mesh(
      new T.PlaneGeometry(pitchW, pitchD),
      new T.MeshStandardMaterial({ map: tex.pitchTurf, roughness: 0.88, metalness: 0.02 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.09;
    pitch.receiveShadow = true;
    g.add(pitch);

    // Low Advertising Perimeter Boards (with North/South wide entry gaps so players can walk straight in!)
    const boardMat = stdMat(0x0f172a, 0.45, 0.25);
    addBox(g, 16, 0.9, 0.45, boardMat, -14, 0.45, -pitchD / 2 - 1.2);
    addBox(g, 16, 0.9, 0.45, boardMat, 14, 0.45, -pitchD / 2 - 1.2);
    addBox(g, 16, 0.9, 0.45, boardMat, -14, 0.45, pitchD / 2 + 1.2);
    addBox(g, 16, 0.9, 0.45, boardMat, 14, 0.45, pitchD / 2 + 1.2);

    // Tiered Grandstands (North & South)
    for (let tier = 0; tier < 3; tier++) {
      const yOff = 1.0 + tier * 1.1;
      const zOff = pitchD / 2 + 3.2 + tier * 1.8;
      addBox(g, pitchW + 4, 1.1, 1.8, mStand, 0, yOff, -zOff);
      addBox(g, pitchW + 2, 0.3, 1.2, mSeatBlue, 0, yOff + 0.65, -zOff);
      addBox(g, pitchW + 4, 1.1, 1.8, mStand, 0, yOff, zOff);
      addBox(g, pitchW + 2, 0.3, 1.2, mSeatRed, 0, yOff + 0.65, zOff);
    }

    // 4 Stadium Floodlight Towers
    const floodMat = new T.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfffbeb, emissiveIntensity: 1.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fx = sx * (pitchW / 2 + 5.5);
        const fz = sz * (pitchD / 2 + 5.5);
        addCyl(g, 0.35, 0.5, 13.5, 8, mSteel, fx, 6.75, fz);
        addBox(g, 3.2, 1.4, 0.4, mSteel, fx, 13.8, fz);
        addBox(g, 2.8, 1.0, 0.45, floodMat, fx, 13.8, fz, false);
      }
    }

    // Two 3D Goals (West = Blue defends at -pitchW/2, East = Red defends at +pitchW/2)
    const goalHalfW = 3.2;
    const goalH = 2.4;
    for (const side of [-1, 1]) {
      const gx = side * (pitchW / 2 - 0.5);
      addCyl(g, 0.1, 0.1, goalH, 8, mGoalPost, gx, goalH / 2, -goalHalfW);
      addCyl(g, 0.1, 0.1, goalH, 8, mGoalPost, gx, goalH / 2, goalHalfW);
      addCyl(g, 0.1, 0.1, goalHalfW * 2, 8, mGoalPost, gx, goalH, 0).rotation.x = Math.PI / 2;
      addBox(g, 1.8, goalH, goalHalfW * 2, mNet, gx + side * 0.9, goalH / 2, 0, false);
    }

    // Stadium Scoreboard Arch on North side
    addBox(g, 9.0, 2.4, 0.6, stdMat(0x0f172a, 0.3, 0.4), 0, 5.8, -pitchD / 2 - 6.8);
    addBox(g, 8.2, 1.7, 0.64, stdMat(0x38bdf8, 0.2, 0.2, null, { emissive: 0x0284c7, emissiveIntensity: 0.7 }), 0, 5.8, -pitchD / 2 - 6.8, false);

    // Football Mesh (placed in world coordinates inside stadium)
    const ball = new T.Mesh(
      new T.SphereGeometry(0.42, 14, 12),
      stdMat(0xf8fafc, 0.35, 0.1)
    );
    ball.castShadow = true;
    ball.position.set(x, 0.48, z);

    return {
      group: g,
      ball,
      centerX: x,
      centerZ: z,
      halfW: pitchW / 2 - 1.2,
      halfD: pitchD / 2 - 1.0,
      goalHalfW,
      triggerPos: new T.Vector3(x, 0, z - pitchD / 2 + 1.8),
      // Grandstand solid outer colliders so cars don't drive onto bleachers
      colliders: [
        { minX: x - pitchW / 2 - 3, maxX: x + pitchW / 2 + 3, minZ: z - pitchD / 2 - 8.5, maxZ: z - pitchD / 2 - 2.0 },
        { minX: x - pitchW / 2 - 3, maxX: x + pitchW / 2 + 3, minZ: z + pitchD / 2 + 2.0, maxZ: z + pitchD / 2 + 8.5 },
      ],
    };
  }

  // 5. Spacious Enterable Interiors (Home Villa, FreshMart, Horizon Cafe, Aura Boutique, Starlight Cinema)
  function createInteriorZone(kind, originX, originZ) {
    const g = new T.Group();
    g.position.set(originX, 0, originZ);

    const W = (kind === 'home' || kind === 'cinema') ? 24 : 20;
    const D = (kind === 'home' || kind === 'cinema') ? 20 : 16;
    const H = kind === 'cinema' ? 6.2 : 4.8;

    const mWood = stdMat(0x9a6b44, 0.72, 0.05, tex.woodPlanks);
    const mTile = stdMat(0xe5eaee, 0.45, 0.08, tex.marbleTile);
    const mWall = stdMat(kind === 'cinema' ? 0x1e1b3a : 0xf3ede2, 0.88, 0.02, kind === 'cinema' ? null : tex.plaster);
    const mWallAccent = stdMat(0x3a5a6b, 0.82, 0.04);
    const mCeiling = stdMat(kind === 'cinema' ? 0x0f172a : 0xe8e2d8, 0.9, 0.02);
    const mBeam = stdMat(0x5a3d28, 0.8, 0.04);

    addBox(g, W, 0.25, D, kind === 'shop' ? mTile : kind === 'cinema' ? stdMat(0x7f1d1d, 0.9, 0.02) : mWood, 0, -0.125, 0, false);
    addBox(g, W, 0.3, D, mCeiling, 0, H + 0.15, 0, false);

    for (let bx = -W / 2 + 3; bx < W / 2; bx += 4) {
      addBox(g, 0.35, 0.28, D - 0.4, mBeam, bx, H - 0.14, 0, false);
    }

    addBox(g, W, H, 0.4, mWall, 0, H / 2, -D / 2, false);
    addBox(g, W, H, 0.4, mWall, 0, H / 2, D / 2, false);
    addBox(g, 0.4, H, D, mWall, -W / 2, H / 2, 0, false);
    addBox(g, 0.4, H, D, mWall, W / 2, H / 2, 0, false);

    const roomLight1 = new T.PointLight(kind === 'cinema' ? 0x818cf8 : 0xffe6bd, kind === 'cinema' ? 0.9 : 1.35, 30, 1.3);
    roomLight1.position.set(-4, H - 0.8, -2);
    g.add(roomLight1);
    const roomLight2 = new T.PointLight(kind === 'cinema' ? 0xf472b6 : 0xfff1d6, kind === 'cinema' ? 0.85 : 1.25, 30, 1.3);
    roomLight2.position.set(5, H - 0.8, 2);
    g.add(roomLight2);

    const exitMat = new T.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
    });
    addBox(g, 1.9, 2.7, 0.24, mBeam, 0, 1.35, D / 2 - 0.15, false);
    const exitDoorPivot = new T.Group();
    exitDoorPivot.position.set(-0.75, 1.24, D / 2 - 0.16);
    addBox(exitDoorPivot, 1.5, 2.45, 0.26, stdMat(0x7c4e2d, 0.75, 0.05), 0.75, 0, 0, false);
    g.add(exitDoorPivot);
    addBox(g, 1.7, 0.05, 1.1, exitMat, 0, 0.025, D / 2 - 1.0, false);

    const interactables = [
      {
        name: 'Exit to City',
        x: originX,
        z: originZ + D / 2 - 1.2,
        r: 2.2,
        type: 'exit_interior',
      },
    ];
    const colliders = [];
    let fireLight = null;
    let tvScreen = null;
    let cinemaScreen = null;

    if (kind === 'home') {
      addBox(g, 0.35, H, 6.2, mWallAccent, -2.5, H / 2, -6.9, false);
      addBox(g, 0.35, H, 5.2, mWallAccent, -2.5, H / 2, 3.2, false);
      addBox(g, 0.35, 1.3, 4.4, mWallAccent, -2.5, H - 0.65, -1.6, false);
      addBox(g, 6.5, H, 0.35, mWall, -8.5, H / 2, 2.2, false);
      addBox(g, 1.8, H, 0.35, mWall, -3.4, H / 2, 2.2, false);
      addBox(g, 1.6, 1.3, 0.35, mWall, -4.8, H - 0.65, 2.2, false);

      addBox(g, 10.5, 0.04, 8.2, mTile, 6.2, 0.02, -5.6, false);
      addBox(g, 9.2, 0.04, 7.4, mTile, -7.2, 0.02, 6.0, false);

      addBox(g, 6.4, 0.04, 4.6, stdMat(0xb91c1c, 0.92, 0.02), 5.6, 0.02, 3.6, false);
      const mSofa = stdMat(0x334155, 0.85, 0.05);
      const mCushion = stdMat(0xf59e0b, 0.8, 0.05);
      addBox(g, 4.2, 0.5, 1.25, mSofa, 5.6, 0.25, 1.5);
      addBox(g, 4.2, 0.72, 0.32, mSofa, 5.6, 0.72, 1.02);
      addBox(g, 1.25, 0.5, 3.2, mSofa, 8.2, 0.25, 2.5);
      addBox(g, 0.7, 0.35, 0.35, mCushion, 4.5, 0.66, 1.32);
      addBox(g, 0.7, 0.35, 0.35, mCushion, 6.5, 0.66, 1.32);
      addBox(g, 2.1, 0.38, 1.15, mBeam, 5.4, 0.19, 3.4);
      addBox(g, 1.9, 0.06, 0.95, stdMat(0xbae6fd, 0.1, 0.6), 5.4, 0.41, 3.4);

      addBox(g, 0.7, 0.7, 3.4, mBeam, 11.2, 0.35, 3.6);
      addBox(g, 0.16, 1.65, 2.8, stdMat(0x0f172a, 0.25, 0.5), 11.45, 1.75, 3.6);
      tvScreen = new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 });
      addBox(g, 0.18, 1.4, 2.55, tvScreen, 11.35, 1.75, 3.6, false);

      addBox(g, 1.2, 2.6, 2.4, stdMat(0x78716c, 0.9, 0.05, tex.brick), 11.3, 1.3, -0.4);
      addBox(g, 0.7, 0.9, 1.2, stdMat(0x18181b, 0.95, 0), 10.9, 0.55, -0.4, false);
      addBox(g, 0.4, 0.45, 0.75, new T.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff4500, emissiveIntensity: 1.4 }), 10.95, 0.35, -0.4, false);
      fireLight = new T.PointLight(0xff7b24, 1.6, 11, 1.8);
      fireLight.position.set(9.8, 0.9, -0.4);
      g.add(fireLight);

      addBox(g, 0.6, 3.1, 2.2, mBeam, 11.4, 1.55, 7.3);

      const mCab = stdMat(0xf8fafc, 0.4, 0.12);
      const mCounter = stdMat(0x1e293b, 0.3, 0.35);
      addBox(g, 6.2, 0.95, 1.0, mCab, 5.2, 0.475, -9.2);
      addBox(g, 6.3, 0.08, 1.08, mCounter, 5.2, 0.98, -9.2);
      addBox(g, 5.8, 0.95, 0.6, mCab, 5.2, 3.1, -9.4);
      addBox(g, 1.25, 2.6, 1.15, stdMat(0xcbd5e1, 0.25, 0.8), 10.4, 1.3, -9.1);
      addBox(g, 1.2, 0.96, 1.05, stdMat(0x334155, 0.35, 0.7), 6.2, 0.48, -9.18);
      addCyl(g, 0.25, 0.22, 0.24, 10, stdMat(0x94a3b8, 0.2, 0.85), 6.2, 1.12, -9.18);
      addBox(g, 2.8, 0.1, 1.65, mBeam, 5.2, 0.88, -5.0);
      for (const lx of [-1.2, 1.2]) for (const lz of [-0.65, 0.65]) addBox(g, 0.12, 0.86, 0.12, mBeam, 5.2 + lx, 0.43, -5.0 + lz);
      for (const cx of [-1.9, 1.9]) addBox(g, 0.55, 0.48, 0.55, mSofa, 5.2 + cx, 0.24, -5.0);
      for (const cz of [-1.2, 1.2]) addBox(g, 0.55, 0.48, 0.55, mSofa, 5.2, 0.24, -5.0 + cz);

      addBox(g, 3.0, 0.45, 2.4, mBeam, -9.4, 0.225, -5.8);
      addBox(g, 2.8, 0.32, 2.2, stdMat(0xf1f5f9, 0.85, 0.02), -9.4, 0.58, -5.8);
      addBox(g, 2.0, 0.28, 2.24, stdMat(0x2563eb, 0.85, 0.03), -8.9, 0.61, -5.8);
      addBox(g, 0.55, 0.18, 0.8, stdMat(0xffffff, 0.9, 0), -10.35, 0.8, -6.35);
      addBox(g, 0.55, 0.18, 0.8, stdMat(0xffffff, 0.9, 0), -10.35, 0.8, -5.25);
      addBox(g, 0.7, 0.6, 0.7, mBeam, -10.6, 0.3, -8.0);
      addBox(g, 0.35, 0.42, 0.35, stdMat(0xfef08a, 0.3, 0, null, { emissive: 0xfacc15, emissiveIntensity: 0.9 }), -10.6, 0.92, -8.0, false);
      addBox(g, 2.6, 2.9, 0.9, mBeam, -5.8, 1.45, -9.2);
      addBox(g, 2.2, 0.08, 0.95, mCounter, -6.4, 0.82, -0.8);
      addBox(g, 0.1, 0.72, 1.25, stdMat(0x0f172a, 0.2, 0.5), -6.4, 1.38, -0.8);
      addBox(g, 0.12, 0.6, 1.1, stdMat(0x60a5fa, 0.2, 0, null, { emissive: 0x3b82f6, emissiveIntensity: 0.9 }), -6.32, 1.38, -0.8, false);

      addBox(g, 1.2, 0.75, 2.5, stdMat(0xffffff, 0.2, 0.1), -10.6, 0.375, 7.6);
      addBox(g, 1.0, 0.85, 1.8, mCab, -10.8, 0.425, 4.3);
      addBox(g, 0.08, 1.2, 1.4, stdMat(0xbae6fd, 0.05, 0.95), -11.65, 1.65, 4.3, false);

      interactables.push(
        { name: 'Rest in Bed (Energy +45)', x: originX - 8.5, z: originZ - 5.8, r: 2.8, type: 'home_bed', bedX: originX - 9.4, bedZ: originZ - 5.8 },
        { name: 'Cook Home Meal (Hunger +45)', x: originX + 5.8, z: originZ - 7.4, r: 2.8, type: 'home_kitchen' },
        { name: 'Sit on Sofa & Watch TV (Mood +30)', x: originX + 5.6, z: originZ + 1.9, r: 2.6, type: 'sit', seatX: originX + 5.6, seatZ: originZ + 1.65, seatY: 0.48, seatRotY: 0, mood: 30, label: 'Relaxed on the sofa watching TV! Mood +30' },
        { name: 'Sit at Dining Table', x: originX + 3.3, z: originZ - 5.0, r: 2.1, type: 'sit', seatX: originX + 3.3, seatZ: originZ - 5.0, seatY: 0.46, seatRotY: Math.PI / 2, mood: 15, label: 'Sat at the dining table!' },
        { name: 'Play Studio PC (Mood +25, +$25)', x: originX - 6.0, z: originZ - 1.2, r: 2.4, type: 'home_pc' }
      );
      colliders.push(
        { minX: originX - 2.75, maxX: originX - 2.25, minZ: originZ - 10, maxZ: originZ - 3.8 },
        { minX: originX - 2.75, maxX: originX - 2.25, minZ: originZ + 0.6, maxZ: originZ + 5.8 },
        { minX: originX - 11.8, maxX: originX - 5.3, minZ: originZ + 1.95, maxZ: originZ + 2.45 }
      );
    } else if (kind === 'shop') {
      const mShelf = stdMat(0x475569, 0.6, 0.3);
      const colors = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7];
      for (const ax of [-4.5, 0, 4.5]) {
        addBox(g, 1.2, 2.2, 7.0, mShelf, ax, 1.1, -1.2);
        for (let i = 0; i < 6; i++) {
          const itemMat = stdMat(colors[(i + Math.abs(Math.round(ax))) % colors.length], 0.5, 0.1);
          addBox(g, 1.34, 0.36, 0.72, itemMat, ax, 1.0 + (i % 2) * 0.65, -3.6 + i * 1.1, false);
        }
        colliders.push({ minX: originX + ax - 0.8, maxX: originX + ax + 0.8, minZ: originZ - 4.9, maxZ: originZ + 2.5 });
      }
      addBox(g, 14, 2.7, 1.1, stdMat(0x0284c7, 0.25, 0.4, null, { emissive: 0x0369a1, emissiveIntensity: 0.35 }), 0, 1.35, -7.2);
      addBox(g, 4.4, 1.05, 1.1, stdMat(0x1e293b, 0.5, 0.2), -5.6, 0.525, 4.8);
      addBox(g, 0.7, 0.45, 0.6, stdMat(0x94a3b8, 0.3, 0.7), -5.6, 1.25, 4.8);
      const cashier = createCharacter({ gender: 'female', shirt: 0x10b981, hair: 0x291d16 });
      cashier.group.position.set(-5.6, 0, 5.9);
      cashier.group.rotation.y = Math.PI;
      g.add(cashier.group);

      interactables.push(
        { name: 'Buy Fresh Groceries ($18 · Hunger +40)', x: originX, z: originZ + 3.4, r: 3.0, type: 'shop_buy' },
        { name: 'Talk to Cashier', x: originX - 5.6, z: originZ + 3.8, r: 2.5, type: 'npc', npcName: 'Market Cashier' }
      );
    } else if (kind === 'cafe') {
      const mBar = stdMat(0x5c3d28, 0.6, 0.08, tex.woodPlanks);
      addBox(g, 7.6, 1.1, 1.3, mBar, 0, 0.55, -5.2);
      addBox(g, 1.5, 0.75, 0.9, stdMat(0xcbd5e1, 0.2, 0.85), -1.8, 1.48, -5.2);
      addBox(g, 2.2, 0.65, 0.9, stdMat(0xbae6fd, 0.15, 0.4, null, { emissive: 0xfef08a, emissiveIntensity: 0.25 }), 1.5, 1.42, -5.2);

      const barista = createCharacter({ gender: 'male', shirt: 0x78350f, cap: 0x1e293b });
      barista.group.position.set(0, 0, -6.4);
      g.add(barista.group);

      for (const [tx, tz] of [[-5.5, -0.5], [5.5, -0.5], [-5.5, 4.0], [5.5, 4.0]]) {
        addCyl(g, 0.85, 0.85, 0.08, 12, mBar, tx, 0.86, tz);
        addCyl(g, 0.09, 0.12, 0.84, 8, stdMat(0x1f2937, 0.4, 0.7), tx, 0.42, tz);
        addBox(g, 0.5, 0.48, 0.5, stdMat(0xb45309, 0.75, 0.05), tx - 1.2, 0.24, tz);
        addBox(g, 0.5, 0.48, 0.5, stdMat(0xb45309, 0.75, 0.05), tx + 1.2, 0.24, tz);
        addCyl(g, 0.15, 0.4, 0.35, 10, stdMat(0xfbbf24, 0.3, 0.4, null, { emissive: 0xf59e0b, emissiveIntensity: 0.7 }), tx, 3.2, tz, false);
      }

      interactables.push(
        { name: 'Order Latte & Croissant ($14 · Mood +32)', x: originX, z: originZ - 3.4, r: 3.0, type: 'cafe_buy' },
        { name: 'Sit at Café Table', x: originX - 4.3, z: originZ - 0.5, r: 2.0, type: 'sit', seatX: originX - 4.3, seatZ: originZ - 0.5, seatY: 0.46, seatRotY: -Math.PI / 2, mood: 14, label: 'Enjoying the café atmosphere!' },
        { name: 'Chat with Barista', x: originX + 2.2, z: originZ - 3.6, r: 2.5, type: 'npc', npcName: 'Horizon Barista' }
      );
    } else if (kind === 'clothes') {
      addBox(g, 9.0, 0.04, 6.0, stdMat(0xfdf2f8, 0.85, 0.05), 0, 0.02, -0.5, false);
      const mChrome = stdMat(0xe2e8f0, 0.15, 0.92);
      const rackColors = [0x2563eb, 0x111827, 0xd97706, 0x10b981, 0xdc2626];

      for (const [rx, rz] of [[-5.2, -2.5], [5.2, -2.5], [-5.2, 2.5]]) {
        addCyl(g, 0.05, 0.05, 1.7, 6, mChrome, rx - 1.4, 0.85, rz);
        addCyl(g, 0.05, 0.05, 1.7, 6, mChrome, rx + 1.4, 0.85, rz);
        addBox(g, 3.0, 0.08, 0.08, mChrome, rx, 1.7, rz);
        for (let i = 0; i < 5; i++) {
          addBox(g, 0.36, 0.85, 0.24, stdMat(rackColors[i], 0.75, 0.05), rx - 1.0 + i * 0.5, 1.25, rz, false);
        }
        colliders.push({ minX: originX + rx - 1.6, maxX: originX + rx + 1.6, minZ: originZ + rz - 0.5, maxZ: originZ + rz + 0.5 });
      }

      for (const [mx, shirtCol, gen] of [[-2.4, 0xf43f5e, 'female'], [2.4, 0x3b82f6, 'male']]) {
        addCyl(g, 0.7, 0.75, 0.35, 12, stdMat(0xf8fafc, 0.4, 0.1), mx, 0.175, -5.8);
        const man = createCharacter({ gender: gen, shirt: shirtCol, pants: 0x0f172a, cap: gen === 'male' ? 0xfacc15 : null });
        man.group.position.set(mx, 0.35, -5.8);
        g.add(man.group);
      }

      addBox(g, 0.12, 2.8, 3.6, stdMat(0xdbeafe, 0.05, 0.95), 9.65, 1.5, 1.5, false);
      addBox(g, 0.16, 3.0, 3.85, mBeam, 9.75, 1.5, 1.5, false);
      addBox(g, 4.2, 1.05, 1.1, stdMat(0x1e293b, 0.4, 0.25), 5.2, 0.525, 4.6);
      const stylist = createCharacter({ gender: 'female', shirt: 0xec4899, hair: 0x1e1b18 });
      stylist.group.position.set(5.2, 0, 5.8);
      stylist.group.rotation.y = Math.PI;
      g.add(stylist.group);

      interactables.push(
        { name: 'Open Wardrobe & Style Picker', x: originX - 5.2, z: originZ - 0.8, r: 3.2, type: 'clothes_rack' },
        { name: 'Try Outfits at Mirror', x: originX + 7.8, z: originZ + 1.5, r: 3.0, type: 'clothes_rack' },
        { name: 'Talk to Fashion Stylist', x: originX + 5.2, z: originZ + 3.5, r: 2.6, type: 'npc', npcName: 'Aura Stylist' }
      );
    } else if (kind === 'cinema') {
      // === STARLIGHT CINEMA AUDITORIUM (24x20m) ===
      // Giant Glowing Cinema Screen on North Wall
      addBox(g, 16.5, 5.0, 0.35, stdMat(0x090d16, 0.3, 0.4), 0, 3.2, -9.5);
      cinemaScreen = new T.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: 0x3b82f6,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      });
      addBox(g, 15.2, 4.2, 0.42, cinemaScreen, 0, 3.2, -9.4, false);

      // Stepped Velvet Theater Seating Rows
      const mSeat = stdMat(0xdc2626, 0.8, 0.05);
      const mStep = stdMat(0x1e1b2e, 0.85, 0.05);
      for (let row = 0; row < 3; row++) {
        const rz = -1.5 + row * 2.6;
        const ry = row * 0.42;
        addBox(g, 14.5, ry + 0.15, 2.2, mStep, 0, ry / 2, rz, false);
        for (let sx = -5.6; sx <= 5.6; sx += 1.6) {
          if (Math.abs(sx) < 0.9) continue; // center aisle
          addBox(g, 1.1, 0.5, 0.9, mSeat, sx, ry + 0.38, rz);
          addBox(g, 1.1, 0.85, 0.25, mSeat, sx, ry + 0.72, rz + 0.35);
        }
        colliders.push({ minX: originX - 7.0, maxX: originX - 1.1, minZ: originZ + rz - 0.6, maxZ: originZ + rz + 0.6 });
        colliders.push({ minX: originX + 1.1, maxX: originX + 7.0, minZ: originZ + rz - 0.6, maxZ: originZ + rz + 0.6 });
      }

      // Popcorn & Ticket Counter near East Entrance
      addBox(g, 4.2, 1.05, 1.2, stdMat(0x1e293b, 0.4, 0.25), 6.8, 0.525, 6.2);
      addBox(g, 1.0, 0.8, 0.8, stdMat(0xfacc15, 0.3, 0.2, null, { emissive: 0xf59e0b, emissiveIntensity: 0.45 }), 6.8, 1.45, 6.2, false);
      const usherBot = createRobot({ color: 0x312e81, accent: 0xf43f5e, role: 'civic' });
      usherBot.group.position.set(6.8, 0, 7.3);
      usherBot.group.rotation.y = Math.PI;
      g.add(usherBot.group);

      interactables.push(
        { name: 'Watch Movie Screening', x: originX, z: originZ - 4.8, r: 3.4, type: 'cinema_screen' },
        { name: 'Sit in Cinema Velvet Seat', x: originX - 2.4, z: originZ - 1.5, r: 2.4, type: 'sit', seatX: originX - 2.4, seatZ: originZ - 1.5, seatY: 0.62, seatRotY: Math.PI, mood: 20, label: 'Seated in the Starlight Cinema auditorium!' },
        { name: 'Buy Ticket & Caramel Popcorn', x: originX + 6.8, z: originZ + 4.8, r: 2.8, type: 'cinema_counter' }
      );
    } else if (kind === 'cityhall') {
      // === NOVATERRA CITY HALL & PERMITS OFFICE ===
      addBox(g, 14, 0.04, 10, mTile, 0, 0.02, 0, false);
      addBox(g, 8.2, 1.1, 1.4, stdMat(0x1e3a8a, 0.5, 0.2), 0, 0.55, -4.5);
      addBox(g, 1.4, 0.85, 0.7, stdMat(0xfacc15, 0.3, 0.4), -1.8, 1.5, -4.5);
      addBox(g, 2.2, 1.5, 0.15, stdMat(0x2563eb, 0.4, 0.2), 0, 2.8, -7.7);
      const clerk = createCharacter({ gender: 'female', shirt: 0x1e3a8a, pants: 0x0f172a, hair: 0x3b2820 });
      clerk.group.position.set(0, 0, -5.8);
      g.add(clerk.group);
      interactables.push(
        { name: 'City Hall Permit Desk (Apply for House Permit)', x: originX, z: originZ - 2.6, r: 3.4, type: 'cityhall_desk' },
        { name: 'Sit in City Hall Waiting Lounge', x: originX - 6.0, z: originZ + 1.5, r: 2.4, type: 'sit', seatX: originX - 6.0, seatZ: originZ + 1.5, seatY: 0.48, seatRotY: Math.PI / 2, mood: 8, label: 'Waiting in City Hall lobby.' }
      );
      addBox(g, 1.2, 0.46, 3.2, stdMat(0x334155, 0.75, 0.05), -6.2, 0.23, 1.5);
    } else if (kind === 'skyscraper') {
      // === GRAND SKYSCRAPER LOBBY + ELEVATOR TO 40F PENTHOUSE ===
      addBox(g, 16, 0.04, 12, mTile, 0, 0.02, 0, false);
      // Marble Reception Desk
      addBox(g, 5.2, 1.05, 1.2, stdMat(0x0f172a, 0.3, 0.5), -3.5, 0.525, -2.5);
      // Glass Elevator Shaft & Brass Car in center-back
      const mGold = stdMat(0xf59e0b, 0.25, 0.85);
      addBox(g, 3.4, H, 0.2, stdMat(0x334155, 0.4, 0.6), -1.7, H / 2, -5.8, false);
      addBox(g, 3.4, H, 0.2, stdMat(0x334155, 0.4, 0.6), 1.7, H / 2, -5.8, false);
      addBox(g, 3.4, 2.9, 0.14, mGold, 0, 1.45, -4.4);
      addBox(g, 2.6, 2.5, 0.2, stdMat(0x38bdf8, 0.15, 0.85, null, { emissive: 0x0284c7, emissiveIntensity: 0.35 }), 0, 1.35, -4.34, false);
      interactables.push(
        { name: 'Take Elevator to 40F Skydeck Observatory', x: originX, z: originZ - 3.0, r: 3.2, type: 'skyscraper_up' },
        { name: 'Reception Concierge', x: originX - 3.5, z: originZ - 0.8, r: 2.6, type: 'npc', npcName: 'SkyTower Concierge', npcRole: 'Building Manager' }
      );
    }

    return {
      group: g,
      originX,
      originZ,
      halfW: W / 2 - 0.8,
      halfD: D / 2 - 0.8,
      spawnPos: new T.Vector3(originX, 0, originZ + D / 2 - 2.6),
      exitDoorPivot,
      interactables,
      colliders,
      fireLight,
      tvScreen,
      cinemaScreen,
    };
  }

  return {
    stdMat,
    addBox,
    addCyl,
    addContactShadow,
    createCharacter,
    setCharacterGender,
    setCharacterPose,
    applyOutfit,
    createRobot,
    createCar,
    createBicycle,
    createShip,
    createTent,
    createCustomHouse,
    createResourceNode,
    createBorderGate,
    createBusStop,
    createAirplane,
    createBuilding,
    createDriveThruBuilding,
    createFuelStation,
    createRepairGarage,
    createFootballStadium,
    createInteriorZone,
  };
}
