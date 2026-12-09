import * as THREE from 'three';

const cache = new Map<number, THREE.CanvasTexture>();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One wood floor for the whole room UV (0–1). Planks are staggered and
 * uneven, so the grain does not tile into a visible repeat.
 */
export function getOfficeFloorTexture(size: number) {
  const cached = cache.get(size);
  if (cached) return cached;

  const rand = mulberry32(0x0ff1ce);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    cache.set(size, fallback);
    return fallback;
  }

  ctx.fillStyle = '#8d5a34';
  ctx.fillRect(0, 0, size, size);

  const rowH = Math.max(28, Math.round(size / 42));
  let y = 0;
  while (y < size) {
    const h = rowH + Math.floor(rand() * 10) - 4;
    let x = -Math.floor(rand() * size * 0.45);
    while (x < size) {
      const w = Math.floor(size * (0.11 + rand() * 0.16));
      const tone = 108 + Math.floor(rand() * 52);
      const r = tone + 28;
      const g = Math.floor(tone * 0.58);
      const b = Math.floor(tone * 0.3);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, w + 1, h + 1);

      ctx.strokeStyle = `rgba(42, 20, 8, ${0.12 + rand() * 0.16})`;
      ctx.lineWidth = 1;
      const waves = 2 + Math.floor(rand() * 2);
      for (let i = 0; i < waves; i++) {
        const gy = y + h * (0.25 + i * 0.22);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(
          x + w * 0.3,
          gy + (rand() - 0.5) * h * 0.45,
          x + w * 0.65,
          gy + (rand() - 0.5) * h * 0.45,
          x + w,
          gy + (rand() - 0.5) * 4
        );
        ctx.stroke();
      }

      if (rand() > 0.72) {
        const kx = x + w * (0.2 + rand() * 0.6);
        const ky = y + h * (0.3 + rand() * 0.4);
        const kr = 3 + rand() * 7;
        const knot = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr);
        knot.addColorStop(0, 'rgba(48, 24, 10, 0.55)');
        knot.addColorStop(1, 'rgba(48, 24, 10, 0)');
        ctx.fillStyle = knot;
        ctx.beginPath();
        ctx.ellipse(kx, ky, kr, kr * 0.65, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(28, 12, 6, 0.45)';
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      x += w;
    }
    y += h;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cache.set(size, tex);
  return tex;
}
