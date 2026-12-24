import * as THREE from 'three';
import { damp, dampAngle, yawFromDirection } from './frame.js';
import { BSTAGE, PERFORMER_X, STAGE, stageHeight } from './layout.js';

// Full-stage touring choreography route:
// Right golden arches -> around statue front -> down main runway -> down stairs onto Front B-stage ->
// back up runway -> left golden arches -> around statue back -> rear tongue -> loop.
const ROUTE = [
  { x: PERFORMER_X, z: STAGE.crossZ, hold: 3.5, face: [0, 1] },
  { x: 21.5, z: STAGE.crossZ, hold: 3.2, face: [0.3, 1] },
  { x: 9.5, z: STAGE.crossZ, hold: 0 },
  { x: 5.5, z: STAGE.crossZ + 4.2, hold: 0 },
  { x: 0, z: STAGE.crossZ + 6.5, hold: 2.2, face: [0, 1] },
  { x: 0, z: 30, hold: 0 },
  { x: 0, z: STAGE.runwayTip - 1.2, hold: 2.5, face: [0, 1] },
  { x: 0, z: BSTAGE.z + 0.6, hold: 4.5, face: [0, 1] },
  { x: 0, z: STAGE.runwayTip - 1.2, hold: 0 },
  { x: 0, z: STAGE.crossZ + 6.5, hold: 0 },
  { x: -5.5, z: STAGE.crossZ + 4.2, hold: 0 },
  { x: -11.2, z: STAGE.crossZ, hold: 3.2, face: [0, 1] },
  { x: -21.5, z: STAGE.crossZ, hold: 3.2, face: [-0.3, 1] },
  { x: -9.5, z: STAGE.crossZ, hold: 0 },
  { x: -5.5, z: STAGE.crossZ - 4.2, hold: 0 },
  { x: 0, z: STAGE.crossZ - 6.5, hold: 0 },
  { x: 0, z: -12, hold: 3.0, face: [0, 1] },
  { x: 0, z: STAGE.crossZ - 6.5, hold: 0 },
  { x: 5.5, z: STAGE.crossZ - 4.2, hold: 0 },
];

// High-detail sculpted 3D performer model inspired by The Weeknd's
// "After Hours til Dawn Tour" stage look:
// - Sculpted afro-textured hair crown, neat beard & sleek dark-chrome visor shades
// - Matte-black tactical chest armor over crimson-lined long split trench coat
// - Chrome-armored right tactical glove holding a detailed wireless microphone
// - Expressive live-show choreography synced to cue energy, pulse, and snare

