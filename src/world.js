// Republic of Novaterra: 2400x2400m Country, 15 Full Cities, Airports + Flyable Planes,
// 9 Vehicle Classes (G6x6, Koenigsegg, McLaren, F1, Monster Truck, Jeep, SUV, Sedan, Taxi),
// Nurburg Apex Ring, Apex Arena 5v5 Stadium, Timberpeak Alps, Collidable Props, Skid Marks
export function createWorld(T, scene, tex, models, isSoftwareGl) {
  const {
    stdMat,
    addBox,
    addCyl,
    addSphere,
    makeGlowSprite,
    createCharacter,
    createRobot,
    createCar,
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
  } = models;

  // === SPATIAL ZONE CULLING & ZONE-LOCAL COLLIDERS ===
  const cullZones = [];
  const globalColliders = [];
  const elevators = [];
  const cityPeds = [];
  function makeZone(name, cx, cz, radius) {
    const group = new T.Group();
    scene.add(group);
    const zone = { name, cx, cz, radius, group, colliders: [] };
    cullZones.push(zone);
    return zone;
  }

  // 20 Full Cities across Republic of Novaterra (-900..+900)
  const CITY_DEFS = [
    { id: 'capital', name: 'Novaterra Capital', cx: 0, cz: 0, radius: 112, color: '#60a5fa', theme: 'capital' },
    { id: 'nurburg', name: 'Nurburg Apex', cx: -215, cz: 0, radius: 120, color: '#ef4444', theme: 'racing' },
    { id: 'emerald', name: 'Emerald Port', cx: 225, cz: 0, radius: 115, color: '#2dd4bf', theme: 'harbor' },
    { id: 'sports', name: 'Apex Sports City', cx: 0, cz: 225, radius: 105, color: '#34d399', theme: 'sports' },
    { id: 'timberpeak', name: 'Timberpeak Alpine', cx: 0, cz: -245, radius: 145, color: '#e2e8f0', theme: 'alpine' },
    { id: 'skyport', name: 'Skyport Aero', cx: 280, cz: -245, radius: 155, color: '#38bdf8', theme: 'airport' },
    { id: 'sunvale', name: 'Sunvale Island Resort', cx: 460, cz: 240, radius: 115, color: '#fbbf24', theme: 'resort' },
    { id: 'ironforge', name: 'Ironforge Valley', cx: -480, cz: -220, radius: 105, color: '#fb923c', theme: 'tech' },
    { id: 'silverlake', name: 'Silverlake Town', cx: 0, cz: 510, radius: 105, color: '#38bdf8', theme: 'modern' },
    { id: 'redrock', name: 'Redrock Canyon', cx: -500, cz: 240, radius: 105, color: '#f87171', theme: 'canyon' },
    { id: 'pinecrest', name: 'Pinecrest North', cx: -430, cz: -550, radius: 105, color: '#4ade80', theme: 'forest' },
    { id: 'sapphire', name: 'Sapphire Island', cx: 520, cz: -10, radius: 115, color: '#818cf8', theme: 'harbor' },
    { id: 'goldfield', name: 'Goldfield Plains', cx: 440, cz: -540, radius: 115, color: '#facc15', theme: 'airfield' },
    { id: 'aurora', name: 'Aurora Heights', cx: -680, cz: -480, radius: 105, color: '#c084fc', theme: 'modern' },
    { id: 'liberty', name: 'Liberty Harbor', cx: -280, cz: 540, radius: 105, color: '#f472b6', theme: 'harbor' },
    { id: 'westbrook', name: 'Westbrook Hills', cx: -720, cz: 0, radius: 105, color: '#38bdf8', theme: 'modern' },
    { id: 'oakridge', name: 'Oakridge Gardens', cx: -260, cz: -440, radius: 100, color: '#4ade80', theme: 'forest' },
    { id: 'canyonview', name: 'Canyonview Mesa', cx: -700, cz: 460, radius: 105, color: '#fb923c', theme: 'canyon' },
    { id: 'northstar', name: 'Northstar Bay', cx: 120, cz: -560, radius: 105, color: '#a78bfa', theme: 'modern' },
    { id: 'bayside', name: 'Bayside Terrace', cx: 280, cz: 510, radius: 105, color: '#2dd4bf', theme: 'resort' },
  ];

  // Track flat building rooftops for helicopter landing & rooftop walking
  const rooftopPads = [];
  function getRoofHeightAt(x, z) {
    let bestY = null;
    for (let i = 0; i < rooftopPads.length; i++) {
      const p = rooftopPads[i];
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        if (bestY === null || p.roofY > bestY) bestY = p.roofY;
      }
    }
    return bestY;
  }

  // Track parks & local city police stations
  const parkZones = [{ name: 'Neon Central Park', x: 18, z: 18, half: 12 }];
  const cityPoliceStations = [{ cityId: 'capital', name: 'Capital Police HQ', x: 58, z: 108 }];

  const zoneById = {};
  for (const c of CITY_DEFS) {
    zoneById[c.id] = makeZone(c.name, c.cx, c.cz, c.radius);
  }
  const zIslands = makeZone('Maritime Archipelago', 400, 200, 380);
  const zKart = makeZone('Apex Karting Arena', -118, 108, 70);

  function updateCulling(px, pz, renderDist = 240) {
    for (const z of cullZones) {
      const d = Math.hypot(px - z.cx, pz - z.cz);
      z.group.visible = d <= z.radius + renderDist;
    }
  }

  const _nearColliders = [];
  function getCollidersNear(x, z) {
    _nearColliders.length = 0;
    for (let i = 0; i < globalColliders.length; i++) _nearColliders.push(globalColliders[i]);
    for (let zi = 0; zi < cullZones.length; zi++) {
      const zObj = cullZones[zi];
      const dx = x - zObj.cx;
      const dz = z - zObj.cz;
      const maxD = zObj.radius + 35;
      if (dx * dx + dz * dz <= maxD * maxD) {
        const cols = zObj.colliders;
        for (let i = 0; i < cols.length; i++) _nearColliders.push(cols[i]);
      }
    }
    return _nearColliders;
  }

  // === CONTINUOUS MULTI-RANGE MOUNTAIN HEIGHTFIELD (Timberpeak, Redrock, Pinecrest, Goldfield) ===
  function smoothstep(edge0, edge1, x) {
    const t = T.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mountainRoadX(z) {
    return 24 * Math.sin((z + 95) * 0.035);
  }

  function getTerrainHeight(x, z) {
    // 1. Timberpeak Alpine North (x: -165..165, z: -320..-92)
    if (x > -165 && x < 165 && z < -92 && z > -320) {
      const riseZ = smoothstep(-92, -185, z) * (1 - smoothstep(-255, -318, z));
      const riseX = smoothstep(-165, -125, x) * (1 - smoothstep(125, 165, x));
      const rise = riseZ * riseX;
      const roadX = mountainRoadX(z);
      const roadClimb = smoothstep(-95, -195, z) * 18.0 * (1 - smoothstep(-235, -280, z));

      const distPlateau = Math.hypot(x - mountainRoadX(-195), z + 195);
      if (distPlateau < 15) return 18.0;

      const rawRidge =
        12.4 +
        Math.sin(x * 0.034) * 6.5 +
        Math.cos((z + 150) * 0.038) * 5.4 +
        Math.sin((x + z) * 0.025) * 4.2;
      const natHeight = Math.max(0, rawRidge * rise * 1.28);

      const distToRoad = Math.abs(x - roadX);
      if (z > -205 && z < -92) {
        if (distToRoad < 6.4) return roadClimb;
        if (distToRoad < 17.5) {
          return T.MathUtils.lerp(roadClimb, natHeight, smoothstep(6.4, 17.5, distToRoad));
        }
      }
      return natHeight;
    }

    // 2. Redrock Western Canyon Highlands (x: -445..-285, z: 70..225)
    if (x > -445 && x < -285 && z > 70 && z < 225) {
      const ex = smoothstep(-445, -400, x) * (1 - smoothstep(-325, -285, x));
      const ez = smoothstep(70, 112, z) * (1 - smoothstep(185, 225, z));
      const ridge = 11.5 + Math.sin(x * 0.042) * 4.2 + Math.cos(z * 0.045) * 3.8;
      return Math.max(0, ridge * ex * ez * 1.15);
    }

    // 3. Pinecrest Northern Peaks (x: -555..-325, z: -500..-325)
    if (x > -555 && x < -325 && z > -500 && z < -325) {
      const ex = smoothstep(-555, -505, x) * (1 - smoothstep(-370, -325, x));
      const ez = smoothstep(-500, -455, z) * (1 - smoothstep(-365, -325, z));
      const ridge = 13.0 + Math.sin((x + 120) * 0.036) * 5.2 + Math.cos(z * 0.038) * 4.5;
      return Math.max(0, ridge * ex * ez * 1.18);
    }

    // 4. Goldfield Eastern Highland Ridge (x: 205..395, z: -485..-355)
    if (x > 205 && x < 395 && z > -485 && z < -355) {
      const ex = smoothstep(205, 248, x) * (1 - smoothstep(355, 395, x));
      const ez = smoothstep(-485, -448, z) * (1 - smoothstep(-390, -355, z));
      const ridge = 10.2 + Math.sin(x * 0.04) * 3.8 + Math.cos(z * 0.045) * 3.4;
      return Math.max(0, ridge * ex * ez * 1.12);
    }

    return 0;
  }

  // Extra Tropical Archipelago Islands
  const extraIslands = [
    { id: 'palm', name: 'Palm Breeze Island', cx: 335, cz: 165, half: 54 },
    { id: 'timber_isle', name: 'Timber Isle', cx: 235, cz: 360, half: 58 },
    { id: 'coral', name: 'Coral Atoll Island', cx: 680, cz: 140, half: 60 },
  ];

  function isWaterAt(x, z) {
    // Raised Islands are walkable land!
    if (x >= 170 && x <= 300 && Math.abs(z) <= 65) return false; // Emerald Port Island
    if (x >= 98 && x <= 186 && Math.abs(z) <= 5.9) return false; // Harbor Bridge
    if (Math.abs(x - 460) <= 65 && Math.abs(z - 240) <= 65) return false; // Sunvale Island
    if (Math.abs(x - 520) <= 65 && Math.abs(z + 10) <= 65) return false; // Sapphire Island
    for (const isl of extraIslands) {
      if (Math.abs(x - isl.cx) <= isl.half && Math.abs(z - isl.cz) <= isl.half) return false;
    }
    // Harbor Marina Pier
    if (x >= 94 && x <= 122 && z >= 28 && z <= 42) return false;
    // Ocean zones: East Sea + Southeast Sea
    if (x > 580) return true;
    if (x > 112 && z > 66) return true;
    if (x > 110 && x < 176 && z > -130 && z <= 68) return true;
    if (x > 296 && x <= 585 && z > -130 && z <= 68) return true;
    return false;
  }

  function getDistrictName(x, z) {
    for (const isl of extraIslands) {
      if (Math.abs(x - isl.cx) <= isl.half + 10 && Math.abs(z - isl.cz) <= isl.half + 10) return isl.name;
    }
    if (Math.hypot(x + 118, z - 108) < 42) return 'Apex Karting Arena';
    let best = CITY_DEFS[0];
    let bestD = Infinity;
    for (const c of CITY_DEFS) {
      const d = Math.hypot(x - c.cx, z - c.cz);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (bestD <= best.radius + 15) return best.name;
    if (isWaterAt(x, z)) return 'Novaterra Sea';
    return 'Novaterra Countryside';
  }

  function getCityAt(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const c of CITY_DEFS) {
      const d = Math.hypot(x - c.cx, z - c.cz);
      if (d <= c.radius + 16 && d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  // === LIGHTING & GTA ATMOSPHERIC SKY RIG ===
  const hemiLight = new T.HemisphereLight(0xcbeeff, 0x5c7349, 0.92);
  scene.add(hemiLight);

  const sunLight = new T.DirectionalLight(0xfff3d6, 1.38);
  sunLight.position.set(35, 55, 25);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 210;
    const d = 76;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.028;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const moonLight = new T.DirectionalLight(0x7ca7e8, 0.25);
  moonLight.position.set(-30, 45, -25);
  scene.add(moonLight);

  // GTA V Procedural Atmospheric Sky Dome (Zenith-to-Horizon + Sun Mie Scatter)
  const skyUniforms = {
    uZenith: { value: new T.Color(0x4a90d9) },
    uHorizon: { value: new T.Color(0xbce0f7) },
    uSunDir: { value: new T.Vector3(0.4, 0.7, -0.3).normalize() },
    uSunCol: { value: new T.Color(0xffe6b3) },
    uSunAmt: { value: 1.0 },
  };
  const skyDome = new T.Mesh(
    new T.SphereGeometry(560, 20, 12),
    new T.ShaderMaterial({
      uniforms: skyUniforms,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform float uSunAmt;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 1.15, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * 0.42 * uSunAmt;
          float core = pow(sunDot, 160.0) * 0.85 * uSunAmt;
          col += uSunCol * (halo + core);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  const sunDisc = new T.Mesh(
    new T.SphereGeometry(7.5, 16, 16),
    new T.MeshBasicMaterial({ color: 0xfff6cc, fog: false })
  );
  const sunCorona = makeGlowSprite(0xffd28a, 46, 46, 0.65);
  if (sunCorona) sunDisc.add(sunCorona);
  scene.add(sunDisc);

  const moonDisc = new T.Mesh(
    new T.SphereGeometry(5.0, 16, 16),
    new T.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
  );
  const moonHalo = makeGlowSprite(0x93c5fd, 22, 22, 0.25);
  if (moonHalo) moonDisc.add(moonHalo);
  scene.add(moonDisc);

  const starCount = 460;
  const starGeo = new T.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const rad = 240;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * rad;
    starPos[i * 3 + 1] = Math.sin(phi) * rad + 25;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * rad;
  }
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({ color: 0xf8fafc, size: 1.7, transparent: true, opacity: 0, fog: false });
  const stars = new T.Points(starGeo, starMat);
  scene.add(stars);

  // === COUNTRY-SCALE GROUND & VAST MARITIME OCEAN (2800x2800m) ===
  const groundMat = stdMat(0x88bc6e, 0.94, 0.01, tex.grass);
  const ground = new T.Mesh(new T.PlaneGeometry(2800, 2800), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  scene.add(ground);

  const oceanMat = new T.MeshStandardMaterial({
    color: 0x177099,
    roughness: 0.14,
    metalness: 0.56,
    bumpMap: tex.waterBump || null,
    bumpScale: 0.14,
    normalMap: (!isSoftwareGl && tex.waterNormal) ? tex.waterNormal : null,
    normalScale: new T.Vector2(0.75, 0.75),
    envMapIntensity: 1.35,
  });
  const oceanEast = new T.Mesh(new T.PlaneGeometry(540, 2800), oceanMat);
  oceanEast.rotation.x = -Math.PI / 2;
  oceanEast.position.set(850, 0.02, 0);
  oceanEast.receiveShadow = true;
  scene.add(oceanEast);

  // Vast Southeast Ocean for sailing & islands (x = 112..850, z = 66..1100)
  const oceanSouthEast = new T.Mesh(new T.PlaneGeometry(880, 1060), oceanMat);
  oceanSouthEast.rotation.x = -Math.PI / 2;
  oceanSouthEast.position.set(550, 0.025, 596);
  oceanSouthEast.receiveShadow = true;
  scene.add(oceanSouthEast);

  // Coastal Bay & Archipelago Channel
  const bayWater = new T.Mesh(new T.PlaneGeometry(490, 200), oceanMat);
  bayWater.rotation.x = -Math.PI / 2;
  bayWater.position.set(355, 0.03, -30);
  bayWater.receiveShadow = true;
  scene.add(bayWater);

  // === COUNTRY INTERSTATE HIGHWAYS CONNECTING MAINLAND CITIES ===
  const roadMat = stdMat(0x3a4048, 0.74, 0.06, tex.asphalt, { envMapIntensity: 0.55 });
  const sidewalkMat = stdMat(0xb6bcc2, 0.88, 0.04, tex.cobble);
  const stripeMat = stdMat(0xfbbf24, 0.65, 0.05);
  const whiteLineMat = stdMat(0xf1f5f9, 0.7, 0.05);

  function addCountryHighway(x1, z1, x2, z2, width = 9.5) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1) return;
    const yaw = Math.atan2(dx, dz);
    const hw = new T.Mesh(new T.BoxGeometry(width, 0.04, len), roadMat);
    hw.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
    hw.rotation.y = yaw;
    hw.receiveShadow = true;
    scene.add(hw);

    const centerLine = new T.Mesh(new T.BoxGeometry(0.22, 0.05, len), stripeMat);
    centerLine.position.set((x1 + x2) / 2, 0.045, (z1 + z2) / 2);
    centerLine.rotation.y = yaw;
    scene.add(centerLine);
  }

  addCountryHighway(-720, 0, 112, 0, 10);        // West-East National Route (Nurburg <-> Capital <-> Harbor)
  addCountryHighway(0, -600, 0, 560, 10);        // North-South National Route
  addCountryHighway(-520, -560, 500, -560, 9.5); // North Corridor (Pinecrest <-> Goldfield)
  addCountryHighway(-520, 540, 85, 540, 9.5);    // South Mainland Corridor
  addCountryHighway(-500, -560, -500, 540, 9.5); // West Corridor
  addCountryHighway(480, -560, 480, -150, 9.5);  // Northeast Corridor (Goldfield <-> Skyport)
  addCountryHighway(0, -245, 280, -245, 9.5);    // Timberpeak <-> Skyport Airport
  addCountryHighway(-680, -480, -500, -480, 9.5);
  addCountryHighway(-280, 540, -280, 220, 9.5);
  addCountryHighway(-480, -220, -215, 0, 9.5);
  addCountryHighway(-118, 108, -72, 72, 8.0);    // Connector to Apex Karting Arena
  addCountryHighway(36, 72, 58, 108, 9.0);       // Police HQ Access Spur
  addCountryHighway(0, 166, -36, 166, 9.0);      // State Prison Access Spur

  // === PROCEDURAL ALPINE, CANYON & HIGHLAND MOUNTAIN MESHES ===
  function buildMountainMesh(cx, cz, spanX, spanZ, segX, segZ, lowHex, midHex, peakHex, threshMid, threshPeak, targetGroup) {
    const g = new T.PlaneGeometry(spanX, spanZ, segX, segZ);
    g.rotateX(-Math.PI / 2);
    const posA = g.attributes.position;
    const cArr = new Float32Array(posA.count * 3);
    const cLow = new T.Color(lowHex);
    const cMid = new T.Color(midHex);
    const cPeak = new T.Color(peakHex);
    const tmpC = new T.Color();
    for (let i = 0; i < posA.count; i++) {
      const wx = posA.getX(i) + cx;
      const wz = posA.getZ(i) + cz;
      const h = getTerrainHeight(wx, wz);
      posA.setXYZ(i, wx, h, wz);
      if (h > threshPeak) tmpC.copy(cMid).lerp(cPeak, smoothstep(threshPeak, threshPeak + 4.5, h));
      else if (h > threshMid) tmpC.copy(cLow).lerp(cMid, smoothstep(threshMid, threshPeak - 0.5, h));
      else tmpC.copy(cLow);
      cArr[i * 3] = tmpC.r;
      cArr[i * 3 + 1] = tmpC.g;
      cArr[i * 3 + 2] = tmpC.b;
    }
    g.setAttribute('color', new T.BufferAttribute(cArr, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.03 }));
    m.receiveShadow = true;
    targetGroup.add(m);
  }

  // 1. Timberpeak Alpine North (Earthy brown dirt base -> lush green -> rocky slopes -> alpine snow tips!)
  buildMountainMesh(0, -206, 330, 228, 104, 76, 0x6f5133, 0x4d7c3f, 0xe5e7eb, 5.2, 16.2, zoneById.timberpeak.group);
  // 2. Redrock Western Sandstone Highlands (Rich terracotta & earthy brown canyon!)
  buildMountainMesh(-365, 148, 162, 156, 36, 36, 0x8b5a2b, 0x6d4c3d, 0xd6b17f, 4.5, 13.0, zoneById.redrock.group);
  // 3. Pinecrest Northern Forest Peaks (Forest green & dark loam brown rock!)
  buildMountainMesh(-440, -412, 232, 176, 44, 38, 0x3b6e3c, 0x6b533b, 0xdbeafe, 6.0, 15.6, zoneById.pinecrest.group);
  // 4. Goldfield Eastern Highland Ridge (Warm ochre dirt & sage grass!)
  buildMountainMesh(300, -420, 192, 132, 38, 30, 0x5c7c42, 0x7a5c3e, 0xf1f5f9, 5.0, 12.8, zoneById.goldfield.group);

  // Paved Switchback Mountain Road + Guardrails
  const mtPosts = stdMat(0xe2e8f0, 0.6, 0.2);
  let prevRx = mountainRoadX(-94);
  let prevRz = -94;
  let prevRy = getTerrainHeight(prevRx, prevRz);
  for (let z = -98; z >= -196; z -= 4) {
    const rx = mountainRoadX(z);
    const ry = getTerrainHeight(rx, z);
    const dx = rx - prevRx;
    const dz = z - prevRz;
    const dy = ry - prevRy;
    const segLen = Math.hypot(dx, dz) + 0.5;
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));

    const seg = new T.Mesh(new T.BoxGeometry(9.2, 0.14, segLen), roadMat);
    seg.position.set((rx + prevRx) / 2, (ry + prevRy) / 2 + 0.06, (z + prevRz) / 2);
    seg.rotation.order = 'YXZ';
    seg.rotation.y = yaw;
    seg.rotation.x = pitch;
    seg.receiveShadow = true;
    zoneById.timberpeak.group.add(seg);

    if (Math.abs(z) % 8 === 0) {
      const stripe = new T.Mesh(new T.BoxGeometry(0.22, 0.16, 2.0), stripeMat);
      stripe.position.copy(seg.position);
      stripe.position.y += 0.02;
      stripe.rotation.copy(seg.rotation);
      zoneById.timberpeak.group.add(stripe);
      addCyl(zoneById.timberpeak.group, 0.14, 0.14, 0.95, 6, mtPosts, rx - 5.1, ry + 0.48, z, false);
      addCyl(zoneById.timberpeak.group, 0.14, 0.14, 0.95, 6, mtPosts, rx + 5.1, ry + 0.48, z, false);
      zoneById.colliders.push({ minX: rx - 5.4, maxX: rx - 4.8, minZ: z - 0.3, maxZ: z + 0.3 });
      zoneById.colliders.push({ minX: rx + 4.8, maxX: rx + 5.4, minZ: z - 0.3, maxZ: z + 0.3 });
    }
    prevRx = rx;
    prevRz = z;
    prevRy = ry;
  }

  const sumX = mountainRoadX(-195);
  const sumY = 18.0;
  addCyl(zoneById.timberpeak.group, 13.5, 14, 0.3, 24, sidewalkMat, sumX, sumY + 0.05, -195, false);
  const lodge = createBuilding({
    x: sumX,
    z: -204,
    w: 8.5,
    h: 4.2,
    d: 6.5,
    wallMap: tex.woodPlanks,
    wallColor: 0x9a6b44,
    roofColor: 0x334155,
    kind: 'house',
    doorZSide: 1,
    signLabel: 'Timberpeak Lodge',
  });
  lodge.group.position.y = sumY;
  zoneById.timberpeak.group.add(lodge.group);

  // === NOVATERRA CAPITAL (0, 0) ===
  const zCap = zoneById.capital;
  const roadOffsets = [-72, -36, 0, 36, 72];
  const roadLen = 190;
  const roadW = 9.0;

  const _stripeTransforms = [];
  for (const x of roadOffsets) {
    addBox(zCap.group, roadW + 3.2, 0.07, roadLen + 3.2, sidewalkMat, x, 0.015, 0, false);
    addBox(zCap.group, roadW, 0.04, roadLen, roadMat, x, 0.05, 0, false);
    for (let z = -88; z <= 88; z += 6.0) {
      if (roadOffsets.some((r) => Math.abs(z - r) < 5.5)) continue;
      _stripeTransforms.push([x, 0.075, z, 0]);
    }
  }
  for (const z of roadOffsets) {
    addBox(zCap.group, roadLen + 3.2, 0.07, roadW + 3.2, sidewalkMat, 0, 0.015, z, false);
    addBox(zCap.group, roadLen, 0.04, roadW, roadMat, 0, 0.052, z, false);
    for (let x = -88; x <= 88; x += 6.0) {
      if (roadOffsets.some((r) => Math.abs(x - r) < 5.5)) continue;
      _stripeTransforms.push([x, 0.077, z, Math.PI / 2]);
    }
  }
  if (_stripeTransforms.length > 0) {
    const stripeInst = new T.InstancedMesh(new T.BoxGeometry(0.18, 0.02, 2.5), stripeMat, _stripeTransforms.length);
    const _dummy = new T.Object3D();
    _stripeTransforms.forEach(([sx, sy, sz, ry], idx) => {
      _dummy.position.set(sx, sy, sz);
      _dummy.rotation.set(0, ry, 0);
      _dummy.updateMatrix();
      stripeInst.setMatrixAt(idx, _dummy.matrix);
    });
    stripeInst.instanceMatrix.needsUpdate = true;
    stripeInst.frustumCulled = false;
    zCap.group.add(stripeInst);
  }

  // Dedicated zebra crosswalks at main Capital intersections for safe pedestrian crossings
  const cwCenters = [-36, 0, 36];
  for (const cx of cwCenters) {
    for (const cz of cwCenters) {
      for (let s = -3.2; s <= 3.2; s += 1.3) {
        addBox(zCap.group, 0.65, 0.02, 2.1, whiteLineMat, cx + s, 0.08, cz - 6.0, false);
        addBox(zCap.group, 0.65, 0.02, 2.1, whiteLineMat, cx + s, 0.08, cz + 6.0, false);
        addBox(zCap.group, 2.1, 0.02, 0.65, whiteLineMat, cx - 6.0, 0.08, cz + s, false);
        addBox(zCap.group, 2.1, 0.02, 0.65, whiteLineMat, cx + 6.0, 0.08, cz + s, false);
      }
    }
  }

  // Harbor Bridge & Emerald Port Island (x = 104..265)
  addBox(zoneById.emerald.group, 86, 0.45, 11.5, stdMat(0x64748b, 0.7, 0.25), 142, 0.65, 0);
  addBox(zoneById.emerald.group, 86, 0.08, 9.2, roadMat, 142, 0.9, 0, false);
  for (const px of [118, 142, 166]) {
    addBox(zoneById.emerald.group, 1.2, 7.5, 0.9, stdMat(0xe2e8f0, 0.4, 0.6), px, 4.0, -5.4);
    addBox(zoneById.emerald.group, 1.2, 7.5, 0.9, stdMat(0xe2e8f0, 0.4, 0.6), px, 4.0, 5.4);
    zoneById.emerald.colliders.push({ minX: px - 0.7, maxX: px + 0.7, minZ: -5.9, maxZ: -4.9 });
    zoneById.emerald.colliders.push({ minX: px - 0.7, maxX: px + 0.7, minZ: 4.9, maxZ: 5.9 });
  }
  addBox(zoneById.emerald.group, 130, 0.9, 130, stdMat(0xecd6a5, 0.92, 0.02), 235, 0.32, 0, false);
  addBox(zoneById.emerald.group, 116, 0.2, 116, groundMat, 235, 0.72, 0, false);
  // Coastal Airstrip on Emerald Island South side so player can fly right away too!
  addBox(zoneById.emerald.group, 82, 0.08, 13, stdMat(0x272d34, 0.85, 0.06, tex.runway), 235, 0.86, 52, false);

  // === EXPANDED NURBURG APEX RING GRAND PRIX CIRCUIT (~1,050m Long Loop, Finish at t = 0.0!) ===
  const zTrack = zoneById.nurburg;
  zTrack.radius = 235;
  const trackPoints = [
    new T.Vector3(-164, 0, 0),
    new T.Vector3(-164, 0, 82),
    new T.Vector3(-192, 0, 128),
    new T.Vector3(-254, 0, 134),
    new T.Vector3(-305, 0, 92),
    new T.Vector3(-348, 0, 114),
    new T.Vector3(-394, 0, 68),
    new T.Vector3(-396, 0, -24),
    new T.Vector3(-368, 0, -108),
    new T.Vector3(-304, 0, -138),
    new T.Vector3(-252, 0, -86),
    new T.Vector3(-210, 0, -124),
    new T.Vector3(-168, 0, -88),
  ];
  const raceCurve = new T.CatmullRomCurve3(trackPoints, true, 'catmullrom', 0.45);
  const trackSamples = 340;
  const trackHalfW = 7.4;
  const sampled = raceCurve.getSpacedPoints(trackSamples);
  const posArr = [];
  const uvArr = [];
  const idxArr = [];
  for (let i = 0; i <= trackSamples; i++) {
    const p = sampled[i % trackSamples];
    const pNext = sampled[(i + 1) % trackSamples];
    const tx = pNext.x - p.x;
    const tz = pNext.z - p.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    posArr.push(p.x - nx * trackHalfW, 0.08, p.z - nz * trackHalfW);
    posArr.push(p.x + nx * trackHalfW, 0.08, p.z + nz * trackHalfW);
    const v = (i / trackSamples) * 2.2;
    uvArr.push(0, v, 1, v);
    if (i < trackSamples) {
      const b = i * 2;
      idxArr.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const trackGeo = new T.BufferGeometry();
  trackGeo.setAttribute('position', new T.Float32BufferAttribute(posArr, 3));
  trackGeo.setAttribute('uv', new T.Float32BufferAttribute(uvArr, 2));
  trackGeo.setIndex(idxArr);
  trackGeo.computeVertexNormals();
  const trackMesh = new T.Mesh(
    trackGeo,
    new T.MeshStandardMaterial({ map: tex.raceTrack, roughness: 0.78, metalness: 0.06 })
  );
  trackMesh.receiveShadow = true;
  zTrack.group.add(trackMesh);

  // Align Finish/Start Gantry directly at t = 0.0 so Lap & Position math matches 100%!
  const raceStartPos = raceCurve.getPointAt(0.0);
  const raceStartTan = raceCurve.getTangentAt(0.0);
  const startHeading = Math.atan2(raceStartTan.x, raceStartTan.z);

  const gantry = new T.Group();
  gantry.position.set(raceStartPos.x, 0, raceStartPos.z);
  gantry.rotation.y = startHeading;
  addCyl(gantry, 0.28, 0.34, 6.2, 8, stdMat(0xe2e8f0, 0.3, 0.7), -7.9, 3.1, 0);
  addCyl(gantry, 0.28, 0.34, 6.2, 8, stdMat(0xe2e8f0, 0.3, 0.7), 7.9, 3.1, 0);
  addBox(gantry, 16.4, 1.4, 1.1, stdMat(0x0f172a, 0.4, 0.3), 0, 5.9, 0);
  addBox(gantry, 14.4, 0.85, 1.16, stdMat(0xef4444, 0.3, 0.2, null, { emissive: 0xdc2626, emissiveIntensity: 0.65 }), 0, 5.9, 0, false);
  addBox(gantry, 14.8, 0.04, 2.5, stdMat(0xffffff, 0.6, 0.1, tex.checkered), 0, 0.11, 0, false);
  zTrack.group.add(gantry);

  // Collidable Gantry pillars + Larger Grandstand + Tire Barriers
  zTrack.colliders.push({ minX: raceStartPos.x - 8.3, maxX: raceStartPos.x - 7.4, minZ: raceStartPos.z - 0.5, maxZ: raceStartPos.z + 0.5 });
  zTrack.colliders.push({ minX: raceStartPos.x + 7.4, maxX: raceStartPos.x + 8.3, minZ: raceStartPos.z - 0.5, maxZ: raceStartPos.z + 0.5 });
  addBox(zTrack.group, 5.5, 5.2, 34, stdMat(0x334155, 0.8, 0.1), -180, 2.6, 20);
  addBox(zTrack.group, 3.0, 0.45, 32, stdMat(0xef4444, 0.7, 0.1), -177.5, 3.8, 20);
  zTrack.colliders.push({ minX: -183, maxX: -177, minZ: 3, maxZ: 37 });

  const tireMat = stdMat(0x18181b, 0.88, 0.06);
  const barrierMat = stdMat(0xef4444, 0.65, 0.12);
  const tireGeo = new T.CylinderGeometry(0.62, 0.62, 0.9, 12);
  const blackTires = new T.InstancedMesh(tireGeo, tireMat, 36);
  const redTires = new T.InstancedMesh(tireGeo, barrierMat, 36);
  const _tireDummy = new T.Object3D();
  for (let i = 0; i < 72; i++) {
    const p = raceCurve.getPointAt(i / 72);
    const tn = raceCurve.getTangentAt(i / 72);
    const tx = p.x - tn.z * 9.5;
    const tz = p.z + tn.x * 9.5;
    _tireDummy.position.set(tx, 0.44, tz);
    _tireDummy.rotation.set(0, 0, 0);
    _tireDummy.updateMatrix();
    if (i % 2 === 0) blackTires.setMatrixAt(Math.floor(i / 2), _tireDummy.matrix);
    else redTires.setMatrixAt(Math.floor(i / 2), _tireDummy.matrix);
    zTrack.colliders.push({ minX: tx - 0.65, maxX: tx + 0.65, minZ: tz - 0.65, maxZ: tz + 0.65 });
  }
  blackTires.instanceMatrix.needsUpdate = true;
  redTires.instanceMatrix.needsUpdate = true;
  blackTires.frustumCulled = false;
  redTires.frustumCulled = false;
  zTrack.group.add(blackTires);
  zTrack.group.add(redTires);

  const raceRivals = [
    { ...createCar({ color: 0x06b6d4, variant: 'f1', name: 'Cyan Apex F1', maxSpeed: 36 }), t: 0.016, lane: -2.8, baseSpeed: 0.0255, speed: 0.0255, lap: 1 },
    { ...createCar({ color: 0xf59e0b, variant: 'mclaren', name: 'Solar McLaren', maxSpeed: 31 }), t: 0.013, lane: 2.8, baseSpeed: 0.0242, speed: 0.0242, lap: 1 },
    { ...createCar({ color: 0xa855f7, variant: 'koenigsegg', name: 'Violet Jesko', maxSpeed: 34 }), t: 0.010, lane: -2.6, baseSpeed: 0.0230, speed: 0.0230, lap: 1 },
  ];
  raceRivals.forEach((rv) => {
    const p = raceCurve.getPointAt(rv.t);
    const tn = raceCurve.getTangentAt(rv.t);
    rv.group.position.set(p.x - tn.z * rv.lane, 0, p.z + tn.x * rv.lane);
    rv.group.rotation.y = Math.atan2(tn.x, tn.z);
    zTrack.group.add(rv.group);
  });

  // === SKYPORT INTERNATIONAL AIRPORT (280, -245) ===
  const zAirport = zoneById.skyport;
  addBox(zAirport.group, 22, 0.1, 210, stdMat(0x272d34, 0.86, 0.06, tex.runway), 280, 0.05, -245, false);
  addBox(zAirport.group, 90, 0.08, 70, sidewalkMat, 240, 0.03, -245, false);
  // Airport Control Tower + Hangars
  addBox(zAirport.group, 8, 18, 8, stdMat(0xcbd5e1, 0.6, 0.2), 232, 9, -275);
  addBox(zAirport.group, 11, 3.5, 11, stdMat(0x0284c7, 0.2, 0.6, null, { emissive: 0x0ea5e9, emissiveIntensity: 0.35 }), 232, 19.5, -275, false);
  zAirport.colliders.push({ minX: 227.5, maxX: 236.5, minZ: -279.5, maxZ: -270.5 });
  for (const hz of [-245, -218]) {
    addBox(zAirport.group, 20, 7.5, 16, stdMat(0x475569, 0.7, 0.3), 236, 3.75, hz);
    zAirport.colliders.push({ minX: 225.8, maxX: 246.2, minZ: hz - 8.2, maxZ: hz + 8.2 });
  }

  // === SHARED LISTS FOR ANIMATION, DOORS, TRAFFIC, LIGHTS ===
  const winMats = [];
  const animatedDoors = [];
  const streetLamps = [];
  const lampLights = [];
  const outsidePlaces = [];
  const interiors = {};
  const fuelStations = [];
  const repairGarages = [];
  const trees = [];

  const poleMat = stdMat(0x27323d, 0.45, 0.72);
  const barkMat = stdMat(0x5c3e26, 0.92, 0.02, tex.bark);
  const oakLeafMat = stdMat(0x468946, 0.86, 0.02, tex.leaves);
  const pineLeafMat = stdMat(0x2b613c, 0.88, 0.02, tex.leaves);
  const cherryLeafMat = stdMat(0xf48fb1, 0.84, 0.02);
  const canopyClusterGeo = new T.DodecahedronGeometry(1.0, 1);

  // Prevent any tree from EVER spawning inside an asphalt highway, city street, runway, or race circuit!
  const _roadGuardPts = [];
  for (let i = 0; i < 120; i++) _roadGuardPts.push(raceCurve.getPointAt(i / 120));

  function distToSegment(px, pz, x1, z1, x2, z2) {
    const vx = x2 - x1;
    const vz = z2 - z1;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
    return Math.hypot(px - (x1 + t * vx), pz - (z1 + t * vz));
  }

  function isOnRoadOrTrack(x, z, clearance = 6.8) {
    // National highways
    if (Math.abs(z) < clearance && x >= -725 && x <= 188) return true;
    if (Math.abs(x) < clearance && z >= -605 && z <= 565) return true;
    if (Math.abs(z + 560) < clearance && x >= -525 && x <= 505) return true;
    if (Math.abs(z - 540) < clearance && x >= -525 && x <= 90) return true;
    if (Math.abs(x + 500) < clearance && z >= -565 && z <= 545) return true;
    if (Math.abs(x - 480) < clearance && z >= -565 && z <= -145) return true;
    if (Math.abs(z + 245) < clearance && x >= -10 && x <= 290) return true;
    if (Math.abs(z + 480) < clearance && x >= -685 && x <= -495) return true;
    if (Math.abs(x + 280) < clearance && z >= 215 && z <= 545) return true;
    // Diagonal Ironforge-Nurburg highway & Police HQ / Prison / Kart access spurs
    if (distToSegment(x, z, -480, -220, -215, 0) < clearance + 1.2) return true;
    if (distToSegment(x, z, -118, 108, -72, 72) < clearance) return true;
    if (distToSegment(x, z, 36, 72, 58, 108) < clearance + 0.5) return true;
    if (distToSegment(x, z, 0, 166, -36, 166) < clearance + 0.5) return true;
    // Mountain switchback road
    if (Math.abs(x - mountainRoadX(z)) < clearance + 1.8 && z < -90 && z > -210) return true;
    // Capital street grid
    if (Math.abs(x) <= 98 && Math.abs(z) <= 98) {
      if (roadOffsets.some((r) => Math.abs(x - r) < clearance || Math.abs(z - r) < clearance)) return true;
    }
    // Satellite city 3x3 asphalt grids
    for (const c of CITY_DEFS) {
      if (c.id === 'capital' || c.id === 'timberpeak' || c.id === 'nurburg') continue;
      if (Math.abs(x - c.cx) <= 72 && Math.abs(z - c.cz) <= 72) {
        if ([-42, 0, 42].some((off) => Math.abs(x - (c.cx + off)) < clearance || Math.abs(z - (c.cz + off)) < clearance)) {
          return true;
        }
      }
    }
    // Airport runways
    if (x >= 264 && x <= 296 && z >= -355 && z <= -135) return true;
    if (x >= 188 && x <= 282 && z >= 40 && z <= 64) return true;
    if (x >= 464 && x <= 492 && z >= -615 && z <= -465) return true;
    // Apex Karting Arena
    if (x >= -156 && x <= -80 && z >= 79 && z <= 137) return true;
    // Nurburg Apex Ring curve
    for (let i = 0; i < _roadGuardPts.length; i++) {
      const rp = _roadGuardPts[i];
      if (Math.hypot(x - rp.x, z - rp.z) < 11.5) return true;
    }
    return false;
  }

  function addVoxelTree(x, z, type = 'oak', s = 1, zone = zCap, baseY = null) {
    if (isOnRoadOrTrack(x, z, 6.8)) return;
    const tg = new T.Group();
    const y = baseY !== null ? baseY : getTerrainHeight(x, z);
    tg.position.set(x, y, z);
    tg.scale.setScalar(s);
    tg.rotation.y = (x * 0.7 + z * 0.4) % (Math.PI * 2);

    if (type === 'pine') {
      addCyl(tg, 0.18, 0.34, 2.4, 8, barkMat, 0, 1.2, 0);
      const tier1 = new T.Mesh(new T.ConeGeometry(1.75, 2.3, 9), pineLeafMat);
      tier1.position.y = 2.65;
      tier1.castShadow = !isSoftwareGl;
      tg.add(tier1);
      const tier2 = new T.Mesh(new T.ConeGeometry(1.32, 2.0, 9), pineLeafMat);
      tier2.position.y = 3.85;
      tg.add(tier2);
      const tier3 = new T.Mesh(new T.ConeGeometry(0.82, 1.6, 8), pineLeafMat);
      tier3.position.y = 4.95;
      tg.add(tier3);
    } else {
      const lMat = type === 'cherry' ? cherryLeafMat : oakLeafMat;
      addCyl(tg, 0.2, 0.36, 2.5, 8, barkMat, 0, 1.25, 0);
      const bL = addCyl(tg, 0.11, 0.16, 1.25, 6, barkMat, -0.35, 2.45, 0.1, false);
      bL.rotation.z = 0.55;
      const bR = addCyl(tg, 0.11, 0.16, 1.25, 6, barkMat, 0.35, 2.55, -0.1, false);
      bR.rotation.z = -0.52;

      const crown = new T.Group();
      crown.position.set(0, 3.25, 0);
      const puffs = [
        [0, 0.45, 0, 1.38, 1.08, 1.38],
        [-0.85, -0.1, 0.35, 1.02, 0.88, 1.02],
        [0.82, -0.05, -0.32, 1.05, 0.86, 1.05],
        [0.15, 0.08, 0.82, 0.96, 0.84, 0.96],
        [-0.25, 0.12, -0.8, 0.94, 0.82, 0.94],
      ];
      for (const [px, py, pz, sx, sy, sz] of puffs) {
        const cm = new T.Mesh(canopyClusterGeo, lMat);
        cm.position.set(px, py, pz);
        cm.scale.set(sx, sy, sz);
        cm.receiveShadow = true;
        crown.add(cm);
      }
      tg.add(crown);
      trees.push({ crown, phase: x * 0.3 + z * 0.2 });
    }
    const targetGroup = (zone && zone.group) ? zone.group : (zone && typeof zone.add === 'function' ? zone : scene);
    const targetCols = (zone && Array.isArray(zone.colliders)) ? zone.colliders : globalColliders;
    targetGroup.add(tg);
    // Solid collidable tree trunk!
    targetCols.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 });
  }

  function registerBuilding(cfg, interiorKind = null, interiorCoords = null, zone = zCap, yOffset = 0) {
    const b = createBuilding(cfg);
    if (yOffset) b.group.position.y = yOffset;
    zone.group.add(b.group);
    winMats.push(b.winMat);
    zone.colliders.push(b.bounds);
    if (b.isFlatRoof && typeof b.roofY === 'number') {
      rooftopPads.push({
        minX: b.bounds.minX + 0.5,
        maxX: b.bounds.maxX - 0.5,
        minZ: b.bounds.minZ + 0.5,
        maxZ: b.bounds.maxZ - 0.5,
        roofY: yOffset + b.roofY,
        label: cfg.signLabel || 'Rooftop Pad',
      });
    }

    if (interiorKind && interiorCoords) {
      const iZone = createInteriorZone(interiorKind, interiorCoords[0], interiorCoords[1]);
      scene.add(iZone.group);
      interiors[interiorKind] = iZone;
    }

    const mappedKey = interiorKind || (cfg.kind === 'tower' || cfg.kind === 'skyscraper' ? 'tower_multi' : 'house_multi');
    if (mappedKey && cfg.kind !== 'drive_thru') {
      const ex = b.exitVec || new T.Vector3(0, 0, cfg.doorZSide || 1);
      outsidePlaces.push({
        name: `Enter ${cfg.signLabel || 'Building'}`,
        x: b.doorWorld.x,
        y: yOffset,
        z: b.doorWorld.z,
        r: 2.8,
        type: 'enter_interior',
        interiorKey: mappedKey,
        doorPivot: b.doorPivot,
        exitReturnPos: new T.Vector3(b.doorWorld.x + ex.x * 1.6, yOffset, b.doorWorld.z + ex.z * 1.6),
      });
      animatedDoors.push({ pivot: b.doorPivot, x: b.doorWorld.x, z: b.doorWorld.z, open: 0 });
    }

    // Automatically register an interactive multi-floor Elevator for EVERY building taller than 5 floors!
    const numFloors = Math.max(1, Math.round((cfg.h || 5) / 3.4));
    if (numFloors > 5 && cfg.kind !== 'drive_thru') {
      const ex = b.exitVec || new T.Vector3(0, 0, cfg.doorZSide || 1);
      const sideX = -ex.z;
      const sideZ = ex.x;
      const padX = b.doorWorld.x + sideX * 2.8 + ex.x * 0.4;
      const padZ = b.doorWorld.z + sideZ * 2.8 + ex.z * 0.4;
      const topY = yOffset + b.roofY;
      // Visible glowing lobby elevator button kiosk beside building entrance
      const kiosk = new T.Group();
      kiosk.position.set(padX, yOffset, padZ);
      addBox(kiosk, 0.95, 2.25, 0.35, stdMat(0x1e293b, 0.4, 0.6), 0, 1.125, 0, false);
      addBox(kiosk, 0.68, 0.42, 0.4, stdMat(0x38bdf8, 0.2, 0.3, null, { emissive: 0x0284c7, emissiveIntensity: 0.78 }), 0, 1.72, 0, false);
      zone.group.add(kiosk);

      // Build clean clickable floor list (G, intermediate sky-balcony floors, and Top Rooftop!)
      const floorList = [{ floor: 1, label: 'G — Lobby', y: yOffset, isGround: true }];
      const step = numFloors > 14 ? 4 : numFloors > 9 ? 3 : 2;
      for (let f = step + 1; f < numFloors; f += step) {
        floorList.push({
          floor: f,
          label: `${f}F — Balcony Deck`,
          y: yOffset + Math.min(b.roofY - 0.5, (f - 1) * 3.4 + 0.5),
          isBalcony: true,
        });
      }
      floorList.push({
        floor: numFloors,
        label: `${numFloors}F — Rooftop Terrace`,
        y: topY,
        isTop: true,
      });

      const elevId = `elev_${elevators.length}`;
      const elevObj = {
        id: elevId,
        name: cfg.signLabel || `${numFloors}-Floor Tower`,
        floors: floorList,
        groundX: padX,
        groundZ: padZ,
        groundY: yOffset,
        topX: cfg.x,
        topZ: cfg.z,
        bounds: {
          minX: b.bounds.minX + 0.4,
          maxX: b.bounds.maxX - 0.4,
          minZ: b.bounds.minZ + 0.4,
          maxZ: b.bounds.maxZ - 0.4,
        },
        balconyX: b.doorWorld.x + ex.x * 0.4,
        balconyZ: b.doorWorld.z + ex.z * 0.4,
      };
      elevators.push(elevObj);

      // Ground lobby elevator trigger
      outsidePlaces.push({
        name: `Elevator (${numFloors}F) — ${elevObj.name}`,
        x: padX,
        y: yOffset,
        z: padZ,
        r: 2.9,
        type: 'elevator_panel',
        elevatorId: elevId,
        currentFloor: 1,
      });
      // Rooftop elevator return trigger
      outsidePlaces.push({
        name: `Elevator Down — ${elevObj.name}`,
        x: cfg.x,
        y: topY,
        z: cfg.z,
        r: 3.6,
        type: 'elevator_panel',
        elevatorId: elevId,
        currentFloor: numFloors,
        minY: topY - 4.0,
        maxY: topY + 6.0,
      });
    }
    return b;
  }

  // Pooled Multi-Floor Interiors shared across all neighborhood houses, towers, Police HQ & Prison
  interiors.house_multi = createInteriorZone('house_multi', 1920, 0);
  scene.add(interiors.house_multi.group);
  interiors.tower_multi = createInteriorZone('tower_multi', 1980, 0);
  scene.add(interiors.tower_multi.group);
  interiors.police_hq = createInteriorZone('police_hq', 2040, 0);
  scene.add(interiors.police_hq.group);
  interiors.prison_block = createInteriorZone('prison_block', 2100, 0);
  scene.add(interiors.prison_block.group);

  // Also make Timberpeak Mountain Lodge enterable!
  outsidePlaces.push({
    name: `Enter ${lodge.signLabel}`,
    x: lodge.doorWorld.x,
    y: sumY,
    z: lodge.doorWorld.z,
    r: 2.8,
    type: 'enter_interior',
    interiorKey: 'house_multi',
    doorPivot: lodge.doorPivot,
    exitReturnPos: new T.Vector3(lodge.doorWorld.x + lodge.exitVec.x * 1.6, sumY, lodge.doorWorld.z + lodge.exitVec.z * 1.6),
  });
  animatedDoors.push({ pivot: lodge.doorPivot, x: lodge.doorWorld.x, z: lodge.doorWorld.z, open: 0 });
  zoneById.timberpeak.colliders.push(lodge.bounds);

  // Capital Interiors & Core Buildings (Vibrant architectural colors — zero white washout!)
  registerBuilding({ x: -18, z: -19, w: 10.5, h: 5.4, d: 8.2, wallMap: tex.plaster, wallColor: 0xd9a06b, roofColor: 0x8b3a2b, kind: 'house', doorZSide: 1, signLabel: 'Home Villa' }, 'home', [1500, 0]);
  registerBuilding({ x: 18, z: -18, w: 11.5, h: 5.0, d: 8.0, wallMap: tex.brick, wallColor: 0xb8644e, accentColor: 0x0284c7, kind: 'shop', doorZSide: 1, signLabel: 'FreshMart' }, 'shop', [1560, 0]);
  registerBuilding({ x: -18, z: 17, w: 10.2, h: 4.8, d: 7.5, wallMap: tex.woodPlanks, wallColor: 0xc9965d, accentColor: 0xb45309, kind: 'cafe', doorZSide: -1, signLabel: 'Horizon Café' }, 'cafe', [1620, 0]);
  registerBuilding({ x: -50, z: 17, w: 10.0, h: 4.8, d: 7.5, wallMap: tex.plaster, wallColor: 0xb85c88, accentColor: 0xdb2777, kind: 'clothes', doorZSide: 1, rotY: Math.PI / 2, signLabel: 'Aura Boutique' }, 'clothes', [1680, 0]);
  registerBuilding({ x: -18, z: 53, w: 13.0, h: 6.2, d: 10.5, wallMap: tex.brick, wallColor: 0x312e81, accentColor: 0xf43f5e, kind: 'cinema', doorZSide: -1, signLabel: 'Starlight Cinema' }, 'cinema', [1740, 0]);
  registerBuilding({ x: -53, z: -52, w: 13.5, h: 36, d: 13.5, wallMap: tex.plaster, wallColor: 0x4e6e88, kind: 'skyscraper', doorZSide: 1, signLabel: 'Novaterra Grand Skyscraper' }, 'skyscraper', [1800, 0]);
  registerBuilding({ x: 18, z: -53, w: 14.0, h: 7.2, d: 11.0, wallMap: tex.plaster, wallColor: 0xd4c2a3, kind: 'cityhall', doorZSide: 1, signLabel: 'Novaterra City Hall' }, 'cityhall', [1860, 0]);

  // Real Exterior Panoramic Elevator Shaft & 36m Rooftop Skydeck on Novaterra Grand Skyscraper (-53, -52)!
  const skyDeckY = 36.6;
  const elevCab = new T.Group();
  elevCab.position.set(-44.6, 0.15, -52);
  addBox(elevCab, 3.0, 0.25, 3.0, stdMat(0xf59e0b, 0.3, 0.7), 0, 0, 0);
  addBox(elevCab, 3.0, 2.5, 0.12, new T.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, roughness: 0.1 }), 0, 1.35, -1.45, false);
  addBox(elevCab, 0.12, 2.5, 3.0, new T.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, roughness: 0.1 }), -1.45, 1.35, 0, false);
  zCap.group.add(elevCab);
  // Glass Elevator Guide Rails
  addBox(zCap.group, 0.25, skyDeckY + 2, 0.25, poleMat, -46.1, skyDeckY / 2, -53.5, false);
  addBox(zCap.group, 0.25, skyDeckY + 2, 0.25, poleMat, -43.1, skyDeckY / 2, -53.5, false);
  // Rooftop Skydeck Observatory Platform & Guardrails at y = 36.6m
  addBox(zCap.group, 14.2, 0.4, 14.2, stdMat(0x1e293b, 0.4, 0.4), -53, skyDeckY - 0.1, -52, false);
  addBox(zCap.group, 5.2, 0.35, 4.2, stdMat(0xf59e0b, 0.3, 0.6), -45.2, skyDeckY - 0.1, -52, false);
  const elevatorSystem = {
    cab: elevCab,
    x: -44.6,
    z: -52,
    y: 0.15,
    topY: skyDeckY,
    state: 'idle', // 'idle' | 'going_up' | 'going_down'
    floor: 1, // 1 or 40
  };
  outsidePlaces.push(
    { name: 'Ride Glass Elevator to 40F Skydeck', x: -44.6, z: -52, r: 2.8, type: 'elevator_outside', minY: 0, maxY: 4 },
    { name: 'Take Elevator Down to Ground Lobby', x: -44.6, z: -52, r: 3.0, type: 'elevator_outside', minY: 32, maxY: 42 }
  );

  // === ICONIC LANDMARK: NOVA-TOWER (Eiffel-Inspired Lattice Tower, 88m) at (86, -86) ===
  const novaTower = createNovaTower({ x: 86, z: -86 });
  scene.add(novaTower.group);
  novaTower.colliders.forEach((c) => { zCap.colliders.push(c); globalColliders.push(c); });
  const novaFloors = [
    { floor: 0, label: 'G — Champ Plaza', y: 0.35, isGround: true },
    { floor: 1, label: '1st Deck (22m)', y: 22.65, isDeck: true, half: 7.1 },
    { floor: 2, label: '2nd Deck (44m)', y: 44.65, isDeck: true, half: 4.7 },
    { floor: 3, label: 'Top Panoramic Deck (66m)', y: 66.65, isDeck: true, half: 2.9, isTop: true },
  ];
  const novaElev = {
    id: 'elev_nova_tower',
    name: 'Nova-Tower (88m)',
    floors: novaFloors,
    groundX: 86,
    groundZ: -70.5,
    groundY: 0,
    topX: 86,
    topZ: -86,
    isLandmark: true,
    bounds: { minX: 78.9, maxX: 93.1, minZ: -93.1, maxZ: -78.9 },
  };
  elevators.push(novaElev);
  novaFloors.forEach((fl) => {
    rooftopPads.push({
      minX: 86 - (fl.half || 10),
      maxX: 86 + (fl.half || 10),
      minZ: -86 - (fl.half || 10),
      maxZ: -86 + (fl.half || 10),
      roofY: fl.y,
      label: `Nova-Tower ${fl.label}`,
    });
    outsidePlaces.push({
      name: fl.isGround ? 'Nova-Tower Elevator (Select Deck)' : `Nova-Tower Elevator (${fl.label})`,
      x: fl.isGround ? 86 : 86,
      z: fl.isGround ? -70.5 : -86,
      y: fl.y,
      r: fl.isGround ? 4.2 : 4.2,
      type: 'elevator_panel',
      elevatorId: 'elev_nova_tower',
      currentFloor: fl.floor,
      minY: fl.y - 4.0,
      maxY: fl.y + 6.0,
    });
  });

  // === ICONIC LANDMARK: BURJ NOVATERRA (Burj Khalifa-Inspired Supertall, 118m) at (-92, -92) ===
  const burjTower = createBurjTower({ x: -92, z: -92 });
  scene.add(burjTower.group);
  burjTower.colliders.forEach((c) => { zCap.colliders.push(c); globalColliders.push(c); });
  const burjFloors = [
    { floor: 0, label: 'G — Fountain Lobby', y: 0.35, isGround: true },
    { floor: 12, label: '12F Terrace (18m)', y: 18.4, isDeck: true, half: 7.5 },
    { floor: 24, label: '24F Sky Lounge (36m)', y: 36.4, isDeck: true, half: 6.1 },
    { floor: 36, label: '36F Horizon Deck (54m)', y: 54.4, isDeck: true, half: 4.8 },
    { floor: 48, label: '48F Cloud Obs. (72m)', y: 72.4, isDeck: true, half: 3.7 },
    { floor: 60, label: '60F At The Top! (88m)', y: 88.4, isDeck: true, half: 2.8, isTop: true },
  ];
  const burjElev = {
    id: 'elev_burj_novaterra',
    name: 'Burj Novaterra (118m)',
    floors: burjFloors,
    groundX: -92,
    groundZ: -74.5,
    groundY: 0,
    topX: -92,
    topZ: -92,
    isLandmark: true,
    bounds: { minX: -100, maxX: -84, minZ: -100, maxZ: -84 },
  };
  elevators.push(burjElev);
  burjFloors.forEach((fl) => {
    rooftopPads.push({
      minX: -92 - (fl.half || 10),
      maxX: -92 + (fl.half || 10),
      minZ: -92 - (fl.half || 10),
      maxZ: -92 + (fl.half || 10),
      roofY: fl.y,
      label: `Burj Novaterra ${fl.label}`,
    });
    outsidePlaces.push({
      name: fl.isGround ? 'Burj Novaterra Express Elevator' : `Burj Elevator (${fl.label})`,
      x: fl.isGround ? -92 : -92,
      z: fl.isGround ? -74.5 : -92,
      y: fl.y,
      r: 4.5,
      type: 'elevator_panel',
      elevatorId: 'elev_burj_novaterra',
      currentFloor: fl.floor,
      minY: fl.y - 4.0,
      maxY: fl.y + 6.0,
    });
  });

  // Cafe Umbrellas (with colliders)
  for (const ux of [-21, -15]) {
    addCyl(zCap.group, 0.75, 0.75, 0.08, 12, stdMat(0x7c5335, 0.7, 0.05), ux, 0.85, 10.2);
    addCyl(zCap.group, 0.06, 0.08, 2.5, 8, poleMat, ux, 1.25, 10.2);
    const umb = new T.Mesh(new T.ConeGeometry(1.7, 0.7, 8), stdMat(0xd97706, 0.75, 0.05));
    umb.position.set(ux, 2.55, 10.2);
    umb.castShadow = true;
    zCap.group.add(umb);
    zCap.colliders.push({ minX: ux - 0.7, maxX: ux + 0.7, minZ: 9.5, maxZ: 10.9 });
  }

  // Drive-Thru, Fuel Stations & Repair Garages
  const driveThru = createDriveThruBuilding({ x: 51, z: 17 });
  zCap.group.add(driveThru.group);
  winMats.push(driveThru.winMat);
  zCap.colliders.push(driveThru.bounds);

  const fuelBrands = [
    { brand: 'NovaFuel', color: 0x22c55e, hex: '#22c55e' },
    { brand: 'FuFuEL', color: 0xf97316, hex: '#f97316' },
    { brand: 'VoltPeak', color: 0x38bdf8, hex: '#38bdf8' },
    { brand: 'TurboDrop', color: 0xef4444, hex: '#ef4444' },
    { brand: 'AeroGas', color: 0xa855f7, hex: '#a855f7' },
    { brand: 'EcoSpark', color: 0x10b981, hex: '#10b981' },
    { brand: 'NitroPump', color: 0xfacc15, hex: '#facc15' },
    { brand: 'SunOil', color: 0xf59e0b, hex: '#f59e0b' },
    { brand: 'GasZilla', color: 0x84cc16, hex: '#84cc16' },
    { brand: 'GoJuice', color: 0xec4899, hex: '#ec4899' },
    { brand: 'Fuelio', color: 0x06b6d4, hex: '#06b6d4' },
    { brand: 'PetrolX', color: 0xf43f5e, hex: '#f43f5e' },
  ];
  let _fuelBrandIdx = 0;
  const nextFuelBrand = () => fuelBrands[_fuelBrandIdx++ % fuelBrands.length];

  const fsSpecs = [
    { x: 52, z: -50, rotY: 0 },
    { x: -53, z: -18, rotY: Math.PI / 2 },
    { x: -136, z: -14, rotY: 0 },
    { x: 14, z: -92, rotY: -Math.PI / 2 },
    { x: 14, z: 142, rotY: -Math.PI / 2 },
    { x: -320, z: -14, rotY: 0 },
    { x: 195, z: -228, rotY: Math.PI },
  ];
  fsSpecs.forEach((sp) => {
    const b = nextFuelBrand();
    const fs = createFuelStation({ x: sp.x, z: sp.z, rotY: sp.rotY, brand: b.brand, brandColor: b.color, brandHex: b.hex });
    scene.add(fs.group);
    globalColliders.push(fs.bounds);
    fuelStations.push(fs);
  });

  const rg1 = createRepairGarage({ x: 18, z: 54, rotY: Math.PI });
  const rg2 = createRepairGarage({ x: -178, z: -14, rotY: Math.PI / 2 });
  zCap.group.add(rg1.group);
  (rg1.colliders || [rg1.bounds]).forEach((c) => { zCap.colliders.push(c); globalColliders.push(c); });
  zTrack.group.add(rg2.group);
  (rg2.colliders || [rg2.bounds]).forEach((c) => { zTrack.colliders.push(c); globalColliders.push(c); });
  repairGarages.push(rg1, rg2);

  // Capital Skyscrapers & Villas (All Enterable, Rich Architectural Colors!)
  [
    { x: -53, z: 52, w: 12, h: 28, d: 12, wallMap: tex.brick, wallColor: 0xa66348, kind: 'skyscraper', doorZSide: -1, signLabel: 'Meridian Skyscraper' },
    { x: 53, z: -18, w: 12.5, h: 40, d: 12.5, wallMap: tex.plaster, wallColor: 0x3b6b88, kind: 'skyscraper', doorZSide: -1, signLabel: 'Caspian Spire Tower' },
    { x: 53, z: 52, w: 10, h: 5.5, d: 8, wallMap: tex.plaster, wallColor: 0xcf9b63, roofColor: 0x2c5c69, kind: 'house', doorZSide: -1, signLabel: 'Harbor Villa' },
    { x: -18, z: -53, w: 10, h: 5.4, d: 8, wallMap: tex.brick, wallColor: 0xb57458, roofColor: 0x334155, kind: 'house', doorZSide: 1, signLabel: 'Alpine Gate Villa' },
  ].forEach((cfg) => registerBuilding(cfg, null, null, zCap));

  // === NOVATERRA POLICE HQ (58, 108) & STATE PRISON (-56, 166) ===
  const policeStation = createPoliceStation({ x: 58, z: 108, rotY: Math.PI });
  scene.add(policeStation.group);
  winMats.push(policeStation.winMat);
  globalColliders.push(policeStation.bounds);
  outsidePlaces.push({
    name: 'Enter Novaterra Police HQ',
    x: policeStation.doorWorld.x,
    z: policeStation.doorWorld.z,
    r: 3.2,
    type: 'enter_interior',
    interiorKey: 'police_hq',
    doorPivot: policeStation.doorPivot,
    exitReturnPos: new T.Vector3(policeStation.doorWorld.x, 0, policeStation.doorWorld.z - 2.2),
  });
  animatedDoors.push({ pivot: policeStation.doorPivot, x: policeStation.doorWorld.x, z: policeStation.doorWorld.z, open: 0 });

  const prisonComplex = createPrisonComplex({ x: -56, z: 166, rotY: 0 });
  scene.add(prisonComplex.group);
  winMats.push(prisonComplex.winMat);
  prisonComplex.colliders.forEach((c) => globalColliders.push(c));
  outsidePlaces.push({
    name: 'Enter State Prison Cellblock',
    x: prisonComplex.doorWorld.x,
    z: prisonComplex.doorWorld.z,
    r: 3.2,
    type: 'enter_interior',
    interiorKey: 'prison_block',
    doorPivot: prisonComplex.doorPivot,
    exitReturnPos: new T.Vector3(prisonComplex.doorWorld.x, 0, prisonComplex.doorWorld.z + 2.4),
  });
  animatedDoors.push({ pivot: prisonComplex.doorPivot, x: prisonComplex.doorWorld.x, z: prisonComplex.doorWorld.z, open: 0 });

  // Downtown Armory & Sporting Goods Kiosk (Buy Weapons, Ammo & Gear)
  const armoryGroup = new T.Group();
  armoryGroup.position.set(34, 0, -40);
  addBox(armoryGroup, 4.4, 2.8, 2.6, stdMat(0x1e293b, 0.55, 0.35), 0, 1.4, 0, true);
  addBox(armoryGroup, 4.6, 0.55, 2.8, new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.6 }), 0, 2.95, 0, false);
  const armoryVendor = createCharacter({ gender: 'male', shirt: 0x334155, pants: 0x0f172a, cap: 0xef4444 });
  armoryVendor.group.position.set(0, 0, 1.6);
  armoryGroup.add(armoryVendor.group);
  zCap.group.add(armoryGroup);
  zCap.colliders.push({ minX: 31.6, maxX: 36.4, minZ: -41.5, maxZ: -38.5 });
  outsidePlaces.push({ name: 'Novaterra Armory (Weapons & Ammo Shop)', x: 34, z: -37.2, r: 3.2, type: 'gun_shop' });

  // Inter-City Highway Advertising Billboards & Light Poles
  [
    { x: -138, z: 12, rotY: 0, texIdx: 0 },
    { x: 110, z: -12, rotY: Math.PI, texIdx: 1 },
    { x: 14, z: 136, rotY: -Math.PI / 2, texIdx: 2 },
    { x: -195, z: -78, rotY: 0.4, texIdx: 3 },
    { x: 155, z: -233, rotY: 0, texIdx: 1 },
    { x: -350, z: 12, rotY: 0, texIdx: 0 },
    { x: 14, z: 340, rotY: -Math.PI / 2, texIdx: 2 },
  ].forEach((b) => {
    const bb = createBillboard(b);
    scene.add(bb.group);
    globalColliders.push(bb.bounds);
  });

  // Inter-City Highway Utility / Streetlight Poles
  for (let hx = -440; hx <= 80; hx += 60) {
    if (Math.abs(hx) < 88 || Math.abs(hx + 215) < 40) continue;
    const p1 = createHighwayPole({ x: hx, z: -6.8, rotY: 0 });
    const p2 = createHighwayPole({ x: hx, z: 6.8, rotY: Math.PI });
    scene.add(p1.group, p2.group);
    globalColliders.push(p1.bounds, p2.bounds);
  }
  for (let hz = 120; hz <= 460; hz += 60) {
    if (Math.abs(hz - 225) < 38) continue;
    const p1 = createHighwayPole({ x: -6.8, z: hz, rotY: Math.PI / 2 });
    const p2 = createHighwayPole({ x: 6.8, z: hz, rotY: -Math.PI / 2 });
    scene.add(p1.group, p2.group);
    globalColliders.push(p1.bounds, p2.bounds);
  }
  for (let ax = 60; ax <= 240; ax += 60) {
    const p1 = createHighwayPole({ x: ax, z: -252, rotY: 0 });
    scene.add(p1.group);
    globalColliders.push(p1.bounds);
  }

  // === HARBOR MARINA PIER (x = 96..122, z = 35) ===
  addBox(zCap.group, 26, 0.45, 8.5, stdMat(0x7c5335, 0.8, 0.05, tex.woodPlanks), 108, 0.45, 35);
  for (const px of [102, 110, 118]) {
    addCyl(zCap.group, 0.25, 0.25, 1.4, 8, poleMat, px, 0.35, 31.2);
    addCyl(zCap.group, 0.25, 0.25, 1.4, 8, poleMat, px, 0.35, 38.8);
  }

  // === VIRTUAL AIRLINES TICKET COUNTERS (Skyport Aero, Emerald Port & Downtown Kiosk) ===
  function addAirlineCounter(x, z, rotY, zone, yOff = 0) {
    const kg = new T.Group();
    kg.position.set(x, yOff, z);
    kg.rotation.y = rotY;
    addBox(kg, 4.6, 1.15, 1.4, stdMat(0x0f172a, 0.4, 0.4), 0, 0.575, 0);
    addBox(kg, 4.8, 1.2, 0.35, stdMat(0x0284c7, 0.3, 0.3, null, { emissive: 0x0284c7, emissiveIntensity: 0.75 }), 0, 2.7, -0.5, false);
    addCyl(kg, 0.08, 0.08, 2.8, 6, poleMat, -2.1, 1.4, -0.5);
    addCyl(kg, 0.08, 0.08, 2.8, 6, poleMat, 2.1, 1.4, -0.5);
    const agent = createCharacter({ gender: 'female', shirt: 0x0284c7, pants: 0x0f172a, hair: 0x3b2820 });
    agent.group.position.set(0, 0, -1.1);
    kg.add(agent.group);
    zone.group.add(kg);
    zone.colliders.push({ minX: x - 2.3, maxX: x + 2.3, minZ: z - 0.8, maxZ: z + 0.8 });
    outsidePlaces.push({ name: 'Virtual Airlines Ticket Counter', x, z: z + 1.8, r: 3.4, type: 'airline_counter' });
  }
  addAirlineCounter(254, -245, 0, zAirport, 0);
  addAirlineCounter(225, 40, Math.PI, zoneById.emerald, 0.82);
  addAirlineCounter(10, -43, 0, zCap, 0);

  // === 4 INTER-CITY BORDER CHECKPOINTS (MANUAL ONE-BUTTON PASSPORT CONTROL) ===
  const borderGates = [
    { ...createBorderGate({ x: -112, z: 0, rotY: Math.PI / 2, label: 'West Nurburg Border' }), targetCityId: 'nurburg', axis: 'x', crossSign: -1 },
    { ...createBorderGate({ x: 0, z: -102, rotY: 0, label: 'North Alpine Border' }), targetCityId: 'timberpeak', axis: 'z', crossSign: -1 },
    { ...createBorderGate({ x: 0, z: 126, rotY: 0, label: 'South Sports Border' }), targetCityId: 'sports', axis: 'z', crossSign: 1 },
    { ...createBorderGate({ x: 96, z: 0, rotY: Math.PI / 2, label: 'East Harbor Border' }), targetCityId: 'emerald', axis: 'x', crossSign: 1 },
  ];
  borderGates.forEach((bg) => {
    scene.add(bg.group);
    bg.openAmt = 0;
    bg.verified = false;
    bg.passedIllegal = false;
  });

  // === CITY BUS STOPS (WITH SOLID COLLIDERS!) ===
  const busStopSpots = [
    { x: -14, z: -6.5, rotY: 0, name: 'City Hall / Central' },
    { x: 30, z: -6.5, rotY: 0, name: 'FreshMart Plaza' },
    { x: 30, z: 30, rotY: Math.PI, name: 'Neon Park East' },
    { x: -30, z: 30, rotY: Math.PI, name: 'Aura & Cinema' },
    { x: -6.5, z: 192, rotY: Math.PI / 2, name: 'Apex Arena Station' },
  ];
  busStopSpots.forEach((bs) => {
    const stopMesh = createBusStop(bs);
    scene.add(stopMesh);
    const rot90 = Math.abs(Math.sin(bs.rotY || 0)) > 0.7;
    const hw = rot90 ? 0.95 : 2.15;
    const hd = rot90 ? 2.15 : 0.95;
    const colBox = { minX: bs.x - hw, maxX: bs.x + hw, minZ: bs.z - hd, maxZ: bs.z + hd };
    zCap.colliders.push(colBox);
    globalColliders.push(colBox);
  });

  // === APEX KARTING ARENA (-118, 108) ===
  addBox(zKart.group, 72, 0.1, 54, stdMat(0x272e38, 0.85, 0.05, tex.asphalt), -118, 0.04, 108, false);
  addBox(zKart.group, 34, 0.14, 18, groundMat, -118, 0.08, 108, false); // center grass infield
  addBox(zKart.group, 8, 0.05, 10, stdMat(0xffffff, 0.5, 0.1, tex.checkered), -118, 0.1, 126, false);
  addBox(zKart.group, 2, 4.0, 12, stdMat(0xef4444, 0.4, 0.2), -118, 2.0, 126, false); // overhead start banner pillars handled cleanly
  const kartWallMat = stdMat(0xef4444, 0.7, 0.1);
  const kartWhiteMat = stdMat(0xf8fafc, 0.7, 0.1);
  // Outer Karting Wall perimeter + Pit entrance gap at East side
  for (let i = 0; i < 14; i++) {
    const mat = i % 2 === 0 ? kartWallMat : kartWhiteMat;
    addBox(zKart.group, 5.1, 0.9, 1.0, mat, -151 + i * 5.1, 0.45, 81);
    addBox(zKart.group, 5.1, 0.9, 1.0, mat, -151 + i * 5.1, 0.45, 135);
  }
  for (let i = 0; i < 10; i++) {
    const mat = i % 2 === 0 ? kartWallMat : kartWhiteMat;
    addBox(zKart.group, 1.0, 0.9, 5.2, mat, -154, 0.45, 84 + i * 5.2);
    if (i < 4 || i > 6) addBox(zKart.group, 1.0, 0.9, 5.2, mat, -82, 0.45, 84 + i * 5.2);
  }
  zKart.colliders.push(
    { minX: -155, maxX: -82, minZ: 80, maxZ: 82 },
    { minX: -155, maxX: -82, minZ: 134, maxZ: 136 },
    { minX: -155, maxX: -153, minZ: 81, maxZ: 135 },
    { minX: -135, maxX: -101, minZ: 99, maxZ: 117 }
  );
  const kartCurve = new T.CatmullRomCurve3([
    new T.Vector3(-118, 0, 126),
    new T.Vector3(-144, 0, 124),
    new T.Vector3(-144, 0, 90),
    new T.Vector3(-118, 0, 88),
    new T.Vector3(-92, 0, 90),
    new T.Vector3(-92, 0, 124),
  ], true);
  const kartRivals = [
    { ...createCar({ color: 0x22c55e, variant: 'kart', name: 'Emerald Kart' }), t: 0.04, speed: 0.145, lap: 1 },
    { ...createCar({ color: 0x3b82f6, variant: 'kart', name: 'Cobalt Kart' }), t: 0.02, speed: 0.138, lap: 1 },
    { ...createCar({ color: 0xfacc15, variant: 'kart', name: 'Solar Kart' }), t: 0.99, speed: 0.132, lap: 1 },
  ];
  kartRivals.forEach((kr) => zKart.group.add(kr.group));
  outsidePlaces.push({ name: 'Start Apex 3-Lap Karting Race', x: -116, z: 126, r: 4.5, type: 'kart_start' });

  // Traffic Lights & Collidable Streetlamps in Capital
  const trafficLightBulbs = { ns: [], ew: [] };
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
    zCap.group.add(g);
    zCap.colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    trafficLightBulbs[axis].push({ rMat, yMat, gMat });
  }
  addTrafficLight(-5.6, -5.6, 'ns');
  addTrafficLight(5.6, 5.6, 'ns');
  addTrafficLight(-5.6, 5.6, 'ew');
  addTrafficLight(5.6, -5.6, 'ew');

  [
    [-5.8, -22], [5.8, -22], [-5.8, 22], [5.8, 22],
    [-22, -5.8], [-22, 5.8], [22, -5.8], [22, 5.8],
    [-30.5, -20], [-30.5, 20], [30.5, -20], [30.5, 20],
    [-20, -30.5], [20, -30.5], [-20, 30.5], [20, 30.5],
  ].forEach(([lx, lz]) => {
    const lg = new T.Group();
    lg.position.set(lx, 0, lz);
    addCyl(lg, 0.075, 0.13, 4.35, 8, poleMat, 0, 2.17, 0);
    const arm = addCyl(lg, 0.045, 0.06, 0.85, 6, poleMat, 0, 4.35, 0.35, false);
    arm.rotation.x = 1.28;
    addBox(lg, 0.36, 0.1, 0.56, poleMat, 0, 4.46, 0.72, false);
    const bulbMat = new T.MeshStandardMaterial({ color: 0xfff2c6, emissive: 0xffc663, emissiveIntensity: 0.1, roughness: 0.2 });
    const bulb = new T.Mesh(new T.BoxGeometry(0.28, 0.06, 0.42), bulbMat);
    bulb.position.set(0, 4.4, 0.74);
    lg.add(bulb);
    const halo = makeGlowSprite(0xffd27d, 2.4, 2.4, 0);
    if (halo) {
      halo.position.set(0, 4.3, 0.74);
      lg.add(halo);
    }
    const pool = new T.Mesh(new T.CircleGeometry(3.6, 16), new T.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.09, 0.6);
    lg.add(pool);
    zCap.group.add(lg);
    zCap.colliders.push({ minX: lx - 0.32, maxX: lx + 0.32, minZ: lz - 0.32, maxZ: lz + 0.32 });
    streetLamps.push({ bulbMat, poolMat: pool.material, haloMat: halo ? halo.material : null });
  });
  // Only 2 dynamic PointLights positioned near camera focus at night for crisp laptop FPS
  for (let i = 0; i < 2; i++) {
    const pl = new T.PointLight(0xffcb77, 0, 28, 1.65);
    pl.position.set(i === 0 ? -12 : 12, 4.6, 0);
    scene.add(pl);
    lampLights.push(pl);
  }

  // Capital Central Park, Fountain & Sit-able Benches
  addBox(zCap.group, 24, 0.14, 24, sidewalkMat, 18, 0.05, 18, false);
  for (const [gx, gz] of [[10, 10], [26, 10], [10, 26], [26, 26]]) {
    addBox(zCap.group, 6.4, 0.18, 6.4, groundMat, gx, 0.08, gz, false);
  }
  const stoneMat = stdMat(0x94a3b8, 0.85, 0.08, tex.cobble);
  const waterMat = new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.4, bumpMap: tex.waterBump || null, bumpScale: 0.08, transparent: true, opacity: 0.86 });
  addCyl(zCap.group, 4.0, 4.3, 0.55, 18, stoneMat, 18, 0.35, 18);
  addCyl(zCap.group, 3.6, 3.6, 0.18, 18, waterMat, 18, 0.58, 18, false);
  addCyl(zCap.group, 0.7, 0.9, 1.8, 12, stoneMat, 18, 1.2, 18);
  addCyl(zCap.group, 1.7, 1.3, 0.35, 14, stoneMat, 18, 1.9, 18);
  addCyl(zCap.group, 0.35, 0.5, 1.1, 10, stoneMat, 18, 2.45, 18);
  zCap.colliders.push({ minX: 13.7, maxX: 22.3, minZ: 13.7, maxZ: 22.3 });

  const fountainDrops = [];
  const dropGeo = new T.SphereGeometry(0.11, 6, 5);
  const dropMat = new T.MeshBasicMaterial({ color: 0xdbf4ff });
  for (let i = 0; i < 24; i++) {
    const m = new T.Mesh(dropGeo, dropMat);
    zCap.group.add(m);
    fountainDrops.push({ mesh: m, phase: (i / 24) * Math.PI * 2, ang: (i / 24) * Math.PI * 2 * 3 });
  }

  const benchWood = stdMat(0x855836, 0.8, 0.05, tex.woodPlanks);
  for (const [bx, bz, rot] of [[18, 11.5, 0], [18, 24.5, Math.PI], [11.5, 18, Math.PI / 2], [24.5, 18, -Math.PI / 2]]) {
    const bg = new T.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = rot;
    addBox(bg, 2.4, 0.16, 0.65, benchWood, 0, 0.58, 0);
    addBox(bg, 2.4, 0.55, 0.14, benchWood, 0, 0.92, -0.26);
    addBox(bg, 0.14, 0.55, 0.55, poleMat, -0.95, 0.28, 0);
    addBox(bg, 0.14, 0.55, 0.55, poleMat, 0.95, 0.28, 0);
    zCap.group.add(bg);
    zCap.colliders.push({ minX: bx - 1.1, maxX: bx + 1.1, minZ: bz - 0.5, maxZ: bz + 0.5 });
    outsidePlaces.push({ name: 'Sit on Park Bench', x: bx, z: bz, r: 2.2, type: 'sit', seatX: bx, seatZ: bz, seatY: 0.62, seatRotY: rot, mood: 15, label: 'Relaxing on the Neon Park bench!' });
  }
  outsidePlaces.push({ name: 'Refresh at Neon Fountain', x: 18, z: 18, r: 6.0, type: 'park' });

  // Capital Trees
  [
    [-8, -11, 'oak', 1.05], [-28, -10, 'cherry', 1.0], [-28, -28, 'pine', 1.15],
    [8, -11, 'oak', 1.0], [28, -28, 'oak', 1.1],
    [-8, 10, 'cherry', 0.95], [-28, 28, 'oak', 1.05],
    [9, 9, 'cherry', 1.0], [27, 9, 'oak', 1.05], [9, 27, 'oak', 1.05], [27, 27, 'cherry', 1.0],
    [-46, -46, 'pine', 1.2], [-56, -30, 'oak', 1.1], [-58, 34, 'pine', 1.2],
    [62, 10, 'cherry', 1.0], [64, -28, 'pine', 1.15],
  ].forEach(([x, z, type, s]) => addVoxelTree(x, z, type, s, zCap, 0));

  // === PROCEDURAL GENERATOR FOR ALL OTHER 14 FULL-SIZED CITIES ACROSS THE COUNTRY ===
  // Rich, saturated, architectural color palettes — NO washed-out white walls!
  const paletteByTheme = {
    harbor: { walls: [0x3b7c8e, 0xd49a5a, 0x4b647d], roof: 0x0e5a78, tree: 'cherry' },
    racing: { walls: [0x475569, 0xa83a3a, 0x2c3e50], roof: 0xdc2626, tree: 'pine' },
    sports: { walls: [0x3d8b6f, 0x466d8e, 0xb88b4a], roof: 0x059669, tree: 'oak' },
    alpine: { walls: [0x9e7152, 0x6b7b8c, 0xb8926a], roof: 0x334155, tree: 'pine' },
    airport: { walls: [0x516880, 0x3b5978, 0x8d6e53], roof: 0x0369a1, tree: 'oak' },
    resort: { walls: [0xd99b38, 0xc97349, 0xb55978], roof: 0xea580c, tree: 'cherry' },
    tech: { walls: [0x3d4e63, 0x355c7d, 0x5c6f82], roof: 0x1e293b, tree: 'oak' },
    canyon: { walls: [0xb8623d, 0xa64b3e, 0xc98b51], roof: 0x7c2d12, tree: 'oak' },
    forest: { walls: [0x8b6748, 0x5c7d47, 0xa67c52], roof: 0x166534, tree: 'pine' },
    airfield: { walls: [0xb88e4f, 0x566b80, 0x4e7a8f], roof: 0x854d0e, tree: 'oak' },
    modern: { walls: [0x4f5d95, 0x6d5285, 0x3b7a8c], roof: 0x3730a3, tree: 'cherry' },
  };

  CITY_DEFS.forEach((city, idx) => {
    if (city.id === 'capital') return;
    const zObj = zoneById[city.id];
    const pal = paletteByTheme[city.theme] || paletteByTheme.modern;
    const isIslandCity = city.id === 'emerald' || city.id === 'sunvale' || city.id === 'sapphire';
    const yBase = isIslandCity ? 0.78 : 0;

    if (city.id === 'sunvale' || city.id === 'sapphire') {
      // Raised Sandy Island Platform + Wooden Dock Pier for Ships!
      addBox(zObj.group, 134, 0.9, 134, stdMat(0xecd6a5, 0.92, 0.02), city.cx, 0.32, city.cz, false);
      addBox(zObj.group, 118, 0.2, 118, groundMat, city.cx, 0.72, city.cz, false);
      addBox(zObj.group, 22, 0.4, 7.5, stdMat(0x7c5335, 0.8, 0.05, tex.woodPlanks), city.cx - 72, 0.45, city.cz);
    }

    // Full City Grid (3x3 Street Grid spanning ~128m x 128m)
    if (city.id !== 'timberpeak' && city.id !== 'nurburg') {
      for (const off of [-42, 0, 42]) {
        addBox(zObj.group, 11.5, 0.06, 136, sidewalkMat, city.cx + off, yBase + 0.015, city.cz, false);
        addBox(zObj.group, 8.6, 0.04, 136, roadMat, city.cx + off, yBase + 0.05, city.cz, false);
        addBox(zObj.group, 136, 0.06, 11.5, sidewalkMat, city.cx, yBase + 0.015, city.cz + off, false);
        addBox(zObj.group, 136, 0.04, 8.6, roadMat, city.cx, yBase + 0.052, city.cz + off, false);
      }
    }

    // Build 14 Full City Blocks (Skyscrapers, Towers, Houses, Cafes, Shops) in EVERY Satellite City!
    const blockOffsets = [
      [-22, -22], [22, -22], [-22, 22], [22, 22],
      [-60, -22], [60, -22], [-60, 22], [60, 22],
      [-22, -60], [22, -60], [-22, 60], [22, 60],
      [-60, -60], [60, 60],
    ];
    // Put VoltFuel gas stations in nearly EVERY city + Repair Garages in every 2nd city!
    const hasCityFuel = (city.id !== 'timberpeak' && city.id !== 'nurburg' && idx % 5 !== 4);
    const hasCityGarage = (city.id !== 'skyport' && city.id !== 'timberpeak' && idx % 2 === 0);

    blockOffsets.forEach(([bx, bz], bIdx) => {
      if (hasCityFuel && bx === 22 && bz === -22) return;
      if (hasCityGarage && bx === -22 && bz === 22) return;
      if (city.id === 'sports' && Math.abs(bx) < 35 && Math.abs(bz) < 35) return; // keep stadium center clear
      if (city.id === 'skyport' && bx > 8) return; // keep airport runway clear
      if (city.id === 'timberpeak' && (bz > -30 || Math.abs(bx) < 28)) return; // keep mountain road clear
      if (city.id === 'nurburg' && Math.hypot(bx, bz) < 95) return; // keep race track clear
      if (city.id === 'goldfield' && bx > 20) return; // keep regional airstrip clear

      const isSky = (bIdx === 0 || bIdx === 4 || (bIdx === 10 && idx % 2 === 0));
      const isTower = isSky || (bIdx + idx) % 2 === 0;
      const bKind = isSky ? 'skyscraper' : (isTower ? 'tower' : (bIdx % 4 === 1 ? 'shop' : 'house'));
      registerBuilding({
        x: city.cx + bx,
        z: city.cz + bz,
        w: isSky ? 12.5 : isTower ? 11.5 : 10,
        h: isSky ? 28 + ((idx * 3 + bIdx) % 12) : isTower ? 13 + ((bIdx * 3) % 9) : 5.4,
        d: isTower ? 11 : 8.2,
        wallMap: bIdx % 2 === 0 ? tex.plaster : tex.brick,
        wallColor: pal.walls[bIdx % pal.walls.length],
        roofColor: pal.roof,
        kind: bKind,
        doorZSide: bz < 0 ? 1 : -1,
        signLabel: `${city.name} ${bKind === 'skyscraper' ? 'Tower' : (bKind === 'shop' ? 'Market' : 'Residence')}`,
      }, null, null, zObj, yBase);
    });

    // Safe inner-courtyard & outer-park trees (NEVER on asphalt grids or highways!)
    const safeTreeSpots = [
      [-14, -14], [14, 14], [-52, -14], [52, 14],
      [-52, 52], [52, -52], [-14, 52], [14, -52],
    ];
    for (const [ox, oz] of safeTreeSpots) {
      const tx = city.cx + ox;
      const tz = city.cz + oz;
      if (city.id === 'skyport' && tx > 258) continue;
      if (city.id === 'timberpeak' || city.id === 'nurburg') continue;
      if (city.id === 'sports' && Math.hypot(ox, oz) < 35) continue;
      addVoxelTree(tx, tz, pal.tree, 1.05, zObj, yBase);
    }

    // Satellite city streetlights & benches at city corners (off-road!)
    for (const [lx, lz] of [[-12, -12], [12, 12], [-34, 34], [34, -34]]) {
      if (city.id === 'timberpeak' || city.id === 'nurburg') continue;
      if (city.id === 'sports' && Math.hypot(lx, lz) < 32) continue;
      if (city.id === 'skyport' && city.cx + lx > 260) continue;
      addCyl(zObj.group, 0.08, 0.12, 4.2, 6, poleMat, city.cx + lx, yBase + 2.1, city.cz + lz, false);
    }

    if (hasCityFuel) {
      const b = nextFuelBrand();
      const fs = createFuelStation({ x: city.cx + 22, z: city.cz - 22, rotY: 0, brand: b.brand, brandColor: b.color, brandHex: b.hex });
      fs.group.position.y = yBase;
      zObj.group.add(fs.group);
      zObj.colliders.push(fs.bounds);
      fuelStations.push(fs);
    }
    if (hasCityGarage) {
      const rg = createRepairGarage({ x: city.cx - 22, z: city.cz + 22, rotY: Math.PI });
      rg.group.position.y = yBase;
      zObj.group.add(rg.group);
      (rg.colliders || [rg.bounds]).forEach((c) => { zObj.colliders.push(c); globalColliders.push(c); });
      repairGarages.push(rg);
    }

    // Per-City Park (Green Lawn + Cobble Walkways + Fountain/Tree + Bench)
    if (city.id !== 'timberpeak' && city.id !== 'nurburg') {
      const pkX = city.cx + 22;
      const pkZ = city.cz + 22;
      if (!(city.id === 'sports' && Math.hypot(pkX - city.cx, pkZ - city.cz) < 35) && !(city.id === 'skyport' && pkX > 255)) {
        addBox(zObj.group, 18, 0.12, 18, groundMat, pkX, yBase + 0.05, pkZ, false);
        addBox(zObj.group, 18, 0.13, 3.0, sidewalkMat, pkX, yBase + 0.055, pkZ, false);
        addBox(zObj.group, 3.0, 0.13, 18, sidewalkMat, pkX, yBase + 0.055, pkZ, false);
        addCyl(zObj.group, 2.2, 2.4, 0.42, 12, stoneMat, pkX, yBase + 0.25, pkZ);
        addCyl(zObj.group, 1.8, 1.8, 0.16, 12, waterMat, pkX, yBase + 0.42, pkZ, false);
        zObj.colliders.push({ minX: pkX - 2.3, maxX: pkX + 2.3, minZ: pkZ - 2.3, maxZ: pkZ + 2.3 });
        addVoxelTree(pkX - 6.2, pkZ - 6.2, pal.tree, 1.0, zObj, yBase);
        addVoxelTree(pkX + 6.2, pkZ + 6.2, pal.tree, 0.95, zObj, yBase);
        parkZones.push({ name: `${city.name} Park`, x: pkX, z: pkZ, half: 9 });
        outsidePlaces.push({ name: `Relax in ${city.name} Park`, x: pkX, z: pkZ + 4.8, r: 4.0, type: 'park' });
      }
    }

    // Per-City Police Precinct Station (every city has its own police HQ; only 1 global Prison!)
    if (city.id !== 'timberpeak' && city.id !== 'nurburg' && city.id !== 'skyport') {
      const psX = city.cx - 22;
      const psZ = city.cz - 60;
      const psG = new T.Group();
      psG.position.set(psX, yBase, psZ);
      addBox(psG, 12.5, 5.2, 9.2, stdMat(0xe2e8f0, 0.65, 0.08, tex.plaster), 0, 2.6, 0, true);
      addBox(psG, 13.0, 0.55, 9.7, stdMat(0x1d4ed8, 0.45, 0.25), 0, 5.3, 0, false);
      addBox(psG, 5.8, 0.95, 0.25, stdMat(0x1e3a8a, 0.3, 0.3, null, { emissive: 0x2563eb, emissiveIntensity: 0.75 }), 0, 4.3, 4.65, false);
      addBox(psG, 2.2, 2.6, 0.25, stdMat(0x0f172a, 0.25, 0.7), 0, 1.3, 4.62, false);
      zObj.group.add(psG);
      zObj.colliders.push({ minX: psX - 6.4, maxX: psX + 6.4, minZ: psZ - 4.7, maxZ: psZ + 4.7 });
      cityPoliceStations.push({ cityId: city.id, name: `${city.name} Police Station`, x: psX, z: psZ + 6.5 });
      outsidePlaces.push({ name: `Enter ${city.name} Police Station`, x: psX, y: yBase, z: psZ + 5.8, r: 3.0, type: 'enter_interior', interiorKey: 'police_hq', exitReturnPos: new T.Vector3(psX, yBase, psZ + 8.5) });
    }

    if (city.id === 'goldfield') {
      // Regional Airstrip in Goldfield Plains (440, -540)
      addBox(zObj.group, 18, 0.08, 140, stdMat(0x272d34, 0.85, 0.06, tex.runway), city.cx + 38, 0.05, city.cz, false);
    }
    if (city.id === 'bayside') {
      addBox(zObj.group, 134, 0.9, 134, stdMat(0xecd6a5, 0.92, 0.02), city.cx, 0.32, city.cz, false);
      addBox(zObj.group, 118, 0.2, 118, groundMat, city.cx, 0.72, city.cz, false);
    }

    // === BRING NEIGHBORING CITIES TO LIFE! (Sidewalk Pedestrians + Colorful Plaza Umbrellas!) ===
    if (city.id !== 'timberpeak' && city.id !== 'nurburg') {
      const shirtPool = [0xdc2626, 0x2563eb, 0x059669, 0xd97706, 0x7c3aed, 0xdb2777, 0x0d9488, 0xea580c, 0x4f46e5, 0x16a34a];
      const pantPool = [0x1e293b, 0x334155, 0x3f3f46, 0x1e3a8a, 0x4b5563, 0x713f12];
      const skinPool = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xf4d1ae];
      const hairPool = [0x18181b, 0x3f2d22, 0x713f12, 0xb45309, 0x52525b];
      const umbColors = [0xef4444, 0x0ea5e9, 0xf59e0b, 0x10b981, 0xec4899];

      // Colorful Café/Market Umbrellas near city center plaza
      for (const [ux, uz] of [[-13, -13], [13, 13]]) {
        if (city.id === 'sports' && Math.hypot(ux, uz) < 30) continue;
        if (city.id === 'skyport' && city.cx + ux > 258) continue;
        addCyl(zObj.group, 0.06, 0.08, 2.35, 6, poleMat, city.cx + ux, yBase + 1.18, city.cz + uz, false);
        const cone = new T.Mesh(new T.ConeGeometry(1.55, 0.65, 8), stdMat(umbColors[(idx + (ux > 0 ? 1 : 0)) % umbColors.length], 0.72, 0.06));
        cone.position.set(city.cx + ux, yBase + 2.45, city.cz + uz);
        zObj.group.add(cone);
        zObj.colliders.push({ minX: city.cx + ux - 0.55, maxX: city.cx + ux + 0.55, minZ: city.cz + uz - 0.55, maxZ: city.cz + uz + 0.55 });
      }

      // 4 Lively Strolling Residents per Neighboring City (varied outfits + purposeful square loop!)
      const pedCount = (city.id === 'emerald' || city.id === 'sports' || city.id === 'sunvale' || city.id === 'silverlake') ? 5 : 3;
      const walkRadius = city.id === 'sports' ? 46 : 34;
      for (let pi = 0; pi < pedCount; pi++) {
        const seed = idx * 17 + pi * 5;
        const ang0 = (pi / pedCount) * Math.PI * 2;
        const px = city.cx + Math.cos(ang0) * 14;
        const pz = city.cz + Math.sin(ang0) * 14;
        const ch = createCharacter({
          gender: seed % 2 === 0 ? 'female' : 'male',
          shirt: shirtPool[seed % shirtPool.length],
          pants: pantPool[(seed + 2) % pantPool.length],
          skin: skinPool[(seed + 1) % skinPool.length],
          hair: hairPool[(seed + 3) % hairPool.length],
          cap: seed % 5 === 0 ? shirtPool[(seed + 4) % shirtPool.length] : null,
          backpack: seed % 4 === 0,
        });
        ch.group.position.set(px, yBase, pz);
        zObj.group.add(ch.group);
        const wps = [
          { x: city.cx - walkRadius * 0.35, z: city.cz - walkRadius * 0.35 },
          { x: city.cx + walkRadius * 0.35, z: city.cz - walkRadius * 0.35 },
          { x: city.cx + walkRadius * 0.35, z: city.cz + walkRadius * 0.35 },
          { x: city.cx - walkRadius * 0.35, z: city.cz + walkRadius * 0.35 },
        ];
        cityPeds.push({
          ...ch,
          name: `${city.name} Resident`,
          cityId: city.id,
          x: px,
          z: pz,
          y: yBase,
          homeX: px,
          homeZ: pz,
          heading: ang0,
          wps,
          wpIdx: (pi + 1) % wps.length,
          pauseTimer: (pi % 2) * 1.4,
          hp: 100,
          dead: false,
          knockTimer: 0,
          respawnTimer: 0,
          hitCd: 0,
          voiceCd: 0,
        });
      }
    }
  });

  // === BUILD THE 3 TROPICAL/WILDERNESS SEA ISLANDS + FISHING PIERS + TENT CAMPS + HOUSE BUILD PLOTS ===
  const fishingSpots = [
    { name: 'Harbor Marina Pier', x: 120, z: 35, y: 0.7 },
    { name: 'Emerald Port Dock', x: 174, z: 22, y: 0.86 },
  ];
  const buildPlots = [];
  const tents = [];

  extraIslands.forEach((isl, i) => {
    const s = isl.half * 2;
    addBox(zIslands.group, s, 0.9, s, stdMat(0xecd6a5, 0.92, 0.02), isl.cx, 0.32, isl.cz, false);
    addBox(zIslands.group, s - 14, 0.2, s - 14, groundMat, isl.cx, 0.72, isl.cz, false);
    // Boat Dock Pier extending west into the sea
    const dockX = isl.cx - isl.half - 8;
    addBox(zIslands.group, 22, 0.4, 7.5, stdMat(0x7c5335, 0.8, 0.05, tex.woodPlanks), dockX, 0.45, isl.cz);
    fishingSpots.push({ name: `${isl.name} Fishing Pier`, x: dockX - 8, z: isl.cz, y: 0.72 });
    outsidePlaces.push({ name: `Fish at ${isl.name} Pier`, x: dockX - 6, z: isl.cz, r: 4.5, type: 'fish_spot' });

    for (let t = 0; t < 10; t++) {
      const ang = (t / 10) * Math.PI * 2;
      const tx = isl.cx + Math.cos(ang) * (isl.half - 16);
      const tz = isl.cz + Math.sin(ang) * (isl.half - 16);
      addVoxelTree(tx, tz, isl.id === 'timber_isle' ? 'pine' : 'cherry', 1.15, zIslands, 0.8);
    }

    // Existing Island Tent Camp on Timber Isle
    if (isl.id === 'timber_isle') {
      const campTent = createTent(isl.cx - 12, isl.cz - 14, 0.4);
      campTent.position.y = 0.82;
      zIslands.group.add(campTent);
      tents.push({ x: isl.cx - 12, z: isl.cz - 14, y: 0.82, group: campTent });
      outsidePlaces.push({ name: 'Sleep in Island Tent / Cook Fish', x: isl.cx - 12, z: isl.cz - 11, r: 3.4, type: 'tent_camp' });
    }

    // House Construction Plot on Palm Breeze & Coral Atoll!
    if (i === 0 || i === 2) {
      const px = isl.cx + 10;
      const pz = isl.cz + 8;
      const plotGroup = new T.Group();
      plotGroup.position.set(px, 0.82, pz);
      addBox(plotGroup, 9.2, 0.14, 7.6, stdMat(0xd6d3d1, 0.9, 0.02), 0, 0.07, 0, false);
      for (const sx of [-4.4, 4.4]) {
        for (const sz of [-3.6, 3.6]) {
          addCyl(plotGroup, 0.12, 0.12, 1.3, 6, stdMat(0xf59e0b, 0.5, 0.2), sx, 0.65, sz);
        }
      }
      zIslands.group.add(plotGroup);
      const plotObj = { id: isl.id, name: `${isl.name} House Plot`, x: px, z: pz, y: 0.82, built: false, group: plotGroup };
      buildPlots.push(plotObj);
      outsidePlaces.push({ name: `Build Cottage (${isl.name})`, x: px, z: pz, r: 5.0, type: 'build_plot', plot: plotObj });
    }
  });
  outsidePlaces.push({ name: 'Fish at Harbor Marina Pier', x: 118, z: 35, r: 4.5, type: 'fish_spot' });
  outsidePlaces.push({ name: 'Fish at Emerald Port Pier', x: 174, z: 22, r: 4.5, type: 'fish_spot' });

  // === GATHERABLE RESOURCE NODES (WOOD, IRON, RUBBER, PLASTIC) ===
  const resourceNodes = [];
  const resDefs = [
    ['wood', -32, 0, -40], ['wood', 28, 0, 32], ['wood', -64, 0, -30],
    ['wood', 225, 0.82, 345], ['wood', 250, 0.82, 368], ['wood', 345, 0.82, 150],
    ['iron', -92, 0, -80], ['iron', -470, 0, -210], ['iron', 255, 0.82, 345], ['iron', 670, 0.82, 150],
    ['rubber', 32, 0, 58], ['rubber', -170, 0, 15], ['rubber', 322, 0.82, 178],
    ['plastic', 62, 0, 26], ['plastic', 96, 0, 30], ['plastic', 218, 0.82, 372], ['plastic', 688, 0.82, 130],
  ];
  resDefs.forEach(([kind, rx, ry, rz], idx) => {
    const mesh = createResourceNode(kind, rx, ry, rz);
    scene.add(mesh);
    resourceNodes.push({ id: idx, kind, x: rx, y: ry, z: rz, mesh, cooldown: 0 });
  });

  // Alpine & Highland Forests on Timberpeak, Redrock, Pinecrest & Goldfield Peaks
  for (let i = 0; i < 34; i++) {
    const mx = -140 + ((i * 41) % 270);
    const mz = -108 - ((i * 31) % 150);
    addVoxelTree(mx, mz, 'pine', 1.2 + (i % 3) * 0.18, zoneById.timberpeak);
  }
  for (let i = 0; i < 18; i++) {
    addVoxelTree(-520 + ((i * 39) % 180), -340 - ((i * 27) % 140), 'pine', 1.25, zoneById.pinecrest);
    addVoxelTree(225 + ((i * 33) % 150), -365 - ((i * 23) % 105), 'oak', 1.15, zoneById.goldfield);
  }

  // === APEX ARENA (5v5 FOOTBALL STADIUM in Apex Sports City at 0, 225) ===
  const stadium = createFootballStadium({ x: 0, z: 225 });
  zoneById.sports.group.add(stadium.group);
  scene.add(stadium.ball);
  stadium.colliders.forEach((c) => zoneById.sports.colliders.push(c));

  const footballActors = [];
  const blueRoles = [
    { role: 'gk', ox: -18, oz: 0 }, { role: 'def', ox: -10, oz: -5 }, { role: 'def', ox: -10, oz: 5 },
    { role: 'fwd', ox: -4, oz: -4 }, { role: 'fwd', ox: -4, oz: 4 },
  ];
  const redRoles = [
    { role: 'gk', ox: 18, oz: 0 }, { role: 'def', ox: 10, oz: -5 }, { role: 'def', ox: 10, oz: 5 },
    { role: 'fwd', ox: 4, oz: -4 }, { role: 'fwd', ox: 4, oz: 4 },
  ];
  [...blueRoles.map((r, i) => ({ ...r, team: 'blue', idx: i })), ...redRoles.map((r, i) => ({ ...r, team: 'red', idx: i }))].forEach((spec) => {
    const ch = createCharacter({
      gender: spec.idx % 2 === 1 ? 'female' : 'male',
      shirt: spec.team === 'blue' ? 0x2563eb : 0xdc2626,
      pants: 0xf8fafc,
      hair: 0x231812,
    });
    const wx = stadium.centerX + spec.ox;
    const wz = stadium.centerZ + spec.oz;
    ch.group.position.set(wx, 0.08, wz);
    ch.group.rotation.y = spec.team === 'blue' ? Math.PI / 2 : -Math.PI / 2;
    zoneById.sports.group.add(ch.group);
    footballActors.push({ ...ch, team: spec.team, role: spec.role, idx: spec.idx, homeX: wx, homeZ: wz, x: wx, z: wz, kickCd: 0 });
  });

  const ballState = { x: stadium.centerX, z: stadium.centerZ, vx: 0, vz: 0 };
  function resetFootballPositions() {
    ballState.x = stadium.centerX;
    ballState.z = stadium.centerZ;
    ballState.vx = 0;
    ballState.vz = 0;
    stadium.ball.position.set(ballState.x, 0.48, ballState.z);
    for (const fa of footballActors) {
      fa.x = fa.homeX;
      fa.z = fa.homeZ;
      fa.group.position.set(fa.x, 0.08, fa.z);
    }
  }

  function updateFootballMatch(dt, elapsed, player, isUserPlaying, onGoal) {
    for (const fa of footballActors) {
      if (fa.team === 'blue' && fa.idx === 4 && isUserPlaying) {
        fa.group.position.set(stadium.centerX - 18, 0.08, stadium.centerZ - stadium.halfD - 1.5);
        continue;
      }
      fa.kickCd = Math.max(0, fa.kickCd - dt);
      const targetGoalX = fa.team === 'blue' ? stadium.centerX + stadium.halfW : stadium.centerX - stadium.halfW;
      let tx = fa.homeX;
      let tz = fa.homeZ;
      const distToBall = Math.hypot(ballState.x - fa.x, ballState.z - fa.z);
      if (fa.role === 'gk') {
        tx = fa.homeX;
        tz = T.MathUtils.clamp(ballState.z, stadium.centerZ - 4.2, stadium.centerZ + 4.2);
      } else if (distToBall < 14 || (fa.role === 'fwd' && distToBall < 24)) {
        tx = ballState.x;
        tz = ballState.z;
      } else {
        tx = T.MathUtils.lerp(fa.homeX, ballState.x, 0.35);
        tz = T.MathUtils.lerp(fa.homeZ, ballState.z, 0.45);
      }
      const dx = tx - fa.x;
      const dz = tz - fa.z;
      const dl = Math.hypot(dx, dz);
      const spd = fa.role === 'gk' ? 4.6 : 5.4;
      if (dl > 0.35) {
        fa.x += (dx / dl) * spd * dt;
        fa.z += (dz / dl) * spd * dt;
        fa.group.rotation.y = Math.atan2(dx, dz);
        const sw = Math.sin(elapsed * 11 + fa.idx) * 0.55;
        fa.ll.rotation.x = sw;
        fa.lr.rotation.x = -sw;
        fa.al.rotation.x = -sw * 0.6;
        fa.ar.rotation.x = sw * 0.6;
      }
      fa.x = T.MathUtils.clamp(fa.x, stadium.centerX - stadium.halfW, stadium.centerX + stadium.halfW);
      fa.z = T.MathUtils.clamp(fa.z, stadium.centerZ - stadium.halfD, stadium.centerZ + stadium.halfD);
      fa.group.position.set(fa.x, 0.08, fa.z);

      if (Math.hypot(ballState.x - fa.x, ballState.z - fa.z) < 1.2 && fa.kickCd <= 0) {
        fa.kickCd = 0.65;
        const kx = targetGoalX - ballState.x;
        const kz = (stadium.centerZ + (Math.random() - 0.5) * 4.5) - ballState.z;
        const kl = Math.hypot(kx, kz) || 1;
        const power = fa.role === 'gk' ? 16 : 12.5 + Math.random() * 4.5;
        ballState.vx = (kx / kl) * power;
        ballState.vz = (kz / kl) * power;
      }
    }

    if (stadium.ball.userData.kickImpulse) {
      const imp = stadium.ball.userData.kickImpulse;
      stadium.ball.userData.kickImpulse = null;
      ballState.vx = imp.vx;
      ballState.vz = imp.vz;
    }
    if (isUserPlaying) {
      const pdx = ballState.x - player.x;
      const pdz = ballState.z - player.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < 1.15 && pd > 0.001) {
        ballState.vx = (pdx / pd) * 9.5 + Math.sin(player.heading) * 4.0;
        ballState.vz = (pdz / pd) * 9.5 + Math.cos(player.heading) * 4.0;
      }
    }

    ballState.x += ballState.vx * dt;
    ballState.z += ballState.vz * dt;
    ballState.vx *= Math.exp(-1.9 * dt);
    ballState.vz *= Math.exp(-1.9 * dt);

    const inGoalMouthZ = Math.abs(ballState.z - stadium.centerZ) < stadium.goalHalfW;
    if (inGoalMouthZ && ballState.x < stadium.centerX - stadium.halfW + 0.3) {
      resetFootballPositions();
      onGoal('red');
      return;
    }
    if (inGoalMouthZ && ballState.x > stadium.centerX + stadium.halfW - 0.3) {
      resetFootballPositions();
      onGoal('blue');
      return;
    }
    if (ballState.x < stadium.centerX - stadium.halfW) { ballState.x = stadium.centerX - stadium.halfW; ballState.vx *= -0.75; }
    if (ballState.x > stadium.centerX + stadium.halfW) { ballState.x = stadium.centerX + stadium.halfW; ballState.vx *= -0.75; }
    if (ballState.z < stadium.centerZ - stadium.halfD) { ballState.z = stadium.centerZ - stadium.halfD; ballState.vz *= -0.75; }
    if (ballState.z > stadium.centerZ + stadium.halfD) { ballState.z = stadium.centerZ + stadium.halfD; ballState.vz *= -0.75; }

    stadium.ball.position.set(ballState.x, 0.48, ballState.z);
    stadium.ball.rotation.z -= ballState.vx * dt * 1.4;
    stadium.ball.rotation.x += ballState.vz * dt * 1.4;
  }

  // === ALL 9 DRIVABLE CAR TYPES WITH INDIVIDUAL REALISTIC SPEEDS ===
  // Speeds toned down for realistic control, each tier strictly distinct!
  const cars = [];
  // Realistic class-based chassis durability (G-Wagon/Monster/Bus/LogTruck >>> SUV/Jeep >>> Sedan/Taxi >>> Supercars/F1)
  function getCarMaxHealth(variant) {
    if (variant === 'monster') return 380;
    if (variant === 'truck_log') return 320;
    if (variant === 'g6x6') return 300;
    if (variant === 'bus') return 280;
    if (variant === 'truck_fuel') return 230;
    if (variant === 'police' || variant === 'suv') return 230;
    if (variant === 'jeep') return 215;
    if (variant === 'nolt') return 180;
    if (variant === 'taxi') return 170;
    if (variant === 'sedan') return 165;
    if (variant === 'lamborghini') return 160;
    if (variant === 'koenigsegg' || variant === 'mclaren') return 155;
    if (variant === 'f1') return 140;
    if (variant === 'kart') return 130;
    return 170;
  }

  function spawnDrivableCar(opts, x, z, rotY) {
    const car = createCar(opts);
    const maxHp = getCarMaxHealth(opts.variant);
    const y = getTerrainHeight(x, z);
    car.group.position.set(x, y, z);
    car.group.rotation.y = rotY;
    scene.add(car.group);
    cars.push({
      ...car,
      x,
      y,
      z,
      vy: 0,
      heading: rotY,
      speed: 0,
      vx: 0,
      vz: 0,
      steerAngle: 0,
      driftAngle: 0,
      doorOpen: 0,
      nitro: 100,
      fuel: 100,
      maxHealth: maxHp,
      health: maxHp,
      wrecked: false,
      hitCd: 0,
      lightsOn: false,
      occupied: false,
    });
  }

  // Capital Showcase Fleet — Supercars reach ~400 KM/H (display = speed * 4.2)!
  spawnDrivableCar({ color: 0x3b4d3b, variant: 'g6x6', name: 'Mercedes G63 AMG 6x6', maxSpeed: 66 }, -9.5, 6.8, Math.PI / 2);
  spawnDrivableCar({ color: 0xf8fafc, variant: 'koenigsegg', name: 'Koenigsegg Jesko', maxSpeed: 99 }, -9.5, -13.5, Math.PI / 2);
  spawnDrivableCar({ color: 0xf97316, variant: 'mclaren', name: 'McLaren 720S', maxSpeed: 94 }, -28, 7.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0xfacc15, variant: 'taxi', name: 'Metro Cab #07', maxSpeed: 62 }, 8.5, 9.5, 0);
  spawnDrivableCar({ color: 0xd97706, variant: 'jeep', name: 'Trailblazer Jeep', maxSpeed: 61 }, 9.5, -11.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0x1e293b, variant: 'suv', name: 'Apex Luxury SUV', maxSpeed: 68 }, 28, -9.5, 0);
  spawnDrivableCar({ color: 0x0284c7, variant: 'monster', name: 'Colossus Monster Truck', maxSpeed: 58 }, -8.5, -42, Math.PI);
  spawnDrivableCar({ color: 0xef4444, variant: 'monster', name: 'Titan Crusher Monster', maxSpeed: 58 }, 24, -108, 0);
  spawnDrivableCar({ color: 0xf97316, variant: 'monster', name: 'Magma 4x4 Monster', maxSpeed: 58 }, -340, 120, Math.PI / 2);
  spawnDrivableCar({ color: 0x22c55e, variant: 'monster', name: 'Emerald Beast Monster', maxSpeed: 58 }, 28, 196, 0);
  spawnDrivableCar({ color: 0xa855f7, variant: 'monster', name: 'Apex Stomper Monster', maxSpeed: 58 }, 310, -340, Math.PI);
  spawnDrivableCar({ color: 0x2563eb, variant: 'sedan', name: 'Urban Cruiser Sedan', maxSpeed: 64 }, 42, 6.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0xdc2626, variant: 'f1', name: 'Formula 1 GP Racer', maxSpeed: 97 }, -156, 12, 0);
  // Go-Karts parked in Apex Karting Arena pit lane (-118, 108)!
  spawnDrivableCar({ color: 0xef4444, variant: 'kart', name: 'Apex Turbo Go-Kart #1', maxSpeed: 58 }, -112, 126, Math.PI / 2);
  spawnDrivableCar({ color: 0x22c55e, variant: 'kart', name: 'Emerald Pro Go-Kart #2', maxSpeed: 58 }, -106, 126, Math.PI / 2);
  // Drivable City Transit Bus
  spawnDrivableCar({ color: 0x0284c7, variant: 'bus', name: 'MetroBus #01 Coach', maxSpeed: 56 }, 28, 8.5, 0);
  // Extra cars outside cities + 2 Parked Police Cruisers at HQ
  spawnDrivableCar({ color: 0x10b981, variant: 'jeep', name: 'Canyon Jeep 4x4', maxSpeed: 61 }, -495, 240, 0);
  spawnDrivableCar({ color: 0xef4444, variant: 'mclaren', name: 'Sunvale McLaren', maxSpeed: 94 }, 460, 232, Math.PI / 2);
  spawnDrivableCar({ color: 0x0f172a, variant: 'police', name: 'Novaterra Police Interceptor', maxSpeed: 64 }, 46, 124, Math.PI);
  spawnDrivableCar({ color: 0x0f172a, variant: 'police', name: 'Novaterra Police Unit #02', maxSpeed: 64 }, 70, 124, Math.PI);

  // === LAMBORGHINI AUTOMOBILI SHOWROOM (Walk in & steal a Lambo!) ===
  const lamboShowroom = createShowroom({ x: -82, z: -26, rotY: 0 });
  scene.add(lamboShowroom.group);
  lamboShowroom.colliders.forEach((c) => globalColliders.push(c));
  spawnDrivableCar({ color: 0x84cc16, variant: 'lamborghini', name: 'Lamborghini Huracán Evo', maxSpeed: 93 }, -86.5, -26, 0.25);
  spawnDrivableCar({ color: 0xfacc15, variant: 'lamborghini', name: 'Lamborghini Aventador SVJ', maxSpeed: 96 }, -77.5, -26, -0.25);
  cars[cars.length - 2].showroomCar = true;
  cars[cars.length - 1].showroomCar = true;

  // === DENSER CITY & SUBURBAN ROADSIDE ENVIRONMENT (planters, bollards, hedges & parked street props — lanes stay open!) ===
  const mBollard = new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
  const mPlanterBox = new T.MeshStandardMaterial({ color: 0x6b5b4f, roughness: 0.85, metalness: 0.05 });
  const mHedge = new T.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.9, metalness: 0.02 });
  const mAccentBand = new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5, metalness: 0.1 });
  const gBollard = new T.CylinderGeometry(0.16, 0.2, 1.0, 8);
  const gPlanter = new T.BoxGeometry(2.2, 0.65, 1.0);
  const gHedge = new T.BoxGeometry(2.0, 0.72, 0.85);
  const gBand = new T.CylinderGeometry(0.17, 0.17, 0.16, 8);
  const suburbPropMatrices = { bollard: [], band: [], planter: [], hedge: [] };
  const addSuburbObstacle = (kind, ox, oz, rotY = 0) => {
    const oy = getTerrainHeight(ox, oz);
    if (oy < 0.05 && Math.hypot(ox - 180, oz - 10) < 90) return;
    if (Math.hypot(ox + 18, oz + 12) < 9.5) return; // keep Home Villa porch clear
    const m4 = new T.Matrix4().compose(
      new T.Vector3(ox, oy + (kind === 'bollard' ? 0.5 : kind === 'planter' ? 0.32 : 0.95), oz),
      new T.Quaternion().setFromEuler(new T.Euler(0, rotY, 0)),
      new T.Vector3(1, 1, 1)
    );
    if (kind === 'bollard') {
      suburbPropMatrices.bollard.push(m4);
      suburbPropMatrices.band.push(new T.Matrix4().makeTranslation(ox, oy + 0.82, oz));
      globalColliders.push({ minX: ox - 0.35, maxX: ox + 0.35, minZ: oz - 0.35, maxZ: oz + 0.35 });
    } else {
      suburbPropMatrices.planter.push(m4);
      const hm4 = new T.Matrix4().compose(
        new T.Vector3(ox, oy + 0.96, oz),
        new T.Quaternion().setFromEuler(new T.Euler(0, rotY, 0)),
        new T.Vector3(1, 1, 1)
      );
      suburbPropMatrices.hedge.push(hm4);
      const hw = Math.abs(Math.sin(rotY)) > 0.7 ? 0.65 : 1.25;
      const hd = Math.abs(Math.sin(rotY)) > 0.7 ? 1.25 : 0.65;
      globalColliders.push({ minX: ox - hw, maxX: ox + hw, minZ: oz - hd, maxZ: oz + hd });
    }
  };
  // Capital avenue curbs & suburban approach boulevards (offset outside road lanes!)
  for (let d = -140; d <= 140; d += 22) {
    if (Math.abs(d) < 16 || (d > 68 && d < 120)) continue;
    addSuburbObstacle(Math.abs(d) % 44 === 0 ? 'planter' : 'bollard', d, 11.2, 0);
    addSuburbObstacle(Math.abs(d) % 44 === 0 ? 'planter' : 'bollard', d, -11.2, 0);
  }
  for (let d = 18; d <= 155; d += 24) {
    addSuburbObstacle('planter', 11.4, d, Math.PI / 2);
    addSuburbObstacle('bollard', -11.4, d, Math.PI / 2);
  }
  // West & North highway suburban hedges & roadside trees (between Capital & neighbor cities)
  for (let hx = -440; hx <= -110; hx += 46) {
    addSuburbObstacle('planter', hx, -13.5, 0);
    addSuburbObstacle('bollard', hx + 18, 13.5, 0);
    addVoxelTree(hx + 22, -21, hx % 2 === 0 ? 'oak' : 'pine', 1.05, zoneById.nurburg);
    addVoxelTree(hx - 12, 21, 'oak', 0.98, zoneById.nurburg);
  }
  for (let hz = 155; hz <= 460; hz += 48) {
    addSuburbObstacle('planter', -14.2, hz, Math.PI / 2);
    addSuburbObstacle('bollard', 14.2, hz + 16, Math.PI / 2);
    addVoxelTree(-22, hz + 20, 'oak', 1.0, zoneById.silverlake);
    addVoxelTree(22, hz - 14, 'pine', 1.08, zoneById.silverlake);
  }
  // East suburban roadside greenery & bollards (away from ocean channel)
  for (let hx = 140; hx <= 420; hx += 56) {
    addVoxelTree(hx, 238, 'oak', 1.02, zoneById.sunvale);
    addSuburbObstacle('bollard', hx + 14, 212, 0);
  }
  // Render ALL suburban roadside props in just 4 InstancedMesh draw calls total!
  const mountInstanced = (geo, mat, mats) => {
    if (!mats.length) return;
    const im = new T.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
    im.instanceMatrix.needsUpdate = true;
    if (typeof im.computeBoundingSphere === 'function') im.computeBoundingSphere();
    else im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = false;
    scene.add(im);
  };
  mountInstanced(gBollard, mBollard, suburbPropMatrices.bollard);
  mountInstanced(gBand, mAccentBand, suburbPropMatrices.band);
  mountInstanced(gPlanter, mPlanterBox, suburbPropMatrices.planter);
  mountInstanced(gHedge, mHedge, suburbPropMatrices.hedge);

  // === NOVAFREIGHT LOGISTICS DEPOT & DRIVABLE/AI HEAVY TRUCKS (Fuel Tankers & Log Haulers!) ===
  const logisticsDepot = createCivicLandmark({ kind: 'logistics', x: -165, z: -125, rotY: Math.PI / 2, label: 'NOVAFREIGHT DEPOT' });
  scene.add(logisticsDepot.group);
  globalColliders.push(logisticsDepot.bounds);

  const logisticsTrucks = [];
  const truckSpecs = [
    { variant: 'truck_fuel', color: 0xdc2626, name: 'NovaFuel Tanker Truck #1', x: -146, z: 0, h: Math.PI / 2, tx: -500, tz: 0 },
    { variant: 'truck_log', color: 0xd97706, name: 'TimberHaul Log Truck #1', x: -340, z: 0, h: -Math.PI / 2, tx: 0, tz: 0 },
    { variant: 'truck_fuel', color: 0x0284c7, name: 'VoltPeak Tanker Truck #2', x: 0, z: 320, h: Math.PI, tx: 0, tz: 540 },
    { variant: 'truck_log', color: 0x15803d, name: 'ForestLine Log Truck #2', x: -500, z: -150, h: 0, tx: -500, tz: -560 },
  ];
  for (const ts of truckSpecs) {
    spawnDrivableCar({ color: ts.color, variant: ts.variant, name: ts.name, maxSpeed: 56 }, ts.x, ts.z, ts.h);
    const tc = cars[cars.length - 1];
    tc.isLogistics = true;
    tc.isFuelTanker = ts.variant === 'truck_fuel';
    tc.isLogHauler = ts.variant === 'truck_log';
    tc.fuseTimer = 0;
    tc.exploded = false;
    tc.logsSpilled = false;
    tc.aiTarget = { x: ts.tx, z: ts.tz };
    tc.aiStart = { x: ts.x, z: ts.z };
    tc.aiSpeed = 12.5;
    logisticsTrucks.push(tc);
  }

  // === FILL EMPTY COUNTRYSIDE WITH PARKS, SCHOOLS, UNIVERSITIES, MUSEUMS, THEATERS, SUPERMARKETS, HYPERMARKETS & MALLS ===
  const civicLandmarks = [
    { kind: 'university', x: -145, z: 185, rotY: 0, label: 'NOVATERRA UNIVERSITY' },
    { kind: 'mall', x: 145, z: -155, rotY: Math.PI / 2, label: 'GRAND APEX MALL' },
    { kind: 'hypermarket', x: -245, z: 155, rotY: 0, label: 'MEGA HYPERMART' },
    { kind: 'supermarket', x: -110, z: -175, rotY: 0, label: 'FRESH MARKET' },
    { kind: 'museum', x: -280, z: -135, rotY: Math.PI / 4, label: 'NATIONAL MUSEUM' },
    { kind: 'theater', x: 92, z: -175, rotY: 0, label: 'SOLARIS THEATER' },
    { kind: 'school', x: -130, z: 330, rotY: Math.PI / 2, label: 'GREENVALE SCHOOL' },
    { kind: 'supermarket', x: -395, z: 365, rotY: 0, label: 'CANYON MART' },
    { kind: 'hypermarket', x: -360, z: -310, rotY: Math.PI, label: 'NORTH HYPERMART' },
    { kind: 'school', x: 350, z: -310, rotY: 0, label: 'SKYPORT ACADEMY' },
    { kind: 'mall', x: -160, z: 420, rotY: 0, label: 'LIBERTY PLAZA MALL' },
    { kind: 'museum', x: 120, z: 390, rotY: -Math.PI / 2, label: 'MARITIME MUSEUM' },
  ];
  for (const lm of civicLandmarks) {
    const b = createCivicLandmark(lm);
    scene.add(b.group);
    globalColliders.push(b.bounds);
  }

  // Countryside Parks
  for (const [px, pz] of [[-130, 50], [95, -135], [-210, 260], [-390, -100], [180, -340], [-360, 440]]) {
    addBox(scene, 24, 0.12, 24, groundMat, px, 0.04, pz, false);
    addBox(scene, 24, 0.13, 3.0, sidewalkMat, px, 0.045, pz, false);
    addBox(scene, 3.0, 0.13, 24, sidewalkMat, px, 0.045, pz, false);
    addCyl(scene, 2.6, 2.8, 0.45, 12, stoneMat, px, 0.24, pz);
    addCyl(scene, 2.0, 2.0, 0.35, 12, stdMat(0x38bdf8, 0.15, 0.2), px, 0.4, pz, false);
    parkZones.push({ name: 'Countryside Park', x: px, z: pz, half: 12 });
  }

  // === DENSE FORESTS WITH ROAMING WILDLIFE ANIMALS (Deer, Bears, Foxes!) ===
  const wildlife = [];
  const forestCenters = [
    { x: -185, z: -265, r: 46 },
    { x: -375, z: -380, r: 52 },
    { x: -395, z: 185, r: 42 },
    { x: 185, z: -365, r: 48 },
    { x: -205, z: 365, r: 44 },
  ];
  const animalKinds = ['deer', 'bear', 'fox'];
  const forestZone = { group: scene, colliders: globalColliders };
  forestCenters.forEach((fc, fi) => {
    for (let i = 0; i < 22; i++) {
      const a = (i * 2.3999) + fi;
      const dist = 6 + Math.sqrt((i + 1) / 22) * fc.r;
      const tx = fc.x + Math.cos(a) * dist;
      const tz = fc.z + Math.sin(a) * dist;
      if (isOnRoadOrTrack(tx, tz, 9.5) || isWaterAt(tx, tz)) continue;
      addVoxelTree(tx, tz, i % 3 === 0 ? 'pine' : 'oak', 1.15 + (i % 4) * 0.16, forestZone, getTerrainHeight(tx, tz));
    }
    for (let ai = 0; ai < 4; ai++) {
      const kind = animalKinds[(fi + ai) % animalKinds.length];
      const an = createAnimal(kind);
      const ax = fc.x + (Math.random() - 0.5) * 28;
      const az = fc.z + (Math.random() - 0.5) * 28;
      const ay = getTerrainHeight(ax, az);
      an.group.position.set(ax, ay, az);
      scene.add(an.group);
      wildlife.push({
        group: an.group, kind, x: ax, y: ay, z: az,
        homeX: fc.x, homeZ: fc.z, radius: fc.r * 0.7,
        heading: Math.random() * Math.PI * 2, timer: 1 + Math.random() * 3,
      });
    }
  });

  // === TICKET-GATED NOVATERRA CITY ZOO (Blocks entry until $25 ticket purchased!) ===
  const zoo = {
    x: -165,
    z: 62,
    halfW: 26,
    halfD: 22,
    gateX: -165,
    gateZ: 84,
    kioskX: -158,
    kioskZ: 87,
    gateMesh: null,
    gateCollider: { minX: -169.5, maxX: -160.5, minZ: 83.2, maxZ: 84.8 },
    animals: [],
  };
  const zooFenceMat = stdMat(0x78350f, 0.85, 0.08);
  const zooFloor = addBox(scene, zoo.halfW * 2, 0.1, zoo.halfD * 2, groundMat, zoo.x, 0.03, zoo.z, false);
  // North, West, East fences + South split around ticket gate
  addBox(scene, zoo.halfW * 2, 2.8, 0.6, zooFenceMat, zoo.x, 1.4, zoo.z - zoo.halfD, true);
  globalColliders.push({ minX: zoo.x - zoo.halfW, maxX: zoo.x + zoo.halfW, minZ: zoo.z - zoo.halfD - 0.5, maxZ: zoo.z - zoo.halfD + 0.5 });
  addBox(scene, 0.6, 2.8, zoo.halfD * 2, zooFenceMat, zoo.x - zoo.halfW, 1.4, zoo.z, true);
  globalColliders.push({ minX: zoo.x - zoo.halfW - 0.5, maxX: zoo.x - zoo.halfW + 0.5, minZ: zoo.z - zoo.halfD, maxZ: zoo.z + zoo.halfD });
  addBox(scene, 0.6, 2.8, zoo.halfD * 2, zooFenceMat, zoo.x + zoo.halfW, 1.4, zoo.z, true);
  globalColliders.push({ minX: zoo.x + zoo.halfW - 0.5, maxX: zoo.x + zoo.halfW + 0.5, minZ: zoo.z - zoo.halfD, maxZ: zoo.z + zoo.halfD });
  addBox(scene, 21.5, 2.8, 0.6, zooFenceMat, zoo.x - 15.2, 1.4, zoo.z + zoo.halfD, true);
  globalColliders.push({ minX: zoo.x - zoo.halfW, maxX: zoo.gateX - 4.5, minZ: zoo.gateZ - 0.5, maxZ: zoo.gateZ + 0.5 });
  addBox(scene, 21.5, 2.8, 0.6, zooFenceMat, zoo.x + 15.2, 1.4, zoo.z + zoo.halfD, true);
  globalColliders.push({ minX: zoo.gateX + 4.5, maxX: zoo.x + zoo.halfW, minZ: zoo.gateZ - 0.5, maxZ: zoo.gateZ + 0.5 });
  zoo.gateMesh = addBox(scene, 9.0, 2.6, 0.45, stdMat(0xdc2626, 0.4, 0.4, null, { emissive: 0x991b1b, emissiveIntensity: 0.35 }), zoo.gateX, 1.3, zoo.gateZ, true);
  // Zoo Entrance Sign & Ticket Kiosk
  const zooSign = new T.Mesh(new T.PlaneGeometry(11, 2.1), new T.MeshBasicMaterial({ map: makeLabelTexture('CITY ZOO', '#14532d', '#fde047', 'TICKET REQUIRED · $25') }));
  zooSign.position.set(zoo.gateX, 4.4, zoo.gateZ + 0.3);
  scene.add(zooSign);
  addBox(scene, 2.8, 2.6, 2.2, stdMat(0x166534, 0.7, 0.1), zoo.kioskX, 1.3, zoo.kioskZ, true);
  globalColliders.push({ minX: zoo.kioskX - 1.5, maxX: zoo.kioskX + 1.5, minZ: zoo.kioskZ - 1.2, maxZ: zoo.kioskZ + 1.2 });
  // Animals inside Zoo!
  [['lion', -178, 56], ['lion', -173, 52], ['giraffe', -154, 54], ['elephant', -164, 48], ['bear', -150, 68], ['deer', -176, 70]].forEach(([k, ax, az]) => {
    const an = createAnimal(k);
    an.group.position.set(ax, 0.08, az);
    an.group.rotation.y = Math.random() * Math.PI * 2;
    scene.add(an.group);
    zoo.animals.push({ group: an.group, kind: k, x: ax, z: az, baseX: ax, baseZ: az, heading: Math.random() * Math.PI * 2, timer: 1.5 + Math.random() * 2 });
  });

  // === BACK-ALLEY MAFIA ARMS DEALERS (Hidden in deep alleys — Police NEVER touch them!) ===
  const mafiaDealers = [
    { id: 'mafia_cap', name: 'Don Marco (Black Market)', x: -64, z: -64, cityId: 'capital' },
    { id: 'mafia_nur', name: 'Viktor (Arms Broker)', x: -242, z: -48, cityId: 'nurburg' },
    { id: 'mafia_em', name: 'Sal (Dockside Dealer)', x: 256, z: 36, cityId: 'emerald' },
  ].map((m) => {
    const ch = createCharacter({ shirt: 0x0f172a, pants: 0x111827, hair: 0x09090b, skin: 0xe6bc9c });
    const my = m.cityId === 'emerald' ? 0.78 : getTerrainHeight(m.x, m.z);
    ch.group.position.set(m.x, my, m.z);
    scene.add(ch.group);
    // Subtle dark crimson floor ring so players can spot them inside the alley
    const ring = addCyl(scene, 1.35, 1.35, 0.06, 16, stdMat(0x991b1b, 0.3, 0.2, null, { emissive: 0xdc2626, emissiveIntensity: 0.55 }), m.x, my + 0.04, m.z, false);
    return { ...m, group: ch.group, y: my, ring, isMafiaDealer: true };
  });

  // === SPILLED LOGS & POLICE ROADBLOCK POOLS ===
  const spilledLogs = Array.from({ length: 18 }, () => {
    const mesh = createLogProp();
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, active: false, x: 0, y: 0, z: 0, yaw: 0, collider: null };
  });

  const roadblocks = Array.from({ length: 6 }, () => {
    const mesh = createRoadblockProp();
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, active: false, x: 0, y: 0, z: 0, yaw: 0, collider: null };
  });

  // === DISMOUNTED CRUISER OFFICERS POOL (Visible armed cops stepping out of stopped cars!) ===
  const dismountedCops = Array.from({ length: 6 }, () => {
    const ch = createCharacter({ shirt: 0x1e3a8a, pants: 0x0f172a, hair: 0x1f2937, skin: 0xf1c27d });
    models.setCharacterWeapon(ch, 'pistol');
    ch.group.visible = false;
    scene.add(ch.group);
    return { ...ch, active: false, x: 0, y: 0, z: 0, heading: 0, shootCd: 0, hp: 90, ownerIdx: -1 };
  });

  // Nolt On-Demand Chauffeur Taxi Sedan
  const noltTaxi = {
    ...createCar({ color: 0xf8fafc, variant: 'nolt', name: 'Nolt Priority Ride', maxSpeed: 62 }),
    x: -36,
    y: 0,
    z: -36,
    heading: Math.PI / 2,
    speed: 0,
    maxHealth: getCarMaxHealth('nolt'),
    health: getCarMaxHealth('nolt'),
    active: false,
    phase: 'idle', // 'idle' | 'coming' | 'waiting' | 'driving'
    targetX: 0,
    targetZ: 0,
    route: [],
    routeIdx: 0,
    destName: '',
    fare: 0,
  };
  noltTaxi.group.position.set(noltTaxi.x, 0, noltTaxi.z);
  noltTaxi.group.rotation.y = noltTaxi.heading;
  scene.add(noltTaxi.group);

  // === ROAD-NETWORK SHORTEST-PATH ROUTER (Dijkstra over real Novaterra highways & city grids!) ===
  const roadNodes = [];
  const roadAdj = [];
  const roadNodeMap = new Map();
  function addRoadNode(x, z) {
    const rx = Math.round(x);
    const rz = Math.round(z);
    const key = `${rx},${rz}`;
    if (roadNodeMap.has(key)) return roadNodeMap.get(key);
    const id = roadNodes.length;
    roadNodes.push({ x: rx, z: rz });
    roadAdj.push([]);
    roadNodeMap.set(key, id);
    return id;
  }
  function linkRoadNodes(a, b) {
    if (a === b) return;
    const d = Math.hypot(roadNodes[a].x - roadNodes[b].x, roadNodes[a].z - roadNodes[b].z);
    if (!roadAdj[a].some((e) => e.to === b)) roadAdj[a].push({ to: b, w: d });
    if (!roadAdj[b].some((e) => e.to === a)) roadAdj[b].push({ to: a, w: d });
  }
  function addRoadChain(pts) {
    let prev = null;
    for (const [px, pz] of pts) {
      const id = addRoadNode(px, pz);
      if (prev !== null) linkRoadNodes(prev, id);
      prev = id;
    }
  }
  // 1. Capital 5x5 asphalt street grid intersections
  const capIds = roadOffsets.map((x) => roadOffsets.map((z) => addRoadNode(x, z)));
  for (let i = 0; i < roadOffsets.length; i++) {
    for (let j = 0; j < roadOffsets.length; j++) {
      if (i + 1 < roadOffsets.length) linkRoadNodes(capIds[i][j], capIds[i + 1][j]);
      if (j + 1 < roadOffsets.length) linkRoadNodes(capIds[i][j], capIds[i][j + 1]);
    }
  }
  // 2. National Interstate Highways (exact asphalt segments!)
  addRoadChain([[-720, 0], [-500, 0], [-215, 0], [-72, 0]]);
  addRoadChain([[72, 0], [112, 0], [225, 0]]);
  addRoadChain([[0, -600], [0, -560], [0, -245], [0, -72]]);
  addRoadChain([[0, 72], [0, 166], [0, 225], [0, 510], [0, 540], [0, 560]]);
  addRoadChain([[-520, -560], [-500, -560], [-430, -560], [-260, -560], [0, -560], [120, -560], [440, -560], [480, -560], [500, -560]]);
  addRoadChain([[-520, 540], [-500, 540], [-280, 540], [0, 540], [85, 540], [280, 540]]);
  addRoadChain([[-500, -560], [-500, -480], [-500, -220], [-500, 0], [-500, 240], [-500, 540]]);
  addRoadChain([[480, -560], [480, -245], [480, -150]]);
  addRoadChain([[0, -245], [280, -245], [480, -245]]);
  addRoadChain([[-680, -480], [-500, -480]]);
  addRoadChain([[-280, 540], [-280, 220]]);
  addRoadChain([[-480, -220], [-215, 0]]);
  addRoadChain([[-118, 108], [-72, 72]]);
  addRoadChain([[36, 72], [58, 108]]);
  addRoadChain([[0, 166], [-36, 166]]);
  // 3. Satellite city 3x3 street grids linked onto nearest highway node
  const baseNodeCount = roadNodes.length;
  for (const c of CITY_DEFS) {
    if (c.id === 'capital' || c.id === 'timberpeak' || c.id === 'nurburg') continue;
    const offs = [-42, 0, 42];
    const grid = offs.map((ox) => offs.map((oz) => addRoadNode(c.cx + ox, c.cz + oz)));
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (i + 1 < 3) linkRoadNodes(grid[i][j], grid[i + 1][j]);
        if (j + 1 < 3) linkRoadNodes(grid[i][j], grid[i][j + 1]);
      }
    }
    // Connect city center to nearest main highway intersection
    let bestH = 0;
    let bestD = Infinity;
    for (let k = 0; k < baseNodeCount; k++) {
      const dd = Math.hypot(roadNodes[k].x - c.cx, roadNodes[k].z - c.cz);
      if (dd < bestD && dd > 1) { bestD = dd; bestH = k; }
    }
    if (bestD < 260) linkRoadNodes(grid[1][1], bestH);
  }

  function nearestRoadNodeIdx(x, z) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < roadNodes.length; i++) {
      const d = Math.hypot(roadNodes[i].x - x, roadNodes[i].z - z);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function nearestRoadPoint(x, z) {
    const n = roadNodes[nearestRoadNodeIdx(x, z)];
    return { x: n.x, z: n.z };
  }

  function findRoadRoute(x1, z1, x2, z2) {
    const directD = Math.hypot(x2 - x1, z2 - z1);
    if (directD < 24) return [{ x: x2, z: z2 }];
    const s = nearestRoadNodeIdx(x1, z1);
    const e = nearestRoadNodeIdx(x2, z2);
    const n = roadNodes.length;
    const dist = new Float32Array(n).fill(1e12);
    const prev = new Int32Array(n).fill(-1);
    const vis = new Uint8Array(n);
    dist[s] = 0;
    for (let step = 0; step < n; step++) {
      let u = -1;
      let bd = 1e12;
      for (let i = 0; i < n; i++) {
        if (!vis[i] && dist[i] < bd) { bd = dist[i]; u = i; }
      }
      if (u === -1 || u === e) break;
      vis[u] = 1;
      for (const edge of roadAdj[u]) {
        const nd = bd + edge.w;
        if (nd < dist[edge.to]) { dist[edge.to] = nd; prev[edge.to] = u; }
      }
    }
    const pts = [];
    if (dist[e] < 1e11) {
      let cur = e;
      while (cur !== -1) {
        pts.push({ x: roadNodes[cur].x, z: roadNodes[cur].z });
        cur = prev[cur];
      }
      pts.reverse();
      // Drop first node if already right next to it
      if (pts.length > 1 && Math.hypot(pts[0].x - x1, pts[0].z - z1) < 10) pts.shift();
    }
    pts.push({ x: x2, z: z2 });
    return pts;
  }

  // Helper: road-only rectangular patrol loop strictly aligned with city asphalt roads (never cuts through plazas!)
  function makeCityRoadLoop(cityId, cx, cz) {
    if (cityId === 'capital') {
      return [
        { x: -34, z: -36 }, { x: 34, z: -36 }, { x: 36, z: -34 }, { x: 36, z: 34 },
        { x: 34, z: 36 }, { x: -34, z: 36 }, { x: -36, z: 34 }, { x: -36, z: -34 },
      ];
    }
    return [
      { x: cx - 34, z: cz }, { x: cx, z: cz - 34 }, { x: cx + 34, z: cz }, { x: cx, z: cz + 34 },
    ];
  }

  // City-Scoped AI Police Patrol Cruisers (SLOWER than average cars ~185-202 KM/H so player can escape!)
  const patrolSeeds = [
    { cityId: 'capital', x: 36, z: -34, heading: 0, stX: 52, stZ: 92, wpOffset: 1 },
    { cityId: 'capital', x: -36, z: 34, heading: Math.PI / 2, stX: 60, stZ: 92, wpOffset: 5 },
    { cityId: 'capital', x: 36, z: 34, heading: Math.PI, stX: 46, stZ: 92, wpOffset: 3 },
    { cityId: 'sports', x: -24, z: 185, heading: 0, stX: -24, stZ: 185, wpOffset: 0 },
    { cityId: 'emerald', x: 205, z: -20, heading: Math.PI / 2, stX: 205, stZ: -20, wpOffset: 1 },
    { cityId: 'nurburg', x: -215, z: -48, heading: 0, stX: -215, stZ: -48, wpOffset: 2 },
    { cityId: 'silverlake', x: -20, z: 488, heading: 0, stX: -20, stZ: 488, wpOffset: 0 },
    { cityId: 'ironforge', x: -480, z: -200, heading: Math.PI / 2, stX: -480, stZ: -200, wpOffset: 1 },
  ];
  const policePatrols = patrolSeeds.map((p, i) => {
    const cDef = CITY_DEFS.find((c) => c.id === p.cityId) || CITY_DEFS[0];
    const roadWps = makeCityRoadLoop(cDef.id, cDef.cx, cDef.cz);
    const car = createCar({ color: 0x0f172a, variant: 'police', name: `${cDef.name} Patrol #${i + 1}`, maxSpeed: 60 + (i % 3) * 2.5 });
    const py = p.cityId === 'emerald' ? 0.78 : 0;
    car.group.position.set(p.x, py, p.z);
    car.group.rotation.y = p.heading;
    scene.add(car.group);
    return {
      ...car,
      x: p.x,
      y: py,
      z: p.z,
      homeX: p.x,
      homeZ: p.z,
      stationX: p.stX,
      stationZ: p.stZ,
      roadWps,
      wpIdx: p.wpOffset % roadWps.length,
      vx: 0,
      vz: 0,
      cityId: cDef.id,
      cityCx: cDef.cx,
      cityCz: cDef.cz,
      cityRadius: cDef.radius,
      heading: p.heading,
      speed: 0,
      hitCd: 0,
      bumpTimer: 0,
      patrolIdx: i,
      sirenOn: false,
      shootCd: 0,
      returning: false,
      dismounted: false,
      disabled: false,
      respawnTimer: 0,
      isPoliceUnit: true,
    };
  });

  // === POLICE PURSUIT MOTORCYCLES (Agile road officers with flashing beacons!) ===
  const bikeSeeds = [
    { cityId: 'capital', x: -2, z: -36, heading: Math.PI / 2, stX: 55, stZ: 96, wpOffset: 0 },
    { cityId: 'capital', x: 36, z: 2, heading: 0, stX: 62, stZ: 96, wpOffset: 2 },
    { cityId: 'sports', x: -20, z: 196, heading: 0, stX: -20, stZ: 185, wpOffset: 1 },
    { cityId: 'emerald', x: 215, z: -8, heading: Math.PI / 2, stX: 205, stZ: -20, wpOffset: 2 },
    { cityId: 'nurburg', x: -205, z: -36, heading: 0, stX: -215, stZ: -48, wpOffset: 0 },
  ];
  const policeBikes = bikeSeeds.map((bp, i) => {
    const cDef = CITY_DEFS.find((c) => c.id === bp.cityId) || CITY_DEFS[0];
    const roadWps = makeCityRoadLoop(cDef.id, cDef.cx, cDef.cz);
    const bk = createPoliceBike();
    const py = bp.cityId === 'emerald' ? 0.78 : 0;
    bk.group.position.set(bp.x, py, bp.z);
    bk.group.rotation.y = bp.heading;
    scene.add(bk.group);
    return {
      ...bk,
      x: bp.x,
      y: py,
      z: bp.z,
      stationX: bp.stX,
      stationZ: bp.stZ,
      roadWps,
      wpIdx: bp.wpOffset % roadWps.length,
      vx: 0,
      vz: 0,
      cityId: cDef.id,
      cityCx: cDef.cx,
      cityCz: cDef.cz,
      cityRadius: cDef.radius,
      heading: bp.heading,
      speed: 0,
      maxSpeed: 42,
      hitCd: 0,
      shootCd: 0,
      returning: false,
      isPoliceUnit: true,
      isPoliceBike: true,
    };
  });

  // 5-Star Police Armored Tanks (2 Heavy Tanks dispatching from & returning smoothly to Police HQ!)
  const policeTanks = [0, 1].map((idx) => {
    const t = {
      ...createTank(),
      x: 56 + idx * 14,
      y: 0,
      z: 96,
      stationX: 56 + idx * 14,
      stationZ: 96,
      heading: Math.PI,
      turretYaw: Math.PI,
      speed: 0,
      active: false,
      returning: false,
      shootCd: 2.2 + idx * 1.4,
      cityId: 'capital',
      halfW: 1.9,
      halfL: 3.1,
    };
    t.group.position.set(t.x, t.y, t.z);
    t.group.visible = false;
    scene.add(t.group);
    return t;
  });
  const policeTank = policeTanks[0];

  // 5-Star Police Pursuit Helicopters (3 Choppers orbiting & tracking!)
  const policeHelis = [0, 1, 2].map((idx) => {
    const h = {
      ...createHelicopter({ color: 0x0f172a, stripe: idx === 1 ? 0xef4444 : 0x38bdf8 }),
      x: 52 + idx * 16,
      y: 34 + idx * 5,
      z: 108,
      heading: Math.PI,
      active: false,
      downTimer: 0,
      orbitAng: idx * ((Math.PI * 2) / 3),
      orbitR: 18 + idx * 6,
      altOffset: 24 + idx * 6,
      missileCd: 3.6 + idx * 1.5,
    };
    h.group.position.set(h.x, h.y, h.z);
    h.group.visible = false;
    scene.add(h.group);
    return h;
  });
  const policeHeli = policeHelis[0];

  const airHelis = [0, 1].map((idx) => {
    const ah = {
      ...createHelicopter({ color: 0x0f172a, stripe: idx === 0 ? 0xef4444 : 0x38bdf8 }),
      x: 52 + idx * 14,
      y: 42,
      z: 108,
      heading: Math.PI,
      active: false,
      missileCd: 3.4 + idx * 1.9,
      offsetAng: idx === 0 ? 0.45 : -0.45,
    };
    ah.group.position.set(ah.x, ah.y, ah.z);
    ah.group.visible = false;
    scene.add(ah.group);
    return ah;
  });

  // Player-Flyable Helicopters (Landable on any Flat Building Rooftop!)
  const flyableHelis = [];
  function spawnFlyableHeli(opts, x, z, rotY) {
    const h = createHelicopter(opts);
    const y = (x > 170 && x < 300 && Math.abs(z) < 70) ? 0.86 : getTerrainHeight(x, z);
    h.group.position.set(x, y, z);
    h.group.rotation.y = rotY;
    if (h.beamMat) h.beamMat.opacity = 0;
    scene.add(h.group);
    // Painted circular helipad on ground
    addCyl(scene, 5.2, 5.4, 0.08, 20, stdMat(0x1f2937, 0.85, 0.1), x, y + 0.04, z, false);
    addBox(scene, 0.45, 0.09, 3.2, stdMat(0xfacc15, 0.7, 0.05), x - 1.1, y + 0.055, z, false);
    addBox(scene, 0.45, 0.09, 3.2, stdMat(0xfacc15, 0.7, 0.05), x + 1.1, y + 0.055, z, false);
    addBox(scene, 2.4, 0.09, 0.45, stdMat(0xfacc15, 0.7, 0.05), x, y + 0.055, z, false);
    flyableHelis.push({
      ...h,
      name: opts.name || 'Novaterra Chopper',
      x,
      y,
      z,
      vy: 0,
      speed: 0,
      maxSpeed: opts.maxSpeed || 62,
      heading: rotY,
      rotorSpeed: 0,
      fuel: 100,
      health: 100,
      occupied: false,
      airborne: false,
    });
  }
  spawnFlyableHeli({ color: 0xf8fafc, stripe: 0x0284c7, name: 'NovaAir Helicopter', maxSpeed: 64 }, -22, -24, 0);
  spawnFlyableHeli({ color: 0xdc2626, stripe: 0xfacc15, name: 'Skyport Rescue Heli', maxSpeed: 66 }, 252, -225, Math.PI / 2);
  spawnFlyableHeli({ color: 0x0f766e, stripe: 0xf8fafc, name: 'Emerald Coastal Heli', maxSpeed: 62 }, 208, 16, -Math.PI / 2);

  // === CITY BICYCLES ON STREETS & PARKS ===
  const bicycles = [];
  function spawnBicycle(color, name, x, z, rotY) {
    const bike = createBicycle({ color, name });
    const y = getTerrainHeight(x, z);
    bike.group.position.set(x, y, z);
    bike.group.rotation.y = rotY;
    scene.add(bike.group);
    bicycles.push({ ...bike, x, y, z, heading: rotY, speed: 0, occupied: false });
  }
  spawnBicycle(0xef4444, 'Crimson City Bike', -6.5, 13.5, Math.PI / 2);
  spawnBicycle(0x3b82f6, 'Azure Street Bike', 13.5, 8.5, 0);
  spawnBicycle(0x10b981, 'Eco Park Bicycle', 26, 20, -Math.PI / 2);
  spawnBicycle(0xf59e0b, 'Amber Cruiser Bike', -24, -10, Math.PI);
  spawnBicycle(0xa855f7, 'Arena Sprint Bike', 6, 195, 0);
  spawnBicycle(0x06b6d4, 'Emerald Harbor Bike', 218, -8, Math.PI / 2);

  // === AI CYCLISTS (Human riders pedaling along Capital bike lanes & outer park loop!) ===
  const aiCyclists = [];
  const bikePathDefs = [
    [
      { x: 5.8, z: -30 }, { x: 5.8, z: 30 }, { x: 30, z: 30 }, { x: 30, z: -30 },
    ],
    [
      { x: -30, z: 5.8 }, { x: -5.8, z: 5.8 }, { x: -5.8, z: 30 }, { x: -30, z: 30 },
    ],
    [
      { x: -66, z: -30 }, { x: -42, z: -30 }, { x: -42, z: 30 }, { x: -66, z: 30 },
    ],
    [
      { x: 42, z: -30 }, { x: 66, z: -30 }, { x: 66, z: 30 }, { x: 42, z: 30 },
    ],
  ];
  const cyclistPalette = [
    { bike: 0xef4444, shirt: 0x0ea5e9, pants: 0x1e293b, gender: 'male' },
    { bike: 0x10b981, shirt: 0xf43f5e, pants: 0x334155, gender: 'female' },
    { bike: 0x3b82f6, shirt: 0xf59e0b, pants: 0x1e293b, gender: 'male' },
    { bike: 0xa855f7, shirt: 0x22c55e, pants: 0x0f172a, gender: 'female' },
    { bike: 0xf97316, shirt: 0x6366f1, pants: 0x1e293b, gender: 'male' },
    { bike: 0x06b6d4, shirt: 0xec4899, pants: 0x334155, gender: 'female' },
  ];
  cyclistPalette.forEach((pal, idx) => {
    const wps = bikePathDefs[idx % bikePathDefs.length];
    const startIdx = idx % wps.length;
    const sp = wps[startIdx];
    const bike = createBicycle({ color: pal.bike, name: 'AI Rider Bike' });
    const rider = createCharacter({
      gender: pal.gender,
      shirt: pal.shirt,
      pants: pal.pants,
      cap: pal.bike,
    });
    rider.group.position.set(0, 0.22, -0.05);
    rider.al.rotation.x = -1.05;
    rider.ar.rotation.x = -1.05;
    bike.group.add(rider.group);
    bike.group.position.set(sp.x, 0, sp.z);
    zCap.group.add(bike.group);
    aiCyclists.push({
      ...bike,
      rider,
      wps,
      targetIdx: (startIdx + 1) % wps.length,
      x: sp.x,
      z: sp.z,
      heading: 0,
      speed: 4.8 + (idx % 3) * 0.7,
      phase: idx * 1.1,
    });
  });

  // === BUS STOP COMMUTERS (Passengers waiting at stops who board/exit City Transit Buses!) ===
  const busCommuters = [];
  const commShirts = [0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899, 0x6366f1, 0x14b8a6, 0xe11d48, 0x8b5cf6];
  busStopSpots.slice(0, 4).forEach((bs, bi) => {
    for (let k = 0; k < 2; k++) {
      const offX = (k === 0 ? -0.95 : 0.95);
      const cx = bs.x + Math.cos(bs.rotY) * offX;
      const cz = bs.z + (bs.rotY === 0 ? -0.6 : 0.6);
      const ch = createCharacter({
        gender: (bi + k) % 2 === 0 ? 'female' : 'male',
        shirt: commShirts[(bi * 2 + k) % commShirts.length],
        pants: 0x1e293b,
      });
      ch.group.position.set(cx, 0, cz);
      ch.group.rotation.y = bs.rotY;
      scene.add(ch.group);
      busCommuters.push({
        char: ch,
        stopX: bs.x,
        stopZ: bs.z,
        waitX: cx,
        waitZ: cz,
        rotY: bs.rotY,
        boarded: false,
        boardTimer: 0,
      });
    }
  });

  // === DRIVEABLE SHIPS & YACHTS IN MARINA & ISLANDS ===
  const ships = [];
  function spawnShip(opts, x, z, rotY) {
    const sh = createShip(opts);
    sh.group.position.set(x, 0.1, z);
    sh.group.rotation.y = rotY;
    scene.add(sh.group);
    ships.push({ ...sh, x, y: 0.1, z, heading: rotY, speed: 0, occupied: false });
  }
  spawnShip({ variant: 'yacht', color: 0xf8fafc, stripe: 0x0284c7, name: 'Oceanic Breeze Yacht', maxSpeed: 64 }, 126, 35, Math.PI / 2);
  spawnShip({ variant: 'ship', color: 0x1e293b, stripe: 0xf59e0b, name: 'Novaterra Explorer Ship', maxSpeed: 60 }, 132, 46, Math.PI / 3);
  spawnShip({ variant: 'yacht', color: 0xfef08a, stripe: 0xdc2626, name: 'Emerald Mariner', maxSpeed: 64 }, 168, 12, -Math.PI / 2);
  spawnShip({ variant: 'yacht', color: 0xe0f2fe, stripe: 0x10b981, name: 'Palm Breeze Cruiser', maxSpeed: 64 }, 268, 165, -Math.PI / 2);
  spawnShip({ variant: 'ship', color: 0xf8fafc, stripe: 0x6366f1, name: 'Coral Explorer Vessel', maxSpeed: 60 }, 606, 140, -Math.PI / 2);

  // === FLYABLE AIRPLANES (Parked at Skyport Aero, Emerald Port & Goldfield — 255-296 KTS!) ===
  const flyablePlanes = [];
  function spawnFlyablePlane(opts, x, z, rotY) {
    const pl = createAirplane({ ...opts, flyable: true });
    const y = x > 180 && x < 290 && Math.abs(z) < 75 ? 0.86 : 0;
    pl.group.position.set(x, y, z);
    pl.group.rotation.y = rotY;
    scene.add(pl.group);
    flyablePlanes.push({
      ...pl,
      x,
      y,
      z,
      baseGroundY: y,
      heading: rotY,
      pitch: 0,
      roll: 0,
      speed: 0,
      vy: 0,
      fuel: 100,
      health: 100,
      occupied: false,
      airborne: false,
    });
  }
  spawnFlyablePlane({ jet: true, color: 0xf8fafc, stripe: 0x0284c7, name: 'Supersonic SkyJet', maxSpeed: 57 }, 280, -290, 0);
  spawnFlyablePlane({ jet: false, color: 0xfef08a, stripe: 0xdc2626, name: 'Cessna Skyhawk Prop', maxSpeed: 49 }, 280, -205, Math.PI);
  spawnFlyablePlane({ jet: false, color: 0x38bdf8, stripe: 0x0f172a, name: 'Harbor Bush Plane', maxSpeed: 50 }, 215, 52, Math.PI / 2);
  spawnFlyablePlane({ jet: true, color: 0xfef2f2, stripe: 0xdc2626, name: 'Crimson Aero Jet', maxSpeed: 57 }, 478, -575, 0);

  // === AI TRAFFIC CARS + COMMUTER TRANSIT BUSES ===
  const trafficCars = [];
  const outerWaypoints = [new T.Vector3(38.2, 0, -38.2), new T.Vector3(38.2, 0, 38.2), new T.Vector3(-38.2, 0, 38.2), new T.Vector3(-38.2, 0, -38.2)];
  const innerWaypoints = [new T.Vector3(2.2, 0, -34), new T.Vector3(2.2, 0, 34), new T.Vector3(-2.2, 0, 34), new T.Vector3(-2.2, 0, -34)];
  const wideWaypoints = [new T.Vector3(74.2, 0, -70), new T.Vector3(74.2, 0, 70), new T.Vector3(-70, 0, 70), new T.Vector3(-70, 0, -70)];
  [
    { color: 0xf97316, variant: 'sedan', loop: 'outer', idx: 0, speed: 12.5 },
    { color: 0x6366f1, variant: 'suv', loop: 'outer', idx: 2, speed: 11.8 },
    { color: 0xeab308, variant: 'taxi', loop: 'inner', idx: 1, speed: 12.0 },
    { color: 0x06b6d4, variant: 'jeep', loop: 'wide', idx: 0, speed: 13.5 },
    { color: 0xf59e0b, variant: 'bus', loop: 'outer', idx: 1, speed: 9.8, isBus: true },
    { color: 0x2563eb, variant: 'bus', loop: 'inner', idx: 3, speed: 9.6, isBus: true },
  ].forEach((sp) => {
    const wps = sp.loop === 'outer' ? outerWaypoints : sp.loop === 'wide' ? wideWaypoints : innerWaypoints;
    const car = createCar({ color: sp.color, variant: sp.variant, name: sp.isBus ? 'City Transit Bus' : 'City Traffic' });
    const startPos = wps[sp.idx].clone();
    car.group.position.copy(startPos);
    scene.add(car.group);
    trafficCars.push({ ...car, wps, targetIdx: (sp.idx + 1) % wps.length, x: startPos.x, z: startPos.z, vx: 0, vz: 0, hitCd: 0, stunTimer: 0, heading: 0, maxSpeed: sp.speed, curSpeed: sp.speed, isBus: !!sp.isBus, stopTimer: 0 });
  });

  // === CITIZENS, POTENTIAL FRIENDS / GIRLFRIEND & STREET ROBOTS ===
  const npcs = [];
  const npcDefs = [
    { type: 'human', gender: 'female', x: -10, z: 10, shirt: 0xec4899, hair: 0x3b2820, name: 'Maya', role: 'Architect' },
    { type: 'human', gender: 'male', x: 10, z: 12, shirt: 0x10b981, hair: 0x1e1b18, name: 'Liam', role: 'Photographer' },
    { type: 'robot', x: 6, z: -8, color: 0x475569, accent: 0x38bdf8, name: 'Unit-04 Atlas', role: 'City Guide Bot' },
    { type: 'human', gender: 'female', x: 14, z: -10, shirt: 0x8b5cf6, hair: 0x5c3a21, name: 'Elena', role: 'Musician' },
    { type: 'human', gender: 'male', x: -12, z: -8, shirt: 0xf59e0b, hair: 0x261c15, name: 'Noah', role: 'Flight Instructor' },
    { type: 'robot', x: -24, z: 8, color: 0x334155, accent: 0x22c55e, name: 'EcoBot-9', role: 'Green Patrol Bot' },
    { type: 'human', gender: 'female', x: 24, z: 22, shirt: 0x06b6d4, hair: 0x452b1f, name: 'Chloe', role: 'Art Curator' },
    { type: 'human', gender: 'male', x: -25, z: 11, shirt: 0xef4444, hair: 0x1f2937, name: 'Marcus', role: 'Drift Champion' },
    { type: 'robot', x: 30, z: -12, color: 0x1e293b, accent: 0xfacc15, name: 'Courier-X2', role: 'Express Delivery Bot' },
    { type: 'human', gender: 'female', x: 6.5, z: -26, shirt: 0x3b82f6, hair: 0x5c3a21, name: 'Sophia', role: 'Software Lead' },
    { type: 'human', gender: 'male', x: -6.5, z: 26, shirt: 0x14b8a6, hair: 0x2c1e16, name: 'Ethan', role: 'Football Coach' },
    { type: 'robot', x: -18, z: 42, color: 0x475569, accent: 0xf43f5e, name: 'CineBot-7', role: 'Cinema Concierge' },
    { type: 'human', gender: 'female', x: 14, z: 20, shirt: 0xf43f5e, hair: 0x291d16, name: 'Aria', role: 'Jazz Singer' },
    { type: 'human', gender: 'female', x: -14, z: -14, shirt: 0xeab308, hair: 0x5c3a21, name: 'Zara', role: 'Travel Blogger' },
    { type: 'human', gender: 'male', x: 28, z: -24, shirt: 0x6366f1, hair: 0x1e1b18, name: 'Leo', role: 'Auto Designer' },
    { type: 'human', gender: 'female', x: -28, z: 24, shirt: 0x22c55e, hair: 0x3b2820, name: 'Mia', role: 'Coastal Skipper' },
  ];
  const npcPantsPool = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f3f46, 0x57534e, 0x713f12, 0x4b5563, 0x312e81];
  const npcSkinPool = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xf5d0b5];
  const npcCapPool = [0xef4444, 0x0ea5e9, 0xf59e0b, 0x10b981, 0x1e293b];
  // Purposeful Capital sidewalk destinations (plaza, shops, bus stops, park, city hall, cinema)
  const capWaypoints = [
    { x: -12, z: -8 }, { x: 12, z: -8 }, { x: 26, z: -8 },
    { x: 26, z: 12 }, { x: 14, z: 24 }, { x: -12, z: 24 },
    { x: -26, z: 12 }, { x: -26, z: -8 }, { x: 12, z: -26 },
    { x: -12, z: -26 }, { x: -14, z: 42 }, { x: 14, z: 42 },
  ];
  npcDefs.forEach((d, idx) => {
    const ch = d.type === 'robot'
      ? createRobot({ color: d.color, accent: d.accent, role: 'civic' })
      : createCharacter({
        gender: d.gender,
        shirt: d.shirt,
        pants: npcPantsPool[idx % npcPantsPool.length],
        skin: npcSkinPool[(idx * 3) % npcSkinPool.length],
        hair: d.hair,
        cap: d.gender === 'male' && idx % 3 === 1 ? npcCapPool[idx % npcCapPool.length] : null,
        backpack: idx % 4 === 0,
      });
    ch.group.position.set(d.x, 0, d.z);
    scene.add(ch.group);
    npcs.push({
      ...ch,
      id: `npc_${idx}`,
      name: d.name,
      role: d.role,
      homeX: d.x,
      homeZ: d.z,
      x: d.x,
      z: d.z,
      vx: 0,
      vz: 0,
      heading: idx * 1.1,
      walkAngle: idx * 1.4,
      targetWpIdx: (idx * 2) % capWaypoints.length,
      pauseTimer: (idx % 4) * 1.1,
      turnTimer: 1 + (idx % 3),
      dodging: false,
      friendship: 0,
      isFriend: false,
      isGirlfriend: false,
      hp: 100,
      dead: false,
      knockTimer: 0,
      respawnTimer: 0,
      hitCd: 0,
      voiceCd: 0,
    });
  });

  // City-Assigned Street / Station Police Officers (each stays in own city!)
  const policeOfficers = [
    { cityId: 'capital', x: 52, z: 96, name: 'Officer Miller' },
    { cityId: 'capital', x: 64, z: 96, name: 'Officer Brooks' },
    { cityId: 'capital', x: 8, z: -34, name: 'Officer Patel' },
    { cityId: 'sports', x: -16, z: 185, name: 'Warden Davis' },
    { cityId: 'emerald', x: 204, z: -50, name: 'Officer Lin' },
    { cityId: 'nurburg', x: -215, z: -48, name: 'Officer Vance' },
  ].map((o, idx) => {
    const cDef = CITY_DEFS.find((c) => c.id === o.cityId) || CITY_DEFS[0];
    const ch = createCharacter({ gender: idx % 2 === 0 ? 'male' : 'female', shirt: 0x1e3a8a, pants: 0x0f172a, cap: 0x1e3a8a });
    if (models.setCharacterWeapon) models.setCharacterWeapon(ch, 'pistol');
    const oy = o.cityId === 'emerald' ? 0.78 : 0;
    ch.group.position.set(o.x, oy, o.z);
    scene.add(ch.group);
    return {
      ...ch,
      id: `cop_${idx}`,
      name: o.name,
      role: `${cDef.name} Police`,
      cityId: cDef.id,
      cityCx: cDef.cx,
      cityCz: cDef.cz,
      cityRadius: cDef.radius,
      isCop: true,
      homeX: o.x,
      homeZ: o.z,
      x: o.x,
      y: oy,
      z: o.z,
      heading: 0,
      hp: 120,
      dead: false,
      knockTimer: 0,
      respawnTimer: 0,
      hitCd: 0,
      shootCd: 0,
    };
  });

  // === CUMULUS CLOUDS, SCENIC PLANES & BIRDS ===
  const clouds = [];
  const cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0 });
  const cloudUnitGeo = new T.SphereGeometry(1, 9, 7);
  for (let i = 0; i < 30; i++) {
    const cg = new T.Group();
    const puffs = [
      [-4.6, -0.2, 0.4, 3.8, 2.0, 3.2],
      [0, 0.9, 0, 5.2, 3.1, 4.0],
      [4.5, 0.1, -0.5, 3.9, 2.1, 3.4],
      [-1.8, 0.3, -2.2, 3.2, 2.0, 2.8],
    ];
    for (const [px, py, pz, sx, sy, sz] of puffs) {
      const pm = new T.Mesh(cloudUnitGeo, cloudMat);
      pm.position.set(px, py, pz);
      pm.scale.set(sx, sy, sz);
      cg.add(pm);
    }
    const cx = -780 + ((i * 173) % 1560);
    const cy = 58 + (i % 5) * 6.5;
    const cz = -740 + ((i * 197) % 1480);
    cg.position.set(cx, cy, cz);
    cg.rotation.y = i * 0.9;
    scene.add(cg);
    clouds.push({ group: cg, speed: 1.8 + (i % 4) * 0.5 });
  }

  const scenicPlanes = [
    { ...createAirplane({ jet: true, color: 0xf8fafc, stripe: 0x0284c7 }), cx: 0, cz: 0, rx: 240, rz: 190, y: 68, angle: 0, speed: 0.14 },
    { ...createAirplane({ jet: true, color: 0xfef2f2, stripe: 0xdc2626 }), cx: 140, cz: -140, rx: 280, rz: 210, y: 82, angle: Math.PI, speed: -0.12 },
  ];
  scenicPlanes.forEach((p) => scene.add(p.group));

  const birds = [];
  const birdMat = stdMat(0x1e293b, 0.8, 0.1);
  for (let i = 0; i < 10; i++) {
    const bg = new T.Group();
    const wL = addBox(bg, 0.42, 0.04, 0.15, birdMat, -0.22, 0, 0, false);
    const wR = addBox(bg, 0.42, 0.04, 0.15, birdMat, 0.22, 0, 0, false);
    scene.add(bg);
    birds.push({ group: bg, wL, wR, angle: i * 0.8, rad: 16 + (i % 3) * 6, y: 13 + (i % 4) * 2.0 });
  }

  // === ORGANIC SPHERE PARTICLE POOL + DRIFT TIRE SKID MARKS POOL ===
  const particles = [];
  const pGeo = new T.SphereGeometry(0.24, 6, 5);
  for (let i = 0; i < 130; i++) {
    const pm = new T.Mesh(pGeo, new T.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0, depthWrite: false }));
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
    p.mesh.material.opacity = 0.78;
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.scale = scale;
  }

  const skids = [];
  const skidGeo = new T.PlaneGeometry(0.36, 1.05);
  skidGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 160; i++) {
    const sm = new T.Mesh(skidGeo, new T.MeshBasicMaterial({ color: 0x111418, transparent: true, opacity: 0, depthWrite: false }));
    sm.visible = false;
    scene.add(sm);
    skids.push({ mesh: sm, life: 0, maxLife: 5.5 });
  }
  let skidCursor = 0;
  function spawnSkidMark(x, y, z, heading) {
    const s = skids[skidCursor];
    skidCursor = (skidCursor + 1) % skids.length;
    s.mesh.position.set(x, y + 0.085, z);
    s.mesh.rotation.y = heading;
    s.mesh.material.opacity = 0.68;
    s.mesh.visible = true;
    s.life = s.maxLife;
  }

  // === COLLECTIBLES, BEACONS & TAXI STOPS ===
  const collectibles = [];
  const coinMat = new T.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.85 });
  [
    [0, 1.3, -17], [0, 1.3, 16], [18, 1.3, 11.5], [-18, 1.3, -10],
    [36, 1.3, 20], [-14, 1.3, 36], [-36, 1.3, -12], [18, 1.3, -10],
    [0, 1.4, 225], [225, 2.1, 0], [-215, 1.4, -40], [sumX, sumY + 1.4, -195],
  ].forEach(([cx, cy, cz], idx) => {
    const cg = new T.Group();
    cg.position.set(cx, cy, cz);
    const oct = new T.Mesh(new T.OctahedronGeometry(0.65, 0), coinMat);
    oct.castShadow = true;
    cg.add(oct);
    scene.add(cg);
    collectibles.push({ id: idx, mesh: cg, baseY: cy, collected: false });
  });

  const taxiStops = [
    { name: 'FreshMart Plaza', x: 18, z: -6.5 },
    { name: 'Horizon Café', x: -18, z: 6.5 },
    { name: 'Neon Park', x: 6.5, z: 18 },
    { name: 'ByteBurger Drive-Thru', x: 40.5, z: 17 },
    { name: 'Aura Boutique', x: -40.5, z: 17 },
    { name: 'Starlight Cinema', x: -18, z: 40.5 },
    { name: 'Grand Orion Hotel', x: 18, z: -40.5 },
    { name: 'Apex Sports City', x: 0, z: 192 },
    { name: 'Emerald Port Resort', x: 215, z: 0 },
    { name: 'Nurburg Paddock', x: -156, z: 0 },
    { name: 'Skyport Terminal', x: 256, z: -245 },
    { name: 'Silverlake Town', x: 0, z: 488 },
  ];

  function createBeacon(color) {
    const g = new T.Group();
    const ring = new T.Mesh(new T.RingGeometry(1.7, 2.35, 24), new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    g.add(ring);
    const pillar = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 5.5, 12, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false }));
    pillar.position.y = 2.8;
    g.add(pillar);
    const arrow = new T.Mesh(new T.OctahedronGeometry(0.55, 0), new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 }));
    arrow.position.y = 3.2;
    g.add(arrow);
    g.visible = false;
    scene.add(g);
    return { group: g, arrow };
  }

  const taxiPickupBeacon = createBeacon(0x22c55e);
  const taxiDropoffBeacon = createBeacon(0xfacc15);
  const taxiPassengerNpc = createCharacter({ gender: 'female', shirt: 0x0ea5e9, pants: 0x1e293b, hair: 0x2c1e16 });
  taxiPassengerNpc.group.visible = false;
  scene.add(taxiPassengerNpc.group);

  // === ATMOSPHERE UPDATE ===
  const _skyColor = new T.Color();
  const _zenithColor = new T.Color();
  const _fogColor = new T.Color();
  const _cMorning = new T.Color(0xf6b995);
  const _cDay = new T.Color(0xbce0f7);
  const _cDayZenith = new T.Color(0x3b82d6);
  const _cMorningZenith = new T.Color(0x3a5a99);
  const _cEveningZenith = new T.Color(0x2d3266);
  const _cEvening = new T.Color(0xe6846e);
  const _cNight = new T.Color(0x0b1528);
  const _cNightZenith = new T.Color(0x050a14);
  const _cSunDay = new T.Color(0xfff4d6);
  const _cSunWarm = new T.Color(0xff9e5e);
  const _cCloudDay = new T.Color(0xffffff);
  const _cCloudWarm = new T.Color(0xffd7c2);
  const _cCloudNight = new T.Color(0x31415a);

  let trafficPhase = 0;

  function getPeriodName(hour) {
    if (hour >= 5.5 && hour < 8.5) return 'Morning';
    if (hour >= 8.5 && hour < 17.5) return 'Day';
    if (hour >= 17.5 && hour < 20.5) return 'Evening';
    return 'Night';
  }

  function updateAtmosphere(hour, elapsed, camCenterX, camCenterZ, flying = false) {
    const dayAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(dayAngle);
    const sunX = Math.cos(dayAngle);

    if (hour >= 5 && hour < 8.5) {
      const t = (hour - 5) / 3.5;
      _skyColor.copy(_cNight).lerp(_cMorning, Math.min(1, t * 1.4));
      _zenithColor.copy(_cNightZenith).lerp(_cMorningZenith, Math.min(1, t * 1.4));
      if (t > 0.5) {
        _skyColor.lerp(_cDay, (t - 0.5) * 2);
        _zenithColor.lerp(_cDayZenith, (t - 0.5) * 2);
      }
      cloudMat.color.copy(_cCloudNight).lerp(_cCloudWarm, Math.min(1, t * 1.5));
      if (t > 0.65) cloudMat.color.lerp(_cCloudDay, (t - 0.65) * 2.8);
    } else if (hour >= 8.5 && hour < 17) {
      _skyColor.copy(_cDay);
      _zenithColor.copy(_cDayZenith);
      cloudMat.color.copy(_cCloudDay);
    } else if (hour >= 17 && hour < 20.5) {
      const t = (hour - 17) / 3.5;
      _skyColor.copy(_cDay).lerp(_cEvening, Math.min(1, t * 1.8));
      _zenithColor.copy(_cDayZenith).lerp(_cEveningZenith, Math.min(1, t * 1.8));
      if (t > 0.52) {
        _skyColor.lerp(_cNight, (t - 0.52) * 2.1);
        _zenithColor.lerp(_cNightZenith, (t - 0.52) * 2.1);
      }
      cloudMat.color.copy(_cCloudDay).lerp(_cCloudWarm, Math.min(1, t * 1.8));
      if (t > 0.55) cloudMat.color.lerp(_cCloudNight, (t - 0.55) * 2.2);
    } else {
      _skyColor.copy(_cNight);
      _zenithColor.copy(_cNightZenith);
      cloudMat.color.copy(_cCloudNight);
    }

    const daylight = T.MathUtils.clamp((sunY + 0.18) / 0.9, 0, 1);
    const nightAmt = 1 - daylight;

    skyDome.position.set(camCenterX, 0, camCenterZ);
    skyUniforms.uHorizon.value.copy(_skyColor);
    skyUniforms.uZenith.value.copy(_zenithColor);
    skyUniforms.uSunDir.value.set(sunX * 210, sunY * 165, -85).normalize();
    skyUniforms.uSunCol.value.copy(_cSunWarm).lerp(_cSunDay, T.MathUtils.clamp(sunY * 1.6, 0, 1));
    skyUniforms.uSunAmt.value = daylight;

    scene.background = _skyColor;
    _fogColor.copy(_skyColor);
    if (!scene.fog) scene.fog = new T.FogExp2(_fogColor.getHex(), 0.0036);
    scene.fog.density = flying ? 0.0016 : 0.0034;
    scene.fog.color.copy(_fogColor);

    if (tex.waterBump) {
      tex.waterBump.offset.x = (elapsed * 0.025) % 1;
      tex.waterBump.offset.y = (elapsed * 0.018) % 1;
    }
    if (tex.waterNormal) {
      tex.waterNormal.offset.x = (elapsed * 0.022) % 1;
      tex.waterNormal.offset.y = (elapsed * 0.015) % 1;
    }

    sunLight.position.set(camCenterX + sunX * 70, Math.max(8, sunY * 72), camCenterZ + 28);
    sunLight.target.position.set(camCenterX, 0, camCenterZ);
    sunLight.target.updateMatrixWorld();
    sunLight.intensity = 0.08 + daylight * 1.4;
    sunLight.color.copy(_cSunWarm).lerp(_cSunDay, T.MathUtils.clamp(sunY * 1.6, 0, 1));

    moonLight.position.set(camCenterX - sunX * 60, Math.max(15, -sunY * 65), camCenterZ - 24);
    moonLight.intensity = nightAmt * 0.42;
    hemiLight.intensity = 0.28 + daylight * 0.68;

    sunDisc.position.set(camCenterX + sunX * 210, sunY * 165, camCenterZ - 85);
    sunDisc.visible = sunY > -0.15;
    sunCorona.material.opacity = 0.35 + daylight * 0.38;
    moonDisc.position.set(camCenterX - sunX * 210, -sunY * 165, camCenterZ + 75);
    moonDisc.visible = -sunY > -0.15;

    stars.position.set(camCenterX, 0, camCenterZ);
    starMat.opacity = T.MathUtils.clamp((nightAmt - 0.2) * 1.3, 0, 0.95);
    stars.visible = starMat.opacity > 0.02;

    const lampOn = nightAmt > 0.45 ? (nightAmt - 0.45) / 0.55 : 0;
    for (const l of streetLamps) {
      l.bulbMat.emissiveIntensity = 0.1 + lampOn * 1.5;
      l.poolMat.opacity = lampOn * 0.24;
      if (l.haloMat) l.haloMat.opacity = lampOn * 0.52;
    }
    if (lampLights.length >= 2) {
      lampLights[0].position.set(camCenterX - 10, 4.6, camCenterZ);
      lampLights[1].position.set(camCenterX + 10, 4.6, camCenterZ);
      lampLights[0].intensity = lampOn * 1.35;
      lampLights[1].intensity = lampOn * 1.35;
    }
    for (const wm of winMats) wm.emissiveIntensity = 0.04 + lampOn * 0.95;

    const hazardBlink = Math.sin(elapsed * 8.0) > 0;
    for (const c of cars) {
      if (c.hitCd > 0) c.hitCd = Math.max(0, c.hitCd - 0.016);
      const distSq = (c.x - camCenterX) * (c.x - camCenterX) + (c.z - camCenterZ) * (c.z - camCenterZ);
      if (distSq > 260 * 260 && !c.occupied && !c.wrecked) continue;
      if (c.wrecked) {
        c.headlightMatL.emissiveIntensity = 0;
        c.headlightMatR.emissiveIntensity = 0;
        c.beamMat.opacity = 0;
        if (c.headGlowL) c.headGlowL.material.opacity = 0;
        if (c.headGlowR) c.headGlowR.material.opacity = 0;
        if (c.tailGlowL) c.tailGlowL.material.opacity = hazardBlink ? 0.52 : 0.06;
        if (c.tailGlowR) c.tailGlowR.material.opacity = hazardBlink ? 0.52 : 0.06;
        if (c.hazardMat) c.hazardMat.emissiveIntensity = hazardBlink ? 2.2 : 0.05;
        if (Math.random() < 0.22 && distSq < 120 * 120) {
          const sy = Math.sin(c.heading);
          const cy = Math.cos(c.heading);
          spawnParticle(c.x + sy * 1.5, c.y + 0.95, c.z + cy * 1.5, (Math.random() - 0.5) * 0.4, 1.55, (Math.random() - 0.5) * 0.4, 0x26292e, 0.85, 0.88);
        }
      } else {
        if (c.hazardMat) c.hazardMat.emissiveIntensity = 0;
        const lightsOn = c.occupied ? !!c.lightsOn : (!!c.lightsOn && lampOn > 0.25);
        const hlInt = lightsOn ? (1.1 + lampOn * 1.1) : 0;
        const haloOp = lightsOn ? (0.28 + lampOn * 0.42) : 0;
        if (c.headlightMatL) c.headlightMatL.emissiveIntensity = c.brokenHL ? 0 : hlInt;
        if (c.headlightMatR) c.headlightMatR.emissiveIntensity = c.brokenHR ? 0 : hlInt;
        if (c.headGlowL) c.headGlowL.material.opacity = c.brokenHL ? 0 : haloOp;
        if (c.headGlowR) c.headGlowR.material.opacity = c.brokenHR ? 0 : haloOp;
        const tailOp = lightsOn ? (0.45 + lampOn * 0.3) : 0;
        if (c.tailGlowL) c.tailGlowL.material.opacity = tailOp;
        if (c.tailGlowR) c.tailGlowR.material.opacity = tailOp;
        c.beamMat.opacity = (!lightsOn || (c.brokenHL && c.brokenHR)) ? 0 : (0.1 + lampOn * 0.18);
      }
    }
    for (const tc of trafficCars) {
      const tcOn = lampOn > 0.25;
      const tcHl = tcOn ? (0.85 + lampOn * 1.0) : 0;
      if (tc.headlightMatL) tc.headlightMatL.emissiveIntensity = tcHl;
      if (tc.headlightMatR) tc.headlightMatR.emissiveIntensity = tcHl;
      if (tc.headGlowL) tc.headGlowL.material.opacity = tcOn ? (lampOn * 0.45) : 0;
      if (tc.headGlowR) tc.headGlowR.material.opacity = tcOn ? (lampOn * 0.45) : 0;
      if (tc.tailGlowL) tc.tailGlowL.material.opacity = tcOn ? (0.25 + lampOn * 0.28) : 0;
      if (tc.tailGlowR) tc.tailGlowR.material.opacity = tcOn ? (0.25 + lampOn * 0.28) : 0;
      tc.beamMat.opacity = tcOn ? (lampOn * 0.14) : 0;
    }

    fuelStations.forEach((fs, idx) => {
      fs.robot.head.rotation.y = Math.sin(elapsed * 1.5 + idx) * 0.35;
      fs.robot.ar.rotation.x = -0.3 + Math.sin(elapsed * 2.4 + idx) * 0.15;
    });
    repairGarages.forEach((rg, idx) => {
      rg.robot.head.rotation.y = Math.cos(elapsed * 1.8 + idx) * 0.4;
      rg.robot.ar.rotation.x = -0.6 + Math.sin(elapsed * 5.0 + idx) * 0.25;
    });

    for (const tr of trees) tr.crown.rotation.z = Math.sin(elapsed * 1.3 + tr.phase) * 0.03;
    for (const fd of fountainDrops) {
      const p = ((elapsed * 1.4 + fd.phase) % 1);
      const r = p * 2.2;
      fd.mesh.position.set(18 + Math.cos(fd.ang) * r, Math.max(0.65, 2.95 + p * 2.2 - p * p * 4.4), 18 + Math.sin(fd.ang) * r);
    }

    for (const cl of clouds) {
      cl.group.position.x += cl.speed * 0.016;
      if (cl.group.position.x > 820) cl.group.position.x = -820;
    }

    const blink = Math.sin(elapsed * 7.5) > 0.35;
    scenicPlanes.forEach((p, idx) => {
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
    });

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

  const _activeVehicles = [];

  let playerFocusRef = { x: 0, z: 0 };
  function updateTrafficAndPedestrians(dt, elapsed, playerCar, raceActive, focusX = 0, focusZ = 0) {
    playerFocusRef.x = focusX;
    playerFocusRef.z = focusZ;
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

    for (const tc of trafficCars) {
      if (tc.hitCd > 0) tc.hitCd = Math.max(0, tc.hitCd - dt);
      if (tc.stunTimer > 0) {
        tc.stunTimer = Math.max(0, tc.stunTimer - dt);
        tc.x = T.MathUtils.clamp(tc.x + tc.vx * dt, -95, 95);
        tc.z = T.MathUtils.clamp(tc.z + tc.vz * dt, -95, 95);
        tc.vx *= Math.pow(0.18, dt);
        tc.vz *= Math.pow(0.18, dt);
        tc.taillightMat.emissiveIntensity = 1.6;
        tc.group.position.set(tc.x, 0, tc.z);
        tc.group.rotation.y = tc.heading;
        continue;
      }
      if (tc.stopTimer > 0) {
        tc.stopTimer -= dt;
        tc.curSpeed = T.MathUtils.lerp(tc.curSpeed, 0, Math.min(1, dt * 5));
        tc.vx = 0; tc.vz = 0;
        tc.taillightMat.emissiveIntensity = 1.6;
        continue;
      }

      const target = tc.wps[tc.targetIdx];
      const dx = target.x - tc.x;
      const dz = target.z - tc.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.8) {
        tc.targetIdx = (tc.targetIdx + 1) % tc.wps.length;
        if (tc.isBus) tc.stopTimer = 2.6;
      }

      const desiredHeading = Math.atan2(dx, dz);
      let diff = desiredHeading - tc.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      tc.heading += diff * Math.min(1, dt * 4.5);

      let shouldStop = false;
      const fwdX = Math.sin(tc.heading);
      const fwdZ = Math.cos(tc.heading);

      if (playerCar) {
        const pdx = playerCar.x - tc.x;
        const pdz = playerCar.z - tc.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist < 8.5 && (pdx * fwdX + pdz * fwdZ) > 1.5) shouldStop = true;
      }
      if (Math.abs(tc.x) < 12 && Math.abs(tc.z) < 12) {
        const movingNS = Math.abs(fwdZ) > Math.abs(fwdX);
        if (movingNS && !nsGreen && Math.abs(tc.z) > 5.5 && Math.abs(tc.z) < 11.5 && (tc.z * fwdZ < 0)) shouldStop = true;
        if (!movingNS && !ewGreen && Math.abs(tc.x) > 5.5 && Math.abs(tc.x) < 11.5 && (tc.x * fwdX < 0)) shouldStop = true;
      }

      const targetSpd = shouldStop ? 0 : tc.maxSpeed;
      tc.curSpeed = T.MathUtils.lerp(tc.curSpeed, targetSpd, Math.min(1, dt * 4));
      tc.taillightMat.emissiveIntensity = shouldStop ? 1.5 : 0.4;
      tc.vx = fwdX * tc.curSpeed;
      tc.vz = fwdZ * tc.curSpeed;
      tc.x += tc.vx * dt;
      tc.z += tc.vz * dt;
      tc.group.position.set(tc.x, 0, tc.z);
      tc.group.rotation.y = tc.heading;
      for (const w of tc.wheels) w.rotation.x += tc.curSpeed * dt * 2.1;
    }

    for (const rv of raceRivals) {
      const spd = raceActive ? rv.baseSpeed * (0.94 + Math.sin(elapsed * 0.9 + rv.lane) * 0.1) : 0.025;
      const prevT = rv.t;
      rv.t = (rv.t + spd * dt) % 1;
      if (raceActive && rv.t < prevT) rv.lap += 1;
      const p = raceCurve.getPointAt(rv.t);
      const tn = raceCurve.getTangentAt(rv.t);
      rv.group.position.set(p.x - tn.z * rv.lane, 0, p.z + tn.x * rv.lane);
      rv.group.rotation.y = Math.atan2(tn.x, tn.z);
      for (const w of rv.wheels) w.rotation.x += spd * 520 * dt;
    }

    for (const kr of kartRivals) {
      const spd = raceActive ? kr.speed : 0.065;
      const prevT = kr.t;
      kr.t = (kr.t + spd * dt) % 1;
      if (raceActive && kr.t < prevT) kr.lap += 1;
      const p = kartCurve.getPointAt(kr.t);
      const tn = kartCurve.getTangentAt(kr.t);
      kr.group.position.set(p.x, 0.09, p.z);
      kr.group.rotation.y = Math.atan2(tn.x, tn.z);
      for (const w of kr.wheels) w.rotation.x += spd * 220 * dt;
    }

    _activeVehicles.length = 0;
    for (const c of cars) {
      _activeVehicles.push({
        x: c.x, z: c.z, heading: c.heading || 0,
        vx: Math.sin(c.heading) * c.speed, vz: Math.cos(c.heading) * c.speed,
        speed: Math.abs(c.speed),
        hw: c.variant === 'bus' ? 1.5 : 1.28,
        hl: c.variant === 'bus' ? 4.4 : 2.55,
      });
    }
    for (const tc of trafficCars) {
      _activeVehicles.push({
        x: tc.x, z: tc.z, heading: tc.heading || 0,
        vx: Math.sin(tc.heading) * tc.curSpeed, vz: Math.cos(tc.heading) * tc.curSpeed,
        speed: tc.curSpeed,
        hw: tc.isBus ? 1.5 : 1.28,
        hl: tc.isBus ? 4.4 : 2.55,
      });
    }
    for (const pc of policePatrols) {
      _activeVehicles.push({
        x: pc.x, z: pc.z, heading: pc.heading || 0,
        vx: Math.sin(pc.heading) * pc.speed, vz: Math.cos(pc.heading) * pc.speed,
        speed: Math.abs(pc.speed),
        hw: 1.32, hl: 2.6,
      });
    }
    for (const pb of policeBikes) {
      _activeVehicles.push({
        x: pb.x, z: pb.z, heading: pb.heading || 0,
        vx: Math.sin(pb.heading) * pb.speed, vz: Math.cos(pb.heading) * pb.speed,
        speed: Math.abs(pb.speed),
        hw: 0.72, hl: 1.35,
      });
    }
    if (policeTank && (policeTank.active || policeTank.returning)) {
      _activeVehicles.push({
        x: policeTank.x, z: policeTank.z, heading: policeTank.heading || 0,
        vx: Math.sin(policeTank.heading) * policeTank.speed, vz: Math.cos(policeTank.heading) * policeTank.speed,
        speed: Math.abs(policeTank.speed),
        hw: 2.0, hl: 3.2,
      });
    }
    if (noltTaxi && noltTaxi.active) {
      _activeVehicles.push({
        x: noltTaxi.x, z: noltTaxi.z, heading: noltTaxi.heading || 0,
        vx: Math.sin(noltTaxi.heading) * (noltTaxi.speed || 0), vz: Math.cos(noltTaxi.heading) * (noltTaxi.speed || 0),
        speed: Math.abs(noltTaxi.speed || 0),
        hw: 1.28, hl: 2.55,
      });
    }

    // Update AI Cyclists smoothly along Capital bike lanes!
    for (const cy of aiCyclists) {
      const wp = cy.wps[cy.targetIdx];
      const dx = wp.x - cy.x;
      const dz = wp.z - cy.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) cy.targetIdx = (cy.targetIdx + 1) % cy.wps.length;
      const desH = Math.atan2(dx, dz);
      let diff = desH - cy.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cy.heading += diff * Math.min(1, dt * 6);
      cy.x += Math.sin(cy.heading) * cy.speed * dt;
      cy.z += Math.cos(cy.heading) * cy.speed * dt;
      cy.group.position.set(cy.x, 0, cy.z);
      cy.group.rotation.y = cy.heading;
      if (cy.wheels) for (const w of cy.wheels) w.rotation.x += cy.speed * dt * 2.8;
      if (cy.rider) {
        const ped = Math.sin(elapsed * 8.5 + cy.phase) * 0.45;
        cy.rider.ll.rotation.x = -0.65 + ped;
        cy.rider.lr.rotation.x = -0.65 - ped;
      }
    }

    // Update Bus Stop Commuters (board & disembark when a City Transit Bus pauses!)
    for (const cm of busCommuters) {
      let busNear = null;
      for (const tc of trafficCars) {
        if (!tc.isBus) continue;
        if (Math.hypot(tc.x - cm.stopX, tc.z - cm.stopZ) < 12 && tc.curSpeed < 3.5) {
          busNear = tc;
          break;
        }
      }
      if (busNear && !cm.boarded) {
        const dx = busNear.x - cm.char.group.position.x;
        const dz = busNear.z - cm.char.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.8) {
          cm.char.group.position.x += (dx / d) * 2.1 * dt;
          cm.char.group.position.z += (dz / d) * 2.1 * dt;
          cm.char.group.rotation.y = Math.atan2(dx, dz);
          const sw = Math.sin(elapsed * 9) * 0.42;
          cm.char.ll.rotation.x = sw;
          cm.char.lr.rotation.x = -sw;
        } else {
          cm.boarded = true;
          cm.boardTimer = 7.0;
          cm.char.group.visible = false;
        }
      } else if (cm.boarded) {
        cm.boardTimer -= dt;
        if (cm.boardTimer <= 0 && !busNear) {
          cm.boarded = false;
          cm.char.group.visible = true;
          cm.char.group.position.set(cm.waitX, 0, cm.waitZ);
          cm.char.group.rotation.y = cm.rotY;
          cm.char.ll.rotation.x = 0;
          cm.char.lr.rotation.x = 0;
        }
      } else {
        cm.char.ll.rotation.x = 0;
        cm.char.lr.rotation.x = 0;
      }
    }

    const nearCols = zCap.colliders;
    for (const n of npcs) {
      if (n.hitCd > 0) n.hitCd = Math.max(0, n.hitCd - dt);
      if (n.dead) {
        n.group.rotation.x = -Math.PI / 2;
        n.group.position.y = 0.24;
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.dead = false;
          n.hp = 100;
          n.x = n.homeX;
          n.z = n.homeZ;
          n.group.rotation.set(0, n.heading, 0);
          n.group.position.set(n.x, 0, n.z);
        }
        continue;
      }
      if (n.knockTimer > 0) {
        n.knockTimer -= dt;
        n.x += (n.vx || 0) * dt;
        n.z += (n.vz || 0) * dt;
        n.vx = (n.vx || 0) * Math.exp(-3.3 * dt);
        n.vz = (n.vz || 0) * Math.exp(-3.3 * dt);
        n.vy = (n.vy || 0) - 18 * dt;
        n.y = Math.max(0, (n.y || 0) + n.vy * dt);
        if (n.y <= 0.01 && n.vy < -1.5) n.vy = -n.vy * 0.28;
        const kMax = n.knockMax || 1.5;
        const kRem = Math.max(0, n.knockTimer);
        const fallAmt = kRem > kMax * 0.28 ? Math.min(1, (kMax - kRem) * 4.5 + 0.35) : (kRem / (kMax * 0.28));
        n.group.position.set(n.x, n.y + fallAmt * 0.24, n.z);
        n.group.rotation.set(-Math.PI / 2 * fallAmt, n.knockHeading || n.heading, (n.knockSpin || 0.3) * fallAmt);
        if (n.knockTimer <= 0) { n.group.rotation.set(0, n.heading, 0); n.y = 0; n.vy = 0; }
        continue;
      }
      if (n.companionActive) {
        // Handled smoothly in main companion follow loop inside game.js!
        continue;
      }

      let dodgeX = 0;
      let dodgeZ = 0;
      let panic = false;
      for (const v of _activeVehicles) {
        const rx = n.x - v.x;
        const rz = n.z - v.z;
        const dist = Math.hypot(rx, rz);
        if (v.speed > 1.2 && dist < 11.5 && dist > 2.2) {
          const dirX = v.vx / v.speed;
          const dirZ = v.vz / v.speed;
          const along = rx * dirX + rz * dirZ;
          const side = rx * (-dirZ) + rz * dirX;
          if (along > 0.5 && along < 10.5 && Math.abs(side) < 3.4) {
            panic = true;
            const pushSign = side >= 0 ? 1 : -1;
            dodgeX += (-dirZ * pushSign * 1.15) + (rx / dist) * 0.3;
            dodgeZ += (dirX * pushSign * 1.15) + (rz / dist) * 0.3;
          }
        }
      }

      n.dodging = panic;
      const moveSpeed = panic ? 5.6 : 1.75;
      let isPausing = false;
      if (panic) {
        n.pauseTimer = 0;
        const dl = Math.hypot(dodgeX, dodgeZ) || 1;
        n.vx = (dodgeX / dl) * moveSpeed;
        n.vz = (dodgeZ / dl) * moveSpeed;
        n.heading = Math.atan2(n.vx, n.vz);
      } else if (n.pauseTimer > 0) {
        // Natural human pause: stand calmly looking around / checking surroundings instead of robot-spinning!
        isPausing = true;
        n.pauseTimer -= dt;
        n.vx = 0;
        n.vz = 0;
        n.heading += Math.sin(elapsed * 0.8 + n.homeX) * 0.15 * dt;
      } else {
        const wp = capWaypoints[n.targetWpIdx % capWaypoints.length];
        const wdx = wp.x - n.x;
        const wdz = wp.z - n.z;
        const wDist = Math.hypot(wdx, wdz);
        if (wDist < 2.2) {
          n.targetWpIdx = (n.targetWpIdx + 1 + Math.floor(Math.random() * 2)) % capWaypoints.length;
          n.pauseTimer = 1.6 + Math.random() * 3.0;
        }
        const goalAng = Math.atan2(wdx, wdz);
        let diff = goalAng - n.walkAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.walkAngle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
        n.vx = Math.sin(n.walkAngle) * moveSpeed;
        n.vz = Math.cos(n.walkAngle) * moveSpeed;
        n.heading = n.walkAngle;
      }

      const nextX = T.MathUtils.clamp(n.x + n.vx * dt, -76, 76);
      const nextZ = T.MathUtils.clamp(n.z + n.vz * dt, -76, 76);
      // Strictly keep pedestrians ONLY on sidewalks and parks (NEVER on asphalt lanes!)
      const onAsphalt =
        (Math.abs(nextX) < 4.9 || Math.abs(Math.abs(nextX) - 36) < 4.8 || Math.abs(Math.abs(nextX) - 72) < 4.8) ||
        (Math.abs(nextZ) < 4.9 || Math.abs(Math.abs(nextZ) - 36) < 4.8 || Math.abs(Math.abs(nextZ) - 72) < 4.8);
      const inPark = (nextX > 6.5 && nextX < 29.5 && nextZ > 6.5 && nextZ < 29.5);
      let blocked = onAsphalt && !inPark;
      if (!blocked) {
        for (const b of nearCols) {
          if (nextX > b.minX - 0.4 && nextX < b.maxX + 0.4 && nextZ > b.minZ - 0.4 && nextZ < b.maxZ + 0.4) {
            blocked = true;
            break;
          }
        }
      }
      // Solid oriented vehicle-vs-pedestrian collision separation — pedestrians NEVER pass through cars!
      let finalX = nextX;
      let finalZ = nextZ;
      for (const v of _activeVehicles) {
        const dx = finalX - v.x;
        const dz = finalZ - v.z;
        if (Math.abs(dx) > v.hl + 1.4 || Math.abs(dz) > v.hl + 1.4) continue;
        const cosH = Math.cos(v.heading || 0);
        const sinH = Math.sin(v.heading || 0);
        // Project into vehicle local frame (localX = side, localZ = forward)
        const lx = dx * cosH - dz * sinH;
        const lz = dx * sinH + dz * cosH;
        const padX = (v.hw || 1.28) + 0.42;
        const padZ = (v.hl || 2.55) + 0.42;
        if (Math.abs(lx) < padX && Math.abs(lz) < padZ) {
          const pushX = padX - Math.abs(lx);
          const pushZ = padZ - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          if (pushX < pushZ) nlx = lx >= 0 ? padX : -padX;
          else nlz = lz >= 0 ? padZ : -padZ;
          finalX = v.x + nlx * cosH + nlz * sinH;
          finalZ = v.z - nlx * sinH + nlz * cosH;
          blocked = true;
        }
      }
      if (!blocked) { n.x = finalX; n.z = finalZ; }
      else {
        n.x = finalX !== nextX ? finalX : n.x;
        n.z = finalZ !== nextZ ? finalZ : n.z;
        n.walkAngle += Math.PI * 0.55;
        // Gently nudge back toward safe home sidewalk if spawned near curb
        if (onAsphalt && !inPark) {
          n.x = T.MathUtils.lerp(n.x, n.homeX, 0.08);
          n.z = T.MathUtils.lerp(n.z, n.homeZ, 0.08);
        }
      }

      n.group.position.set(n.x, panic ? Math.abs(Math.sin(elapsed * 14)) * 0.08 : 0, n.z);
      n.group.rotation.set(0, n.heading, 0);
      if (isPausing) {
        n.ll.rotation.x = T.MathUtils.damp(n.ll.rotation.x, 0, 8, dt);
        n.lr.rotation.x = T.MathUtils.damp(n.lr.rotation.x, 0, 8, dt);
        n.al.rotation.x = T.MathUtils.damp(n.al.rotation.x, -0.18 + Math.sin(elapsed * 1.5 + n.homeX) * 0.05, 6, dt);
        n.ar.rotation.x = T.MathUtils.damp(n.ar.rotation.x, -0.35 + Math.cos(elapsed * 1.2 + n.homeZ) * 0.08, 6, dt);
      } else {
        const strideSpeed = panic ? 14 : 7.4;
        const amp = panic ? 0.62 : 0.38;
        const sw = Math.sin(elapsed * strideSpeed + n.homeX) * amp;
        n.ll.rotation.x = sw;
        n.lr.rotation.x = -sw;
        if (panic) {
          n.al.rotation.x = -1.6 + sw * 0.25;
          n.ar.rotation.x = -1.6 - sw * 0.25;
        } else {
          n.al.rotation.x = -sw * 0.58;
          n.ar.rotation.x = sw * 0.58;
        }
      }
    }

    // Solid Pedestrian-vs-Pedestrian separation so people never clip through each other!
    for (let i = 0; i < npcs.length; i++) {
      const a = npcs[i];
      if (a.dead || a.knockTimer > 0) continue;
      for (let j = i + 1; j < npcs.length; j++) {
        const b = npcs[j];
        if (b.dead || b.knockTimer > 0) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 0.78) {
          const push = (0.78 - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push; a.z -= nz * push;
          b.x += nx * push; b.z += nz * push;
        }
      }
    }

    // Animate Neighboring City Residents along their purposeful city-block routes (distance-culled for high FPS!)
    const focusRefX = playerCar ? playerCar.x : (playerFocusRef ? playerFocusRef.x : 0);
    const focusRefZ = playerCar ? playerCar.z : (playerFocusRef ? playerFocusRef.z : 0);
    for (const cp of cityPeds) {
      if (cp.hitCd > 0) cp.hitCd = Math.max(0, cp.hitCd - dt);
      const dxC = cp.x - focusRefX;
      const dzC = cp.z - focusRefZ;
      if (dxC * dxC + dzC * dzC > 220 * 220) continue;
      if (cp.dead) {
        cp.group.rotation.x = -Math.PI / 2;
        cp.group.position.y = cp.y + 0.24;
        cp.respawnTimer -= dt;
        if (cp.respawnTimer <= 0) {
          cp.dead = false; cp.hp = 100; cp.x = cp.homeX; cp.z = cp.homeZ;
          cp.group.rotation.set(0, cp.heading, 0);
          cp.group.position.set(cp.x, cp.y, cp.z);
        }
        continue;
      }
      if (cp.knockTimer > 0) {
        cp.knockTimer -= dt;
        cp.x += (cp.vx || 0) * dt;
        cp.z += (cp.vz || 0) * dt;
        cp.vx = (cp.vx || 0) * Math.exp(-3.3 * dt);
        cp.vz = (cp.vz || 0) * Math.exp(-3.3 * dt);
        const baseY = cp.y || 0;
        cp.vy = (cp.vy || 0) - 18 * dt;
        cp._airY = Math.max(baseY, (cp._airY ?? baseY) + cp.vy * dt);
        if (cp._airY <= baseY + 0.01 && cp.vy < -1.5) cp.vy = -cp.vy * 0.28;
        const kMax = cp.knockMax || 1.5;
        const kRem = Math.max(0, cp.knockTimer);
        const fallAmt = kRem > kMax * 0.28 ? Math.min(1, (kMax - kRem) * 4.5 + 0.35) : (kRem / (kMax * 0.28));
        cp.group.position.set(cp.x, cp._airY + fallAmt * 0.24, cp.z);
        cp.group.rotation.set(-Math.PI / 2 * fallAmt, cp.knockHeading || cp.heading, (cp.knockSpin || 0.3) * fallAmt);
        if (cp.knockTimer <= 0) { cp.group.rotation.set(0, cp.heading, 0); cp._airY = baseY; cp.vy = 0; }
        continue;
      }
      if (cp.pauseTimer > 0) {
        cp.pauseTimer -= dt;
        cp.ll.rotation.x = 0; cp.lr.rotation.x = 0;
        cp.al.rotation.x = -0.15; cp.ar.rotation.x = -0.25;
        continue;
      }
      const wp = cp.wps[cp.wpIdx % cp.wps.length];
      const dx = wp.x - cp.x;
      const dz = wp.z - cp.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.6) {
        cp.wpIdx = (cp.wpIdx + 1) % cp.wps.length;
        cp.pauseTimer = 1.4 + Math.random() * 2.2;
      } else {
        const sp = 1.65;
        cp.x += (dx / dist) * sp * dt;
        cp.z += (dz / dist) * sp * dt;
        cp.heading = Math.atan2(dx, dz);
      }
      cp.group.position.set(cp.x, cp.y, cp.z);
      cp.group.rotation.set(0, cp.heading, 0);
      const sw = Math.sin(elapsed * 7.0 + cp.homeX) * 0.35;
      cp.ll.rotation.x = sw; cp.lr.rotation.x = -sw;
      cp.al.rotation.x = -sw * 0.55; cp.ar.rotation.x = sw * 0.55;
    }

    for (const p of particles) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = ratio * 0.68;
      p.mesh.scale.setScalar(p.scale * (1 + (1 - ratio) * 0.9));
    }

    for (const s of skids) {
      if (!s.mesh.visible) continue;
      s.life -= dt;
      if (s.life <= 0) { s.mesh.visible = false; continue; }
      s.mesh.material.opacity = (s.life / s.maxLife) * 0.65;
    }
  }

  return {
    cities: CITY_DEFS,
    extraIslands,
    outsidePlaces,
    interiors,
    animatedDoors,
    elevatorSystem,
    elevators,
    novaTower,
    burjTower,
    cityPeds,
    borderGates,
    busStopSpots,
    resourceNodes,
    fishingSpots,
    buildPlots,
    tents,
    zIslands,
    driveThru,
    fuelStations,
    repairGarages,
    stadium,
    raceCurve,
    raceStartPos,
    startHeading,
    raceRivals,
    kartCurve,
    kartRivals,
    cars,
    bicycles,
    aiCyclists,
    busCommuters,
    ships,
    flyablePlanes,
    flyableHelis,
    policePatrols,
    policeBikes,
    policeOfficers,
    dismountedCops,
    policeHeli,
    policeHelis,
    airHelis,
    policeTank,
    policeTanks,
    roadblocks,
    spilledLogs,
    logisticsTrucks,
    wildlife,
    zoo,
    mafiaDealers,
    policeStation,
    cityPoliceStations,
    parkZones,
    rooftopPads,
    prisonComplex,
    noltTaxi,
    trafficCars,
    npcs,
    collectibles,
    taxiStops,
    taxiPickupBeacon,
    taxiDropoffBeacon,
    taxiPassengerNpc,
    sunLight,
    roadOffsets,
    isWaterAt,
    getTerrainHeight,
    getRoofHeightAt,
    getDistrictName,
    getCityAt,
    nearestRoadPoint,
    findRoadRoute,
    getCollidersNear,
    updateCulling,
    updateFootballMatch,
    resetFootballPositions,
    spawnParticle,
    spawnSkidMark,
    getPeriodName,
    updateAtmosphere,
    updateTrafficAndPedestrians,
  };
}
