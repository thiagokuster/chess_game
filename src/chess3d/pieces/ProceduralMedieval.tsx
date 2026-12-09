import { useMemo } from 'react';
import * as THREE from 'three';
import { PieceColor } from '../../types/chess';
import { pieceMaterials } from '../materials';

function lathe(points: [number, number][], segments = 64) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments
  );
}

function Pedestal({
  body,
  gold,
  scale = 1
}: {
  body: THREE.Material;
  gold: THREE.Material;
  scale?: number;
}) {
  const geo = useMemo(
    () =>
      lathe([
        [0.0, 0],
        [0.34 * scale, 0],
        [0.36 * scale, 0.015],
        [0.32 * scale, 0.045],
        [0.26 * scale, 0.08],
        [0.2 * scale, 0.12],
        [0.16 * scale, 0.18],
        [0.17 * scale, 0.22],
        [0.14 * scale, 0.26]
      ]),
    [scale]
  );
  return (
    <group>
      <mesh castShadow receiveShadow geometry={geo} material={body} />
      <mesh castShadow position={[0, 0.055, 0]} rotation={[Math.PI / 2, 0, 0]} material={gold}>
        <torusGeometry args={[0.28 * scale, 0.011, 8, 48]} />
      </mesh>
      <mesh castShadow position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={gold}>
        <torusGeometry args={[0.155 * scale, 0.012, 8, 40]} />
      </mesh>
    </group>
  );
}

function Collar({ y, r, gold }: { y: number; r: number; gold: THREE.Material }) {
  return (
    <mesh castShadow position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={gold}>
      <torusGeometry args={[r, 0.013, 8, 36]} />
    </mesh>
  );
}

/**
 * Distinct Staunton-antique silhouettes (fallback when GLB missing).
 * Each type has unique lathe profile / construction — not a shared stem with a hat swap.
 */
