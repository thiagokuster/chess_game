import React, { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Chess } from 'chess.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { useBoardInteraction } from './useBoardInteraction';
import { ChessScene } from './ChessScene';
import { PromotionOverlay } from './PromotionOverlay';
import {
  GraphicsTier,
  loadGraphicsTier,
  saveGraphicsTier,
  tierSettings
} from './GraphicsQuality';
import type { BoardTheme } from './boardTheme';
import type { CameraViewPreset } from './cameraPose';
import { useI18n } from '../services/i18n';

export interface ChessBoard3DProps {
  chess: Chess;
  onMakeMove: (move: { from: string; to: string; promotion?: string }) => void;
  playerColor: 'w' | 'b' | 'spectator';
  isFlipped: boolean;
  isGameActive: boolean;
  lastMove?: { from: string; to: string };
  orbitMode?: boolean;
  cameraResetToken?: number;
  graphicsTier?: GraphicsTier;
  onGraphicsTierChange?: (tier: GraphicsTier) => void;
  fullBleed?: boolean;
  sideRailOpen?: boolean;
  boardTheme?: Partial<BoardTheme>;
  showCoordinates?: boolean;
  viewPreset?: CameraViewPreset;
}

export const ChessBoard3D: React.FC<ChessBoard3DProps> = ({
  chess,
  onMakeMove,
  playerColor,
  isFlipped,
  isGameActive,
  lastMove,
  orbitMode = false,
  cameraResetToken = 0,
  graphicsTier: tierProp,
  onGraphicsTierChange,
  fullBleed = true,
  sideRailOpen = false,
  boardTheme,
  showCoordinates = true,
  viewPreset = 'hero'
}) => {
  const { t } = useI18n();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [internalTier, setInternalTier] = useState<GraphicsTier>(() => loadGraphicsTier());
  const tier = tierProp ?? internalTier;
  const setTier = (next: GraphicsTier) => {
    saveGraphicsTier(next);
    setInternalTier(next);
    onGraphicsTierChange?.(next);
  };

  const {
    selectedSquare,
    setSelectedSquare,
    promotionState,
    kingInCheckSquare,
    legalTargetSquares,
    handleSquarePointer,
    trySelect,
    tryMove,
    canControlTurn,
    executePromotion,
    cancelPromotion
  } = useBoardInteraction({ chess, onMakeMove, playerColor, isGameActive });

  const s = tierSettings(tier);

  return (
    <div
      dir="ltr"
      className={`relative select-none ${
        fullBleed
          ? 'absolute inset-0 w-full h-full'
          : 'w-full max-w-[880px] mx-auto aspect-square'
      } ${orbitMode ? 'rc-board-orbit-active' : ''}`}
    >
      <div
        className={`relative w-full h-full overflow-hidden bg-[#0a0705] ${
          fullBleed ? '' : 'rounded-2xl border border-amber-900/40'
        }`}
        style={{ touchAction: 'none' }}
      >
        <Canvas
          shadows={s.shadows ? 'soft' : false}
          dpr={s.dpr}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.18
          }}
          camera={{ fov: 36, near: 0.25, far: 200, position: [0, 7.9, 14.2] }}
          onPointerMissed={(e) => {
            if (!orbitMode && e.type === 'pointerdown') setSelectedSquare(null);
          }}
        >
          <ChessScene
            chess={chess}
            isFlipped={isFlipped}
            selectedSquare={selectedSquare}
            legalTargetSquares={legalTargetSquares}
            kingInCheckSquare={kingInCheckSquare}
            lastMove={lastMove}
            orbitMode={orbitMode}
            cameraResetToken={cameraResetToken}
            controlsRef={controlsRef}
            onSquarePointer={handleSquarePointer}
            onSelectSquare={trySelect}
            onTryMove={tryMove}
            onClearSelection={() => setSelectedSquare(null)}
            canControlTurn={canControlTurn}
            tier={tier}
            sideRailOpen={sideRailOpen}
            boardTheme={boardTheme}
            showCoordinates={showCoordinates}
            viewPreset={viewPreset}
          />
        </Canvas>

        {orbitMode && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center">
            <span className="rc-hud-panel rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--rc-ivory)]">
              {t('orbitModeHint')}
            </span>
          </div>
        )}

        <div className="pointer-events-auto absolute bottom-[11.25rem] left-3 z-[25] flex gap-1 sm:bottom-3">
          {(['low', 'medium', 'high'] as GraphicsTier[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setTier(q)}
              className={`px-2 py-1 text-[9px] font-bold uppercase tracking-wider rounded border transition-colors ${
                tier === q
                  ? 'bg-[var(--rc-bronze)]/80 text-[var(--rc-ivory)] border-[var(--rc-gold)]/60'
                  : 'bg-black/40 text-[var(--rc-text-muted)] border-[var(--rc-border)] hover:border-[var(--rc-gold)]/40'
              }`}
              title={`Graphics: ${q}`}
            >
              {q[0]}
            </button>
          ))}
        </div>
      </div>

      {promotionState && (
        <PromotionOverlay
          color={promotionState.color}
          onChoose={executePromotion}
          onCancel={cancelPromotion}
        />
      )}
    </div>
  );
};
