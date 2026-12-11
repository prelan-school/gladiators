import * as THREE from 'three';

export interface TileTextureSet {
  lightMap: THREE.CanvasTexture;
  darkMap: THREE.CanvasTexture;
  tileBump: THREE.CanvasTexture;
  tileRoughness: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  mistTexture: THREE.CanvasTexture;
  flameWispTexture: THREE.CanvasTexture;
  torchHaloTexture: THREE.CanvasTexture;
}

function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createStoneTileCanvas(
  baseHex: string,
  veinHex: string,
  highlightHex: string,
  grooveHex: string,
  seed: number,
  isLight: boolean
): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(seed);

  // Base fill
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Mineral grain & subtle weathered patches (Order of the Sinking Star tactile stone)
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 34;
    ctx.globalAlpha = 0.03 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? highlightHex : veinHex;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine mineral specks
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.5;
    ctx.globalAlpha = 0.08 + rand() * 0.1;
    ctx.fillStyle = rand() > 0.4 ? veinHex : highlightHex;
    ctx.fillRect(x, y, w, w);
  }

  // Subtle carved stone veining
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = veinHex;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 90;
      cy += (rand() - 0.5) * 90;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Bevelled edge framing (tactile puzzle-block slab aesthetic)
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = grooveHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, size - 18, size - 18);

  // Crisp inner chamfered highlight on top/left, shadow on bottom/right
  ctx.globalAlpha = isLight ? 0.35 : 0.22;
  ctx.strokeStyle = highlightHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(24, size - 24);
  ctx.lineTo(24, 24);
  ctx.lineTo(size - 24, 24);
  ctx.stroke();

  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = grooveHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size - 24, 24);
  ctx.lineTo(size - 24, size - 24);
  ctx.lineTo(24, size - 24);
  ctx.stroke();

  // Order of the Sinking Star-inspired crisp geometric inlaid border + corner notches
  ctx.globalAlpha = isLight ? 0.24 : 0.3;
  ctx.strokeStyle = isLight ? veinHex : highlightHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, size - 104, size - 104);

  // Corner brackets
  const b = 26;
  const o = 40;
  ctx.lineWidth = 3.5;
  const corners = [
    [o, o, 1, 1],
    [size - o, o, -1, 1],
    [o, size - o, 1, -1],
    [size - o, size - o, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * b);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * b, cy);
    ctx.stroke();
  }

  // Subtle central rosette / compass mark
  ctx.globalAlpha = isLight ? 0.12 : 0.16;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  return canvas;
}

function createTileReliefCanvas(seed: number, isBump: boolean): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(seed);

  ctx.fillStyle = isBump ? '#9a9a9a' : '#b8b8b8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 8;
    const v = Math.floor(115 + rand() * 70);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, r, r);
  }

  // Recessed outer bevel & inlaid groove
  ctx.globalAlpha = 1;
  ctx.strokeStyle = isBump ? '#2e2e2e' : '#f0f0f0';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  ctx.strokeStyle = isBump ? '#484848' : '#dcdcdc';
  ctx.lineWidth = 4;
  ctx.strokeRect(52, 52, size - 104, size - 104);

  return canvas;
}

