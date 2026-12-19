// Realistic procedural 3D model builders with shared geometry cache for high laptop FPS:
// Anatomical human characters, aerospace robots, sculpted contoured vehicles, aircraft, yachts, architectural buildings
export function createModelBuilders(T, tex, isSoftwareGl = false) {
  const matCache = new Map();
  const geoCache = new Map();

  function getGeo(key, factory) {
    if (geoCache.has(key)) return geoCache.get(key);
    const g = factory();
    geoCache.set(key, g);
    return g;
  }

  function autoNormalFor(map) {
    if (!map || !tex || isSoftwareGl) return null;
    if (map === tex.brick) return tex.brickNormal || null;
    if (map === tex.woodPlanks) return tex.woodNormal || null;
    if (map === tex.roof) return tex.roofNormal || null;
    if (map === tex.cobble) return tex.cobbleNormal || null;
    if (map === tex.bark) return tex.barkNormal || null;
    if (map === tex.asphalt) return tex.asphaltNormal || null;
    if (map === tex.plaster) return tex.plasterNormal || null;
    return null;
  }

  function stdMat(color, roughness = 0.72, metalness = 0.06, map = null, extra = {}) {
    const { unique: isUnique, ...matExtra } = extra;
    const normalMap = matExtra.normalMap !== undefined ? matExtra.normalMap : autoNormalFor(map);
    const key = `${color}|${roughness}|${metalness}|${map ? map.uuid : ''}|${normalMap ? normalMap.uuid : ''}|${matExtra.emissive || 0}|${matExtra.emissiveIntensity || 0}|${matExtra.transparent ? 1 : 0}|${matExtra.opacity ?? 1}`;
    if (!isUnique && matCache.has(key)) return matCache.get(key);
    const matOpts = {
      color,
      roughness,
      metalness,
      map: map || null,
      ...matExtra,
    };
    if (normalMap) {
      matOpts.normalMap = normalMap;
      if (!matOpts.normalScale) matOpts.normalScale = new T.Vector2(0.85, 0.85);
    }
    const m = new T.MeshStandardMaterial(matOpts);
    if (!isUnique) matCache.set(key, m);
    return m;
  }

  function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
    const k = `b|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
    const m = new T.Mesh(getGeo(k, () => new T.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && !isSoftwareGl;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addCyl(parent, rt, rb, h, seg, mat, x, y, z, shadow = true) {
    const k = `c|${rt.toFixed(3)}|${rb.toFixed(3)}|${h.toFixed(3)}|${seg}`;
    const m = new T.Mesh(getGeo(k, () => new T.CylinderGeometry(rt, rb, h, seg)), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && !isSoftwareGl;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addSphere(parent, r, ws, hs, mat, x, y, z, shadow = false) {
    const k = `s|${r.toFixed(3)}|${ws}|${hs}`;
    const m = new T.Mesh(getGeo(k, () => new T.SphereGeometry(r, ws, hs)), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && !isSoftwareGl;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addCapsule(parent, r, len, capSeg, radSeg, mat, x, y, z, shadow = true) {
    const k = `cap|${r.toFixed(3)}|${len.toFixed(3)}|${capSeg}|${radSeg}`;
    const m = new T.Mesh(getGeo(k, () => new T.CapsuleGeometry(r, len, capSeg, radSeg)), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && !isSoftwareGl;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function subdividePts(pts, maxStep = 0.42) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      out.push(a);
      const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.floor(dist / maxStep);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }

  function addExtrudedProfile(key, pts, width, bevel, mat, parent, x = 0, y = 0, z = 0, shadow = true, deformList = null) {
    const baseGeo = getGeo(`ext2|${key}|${width.toFixed(2)}|${bevel.toFixed(2)}|${deformList ? 'd' : 's'}`, () => {
      const pList = deformList ? subdividePts(pts, 0.36) : pts;
      const sh = new T.Shape();
      // Smooth rounded corner quadraticCurveTo interpolation — eliminates boxy/Cybertruck facets!
      const n = pList.length;
      const cornerPts = (i) => {
        const prev = pList[(i - 1 + n) % n];
        const curr = pList[i];
        const next = pList[(i + 1) % n];
        const dx1 = prev[0] - curr[0];
        const dy1 = prev[1] - curr[1];
        const dx2 = next[0] - curr[0];
        const dy2 = next[1] - curr[1];
        const l1 = Math.hypot(dx1, dy1) || 1;
        const l2 = Math.hypot(dx2, dy2) || 1;
        const rad = Math.min(0.24, l1 * 0.34, l2 * 0.34);
        return {
          inX: curr[0] + (dx1 / l1) * rad,
          inY: curr[1] + (dy1 / l1) * rad,
          cx: curr[0],
          cy: curr[1],
          outX: curr[0] + (dx2 / l2) * rad,
          outY: curr[1] + (dy2 / l2) * rad,
        };
      };
      const c0 = cornerPts(0);
      sh.moveTo(c0.inX, c0.inY);
      sh.quadraticCurveTo(c0.cx, c0.cy, c0.outX, c0.outY);
      for (let i = 1; i < n; i++) {
        const ci = cornerPts(i);
        sh.lineTo(ci.inX, ci.inY);
        sh.quadraticCurveTo(ci.cx, ci.cy, ci.outX, ci.outY);
      }
      sh.closePath();
      const g = new T.ExtrudeGeometry(sh, {
        depth: width,
        steps: deformList ? 10 : 4,
        bevelEnabled: bevel > 0,
        bevelThickness: Math.max(bevel, 0.06),
        bevelSize: Math.max(bevel, 0.055),
        bevelSegments: 4,
        curveSegments: 12,
      });
      g.translate(0, 0, -width / 2);
      g.rotateY(-Math.PI / 2); // x2d -> +Z front, y2d -> +Y up, depth -> X width
      g.computeVertexNormals();
      return g;
    });
    const geo = deformList ? baseGeo.clone() : baseGeo;
    if (deformList) {
      geo.userData.basePos = new Float32Array(geo.attributes.position.array);
    }
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && !isSoftwareGl;
    m.receiveShadow = true;
    parent.add(m);
    if (deformList) deformList.push(m);
    return m;
  }

  function makeGlowSprite(color, scaleX, scaleY, opacity = 0) {
    if (!tex.glowTex) return null;
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: tex.glowTex,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    );
    sp.scale.set(scaleX, scaleY, 1);
    return sp;
  }

  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(10,16,22,0.52)');
    g.addColorStop(0.6, 'rgba(10,16,22,0.2)');
    g.addColorStop(1, 'rgba(10,16,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();

  const shadowPlaneGeo = new T.PlaneGeometry(1, 1);
  const shadowPlaneMat = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  function addContactShadow(parent, sx, sz, y = 0.025) {
    const m = new T.Mesh(shadowPlaneGeo, shadowPlaneMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(sx, sz, 1);
    m.position.y = y;
    parent.add(m);
    return m;
  }

  // 1. Realistic Anatomical Human Character (Zero blocky Minecraft shapes!)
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
    const mShirt = stdMat(shirt, 0.82, 0.03, null, { unique: true });
    const mCollar = stdMat(0xf1f5f9, 0.75, 0.04);
    const mPants = stdMat(pants, 0.86, 0.03, null, { unique: true });
    const mSkin = stdMat(skin, 0.62, 0.02);
    const mHair = stdMat(hair, 0.86, 0.04, null, { unique: true });
    const mShoe = stdMat(0x1f242c, 0.55, 0.14);
    const mSole = stdMat(0xf1f5f9, 0.7, 0.04);
    const mEye = stdMat(0x14202e, 0.18, 0.12);
    const mEyeWhite = stdMat(0xffffff, 0.35, 0.05);
    const mLip = stdMat(0xc46870, 0.55, 0.04);

    addContactShadow(g, 0.92, 0.92, 0.02);

    const bodyGroup = new T.Group();
    g.add(bodyGroup);

    // Sculpted anatomical torso (natural athletic V-taper + fitted jacket lapel + waist)
    const torso = new T.Group();
    torso.position.set(0, 1.12, 0);
    bodyGroup.add(torso);

    const chest = addCyl(torso, 0.215, 0.16, 0.56, 16, mShirt, 0, 0.04, 0, true);
    chest.scale.set(1.16, 1.0, 0.72);
    const chestRound = addSphere(torso, 0.19, 14, 10, mShirt, 0, 0.18, 0.015, false);
    chestRound.scale.set(1.22, 0.62, 0.72);
    const shoulders = addCapsule(torso, 0.112, 0.3, 8, 12, mShirt, 0, 0.25, 0, false);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.scale.set(1.0, 1.0, 0.78);
    // Subtle front jacket seam / inner shirt neckline
    addCapsule(torso, 0.055, 0.16, 5, 8, mCollar, 0, 0.21, 0.105, false).scale.set(0.9, 1.0, 0.5);
    addBox(torso, 0.022, 0.44, 0.03, stdMat(0x1e293b, 0.5, 0.25), 0, -0.02, 0.135, false);

    addCyl(torso, 0.172, 0.184, 0.14, 14, mPants, 0, -0.28, 0, false).scale.set(1.12, 1.0, 0.76);
    addCyl(torso, 0.176, 0.176, 0.045, 14, stdMat(0x1f2937, 0.4, 0.45), 0, -0.23, 0, false).scale.set(1.14, 1.0, 0.78);
    addBox(torso, 0.055, 0.042, 0.024, stdMat(0xe2e8f0, 0.25, 0.8), 0, -0.23, 0.14, false);
    addCyl(torso, 0.095, 0.125, 0.065, 12, mCollar, 0, 0.31, 0.01, false);

    if (backpack) {
      const pack = addCapsule(bodyGroup, 0.13, 0.24, 6, 10, stdMat(0xd97706, 0.72, 0.05), 0, 1.16, -0.17, false);
      pack.scale.set(1.25, 1.0, 0.7);
    }

    // Neck & Realistic Oval Sculpted Head with Cheekbones
    addCyl(bodyGroup, 0.064, 0.076, 0.17, 12, mSkin, 0, 1.5, 0, false);
    const head = new T.Group();
    head.position.set(0, 1.72, 0);
    bodyGroup.add(head);

    const cranium = addSphere(head, 0.162, 18, 16, mSkin, 0, 0.025, 0, true);
    cranium.scale.set(0.9, 1.15, 0.96);
    const jaw = addSphere(head, 0.114, 14, 12, mSkin, 0, -0.072, 0.025, false);
    jaw.scale.set(0.88, 0.82, 0.92);
    // Subtle nose bridge & contoured ears
    const nose = addCapsule(head, 0.019, 0.042, 5, 8, mSkin, 0, -0.008, 0.162, false);
    nose.rotation.x = 0.28;
    addSphere(head, 0.028, 8, 8, mSkin, -0.148, 0.0, -0.01, false).scale.set(0.48, 1.12, 0.82);
    addSphere(head, 0.028, 8, 8, mSkin, 0.148, 0.0, -0.01, false).scale.set(0.48, 1.12, 0.82);

    // Expressive rounded eyes, eyebrows & lips
    for (const ex of [-0.062, 0.062]) {
      const scl = addSphere(head, 0.027, 10, 8, mEyeWhite, ex, 0.028, 0.145, false);
      scl.scale.set(1.15, 0.82, 0.6);
      const pupil = addSphere(head, 0.016, 8, 8, mEye, ex, 0.028, 0.158, false);
      pupil.scale.set(1.0, 1.0, 0.65);
      const brow = addCapsule(head, 0.008, 0.042, 4, 6, mHair, ex, 0.068, 0.148, false);
      brow.rotation.z = Math.PI / 2 + (ex < 0 ? 0.08 : -0.08);
    }
    const lips = addCapsule(head, 0.013, 0.036, 4, 6, mLip, 0, -0.078, 0.145, false);
    lips.rotation.z = Math.PI / 2;

    // Realistic Layered Male Hairstyle
    const maleHairGroup = new T.Group();
    const mCapHair = addSphere(maleHairGroup, 0.172, 14, 12, mHair, 0, 0.055, -0.015, false);
    mCapHair.scale.set(0.95, 1.02, 1.02);
    const mFront = addCapsule(maleHairGroup, 0.065, 0.16, 6, 8, mHair, 0, 0.145, 0.065, false);
    mFront.rotation.z = Math.PI / 2;
    mFront.rotation.y = 0.14;
    addSphere(maleHairGroup, 0.135, 12, 10, mHair, 0, -0.01, -0.065, false).scale.set(0.96, 1.0, 0.9);
    head.add(maleHairGroup);

    // Realistic Layered Female Hairstyle + Flowing Ponytail / Side Waves
    const femaleHairGroup = new T.Group();
    const fTop = addSphere(femaleHairGroup, 0.176, 14, 12, mHair, 0, 0.055, -0.018, false);
    fTop.scale.set(0.97, 1.04, 1.04);
    const fBack = addCapsule(femaleHairGroup, 0.125, 0.24, 6, 10, mHair, 0, -0.08, -0.105, false);
    fBack.rotation.x = 0.16;
    fBack.scale.set(1.18, 1.0, 0.72);
    for (const sx of [-0.145, 0.145]) {
      const wave = addCapsule(femaleHairGroup, 0.042, 0.2, 5, 8, mHair, sx, -0.04, 0.015, false);
      wave.rotation.z = sx < 0 ? 0.12 : -0.12;
    }
    const pony = addCapsule(femaleHairGroup, 0.052, 0.18, 6, 8, mHair, 0, 0.0, -0.21, false);
    pony.rotation.x = 0.45;
    head.add(femaleHairGroup);

    const mCap = stdMat(cap || 0xef4444, 0.65, 0.08, null, { unique: true });
    const capGroup = new T.Group();
    const capDome = addSphere(capGroup, 0.178, 14, 10, mCap, 0, 0.075, 0, false);
    capDome.scale.set(0.96, 0.82, 1.04);
    const brim = addCyl(capGroup, 0.14, 0.15, 0.025, 12, mCap, 0, 0.105, 0.14, false);
    brim.scale.set(1.0, 1.0, 0.75);
    brim.rotation.x = 0.12;
    capGroup.visible = !!cap;
    head.add(capGroup);

    // Articulated Rounded Arms + Hands
    const al = new T.Group();
    al.position.set(-0.275, 1.38, 0);
    bodyGroup.add(al);
    addSphere(al, 0.076, 10, 8, mShirt, 0, 0, 0, false);
    addCapsule(al, 0.064, 0.16, 5, 8, mShirt, 0, -0.11, 0, false);
    addCapsule(al, 0.052, 0.24, 5, 8, mSkin, 0, -0.34, 0, false);
    addSphere(al, 0.048, 8, 8, mSkin, 0, -0.5, 0.01, false).scale.set(0.85, 1.15, 0.75);

    const ar = new T.Group();
    ar.position.set(0.275, 1.38, 0);
    bodyGroup.add(ar);
    addSphere(ar, 0.076, 10, 8, mShirt, 0, 0, 0, false);
    addCapsule(ar, 0.064, 0.16, 5, 8, mShirt, 0, -0.11, 0, false);
    addCapsule(ar, 0.052, 0.24, 5, 8, mSkin, 0, -0.34, 0, false);
    addSphere(ar, 0.048, 8, 8, mSkin, 0, -0.5, 0.01, false).scale.set(0.85, 1.15, 0.75);
    const weaponMount = new T.Group();
    weaponMount.position.set(0, -0.5, 0.06);
    ar.add(weaponMount);

    // Articulated Tapered Legs + Sculpted Sneakers
    function buildLeg(lx) {
      const leg = new T.Group();
      leg.position.set(lx, 0.79, 0);
      bodyGroup.add(leg);
      addCapsule(leg, 0.095, 0.24, 5, 10, mPants, 0, -0.18, 0, true);
      addCapsule(leg, 0.075, 0.24, 5, 10, mPants, 0, -0.46, 0, false);
      const shoeUpper = addCapsule(leg, 0.072, 0.13, 6, 10, mShoe, 0, -0.69, 0.04, false);
      shoeUpper.rotation.x = Math.PI / 2;
      shoeUpper.scale.set(1.0, 1.0, 0.72);
      const sole = addCapsule(leg, 0.076, 0.135, 5, 8, mSole, 0, -0.735, 0.04, false);
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.0, 1.0, 0.35);
      return leg;
    }
    const ll = buildLeg(-0.115);
    const lr = buildLeg(0.115);

    // Parachute Canopy (smooth curved wing dome)
    const parachuteGroup = new T.Group();
    parachuteGroup.position.set(0, 3.2, 0);
    const wing = new T.Mesh(
      getGeo('chute_wing', () => {
        const geo = new T.CylinderGeometry(1.75, 1.85, 3.6, 12, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
        geo.rotateZ(Math.PI / 2);
        return geo;
      }),
      stdMat(0xef4444, 0.72, 0.05, null, { side: T.DoubleSide })
    );
    wing.position.set(0, 0.25, 0);
    parachuteGroup.add(wing);
    const cordMat = stdMat(0xcbd5e1, 0.5, 0.3);
    addCyl(parachuteGroup, 0.018, 0.018, 2.0, 5, cordMat, -1.3, -0.8, 0, false).rotation.z = -0.35;
    addCyl(parachuteGroup, 0.018, 0.018, 2.0, 5, cordMat, 1.3, -0.8, 0, false).rotation.z = 0.35;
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
      weaponMount,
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
    char.torso.scale.set(isFem ? 0.88 : 1.02, 1.0, isFem ? 0.9 : 1.0);
    char.al.position.x = isFem ? -0.245 : -0.285;
    char.ar.position.x = isFem ? 0.245 : 0.285;
    if (isFem) char.capGroup.visible = false;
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

  // 1B. Sleek Modern Humanoid Service Robot
  function createRobot({
    color = 0x64748b,
    accent = 0x38bdf8,
    role = 'civic',
  } = {}) {
    const g = new T.Group();
    const mHull = stdMat(color, 0.28, 0.72);
    const mDark = stdMat(0x1e293b, 0.45, 0.6);
    const mGlow = new T.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    });
    const mChrome = stdMat(0xe2e8f0, 0.16, 0.92);

    addContactShadow(g, 1.0, 1.0, 0.02);

    // Sculpted Tapered Chest & Reactor Core
    addCyl(g, 0.25, 0.19, 0.62, 14, mHull, 0, 1.12, 0, true).scale.set(1.22, 1.0, 0.76);
    addSphere(g, 0.11, 10, 10, mGlow, 0, 1.2, 0.14, false).scale.set(1.0, 1.0, 0.45);
    addCapsule(g, 0.12, 0.36, 6, 10, mDark, 0, 1.38, 0, false).rotation.z = Math.PI / 2;

    // Neck & Curved Visor Helmet
    addCyl(g, 0.08, 0.1, 0.16, 10, mChrome, 0, 1.54, 0, false);
    const head = new T.Group();
    head.position.set(0, 1.76, 0);
    g.add(head);
    addSphere(head, 0.21, 14, 12, mHull, 0, 0, 0, true).scale.set(0.95, 1.0, 1.04);
    const visor = addCapsule(head, 0.07, 0.18, 6, 10, mDark, 0, 0.02, 0.15, false);
    visor.rotation.z = Math.PI / 2;
    addSphere(head, 0.032, 8, 8, mGlow, -0.07, 0.02, 0.205, false);
    addSphere(head, 0.032, 8, 8, mGlow, 0.07, 0.02, 0.205, false);
    addCyl(head, 0.015, 0.02, 0.22, 6, mChrome, 0.15, 0.22, -0.02, false);
    addSphere(head, 0.04, 8, 8, mGlow, 0.15, 0.35, -0.02, false);

    // Articulated Servo Arms
    const al = new T.Group();
    al.position.set(-0.34, 1.36, 0);
    g.add(al);
    addSphere(al, 0.085, 10, 8, mChrome, 0, 0, 0, false);
    addCapsule(al, 0.06, 0.44, 5, 8, mHull, 0, -0.26, 0, false);
    addSphere(al, 0.06, 8, 8, mDark, 0, -0.52, 0, false);

    const ar = new T.Group();
    ar.position.set(0.34, 1.36, 0);
    g.add(ar);
    addSphere(ar, 0.085, 10, 8, mChrome, 0, 0, 0, false);
    addCapsule(ar, 0.06, 0.44, 5, 8, mHull, 0, -0.26, 0, false);
    addSphere(ar, 0.06, 8, 8, mDark, 0, -0.52, 0, false);

    if (role === 'mech') {
      addCyl(ar, 0.03, 0.03, 0.42, 8, mChrome, 0, -0.54, 0.2, false).rotation.x = Math.PI / 2;
      addBox(ar, 0.18, 0.07, 0.1, mGlow, 0, -0.54, 0.42, false);
    } else if (role === 'fuel') {
      addBox(ar, 0.09, 0.16, 0.3, stdMat(0x22c55e, 0.4, 0.4), 0, -0.54, 0.16, false);
      addCyl(ar, 0.025, 0.025, 0.24, 6, mChrome, 0, -0.5, 0.36, false).rotation.x = Math.PI / 2;
    }

    const ll = new T.Group();
    ll.position.set(-0.13, 0.78, 0);
    g.add(ll);
    addCapsule(ll, 0.082, 0.46, 5, 10, mHull, 0, -0.28, 0, true);
    addCapsule(ll, 0.085, 0.15, 5, 8, mDark, 0, -0.68, 0.04, false).rotation.x = Math.PI / 2;

    const lr = new T.Group();
    lr.position.set(0.13, 0.78, 0);
    g.add(lr);
    addCapsule(lr, 0.082, 0.46, 5, 10, mHull, 0, -0.28, 0, true);
    addCapsule(lr, 0.085, 0.15, 5, 8, mDark, 0, -0.68, 0.04, false).rotation.x = Math.PI / 2;

    return { group: g, head, al, ar, ll, lr, isRobot: true };
  }

  // Shared Alloy Wheel & Tire Builder (realistic radial tire + multi-spoke alloy rim)
  function createWheel(wheelR, wheelW, tireMat, rimMat, carbonMat) {
    const spinGroup = new T.Group();
    const tKey = `tire|${wheelR.toFixed(2)}|${wheelW.toFixed(2)}`;
    const tireGeo = getGeo(tKey, () => {
      const g = new T.CylinderGeometry(wheelR, wheelR, wheelW, 18);
      g.rotateZ(Math.PI / 2);
      return g;
    });
    const tire = new T.Mesh(tireGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    spinGroup.add(tire);

    const rKey = `rim|${wheelR.toFixed(2)}|${wheelW.toFixed(2)}`;
    const rimGeo = getGeo(rKey, () => {
      const g = new T.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, wheelW + 0.018, 16);
      g.rotateZ(Math.PI / 2);
      return g;
    });
    const rim = new T.Mesh(rimGeo, rimMat);
    spinGroup.add(rim);

    // Dual-spoke realistic alloy wheel crossbars + center hub cap
    for (let a = 0; a < 3; a++) {
      const spoke = addBox(spinGroup, wheelW + 0.032, wheelR * 1.12, wheelR * 0.14, carbonMat, 0, 0, 0, false);
      spoke.rotation.x = (a * Math.PI) / 3;
    }
    const hub = addCyl(spinGroup, wheelR * 0.18, wheelR * 0.18, wheelW + 0.045, 10, rimMat, 0, 0, 0, false);
    hub.rotation.z = Math.PI / 2;
    return spinGroup;
  }

  // 2. Contoured Automotive Cars (Clearcoat Paint + Deformable Chassis + GTA Light Halos)
  function createCar({
    color = 0xef4444,
    variant = 'sedan',
    name = 'Urban Cruiser',
    maxSpeed = 23,
    deformable = true,
  } = {}) {
    const g = new T.Group();
    const chassisGroup = new T.Group();
    g.add(chassisGroup);
    const deformTargets = [];
    const dList = deformable ? deformTargets : null;

    const isF1 = variant === 'f1';
    const isKart = variant === 'kart';
    const isBus = variant === 'bus';
    const isMcLaren = variant === 'mclaren' || variant === 'hyper';
    const isKoenig = variant === 'koenigsegg' || variant === 'cyber';
    const isLambo = variant === 'lamborghini';
    const isFuelTruck = variant === 'truck_fuel';
    const isLogTruck = variant === 'truck_log';
    const isHeavySemi = isFuelTruck || isLogTruck;
    const isMonster = variant === 'monster';
    const isG6x6 = variant === 'g6x6';
    const isJeep = variant === 'jeep';
    const isSUV = variant === 'suv' || variant === 'raptor';
    const isTaxi = variant === 'taxi';
    const isPolice = variant === 'police';
    const isNolt = variant === 'nolt';

    const baseRoughness = isMonster || isJeep || isLogTruck ? 0.36 : 0.14;
    const paint = (!isSoftwareGl && T.MeshPhysicalMaterial)
      ? new T.MeshPhysicalMaterial({
          color,
          roughness: baseRoughness,
          metalness: isMcLaren || isKoenig || isLambo || isF1 ? 0.76 : 0.52,
          clearcoat: isMonster || isLogTruck ? 0.35 : 0.98,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.38,
        })
      : new T.MeshStandardMaterial({
          color,
          roughness: isMonster || isJeep ? 0.38 : 0.16,
          metalness: isMcLaren || isKoenig || isF1 ? 0.68 : 0.48,
        });

    const carbon = stdMat(0x14181f, 0.46, 0.42);
    const chrome = stdMat(0xe2e8f0, 0.14, 0.94);
    const glass = new T.MeshStandardMaterial({
      color: 0x0d1b2a,
      roughness: 0.06,
      metalness: 0.9,
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 1.4,
    });
    const tireMat = stdMat(0x14171a, 0.92, 0.04);
    const rimMat = stdMat(isMcLaren || isKoenig || isF1 || isKart ? 0xfacc15 : isG6x6 ? 0x1e293b : 0xdbe2ea, 0.18, 0.92);

    const hlColor = isKoenig ? 0xa5f3fc : 0xfff8dc;
    const hlEmissive = isKoenig ? 0x06b6d4 : 0xffefc0;
    const headlightMat = new T.MeshStandardMaterial({
      color: hlColor,
      emissive: hlEmissive,
      emissiveIntensity: 0.65,
      roughness: 0.1,
    });
    const headlightMatL = headlightMat;
    const headlightMatR = headlightMat.clone();

    const taillightMat = new T.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.65,
      roughness: 0.18,
    });
    const hazardMat = new T.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
      roughness: 0.2,
    });

    const is6x6 = isG6x6 || isHeavySemi;
    const bodyW = isKart ? 1.24 : isBus ? 2.52 : isHeavySemi ? 2.62 : isMonster ? 2.78 : isG6x6 ? 2.28 : isLambo ? 2.18 : isF1 ? 1.52 : isSUV ? 2.18 : isJeep ? 2.04 : 2.02;
    const bodyL = isKart ? 2.25 : isBus ? 8.2 : isHeavySemi ? 8.8 : isG6x6 ? 5.6 : isMonster ? 5.5 : isLambo ? 4.72 : isF1 ? 4.85 : isKoenig ? 4.68 : isMcLaren ? 4.56 : 4.38;
    const rideY = isKart ? 0.26 : isBus ? 1.48 : isHeavySemi ? 1.32 : isMonster ? 1.72 : isG6x6 ? 0.78 : isJeep ? 0.72 : isSUV ? 0.66 : isF1 ? 0.34 : isLambo ? 0.42 : 0.48;

    addContactShadow(g, bodyW + 1.2, bodyL + 1.1, 0.025);

    if (isKart) {
      addExtrudedProfile('kart_body', [
        [-1.02, 0.18], [-0.95, 0.44], [-0.45, 0.46], [0.22, 0.38], [0.98, 0.32], [1.1, 0.22], [1.05, 0.15], [-1.02, 0.15],
      ], 0.92, 0.04, paint, chassisGroup, 0, 0, 0, true, dList);
      addBox(chassisGroup, 1.28, 0.2, 0.84, paint, 0, 0.26, -0.05);
      addCyl(chassisGroup, 0.06, 0.06, 1.32, 8, carbon, 0, 0.24, 1.06, false).rotation.z = Math.PI / 2;
      addBox(chassisGroup, 0.46, 0.48, 0.14, carbon, 0, 0.56, -0.44);
      addCyl(chassisGroup, 0.035, 0.035, 0.46, 8, chrome, 0, 0.52, 0.28, false).rotation.x = -0.5;
      addCyl(chassisGroup, 0.14, 0.14, 0.05, 12, carbon, 0, 0.7, 0.14, false).rotation.x = -0.5;
    } else if (isBus) {
      addExtrudedProfile('bus_hull', [
        [-4.05, 0.42], [-4.05, 2.52], [-3.7, 2.74], [3.65, 2.74], [4.08, 2.38], [4.15, 0.58], [3.95, 0.42],
      ], bodyW - 0.1, 0.08, paint, chassisGroup, 0, 0, 0, true, dList);
      addBox(chassisGroup, bodyW + 0.06, 0.24, bodyL + 0.06, chrome, 0, 0.52, 0, false);
      addBox(chassisGroup, bodyW + 0.04, 0.92, bodyL - 1.15, glass, 0, 1.85, -0.1, false);
      addBox(chassisGroup, bodyW - 0.2, 1.05, 0.14, glass, 0, 1.82, bodyL / 2 + 0.02, false);
      addBox(chassisGroup, 1.4, 0.28, 0.16, stdMat(0xf59e0b, 0.3, 0.2, null, { emissive: 0xf59e0b, emissiveIntensity: 0.75 }), 0, 2.48, bodyL / 2 + 0.04, false);
      addCapsule(chassisGroup, 0.14, 1.4, 6, 8, stdMat(0xf8fafc, 0.5, 0.2), 0, 2.86, 1.2, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.14, 1.4, 6, 8, stdMat(0xf8fafc, 0.5, 0.2), 0, 2.86, -1.5, false).rotation.x = Math.PI / 2;
    } else if (isF1) {
      addExtrudedProfile('f1_mono', [
        [-2.2, 0.24], [-2.15, 0.64], [-0.85, 0.7], [0.55, 0.54], [2.42, 0.28], [2.45, 0.18], [-2.15, 0.18],
      ], 0.76, 0.05, paint, chassisGroup, 0, 0, 0, true, dList);
      addCapsule(chassisGroup, 0.22, 1.45, 6, 10, paint, -0.52, 0.42, -0.15, true).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.22, 1.45, 6, 10, paint, 0.52, 0.42, -0.15, true).rotation.x = Math.PI / 2;
      addBox(chassisGroup, 2.34, 0.08, 0.54, carbon, 0, 0.2, 2.75, false);
      addBox(chassisGroup, 2.38, 0.08, 0.18, paint, 0, 0.26, 2.95, false);
      const halo = new T.Mesh(getGeo('f1_halo', () => new T.TorusGeometry(0.32, 0.045, 8, 14, Math.PI)), carbon);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 0.74, 0.22);
      chassisGroup.add(halo);
      addBox(chassisGroup, 0.07, 0.65, 0.3, carbon, -0.52, 0.76, -2.28, false);
      addBox(chassisGroup, 0.07, 0.65, 0.3, carbon, 0.52, 0.76, -2.28, false);
      addBox(chassisGroup, 1.66, 0.09, 0.44, paint, 0, 1.1, -2.32, false);
      addBox(chassisGroup, 2.22, 0.06, 0.16, carbon, 0, 0.36, 1.65, false);
      addBox(chassisGroup, 2.22, 0.06, 0.2, carbon, 0, 0.36, -1.62, false);
    } else if (isMcLaren || isKoenig) {
      const profKey = isKoenig ? 'koenig_body_v2' : 'mclaren_body_v2';
      addExtrudedProfile(profKey, [
        [-2.28, 0.26], [-2.22, 0.62], [-1.96, 0.84], [-1.32, 0.92], [-0.72, 1.17],
        [-0.12, 1.2], [0.42, 1.11], [1.06, 0.78], [1.72, 0.64], [2.24, 0.48],
        [2.34, 0.28], [2.18, 0.2], [-2.18, 0.2],
      ], bodyW - 0.16, 0.12, paint, chassisGroup, 0, 0, 0, true, dList);
      addExtrudedProfile('super_glass_v2', [
        [-1.12, 0.86], [-0.62, 1.2], [-0.08, 1.22], [0.38, 1.13], [1.02, 0.77], [-1.05, 0.76],
      ], bodyW - 0.34, 0.07, glass, chassisGroup, 0, 0, 0, false, dList);
      // Aerodynamic curved front fender haunches
      addCapsule(chassisGroup, 0.24, 1.15, 6, 10, paint, -bodyW * 0.4, 0.56, 1.28, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.24, 1.15, 6, 10, paint, bodyW * 0.4, 0.56, 1.28, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.26, 1.25, 6, 10, paint, -bodyW * 0.42, 0.62, -1.25, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.26, 1.25, 6, 10, paint, bodyW * 0.42, 0.62, -1.25, false).rotation.x = Math.PI / 2;
      addBox(chassisGroup, bodyW + 0.16, 0.06, 0.36, carbon, 0, 0.2, bodyL / 2 + 0.12, false);
      addBox(chassisGroup, bodyW + 0.08, 0.14, 0.24, carbon, 0, 0.26, -bodyL / 2 - 0.04, false);
      if (isKoenig) {
        addBox(chassisGroup, 0.1, 0.46, 0.18, carbon, -0.44, 0.96, -bodyL / 2 + 0.34, false);
        addBox(chassisGroup, 0.1, 0.46, 0.18, carbon, 0.44, 0.96, -bodyL / 2 + 0.34, false);
        addBox(chassisGroup, bodyW + 0.18, 0.07, 0.4, carbon, 0, 1.22, -bodyL / 2 + 0.3, false);
      } else {
        addBox(chassisGroup, 0.07, 0.22, 0.16, carbon, -0.66, 0.9, -bodyL / 2 + 0.26, false);
        addBox(chassisGroup, 0.07, 0.22, 0.16, carbon, 0.66, 0.9, -bodyL / 2 + 0.26, false);
        addBox(chassisGroup, bodyW + 0.06, 0.05, 0.3, carbon, 0, 1.03, -bodyL / 2 + 0.24, false);
      }
    } else if (isG6x6) {
      addExtrudedProfile('g6x6_body_v2', [
        [-2.75, 0.5], [-2.72, 1.34], [-0.88, 1.38], [-0.56, 1.98], [0.68, 2.0],
        [1.12, 1.38], [2.42, 1.24], [2.72, 0.96], [2.74, 0.56], [2.58, 0.44], [-2.66, 0.44],
      ], bodyW - 0.18, 0.1, paint, chassisGroup, 0, 0, 0, true, dList);
      addBox(chassisGroup, bodyW - 0.06, 0.52, 1.66, glass, 0, 1.64, 0.18, false);
      addCyl(chassisGroup, 0.44, 0.44, 0.3, 14, tireMat, 0, 1.42, -1.75, false).rotation.z = Math.PI / 2;
      addBox(chassisGroup, bodyW * 0.78, 0.28, 0.16, chrome, 0, 0.74, bodyL / 2 + 0.16, false);
      addBox(chassisGroup, 1.65, 0.1, 0.18, carbon, 0, 2.08, 0.85, false);
      addBox(chassisGroup, 1.5, 0.07, 0.1, headlightMatL, 0, 2.08, 0.92, false);
      for (const wz of [1.85, -0.55, -2.05]) {
        addCapsule(chassisGroup, 0.16, 0.85, 5, 8, carbon, -bodyW * 0.52, 0.86, wz, false).rotation.x = Math.PI / 2;
        addCapsule(chassisGroup, 0.16, 0.85, 5, 8, carbon, bodyW * 0.52, 0.86, wz, false).rotation.x = Math.PI / 2;
      }
    } else if (isLambo) {
      // Sharp wedge Lamborghini hypercar with dramatic nose, side vents & rear wing!
      addExtrudedProfile('lambo_wedge_v1', [
        [-2.34, 0.24], [-2.28, 0.64], [-1.72, 0.86], [-0.95, 1.09], [-0.15, 1.12],
        [0.45, 1.05], [1.22, 0.66], [2.18, 0.42], [2.36, 0.25], [2.22, 0.18], [-2.24, 0.18],
      ], bodyW - 0.14, 0.08, paint, chassisGroup, 0, 0, 0, true, dList);
      addExtrudedProfile('lambo_glass_v1', [
        [-1.08, 0.82], [-0.68, 1.13], [-0.08, 1.14], [0.42, 1.06], [1.14, 0.68], [-0.95, 0.74],
      ], bodyW - 0.32, 0.05, glass, chassisGroup, 0, 0, 0, false, dList);
      // Angular side intakes & front splitter
      addBox(chassisGroup, bodyW + 0.18, 0.07, 0.42, carbon, 0, 0.19, bodyL / 2 + 0.12, false);
      addBox(chassisGroup, 0.28, 0.36, 0.92, carbon, -bodyW * 0.48, 0.56, -0.45, false);
      addBox(chassisGroup, 0.28, 0.36, 0.92, carbon, bodyW * 0.48, 0.56, -0.45, false);
      // Twin-pillar supercar wing
      addBox(chassisGroup, 0.09, 0.42, 0.2, carbon, -0.58, 0.92, -bodyL / 2 + 0.28, false);
      addBox(chassisGroup, 0.09, 0.42, 0.2, carbon, 0.58, 0.92, -bodyL / 2 + 0.28, false);
      addBox(chassisGroup, bodyW + 0.14, 0.08, 0.38, carbon, 0, 1.14, -bodyL / 2 + 0.25, false);
      // Signature Y-style glowing DRL strips
      const lamboDrl = stdMat(0xfef08a, 0.2, 0.1, null, { emissive: 0xfacc15, emissiveIntensity: 1.4 });
      addBox(chassisGroup, 0.46, 0.05, 0.1, lamboDrl, -bodyW * 0.32, 0.46, bodyL / 2 - 0.02, false);
      addBox(chassisGroup, 0.46, 0.05, 0.1, lamboDrl, bodyW * 0.32, 0.46, bodyL / 2 - 0.02, false);
    } else if (isFuelTruck) {
      // Heavy 6-wheel Logistics Fuel Tanker Truck (Explodes 5s after severe wreck/tip!)
      addBox(chassisGroup, bodyW - 0.15, 2.35, 2.55, paint, 0, 1.9, 2.75, true);
      addBox(chassisGroup, bodyW - 0.22, 0.95, 0.16, glass, 0, 2.32, 4.02, false);
      addBox(chassisGroup, bodyW * 0.96, 0.42, 0.38, chrome, 0, 0.78, 4.18, false);
      addBox(chassisGroup, 1.95, 0.38, 8.2, carbon, 0, 0.85, -0.1, false);
      const tankMat = stdMat(0xe2e8f0, 0.22, 0.86);
      const tank = addCyl(chassisGroup, 1.08, 1.08, 5.5, 16, tankMat, 0, 2.08, -1.45, true);
      tank.rotation.x = Math.PI / 2;
      if (dList) dList.push(tank);
      const hazRed = stdMat(0xdc2626, 0.35, 0.2, null, { emissive: 0x991b1b, emissiveIntensity: 0.4 });
      const hazYel = stdMat(0xf59e0b, 0.35, 0.2, null, { emissive: 0xd97706, emissiveIntensity: 0.45 });
      for (const bz of [-3.2, -1.45, 0.3]) {
        addCyl(chassisGroup, 1.11, 1.11, 0.28, 16, hazRed, 0, 2.08, bz, false).rotation.x = Math.PI / 2;
      }
      addCyl(chassisGroup, 1.11, 1.11, 0.34, 16, hazYel, 0, 2.08, -1.45, false).rotation.x = Math.PI / 2;
    } else if (isLogTruck) {
      // Heavy 6-wheel Forestry Log Hauler Truck (Spills long logs across road on crash!)
      addBox(chassisGroup, bodyW - 0.15, 2.35, 2.55, paint, 0, 1.9, 2.75, true);
      addBox(chassisGroup, bodyW - 0.22, 0.95, 0.16, glass, 0, 2.32, 4.02, false);
      addBox(chassisGroup, bodyW * 0.96, 0.42, 0.38, chrome, 0, 0.78, 4.18, false);
      addBox(chassisGroup, 2.28, 0.36, 8.2, carbon, 0, 0.86, -0.1, false);
      const barkMat = stdMat(0x6d4528, 0.9, 0.04);
      for (const sz of [-3.8, -1.4, 0.8]) {
        addBox(chassisGroup, 0.14, 1.65, 0.14, chrome, -1.16, 1.72, sz, false);
        addBox(chassisGroup, 0.14, 1.65, 0.14, chrome, 1.16, 1.72, sz, false);
      }
      // 6 stacked wooden logs carried on flatbed
      const logOffsets = [[-0.65, 1.38], [0, 1.38], [0.65, 1.38], [-0.34, 1.96], [0.34, 1.96], [0, 2.48]];
      for (const [lx, ly] of logOffsets) {
        const lg = addCyl(chassisGroup, 0.31, 0.34, 5.7, 10, barkMat, lx, ly, -1.4, true);
        lg.rotation.x = Math.PI / 2;
      }
    } else if (isMonster) {
      // BIGGER, taller lifted Monster Truck with dual coil shocks & massive frame!
      addExtrudedProfile('monster_cab_big', [
        [-2.68, 1.28], [-2.62, 2.08], [-0.95, 2.14], [-0.52, 2.92], [0.78, 2.95],
        [1.28, 2.14], [2.46, 1.96], [2.72, 1.62], [2.68, 1.3], [2.52, 1.2], [-2.52, 1.2],
      ], bodyW - 0.18, 0.1, paint, chassisGroup, 0, 0, 0, true, dList);
      addBox(chassisGroup, bodyW - 0.08, 0.62, 1.75, glass, 0, 2.52, 0.18, false);
      addBox(chassisGroup, 1.68, 0.48, 4.15, carbon, 0, 1.04, 0, false);
      addCyl(chassisGroup, 0.1, 0.1, 1.75, 10, chrome, -0.96, 2.38, -1.1, false);
      addCyl(chassisGroup, 0.1, 0.1, 1.75, 10, chrome, 0.96, 2.38, -1.1, false);
      addBox(chassisGroup, bodyW * 0.85, 0.34, 0.22, chrome, 0, 1.52, bodyL / 2 + 0.16, false);
      // Tall yellow/red shock struts connecting chassis to axles
      const shockMat = stdMat(0xfacc15, 0.3, 0.6);
      for (const sx of [-1.05, 1.05]) {
        for (const sz of [1.75, -1.75]) {
          addCyl(chassisGroup, 0.09, 0.09, 0.95, 8, shockMat, sx, 0.92, sz, false);
        }
      }
    } else if (isJeep) {
      addExtrudedProfile('jeep_hull_v2', [
        [-2.08, 0.46], [-2.06, 1.1], [1.05, 1.12], [1.96, 1.02], [2.12, 0.78], [2.12, 0.52], [2.0, 0.44], [-2.0, 0.44],
      ], bodyW - 0.14, 0.1, paint, chassisGroup, 0, 0, 0, true, dList);
      addBox(chassisGroup, bodyW - 0.28, 0.08, 2.05, paint, 0, 1.74, -0.15, false);
      for (const px of [-0.8, 0.8]) {
        addCyl(chassisGroup, 0.052, 0.052, 0.65, 8, carbon, px, 1.44, 0.75, false);
        addCyl(chassisGroup, 0.052, 0.052, 0.65, 8, carbon, px, 1.44, -1.02, false);
      }
      addBox(chassisGroup, bodyW - 0.3, 0.56, 0.08, glass, 0, 1.44, 0.78, false).rotation.x = -0.22;
      addCyl(chassisGroup, 0.42, 0.42, 0.24, 14, tireMat, 0, 0.85, -bodyL / 2 - 0.16, false).rotation.x = Math.PI / 2;
    } else if (isSUV) {
      addExtrudedProfile('suv_body_v2', [
        [-2.18, 0.38], [-2.12, 1.06], [-1.86, 1.56], [-1.25, 1.72], [0.22, 1.74],
        [0.68, 1.62], [1.14, 1.16], [1.88, 1.02], [2.18, 0.74], [2.2, 0.46], [2.06, 0.35], [-2.06, 0.35],
      ], bodyW - 0.16, 0.12, paint, chassisGroup, 0, 0, 0, true, dList);
      addExtrudedProfile('suv_glass_v2', [
        [-1.82, 1.18], [-1.52, 1.66], [0.46, 1.68], [0.98, 1.18], [-1.82, 1.18],
      ], bodyW - 0.06, 0.06, glass, chassisGroup, 0, 0, 0, false, dList);
      addCapsule(chassisGroup, 0.14, 0.88, 5, 8, paint, -bodyW * 0.47, 0.6, 1.32, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.14, 0.88, 5, 8, paint, bodyW * 0.47, 0.6, 1.32, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.14, 0.88, 5, 8, paint, -bodyW * 0.47, 0.6, -1.32, false).rotation.x = Math.PI / 2;
      addCapsule(chassisGroup, 0.14, 0.88, 5, 8, paint, bodyW * 0.47, 0.6, -1.32, false).rotation.x = Math.PI / 2;
      addCyl(chassisGroup, 0.032, 0.032, 2.0, 6, chrome, -0.74, 1.84, -0.45, false).rotation.x = Math.PI / 2;
      addCyl(chassisGroup, 0.032, 0.032, 2.0, 6, chrome, 0.74, 1.84, -0.45, false).rotation.x = Math.PI / 2;
    } else {
      // Sleek curved modern European sedan (rounded roofline, contoured hood, flared arches — NO Cybertruck!)
      addExtrudedProfile('sedan_body_v2', [
        [-2.18, 0.3], [-2.14, 0.76], [-1.92, 0.96], [-1.42, 1.02], [-0.94, 1.34],
        [-0.36, 1.42], [0.22, 1.4], [0.64, 1.26], [1.08, 0.94], [1.72, 0.8],
        [2.12, 0.64], [2.22, 0.36], [2.08, 0.26], [-2.08, 0.26],
      ], bodyW - 0.16, 0.12, paint, chassisGroup, 0, 0, 0, true, dList);
      addExtrudedProfile('sedan_glass_v2', [
        [-1.34, 0.98], [-0.84, 1.34], [-0.28, 1.38], [0.3, 1.34], [0.96, 0.94], [-1.32, 0.94],
      ], bodyW - 0.06, 0.055, glass, chassisGroup, 0, 0, 0, false, dList);
      // Curved wheel-arch fender flares & subtle sculpted rear lip spoiler
      for (const wz of [1.28, -1.28]) {
        addCapsule(chassisGroup, 0.12, 0.78, 5, 8, paint, -bodyW * 0.47, 0.52, wz, false).rotation.x = Math.PI / 2;
        addCapsule(chassisGroup, 0.12, 0.78, 5, 8, paint, bodyW * 0.47, 0.52, wz, false).rotation.x = Math.PI / 2;
      }
      addCapsule(chassisGroup, 0.038, bodyW * 0.72, 4, 8, paint, 0, 0.98, -bodyL / 2 + 0.18, false).rotation.z = Math.PI / 2;

      if (isTaxi) {
        const taxiSign = new T.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75 });
        addBox(chassisGroup, 0.68, 0.2, 0.28, taxiSign, 0, 1.54, -0.2, false);
        const chk = stdMat(0xffffff, 0.5, 0.1, tex.checkered);
        addBox(chassisGroup, bodyW + 0.04, 0.14, 2.05, chk, 0, 0.64, 0, false);
      } else if (isNolt) {
        const noltSign = new T.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.9 });
        addBox(chassisGroup, 0.74, 0.22, 0.3, noltSign, 0, 1.54, -0.18, false);
        const noltStripe = stdMat(0x10b981, 0.25, 0.2);
        addBox(chassisGroup, bodyW + 0.05, 0.16, 2.25, noltStripe, 0, 0.64, -0.05, false);
      }
    }

    let policeBarL = null;
    let policeBarR = null;
    if (isPolice) {
      addBox(chassisGroup, bodyW + 0.04, 0.52, 1.55, stdMat(0xf8fafc, 0.22, 0.35), 0, 0.72, -0.08, false);
      addBox(chassisGroup, bodyW * 0.72, 0.38, 0.18, carbon, 0, 0.52, bodyL / 2 + 0.2, false);
      policeBarL = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.2, roughness: 0.15 });
      policeBarR = new T.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.2, roughness: 0.15 });
      addBox(chassisGroup, 0.52, 0.15, 0.26, policeBarL, -0.34, 1.48, -0.15, false);
      addBox(chassisGroup, 0.52, 0.15, 0.26, policeBarR, 0.34, 1.48, -0.15, false);
    }

    // Grille, Front Bumper Trim, Side Mirrors & Door Trim
    let frontBumper = null;
    if (!isF1 && !isKart && !isBus) {
      frontBumper = new T.Group();
      frontBumper.position.set(0, rideY - 0.05, bodyL / 2 + 0.05);
      addBox(frontBumper, bodyW * 0.66, 0.22, 0.14, carbon, 0, 0, 0, false);
      chassisGroup.add(frontBumper);
      addCapsule(chassisGroup, 0.055, 0.1, 4, 6, paint, -bodyW / 2 - 0.09, rideY + 0.35, 0.58, false).rotation.z = Math.PI / 2;
      addCapsule(chassisGroup, 0.055, 0.1, 4, 6, paint, bodyW / 2 + 0.09, rideY + 0.35, 0.58, false).rotation.z = Math.PI / 2;
    }

    // Hinged Driver Door Pivot (swings open on GTA entry & rattles ajar on heavy side damage!)
    const driverDoorPivot = new T.Group();
    driverDoorPivot.position.set(-bodyW / 2 - 0.01, rideY + 0.05, 0.68);
    chassisGroup.add(driverDoorPivot);
    if (!isF1 && !isKart) {
      addBox(driverDoorPivot, 0.06, 0.44, 0.96, paint, -0.02, 0, -0.48, false);
      addBox(driverDoorPivot, 0.08, 0.05, 0.16, chrome, -0.04, 0.1, -0.78, false);
    }

    // Sleek LED Headlights & Taillight Bars + GTA Light Bloom Glow Halos
    const hlY = rideY + 0.08;
    const hlZ = bodyL / 2 + 0.02;
    addCapsule(chassisGroup, 0.065, 0.22, 4, 8, headlightMatL, -bodyW * 0.33, hlY, hlZ, false).rotation.z = Math.PI / 2;
    addCapsule(chassisGroup, 0.065, 0.22, 4, 8, headlightMatR, bodyW * 0.33, hlY, hlZ, false).rotation.z = Math.PI / 2;
    addCapsule(chassisGroup, 0.065, 0.26, 4, 8, taillightMat, -bodyW * 0.33, rideY + 0.1, -bodyL / 2 - 0.02, false).rotation.z = Math.PI / 2;
    addCapsule(chassisGroup, 0.065, 0.26, 4, 8, taillightMat, bodyW * 0.33, rideY + 0.1, -bodyL / 2 - 0.02, false).rotation.z = Math.PI / 2;

    // Corner Amber Hazard Indicators
    addSphere(chassisGroup, 0.065, 6, 6, hazardMat, -bodyW * 0.44, rideY + 0.09, -bodyL / 2 - 0.01, false);
    addSphere(chassisGroup, 0.065, 6, 6, hazardMat, bodyW * 0.44, rideY + 0.09, -bodyL / 2 - 0.01, false);
    addSphere(chassisGroup, 0.065, 6, 6, hazardMat, -bodyW * 0.44, rideY + 0.08, hlZ, false);
    addSphere(chassisGroup, 0.065, 6, 6, hazardMat, bodyW * 0.44, rideY + 0.08, hlZ, false);

    // Additive Light Halo Glow Sprites (GTA bloom look!)
    const headGlowL = makeGlowSprite(hlEmissive, 1.35, 1.15, 0);
    const headGlowR = makeGlowSprite(hlEmissive, 1.35, 1.15, 0);
    if (headGlowL) {
      headGlowL.position.set(-bodyW * 0.33, hlY, hlZ + 0.12);
      headGlowR.position.set(bodyW * 0.33, hlY, hlZ + 0.12);
      chassisGroup.add(headGlowL, headGlowR);
    }
    const tailGlowL = makeGlowSprite(0xff2e2e, 1.1, 0.9, 0.2);
    const tailGlowR = makeGlowSprite(0xff2e2e, 1.1, 0.9, 0.2);
    if (tailGlowL) {
      tailGlowL.position.set(-bodyW * 0.33, rideY + 0.1, -bodyL / 2 - 0.12);
      tailGlowR.position.set(bodyW * 0.33, rideY + 0.1, -bodyL / 2 - 0.12);
      chassisGroup.add(tailGlowL, tailGlowR);
    }

    // Chrome Exhaust Pipes & Forward-Aimed Headlight Cones (+Z Forward)
    const exL = addCyl(chassisGroup, 0.06, 0.06, 0.24, 10, chrome, -0.5, Math.max(0.22, rideY - 0.22), -bodyL / 2 - 0.05, false);
    exL.rotation.x = Math.PI / 2;
    const exR = addCyl(chassisGroup, 0.06, 0.06, 0.24, 10, chrome, 0.5, Math.max(0.22, rideY - 0.22), -bodyL / 2 - 0.05, false);
    exR.rotation.x = Math.PI / 2;

    const beamMat = new T.MeshBasicMaterial({
      color: isKoenig ? 0xa5f3fc : 0xfff3c4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    });
    const beamGeo = getGeo('car_beam_fwd', () => {
      const bg = new T.ConeGeometry(2.9, 14.0, 14, 1, true);
      // Cone tip is at +7.0, wide base is at -7.0 -> move tip to 0, base at -14 -> rotateX(-PI/2) aims -Y to +Z (forward!)
      bg.translate(0, -7.0, 0);
      bg.rotateX(-Math.PI / 2);
      return bg;
    });
    const beamL = new T.Mesh(beamGeo, beamMat);
    beamL.position.set(-bodyW * 0.33, hlY, hlZ + 0.06);
    beamL.rotation.x = 0.07;
    chassisGroup.add(beamL);
    const beamR = new T.Mesh(beamGeo, beamMat);
    beamR.position.set(bodyW * 0.33, hlY, hlZ + 0.06);
    beamR.rotation.x = 0.07;
    chassisGroup.add(beamR);

    // Multi-Spoke Alloy Wheels (4 or 6 wheels) with individual mounts for slope grounding
    const wheels = [];
    const frontSteers = [];
    const wheelMounts = [];
    const wheelR = isKart ? 0.22 : isBus ? 0.46 : isHeavySemi ? 0.56 : isMonster ? 1.24 : isG6x6 ? 0.48 : isJeep ? 0.45 : isSUV ? 0.42 : isF1 ? 0.36 : 0.35;
    const wheelW = isKart ? 0.22 : isBus ? 0.32 : isHeavySemi ? 0.38 : isMonster ? 0.72 : isF1 ? 0.42 : isG6x6 || isJeep ? 0.34 : 0.27;
    const trackX = isKart ? 0.66 : isBus ? 1.26 : isHeavySemi ? 1.32 : isF1 ? 1.12 : bodyW / 2 + (isMonster ? 0.28 : 0.04);
    const wPos = is6x6
      ? (isHeavySemi
          ? [
              [-trackX, wheelR, 3.1, true],
              [trackX, wheelR, 3.1, true],
              [-trackX, wheelR, -1.6, false],
              [trackX, wheelR, -1.6, false],
              [-trackX, wheelR, -3.25, false],
              [trackX, wheelR, -3.25, false],
            ]
          : [
              [-trackX, wheelR, 1.85, true],
              [trackX, wheelR, 1.85, true],
              [-trackX, wheelR, -0.55, false],
              [trackX, wheelR, -0.55, false],
              [-trackX, wheelR, -2.05, false],
              [trackX, wheelR, -2.05, false],
            ])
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
      const spinGroup = createWheel(wheelR, wheelW, tireMat, rimMat, carbon);
      steerPivot.add(spinGroup);
      wheels.push(spinGroup);
      wheelMounts.push({ steerPivot, spinGroup, baseX: wx, baseY: wy, baseZ: wz, wheelR, isFront });
    }

    return {
      group: g,
      chassisGroup,
      deformTargets,
      frontBumper,
      paint,
      baseColor: color,
      baseRoughness,
      wheels,
      frontSteers,
      wheelMounts,
      driverDoorPivot,
      headlightMat,
      headlightMatL,
      headlightMatR,
      taillightMat,
      hazardMat,
      policeBarL,
      policeBarR,
      headGlowL,
      headGlowR,
      tailGlowL,
      tailGlowR,
      beamMat,
      brokenHL: false,
      brokenHR: false,
      rideY,
      bodyW,
      bodyL,
      name,
      variant,
      maxSpeed,
      halfW: trackX + wheelW * 0.5,
      halfL: bodyL / 2 + 0.2,
      rearWheelZ: is6x6 ? -2.05 : isKart ? -0.72 : isBus ? -2.45 : isF1 ? -1.62 : -bodyL * 0.32,
      rearWheelTrack: trackX,
    };
  }

  // Real-time GTA-style Progressive Localized Chassis Crumpling (caves inward at exact impact side/corner!)
  function deformCar(car, localX, localY, localZ, strength = 0.28, radius = 1.95) {
    if (!car || !car.deformTargets || car.deformTargets.length === 0) return;
    const s = Math.min(0.65, Math.max(0.08, strength));
    const maxDent = Math.min(0.88, Math.max(car.bodyW * 0.36, 0.56));
    // Direction pushing from the impacted spot toward the car's interior core (0, rideY+0.4, 0)
    const impLen = Math.hypot(localX, localZ) || 1;
    const inX = -localX / impLen;
    const inZ = -localZ / impLen;

    for (const mesh of car.deformTargets) {
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      const base = geo.userData.basePos;
      if (!pos || !base) continue;

      const arr = pos.array;
      for (let i = 0; i < arr.length; i += 3) {
        const vx = arr[i];
        const vy = arr[i + 1];
        const vz = arr[i + 2];
        const dx = vx - localX;
        const dy = vy - localY;
        const dz = vz - localZ;
        const dist = Math.hypot(dx, dy * 0.55, dz);
        if (dist < radius) {
          const falloff = 1 - dist / radius;
          const smooth = falloff * falloff;
          const buckle = Math.sin(vx * 9.0 + vz * 6.5 + vy * 7.2);
          // Push affected sheet metal cleanly INWARD along impact normal + buckle hood/fender up slightly
          const nx = vx + inX * smooth * s * 1.15 + buckle * smooth * s * 0.14;
          const ny = vy + (vy > (car.rideY || 0.5) + 0.42 ? 0.26 : -0.14) * smooth * s + buckle * smooth * s * 0.12;
          const nz = vz + inZ * smooth * s * 1.35 + buckle * smooth * s * 0.12;

          const bx = base[i];
          const by = base[i + 1];
          const bz = base[i + 2];
          arr[i] = bx + T.MathUtils.clamp(nx - bx, -maxDent, maxDent);
          arr[i + 1] = by + T.MathUtils.clamp(ny - by, -maxDent * 0.55, maxDent * 0.65);
          arr[i + 2] = bz + T.MathUtils.clamp(nz - bz, -maxDent * 1.25, maxDent * 1.25);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }

    // Mechanical secondary damage: bumper sag, door rattle, scuffed clearcoat, broken headlights
    const dmgPct = 1 - (car.health ?? 100) / 100;
    if (car.chassisGroup) {
      car.chassisGroup.rotation.z = T.MathUtils.clamp(
        car.chassisGroup.rotation.z + (localX < 0 ? 0.018 : -0.018) * s,
        -0.075,
        0.075
      );
      car.chassisGroup.rotation.x = T.MathUtils.clamp(
        car.chassisGroup.rotation.x + (localZ > 0 ? 0.015 : -0.015) * s,
        -0.06,
        0.06
      );
    }
    if (car.frontBumper && localZ > car.bodyL * 0.22) {
      car.frontBumper.position.y -= 0.04 * s;
      car.frontBumper.rotation.z += (localX < 0 ? -0.14 : 0.14) * s;
      car.frontBumper.rotation.x += 0.12 * s;
    }
    if (car.paint) {
      car.paint.roughness = Math.min(0.68, car.baseRoughness + dmgPct * 0.45);
      if ('clearcoat' in car.paint) car.paint.clearcoat = Math.max(0.15, 0.95 - dmgPct * 0.8);
    }
    // Corner headlight shatter on heavy front collisions
    if (localZ > car.bodyL * 0.25 && s > 0.16) {
      if (localX <= 0.25 && !car.brokenHL) {
        car.brokenHL = true;
        car.headlightMatL.emissiveIntensity = 0;
        car.headlightMatL.color.setHex(0x1f2937);
        if (car.headGlowL) car.headGlowL.material.opacity = 0;
      }
      if (localX >= -0.25 && !car.brokenHR) {
        car.brokenHR = true;
        car.headlightMatR.emissiveIntensity = 0;
        car.headlightMatR.color.setHex(0x1f2937);
        if (car.headGlowR) car.headGlowR.material.opacity = 0;
      }
    }
    // Driver door pops ajar slightly on heavy left-side smash
    if (localX < -car.bodyW * 0.25 && dmgPct > 0.35) {
      car.doorOpen = Math.max(car.doorOpen || 0, 0.28);
      if (car.driverDoorPivot) car.driverDoorPivot.rotation.y = car.doorOpen;
    }
    // Wheel wobble camber when heavily wrecked
    if (car.wheels && dmgPct > 0.5 && car.frontSteers && car.frontSteers.length >= 2) {
      car.frontSteers[0].rotation.z = localX < 0 ? 0.1 : -0.05;
      car.frontSteers[1].rotation.z = localX > 0 ? -0.1 : 0.05;
    }
  }

  function repairCar(car) {
    if (!car) return;
    if (car.deformTargets) {
      for (const mesh of car.deformTargets) {
        const geo = mesh.geometry;
        const pos = geo.attributes.position;
        const base = geo.userData.basePos;
        if (pos && base) {
          pos.array.set(base);
          pos.needsUpdate = true;
          geo.computeVertexNormals();
        }
      }
    }
    if (car.chassisGroup) car.chassisGroup.rotation.set(0, 0, 0);
    if (car.frontBumper) {
      car.frontBumper.position.set(0, car.rideY - 0.05, car.bodyL / 2 + 0.05);
      car.frontBumper.rotation.set(0, 0, 0);
    }
    if (car.frontSteers) {
      for (const fs of car.frontSteers) fs.rotation.z = 0;
    }
    if (car.paint) {
      car.paint.roughness = car.baseRoughness ?? 0.16;
      if ('clearcoat' in car.paint) car.paint.clearcoat = car.variant === 'monster' ? 0.35 : 0.98;
    }
    const hlColor = (car.variant === 'koenigsegg' || car.variant === 'cyber') ? 0xa5f3fc : 0xfff8dc;
    car.brokenHL = false;
    car.brokenHR = false;
    if (car.headlightMatL) { car.headlightMatL.color.setHex(hlColor); car.headlightMatL.emissiveIntensity = 0.65; }
    if (car.headlightMatR) { car.headlightMatR.color.setHex(hlColor); car.headlightMatR.emissiveIntensity = 0.65; }
    if (car.hazardMat) car.hazardMat.emissiveIntensity = 0;
    car.doorOpen = 0;
    if (car.driverDoorPivot) car.driverDoorPivot.rotation.y = 0;
    car.wrecked = false;
    car.health = car.maxHealth || 100;
  }

  // 2B. Sleek Tubular City Road Bicycle
  function createBicycle({ color = 0xef4444, name = 'City Road Bike' } = {}) {
    const g = new T.Group();
    const paint = stdMat(color, 0.26, 0.62);
    const chrome = stdMat(0xe2e8f0, 0.16, 0.92);
    const tireMat = stdMat(0x16191e, 0.9, 0.05);

    addContactShadow(g, 0.75, 1.9, 0.02);

    const wheels = [];
    const wheelGeo = getGeo('bike_tire', () => {
      const wg = new T.TorusGeometry(0.34, 0.052, 8, 20);
      wg.rotateY(Math.PI / 2);
      return wg;
    });
    const rimGeo = getGeo('bike_rim', () => {
      const rg = new T.TorusGeometry(0.28, 0.02, 6, 18);
      rg.rotateY(Math.PI / 2);
      return rg;
    });

    for (const wz of [0.62, -0.62]) {
      const wg = new T.Group();
      wg.position.set(0, 0.39, wz);
      wg.add(new T.Mesh(wheelGeo, tireMat));
      wg.add(new T.Mesh(rimGeo, chrome));
      addCyl(wg, 0.012, 0.012, 0.56, 4, chrome, 0, 0, 0, false);
      addCyl(wg, 0.012, 0.012, 0.56, 4, chrome, 0, 0, 0, false).rotation.x = Math.PI / 2;
      g.add(wg);
      wheels.push(wg);
    }

    addCyl(g, 0.028, 0.028, 0.96, 8, paint, 0, 0.66, -0.04, true).rotation.x = Math.PI / 2;
    addCyl(g, 0.028, 0.028, 0.56, 8, paint, 0, 0.64, -0.22, false).rotation.x = -0.25;
    addCapsule(g, 0.045, 0.18, 5, 8, tireMat, 0, 0.94, -0.26, false).rotation.x = Math.PI / 2;
    addCyl(g, 0.026, 0.026, 0.66, 8, paint, 0, 0.68, 0.48, false).rotation.x = 0.28;
    addCyl(g, 0.022, 0.022, 0.54, 8, chrome, 0, 1.0, 0.42, false).rotation.z = Math.PI / 2;
    addCyl(g, 0.06, 0.06, 0.08, 8, chrome, 0, 0.38, -0.1, false).rotation.z = Math.PI / 2;

    return { group: g, wheels, name, maxSpeed: 12.5, seatHeight: 0.72 };
  }

  // 2B-2. Police Pursuit Motorcycle (Navy/White fairing + Red/Blue beacons + Uniformed Rider!)
  function createPoliceBike() {
    const g = new T.Group();
    const mNavy = stdMat(0x0f172a, 0.24, 0.45);
    const mWhite = stdMat(0xf8fafc, 0.22, 0.35);
    const mTire = stdMat(0x16191e, 0.9, 0.06);
    const mChrome = stdMat(0xe2e8f0, 0.18, 0.9);
    const mGlass = new T.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.85, transparent: true, opacity: 0.75 });
    const barL = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.2, roughness: 0.15 });
    const barR = new T.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.2, roughness: 0.15 });

    addContactShadow(g, 0.95, 2.35, 0.02);

    const wheels = [];
    const tireGeo = getGeo('pbike_tire', () => {
      const wg = new T.TorusGeometry(0.36, 0.085, 8, 18);
      wg.rotateY(Math.PI / 2);
      return wg;
    });
    for (const wz of [0.78, -0.78]) {
      const wg = new T.Group();
      wg.position.set(0, 0.44, wz);
      wg.add(new T.Mesh(tireGeo, mTire));
      addCyl(wg, 0.24, 0.24, 0.1, 10, mChrome, 0, 0, 0, false).rotation.z = Math.PI / 2;
      g.add(wg);
      wheels.push(wg);
    }

    // Sculpted cruiser motorcycle body + fairing + saddlebags + windshield
    addCapsule(g, 0.22, 0.95, 6, 10, mWhite, 0, 0.66, 0.05, true).rotation.x = Math.PI / 2;
    addBox(g, 0.46, 0.42, 0.52, mNavy, 0, 0.84, 0.52, true);
    addBox(g, 0.44, 0.34, 0.08, mGlass, 0, 1.18, 0.62, false).rotation.x = -0.35;
    addBox(g, 0.2, 0.32, 0.55, mWhite, -0.3, 0.68, -0.58, false);
    addBox(g, 0.2, 0.32, 0.55, mWhite, 0.3, 0.68, -0.58, false);
    addCyl(g, 0.032, 0.032, 0.72, 6, mChrome, 0, 1.06, 0.48, false).rotation.z = Math.PI / 2;
    addBox(g, 0.14, 0.12, 0.14, barL, -0.22, 1.08, -0.82, false);
    addBox(g, 0.14, 0.12, 0.14, barR, 0.22, 1.08, -0.82, false);
    addSphere(g, 0.09, 8, 8, new T.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffefc0, emissiveIntensity: 0.7 }), 0, 0.88, 0.82, false);

    // Uniformed Officer Rider
    const rider = createCharacter({ gender: 'male', shirt: 0x1e3a8a, pants: 0x0f172a, cap: 0xf8fafc });
    rider.group.position.set(0, 0.38, -0.08);
    rider.ll.rotation.x = -0.78;
    rider.lr.rotation.x = -0.78;
    rider.al.rotation.x = -1.08;
    rider.ar.rotation.x = -1.08;
    g.add(rider.group);

    return {
      group: g,
      wheels,
      rider,
      policeBarL: barL,
      policeBarR: barR,
      halfW: 0.65,
      halfL: 1.25,
      rideY: 0,
    };
  }

  // 2C. Curved Contoured Ocean Yachts & Explorer Ships
  function createShip({ variant = 'yacht', color = 0xf8fafc, stripe = 0x0284c7, name = 'Oceanic Yacht', maxSpeed = 20 } = {}) {
    const g = new T.Group();
    const isBig = variant === 'ship';
    const L = isBig ? 13.5 : 8.4;
    const W = isBig ? 4.2 : 2.8;
    const H = isBig ? 1.45 : 1.05;

    const mHull = stdMat(color, 0.22, 0.38);
    const mStripe = stdMat(stripe, 0.3, 0.32);
    const mTeak = stdMat(0x8c5b34, 0.74, 0.05, tex.woodPlanks);
    const mGlass = new T.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.86 });
    const mChrome = stdMat(0xe2e8f0, 0.14, 0.94);

    // Sculpted Curved Boat Hull Planform
    const hullGeo = getGeo(`ship_hull|${L}|${W}`, () => {
      const sh = new T.Shape();
      sh.moveTo(-W * 0.42, -L * 0.48);
      sh.lineTo(W * 0.42, -L * 0.48);
      sh.quadraticCurveTo(W * 0.55, L * 0.08, 0, L * 0.54);
      sh.quadraticCurveTo(-W * 0.55, L * 0.08, -W * 0.42, -L * 0.48);
      const geo = new T.ExtrudeGeometry(sh, { depth: H, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
      geo.rotateX(Math.PI / 2);
      geo.translate(0, H, 0);
      geo.computeVertexNormals();
      return geo;
    });
    const hull = new T.Mesh(hullGeo, mHull);
    hull.castShadow = !isSoftwareGl;
    hull.receiveShadow = true;
    g.add(hull);

    addBox(g, W + 0.12, 0.18, L * 0.72, mStripe, 0, H - 0.12, -L * 0.08, false);
    addBox(g, W * 0.76, 0.12, L * 0.7, mTeak, 0, H + 0.14, -L * 0.06, false);

    // Sleek Rounded Bridge Cabin + Panoramic Windows
    addCapsule(g, W * 0.34, L * 0.28, 6, 12, mHull, 0, H + (isBig ? 0.95 : 0.65), -L * 0.06, true).rotation.x = Math.PI / 2;
    addCapsule(g, W * 0.35, L * 0.22, 6, 10, mGlass, 0, H + (isBig ? 1.05 : 0.72), L * 0.02, false).rotation.x = Math.PI / 2;

    addCyl(g, 0.07, 0.1, isBig ? 3.2 : 1.9, 10, mChrome, 0, H + (isBig ? 2.5 : 1.7), -L * 0.08, false);
    addCapsule(g, 0.06, 0.8, 4, 8, mChrome, 0, H + (isBig ? 4.0 : 2.55), -L * 0.08, false).rotation.z = Math.PI / 2;
    addSphere(g, 0.14, 8, 8, stdMat(0x22c55e, 0.2, 0, null, { emissive: 0x22c55e, emissiveIntensity: 1.0 }), W * 0.42, H + 0.28, L * 0.12, false);
    addSphere(g, 0.14, 8, 8, stdMat(0xef4444, 0.2, 0, null, { emissive: 0xef4444, emissiveIntensity: 1.0 }), -W * 0.42, H + 0.28, L * 0.12, false);

    return { group: g, name, variant, maxSpeed, length: L, width: W };
  }

  // 2D. Realistic Curved Expedition Tent, Stone Campfire, Resources, Border Gate & Bus Stop
  function createTent(x, z, rotY = 0) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mCanvas = stdMat(0xea580c, 0.84, 0.03);
    const mTrim = stdMat(0x1e293b, 0.85, 0.05);
    const mGround = stdMat(0x334155, 0.9, 0.02);
    addBox(g, 3.2, 0.1, 3.8, mGround, 0, 0.05, 0, false);

    // Smooth Dome/Tunnel Tent Shell
    const tunnel = new T.Mesh(
      getGeo('tent_shell', () => {
        const tg = new T.CylinderGeometry(1.55, 1.6, 3.4, 16, 1, false, -Math.PI / 2, Math.PI);
        tg.rotateX(Math.PI / 2);
        return tg;
      }),
      mCanvas
    );
    tunnel.position.set(0, 0.08, 0);
    tunnel.castShadow = !isSoftwareGl;
    g.add(tunnel);
    addCapsule(g, 0.45, 0.5, 6, 10, mTrim, 0, 0.68, 1.72, false);

    // Stone-ring Campfire
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      addSphere(g, 0.16, 6, 6, stdMat(0x64748b, 0.9, 0.05), Math.cos(ang) * 0.56, 0.1, 3.1 + Math.sin(ang) * 0.56, false).scale.set(1.2, 0.7, 1.0);
    }
    const log1 = addCyl(g, 0.07, 0.08, 0.72, 6, stdMat(0x5c3a21, 0.9, 0), 0, 0.18, 3.1, false);
    log1.rotation.z = Math.PI / 2;
    log1.rotation.y = 0.7;
    const log2 = addCyl(g, 0.07, 0.08, 0.72, 6, stdMat(0x5c3a21, 0.9, 0), 0, 0.18, 3.1, false);
    log2.rotation.z = Math.PI / 2;
    log2.rotation.y = -0.7;
    addSphere(g, 0.24, 8, 8, new T.MeshStandardMaterial({ color: 0xf97316, emissive: 0xff5500, emissiveIntensity: 1.5 }), 0, 0.34, 3.1, false).scale.set(0.9, 1.4, 0.9);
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
      const bark = stdMat(0x6b4423, 0.88, 0.02, tex.bark);
      addCyl(g, 0.24, 0.25, 1.85, 10, bark, 0, 0.24, 0, true).rotation.z = Math.PI / 2;
      addCyl(g, 0.22, 0.23, 1.75, 10, bark, 0.05, 0.22, 0.42, false).rotation.z = Math.PI / 2;
      addCyl(g, 0.22, 0.22, 1.7, 10, bark, -0.05, 0.56, 0.2, false).rotation.z = Math.PI / 2;
    } else if (kind === 'iron') {
      const rock = stdMat(0x64748b, 0.78, 0.35);
      const ore = stdMat(0x38bdf8, 0.25, 0.82);
      const boulder = new T.Mesh(getGeo('iron_rock', () => new T.DodecahedronGeometry(0.75, 1)), rock);
      boulder.scale.set(1.2, 0.75, 1.0);
      boulder.position.set(0, 0.42, 0);
      boulder.castShadow = !isSoftwareGl;
      g.add(boulder);
      const cr1 = new T.Mesh(getGeo('iron_crys', () => new T.OctahedronGeometry(0.32, 0)), ore);
      cr1.position.set(0.28, 0.82, 0.14);
      cr1.rotation.set(0.4, 0.2, -0.3);
      g.add(cr1);
    } else if (kind === 'rubber') {
      const mTire = stdMat(0x18181b, 0.9, 0.05);
      const tGeo = getGeo('res_tire', () => {
        const tg = new T.TorusGeometry(0.42, 0.16, 10, 18);
        tg.rotateX(Math.PI / 2);
        return tg;
      });
      const t1 = new T.Mesh(tGeo, mTire);
      t1.position.set(0, 0.16, 0);
      t1.castShadow = !isSoftwareGl;
      g.add(t1);
      const t2 = new T.Mesh(tGeo, mTire);
      t2.position.set(0.08, 0.46, -0.06);
      t2.rotation.z = 0.12;
      g.add(t2);
    } else {
      addCyl(g, 0.36, 0.36, 0.82, 12, stdMat(0x0284c7, 0.35, 0.22), -0.32, 0.41, 0, true);
      addCyl(g, 0.32, 0.32, 0.72, 12, stdMat(0xfacc15, 0.35, 0.22), 0.42, 0.36, 0.14, false);
    }
    return g;
  }

  function createBorderGate({ x, z, rotY = 0, label = 'Border Control' }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mBooth = stdMat(0xf1f5f9, 0.55, 0.2);
    const mRoof = stdMat(0x1e3a8a, 0.45, 0.35);
    const mMetal = stdMat(0x475569, 0.35, 0.75);
    const mArm = stdMat(0xef4444, 0.35, 0.2);

    addBox(g, 3.2, 3.2, 3.0, mBooth, 7.2, 1.6, 0, true);
    addBox(g, 3.6, 0.36, 3.4, mRoof, 7.2, 3.3, 0, false);
    addBox(g, 13.5, 0.75, 1.4, mRoof, 0, 5.2, 0, false);
    addCyl(g, 0.22, 0.25, 5.0, 10, mMetal, -6.4, 2.5, 0, true);
    addCyl(g, 0.22, 0.25, 5.0, 10, mMetal, 6.0, 2.5, 0, true);

    const lightMat = new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.9 });
    addSphere(g, 0.35, 10, 8, lightMat, 0, 5.2, 0, false);

    const armPivot = new T.Group();
    armPivot.position.set(5.4, 1.15, 0);
    addCyl(armPivot, 0.075, 0.075, 10.6, 8, mArm, -5.3, 0, 0, false).rotation.z = Math.PI / 2;
    addCyl(armPivot, 0.08, 0.08, 1.2, 8, stdMat(0xffffff, 0.5, 0.1), -2.5, 0, 0, false).rotation.z = Math.PI / 2;
    addCyl(armPivot, 0.08, 0.08, 1.2, 8, stdMat(0xffffff, 0.5, 0.1), -6.5, 0, 0, false).rotation.z = Math.PI / 2;
    g.add(armPivot);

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
    const mMetal = stdMat(0x1e293b, 0.35, 0.78);
    const mGlass = new T.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.1, metalness: 0.65, transparent: true, opacity: 0.45 });
    const mSign = stdMat(0x2563eb, 0.3, 0.3, null, { emissive: 0x1d4ed8, emissiveIntensity: 0.45 });
    addBox(g, 3.8, 0.12, 1.6, mMetal, 0, 2.55, 0, false);
    addBox(g, 3.6, 2.5, 0.06, mGlass, 0, 1.3, -0.7, false);
    addCyl(g, 0.065, 0.065, 2.55, 8, mMetal, -1.7, 1.28, -0.7, false);
    addCyl(g, 0.065, 0.065, 2.55, 8, mMetal, 1.7, 1.28, -0.7, false);
    addCapsule(g, 0.16, 1.85, 5, 8, stdMat(0xb45309, 0.7, 0.05), 0, 0.38, -0.35, false).rotation.z = Math.PI / 2;
    addCyl(g, 0.055, 0.055, 2.9, 8, mMetal, 2.2, 1.45, 0, false);
    addBox(g, 0.65, 0.75, 0.1, mSign, 2.2, 2.65, 0, false);
    return g;
  }

  // 3. Streamlined Sculpted Airplanes (Lathe Fuselage + Swept Wings + Glass Canopy)
  function createAirplane({ jet = true, color = 0xf8fafc, stripe = 0x2563eb, flyable = false, name = 'SkyJet', maxSpeed = 54 } = {}) {
    const g = new T.Group();
    const mBody = stdMat(color, 0.24, 0.42);
    const mStripe = stdMat(stripe, 0.35, 0.28);
    const mGlass = stdMat(0x0d1b2a, 0.06, 0.9);
    const mMetal = stdMat(0x94a3b8, 0.22, 0.88);
    const mTire = stdMat(0x16181c, 0.9, 0.05);

    const yBase = flyable ? 1.15 : 0;
    if (flyable) addContactShadow(g, 7.0, 7.2, 0.03);

    // Sculpted Lathe Fuselage (nose cone -> cabin cylinder -> tail taper)
    const fuseGeo = getGeo('plane_fuse', () => {
      const pts = [
        new T.Vector2(0.01, -4.4),
        new T.Vector2(0.24, -3.5),
        new T.Vector2(0.56, -1.6),
        new T.Vector2(0.68, 0.4),
        new T.Vector2(0.66, 2.8),
        new T.Vector2(0.48, 4.1),
        new T.Vector2(0.2, 5.0),
        new T.Vector2(0.01, 5.45),
      ];
      const lg = new T.LatheGeometry(pts, 16);
      lg.rotateX(Math.PI / 2);
      lg.computeVertexNormals();
      return lg;
    });
    const fuse = new T.Mesh(fuseGeo, mBody);
    fuse.position.set(0, yBase, 0);
    fuse.castShadow = flyable && !isSoftwareGl;
    g.add(fuse);

    // Swept Airfoil Main Wings + Tailplane
    const wingGeo = getGeo('plane_wing', () => {
      const sh = new T.Shape();
      sh.moveTo(-4.85, -0.75);
      sh.lineTo(-0.4, 1.05);
      sh.lineTo(0.4, 1.05);
      sh.lineTo(4.85, -0.75);
      sh.lineTo(4.85, -1.35);
      sh.lineTo(0.3, -0.4);
      sh.lineTo(-0.3, -0.4);
      sh.lineTo(-4.85, -1.35);
      sh.closePath();
      const eg = new T.ExtrudeGeometry(sh, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 2 });
      eg.rotateX(Math.PI / 2);
      eg.computeVertexNormals();
      return eg;
    });
    const wings = new T.Mesh(wingGeo, mBody);
    wings.position.set(0, yBase - 0.02, 0.55);
    wings.castShadow = flyable && !isSoftwareGl;
    g.add(wings);

    addCapsule(g, 0.36, 1.15, 6, 10, mGlass, 0, yBase + 0.46, 3.1, false).rotation.x = Math.PI / 2;
    addBox(g, 3.6, 0.1, 0.82, mBody, 0, yBase + 0.14, -3.2, false);
    addExtrudedProfile('plane_fin', [
      [-3.85, 0.25], [-3.4, 1.78], [-2.75, 1.78], [-2.25, 0.25],
    ], 0.14, 0.02, mStripe, g, 0, yBase, 0, false);

    if (flyable) {
      for (const [gx, gz] of [[0, 3.2], [-1.35, -0.4], [1.35, -0.4]]) {
        addCyl(g, 0.065, 0.065, 0.9, 8, mMetal, gx, 0.62, gz, false);
        addCyl(g, 0.28, 0.28, 0.22, 12, mTire, gx, 0.28, gz, false).rotation.z = Math.PI / 2;
      }
    }

    let prop = null;
    if (jet) {
      addCyl(g, 0.32, 0.26, 1.4, 12, mMetal, -2.2, yBase - 0.34, 0.55, false).rotation.x = Math.PI / 2;
      addCyl(g, 0.32, 0.26, 1.4, 12, mMetal, 2.2, yBase - 0.34, 0.55, false).rotation.x = Math.PI / 2;
    } else {
      prop = new T.Group();
      prop.position.set(0, yBase, 5.5);
      addBox(prop, 2.5, 0.14, 0.06, mMetal, 0, 0, 0, false);
      addBox(prop, 0.14, 2.5, 0.06, mMetal, 0, 0, 0, false);
      g.add(prop);
    }

    const lStrobe = new T.Mesh(getGeo('strobe', () => new T.SphereGeometry(0.16, 6, 6)), new T.MeshBasicMaterial({ color: 0xff3b3b }));
    lStrobe.position.set(-4.8, yBase - 0.05, -0.4);
    g.add(lStrobe);
    const rStrobe = new T.Mesh(getGeo('strobe', () => new T.SphereGeometry(0.16, 6, 6)), new T.MeshBasicMaterial({ color: 0x22ff66 }));
    rStrobe.position.set(4.8, yBase - 0.05, -0.4);
    g.add(rStrobe);
    const tStrobe = new T.Mesh(getGeo('strobe', () => new T.SphereGeometry(0.16, 6, 6)), new T.MeshBasicMaterial({ color: 0xffffff }));
    tStrobe.position.set(0, yBase + 1.82, -3.3);
    g.add(tStrobe);

    return { group: g, prop, lStrobe, rStrobe, tStrobe, isJet: jet, name, maxSpeed };
  }

  // 4. Realistic Exterior Buildings (Sloped Pitched Roofs — Zero Minecraft Stepped Pyramids!)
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
    kind = 'house',
    doorZSide = 1,
    rotY = 0,
    signLabel = '',
  }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mWall = stdMat(wallColor, 0.86, 0.04, wallMap, { unique: true });
    // Strong contrasting trims so building edges & architectural details pop sharply (zero white washout!)
    const isDarkWall = ((wallColor >> 16) & 255) * 0.3 + ((wallColor >> 8) & 255) * 0.59 + (wallColor & 255) * 0.11 < 115;
    const trimHex = (kind === 'skyscraper' || kind === 'tower')
      ? 0x2f3c4c
      : isDarkWall ? 0xd9cdb8 : 0x5c4738;
    const mTrim = stdMat(trimHex, 0.68, 0.12);
    const mRail = stdMat(0x263238, 0.42, 0.55);
    const mBalcGlass = new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.42 });
    const mBalcFloor = stdMat(0x6b5b4f, 0.85, 0.05, tex.cobble);
    const mRoof = stdMat(roofColor, 0.72, 0.1, tex.roof);
    const mWood = stdMat(0x6e472b, 0.78, 0.05, tex.woodPlanks);
    const mStone = stdMat(0x5f6872, 0.86, 0.06, tex.cobble);
    const mWin = new T.MeshStandardMaterial({
      color: 0x1e4e6e,
      emissive: 0xffc86b,
      emissiveIntensity: 0.08,
      roughness: 0.08,
      metalness: 0.78,
    });

    addBox(g, w + 0.5, 0.42, d + 0.5, mStone, 0, 0.21, 0, false);
    addBox(g, w, h, d, mWall, 0, 0.38 + h / 2, 0, true);

    // Subtle corner pilasters for rich architectural depth
    const mPilaster = stdMat(isDarkWall ? 0x94a3b8 : 0x454f5b, 0.75, 0.12);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(g, 0.36, h + 0.04, 0.36, mPilaster, sx * (w / 2 + 0.03), 0.38 + h / 2, sz * (d / 2 + 0.03), false);
      }
    }

    // Architectural Base Plinth & Roof Cornice
    addBox(g, w + 0.36, 0.3, d + 0.36, mTrim, 0, 0.38 + h, 0, false);

    if (kind === 'tower' || kind === 'skyscraper') {
      const isSky = kind === 'skyscraper';
      const roofTopY = 0.38 + h + 0.41;
      addBox(g, w + 0.45, 0.42, d + 0.45, mTrim, 0, 0.38 + h + 0.2, 0, false);
      // Flat helipad landing slab + subtle yellow H marker on towers/skyscrapers
      if (w >= 9 && d >= 9) {
        addBox(g, Math.min(w, d) * 0.72, 0.08, Math.min(w, d) * 0.72, stdMat(0x1f2937, 0.85, 0.08), 0, roofTopY + 0.04, 0, false);
        const hMat = stdMat(0xfacc15, 0.65, 0.05);
        addBox(g, 0.38, 0.09, 2.8, hMat, -0.95, roofTopY + 0.055, 0, false);
        addBox(g, 0.38, 0.09, 2.8, hMat, 0.95, roofTopY + 0.055, 0, false);
        addBox(g, 2.1, 0.09, 0.38, hMat, 0, roofTopY + 0.055, 0, false);
      }
      // Corner parapet beacon/antenna shifted off the center landing pad
      addBox(g, 1.8, isSky ? 2.4 : 1.1, 1.8, mStone, w * 0.34, roofTopY + (isSky ? 1.2 : 0.55), -d * 0.34, false);
      if (isSky) {
        addBox(g, w * 0.9, 0.22, 0.25, stdMat(0x38bdf8, 0.2, 0.4, null, { emissive: 0x0284c7, emissiveIntensity: 0.65 }), 0, roofTopY + 0.12, d * 0.48, false);
        addBox(g, w * 0.9, 0.22, 0.25, stdMat(0x38bdf8, 0.2, 0.4, null, { emissive: 0x0284c7, emissiveIntensity: 0.65 }), 0, roofTopY + 0.12, -d * 0.48, false);
        addCyl(g, 0.06, 0.18, 6.2, 8, stdMat(0xe2e8f0, 0.2, 0.9), w * 0.34, roofTopY + 5.2, -d * 0.34, false);
      } else {
        addCyl(g, 0.04, 0.12, 2.2, 6, stdMat(0x94a3b8, 0.25, 0.85), w * 0.34, roofTopY + 2.1, -d * 0.34, false);
      }
    } else if (kind === 'cityhall') {
      addBox(g, w + 0.6, 0.45, d + 0.6, mTrim, 0, 0.38 + h + 0.22, 0, false);
      addCyl(g, 3.1, 3.4, 2.6, 16, stdMat(0xf8fafc, 0.5, 0.15), 0, 0.38 + h + 1.5, 0, true);
      const dome = new T.Mesh(getGeo('cityhall_dome', () => new T.SphereGeometry(2.9, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)), stdMat(0xf59e0b, 0.25, 0.7));
      dome.position.set(0, 0.38 + h + 2.7, 0);
      g.add(dome);
      for (const cx of [-4.2, -2.2, 2.2, 4.2]) {
        addCyl(g, 0.32, 0.36, h, 12, stdMat(0xf8fafc, 0.45, 0.1), cx, 0.38 + h / 2, doorZSide * (d / 2 + 0.65), false);
      }
      addBox(g, w * 0.65, 0.65, 0.24, stdMat(0x1e3a8a, 0.4, 0.3), 0, 3.85, doorZSide * (d / 2 + 0.72), false);
    } else if (kind === 'cinema') {
      addBox(g, w + 0.5, 0.45, d + 0.5, stdMat(0x1e1b4b, 0.45, 0.35), 0, 0.38 + h + 0.22, 0, false);
      const marqZ = doorZSide * (d / 2 + 1.1);
      addBox(g, w * 0.78, 0.9, 2.0, stdMat(0x312e81, 0.4, 0.4), 0, 3.2, marqZ, false);
      addBox(g, w * 0.72, 0.65, 2.06, stdMat(0xf43f5e, 0.25, 0.2, null, { emissive: 0xf43f5e, emissiveIntensity: 0.65 }), 0, 3.2, marqZ, false);
      addBox(g, 2.4, 0.06, 2.2, stdMat(0xb91c1c, 0.8, 0.05), 0, 0.23, doorZSide * (d / 2 + 1.2), false);
    } else if (kind === 'shop' || kind === 'cafe' || kind === 'clothes') {
      addBox(g, w + 0.45, 0.38, d + 0.45, mTrim, 0, 0.38 + h + 0.19, 0, false);
      const awZ = doorZSide * (d / 2 + 0.9);
      const aw = addBox(g, w * 0.88, 0.18, 1.75, stdMat(accentColor, 0.65, 0.08), 0, 2.95, awZ, false);
      aw.rotation.x = doorZSide * 0.22;
      const signGlow = kind === 'clothes' ? 0xec4899 : kind === 'shop' ? 0x38bdf8 : 0xf59e0b;
      addBox(g, w * 0.58, 0.58, 0.22, stdMat(0x1e293b, 0.45, 0.25), 0, 3.85, doorZSide * (d / 2 + 0.12), false);
      addBox(g, w * 0.52, 0.44, 0.24, stdMat(signGlow, 0.35, 0.15, null, { emissive: signGlow, emissiveIntensity: 0.35 }), 0, 3.85, doorZSide * (d / 2 + 0.13), false);
    } else {
      // Smooth Sloped Hipped Architectural Roof (4-sided pitched pyramid cone — zero voxel steps!)
      const roofH = Math.min(2.6, Math.max(1.8, w * 0.24));
      const hipGeo = getGeo(`hip_roof|${w.toFixed(1)}|${d.toFixed(1)}|${roofH.toFixed(1)}`, () => {
        const cg = new T.ConeGeometry(1, roofH, 4, 1);
        cg.rotateY(Math.PI / 4);
        cg.scale((w + 1.1) / Math.SQRT2, 1, (d + 1.1) / Math.SQRT2);
        cg.computeVertexNormals();
        return cg;
      });
      const roofMesh = new T.Mesh(hipGeo, mRoof);
      roofMesh.position.set(0, 0.38 + h + roofH / 2 + 0.12, 0);
      roofMesh.castShadow = !isSoftwareGl;
      roofMesh.receiveShadow = true;
      g.add(roofMesh);
      addBox(g, 0.68, 1.75, 0.68, stdMat(0x7c453a, 0.9, 0.05, tex.brick), w * 0.26, 0.38 + h + 1.45, -d * 0.16, false);
    }

    const fz = doorZSide * (d / 2 + 0.04);
    addBox(g, 1.56, 2.45, 0.22, mTrim, 0, 1.58, fz, false);
    const doorPivot = new T.Group();
    doorPivot.position.set(-0.62, 1.48, fz);
    addBox(doorPivot, 1.24, 2.24, 0.22, mWood, 0.62, 0, 0, false);
    addSphere(doorPivot, 0.08, 8, 8, stdMat(0xfbbf24, 0.2, 0.9), 1.04, -0.03, doorZSide * 0.13, false);
    g.add(doorPivot);
    addBox(g, 2.3, 0.2, 1.4, mStone, 0, 0.1, doorZSide * (d / 2 + 0.75), false);

    // Full-height rich framed windows + protruding sills + horizontal floor bands!
    const totalStories = Math.max(1, Math.floor((h - 0.5) / 3.4));
    const drawStories = Math.min(12, totalStories);
    const stepY = drawStories > 1 ? Math.max(2.9, (h - 2.2) / drawStories) : 3.2;
    const isTall = kind === 'tower' || kind === 'skyscraper';
    const mPlant = stdMat(0x2f7d45, 0.85, 0.02);

    // Rooftop terrace railings + lush terrace planters on flat-roof buildings!
    if (kind === 'tower' || kind === 'skyscraper' || kind === 'shop' || kind === 'cafe' || kind === 'clothes') {
      const rTop = 0.38 + h + 0.42;
      addBox(g, w + 0.3, 0.58, 0.16, mRail, 0, rTop + 0.29, d / 2 + 0.08, false);
      addBox(g, w + 0.3, 0.58, 0.16, mRail, 0, rTop + 0.29, -d / 2 - 0.08, false);
      addBox(g, 0.16, 0.58, d + 0.3, mRail, -w / 2 - 0.08, rTop + 0.29, 0, false);
      addBox(g, 0.16, 0.58, d + 0.3, mRail, w / 2 + 0.08, rTop + 0.29, 0, false);
      // Corner terrace planter boxes with greenery
      for (const px of [-w * 0.38, w * 0.38]) {
        addBox(g, 1.35, 0.42, 0.85, stdMat(0x7c5335, 0.8, 0.04, tex.woodPlanks), px, rTop + 0.21, d * 0.36, false);
        addSphere(g, 0.48, 8, 6, mPlant, px, rTop + 0.62, d * 0.36, false).scale.set(1.25, 0.72, 0.85);
      }
      if (!isTall) {
        // Cozy café / shop rooftop deck timber patch
        addBox(g, w * 0.55, 0.08, d * 0.45, mWood, 0, rTop + 0.04, -d * 0.12, false);
      }
    }

    for (let s = 0; s < drawStories; s++) {
      const wy = 2.0 + s * stepY;
      if (wy > h - 0.75) break;

      // Subtle architectural floor belt molding
      if (s > 0) {
        addBox(g, w + 0.18, 0.16, d + 0.18, mTrim, 0, wy - 1.25, 0, false);
      }

      // Front & Back windows (3 across on wider towers/buildings!)
      const winCols = w >= 10.5 ? [-w * 0.32, 0, w * 0.32] : [-w * 0.28, w * 0.28];
      for (const wx of winCols) {
        // Skip ground-floor center window where front door sits
        if (s === 0 && Math.abs(wx) < 0.5) {
          addBox(g, 1.28, 1.38, 0.18, mTrim, wx, wy, -doorZSide * (d / 2 + 0.02), false);
          addBox(g, 1.04, 1.14, 0.22, mWin, wx, wy, -doorZSide * (d / 2 + 0.03), false);
          continue;
        }
        // Front window
        addBox(g, 1.34, 1.38, 0.18, mTrim, wx, wy, doorZSide * (d / 2 + 0.02), false);
        addBox(g, 1.08, 1.14, 0.22, mWin, wx, wy, doorZSide * (d / 2 + 0.03), false);
        addBox(g, 1.48, 0.12, 0.32, mTrim, wx, wy - 0.68, doorZSide * (d / 2 + 0.08), false);
        // Back window
        addBox(g, 1.34, 1.38, 0.18, mTrim, wx, wy, -doorZSide * (d / 2 + 0.02), false);
        addBox(g, 1.08, 1.14, 0.22, mWin, wx, wy, -doorZSide * (d / 2 + 0.03), false);
      }
      // Side windows
      for (const wz of [-d * 0.25, d * 0.25]) {
        addBox(g, 0.18, 1.38, 1.34, mTrim, -w / 2 - 0.02, wy, wz, false);
        addBox(g, 0.22, 1.14, 1.08, mWin, -w / 2 - 0.03, wy, wz, false);
        addBox(g, 0.18, 1.38, 1.34, mTrim, w / 2 + 0.02, wy, wz, false);
        addBox(g, 0.22, 1.14, 1.08, mWin, w / 2 + 0.03, wy, wz, false);
      }

      // Projecting BALCONIES with safety glass/metal railings on upper residential & tower stories!
      if (s >= 1 && (kind === 'house' || (isTall && s % 2 === 1))) {
        const bz = doorZSide * (d / 2 + 0.56);
        const bw = isTall ? Math.min(4.2, w * 0.48) : Math.min(3.4, w * 0.52);
        addBox(g, bw, 0.18, 1.12, mBalcFloor, 0, wy - 0.78, bz, false);
        // Glass railing front & sides
        addBox(g, bw, 0.72, 0.08, mBalcGlass, 0, wy - 0.36, bz + doorZSide * 0.52, false);
        addBox(g, bw + 0.06, 0.08, 0.12, mRail, 0, wy + 0.02, bz + doorZSide * 0.52, false);
        addBox(g, 0.08, 0.74, 1.08, mRail, -bw / 2, wy - 0.35, bz, false);
        addBox(g, 0.08, 0.74, 1.08, mRail, bw / 2, wy - 0.35, bz, false);
        // Opposite rear balcony on tall towers
        if (isTall && s % 4 === 1) {
          const rbz = -doorZSide * (d / 2 + 0.52);
          addBox(g, bw * 0.85, 0.18, 1.0, mBalcFloor, 0, wy - 0.78, rbz, false);
          addBox(g, bw * 0.85, 0.68, 0.08, mBalcGlass, 0, wy - 0.36, rbz - doorZSide * 0.46, false);
        }
      }
    }

    // Small welcoming entry terrace / porch canopy on houses!
    if (kind === 'house') {
      const pz = doorZSide * (d / 2 + 0.95);
      addBox(g, 3.2, 0.16, 1.65, mTrim, 0, 2.75, pz, false);
      addCyl(g, 0.07, 0.08, 2.65, 8, mRail, -1.42, 1.4, pz + doorZSide * 0.62, false);
      addCyl(g, 0.07, 0.08, 2.65, 8, mRail, 1.42, 1.4, pz + doorZSide * 0.62, false);
      // Warm side porch planters
      addBox(g, 0.72, 0.48, 0.72, stdMat(0xb45309, 0.8, 0.05), -1.65, 0.24, doorZSide * (d / 2 + 0.55), false);
      addSphere(g, 0.42, 8, 6, mPlant, -1.65, 0.68, doorZSide * (d / 2 + 0.55), false);
      addBox(g, 0.72, 0.48, 0.72, stdMat(0xb45309, 0.8, 0.05), 1.65, 0.24, doorZSide * (d / 2 + 0.55), false);
      addSphere(g, 0.42, 8, 6, mPlant, 1.65, 0.68, doorZSide * (d / 2 + 0.55), false);
    }

    // Batch static facade/trim/window/balcony meshes by material into 1 draw call per material (~20x fewer draw calls!)
    const mergeBuckets = new Map();
    const toRemove = [];
    for (let i = 0; i < g.children.length; i++) {
      const ch = g.children[i];
      if (!ch.isMesh || ch === doorPivot || !ch.geometry || !ch.material || Array.isArray(ch.material)) continue;
      const geoAttrPos = ch.geometry.attributes.position;
      if (!geoAttrPos) continue;
      // Only main wall/roof/base cast or receive expensive shadows; trims/windows/railings skip shadow sampling
      const isStructural = ch.castShadow || (ch.position.y < 0.35 && geoAttrPos.count <= 36);
      ch.receiveShadow = isStructural && !isSoftwareGl;
      const bKey = `${ch.material.uuid}|${ch.castShadow ? 1 : 0}|${ch.receiveShadow ? 1 : 0}|${ch.geometry.attributes.uv ? 1 : 0}|${ch.geometry.attributes.normal ? 1 : 0}`;
      let b = mergeBuckets.get(bKey);
      if (!b) {
        b = { mat: ch.material, castShadow: ch.castShadow, receiveShadow: ch.receiveShadow, hasUv: !!ch.geometry.attributes.uv, hasNormal: !!ch.geometry.attributes.normal, meshes: [] };
        mergeBuckets.set(bKey, b);
      }
      b.meshes.push(ch);
    }
    const _m4 = new T.Matrix4();
    const _n3 = new T.Matrix3();
    const _v = new T.Vector3();
    for (const b of mergeBuckets.values()) {
      if (b.meshes.length < 2) continue;
      let totalVerts = 0;
      const sources = [];
      for (const m of b.meshes) {
        const ng = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
        totalVerts += ng.attributes.position.count;
        m.updateMatrix();
        sources.push({ m, ng, owned: !!m.geometry.index });
      }
      const posArr = new Float32Array(totalVerts * 3);
      const normArr = b.hasNormal ? new Float32Array(totalVerts * 3) : null;
      const uvArr = b.hasUv ? new Float32Array(totalVerts * 2) : null;
      let offset = 0;
      for (const { m, ng, owned } of sources) {
        const pAttr = ng.attributes.position;
        const nAttr = b.hasNormal ? ng.attributes.normal : null;
        const uAttr = b.hasUv ? ng.attributes.uv : null;
        _m4.copy(m.matrix);
        _n3.getNormalMatrix(_m4);
        const cnt = pAttr.count;
        for (let vi = 0; vi < cnt; vi++) {
          _v.fromBufferAttribute(pAttr, vi).applyMatrix4(_m4);
          const i3 = (offset + vi) * 3;
          posArr[i3] = _v.x; posArr[i3 + 1] = _v.y; posArr[i3 + 2] = _v.z;
          if (normArr && nAttr) {
            _v.fromBufferAttribute(nAttr, vi).applyMatrix3(_n3).normalize();
            normArr[i3] = _v.x; normArr[i3 + 1] = _v.y; normArr[i3 + 2] = _v.z;
          }
          if (uvArr && uAttr) {
            const i2 = (offset + vi) * 2;
            uvArr[i2] = uAttr.getX(vi);
            uvArr[i2 + 1] = uAttr.getY(vi);
          }
        }
        offset += cnt;
        if (owned) ng.dispose();
        toRemove.push(m);
      }
      const mergedGeo = new T.BufferGeometry();
      mergedGeo.setAttribute('position', new T.BufferAttribute(posArr, 3));
      if (normArr) mergedGeo.setAttribute('normal', new T.BufferAttribute(normArr, 3));
      if (uvArr) mergedGeo.setAttribute('uv', new T.BufferAttribute(uvArr, 2));
      const mergedMesh = new T.Mesh(mergedGeo, b.mat);
      mergedMesh.castShadow = b.castShadow;
      mergedMesh.receiveShadow = b.receiveShadow;
      g.add(mergedMesh);
    }
    for (let i = 0; i < toRemove.length; i++) g.remove(toRemove[i]);

    const localDoorZ = doorZSide * (d / 2 + 1.15);
    const doorWorld = new T.Vector3(x + Math.sin(rotY) * localDoorZ, 0, z + Math.cos(rotY) * localDoorZ);
    const exitVec = new T.Vector3(Math.sin(rotY) * doorZSide, 0, Math.cos(rotY) * doorZSide);
    const rot90 = Math.abs(Math.sin(rotY)) > 0.7;
    const hw = (rot90 ? d : w) / 2 + 0.5;
    const hd = (rot90 ? w : d) / 2 + 0.5;

    const isFlatRoof = kind === 'tower' || kind === 'skyscraper' || kind === 'shop' || kind === 'cafe' || kind === 'clothes';
    const roofY = 0.38 + h + (isFlatRoof ? 0.42 : 0.38);

    return {
      group: g,
      winMat: mWin,
      doorPivot,
      doorWorld,
      exitVec,
      bounds: { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd },
      roofY,
      halfW: hw - 0.5,
      halfD: hd - 0.5,
      isFlatRoof,
      signLabel,
    };
  }

  // 4B. ByteBurger Drive-Thru Restaurant
  function createDriveThruBuilding({ x, z }) {
    const g = new T.Group();
    g.position.set(x, 0, z);

    const mRed = stdMat(0xdc2626, 0.65, 0.08, tex.brick, { unique: true });
    const mGold = new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.3 });
    const mTrim = stdMat(0xf8fafc, 0.55, 0.1);
    const mAsphalt = stdMat(0x3f464e, 0.85, 0.05, tex.asphalt);
    const mWin = new T.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0xfde68a, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.5 });

    addBox(g, 9.2, 0.35, 11.0, stdMat(0x64748b, 0.85, 0.05, tex.cobble), 1.5, 0.175, 0, false);
    addBox(g, 8.6, 4.4, 10.2, mRed, 1.5, 2.38, 0, true);
    addBox(g, 9.2, 0.45, 10.8, mGold, 1.5, 4.75, 0, false);

    // Smooth Sculpted Burger Sculpture
    addCyl(g, 1.45, 1.45, 0.42, 16, stdMat(0xe5a95c, 0.75, 0.02), 1.5, 5.2, 0, false);
    addCyl(g, 1.52, 1.52, 0.3, 16, stdMat(0x5c3317, 0.85, 0.02), 1.5, 5.56, 0, false);
    addCyl(g, 1.48, 1.48, 0.16, 16, stdMat(0x22c55e, 0.78, 0.02), 1.5, 5.82, 0, false);
    addSphere(g, 1.45, 16, 10, stdMat(0xe5a95c, 0.75, 0.02), 1.5, 5.95, 0, false).scale.set(1, 0.45, 1);

    addBox(g, 4.4, 0.25, 9.5, mGold, -5.0, 3.65, 0, false);
    addCyl(g, 0.16, 0.18, 3.65, 10, mTrim, -7.0, 1.825, -4.1, false);
    addCyl(g, 0.16, 0.18, 3.65, 10, mTrim, -7.0, 1.825, 4.1, false);
    addBox(g, 4.8, 0.06, 15.0, mAsphalt, -5.2, 0.04, 0, false);
    addBox(g, 3.4, 0.05, 5.2, new T.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.6 }), -5.2, 0.075, 0, false);
    addBox(g, 0.2, 1.5, 2.6, mWin, -2.85, 1.85, 0, false);

    return {
      group: g,
      winMat: mWin,
      driveThruPos: new T.Vector3(x - 5.2, 0, z),
      bounds: { minX: x - 2.9, maxX: x + 6.0, minZ: z - 5.4, maxZ: z + 5.4 },
    };
  }

  // Helper: quick canvas signboard texture for branded Fuel Stations, Zoo, Dealership & Landmarks
  function makeLabelTexture(text, bg = '#0f172a', fg = '#38bdf8', sub = '') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = fg; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = fg;
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, sub ? 66 : 82);
    if (sub) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 28px sans-serif';
      ctx.fillText(sub, 256, 118);
    }
    const t = new T.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  // 4C. Branded Fuel Station (NovaFuel, FuFuEL, VoltPeak, TurboDrop, etc.)
  function createFuelStation({ x, z, rotY = 0, brand = 'NovaFuel', brandColor = 0x22c55e, brandHex = '#22c55e' }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mCanopy = stdMat(0x0f172a, 0.32, 0.68);
    const mNeon = stdMat(brandColor, 0.2, 0.2, null, { emissive: brandColor, emissiveIntensity: 0.78 });
    const mPillar = stdMat(0xe2e8f0, 0.25, 0.8);
    const mPump = stdMat(brandColor, 0.38, 0.42);
    const mPad = stdMat(0x334155, 0.85, 0.08, tex.asphalt);

    addBox(g, 13, 0.08, 10, mPad, 0, 0.04, 0, false);
    addBox(g, 4.4, 0.04, 6.2, stdMat(brandColor, 0.4, 0.1, null, { emissive: brandColor, emissiveIntensity: 0.5 }), 0, 0.09, 2.2, false);
    addBox(g, 12.2, 0.45, 8.6, mCanopy, 0, 4.5, 0, true);
    addBox(g, 12.4, 0.14, 8.8, mNeon, 0, 4.32, 0, false);

    // Distinct illuminated canopy brand sign (front & back)
    const signTex = makeLabelTexture(brand, '#0b1120', brandHex, 'FUEL · 24/7');
    const signMat = new T.MeshBasicMaterial({ map: signTex });
    const signF = new T.Mesh(new T.PlaneGeometry(7.6, 1.3), signMat);
    signF.position.set(0, 5.25, 4.36);
    g.add(signF);
    const signB = new T.Mesh(new T.PlaneGeometry(7.6, 1.3), signMat);
    signB.position.set(0, 5.25, -4.36);
    signB.rotation.y = Math.PI;
    g.add(signB);

    for (const px of [-4.6, 4.6]) {
      addCyl(g, 0.24, 0.28, 4.3, 10, mPillar, px, 2.15, -2.6, false);
      addCyl(g, 0.24, 0.28, 4.3, 10, mPillar, px, 2.15, 2.6, false);
    }
    for (const fx of [-2.2, 2.2]) {
      addBox(g, 1.1, 1.9, 0.75, mPump, fx, 0.95, -1.2, false);
      addBox(g, 0.55, 0.35, 0.82, mNeon, fx, 1.38, -1.2, false);
    }
    addBox(g, 1.4, 5.2, 0.55, mCanopy, -5.6, 2.6, 3.8, false);
    addBox(g, 1.1, 1.8, 0.6, mNeon, -5.6, 4.0, 3.8, false);

    const robot = createRobot({ color: 0x334155, accent: brandColor, role: 'fuel' });
    robot.group.position.set(0, 0.08, -1.2);
    g.add(robot.group);

    const localPad = new T.Vector3(0, 0, 2.2).applyAxisAngle(new T.Vector3(0, 1, 0), rotY);
    return {
      group: g,
      robot,
      brand,
      triggerPos: new T.Vector3(x + localPad.x, 0, z + localPad.z),
      bounds: { minX: x - 3.6, maxX: x + 3.6, minZ: z - 2.2, maxZ: z - 0.3 },
    };
  }

  // 4D. MechBot Auto Repair Garage
  function createRepairGarage({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mWall = stdMat(0x334155, 0.7, 0.25, tex.brick);
    const mOrange = new T.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.45, roughness: 0.35 });
    const mSteel = stdMat(0x94a3b8, 0.25, 0.85);
    const mFloor = stdMat(0x1e293b, 0.7, 0.15);

    addBox(g, 11.4, 0.1, 10.6, mFloor, 0, 0.05, 0, false);
    addBox(g, 11.4, 4.8, 0.6, mWall, 0, 2.4, -5.0, true);
    addBox(g, 0.6, 4.8, 10.0, mWall, -5.4, 2.4, 0, true);
    addBox(g, 0.6, 4.8, 10.0, mWall, 5.4, 2.4, 0, true);
    addBox(g, 11.6, 0.5, 10.8, mSteel, 0, 4.9, 0, false);
    addBox(g, 9.0, 0.85, 0.4, mOrange, 0, 4.35, 5.2, false);
    addBox(g, 4.4, 0.06, 6.2, stdMat(0xf59e0b, 0.4, 0.2, null, { emissive: 0xd97706, emissiveIntensity: 0.55 }), 0, 0.11, 1.0, false);

    const robot = createRobot({ color: 0x475569, accent: 0xf97316, role: 'mech' });
    robot.group.position.set(3.2, 0.1, 1.2);
    robot.group.rotation.y = -Math.PI / 2;
    g.add(robot.group);

    const yAxis = new T.Vector3(0, 1, 0);
    const localBay = new T.Vector3(0, 0, 1.2).applyAxisAngle(yAxis, rotY);

    // Build accurate world-space rotated AABB colliders for ALL 3 solid walls (back, left, right)!
    function rotatedWallBox(lx, lz, halfW, halfD) {
      const c = new T.Vector3(lx, 0, lz).applyAxisAngle(yAxis, rotY);
      const wx = x + c.x;
      const wz = z + c.z;
      const absC = Math.abs(Math.cos(rotY));
      const absS = Math.abs(Math.sin(rotY));
      const ex = halfW * absC + halfD * absS;
      const ez = halfW * absS + halfD * absC;
      return { minX: wx - ex, maxX: wx + ex, minZ: wz - ez, maxZ: wz + ez };
    }
    const wallColliders = [
      rotatedWallBox(0, -5.0, 5.85, 0.45),  // solid back wall
      rotatedWallBox(-5.4, 0, 0.45, 5.15),  // solid left wall
      rotatedWallBox(5.4, 0, 0.45, 5.15),   // solid right wall
    ];

    return {
      group: g,
      robot,
      triggerPos: new T.Vector3(x + localBay.x, 0, z + localBay.z),
      bounds: wallColliders[0],
      colliders: wallColliders,
    };
  }

  // 4E. Apex Arena 5v5 Football Stadium
  function createFootballStadium({ x, z }) {
    const g = new T.Group();
    g.position.set(x, 0, z);

    const pitchW = 44;
    const pitchD = 28;
    const mStand = stdMat(0x334155, 0.82, 0.1);
    const mSeatBlue = stdMat(0x2563eb, 0.7, 0.1);
    const mSeatRed = stdMat(0xdc2626, 0.7, 0.1);
    const mGoalPost = stdMat(0xf8fafc, 0.22, 0.75);
    const mNet = new T.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.42, side: T.DoubleSide });
    const mSteel = stdMat(0x64748b, 0.35, 0.8);

    addBox(g, pitchW + 16, 0.1, pitchD + 16, stdMat(0x475569, 0.85, 0.05, tex.cobble), 0, 0.03, 0, false);
    const pitch = new T.Mesh(
      new T.PlaneGeometry(pitchW, pitchD),
      new T.MeshStandardMaterial({ map: tex.pitchTurf, roughness: 0.88, metalness: 0.02 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.09;
    pitch.receiveShadow = true;
    g.add(pitch);

    const boardMat = stdMat(0x0f172a, 0.45, 0.25);
    addBox(g, 16, 0.9, 0.45, boardMat, -14, 0.45, -pitchD / 2 - 1.2, false);
    addBox(g, 16, 0.9, 0.45, boardMat, 14, 0.45, -pitchD / 2 - 1.2, false);
    addBox(g, 16, 0.9, 0.45, boardMat, -14, 0.45, pitchD / 2 + 1.2, false);
    addBox(g, 16, 0.9, 0.45, boardMat, 14, 0.45, pitchD / 2 + 1.2, false);

    for (let tier = 0; tier < 3; tier++) {
      const yOff = 1.0 + tier * 1.1;
      const zOff = pitchD / 2 + 3.2 + tier * 1.8;
      addBox(g, pitchW + 4, 1.1, 1.8, mStand, 0, yOff, -zOff, false);
      addBox(g, pitchW + 2, 0.3, 1.2, mSeatBlue, 0, yOff + 0.65, -zOff, false);
      addBox(g, pitchW + 4, 1.1, 1.8, mStand, 0, yOff, zOff, false);
      addBox(g, pitchW + 2, 0.3, 1.2, mSeatRed, 0, yOff + 0.65, zOff, false);
    }

    const floodMat = new T.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfffbeb, emissiveIntensity: 1.0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fx = sx * (pitchW / 2 + 5.5);
        const fz = sz * (pitchD / 2 + 5.5);
        addCyl(g, 0.35, 0.5, 13.5, 10, mSteel, fx, 6.75, fz, false);
        addBox(g, 3.2, 1.4, 0.4, mSteel, fx, 13.8, fz, false);
        addBox(g, 2.8, 1.0, 0.45, floodMat, fx, 13.8, fz, false);
      }
    }

    const goalHalfW = 3.2;
    const goalH = 2.4;
    for (const side of [-1, 1]) {
      const gx = side * (pitchW / 2 - 0.5);
      addCyl(g, 0.1, 0.1, goalH, 8, mGoalPost, gx, goalH / 2, -goalHalfW, false);
      addCyl(g, 0.1, 0.1, goalH, 8, mGoalPost, gx, goalH / 2, goalHalfW, false);
      addCyl(g, 0.1, 0.1, goalHalfW * 2, 8, mGoalPost, gx, goalH, 0, false).rotation.x = Math.PI / 2;
      addBox(g, 1.8, goalH, goalHalfW * 2, mNet, gx + side * 0.9, goalH / 2, 0, false);
    }

    addBox(g, 9.0, 2.4, 0.6, stdMat(0x0f172a, 0.3, 0.4), 0, 5.8, -pitchD / 2 - 6.8, false);
    addBox(g, 8.2, 1.7, 0.64, stdMat(0x38bdf8, 0.2, 0.2, null, { emissive: 0x0284c7, emissiveIntensity: 0.7 }), 0, 5.8, -pitchD / 2 - 6.8, false);

    const ball = new T.Mesh(new T.SphereGeometry(0.42, 16, 14), stdMat(0xf8fafc, 0.35, 0.1));
    ball.castShadow = !isSoftwareGl;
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
      colliders: [
        { minX: x - pitchW / 2 - 3, maxX: x + pitchW / 2 + 3, minZ: z - pitchD / 2 - 8.5, maxZ: z - pitchD / 2 - 2.0 },
        { minX: x - pitchW / 2 - 3, maxX: x + pitchW / 2 + 3, minZ: z + pitchD / 2 + 2.0, maxZ: z + pitchD / 2 + 8.5 },
      ],
    };
  }

  // 4F. Weapons Mesh & Equippable Attachment Helper
  function createWeaponMesh(kind) {
    const g = new T.Group();
    const gunMetal = stdMat(0x1e293b, 0.32, 0.82);
    const chrome = stdMat(0xe2e8f0, 0.16, 0.94);
    const gripMat = stdMat(0x334155, 0.78, 0.1);
    const olive = stdMat(0x4d6b3f, 0.72, 0.18);
    const accent = stdMat(0x94a3b8, 0.25, 0.9);
    if (kind === 'pistol') {
      addBox(g, 0.06, 0.08, 0.34, gunMetal, 0, 0.04, 0.14, false);
      addBox(g, 0.05, 0.15, 0.08, gripMat, 0, -0.05, 0.02, false);
    } else if (kind === 'deagle') {
      addBox(g, 0.08, 0.11, 0.44, chrome, 0, 0.05, 0.18, false);
      addBox(g, 0.06, 0.18, 0.09, gripMat, 0, -0.06, 0.02, false);
    } else if (kind === 'smg') {
      addBox(g, 0.08, 0.12, 0.56, gunMetal, 0, 0.05, 0.22, false);
      addCyl(g, 0.018, 0.018, 0.28, 6, accent, 0, 0.07, 0.55, false).rotation.x = Math.PI / 2;
      addBox(g, 0.05, 0.2, 0.07, gripMat, 0, -0.09, 0.28, false);
      addBox(g, 0.055, 0.16, 0.09, gripMat, 0, -0.05, 0.05, false);
    } else if (kind === 'm4') {
      addBox(g, 0.07, 0.11, 0.78, gunMetal, 0, 0.06, 0.28, false);
      addCyl(g, 0.02, 0.02, 0.38, 8, gunMetal, 0, 0.08, 0.74, false).rotation.x = Math.PI / 2;
      addBox(g, 0.045, 0.22, 0.08, gripMat, 0, -0.08, 0.36, false);
      addBox(g, 0.06, 0.14, 0.26, gripMat, 0, 0.04, -0.18, false);
      addBox(g, 0.045, 0.06, 0.18, accent, 0, 0.14, 0.22, false);
    } else if (kind === 'rpg7') {
      addCyl(g, 0.055, 0.055, 1.15, 10, olive, 0, 0.08, 0.24, false).rotation.x = Math.PI / 2;
      addCyl(g, 0.085, 0.04, 0.28, 10, stdMat(0x7c2d12, 0.5, 0.2), 0, 0.08, 0.92, false).rotation.x = Math.PI / 2;
      addBox(g, 0.05, 0.18, 0.08, gripMat, 0, -0.05, 0.32, false);
    } else if (kind === 'homing') {
      addCyl(g, 0.072, 0.072, 1.24, 10, olive, 0, 0.09, 0.28, false).rotation.x = Math.PI / 2;
      addCyl(g, 0.095, 0.095, 0.18, 10, stdMat(0xdc2626, 0.3, 0.3), 0, 0.09, 0.88, false).rotation.x = Math.PI / 2;
      addBox(g, 0.12, 0.11, 0.24, gunMetal, 0.06, 0.18, 0.45, false);
    } else if (kind === 'baton') {
      addCyl(g, 0.028, 0.032, 0.58, 8, gunMetal, 0, 0.02, 0.22, false).rotation.x = Math.PI / 2;
      addCyl(g, 0.036, 0.036, 0.16, 8, gripMat, 0, 0.02, -0.02, false).rotation.x = Math.PI / 2;
    }
    return g;
  }

  function setCharacterWeapon(char, kind = null) {
    if (!char || !char.weaponMount) return;
    while (char.weaponMount.children.length > 0) {
      char.weaponMount.remove(char.weaponMount.children[0]);
    }
    if (['pistol', 'smg', 'deagle', 'm4', 'rpg7', 'homing', 'baton'].includes(kind)) {
      char.weaponMount.add(createWeaponMesh(kind));
    }
  }

  // 4F2. Stylized Low-Poly 3D Wildlife & Zoo Animals
  function createAnimal(kind = 'deer') {
    const g = new T.Group();
    const isLion = kind === 'lion';
    const isBear = kind === 'bear';
    const isFox = kind === 'fox';
    const isGiraffe = kind === 'giraffe';
    const isElephant = kind === 'elephant';

    const coatCol = isLion ? 0xd9a14a : isBear ? 0x5c3a21 : isFox ? 0xea580c : isGiraffe ? 0xfbbf24 : isElephant ? 0x6b7280 : 0x9a6b3d;
    const coat = stdMat(coatCol, 0.88, 0.03);
    const dark = stdMat(0x2d1d12, 0.9, 0.02);

    const sc = isElephant ? 1.55 : isGiraffe ? 1.25 : isBear ? 1.15 : isFox ? 0.65 : 1.0;
    addBox(g, 0.56 * sc, 0.52 * sc, 1.08 * sc, coat, 0, 0.86 * sc, 0, true);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.36, 0.36]) {
        addBox(g, 0.14 * sc, 0.68 * sc, 0.14 * sc, coat, lx * sc, 0.34 * sc, lz * sc, true);
      }
    }
    if (isGiraffe) {
      addBox(g, 0.24, 1.9, 0.24, coat, 0, 2.05, 0.58, true);
      addBox(g, 0.32, 0.28, 0.52, coat, 0, 3.02, 0.72, true);
    } else if (isElephant) {
      addSphere(g, 0.58, 10, 8, coat, 0, 1.58, 0.86, true);
      addBox(g, 0.16, 0.95, 0.56, coat, -0.68, 1.62, 0.74, false);
      addBox(g, 0.16, 0.95, 0.56, coat, 0.68, 1.62, 0.74, false);
      addCyl(g, 0.16, 0.1, 0.95, 8, coat, 0, 1.15, 1.42, false).rotation.x = 0.28;
    } else {
      addBox(g, 0.34 * sc, 0.32 * sc, 0.44 * sc, coat, 0, 1.18 * sc, 0.62 * sc, true);
      if (isLion) addBox(g, 0.52, 0.52, 0.26, stdMat(0x78350f, 0.92, 0.02), 0, 1.18, 0.46, true);
      if (kind === 'deer') {
        addCyl(g, 0.025, 0.03, 0.42, 6, dark, -0.14, 1.48, 0.62, false).rotation.z = 0.3;
        addCyl(g, 0.025, 0.03, 0.42, 6, dark, 0.14, 1.48, 0.62, false).rotation.z = -0.3;
      }
      if (isFox) addBox(g, 0.16, 0.16, 0.48, stdMat(0xf8fafc, 0.85, 0.02), 0, 0.56, -0.58, false);
    }
    return { group: g, kind };
  }

  // 4F3. Lamborghini Dealership Showroom (Walk inside to steal parked Lambos!)
  function createShowroom({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mFloor = stdMat(0x111827, 0.2, 0.7);
    const mWall = stdMat(0x1e293b, 0.4, 0.5);
    const mGlass = new T.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.8 });
    const mGold = stdMat(0xfacc15, 0.22, 0.5, null, { emissive: 0xeab308, emissiveIntensity: 0.65 });

    addBox(g, 18, 0.14, 12, mFloor, 0, 0.07, 0, false);
    addBox(g, 18, 5.2, 0.45, mWall, 0, 2.6, -5.8, true);
    addBox(g, 0.45, 5.2, 11.6, mGlass, -8.8, 2.6, 0, false);
    addBox(g, 0.45, 5.2, 11.6, mGlass, 8.8, 2.6, 0, false);
    addBox(g, 18.4, 0.5, 12.4, mWall, 0, 5.25, 0, false);
    addBox(g, 18.6, 0.14, 12.6, mGold, 0, 5.0, 0, false);

    const signMat = new T.MeshBasicMaterial({ map: makeLabelTexture('LAMBORGHINI', '#09090b', '#facc15', 'AUTOMOBILI SHOWROOM') });
    const sign = new T.Mesh(new T.PlaneGeometry(11.5, 1.9), signMat);
    sign.position.set(0, 6.25, 6.1);
    g.add(sign);

    const yAxis = new T.Vector3(0, 1, 0);
    const makeBoxCol = (lx, lz, hw, hd) => {
      const c = new T.Vector3(lx, 0, lz).applyAxisAngle(yAxis, rotY);
      const ex = Math.abs(Math.cos(rotY)) * hw + Math.abs(Math.sin(rotY)) * hd;
      const ez = Math.abs(Math.sin(rotY)) * hw + Math.abs(Math.cos(rotY)) * hd;
      return { minX: x + c.x - ex, maxX: x + c.x + ex, minZ: z + c.z - ez, maxZ: z + c.z + ez };
    };
    return {
      group: g,
      colliders: [makeBoxCol(0, -5.8, 9.0, 0.35), makeBoxCol(-8.8, 0, 0.35, 5.8), makeBoxCol(8.8, 0, 0.35, 5.8)],
    };
  }

  // 4F4. Civic Landmarks (Schools, Universities, Museums, Theaters, Supermarkets, Hypermarkets, Malls, Logistics)
  function createCivicLandmark({ kind = 'school', x, z, rotY = 0, label = '' }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const palette = {
      school: { w: 18, d: 12, h: 7.2, body: 0xe2e8f0, trim: 0x3b82f6, title: label || 'HIGH SCHOOL', sub: 'NOVATERRA EDUCATION' },
      university: { w: 26, d: 16, h: 11.5, body: 0xd6d3d1, trim: 0x1d4ed8, title: label || 'STATE UNIVERSITY', sub: 'CAMPUS HALL' },
      museum: { w: 22, d: 14, h: 8.6, body: 0xf1f5f9, trim: 0xd97706, title: label || 'GRAND MUSEUM', sub: 'ART & HISTORY' },
      theater: { w: 20, d: 14, h: 9.2, body: 0x1e293b, trim: 0xef4444, title: label || 'CITY THEATER', sub: 'LIVE SHOWS' },
      supermarket: { w: 18, d: 12, h: 5.8, body: 0xf8fafc, trim: 0x10b981, title: label || 'FRESH MARKET', sub: 'SUPERMARKET' },
      hypermarket: { w: 28, d: 16, h: 7.0, body: 0xe2e8f0, trim: 0x0ea5e9, title: label || 'MEGA HYPERMART', sub: 'WHOLESALE 24/7' },
      mall: { w: 32, d: 20, h: 10.5, body: 0x334155, trim: 0xa855f7, title: label || 'APEX MALL', sub: 'SHOPPING & DINING' },
      logistics: { w: 28, d: 16, h: 8.0, body: 0x475569, trim: 0xf97316, title: label || 'NOVAFREIGHT', sub: 'LOGISTICS DEPOT' },
    };
    const cfg = palette[kind] || palette.school;
    const hexStr = `#${cfg.trim.toString(16).padStart(6, '0')}`;
    addBox(g, cfg.w, cfg.h, cfg.d, stdMat(cfg.body, 0.72, 0.14), 0, cfg.h / 2, 0, true);
    addBox(g, cfg.w + 0.6, 0.65, cfg.d + 0.6, stdMat(cfg.trim, 0.35, 0.35, null, { emissive: cfg.trim, emissiveIntensity: 0.25 }), 0, cfg.h + 0.32, 0, false);
    addBox(g, cfg.w * 0.72, cfg.h * 0.42, 0.22, stdMat(0x0f172a, 0.15, 0.8), 0, cfg.h * 0.32, cfg.d / 2 + 0.08, false);
    if (kind === 'university' || kind === 'museum') {
      for (let cx = -cfg.w * 0.3; cx <= cfg.w * 0.31; cx += cfg.w * 0.2) {
        addCyl(g, 0.42, 0.48, cfg.h * 0.9, 10, stdMat(0xf8fafc, 0.7, 0.1), cx, cfg.h * 0.45, cfg.d / 2 + 0.55, false);
      }
    }
    const signMat = new T.MeshBasicMaterial({ map: makeLabelTexture(cfg.title, '#0b1120', hexStr, cfg.sub) });
    const sign = new T.Mesh(new T.PlaneGeometry(Math.min(13, cfg.w * 0.68), 1.9), signMat);
    sign.position.set(0, cfg.h + 1.5, cfg.d / 2 + 0.2);
    g.add(sign);

    const ex = Math.abs(Math.cos(rotY)) * (cfg.w / 2 + 0.3) + Math.abs(Math.sin(rotY)) * (cfg.d / 2 + 0.3);
    const ez = Math.abs(Math.sin(rotY)) * (cfg.w / 2 + 0.3) + Math.abs(Math.cos(rotY)) * (cfg.d / 2 + 0.3);
    return { group: g, bounds: { minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez } };
  }

  function createLogProp() {
    const g = new T.Group();
    const lg = addCyl(g, 0.34, 0.36, 5.6, 10, stdMat(0x6d4528, 0.92, 0.03), 0, 0.35, 0, true);
    lg.rotation.z = Math.PI / 2;
    return g;
  }

  function createRoadblockProp() {
    const g = new T.Group();
    addBox(g, 4.4, 0.95, 0.65, stdMat(0x94a3b8, 0.85, 0.05), 0, 0.48, 0, true);
    addBox(g, 4.45, 0.25, 0.72, stdMat(0xef4444, 0.35, 0.1, null, { emissive: 0xdc2626, emissiveIntensity: 0.55 }), 0, 0.82, 0, false);
    addSphere(g, 0.16, 8, 6, stdMat(0xf59e0b, 0.2, 0.2, null, { emissive: 0xf59e0b, emissiveIntensity: 1.5 }), -1.8, 1.12, 0, false);
    addSphere(g, 0.16, 8, 6, stdMat(0x38bdf8, 0.2, 0.2, null, { emissive: 0x38bdf8, emissiveIntensity: 1.5 }), 1.8, 1.12, 0, false);
    return g;
  }

  // 4G. 5-Star Police Pursuit Helicopter + Night Searchlight Cone
  function createHelicopter({ color = 0x0f172a, stripe = 0x38bdf8 } = {}) {
    const g = new T.Group();
    const mHull = stdMat(color, 0.28, 0.62);
    const mStripe = stdMat(stripe, 0.3, 0.3);
    const mGlass = new T.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.84 });
    const mMetal = stdMat(0xcbd5e1, 0.24, 0.88);

    addCapsule(g, 1.05, 2.8, 8, 12, mHull, 0, 1.4, 0.3, true).rotation.x = Math.PI / 2;
    addCapsule(g, 0.95, 1.35, 6, 10, mGlass, 0, 1.5, 1.65, false).rotation.x = Math.PI / 2;
    addBox(g, 2.15, 0.25, 2.5, mStripe, 0, 1.32, 0.15, false);
    addCyl(g, 0.16, 0.34, 4.8, 10, mHull, 0, 1.65, -3.2, false).rotation.x = Math.PI / 2;
    addBox(g, 0.14, 1.3, 0.7, mStripe, 0, 2.2, -5.3, false);

    // Landing Skids
    for (const sx of [-1.05, 1.05]) {
      addCyl(g, 0.06, 0.06, 3.6, 8, mMetal, sx, 0.16, 0.35, false).rotation.x = Math.PI / 2;
      addCyl(g, 0.05, 0.05, 0.95, 6, mMetal, sx * 0.85, 0.56, 1.2, false).rotation.z = sx < 0 ? -0.32 : 0.32;
      addCyl(g, 0.05, 0.05, 0.95, 6, mMetal, sx * 0.85, 0.56, -0.6, false).rotation.z = sx < 0 ? -0.32 : 0.32;
    }

    const mainRotor = new T.Group();
    mainRotor.position.set(0, 2.75, 0.2);
    addCyl(mainRotor, 0.14, 0.16, 0.45, 8, mMetal, 0, -0.15, 0, false);
    addBox(mainRotor, 9.2, 0.05, 0.34, stdMat(0x1e293b, 0.5, 0.5), 0, 0.05, 0, false);
    addBox(mainRotor, 0.34, 0.05, 9.2, stdMat(0x1e293b, 0.5, 0.5), 0, 0.05, 0, false);
    g.add(mainRotor);

    const tailRotor = new T.Group();
    tailRotor.position.set(0.18, 2.35, -5.45);
    addBox(tailRotor, 0.05, 1.6, 0.18, mMetal, 0, 0, 0, false);
    g.add(tailRotor);

    const strobeL = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
    const strobeR = new T.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.5 });
    addSphere(g, 0.16, 8, 8, strobeL, -1.1, 1.35, 0.1, false);
    addSphere(g, 0.16, 8, 8, strobeR, 1.1, 1.35, 0.1, false);

    const beamMat = new T.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide });
    const beamGeo = getGeo('heli_beam', () => {
      const cg = new T.ConeGeometry(7.2, 26, 16, 1, true);
      cg.translate(0, -13, 0);
      return cg;
    });
    const spotCone = new T.Mesh(beamGeo, beamMat);
    spotCone.position.set(0, 0.65, 1.6);
    g.add(spotCone);

    return { group: g, mainRotor, tailRotor, spotCone, beamMat, strobeL, strobeR };
  }

  // 4G2. 5-Star Police Armored Tank (Rotating Turret + Cannon + Strobe Lightbar)
  function createTank() {
    const g = new T.Group();
    const mArmor = stdMat(0x1e293b, 0.55, 0.45);
    const mDark = stdMat(0x0f172a, 0.72, 0.35);
    const mTrack = stdMat(0x111827, 0.9, 0.15);
    const mAccent = stdMat(0x2563eb, 0.35, 0.45);

    // Armored Left & Right Treads + Road Wheels
    for (const sx of [-1.42, 1.42]) {
      addBox(g, 0.88, 1.05, 5.9, mTrack, sx, 0.55, 0, true);
      for (const wz of [-2.2, -1.1, 0, 1.1, 2.2]) {
        const wh = addCyl(g, 0.42, 0.42, 0.94, 10, stdMat(0x334155, 0.5, 0.6), sx, 0.48, wz, false);
        wh.rotation.z = Math.PI / 2;
      }
    }
    // Lower & Sloped Upper Hull
    addBox(g, 2.4, 0.95, 5.4, mArmor, 0, 0.85, 0, true);
    addBox(g, 2.85, 0.58, 4.9, mArmor, 0, 1.38, -0.1, true);
    addBox(g, 2.9, 0.18, 1.4, mAccent, 0, 1.48, 0.8, false);
    // Rear Engine Deck Vents
    addBox(g, 1.9, 0.2, 1.3, mDark, 0, 1.72, -1.9, false);

    // Turret Group (Independent Yaw)
    const turret = new T.Group();
    turret.position.set(0, 1.85, 0.05);
    addBox(turret, 2.1, 0.86, 2.6, mArmor, 0, 0.35, -0.15, true);
    addBox(turret, 2.16, 0.16, 2.2, mAccent, 0, 0.42, -0.15, false);
    addCyl(turret, 0.38, 0.42, 0.26, 10, mDark, -0.45, 0.86, -0.25, false);
    // Main Cannon Barrel
    const barrel = addCyl(turret, 0.12, 0.16, 3.85, 10, stdMat(0x334155, 0.35, 0.82), 0, 0.38, 2.6, true);
    barrel.rotation.x = Math.PI / 2;
    const muzzle = addBox(turret, 0.34, 0.32, 0.42, mDark, 0, 0.38, 4.45, false);
    // Police Strobe Bar on Turret Roof
    const strobeL = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
    const strobeR = new T.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.5 });
    addBox(turret, 0.42, 0.16, 0.22, strobeL, -0.28, 0.92, 0.35, false);
    addBox(turret, 0.42, 0.16, 0.22, strobeR, 0.28, 0.92, 0.35, false);
    g.add(turret);

    return { group: g, turret, muzzle, strobeL, strobeR };
  }

  // 4H. Highway Advertising Billboard & Inter-City Utility/Light Pole
  function createBillboard({ x, z, rotY = 0, texIdx = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mSteel = stdMat(0x334155, 0.38, 0.78);
    addCyl(g, 0.28, 0.34, 6.4, 10, mSteel, 0, 3.2, 0, true);
    addBox(g, 9.6, 4.8, 0.48, mSteel, 0, 7.6, 0, true);
    const bTex = tex.billboards && tex.billboards[texIdx % tex.billboards.length] ? tex.billboards[texIdx % tex.billboards.length] : null;
    const faceMat = new T.MeshStandardMaterial({
      map: bTex,
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveMap: bTex,
      emissiveIntensity: 0.32,
      roughness: 0.35,
    });
    addBox(g, 9.1, 4.3, 0.52, faceMat, 0, 7.6, 0, false);
    return {
      group: g,
      bounds: { minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55 },
    };
  }

  function createHighwayPole({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const mPole = stdMat(0x475569, 0.42, 0.76);
    addCyl(g, 0.1, 0.16, 6.2, 8, mPole, 0, 3.1, 0, false);
    addBox(g, 0.14, 0.14, 2.2, mPole, 0, 6.05, 1.0, false);
    const lampMat = new T.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd175, emissiveIntensity: 0.8 });
    addBox(g, 0.42, 0.1, 0.7, lampMat, 0, 5.95, 1.9, false);
    return {
      group: g,
      bounds: { minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 },
    };
  }

  // 4I. Large Novaterra Police HQ Precinct + Helipad (Enterable)
  function createPoliceStation({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const w = 28;
    const h = 10.2;
    const d = 20;
    const mStone = stdMat(0xdbe2ea, 0.72, 0.12, tex.cobble);
    const mDark = stdMat(0x0f172a, 0.45, 0.45);
    const mBlue = new T.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.72, roughness: 0.25 });
    const mWin = new T.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0xfde68a, emissiveIntensity: 0.12, roughness: 0.08, metalness: 0.72 });
    const mPad = stdMat(0x334155, 0.82, 0.1, tex.asphalt);

    addBox(g, 36, 0.24, 28, mPad, 0, 0.12, 0, false);
    addBox(g, w, h, d, mStone, 0, 0.24 + h / 2, 0, true);
    addBox(g, w + 0.6, 0.55, d + 0.6, mDark, 0, 0.24 + h + 0.25, 0, false);
    // Illuminated Police Banner
    addBox(g, 11.5, 1.3, 0.35, mDark, 0, 8.2, d / 2 + 0.25, false);
    addBox(g, 10.6, 0.85, 0.4, mBlue, 0, 8.2, d / 2 + 0.28, false);
    // Roof Helipad Circle + H
    addCyl(g, 6.2, 6.4, 0.22, 24, mDark, -5.5, 0.24 + h + 0.6, -1.5, false);
    addBox(g, 0.7, 0.26, 4.4, stdMat(0xfacc15, 0.3, 0.2), -7.1, 0.24 + h + 0.62, -1.5, false);
    addBox(g, 0.7, 0.26, 4.4, stdMat(0xfacc15, 0.3, 0.2), -3.9, 0.24 + h + 0.62, -1.5, false);
    addBox(g, 3.2, 0.26, 0.7, stdMat(0xfacc15, 0.3, 0.2), -5.5, 0.24 + h + 0.62, -1.5, false);

    // Entrance Canopy + Double Doors
    addBox(g, 6.5, 0.35, 3.2, mDark, 0, 3.55, d / 2 + 1.5, false);
    addCyl(g, 0.16, 0.18, 3.4, 8, mDark, -2.6, 1.75, d / 2 + 2.6, false);
    addCyl(g, 0.16, 0.18, 3.4, 8, mDark, 2.6, 1.75, d / 2 + 2.6, false);
    const doorPivot = new T.Group();
    doorPivot.position.set(-1.1, 1.55, d / 2 + 0.08);
    addBox(doorPivot, 2.2, 2.8, 0.22, mWin, 1.1, 0, 0, false);
    g.add(doorPivot);

    // Windows 1F & 2F
    for (const wy of [2.5, 6.4]) {
      for (let wx = -10; wx <= 10; wx += 4) {
        if (wy < 4 && Math.abs(wx) < 3) continue;
        addBox(g, 2.3, 1.4, 0.18, mWin, wx, wy, d / 2 + 0.06, false);
        addBox(g, 2.3, 1.4, 0.18, mWin, wx, wy, -d / 2 - 0.06, false);
      }
    }

    const localDoorZ = d / 2 + 1.8;
    const doorWorld = new T.Vector3(x + Math.sin(rotY) * localDoorZ, 0, z + Math.cos(rotY) * localDoorZ);
    const exitVec = new T.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    return {
      group: g,
      winMat: mWin,
      doorPivot,
      doorWorld,
      exitVec,
      bounds: { minX: x - w / 2 - 0.5, maxX: x + w / 2 + 0.5, minZ: z - d / 2 - 0.5, maxZ: z + d / 2 + 0.5 },
      signLabel: 'Novaterra Police HQ',
    };
  }

  // 4J. State Prison Complex (Compound Walls + Guard Towers + Enterable Cellblock)
  function createPrisonComplex({ x, z, rotY = 0 }) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const mConc = stdMat(0x94a3b8, 0.9, 0.08, tex.cobble);
    const mSteel = stdMat(0x334155, 0.45, 0.65);
    const mOrange = new T.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.45 });
    const mWin = new T.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xfef08a, emissiveIntensity: 0.15 });

    addBox(g, 36, 0.18, 28, stdMat(0x475569, 0.88, 0.04, tex.asphalt), 0, 0.09, 0, false);
    // Main Cellblock Building
    addBox(g, 20, 7.6, 12, mConc, 0, 3.8, -4.5, true);
    addBox(g, 20.6, 0.45, 12.6, mSteel, 0, 7.8, -4.5, false);
    addBox(g, 8.2, 1.0, 0.3, mOrange, 0, 6.2, 1.65, false);
    for (let wx = -7; wx <= 7; wx += 3.5) {
      if (Math.abs(wx) < 2) continue;
      addBox(g, 1.6, 1.1, 0.18, mWin, wx, 2.5, 1.56, false);
      addBox(g, 1.6, 1.1, 0.18, mWin, wx, 5.0, 1.56, false);
    }

    const doorPivot = new T.Group();
    doorPivot.position.set(-0.9, 1.5, 1.58);
    addBox(doorPivot, 1.8, 2.8, 0.24, mSteel, 0.9, 0, 0, false);
    g.add(doorPivot);

    // Perimeter Security Walls + Corner Guard Towers
    addBox(g, 34, 4.6, 0.8, mConc, 0, 2.3, -13.2, true);
    addBox(g, 0.8, 4.6, 26, mConc, -16.8, 2.3, 0, true);
    addBox(g, 0.8, 4.6, 26, mConc, 16.8, 2.3, 0, true);
    addBox(g, 12.5, 4.6, 0.8, mConc, -10.5, 2.3, 13.2, true);
    addBox(g, 12.5, 4.6, 0.8, mConc, 10.5, 2.3, 13.2, true);
    for (const tx of [-16.2, 16.2]) {
      addBox(g, 3.2, 8.2, 3.2, mConc, tx, 4.1, 12.6, true);
      addBox(g, 3.8, 0.45, 3.8, mSteel, tx, 8.4, 12.6, false);
      addBox(g, 2.6, 1.2, 2.6, mWin, tx, 7.2, 12.6, false);
    }

    const doorWorld = new T.Vector3(x, 0, z + 3.2);
    const exitVec = new T.Vector3(0, 0, 1);
    return {
      group: g,
      winMat: mWin,
      doorPivot,
      doorWorld,
      exitVec,
      yardSpawn: new T.Vector3(x, 0, z + 7.5),
      colliders: [
        { minX: x - 10.3, maxX: x + 10.3, minZ: z - 10.8, maxZ: z + 1.8 },
        { minX: x - 17.4, maxX: x + 17.4, minZ: z - 13.8, maxZ: z - 12.5 },
        { minX: x - 17.4, maxX: x - 16.2, minZ: z - 13.4, maxZ: z + 13.4 },
        { minX: x + 16.2, maxX: x + 17.4, minZ: z - 13.4, maxZ: z + 13.4 },
        { minX: x - 17.4, maxX: x - 4.0, minZ: z + 12.5, maxZ: z + 13.8 },
        { minX: x + 4.0, maxX: x + 17.4, minZ: z + 12.5, maxZ: z + 13.8 },
      ],
      signLabel: 'Novaterra State Prison',
    };
  }

  // 5. Spacious Multi-Floor Enterable Interiors (All houses/buildings + 2nd Floor Walkable Decks!)
  function createInteriorZone(kind, originX, originZ) {
    const g = new T.Group();
    g.position.set(originX, 0, originZ);
    g.visible = false;

    const hasUpperFloor = (
      kind === 'home' ||
      kind === 'house_multi' ||
      kind === 'tower_multi' ||
      kind === 'police_hq' ||
      kind === 'prison_block' ||
      kind === 'cityhall' ||
      kind === 'skyscraper'
    );
    const W = (kind === 'police_hq' || kind === 'prison_block') ? 26 : (kind === 'home' || kind === 'cinema') ? 24 : 20;
    const D = (kind === 'police_hq' || kind === 'prison_block') ? 20 : (kind === 'home' || kind === 'cinema') ? 20 : 16;
    const H = hasUpperFloor ? 8.8 : (kind === 'cinema' ? 6.2 : 4.8);
    const floor2Y = 4.2;

    const mWood = stdMat(0x9a6b44, 0.72, 0.05, tex.woodPlanks);
    const mTile = stdMat(0xe5eaee, 0.45, 0.08, tex.marbleTile);
    const mWallColor = kind === 'cinema' ? 0x1e1b3a : kind === 'prison_block' ? 0xcbd5e1 : kind === 'police_hq' ? 0xe2e8f0 : 0xf3ede2;
    const mWall = stdMat(mWallColor, 0.88, 0.02, kind === 'cinema' ? null : tex.plaster);
    const mWallAccent = stdMat(0x3a5a6b, 0.82, 0.04);
    const mCeiling = stdMat(kind === 'cinema' ? 0x0f172a : 0xe8e2d8, 0.9, 0.02);
    const mBeam = stdMat(0x5a3d28, 0.8, 0.04);
    const mMetal = stdMat(0x334155, 0.45, 0.65);

    addBox(g, W, 0.25, D, (kind === 'shop' || kind === 'police_hq' || kind === 'tower_multi') ? mTile : kind === 'cinema' ? stdMat(0x7f1d1d, 0.9, 0.02) : mWood, 0, -0.125, 0, false);
    addBox(g, W, 0.3, D, mCeiling, 0, H + 0.15, 0, false);
    for (let bx = -W / 2 + 3; bx < W / 2; bx += 4) addBox(g, 0.35, 0.28, D - 0.4, mBeam, bx, H - 0.14, 0, false);

    addBox(g, W, H, 0.4, mWall, 0, H / 2, -D / 2, false);
    addBox(g, W, H, 0.4, mWall, 0, H / 2, D / 2, false);
    addBox(g, 0.4, H, D, mWall, -W / 2, H / 2, 0, false);
    addBox(g, 0.4, H, D, mWall, W / 2, H / 2, 0, false);

    const roomLight1 = new T.PointLight(kind === 'cinema' ? 0x818cf8 : 0xffe8c6, kind === 'cinema' ? 1.15 : 1.75, 42, 1.0);
    roomLight1.position.set(0, H - 0.7, 0);
    g.add(roomLight1);
    if (hasUpperFloor) {
      const upperLight = new T.PointLight(0xfff1d6, 1.1, 28, 1.1);
      upperLight.position.set(0, floor2Y + 3.2, -D * 0.28);
      g.add(upperLight);
    }

    const exitMat = new T.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.65 });
    addBox(g, 1.9, 2.7, 0.24, mBeam, 0, 1.35, D / 2 - 0.15, false);
    const exitDoorPivot = new T.Group();
    exitDoorPivot.position.set(-0.75, 1.24, D / 2 - 0.16);
    addBox(exitDoorPivot, 1.5, 2.45, 0.26, stdMat(0x7c4e2d, 0.75, 0.05), 0.75, 0, 0, false);
    g.add(exitDoorPivot);
    addBox(g, 1.7, 0.05, 1.1, exitMat, 0, 0.025, D / 2 - 1.0, false);

    const interactables = [{ name: 'Exit to City', x: originX, z: originZ + D / 2 - 1.2, r: 2.2, type: 'exit_interior' }];
    const colliders = [];
    const stairRegions = [];
    const upperDecks = [];
    let fireLight = null;
    let tvScreen = null;
    let cinemaScreen = null;

    // Shared 2nd-floor Mezzanine + Walkable Staircase Builder (glowing entry strip + smooth ramp!)
    function addSecondFloor(stairX, stairZStart, stairZEnd, deckMinZ, deckMaxZ, isSteel = false) {
      const matFloor = isSteel ? mTile : mWood;
      const matStep = isSteel ? mMetal : mBeam;
      const steps = 14;
      const zSpan = stairZEnd - stairZStart;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        addBox(g, 2.7, 0.26, Math.abs(zSpan) / steps + 0.22, matStep, stairX, t * floor2Y - 0.13, stairZStart + t * zSpan, false);
      }
      // Clear illuminated green entry indicator strip at foot of stairs so player always sees upstairs path
      addBox(g, 2.4, 0.06, 0.85, exitMat, stairX, 0.03, stairZStart + (zSpan < 0 ? 0.55 : -0.55), false);
      // Side handrails along staircase
      const railMat = isSteel ? mMetal : mBeam;
      const stairLen = Math.hypot(zSpan, floor2Y);
      const stairAng = Math.atan2(floor2Y, Math.abs(zSpan));
      for (const sxOff of [-1.4, 1.4]) {
        const hr = addBox(g, 0.1, 0.12, stairLen, railMat, stairX + sxOff, floor2Y * 0.5 + 0.85, (stairZStart + stairZEnd) * 0.5, false);
        hr.rotation.x = zSpan < 0 ? -stairAng : stairAng;
      }

      const deckD = deckMaxZ - deckMinZ;
      const deckCz = (deckMinZ + deckMaxZ) * 0.5;
      addBox(g, W - 0.6, 0.26, deckD, matFloor, 0, floor2Y - 0.13, deckCz, false);
      // Protective Railing (leave generous 3.2m opening at top of stairs)
      const gapL = stairX - 1.65;
      const gapR = stairX + 1.65;
      const leftEdge = -(W / 2 - 0.4);
      const rightEdge = W / 2 - 0.4;
      if (gapL > leftEdge + 0.4) {
        addBox(g, gapL - leftEdge, 0.9, 0.16, railMat, (gapL + leftEdge) * 0.5, floor2Y + 0.45, deckMaxZ - 0.12, false);
      }
      if (rightEdge > gapR + 0.4) {
        addBox(g, rightEdge - gapR, 0.9, 0.16, railMat, (rightEdge + gapR) * 0.5, floor2Y + 0.45, deckMaxZ - 0.12, false);
      }

      stairRegions.push({
        minX: originX + stairX - 1.55,
        maxX: originX + stairX + 1.55,
        startZ: originZ + stairZStart,
        endZ: originZ + stairZEnd,
        topY: floor2Y,
      });
      upperDecks.push({
        minX: originX - W / 2 + 0.45,
        maxX: originX + W / 2 - 0.45,
        minZ: originZ + deckMinZ,
        maxZ: originZ + deckMaxZ,
        y: floor2Y,
        stairMinX: originX + stairX - 1.65,
        stairMaxX: originX + stairX + 1.65,
      });
    }

    if (kind === 'home') {
      addBox(g, 0.35, floor2Y, 6.2, mWallAccent, -2.5, floor2Y / 2, -6.9, false);
      addBox(g, 0.35, floor2Y, 5.2, mWallAccent, -2.5, floor2Y / 2, 3.2, false);
      addBox(g, 0.35, 1.3, 4.4, mWallAccent, -2.5, floor2Y - 0.65, -1.6, false);
      addBox(g, 6.5, floor2Y, 0.35, mWall, -8.5, floor2Y / 2, 2.2, false);
      addBox(g, 1.8, floor2Y, 0.35, mWall, -3.4, floor2Y / 2, 2.2, false);
      addBox(g, 1.6, 1.3, 0.35, mWall, -4.8, floor2Y - 0.65, 2.2, false);
      addBox(g, 10.5, 0.04, 8.2, mTile, 6.2, 0.02, -5.6, false);
      addBox(g, 9.2, 0.04, 7.4, mTile, -7.2, 0.02, 6.0, false);

      // Walkable Staircase & 2F Mezzanine
      addSecondFloor(1.2, 6.0, -0.6, -9.6, -0.6, false);
      // 2F Penthouse Lounge & Safe
      addBox(g, 4.4, 0.06, 3.4, stdMat(0x6366f1, 0.85, 0.05), 5.6, floor2Y + 0.03, -5.2, false);
      addBox(g, 3.4, 0.68, 1.2, stdMat(0x334155, 0.8, 0.05), 5.6, floor2Y + 0.34, -7.5, false);
      addBox(g, 1.3, 1.35, 1.0, mMetal, -8.5, floor2Y + 0.68, -7.8, false);
      addBox(g, 2.8, 0.45, 2.1, mBeam, -4.8, floor2Y + 0.225, -5.2, false);
      addBox(g, 2.6, 0.28, 1.9, stdMat(0x10b981, 0.85, 0.05), -4.8, floor2Y + 0.56, -5.2, false);

      addBox(g, 6.4, 0.04, 4.6, stdMat(0xb91c1c, 0.92, 0.02), 5.6, 0.02, 3.6, false);
      const mSofa = stdMat(0x334155, 0.85, 0.05);
      const mCushion = stdMat(0xf59e0b, 0.8, 0.05);
      addCapsule(g, 0.34, 3.6, 6, 10, mSofa, 5.6, 0.28, 1.5, false).rotation.z = Math.PI / 2;
      addBox(g, 4.2, 0.72, 0.3, mSofa, 5.6, 0.72, 1.02, false);
      addCapsule(g, 0.34, 2.6, 6, 10, mSofa, 8.2, 0.28, 2.5, false).rotation.x = Math.PI / 2;
      addSphere(g, 0.32, 8, 8, mCushion, 4.5, 0.66, 1.32, false).scale.set(1.2, 1, 0.6);
      addSphere(g, 0.32, 8, 8, mCushion, 6.5, 0.66, 1.32, false).scale.set(1.2, 1, 0.6);
      addBox(g, 2.1, 0.38, 1.15, mBeam, 5.4, 0.19, 3.4, false);
      addBox(g, 1.9, 0.06, 0.95, stdMat(0xbae6fd, 0.1, 0.6), 5.4, 0.41, 3.4, false);

      addBox(g, 0.7, 0.7, 3.4, mBeam, 11.2, 0.35, 3.6, false);
      addBox(g, 0.16, 1.65, 2.8, stdMat(0x0f172a, 0.25, 0.5), 11.45, 1.75, 3.6, false);
      tvScreen = new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 });
      addBox(g, 0.18, 1.4, 2.55, tvScreen, 11.35, 1.75, 3.6, false);

      addBox(g, 1.2, 2.6, 2.4, stdMat(0x78716c, 0.9, 0.05, tex.brick), 11.3, 1.3, -0.4, false);
      addBox(g, 0.7, 0.9, 1.2, stdMat(0x18181b, 0.95, 0), 10.9, 0.55, -0.4, false);
      addSphere(g, 0.26, 8, 8, new T.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff4500, emissiveIntensity: 1.4 }), 10.95, 0.35, -0.4, false);
      fireLight = new T.PointLight(0xff7b24, 1.4, 10, 1.8);
      fireLight.position.set(9.8, 0.9, -0.4);
      g.add(fireLight);

      const mCab = stdMat(0xf8fafc, 0.4, 0.12);
      const mCounter = stdMat(0x1e293b, 0.3, 0.35);
      addBox(g, 6.2, 0.95, 1.0, mCab, 5.2, 0.475, -9.2, false);
      addBox(g, 6.3, 0.08, 1.08, mCounter, 5.2, 0.98, -9.2, false);
      addBox(g, 1.25, 2.6, 1.15, stdMat(0xcbd5e1, 0.25, 0.8), 10.4, 1.3, -9.1, false);
      addBox(g, 2.8, 0.1, 1.65, mBeam, 5.2, 0.88, -5.0, false);

      addBox(g, 3.0, 0.45, 2.4, mBeam, -9.4, 0.225, -5.8, false);
      addBox(g, 2.8, 0.32, 2.2, stdMat(0xf1f5f9, 0.85, 0.02), -9.4, 0.58, -5.8, false);
      addBox(g, 2.0, 0.28, 2.24, stdMat(0x2563eb, 0.85, 0.03), -8.9, 0.61, -5.8, false);
      addBox(g, 2.2, 0.08, 0.95, mCounter, -6.4, 0.82, -0.8, false);
      addBox(g, 0.12, 0.6, 1.1, stdMat(0x60a5fa, 0.2, 0, null, { emissive: 0x3b82f6, emissiveIntensity: 0.9 }), -6.32, 1.38, -0.8, false);

      interactables.push(
        { name: 'Rest in Bed (Energy +45)', x: originX - 8.5, y: 0, z: originZ - 5.8, r: 2.8, type: 'home_bed', bedX: originX - 9.4, bedZ: originZ - 5.8 },
        { name: 'Cook Home Meal (Hunger +45)', x: originX + 5.8, y: 0, z: originZ - 7.4, r: 2.8, type: 'home_kitchen' },
        { name: 'Sit on Sofa & Watch TV (Mood +30)', x: originX + 5.6, y: 0, z: originZ + 1.9, r: 2.6, type: 'sit', seatX: originX + 5.6, seatZ: originZ + 1.65, seatY: 0.48, seatRotY: 0, mood: 30, label: 'Relaxed on the sofa watching TV! Mood +30' },
        { name: 'Play Studio PC (Mood +25, +$25)', x: originX - 6.0, y: 0, z: originZ - 1.2, r: 2.4, type: 'home_pc' },
        { name: '2F Penthouse Lounge Sofa (Mood +25)', x: originX + 5.6, y: floor2Y, z: originZ - 6.2, r: 2.8, type: 'sit', seatX: originX + 5.6, seatZ: originZ - 7.1, seatY: floor2Y + 0.56, seatRotY: 0, mood: 25, label: 'Relaxing in the 2F Penthouse Lounge!' },
        { name: '2F Home Vault (+$60 Daily Bonus)', x: originX - 8.5, y: floor2Y, z: originZ - 6.6, r: 2.6, type: 'home_pc' }
      );
      colliders.push(
        { minX: originX - 2.75, maxX: originX - 2.25, minZ: originZ - 10, maxZ: originZ - 3.8, maxY: floor2Y },
        { minX: originX - 2.75, maxX: originX - 2.25, minZ: originZ + 0.6, maxZ: originZ + 5.8, maxY: floor2Y },
        { minX: originX - 11.8, maxX: originX - 5.3, minZ: originZ + 1.95, maxZ: originZ + 2.45, maxY: floor2Y }
      );
    } else if (kind === 'house_multi') {
      addSecondFloor(-6.8, 4.5, -1.5, -7.6, -1.5, false);
      addBox(g, 5.4, 0.04, 3.8, stdMat(0xd97706, 0.9, 0.02), 3.6, 0.02, 1.5, false);
      addBox(g, 3.6, 0.72, 1.1, stdMat(0x334155, 0.85, 0.05), 3.6, 0.36, -0.2, false);
      addBox(g, 2.2, 0.42, 1.1, mBeam, 3.6, 0.21, 1.8, false);
      addBox(g, 0.2, 1.3, 2.2, stdMat(0x0f172a, 0.2, 0.5), 9.4, 1.55, 1.5, false);
      addBox(g, 2.8, 0.45, 2.1, mBeam, 4.5, floor2Y + 0.225, -4.8, false);
      addBox(g, 2.6, 0.28, 1.9, stdMat(0x38bdf8, 0.85, 0.03), 4.5, floor2Y + 0.56, -4.8, false);
      addBox(g, 2.4, 0.78, 1.0, mBeam, -2.5, floor2Y + 0.39, -5.8, false);
      interactables.push(
        { name: 'Sit on Living Room Sofa (Mood +20)', x: originX + 3.6, y: 0, z: originZ + 0.8, r: 2.6, type: 'sit', seatX: originX + 3.6, seatZ: originZ, seatY: 0.48, seatRotY: 0, mood: 20, label: 'Chilling in the residence lounge!' },
        { name: 'Rest on 2F Suite Bed (Energy +40)', x: originX + 4.5, y: floor2Y, z: originZ - 3.6, r: 2.8, type: 'home_bed', bedX: originX + 4.5, bedZ: originZ - 4.8 }
      );
    } else if (kind === 'tower_multi') {
      addSecondFloor(-6.5, 4.5, -1.5, -7.6, -1.5, true);
      addBox(g, 5.2, 1.05, 1.2, stdMat(0x0f172a, 0.3, 0.5), 3.4, 0.525, -1.2, false);
      addBox(g, 3.4, floor2Y, 0.2, mMetal, 0, floor2Y / 2, -5.8, false);
      addBox(g, 2.8, 2.5, 0.2, stdMat(0x38bdf8, 0.15, 0.85, null, { emissive: 0x0284c7, emissiveIntensity: 0.35 }), 0, 1.35, -5.65, false);
      addBox(g, 3.6, 0.82, 1.4, mBeam, 4.2, floor2Y + 0.41, -4.8, false);
      addBox(g, 3.2, 0.72, 1.2, stdMat(0x1e293b, 0.8, 0.05), -2.5, floor2Y + 0.36, -5.2, false);
      interactables.push(
        { name: 'Take High-Speed Lift to Rooftop', x: originX, y: 0, z: originZ - 3.8, r: 3.0, type: 'skyscraper_up' },
        { name: '2F Executive Desk (Work Shift +$45)', x: originX + 4.2, y: floor2Y, z: originZ - 3.4, r: 2.8, type: 'home_pc' }
      );
    } else if (kind === 'police_hq') {
      addSecondFloor(-9.5, 5.8, -1.8, -9.6, -1.8, true);
      addBox(g, 8.2, 1.1, 1.3, stdMat(0x1e3a8a, 0.45, 0.25), 0, 0.55, 2.2, false);
      // Armory Weapons Locker
      addBox(g, 4.2, 2.6, 1.2, mMetal, 8.2, 1.3, 1.5, false);
      addBox(g, 3.8, 0.5, 1.25, new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.6 }), 8.2, 2.9, 1.5, false);
      const chief = createCharacter({ gender: 'male', shirt: 0x1e3a8a, pants: 0x0f172a, cap: 0x1e3a8a });
      chief.group.position.set(0, 0, 0.8);
      g.add(chief.group);
      // 2F Briefing Table & Chief's Desk
      addBox(g, 6.2, 0.85, 2.4, mBeam, 2.5, floor2Y + 0.425, -5.5, false);
      addBox(g, 3.4, 0.85, 1.4, mBeam, -5.5, floor2Y + 0.425, -6.8, false);
      interactables.push(
        { name: 'Police Armory & Gun Locker (Buy Weapons/Ammo)', x: originX + 8.2, y: 0, z: originZ + 3.2, r: 3.2, type: 'gun_shop' },
        { name: 'Speak with Precinct Captain', x: originX, y: 0, z: originZ + 4.0, r: 3.0, type: 'npc', npcName: 'Captain Vance', npcRole: 'Police Chief' },
        { name: '2F Detective Case Board (+$50 Tip Reward)', x: originX + 2.5, y: floor2Y, z: originZ - 3.6, r: 3.0, type: 'home_pc' }
      );
    } else if (kind === 'prison_block') {
      addSecondFloor(-9.2, 5.5, -1.8, -9.6, -1.8, true);
      // 1F & 2F Cell Bars
      for (const flY of [0, floor2Y]) {
        for (let cx = -6; cx <= 8; cx += 4.5) {
          addBox(g, 4.2, 3.4, 0.25, mMetal, cx, flY + 1.7, -5.8, false);
          addBox(g, 2.2, 0.48, 1.1, mBeam, cx, flY + 0.24, -7.8, false);
          addBox(g, 2.0, 0.22, 1.0, stdMat(0xf97316, 0.85, 0.02), cx, flY + 0.56, -7.8, false);
        }
      }
      const warden = createCharacter({ gender: 'male', shirt: 0x1e3a8a, pants: 0x0f172a, cap: 0x1e3a8a });
      warden.group.position.set(8.5, 0, 3.8);
      warden.group.rotation.y = -Math.PI / 2;
      g.add(warden.group);
      interactables.push(
        { name: 'Warden Desk (Pay Bail / Sentence Status)', x: originX + 6.5, y: 0, z: originZ + 3.8, r: 3.2, type: 'prison_desk' },
        { name: 'Rest on Cell Bunk (Skip Sentence)', x: originX + 3.0, y: 0, z: originZ - 4.5, r: 3.2, type: 'prison_bunk' }
      );
    } else if (kind === 'shop') {
      const mShelf = stdMat(0x475569, 0.6, 0.3);
      const colors = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7];
      for (const ax of [-4.5, 0, 4.5]) {
        addBox(g, 1.2, 2.2, 7.0, mShelf, ax, 1.1, -1.2, false);
        for (let i = 0; i < 6; i++) {
          const itemMat = stdMat(colors[(i + Math.abs(Math.round(ax))) % colors.length], 0.5, 0.1);
          addBox(g, 1.34, 0.36, 0.72, itemMat, ax, 1.0 + (i % 2) * 0.65, -3.6 + i * 1.1, false);
        }
        colliders.push({ minX: originX + ax - 0.8, maxX: originX + ax + 0.8, minZ: originZ - 4.9, maxZ: originZ + 2.5 });
      }
      addBox(g, 14, 2.7, 1.1, stdMat(0x0284c7, 0.25, 0.4, null, { emissive: 0x0369a1, emissiveIntensity: 0.35 }), 0, 1.35, -7.2, false);
      addBox(g, 4.4, 1.05, 1.1, stdMat(0x1e293b, 0.5, 0.2), -5.6, 0.525, 4.8, false);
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
      addBox(g, 7.6, 1.1, 1.3, mBar, 0, 0.55, -5.2, false);
      addBox(g, 1.5, 0.75, 0.9, stdMat(0xcbd5e1, 0.2, 0.85), -1.8, 1.48, -5.2, false);
      addBox(g, 2.2, 0.65, 0.9, stdMat(0xbae6fd, 0.15, 0.4, null, { emissive: 0xfef08a, emissiveIntensity: 0.25 }), 1.5, 1.42, -5.2, false);
      const barista = createCharacter({ gender: 'male', shirt: 0x78350f, cap: 0x1e293b });
      barista.group.position.set(0, 0, -6.4);
      g.add(barista.group);
      for (const [tx, tz] of [[-5.5, -0.5], [5.5, -0.5], [-5.5, 4.0], [5.5, 4.0]]) {
        addCyl(g, 0.85, 0.85, 0.08, 14, mBar, tx, 0.86, tz, false);
        addCyl(g, 0.09, 0.12, 0.84, 8, stdMat(0x1f2937, 0.4, 0.7), tx, 0.42, tz, false);
        addCyl(g, 0.28, 0.28, 0.48, 10, stdMat(0xb45309, 0.75, 0.05), tx - 1.2, 0.24, tz, false);
        addCyl(g, 0.28, 0.28, 0.48, 10, stdMat(0xb45309, 0.75, 0.05), tx + 1.2, 0.24, tz, false);
        addCyl(g, 0.15, 0.4, 0.35, 12, stdMat(0xfbbf24, 0.3, 0.4, null, { emissive: 0xf59e0b, emissiveIntensity: 0.7 }), tx, 3.2, tz, false);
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
        addCyl(g, 0.05, 0.05, 1.7, 6, mChrome, rx - 1.4, 0.85, rz, false);
        addCyl(g, 0.05, 0.05, 1.7, 6, mChrome, rx + 1.4, 0.85, rz, false);
        addBox(g, 3.0, 0.08, 0.08, mChrome, rx, 1.7, rz, false);
        for (let i = 0; i < 5; i++) addBox(g, 0.36, 0.85, 0.24, stdMat(rackColors[i], 0.75, 0.05), rx - 1.0 + i * 0.5, 1.25, rz, false);
        colliders.push({ minX: originX + rx - 1.6, maxX: originX + rx + 1.6, minZ: originZ + rz - 0.5, maxZ: originZ + rz + 0.5 });
      }
      for (const [mx, shirtCol, gen] of [[-2.4, 0xf43f5e, 'female'], [2.4, 0x3b82f6, 'male']]) {
        addCyl(g, 0.7, 0.75, 0.35, 14, stdMat(0xf8fafc, 0.4, 0.1), mx, 0.175, -5.8, false);
        const man = createCharacter({ gender: gen, shirt: shirtCol, pants: 0x0f172a, cap: gen === 'male' ? 0xfacc15 : null });
        man.group.position.set(mx, 0.35, -5.8);
        g.add(man.group);
      }
      addBox(g, 0.12, 2.8, 3.6, stdMat(0xdbeafe, 0.05, 0.95), 9.65, 1.5, 1.5, false);
      addBox(g, 4.2, 1.05, 1.1, stdMat(0x1e293b, 0.4, 0.25), 5.2, 0.525, 4.6, false);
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
      addBox(g, 16.5, 5.0, 0.35, stdMat(0x090d16, 0.3, 0.4), 0, 3.2, -9.5, false);
      cinemaScreen = new T.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x3b82f6, emissiveIntensity: 1.0, roughness: 0.2 });
      addBox(g, 15.2, 4.2, 0.42, cinemaScreen, 0, 3.2, -9.4, false);
      const mSeat = stdMat(0xdc2626, 0.8, 0.05);
      const mStep = stdMat(0x1e1b2e, 0.85, 0.05);
      for (let row = 0; row < 3; row++) {
        const rz = -1.5 + row * 2.6;
        const ry = row * 0.42;
        addBox(g, 14.5, ry + 0.15, 2.2, mStep, 0, ry / 2, rz, false);
        for (let sx = -5.6; sx <= 5.6; sx += 1.6) {
          if (Math.abs(sx) < 0.9) continue;
          addBox(g, 1.1, 0.5, 0.9, mSeat, sx, ry + 0.38, rz, false);
          addBox(g, 1.1, 0.85, 0.25, mSeat, sx, ry + 0.72, rz + 0.35, false);
        }
        colliders.push({ minX: originX - 7.0, maxX: originX - 1.1, minZ: originZ + rz - 0.6, maxZ: originZ + rz + 0.6 });
        colliders.push({ minX: originX + 1.1, maxX: originX + 7.0, minZ: originZ + rz - 0.6, maxZ: originZ + rz + 0.6 });
      }
      addBox(g, 4.2, 1.05, 1.2, stdMat(0x1e293b, 0.4, 0.25), 6.8, 0.525, 6.2, false);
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
      addSecondFloor(6.4, 4.4, -1.6, -7.6, -1.6, true);
      addBox(g, 14, 0.04, 10, mTile, 0, 0.02, 0, false);
      addBox(g, 8.2, 1.1, 1.4, stdMat(0x1e3a8a, 0.5, 0.2), 0, 0.55, -4.5, false);
      addBox(g, 1.4, 0.85, 0.7, stdMat(0xfacc15, 0.3, 0.4), -1.8, 1.5, -4.5, false);
      addBox(g, 2.2, 1.5, 0.15, stdMat(0x2563eb, 0.4, 0.2), 0, 2.8, -7.7, false);
      // 2F Mayor's Balcony & Council Desk
      addBox(g, 5.2, 0.85, 1.6, mBeam, -2.2, floor2Y + 0.425, -4.8, false);
      addBox(g, 1.8, 0.5, 1.2, stdMat(0x1e3a8a, 0.7, 0.1), -2.2, floor2Y + 0.25, -6.2, false);
      const clerk = createCharacter({ gender: 'female', shirt: 0x1e3a8a, pants: 0x0f172a, hair: 0x3b2820 });
      clerk.group.position.set(0, 0, -5.8);
      g.add(clerk.group);
      interactables.push(
        { name: 'City Hall Permit Desk (Apply for House Permit)', x: originX, y: 0, z: originZ - 2.6, r: 3.4, type: 'cityhall_desk' },
        { name: 'Sit in City Hall Waiting Lounge', x: originX - 6.0, y: 0, z: originZ + 1.5, r: 2.4, type: 'sit', seatX: originX - 6.0, seatZ: originZ + 1.5, seatY: 0.48, seatRotY: Math.PI / 2, mood: 8, label: 'Waiting in City Hall lobby.' },
        { name: '2F Mayor Council Desk (+$40 Civic Bonus)', x: originX - 2.2, y: floor2Y, z: originZ - 3.6, r: 2.8, type: 'home_pc' }
      );
      addBox(g, 1.2, 0.46, 3.2, stdMat(0x334155, 0.75, 0.05), -6.2, 0.23, 1.5, false);
    } else if (kind === 'skyscraper') {
      addSecondFloor(-6.4, 4.4, -1.6, -7.6, -1.6, true);
      addBox(g, 16, 0.04, 12, mTile, 0, 0.02, 0, false);
      addBox(g, 5.2, 1.05, 1.2, stdMat(0x0f172a, 0.3, 0.5), -3.5, 0.525, -2.5, false);
      const mGold = stdMat(0xf59e0b, 0.25, 0.85);
      addBox(g, 3.4, H, 0.2, stdMat(0x334155, 0.4, 0.6), -1.7, H / 2, -5.8, false);
      addBox(g, 3.4, H, 0.2, stdMat(0x334155, 0.4, 0.6), 1.7, H / 2, -5.8, false);
      addBox(g, 3.4, 2.9, 0.14, mGold, 0, 1.45, -4.4, false);
      addBox(g, 2.6, 2.5, 0.2, stdMat(0x38bdf8, 0.15, 0.85, null, { emissive: 0x0284c7, emissiveIntensity: 0.35 }), 0, 1.35, -4.34, false);
      // 2F Mezzanine Sky Lounge
      addBox(g, 4.6, 0.82, 1.4, mBeam, 4.2, floor2Y + 0.41, -4.8, false);
      interactables.push(
        { name: 'Take Elevator to 40F Skydeck Observatory', x: originX, y: 0, z: originZ - 3.0, r: 3.2, type: 'skyscraper_up' },
        { name: 'Reception Concierge', x: originX - 3.5, y: 0, z: originZ - 0.8, r: 2.6, type: 'npc', npcName: 'SkyTower Concierge', npcRole: 'Building Manager' },
        { name: '2F Executive Lounge (+$45 Bonus)', x: originX + 4.2, y: floor2Y, z: originZ - 3.4, r: 2.8, type: 'home_pc' }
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
      stairRegions,
      upperDecks,
      fireLight,
      tvScreen,
      cinemaScreen,
    };
  }

  // === ICONIC LANDMARK 1: NOVA-TOWER (Eiffel-Inspired Lattice Steel Tower, 88m Tall!) ===
  function createNovaTower({ x = 84, z = -84 } = {}) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    const mIron = stdMat(0x8d6e52, 0.42, 0.72); // classic warm Eiffel bronze-iron
    const mIronDark = stdMat(0x4b3828, 0.5, 0.65);
    const mStone = stdMat(0x64748b, 0.84, 0.06, tex.cobble);
    const mDeck = stdMat(0x334155, 0.62, 0.35);
    const mGlass = new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.75, transparent: true, opacity: 0.45 });
    const mGold = stdMat(0xfbbf24, 0.25, 0.78, null, { emissive: 0xd97706, emissiveIntensity: 0.45 });

    // Landscaped circular/octagonal plaza base
    addCyl(g, 20.5, 21.5, 0.36, 16, mStone, 0, 0.18, 0, false);
    addCyl(g, 14.5, 14.5, 0.42, 16, stdMat(0x475569, 0.82, 0.08, tex.cobble), 0, 0.21, 0, false);

    // 4 Sweeping Curved Lattice Legs + Stone Piers (solid!)
    const colliders = [];
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const tiers = [
      { y0: 0.2, y1: 22.0, s0: 11.2, s1: 6.4, t: 2.35 },
      { y0: 22.0, y1: 44.0, s0: 5.9, s1: 3.1, t: 1.55 },
      { y0: 44.0, y1: 66.0, s0: 2.85, s1: 1.35, t: 0.92 },
    ];

    corners.forEach(([sx, sz]) => {
      // Concrete foundation pier
      addBox(g, 4.4, 2.2, 4.4, mStone, sx * 11.2, 1.1, sz * 11.2, true);
      colliders.push({
        minX: x + sx * 11.2 - 2.3,
        maxX: x + sx * 11.2 + 2.3,
        minZ: z + sz * 11.2 - 2.3,
        maxZ: z + sz * 11.2 + 2.3,
      });

      // Multi-segment curved leg beams
      tiers.forEach((tr) => {
        const segs = 4;
        for (let i = 0; i < segs; i++) {
          const a = i / segs;
          const b = (i + 1) / segs;
          const yA = tr.y0 + (tr.y1 - tr.y0) * a;
          const yB = tr.y0 + (tr.y1 - tr.y0) * b;
          const sA = tr.s0 + (tr.s1 - tr.s0) * Math.pow(a, 0.82);
          const sB = tr.s0 + (tr.s1 - tr.s0) * Math.pow(b, 0.82);
          const pA = new T.Vector3(sx * sA, yA, sz * sA);
          const pB = new T.Vector3(sx * sB, yB, sz * sB);
          const len = pA.distanceTo(pB);
          const beam = new T.Mesh(new T.BoxGeometry(tr.t * (1 - a * 0.25), len + 0.35, tr.t * (1 - a * 0.25)), i % 2 === 0 ? mIron : mIronDark);
          beam.position.copy(pA).add(pB).multiplyScalar(0.5);
          beam.lookAt(pB);
          beam.rotateX(Math.PI / 2);
          beam.castShadow = !isSoftwareGl;
          g.add(beam);
        }
      });
    });

    // Grand Arches spanning all 4 ground faces!
    for (let side = 0; side < 4; side++) {
      const archG = new T.Group();
      archG.rotation.y = (side * Math.PI) / 2;
      const arch = new T.Mesh(new T.TorusGeometry(8.6, 0.45, 8, 18, Math.PI), mIron);
      arch.position.set(0, 6.2, 8.8);
      archG.add(arch);
      g.add(archG);
    }

    // Horizontal lattice cross-girders between decks
    [12, 18, 28, 36, 52, 60].forEach((gy) => {
      const half = gy < 22 ? 9.5 - (gy / 22) * 3.1 : gy < 44 ? 6.0 - ((gy - 22) / 22) * 2.8 : 2.9 - ((gy - 44) / 22) * 1.4;
      addBox(g, half * 2.1, 0.55, 0.55, mIronDark, 0, gy, half, false);
      addBox(g, half * 2.1, 0.55, 0.55, mIronDark, 0, gy, -half, false);
      addBox(g, 0.55, 0.55, half * 2.1, mIronDark, -half, gy, 0, false);
      addBox(g, 0.55, 0.55, half * 2.1, mIronDark, half, gy, 0, false);
    });

    // 3 Panoramic Accessible Observation Decks + Safety Glass Railings
    const decks = [
      { y: 22.0, size: 15.6, label: '1st Deck (22m)' },
      { y: 44.0, size: 10.6, label: '2nd Deck (44m)' },
      { y: 66.0, size: 6.8, label: 'Top Panoramic Deck (66m)' },
    ];
    decks.forEach((dk, i) => {
      addBox(g, dk.size, 1.2, dk.size, mDeck, 0, dk.y, 0, false);
      addBox(g, dk.size + 0.55, 0.35, dk.size + 0.55, mGold, 0, dk.y - 0.45, 0, false);
      // Warm perimeter light strip
      addBox(g, dk.size + 0.4, 0.16, dk.size + 0.4, stdMat(0xfde68a, 0.2, 0.3, null, { emissive: 0xf59e0b, emissiveIntensity: 0.72 }), 0, dk.y + 0.55, 0, false);
      // Glass safety railings around deck
      const hs = dk.size / 2 - 0.15;
      addBox(g, dk.size, 1.15, 0.14, mGlass, 0, dk.y + 1.15, hs, false);
      addBox(g, dk.size, 1.15, 0.14, mGlass, 0, dk.y + 1.15, -hs, false);
      addBox(g, 0.14, 1.15, dk.size, mGlass, -hs, dk.y + 1.15, 0, false);
      addBox(g, 0.14, 1.15, dk.size, mGlass, hs, dk.y + 1.15, 0, false);
      // Small observation kiosk pavilion on Decks 1 & 2
      if (i < 2) {
        addBox(g, dk.size * 0.42, 2.8, dk.size * 0.42, mIronDark, 0, dk.y + 2.0, 0, false);
        addBox(g, dk.size * 0.46, 0.28, dk.size * 0.46, mGold, 0, dk.y + 3.45, 0, false);
      }
    });

    // Central glass elevator shaft spine + pinnacle lantern spire to 88m!
    addBox(g, 2.4, 66.5, 2.4, mGlass, 0, 33.4, 0, false);
    addBox(g, 0.22, 66.5, 0.22, mGold, -1.2, 33.4, -1.2, false);
    addBox(g, 0.22, 66.5, 0.22, mGold, 1.2, 33.4, 1.2, false);
    addCyl(g, 0.9, 1.85, 8.5, 12, mIron, 0, 70.6, 0, false);
    addSphere(g, 1.45, 14, 10, mGold, 0, 75.3, 0, false);
    addCyl(g, 0.08, 0.45, 13.0, 10, stdMat(0xf8fafc, 0.2, 0.9), 0, 82.0, 0, false);
    const beacon = addSphere(g, 0.55, 10, 8, stdMat(0xfef08a, 0.15, 0.2, null, { emissive: 0xfacc15, emissiveIntensity: 1.8 }), 0, 88.6, 0, false);

    // Base illuminated nameplate sign facing Capital road
    const signTex = makeLabelTexture('NOVA-TOWER', '#1f160e', '#fbbf24');
    const signMesh = new T.Mesh(new T.BoxGeometry(9.6, 1.85, 0.35), stdMat(0xffffff, 0.35, 0.2, signTex, { emissiveMap: signTex, emissive: 0xfde68a, emissiveIntensity: 0.45 }));
    signMesh.position.set(0, 3.8, 15.8);
    g.add(signMesh);

    return { group: g, colliders, decks, beacon, x, z };
  }

  // === ICONIC LANDMARK 2: BURJ NOVATERRA (Burj Khalifa-Inspired Spiraling Y-Wing Supertall, 118m!) ===
  function createBurjTower({ x = -92, z = -88 } = {}) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    const mGlass = new T.MeshStandardMaterial({
      color: 0x0e5e7d,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.12,
      roughness: 0.08,
      metalness: 0.88,
    });
    const mSilver = stdMat(0xcbd5e1, 0.28, 0.82);
    const mDark = stdMat(0x1e293b, 0.45, 0.6);
    const mPool = new T.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.84 });
    const mDeck = stdMat(0x1e293b, 0.42, 0.5);
    const mRail = new T.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.48 });

    // Reflecting Plaza & Circular Turquoise Fountain Lake Base
    addCyl(g, 24.5, 25.5, 0.35, 24, stdMat(0x475569, 0.82, 0.08, tex.cobble), 0, 0.175, 0, false);
    addCyl(g, 19.2, 19.2, 0.22, 24, mPool, 0, 0.28, 0, false);
    addCyl(g, 12.2, 12.6, 0.72, 18, mDark, 0, 0.36, 0, false);

    // Spiraling Y-shaped stepped setbacks rising to 96m + gleaming spire to 118m!
    const coreH = 96;
    addCyl(g, 1.35, 4.4, coreH, 12, mGlass, 0, coreH / 2 + 0.35, 0, true);
    const tiers = [
      { y: 12, h: 24, len: 11.4, w: 4.5, angOff: 0 },
      { y: 21, h: 32, len: 9.8, w: 3.9, angOff: 0.1 },
      { y: 31, h: 42, len: 8.2, w: 3.4, angOff: 0.2 },
      { y: 40, h: 52, len: 6.7, w: 2.9, angOff: 0.3 },
      { y: 50, h: 62, len: 5.2, w: 2.4, angOff: 0.4 },
      { y: 60, h: 72, len: 3.9, w: 2.0, angOff: 0.5 },
      { y: 70, h: 82, len: 2.9, w: 1.55, angOff: 0.6 },
    ];
    for (let wi = 0; wi < 3; wi++) {
      const baseAng = (wi * Math.PI * 2) / 3;
      tiers.forEach((tr, ti) => {
        const wingAng = baseAng + (ti % 2 === 0 ? 0 : tr.angOff * 0.18);
        const wingG = new T.Group();
        wingG.rotation.y = wingAng;
        const hSeg = tr.h * 0.68;
        addBox(wingG, tr.w, hSeg, tr.len, mGlass, 0, hSeg / 2 + 0.35, tr.len * 0.46, ti === 0);
        // Brushed silver rounded leading nose & floor setback collar
        addCyl(wingG, tr.w * 0.49, tr.w * 0.49, hSeg, 10, mSilver, 0, hSeg / 2 + 0.35, tr.len * 0.96, false);
        addBox(wingG, tr.w + 0.35, 0.38, tr.len + 0.5, mSilver, 0, hSeg + 0.45, tr.len * 0.46, false);
        g.add(wingG);
      });
    }

    // Horizontal gleaming silver architectural ring bands
    for (let ry = 10; ry <= 86; ry += 7.5) {
      const rad = Math.max(1.4, 8.8 - (ry / 92) * 7.1);
      addCyl(g, rad, rad, 0.28, 18, mSilver, 0, ry, 0, false);
    }

    // Accessible Exterior Sky Observation Deck Platforms (for multi-floor Elevator!)
    const decks = [
      { y: 18.0, size: 15.0, label: '12F Terrace' },
      { y: 36.0, size: 12.2, label: '24F Sky Lounge' },
      { y: 54.0, size: 9.6, label: '36F Horizon Deck' },
      { y: 72.0, size: 7.4, label: '48F Cloud Observatory' },
      { y: 88.0, size: 5.8, label: '60F At The Top!' },
    ];
    decks.forEach((dk) => {
      addCyl(g, dk.size * 0.56, dk.size * 0.56, 0.72, 18, mDeck, 0, dk.y, 0, false);
      addCyl(g, dk.size * 0.58, dk.size * 0.58, 0.16, 18, stdMat(0x38bdf8, 0.2, 0.4, null, { emissive: 0x0ea5e9, emissiveIntensity: 0.78 }), 0, dk.y + 0.28, 0, false);
      const rRing = new T.Mesh(new T.CylinderGeometry(dk.size * 0.55, dk.size * 0.55, 1.05, 18, 1, true), mRail);
      rRing.position.set(0, dk.y + 0.88, 0);
      g.add(rRing);
    });

    // Iconic needle spire reaching 118m!
    addCyl(g, 0.12, 1.25, 22.0, 12, stdMat(0xe2e8f0, 0.18, 0.92), 0, 107.0, 0, false);
    const beacon = addSphere(g, 0.65, 10, 8, stdMat(0xf87171, 0.15, 0.2, null, { emissive: 0xef4444, emissiveIntensity: 1.9 }), 0, 118.2, 0, false);

    // Grand Lobby Entrance & Nameplate facing South
    const signTex = makeLabelTexture('BURJ NOVATERRA', '#0b1929', '#38bdf8');
    const signMesh = new T.Mesh(new T.BoxGeometry(10.8, 1.85, 0.35), stdMat(0xffffff, 0.3, 0.3, signTex, { emissiveMap: signTex, emissive: 0x7dd3fc, emissiveIntensity: 0.48 }));
    signMesh.position.set(0, 4.1, 13.8);
    g.add(signMesh);

    const colliders = [
      { minX: x - 11.2, maxX: x + 11.2, minZ: z - 11.2, maxZ: z + 11.2 },
    ];
    return { group: g, colliders, decks, beacon, x, z };
  }

  return {
    stdMat,
    addBox,
    addCyl,
    addSphere,
    addCapsule,
    addContactShadow,
    makeGlowSprite,
    createCharacter,
    setCharacterGender,
    setCharacterPose,
    setCharacterWeapon,
    createWeaponMesh,
    applyOutfit,
    createRobot,
    createCar,
    deformCar,
    repairCar,
    createBicycle,
    createPoliceBike,
    createShip,
    createHelicopter,
    createTank,
    createBillboard,
    createHighwayPole,
    createPoliceStation,
    createPrisonComplex,
    createTent,
    createCustomHouse,
    createResourceNode,
    createBorderGate,
    createBusStop,
    createAirplane,
    createBuilding,
    createNovaTower,
    createBurjTower,
    createDriveThruBuilding,
    createFuelStation,
    createRepairGarage,
    createAnimal,
    createShowroom,
    createCivicLandmark,
    createLogProp,
    createRoadblockProp,
    makeLabelTexture,
    createFootballStadium,
    createInteriorZone,
  };
}
