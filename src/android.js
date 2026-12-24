import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ANDROID, DAIS_H, STAGE } from './layout.js';
import { aimSheet, createLaserCard } from './fx.js';

// Image-to-3D statue in the concert contrapposto. Unscaled bounds are about
// 0.30 wide, 1.00 tall, 0.24 deep, origin at the center. The visor points
// local +z, so yaw 0 faces the crowd. Do not add π.

const TARGET_HEIGHT = 22;

function modelUrl() {
  if (location.protocol === 'file:') return new URL('statue.glb', location.href).href;
  return '/models/statue.glb';
}

export async function createAndroid(scene) {
  const gltf = await new GLTFLoader().loadAsync(modelUrl());
  const statue = gltf.scene;
  statue.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      // Remove the baked dark/black face patch texture so the entire original
      // statue (including her face) gleams as pure seamless liquid-gold chrome.
      if (mat.map) mat.map = null;
      if ('metalness' in mat) mat.metalness = 0.96;
      if ('roughness' in mat) mat.roughness = 0.21;
      if (mat.color) mat.color.setHex(0xf4c85c);
      mat.envMapIntensity = 2.4;
      mat.needsUpdate = true;
    }
  });

  const root = new THREE.Group();
  root.name = 'android';
  root.rotation.y = 0;
  root.add(statue);

  root.updateMatrixWorld(true);
  const unscaled = new THREE.Box3().setFromObject(root);
  const height = Math.max(0.001, unscaled.max.y - unscaled.min.y);
  root.scale.setScalar(TARGET_HEIGHT / height);

  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root);
  root.position.set(ANDROID.x, STAGE.y + DAIS_H - fitted.min.y, ANDROID.z);

  // Clean invisible laser emitter anchor at eye level (no added face meshes)
  const visorGroup = new THREE.Group();
  visorGroup.name = 'android-visor';
  visorGroup.position.set(-0.0228, 0.418, -0.0265);
  visorGroup.rotation.y = (-5.5 * Math.PI) / 180;

  const visorEmitter = new THREE.Object3D();
  visorEmitter.name = 'android-emitter';
  visorEmitter.position.set(0, 0, 0.046);
  visorGroup.add(visorEmitter);

  statue.add(visorGroup);
  scene.add(root);

  const daisMat = new THREE.MeshStandardMaterial({ color: 0x14120e, metalness: 0.74, roughness: 0.34 });
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(3.35, 3.6, 0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0x0c0b09, metalness: 0.8, roughness: 0.3 }),
  );
  plinth.position.set(ANDROID.x, STAGE.y + 0.11, ANDROID.z);
  plinth.receiveShadow = true;
  scene.add(plinth);
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(2.55, 2.8, DAIS_H, 48),
    daisMat,
  );
  dais.position.set(ANDROID.x, STAGE.y + DAIS_H / 2, ANDROID.z);
  dais.receiveShadow = true;
  scene.add(dais);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.9, 2.9, 0.05, 48, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xe4c27a,
      metalness: 1,
      roughness: 0.22,
      emissive: 0x6a3810,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  band.position.set(ANDROID.x, STAGE.y + 0.28, ANDROID.z);
  scene.add(band);
  const lampBody = new THREE.MeshStandardMaterial({ color: 0x16130f, metalness: 0.7, roughness: 0.4 });
  const lampLens = new THREE.MeshBasicMaterial({ color: 0xffe2b8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = ANDROID.x + Math.cos(a) * 3.25;
    const z = ANDROID.z + Math.sin(a) * 3.25;
    const house = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.28), lampBody);
    house.position.set(x, STAGE.y + 0.16, z);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 8), lampLens);
    lens.position.set(x, STAGE.y + 0.24, z);
    lens.rotation.x = -Math.PI / 2;
    scene.add(house, lens);
  }

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffd7b0,
    emissive: 0xff7a2a,
    emissiveIntensity: 0.2,
    metalness: 0.4,
    roughness: 0.35,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.045, 8, 48), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(ANDROID.x, STAGE.y + DAIS_H + 0.05, ANDROID.z);
  scene.add(ring);

  // Broad distant rim & uplights so the liquid-gold chrome shines smoothly without sharp circular light dots
  const rimL = new THREE.PointLight(0x48ffbe, 0, 52, 1.6);
  rimL.position.set(ANDROID.x - 18, STAGE.y + 18, ANDROID.z - 12);
  const rimR = new THREE.PointLight(0xffb448, 0, 52, 1.6);
  rimR.position.set(ANDROID.x + 18, STAGE.y + 20, ANDROID.z + 12);
  const uplight = new THREE.PointLight(0xff8e3c, 0, 34, 1.8);
  uplight.position.set(ANDROID.x, STAGE.y + 1.8, ANDROID.z + 6.5);
  scene.add(rimL, rimR, uplight);

  // Iconic Sorayama 7-ray needle-thin electric ice-blue laser fan originating from
  // the single glowing point at the center of her visor slit (matches uploaded photos)
  const RAY_COUNT = 7;
  const beams = Array.from({ length: RAY_COUNT }, () => {
    const mesh = createLaserCard(scene, '#b8ecff', '#2478ff', 0.11, 1.25, 0.35, 42);
    mesh.name = 'android-laser';
    return mesh;
  });
  const worldQ = new THREE.Quaternion();
  const face = new THREE.Vector3();
  const side = new THREE.Vector3();
  const emitterW = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const tmpColor = new THREE.Color();

  let angle = 0;

  function update(dt, time, cue, camera) {
    // Integrate rotation continuously so switching lighting modes never snaps her angle
    const turn = 0.16 + Math.min(cue.energy || 0, 1) * 0.05;
    angle = (angle + dt * turn) % (Math.PI * 2);
    root.rotation.y = angle;
    root.updateMatrixWorld(true);

    const kCol = 1 - Math.exp(-3.5 * dt);
    if (cue.laserColor) {
      tmpColor.set(cue.laserColor);
      rimL.color.lerp(tmpColor, kCol);
    }
    if (cue.rimColor) {
      tmpColor.set(cue.rimColor);
      rimR.color.lerp(tmpColor, kCol);
    }
    const rimAmt = (cue.rim ?? 0.5) * (0.85 + (cue.pulse || 0) * 0.3);
    rimL.intensity = rimAmt * 125;
    rimR.intensity = rimAmt * 135;
    uplight.intensity = (25 + (cue.core || 0) * 100 + (cue.fire || 0) * 140) * (0.9 + 0.1 * Math.sin(time * 9));

    ringMat.emissiveIntensity = 0.14 + (cue.core || 0) * 1.35 + (cue.pulse || 0) * 0.35;
    const laser = Math.max(0, (cue.awake || 0) * (0.45 + (cue.energy || 0) * 0.55));
    if (!camera) return;

    // visorGroup local +z is the visor normal. The statue faces local +z, yaw 0.
    visorGroup.getWorldQuaternion(worldQ);
    face.set(0, 0, 1).applyQuaternion(worldQ);
    side.set(1, 0, 0).applyQuaternion(worldQ);
    visorEmitter.getWorldPosition(emitterW);

    // Originate tightly at the center of the visor slit and fan steeply down onto the stage
    muzzle.copy(emitterW).addScaledVector(face, 0.05);
    const fanSpread = 5.2 + Math.sin(time * 0.65) * 2.2 + (cue.pulse || 0) * 1.4;
    const fanSweep = Math.sin(time * 0.42) * 3.0;

    beams.forEach((beam, i) => {
      const u = (i / (RAY_COUNT - 1)) - 0.5; // -0.5 .. +0.5
      // Steep downward laser fan crossing in front of her body onto the stage & pit edge
      const reach = 12.5 + u * 6.5 + Math.cos(time * 0.5 + i * 0.4) * 1.4;
      const lat = fanSweep + u * fanSpread;
      focus.copy(muzzle).addScaledVector(face, reach).addScaledVector(side, lat);
      focus.y = STAGE.y;
      dir.copy(focus).sub(muzzle);
      if (dir.lengthSq() < 1e-6) return;
      dir.normalize();
      let dist = 26;
      if (dir.y < -0.05) dist = (STAGE.y - muzzle.y) / dir.y;
      dist = THREE.MathUtils.clamp(dist, 8, 44);
      // Outer boundary rays slightly crisper, inner rays delicately shimmer
      const shimmer = 0.72 + 0.28 * Math.sin(time * 9.0 + i * 1.9);
      beam.userData.opacity = laser * shimmer;
      beam.visible = laser > 0.04;
      if (beam.visible) aimSheet(beam, muzzle, dir, dist, camera);
    });
  }

  return { root, update, dais };
}