function createSandCanvas(seed: number, isBump: boolean): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(seed);

  ctx.fillStyle = isBump ? '#808080' : '#4a4339';
  ctx.fillRect(0, 0, size, size);

  // Swept arena sand ripples
  for (let y = 0; y < size; y += 6) {
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = isBump ? '#a6a6a6' : '#5e5548';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin((x / size) * Math.PI * 4 + y * 0.04) * 4;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = isBump
      ? v > 0.5 ? '#c4c4c4' : '#4a4a4a'
      : v > 0.5 ? '#665d4f' : '#353028';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createStoneMasonryCanvas(seed: number, isBump: boolean): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(seed);

  ctx.fillStyle = isBump ? '#888888' : '#2d3138';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = (r % 2) * (size / cols / 2);
    const colW = size / cols;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = isBump
        ? Math.floor(110 + rand() * 40)
        : Math.floor(38 + rand() * 20);
      ctx.fillStyle = isBump
        ? `rgb(${shade},${shade},${shade})`
        : `rgb(${shade},${shade + 3},${shade + 8})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  // Weathering streaks (damp Inside-like concrete/limestone patina)
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 40 + rand() * 140;
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = isBump ? '#606060' : '#15181d';
    ctx.fillRect(x, y, 4 + rand() * 10, h);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function createContactShadowCanvas(): HTMLCanvasElement {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(6, 8, 12, 0.85)');
  grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.42)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function createMistCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRandom(9012);

  for (let i = 0; i < 24; i++) {
    const x = size * 0.22 + rand() * size * 0.56;
    const y = size * 0.24 + rand() * size * 0.52;
    const r = size * (0.18 + rand() * 0.24);
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(182, 198, 216, 0.28)');
    grad.addColorStop(0.5, 'rgba(145, 162, 182, 0.14)');
    grad.addColorStop(1, 'rgba(115, 130, 148, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function createFlameWispCanvas(): HTMLCanvasElement {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const lobes = [
    { x: w * 0.5, y: h * 0.72, rx: w * 0.34, ry: h * 0.25, a: 0.95 },
    { x: w * 0.5, y: h * 0.52, rx: w * 0.26, ry: h * 0.32, a: 0.85 },
    { x: w * 0.48, y: h * 0.32, rx: w * 0.16, ry: h * 0.26, a: 0.65 },
    { x: w * 0.52, y: h * 0.18, rx: w * 0.08, ry: h * 0.16, a: 0.45 },
  ];

  for (const lobe of lobes) {
    ctx.save();
    ctx.translate(lobe.x, lobe.y);
    ctx.scale(1, lobe.ry / lobe.rx);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, lobe.rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${lobe.a})`);
    grad.addColorStop(0.55, `rgba(255, 255, 255, ${lobe.a * 0.45})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, lobe.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return canvas;
}

function createTorchHaloCanvas(): HTMLCanvasElement {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function createArenaTextures(maxAnisotropy: number): TileTextureSet {
  const configureColor = (canvas: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    if (repeat > 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
    }
    return tex;
  };

  const configureData = (canvas: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAnisotropy;
    if (repeat > 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
    }
    return tex;
  };

  const lightMap = configureColor(
    createStoneTileCanvas('#b8ae99', '#7d7362', '#ddd4c1', '#3b352c', 101, true)
  );
  const darkMap = configureColor(
    createStoneTileCanvas('#343942', '#1d2127', '#5a626f', '#12151a', 202, false)
  );
  const tileBump = configureData(createTileReliefCanvas(303, true));
  const tileRoughness = configureData(createTileReliefCanvas(404, false));

  const sandMap = configureColor(createSandCanvas(505, false), 6);
  const sandBump = configureData(createSandCanvas(505, true), 6);

  const wallMap = configureColor(createStoneMasonryCanvas(707, false), 3);
  const wallBump = configureData(createStoneMasonryCanvas(707, true), 3);

  const contactShadow = new THREE.CanvasTexture(createContactShadowCanvas());
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const mistTexture = new THREE.CanvasTexture(createMistCanvas());
  mistTexture.colorSpace = THREE.SRGBColorSpace;

  const flameWispTexture = new THREE.CanvasTexture(createFlameWispCanvas());
  flameWispTexture.colorSpace = THREE.SRGBColorSpace;

  const torchHaloTexture = new THREE.CanvasTexture(createTorchHaloCanvas());
  torchHaloTexture.colorSpace = THREE.SRGBColorSpace;

  return {
    lightMap,
    darkMap,
    tileBump,
    tileRoughness,
    sandMap,
    sandBump,
    wallMap,
    wallBump,
    contactShadow,
    mistTexture,
    flameWispTexture,
    torchHaloTexture,
  };
}
