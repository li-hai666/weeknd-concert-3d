import * as THREE from 'three';
import { ANDROID, STAGE } from './layout.js';

// Parked and moving cameras. The player does not walk in these.
// Drone runs a two-stage flight:
// 1) Intro pass: flies out of the short tunnel, swoops over the front B-stage,
//    threads right through the Sorayama statue's legs (y ≈ 6.3, z = 12),
//    and climbs out toward the right flank.
// 2) Endless stadium orbit: loops continuously around the arena bowl without
//    ever returning to the tunnel, keeping the camera aimed at the main stage.

export const VIEWS = ['third', 'first', 'stand', 'drone', 'wide', 'pit', 'wing', 'orbit', 'reverse'];

export const FOOTAGE = new Set(['drone', 'wide', 'pit', 'wing', 'orbit', 'reverse']);

const SUBJECT = new THREE.Vector3(ANDROID.x, 14.5, ANDROID.z);
const MAIN_STAGE_LOOK = new THREE.Vector3(0, 13.5, -2);
const LEG_PASS_LOOK = new THREE.Vector3(0, 12.5, -22);
const DRONE_INTRO_SPEED = 9.5;
const DRONE_ORBIT_SPEED = 7.4;

// Stage 1: Tunnel mouth -> over front runway -> thread between statue's legs -> climb out to orbit entry
export const DRONE_INTRO_KEYS = [
  [0, 2.7, 81],
  [0, 3.4, 74],
  [0, 5.8, 62],
  [0, 8.2, 44],
  [0, 6.5, 24],
  [0, 6.2, 16],
  [0, 6.3, 12],
  [0, 6.6, 7],
  [3, 8.8, -2],
  [14, 15.5, -10],
  [26, 21.5, 4],
  [32, 24.5, 24],
];

// Stage 2: Closed stadium perimeter orbit (never goes back into the tunnel; always faces main stage)
export const DRONE_ORBIT_KEYS = [
  [32, 24.5, 24],
  [30, 23.0, 48],
  [16, 21.0, 64],
  [0, 18.5, 68],
  [-16, 21.0, 64],
  [-30, 23.0, 48],
  [-32, 24.5, 24],
  [-24, 21.0, 2],
  [-12, 18.0, 36],
  [12, 18.0, 36],
  [24, 21.0, 2],
];

const WING_KEYS = [
  [-34, 8, 40],
  [-18, 10, 36],
  [0, 12, 34],
  [18, 10, 36],
  [34, 8, 40],
];

function curveOf(keys, closed) {
  return new THREE.CatmullRomCurve3(
    keys.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'centripetal',
  );
}

function useFov(camera, fov) {
  if (camera.fov === fov) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

export function createShots() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const droneIntro = curveOf(DRONE_INTRO_KEYS, false);
  const droneOrbit = curveOf(DRONE_ORBIT_KEYS, true);
  const wing = curveOf(WING_KEYS, false);
  const introDur = Math.max(14, droneIntro.getLength() / DRONE_INTRO_SPEED);
  const orbitDur = Math.max(36, droneOrbit.getLength() / DRONE_ORBIT_SPEED);
  const wingDur = Math.max(14, wing.getLength() / 4.2);

  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const prev = new THREE.Quaternion();

  let dronePhase = 'intro';
  let droneU = 0;
  let wingPhase = 0;
  let orbitA = 0;
  let primed = false;

  function reset() {
    dronePhase = 'intro';
    droneU = 0;
    wingPhase = 0;
    orbitA = 0;
    primed = false;
  }

  function seek(mode, u) {
    const t = THREE.MathUtils.clamp(u, 0, 0.999);
    if (mode === 'drone') {
      dronePhase = 'orbit';
      droneU = t;
    }
    if (mode === 'wing') wingPhase = t;
    if (mode === 'orbit') orbitA = t * Math.PI * 2;
    primed = false;
  }

  function glance(yaw, pitch) {
    const dx = look.x - pos.x;
    const dy = look.y - pos.y;
    const dz = look.z - pos.z;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    look.set(pos.x + dx * c + dz * s, pos.y + dy + pitch * 9, pos.z - dx * s + dz * c);
  }

  function aim(camera, dt) {
    camera.position.copy(pos);
    camera.lookAt(look);
    if (dt > 0 && primed) {
      q.copy(camera.quaternion);
      prev.slerp(q, 1 - Math.exp(-3.8 * dt));
      camera.quaternion.copy(prev);
    } else {
      prev.copy(camera.quaternion);
      primed = true;
    }
  }

  function pose(camera, dt, time, yaw, pitch, fov, x, y, z, lx, ly, lz, drift) {
    const breathe = reduce ? 0 : Math.sin(time * 0.35) * drift;
    pos.set(x + breathe, y, z);
    look.set(lx, ly, lz);
    glance(yaw, pitch);
    useFov(camera, fov);
    aim(camera, dt);
  }

  function frame(mode, camera, dt, time, yaw, pitch) {
    if (mode === 'drone') {
      if (reduce) {
        dronePhase = 'orbit';
        droneU = 0.25;
      } else if (dronePhase === 'intro') {
        droneU += dt / introDur;
        if (droneU >= 1) {
          dronePhase = 'orbit';
          droneU = 0;
        }
      } else {
        droneU = (droneU + dt / orbitDur) % 1;
      }

      if (dronePhase === 'intro') {
        const u = THREE.MathUtils.clamp(droneU, 0, 1);
        droneIntro.getPointAt(u, pos);
        // While approaching and threading through her legs, look straight ahead toward the LED wall & stage;
        // once past her, sweep focus cleanly back onto the main stage & statue.
        if (pos.z > 6) {
          look.copy(LEG_PASS_LOOK);
        } else {
          look.copy(MAIN_STAGE_LOOK);
        }
      } else {
        droneOrbit.getPointAt(droneU, pos);
        // Always keep the main stage & statue framed during the endless stadium orbit
        look.copy(MAIN_STAGE_LOOK);
      }
      glance(yaw, pitch);
      useFov(camera, 72);
      aim(camera, dt);
      return;
    }
    if (mode === 'wing') {
      if (!reduce) wingPhase = (wingPhase + dt / wingDur) % 2;
      const u = wingPhase <= 1 ? wingPhase : 2 - wingPhase;
      wing.getPointAt(THREE.MathUtils.clamp(u, 0, 1), pos);
      look.copy(SUBJECT);
      glance(yaw, pitch);
      useFov(camera, 64);
      aim(camera, dt);
      return;
    }
    if (mode === 'orbit') {
      if (!reduce) orbitA += dt * 0.22;
      const r = 17;
      const y = 12 + Math.sin(orbitA * 2) * 1.4;
      pos.set(Math.sin(orbitA) * r, y, STAGE.crossZ + Math.cos(orbitA) * r);
      look.set(SUBJECT.x, 15, SUBJECT.z);
      glance(yaw, pitch);
      useFov(camera, 60);
      aim(camera, dt);
      return;
    }
    if (mode === 'wide') {
      pose(camera, dt, time, yaw, pitch, 56, 30, 28, 58, 0, 14, STAGE.crossZ, 1.4);
      return;
    }
    if (mode === 'pit') {
      pose(camera, dt, time, yaw, pitch, 68, 0, 4.6, 66, 0, 16, STAGE.crossZ, 0.15);
      return;
    }
    if (mode === 'reverse') {
      pose(camera, dt, time, yaw, pitch, 62, 0, 17, -16, 0, 12, 36, 0.35);
    }
  }

  return { frame, reset, seek, droneDur: orbitDur };
}
