import { useLayoutEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { GraphicsTier } from '../GraphicsQuality';
import { getOfficeFloorTexture } from './officeFloor';

const OFFICE_URL = '/models/office.glb?v=5';

/**
 * The model is in meters. Scale 9 makes a 2 m door about 18 world units,
 * so the fixed board (~6.9 units, a large set on the floor) sits in the
 * middle of the room instead of filling it. Floor Y is just under the frame.
 */
const OFFICE_SCALE = 9;
const FLOOR_Y = 0.86;

export function OfficeEnvironment({ tier }: { tier: GraphicsTier }) {
  const { scene } = useGLTF(OFFICE_URL);
  const clone = useMemo(() => scene.clone(true), [scene]);
  const gl = useThree((s) => s.gl);

  useLayoutEffect(() => {
    const floorTex = getOfficeFloorTexture(tier === 'low' ? 1024 : 2048);
    floorTex.anisotropy = gl.capabilities.getMaxAnisotropy();
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.raycast = () => {};
      mesh.castShadow = false;
      mesh.receiveShadow = tier !== 'low';
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const raw of mats) {
        const mat = raw as THREE.MeshStandardMaterial;
        if (!mat) continue;
        if (mat.name === 'floor.001') {
          mat.map = floorTex;
          mat.color.set('#ffffff');
          mat.needsUpdate = true;
        }
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.65;
      }
    });
  }, [clone, tier, gl]);

  return (
    <group position={[0, FLOOR_Y, 0]} scale={OFFICE_SCALE}>
      <primitive object={clone} />
    </group>
  );
}

useGLTF.preload(OFFICE_URL);
