import * as THREE from 'three';

function heightToNormal(height: ImageData, strength = 2.4): ImageData {
  const { width: w, height: h, data } = height;
  const out = new ImageData(w, h);
  const sample = (x: number, y: number) => {
    const xi = ((x % w) + w) % w;
    const yi = ((y % h) + h) % h;
    return data[(yi * w + xi) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const len = Math.hypot(-dx, -dy, 1) || 1;
      const i = (y * w + x) * 4;
      out.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  return out;
}

function finishTex(
  c: HTMLCanvasElement,
  opts?: { repeat?: [number, number]; colorSpace?: THREE.ColorSpace; anisotropy?: number }
) {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = opts?.colorSpace ?? THREE.NoColorSpace;
  tex.anisotropy = opts?.anisotropy ?? 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (opts?.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  tex.needsUpdate = true;
  return tex;
}

function makeWoodBundle(
  size: number,
  base: string,
  grain: string,
  strength: number,
  rings: number,
  repeat: [number, number]
) {
  const albedo = document.createElement('canvas');
  albedo.width = albedo.height = size;
  const a = albedo.getContext('2d')!;
  const heightC = document.createElement('canvas');
  heightC.width = heightC.height = size;
  const h = heightC.getContext('2d')!;
  const roughC = document.createElement('canvas');
  roughC.width = roughC.height = size;
  const r = roughC.getContext('2d')!;

  a.fillStyle = base;
  a.fillRect(0, 0, size, size);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, size, size);
  r.fillStyle = '#a0a0a0';
  r.fillRect(0, 0, size, size);

  for (let i = 0; i < size * size * 0.45; i++) {
    const x = (Math.random() * size) | 0;
    const y = (Math.random() * size) | 0;
    a.fillStyle = grain;
    a.globalAlpha = Math.random() * (strength / 100);
    a.fillRect(x, y, 1 + ((Math.random() * 2) | 0), 1);
  }
  a.globalAlpha = 1;

  for (let i = 0; i < rings; i++) {
    const y0 = Math.random() * size;
    const amp = 4 + (i % 5) * 2;
    a.strokeStyle = grain;
    a.globalAlpha = 0.12 + Math.random() * 0.12;
    a.lineWidth = 1 + (i % 3) * 0.4;
    a.beginPath();
    a.moveTo(0, y0);
    for (let x = 0; x <= size; x += 6) {
      a.lineTo(x, y0 + Math.sin(x * 0.035 + i * 0.7) * amp + Math.sin(x * 0.01) * 3);
    }
    a.stroke();
    h.strokeStyle = `rgba(${140 + (i % 40)},${140},${140},0.4)`;
    h.lineWidth = 1.4;
    h.beginPath();
    h.moveTo(0, y0);
    for (let x = 0; x <= size; x += 6) h.lineTo(x, y0 + Math.sin(x * 0.035 + i * 0.7) * amp);
    h.stroke();
  }
  a.globalAlpha = 1;

  // Knots + edge wear
  for (let i = 0; i < 12; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const rad = 8 + Math.random() * 22;
    const g = a.createRadialGradient(cx, cy, 1, cx, cy, rad);
    g.addColorStop(0, 'rgba(20,10,4,0.55)');
    g.addColorStop(0.55, 'rgba(80,45,20,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    a.fillStyle = g;
    a.beginPath();
    a.arc(cx, cy, rad, 0, Math.PI * 2);
    a.fill();
    h.fillStyle = 'rgba(60,60,60,0.45)';
    h.beginPath();
    h.arc(cx, cy, rad * 0.65, 0, Math.PI * 2);
    h.fill();
    r.fillStyle = 'rgba(210,210,210,0.35)';
    r.beginPath();
    r.arc(cx, cy, rad, 0, Math.PI * 2);
    r.fill();
  }
  for (let i = 0; i < 90; i++) {
    a.strokeStyle = `rgba(190,150,100,${Math.random() * 0.12})`;
    a.beginPath();
    const x = Math.random() * size;
    const y = Math.random() * size;
    a.moveTo(x, y);
    a.lineTo(x + Math.random() * 40 - 10, y + Math.random() * 6 - 3);
    a.stroke();
  }

  const normalData = heightToNormal(h.getImageData(0, 0, size, size), 2.6);
  const normalC = document.createElement('canvas');
  normalC.width = normalC.height = size;
  normalC.getContext('2d')!.putImageData(normalData, 0, 0);

  return {
    map: finishTex(albedo, { repeat, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }),
    normalMap: finishTex(normalC, { repeat, anisotropy: 8 }),
    roughnessMap: finishTex(roughC, { repeat, anisotropy: 4 })
  };
}

type WoodBundle = ReturnType<typeof makeWoodBundle>;

let woodIvory: WoodBundle | null = null;
let woodWalnut: WoodBundle | null = null;
let woodFrame: WoodBundle | null = null;
let stoneTex: THREE.CanvasTexture | null = null;
let leatherTex: THREE.CanvasTexture | null = null;
let brassTex: THREE.CanvasTexture | null = null;

export function getWoodIvoryBundle() {
  if (!woodIvory) woodIvory = makeWoodBundle(1024, '#e8d9c0', '#a88858', 16, 40, [1.1, 1.1]);
  return woodIvory;
}

export function getWoodWalnutBundle() {
  if (!woodWalnut) woodWalnut = makeWoodBundle(1024, '#5a3820', '#1e1008', 32, 44, [1.15, 1.15]);
  return woodWalnut;
}

/** Casas escuras: marrom médio, sem o nogueira quase preto das peças. */
let boardDark: WoodBundle | null = null;
export function getBoardDarkWoodBundle() {
  if (!boardDark) boardDark = makeWoodBundle(1024, '#c9a06c', '#8a6240', 10, 18, [1, 1]);
  return boardDark;
}

export function getWoodFrameBundle() {
  if (!woodFrame) woodFrame = makeWoodBundle(1024, '#4a2c18', '#160c06', 34, 52, [2.0, 2.0]);
  return woodFrame;
}

/** Compat — albedo only (board / legacy callers). */
export function getWoodIvoryTex() {
  return getWoodIvoryBundle().map;
}
export function getWoodWalnutTex() {
  return getWoodWalnutBundle().map;
}
export function getWoodFrameTex() {
  return getWoodFrameBundle().map;
}

export function getBrassTex() {
  if (!brassTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#c4a46a';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = `rgba(${80 + ((Math.random() * 60) | 0)},50,20,${Math.random() * 0.2})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 1);
    }
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(255,220,160,${0.04 + Math.random() * 0.06})`;
      ctx.beginPath();
      ctx.moveTo(0, Math.random() * 512);
      ctx.lineTo(512, Math.random() * 512);
      ctx.stroke();
    }
    brassTex = finishTex(c, { repeat: [2, 2], colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  }
  return brassTex;
}

export function getStoneTex() {
  if (!stoneTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#6a646c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 30; i++) {
      const shade = 70 + ((i * 17) % 40);
      ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 10})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 40 + Math.random() * 80, 30 + Math.random() * 60);
    }
    for (let i = 0; i < 8000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    stoneTex = finishTex(c, { repeat: [2, 2], colorSpace: THREE.SRGBColorSpace });
  }
  return stoneTex;
}

export function getLeatherTex() {
  if (!leatherTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#3a2416';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
    }
    leatherTex = finishTex(c, { colorSpace: THREE.SRGBColorSpace });
  }
  return leatherTex;
}

/** Premium antique chess materials — ivory/marfim vs ebony/metal escuro + ouro */
export function pieceMaterials(color: 'w' | 'b') {
  const white = color === 'w';
  const ivory = getWoodIvoryBundle();
  const walnut = getWoodWalnutBundle();
  return {
    body: new THREE.MeshStandardMaterial({
      map: white ? ivory.map : walnut.map,
      normalMap: white ? ivory.normalMap : walnut.normalMap,
      color: white ? '#d7dbe4' : '#2a2a33',
      emissive: '#000000',
      emissiveIntensity: 0,
      metalness: white ? 0.08 : 0.72,
      roughness: white ? 0.48 : 0.28,
      envMapIntensity: white ? 0.55 : 0.85,
      normalScale: new THREE.Vector2(0.45, 0.45)
    }),
    metal: new THREE.MeshStandardMaterial({
      color: white ? '#c8d0dc' : '#2e2a26',
      metalness: white ? 0.82 : 0.88,
      roughness: white ? 0.28 : 0.3,
      envMapIntensity: 0.9
    }),
    gold: new THREE.MeshStandardMaterial({
      map: getBrassTex(),
      color: white ? '#c9a45c' : '#c4a15a',
      metalness: 0.92,
      roughness: 0.26,
      envMapIntensity: 1.0
    }),
    stone: new THREE.MeshStandardMaterial({
      color: white ? '#b8c0cc' : '#2e3238',
      map: getStoneTex(),
      metalness: 0.18,
      roughness: 0.62
    }),
    wood: new THREE.MeshStandardMaterial({
      color: white ? '#d4bc98' : '#3e2818',
      map: white ? ivory.map : walnut.map,
      normalMap: white ? ivory.normalMap : walnut.normalMap,
      metalness: 0.06,
      roughness: 0.55,
      normalScale: new THREE.Vector2(0.55, 0.55)
    })
  };
}
