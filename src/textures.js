// Procedural voxel & realistic surface textures for Three.js (zero external 404 assets)
export function createTextures(T, renderer) {
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 4;

  function makeCanvas(size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return [c, c.getContext('2d')];
  }

  function finishTex(canvas, repeatX = 1, repeatY = 1, pixelArt = true) {
    const tex = new T.CanvasTexture(canvas);
    if ('colorSpace' in tex && T.SRGBColorSpace) {
      tex.colorSpace = T.SRGBColorSpace;
    } else if (T.sRGBEncoding) {
      tex.encoding = T.sRGBEncoding;
    }
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (pixelArt) {
      tex.magFilter = T.NearestFilter;
      tex.minFilter = T.LinearMipmapLinearFilter;
    }
    tex.anisotropy = Math.min(maxAniso, 8);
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

  // 1. Voxel Grass
  const grass = (() => {
    const [c, ctx] = makeCanvas(64);
    const rng = seeded(101);
    const step = 4;
    for (let y = 0; y < 64; y += step) {
      for (let x = 0; x < 64; x += step) {
        const v = rng();
        const g = 148 + Math.floor(v * 34);
        const r = 88 + Math.floor(v * 24);
        const b = 72 + Math.floor(v * 18);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, step, step);
        if (rng() > 0.84) {
          ctx.fillStyle = 'rgba(210, 232, 130, 0.28)';
          ctx.fillRect(x, y, step, step);
        }
      }
    }
    return finishTex(c, 340, 340, true);
  })();

  // 2. Asphalt Road
  const asphalt = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(202);
    ctx.fillStyle = '#333940';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const d = Math.floor((rng() - 0.5) * 20);
        const v = 54 + d;
        ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    return finishTex(c, 4, 32, false);
  })();

  // 3. Cobblestone / Sidewalk Plaza
  const cobble = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(303);
    ctx.fillStyle = '#9aa2a6';
    ctx.fillRect(0, 0, 128, 128);
    const tile = 32;
    for (let y = 0; y < 128; y += tile) {
      for (let x = 0; x < 128; x += tile) {
        const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
        const px = (x + offset) % 128;
        const shade = 165 + Math.floor(rng() * 32);
        ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
        ctx.fillRect(px + 2, y + 2, tile - 4, tile - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(px + 2, y + 2, tile - 4, 3);
        ctx.fillStyle = 'rgba(30,40,48,0.22)';
        ctx.fillRect(px + 2, y + tile - 5, tile - 4, 3);
      }
    }
    return finishTex(c, 10, 10, true);
  })();

  // 4. Brick Wall
  const brick = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(404);
    ctx.fillStyle = '#c8bfb3';
    ctx.fillRect(0, 0, 128, 128);
    const bw = 32;
    const bh = 16;
    for (let y = 0; y < 128; y += bh) {
      const off = (y / bh) % 2 === 0 ? 0 : bw / 2;
      for (let x = -bw; x < 128; x += bw) {
        const r = 165 + Math.floor(rng() * 35);
        const g = 86 + Math.floor(rng() * 24);
        const b = 68 + Math.floor(rng() * 20);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + off + 2, y + 2, bw - 3, bh - 3);
      }
    }
    return finishTex(c, 2, 2, true);
  })();

  // 5. Wood Planks
  const woodPlanks = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(505);
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, 0, 128, 128);
    const ph = 16;
    for (let y = 0; y < 128; y += ph) {
      const v = Math.floor((rng() - 0.5) * 20);
      ctx.fillStyle = `rgb(${156 + v},${110 + v},${68 + Math.floor(v * 0.6)})`;
      ctx.fillRect(0, y + 1, 128, ph - 2);
      ctx.fillStyle = 'rgba(55,32,16,0.35)';
      ctx.fillRect(0, y + ph - 1, 128, 1);
      const joint = Math.floor(rng() * 120);
      ctx.fillRect(joint, y, 2, ph);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = 'rgba(90,52,25,0.18)';
        ctx.fillRect(Math.floor(rng() * 110), y + 4 + Math.floor(rng() * 8), 16, 2);
      }
    }
    return finishTex(c, 3, 3, true);
  })();

  // 6. Roof Shingles
  const roof = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(606);
    ctx.fillStyle = '#6f3b32';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 16) {
        const d = Math.floor(rng() * 24);
        ctx.fillStyle = `rgb(${128 + d},${62 + Math.floor(d * 0.6)},${52 + Math.floor(d * 0.5)})`;
        ctx.fillRect(x + 1, y + 1, 14, 14);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y + 14, 16, 2);
      }
    }
    return finishTex(c, 2, 2, true);
  })();

  // 7. Interior Marble Tile
  const marbleTile = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(707);
    ctx.fillStyle = '#cfd6da';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 32) {
      for (let x = 0; x < 128; x += 32) {
        const alt = ((x / 32) + (y / 32)) % 2 === 0;
        const base = alt ? 236 : 212;
        const n = Math.floor(rng() * 8);
        ctx.fillStyle = `rgb(${base - n},${base - n + 2},${base - n + 5})`;
        ctx.fillRect(x + 1, y + 1, 30, 30);
      }
    }
    return finishTex(c, 5, 5, false);
  })();

  // 8. Voxel Leaves
  const leaves = (() => {
    const [c, ctx] = makeCanvas(64);
    const rng = seeded(808);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const v = rng();
        if (v > 0.14) {
          const g = 115 + Math.floor(v * 52);
          ctx.fillStyle = `rgb(${48 + Math.floor(v * 28)},${g},${56 + Math.floor(v * 24)})`;
        } else {
          ctx.fillStyle = '#2c5935';
        }
        ctx.fillRect(x, y, 8, 8);
      }
    }
    return finishTex(c, 1, 1, true);
  })();

  // 9. Tree Bark
  const bark = (() => {
    const [c, ctx] = makeCanvas(64);
    const rng = seeded(909);
    ctx.fillStyle = '#63462d';
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 4) {
      const shade = 72 + Math.floor(rng() * 34);
      ctx.fillStyle = `rgb(${shade + 20},${shade},${Math.floor(shade * 0.65)})`;
      ctx.fillRect(x, 0, 4, 64);
    }
    return finishTex(c, 1, 2, true);
  })();

  // 10. Building Plaster
  const plaster = (() => {
    const [c, ctx] = makeCanvas(64);
    const rng = seeded(1010);
    for (let y = 0; y < 64; y += 4) {
      for (let x = 0; x < 64; x += 4) {
        const v = 232 + Math.floor((rng() - 0.5) * 14);
        ctx.fillStyle = `rgb(${v},${v - 5},${v - 14})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }
    return finishTex(c, 2, 2, true);
  })();

  // 11. Race Track Asphalt + Red/White FIA Kerbs
  const raceTrack = (() => {
    const [c, ctx] = makeCanvas(128);
    const rng = seeded(1111);
    ctx.fillStyle = '#2b3036';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 14; x < 114; x += 2) {
        const d = Math.floor((rng() - 0.5) * 14);
        const v = 46 + d;
        ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Red & white kerbs on edges
    for (let y = 0; y < 128; y += 32) {
      const isRed = (y / 32) % 2 === 0;
      ctx.fillStyle = isRed ? '#dc2626' : '#f8fafc';
      ctx.fillRect(0, y, 12, 32);
      ctx.fillRect(116, y, 12, 32);
    }
    // Dashed center racing line
    ctx.fillStyle = 'rgba(248,250,252,0.45)';
    ctx.fillRect(62, 8, 4, 40);
    ctx.fillRect(62, 72, 4, 40);
    return finishTex(c, 1, 46, false);
  })();

  // 12. Stadium Pitch Turf with Stripes & Crisp Lines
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
    return finishTex(c, 1, 1, false);
  })();

  // 13. Checkered Start/Finish Line
  const checkered = (() => {
    const [c, ctx] = makeCanvas(64);
    for (let y = 0; y < 64; y += 16) {
      for (let x = 0; x < 64; x += 16) {
        ctx.fillStyle = ((x / 16 + y / 16) % 2 === 0) ? '#ffffff' : '#111827';
        ctx.fillRect(x, y, 16, 16);
      }
    }
    return finishTex(c, 4, 1, true);
  })();

  // 14. Airport Runway Tarmac
  const runway = (() => {
    const [c, ctx] = makeCanvas(128);
    ctx.fillStyle = '#252a30';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(4, 0, 3, 128);
    ctx.fillRect(121, 0, 3, 128);
    ctx.fillRect(61, 10, 6, 46);
    ctx.fillRect(61, 72, 6, 46);
    return finishTex(c, 1, 14, false);
  })();

  // 15. Procedural Studio/Sky Environment Map via PMREMGenerator
  let envMap = null;
  if (T.PMREMGenerator) {
    const pmrem = new T.PMREMGenerator(renderer);
    const envScene = new T.Scene();
    envScene.background = new T.Color(0x9acae0);
    const skyPanel = new T.Mesh(
      new T.PlaneGeometry(40, 40),
      new T.MeshBasicMaterial({ color: 0xfff5e4, side: T.DoubleSide })
    );
    skyPanel.position.set(0, 15, 0);
    skyPanel.rotation.x = Math.PI / 2;
    envScene.add(skyPanel);

    const groundPanel = new T.Mesh(
      new T.PlaneGeometry(40, 40),
      new T.MeshBasicMaterial({ color: 0x4d6b47, side: T.DoubleSide })
    );
    groundPanel.position.set(0, -10, 0);
    groundPanel.rotation.x = Math.PI / 2;
    envScene.add(groundPanel);

    const warmPanel = new T.Mesh(
      new T.PlaneGeometry(24, 14),
      new T.MeshBasicMaterial({ color: 0xffdfad, side: T.DoubleSide })
    );
    warmPanel.position.set(-18, 6, 14);
    warmPanel.lookAt(0, 0, 0);
    envScene.add(warmPanel);

    const coolPanel = new T.Mesh(
      new T.PlaneGeometry(24, 14),
      new T.MeshBasicMaterial({ color: 0x8cc8ef, side: T.DoubleSide })
    );
    coolPanel.position.set(18, 8, -14);
    coolPanel.lookAt(0, 0, 0);
    envScene.add(coolPanel);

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
    envMap,
  };
}
