import { BOARD_SCALE, TABLE_Y } from './coords';

/**
 * Tampo no mundo. 1 m do escritório = 9 unidades, então ~0,74 m de mesa
 * fica na altura das outras escrivaninhas da sala (o piso está em y ≈ 0,9).
 */
export const DESK_TOP_Y = 7.55;

/** Base da moldura, em unidades locais do grupo do tabuleiro. */
const FRAME_BOTTOM_LOCAL = TABLE_Y - 0.04;

/** Y do grupo do tabuleiro para a moldura sentar em cima do tampo. */
export const BOARD_GROUP_Y = DESK_TOP_Y + 0.02 - FRAME_BOTTOM_LOCAL * BOARD_SCALE;

/** Quanto o conjunto subiu em relação ao piso. Só os planos de raio (mundo) usam isso. */
export const BOARD_LIFT = BOARD_GROUP_Y - TABLE_Y * (1 - BOARD_SCALE);

/** Superfície das casas, para a câmera olhar o centro do tabuleiro. */
export const BOARD_SURFACE_Y = BOARD_GROUP_Y + 1.027 * BOARD_SCALE;
