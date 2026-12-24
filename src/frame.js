import * as THREE from 'three';

export const UP = new THREE.Vector3(0, 1, 0);

// Object3D local forward is −z.
// rotation.y = θ (CCW from above) maps local (0,0,−1) to (−sin θ, 0, −cos θ).
// yaw 0 → (0,0,−1). yaw = π/2 → (−1,0,0).

export function forwardFromYaw(yaw, out = new THREE.Vector3()) {
  out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  return out;
}

/** Yaw that points local −z along (dx, dz). */
export function yawFromDirection(dx, dz) {
  return Math.atan2(-dx, -dz);
}

export function damp(current, target, dt, speed) {
  return current + (target - current) * (1 - Math.exp(-speed * dt));
}

export function dampAngle(current, target, dt, speed) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * (1 - Math.exp(-speed * dt));
}

/**
 * Planar basis read from the camera, every frame.
 * right = forward × up. Camera behind the player, forward (0,0,−1) → right (1,0,0).
 * Do not pass `fwd` into another function that writes it.
 */
export function cameraPlanarBasis(camera, fwd, right) {
  camera.getWorldDirection(fwd);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, -1);
  else fwd.normalize();
  right.crossVectors(fwd, UP);
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
  else right.normalize();
}

export function selfTestFrameMath() {
  const f0 = forwardFromYaw(0);
  const f90 = forwardFromYaw(Math.PI / 2);
  const y0 = yawFromDirection(0, -1);
  const y90 = yawFromDirection(-1, 0);
  const y = 0.7;
  const f = forwardFromYaw(y);
  const y2 = yawFromDirection(f.x, f.z);
  const wrapped = Math.atan2(Math.sin(y - y2), Math.cos(y - y2));
  // right = forward × up with forward (0,0,−1) is (1,0,0)
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, -1), UP);
  return {
    yaw0ForwardZ: Math.abs(f0.x) < 1e-6 && f0.z < -0.999,
    yaw90ForwardX: f90.x < -0.999 && Math.abs(f90.z) < 1e-6,
    dirNegZYaw0: Math.abs(y0) < 1e-6,
    dirNegXYaw90: Math.abs(y90 - Math.PI / 2) < 1e-6,
    roundTrip: Math.abs(wrapped) < 1e-5,
    rightIsPosX: right.x > 0.999 && Math.abs(right.z) < 1e-6,
  };
}
