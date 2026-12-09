export type GraphicsTier = 'low' | 'medium' | 'high';

const KEY = 'royale_chess_graphics_tier';

function defaultTier(): GraphicsTier {
  try {
    const narrow = window.matchMedia('(max-width: 820px)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (narrow || coarse) return 'low';
  } catch {
    /* ignore */
  }
  return 'medium';
}

export function loadGraphicsTier(): GraphicsTier {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'low' || v === 'medium' || v === 'high') return v;
  } catch {
    /* ignore */
  }
  return defaultTier();
}

export function saveGraphicsTier(tier: GraphicsTier) {
  try {
    localStorage.setItem(KEY, tier);
  } catch {
    /* ignore */
  }
}

export function tierSettings(tier: GraphicsTier) {
  switch (tier) {
    case 'low':
      return {
        dpr: [1, 1] as [number, number],
        shadows: false,
        shadowMap: 512,
        sparkles: 12,
        torchLights: false,
        fireplaceDetail: false,
        contactShadows: false
      };
    case 'high':
      return {
        dpr: [1, 2] as [number, number],
        shadows: true,
        shadowMap: 2048,
        sparkles: 48,
        torchLights: true,
        fireplaceDetail: true,
        contactShadows: true
      };
    default:
      return {
        dpr: [1, 2] as [number, number],
        shadows: true,
        shadowMap: 2048,
        sparkles: 28,
        torchLights: true,
        fireplaceDetail: true,
        contactShadows: true
      };
  }
}

export function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')
    );
  } catch {
    return false;
  }
}
