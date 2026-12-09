import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DESK_TOP_Y } from '../officeDesk';

const TOP_W = 11.6;
const TOP_D = 9.2;
const TOP_H = 0.32;
const FLOOR = 0.9;

/**
 * Mesa de escritório sob o tabuleiro. Não participa do raycast
 * para o clique continuar nas casas.
 */
export function OfficeDesk() {
  const root = useRef<THREE.Group>(null);
  const wood = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#8d5a32',
        roughness: 0.62,
        metalness: 0.04
      }),
    []
  );
  const edge = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4a2c18',
        roughness: 0.72,
        metalness: 0.03
      }),
    []
  );
  const leather = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1a4334';
      ctx.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 1800; i++) {
        const light = Math.random() > 0.5;
        ctx.fillStyle = light ? 'rgba(210,235,210,0.02)' : 'rgba(0,0,0,0.035)';
        ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 8, 2);
      }
      ctx.strokeStyle = '#e4d2a4';
      ctx.lineWidth = 5;
      ctx.setLineDash([16, 14]);
      ctx.strokeRect(36, 36, 952, 952);
      ctx.strokeRect(52, 52, 920, 920);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 16;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    return new THREE.MeshStandardMaterial({
      map,
      color: '#ffffff',
      roughness: 0.9,
      metalness: 0.02
    });
  }, []);
  const leatherEdge = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#0e241c',
        roughness: 0.94,
        metalness: 0.02
      }),
    []
  );
  const legMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3a2414',
        roughness: 0.7,
        metalness: 0.04
      }),
    []
  );

  useLayoutEffect(() => {
    root.current?.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.raycast = () => {};
    });
  }, []);

  const topCenter = DESK_TOP_Y - TOP_H / 2;
  const legH = topCenter - TOP_H / 2 - FLOOR;
  const legY = FLOOR + legH / 2;
  const insetX = TOP_W / 2 - 0.7;
  const insetZ = TOP_D / 2 - 0.7;

  return (
    <group ref={root}>
      <mesh position={[0, DESK_TOP_Y + 0.004, 0]} material={leatherEdge} receiveShadow>
        <boxGeometry args={[8.9, 0.012, 8.5]} />
      </mesh>
      <mesh position={[0, DESK_TOP_Y + 0.014, 0]} material={leather} receiveShadow>
        <boxGeometry args={[8.45, 0.016, 8.05]} />
      </mesh>
      <mesh position={[0, topCenter, 0]} material={wood} castShadow receiveShadow>
        <boxGeometry args={[TOP_W, TOP_H, TOP_D]} />
      </mesh>
      <mesh position={[0, topCenter - 0.02, 0]} material={edge} castShadow receiveShadow>
        <boxGeometry args={[TOP_W + 0.18, 0.08, TOP_D + 0.18]} />
      </mesh>
      <mesh position={[0, topCenter - 0.28, 0]} material={edge} castShadow receiveShadow>
        <boxGeometry args={[TOP_W - 0.45, 0.22, TOP_D - 0.4]} />
      </mesh>
      {(
        [
          [-insetX, -insetZ],
          [insetX, -insetZ],
          [-insetX, insetZ],
          [insetX, insetZ]
        ] as const
      ).map(([x, z], i) => (
        <mesh key={i} position={[x, legY, z]} material={legMat} castShadow receiveShadow>
          <boxGeometry args={[0.42, legH, 0.42]} />
        </mesh>
      ))}
    </group>
  );
}
