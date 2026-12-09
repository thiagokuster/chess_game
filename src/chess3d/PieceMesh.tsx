import { Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { PieceColor } from '../types/chess';
import { glbPath, probeGlb } from './PieceRegistry';
import { ProceduralMedieval } from './pieces/ProceduralMedieval';
import { pieceMaterials } from './materials';

/** Target heights in board units — Staunton hierarchy */
const TARGET_H: Record<string, number> = {
  p: 0.5,
  n: 0.74,
  b: 0.78,
  r: 0.76,
  q: 1.22,
  k: 1.38
};

function GltfPiece({ path, type, color }: { path: string; type: string; color: PieceColor }) {
  const { scene } = useGLTF(path);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    const white = color === 'w';

    let shadowCasterSet = false;
    c.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      // 1 caster por peça — reduz passes de sombra sem mudar interação
      mesh.castShadow = !shadowCasterSet;
      shadowCasterSet = true;
      mesh.receiveShadow = true;
      // Visuals never pick — PiecesLayer owns a short hit cylinder so pawn
      // meshes do not swallow clicks on e3/e4 in front of the camera.
      mesh.raycast = () => {};

      const kit = pieceMaterials(color);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next: THREE.Material[] = [];
      for (const raw of mats) {
        if (!raw) continue;
        const name = (raw.name || '').toLowerCase();
        const src = raw as THREE.MeshStandardMaterial;
        const textured = !!(src.map || src.normalMap || src.roughnessMap || src.metalnessMap);
        if (textured) {
          const mat = src.clone();
          // A cor multiplica o mapa. Escurecer aqui esmaga o albedo e vira mancha.
          mat.color.set('#ffffff');
          mat.side = THREE.FrontSide;
          mat.envMapIntensity = white ? 0.42 : 0.34;
          for (const tex of [
            mat.map,
            mat.normalMap,
            mat.roughnessMap,
            mat.metalnessMap,
            mat.aoMap,
            mat.emissiveMap
          ]) {
            if (!tex) continue;
            tex.anisotropy = 16;
            tex.magFilter = THREE.LinearFilter;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.generateMipmaps = true;
            tex.needsUpdate = true;
          }
          mat.needsUpdate = true;
          next.push(mat);
          continue;
        }
        // Sem textura: entalhes / ferragens → ouro; resto → corpo marfim ou metal escuro
        const isMetalish =
          name.includes('gold') ||
          name.includes('metal') ||
          name.includes('brass') ||
          (src.metalness != null && src.metalness > 0.55);
        const mat = (isMetalish ? kit.gold : kit.body).clone();
        mat.envMapIntensity = white ? 0.65 : 0.85;
        mat.needsUpdate = true;
        next.push(mat);
      }
      if (next.length === 1) mesh.material = next[0];
      else if (next.length > 1) mesh.material = next;
    });

    // Normalize to consistent heights; center XZ and ground Y.
    // RetroPC pieces already face the opponent (white −Z, black +Z).
    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    box.getSize(size);
    const target = TARGET_H[type.toLowerCase()] ?? 0.85;
    const s = target / Math.max(size.y, 0.001);
    c.scale.setScalar(s);
    c.updateMatrixWorld(true);
    const grounded = new THREE.Box3().setFromObject(c);
    const center = new THREE.Vector3();
    grounded.getCenter(center);
    c.position.x -= center.x;
    c.position.z -= center.z;
    c.position.y -= grounded.min.y;

    if (type.toLowerCase() === 'k') {
      const inv = 1 / Math.max(c.scale.x, 1e-6);
      const finialMat = new THREE.MeshStandardMaterial({
        color: white ? '#eef2f8' : '#d5dbe6',
        metalness: 0.55,
        roughness: 0.32
      });
      const finial = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07 * inv, 0.012 * inv, 8, 18), finialMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = (TARGET_H.k - 0.02) * inv;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.04 * inv, 12, 10), finialMat);
      ball.position.y = (TARGET_H.k + 0.05) * inv;
      finial.add(ring, ball);
      c.add(finial);
    }

    return c;
  }, [scene, type, color]);

  return <primitive object={clone} />;
}

export function PieceMesh({
  type,
  color,
  selected
}: {
  type: string;
  color: PieceColor;
  selected?: boolean;
}) {
  const path = glbPath(color, type);
  const [useGlb, setUseGlb] = useState(true);

  useEffect(() => {
    let alive = true;
    probeGlb(path).then((ok) => {
      if (alive) setUseGlb(ok);
    });
    return () => {
      alive = false;
    };
  }, [path]);

  return (
    <group
      scale={selected ? 1.08 : 1}
      position={[0, selected ? 0.05 : 0, 0]}
      ref={(node) => {
        // Procedural fallback meshes also must not steal clicks from legal targets
        node?.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh && !mesh.userData.__pick) mesh.raycast = () => {};
        });
      }}
    >
      {useGlb ? (
        <Suspense fallback={<ProceduralMedieval type={type} color={color} />}>
          <GltfPiece path={path} type={type} color={color} />
        </Suspense>
      ) : (
        <ProceduralMedieval type={type} color={color} />
      )}
    </group>
  );
}
