export type BoardTheme = {
  lightSquare: string;
  darkSquare: string;
  frame: string;
  apron: string;
  grout: string;
  brass: string;
  brassDark: string;
  selected: string;
  lastMove: string;
  check: string;
  legal: string;
  legalRing: string;
};

export const DEFAULT_BOARD_THEME: BoardTheme = {
  lightSquare: '#EBD9B4',
  darkSquare: '#8B5A2B',
  frame: '#3a2212',
  apron: '#2a180e',
  grout: '#1a1008',
  brass: '#b08d57',
  brassDark: '#8a6a3a',
  selected: '#d4af5a',
  lastMove: '#a87838',
  check: '#b04030',
  legal: '#e2b657',
  legalRing: '#f3d7a0'
};
