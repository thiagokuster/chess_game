import * as THREE from 'three';
import { BOARD_SURFACE_Y, DESK_TOP_Y } from './officeDesk';

/**
 * Em pé na frente da mesa, olhando para o centro do tabuleiro.
 */
export function heroCameraPose(
  aspect: number,
  isFlipped: boolean,
  sideRailOpen: boolean
): { position: THREE.Vector3; target: THREE.Vector3; fov: number; minDist: number; maxDist: number } {
  const portrait = aspect < 0.75;
  const side = isFlipped ? -1 : 1;
  const x = sideRailOpen ? -side * 1.15 : 0;

  // No celular a vista baixa achata o tabuleiro. Sobe a câmera para as casas ficarem tocáveis.
  if (portrait) {
    return {
      position: new THREE.Vector3(x, BOARD_SURFACE_Y + 12.4, side * 8.1),
      target: new THREE.Vector3(0, BOARD_SURFACE_Y, 0),
      fov: 52,
      minDist: 7,
      maxDist: 22
    };
  }

  const fov = aspect < 0.9 ? 50 : aspect < 1.2 ? 46 : 42;
  const stand = (sideRailOpen ? 10.4 : 9.8) * (aspect < 1.2 ? 1.04 : 1);
  const height = BOARD_SURFACE_Y + 6.2 * (aspect < 1.2 ? 1.05 : 1);

  return {
    position: new THREE.Vector3(x, height, side * stand),
    target: new THREE.Vector3(0, BOARD_SURFACE_Y, 0),
    fov,
    minDist: 7,
    maxDist: 16
  };
}

export type CameraViewPreset = 'hero' | 'top' | 'focus';

/** Presets de jogabilidade — respeitam ROOM_BOUNDS. */
export function cameraViewPose(
  preset: CameraViewPreset,
  aspect: number,
  isFlipped: boolean,
  sideRailOpen: boolean
) {
  if (preset === 'hero') return heroCameraPose(aspect, isFlipped, sideRailOpen);

  const side = isFlipped ? -1 : 1;
  if (preset === 'top') {
    return {
      position: new THREE.Vector3(0, BOARD_SURFACE_Y + 16, side * 0.35),
      target: new THREE.Vector3(0, BOARD_SURFACE_Y, 0),
      fov: aspect < 0.75 ? 64 : aspect < 1.2 ? 46 : 40,
      minDist: 11,
      maxDist: 24
    };
  }

  return {
    position: new THREE.Vector3(sideRailOpen ? -1.2 : 0.2, BOARD_SURFACE_Y + 3.8, side * 7.4),
    target: new THREE.Vector3(0, BOARD_SURFACE_Y, 0),
    fov: aspect < 0.75 ? 62 : aspect < 1.2 ? 46 : 40,
    minDist: 6,
    maxDist: 14
  };
}

/** Envelope interno — câmera fica acima do tampo da mesa. */
export const ROOM_BOUNDS = {
  x: 38,
  yMin: DESK_TOP_Y + 0.7,
  yMax: 34,
  zMin: -38,
  zMax: 38
} as const;
