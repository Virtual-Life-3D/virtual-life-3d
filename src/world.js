// Massive 480x480m Open World: Named Cities/Districts, Distance Culling, Driveable Mountains, Nürburgring Track, 5v5 Stadium, Robots, Gas & Repair
export function createWorld(T, scene, tex, models, isSoftwareGl) {
  const {
    stdMat,
    addBox,
    addCyl,
    createCharacter,
    createRobot,
    createCar,
    createAirplane,
    createBuilding,
    createDriveThruBuilding,
    createFuelStation,
    createRepairGarage,
    createFootballStadium,
    createInteriorZone,
  } = models;

  // === SPATIAL ZONE CULLING GROUPS ===
  const cullZones = [];
  function makeZone(name, cx, cz, radius) {
    const group = new T.Group();
    scene.add(group);
    cullZones.push({ name, cx, cz, radius, group });
    return group;
  }

  const zDowntown = makeZone('Novaterra Downtown', 0, 0, 82);
  const zHarbor = makeZone('Emerald Harbor', 132, 0, 92);
  const zStadium = makeZone('Apex Sports Park', 55, 114, 62);
  const zTrack = makeZone('Nurburg Apex Ring', -142, 18, 86);
  const zMountains = makeZone('Timberpeak Alps', -28, -158, 130);
  const zSouth = makeZone('Sunset Boulevard', -20, 108, 65);

  function updateCulling(px, pz, renderDist = 165) {
    for (const z of cullZones) {
      const d = Math.hypot(px - z.cx, pz - z.cz);
      z.group.visible = d <= z.radius + renderDist;
    }
  }

  // === CONTINUOUS MOUNTAIN TERRAIN HEIGHTFIELD ===
  function smoothstep(edge0, edge1, x) {
    const t = T.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mountainRoadX(z) {
    return 26 * Math.sin((z + 76) * 0.036);
  }

  function getTerrainHeight(x, z) {
    if (z >= -78 || x > 84) return 0;
    const rise = smoothstep(-78, -165, z);
    const roadX = mountainRoadX(z);
    const roadClimb = smoothstep(-78, -176, z) * 17.5;

    // Scenic Summit Overlook plateau at (-14, -180)
    const distPlateau = Math.hypot(x - mountainRoadX(-176), z + 176);
    if (distPlateau < 15) return 17.5;

    // Natural multi-peak Alpine ridges
    const rawRidge =
      11.5 +
      Math.sin(x * 0.034) * 6.5 +
      Math.cos((z + 135) * 0.038) * 5.2 +
      Math.sin((x + z) * 0.025) * 4.5;
    const natHeight = Math.max(0, rawRidge * rise * 1.32);

    // Smoothly grade Mountain Switchback Highway into terrain
    const distToRoad = Math.abs(x - roadX);
    if (z > -182) {
      if (distToRoad < 6.0) return roadClimb;
      if (distToRoad < 16.0) {
        const blend = smoothstep(6.0, 16.0, distToRoad);
        return T.MathUtils.lerp(roadClimb, natHeight, blend);
      }
    }
    return natHeight;
  }

  function getDistrictName(x, z) {
    if (x > 72 && z > -78) return 'Emerald Harbor';
    if (z > 76 && x > 14 && x < 98) return 'Apex Sports Park';
    if (x < -76 && z > -72 && z < 118) return 'Nurburg Apex Ring';
    if (z < -78) return 'Timberpeak Alps';
    if (z > 74) return 'Sunset Boulevard';
    return 'Novaterra Downtown';
  }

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
    sunLight.shadow.camera.far = 175;
    const d = 66;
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

  const sunDisc = new T.Mesh(
    new T.SphereGeometry(5.5, 16, 16),
    new T.MeshBasicMaterial({ color: 0xfff1a8, fog: false })
  );
  scene.add(sunDisc);

  const moonDisc = new T.Mesh(
    new T.SphereGeometry(3.8, 16, 16),
    new T.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
  );
  scene.add(moonDisc);

  const starCount = 420;
  const starGeo = new T.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const rad = 185;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * rad;
    starPos[i * 3 + 1] = Math.sin(phi) * rad + 20;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * rad;
  }
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({ color: 0xf8fafc, size: 1.5, transparent: true, opacity: 0, fog: false });
  const stars = new T.Points(starGeo, starMat);
  scene.add(stars);

  // === GLOBAL GROUND & OCEAN ===
  const groundMat = stdMat(0x88bc6e, 0.94, 0.01, tex.grass);
  const ground = new T.Mesh(new T.PlaneGeometry(540, 540), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  scene.add(ground);

  const oceanMat = new T.MeshStandardMaterial({ color: 0x2b8cb0, roughness: 0.14, metalness: 0.48 });
  const ocean = new T.Mesh(new T.PlaneGeometry(170, 540), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(164, 0.02, 0);
  ocean.receiveShadow = true;
  scene.add(ocean);

  // Sandy Shoreline
  addBox(zHarbor, 7, 0.08, 420, stdMat(0xe7d2a2, 0.92, 0.02), 77, 0.0, 0, false);

  // === DRIVEABLE TIMBERPEAK ALPS MOUNTAINS (North Sector) ===
  const mtGeo = new T.PlaneGeometry(310, 170, 74, 42);
  mtGeo.rotateX(-Math.PI / 2);
  const posAttr = mtGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const _cGrass = new T.Color(0x5f9452);
  const _cRock = new T.Color(0x6b7280);
  const _cSnow = new T.Color(0xf1f5f9);
  const _tmpCol = new T.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i) - 65; // spans x = -220 .. +90
    const wz = posAttr.getZ(i) - 160; // spans z = -245 .. -75
    const h = getTerrainHeight(wx, wz);
    posAttr.setXYZ(i, wx, h, wz);

    if (h > 17.8) {
      _tmpCol.copy(_cRock).lerp(_cSnow, smoothstep(17.8, 22.0, h));
    } else if (h > 8.5) {
      _tmpCol.copy(_cGrass).lerp(_cRock, smoothstep(8.5, 16.5, h));
    } else {
      _tmpCol.copy(_cGrass);
    }
    colArr[i * 3] = _tmpCol.r;
    colArr[i * 3 + 1] = _tmpCol.g;
    colArr[i * 3 + 2] = _tmpCol.b;
  }
  mtGeo.setAttribute('color', new T.BufferAttribute(colArr, 3));
  mtGeo.computeVertexNormals();
  const mtMesh = new T.Mesh(
    mtGeo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.03 })
  );
  mtMesh.receiveShadow = true;
  zMountains.add(mtMesh);

  // Paved Winding Mountain Highway Ribbon climbing from z=-76 to Summit (-14, -176)
  const mtRoadMat = stdMat(0x3a414a, 0.85, 0.04, tex.asphalt);
  const mtStripeMat = stdMat(0xfbbf24, 0.65, 0.05);
  const mtPosts = stdMat(0xe2e8f0, 0.6, 0.2);
  let prevRx = mountainRoadX(-74);
  let prevRz = -74;
  let prevRy = getTerrainHeight(prevRx, prevRz);
  for (let z = -78; z >= -176; z -= 4) {
    const rx = mountainRoadX(z);
    const ry = getTerrainHeight(rx, z);
    const dx = rx - prevRx;
    const dz = z - prevRz;
    const dy = ry - prevRy;
    const segLen = Math.hypot(dx, dz) + 0.5;
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(dy, Math.hypot(dx, dz));

    const seg = new T.Mesh(new T.BoxGeometry(9.2, 0.14, segLen), mtRoadMat);
    seg.position.set((rx + prevRx) / 2, (ry + prevRy) / 2 + 0.06, (z + prevRz) / 2);
    seg.rotation.order = 'YXZ';
    seg.rotation.y = yaw;
    seg.rotation.x = pitch;
    seg.receiveShadow = true;
    zMountains.add(seg);

    if (Math.abs(z) % 8 === 0) {
      const stripe = new T.Mesh(new T.BoxGeometry(0.22, 0.16, 2.0), mtStripeMat);
      stripe.position.copy(seg.position);
      stripe.position.y += 0.02;
      stripe.rotation.copy(seg.rotation);
      zMountains.add(stripe);
      // Guardrail posts on outer sides
      addCyl(zMountains, 0.12, 0.12, 0.9, 6, mtPosts, rx - 5.1, ry + 0.45, z, false);
      addCyl(zMountains, 0.12, 0.12, 0.9, 6, mtPosts, rx + 5.1, ry + 0.45, z, false);
    }
    prevRx = rx;
    prevRz = z;
    prevRy = ry;
  }

  // Summit Overlook Deck & Alpine Cabin at (-6.9, 17.5, -176)
  const sumX = mountainRoadX(-176);
  const sumY = 17.5;
  addCyl(zMountains, 14, 14.5, 0.3, 24, stdMat(0x94a3b8, 0.85, 0.05, tex.cobble), sumX, sumY + 0.05, -176, false);
  const cabin = createBuilding({
    x: sumX,
    z: -185,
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
  cabin.group.position.y = sumY;
  zMountains.add(cabin.group);

  // Far West & South-West Scenic Border Ridges
  const hillMat1 = stdMat(0x527f4b, 0.92, 0.02);
  for (let i = -200; i <= 200; i += 32) {
    const h = 14 + (Math.abs(i * 19) % 14);
    addBox(zTrack, 24, h, 34, hillMat1, -234, h / 2 - 0.5, i, false);
    addBox(zSouth, 34, h * 0.8, 24, hillMat1, i, (h * 0.8) / 2 - 0.5, 224, false);
  }

  // === EXPANDED ROAD GRID & INTER-DISTRICT HIGHWAYS ===
  const roadMat = stdMat(0x4a525a, 0.85, 0.04, tex.asphalt);
  const sidewalkMat = stdMat(0xb6bcc2, 0.88, 0.04, tex.cobble);
  const stripeMat = stdMat(0xfbbf24, 0.65, 0.05);
  const whiteLineMat = stdMat(0xf1f5f9, 0.7, 0.05);

  const roadOffsets = [-72, -36, 0, 36, 72];
  const roadLen = 190;
  const roadW = 9.0;

  for (const x of roadOffsets) {
    addBox(zDowntown, roadW + 3.2, 0.07, roadLen + 3.2, sidewalkMat, x, 0.015, 0, false);
    addBox(zDowntown, roadW, 0.04, roadLen, roadMat, x, 0.05, 0, false);
    for (let z = -88; z <= 88; z += 6.0) {
      if (roadOffsets.some((r) => Math.abs(z - r) < 5.5)) continue;
      addBox(zDowntown, 0.18, 0.02, 2.5, stripeMat, x, 0.075, z, false);
    }
  }
  for (const z of roadOffsets) {
    addBox(zDowntown, roadLen + 3.2, 0.07, roadW + 3.2, sidewalkMat, 0, 0.015, z, false);
    addBox(zDowntown, roadLen, 0.04, roadW, roadMat, 0, 0.052, z, false);
    for (let x = -88; x <= 88; x += 6.0) {
      if (roadOffsets.some((r) => Math.abs(x - r) < 5.5)) continue;
      addBox(zDowntown, 2.5, 0.02, 0.18, stripeMat, x, 0.077, z, false);
    }
  }

  // Stadium Avenue extension (South to Apex Arena at z=112)
  addBox(zStadium, 11.5, 0.06, 62, sidewalkMat, 24, 0.02, 108, false);
  addBox(zStadium, 9.0, 0.04, 62, roadMat, 24, 0.055, 108, false);
  addBox(zStadium, 52, 0.04, 9.0, roadMat, 48, 0.056, 86, false);

  // Connector road from West Highway (-72, 0) to Nurburg Apex Ring Paddock (-88, 0)
  addBox(zTrack, 22, 0.04, 10, roadMat, -80, 0.055, 0, false);

  // Grand Harbor Bridge over Ocean (x = 74 .. 138, z = 0) to Emerald Island!
  addBox(zHarbor, 66, 0.45, 11.5, stdMat(0x64748b, 0.7, 0.25), 106, 0.65, 0);
  addBox(zHarbor, 66, 0.08, 9.2, roadMat, 106, 0.9, 0, false);
  for (const px of [84, 106, 128]) {
    addBox(zHarbor, 1.2, 7.5, 0.9, stdMat(0xe2e8f0, 0.4, 0.6), px, 4.0, -5.4);
    addBox(zHarbor, 1.2, 7.5, 0.9, stdMat(0xe2e8f0, 0.4, 0.6), px, 4.0, 5.4);
    addBox(zHarbor, 0.9, 0.7, 11.6, stdMat(0x0ea5e9, 0.3, 0.4, null, { emissive: 0x0284c7, emissiveIntensity: 0.4 }), px, 7.6, 0, false);
  }
  // Emerald Island (x = 132..204, z = -52..+52)
  addBox(zHarbor, 72, 0.9, 104, stdMat(0xecd6a5, 0.92, 0.02), 168, 0.32, 0, false);
  addBox(zHarbor, 60, 0.2, 90, groundMat, 168, 0.72, 0, false);
  addBox(zHarbor, 42, 0.08, 9, roadMat, 158, 0.85, 0, false);
  addBox(zHarbor, 9, 0.08, 60, roadMat, 174, 0.85, 0, false);

  // Crosswalks at Central Plaza (0, 0)
  for (let s = -3.2; s <= 3.2; s += 1.3) {
    addBox(zDowntown, 0.65, 0.02, 2.2, whiteLineMat, s, 0.08, -6.2, false);
    addBox(zDowntown, 0.65, 0.02, 2.2, whiteLineMat, s, 0.08, 6.2, false);
    addBox(zDowntown, 2.2, 0.02, 0.65, whiteLineMat, -6.2, 0.08, s, false);
    addBox(zDowntown, 2.2, 0.02, 0.65, whiteLineMat, 6.2, 0.08, s, false);
  }

  // === NURBURG APEX RING (NÜRBURGRING-STYLE RACE CIRCUIT) ===
  const trackPoints = [
    new T.Vector3(-90, 0, -28),  // Start/Finish straight entry
    new T.Vector3(-90, 0, 42),   // Fast straight end
    new T.Vector3(-98, 0, 78),   // Turn 1 heavy braking hairpin
    new T.Vector3(-126, 0, 92),  // South bend
    new T.Vector3(-156, 0, 74),  // Arena S-curve entry
    new T.Vector3(-170, 0, 48),  // Chicane
    new T.Vector3(-198, 0, 32),  // Karussell outer sweep
    new T.Vector3(-202, 0, -14), // Back stretch
    new T.Vector3(-184, 0, -50), // North hairpin
    new T.Vector3(-152, 0, -40), // Technical chicane
    new T.Vector3(-126, 0, -56), // Final corner sweep
    new T.Vector3(-96, 0, -50),  // Onto main straight
  ];
  const raceCurve = new T.CatmullRomCurve3(trackPoints, true, 'catmullrom', 0.45);
  const trackSamples = 220;
  const trackHalfW = 5.8;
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
    const v = i / trackSamples;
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
  zTrack.add(trackMesh);

  // Start/Finish Gantry, Checkered Line & Race Grandstands at (-90, 0, 8)
  const raceStartPos = raceCurve.getPointAt(0.06); // straight near z = +8
  const raceStartTan = raceCurve.getTangentAt(0.06);
  const startHeading = Math.atan2(raceStartTan.x, raceStartTan.z);

  const gantry = new T.Group();
  gantry.position.set(raceStartPos.x, 0, raceStartPos.z);
  gantry.rotation.y = startHeading;
  addCyl(gantry, 0.25, 0.3, 5.8, 8, stdMat(0xe2e8f0, 0.3, 0.7), -6.2, 2.9, 0);
  addCyl(gantry, 0.25, 0.3, 5.8, 8, stdMat(0xe2e8f0, 0.3, 0.7), 6.2, 2.9, 0);
  addBox(gantry, 13.0, 1.3, 1.0, stdMat(0x0f172a, 0.4, 0.3), 0, 5.6, 0);
  addBox(gantry, 11.4, 0.75, 1.06, stdMat(0xef4444, 0.3, 0.2, null, { emissive: 0xdc2626, emissiveIntensity: 0.65 }), 0, 5.6, 0, false);
  addBox(gantry, 11.6, 0.04, 2.2, stdMat(0xffffff, 0.6, 0.1, tex.checkered), 0, 0.11, 0, false);
  zTrack.add(gantry);

  // Circuit Grandstand beside Main Straight
  addBox(zTrack, 4.5, 4.2, 26, stdMat(0x334155, 0.8, 0.1), -101.5, 2.1, 10);
  addBox(zTrack, 2.6, 0.4, 24, stdMat(0xef4444, 0.7, 0.1), -99.8, 3.2, 10);

  // Tire Barriers around key turns
  const tireMat = stdMat(0x18181b, 0.9, 0.05);
  const barrierMat = stdMat(0xef4444, 0.7, 0.1);
  for (let i = 0; i < 36; i++) {
    const p = raceCurve.getPointAt(i / 36);
    const tn = raceCurve.getTangentAt(i / 36);
    const ox = -tn.z * 7.8;
    const oz = tn.x * 7.8;
    addCyl(zTrack, 0.55, 0.55, 0.75, 10, i % 2 === 0 ? tireMat : barrierMat, p.x + ox, 0.38, p.z + oz, false);
  }

  // 3 AI Rival Race Cars for Nurburg Apex Ring
  const raceRivals = [
    { ...createCar({ color: 0x06b6d4, variant: 'f1', name: 'Cyan Apex GT', maxSpeed: 37 }), t: 0.068, lane: -2.4, baseSpeed: 0.056, speed: 0.056, lap: 1 },
    { ...createCar({ color: 0xf59e0b, variant: 'hyper', name: 'Solar Vortex', maxSpeed: 36 }), t: 0.064, lane: 2.4, baseSpeed: 0.053, speed: 0.053, lap: 1 },
    { ...createCar({ color: 0xa855f7, variant: 'cyber', name: 'Violet Ghost', maxSpeed: 36 }), t: 0.060, lane: -2.2, baseSpeed: 0.051, speed: 0.051, lap: 1 },
  ];
  raceRivals.forEach((rv) => {
    const p = raceCurve.getPointAt(rv.t);
    const tn = raceCurve.getTangentAt(rv.t);
    rv.group.position.set(p.x - tn.z * rv.lane, 0, p.z + tn.x * rv.lane);
    rv.group.rotation.y = Math.atan2(tn.x, tn.z);
    scene.add(rv.group);
  });

  // === COLLIDERS, INTERACTABLES, LIGHTS & STREET LAMPS ===
  const buildingColliders = [];
  const winMats = [];
  const streetLamps = [];
  const lampLights = [];
  const outsidePlaces = [];
  const interiors = {};

  // Traffic Lights at Downtown Center (0, 0)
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
    zDowntown.add(g);
    trafficLightBulbs[axis].push({ rMat, yMat, gMat });
  }
  addTrafficLight(-5.6, -5.6, 'ns');
  addTrafficLight(5.6, 5.6, 'ns');
  addTrafficLight(-5.6, 5.6, 'ew');
  addTrafficLight(5.6, -5.6, 'ew');

  const lampCoords = [
    [-5.8, -22], [5.8, -22], [-5.8, 22], [5.8, 22],
    [-22, -5.8], [-22, 5.8], [22, -5.8], [22, 5.8],
    [-30.5, -20], [-30.5, 20], [30.5, -20], [30.5, 20],
    [-20, -30.5], [20, -30.5], [-20, 30.5], [20, 30.5],
    [-66, -24], [-66, 24], [66, -24], [66, 24],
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
    zDowntown.add(lg);
    streetLamps.push({ bulbMat, poolMat: pool.material });
  }
  for (const [px, pz] of [[-12, 0], [12, 0], [0, 14], [0, -14]]) {
    const pl = new T.PointLight(0xffcb77, 0, 26, 1.7);
    pl.position.set(px, 4.4, pz);
    scene.add(pl);
    lampLights.push(pl);
  }

  // === BUILDINGS & ENTERABLE INTERIORS ===
  function registerBuilding(cfg, interiorKind = null, interiorCoords = null, zoneGroup = zDowntown) {
    const b = createBuilding(cfg);
    zoneGroup.add(b.group);
    winMats.push(b.winMat);
    buildingColliders.push(b.bounds);
    if (interiorKind && interiorCoords) {
      const zone = createInteriorZone(interiorKind, interiorCoords[0], interiorCoords[1]);
      scene.add(zone.group);
      interiors[interiorKind] = zone;
      const ex = b.exitVec || new T.Vector3(0, 0, cfg.doorZSide || 1);
      outsidePlaces.push({
        name: `Enter ${cfg.signLabel}`,
        x: b.doorWorld.x,
        z: b.doorWorld.z,
        r: 2.7,
        type: 'enter_interior',
        interiorKey: interiorKind,
        exitReturnPos: new T.Vector3(b.doorWorld.x + ex.x * 1.6, 0, b.doorWorld.z + ex.z * 1.6),
      });
    }
    return b;
  }

  // 1. Novaterra Villa (Player Home)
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
      signLabel: 'Home Villa',
    },
    'home',
    [500, 0]
  );

  // 2. FreshMart Supermarket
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
      signLabel: 'FreshMart',
    },
    'shop',
    [560, 0]
  );

  // 3. Horizon Café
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
      signLabel: 'Horizon Café',
    },
    'cafe',
    [620, 0]
  );

  for (const ux of [-21, -15]) {
    addCyl(zDowntown, 0.75, 0.75, 0.08, 12, stdMat(0x7c5335, 0.7, 0.05), ux, 0.85, 10.2);
    addCyl(zDowntown, 0.06, 0.08, 2.5, 8, poleMat, ux, 1.25, 10.2);
    const umb = new T.Mesh(new T.ConeGeometry(1.7, 0.7, 8), stdMat(0xd97706, 0.75, 0.05));
    umb.position.set(ux, 2.55, 10.2);
    umb.castShadow = true;
    zDowntown.add(umb);
  }

  // 4. Aura Boutique (Clothing Store)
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
      signLabel: 'Aura Boutique',
    },
    'clothes',
    [680, 0]
  );

  // 5. Starlight Cinema (Enterable Movie Theater!)
  registerBuilding(
    {
      x: -18,
      z: 53,
      w: 13.0,
      h: 6.2,
      d: 10.5,
      wallMap: tex.brick,
      wallColor: 0x312e81,
      accentColor: 0xf43f5e,
      kind: 'cinema',
      doorZSide: -1,
      signLabel: 'Starlight Cinema',
    },
    'cinema',
    [740, 0]
  );

  // 6. ByteBurger Drive-Thru
  const driveThru = createDriveThruBuilding({ x: 51, z: 17 });
  zDowntown.add(driveThru.group);
  winMats.push(driveThru.winMat);
  buildingColliders.push(driveThru.bounds);

  // 7. VoltFuel Stations (with animated Fuel Robots!)
  const fuelStations = [
    createFuelStation({ x: 52, z: -50, rotY: 0 }),
    createFuelStation({ x: -53, z: -18, rotY: Math.PI / 2 }),
  ];
  fuelStations.forEach((fs) => {
    zDowntown.add(fs.group);
    buildingColliders.push(fs.bounds);
  });

  // 8. MechBot Auto Repair Garages (with animated Mechanic Robots!)
  const repairGarages = [
    createRepairGarage({ x: 18, z: 54, rotY: Math.PI }),
    createRepairGarage({ x: -112, z: -14, rotY: Math.PI / 2 }), // Race Track Paddock Garage!
  ];
  repairGarages[0] && zDowntown.add(repairGarages[0].group);
  repairGarages[1] && zTrack.add(repairGarages[1].group);
  repairGarages.forEach((rg) => buildingColliders.push(rg.bounds));

  // 9. Expanded Skyline & District Towers
  const skyline = [
    { cfg: { x: -53, z: -52, w: 12, h: 16, d: 12, wallMap: tex.plaster, wallColor: 0xcbd5e1, kind: 'tower', doorZSide: 1, signLabel: 'Novaterra Tower' }, z: zDowntown },
    { cfg: { x: -53, z: 52, w: 11, h: 12, d: 11, wallMap: tex.brick, wallColor: 0xd9b89c, kind: 'tower', doorZSide: -1, signLabel: 'Meridian Lofts' }, z: zDowntown },
    { cfg: { x: 53, z: -18, w: 12, h: 18, d: 12, wallMap: tex.plaster, wallColor: 0xbfd3e0, kind: 'tower', doorZSide: -1, signLabel: 'Caspian Spire' }, z: zDowntown },
    { cfg: { x: 53, z: 52, w: 10, h: 5.5, d: 8, wallMap: tex.plaster, wallColor: 0xf1dec2, roofColor: 0x3b6e7c, kind: 'house', doorZSide: -1, signLabel: 'Harbor Villa' }, z: zDowntown },
    { cfg: { x: -18, z: -53, w: 10, h: 5.4, d: 8, wallMap: tex.brick, wallColor: 0xe2c7b3, roofColor: 0x475569, kind: 'house', doorZSide: 1, signLabel: 'Alpine Gate Villa' }, z: zDowntown },
    { cfg: { x: 18, z: -53, w: 12, h: 14, d: 11, wallMap: tex.plaster, wallColor: 0xdbeafe, kind: 'tower', doorZSide: 1, signLabel: 'Grand Orion Hotel' }, z: zDowntown },
    // Emerald Island Resort Buildings
    { cfg: { x: 162, z: -22, w: 12, h: 11, d: 10, wallMap: tex.plaster, wallColor: 0xfef3c7, kind: 'tower', doorZSide: 1, signLabel: 'Emerald Resort' }, z: zHarbor },
    { cfg: { x: 188, z: 18, w: 10, h: 5.2, d: 8, wallMap: tex.woodPlanks, wallColor: 0xf4e8d1, roofColor: 0x0284c7, kind: 'house', doorZSide: -1, signLabel: 'Lagoon Beach House' }, z: zHarbor },
    // Sunset Boulevard Tech District
    { cfg: { x: -42, z: 96, w: 13, h: 17, d: 11, wallMap: tex.plaster, wallColor: 0xd1fae5, kind: 'tower', doorZSide: -1, signLabel: 'CyberCore Labs' }, z: zSouth },
    { cfg: { x: -10, z: 104, w: 11, h: 13, d: 10, wallMap: tex.brick, wallColor: 0xe2e8f0, kind: 'tower', doorZSide: -1, signLabel: 'Metro Studios' }, z: zSouth },
  ];
  for (const item of skyline) {
    const b = registerBuilding(item.cfg, null, null, item.z);
    if (item.z === zHarbor) b.group.position.y = 0.78;
  }

  // === APEX ARENA (5v5 FOOTBALL STADIUM at 55, 112) ===
  const stadium = createFootballStadium({ x: 55, z: 112 });
  zStadium.add(stadium.group);
  scene.add(stadium.ball);
  stadium.colliders.forEach((c) => buildingColliders.push(c));

  // Spawn 5 Blue Players + 5 Red Players for live 5v5 Football Match!
  const footballActors = [];
  const blueRoles = [
    { role: 'gk', ox: -18, oz: 0 },
    { role: 'def', ox: -10, oz: -5 },
    { role: 'def', ox: -10, oz: 5 },
    { role: 'fwd', ox: -4, oz: -4 },
    { role: 'fwd', ox: -4, oz: 4 },
  ];
  const redRoles = [
    { role: 'gk', ox: 18, oz: 0 },
    { role: 'def', ox: 10, oz: -5 },
    { role: 'def', ox: 10, oz: 5 },
    { role: 'fwd', ox: 4, oz: -4 },
    { role: 'fwd', ox: 4, oz: 4 },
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
    zStadium.add(ch.group);
    footballActors.push({
      ...ch,
      team: spec.team,
      role: spec.role,
      idx: spec.idx,
      homeX: wx,
      homeZ: wz,
      x: wx,
      z: wz,
      kickCd: 0,
    });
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
    // Sub out 5th Blue AI when user joins 5v5 match
    for (const fa of footballActors) {
      if (fa.team === 'blue' && fa.idx === 4) {
        if (isUserPlaying) {
          fa.group.position.set(stadium.centerX - 18, 0.08, stadium.centerZ - stadium.halfD - 1.5);
          continue;
        }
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

      // AI Kick Ball toward opponent goal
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

    // Player Ball Dribble Touch & Direct Kick Impulse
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

    // Ball Physics & Goal Detection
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

    if (ballState.x < stadium.centerX - stadium.halfW) {
      ballState.x = stadium.centerX - stadium.halfW;
      ballState.vx *= -0.75;
    }
    if (ballState.x > stadium.centerX + stadium.halfW) {
      ballState.x = stadium.centerX + stadium.halfW;
      ballState.vx *= -0.75;
    }
    if (ballState.z < stadium.centerZ - stadium.halfD) {
      ballState.z = stadium.centerZ - stadium.halfD;
      ballState.vz *= -0.75;
    }
    if (ballState.z > stadium.centerZ + stadium.halfD) {
      ballState.z = stadium.centerZ + stadium.halfD;
      ballState.vz *= -0.75;
    }

    stadium.ball.position.set(ballState.x, 0.48, ballState.z);
    stadium.ball.rotation.z -= ballState.vx * dt * 1.4;
    stadium.ball.rotation.x += ballState.vz * dt * 1.4;
  }

  // === CENTRAL PARK & FOUNTAIN ===
  addBox(zDowntown, 24, 0.14, 24, sidewalkMat, 18, 0.05, 18, false);
  for (const [gx, gz] of [[10, 10], [26, 10], [10, 26], [26, 26]]) {
    addBox(zDowntown, 6.4, 0.18, 6.4, groundMat, gx, 0.08, gz, false);
  }
  const stoneMat = stdMat(0x94a3b8, 0.85, 0.08, tex.cobble);
  const waterMat = new T.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.85 });
  addCyl(zDowntown, 4.0, 4.3, 0.55, 18, stoneMat, 18, 0.35, 18);
  addCyl(zDowntown, 3.6, 3.6, 0.18, 18, waterMat, 18, 0.58, 18, false);
  addCyl(zDowntown, 0.7, 0.9, 1.8, 12, stoneMat, 18, 1.2, 18);
  addCyl(zDowntown, 1.7, 1.3, 0.35, 14, stoneMat, 18, 1.9, 18);
  addCyl(zDowntown, 0.35, 0.5, 1.1, 10, stoneMat, 18, 2.45, 18);
  buildingColliders.push({ minX: 13.7, maxX: 22.3, minZ: 13.7, maxZ: 22.3 });

  const fountainDrops = [];
  const dropGeo = new T.BoxGeometry(0.16, 0.24, 0.16);
  const dropMat = new T.MeshBasicMaterial({ color: 0xbae6fd });
  for (let i = 0; i < 24; i++) {
    const m = new T.Mesh(dropGeo, dropMat);
    zDowntown.add(m);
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
    zDowntown.add(bg);
  }
  outsidePlaces.push({ name: 'Neon Park & Fountain', x: 18, z: 18, r: 7.2, type: 'park' });

  // === TREES ACROSS ALL DISTRICTS ===
  const barkMat = stdMat(0x63452d, 0.9, 0.02, tex.bark);
  const oakLeafMat = stdMat(0x4b8f4c, 0.88, 0.02, tex.leaves);
  const pineLeafMat = stdMat(0x2f6841, 0.9, 0.02, tex.leaves);
  const cherryLeafMat = stdMat(0xf472b6, 0.85, 0.02);
  const trees = [];

  function addVoxelTree(x, z, type = 'oak', s = 1, zoneGroup = zDowntown) {
    const tg = new T.Group();
    const y = getTerrainHeight(x, z) + (zoneGroup === zHarbor && x > 130 ? 0.8 : 0);
    tg.position.set(x, y, z);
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
    zoneGroup.add(tg);
    if (Math.abs(x) < 180 && Math.abs(z) < 190) {
      buildingColliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55 });
    }
  }

  [
    [-8, -11, 'oak', 1.05], [-28, -10, 'cherry', 1.0], [-28, -28, 'pine', 1.15],
    [8, -11, 'oak', 1.0], [28, -28, 'oak', 1.1],
    [-8, 10, 'cherry', 0.95], [-28, 28, 'oak', 1.05],
    [9, 9, 'cherry', 1.0], [27, 9, 'oak', 1.05], [9, 27, 'oak', 1.05], [27, 27, 'cherry', 1.0],
    [-46, -46, 'pine', 1.2], [-56, -30, 'oak', 1.1], [-58, 34, 'pine', 1.2],
    [62, 10, 'cherry', 1.0], [64, -28, 'pine', 1.15],
  ].forEach(([x, z, type, s]) => addVoxelTree(x, z, type, s, zDowntown));

  // Alpine Pine Forest on Timberpeak Mountains
  for (let i = 0; i < 24; i++) {
    const mx = -140 + ((i * 37) % 200);
    const mz = -92 - ((i * 29) % 98);
    if (Math.abs(mx - mountainRoadX(mz)) < 11) continue;
    addVoxelTree(mx, mz, 'pine', 1.2 + (i % 3) * 0.18, zMountains);
  }
  // Emerald Island Palms/Trees
  for (const [ix, iz] of [[148, -18], [152, 22], [182, -26], [190, 28]]) {
    addVoxelTree(ix, iz, 'cherry', 1.1, zHarbor);
  }

  // === STUNT JUMP RAMPS ===
  const ramps = [];
  const rampMat = stdMat(0xf59e0b, 0.55, 0.2);
  const rampStripeMat = stdMat(0x1e293b, 0.6, 0.2);
  function addRamp(x, z, rotY, zoneGroup = zDowntown) {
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
    zoneGroup.add(rg);
    ramps.push({ x, z, rotY, halfW: 2.4, halfL: 3.2 });
  }
  addRamp(0, -21, 0, zDowntown);
  addRamp(36, 16, 0, zDowntown);
  addRamp(-18, 36, Math.PI / 2, zDowntown);
  addRamp(156, 0, -Math.PI / 2, zHarbor);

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
    [55, 1.4, 112], [168, 2.2, 0], [-142, 1.4, -40], [mountainRoadX(-176), 19.0, -176],
  ];
  coinCoords.forEach(([cx, cy, cz], idx) => {
    const cg = new T.Group();
    cg.position.set(cx, cy, cz);
    const oct = new T.Mesh(new T.OctahedronGeometry(0.65, 0), coinMat);
    oct.castShadow = true;
    cg.add(oct);
    scene.add(cg);
    collectibles.push({ id: idx, mesh: cg, baseY: cy, collected: false });
  });

  // === 6 COOL DISTINCT DRIVABLE CARS ===
  const cars = [];
  function spawnDrivableCar(opts, x, z, rotY) {
    const car = createCar(opts);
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
      steerAngle: 0,
      nitro: 100,
      fuel: 100,
      health: 100,
      occupied: false,
      airborne: false,
      airTime: 0,
    });
  }
  spawnDrivableCar({ color: 0xef4444, variant: 'hyper', name: 'Vortex GT Hypercar', maxSpeed: 39 }, -9.5, 6.8, Math.PI / 2);
  spawnDrivableCar({ color: 0x2563eb, variant: 'sedan', name: 'Urban Cruiser', maxSpeed: 30 }, -9.5, -13.5, Math.PI / 2);
  spawnDrivableCar({ color: 0xfacc15, variant: 'taxi', name: 'Metro Cab #07', maxSpeed: 31 }, 8.5, 9.5, 0);
  spawnDrivableCar({ color: 0x10b981, variant: 'raptor', name: 'Titan 4x4 Raptor', maxSpeed: 32 }, 9.5, -11.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0x1e293b, variant: 'cyber', name: 'Cyber Interceptor EV', maxSpeed: 37 }, -86, 4.5, Math.PI);
  spawnDrivableCar({ color: 0xf97316, variant: 'f1', name: 'Apex Track GT', maxSpeed: 42 }, -90, 12, 0);

  // === AI TRAFFIC CARS ===
  const trafficCars = [];
  const trafficSpecs = [
    { color: 0xf97316, variant: 'sedan', loop: 'outer', idx: 0, speed: 11.0 },
    { color: 0x6366f1, variant: 'raptor', loop: 'outer', idx: 2, speed: 10.2 },
    { color: 0xeab308, variant: 'taxi', loop: 'inner', idx: 1, speed: 10.5 },
    { color: 0x06b6d4, variant: 'cyber', loop: 'wide', idx: 0, speed: 12.5 },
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
  const wideWaypoints = [
    new T.Vector3(74.2, 0, -70),
    new T.Vector3(74.2, 0, 70),
    new T.Vector3(-70, 0, 70),
    new T.Vector3(-70, 0, -70),
  ];

  trafficSpecs.forEach((sp) => {
    const wps = sp.loop === 'outer' ? outerWaypoints : sp.loop === 'wide' ? wideWaypoints : innerWaypoints;
    const car = createCar({ color: sp.color, variant: sp.variant, name: 'City Traffic' });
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

  // === CITIZENS (MALE & FEMALE) + AUTONOMOUS STREET ROBOTS (ALL AUTO-DODGE CARS!) ===
  const npcs = [];
  const npcDefs = [
    { type: 'human', gender: 'female', x: -10, z: 10, shirt: 0xec4899, hair: 0x3b2820, name: 'Maya', role: 'Architect' },
    { type: 'human', gender: 'male', x: 10, z: 12, shirt: 0x10b981, hair: 0x1e1b18, name: 'Liam', role: 'Photographer' },
    { type: 'robot', x: 6, z: -8, color: 0x475569, accent: 0x38bdf8, name: 'Unit-04 Atlas', role: 'City Guide Bot' },
    { type: 'human', gender: 'female', x: 14, z: -10, shirt: 0x8b5cf6, hair: 0x5c3a21, name: 'Elena', role: 'Musician' },
    { type: 'human', gender: 'male', x: -12, z: -8, shirt: 0xf59e0b, hair: 0x261c15, name: 'Noah', role: 'Racing Engineer' },
    { type: 'robot', x: -24, z: 8, color: 0x334155, accent: 0x22c55e, name: 'EcoBot-9', role: 'Green Patrol Bot' },
    { type: 'human', gender: 'female', x: 24, z: 22, shirt: 0x06b6d4, hair: 0x452b1f, name: 'Chloe', role: 'Art Curator' },
    { type: 'human', gender: 'male', x: -25, z: 11, shirt: 0xef4444, hair: 0x1f2937, name: 'Marcus', role: 'Stunt Driver' },
    { type: 'robot', x: 30, z: -12, color: 0x1e293b, accent: 0xfacc15, name: 'Courier-X2', role: 'Express Delivery Bot' },
    { type: 'human', gender: 'female', x: 6.5, z: -26, shirt: 0x3b82f6, hair: 0x5c3a21, name: 'Sophia', role: 'Software Lead' },
    { type: 'human', gender: 'male', x: -6.5, z: 26, shirt: 0x14b8a6, hair: 0x2c1e16, name: 'Ethan', role: 'Football Coach' },
    { type: 'robot', x: -18, z: 42, color: 0x475569, accent: 0xf43f5e, name: 'CineBot-7', role: 'Cinema Concierge' },
    { type: 'human', gender: 'female', x: 42, z: 12, shirt: 0xa855f7, hair: 0x452b1f, name: 'Aria', role: 'Food Critic' },
    { type: 'human', gender: 'male', x: -42, z: -12, shirt: 0x0ea5e9, hair: 0x291c14, name: 'Lucas', role: 'Fashion Buyer' },
  ];
  npcDefs.forEach((d, idx) => {
    const ch = d.type === 'robot'
      ? createRobot({ color: d.color, accent: d.accent, role: 'civic' })
      : createCharacter({ gender: d.gender, shirt: d.shirt, hair: d.hair, backpack: idx % 4 === 0 });
    ch.group.position.set(d.x, 0, d.z);
    scene.add(ch.group);
    npcs.push({
      ...ch,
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
      turnTimer: 1 + (idx % 3),
      dodging: false,
    });
  });

  // === CLOUDS, AIRPLANES & BIRDS ===
  const clouds = [];
  const cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  for (let i = 0; i < 20; i++) {
    const cg = new T.Group();
    const parts = 3 + (i % 3);
    for (let p = 0; p < parts; p++) {
      addBox(cg, 6.5 + (p % 2) * 3.5, 2.0 + (p === 1 ? 1.2 : 0), 4.6 + (p % 2) * 2.2, cloudMat, (p - 1) * 4.2, p === 1 ? 0.8 : 0, ((p % 2) - 0.5) * 1.8, false);
    }
    const cx = -190 + ((i * 53) % 380);
    const cy = 38 + (i % 4) * 4.5;
    const cz = -180 + ((i * 67) % 360);
    cg.position.set(cx, cy, cz);
    scene.add(cg);
    clouds.push({ group: cg, speed: 1.6 + (i % 4) * 0.5 });
  }

  const planes = [
    { ...createAirplane({ jet: true, color: 0xf8fafc, stripe: 0x0284c7 }), cx: 0, cz: 0, rx: 120, rz: 95, y: 36, angle: 0, speed: 0.22 },
    { ...createAirplane({ jet: true, color: 0xfef2f2, stripe: 0xdc2626 }), cx: -40, cz: -40, rx: 135, rz: 105, y: 44, angle: Math.PI, speed: -0.18 },
    { ...createAirplane({ jet: false, color: 0xfef08a, stripe: 0x0f766e }), cx: 40, cz: 20, rx: 85, rz: 85, y: 28, angle: Math.PI / 2, speed: 0.29 },
  ];
  planes.forEach((p) => scene.add(p.group));

  const birds = [];
  const birdMat = stdMat(0x1e293b, 0.8, 0.1);
  for (let i = 0; i < 10; i++) {
    const bg = new T.Group();
    const wL = addBox(bg, 0.42, 0.05, 0.16, birdMat, -0.22, 0, 0, false);
    const wR = addBox(bg, 0.42, 0.05, 0.16, birdMat, 0.22, 0, 0, false);
    scene.add(bg);
    birds.push({ group: bg, wL, wR, angle: i * 0.8, rad: 16 + (i % 3) * 6, y: 13 + (i % 4) * 2.0 });
  }

  // === PARTICLE POOL ===
  const particles = [];
  const pGeo = new T.BoxGeometry(0.45, 0.45, 0.45);
  for (let i = 0; i < 110; i++) {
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

  // === BEACONS & TAXI STOPS ===
  const taxiStops = [
    { name: 'FreshMart Plaza', x: 18, z: -6.5 },
    { name: 'Horizon Café', x: -18, z: 6.5 },
    { name: 'Neon Park', x: 6.5, z: 18 },
    { name: 'ByteBurger Drive-Thru', x: 40.5, z: 17 },
    { name: 'Aura Boutique', x: -40.5, z: 17 },
    { name: 'Starlight Cinema', x: -18, z: 40.5 },
    { name: 'Grand Orion Hotel', x: 18, z: -40.5 },
    { name: 'Apex Arena Stadium', x: 34, z: 86 },
    { name: 'Emerald Resort', x: 146, z: 0 },
    { name: 'Nurburg Paddock', x: -86, z: 0 },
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
  const taxiPassengerNpc = createCharacter({ gender: 'female', shirt: 0x0ea5e9, pants: 0x1e293b, hair: 0x2c1e16 });
  taxiPassengerNpc.group.visible = false;
  scene.add(taxiPassengerNpc.group);

  // Minimap Landmark & District Metadata
  const mapLocations = [
    { label: 'Home', x: -18, z: -19, color: '#60a5fa' },
    { label: 'FreshMart', x: 18, z: -18, color: '#38bdf8' },
    { label: 'Café', x: -18, z: 17, color: '#fb923c' },
    { label: 'Park', x: 18, z: 18, color: '#4ade80' },
    { label: 'Burger', x: 51, z: 17, color: '#f87171' },
    { label: 'Aura', x: -50, z: 17, color: '#f472b6' },
    { label: 'Cinema', x: -18, z: 53, color: '#c084fc' },
    { label: 'Fuel', x: 52, z: -50, color: '#22c55e' },
    { label: 'Repair', x: 18, z: 54, color: '#fb923c' },
    { label: 'Arena 5v5', x: 55, z: 112, color: '#34d399' },
    { label: 'Nurburg Ring', x: -142, z: 18, color: '#ef4444' },
    { label: 'Timberpeak', x: -12, z: -176, color: '#e2e8f0' },
    { label: 'Emerald', x: 162, z: 0, color: '#2dd4bf' },
  ];

  // === ATMOSPHERE UPDATE ===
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
    if (hour >= 5.5 && hour < 8.5) return 'Morning';
    if (hour >= 8.5 && hour < 17.5) return 'Day';
    if (hour >= 17.5 && hour < 20.5) return 'Evening';
    return 'Night';
  }

  function updateAtmosphere(hour, elapsed, camCenterX, camCenterZ) {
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
    if (!scene.fog) scene.fog = new T.FogExp2(_fogColor.getHex(), 0.0046);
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

    sunDisc.position.set(camCenterX + sunX * 155, sunY * 125, camCenterZ - 65);
    sunDisc.visible = sunY > -0.15;
    moonDisc.position.set(camCenterX - sunX * 155, -sunY * 125, camCenterZ + 55);
    moonDisc.visible = -sunY > -0.15;

    stars.position.set(camCenterX, 0, camCenterZ);
    starMat.opacity = T.MathUtils.clamp((nightAmt - 0.2) * 1.3, 0, 0.95);
    stars.visible = starMat.opacity > 0.02;

    const lampOn = nightAmt > 0.45 ? (nightAmt - 0.45) / 0.55 : 0;
    for (const l of streetLamps) {
      l.bulbMat.emissiveIntensity = 0.1 + lampOn * 1.5;
      l.poolMat.opacity = lampOn * 0.24;
    }
    for (const pl of lampLights) pl.intensity = lampOn * 1.45;
    for (const wm of winMats) wm.emissiveIntensity = 0.04 + lampOn * 0.95;

    for (const c of cars) {
      const lightsOn = c.occupied || lampOn > 0.2;
      c.headlightMat.emissiveIntensity = lightsOn ? (0.45 + lampOn * 1.2) : 0.15;
      c.beamMat.opacity = c.occupied ? (0.04 + lampOn * 0.16) : lampOn * 0.08;
    }
    for (const tc of trafficCars) {
      tc.headlightMat.emissiveIntensity = 0.4 + lampOn * 1.2;
      tc.beamMat.opacity = lampOn * 0.12;
    }

    // Robot station idle animations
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
      if (cl.group.position.x > 210) cl.group.position.x = -210;
    }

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
      if (Math.random() < 0.28) {
        spawnParticle(nx, p.y, nz, (Math.random() - 0.5) * 0.3, 0.1, (Math.random() - 0.5) * 0.3, 0xf8fafc, 1.3, 0.8);
      }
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

  function updateTrafficAndPedestrians(dt, elapsed, playerCar, raceActive) {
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
      const target = tc.wps[tc.targetIdx];
      const dx = target.x - tc.x;
      const dz = target.z - tc.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.8) tc.targetIdx = (tc.targetIdx + 1) % tc.wps.length;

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
      tc.x += fwdX * tc.curSpeed * dt;
      tc.z += fwdZ * tc.curSpeed * dt;
      tc.group.position.set(tc.x, 0, tc.z);
      tc.group.rotation.y = tc.heading;
      for (const w of tc.wheels) w.rotation.x += tc.curSpeed * dt * 2.1;
    }

    // Update Race Track AI Rivals (cruise steadily or race competitively!)
    for (const rv of raceRivals) {
      const spd = raceActive ? rv.baseSpeed * (0.94 + Math.sin(elapsed * 0.9 + rv.lane) * 0.1) : 0.032;
      const prevT = rv.t;
      rv.t = (rv.t + spd * dt) % 1;
      if (raceActive && rv.t < prevT) rv.lap += 1;
      const p = raceCurve.getPointAt(rv.t);
      const tn = raceCurve.getTangentAt(rv.t);
      rv.group.position.set(p.x - tn.z * rv.lane, 0, p.z + tn.x * rv.lane);
      rv.group.rotation.y = Math.atan2(tn.x, tn.z);
      for (const w of rv.wheels) w.rotation.x += spd * 520 * dt;
    }

    // Auto-dodge vehicle array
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

    // Citizens & Street Robots Wander + Auto-Dodge Cars
    for (const n of npcs) {
      let dodgeX = 0;
      let dodgeZ = 0;
      let panic = false;

      for (const v of activeVehicles) {
        const rx = n.x - v.x;
        const rz = n.z - v.z;
        const dist = Math.hypot(rx, rz);

        if (v.speed > 1.0 && dist < 15.0 && dist > 0.01) {
          const dirX = v.vx / v.speed;
          const dirZ = v.vz / v.speed;
          const along = rx * dirX + rz * dirZ;
          const side = rx * (-dirZ) + rz * dirX;
          if (along > -1.5 && along < 13.5 && Math.abs(side) < 4.2) {
            panic = true;
            const pushSign = side >= 0 ? 1 : -1;
            const urgency = 1 - Math.min(1, Math.abs(side) / 4.2);
            dodgeX += (-dirZ * pushSign * (1.2 + urgency * 1.4)) + (rx / dist) * 0.45;
            dodgeZ += (dirX * pushSign * (1.2 + urgency * 1.4)) + (rz / dist) * 0.45;
          }
        }
        if (dist < 2.85 && dist > 0.001) {
          panic = true;
          const push = (2.85 - dist) + 0.3;
          n.x += (rx / dist) * push;
          n.z += (rz / dist) * push;
        }
      }

      n.dodging = panic;
      const moveSpeed = panic ? 7.8 : 1.45;
      if (panic) {
        const dl = Math.hypot(dodgeX, dodgeZ) || 1;
        n.vx = (dodgeX / dl) * moveSpeed;
        n.vz = (dodgeZ / dl) * moveSpeed;
        n.heading = Math.atan2(n.vx, n.vz);
      } else {
        n.turnTimer -= dt;
        if (n.turnTimer <= 0) {
          n.turnTimer = 2.5 + Math.random() * 3.0;
          const hdx = n.homeX - n.x;
          const hdz = n.homeZ - n.z;
          if (Math.hypot(hdx, hdz) > 10) {
            n.walkAngle = Math.atan2(hdx, hdz) + (Math.random() - 0.5) * 0.8;
          } else {
            n.walkAngle += (Math.random() - 0.5) * 1.8;
          }
        }
        n.vx = Math.sin(n.walkAngle) * moveSpeed;
        n.vz = Math.cos(n.walkAngle) * moveSpeed;
        n.heading = n.walkAngle;
      }

      const nextX = T.MathUtils.clamp(n.x + n.vx * dt, -76, 76);
      const nextZ = T.MathUtils.clamp(n.z + n.vz * dt, -76, 76);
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
      if (panic) {
        n.al.rotation.x = -2.2 + sw * 0.3;
        n.ar.rotation.x = -2.2 - sw * 0.3;
      } else {
        n.al.rotation.x = -sw * 0.65;
        n.ar.rotation.x = sw * 0.65;
      }
    }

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

  return {
    buildingColliders,
    outsidePlaces,
    interiors,
    driveThru,
    fuelStations,
    repairGarages,
    stadium,
    raceCurve,
    raceStartPos,
    startHeading,
    raceRivals,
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
    getTerrainHeight,
    getDistrictName,
    updateCulling,
    updateFootballMatch,
    resetFootballPositions,
    spawnParticle,
    getPeriodName,
    updateAtmosphere,
    updateTrafficAndPedestrians,
  };
}
