import * as THREE from "three";

const _vDirW = new THREE.Vector3();
const _vPoleOrthoW = new THREE.Vector3();
const _vUnproj = new THREE.Vector3();
const _vRayDir = new THREE.Vector3();
const _qParentW = new THREE.Quaternion();
const _qRestW = new THREE.Quaternion();
const _qDesiredWorldW = new THREE.Quaternion();
const _qParentInvW = new THREE.Quaternion();

/**
 * IK analítica cerrada de 2 huesos en espacio mundo (sin allocations por frame).
 * Basada en la formulación exacta validada en CrazyPP/src/game/modules/avatar_ik.js.
 */
export function solveTwoBoneWorld(
  shoulderW: THREE.Vector3,
  targetW: THREE.Vector3,
  poleW: THREE.Vector3,
  lenA: number,
  lenB: number,
  outElbowW: THREE.Vector3,
  outWristW: THREE.Vector3
): void {
  _vDirW.subVectors(targetW, shoulderW);
  let dist = _vDirW.length();
  if (dist < 1e-5) {
    _vDirW.set(0, -1, 0);
    dist = 1e-5;
  } else {
    _vDirW.divideScalar(dist);
  }

  const minReach = Math.abs(lenA - lenB) + 0.008;
  const maxReach = (lenA + lenB) * 0.975;
  const clampedDist = THREE.MathUtils.clamp(dist, minReach, maxReach);

  if (Math.abs(clampedDist - dist) > 1e-5) {
    outWristW.copy(shoulderW).addScaledVector(_vDirW, clampedDist);
    dist = clampedDist;
  } else {
    outWristW.copy(targetW);
  }

  const dotPole = poleW.dot(_vDirW);
  _vPoleOrthoW.copy(poleW).addScaledVector(_vDirW, -dotPole);
  if (_vPoleOrthoW.lengthSq() < 1e-6) {
    _vPoleOrthoW.set(0, -1, 0).addScaledVector(_vDirW, -_vDirW.y);
    if (_vPoleOrthoW.lengthSq() < 1e-6) {
      _vPoleOrthoW.set(1, 0, 0);
    }
  }
  _vPoleOrthoW.normalize();

  const cosA = THREE.MathUtils.clamp(
    (lenA * lenA + dist * dist - lenB * lenB) / (2 * lenA * dist),
    -1,
    1
  );
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  outElbowW
    .copy(shoulderW)
    .addScaledVector(_vDirW, lenA * cosA)
    .addScaledVector(_vPoleOrthoW, lenA * sinA);
}

/**
 * Aplica un delta de rotación en espacio MUNDO sobre la pose bind (restQuat) del hueso,
 * evitando rotación acumulada e independientemente de los ejes locales del rig Mixamo.
 */
export function applyWorldDeltaFromRest(
  bone: THREE.Object3D | null | undefined,
  restQuat: THREE.Quaternion | null | undefined,
  qDeltaWorld: THREE.Quaternion | null | undefined
): void {
  if (!bone || !bone.parent || !restQuat || !qDeltaWorld) return;
  bone.parent.getWorldQuaternion(_qParentW);
  _qRestW.multiplyQuaternions(_qParentW, restQuat);
  _qDesiredWorldW.multiplyQuaternions(qDeltaWorld, _qRestW);
  _qParentInvW.copy(_qParentW).invert();
  bone.quaternion.multiplyQuaternions(_qParentInvW, _qDesiredWorldW);
}

/**
 * Máquina mira hacia +Z en su espacio root:
 * - Su hombro derecho (`mixamorig:RightShoulder`) está en -X (izquierda de pantalla).
 * - Su hombro izquierdo (`mixamorig:LeftShoulder`) está en +X (derecha de pantalla).
 */
export function selectPointingArm(targetLocalX: number): "left" | "right" {
  return targetLocalX < 0 ? "right" : "left";
}

export interface LookAngles {
  yaw: number;
  pitch: number;
}

/**
 * Calcula ángulos anatómicos de mirada (yaw/pitch) respecto al frente +Z de Máquina
 * con límites anti-"Exorcista" estrictos.
 */
export function computeLookAngles(
  headPosLocal: THREE.Vector3,
  targetPosLocal: THREE.Vector3
): LookAngles {
  const dx = targetPosLocal.x - headPosLocal.x;
  const dy = targetPosLocal.y - headPosLocal.y;
  const dz = Math.max(0.25, targetPosLocal.z - headPosLocal.z);

  const rawYaw = Math.atan2(dx, dz);
  const horiz = Math.hypot(dx, dz);
  const rawPitch = -Math.atan2(dy, Math.max(0.25, horiz));

  return {
    yaw: THREE.MathUtils.clamp(rawYaw, -0.55, 0.55),
    pitch: THREE.MathUtils.clamp(rawPitch, -0.28, 0.25),
  };
}

/**
 * Desproyecta un punto normalizado de pantalla (nx01, ny01 ∈ [0..1] desde esquina
 * superior izquierda del canvas) sobre el plano mundo z = planeZ mediante intersección
 * exacta rayo-plano, garantizando 0 px de desajuste en cualquier relación de aspecto.
 */
export function unprojectScreenToPlaneZ(
  nx01: number,
  ny01: number,
  camera: THREE.Camera,
  planeZ: number,
  out: THREE.Vector3
): boolean {
  const ndcX = nx01 * 2 - 1;
  const ndcY = -(ny01 * 2 - 1);

  _vUnproj.set(ndcX, ndcY, 0.5).unproject(camera);
  _vRayDir.subVectors(_vUnproj, camera.position);
  if (Math.abs(_vRayDir.z) < 1e-6) {
    return false;
  }

  const t = (planeZ - camera.position.z) / _vRayDir.z;
  if (t <= 0) {
    return false;
  }

  out.copy(camera.position).addScaledVector(_vRayDir, t);
  return true;
}
