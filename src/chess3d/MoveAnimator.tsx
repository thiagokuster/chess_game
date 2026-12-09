/**
 * Move animation lives in PiecesLayer (FEN-driven lerp + snap on takeback/rematch).
 * This module documents the contract so callers don't animate before server ack.
 */
export type MoveAnimState = {
  key: string;
  from: [number, number, number];
  to: [number, number, number];
  t: number;
};

export const MOVE_ANIM_SPEED = 3.2;

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}
