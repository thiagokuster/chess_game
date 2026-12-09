import { Square } from 'chess.js';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

/**
 * Escala visual do conjunto tabuleiro+peças (~28% menor que o original).
 * Mantém proporção casas/peças; interação converte world→local via BOARD_SCALE.
 */
export const BOARD_SCALE = 0.72;

/** Altura do tampo da mesa (mundo) — âncora do tabuleiro. */
export const TABLE_Y = 0.92;

/**
 * Local units inside the scaled board group: one square = 1. Spans [-3.5, 3.5].
 * `flipped` não espelha as casas: a câmera já senta do outro lado da mesa.
 * Espelhar aqui cancelava esse giro e deixava a1 embaixo à esquerda para pretas.
 */
export function squareToWorld(square: string, flipped: boolean): [number, number, number] {
  void flipped;
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const x = file - 3.5;
  const z = 3.5 - rank;
  return [x, 0, z];
}

/** Converte ponto em mundo para casa (compensa BOARD_SCALE do grupo). */
export function worldToSquare(x: number, z: number, flipped: boolean): Square | null {
  void flipped;
  const lx = x / BOARD_SCALE;
  const lz = z / BOARD_SCALE;
  const file = Math.round(lx + 3.5);
  const rank = Math.round(3.5 - lz);
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${RANKS[rank]}` as Square;
}
