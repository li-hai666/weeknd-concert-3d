import * as THREE from 'three';
import { damp } from './frame.js';

// Built facing local −z (Three.js forward). Nose and feet sit on −z.
// Hip, knee and shoulder pivots are at the joints so rotation.x > 0 swings a
// hanging limb toward −z (forward). Knee bend uses rotation.x < 0 so the shin
// folds backward.

const GEO = {
  torso: new THREE.BoxGeometry(0.36, 0.5, 0.2),
  head: new THREE.BoxGeometry(0.2, 0.24, 0.21),
  hair: new THREE.BoxGeometry(0.21, 0.1, 0.22),
  nose: new THREE.BoxGeometry(0.045, 0.05, 0.05),
  thigh: new THREE.BoxGeometry(0.13, 0.44, 0.14),
  shin: new THREE.BoxGeometry(0.11, 0.4, 0.12),
  foot: new THREE.BoxGeometry(0.12, 0.08, 0.26),
  upper: new THREE.BoxGeometry(0.09, 0.32, 0.1),
  fore: new THREE.BoxGeometry(0.08, 0.28, 0.09),
  hand: new THREE.BoxGeometry(0.07, 0.1, 0.05),
  phone: new THREE.BoxGeometry(0.055, 0.1, 0.012),
};

const SKIN_COLORS = [0xc68642, 0x8d5524, 0xe0ac69, 0xf1c27d, 0x5c3317, 0xd9a066];
const SHIRT_COLORS = [0x1a1c22, 0x241c22, 0x14181e, 0x2c241c, 0x101114, 0x3a1420, 0x1c2430, 0x2a2a30];
const PANT_COLORS = [0x12141a, 0x1a1c20, 0x0e1014, 0x19160f];

const skinMats = SKIN_COLORS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0 }));
const shirtMats = SHIRT_COLORS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.02 }));
const pantMats = PANT_COLORS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 }));
const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.8 });
const hairMatB = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.75 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.55, metalness: 0.15 });

function pivot() {
  return new THREE.Group();
}

function makeLeg(side, hips, pants) {
  const hip = pivot();
  hip.position.set(side * 0.1, 0, 0);
  hips.add(hip);
  const thigh = new THREE.Mesh(GEO.thigh, pants);
  thigh.position.y = -0.22;
  hip.add(thigh);
  const knee = pivot();
  knee.position.y = -0.44;
  hip.add(knee);
  const shin = new THREE.Mesh(GEO.shin, pants);
  shin.position.y = -0.2;
  knee.add(shin);
  const foot = new THREE.Mesh(GEO.foot, shoeMat);
  // Foot extends toward −z so the toe, not the mount constant, is the facing cue.
  foot.position.set(0, -0.42, -0.06);
  knee.add(foot);
  return { hip, knee, thigh, shin, foot };
}

function makeArm(side, torso, cloth, skin, withPhone, withWristband) {
  const shoulder = pivot();
  shoulder.position.set(side * 0.24, 0.46, 0);
  torso.add(shoulder);
  const upper = new THREE.Mesh(GEO.upper, cloth);
  upper.position.y = -0.16;
  shoulder.add(upper);
  const elbow = pivot();
  elbow.position.y = -0.32;
  shoulder.add(elbow);
  const fore = new THREE.Mesh(GEO.fore, cloth);
  fore.position.y = -0.14;
  elbow.add(fore);
  const hand = new THREE.Mesh(GEO.hand, skin);
  hand.position.y = -0.3;
  elbow.add(hand);
  let phone = null;
  if (withPhone) {
    const phoneMat = new THREE.MeshStandardMaterial({
      color: 0xd5e4ff,
      emissive: new THREE.Color(0xd7e8ff),
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.45,
    });
    phone = new THREE.Mesh(GEO.phone, phoneMat);
    phone.position.set(0, -0.02, -0.04);
    hand.add(phone);
  }
  let wristband = null;
  if (withWristband) {
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xff2230,
      emissive: new THREE.Color(0xff1828),
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });
    wristband = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 12), bandMat);
    wristband.position.y = -0.24;
    elbow.add(wristband);
  }
  return { shoulder, elbow, upper, fore, hand, phone, wristband };
}