export function createPerformer() {
  const root = new THREE.Group();
  root.name = 'weeknd-performer';

  // PBR Materials
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x6f4328,
    roughness: 0.58,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x110e0d,
    roughness: 0.94,
    metalness: 0.02,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x111216,
    roughness: 0.42,
    metalness: 0.22,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x191b22,
    roughness: 0.28,
    metalness: 0.72,
    envMapIntensity: 1.6,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb81022,
    emissive: new THREE.Color(0x300308),
    emissiveIntensity: 0.35,
    roughness: 0.52,
    metalness: 0.14,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.14,
    metalness: 0.96,
    envMapIntensity: 2.3,
  });
  const shadesMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d14,
    roughness: 0.08,
    metalness: 0.94,
    envMapIntensity: 2.4,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: 0x101116,
    roughness: 0.65,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a0e,
    roughness: 0.32,
    metalness: 0.35,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.96;
  root.add(hips);

  // Pelvis / belt with metallic buckle
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.16, 16), pantMat);
  pelvis.scale.set(1.12, 1, 0.78);
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.055, 18), armorMat);
  belt.scale.set(1.14, 1, 0.8);
  belt.position.y = 0.04;
  hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.03), chromeMat);
  buckle.position.set(0, 0.04, -0.13);
  hips.add(buckle);

  // Sculpted Torso (V-taper athletic build + tactical chest armor + crimson collar)
  const torso = new THREE.Group();
  torso.position.y = 0.06;
  hips.add(torso);

  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.145, 0.48, 18), coatMat);
  chestCore.scale.set(1.18, 1, 0.72);
  chestCore.position.y = 0.25;
  torso.add(chestCore);

  // Deep crimson inner lapel / undershirt V
  const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.26, 12), crimsonMat);
  innerShirt.position.set(0, 0.38, -0.075);
  torso.add(innerShirt);

  // Structured standing coat collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.138, 0.1, 18, 1, true, -Math.PI * 0.75, Math.PI * 1.5),
    coatMat,
  );
  collar.rotation.y = Math.PI;
  collar.position.set(0, 0.51, 0.005);
  torso.add(collar);

  // Tactical armored chest plates (matches 舞台.jpeg & video)
  for (const s of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.055), armorMat);
    pec.position.set(s * 0.088, 0.35, -0.115);
    pec.rotation.y = s * -0.18;
    pec.rotation.x = -0.08;
    torso.add(pec);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.025), chromeMat);
    strap.position.set(s * 0.1, 0.42, -0.118);
    strap.rotation.z = s * 0.12;
    torso.add(strap);

    // Structured coat lapel with crimson trim
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.025), crimsonMat);
    lapel.position.set(s * 0.065, 0.36, -0.13);
    lapel.rotation.z = s * -0.16;
    torso.add(lapel);

    // Broad sculpted shoulder pauldrons
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), coatMat);
    pauldron.scale.set(1.15, 0.75, 0.92);
    pauldron.position.set(s * 0.23, 0.44, 0);
    torso.add(pauldron);
  }
  const abPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.045), armorMat);
  abPlate.position.set(0, 0.19, -0.11);
  torso.add(abPlate);

  // Flowing split long trench coat tails (rear + left/right flaps that sway organically)
  const coatTailBack = new THREE.Group();
  coatTailBack.position.set(0, 0.03, 0.09);
  hips.add(coatTailBack);
  const backSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.28, 0.78, 16, 1, true, Math.PI * 0.12, Math.PI * 0.76),
    coatMat,
  );
  backSkirt.rotation.y = Math.PI * 0.5;
  backSkirt.position.set(0, -0.39, -0.06);
  coatTailBack.add(backSkirt);

  const coatTailL = new THREE.Group();
  coatTailL.position.set(-0.16, 0.03, 0);
  hips.add(coatTailL);
  const sideSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.24), coatMat);
  sideSkirtL.position.set(-0.03, -0.36, 0.02);
  sideSkirtL.rotation.z = 0.08;
  coatTailL.add(sideSkirtL);

  const coatTailR = new THREE.Group();
  coatTailR.position.set(0.16, 0.03, 0);
  hips.add(coatTailR);
  const sideSkirtR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.24), coatMat);
  sideSkirtR.position.set(0.03, -0.36, 0.02);
  sideSkirtR.rotation.z = -0.08;
  coatTailR.add(sideSkirtR);

  // Head, sculpted hair, beard & futuristic dark-chrome shades
  const head = new THREE.Group();
  head.position.set(0, 0.53, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.1, 14), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 18), skinMat);
  skull.scale.set(0.92, 1.12, 0.98);
  skull.position.set(0, 0.17, -0.005);
  head.add(skull);

  // Sculpted afro-textured hair crown (overlapping organic domes)
  const hairCrown = new THREE.Group();
  hairCrown.position.set(0, 0.24, 0.01);
  head.add(hairCrown);
  const hairLobes = [
    [0, 0.03, 0.01, 0.125, 0.09, 0.125],
    [-0.065, 0.015, 0.0, 0.075, 0.072, 0.085],
    [0.065, 0.015, 0.0, 0.075, 0.072, 0.085],
    [0, 0.01, 0.06, 0.095, 0.085, 0.08],
    [0, 0.035, -0.045, 0.09, 0.062, 0.072],
  ];
  for (const [hx, hy, hz, sx, sy, sz] of hairLobes) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), hairMat);
    lobe.position.set(hx, hy, hz);
    lobe.scale.set(sx, sy, sz);
    hairCrown.add(lobe);
  }

  // Neat sculpted beard & mustache contour
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 12), hairMat);
  beard.scale.set(0.95, 0.72, 0.94);
  beard.position.set(0, 0.115, -0.028);
  head.add(beard);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.042, 8), skinMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.162, -0.115);
  head.add(nose);

  // Futuristic wrap-around dark-chrome visor shades (iconic tour eyewear)
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.112, 0.112, 0.042, 18, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    shadesMat,
  );
  visor.position.set(0, 0.185, -0.012);
  head.add(visor);
  const visorRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.114, 0.114, 0.008, 18, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    chromeMat,
  );
  visorRim.position.set(0, 0.205, -0.012);
  head.add(visorRim);

  // Sculpted Legs with combat boots
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.04, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.34, 8, 14), pantMat);
    thigh.position.y = -0.22;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), armorMat);
    kneePad.scale.set(0.95, 1.1, 0.65);
    kneePad.position.set(0, 0, -0.035);
    knee.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.34, 8, 14), pantMat);
    shin.position.y = -0.22;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.26), bootMat);
    boot.position.set(0, -0.43, -0.055);
    knee.add(boot);

    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Sculpted Arms (right hand wears the signature chrome tactical glove + wireless mic!)
  const makeArm = (side, withMic) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25, 0.44, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.24, 8, 12), coatMat);
    upper.position.y = -0.16;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    shoulder.add(elbow);

    const foreMat = withMic ? armorMat : coatMat;
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.22, 8, 12), foreMat);
    fore.position.y = -0.14;
    elbow.add(fore);

    const handMat = withMic ? chromeMat : skinMat;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), handMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.29;
    elbow.add(hand);

    if (withMic) {
      // Chrome gauntlet cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.09, 12), chromeMat);
      cuff.position.y = -0.22;
      elbow.add(cuff);

      // Wireless handheld concert microphone
      const mic = new THREE.Group();
      mic.position.set(-0.02, -0.02, -0.05);
      mic.rotation.x = Math.PI * 0.42;
      mic.rotation.z = 0.25;
      const micHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.2, 12), bootMat);
      const micRing = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.018, 12), chromeMat);
      micRing.position.y = 0.085;
      const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), chromeMat);
      micHead.position.y = 0.118;
      const micLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.006, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x52ff9a, toneMapped: false }),
      );
      micLed.position.set(0, 0.02, -0.018);
      mic.add(micHandle, micRing, micHead, micLed);
      hand.add(mic);
    }
    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1, false);
  const armR = makeArm(1, true);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = true;
    }
  });

  const parts = {
    hips,
    torso,
    head,
    legL,
    legR,
    armL,
    armR,
    coatTailBack,
    coatTailL,
    coatTailR,
  };

  return {
    root,
    parts,
    state: {
      x: ROUTE[0].x,
      y: STAGE.y,
      z: ROUTE[0].z,
      yaw: yawFromDirection(0, 1),
      wp: 0,
      holdLeft: 2.2,
      walkPhase: 0,
      sing: 0.7,
      hype: 0.2,
    },
  };
}

