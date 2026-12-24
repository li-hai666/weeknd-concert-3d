import * as THREE from 'three';
import { createPerson, setPersonFirstPerson, updatePerson } from './person.js';
import {
  cameraPlanarBasis, damp, dampAngle, yawFromDirection,
} from './frame.js';
import { ANDROID, SPAWN, resolveMovement, stageHeight, tunnelMuffle } from './layout.js';
import { FOOTAGE, VIEWS, createShots } from './shots.js';

const EYE = 1.62;
const LOOK_Y = 1.38;

export function createPlayer(scene) {
  const person = createPerson({
    coat: 0x262d3a,
    phone: false,
    wristband: true,
    shirtIndex: 1,
    skinIndex: 2,
  });
  scene.add(person.root);

  const velocity = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const wish = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const aimPoint = new THREE.Vector3();
  const stageFocus = new THREE.Vector3(ANDROID.x, 16, ANDROID.z);
  const raycaster = new THREE.Raycaster();
  const aim = new THREE.Vector3();

  const viewRig = new THREE.Group();
  const viewArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.26, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x262d3a, roughness: 0.82 }),
  );
  viewArm.position.set(0.34, -0.34, -0.72);
  viewArm.rotation.set(0.9, 0.2, -0.5);
  viewArm.scale.set(0.7, 0.55, 0.7);
  const viewBandMat = new THREE.MeshStandardMaterial({
    color: 0xff2230,
    emissive: new THREE.Color(0xff1828),
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  const viewBand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12), viewBandMat);
  viewBand.position.set(0.39, -0.25, -0.82);
  viewBand.rotation.set(0.9, 0.2, -0.5);
  viewRig.add(viewArm, viewBand);
  viewRig.visible = false;
  scene.add(viewRig);

  const shots = createShots();
  const state = {
    mode: 'third',
    yaw: 0,
    pitch: 0.08,
    orbitYaw: 0,
    orbitPitch: 0.22,
    standYaw: 0,
    standPitch: 0,
    shotYaw: 0,
    shotPitch: 0,
    distance: 4.6,
    cheer: 0,
    crouch: 0,
    vy: 0,
    jumpOffset: 0,
    airborne: 0,
    bob: 0,
    locked: false,
  };
  // Front stands: +z of the stage, above the crowd, looking back at her face.
  const standPos = new THREE.Vector3(0, 14, 66);
  const standAim = new THREE.Vector3();

  function useFov(camera, fov) {
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  function placeCamera(camera, dt = 0, time = 0) {
    const p = person.root.position;
    if (FOOTAGE.has(state.mode)) {
      viewRig.visible = false;
      shots.frame(state.mode, camera, dt, time, state.shotYaw, state.shotPitch);
      return;
    }
    useFov(camera, 68);
    if (state.mode === 'stand') {
      viewRig.visible = false;
      camera.position.copy(standPos);
      standAim.set(
        ANDROID.x + Math.sin(state.standYaw) * 22,
        9 + state.standPitch * 14,
        ANDROID.z,
      );
      camera.lookAt(standAim);
      return;
    }
    if (state.mode === 'first') {
      const bob = Math.sin(state.bob) * 0.025 * Math.min(velocity.length() / 2.5, 1) * (1 - state.airborne);
      camera.position.set(p.x, p.y + EYE - state.crouch * 0.56 + bob, p.z);
      const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), state.yaw);
      const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), state.pitch);
      camera.quaternion.copy(qYaw).multiply(qPitch);
      viewRig.position.copy(camera.position);
      viewRig.quaternion.copy(camera.quaternion);
      viewRig.visible = state.cheer > 0.35;
      viewBandMat.emissiveIntensity = 0.8 + state.cheer * 1.8;
      return;
    }
    viewRig.visible = false;
    const tunnel = p.z > 74;
    const cp = Math.cos(state.orbitPitch);
    const backX = Math.sin(state.orbitYaw);
    const backZ = Math.cos(state.orbitYaw);
    const dist = tunnel ? Math.min(state.distance, 3.3) : state.distance;
    const horiz = dist * cp;
    camera.position.set(
      p.x + backX * horiz,
      p.y + (tunnel ? 2.05 : 2.15) - state.crouch * 0.42,
      p.z + backZ * horiz,
    );
    const reach = tunnel ? 12 : 16;
    aimPoint.set(
      p.x - backX * reach,
      p.y + (tunnel ? 1.55 : 4.2 + state.orbitPitch * 6),
      p.z - backZ * reach,
    );
    if (!tunnel) aimPoint.lerp(stageFocus, 0.62);
    camera.lookAt(aimPoint);
  }

  function pullCamera(camera, occluders) {
    if (state.mode !== 'third' || occluders.length === 0) return;
    lookTarget.set(person.root.position.x, person.root.position.y + LOOK_Y, person.root.position.z);
    aim.copy(camera.position).sub(lookTarget);
    const dist = aim.length();
    if (dist < 0.2) return;
    aim.multiplyScalar(1 / dist);
    raycaster.set(lookTarget, aim);
    raycaster.far = dist;
    const hits = raycaster.intersectObjects(occluders, false);
    if (hits.length && hits[0].distance < dist - 0.15) {
      const d = Math.max(0.55, hits[0].distance - 0.28);
      camera.position.copy(lookTarget).addScaledVector(aim, d);
    }
    if (camera.position.y < 0.4) camera.position.y = 0.4;
  }

  function teleport(x, z) {
    person.root.position.set(x, stageHeight(x, z), z);
    velocity.set(0, 0, 0);
  }

  function reset() {
    const keep = state.mode;
    state.yaw = 0;
    state.pitch = 0.08;
    state.orbitYaw = 0;
    state.orbitPitch = 0.22;
    state.standYaw = 0;
    state.standPitch = 0;
    state.shotYaw = 0;
    state.shotPitch = 0;
    state.distance = 4.6;
    state.cheer = 0;
    state.crouch = 0;
    state.vy = 0;
    state.jumpOffset = 0;
    state.airborne = 0;
    state.locked = false;
    state.mode = keep;
    shots.reset();
    setPersonFirstPerson(person.parts, keep === 'first');
    teleport(SPAWN.x, SPAWN.z);
    person.root.rotation.y = 0;
  }

  function setMode(mode) {
    if (!VIEWS.includes(mode)) return;
    if (mode === state.mode) return;
    if (mode === 'first' && state.mode === 'third') {
      state.yaw = state.orbitYaw;
      state.pitch = THREE.MathUtils.clamp(state.orbitPitch * 0.35, -0.4, 0.6);
    } else if (mode === 'third' && state.mode === 'first') {
      state.orbitYaw = state.yaw;
      state.orbitPitch = 0.22;
    }
    state.mode = mode;
    state.shotYaw = 0;
    state.shotPitch = 0;
    shots.reset();
    setPersonFirstPerson(person.parts, mode === 'first');
  }

  function toggleMode() {
    const i = Math.max(0, VIEWS.indexOf(state.mode));
    setMode(VIEWS[(i + 1) % VIEWS.length]);
  }

  function seekShot(u) {
    shots.seek(state.mode, u);
  }

  reset();

  function update(dt, time, camera, input, cue, occluders) {
    const parked = state.mode === 'stand' || FOOTAGE.has(state.mode);
    if (!state.locked) {
      if (state.mode === 'stand') {
        state.standYaw = THREE.MathUtils.clamp(state.standYaw - input.lookX * 0.0015, -0.7, 0.7);
        state.standPitch = THREE.MathUtils.clamp(state.standPitch - input.lookY * 0.0012, -0.4, 0.55);
      } else if (parked) {
        state.shotYaw = THREE.MathUtils.clamp(state.shotYaw - input.lookX * 0.0015, -0.7, 0.7);
        state.shotPitch = THREE.MathUtils.clamp(state.shotPitch - input.lookY * 0.0012, -0.4, 0.55);
      } else if (state.mode === 'first') {
        state.yaw -= input.lookX * 0.0022;
        state.pitch = THREE.MathUtils.clamp(state.pitch - input.lookY * 0.002, -1.05, 1.15);
        person.root.rotation.y = state.yaw;
      } else {
        state.orbitYaw -= input.lookX * 0.0022;
        state.orbitPitch = THREE.MathUtils.clamp(state.orbitPitch - input.lookY * 0.0018, 0.08, 1.02);
        state.distance = THREE.MathUtils.clamp(state.distance + input.wheel * 0.004, 2.3, 7.2);
      }

      cameraPlanarBasis(camera, fwd, right);
      wish.set(0, 0, 0);
      if (input.f || input.r) {
        wish.addScaledVector(fwd, input.f).addScaledVector(right, input.r);
        if (wish.lengthSq() > 1) wish.normalize();
      }
      const crouchWanted = !parked && !!input.crouch;
      state.crouch = damp(state.crouch, crouchWanted ? 1 : 0, dt, 12);

      // Jump physics (Space): launch when grounded, smooth gravity arc
      if (!parked && input.jump && state.jumpOffset <= 0.01 && state.vy <= 0) {
        state.vy = 6.6;
        state.crouch = 0;
      }
      if (state.jumpOffset > 0 || state.vy > 0) {
        state.vy -= 18.5 * dt;
        state.jumpOffset += state.vy * dt;
        if (state.jumpOffset <= 0) {
          state.jumpOffset = 0;
          state.vy = 0;
        }
      }
      state.airborne = damp(state.airborne, state.jumpOffset > 0.06 ? 1 : 0, dt, 16);

      const baseSpeed = crouchWanted ? 1.45 : (input.sprint ? 5.3 : 2.5);
      const maxSpeed = parked ? 0 : baseSpeed;
      wish.multiplyScalar(maxSpeed);
      const k = 1 - Math.exp(-10 * dt);
      velocity.lerp(wish, k);

      const prevX = person.root.position.x;
      const prevZ = person.root.position.z;
      const next = resolveMovement(
        prevX,
        prevZ,
        prevX + velocity.x * dt,
        prevZ + velocity.z * dt,
      );
      person.root.position.x = next.x;
      person.root.position.z = next.z;
      if (next.x === prevX) velocity.x = 0;
      if (next.z === prevZ) velocity.z = 0;
      const deckY = stageHeight(next.x, next.z);
      const groundY = damp(person.root.position.y - state.jumpOffset, deckY, dt, 10);
      person.root.position.y = groundY + state.jumpOffset;

      const speed = velocity.length();
      if (state.mode === 'third' && speed > 0.25) {
        state.yaw = dampAngle(state.yaw, yawFromDirection(velocity.x, velocity.z), dt, 12);
        person.root.rotation.y = state.yaw;
      }
      state.bob += dt * speed * 2.2;
    }

    const cheerTarget = state.locked ? 0 : (input.cheer ? 1 : 0);
    state.cheer = damp(state.cheer, cheerTarget, dt, input.cheer ? 9 : 5);
    const wristCol = cue?.fasciaColor || cue?.laserColor || '#ff1828';
    viewBandMat.emissive.set(wristCol);

    updatePerson(person.parts, dt, time, {
      speed: state.locked ? 0 : velocity.length(),
      cheer: state.cheer,
      crouch: state.crouch,
      airborne: state.airborne,
      wristColor: wristCol,
      wristGlow: 0.5 + (cue?.pulse || 0) * 0.5 + state.cheer * 0.5,
      phaseOffset: 0.2,
    });

    if (!state.locked) {
      placeCamera(camera, dt, time);
      if (state.mode === 'third') {
        pullCamera(camera, occluders);
        camera.lookAt(aimPoint);
      }
    }
  }

  return {
    person,
    state,
    velocity,
    update,
    reset,
    setMode,
    toggleMode,
    seekShot,
    teleport,
    placeCamera,
    get position() {
      return person.root.position;
    },
    get muffled() {
      // Only muffle audio like the corridor when walking in third/first person
      if (state.mode !== 'third' && state.mode !== 'first') return 0;
      return tunnelMuffle(person.root.position.z);
    },
  };
}
