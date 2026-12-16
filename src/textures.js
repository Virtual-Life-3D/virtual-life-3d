// Realistic procedural PBR surface & bump textures for Three.js (zero external 404 assets)
export function createTextures(T, renderer) {
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 4;

  function makeCanvas(size = 256) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return [c, c.getContext('2d')];
  }

  function finishTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
    const tex = new T.CanvasTexture(canvas);
    if (isColor) {
      if ('colorSpace' in tex && T.SRGBColorSpace) {
        tex.colorSpace = T.SRGBColorSpace;
      } else if (T.sRGBEncoding) {
        tex.encoding = T.sRGBEncoding;
      }
    }
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.anisotropy = Math.min(maxAniso, 6);
    tex.needsUpdate = true;
    return tex;
  }

  function seeded(n) {
    let s = n % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  // 1. Natural Organic Grass Turf (smooth multi-tone meadow blades, no blocky pixels)
  const grass = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(101);
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#5a8f49');
    grad.addColorStop(0.5, '#649a50');
    grad.addColorStop(1, '#548744');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 45; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const r = 18 + rng() * 34;
      const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, rng() > 0.5 ? 'rgba(118,168,78,0.28)' : 'rgba(62,104,46,0.25)');
      rg.addColorStop(1, 'rgba(90,143,73,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine directional grass blades
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 1600; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const len = 4 + rng() * 6;
      const lean = (rng() - 0.5) * 3;
      const shade = rng();
      ctx.strokeStyle = shade > 0.7
        ? 'rgba(154, 198, 98, 0.36)'
        : shade > 0.35
          ? 'rgba(72, 122, 54, 0.42)'
          : 'rgba(116, 152, 74, 0.32)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lean, y - len);
      ctx.stroke();
    }
    return finishTex(c, 320, 320, true);
  })();

  // 2. Realistic Aggregate Asphalt Road
  const asphalt = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(202);
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle tire wear tracks along Y
    const wearL = ctx.createLinearGradient(56, 0, 106, 0);
    wearL.addColorStop(0, 'rgba(30,34,38,0)');
    wearL.addColorStop(0.5, 'rgba(22,25,29,0.34)');
    wearL.addColorStop(1, 'rgba(30,34,38,0)');
    ctx.fillStyle = wearL;
    ctx.fillRect(56, 0, 50, 256);

    const wearR = ctx.createLinearGradient(150, 0, 200, 0);
    wearR.addColorStop(0, 'rgba(30,34,38,0)');
    wearR.addColorStop(0.5, 'rgba(22,25,29,0.34)');
    wearR.addColorStop(1, 'rgba(30,34,38,0)');
    ctx.fillStyle = wearR;
    ctx.fillRect(150, 0, 50, 256);

    for (let i = 0; i < 4200; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const v = 34 + Math.floor(rng() * 38);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    return finishTex(c, 4, 32, true);
  })();

  // 3. Architectural Travertine / Sidewalk Pavers
  const cobble = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(303);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(0, 0, 256, 256);
    const tile = 64;
    for (let y = 0; y < 256; y += tile) {
      const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
      for (let x = -tile; x < 256; x += tile) {
        const px = x + offset;
        const base = 178 + Math.floor(rng() * 20);
        const g = ctx.createLinearGradient(px, y, px + tile, y + tile);
        g.addColorStop(0, `rgb(${base + 8},${base + 6},${base + 2})`);
        g.addColorStop(1, `rgb(${base - 8},${base - 9},${base - 12})`);
        ctx.fillStyle = g;
        ctx.fillRect(px + 2, y + 2, tile - 4, tile - 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 2.5, y + 2.5, tile - 5, tile - 5);
      }
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,48,56,0.08)';
      ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    return finishTex(c, 10, 10, true);
  })();

  // 4. Realistic Architectural Clay Brick
  const brick = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(404);
    ctx.fillStyle = '#cfc7bc';
    ctx.fillRect(0, 0, 256, 256);
    const bw = 42;
    const bh = 18;
    for (let row = 0; row * bh < 256; row++) {
      const y = row * bh;
      const off = row % 2 === 0 ? 0 : bw / 2;
      for (let x = -bw; x < 256; x += bw) {
        const r = 152 + Math.floor(rng() * 34);
        const g = 82 + Math.floor(rng() * 22);
        const b = 64 + Math.floor(rng() * 18);
        const grad = ctx.createLinearGradient(x + off, y, x + off, y + bh);
        grad.addColorStop(0, `rgb(${r + 8},${g + 6},${b + 4})`);
        grad.addColorStop(1, `rgb(${r - 12},${g - 10},${b - 8})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + off + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
    return finishTex(c, 2, 2, true);
  })();

  // 5. Realistic Natural Wood Planks with Organic Grain
  const woodPlanks = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(505);
    ctx.fillStyle = '#7c5335';
    ctx.fillRect(0, 0, 256, 256);
    const ph = 32;
    for (let y = 0; y < 256; y += ph) {
      const v = Math.floor((rng() - 0.5) * 18);
      const grad = ctx.createLinearGradient(0, y, 0, y + ph);
      grad.addColorStop(0, `rgb(${154 + v},${108 + v},${68 + Math.floor(v * 0.6)})`);
      grad.addColorStop(1, `rgb(${136 + v},${92 + v},${56 + Math.floor(v * 0.6)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, y + 1, 256, ph - 2);
      ctx.fillStyle = 'rgba(42,24,10,0.45)';
      ctx.fillRect(0, y + ph - 1.5, 256, 1.5);
      const joint = Math.floor(rng() * 220) + 16;
      ctx.fillRect(joint, y, 1.5, ph);
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = 'rgba(78,42,18,0.22)';
        ctx.lineWidth = 1;
        const gy = y + 3 + rng() * (ph - 6);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(85, gy + (rng() - 0.5) * 4, 170, gy + (rng() - 0.5) * 4, 256, gy);
        ctx.stroke();
      }
    }
    return finishTex(c, 3, 3, true);
  })();

  // 6. Architectural Slate / Ceramic Roof Shingles
  const roof = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(606);
    ctx.fillStyle = '#523430';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) {
      const off = ((y / 24) % 2) * 16;
      for (let x = -32; x < 256; x += 32) {
        const d = Math.floor(rng() * 20);
        const grad = ctx.createLinearGradient(0, y, 0, y + 24);
        grad.addColorStop(0, `rgb(${124 + d},${66 + Math.floor(d * 0.6)},${56 + Math.floor(d * 0.5)})`);
        grad.addColorStop(1, `rgb(${88 + d},${44 + Math.floor(d * 0.5)},${38 + Math.floor(d * 0.4)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + off + 1, y + 1, 30, 22);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x + off, y + 22, 32, 2);
      }
    }
    return finishTex(c, 2, 2, true);
  })();

  // 7. Interior Marble Floor Tile
  const marbleTile = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(707);
    ctx.fillStyle = '#d8dee3';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        const alt = ((x / 64) + (y / 64)) % 2 === 0;
        const base = alt ? 240 : 220;
        ctx.fillStyle = `rgb(${base},${base + 1},${base + 4})`;
        ctx.fillRect(x + 1.5, y + 1.5, 61, 61);
        ctx.strokeStyle = 'rgba(130,145,160,0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 10 + rng() * 40);
        ctx.quadraticCurveTo(x + 32, y + 12 + rng() * 40, x + 58, y + 8 + rng() * 46);
        ctx.stroke();
      }
    }
    return finishTex(c, 5, 5, true);
  })();

  // 8. Natural Botanical Foliage Canopy (smooth dappled leaves, zero Minecraft pixels!)
  const leaves = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(808);
    ctx.fillStyle = '#33693a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 380; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const rx = 5 + rng() * 9;
      const ry = 3.5 + rng() * 5.5;
      const ang = rng() * Math.PI * 2;
      const v = rng();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = v > 0.65
        ? `rgba(${92 + Math.floor(v * 35)}, ${158 + Math.floor(v * 36)}, ${72 + Math.floor(v * 20)}, 0.85)`
        : v > 0.25
          ? `rgba(${56 + Math.floor(v * 24)}, ${118 + Math.floor(v * 30)}, ${56 + Math.floor(v * 18)}, 0.85)`
          : 'rgba(32, 74, 38, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return finishTex(c, 1.5, 1.5, true);
  })();

  // 9. Realistic Organic Tree Bark with Fissures
  const bark = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(909);
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#5a3f28');
    grad.addColorStop(0.5, '#684a30');
    grad.addColorStop(1, '#523924');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 180; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const h = 24 + rng() * 70;
      ctx.strokeStyle = rng() > 0.35 ? 'rgba(36,22,12,0.48)' : 'rgba(130,98,66,0.34)';
      ctx.lineWidth = 1.5 + rng() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rng() - 0.5) * 6, y + h * 0.5, x + (rng() - 0.5) * 4, y + h);
      ctx.stroke();
    }
    return finishTex(c, 1, 2, true);
  })();

  // 10. Architectural Stucco Plaster
  const plaster = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(1010);
    ctx.fillStyle = '#ece5d8';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const s = 2 + rng() * 5;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(140,130,115,0.1)';
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
    return finishTex(c, 2, 2, true);
  })();

  // 11. Race Track Asphalt + Red/White FIA Kerbs
  const raceTrack = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(1111);
    ctx.fillStyle = '#262b31';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2800; i++) {
      const x = 26 + rng() * 204;
      const y = rng() * 256;
      const v = 34 + Math.floor(rng() * 26);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
      ctx.fillRect(x, y, 2, 2);
    }
    for (let y = 0; y < 256; y += 64) {
      const isRed = (y / 64) % 2 === 0;
      ctx.fillStyle = isRed ? '#dc2626' : '#f8fafc';
      ctx.fillRect(0, y, 22, 64);
      ctx.fillRect(234, y, 22, 64);
    }
    ctx.fillStyle = 'rgba(248,250,252,0.5)';
    ctx.fillRect(124, 16, 8, 84);
    ctx.fillRect(124, 144, 8, 84);
    return finishTex(c, 1, 46, true);
  })();

  // 12. Stadium Pitch Turf with Crisp Lines
  const pitchTurf = (() => {
    const [c, ctx] = makeCanvas(256);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2e8b47' : '#26783c';
      ctx.fillRect(i * 32, 0, 32, 256);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.beginPath();
    ctx.moveTo(128, 8);
    ctx.lineTo(128, 248);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 128, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(8, 72, 34, 112);
    ctx.strokeRect(214, 72, 34, 112);
    return finishTex(c, 1, 1, true);
  })();

  // 13. Checkered Start/Finish Line
  const checkered = (() => {
    const [c, ctx] = makeCanvas(128);
    for (let y = 0; y < 128; y += 32) {
      for (let x = 0; x < 128; x += 32) {
        ctx.fillStyle = ((x / 32 + y / 32) % 2 === 0) ? '#ffffff' : '#111827';
        ctx.fillRect(x, y, 32, 32);
      }
    }
    return finishTex(c, 4, 1, true);
  })();

  // 14. Airport Runway Tarmac
  const runway = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(1414);
    ctx.fillStyle = '#23282e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const v = 30 + Math.floor(rng() * 24);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.5)`;
      ctx.fillRect(rng() * 256, rng() * 256, 2, 2);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 0, 6, 256);
    ctx.fillRect(242, 0, 6, 256);
    ctx.fillRect(122, 20, 12, 92);
    ctx.fillRect(122, 144, 12, 92);
    return finishTex(c, 1, 14, true);
  })();

  // 15. Ocean Ripple Bump Map (Linear Data Map for realistic water surface shimmer)
  const waterBump = (() => {
    const [c, ctx] = makeCanvas(256);
    const rng = seeded(1515);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 95; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const rx = 18 + rng() * 34;
      const ry = 6 + rng() * 14;
      const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
      g.addColorStop(0, rng() > 0.5 ? 'rgba(235,235,235,0.42)' : 'rgba(40,40,40,0.42)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.translate(-x, -y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return finishTex(c, 28, 28, false);
  })();

  // 16. Soft Radial Light Halo Texture (GTA Headlight, Taillight & Streetlamp Bloom)
  const glowTex = (() => {
    const [c, ctx] = makeCanvas(128);
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return finishTex(c, 1, 1, true);
  })();

  // 17. Procedural Sky & Horizon PMREM Environment Map (GTA-style Metallic/Clearcoat Car Reflections)
  let envMap = null;
  if (T.PMREMGenerator) {
    const pmrem = new T.PMREMGenerator(renderer);
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x6daed8);

    const zenithPanel = new T.Mesh(
      new T.PlaneGeometry(54, 54),
      new T.MeshBasicMaterial({ color: 0xfff8ea, side: T.DoubleSide })
    );
    zenithPanel.position.set(0, 18, 0);
    zenithPanel.rotation.x = Math.PI / 2;
    envScene.add(zenithPanel);

    // Horizon warm sun bounce strip for sleek side-door reflections on clearcoat cars
    const horizonRing = new T.Mesh(
      new T.CylinderGeometry(24, 24, 9, 16, 1, true),
      new T.MeshBasicMaterial({ color: 0xdbeafe, side: T.BackSide })
    );
    horizonRing.position.set(0, 2, 0);
    envScene.add(horizonRing);

    const groundPanel = new T.Mesh(
      new T.PlaneGeometry(54, 54),
      new T.MeshBasicMaterial({ color: 0x2f3a36, side: T.DoubleSide })
    );
    groundPanel.position.set(0, -10, 0);
    groundPanel.rotation.x = Math.PI / 2;
    envScene.add(groundPanel);

    const warmSunPanel = new T.Mesh(
      new T.PlaneGeometry(22, 14),
      new T.MeshBasicMaterial({ color: 0xffdfab, side: T.DoubleSide })
    );
    warmSunPanel.position.set(-18, 9, 14);
    warmSunPanel.lookAt(0, 0, 0);
    envScene.add(warmSunPanel);

    const coolSkyPanel = new T.Mesh(
      new T.PlaneGeometry(24, 14),
      new T.MeshBasicMaterial({ color: 0x7ec4f2, side: T.DoubleSide })
    );
    coolSkyPanel.position.set(18, 10, -14);
    coolSkyPanel.lookAt(0, 0, 0);
    envScene.add(coolSkyPanel);

    envMap = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  }

  return {
    grass,
    asphalt,
    cobble,
    brick,
    woodPlanks,
    roof,
    marbleTile,
    leaves,
    bark,
    plaster,
    raceTrack,
    pitchTurf,
    checkered,
    runway,
    waterBump,
    glowTex,
    envMap,
  };
}