export function updatePerformer(performer, dt, time, cue) {
  const { root, parts, state } = performer;
  const active = cue.performer ?? 0.5;
  const energy = cue.energy ?? 0.3;
  const pulse = cue.pulse ?? 0;
  const snare = cue.snare ?? 0;

  let speed = 0;
  let desiredYaw = state.yaw;
  const curWp = ROUTE[state.wp];

  if (active > 0.08) {
    if (cue.performerSpot) {
      const target = cue.performerSpot;
      const dx = target.x - state.x;
      const dz = target.z - state.z;
      const dist = Math.hypot(dx, dz);
      const strutSpeed = 3.2;
      if (dist <= strutSpeed * dt + 0.14) {
        state.x = target.x;
        state.z = target.z;
        const f = target.face || [0, 1];
        const lookSweep = Math.sin(time * 0.55) * 0.35;
        desiredYaw = yawFromDirection(f[0] + Math.sin(lookSweep) * 0.45, f[1]);
      } else {
        const step = strutSpeed * dt;
        state.x += (dx / dist) * step;
        state.z += (dz / dist) * step;
        speed = strutSpeed;
        desiredYaw = yawFromDirection(dx, dz);
      }
    } else if (state.holdLeft > 0) {
      state.holdLeft -= dt;
      // Confident micro-sway while singing to the crowd at a stage mark
      const f = curWp.face || [0, 1];
      const lookSweep = Math.sin(time * 0.55) * 0.42;
      desiredYaw = yawFromDirection(f[0] + Math.sin(lookSweep) * 0.55, f[1]);
      if (state.holdLeft <= 0) {
        state.wp = (state.wp + 1) % ROUTE.length;
      }
    } else {
      const target = ROUTE[state.wp];
      const dx = target.x - state.x;
      const dz = target.z - state.z;
      const dist = Math.hypot(dx, dz);
      const strutSpeed = (1.85 + energy * 0.85) * Math.max(0.55, active);
      if (dist <= strutSpeed * dt + 0.12) {
        state.x = target.x;
        state.z = target.z;
        if (target.hold > 0) {
          state.holdLeft = target.hold;
        } else {
          state.wp = (state.wp + 1) % ROUTE.length;
        }
      } else {
        const step = strutSpeed * dt;
        state.x += (dx / dist) * step;
        state.z += (dz / dist) * step;
        speed = strutSpeed;
        desiredYaw = yawFromDirection(dx, dz);
      }
    }
  }

  const targetY = stageHeight(state.x, state.z) || STAGE.y;
  state.y = damp(state.y, targetY, dt, 10);
  root.position.set(state.x, state.y, state.z);

  state.yaw = dampAngle(state.yaw, desiredYaw, dt, speed > 0.2 ? 6.5 : 3.2);
  root.rotation.y = state.yaw;

  const walking = speed > 0.15 ? Math.min(1, speed / 1.8) : 0;
  state.walkPhase += dt * (2.6 + speed * 2.5);
  const stride = Math.sin(state.walkPhase) * 0.52 * walking;
  parts.legL.hip.rotation.x = stride;
  parts.legR.hip.rotation.x = -stride;
  parts.legL.knee.rotation.x = -Math.max(0, Math.sin(state.walkPhase + 0.6)) * 0.82 * walking;
  parts.legR.knee.rotation.x = -Math.max(0, Math.sin(state.walkPhase + Math.PI + 0.6)) * 0.82 * walking;

  const beatBounce = pulse * 0.035 * active;
  const stepBob = Math.abs(Math.sin(state.walkPhase)) * 0.042 * walking;
  parts.hips.position.y = 0.96 + stepBob - beatBounce;

  // Singing cadence: brings chrome-gloved mic hand up to his mouth
  const singingWave = 0.5 + 0.5 * Math.sin(time * 0.72);
  const singTarget = active > 0.1 ? (0.55 + singingWave * 0.45) : 0.1;
  state.sing = damp(state.sing, singTarget, dt, 3.5);
  const hypeTarget = Math.min(1, energy * 0.85 + snare * 0.55 + (cue.arm || 0) * 0.35);
  state.hype = damp(state.hype, hypeTarget, dt, 4.2);

  // Right arm (Mic hand): raised to mouth when singing
  parts.armR.shoulder.rotation.x = damp(parts.armR.shoulder.rotation.x, 0.2 + state.sing * 1.05 + pulse * 0.08, dt, 7);
  parts.armR.shoulder.rotation.z = damp(parts.armR.shoulder.rotation.z, -0.14 + state.sing * 0.32, dt, 6);
  parts.armR.elbow.rotation.x = damp(parts.armR.elbow.rotation.x, 0.3 + state.sing * 1.48, dt, 8);

  // Left arm (Crowd gesture hand): natural swing while walking, raises high when hyping crowd
  const walkArm = Math.sin(state.walkPhase + Math.PI) * 0.45 * walking;
  const gesture = Math.sin(time * 1.15) * 0.28 * state.hype;
  const armLX = walking > 0.4 ? (0.2 + walkArm + state.hype * 0.4) : (0.25 + state.hype * 1.45 + gesture);
  parts.armL.shoulder.rotation.x = damp(parts.armL.shoulder.rotation.x, armLX, dt, 6);
  parts.armL.shoulder.rotation.z = damp(parts.armL.shoulder.rotation.z, 0.14 + state.hype * 0.38 * (1 - walking * 0.5), dt, 5.5);
  parts.armL.elbow.rotation.x = damp(parts.armL.elbow.rotation.x, 0.38 + (1 - state.hype) * 0.42, dt, 6);

  // Expressive torso lean & head nod to the beat
  parts.torso.rotation.x = damp(parts.torso.rotation.x, -0.05 - state.hype * 0.1 + pulse * 0.06, dt, 5);
  parts.torso.rotation.y = Math.sin(state.walkPhase) * 0.08 * walking + Math.sin(time * 0.8) * 0.1 * (1 - walking) * active;
  parts.head.rotation.x = damp(parts.head.rotation.x, -0.08 * state.hype + pulse * 0.14, dt, 8);
  parts.head.rotation.y = Math.sin(time * 0.65) * 0.16;

  // Organic trench-coat tail billow
  parts.coatTailBack.rotation.x = 0.08 + walking * 0.32 + pulse * 0.08 + Math.sin(time * 2.4) * 0.05;
  parts.coatTailL.rotation.z = 0.06 + walking * 0.14 + Math.sin(time * 2.1 + 1) * 0.04;
  parts.coatTailR.rotation.z = -0.06 - walking * 0.14 - Math.sin(time * 2.1) * 0.04;
}