let personSerial = 0;

export function createPerson(options = {}) {
  const {
    coat = null,
    phone = false,
    wristband = false,
    shirtIndex = personSerial,
    skinIndex = personSerial + 1,
  } = options;
  personSerial += 1;

  const skin = skinMats[Math.abs(skinIndex) % skinMats.length];
  const cloth = coat
    ? new THREE.MeshStandardMaterial({ color: coat, roughness: 0.8, metalness: 0.04 })
    : shirtMats[Math.abs(shirtIndex) % shirtMats.length];
  const pants = pantMats[Math.abs(shirtIndex + 2) % pantMats.length];
  const hair = (shirtIndex % 2 === 0) ? hairMat : hairMatB;

  const root = new THREE.Group();
  root.name = 'person';

  const hips = pivot();
  hips.position.y = 0.92;
  root.add(hips);

  const torso = pivot();
  torso.position.y = 0.02;
  hips.add(torso);
  const torsoMesh = new THREE.Mesh(GEO.torso, cloth);
  torsoMesh.position.y = 0.28;
  torso.add(torsoMesh);

  const headPivot = pivot();
  headPivot.position.y = 0.56;
  torso.add(headPivot);
  const headMesh = new THREE.Mesh(GEO.head, skin);
  headMesh.position.y = 0.13;
  headPivot.add(headMesh);
  const hairMesh = new THREE.Mesh(GEO.hair, hair);
  hairMesh.position.set(0, 0.24, 0.01);
  headPivot.add(hairMesh);
  const nose = new THREE.Mesh(GEO.nose, skin);
  nose.position.set(0, 0.12, -0.12);
  nose.name = 'nose';
  headPivot.add(nose);

  const legL = makeLeg(-1, hips, pants);
  const legR = makeLeg(1, hips, pants);
  const armL = makeArm(-1, torso, cloth, skin, false, false);
  const armR = makeArm(1, torso, cloth, skin, phone, wristband);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
    }
  });

  const parts = {
    hips,
    hipBase: 0.92,
    torso,
    torsoMesh,
    head: headPivot,
    headMesh,
    hairMesh,
    nose,
    legL,
    legR,
    armL,
    armR,
    phone: armR.phone,
    wristband: armR.wristband,
  };
  root.userData.parts = parts;
  return { root, parts };
}

