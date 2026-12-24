import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIELD, LOOK_AT, SCREEN, inRuin, isPlayable, onStage } from './layout.js';
import { createPerson, updatePerson } from './person.js';
import { damp, yawFromDirection } from './frame.js';
import { softCircleTexture } from './textures.js';

const SHIRTS = [0x14161c, 0x1c1a20, 0x22141a, 0x101216, 0x2a2218, 0x18141c, 0x3a1822, 0x121820];

function crowdGeometry(phoneUp) {
  const parts = [];
  const add = (w, h, d, x, y, z, rotX = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const t = new THREE.Matrix4().makeTranslation(x, y, z);
    if (rotX !== 0) {
      const r = new THREE.Matrix4().makeRotationX(rotX);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(t, r));
    } else {
      g.applyMatrix4(t);
    }
    parts.push(g);
  };
  const addLimb = (w, h, d, px, py, pz, rotX, ox, oy, oz) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const t1 = new THREE.Matrix4().makeTranslation(px, py, pz);
    const r = new THREE.Matrix4().makeRotationX(rotX);
    const t2 = new THREE.Matrix4().makeTranslation(ox, oy, oz);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(t1, r).multiply(t2));
    parts.push(g);
  };

  add(0.32, 0.48, 0.18, 0, 1.16, 0);
  add(0.2, 0.24, 0.2, 0, 1.52, 0);
  add(0.05, 0.05, 0.05, 0, 1.5, -0.12);
  add(0.12, 0.72, 0.13, -0.1, 0.4, 0);
  add(0.12, 0.72, 0.13, 0.1, 0.4, 0);
  // Left arm hangs. Some people raise the right arm; the rest keep both down.
  addLimb(0.08, 0.46, 0.09, -0.24, 1.38, 0, 0.25, 0, -0.2, 0);
  if (phoneUp) {
    addLimb(0.075, 0.42, 0.08, 0.22, 1.4, 0, 2.15, 0, -0.2, 0);
    addLimb(0.05, 0.1, 0.02, 0.22, 1.4, 0, 2.15, 0, -0.46, -0.02);
  } else {
    addLimb(0.08, 0.46, 0.09, 0.24, 1.38, 0, 0.2, 0, -0.2, 0);
  }

  const geo = mergeGeometries(parts);
  geo.computeBoundingSphere();
  return geo;
}

function makeMaterial() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uHop = { value: 0 };
    shader.uniforms.uWalk = { value: 0.6 };
    mat.userData.shader = shader;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPhase;
