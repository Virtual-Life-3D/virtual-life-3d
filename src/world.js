// Complete 3D Open World: city grid, enterable buildings, interiors, traffic, auto-dodging NPCs, planes, clouds, day/night cycle
export function createWorld(T, scene, tex, models, isSoftwareGl) {
  const { stdMat, addBox, addCyl, createCharacter, createCar, createAirplane, createBuilding, createDriveThruBuilding, createInteriorZone } = models;

  // === LIGHTING & SKY RIG ===
  const hemiLight = new T.HemisphereLight(0xcbeeff, 0x5c7349, 0.9);
  scene.add(hemiLight);

  const sunLight = new T.DirectionalLight(0xfff3d6, 1.35);
  sunLight.position.set(35, 55, 25);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 165;
    const d = 62;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const moonLight = new T.DirectionalLight(0x7ca7e8, 0.25);
  moonLight.position.set(-30, 45, -25);
  scene.add(moonLight);

  // Visible Sun & Moon orbs
  const sunDisc = new T.Mesh(
    new T.SphereGeometry(4.5, 16, 16),
    new T.MeshBasicMaterial({ color: 0xfff1a8, fog: false })
  );
  scene.add(sunDisc);

  const moonDisc = new T.Mesh(
    new T.SphereGeometry(3.2, 16, 16),
    new T.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
  );
  scene.add(moonDisc);

  // Night Starfield (Points)
  const starCount = 340;
  const starGeo = new T.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const rad = 145;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * rad;
    starPos[i * 3 + 1] = Math.sin(phi) * rad + 18;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * rad;
  }
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({
    color: 0xf8fafc,
    size: 1.35,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const stars = new T.Points(starGeo, starMat);
  scene.add(stars);

  // === GROUND & NATURAL OUTER PERIMETER ===
  const groundMat = stdMat(0x88bc6e, 0.94, 0.01, tex.grass);
  const ground = new T.Mesh(new T.PlaneGeometry(340, 340), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  scene.add(ground);

  // River / Waterfront on East border (x = 80..130)
  const riverMat = new T.MeshStandardMaterial({
    color: 0x3b9ab8,
    roughness: 0.14,
    metalness: 0.45,
  });
  const river = new T.Mesh(new T.PlaneGeometry(54, 340), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(106, 0.02, 0);
  river.receiveShadow = true;
  scene.add(river);
  // Sand beach strip
  addBox(scene, 6, 0.08, 340, stdMat(0xe7d2a2, 0.92, 0.02), 77, 0.0, 0, false);

  // Distant Minecraft-style Voxel Hills along North, West, and South horizons
  const hillMat1 = stdMat(0x5d8d54, 0.92, 0.02);
  const hillMat2 = stdMat(0x4b7746, 0.94, 0.02);
  const peakMat = stdMat(0x828c91, 0.9, 0.04);
  for (let i = -110; i <= 110; i += 24) {
    const h1 = 9 + ((Math.abs(i * 17) % 14));
    addBox(scene, 26, h1, 22, hillMat1, i, h1 / 2 - 0.5, -108, false);
    addBox(scene, 14, h1 * 0.55, 14, hillMat2, i + 4, h1 + h1 * 0.25, -110, false);
    if (h1 > 16) addBox(scene, 8, 4, 8, peakMat, i + 4, h1 + h1 * 0.52 + 2, -110, false);

    const h2 = 8 + ((Math.abs(i * 23) % 12));
    addBox(scene, 24, h2, 22, hillMat2, i, h2 / 2 - 0.5, 108, false);
    addBox(scene, 22, h2 + 2, 24, hillMat1, -108, (h2 + 2) / 2 - 0.5, i, false);
  }

  // === ROAD GRID & SIDEWALKS ===
  const roadMat = stdMat(0x4a525a, 0.85, 0.04, tex.asphalt);
  const sidewalkMat = stdMat(0xb6bcc2, 0.88, 0.04, tex.cobble);
  const stripeMat = stdMat(0xfbbf24, 0.65, 0.05);
  const whiteLineMat = stdMat(0xf1f5f9, 0.7, 0.05);

  const roadOffsets = [-36, 0, 36];
  const roadLen = 136;
  const roadW = 9.0;

  // Sidewalk base strips under roads (slightly wider so sidewalks frame every road cleanly)
  for (const x of roadOffsets) {
    addBox(scene, roadW + 3.6, 0.07, roadLen + 3.6, sidewalkMat, x, 0.015, 0, false);
  }
  for (const z of roadOffsets) {
    addBox(scene, roadLen + 3.6, 0.07, roadW + 3.6, sidewalkMat, 0, 0.015, z, false);
  }

  // Asphalt layers (Y offset >= 0.03 above sidewalk to prevent Z-fighting)
  for (const x of roadOffsets) {
    addBox(scene, roadW, 0.04, roadLen, roadMat, x, 0.05, 0, false);
    for (let z = -62; z <= 62; z += 5.5) {
      if (Math.abs(z) < 5 || Math.abs(z - 36) < 5 || Math.abs(z + 36) < 5) continue;
      addBox(scene, 0.18, 0.02, 2.4, stripeMat, x, 0.075, z, false);
    }
  }
  for (const z of roadOffsets) {
    addBox(scene, roadLen, 0.04, roadW, roadMat, 0, 0.052, z, false);
    for (let x = -62; x <= 62; x += 5.5) {
      if (Math.abs(x) < 5 || Math.abs(x - 36) < 5 || Math.abs(x + 36) < 5) continue;
      addBox(scene, 2.4, 0.02, 0.18, stripeMat, x, 0.077, z, false);
    }
  }

  // Crosswalks (Zebra stripes) at central intersection (0, 0)
  for (let s = -3.2; s <= 3.2; s += 1.3) {
    addBox(scene, 0.65, 0.02, 2.2, whiteLineMat, s, 0.08, -6.2, false);
    addBox(scene, 0.65, 0.02, 2.2, whiteLineMat, s, 0.08, 6.2, false);
    addBox(scene, 2.2, 0.02, 0.65, whiteLineMat, -6.2, 0.08, s, false);
    addBox(scene, 2.2, 0.02, 0.65, whiteLineMat, 6.2, 0.08, s, false);
  }

  // === COLLIDERS, INTERACTABLES, WINDOW LIGHTS & STREET LAMPS ===
  const buildingColliders = [];
  const winMats = [];
  const streetLamps = [];
  const lampLights = [];
  const outsidePlaces = [];
  const interiors = {};

  // Working Traffic Lights at central intersection (0, 0)
  const trafficLightBulbs = { ns: [], ew: [] };
  const poleMat = stdMat(0x27323d, 0.5, 0.7);
  function addTrafficLight(x, z, axis) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    addCyl(g, 0.1, 0.13, 4.4, 8, poleMat, 0, 2.2, 0);
    addBox(g, 0.45, 1.35, 0.45, poleMat, 0, 4.1, 0);
    const rMat = new T.MeshBasicMaterial({ color: 0x331111 });
    const yMat = new T.MeshBasicMaterial({ color: 0x332811 });
    const gMat = new T.MeshBasicMaterial({ color: 0x113318 });
    const zOff = axis === 'ns' ? (z < 0 ? 0.24 : -0.24) : 0;
    const xOff = axis === 'ew' ? (x < 0 ? 0.24 : -0.24) : 0;
    addBox(g, 0.22, 0.22, 0.08, rMat, xOff, 4.45, zOff, false);
    addBox(g, 0.22, 0.22, 0.08, yMat, xOff, 4.1, zOff, false);
    addBox(g, 0.22, 0.22, 0.08, gMat, xOff, 3.75, zOff, false);
    scene.add(g);
    trafficLightBulbs[axis].push({ rMat, yMat, gMat });
  }
  addTrafficLight(-5.6, -5.6, 'ns');
  addTrafficLight(5.6, 5.6, 'ns');
  addTrafficLight(-5.6, 5.6, 'ew');
  addTrafficLight(5.6, -5.6, 'ew');

  // Street Lamps
  const lampCoords = [
    [-5.8, -22], [5.8, -22], [-5.8, 22], [5.8, 22],
    [-22, -5.8], [-22, 5.8], [22, -5.8], [22, 5.8],
    [-30.5, -20], [-30.5, 20], [30.5, -20], [30.5, 20],
    [-20, -30.5], [20, -30.5], [-20, 30.5], [20, 30.5],
  ];
  for (const [lx, lz] of lampCoords) {
    const lg = new T.Group();
    lg.position.set(lx, 0, lz);
    addCyl(lg, 0.08, 0.12, 4.1, 8, poleMat, 0, 2.05, 0);
    const bulbMat = new T.MeshStandardMaterial({
      color: 0xfff2c6,
      emissive: 0xffc663,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });
    const bulb = new T.Mesh(new T.SphereGeometry(0.28, 10, 10), bulbMat);
    bulb.position.set(0, 4.2, 0);
    lg.add(bulb);
    const pool = new T.Mesh(
      new T.CircleGeometry(3.5, 16),
      new T.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0, depthWrite: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.09;
    lg.add(pool);
    scene.add(lg);
    streetLamps.push({ bulbMat, poolMat: pool.material });
  }
  // Real PointLights on central square for night atmosphere (limited count for fast WebGL)
  for (const [px, pz] of [[-12, 0], [12, 0], [0, 14], [0, -14]]) {
    const pl = new T.PointLight(0xffcb77, 0, 24, 1.7);
    pl.position.set(px, 4.4, pz);
    scene.add(pl);
    lampLights.push(pl);
  }

  // === BUILDINGS & ENTERABLE INTERIORS ===
  function registerBuilding(cfg, interiorKind = null, interiorCoords = null) {
    const b = createBuilding(cfg);
    scene.add(b.group);
    winMats.push(b.winMat);
    buildingColliders.push(b.bounds);
    if (interiorKind && interiorCoords) {
      const zone = createInteriorZone(interiorKind, interiorCoords[0], interiorCoords[1]);
      scene.add(zone.group);
      interiors[interiorKind] = zone;
      const ex = b.exitVec || new T.Vector3(0, 0, cfg.doorZSide || 1);
      outsidePlaces.push({
        name: `${cfg.signLabel} — İçəri gir`,
        x: b.doorWorld.x,
        z: b.doorWorld.z,
        r: 2.6,
        type: 'enter_interior',
        interiorKey: interiorKind,
        exitReturnPos: new T.Vector3(b.doorWorld.x + ex.x * 1.6, 0, b.doorWorld.z + ex.z * 1.6),
      });
    }
    return b;
  }

  // 1. Player Villa (North-West Block) -> Enterable spacious 24x20m Villa!
  registerBuilding(
    {
      x: -18,
      z: -19,
      w: 10.5,
      h: 5.4,
      d: 8.2,
      wallMap: tex.plaster,
      wallColor: 0xf4e8d1,
      roofColor: 0x994235,
      kind: 'house',
      doorZSide: 1,
      signLabel: 'Öz Evin (Villa)',
    },
    'home',
    [500, 0]
  );

  // 2. Supermarket (North-East Block) -> Enterable spacious 20x16m Market!
  registerBuilding(
    {
      x: 18,
      z: -18,
      w: 11.5,
      h: 5.0,
      d: 8.0,
      wallMap: tex.brick,
      wallColor: 0xe6d5c3,
      accentColor: 0x0284c7,
      kind: 'shop',
      doorZSide: 1,
      signLabel: 'Supermarket',
    },
    'shop',
    [560, 0]
  );

  // 3. Kafe Xəzər (South-West Block) -> Enterable spacious 20x16m Cafe!
  registerBuilding(
    {
      x: -18,
      z: 17,
      w: 10.2,
      h: 4.8,
      d: 7.5,
      wallMap: tex.woodPlanks,
      wallColor: 0xead7be,
      accentColor: 0xb45309,
      kind: 'cafe',
      doorZSide: -1,
      signLabel: 'Kafe Xəzər',
    },
    'cafe',
    [620, 0]
  );

  // Outdoor Cafe Patio umbrellas & tables in front of Cafe
  for (const ux of [-21, -15]) {
    addCyl(scene, 0.75, 0.75, 0.08, 12, stdMat(0x7c5335, 0.7, 0.05), ux, 0.85, 10.2);
    addCyl(scene, 0.06, 0.08, 2.5, 8, poleMat, ux, 1.25, 10.2);
    const umb = new T.Mesh(new T.ConeGeometry(1.7, 0.7, 8), stdMat(0xd97706, 0.75, 0.05));
    umb.position.set(ux, 2.55, 10.2);
    umb.castShadow = true;
    scene.add(umb);
  }

  // 4. Paltar Dükanı "Moda" (West Avenue facing +X) -> Enterable spacious 20x16m Clothing Boutique!
  registerBuilding(
    {
      x: -50,
      z: 17,
      w: 10.0,
      h: 4.8,
      d: 7.5,
      wallMap: tex.plaster,
      wallColor: 0xfce7f3,
      accentColor: 0xdb2777,
      kind: 'clothes',
      doorZSide: 1,
      rotY: Math.PI / 2,
      signLabel: 'Paltar Dükanı',
    },
    'clothes',
    [680, 0]
  );

  // 5. Baku Burger Drive-Thru (McDonald's style, East Avenue facing -X, order from car!)
  const driveThru = createDriveThruBuilding({ x: 51, z: 17 });
  scene.add(driveThru.group);
  winMats.push(driveThru.winMat);
  buildingColliders.push(driveThru.bounds);

  // Surrounding Skyline & Neighborhood Buildings (for rich GTA-like city density)
  const skyline = [
    { x: -53, z: -20, w: 12, h: 14, d: 12, wallMap: tex.plaster, wallColor: 0xcbd5e1, kind: 'tower', doorZSide: 1, signLabel: 'Biznes Mərkəzi' },
    { x: -53, z: 52, w: 11, h: 11, d: 11, wallMap: tex.brick, wallColor: 0xd9b89c, kind: 'tower', doorZSide: -1, signLabel: 'Yaşayış Binası' },
    { x: 53, z: -18, w: 12, h: 15, d: 12, wallMap: tex.plaster, wallColor: 0xbfd3e0, kind: 'tower', doorZSide: -1, signLabel: 'Xəzər Plaza' },
    { x: 53, z: 52, w: 10, h: 5.5, d: 8, wallMap: tex.plaster, wallColor: 0xf1dec2, roofColor: 0x3b6e7c, kind: 'house', doorZSide: -1, signLabel: 'Sahil Evi' },
    { x: -18, z: -53, w: 10, h: 5.4, d: 8, wallMap: tex.brick, wallColor: 0xe2c7b3, roofColor: 0x475569, kind: 'house', doorZSide: 1, signLabel: 'Şimal Villa' },
    { x: 18, z: -53, w: 12, h: 12, d: 11, wallMap: tex.plaster, wallColor: 0xdbeafe, kind: 'tower', doorZSide: 1, signLabel: 'Otel Bakı' },
    { x: -18, z: 53, w: 10, h: 5.2, d: 8, wallMap: tex.plaster, wallColor: 0xdce9de, roofColor: 0x994235, kind: 'house', doorZSide: -1, signLabel: 'Bağ Evi' },
    { x: 18, z: 53, w: 11, h: 4.8, d: 8, wallMap: tex.brick, wallColor: 0xead4ba, accentColor: 0x059669, kind: 'shop', doorZSide: -1, signLabel: 'Avto Servis' },
  ];
  for (const cfg of skyline) {
    registerBuilding(cfg, null, null);
  }

  // === CENTRAL PARK & ANIMATED FOUNTAIN (South-East Block: 18, 18) ===
  addBox(scene, 24, 0.14, 24, sidewalkMat, 18, 0.05, 18, false);
  // Park grass lawns around fountain
  for (const [gx, gz] of [[10, 10], [26, 10], [10, 26], [26, 26]]) {
    addBox(scene, 6.4, 0.18, 6.4, groundMat, gx, 0.08, gz, false);
  }
  // Multi-tier stone fountain at (18, 18)
  const stoneMat = stdMat(0x94a3b8, 0.85, 0.08, tex.cobble);
  const waterMat = new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.85 });
  addCyl(scene, 4.0, 4.3, 0.55, 18, stoneMat, 18, 0.35, 18);
  addCyl(scene, 3.6, 3.6, 0.18, 18, waterMat, 18, 0.58, 18, false);
  addCyl(scene, 0.7, 0.9, 1.8, 12, stoneMat, 18, 1.2, 18);
  addCyl(scene, 1.7, 1.3, 0.35, 14, stoneMat, 18, 1.9, 18);
  addCyl(scene, 0.35, 0.5, 1.1, 10, stoneMat, 18, 2.45, 18);
  buildingColliders.push({ minX: 13.7, maxX: 22.3, minZ: 13.7, maxZ: 22.3 });

  // Fountain water droplet particles
  const fountainDrops = [];
  const dropGeo = new T.BoxGeometry(0.16, 0.24, 0.16);
  const dropMat = new T.MeshBasicMaterial({ color: 0xbae6fd });
  for (let i = 0; i < 24; i++) {
    const m = new T.Mesh(dropGeo, dropMat);
    scene.add(m);
    fountainDrops.push({ mesh: m, phase: (i / 24) * Math.PI * 2, ang: (i / 24) * Math.PI * 2 * 3 });
  }

  // Park Benches & Flower Planters
  const benchWood = stdMat(0x855836, 0.8, 0.05, tex.woodPlanks);
  for (const [bx, bz, rot] of [[18, 11.5, 0], [18, 24.5, Math.PI], [11.5, 18, Math.PI / 2], [24.5, 18, -Math.PI / 2]]) {
    const bg = new T.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = rot;
    addBox(bg, 2.4, 0.16, 0.65, benchWood, 0, 0.58, 0);
    addBox(bg, 2.4, 0.55, 0.14, benchWood, 0, 0.92, -0.26);
    addBox(bg, 0.14, 0.55, 0.55, poleMat, -0.95, 0.28, 0);
    addBox(bg, 0.14, 0.55, 0.55, poleMat, 0.95, 0.28, 0);
    scene.add(bg);
  }
  outsidePlaces.push({ name: 'Mərkəzi Park və Fəvvarə', x: 18, z: 18, r: 7.2, type: 'park' });

  // === MINECRAFT-INSPIRED TREES (Varied Species: Oak, Pine, Cherry Blossom) ===
  const barkMat = stdMat(0x63452d, 0.9, 0.02, tex.bark);
  const oakLeafMat = stdMat(0x4b8f4c, 0.88, 0.02, tex.leaves);
  const pineLeafMat = stdMat(0x2f6841, 0.9, 0.02, tex.leaves);
  const cherryLeafMat = stdMat(0xf472b6, 0.85, 0.02);
  const trees = [];

  function addVoxelTree(x, z, type = 'oak', s = 1) {
    const tg = new T.Group();
    tg.position.set(x, 0, z);
    tg.scale.setScalar(s);
    if (type === 'pine') {
      addBox(tg, 0.55, 2.0, 0.55, barkMat, 0, 1.0, 0);
      addBox(tg, 2.8, 1.3, 2.8, pineLeafMat, 0, 2.4, 0);
      addBox(tg, 2.0, 1.2, 2.0, pineLeafMat, 0, 3.6, 0);
      addBox(tg, 1.1, 1.1, 1.1, pineLeafMat, 0, 4.7, 0);
    } else {
      const lMat = type === 'cherry' ? cherryLeafMat : oakLeafMat;
      addBox(tg, 0.62, 2.2, 0.62, barkMat, 0, 1.1, 0);
      const crown = new T.Group();
      crown.position.set(0, 2.9, 0);
      addBox(crown, 2.8, 1.8, 2.8, lMat, 0, 0, 0);
      addBox(crown, 1.9, 0.9, 1.9, lMat, 0, 1.15, 0);
      tg.add(crown);
      trees.push({ crown, phase: x * 0.3 + z * 0.2 });
    }
    scene.add(tg);
    if (Math.abs(x) < 68 && Math.abs(z) < 68) {
      buildingColliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55 });
    }
  }

  const treeLayout = [
    [-8, -11, 'oak', 1.05], [-28, -10, 'cherry', 1.0], [-28, -28, 'pine', 1.15],
    [8, -11, 'oak', 1.0], [28, -28, 'oak', 1.1],
    [-8, 10, 'cherry', 0.95], [-28, 28, 'oak', 1.05],
    [9, 9, 'cherry', 1.0], [27, 9, 'oak', 1.05], [9, 27, 'oak', 1.05], [27, 27, 'cherry', 1.0],
    [-46, -46, 'pine', 1.2], [-56, -30, 'oak', 1.1], [-58, 34, 'pine', 1.2],
    [48, -46, 'oak', 1.1], [62, 10, 'cherry', 1.0], [64, -28, 'pine', 1.15],
    [-12, 62, 'pine', 1.25], [14, 62, 'oak', 1.1], [46, 52, 'cherry', 1.1],
  ];
  treeLayout.forEach(([x, z, type, s]) => addVoxelTree(x, z, type, s));

  // === STUNT JUMP RAMPS (GTA Action!) ===
  const ramps = [];
  const rampMat = stdMat(0xf59e0b, 0.55, 0.2);
  const rampStripeMat = stdMat(0x1e293b, 0.6, 0.2);
  function addRamp(x, z, rotY) {
    const rg = new T.Group();
    rg.position.set(x, 0, z);
    rg.rotation.y = rotY;
    const slope = new T.Mesh(new T.BoxGeometry(4.4, 0.35, 6.2), rampMat);
    slope.position.set(0, 0.85, 0);
    slope.rotation.x = -0.28;
    slope.castShadow = true;
    slope.receiveShadow = true;
    rg.add(slope);
    addBox(rg, 4.4, 1.5, 0.6, rampStripeMat, 0, 0.75, 2.7);
    scene.add(rg);
    ramps.push({ x, z, rotY, halfW: 2.4, halfL: 3.2 });
  }
  addRamp(0, -21, 0); // Jump North along central boulevard!
  addRamp(36, 16, 0); // Jump along East avenue!
  addRamp(-18, 36, Math.PI / 2); // Jump along South avenue!

  // === COLLECTIBLE GOLDEN STARS ===
  const collectibles = [];
  const coinMat = new T.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.85,
  });
  const coinCoords = [
    [0, 2.4, -17], [0, 1.2, 16], [18, 1.2, 11.5], [-18, 1.2, -10],
    [36, 2.4, 20], [-14, 2.4, 36], [-36, 1.2, -12], [18, 1.2, -10],
    [48, 1.2, 0], [-48, 1.2, 0], [0, 1.2, -48], [66, 1.2, 18],
  ];
  coinCoords.forEach(([cx, cy, cz], idx) => {
    const cg = new T.Group();
    cg.position.set(cx, cy, cz);
    const oct = new T.Mesh(new T.OctahedronGeometry(0.58, 0), coinMat);
    oct.castShadow = true;
    cg.add(oct);
    scene.add(cg);
    collectibles.push({ id: idx, mesh: cg, baseY: cy, collected: false });
  });

  // === DRIVABLE PLAYER CARS (Parked around city, ready to hop in!) ===
  const cars = [];
  function spawnDrivableCar(opts, x, z, rotY) {
    const car = createCar(opts);
    car.group.position.set(x, 0, z);
    car.group.rotation.y = rotY;
    scene.add(car.group);
    cars.push({
      ...car,
      x,
      y: 0,
      z,
      vy: 0,
      heading: rotY,
      speed: 0,
      steerAngle: 0,
      nitro: 100,
      occupied: false,
      airborne: false,
      airTime: 0,
    });
  }
  // 1. Red Turbo Sport Coupe near Central Plaza / Cafe
  spawnDrivableCar({ color: 0xef4444, variant: 'sport', name: 'Qırmızı Turbo Kupe', maxSpeed: 34 }, -9.5, 6.8, Math.PI / 2);
  // 2. Azure Classic Sedan outside Player's Villa
  spawnDrivableCar({ color: 0x2563eb, variant: 'sedan', name: 'Mavi Şəhər Sedanı', maxSpeed: 28 }, -9.5, -13.5, Math.PI / 2);
  // 3. Yellow Taxi near Park
  spawnDrivableCar({ color: 0xfacc15, variant: 'taxi', name: 'Sarı Şəhər Taksisi', maxSpeed: 29 }, 8.5, 9.5, 0);
  // 4. Emerald Offroad SUV near Supermarket
  spawnDrivableCar({ color: 0x10b981, variant: 'suv', name: 'Yaşıl Yolsuzluq SUV', maxSpeed: 27 }, 9.5, -11.5, -Math.PI / 2);

  // === AI TRAFFIC CARS (Cruising city loop safely & obeying lights) ===
  const trafficCars = [];
  const trafficSpecs = [
    { color: 0xf97316, variant: 'sedan', loop: 'outer', idx: 0, speed: 10.5 },
    { color: 0x6366f1, variant: 'suv', loop: 'outer', idx: 2, speed: 9.8 },
    { color: 0xeab308, variant: 'taxi', loop: 'inner', idx: 1, speed: 10.0 },
  ];
  const outerWaypoints = [
    new T.Vector3(38.2, 0, -38.2),
    new T.Vector3(38.2, 0, 38.2),
    new T.Vector3(-38.2, 0, 38.2),
    new T.Vector3(-38.2, 0, -38.2),
  ];
  const innerWaypoints = [
    new T.Vector3(2.2, 0, -34),
    new T.Vector3(2.2, 0, 34),
    new T.Vector3(-2.2, 0, 34),
    new T.Vector3(-2.2, 0, -34),
  ];

  trafficSpecs.forEach((sp) => {
    const wps = sp.loop === 'outer' ? outerWaypoints : innerWaypoints;
    const car = createCar({ color: sp.color, variant: sp.variant, name: 'Şəhər Nəqliyyatı' });
    const startPos = wps[sp.idx].clone();
    car.group.position.copy(startPos);
    scene.add(car.group);
    trafficCars.push({
      ...car,
      wps,
      targetIdx: (sp.idx + 1) % wps.length,
      x: startPos.x,
      z: startPos.z,
      heading: 0,
      maxSpeed: sp.speed,
      curSpeed: sp.speed,
    });
  });

  // === CITY PEDESTRIANS WITH AUTO-DODGE SAFETY ===
  const npcs = [];
  const npcDefs = [
    { x: -10, z: 10, shirt: 0xec4899, hair: 0x3b2820, name: 'Aysel' },
    { x: 10, z: 12, shirt: 0x10b981, hair: 0x1e1b18, name: 'Kamran' },
    { x: 14, z: -10, shirt: 0x8b5cf6, hair: 0x5c3a21, name: 'Ləman' },
    { x: -12, z: -8, shirt: 0xf59e0b, hair: 0x261c15, name: 'Elvin' },
    { x: 24, z: 22, shirt: 0x06b6d4, hair: 0x452b1f, name: 'Nigar' },
    { x: -25, z: 11, shirt: 0xef4444, hair: 0x1f2937, name: 'Tural' },
    { x: 6.5, z: -26, shirt: 0x3b82f6, hair: 0x5c3a21, name: 'Rəşad' },
    { x: -6.5, z: 26, shirt: 0x14b8a6, hair: 0x2c1e16, name: 'Günay' },
    { x: 28, z: 6.5, shirt: 0xf97316, hair: 0x3b2820, name: 'Murad' },
    { x: -28, z: -6.5, shirt: 0x84cc16, hair: 0x1e1b18, name: 'Səbinə' },
    { x: 42, z: 12, shirt: 0xa855f7, hair: 0x452b1f, name: 'Orxan' },
    { x: -42, z: -12, shirt: 0x0ea5e9, hair: 0x291c14, name: 'Fidan' },
  ];
  npcDefs.forEach((d, idx) => {
    const ch = createCharacter({ shirt: d.shirt, hair: d.hair, backpack: idx % 3 === 0 });
    ch.group.position.set(d.x, 0, d.z);
    scene.add(ch.group);
    npcs.push({
      ...ch,
      name: d.name,
      homeX: d.x,
      homeZ: d.z,
      x: d.x,
      z: d.z,
      vx: 0,
      vz: 0,
      heading: idx * 1.1,
      walkAngle: idx * 1.4,
      turnTimer: 1 + (idx % 3),
      dodging: false,
      dodgeTimer: 0,
    });
  });

  // === CLOUDS ===
  const clouds = [];
  const cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  for (let i = 0; i < 14; i++) {
    const cg = new T.Group();
    const parts = 3 + (i % 3);
    for (let p = 0; p < parts; p++) {
      addBox(cg, 5.5 + (p % 2) * 3, 1.8 + (p === 1 ? 1.1 : 0), 4.2 + (p % 2) * 2, cloudMat, (p - 1) * 3.8, p === 1 ? 0.7 : 0, ((p % 2) - 0.5) * 1.8, false);
    }
    const cx = -90 + ((i * 37) % 180);
    const cy = 32 + (i % 4) * 3.5;
    const cz = -85 + ((i * 53) % 170);
    cg.position.set(cx, cy, cz);
    scene.add(cg);
    clouds.push({ group: cg, speed: 1.4 + (i % 4) * 0.45 });
  }

  // === FLYING AIRPLANES & BIRDS ===
  const planes = [
    { ...createAirplane({ jet: true, color: 0xf8fafc, stripe: 0x0284c7 }), cx: 0, cz: 0, rx: 68, rz: 48, y: 31, angle: 0, speed: 0.28 },
    { ...createAirplane({ jet: true, color: 0xfef2f2, stripe: 0xdc2626 }), cx: 10, cz: -10, rx: 85, rz: 70, y: 39, angle: Math.PI, speed: -0.22 },
    { ...createAirplane({ jet: false, color: 0xfef08a, stripe: 0x0f766e }), cx: -10, cz: 10, rx: 52, rz: 52, y: 24, angle: Math.PI / 2, speed: 0.36 },
  ];
  planes.forEach((p) => scene.add(p.group));

  // Daytime birds
  const birds = [];
  const birdMat = stdMat(0x1e293b, 0.8, 0.1);
  for (let i = 0; i < 8; i++) {
    const bg = new T.Group();
    const wL = addBox(bg, 0.42, 0.05, 0.16, birdMat, -0.22, 0, 0, false);
    const wR = addBox(bg, 0.42, 0.05, 0.16, birdMat, 0.22, 0, 0, false);
    scene.add(bg);
    birds.push({ group: bg, wL, wR, angle: i * 0.8, rad: 12 + (i % 3) * 5, y: 12 + (i % 4) * 1.8 });
  }

  // === PARTICLE POOL (Drift Tire Smoke, Nitro Sparks, Airplane Contrails) ===
  const particles = [];
  const pGeo = new T.BoxGeometry(0.45, 0.45, 0.45);
  for (let i = 0; i < 90; i++) {
    const pm = new T.Mesh(
      pGeo,
      new T.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0, depthWrite: false })
    );
    pm.visible = false;
    scene.add(pm);
    particles.push({ mesh: pm, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1 });
  }
  let pCursor = 0;
  function spawnParticle(x, y, z, vx, vy, vz, color, life = 0.6, scale = 0.7) {
    const p = particles[pCursor];
    pCursor = (pCursor + 1) % particles.length;
    p.mesh.position.set(x, y, z);
    p.mesh.material.color.setHex(color);
    p.mesh.material.opacity = 0.72;
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.scale = scale;
  }

  // Pre-allocated scratch helpers (zero GC inside update)
  const _skyColor = new T.Color();
  const _fogColor = new T.Color();
  const _cMorning = new T.Color(0xf6b995);
  const _cDay = new T.Color(0x88c8ec);
  const _cEvening = new T.Color(0xe6846e);
  const _cNight = new T.Color(0x0b1528);
  const _cSunDay = new T.Color(0xfff4d6);
  const _cSunWarm = new T.Color(0xff9e5e);
  const _cCloudDay = new T.Color(0xffffff);
  const _cCloudWarm = new T.Color(0xffd7c2);
  const _cCloudNight = new T.Color(0x31415a);

  let trafficPhase = 0;

  function getPeriodName(hour) {
    if (hour >= 5.5 && hour < 8.5) return 'Səhər';
    if (hour >= 8.5 && hour < 17.5) return 'Gündüz';
    if (hour >= 17.5 && hour < 20.5) return 'Axşam';
    return 'Gecə';
  }

  function updateAtmosphere(hour, elapsed, camCenterX, camCenterZ) {
    // Sun elevation angle (-1 at midnight, +1 at noon)
    const dayAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(dayAngle);
    const sunX = Math.cos(dayAngle);

    if (hour >= 5 && hour < 8.5) {
      const t = (hour - 5) / 3.5;
      _skyColor.copy(_cNight).lerp(_cMorning, Math.min(1, t * 1.4));
      if (t > 0.5) _skyColor.lerp(_cDay, (t - 0.5) * 2);
      cloudMat.color.copy(_cCloudNight).lerp(_cCloudWarm, Math.min(1, t * 1.5));
      if (t > 0.65) cloudMat.color.lerp(_cCloudDay, (t - 0.65) * 2.8);
    } else if (hour >= 8.5 && hour < 17) {
      _skyColor.copy(_cDay);
      cloudMat.color.copy(_cCloudDay);
    } else if (hour >= 17 && hour < 20.5) {
      const t = (hour - 17) / 3.5;
      _skyColor.copy(_cDay).lerp(_cEvening, Math.min(1, t * 1.8));
      if (t > 0.52) _skyColor.lerp(_cNight, (t - 0.52) * 2.1);
      cloudMat.color.copy(_cCloudDay).lerp(_cCloudWarm, Math.min(1, t * 1.8));
      if (t > 0.55) cloudMat.color.lerp(_cCloudNight, (t - 0.55) * 2.2);
    } else {
      _skyColor.copy(_cNight);
      cloudMat.color.copy(_cCloudNight);
    }

    scene.background = _skyColor;
    _fogColor.copy(_skyColor);
    if (!scene.fog) scene.fog = new T.FogExp2(_fogColor.getHex(), 0.0068);
    scene.fog.color.copy(_fogColor);

    const daylight = T.MathUtils.clamp((sunY + 0.18) / 0.9, 0, 1);
    const nightAmt = 1 - daylight;

    sunLight.position.set(camCenterX + sunX * 70, Math.max(8, sunY * 72), camCenterZ + 28);
    sunLight.target.position.set(camCenterX, 0, camCenterZ);
    sunLight.target.updateMatrixWorld();
    sunLight.intensity = 0.08 + daylight * 1.38;
    sunLight.color.copy(_cSunWarm).lerp(_cSunDay, T.MathUtils.clamp(sunY * 1.6, 0, 1));

    moonLight.position.set(camCenterX - sunX * 60, Math.max(15, -sunY * 65), camCenterZ - 24);
    moonLight.intensity = nightAmt * 0.42;

    hemiLight.intensity = 0.28 + daylight * 0.68;

    // Position Sun & Moon discs on sky dome
    sunDisc.position.set(camCenterX + sunX * 130, sunY * 115, camCenterZ - 55);
    sunDisc.visible = sunY > -0.15;
    moonDisc.position.set(camCenterX - sunX * 130, -sunY * 115, camCenterZ + 45);
    moonDisc.visible = -sunY > -0.15;

    stars.position.set(camCenterX, 0, camCenterZ);
    starMat.opacity = T.MathUtils.clamp((nightAmt - 0.2) * 1.3, 0, 0.95);
    stars.visible = starMat.opacity > 0.02;

    // Night street lamps & building windows & car headlights
    const lampOn = nightAmt > 0.45 ? (nightAmt - 0.45) / 0.55 : 0;
    for (const l of streetLamps) {
      l.bulbMat.emissiveIntensity = 0.1 + lampOn * 1.5;
      l.poolMat.opacity = lampOn * 0.24;
    }
    for (const pl of lampLights) {
      pl.intensity = lampOn * 1.45;
    }
    for (const wm of winMats) {
      wm.emissiveIntensity = 0.04 + lampOn * 0.95;
    }
    for (const c of cars) {
      const lightsOn = c.occupied || lampOn > 0.2;
      c.headlightMat.emissiveIntensity = lightsOn ? (0.45 + lampOn * 1.2) : 0.15;
      c.beamMat.opacity = c.occupied ? (0.04 + lampOn * 0.16) : lampOn * 0.08;
    }
    for (const tc of trafficCars) {
      tc.headlightMat.emissiveIntensity = 0.4 + lampOn * 1.2;
      tc.beamMat.opacity = lampOn * 0.12;
    }

    // Sway tree crowns & animate fountain
    for (const tr of trees) {
      tr.crown.rotation.z = Math.sin(elapsed * 1.3 + tr.phase) * 0.03;
    }
    for (const fd of fountainDrops) {
      const p = ((elapsed * 1.4 + fd.phase) % 1);
      const r = p * 2.2;
      fd.mesh.position.set(
        18 + Math.cos(fd.ang) * r,
        2.95 + p * 2.2 - p * p * 4.4,
        18 + Math.sin(fd.ang) * r
      );
      if (fd.mesh.position.y < 0.65) fd.mesh.position.y = 0.65;
    }

    // Clouds drift
    for (const cl of clouds) {
      cl.group.position.x += cl.speed * 0.016;
      if (cl.group.position.x > 115) cl.group.position.x = -115;
    }

    // Airplanes flying overhead + contrails + blinking strobes
    const blink = Math.sin(elapsed * 7.5) > 0.35;
    planes.forEach((p, idx) => {
      p.angle += p.speed * 0.014;
      const nx = p.cx + Math.cos(p.angle) * p.rx;
      const nz = p.cz + Math.sin(p.angle) * p.rz;
      const dx = -Math.sin(p.angle) * p.rx * p.speed;
      const dz = Math.cos(p.angle) * p.rz * p.speed;
      p.group.position.set(nx, p.y + Math.sin(elapsed * 0.9 + idx) * 0.6, nz);
      p.group.rotation.y = Math.atan2(dx, dz);
      p.group.rotation.z = p.speed > 0 ? -0.18 : 0.18;
      if (p.prop) p.prop.rotation.z += 0.55;
      p.tStrobe.visible = blink;
      if (Math.random() < 0.32) {
        spawnParticle(nx, p.y, nz, (Math.random() - 0.5) * 0.3, 0.1, (Math.random() - 0.5) * 0.3, 0xf8fafc, 1.3, 0.8);
      }
    });

    // Daytime birds
    birds.forEach((b) => {
      b.group.visible = daylight > 0.25;
      if (!b.group.visible) return;
      b.angle += 0.012;
      const bx = 18 + Math.cos(b.angle) * b.rad;
      const bz = 18 + Math.sin(b.angle) * b.rad;
      b.group.position.set(bx, b.y + Math.sin(elapsed * 2 + b.angle) * 0.5, bz);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 11 + b.angle * 3) * 0.55;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    });

    return nightAmt;
  }

  function updateTrafficAndPedestrians(dt, elapsed, playerCar) {
    // 1. Traffic lights cycle (10s period: 4s NS green, 1s yellow, 4s EW green, 1s yellow)
    trafficPhase = (trafficPhase + dt) % 10;
    const nsGreen = trafficPhase < 4;
    const nsYellow = trafficPhase >= 4 && trafficPhase < 5;
    const ewGreen = trafficPhase >= 5 && trafficPhase < 9;
    const ewYellow = trafficPhase >= 9;

    for (const b of trafficLightBulbs.ns) {
      b.gMat.color.setHex(nsGreen ? 0x22c55e : 0x113318);
      b.yMat.color.setHex(nsYellow ? 0xfacc15 : 0x332811);
      b.rMat.color.setHex(!nsGreen && !nsYellow ? 0xef4444 : 0x331111);
    }
    for (const b of trafficLightBulbs.ew) {
      b.gMat.color.setHex(ewGreen ? 0x22c55e : 0x113318);
      b.yMat.color.setHex(ewYellow ? 0xfacc15 : 0x332811);
      b.rMat.color.setHex(!ewGreen && !ewYellow ? 0xef4444 : 0x331111);
    }

    // 2. AI Traffic Cars
    for (const tc of trafficCars) {
      const target = tc.wps[tc.targetIdx];
      const dx = target.x - tc.x;
      const dz = target.z - tc.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.8) {
        tc.targetIdx = (tc.targetIdx + 1) % tc.wps.length;
      }
      const desiredHeading = Math.atan2(dx, dz);
      let diff = desiredHeading - tc.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      tc.heading += diff * Math.min(1, dt * 4.5);

      // Stop if near player car or red traffic light
      let shouldStop = false;
      const fwdX = Math.sin(tc.heading);
      const fwdZ = Math.cos(tc.heading);

      if (playerCar) {
        const pdx = playerCar.x - tc.x;
        const pdz = playerCar.z - tc.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist < 8.5 && (pdx * fwdX + pdz * fwdZ) > 1.5) shouldStop = true;
      }
      // Red light check near center intersection
      if (Math.abs(tc.x) < 12 && Math.abs(tc.z) < 12) {
        const movingNS = Math.abs(fwdZ) > Math.abs(fwdX);
        if (movingNS && !nsGreen && Math.abs(tc.z) > 5.5 && Math.abs(tc.z) < 11.5 && (tc.z * fwdZ < 0)) {
          shouldStop = true;
        }
        if (!movingNS && !ewGreen && Math.abs(tc.x) > 5.5 && Math.abs(tc.x) < 11.5 && (tc.x * fwdX < 0)) {
          shouldStop = true;
        }
      }

      const targetSpd = shouldStop ? 0 : tc.maxSpeed;
      tc.curSpeed = T.MathUtils.lerp(tc.curSpeed, targetSpd, Math.min(1, dt * 4));
      tc.taillightMat.emissiveIntensity = shouldStop ? 1.5 : 0.4;

      tc.x += fwdX * tc.curSpeed * dt;
      tc.z += fwdZ * tc.curSpeed * dt;
      tc.group.position.set(tc.x, 0, tc.z);
      tc.group.rotation.y = tc.heading;
      for (const w of tc.wheels) w.rotation.x += tc.curSpeed * dt * 2.1;
    }

    // 3. Collect all moving vehicles to feed Pedestrian Auto-Dodge System
    const activeVehicles = [];
    for (const c of cars) {
      if (Math.abs(c.speed) > 0.7 || c.occupied) {
        activeVehicles.push({
          x: c.x,
          z: c.z,
          vx: Math.sin(c.heading) * c.speed,
          vz: Math.cos(c.heading) * c.speed,
          speed: Math.abs(c.speed),
        });
      }
    }
    for (const tc of trafficCars) {
      if (tc.curSpeed > 0.7) {
        activeVehicles.push({
          x: tc.x,
          z: tc.z,
          vx: Math.sin(tc.heading) * tc.curSpeed,
          vz: Math.cos(tc.heading) * tc.curSpeed,
          speed: tc.curSpeed,
        });
      }
    }

    // 4. Pedestrians wander + AUTOMATICALLY DODGE OUT OF ANY VEHICLE'S PATH
    for (const n of npcs) {
      let dodgeX = 0;
      let dodgeZ = 0;
      let panic = false;

      for (const v of activeVehicles) {
        const rx = n.x - v.x;
        const rz = n.z - v.z;
        const dist = Math.hypot(rx, rz);

        // Predictive danger cone ahead of moving car (within 15m)
        if (v.speed > 1.0 && dist < 15.0 && dist > 0.01) {
          const dirX = v.vx / v.speed;
          const dirZ = v.vz / v.speed;
          const along = rx * dirX + rz * dirZ;
          const side = rx * (-dirZ) + rz * dirX; // signed lateral offset
          if (along > -1.5 && along < 13.5 && Math.abs(side) < 4.2) {
            panic = true;
            const pushSign = side >= 0 ? 1 : -1;
            const urgency = 1 - Math.min(1, Math.abs(side) / 4.2);
            dodgeX += (-dirZ * pushSign * (1.2 + urgency * 1.4)) + (rx / dist) * 0.45;
            dodgeZ += (dirX * pushSign * (1.2 + urgency * 1.4)) + (rz / dist) * 0.45;
          }
        }

        // Absolute hard safety bubble: cars NEVER touch or run over pedestrians
        if (dist < 2.85 && dist > 0.001) {
          panic = true;
          const push = (2.85 - dist) + 0.3;
          n.x += (rx / dist) * push;
          n.z += (rz / dist) * push;
        }
      }

      n.dodging = panic;
      let moveSpeed = 1.45;
      if (panic) {
        const dl = Math.hypot(dodgeX, dodgeZ) || 1;
        n.vx = (dodgeX / dl) * 7.8;
        n.vz = (dodgeZ / dl) * 7.8;
        moveSpeed = 7.8;
        n.heading = Math.atan2(n.vx, n.vz);
      } else {
        n.turnTimer -= dt;
        if (n.turnTimer <= 0) {
          n.turnTimer = 2.5 + Math.random() * 3.0;
          // Gently steer back toward home sidewalk if drifted far
          const hdx = n.homeX - n.x;
          const hdz = n.homeZ - n.z;
          if (Math.hypot(hdx, hdz) > 9) {
            n.walkAngle = Math.atan2(hdx, hdz) + (Math.random() - 0.5) * 0.8;
          } else {
            n.walkAngle += (Math.random() - 0.5) * 1.8;
          }
        }
        n.vx = Math.sin(n.walkAngle) * moveSpeed;
        n.vz = Math.cos(n.walkAngle) * moveSpeed;
        n.heading = n.walkAngle;
      }

      const nextX = T.MathUtils.clamp(n.x + n.vx * dt, -62, 62);
      const nextZ = T.MathUtils.clamp(n.z + n.vz * dt, -62, 62);

      // Keep pedestrians out of building footprints
      let blocked = false;
      for (const b of buildingColliders) {
        if (nextX > b.minX - 0.4 && nextX < b.maxX + 0.4 && nextZ > b.minZ - 0.4 && nextZ < b.maxZ + 0.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        n.x = nextX;
        n.z = nextZ;
      } else {
        n.walkAngle += Math.PI * 0.7;
      }

      n.group.position.set(n.x, panic ? Math.abs(Math.sin(elapsed * 16)) * 0.16 : 0, n.z);
      n.group.rotation.y = n.heading;

      const strideSpeed = panic ? 18 : 7.5;
      const amp = panic ? 0.85 : 0.42;
      const sw = Math.sin(elapsed * strideSpeed + n.homeX) * amp;
      n.ll.rotation.x = sw;
      n.lr.rotation.x = -sw;
      // Raise arms in surprise when dodging a car!
      if (panic) {
        n.al.rotation.x = -2.2 + sw * 0.3;
        n.ar.rotation.x = -2.2 - sw * 0.3;
      } else {
        n.al.rotation.x = -sw * 0.65;
        n.ar.rotation.x = sw * 0.65;
      }
    }

    // 5. Update Particle Pool
    for (const p of particles) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = ratio * 0.68;
      p.mesh.scale.setScalar(p.scale * (1 + (1 - ratio) * 0.9));
    }
  }

  // === TAXI PASSENGER BEACONS & STOPS ===
  const taxiStops = [
    { name: 'Supermarket', x: 18, z: -6.5 },
    { name: 'Kafe Xəzər', x: -18, z: 6.5 },
    { name: 'Mərkəzi Park', x: 6.5, z: 18 },
    { name: 'Baku Burger', x: 40.5, z: 17 },
    { name: 'Paltar Dükanı', x: -40.5, z: 17 },
    { name: 'Otel Bakı', x: 18, z: -40.5 },
    { name: 'Öz Evin (Villa)', x: -18, z: -6.5 },
    { name: 'Biznes Mərkəzi', x: -40.5, z: -18 },
  ];

  function createBeacon(color) {
    const g = new T.Group();
    const ring = new T.Mesh(
      new T.RingGeometry(1.7, 2.35, 24),
      new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    g.add(ring);
    const pillar = new T.Mesh(
      new T.CylinderGeometry(0.45, 0.45, 5.5, 12, 1, true),
      new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false })
    );
    pillar.position.y = 2.8;
    g.add(pillar);
    const arrow = new T.Mesh(
      new T.OctahedronGeometry(0.55, 0),
      new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 })
    );
    arrow.position.y = 3.2;
    g.add(arrow);
    g.visible = false;
    scene.add(g);
    return { group: g, arrow };
  }

  const taxiPickupBeacon = createBeacon(0x22c55e);
  const taxiDropoffBeacon = createBeacon(0xfacc15);
  const taxiPassengerNpc = createCharacter({ shirt: 0x0ea5e9, pants: 0x1e293b, hair: 0x2c1e16, cap: 0xfacc15 });
  taxiPassengerNpc.group.visible = false;
  scene.add(taxiPassengerNpc.group);

  const mapLocations = [
    { label: 'Ev', x: -18, z: -19, color: '#60a5fa' },
    { label: 'Market', x: 18, z: -18, color: '#38bdf8' },
    { label: 'Kafe', x: -18, z: 17, color: '#fb923c' },
    { label: 'Park', x: 18, z: 18, color: '#4ade80' },
    { label: 'Burger', x: 51, z: 17, color: '#f87171' },
    { label: 'Paltar', x: -50, z: 17, color: '#f472b6' },
  ];

  return {
    buildingColliders,
    outsidePlaces,
    interiors,
    driveThru,
    cars,
    trafficCars,
    npcs,
    ramps,
    collectibles,
    taxiStops,
    taxiPickupBeacon,
    taxiDropoffBeacon,
    taxiPassengerNpc,
    mapLocations,
    roadOffsets,
    spawnParticle,
    getPeriodName,
    updateAtmosphere,
    updateTrafficAndPedestrians,
  };
}
