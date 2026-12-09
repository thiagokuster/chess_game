import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { cameraViewPose, CameraViewPreset, ROOM_BOUNDS } from './cameraPose';
import { BOARD_SURFACE_Y } from './officeDesk';

export { heroCameraPose } from './cameraPose';

interface CameraRigProps {
  isFlipped: boolean;
  cameraResetToken: number;
  orbitMode: boolean;
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
  sideRailOpen?: boolean;
  viewPreset?: CameraViewPreset;
}

const _pos = new THREE.Vector3();
const _off = new THREE.Vector3();

function applyPose(
  camera: THREE.Camera,
  controls: OrbitControlsImpl | null,
  aspect: number,
  isFlipped: boolean,
  sideRailOpen: boolean,
  viewPreset: CameraViewPreset
) {
  const cam = camera as THREE.PerspectiveCamera;
  const pose = cameraViewPose(viewPreset, aspect, isFlipped, sideRailOpen);

  cam.fov = pose.fov;
  cam.near = 0.35;
  cam.far = 220;
  cam.position.copy(pose.position);
  cam.lookAt(pose.target);
  cam.updateProjectionMatrix();

  if (controls) {
    controls.target.copy(pose.target);
    controls.minDistance = pose.minDist;
    controls.maxDistance = pose.maxDist;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.update();
  }
}

export function CameraRig({
  isFlipped,
  cameraResetToken,
  orbitMode,
  controlsRef,
  sideRailOpen = false,
  viewPreset = 'hero'
}: CameraRigProps) {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = Math.max(0.45, size.width / Math.max(size.height, 1));
    applyPose(camera, controlsRef.current, aspect, isFlipped, sideRailOpen, viewPreset);
  }, [camera, cameraResetToken, isFlipped, controlsRef, size.width, size.height, sideRailOpen, viewPreset]);

  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Reaplica limites todo frame (HMR / OrbitControls às vezes zeram minDistance)
    const aspect = Math.max(0.45, size.width / Math.max(size.height, 1));
    const pose = cameraViewPose(viewPreset, aspect, isFlipped, sideRailOpen);
    controls.minDistance = pose.minDist;
    controls.maxDistance = pose.maxDist;

    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1.2, 1.2);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, BOARD_SURFACE_Y - 0.35, BOARD_SURFACE_Y + 0.45);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1.2, 1.2);

    _pos.copy(camera.position);
    _pos.x = THREE.MathUtils.clamp(_pos.x, -ROOM_BOUNDS.x, ROOM_BOUNDS.x);
    _pos.y = THREE.MathUtils.clamp(_pos.y, ROOM_BOUNDS.yMin, ROOM_BOUNDS.yMax);
    _pos.z = THREE.MathUtils.clamp(_pos.z, ROOM_BOUNDS.zMin, ROOM_BOUNDS.zMax);
    camera.position.copy(_pos);

    _off.copy(camera.position).sub(controls.target);
    let len = _off.length();
    if (len > 0.001) {
      if (len < controls.minDistance) {
        _off.multiplyScalar(controls.minDistance / len);
        camera.position.copy(controls.target).add(_off);
      } else if (len > controls.maxDistance) {
        _off.multiplyScalar(controls.maxDistance / len);
        camera.position.copy(controls.target).add(_off);
      }
    }

    // Segunda passagem: se o minDist empurrou para fora da sala / para dentro da mesa, corrige
    _pos.copy(camera.position);
    _pos.x = THREE.MathUtils.clamp(_pos.x, -ROOM_BOUNDS.x, ROOM_BOUNDS.x);
    _pos.y = THREE.MathUtils.clamp(_pos.y, ROOM_BOUNDS.yMin, ROOM_BOUNDS.yMax);
    _pos.z = THREE.MathUtils.clamp(_pos.z, ROOM_BOUNDS.zMin, ROOM_BOUNDS.zMax);
    camera.position.copy(_pos);

    _off.copy(camera.position).sub(controls.target);
    len = _off.length();
    if (len > 0.001 && len < controls.minDistance) {
      // Empurra só no XZ para não furar o yMin / mesa
      _off.y = Math.max(_off.y, ROOM_BOUNDS.yMin - controls.target.y);
      const flat = new THREE.Vector3(_off.x, 0, _off.z);
      if (flat.lengthSq() < 1e-6) {
        flat.set(0, 0, camera.position.z >= 0 ? 1 : -1);
      }
      flat.setLength(Math.sqrt(Math.max(controls.minDistance ** 2 - _off.y ** 2, 4)));
      camera.position.set(
        controls.target.x + flat.x,
        Math.max(ROOM_BOUNDS.yMin, controls.target.y + _off.y),
        controls.target.z + flat.z
      );
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.4}
      maxPolarAngle={Math.PI * 0.4}
      minAzimuthAngle={-Infinity}
      maxAzimuthAngle={Infinity}
      enableRotate
      zoomSpeed={0.95}
      rotateSpeed={0.9}
      mouseButtons={{
        LEFT: orbitMode ? THREE.MOUSE.ROTATE : (-1 as unknown as THREE.MOUSE),
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE
      }}
      touches={{
        ONE: orbitMode ? THREE.TOUCH.ROTATE : (-1 as unknown as THREE.TOUCH),
        TWO: THREE.TOUCH.DOLLY_ROTATE
      }}
    />
  );
}
