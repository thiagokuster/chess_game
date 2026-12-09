import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Environment } from '@react-three/drei';
import { Chess, Square } from 'chess.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { OfficeEnvironment } from './environment/OfficeEnvironment';
import { OfficeDesk } from './environment/OfficeDesk';
import { BoardMesh } from './BoardMesh';
import { PiecesLayer } from './PiecesLayer';
import { CameraRig } from './CameraRig';
import { GraphicsTier, tierSettings } from './GraphicsQuality';
import { preloadAllPieceGlbs } from './PieceRegistry';
import type { BoardTheme } from './boardTheme';
import { BOARD_SCALE } from './coords';
import { BOARD_GROUP_Y, DESK_TOP_Y } from './officeDesk';
import { BackgroundSoftness } from './BackgroundSoftness';
import type { CameraViewPreset } from './cameraPose';

interface ChessSceneProps {
  chess: Chess;
  isFlipped: boolean;
  selectedSquare: Square | null;
  legalTargetSquares: Set<string>;
  kingInCheckSquare: string | null;
  lastMove?: { from: string; to: string };
  orbitMode: boolean;
  cameraResetToken: number;
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  onSquarePointer: (square: Square) => void;
  onSelectSquare: (square: Square) => boolean;
  onTryMove: (from: Square, to: Square) => boolean;
  onClearSelection: () => void;
  canControlTurn: boolean;
  tier: GraphicsTier;
  sideRailOpen?: boolean;
  boardTheme?: Partial<BoardTheme>;
  showCoordinates?: boolean;
  viewPreset?: CameraViewPreset;
}

export function ChessScene({
  chess,
  isFlipped,
  selectedSquare,
  legalTargetSquares,
  kingInCheckSquare,
  lastMove,
  orbitMode,
  cameraResetToken,
  controlsRef,
  onSquarePointer,
  onSelectSquare,
  onTryMove,
  onClearSelection,
  canControlTurn,
  tier,
  sideRailOpen = false,
  boardTheme,
  showCoordinates = true,
  viewPreset = 'hero'
}: ChessSceneProps) {
  const s = tierSettings(tier);
  const fen = chess.fen();
  const occupiedSquares = useMemo(() => {
    const set = new Set<string>();
    chess.board().forEach((row, rankFromTop) => {
      row.forEach((piece, file) => {
        if (!piece) return;
        set.add(`${'abcdefgh'[file]}${8 - rankFromTop}`);
      });
    });
    return set;
  }, [chess, fen]);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const keyTarget = useRef<THREE.Object3D>(null);
  const boardRef = useRef<THREE.Group>(null);

  useLayoutEffect(() => {
    const light = keyLight.current;
    const target = keyTarget.current;
    if (light && target) {
      light.target = target;
      light.shadow.camera.updateProjectionMatrix();
    }
    // O volume do tabuleiro pintava um retângulo escuro no tampo.
    boardRef.current?.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = false;
    });
  }, []);

  useEffect(() => {
    if (tier !== 'low') preloadAllPieceGlbs();
  }, [tier]);

  return (
    <>
      <color attach="background" args={['#c5d0dc']} />
      <fog attach="fog" args={['#c5d0dc', 48, 130]} />

      <ambientLight intensity={0.58} color="#f3f6fb" />
      <hemisphereLight args={['#d7e6f6', '#8d8680', 0.42]} />

      <directionalLight
        ref={keyLight}
        castShadow={s.shadows}
        intensity={1.35}
        color="#fff6ee"
        position={[11, DESK_TOP_Y + 16, 8]}
        shadow-mapSize={[s.shadowMap, s.shadowMap]}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
        shadow-camera-near={2}
        shadow-camera-far={40}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <object3D ref={keyTarget} position={[0, DESK_TOP_Y, 0]} />
      <directionalLight intensity={0.38} position={[-8, 9, 4]} color="#d5e2f2" />
      <directionalLight intensity={0.22} position={[0, 6, -10]} color="#f7f1e8" />

      <Suspense fallback={null}>
        <Environment preset="city" environmentIntensity={0.28} background={false} />
      </Suspense>

      <OfficeEnvironment tier={tier} />
      <OfficeDesk />
      <BackgroundSoftness tier={tier} />

      {/* Escala única: tabuleiro + peças juntos (proporção casas/peças intacta) */}
      <group scale={BOARD_SCALE} position={[0, BOARD_GROUP_Y, 0]}>
        <group ref={boardRef}>
          <BoardMesh
            isFlipped={isFlipped}
            selectedSquare={selectedSquare}
            legalTargetSquares={legalTargetSquares}
            occupiedSquares={occupiedSquares}
            kingInCheckSquare={kingInCheckSquare}
            lastMove={lastMove}
            orbitMode={orbitMode}
            onSquarePointer={onSquarePointer}
            boardTheme={boardTheme}
            showCoordinates={showCoordinates}
            hideTableBase
          />
        </group>

        <Suspense fallback={null}>
          <PiecesLayer
            chess={chess}
            isFlipped={isFlipped}
            selectedSquare={selectedSquare}
            legalTargetSquares={legalTargetSquares}
            lastMove={lastMove}
            orbitMode={orbitMode}
            canControlTurn={canControlTurn}
            onSelectSquare={onSelectSquare}
            onTryMove={onTryMove}
            onClearSelection={onClearSelection}
          />
        </Suspense>
      </group>

      <CameraRig
        isFlipped={isFlipped}
        cameraResetToken={cameraResetToken}
        orbitMode={orbitMode}
        controlsRef={controlsRef}
        sideRailOpen={sideRailOpen}
        viewPreset={viewPreset}
      />
    </>
  );
}
