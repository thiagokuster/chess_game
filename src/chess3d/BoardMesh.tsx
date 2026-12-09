import { useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { Square } from 'chess.js';
import * as THREE from 'three';
import { FILES, RANKS, squareToWorld, TABLE_Y } from './coords';
import { BoardTheme, DEFAULT_BOARD_THEME } from './boardTheme';
import { getWoodFrameBundle } from './materials';

interface BoardMeshProps {
  isFlipped: boolean;
  selectedSquare: Square | null;
  legalTargetSquares: Set<string>;
  occupiedSquares: Set<string>;
  kingInCheckSquare: string | null;
  lastMove?: { from: string; to: string };
  orbitMode: boolean;
  onSquarePointer: (square: Square) => void;
  boardTheme?: Partial<BoardTheme>;
  showCoordinates?: boolean;
  /** When true, omit the procedural table slab/legs (tavern GLB/blockout owns the table). */
  hideTableBase?: boolean;
}

const SQ_H = 0.05;
const SQ_SIZE = 0.992;
const SQ_TOP = 0.082;

/** Shared square box — reused by all 64 meshes (no per-square alloc). */
let sharedSquareGeo: THREE.BoxGeometry | null = null;
let sharedSquareKey = '';
function getSquareGeo() {
  const key = `${SQ_SIZE}:${SQ_H}`;
  if (!sharedSquareGeo || sharedSquareKey !== key) {
    sharedSquareGeo?.dispose();
    sharedSquareGeo = new THREE.BoxGeometry(SQ_SIZE, SQ_H, SQ_SIZE);
    sharedSquareKey = key;
  }
  return sharedSquareGeo;
}

function BrassCorner({ x, z, theme }: { x: number; z: number; theme: BoardTheme }) {
  const sx = Math.sign(x) || 1;
  const sz = Math.sign(z) || 1;
  return (
    <group position={[x, 0.11, z]}>
      {/* L-bracket plate */}
      <mesh castShadow position={[(-sx * 0.22), 0, (-sz * 0.08)]}>
        <boxGeometry args={[0.55, 0.035, 0.16]} />
        <meshStandardMaterial color={theme.brass} metalness={0.9} roughness={0.26} />
      </mesh>
      <mesh castShadow position={[(-sx * 0.08), 0, (-sz * 0.22)]}>
        <boxGeometry args={[0.16, 0.035, 0.55]} />
        <meshStandardMaterial color={theme.brass} metalness={0.9} roughness={0.26} />
      </mesh>
      {/* Rivet heads */}
      {[
        [-sx * 0.38, -sz * 0.08],
        [-sx * 0.08, -sz * 0.38],
        [-sx * 0.18, -sz * 0.18]
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 0.025, pz]} castShadow>
          <cylinderGeometry args={[0.035, 0.04, 0.03, 10]} />
          <meshStandardMaterial color={theme.brassDark} metalness={0.92} roughness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

function SquareTile({
  square,
  isLight,
  x,
  z,
  tint,
  emissive,
  pulse,
  hovered,
  isLegal,
  isCapture,
  isLast,
  theme,
  orbitMode,
  onSquarePointer,
  geo
}: {
  square: Square;
  isLight: boolean;
  x: number;
  z: number;
  tint: string;
  emissive: string;
  pulse: boolean;
  hovered: boolean;
  isLegal: boolean;
  isCapture: boolean;
  isLast: boolean;
  theme: BoardTheme;
  orbitMode: boolean;
  onSquarePointer: (square: Square) => void;
  geo: THREE.BoxGeometry;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const baseLift = SQ_TOP;
  const y = hovered ? baseLift + 0.01 : baseLift;

  useFrame(({ clock }) => {
    const mat = matRef.current;
    if (!mat || !pulse) {
      if (mat && !pulse) mat.emissiveIntensity = emissive === '#000000' ? 0 : 0.4;
      return;
    }
    mat.emissiveIntensity = 0.18 + 0.14 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 3.2));
  });

  const handleSquare = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    if (orbitMode) return;
    e.stopPropagation();
    onSquarePointer(square);
  };

  return (
    <group position={[x, 0, z]}>
      <mesh
        position={[0, y, 0]}
        geometry={geo}
        castShadow
        receiveShadow
        onPointerDown={handleSquare}
        onClick={handleSquare}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!orbitMode) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'default';
        }}
      >
        <meshStandardMaterial
          ref={matRef}
          color={tint}
          roughness={isLight ? 0.72 : 0.64}
          metalness={0.02}
          emissive={emissive}
          emissiveIntensity={emissive === '#000000' ? 0 : 0.38}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>

      {isLegal && (
        <group raycast={() => null}>
          {isCapture ? (
            <mesh position={[0, y + SQ_H * 0.55 + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.32, 0.42, 32]} />
              <meshBasicMaterial
                color={theme.legalRing}
                transparent
                opacity={0.95}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          ) : (
            <mesh position={[0, y + SQ_H * 0.55 + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.13, 24]} />
              <meshBasicMaterial
                color={theme.legal}
                transparent
                opacity={0.92}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      )}

      {isLast && (
        <group
          position={[0, y + SQ_H * 0.55 + 0.014, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <mesh>
            <ringGeometry args={[0.34, 0.5, 4, 1, Math.PI / 4]} />
            <meshBasicMaterial color="#ffe3a0" transparent opacity={0.5} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.004, 0]}>
            <ringGeometry args={[0.42, 0.485, 4, 1, Math.PI / 4]} />
            <meshBasicMaterial color="#f0c14a" transparent opacity={1} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function BoardMesh({
  isFlipped,
  selectedSquare,
  legalTargetSquares,
  occupiedSquares,
  kingInCheckSquare,
  lastMove,
  orbitMode,
  onSquarePointer,
  boardTheme,
  showCoordinates = true,
  hideTableBase = false
}: BoardMeshProps) {
  const theme = useMemo(() => ({ ...DEFAULT_BOARD_THEME, ...boardTheme }), [boardTheme]);
  const frameBundle = useMemo(() => getWoodFrameBundle(), []);
  const frame = frameBundle.map;
  const squareGeo = useMemo(() => getSquareGeo(), []);
  const [hovered, setHovered] = useState<Square | null>(null);

  const squares = useMemo(() => {
    const list: Array<{ square: Square; isLight: boolean }> = [];
    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        list.push({
          square: `${FILES[file]}${RANKS[rank]}` as Square,
          isLight: (file + rank) % 2 === 1
        });
      }
    }
    return list;
  }, []);

  const LEG_TOP = -0.68;
  const LEG_BOTTOM = -TABLE_Y;
  const LEG_H = LEG_TOP - LEG_BOTTOM;
  const LEG_MID = (LEG_TOP + LEG_BOTTOM) / 2;

  // Mesa de taverna bem maior que o tabuleiro (margem de madeira visível)
  const TABLE = 13.4;
  const LEG = 5.85;

  // Decorative frieze marks between moldura and squares
  const frieze = useMemo(() => {
    const marks: Array<[number, number, number, number, number, number]> = [];
    for (let i = -3; i <= 3; i++) {
      marks.push([i * 1.05, 0.08, 4.16, 0.16, 0.03, 0.08]);
      marks.push([i * 1.05, 0.08, -4.16, 0.16, 0.03, 0.08]);
      marks.push([4.16, 0.08, i * 1.05, 0.08, 0.03, 0.16]);
      marks.push([-4.16, 0.08, i * 1.05, 0.08, 0.03, 0.16]);
    }
    return marks;
  }, []);

  return (
    <group position={[0, TABLE_Y, 0]}>
      {!hideTableBase && (
        <>
          {/* ——— Mesa de taverna: tampo largo, o tabuleiro senta no centro ——— */}
          <mesh position={[0, -0.36, 0]} castShadow receiveShadow>
            <boxGeometry args={[TABLE, 0.62, TABLE]} />
            <meshStandardMaterial map={frame} color={theme.frame} roughness={0.64} metalness={0.04} />
          </mesh>
          <mesh position={[0, -0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[TABLE + 0.15, 0.1, TABLE + 0.15]} />
            <meshStandardMaterial map={frame} color="#2a180e" roughness={0.7} metalness={0.03} />
          </mesh>
          <mesh position={[0, -0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[TABLE - 0.55, 0.22, TABLE - 0.55]} />
            <meshStandardMaterial map={frame} color={theme.apron} roughness={0.72} metalness={0.03} />
          </mesh>
          <mesh position={[0, -0.01, 0]} receiveShadow>
            <boxGeometry args={[TABLE - 0.35, 0.06, TABLE - 0.35]} />
            <meshStandardMaterial map={frame} color="#3e2616" roughness={0.58} metalness={0.04} />
          </mesh>

          {(
            [
              [-LEG, -LEG],
              [LEG, -LEG],
              [-LEG, LEG],
              [LEG, LEG]
            ] as const
          ).map(([lx, lz], i) => (
            <group key={`leg-${i}`} position={[lx, 0, lz]}>
              <mesh position={[0, LEG_MID, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.24, 0.3, LEG_H, 14]} />
                <meshStandardMaterial map={frame} color="#2c1a0e" roughness={0.7} metalness={0.03} />
              </mesh>
              <mesh position={[0, LEG_MID + LEG_H * 0.22, 0]} castShadow>
                <cylinderGeometry args={[0.34, 0.26, LEG_H * 0.14, 14]} />
                <meshStandardMaterial map={frame} color="#3a2414" roughness={0.62} metalness={0.04} />
              </mesh>
              <mesh position={[0, LEG_MID - LEG_H * 0.2, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.32, LEG_H * 0.12, 14]} />
                <meshStandardMaterial map={frame} color="#3a2414" roughness={0.65} metalness={0.04} />
              </mesh>
              <mesh position={[0, LEG_BOTTOM + 0.08, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.4, 0.42, 0.16, 14]} />
                <meshStandardMaterial map={frame} color="#24160c" roughness={0.78} metalness={0.02} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, LEG_BOTTOM + 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[LEG * 2 - 0.4, 0.14, 0.24]} />
            <meshStandardMaterial map={frame} color="#2a180e" roughness={0.72} metalness={0.03} />
          </mesh>
          <mesh position={[0, LEG_BOTTOM + 0.32, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.24, 0.14, LEG * 2 - 0.4]} />
            <meshStandardMaterial map={frame} color="#2a180e" roughness={0.72} metalness={0.03} />
          </mesh>
        </>
      )}

      {/* ——— Moldura espessa com chanfro duplo ——— */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[8.9, 0.1, 8.9]} />
        <meshStandardMaterial color="#4a2e1c" roughness={0.58} metalness={0.04} />
      </mesh>
      {/* Outer bevel lip */}
      {[
        [0, 0.1, 4.36, 8.72, 0.07, 0.2],
        [0, 0.1, -4.36, 8.72, 0.07, 0.2],
        [4.36, 0.1, 0, 0.2, 0.07, 8.72],
        [-4.36, 0.1, 0, 0.2, 0.07, 8.72]
      ].map((v, i) => (
        <mesh key={`rim-${i}`} position={[v[0], v[1], v[2]]} castShadow receiveShadow>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial color="#5a3a22" roughness={0.48} metalness={0.1} />
        </mesh>
      ))}
      {/* Filete externo — fecha a borda sem entrar nas casas */}
      {[
        [0, 0.148, 4.36, 8.78, 0.018, 0.055],
        [0, 0.148, -4.36, 8.78, 0.018, 0.055],
        [4.36, 0.148, 0, 0.055, 0.018, 8.78],
        [-4.36, 0.148, 0, 0.055, 0.018, 8.78]
      ].map((v, i) => (
        <mesh key={`brass-out-${i}`} position={[v[0], v[1], v[2]]} raycast={() => null}>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial color="#e4c78a" metalness={0.9} roughness={0.22} />
        </mesh>
      ))}
      {/* Inner bevel */}
      {[
        [0, 0.118, 4.08, 8.16, 0.045, 0.1],
        [0, 0.118, -4.08, 8.16, 0.045, 0.1],
        [4.08, 0.118, 0, 0.1, 0.045, 8.16],
        [-4.08, 0.118, 0, 0.1, 0.045, 8.16]
      ].map((v, i) => (
        <mesh key={`inner-${i}`} position={[v[0], v[1], v[2]]} receiveShadow>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial color="#6b4a2c" roughness={0.42} metalness={0.12} />
        </mesh>
      ))}

      {/* Filete de latão quadrado — um anel cortava as casas em perspectiva */}
      {[
        [0, 0.132, 4.02, 8.08, 0.014, 0.04],
        [0, 0.132, -4.02, 8.08, 0.014, 0.04],
        [4.02, 0.132, 0, 0.04, 0.014, 8.08],
        [-4.02, 0.132, 0, 0.04, 0.014, 8.08]
      ].map((v, i) => (
        <mesh key={`brass-in-${i}`} position={[v[0], v[1], v[2]]}>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial color="#d4b06a" metalness={0.92} roughness={0.24} />
        </mesh>
      ))}

      {/* Friso decorativo entre moldura e casas */}
      {frieze.map((v, i) => (
        <mesh key={`fr-${i}`} position={[v[0], v[1], v[2]]} castShadow>
          <boxGeometry args={[v[3], v[4], v[5]]} />
          <meshStandardMaterial color="#c4a15a" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}

      {/* Cantoneiras ornamentadas de latão */}
      <BrassCorner x={-4.22} z={-4.22} theme={theme} />
      <BrassCorner x={4.22} z={-4.22} theme={theme} />
      <BrassCorner x={-4.22} z={4.22} theme={theme} />
      <BrassCorner x={4.22} z={4.22} theme={theme} />

      {/* 64 casas — geometria compartilhada; pick coplanar estável */}
      <group
        onPointerMissed={() => setHovered(null)}
        onPointerMove={(e) => {
          if (orbitMode) return;
          // Find nearest square under pointer via event object name / parent — use stop & state from children
          e.stopPropagation();
        }}
      >
        {squares.map(({ square, isLight }) => {
          const [x, , z] = squareToWorld(square, isFlipped);
          const isSelected = square === selectedSquare;
          const isLast = !!(lastMove && (lastMove.from === square || lastMove.to === square));
          const isCheck = square === kingInCheckSquare;
          const isLegal = legalTargetSquares.has(square);
          const isCapture = isLegal && occupiedSquares.has(square);

          let tint = isLight ? theme.lightSquare : theme.darkSquare;
          let emissive = '#000000';
          let pulse = false;
          if (isCheck) {
            tint = theme.check;
            emissive = theme.check;
            pulse = true;
          } else if (isSelected) {
            emissive = '#e8c56a';
            pulse = true;
          } else if (hovered === square) {
            tint = isLight ? '#f4e6cc' : '#a06a38';
          }

          return (
            <group
              key={square}
              onPointerOver={(e) => {
                e.stopPropagation();
                if (!orbitMode) setHovered(square);
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                setHovered((h) => (h === square ? null : h));
              }}
            >
              <SquareTile
                square={square}
                isLight={isLight}
                x={x}
                z={z}
                tint={tint}
                emissive={emissive}
                pulse={pulse}
                hovered={hovered === square}
                isLegal={isLegal}
                isCapture={isCapture}
                isLast={isLast}
                theme={theme}
                orbitMode={orbitMode}
                onSquarePointer={onSquarePointer}
                geo={squareGeo}
              />
            </group>
          );
        })}
      </group>

      {/* Coordenadas na faixa de madeira, entre os filetes de latão, viradas para quem joga */}
      {showCoordinates && (
        <group raycast={() => null}>
          {FILES.map((file, i) => {
            const x = i - 3.5;
            const z = (isFlipped ? -1 : 1) * 4.18;
            return (
              <Text
                key={`f-${file}`}
                position={[x, 0.155, z]}
                rotation={[-Math.PI / 2, 0, isFlipped ? Math.PI : 0]}
                fontSize={0.2}
                color="#d4b878"
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.008}
                outlineColor="#1a1008"
              >
                {file}
              </Text>
            );
          })}
          {RANKS.map((rank, i) => {
            const z = 3.5 - i;
            const x = (isFlipped ? 1 : -1) * 4.18;
            return (
              <Text
                key={`r-${rank}`}
                position={[x, 0.155, z]}
                rotation={[-Math.PI / 2, 0, isFlipped ? Math.PI : 0]}
                fontSize={0.2}
                color="#d4b878"
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.008}
                outlineColor="#1a1008"
              >
                {rank}
              </Text>
            );
          })}
        </group>
      )}
    </group>
  );
}
