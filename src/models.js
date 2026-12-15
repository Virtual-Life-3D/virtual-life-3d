// Procedural multi-part 3D model builders (characters, vehicles, aircraft, buildings, interiors, props)
export function createModelBuilders(T, tex) {
  const matCache = new Map();
  function stdMat(color, roughness = 0.72, metalness = 0.06, map = null, extra = {}) {
    const key = `${color}|${roughness}|${metalness}|${map ? map.uuid : ''}|${extra.emissive || 0}`;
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

  // Soft contact shadow blob texture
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
        opacity: 0.75,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    parent.add(m);
    return m;
  }

  // 1. Articulated Minecraft-inspired Character (10+ parts, supports live outfit switching)
  function createCharacter({
    shirt = 0x3b82f6,
    pants = 0x2a3b4e,
    skin = 0xe5b28a,
    hair = 0x3f2d22,
    cap = null,
    backpack = false,
  } = {}) {
    const g = new T.Group();
    const mShirt = stdMat(shirt, 0.78, 0.04, null, { unique: true });
    const mCollar = stdMat(0xf1f5f9, 0.7, 0.05);
    const mPants = stdMat(pants, 0.85, 0.03, null, { unique: true });
    const mSkin = stdMat(skin, 0.72, 0.02);
    const mHair = stdMat(hair, 0.88, 0.02);
    const mShoe = stdMat(0x232931, 0.6, 0.15);
    const mEye = stdMat(0x16202a, 0.3, 0.1);
    const mEyeWhite = stdMat(0xffffff, 0.4, 0.05);

    addContactShadow(g, 0.95, 0.95, 0.02);

    // Torso & collar
    addBox(g, 0.56, 0.68, 0.3, mShirt, 0, 1.12, 0);
    addBox(g, 0.3, 0.1, 0.32, mCollar, 0, 1.43, 0);
    addBox(g, 0.58, 0.08, 0.32, stdMat(0x1e293b, 0.5, 0.3), 0, 0.79, 0);

    if (backpack) {
      addBox(g, 0.42, 0.5, 0.18, stdMat(0xd97706, 0.7, 0.05), 0, 1.15, -0.22);
    }

    // Neck & Head group
    addBox(g, 0.18, 0.12, 0.18, mSkin, 0, 1.5, 0);
    const head = new T.Group();
    head.position.set(0, 1.78, 0);
    g.add(head);

    addBox(head, 0.48, 0.48, 0.46, mSkin, 0, 0, 0);
    addBox(head, 0.51, 0.16, 0.49, mHair, 0, 0.2, -0.01);
    addBox(head, 0.5, 0.28, 0.14, mHair, 0, 0.06, -0.19);
    // Eyes
    addBox(head, 0.1, 0.08, 0.04, mEyeWhite, -0.11, 0.02, 0.225, false);
    addBox(head, 0.1, 0.08, 0.04, mEyeWhite, 0.11, 0.02, 0.225, false);
    addBox(head, 0.055, 0.065, 0.05, mEye, -0.1, 0.02, 0.232, false);
    addBox(head, 0.055, 0.065, 0.05, mEye, 0.1, 0.02, 0.232, false);

    const mCap = stdMat(cap || 0xef4444, 0.65, 0.08, null, { unique: true });
    const capGroup = new T.Group();
    addBox(capGroup, 0.53, 0.12, 0.52, mCap, 0, 0.26, 0);
    addBox(capGroup, 0.48, 0.05, 0.24, mCap, 0, 0.2, 0.29);
    capGroup.visible = !!cap;
    head.add(capGroup);

    // Pivot arms at shoulder
    const al = new T.Group();
    al.position.set(-0.38, 1.4, 0);
    g.add(al);
    addBox(al, 0.19, 0.26, 0.22, mShirt, 0, -0.13, 0);
    addBox(al, 0.17, 0.36, 0.19, mSkin, 0, -0.43, 0);

    const ar = new T.Group();
    ar.position.set(0.38, 1.4, 0);
    g.add(ar);
    addBox(ar, 0.19, 0.26, 0.22, mShirt, 0, -0.13, 0);
    addBox(ar, 0.17, 0.36, 0.19, mSkin, 0, -0.43, 0);

    // Pivot legs at hip
    const ll = new T.Group();
    ll.position.set(-0.15, 0.76, 0);
    g.add(ll);
    addBox(ll, 0.23, 0.62, 0.25, mPants, 0, -0.32, 0);
    addBox(ll, 0.24, 0.14, 0.33, mShoe, 0, -0.68, 0.04);

    const lr = new T.Group();
    lr.position.set(0.15, 0.76, 0);
    g.add(lr);
    addBox(lr, 0.23, 0.62, 0.25, mPants, 0, -0.32, 0);
    addBox(lr, 0.24, 0.14, 0.33, mShoe, 0, -0.68, 0.04);

    return { group: g, head, al, ar, ll, lr, mShirt, mPants, mCap, capGroup };
  }

  function applyOutfit(char, outfit) {
    if (!char || !outfit) return;
    char.mShirt.color.setHex(outfit.shirt);
    char.mPants.color.setHex(outfit.pants);
    if (outfit.cap) {
      char.capGroup.visible = true;
      char.mCap.color.setHex(outfit.cap);
    } else {
      char.capGroup.visible = false;
    }
  }

  // 2. Detailed Multi-Part Car (12+ parts, steering front wheels, lights, exhausts)
  function createCar({
    color = 0xef4444,
    variant = 'sport', // 'sport' | 'sedan' | 'taxi' | 'suv'
    name = 'İdman Avtomobili',
    maxSpeed = 30,
  } = {}) {
    const g = new T.Group();
    const paint = new T.MeshStandardMaterial({
      color,
      roughness: 0.24,
      metalness: 0.52,
    });
    const darkTrim = stdMat(0x1f262e, 0.72, 0.25);
    const chrome = stdMat(0xdbe3ea, 0.18, 0.92);
    const glass = new T.MeshStandardMaterial({
      color: 0x162432,
      roughness: 0.08,
      metalness: 0.75,
      transparent: true,
      opacity: 0.86,
    });
    const tireMat = stdMat(0x181b1f, 0.9, 0.05);
    const rimMat = stdMat(0xcbd5e1, 0.22, 0.88);

    const headlightMat = new T.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffefc0,
      emissiveIntensity: 0.45,
      roughness: 0.15,
    });
    const taillightMat = new T.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });

    const isSuv = variant === 'suv';
    const isSport = variant === 'sport';
    const bodyW = isSuv ? 2.18 : 2.02;
    const bodyH = isSuv ? 0.74 : 0.6;
    const bodyL = isSport ? 4.35 : 4.2;

    addContactShadow(g, bodyW + 0.9, bodyL + 0.9, 0.025);

    // Main chassis & lower trim
    addBox(g, bodyW, bodyH, bodyL, paint, 0, 0.56, 0);
    addBox(g, bodyW + 0.06, 0.18, bodyL + 0.08, darkTrim, 0, 0.34, 0);

    // Cabin / Greenhouse
    const cabinL = isSuv ? 2.55 : isSport ? 1.88 : 2.12;
    const cabinH = isSuv ? 0.68 : 0.56;
    const cabinZ = isSuv ? -0.18 : -0.15;
    addBox(g, bodyW - 0.24, cabinH, cabinL, paint, 0, 0.56 + bodyH / 2 + cabinH / 2 - 0.04, cabinZ);

    // Windshields & Side windows
    const winY = 0.56 + bodyH / 2 + cabinH / 2 - 0.04;
    addBox(g, bodyW - 0.32, cabinH - 0.12, cabinL + 0.04, glass, 0, winY, cabinZ, false);
    addBox(g, bodyW - 0.19, cabinH - 0.14, cabinL - 0.26, glass, 0, winY, cabinZ, false);

    // Hood scoop / grille / chrome bumpers
    addBox(g, bodyW * 0.56, 0.22, 0.08, darkTrim, 0, 0.54, bodyL / 2 + 0.03);
    addBox(g, bodyW * 0.52, 0.06, 0.1, chrome, 0, 0.58, bodyL / 2 + 0.04);
    addBox(g, bodyW + 0.08, 0.14, 0.16, chrome, 0, 0.32, bodyL / 2 + 0.04);
    addBox(g, bodyW + 0.08, 0.14, 0.16, chrome, 0, 0.32, -bodyL / 2 - 0.04);

    // Side mirrors
    addBox(g, 0.18, 0.1, 0.14, paint, -bodyW / 2 - 0.07, 0.92, 0.55);
    addBox(g, 0.18, 0.1, 0.14, paint, bodyW / 2 + 0.07, 0.92, 0.55);

    // Dual Exhaust pipes (at rear -Z)
    const exL = addCyl(g, 0.06, 0.06, 0.24, 8, chrome, -0.55, 0.28, -bodyL / 2 - 0.05);
    exL.rotation.x = Math.PI / 2;
    const exR = addCyl(g, 0.06, 0.06, 0.24, 8, chrome, 0.55, 0.28, -bodyL / 2 - 0.05);
    exR.rotation.x = Math.PI / 2;

    // Sport Spoiler or Taxi Sign or SUV Roof Rack
    if (isSport) {
      addBox(g, 0.1, 0.22, 0.18, darkTrim, -0.66, 0.96, -bodyL / 2 + 0.28);
      addBox(g, 0.1, 0.22, 0.18, darkTrim, 0.66, 0.96, -bodyL / 2 + 0.28);
      addBox(g, bodyW - 0.16, 0.07, 0.32, paint, 0, 1.09, -bodyL / 2 + 0.25);
    } else if (variant === 'taxi') {
      const taxiSign = new T.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.7,
      });
      addBox(g, 0.64, 0.2, 0.28, taxiSign, 0, 1.48, 0.05);
    } else if (isSuv) {
      addBox(g, 0.08, 0.08, 1.8, darkTrim, -0.65, 1.59, -0.2);
      addBox(g, 0.08, 0.08, 1.8, darkTrim, 0.65, 1.59, -0.2);
    }

    // Headlights (+Z front) & Taillights (-Z rear)
    addBox(g, 0.34, 0.15, 0.07, headlightMat, -bodyW * 0.32, 0.58, bodyL / 2 + 0.02, false);
    addBox(g, 0.34, 0.15, 0.07, headlightMat, bodyW * 0.32, 0.58, bodyL / 2 + 0.02, false);
    addBox(g, 0.36, 0.14, 0.07, taillightMat, -bodyW * 0.32, 0.6, -bodyL / 2 - 0.02, false);
    addBox(g, 0.36, 0.14, 0.07, taillightMat, bodyW * 0.32, 0.6, -bodyL / 2 - 0.02, false);

    // Ground light beam projection cones for night driving
    const beamMat = new T.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const beamGeo = new T.ConeGeometry(2.6, 10, 14, 1, true);
    beamGeo.translate(0, -5, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamL = new T.Mesh(beamGeo, beamMat);
    beamL.position.set(-0.55, 0.45, bodyL / 2 + 0.1);
    g.add(beamL);
    const beamR = new T.Mesh(beamGeo, beamMat);
    beamR.position.set(0.55, 0.45, bodyL / 2 + 0.1);
    g.add(beamR);

    // Nitro exhaust flame cones
    const flameMat = new T.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const flameGeo = new T.ConeGeometry(0.16, 0.9, 8);
    flameGeo.rotateX(-Math.PI / 2);
    const flameL = new T.Mesh(flameGeo, flameMat);
    flameL.position.set(-0.55, 0.28, -bodyL / 2 - 0.48);
    g.add(flameL);
    const flameR = new T.Mesh(flameGeo, flameMat);
    flameR.position.set(0.55, 0.28, -bodyL / 2 - 0.48);
    g.add(flameR);

    // 4 Wheels with steering pivots for front wheels
    const wheels = [];
    const frontSteers = [];
    const wheelR = isSuv ? 0.38 : 0.34;
    const wheelGeo = new T.CylinderGeometry(wheelR, wheelR, 0.26, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new T.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, 0.28, 10);
    rimGeo.rotateZ(Math.PI / 2);

    const wPos = [
      [-bodyW / 2 - 0.02, wheelR, bodyL * 0.31, true],
      [bodyW / 2 + 0.02, wheelR, bodyL * 0.31, true],
      [-bodyW / 2 - 0.02, wheelR, -bodyL * 0.31, false],
      [bodyW / 2 + 0.02, wheelR, -bodyL * 0.31, false],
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
      // Lug detail bar so spin is clearly visible
      addBox(spinGroup, 0.29, 0.08, wheelR * 0.9, darkTrim, 0, 0, 0, false);
      wheels.push(spinGroup);
    }

    return {
      group: g,
      wheels,
      frontSteers,
      headlightMat,
      taillightMat,
      beamMat,
      flameMat,
      flameL,
      flameR,
      name,
      maxSpeed,
      halfW: bodyW / 2 + 0.15,
      halfL: bodyL / 2 + 0.15,
    };
  }

  // 3. Detailed Airplane (Passenger Jet / Prop)
  function createAirplane({ jet = true, color = 0xf8fafc, stripe = 0x2563eb } = {}) {
    const g = new T.Group();
    const mBody = stdMat(color, 0.35, 0.3);
    const mStripe = stdMat(stripe, 0.4, 0.25);
    const mGlass = stdMat(0x1e293b, 0.1, 0.85);
    const mMetal = stdMat(0x94a3b8, 0.25, 0.85);

    // Fuselage
    const fuse = addCyl(g, 0.65, 0.58, 7.2, 12, mBody, 0, 0, 0, false);
    fuse.rotation.x = Math.PI / 2;
    const nose = new T.Mesh(new T.ConeGeometry(0.65, 1.5, 12), mBody);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0, 4.35);
    g.add(nose);

    addBox(g, 1.32, 0.18, 5.2, mStripe, 0, 0.08, 0, false);
    addBox(g, 0.85, 0.35, 1.1, mGlass, 0, 0.42, 3.25, false);

    // Main wings & horizontal tail
    addBox(g, 8.8, 0.14, 1.55, mBody, 0, -0.05, 0.4, false);
    addBox(g, 3.4, 0.1, 0.85, mBody, 0, 0.15, -3.1, false);
    // Vertical tail fin
    addBox(g, 0.16, 1.45, 1.15, mStripe, 0, 0.85, -3.0, false);

    // Engines or propeller
    let prop = null;
    if (jet) {
      const eL = addCyl(g, 0.28, 0.24, 1.2, 10, mMetal, -2.1, -0.32, 0.65, false);
      eL.rotation.x = Math.PI / 2;
      const eR = addCyl(g, 0.28, 0.24, 1.2, 10, mMetal, 2.1, -0.32, 0.65, false);
      eR.rotation.x = Math.PI / 2;
    } else {
      prop = new T.Group();
      prop.position.set(0, 0, 5.15);
      addBox(prop, 2.2, 0.14, 0.06, mMetal, 0, 0, 0, false);
      addBox(prop, 0.14, 2.2, 0.06, mMetal, 0, 0, 0, false);
      g.add(prop);
    }

    // Navigation strobes
    const navRed = new T.MeshBasicMaterial({ color: 0xff3b3b });
    const navGreen = new T.MeshBasicMaterial({ color: 0x22ff66 });
    const navWhite = new T.MeshBasicMaterial({ color: 0xffffff });
    const lStrobe = new T.Mesh(new T.SphereGeometry(0.16, 6, 6), navRed);
    lStrobe.position.set(-4.4, 0, 0.4);
    g.add(lStrobe);
    const rStrobe = new T.Mesh(new T.SphereGeometry(0.16, 6, 6), navGreen);
    rStrobe.position.set(4.4, 0, 0.4);
    g.add(rStrobe);
    const tStrobe = new T.Mesh(new T.SphereGeometry(0.16, 6, 6), navWhite);
    tStrobe.position.set(0, 1.62, -3.2);
    g.add(tStrobe);

    return { group: g, prop, lStrobe, rStrobe, tStrobe };
  }

  // 4. Enterable Exterior Building (House / Villa / Market / Cafe / Clothes / Tower)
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
    kind = 'house', // 'house' | 'shop' | 'cafe' | 'clothes' | 'tower'
    doorZSide = 1, // +1 = front faces +Z, -1 = front faces -Z (before rotY)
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

    // Stone plinth foundation
    addBox(g, w + 0.4, 0.38, d + 0.4, mStone, 0, 0.19, 0);
    // Main volume
    addBox(g, w, h, d, mWall, 0, 0.38 + h / 2, 0);

    // Corner pillars
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(g, 0.34, h + 0.08, 0.34, mTrim, sx * (w / 2 - 0.1), 0.38 + h / 2, sz * (d / 2 - 0.1));
      }
    }

    // Roof style
    if (kind === 'tower') {
      addBox(g, w + 0.5, 0.4, d + 0.5, mTrim, 0, 0.38 + h + 0.2, 0);
      addBox(g, w * 0.72, 1.4, d * 0.72, mStone, 0, 0.38 + h + 1.1, 0);
      addBox(g, 0.2, 2.2, 0.2, stdMat(0x94a3b8, 0.25, 0.85), 0, 0.38 + h + 2.8, 0);
    } else if (kind === 'shop' || kind === 'cafe' || kind === 'clothes') {
      addBox(g, w + 0.45, 0.38, d + 0.45, mTrim, 0, 0.38 + h + 0.19, 0);
      const awZ = doorZSide * (d / 2 + 0.9);
      const aw = addBox(g, w * 0.88, 0.22, 1.75, stdMat(accentColor, 0.7, 0.08), 0, 2.95, awZ);
      aw.rotation.x = doorZSide * 0.18;
      const signGlow = kind === 'clothes' ? 0xec4899 : 0xf59e0b;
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

    // Front Door + Porch + Welcome Mat
    const fz = doorZSide * (d / 2 + 0.04);
    addBox(g, 1.56, 2.45, 0.22, mTrim, 0, 1.58, fz);
    addBox(g, 1.24, 2.24, 0.26, mWood, 0, 1.48, fz);
    addBox(g, 0.12, 0.22, 0.32, stdMat(0xfbbf24, 0.2, 0.9), 0.42, 1.45, fz);
    addBox(g, 2.3, 0.2, 1.4, mStone, 0, 0.1, doorZSide * (d / 2 + 0.75));
    const matGlow = new T.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.5,
      roughness: 0.4,
    });
    addBox(g, 1.3, 0.05, 0.75, matGlow, 0, 0.22, doorZSide * (d / 2 + 0.72), false);

    // Windows on front & sides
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

    // Transform local door vector by rotY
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
      doorWorld,
      exitVec,
      bounds: { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd },
      signLabel,
    };
  }

  // 4B. Baku Burger Drive-Thru Restaurant (McDonald's-inspired Drive-Thru lane!)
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

    // Main Restaurant Building (shifted slightly +X so Drive-Thru lane sits at x - 7.5 facing the avenue)
    addBox(g, 9.2, 0.35, 11.0, stdMat(0x64748b, 0.85, 0.05, tex.cobble), 1.5, 0.175, 0);
    addBox(g, 8.6, 4.4, 10.2, mRed, 1.5, 2.38, 0);
    addBox(g, 9.2, 0.45, 10.8, mGold, 1.5, 4.75, 0);

    // Giant Voxel Burger Sculpture on the roof!
    addCyl(g, 1.45, 1.45, 0.45, 14, stdMat(0xe5a95c, 0.8, 0.02), 1.5, 5.2, 0); // bottom bun
    addCyl(g, 1.52, 1.52, 0.32, 14, stdMat(0x5c3317, 0.9, 0.02), 1.5, 5.58, 0); // patty
    addBox(g, 2.7, 0.16, 2.7, stdMat(0xfacc15, 0.5, 0.05), 1.5, 5.82, 0); // cheese slice
    addCyl(g, 1.5, 1.5, 0.2, 14, stdMat(0x22c55e, 0.8, 0.02), 1.5, 6.0, 0); // lettuce
    addCyl(g, 1.15, 1.48, 0.65, 14, stdMat(0xe5a95c, 0.8, 0.02), 1.5, 6.42, 0); // top bun

    // Illuminated Drive-Thru Canopy & Service Window on West side (-X, facing x=36 road)
    addBox(g, 4.4, 0.25, 9.5, mGold, -5.0, 3.65, 0);
    addCyl(g, 0.16, 0.18, 3.65, 8, mTrim, -7.0, 1.825, -4.1);
    addCyl(g, 0.16, 0.18, 3.65, 8, mTrim, -7.0, 1.825, 4.1);
    // Drive-Thru paved lane
    addBox(g, 4.8, 0.06, 15.0, mAsphalt, -5.2, 0.04, 0, false);
    // Glowing green Drive-Thru stop pad
    addBox(g, 3.4, 0.05, 5.2, new T.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.6 }), -5.2, 0.075, 0, false);

    // Service Window & Menu Board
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

  // 5. Spacious Multi-Room House / Shop / Cafe Interiors
  function createInteriorZone(kind, originX, originZ) {
    const g = new T.Group();
    g.position.set(originX, 0, originZ);

    const W = kind === 'home' ? 24 : 20;
    const D = kind === 'home' ? 20 : 16;
    const H = 4.8;

    const mWood = stdMat(0x9a6b44, 0.72, 0.05, tex.woodPlanks);
    const mTile = stdMat(0xe5eaee, 0.45, 0.08, tex.marbleTile);
    const mWall = stdMat(0xf3ede2, 0.88, 0.02, tex.plaster);
    const mWallAccent = stdMat(0x3a5a6b, 0.82, 0.04);
    const mCeiling = stdMat(0xe8e2d8, 0.9, 0.02);
    const mBeam = stdMat(0x5a3d28, 0.8, 0.04);

    // Floor & Ceiling
    addBox(g, W, 0.25, D, kind === 'shop' ? mTile : mWood, 0, -0.125, 0, false);
    addBox(g, W, 0.3, D, mCeiling, 0, H + 0.15, 0, false);

    // Ceiling beams
    for (let bx = -W / 2 + 3; bx < W / 2; bx += 4) {
      addBox(g, 0.35, 0.28, D - 0.4, mBeam, bx, H - 0.14, 0, false);
    }

    // Perimeter Walls (North -Z, South +Z, West -X, East +X)
    addBox(g, W, H, 0.4, mWall, 0, H / 2, -D / 2, false);
    addBox(g, W, H, 0.4, mWall, 0, H / 2, D / 2, false);
    addBox(g, 0.4, H, D, mWall, -W / 2, H / 2, 0, false);
    addBox(g, 0.4, H, D, mWall, W / 2, H / 2, 0, false);

    // Interior ambient + warm point lights
    const roomLight1 = new T.PointLight(0xffe6bd, 1.35, 28, 1.3);
    roomLight1.position.set(-4, H - 0.8, -2);
    g.add(roomLight1);
    const roomLight2 = new T.PointLight(0xfff1d6, 1.25, 28, 1.3);
    roomLight2.position.set(5, H - 0.8, 2);
    g.add(roomLight2);

    // Exit door at front (+Z wall center)
    const exitMat = new T.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
    });
    addBox(g, 1.9, 2.7, 0.24, mBeam, 0, 1.35, D / 2 - 0.15, false);
    addBox(g, 1.5, 2.45, 0.28, stdMat(0x7c4e2d, 0.75, 0.05), 0, 1.24, D / 2 - 0.16, false);
    addBox(g, 1.7, 0.05, 1.1, exitMat, 0, 0.025, D / 2 - 1.0, false);

    const interactables = [
      {
        name: 'Çölə çıx',
        x: originX,
        z: originZ + D / 2 - 1.2,
        r: 2.2,
        type: 'exit_interior',
      },
    ];
    const colliders = [];
    let fireLight = null;
    let tvScreen = null;

    if (kind === 'home') {
      // === GRAND MULTI-ROOM VILLA INTERIOR (24x20m) ===
      // Partition wall dividing Bedroom/Bath (West) from Living/Kitchen (East) with wide open archways
      addBox(g, 0.35, H, 6.2, mWallAccent, -2.5, H / 2, -6.9, false);
      addBox(g, 0.35, H, 5.2, mWallAccent, -2.5, H / 2, 3.2, false);
      addBox(g, 0.35, 1.3, 4.4, mWallAccent, -2.5, H - 0.65, -1.6, false); // archway lintel

      // Bathroom wall (South-West corner)
      addBox(g, 6.5, H, 0.35, mWall, -8.5, H / 2, 2.2, false);
      addBox(g, 1.8, H, 0.35, mWall, -3.4, H / 2, 2.2, false);
      addBox(g, 1.6, 1.3, 0.35, mWall, -4.8, H - 0.65, 2.2, false);

      // Tiled zones (Kitchen North-East, Bathroom South-West)
      addBox(g, 10.5, 0.04, 8.2, mTile, 6.2, 0.02, -5.6, false);
      addBox(g, 9.2, 0.04, 7.4, mTile, -7.2, 0.02, 6.0, false);

      // 1) LIVING ROOM (South-East: x=+4..+10, z=+1..+8)
      addBox(g, 6.4, 0.04, 4.6, stdMat(0xb91c1c, 0.92, 0.02), 5.6, 0.02, 3.6, false); // Persian rug
      // L-Sofa
      const mSofa = stdMat(0x334155, 0.85, 0.05);
      const mCushion = stdMat(0xf59e0b, 0.8, 0.05);
      addBox(g, 4.2, 0.5, 1.25, mSofa, 5.6, 0.25, 1.5);
      addBox(g, 4.2, 0.72, 0.32, mSofa, 5.6, 0.72, 1.02);
      addBox(g, 1.25, 0.5, 3.2, mSofa, 8.2, 0.25, 2.5);
      addBox(g, 0.7, 0.35, 0.35, mCushion, 4.5, 0.66, 1.32);
      addBox(g, 0.7, 0.35, 0.35, mCushion, 6.5, 0.66, 1.32);
      // Coffee table
      addBox(g, 2.1, 0.38, 1.15, mBeam, 5.4, 0.19, 3.4);
      addBox(g, 1.9, 0.06, 0.95, stdMat(0xbae6fd, 0.1, 0.6), 5.4, 0.41, 3.4);
      // Animated TV & Console against East wall
      addBox(g, 0.7, 0.7, 3.4, mBeam, 11.2, 0.35, 3.6);
      addBox(g, 0.16, 1.65, 2.8, stdMat(0x0f172a, 0.25, 0.5), 11.45, 1.75, 3.6);
      tvScreen = new T.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
      });
      addBox(g, 0.18, 1.4, 2.55, tvScreen, 11.35, 1.75, 3.6, false);

      // Fireplace (East wall North of TV)
      addBox(g, 1.2, 2.6, 2.4, stdMat(0x78716c, 0.9, 0.05, tex.brick), 11.3, 1.3, -0.4);
      addBox(g, 0.7, 0.9, 1.2, stdMat(0x18181b, 0.95, 0), 10.9, 0.55, -0.4, false);
      const fireMesh = new T.MeshStandardMaterial({
        color: 0xff6b00,
        emissive: 0xff4500,
        emissiveIntensity: 1.4,
      });
      addBox(g, 0.4, 0.45, 0.75, fireMesh, 10.95, 0.35, -0.4, false);
      fireLight = new T.PointLight(0xff7b24, 1.6, 11, 1.8);
      fireLight.position.set(9.8, 0.9, -0.4);
      g.add(fireLight);

      // Tall Bookcase
      addBox(g, 0.6, 3.1, 2.2, mBeam, 11.4, 1.55, 7.3);

      // 2) KITCHEN & DINING (North-East: x=+1..+11, z=-9..-2)
      const mCab = stdMat(0xf8fafc, 0.4, 0.12);
      const mCounter = stdMat(0x1e293b, 0.3, 0.35);
      addBox(g, 6.2, 0.95, 1.0, mCab, 5.2, 0.475, -9.2);
      addBox(g, 6.3, 0.08, 1.08, mCounter, 5.2, 0.98, -9.2);
      addBox(g, 5.8, 0.95, 0.6, mCab, 5.2, 3.1, -9.4); // upper cabinets
      // Fridge
      addBox(g, 1.25, 2.6, 1.15, stdMat(0xcbd5e1, 0.25, 0.8), 10.4, 1.3, -9.1);
      // Stove & Pot
      addBox(g, 1.2, 0.96, 1.05, stdMat(0x334155, 0.35, 0.7), 6.2, 0.48, -9.18);
      addCyl(g, 0.25, 0.22, 0.24, 10, stdMat(0x94a3b8, 0.2, 0.85), 6.2, 1.12, -9.18);
      // Dining Table & 4 Chairs
      addBox(g, 2.8, 0.1, 1.65, mBeam, 5.2, 0.88, -5.0);
      for (const lx of [-1.2, 1.2]) {
        for (const lz of [-0.65, 0.65]) {
          addBox(g, 0.12, 0.86, 0.12, mBeam, 5.2 + lx, 0.43, -5.0 + lz);
        }
      }
      for (const cx of [-1.9, 1.9]) {
        addBox(g, 0.55, 0.48, 0.55, mSofa, 5.2 + cx, 0.24, -5.0);
      }
      for (const cz of [-1.2, 1.2]) {
        addBox(g, 0.55, 0.48, 0.55, mSofa, 5.2, 0.24, -5.0 + cz);
      }

      // 3) BEDROOM (North-West: x=-11..-3, z=-9..+1.5)
      // Double Bed
      addBox(g, 3.0, 0.45, 2.4, mBeam, -9.4, 0.225, -5.8);
      addBox(g, 2.8, 0.32, 2.2, stdMat(0xf1f5f9, 0.85, 0.02), -9.4, 0.58, -5.8);
      addBox(g, 2.0, 0.28, 2.24, stdMat(0x2563eb, 0.85, 0.03), -8.9, 0.61, -5.8);
      addBox(g, 0.55, 0.18, 0.8, stdMat(0xffffff, 0.9, 0), -10.35, 0.8, -6.35);
      addBox(g, 0.55, 0.18, 0.8, stdMat(0xffffff, 0.9, 0), -10.35, 0.8, -5.25);
      // Bedside table + glowing lamp
      addBox(g, 0.7, 0.6, 0.7, mBeam, -10.6, 0.3, -8.0);
      addBox(g, 0.35, 0.42, 0.35, stdMat(0xfef08a, 0.3, 0, null, { emissive: 0xfacc15, emissiveIntensity: 0.9 }), -10.6, 0.92, -8.0, false);
      // Wardrobe & Gaming PC Desk
      addBox(g, 2.6, 2.9, 0.9, mBeam, -5.8, 1.45, -9.2);
      addBox(g, 2.2, 0.08, 0.95, mCounter, -6.4, 0.82, -0.8);
      addBox(g, 0.1, 0.72, 1.25, stdMat(0x0f172a, 0.2, 0.5), -6.4, 1.38, -0.8);
      addBox(g, 0.12, 0.6, 1.1, stdMat(0x60a5fa, 0.2, 0, null, { emissive: 0x3b82f6, emissiveIntensity: 0.9 }), -6.32, 1.38, -0.8, false);

      // 4) BATHROOM (South-West: x=-11..-3, z=+2.6..+9.4)
      addBox(g, 1.2, 0.75, 2.5, stdMat(0xffffff, 0.2, 0.1), -10.6, 0.375, 7.6); // bathtub
      addBox(g, 1.0, 0.85, 1.8, mCab, -10.8, 0.425, 4.3); // sink vanity
      addBox(g, 0.08, 1.2, 1.4, stdMat(0xbae6fd, 0.05, 0.95), -11.65, 1.65, 4.3, false); // mirror

      // Interactive zones inside Home
      interactables.push(
        { name: 'Yataqda dincəl (Enerji +45)', x: originX - 8.5, z: originZ - 5.8, r: 2.8, type: 'home_bed' },
        { name: 'Mətbəxdə yemək bişir (Aclıq +40)', x: originX + 5.8, z: originZ - 7.4, r: 2.8, type: 'home_kitchen' },
        { name: 'TV və Divan (Əhval +30)', x: originX + 6.0, z: originZ + 3.4, r: 2.8, type: 'home_tv' },
        { name: 'Kompüterdə oyun oyna (Əhval +25)', x: originX - 6.0, z: originZ - 1.2, r: 2.4, type: 'home_pc' }
      );
      colliders.push(
        { minX: originX - 2.75, maxX: originX - 2.25, minZ: originZ - 10, maxZ: originZ - 3.8 },
        { minX: originX - 2.75, maxX: originX - 2.25, minZ: originZ + 0.6, maxZ: originZ + 5.8 },
        { minX: originX - 11.8, maxX: originX - 5.3, minZ: originZ + 1.95, maxZ: originZ + 2.45 }
      );
    } else if (kind === 'shop') {
      // === SPACIOUS SUPERMARKET INTERIOR (20x16m) ===
      const mShelf = stdMat(0x475569, 0.6, 0.3);
      const colors = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7];
      for (const ax of [-4.5, 0, 4.5]) {
        addBox(g, 1.2, 2.2, 7.0, mShelf, ax, 1.1, -1.2);
        for (let i = 0; i < 6; i++) {
          const itemMat = stdMat(colors[(i + Math.abs(Math.round(ax))) % colors.length], 0.5, 0.1);
          addBox(g, 1.34, 0.36, 0.72, itemMat, ax, 1.0 + (i % 2) * 0.65, -3.6 + i * 1.1, false);
        }
        colliders.push({
          minX: originX + ax - 0.8,
          maxX: originX + ax + 0.8,
          minZ: originZ - 4.9,
          maxZ: originZ + 2.5,
        });
      }
      // Refrigerated coolers along back wall
      addBox(g, 14, 2.7, 1.1, stdMat(0x0284c7, 0.25, 0.4, null, { emissive: 0x0369a1, emissiveIntensity: 0.35 }), 0, 1.35, -7.2);
      // Checkout counter
      addBox(g, 4.4, 1.05, 1.1, stdMat(0x1e293b, 0.5, 0.2), -5.6, 0.525, 4.8);
      addBox(g, 0.7, 0.45, 0.6, stdMat(0x94a3b8, 0.3, 0.7), -5.6, 1.25, 4.8);
      const cashier = createCharacter({ shirt: 0x10b981, hair: 0x291d16 });
      cashier.group.position.set(-5.6, 0, 5.9);
      cashier.group.rotation.y = Math.PI;
      g.add(cashier.group);

      interactables.push(
        { name: 'Marketdən ərzaq al (-18 AZN, Aclıq +38)', x: originX, z: originZ + 3.4, r: 3.0, type: 'shop_buy' },
        { name: 'Kassir ilə danış', x: originX - 5.6, z: originZ + 3.8, r: 2.5, type: 'npc' }
      );
    } else if (kind === 'cafe') {
      // === SPACIOUS CAFE INTERIOR (20x16m) ===
      const mBar = stdMat(0x5c3d28, 0.6, 0.08, tex.woodPlanks);
      addBox(g, 7.6, 1.1, 1.3, mBar, 0, 0.55, -5.2);
      addBox(g, 1.5, 0.75, 0.9, stdMat(0xcbd5e1, 0.2, 0.85), -1.8, 1.48, -5.2); // espresso machine
      addBox(g, 2.2, 0.65, 0.9, stdMat(0xbae6fd, 0.15, 0.4, null, { emissive: 0xfef08a, emissiveIntensity: 0.25 }), 1.5, 1.42, -5.2); // pastry display

      const barista = createCharacter({ shirt: 0x78350f, cap: 0x1e293b });
      barista.group.position.set(0, 0, -6.4);
      g.add(barista.group);

      // Cozy cafe tables & warm pendant lights
      const tableCoords = [[-5.5, -0.5], [5.5, -0.5], [-5.5, 4.0], [5.5, 4.0]];
      for (const [tx, tz] of tableCoords) {
        addCyl(g, 0.85, 0.85, 0.08, 12, mBar, tx, 0.86, tz);
        addCyl(g, 0.09, 0.12, 0.84, 8, stdMat(0x1f2937, 0.4, 0.7), tx, 0.42, tz);
        addBox(g, 0.5, 0.48, 0.5, stdMat(0xb45309, 0.75, 0.05), tx - 1.2, 0.24, tz);
        addBox(g, 0.5, 0.48, 0.5, stdMat(0xb45309, 0.75, 0.05), tx + 1.2, 0.24, tz);
        // Pendant lamp shade
        addCyl(g, 0.15, 0.4, 0.35, 10, stdMat(0xfbbf24, 0.3, 0.4, null, { emissive: 0xf59e0b, emissiveIntensity: 0.7 }), tx, 3.2, tz, false);
      }

      interactables.push(
        { name: 'Qəhvə və kruassan al (-14 AZN, Əhval +30)', x: originX, z: originZ - 3.4, r: 3.0, type: 'cafe_buy' },
        { name: 'Barista ilə söhbət et', x: originX + 2.2, z: originZ - 3.6, r: 2.5, type: 'npc' }
      );
    } else if (kind === 'clothes') {
      // === SPACIOUS CLOTHING BOUTIQUE INTERIOR (20x16m) ===
      addBox(g, 9.0, 0.04, 6.0, stdMat(0xfdf2f8, 0.85, 0.05), 0, 0.02, -0.5, false); // fashion carpet
      const mChrome = stdMat(0xe2e8f0, 0.15, 0.92);
      const rackColors = [0x2563eb, 0x111827, 0xd97706, 0x10b981, 0xdc2626];

      // 3 Clothing Racks with hanging garments
      for (const [rx, rz] of [[-5.2, -2.5], [5.2, -2.5], [-5.2, 2.5]]) {
        addCyl(g, 0.05, 0.05, 1.7, 6, mChrome, rx - 1.4, 0.85, rz);
        addCyl(g, 0.05, 0.05, 1.7, 6, mChrome, rx + 1.4, 0.85, rz);
        addBox(g, 3.0, 0.08, 0.08, mChrome, rx, 1.7, rz);
        for (let i = 0; i < 5; i++) {
          addBox(g, 0.36, 0.85, 0.24, stdMat(rackColors[i], 0.75, 0.05), rx - 1.0 + i * 0.5, 1.25, rz, false);
        }
        colliders.push({ minX: originX + rx - 1.6, maxX: originX + rx + 1.6, minZ: originZ + rz - 0.5, maxZ: originZ + rz + 0.5 });
      }

      // Display Mannequins on pedestals
      for (const [mx, shirtCol] of [[-2.4, 0xf43f5e], [2.4, 0x3b82f6]]) {
        addCyl(g, 0.7, 0.75, 0.35, 12, stdMat(0xf8fafc, 0.4, 0.1), mx, 0.175, -5.8);
        const man = createCharacter({ shirt: shirtCol, pants: 0x0f172a, cap: 0xfacc15 });
        man.group.position.set(mx, 0.35, -5.8);
        g.add(man.group);
      }

      // Dressing Mirror (East wall)
      addBox(g, 0.12, 2.8, 3.6, stdMat(0xdbeafe, 0.05, 0.95), 9.65, 1.5, 1.5, false);
      addBox(g, 0.16, 3.0, 3.85, mBeam, 9.75, 1.5, 1.5, false);

      // Checkout counter & Fashion Stylist NPC
      addBox(g, 4.2, 1.05, 1.1, stdMat(0x1e293b, 0.4, 0.25), 5.2, 0.525, 4.6);
      const stylist = createCharacter({ shirt: 0xec4899, hair: 0x1e1b18 });
      stylist.group.position.set(5.2, 0, 5.8);
      stylist.group.rotation.y = Math.PI;
      g.add(stylist.group);

      interactables.push(
        { name: 'Geyim seç və dəyiş', x: originX - 5.2, z: originZ - 0.8, r: 3.2, type: 'clothes_rack' },
        { name: 'Güzgüdə geyim sına', x: originX + 7.8, z: originZ + 1.5, r: 3.0, type: 'clothes_rack' },
        { name: 'Moda məsləhətçisi ilə danış', x: originX + 5.2, z: originZ + 3.5, r: 2.6, type: 'npc' }
      );
    }

    return {
      group: g,
      originX,
      originZ,
      halfW: W / 2 - 0.8,
      halfD: D / 2 - 0.8,
      spawnPos: new T.Vector3(originX, 0, originZ + D / 2 - 2.6),
      interactables,
      colliders,
      fireLight,
      tvScreen,
    };
  }

  return {
    stdMat,
    addBox,
    addCyl,
    addContactShadow,
    createCharacter,
    applyOutfit,
    createCar,
    createAirplane,
    createBuilding,
    createDriveThruBuilding,
    createInteriorZone,
  };
}
