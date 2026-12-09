import { useGLTF } from '@react-three/drei';
import { PieceColor } from '../types/chess';

export type PieceKind = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

export const PIECE_KINDS: PieceKind[] = ['k', 'q', 'r', 'b', 'n', 'p'];

/** Canonical public path for a GLB drop-in. */
export function glbPath(color: PieceColor, type: string): string {
  const t = type.toLowerCase() as PieceKind;
  return `/models/chess/${color}/${t}.glb`;
}

export function allGlbPaths(): string[] {
  const paths: string[] = [];
  for (const color of ['w', 'b'] as const) {
    for (const kind of PIECE_KINDS) {
      paths.push(glbPath(color, kind));
    }
  }
  return paths;
}

/**
 * Probe whether a GLB is available. Cached per session.
 * Procedural meshes are used until a file exists.
 */
const availability = new Map<string, boolean>();

export async function probeGlb(path: string): Promise<boolean> {
  if (availability.has(path)) return availability.get(path)!;
  try {
    const res = await fetch(path, { method: 'HEAD' });
    if (!res.ok) {
      const get = await fetch(path, { method: 'GET', headers: { Range: 'bytes=0-0' } });
      const ok = get.ok || get.status === 206;
      availability.set(path, ok);
      return ok;
    }
    const ct = res.headers.get('content-type') || '';
    const ok =
      !ct.includes('text/html') &&
      (ct.includes('model') ||
        ct.includes('octet-stream') ||
        ct.includes('gltf') ||
        path.endsWith('.glb'));
    // Vite often serves as application/octet-stream; if HEAD 200 and not HTML, trust the path
    const trusted = res.ok && !ct.includes('text/html');
    availability.set(path, trusted || ok);
    return trusted || ok;
  } catch {
    availability.set(path, false);
    return false;
  }
}

export function markGlbAvailable(path: string, ok: boolean) {
  availability.set(path, ok);
}

export function knownGlbAvailable(path: string): boolean | undefined {
  return availability.get(path);
}

/** Preload all canonical piece GLBs (safe no-op if a file 404s later). */
export function preloadAllPieceGlbs() {
  for (const path of allGlbPaths()) {
    try {
      useGLTF.preload(path);
      markGlbAvailable(path, true);
    } catch {
      markGlbAvailable(path, false);
    }
  }
}
