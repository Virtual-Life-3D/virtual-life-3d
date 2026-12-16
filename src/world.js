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
  } = models;

  // === SPATIAL ZONE CULLING & ZONE-LOCAL COLLIDERS ===
  const cullZones = [];
  const globalColliders = [];
  function makeZone(name, cx, cz, radius) {
    const group = new T.Group();
    scene.add(group);
    const zone = { name, cx, cz, radius, group, colliders: [] };
    cullZones.push(zone);
    return zone;
  }

  // 15 Full Cities across Republic of Novaterra (-900..+900)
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
  ];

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

  function getCollidersNear(x, z) {
    const list = [...globalColliders];
    for (const zObj of cullZones) {
      if (Math.hypot(x - zObj.cx, z - zObj.cz) <= zObj.radius + 35) {
        for (let i = 0; i < zObj.colliders.length; i++) {
          list.push(zObj.colliders[i]);
        }
      }
    }
    return list;
  }

  // === CONTINUOUS MOUNTAIN TERRAIN HEIGHTFIELD (Timberpeak Alpine North Sector) ===
  function smoothstep(edge0, edge1, x) {
    const t = T.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mountainRoadX(z) {
    return 24 * Math.sin((z + 95) * 0.035);
  }

  function getTerrainHeight(x, z) {
    if (z >= -95 || z <= -290 || x < -145 || x > 145) return 0;
    const rise = smoothstep(-95, -185, z) * (1 - smoothstep(-245, -288, z));
    const roadX = mountainRoadX(z);
    const roadClimb = smoothstep(-95, -195, z) * 16.5 * (1 - smoothstep(-235, -275, z));

    const distPlateau = Math.hypot(x - mountainRoadX(-195), z + 195);
    if (distPlateau < 14) return 16.5;

    const rawRidge =
      10.8 +
      Math.sin(x * 0.036) * 6.0 +
      Math.cos((z + 150) * 0.04) * 5.0 +
      Math.sin((x + z) * 0.025) * 4.2;
    const natHeight = Math.max(0, rawRidge * rise * 1.25);

    const distToRoad = Math.abs(x - roadX);
    if (z > -205 && z < -95) {
      if (distToRoad < 6.0) return roadClimb;
      if (distToRoad < 16.0) {
        return T.MathUtils.lerp(roadClimb, natHeight, smoothstep(6.0, 16.0, distToRoad));
      }
    }
    return natHeight;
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
  const sunCorona = makeGlowSprite(0xffd28a, 46, 0.65);
  sunDisc.add(sunCorona);
  scene.add(sunDisc);

  const moonDisc = new T.Mesh(
    new T.SphereGeometry(5.0, 16, 16),
    new T.MeshBasicMaterial({ color: 0xe2e8f0, fog: false })
  );
  const moonHalo = makeGlowSprite(0x93c5fd, 22, 0.25);
  moonDisc.add(moonHalo);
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

  // === TIMBERPEAK ALPINE MOUNTAINS (z = -288 .. -95) ===
  const mtGeo = new T.PlaneGeometry(290, 195, 68, 46);
  mtGeo.rotateX(-Math.PI / 2);
  const posAttr = mtGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const _cGrass = new T.Color(0x5f9452);
  const _cRock = new T.Color(0x6b7280);
  const _cSnow = new T.Color(0xf1f5f9);
  const _tmpCol = new T.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i);
    const wz = posAttr.getZ(i) - 192;
    const h = getTerrainHeight(wx, wz);
    posAttr.setXYZ(i, wx, h, wz);

    if (h > 15.8) {
      _tmpCol.copy(_cRock).lerp(_cSnow, smoothstep(15.8, 20.0, h));
    } else if (h > 7.5) {
      _tmpCol.copy(_cGrass).lerp(_cRock, smoothstep(7.5, 15.0, h));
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
  zoneById.timberpeak.group.add(mtMesh);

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
  const sumY = 16.5;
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

  for (let s = -3.2; s <= 3.2; s += 1.3) {
    addBox(zCap.group, 0.65, 0.02, 2.2, whiteLineMat, s, 0.08, -6.2, false);
    addBox(zCap.group, 0.65, 0.02, 2.2, whiteLineMat, s, 0.08, 6.2, false);
    addBox(zCap.group, 2.2, 0.02, 0.65, whiteLineMat, -6.2, 0.08, s, false);
    addBox(zCap.group, 2.2, 0.02, 0.65, whiteLineMat, 6.2, 0.08, s, false);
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

  // === NURBURG APEX RING RACE CIRCUIT (Centered at -215, 0) ===
  const zTrack = zoneById.nurburg;
  const trackPoints = [
    new T.Vector3(-156, 0, -28),
    new T.Vector3(-156, 0, 42),
    new T.Vector3(-168, 0, 82),
    new T.Vector3(-200, 0, 96),
    new T.Vector3(-235, 0, 76),
    new T.Vector3(-252, 0, 44),
    new T.Vector3(-284, 0, 26),
    new T.Vector3(-288, 0, -22),
    new T.Vector3(-264, 0, -58),
    new T.Vector3(-228, 0, -44),
    new T.Vector3(-196, 0, -64),
    new T.Vector3(-164, 0, -54),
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
  zTrack.group.add(trackMesh);

  const raceStartPos = raceCurve.getPointAt(0.06);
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
  zTrack.group.add(gantry);

  // Collidable Gantry pillars + Circuit Grandstand + Tire Barriers
  zTrack.colliders.push({ minX: raceStartPos.x - 6.6, maxX: raceStartPos.x - 5.8, minZ: raceStartPos.z - 0.5, maxZ: raceStartPos.z + 0.5 });
  zTrack.colliders.push({ minX: raceStartPos.x + 5.8, maxX: raceStartPos.x + 6.6, minZ: raceStartPos.z - 0.5, maxZ: raceStartPos.z + 0.5 });
  addBox(zTrack.group, 4.5, 4.2, 26, stdMat(0x334155, 0.8, 0.1), -170, 2.1, 10);
  addBox(zTrack.group, 2.6, 0.4, 24, stdMat(0xef4444, 0.7, 0.1), -168, 3.2, 10);
  zTrack.colliders.push({ minX: -172.5, maxX: -167.5, minZ: -3, maxZ: 23 });

  const tireMat = stdMat(0x18181b, 0.88, 0.06);
  const barrierMat = stdMat(0xef4444, 0.65, 0.12);
  const tireGeo = new T.CylinderGeometry(0.58, 0.58, 0.85, 12);
  const blackTires = new T.InstancedMesh(tireGeo, tireMat, 18);
  const redTires = new T.InstancedMesh(tireGeo, barrierMat, 18);
  const _tireDummy = new T.Object3D();
  for (let i = 0; i < 36; i++) {
    const p = raceCurve.getPointAt(i / 36);
    const tn = raceCurve.getTangentAt(i / 36);
    const tx = p.x - tn.z * 7.8;
    const tz = p.z + tn.x * 7.8;
    _tireDummy.position.set(tx, 0.42, tz);
    _tireDummy.rotation.set(0, 0, 0);
    _tireDummy.updateMatrix();
    if (i % 2 === 0) blackTires.setMatrixAt(Math.floor(i / 2), _tireDummy.matrix);
    else redTires.setMatrixAt(Math.floor(i / 2), _tireDummy.matrix);
    zTrack.colliders.push({ minX: tx - 0.6, maxX: tx + 0.6, minZ: tz - 0.6, maxZ: tz + 0.6 });
  }
  blackTires.instanceMatrix.needsUpdate = true;
  redTires.instanceMatrix.needsUpdate = true;
  blackTires.frustumCulled = false;
  redTires.frustumCulled = false;
  zTrack.group.add(blackTires);
  zTrack.group.add(redTires);

  const raceRivals = [
    { ...createCar({ color: 0x06b6d4, variant: 'f1', name: 'Cyan Apex F1', maxSpeed: 36 }), t: 0.068, lane: -2.4, baseSpeed: 0.05, speed: 0.05, lap: 1 },
    { ...createCar({ color: 0xf59e0b, variant: 'mclaren', name: 'Solar McLaren', maxSpeed: 31 }), t: 0.064, lane: 2.4, baseSpeed: 0.047, speed: 0.047, lap: 1 },
    { ...createCar({ color: 0xa855f7, variant: 'koenigsegg', name: 'Violet Jesko', maxSpeed: 34 }), t: 0.060, lane: -2.2, baseSpeed: 0.045, speed: 0.045, lap: 1 },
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

  function addVoxelTree(x, z, type = 'oak', s = 1, zone = zCap, baseY = null) {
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
    zone.group.add(tg);
    // Solid collidable tree trunk!
    zone.colliders.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 });
  }

  function registerBuilding(cfg, interiorKind = null, interiorCoords = null, zone = zCap, yOffset = 0) {
    const b = createBuilding(cfg);
    if (yOffset) b.group.position.y = yOffset;
    zone.group.add(b.group);
    winMats.push(b.winMat);
    zone.colliders.push(b.bounds);
    if (interiorKind && interiorCoords) {
      const iZone = createInteriorZone(interiorKind, interiorCoords[0], interiorCoords[1]);
      scene.add(iZone.group);
      interiors[interiorKind] = iZone;
      const ex = b.exitVec || new T.Vector3(0, 0, cfg.doorZSide || 1);
      outsidePlaces.push({
        name: `Enter ${cfg.signLabel}`,
        x: b.doorWorld.x,
        z: b.doorWorld.z,
        r: 2.7,
        type: 'enter_interior',
        interiorKey: interiorKind,
        doorPivot: b.doorPivot,
        exitReturnPos: new T.Vector3(b.doorWorld.x + ex.x * 1.6, 0, b.doorWorld.z + ex.z * 1.6),
      });
      animatedDoors.push({ pivot: b.doorPivot, x: b.doorWorld.x, z: b.doorWorld.z, open: 0 });
    }
    return b;
  }

  // Capital Interiors & Core Buildings (Automatically switch to 1st Person View inside!)
  registerBuilding({ x: -18, z: -19, w: 10.5, h: 5.4, d: 8.2, wallMap: tex.plaster, wallColor: 0xf4e8d1, roofColor: 0x994235, kind: 'house', doorZSide: 1, signLabel: 'Home Villa' }, 'home', [1500, 0]);
  registerBuilding({ x: 18, z: -18, w: 11.5, h: 5.0, d: 8.0, wallMap: tex.brick, wallColor: 0xe6d5c3, accentColor: 0x0284c7, kind: 'shop', doorZSide: 1, signLabel: 'FreshMart' }, 'shop', [1560, 0]);
  registerBuilding({ x: -18, z: 17, w: 10.2, h: 4.8, d: 7.5, wallMap: tex.woodPlanks, wallColor: 0xead7be, accentColor: 0xb45309, kind: 'cafe', doorZSide: -1, signLabel: 'Horizon Café' }, 'cafe', [1620, 0]);
  registerBuilding({ x: -50, z: 17, w: 10.0, h: 4.8, d: 7.5, wallMap: tex.plaster, wallColor: 0xfce7f3, accentColor: 0xdb2777, kind: 'clothes', doorZSide: 1, rotY: Math.PI / 2, signLabel: 'Aura Boutique' }, 'clothes', [1680, 0]);
  registerBuilding({ x: -18, z: 53, w: 13.0, h: 6.2, d: 10.5, wallMap: tex.brick, wallColor: 0x312e81, accentColor: 0xf43f5e, kind: 'cinema', doorZSide: -1, signLabel: 'Starlight Cinema' }, 'cinema', [1740, 0]);
  registerBuilding({ x: -53, z: -52, w: 13.5, h: 36, d: 13.5, wallMap: tex.plaster, wallColor: 0xcbd5e1, kind: 'skyscraper', doorZSide: 1, signLabel: 'Novaterra Grand Skyscraper' }, 'skyscraper', [1800, 0]);
  registerBuilding({ x: 18, z: -53, w: 14.0, h: 7.2, d: 11.0, wallMap: tex.plaster, wallColor: 0xf1f5f9, kind: 'cityhall', doorZSide: 1, signLabel: 'Novaterra City Hall' }, 'cityhall', [1860, 0]);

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

  const fs1 = createFuelStation({ x: 52, z: -50, rotY: 0 });
  const fs2 = createFuelStation({ x: -53, z: -18, rotY: Math.PI / 2 });
  [fs1, fs2].forEach((fs) => { zCap.group.add(fs.group); zCap.colliders.push(fs.bounds); fuelStations.push(fs); });

  const rg1 = createRepairGarage({ x: 18, z: 54, rotY: Math.PI });
  const rg2 = createRepairGarage({ x: -178, z: -14, rotY: Math.PI / 2 });
  zCap.group.add(rg1.group);
  zCap.colliders.push(rg1.bounds);
  zTrack.group.add(rg2.group);
  zTrack.colliders.push(rg2.bounds);
  repairGarages.push(rg1, rg2);

  // Capital Skyscrapers & Villas
  [
    { x: -53, z: 52, w: 12, h: 28, d: 12, wallMap: tex.brick, wallColor: 0xd9b89c, kind: 'skyscraper', doorZSide: -1, signLabel: 'Meridian Skyscraper' },
    { x: 53, z: -18, w: 12.5, h: 40, d: 12.5, wallMap: tex.plaster, wallColor: 0xbfd3e0, kind: 'skyscraper', doorZSide: -1, signLabel: 'Caspian Spire Tower' },
    { x: 53, z: 52, w: 10, h: 5.5, d: 8, wallMap: tex.plaster, wallColor: 0xf1dec2, roofColor: 0x3b6e7c, kind: 'house', doorZSide: -1, signLabel: 'Harbor Villa' },
    { x: -18, z: -53, w: 10, h: 5.4, d: 8, wallMap: tex.brick, wallColor: 0xe2c7b3, roofColor: 0x475569, kind: 'house', doorZSide: 1, signLabel: 'Alpine Gate Villa' },
  ].forEach((cfg) => registerBuilding(cfg, null, null, zCap));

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

  // === 4 INTER-CITY BORDER CHECKPOINTS (PASSPORT CONTROL) ===
  const borderGates = [
    createBorderGate({ x: -112, z: 0, rotY: Math.PI / 2, label: 'West Nurburg Border' }),
    createBorderGate({ x: 0, z: -102, rotY: 0, label: 'North Alpine Border' }),
    createBorderGate({ x: 0, z: 126, rotY: 0, label: 'South Sports Border' }),
    createBorderGate({ x: 96, z: 0, rotY: Math.PI / 2, label: 'East Harbor Border' }),
  ];
  borderGates.forEach((bg) => {
    scene.add(bg.group);
    bg.openAmt = 0;
    bg.verified = false;
  });

  // === CITY BUS STOPS ===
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
    const halo = makeGlowSprite(0xffd27d, 2.4, 0);
    halo.position.set(0, 4.3, 0.74);
    lg.add(halo);
    const pool = new T.Mesh(new T.CircleGeometry(3.6, 16), new T.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.09, 0.6);
    lg.add(pool);
    zCap.group.add(lg);
    zCap.colliders.push({ minX: lx - 0.32, maxX: lx + 0.32, minZ: lz - 0.32, maxZ: lz + 0.32 });
    streetLamps.push({ bulbMat, poolMat: pool.material, haloMat: halo.material });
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
  const paletteByTheme = {
    harbor: { walls: [0xfef3c7, 0xe0f2fe, 0xf1f5f9], roof: 0x0284c7, tree: 'cherry' },
    racing: { walls: [0xe2e8f0, 0xfee2e2, 0x334155], roof: 0xef4444, tree: 'pine' },
    sports: { walls: [0xd1fae5, 0xf1f5f9, 0xbae6fd], roof: 0x10b981, tree: 'oak' },
    alpine: { walls: [0xf1dec2, 0xe2e8f0, 0xd9b89c], roof: 0x334155, tree: 'pine' },
    airport: { walls: [0xe2e8f0, 0xcbd5e1, 0xbae6fd], roof: 0x0369a1, tree: 'oak' },
    resort: { walls: [0xfef08a, 0xffedd5, 0xfce7f3], roof: 0xea580c, tree: 'cherry' },
    tech: { walls: [0xcbd5e1, 0xdbeafe, 0x94a3b8], roof: 0x1e293b, tree: 'oak' },
    canyon: { walls: [0xfed7aa, 0xfecaca, 0xe7d2a2], roof: 0x9a3412, tree: 'oak' },
    forest: { walls: [0xe6d5c3, 0xd9f99d, 0xf4e8d1], roof: 0x166534, tree: 'pine' },
    airfield: { walls: [0xfef3c7, 0xe2e8f0, 0xdbeafe], roof: 0x854d0e, tree: 'oak' },
    modern: { walls: [0xe0e7ff, 0xf1f5f9, 0xfae8ff], roof: 0x4338ca, tree: 'cherry' },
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

    // Build 6-8 Full City Blocks (Towers, Skyscrapers, Houses, Plazas) around each city
    const blockOffsets = [
      [-22, -22], [22, -22], [-22, 22], [22, 22],
      [-60, -22], [60, 22], [-22, 60], [22, -60],
    ];
    blockOffsets.forEach(([bx, bz], bIdx) => {
      if (city.id === 'sports' && Math.abs(bx) < 35 && Math.abs(bz) < 35) return; // keep stadium center clear
      if (city.id === 'skyport' && bx > 10) return; // keep airport runway clear
      if (city.id === 'timberpeak' && bz > -30) return; // keep mountain road clear
      if (city.id === 'nurburg' && Math.hypot(bx, bz) < 80) return; // keep race track clear

      const isSky = (bIdx === 0 && idx % 3 === 0);
      const isTower = isSky || (bIdx + idx) % 2 === 0;
      registerBuilding({
        x: city.cx + bx,
        z: city.cz + bz,
        w: isTower ? 12 : 10,
        h: isSky ? 26 + (idx % 10) : isTower ? 12 + ((bIdx * 3) % 9) : 5.2,
        d: isTower ? 11 : 8.2,
        wallMap: bIdx % 2 === 0 ? tex.plaster : tex.brick,
        wallColor: pal.walls[bIdx % pal.walls.length],
        roofColor: pal.roof,
        kind: isSky ? 'skyscraper' : isTower ? 'tower' : 'house',
        doorZSide: bz < 0 ? 1 : -1,
        signLabel: `${city.name} Block`,
      }, null, null, zObj, yBase);
    });

    // Every satellite city also gets trees & streetlights + Fuel or Repair station!
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const tx = city.cx + Math.cos(ang) * 52;
      const tz = city.cz + Math.sin(ang) * 52;
      if (city.id === 'skyport' && tx > 262) continue;
      if (city.id === 'timberpeak') continue;
      addVoxelTree(tx, tz, pal.tree, 1.05, zObj, yBase);
    }

    if (idx % 3 === 1 && city.id !== 'nurburg' && city.id !== 'timberpeak') {
      const fs = createFuelStation({ x: city.cx + 22, z: city.cz - 22, rotY: 0 });
      fs.group.position.y = yBase;
      zObj.group.add(fs.group);
      zObj.colliders.push(fs.bounds);
      fuelStations.push(fs);
    } else if (idx % 3 === 2 && city.id !== 'skyport' && city.id !== 'timberpeak') {
      const rg = createRepairGarage({ x: city.cx - 22, z: city.cz + 22, rotY: Math.PI });
      rg.group.position.y = yBase;
      zObj.group.add(rg.group);
      zObj.colliders.push(rg.bounds);
      repairGarages.push(rg);
    }

    if (city.id === 'goldfield') {
      // Regional Airstrip in Goldfield Plains (440, -540)
      addBox(zObj.group, 18, 0.08, 140, stdMat(0x272d34, 0.85, 0.06, tex.runway), city.cx + 38, 0.05, city.cz, false);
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

  // Alpine Pine Forest on Timberpeak Mountains
  for (let i = 0; i < 24; i++) {
    const mx = -115 + ((i * 37) % 210);
    const mz = -108 - ((i * 29) % 110);
    if (Math.abs(mx - mountainRoadX(mz)) < 11) continue;
    addVoxelTree(mx, mz, 'pine', 1.2 + (i % 3) * 0.18, zoneById.timberpeak);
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
      vx: 0,
      vz: 0,
      steerAngle: 0,
      driftAngle: 0,
      doorOpen: 0,
      nitro: 100,
      fuel: 100,
      health: 100,
      wrecked: false,
      hitCd: 0,
      occupied: false,
    });
  }

  // Capital Showcase Fleet (every requested car type parked within easy reach!)
  spawnDrivableCar({ color: 0x3b4d3b, variant: 'g6x6', name: 'Mercedes G63 AMG 6x6', maxSpeed: 25 }, -9.5, 6.8, Math.PI / 2);
  spawnDrivableCar({ color: 0xf8fafc, variant: 'koenigsegg', name: 'Koenigsegg Jesko', maxSpeed: 34 }, -9.5, -13.5, Math.PI / 2);
  spawnDrivableCar({ color: 0xf97316, variant: 'mclaren', name: 'McLaren 720S', maxSpeed: 31 }, -28, 7.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0xfacc15, variant: 'taxi', name: 'Metro Cab #07', maxSpeed: 24 }, 8.5, 9.5, 0);
  spawnDrivableCar({ color: 0xd97706, variant: 'jeep', name: 'Trailblazer Jeep', maxSpeed: 22 }, 9.5, -11.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0x1e293b, variant: 'suv', name: 'Apex Luxury SUV', maxSpeed: 24 }, 28, -9.5, 0);
  spawnDrivableCar({ color: 0x0284c7, variant: 'monster', name: 'Colossus Monster Truck', maxSpeed: 21 }, -8.5, -42, Math.PI);
  spawnDrivableCar({ color: 0x2563eb, variant: 'sedan', name: 'Urban Cruiser Sedan', maxSpeed: 23 }, 42, 6.5, -Math.PI / 2);
  spawnDrivableCar({ color: 0xdc2626, variant: 'f1', name: 'Formula 1 GP Racer', maxSpeed: 36 }, -156, 12, 0);
  // Go-Karts parked in Apex Karting Arena pit lane (-118, 108)!
  spawnDrivableCar({ color: 0xef4444, variant: 'kart', name: 'Apex Turbo Go-Kart #1', maxSpeed: 19.5 }, -112, 126, Math.PI / 2);
  spawnDrivableCar({ color: 0x22c55e, variant: 'kart', name: 'Emerald Pro Go-Kart #2', maxSpeed: 19.5 }, -106, 126, Math.PI / 2);
  // Drivable City Transit Bus
  spawnDrivableCar({ color: 0x0284c7, variant: 'bus', name: 'MetroBus #01 Coach', maxSpeed: 18 }, 28, 8.5, 0);
  // Extra cars in outer cities
  spawnDrivableCar({ color: 0x10b981, variant: 'jeep', name: 'Canyon Jeep 4x4', maxSpeed: 22 }, -495, 240, 0);
  spawnDrivableCar({ color: 0xef4444, variant: 'mclaren', name: 'Sunvale McLaren', maxSpeed: 31 }, 460, 232, Math.PI / 2);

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

  // === DRIVEABLE SHIPS & YACHTS IN MARINA & ISLANDS ===
  const ships = [];
  function spawnShip(opts, x, z, rotY) {
    const sh = createShip(opts);
    sh.group.position.set(x, 0.1, z);
    sh.group.rotation.y = rotY;
    scene.add(sh.group);
    ships.push({ ...sh, x, y: 0.1, z, heading: rotY, speed: 0, occupied: false });
  }
  spawnShip({ variant: 'yacht', color: 0xf8fafc, stripe: 0x0284c7, name: 'Oceanic Breeze Yacht', maxSpeed: 21 }, 126, 35, Math.PI / 2);
  spawnShip({ variant: 'ship', color: 0x1e293b, stripe: 0xf59e0b, name: 'Novaterra Explorer Ship', maxSpeed: 17 }, 132, 46, Math.PI / 3);
  spawnShip({ variant: 'yacht', color: 0xfef08a, stripe: 0xdc2626, name: 'Emerald Mariner', maxSpeed: 21 }, 168, 12, -Math.PI / 2);
  spawnShip({ variant: 'yacht', color: 0xe0f2fe, stripe: 0x10b981, name: 'Palm Breeze Cruiser', maxSpeed: 21 }, 268, 165, -Math.PI / 2);
  spawnShip({ variant: 'ship', color: 0xf8fafc, stripe: 0x6366f1, name: 'Coral Explorer Vessel', maxSpeed: 17 }, 606, 140, -Math.PI / 2);

  // === FLYABLE AIRPLANES (Parked at Skyport Aero, Emerald Port & Goldfield!) ===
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
  spawnFlyablePlane({ jet: true, color: 0xf8fafc, stripe: 0x0284c7, name: 'Supersonic SkyJet', maxSpeed: 56 }, 280, -290, 0);
  spawnFlyablePlane({ jet: false, color: 0xfef08a, stripe: 0xdc2626, name: 'Cessna Skyhawk Prop', maxSpeed: 36 }, 280, -205, Math.PI);
  spawnFlyablePlane({ jet: false, color: 0x38bdf8, stripe: 0x0f172a, name: 'Harbor Bush Plane', maxSpeed: 37 }, 215, 52, Math.PI / 2);
  spawnFlyablePlane({ jet: true, color: 0xfef2f2, stripe: 0xdc2626, name: 'Crimson Aero Jet', maxSpeed: 56 }, 478, -575, 0);

  // === AI TRAFFIC CARS + COMMUTER TRANSIT BUSES ===
  const trafficCars = [];
  const outerWaypoints = [new T.Vector3(38.2, 0, -38.2), new T.Vector3(38.2, 0, 38.2), new T.Vector3(-38.2, 0, 38.2), new T.Vector3(-38.2, 0, -38.2)];
  const innerWaypoints = [new T.Vector3(2.2, 0, -34), new T.Vector3(2.2, 0, 34), new T.Vector3(-2.2, 0, 34), new T.Vector3(-2.2, 0, -34)];
  const wideWaypoints = [new T.Vector3(74.2, 0, -70), new T.Vector3(74.2, 0, 70), new T.Vector3(-70, 0, 70), new T.Vector3(-70, 0, -70)];
  [
    { color: 0xf97316, variant: 'sedan', loop: 'outer', idx: 0, speed: 9.5 },
    { color: 0x6366f1, variant: 'suv', loop: 'outer', idx: 2, speed: 9.0 },
    { color: 0xeab308, variant: 'taxi', loop: 'inner', idx: 1, speed: 9.2 },
    { color: 0x06b6d4, variant: 'jeep', loop: 'wide', idx: 0, speed: 10.5 },
    // City Transit Buses stopping for work commuters!
    { color: 0xf59e0b, variant: 'bus', loop: 'outer', idx: 1, speed: 8.4, isBus: true },
    { color: 0x2563eb, variant: 'bus', loop: 'inner', idx: 3, speed: 8.2, isBus: true },
  ].forEach((sp) => {
    const wps = sp.loop === 'outer' ? outerWaypoints : sp.loop === 'wide' ? wideWaypoints : innerWaypoints;
    const car = createCar({ color: sp.color, variant: sp.variant, name: sp.isBus ? 'City Transit Bus' : 'City Traffic' });
    const startPos = wps[sp.idx].clone();
    car.group.position.copy(startPos);
    scene.add(car.group);
    trafficCars.push({ ...car, wps, targetIdx: (sp.idx + 1) % wps.length, x: startPos.x, z: startPos.z, heading: 0, maxSpeed: sp.speed, curSpeed: sp.speed, isBus: !!sp.isBus, stopTimer: 0 });
  });

  // === CITIZENS & AUTONOMOUS STREET ROBOTS (AUTO-DODGE CARS!) ===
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
  ];
  npcDefs.forEach((d, idx) => {
    const ch = d.type === 'robot'
      ? createRobot({ color: d.color, accent: d.accent, role: 'civic' })
      : createCharacter({ gender: d.gender, shirt: d.shirt, hair: d.hair, backpack: idx % 4 === 0 });
    ch.group.position.set(d.x, 0, d.z);
    scene.add(ch.group);
    npcs.push({ ...ch, name: d.name, role: d.role, homeX: d.x, homeZ: d.z, x: d.x, z: d.z, vx: 0, vz: 0, heading: idx * 1.1, walkAngle: idx * 1.4, turnTimer: 1 + (idx % 3), dodging: false });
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
      if (c.wrecked) {
        c.headlightMatL.emissiveIntensity = 0;
        c.headlightMatR.emissiveIntensity = 0;
        c.beamMat.opacity = 0;
        if (c.headGlowL) c.headGlowL.material.opacity = 0;
        if (c.headGlowR) c.headGlowR.material.opacity = 0;
        if (c.tailGlowL) c.tailGlowL.material.opacity = hazardBlink ? 0.52 : 0.06;
        if (c.tailGlowR) c.tailGlowR.material.opacity = hazardBlink ? 0.52 : 0.06;
        if (c.hazardMat) c.hazardMat.emissiveIntensity = hazardBlink ? 2.2 : 0.05;
        if (Math.random() < 0.22 && Math.hypot(c.x - camCenterX, c.z - camCenterZ) < 120) {
          const sy = Math.sin(c.heading);
          const cy = Math.cos(c.heading);
          spawnParticle(c.x + sy * 1.5, c.y + 0.95, c.z + cy * 1.5, (Math.random() - 0.5) * 0.4, 1.55, (Math.random() - 0.5) * 0.4, 0x26292e, 0.85, 0.88);
        }
      } else {
        if (c.hazardMat) c.hazardMat.emissiveIntensity = 0;
        const lightsOn = c.occupied || lampOn > 0.2;
        const hlInt = lightsOn ? (0.45 + lampOn * 1.2) : 0.12;
        const haloOp = lightsOn ? (0.16 + lampOn * 0.44) : 0;
        if (c.headlightMatL) c.headlightMatL.emissiveIntensity = c.brokenHL ? 0 : hlInt;
        if (c.headlightMatR) c.headlightMatR.emissiveIntensity = c.brokenHR ? 0 : hlInt;
        if (c.headGlowL) c.headGlowL.material.opacity = c.brokenHL ? 0 : haloOp;
        if (c.headGlowR) c.headGlowR.material.opacity = c.brokenHR ? 0 : haloOp;
        const tailOp = c.occupied ? 0.35 + lampOn * 0.3 : lampOn * 0.25;
        if (c.tailGlowL) c.tailGlowL.material.opacity = tailOp;
        if (c.tailGlowR) c.tailGlowR.material.opacity = tailOp;
        c.beamMat.opacity = (c.brokenHL && c.brokenHR) ? 0 : (c.occupied ? (0.04 + lampOn * 0.16) : lampOn * 0.08);
      }
    }
    for (const tc of trafficCars) {
      const tcHl = 0.4 + lampOn * 1.2;
      if (tc.headlightMatL) tc.headlightMatL.emissiveIntensity = tcHl;
      if (tc.headlightMatR) tc.headlightMatR.emissiveIntensity = tcHl;
      if (tc.headGlowL) tc.headGlowL.material.opacity = lampOn * 0.45;
      if (tc.headGlowR) tc.headGlowR.material.opacity = lampOn * 0.45;
      if (tc.tailGlowL) tc.tailGlowL.material.opacity = 0.18 + lampOn * 0.28;
      if (tc.tailGlowR) tc.tailGlowR.material.opacity = 0.18 + lampOn * 0.28;
      tc.beamMat.opacity = lampOn * 0.12;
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
      if (tc.stopTimer > 0) {
        tc.stopTimer -= dt;
        tc.curSpeed = T.MathUtils.lerp(tc.curSpeed, 0, Math.min(1, dt * 5));
        tc.taillightMat.emissiveIntensity = 1.6;
        continue;
      }

      const target = tc.wps[tc.targetIdx];
      const dx = target.x - tc.x;
      const dz = target.z - tc.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.8) {
        tc.targetIdx = (tc.targetIdx + 1) % tc.wps.length;
        if (tc.isBus) tc.stopTimer = 2.6; // Buses stop at stations for commuters!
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
      tc.x += fwdX * tc.curSpeed * dt;
      tc.z += fwdZ * tc.curSpeed * dt;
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
      if (Math.abs(c.speed) > 0.7 || c.occupied) {
        _activeVehicles.push({ x: c.x, z: c.z, vx: Math.sin(c.heading) * c.speed, vz: Math.cos(c.heading) * c.speed, speed: Math.abs(c.speed) });
      }
    }
    for (const tc of trafficCars) {
      if (tc.curSpeed > 0.7) {
        _activeVehicles.push({ x: tc.x, z: tc.z, vx: Math.sin(tc.heading) * tc.curSpeed, vz: Math.cos(tc.heading) * tc.curSpeed, speed: tc.curSpeed });
      }
    }

    const nearCols = zCap.colliders;
    for (const n of npcs) {
      let dodgeX = 0;
      let dodgeZ = 0;
      let panic = false;
      for (const v of _activeVehicles) {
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
      const moveSpeed = panic ? 8.2 : 1.5;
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
          if (Math.hypot(hdx, hdz) > 10) n.walkAngle = Math.atan2(hdx, hdz) + (Math.random() - 0.5) * 0.8;
          else n.walkAngle += (Math.random() - 0.5) * 1.8;
        }
        n.vx = Math.sin(n.walkAngle) * moveSpeed;
        n.vz = Math.cos(n.walkAngle) * moveSpeed;
        n.heading = n.walkAngle;
      }

      const nextX = T.MathUtils.clamp(n.x + n.vx * dt, -76, 76);
      const nextZ = T.MathUtils.clamp(n.z + n.vz * dt, -76, 76);
      let blocked = false;
      for (const b of nearCols) {
        if (nextX > b.minX - 0.4 && nextX < b.maxX + 0.4 && nextZ > b.minZ - 0.4 && nextZ < b.maxZ + 0.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) { n.x = nextX; n.z = nextZ; }
      else n.walkAngle += Math.PI * 0.7;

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
    ships,
    flyablePlanes,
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
    getDistrictName,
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