export function ProceduralMedieval({ type, color }: { type: string; color: PieceColor }) {
  const m = useMemo(() => pieceMaterials(color), [color]);
  const t = type.toLowerCase();

  const geos = useMemo(
    () => ({
      // Pawn: short stem + classic ball head
      pawn: lathe([
        [0.12, 0.26],
        [0.1, 0.36],
        [0.11, 0.46],
        [0.13, 0.52],
        [0.1, 0.56],
        [0.14, 0.6],
        [0.15, 0.68],
        [0.12, 0.78],
        [0.07, 0.86],
        [0, 0.9]
      ]),
      // Rook: cylindrical tower body
      rook: lathe([
        [0.15, 0.26],
        [0.16, 0.34],
        [0.15, 0.5],
        [0.17, 0.58],
        [0.2, 0.64]
      ]),
      // Bishop: mitre with cut
      bishop: lathe([
        [0.12, 0.26],
        [0.14, 0.38],
        [0.11, 0.5],
        [0.13, 0.58],
        [0.1, 0.68],
        [0.12, 0.74],
        [0.08, 0.86],
        [0.04, 0.96],
        [0, 1.0]
      ]),
      // Queen: coronet waist
      queen: lathe([
        [0.14, 0.26],
        [0.16, 0.4],
        [0.12, 0.52],
        [0.15, 0.62],
        [0.11, 0.72],
        [0.14, 0.8],
        [0.12, 0.86]
      ]),
      // King: tallest, cross-ready crown cylinder
      king: lathe([
        [0.15, 0.26],
        [0.17, 0.42],
        [0.13, 0.54],
        [0.16, 0.64],
        [0.12, 0.76],
        [0.15, 0.86],
        [0.13, 0.92]
      ])
    }),
    []
  );

  if (t === 'p') {
    return (
      <group>
        <Pedestal body={m.body} gold={m.gold} scale={0.92} />
        <mesh castShadow geometry={geos.pawn} material={m.body} />
        <Collar y={0.56} r={0.12} gold={m.gold} />
      </group>
    );
  }

  if (t === 'r') {
    return (
      <group>
        <Pedestal body={m.stone} gold={m.gold} />
        <mesh castShadow geometry={geos.rook} material={m.stone} />
        <Collar y={0.6} r={0.175} gold={m.gold} />
        <mesh castShadow position={[0, 0.72, 0]} material={m.stone}>
          <cylinderGeometry args={[0.24, 0.22, 0.12, 8]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <mesh key={i} castShadow position={[Math.cos(a) * 0.17, 0.88, Math.sin(a) * 0.17]} material={m.stone}>
              <boxGeometry args={[0.1, 0.18, 0.1]} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (t === 'n') {
    // Sculpted knight — neck + head blocks, not a lathe clone of the bishop
    return (
      <group>
        <Pedestal body={m.body} gold={m.gold} />
        <mesh castShadow position={[0, 0.4, -0.02]} material={m.body}>
          <cylinderGeometry args={[0.1, 0.15, 0.32, 20]} />
        </mesh>
        <Collar y={0.28} r={0.14} gold={m.gold} />
        <mesh castShadow position={[0.04, 0.58, 0.02]} rotation={[0.35, 0.15, -0.2]} material={m.metal}>
          <boxGeometry args={[0.16, 0.28, 0.2]} />
        </mesh>
        <mesh castShadow position={[0.18, 0.74, 0.06]} rotation={[0.15, 0.5, 0.05]} material={m.body}>
          <boxGeometry args={[0.26, 0.14, 0.14]} />
        </mesh>
        <mesh castShadow position={[0.3, 0.76, 0.08]} material={m.body}>
          <sphereGeometry args={[0.07, 16, 14]} />
        </mesh>
        <mesh castShadow position={[0.22, 0.9, 0]} rotation={[0, 0, 0.4]} material={m.metal}>
          <coneGeometry args={[0.03, 0.12, 6]} />
        </mesh>
        <mesh castShadow position={[0.14, 0.9, -0.04]} rotation={[0, 0, -0.25]} material={m.metal}>
          <coneGeometry args={[0.028, 0.1, 6]} />
        </mesh>
        <mesh castShadow position={[-0.04, 0.62, 0.08]} rotation={[0.3, 0, 0.5]} material={m.gold}>
          <boxGeometry args={[0.04, 0.12, 0.03]} />
        </mesh>
      </group>
    );
  }

  if (t === 'b') {
    return (
      <group>
        <Pedestal body={m.body} gold={m.gold} />
        <mesh castShadow geometry={geos.bishop} material={m.body} />
        <Collar y={0.58} r={0.125} gold={m.gold} />
        {/* Mitre cleft */}
        <mesh position={[0.02, 0.9, 0.06]} rotation={[0.1, 0, 0.15]} material={m.wood}>
          <boxGeometry args={[0.03, 0.18, 0.06]} />
        </mesh>
        <mesh castShadow position={[0, 1.02, 0]} material={m.gold}>
          <sphereGeometry args={[0.035, 12, 10]} />
        </mesh>
      </group>
    );
  }

  if (t === 'q') {
    return (
      <group>
        <Pedestal body={m.body} gold={m.gold} scale={1.05} />
        <mesh castShadow geometry={geos.queen} material={m.body} />
        <Collar y={0.62} r={0.135} gold={m.gold} />
        <mesh castShadow position={[0, 0.9, 0]} material={m.metal}>
          <cylinderGeometry args={[0.15, 0.13, 0.08, 24]} />
        </mesh>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} castShadow position={[Math.cos(a) * 0.11, 1.0, Math.sin(a) * 0.11]} material={m.gold}>
              <coneGeometry args={[0.028, 0.14, 6]} />
            </mesh>
          );
        })}
        <mesh castShadow position={[0, 1.06, 0]} material={m.gold}>
          <sphereGeometry args={[0.04, 12, 10]} />
        </mesh>
      </group>
    );
  }

  // King
  return (
    <group>
      <Pedestal body={m.body} gold={m.gold} scale={1.08} />
      <mesh castShadow geometry={geos.king} material={m.metal} />
      <Collar y={0.64} r={0.145} gold={m.gold} />
      <mesh castShadow position={[0, 0.96, 0]} material={m.body}>
        <cylinderGeometry args={[0.14, 0.13, 0.1, 24]} />
      </mesh>
      <mesh castShadow position={[0, 1.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.gold}>
        <torusGeometry args={[0.1, 0.016, 8, 28]} />
      </mesh>
      <mesh castShadow position={[0, 1.2, 0]} material={m.gold}>
        <boxGeometry args={[0.045, 0.26, 0.045]} />
      </mesh>
      <mesh castShadow position={[0, 1.24, 0]} material={m.gold}>
        <boxGeometry args={[0.15, 0.045, 0.045]} />
      </mesh>
    </group>
  );
}