uniform float uTime;
uniform float uHop;
uniform float uWalk;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float stride = sin(uTime * 2.6 + aPhase);
float leg = smoothstep(0.86, 0.45, transformed.y);
float side = transformed.x < 0.0 ? -1.0 : 1.0;
float along = leg * clamp(0.78 - transformed.y, 0.0, 0.7);
transformed.z += side * stride * along * 1.35 * uWalk;
transformed.y += leg * max(side * stride, 0.0) * 0.12 * uWalk;
float sway = sin(uTime * 0.9 + aPhase) * 0.035;
transformed.x += sway * transformed.y;
float jump = pow(max(sin(uTime * 5.2 + aPhase * 0.35), 0.0), 3.0) * uHop;
transformed.y += jump;`);
  };
  return mat;
}

function facingYaw(x, z) {
  return yawFromDirection(LOOK_AT.x - x, LOOK_AT.z - z);
}

function inBowl(x, z) {
  const dx = x / FIELD.rx;
  const dz = (z - FIELD.cz) / FIELD.rz;
  return dx * dx + dz * dz <= 0.92 && z >= -36 && z <= 63;
}

export function createCrowd(scene) {
  const geoUp = crowdGeometry(true);
  const geoDown = crowdGeometry(false);
  const mat = makeMaterial();
  const spots = [];

  const push = (x, y, z, spread) => {
    const talk = Math.random() < 0.18 ? (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.1) : 0;
    spots.push({
      x,
      y,
      z,
      scale: 0.82 + Math.random() * 0.34,
      phase: Math.random() * 80,
      yaw: facingYaw(x, z) + (Math.random() - 0.5) * spread + talk,
      phone: Math.random() < 0.42,
    });
  };

  // Standing floor wanders: uneven gaps, holes, and the odd pair.
  // No shared center, so the mass does not turn into rings.
  const CELL = 1.05;
  const bins = new Map();
  const tooClose = (x, z, min) => {
    const ix = Math.floor(x / CELL);
    const iz = Math.floor(z / CELL);
    const min2 = min * min;
    const reach = Math.ceil(min / CELL);
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        const bucket = bins.get(`${ix + dx},${iz + dz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const ex = bucket[i].x - x;
          const ez = bucket[i].z - z;
          if (ex * ex + ez * ez < min2) return true;
        }
      }
    }
    return false;
  };
  const keep = (x, z) => {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    let bucket = bins.get(key);
    if (!bucket) bins.set(key, bucket = []);
    bucket.push({ x, z });
  };
  const tryPlace = (x, z, min) => {
    if (spots.length > 3300) return false;
    if (!inBowl(x, z) || onStage(x, z) || inRuin(x, z)) return false;
    if (z < SCREEN.z + 0.5) return false;
    if (z > 60 && Math.abs(x) < 2.2) return false;
    if (tooClose(x, z, min)) return false;
    keep(x, z);
    push(x, 0, z, 0.85);
    return true;
  };

  let guard = 0;
  while (spots.length < 3200 && guard < 60000) {
    guard += 1;
    const x = (Math.random() * 2 - 1) * FIELD.rx * 0.94;
    const z = FIELD.cz + (Math.random() * 2 - 1) * FIELD.rz * 0.9;
    const wave = 0.5 + 0.5 * Math.sin(x * 0.23 + z * 0.11) * Math.cos(z * 0.19 - x * 0.07);
    if (Math.random() > 0.28 + wave * 0.72) continue;
    const placed = tryPlace(x, z, 0.58 + (1 - wave) * 0.55);
    if (placed && Math.random() < 0.16 * wave) {
      const ang = Math.random() * Math.PI * 2;
      const d = 0.66 + Math.random() * 0.2;
      tryPlace(x + Math.cos(ang) * d, z + Math.sin(ang) * d, 0.58);
    }
  }

  const A0 = -0.72;
  const A1 = Math.PI + 0.72;
  const addRing = (rows, r0, depth, rise, y0, spacing, cap) => {
    for (let row = 0; row < rows; row++) {
      const radius = r0 + row * depth + 0.4;
      const y = y0 + row * rise;
      const n = Math.floor(((A1 - A0) * radius) / spacing);
      for (let i = 0; i < n; i++) {
        if (spots.length > cap) return;
        if (Math.random() < 0.1) {
          i += (Math.random() * 3) | 0;
          continue;
        }
        const a = A0 + (A1 - A0) * ((i + (Math.random() - 0.5) * 0.7) / n);
        const radiusJ = radius + (Math.random() - 0.5) * 0.42;
        const x = Math.cos(a) * radiusJ;
        const z = Math.sin(a) * radiusJ * 0.98 + 10 + (Math.random() - 0.5) * 0.35;
        if (Math.abs(x) < 12.5 && z > 46) continue;
        if (Math.random() < 0.07) continue;
        push(x, y, z, 0.32);
        spots[spots.length - 1].phone = Math.random() < 0.55;
      }
    }
  };
  addRing(14, 41.6, 1.18, 0.6, 0.18, 0.86, 7000);
  addRing(8, 68.6, 1.35, 0.78, 15.4, 1.02, 9000);

  const count = spots.length;
  const dummy = new THREE.Object3D();
  const buildMesh = (geo, list) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.frustumCulled = false;
    const phases = new Float32Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      phases[i] = s.phase;
      const color = new THREE.Color(SHIRTS[(Math.random() * SHIRTS.length) | 0]);
      if (Math.random() < 0.07) color.setHex(0x4a1824);
      mesh.setColorAt(i, color);
    }
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  };
  const upSpots = spots.filter((s) => s.phone);
  const downSpots = spots.filter((s) => !s.phone);
  buildMesh(geoUp, upSpots);
  buildMesh(geoDown, downSpots);

  // Weeknd PixMob LED Wristband Ocean (GPU-animated radial stadium waves + beat pulse)
  const wristPositions = new Float32Array(count * 3);
  const wristDist = new Float32Array(count);
  const wristSeed = new Float32Array(count);
  const q = new THREE.Quaternion();
  const off = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const s = spots[i];
    q.setFromAxisAngle(up, s.yaw);
    // Raised-arm spectators glow at wrist height; others glow at chest/waist wrist level
    const wy = s.phone ? 1.56 : 1.08;
    const wz = s.phone ? -0.26 : -0.18;
    off.set(0.2, wy, wz).applyQuaternion(q);
    wristPositions[i * 3] = s.x + off.x;
    wristPositions[i * 3 + 1] = s.y + off.y;
    wristPositions[i * 3 + 2] = s.z + off.z;
    wristDist[i] = Math.hypot(s.x - LOOK_AT.x, s.z - LOOK_AT.z);
    wristSeed[i] = Math.random();
  }
  const phoneGeo = new THREE.BufferGeometry();
  phoneGeo.setAttribute('position', new THREE.BufferAttribute(wristPositions, 3));
  phoneGeo.setAttribute('aDist', new THREE.BufferAttribute(wristDist, 1));
  phoneGeo.setAttribute('aSeed', new THREE.BufferAttribute(wristSeed, 1));
  const wristUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uHop: { value: 0 },
    uLevel: { value: 0.7 },
    uColor: { value: new THREE.Color('#ff1828') },
    uAltColor: { value: new THREE.Color('#ff6a28') },
  };
  const phoneMat = new THREE.PointsMaterial({
    size: 2.35,
    map: softCircleTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.96,
  });
  phoneMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wristUniforms.uTime;
    shader.uniforms.uPulse = wristUniforms.uPulse;
    shader.uniforms.uHop = wristUniforms.uHop;
    shader.uniforms.uLevel = wristUniforms.uLevel;
    shader.uniforms.uColor = wristUniforms.uColor;
    shader.uniforms.uAltColor = wristUniforms.uAltColor;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aDist;