export function updatePerson(parts, dt, time, state) {
  const speed = state.speed || 0;
  const stride = THREE.MathUtils.clamp(speed / 2.5, 0, 1);
  const moving = speed > 0.12 ? 1 : 0;
  const crouch = state.crouch || 0;
  const air = state.airborne || 0;
  const groundMove = moving * (1 - air);
  const freq = 1.05 + speed * 0.62;
  const phase = time * freq * Math.PI * 2 + (state.phaseOffset || 0);
  const swing = Math.sin(phase) * 0.72 * stride * groundMove * (1 - crouch * 0.45);

  // Legs: blend walking stride, deep crouch bend, and airborne jump tuck
  const legHipL = swing + crouch * 0.88 + air * 0.42;
  const legHipR = -swing + crouch * 0.88 + air * 0.34;
  const legKneeL = -Math.max(0, Math.sin(phase + 0.55)) * 1.15 * stride * groundMove - crouch * 1.52 - air * 0.78;
  const legKneeR = -Math.max(0, Math.sin(phase + Math.PI + 0.55)) * 1.15 * stride * groundMove - crouch * 1.52 - air * 0.65;
  parts.legL.hip.rotation.x = damp(parts.legL.hip.rotation.x, legHipL, dt, 14);
  parts.legR.hip.rotation.x = damp(parts.legR.hip.rotation.x, legHipR, dt, 14);
  parts.legL.knee.rotation.x = damp(parts.legL.knee.rotation.x, legKneeL, dt, 14);
  parts.legR.knee.rotation.x = damp(parts.legR.knee.rotation.x, legKneeR, dt, 14);

  const armSwing = Math.sin(phase + Math.PI) * 0.55 * stride * groundMove;
  const cheer = state.cheer || 0;
  const hang = 0.18;
  // rotation.x > 0 raises a hanging arm toward −z and up. ~2.35 is overhead.
  const wave = Math.sin(time * 8.2 + (state.phaseOffset || 0)) * 0.18 * cheer;
  const raised = 2.34;
  const airArm = air * 0.95 * (1 - cheer);
  parts.armL.shoulder.rotation.x = damp(parts.armL.shoulder.rotation.x, hang + armSwing * (1 - cheer) + raised * cheer + airArm, dt, 9);
  parts.armR.shoulder.rotation.x = damp(parts.armR.shoulder.rotation.x, hang - armSwing * (1 - cheer) + raised * cheer + airArm, dt, 9);
  parts.armL.shoulder.rotation.z = damp(parts.armL.shoulder.rotation.z, 0.12 + cheer * 0.34 + wave + air * 0.25, dt, 8);
  parts.armR.shoulder.rotation.z = damp(parts.armR.shoulder.rotation.z, -0.16 - cheer * 0.34 - wave - air * 0.25, dt, 8);
  parts.armL.elbow.rotation.x = damp(parts.armL.elbow.rotation.x, 0.25 + cheer * 0.18 + crouch * 0.35, dt, 9);
  parts.armR.elbow.rotation.x = damp(parts.armR.elbow.rotation.x, 0.32 + cheer * 0.18 + crouch * 0.35, dt, 9);

  const bob = Math.abs(Math.sin(phase)) * 0.045 * stride * groundMove;
  const breathe = Math.sin(time * 1.7 + (state.phaseOffset || 0)) * 0.012;
  parts.hips.position.y = damp(parts.hips.position.y, parts.hipBase + bob - crouch * 0.32, dt, 14);
  parts.torso.rotation.y = Math.sin(phase) * 0.07 * groundMove * stride;
  parts.torso.rotation.x = damp(parts.torso.rotation.x, breathe - cheer * 0.06 - crouch * 0.28 + air * 0.08, dt, 10);
  parts.head.rotation.y = Math.sin(time * 0.55 + (state.phaseOffset || 0)) * 0.12 * (1 - cheer * 0.5);
  parts.head.rotation.x = damp(parts.head.rotation.x, -0.18 * cheer + crouch * 0.2, dt, 6);

  if (parts.phone) {
    const glow = state.phoneGlow ?? 0;
    parts.phone.material.emissiveIntensity = glow * 2.4;
  }
  if (parts.wristband) {
    const glow = state.wristGlow ?? (state.phoneGlow ?? 0.6);
    parts.wristband.material.emissiveIntensity = 0.6 + glow * 2.2;
    if (state.wristColor) parts.wristband.material.emissive.set(state.wristColor);
  }
}

export function setPersonFirstPerson(parts, firstPerson) {
  const showBody = !firstPerson;
  parts.torsoMesh.visible = showBody;
  parts.headMesh.visible = showBody;
  parts.hairMesh.visible = showBody;
  parts.nose.visible = showBody;
  parts.legL.thigh.visible = showBody;
  parts.legL.shin.visible = showBody;
  parts.legL.foot.visible = showBody;
  parts.legR.thigh.visible = showBody;
  parts.legR.shin.visible = showBody;
  parts.legR.foot.visible = showBody;
  for (const arm of [parts.armL, parts.armR]) {
    arm.upper.visible = showBody;
    arm.fore.visible = showBody;
    arm.hand.visible = showBody;
    if (arm.phone) arm.phone.visible = showBody;
    if (arm.wristband) arm.wristband.visible = showBody;
  }
}
