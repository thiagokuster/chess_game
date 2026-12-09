import type { GraphicsTier } from './GraphicsQuality';

/**
 * O compositor de desfoque substituía o antialias e deixava o tabuleiro
 * manchado e pixelado. O fundo fica nítido de propósito.
 */
export function BackgroundSoftness({ tier }: { tier: GraphicsTier }) {
  void tier;
  return null;
}