attribute float aSeed;
uniform float uTime;
uniform float uPulse;
uniform float uHop;
uniform float uLevel;
uniform vec3 uColor;
uniform vec3 uAltColor;
varying vec3 vWristCol;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed.y += pow(max(sin(uTime * 5.2 + aSeed * 22.0), 0.0), 3.0) * uHop;`)
      .replace(
        'if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );',
        `if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
        float wave = 0.62 + 0.38 * sin(aDist * 0.14 - uTime * 3.8);
        float twinkle = 0.65 + 0.35 * sin(uTime * (4.5 + aSeed * 9.0) + aSeed * 62.8);
        float spark = step(0.91, fract(aSeed * 13.7 + uTime * 0.45));
        vec3 baseCol = mix(uColor, uAltColor, smoothstep(0.35, 0.95, wave) * 0.38);
        vWristCol = mix(baseCol, vec3(1.0, 0.94, 0.85), spark * 0.72) * (0.55 + wave * 0.45 + uPulse * 0.45) * twinkle * uLevel;
        gl_PointSize = clamp(gl_PointSize * (0.9 + uPulse * 0.25 + spark * 0.22), 1.35, 9.2);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWristCol;`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vWristCol, opacity );');
  };
  const phones = new THREE.Points(phoneGeo, phoneMat);
  phones.frustumCulled = false;
  scene.add(phones);
  const wristColTarget = new THREE.Color('#ff1828');
  const wristAltTarget = new THREE.Color('#ff6a28');

  const npcs = [];
  const makeNpc = (x, z, phase) => {
    const person = createPerson({
      phone: false,
      wristband: true,
      shirtIndex: npcs.length,
      skinIndex: npcs.length * 3,
    });
    person.root.position.set(x, 0, z);
    person.root.rotation.y = yawFromDirection(0, -1);
    scene.add(person.root);
    const npc = {
      person,
      phase,
      speed: 1.25 + Math.random() * 0.45,
      lane: x,
      dest: phase === 'settled' ? { x, z } : null,
      cheer: 0,
      phaseOffset: Math.random() * 6,
      home: { x, z, phase },
    };
    npcs.push(npc);
  };

  // A loose knot in the short tunnel walks in once, then stands. Nobody patrols.
  for (let i = 0; i < 14; i++) {
    const z = 79 + Math.random() * 12;
    const x = (Math.random() - 0.5) * 2.5;
    makeNpc(x, z, 'walk');
  }
  for (let i = 0; i < 30; i++) {
    const x = (Math.random() - 0.5) * FIELD.rx * 1.5;
    const z = FIELD.cz + (Math.random() - 0.5) * FIELD.rz * 1.4;
    if (!isPlayable(x, z) || onStage(x, z)) continue;
    if (z > 60 && Math.abs(x) < 2.2) continue;
    makeNpc(x, z, 'settled');
  }

  let flicker = 0;
  let frameTick = 0;

  function pickDest() {
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.82;
      const x = Math.cos(a) * r * (FIELD.rx - 4);
      const z = FIELD.cz + Math.sin(a) * r * (FIELD.rz - 8);
      if (isPlayable(x, z) && !onStage(x, z) && Math.abs(x) > 2.4 && z > -36) return { x, z };
    }
    return { x: 7, z: 22 };
  }

  function separate(npc, playerPos, cameraPos) {
    const push = (ox, oz, minDist) => {
      const dx = npc.person.root.position.x - ox;
      const dz = npc.person.root.position.z - oz;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < minDist * minDist) {
        const d = Math.sqrt(d2);
        const k = (minDist - d) / d;
        const nx = npc.person.root.position.x + dx * k;
        const nz = npc.person.root.position.z + dz * k;
        if (isPlayable(nx, nz) && !onStage(nx, nz)) {
          npc.person.root.position.x = nx;
          npc.person.root.position.z = nz;
        }
      }
    };
    push(playerPos.x, playerPos.z, 1.15);
    if (cameraPos) push(cameraPos.x, cameraPos.z, 1.7);
  }

  function reset() {
    for (const npc of npcs) {
      npc.person.root.position.set(npc.home.x, 0, npc.home.z);
      npc.phase = npc.home.phase;
      npc.dest = npc.home.phase === 'settled' ? { x: npc.home.x, z: npc.home.z } : null;
      npc.cheer = 0;
    }
  }

  function update(dt, time, cue, playerPos, cameraPos) {
    if (mat.userData.shader) {
      mat.userData.shader.uniforms.uTime.value = time;
      mat.userData.shader.uniforms.uHop.value = (cue.hop || 0) * 0.36;
      mat.userData.shader.uniforms.uWalk.value = 0;
    }
    // Update GPU-driven Weeknd PixMob LED wristband ocean
    wristUniforms.uTime.value = time;
    wristUniforms.uPulse.value = cue.pulse || 0;
    wristUniforms.uHop.value = (cue.hop || 0) * 0.36;
    wristUniforms.uLevel.value = 0.28 + (cue.phone || 0.5) * 0.88;
    phoneMat.opacity = 0.42 + (cue.phone || 0.5) * 0.58;
    const kCol = 1 - Math.exp(-3.0 * dt);
    wristColTarget.set(cue.wristColor || cue.fasciaColor || '#ff1828');
    wristAltTarget.set(cue.laserColor || '#ff6a28');
    wristUniforms.uColor.value.lerp(wristColTarget, kCol);
    wristUniforms.uAltColor.value.lerp(wristAltTarget, kCol);

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const root = npc.person.root;
      if (npc.phase === 'walk' && root.position.z < 64) {
        npc.dest = pickDest();
        npc.phase = 'peel';
      }
      let tx = npc.lane;
      let tz = root.position.z - 5;
      if (npc.phase === 'peel' || npc.phase === 'settled') {
        tx = npc.dest.x;
        tz = npc.dest.z;
      }
      const dx = tx - root.position.x;
      const dz = tz - root.position.z;
      const len = Math.hypot(dx, dz);
      if (npc.phase === 'peel' && len < 0.55) npc.phase = 'settled';

      let moved = 0;
      if (npc.phase !== 'settled' && len > 0.04) {
        const step = Math.min(npc.speed * dt, len);
        let nx = root.position.x + (dx / len) * step;
        let nz = root.position.z + (dz / len) * step;
        const stepOk = (sx, sz) => isPlayable(sx, sz) && !onStage(sx, sz);
        if (!stepOk(nx, nz)) {
          if (stepOk(nx, root.position.z)) nz = root.position.z;
          else if (stepOk(root.position.x, nz)) nx = root.position.x;
          else {
            nx = root.position.x;
            nz = root.position.z;
          }
        }
        moved = Math.hypot(nx - root.position.x, nz - root.position.z) / Math.max(dt, 1e-4);
        root.position.x = nx;
        root.position.z = nz;
        root.rotation.y = dampAngleSafe(root.rotation.y, yawFromDirection(dx, dz), dt);
      } else if (npc.phase === 'settled') {
        const fdx = LOOK_AT.x - root.position.x;
        const fdz = LOOK_AT.z - root.position.z;
        root.rotation.y = dampAngleSafe(root.rotation.y, yawFromDirection(fdx, fdz), dt);
      }

      separate(npc, playerPos, cameraPos);
      if (i + 1 < npcs.length) {
        const other = npcs[i + 1].person.root.position;
        const dx2 = root.position.x - other.x;
        const dz2 = root.position.z - other.z;
        if (dx2 * dx2 + dz2 * dz2 < 0.45) {
          root.position.x += dx2 * 0.4;
          root.position.z += dz2 * 0.4;
        }
      }

      const cheerTarget = npc.phase === 'settled' ? 0.2 + cue.phone * 0.75 : 0;
      npc.cheer = damp(npc.cheer, cheerTarget, dt, 2.5);
      updatePerson(npc.person.parts, dt, time, {
        speed: npc.phase === 'settled' ? 0 : moved,
        cheer: npc.cheer,
        wristColor: cue.wristColor || cue.fasciaColor || '#ff1828',
        wristGlow: npc.phase === 'settled' ? (cue.phone || 0.6) : 0.25,
        phaseOffset: npc.phaseOffset,
      });
    }
  }

  return { update, reset, count };
}

function dampAngleSafe(current, target, dt) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * (1 - Math.exp(-8 * dt));
}
