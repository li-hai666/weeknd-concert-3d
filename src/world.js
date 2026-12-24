import * as THREE from 'three';
import {
  ANDROID, BOWL, BSTAGE, FLAMES, HOOPS, PERFORMER_X, PERFORMER_Z, RUINS, RUIN_TOP, SCREEN, STAGE, TUNNEL, flameBurst,
} from './layout.js';
import { asphaltTexture, signTexture, stageDeckTexture } from './textures.js';
import { createPerformer, updatePerformer } from './performer.js';
import { showVideo } from './showreel.js';

function concreteMat(color = 0x1a1d24) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.94, metalness: 0.02 });
}

function addMesh(scene, geo, mat, x, y, z, rotY = 0) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  scene.add(mesh);
  return mesh;
}

function wallBetween(scene, occluders, mat, x1, z1, x2, z2, height, thickness) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const mesh = addMesh(
    scene,
    new THREE.BoxGeometry(thickness, height, len),
    mat,
    (x1 + x2) / 2,
    height / 2,
    (z1 + z2) / 2,
    yaw,
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  occluders.push(mesh);
  return mesh;
}

function buildBowl(originZ) {
  const positions = [];
  const colors = [];
  const A0 = -0.72;
  const A1 = Math.PI + 0.72;
  const segs = 72;

  const concrete = new THREE.Color('#23262e');
  const red = new THREE.Color('#6a2434');
  const dark = new THREE.Color('#12141a');

  function point(radius, i, y, segCount) {
    const a = A0 + (A1 - A0) * (i / segCount);
    return new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius * 0.98 + originZ);
  }

  function inGap(p) {
    return Math.abs(p.x) < 11 && p.z > 48;
  }

  function pushTri(a, b, c, col) {
    if (inGap(a) && inGap(b) && inGap(c)) return;
    for (const v of [a, b, c]) {
      positions.push(v.x, v.y, v.z);
      colors.push(col.r, col.g, col.b);
    }
  }

  function addTier(row0, rows, r0, depth, rise, y0) {
    for (let row = 0; row < rows; row++) {
      const y = y0 + row * rise;
      const yNext = y + rise;
      const inner = r0 + row * depth;
      const outer = inner + depth;
      for (let i = 0; i < segs; i++) {
        const section = Math.floor((i / segs) * 10);
        const treadCol = section % 4 === 1 ? red : dark;
        const riserCol = section % 4 === 1 ? red : concrete;
        const a = point(inner, i, y, segs);
        const b = point(inner, i + 1, y, segs);
        const c = point(outer, i + 1, y, segs);
        const d = point(outer, i, y, segs);
        // Tread, viewed from above.
        pushTri(a, d, c, treadCol);
        pushTri(a, c, b, treadCol);
        if (row === 0) continue;
        const a2 = point(inner, i, y - rise, segs);
        const b2 = point(inner, i + 1, y - rise, segs);
        // Riser facing inward (toward the field).
        pushTri(a2, b2, b, riserCol);
        pushTri(a2, b, a, riserCol);
      }
      void yNext;
    }
  }

  addTier(0, 16, 41, 1.18, 0.6, 0.15);
  addTier(0, 10, 68, 1.35, 0.78, 15.2);

  // Fascia between decks.
  for (let i = 0; i < segs; i++) {
    const a = point(41 + 16 * 1.18, i, 0.15 + 16 * 0.6, segs);
    const b = point(41 + 16 * 1.18, i + 1, 0.15 + 16 * 0.6, segs);
    const c = point(68, i + 1, 15.2, segs);
    const d = point(68, i, 15.2, segs);
    pushTri(a, b, c, dark);
    pushTri(a, c, d, dark);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Broken city from the RUINS footprints. Extra chunks stay inside each box.
// Shell instances are the camera occluder; they match inRuin().
function buildRuins(scene) {
  const rand = mulberry32(11);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const buckets = { shell: [], stain: [], steel: [], rubble: [] };
  const windows = [];
  const neons = [];
  const lights = [];
  const add = (bucket, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    let hh = h;
    let yy = y;
    const top = yy + hh / 2;
    if (top > RUIN_TOP) {
      hh = RUIN_TOP - (yy - hh / 2);
      yy = RUIN_TOP - hh / 2;
    }
    if (hh < 0.08 || w < 0.05 || d < 0.05) return;
    buckets[bucket].push({ w, h: hh, d, x, y: yy, z, rx, ry, rz });
  };
  const facesCrowd = (b) => b.z + b.d / 2 > SCREEN.z + 0.4;

  for (const b of RUINS) {
    if (b.kind === 'rubble') {
      const n = 4 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const w = b.w * (0.28 + rand() * 0.4);
        const h = b.h * (0.4 + rand() * 0.6);
        const d = b.d * (0.3 + rand() * 0.4);
        const x = b.x + (rand() - 0.5) * Math.max(0.2, b.w - w) * 0.7;
        const z = b.z + (rand() - 0.5) * Math.max(0.2, b.d - d) * 0.7;
        add('rubble', w, h, d, x, h * 0.5, z, (rand() - 0.5) * 0.25, rand() * 0.8, (rand() - 0.5) * 0.3);
      }
      continue;
    }

    if (b.kind === 'skeleton') {
      const cols = 4;
      const colW = 0.22;
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          if (rand() < 0.12) continue;
          const px = b.x - b.w / 2 + ((ix + 0.5) * b.w) / cols;
          const pz = b.z - b.d / 2 + (iz === 0 ? 0.2 : b.d - 0.2);
          const ch = b.h * (0.35 + rand() * 0.65);
          add('steel', colW, ch, colW, px, ch / 2, pz);
        }
      }
      const floors = Math.max(2, Math.round(b.h / 2.2));
      for (let f = 1; f <= floors; f++) {
        if (rand() < 0.22) continue;
        const y = (b.h * f) / floors;
        const fw = b.w * (0.35 + rand() * 0.5);
        add('steel', fw, 0.14, b.d * (0.45 + rand() * 0.4), b.x + (rand() - 0.5) * (b.w - fw) * 0.4, y, b.z);
      }
    } else {
      const lowerH = b.h * (b.kind === 'slab' ? 0.7 : 0.55 + rand() * 0.15);
      add('shell', b.w, lowerH, b.d, b.x, lowerH / 2, b.z);
      const teeth = b.kind === 'slab' ? 2 : 3 + Math.floor(rand() * 3);
      const room = b.h - lowerH;
      for (let i = 0; i < teeth; i++) {
        if (rand() < 0.12 || room < 0.25) continue;
        const tw = b.w * (0.18 + rand() * 0.32);
        const td = b.d * (0.22 + rand() * 0.38);
        const th = room * (0.4 + rand() * 0.6);
        add(
          rand() > 0.45 ? 'stain' : 'shell',
          tw, th, td,
          b.x + (rand() - 0.5) * (b.w - tw) * 0.85,
          lowerH + th / 2,
          b.z + (rand() - 0.5) * (b.d - td) * 0.75,
          (rand() - 0.5) * 0.08,
          rand() * 0.3,
          (rand() - 0.5) * 0.08,
        );
      }
      if (b.h > 3.2 && (b.kind === 'spire' || rand() > 0.55)) {
        const ah = Math.min(0.7, b.h * 0.12);
        add('steel', 0.08, ah, 0.08, b.x + (rand() - 0.5) * b.w * 0.2, b.h - ah / 2, b.z);
      }
      for (let i = 0; i < 3; i++) {
        const w = b.w * (0.2 + rand() * 0.25);
        const h = b.h * (0.08 + rand() * 0.14);
        const d = b.d * (0.2 + rand() * 0.25);
        const x = b.x + (rand() - 0.5) * (b.w - w) * 0.8;
        const z = b.z + b.d / 2 - d * 0.5 - rand() * 0.3;
        add('rubble', w, h, d, x, h / 2, z, (rand() - 0.5) * 0.2, rand(), (rand() - 0.5) * 0.2);
      }
      if (facesCrowd(b) && b.h > 3) {
        const n = 2 + Math.floor(rand() * 2);
        for (let i = 0; i < n; i++) {
          const x = b.x - b.w / 2 + ((i + 0.5) * b.w) / n;
          const ch = b.h * (0.4 + rand() * 0.45);
          add('steel', 0.2, ch, 0.2, x, ch / 2, b.z + b.d / 2 + 0.12);
        }
        const cols = Math.max(2, Math.floor(b.w / 1.7));
        const rows = Math.max(1, Math.min(4, Math.floor(b.h / 1.6)));
        const paneH = Math.min(0.36, b.h * 0.12);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (rand() > 0.42) continue;
            const hot = rand() > 0.78;
            const red = hot && rand() > 0.55;
            windows.push({
              x: b.x - b.w / 2 + ((c + 0.5) * b.w) / cols,
              y: ((r + 0.5) / rows) * b.h * 0.9,
              z: b.z + b.d / 2 + 0.08,
              w: 0.36,
              h: paneH,
              d: 0.06,
              color: red ? [1, 0.16, 0.08] : hot ? [1, 0.62, 0.28] : [0.42, 0.26, 0.14],
            });
          }
        }
        const strips = 1 + (rand() > 0.55 ? 1 : 0);
        for (let s = 0; s < strips; s++) {
          const side = s === 0 ? -1 : 1;
          neons.push({
            x: b.x + side * (b.w / 2 + 0.08),
            y: b.h * (0.28 + rand() * 0.2),
            z: b.z + b.d * (0.05 + rand() * 0.2),
            w: 0.12,
            h: b.h * (0.28 + rand() * 0.28),
            d: 0.12,
          });
        }
      }
    }

    if (facesCrowd(b) && b.kind !== 'rubble' && b.h >= 7.0 && lights.length < 4) {
      const light = new THREE.PointLight(0xff2a18, 0, 28, 1.8);
      light.position.set(b.x, Math.max(1.5, b.h * 0.48), b.z + b.d / 2 + 2.6);
      light.userData.phase = rand() * Math.PI * 2;
      scene.add(light);
      lights.push(light);
    }
  }

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.93,
    metalness: 0.05,
    emissive: new THREE.Color('#1a1614'),
    emissiveIntensity: 0.22,
  });
  const stainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.04,
    emissive: new THREE.Color('#241c16'),
    emissiveIntensity: 0.18,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8a939c,
    roughness: 0.42,
    metalness: 0.78,
  });
  const rubbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.98,
    metalness: 0.02,
    emissive: new THREE.Color('#100e0c'),
    emissiveIntensity: 0.3,
  });
  const palettes = {
    shell: [[0.22, 0.23, 0.26], [0.3, 0.25, 0.21], [0.16, 0.17, 0.19], [0.34, 0.28, 0.23], [0.24, 0.21, 0.19]],
    stain: [[0.36, 0.3, 0.24], [0.26, 0.22, 0.18], [0.4, 0.32, 0.24], [0.2, 0.18, 0.16]],
    rubble: [[0.16, 0.15, 0.14], [0.24, 0.19, 0.15], [0.12, 0.12, 0.13], [0.22, 0.18, 0.16]],
  };
  const mats = { shell: shellMat, stain: stainMat, steel: steelMat, rubble: rubbleMat };
  const color = new THREE.Color();
  const dummy = new THREE.Object3D();
  let shellMesh = null;
  for (const key of Object.keys(buckets)) {
    const items = buckets[key];
    if (!items.length) continue;
    const mesh = new THREE.InstancedMesh(box, mats[key], items.length);
    const palette = palettes[key];
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (palette) {
        const p = palette[i % palette.length];
        color.setRGB(p[0], p[1], p[2]);
        mesh.setColorAt(i, color);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.name = `ruin-${key}`;
    scene.add(mesh);
    if (key === 'shell') shellMesh = mesh;
  }

  if (windows.length) {
    const winMesh = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), windows.length);
    windows.forEach((w, i) => {
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w.w, w.h, w.d);
      dummy.updateMatrix();
      winMesh.setMatrixAt(i, dummy.matrix);
      color.setRGB(w.color[0], w.color[1], w.color[2]);
      winMesh.setColorAt(i, color);
    });
    winMesh.instanceMatrix.needsUpdate = true;
    winMesh.instanceColor.needsUpdate = true;
    winMesh.frustumCulled = false;
    winMesh.name = 'ruin-windows';
    scene.add(winMesh);
  }

  if (neons.length) {
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0x3a0806,
      emissive: new THREE.Color('#ff2414'),
      emissiveIntensity: 2.2,
      roughness: 0.4,
      metalness: 0.15,
    });
    const neonMesh = new THREE.InstancedMesh(box, neonMat, neons.length);
    neons.forEach((n, i) => {
      dummy.position.set(n.x, n.y, n.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(n.w, n.h, n.d);
      dummy.updateMatrix();
      neonMesh.setMatrixAt(i, dummy.matrix);
    });
    neonMesh.instanceMatrix.needsUpdate = true;
    neonMesh.frustumCulled = false;
    neonMesh.name = 'ruin-neon';
    scene.add(neonMesh);
  }

  return { lights, occluder: shellMesh };
}

export function createWorld(scene) {
  const occluders = [];
  const wallMat = concreteMat(0x23262c);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x14161c,
    map: asphaltTexture(),
    roughness: 0.96,
    metalness: 0.04,
  });

  const pit = new THREE.Mesh(new THREE.CircleGeometry(78, 72), floorMat);
  pit.rotation.x = -Math.PI / 2;
  pit.position.set(0, 0, 8);
  pit.receiveShadow = true;
  scene.add(pit);

  const deckTex = stageDeckTexture();
  const stageMat = new THREE.MeshStandardMaterial({
    color: 0x3f444e,
    map: deckTex.map,
    roughnessMap: deckTex.rough,
    roughness: 0.78,
    metalness: 0.42,
    envMapIntensity: 0.55,
  });
  const deck = (width, depth, x, zCenter) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, STAGE.y, depth), stageMat);
    mesh.position.set(x, STAGE.y / 2, zCenter);
    mesh.receiveShadow = true;
    scene.add(mesh);
    occluders.push(mesh);
    return mesh;
  };
  // One narrow spine, the same width both ways from the crossing.
  const runwayLen = STAGE.runwayTip - STAGE.runwayBack;
  deck(STAGE.runwayHalf * 2, runwayLen, 0, (STAGE.runwayTip + STAGE.runwayBack) / 2);
  const wingW = STAGE.armReach - STAGE.runwayHalf;
  const wingD = STAGE.zFront - STAGE.zBack;
  const wingZ = STAGE.crossZ;
  const wingX = STAGE.runwayHalf + wingW / 2;
  deck(wingW, wingD, -wingX, wingZ);
  deck(wingW, wingD, wingX, wingZ);
  // Octagon at the crossing. thetaStart puts a flat against each arm.
  const hubMat = stageMat.clone();
  hubMat.polygonOffset = true;
  hubMat.polygonOffsetFactor = -1;
  hubMat.polygonOffsetUnits = -1;
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(STAGE.hubR, STAGE.hubR, STAGE.y, 8, 1, false, -Math.PI / 8),
    hubMat,
  );
  hub.position.set(0, STAGE.y / 2, STAGE.crossZ);
  hub.receiveShadow = true;
  scene.add(hub);
  occluders.push(hub);

  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x101318,
    emissive: new THREE.Color('#203830'),
    emissiveIntensity: 0.06,
    metalness: 0.65,
    roughness: 0.42,
  });
  const lip = (width, depth, x, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), lipMat);
    mesh.position.set(x, STAGE.y + 0.08, z);
    scene.add(mesh);
  };
  // Dark structural fascia rail around the stage perimeter
  const fascia = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lipMat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  const faceY = STAGE.y - 0.28;
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xb7c0ca,
    metalness: 0.92,
    roughness: 0.24,
    envMapIntensity: 1.2,
  });
  const trim = (w, h, d, x, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trimMat);
    mesh.position.set(x, STAGE.y + 0.025, z);
    scene.add(mesh);
  };

  // Segmented multi-color intermittent LED light bars along every stage edge (matches reference photo)
  const edgeBarList = [];
  const pushBarsAlong = (x0, z0, x1, z1, y, barLen = 1.85, pitch = 3.25) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.floor((len - 0.4) / pitch));
    const yaw = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      edgeBarList.push({
        x: x0 + dx * t,
        y,
        z: z0 + dz * t,
        yaw,
        len: Math.min(barLen, (len / n) * 0.62),
      });
    }
  };

  const hx = STAGE.runwayHalf;
  const ax = STAGE.armReach;
  const zf = STAGE.zFront;
  const zb = STAGE.zBack;
  const tip = STAGE.runwayTip;
  const back = STAGE.runwayBack;
  const cut = STAGE.hubFlat;
  const cz = STAGE.crossZ;
  // A run parallel to Z. outward is +1 when the crowd side is +x.
  const sideEdge = (x, z0, z1, outward) => {
    const len = Math.abs(z1 - z0);
    const z = (z0 + z1) / 2;
    lip(0.16, len, x, z);
    fascia(0.07, 0.2, Math.max(0.4, len - 0.2), x + outward * 0.05, faceY, z);
    trim(0.1, 0.035, Math.max(0.4, len - 0.4), x - outward * 0.32, z);
    pushBarsAlong(x + outward * 0.06, z0, x + outward * 0.06, z1, STAGE.y + 0.14);
  };
  // A run parallel to X. outward is +1 when the crowd side is +z.
  const endEdge = (z, x0, x1, outward) => {
    const len = Math.abs(x1 - x0);
    const x = (x0 + x1) / 2;
    lip(len, 0.16, x, z);
    fascia(Math.max(0.4, len - 0.2), 0.2, 0.07, x, faceY, z + outward * 0.05);
    trim(Math.max(0.4, len - 0.4), 0.035, 0.1, x, z - outward * 0.28);
    pushBarsAlong(x0, z + outward * 0.06, x1, z + outward * 0.06, STAGE.y + 0.14);
  };
  // Arms begin where they leave the octagon, so the hub is not outlined twice.
  sideEdge(-hx, cz + cut, tip, -1);
  sideEdge(hx, cz + cut, tip, 1);
  sideEdge(-hx, back, cz - cut, -1);
  sideEdge(hx, back, cz - cut, 1);
  endEdge(tip, -hx, hx, 1);
  endEdge(back, -hx, hx, -1);
  endEdge(zf, -ax, -cut, 1);
  endEdge(zf, cut, ax, 1);
  endEdge(zb, -ax, -cut, -1);
  endEdge(zb, cut, ax, -1);
  sideEdge(-ax, zb, zf, -1);
  sideEdge(ax, zb, zf, 1);
  // Four exposed flats of the octagon, between the arms (2 crisp LED bars per diagonal flat)
  const flatLen = hx * 2;
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const tx = Math.cos(a);
    const tz = -Math.sin(a);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(flatLen, 0.16, 0.16), lipMat);
    mesh.position.set(nx * cut, STAGE.y + 0.08, cz + nz * cut);
    mesh.rotation.y = a;
    scene.add(mesh);
    const ox = nx * (cut + 0.06);
    const oz = cz + nz * (cut + 0.06);
    pushBarsAlong(ox - tx * hx, oz - tz * hx, ox + tx * hx, oz + tz * hx, STAGE.y + 0.14, 1.9, 2.8);
  }
  // Front octagonal B-stage perimeter LED bars
  const bFlatR = (BSTAGE.r - 0.18) * Math.cos(Math.PI / 8);
  const bHalf = (BSTAGE.r - 0.18) * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const tx = Math.cos(a);
    const tz = -Math.sin(a);
    const ox = nx * bFlatR;
    const oz = BSTAGE.z + nz * bFlatR;
    pushBarsAlong(ox - tx * bHalf, oz - tz * bHalf, ox + tx * bHalf, oz + tz * bHalf, BSTAGE.y + 0.07, 1.5, 2.6);
  }

  // GPU-animated multi-color intermittent strobe/chase LED bars (single draw call)
  const barGeo = new THREE.BoxGeometry(0.14, 0.11, 1);
  const barIndices = new Float32Array(edgeBarList.length);
  const barSeeds = new Float32Array(edgeBarList.length);
  for (let i = 0; i < edgeBarList.length; i++) {
    barIndices[i] = i;
    barSeeds[i] = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
  }
  barGeo.setAttribute('aIndex', new THREE.InstancedBufferAttribute(barIndices, 1));
  barGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(barSeeds, 1));
  const edgeBarUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uSnare: { value: 0 },
    uEnergy: { value: 0.4 },
    uPrimary: { value: new THREE.Color('#ff3868') },
    uSecondary: { value: new THREE.Color('#48ffbe') },
  };
  const edgeBarMat = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: edgeBarUniforms,
    vertexShader: `
      attribute float aIndex;
      attribute float aSeed;
      varying float vIndex;
      varying float vSeed;
      varying vec2 vUv;
      void main() {
        vIndex = aIndex;
        vSeed = aSeed;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying float vIndex;
      varying float vSeed;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uPulse;
      uniform float uSnare;
      uniform float uEnergy;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;

      vec3 palette(float t) {
        // Multi-color concert LED palette: neon pink-white, cyan, emerald, crimson, violet, amber-gold
        float h = fract(t) * 6.0;
        vec3 c0 = vec3(1.0, 0.72, 0.88);
        vec3 c1 = vec3(0.28, 0.96, 1.0);
        vec3 c2 = vec3(0.18, 1.0, 0.56);
        vec3 c3 = vec3(1.0, 0.16, 0.24);
        vec3 c4 = vec3(0.76, 0.36, 1.0);
        vec3 c5 = vec3(1.0, 0.68, 0.16);
        if (h < 1.0) return mix(c0, c1, h);
        if (h < 2.0) return mix(c1, c2, h - 1.0);
        if (h < 3.0) return mix(c2, c3, h - 2.0);
        if (h < 4.0) return mix(c3, c4, h - 3.0);
        if (h < 5.0) return mix(c4, c5, h - 4.0);
        return mix(c5, c0, h - 5.0);
      }

      void main() {
        // Intermittent flashing: crisp strobe pockets + perimeter chase wave + beat bursts
        float chase = 0.5 + 0.5 * sin(vIndex * 0.85 - uTime * (4.8 + uEnergy * 5.2));
        float strobeTick = floor(uTime * (4.2 + uEnergy * 5.0) + vSeed * 19.0);
        float strobeRand = fract(sin(strobeTick * 91.3 + vIndex * 17.1) * 43758.5453);
        float blinkOn = step(0.36 - uPulse * 0.22 - uSnare * 0.15, strobeRand);
        float chaseGate = smoothstep(0.32, 0.78, chase);
        float lit = clamp(max(blinkOn * 0.95, chaseGate * 0.85) + uPulse * 0.35, 0.0, 1.0);
        // Subtle dark off-state housing so unlit bars still read as physical fixtures
        float colorPhase = vSeed + vIndex * 0.075 + floor(uTime * 0.65 + vSeed * 3.0) * 0.19;
        vec3 multiCol = palette(colorPhase);
        vec3 showCol = mix(uPrimary, uSecondary, step(0.5, fract(vIndex * 0.5)));
        vec3 col = mix(multiCol, showCol, 0.28);
        // Keep stage edge LED bars vividly colored without glaring white blowout
        col = mix(col, vec3(1.0, 0.97, 0.98), lit * 0.16);
        vec3 offCol = vec3(0.05, 0.055, 0.07);
        float gain = 0.42 + uEnergy * 0.62 + uPulse * 0.42 + uSnare * 0.28;
        vec3 finalCol = mix(offCol, col * gain, lit);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
  const edgeBars = new THREE.InstancedMesh(barGeo, edgeBarMat, edgeBarList.length);
  const barDummy = new THREE.Object3D();
  edgeBarList.forEach((b, i) => {
    barDummy.position.set(b.x, b.y, b.z);
    barDummy.rotation.set(0, b.yaw, 0);
    barDummy.scale.set(1, 1, b.len);
    barDummy.updateMatrix();
    edgeBars.setMatrixAt(i, barDummy.matrix);
  });
  edgeBars.instanceMatrix.needsUpdate = true;
  edgeBars.frustumCulled = false;
  scene.add(edgeBars);

  const laneMat = new THREE.MeshStandardMaterial({
    color: 0x232833,
    metalness: 0.84,
    roughness: 0.3,
    envMapIntensity: 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const laneLen = runwayLen - 6;
  const lane = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.04, laneLen), laneMat);
  lane.position.set(0, STAGE.y + 0.02, (STAGE.runwayTip + STAGE.runwayBack) / 2);
  lane.receiveShadow = true;
  scene.add(lane);

  const dummy = new THREE.Object3D();
  const puckGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.045, 8);
  const puckMat = new THREE.MeshStandardMaterial({
    color: 0xe9fff4,
    emissive: new THREE.Color('#b6ffd4'),
    emissiveIntensity: 0.8,
    roughness: 0.35,
    metalness: 0.15,
  });
  const puckSpots = [];
  const puckLine = (x, z0, z1, step) => {
    const n = Math.max(1, Math.round(Math.abs(z1 - z0) / step));
    for (let i = 0; i <= n; i++) puckSpots.push([x, z0 + (z1 - z0) * (i / n)]);
  };
  const puckX = STAGE.runwayHalf - 0.55;
  puckLine(-puckX, STAGE.runwayBack + 4, STAGE.runwayTip - 2.4, 3.4);
  puckLine(puckX, STAGE.runwayBack + 4, STAGE.runwayTip - 2.4, 3.4);
  const pucks = new THREE.InstancedMesh(puckGeo, puckMat, puckSpots.length);
  puckSpots.forEach(([x, z], i) => {
    dummy.position.set(x, STAGE.y + 0.03, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pucks.setMatrixAt(i, dummy.matrix);
  });
  pucks.frustumCulled = false;
  scene.add(pucks);

  // Video wall at the back edge of the rear tongue. A wall, not a deck.
  const screenBottom = STAGE.y + 0.35;
  const backWall = addMesh(
    scene,
    new THREE.BoxGeometry(SCREEN.centerW + 1.4, SCREEN.centerH + 1.2, 0.7),
    concreteMat(0x0a0c10),
    0,
    screenBottom + SCREEN.centerH / 2,
    SCREEN.z - 0.55,
  );
  occluders.push(backWall);
  addMesh(
    scene,
    new THREE.BoxGeometry(SCREEN.halfW * 2 + 1.2, screenBottom, 0.5),
    concreteMat(0x0c0e12),
    0,
    screenBottom / 2,
    SCREEN.z - 0.15,
  );
  const ruins = buildRuins(scene);
  if (ruins.occluder) occluders.push(ruins.occluder);

  // Concert clip on the LED wall: one wide center, two smaller flanks.
  // Planes face +z, which is the crowd.
  const { texture: screenTexture } = showVideo();
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x05060a, metalness: 0.45, roughness: 0.55 });
  const screenZ = SCREEN.z;
  const centerW = SCREEN.centerW;
  const centerH = SCREEN.centerH;
  const sideW = SCREEN.sideW;
  const sideH = SCREEN.sideH;
  const hangScreen = (w, h, x) => {
    const y = screenBottom + h / 2;
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, h + 0.7, 0.4), bezelMat);
    bezel.position.set(x, y, screenZ - 0.28);
    scene.add(bezel);
    const display = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat);
    display.position.set(x, y, screenZ);
    display.name = 'led-screen';
    scene.add(display);
  };
  hangScreen(centerW, centerH, 0);
  const sideX = centerW / 2 + SCREEN.gap + sideW / 2;
  hangScreen(sideW, sideH, -sideX);
  hangScreen(sideW, sideH, sideX);

  // Heavy black steel rigging towers & curved J-shaped Line-Array PA speaker hangs
  // (directly referencing the concert panorama photo beside the main & flank LED screens)
  const rigMat = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.78, roughness: 0.42 });
  const paMat = new THREE.MeshStandardMaterial({ color: 0x0d0f14, metalness: 0.5, roughness: 0.6 });
  const rigTopY = screenBottom + centerH + 3.4;
  const towerXs = [
    -(centerW / 2 + 1.15),
    centerW / 2 + 1.15,
    -(sideX + sideW / 2 + 1.1),
    sideX + sideW / 2 + 1.1,
  ];
  for (const tx of towerXs) {
    const mastH = rigTopY;
    addMesh(scene, new THREE.BoxGeometry(0.95, mastH, 0.95), rigMat, tx, mastH / 2, screenZ - 0.15);
    addMesh(scene, new THREE.BoxGeometry(0.4, mastH, 0.4), rigMat, tx, mastH / 2, screenZ + 1.2);
    // Horizontal cross-braces
    for (let y = 4; y < mastH; y += 5) {
      addMesh(scene, new THREE.BoxGeometry(0.9, 0.22, 1.5), rigMat, tx, y, screenZ + 0.5);
    }
  }
  // Overhead header truss bridge spanning the entire screen rig
  addMesh(scene, new THREE.BoxGeometry(SCREEN.halfW * 2 + 5, 1.5, 1.6), rigMat, 0, rigTopY - 0.5, screenZ + 0.3);

  // Curved J-array PA hangs (main arrays flanking center screen + outer side-fill arrays)
  const paGeo = new THREE.BoxGeometry(1.55, 0.46, 0.95);
  const paBoxes = [];
  const hangPA = (x, topY, z, count) => {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const curve = t * t * 0.52;
      const y = topY - i * 0.52;
      const pz = z + Math.sin(curve) * 1.4;
      paBoxes.push({ x, y, z: pz, rx: curve });
    }
  };
  hangPA(-(centerW / 2 + 2.05), screenBottom + centerH - 2.2, screenZ + 1.6, 13);
  hangPA(centerW / 2 + 2.05, screenBottom + centerH - 2.2, screenZ + 1.6, 13);
  hangPA(-(sideX + sideW / 2 + 1.85), screenBottom + sideH + 1.2, screenZ + 1.8, 10);
  hangPA(sideX + sideW / 2 + 1.85, screenBottom + sideH + 1.2, screenZ + 1.8, 10);
  const paInst = new THREE.InstancedMesh(paGeo, paMat, paBoxes.length);
  paBoxes.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.rx, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    paInst.setMatrixAt(i, dummy.matrix);
  });
  paInst.frustumCulled = false;
  scene.add(paInst);

  // Front B-stage octagonal platform, grand staircases & angled illuminated truss light-ramps
  // (signature foreground feature from the stadium panorama photo)
  const bStageY = BSTAGE.y;
  const bStageZ = BSTAGE.z;
  const bStage = new THREE.Mesh(
    new THREE.CylinderGeometry(BSTAGE.r - 0.3, BSTAGE.r, bStageY, 8, 1, false, Math.PI / 8),
    stageMat,
  );
  bStage.position.set(0, bStageY / 2, bStageZ);
  bStage.receiveShadow = true;
  scene.add(bStage);
  // Connecting staircase from main front runway tip down to B-stage
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.72, metalness: 0.45 });
  const upperSteps = 6;
  for (let i = 0; i < upperSteps; i++) {
    const t = (i + 0.5) / upperSteps;
    const sy = STAGE.y - (STAGE.y - bStageY) * t;
    const sz = STAGE.runwayTip + 0.25 + i * 0.44;
    addMesh(scene, new THREE.BoxGeometry(STAGE.runwayHalf * 1.75, sy, 0.46), stepMat, 0, sy / 2, sz);
  }
  // Wide front staircase descending from B-stage to arena floor
  const lowerSteps = 6;
  for (let i = 0; i < lowerSteps; i++) {
    const t = (i + 0.5) / lowerSteps;
    const sy = bStageY * (1 - t * 0.85);
    const sz = bStageZ + 3.95 + i * 0.42;
    addMesh(scene, new THREE.BoxGeometry(5.8, sy, 0.44), stepMat, 0, sy / 2, sz);
  }
  // Twin angled lighting truss ramps flanking the B-stage front stairs
  const rampLightMat = new THREE.MeshStandardMaterial({
    color: 0xd8fff6,
    emissive: new THREE.Color('#78ffd8'),
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  for (const side of [-1, 1]) {
    const ramp = new THREE.Group();
    ramp.position.set(side * 4.05, bStageY * 0.55, bStageZ + 4.35);
    ramp.rotation.y = side * -0.52;
    ramp.rotation.x = 0.34;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.2, 3.8), rigMat);
    ramp.add(frame);
    for (let r = 0; r < 7; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.22), rampLightMat);
      rung.position.set(0, 0.12, -1.5 + r * 0.5);
      ramp.add(rung);
    }
    scene.add(ramp);
  }
  // Rear staircase ascending at the back of the runway near the ruins
  for (let i = 0; i < 6; i++) {
    const sy = STAGE.y + (i + 1) * 0.22;
    const sz = STAGE.runwayBack + 3.2 - i * 0.42;
    addMesh(scene, new THREE.BoxGeometry(STAGE.runwayHalf * 1.6, sy, 0.44), stepMat, 0, sy / 2, sz);
  }

  // Gold hoops on the side arms: span edge-to-edge across the full arm width
  // so both ends bolt directly onto the front and back stage edges (matches 舞台.jpeg).
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0xe6be5c,
    emissive: new THREE.Color('#7a5216'),
    emissiveIntensity: 0.1,
    metalness: 1,
    roughness: 0.18,
    envMapIntensity: 2.0,
  });
  const hoopHalfSpan = STAGE.runwayHalf - 0.1;
  const hoopTube = 0.095;
  // ~210° horseshoe arch whose endpoints land flush on z = crossZ ± hoopHalfSpan at y = STAGE.y.
  const hoopArc = Math.PI * 1.16;
  const hoopR = hoopHalfSpan / Math.sin(hoopArc / 2);
  const hoopGeo = new THREE.TorusGeometry(hoopR, hoopTube, 18, 96, hoopArc);
  hoopGeo.rotateZ(Math.PI / 2 - hoopArc / 2);
  const hoopCenterY = STAGE.y - hoopR * Math.cos(hoopArc / 2) - 0.04;
  const shoeGeo = new THREE.BoxGeometry(0.32, 0.18, 0.28);
  for (const x of HOOPS) {
    const hoop = new THREE.Mesh(hoopGeo, hoopMat);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(x, hoopCenterY, STAGE.crossZ);
    hoop.receiveShadow = true;
    hoop.name = 'catwalk-hoop';
    scene.add(hoop);
    for (const s of [-1, 1]) {
      const shoe = new THREE.Mesh(shoeGeo, rigMat);
      shoe.position.set(x, STAGE.y + 0.09, STAGE.crossZ + s * hoopHalfSpan);
      scene.add(shoe);
    }
  }

  // Fence traces the crowd-facing edge of the cross. Collision is onStage().
  const fenceGeo = new THREE.BoxGeometry(0.06, 1.15, 0.06);
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x8d939c, metalness: 0.8, roughness: 0.35 });
  const posts = [];
  const fenceGap = 0.55;
  const postStep = 1.65;
  const fenceLine = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(1, Math.round(len / postStep));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      posts.push([x1 + (x2 - x1) * t, z1 + (z2 - z1) * t]);
    }
  };
  const g = fenceGap;
  const fenceSegs = [
    [-hx - g, cz + cut, -hx - g, tip + g],
    [hx + g, cz + cut, hx + g, tip + g],
    [-hx - g, tip + g, hx + g, tip + g],
    [-hx - g, back - g, -hx - g, cz - cut],
    [hx + g, back - g, hx + g, cz - cut],
    [-hx - g, back - g, hx + g, back - g],
    [-ax - g, zf + g, -cut, zf + g],
    [cut, zf + g, ax + g, zf + g],
    [-ax - g, zb - g, -cut, zb - g],
    [cut, zb - g, ax + g, zb - g],
    [-ax - g, zb - g, -ax - g, zf + g],
    [ax + g, zb - g, ax + g, zf + g],
  ];
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const tx = Math.cos(a);
    const tz = -Math.sin(a);
    const ox = nx * (cut + g);
    const oz = nz * (cut + g);
    fenceSegs.push([
      ox - tx * hx, cz + oz - tz * hx,
      ox + tx * hx, cz + oz + tz * hx,
    ]);
  }
  for (const seg of fenceSegs) fenceLine(seg[0], seg[1], seg[2], seg[3]);
  const fence = new THREE.InstancedMesh(fenceGeo, fenceMat, posts.length);
  posts.forEach(([x, z], i) => {
    dummy.position.set(x, 0.58, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fence.setMatrixAt(i, dummy.matrix);
  });
  fence.frustumCulled = false;
  scene.add(fence);
  const railBetween = (x1, z1, x2, z2) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    addMesh(scene, new THREE.BoxGeometry(0.08, 0.08, len), fenceMat, (x1 + x2) / 2, 1.15, (z1 + z2) / 2, yaw);
  };
  for (const seg of fenceSegs) railBetween(seg[0], seg[1], seg[2], seg[3]);

  // Tunnel.
  const tunnelMat = concreteMat(0x1c1e24);
  const tunnelFloor = addMesh(
    scene,
    new THREE.BoxGeometry(TUNNEL.half * 2 + 1.4, 0.2, TUNNEL.zBack - TUNNEL.zMouth + 8),
    floorMat,
    0,
    -0.1,
    (TUNNEL.zBack + TUNNEL.zMouth) / 2,
  );
  tunnelFloor.receiveShadow = true;
  const left = wallBetween(scene, occluders, tunnelMat, -TUNNEL.half, TUNNEL.zMouth - 1, -TUNNEL.half, TUNNEL.zBack, TUNNEL.height, 0.55);
  const right = wallBetween(scene, occluders, tunnelMat, TUNNEL.half, TUNNEL.zMouth - 1, TUNNEL.half, TUNNEL.zBack, TUNNEL.height, 0.55);
  void left;
  void right;
  const ceiling = addMesh(
    scene,
    new THREE.BoxGeometry(TUNNEL.half * 2 + 0.8, 0.28, TUNNEL.zBack - TUNNEL.zMouth + 2),
    tunnelMat,
    0,
    TUNNEL.height,
    (TUNNEL.zBack + TUNNEL.zMouth) / 2 - 1,
  );
  occluders.push(ceiling);
  const cap = addMesh(scene, new THREE.BoxGeometry(TUNNEL.half * 2 + 1, TUNNEL.height, 0.4), tunnelMat, 0, TUNNEL.height / 2, TUNNEL.zBack);
  occluders.push(cap);

  // Flare walls from the tunnel mouth out to the pit entrance.
  wallBetween(scene, occluders, tunnelMat, -TUNNEL.half, TUNNEL.zMouth, -14.5, 64, 3.6, 0.45);
  wallBetween(scene, occluders, tunnelMat, TUNNEL.half, TUNNEL.zMouth, 14.5, 64, 3.6, 0.45);

  // Tall cheeks so the mouth frames the bowl.
  const cheekMat = concreteMat(0x181b22);
  const cheekL = addMesh(scene, new THREE.BoxGeometry(2.2, 14, 10), cheekMat, -16, 7, 60);
  const cheekR = addMesh(scene, new THREE.BoxGeometry(2.2, 14, 10), cheekMat, 16, 7, 60);
  occluders.push(cheekL, cheekR);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.82),
    new THREE.MeshBasicMaterial({ map: signTexture('THIS WAY', 'IN'), toneMapped: false }),
  );
  // Plane faces +z, mounted high near the tunnel ceiling so it never blocks the camera.
  sign.position.set(0, 4.02, 84);
  scene.add(sign);

  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xdffcf6,
    emissive: new THREE.Color('#c8fff4'),
    emissiveIntensity: 1.1,
    roughness: 0.4,
  });
  const stripLights = [];
  for (const z of [81, 87, 93]) {
    addMesh(scene, new THREE.BoxGeometry(2.4, 0.08, 0.35), stripMat, 0, TUNNEL.height - 0.2, z);
  }
  for (const z of [83, 92]) {
    const pl = new THREE.PointLight(0xd5fff6, 22, 24, 1.8);
    pl.position.set(0, TUNNEL.height - 0.55, z);
    scene.add(pl);
    stripLights.push(pl);
  }

  // Bowl, illuminated stadium fascia ribbon, ribbed arched roof canopy, overhead scoreboard.
  const bowl = buildBowl(BOWL.centerZ);
  scene.add(bowl);

  // Continuous glowing LED fascia ribbon between lower and upper stadium decks
  const fasciaRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color('#d84028'),
    emissiveIntensity: 1.45,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const fasciaPts = [];
  const fA0 = -0.72;
  const fA1 = Math.PI + 0.72;
  const fSegs = 72;
  for (let i = 0; i <= fSegs; i++) {
    const a = fA0 + (fA1 - fA0) * (i / fSegs);
    const x = Math.cos(a) * 67.6;
    const z = Math.sin(a) * 67.6 * 0.98 + BOWL.centerZ;
    fasciaPts.push([x, z]);
  }
  const fPos = [];
  for (let i = 0; i < fSegs; i++) {
    const [x0, z0] = fasciaPts[i];
    const [x1, z1] = fasciaPts[i + 1];
    if (Math.abs((x0 + x1) * 0.5) < 11.5 && (z0 + z1) * 0.5 > 48) continue;
    const y0 = 14.35;
    const y1 = 15.05;
    fPos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0);
  }
  const fasciaGeo = new THREE.BufferGeometry();
  fasciaGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  fasciaGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(fasciaGeo, fasciaRibbonMat));

  // Overhead central stadium scoreboard above the upper rear bowl (matches panorama photo)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0, 44.5, -52);
  boardGroup.add(new THREE.Mesh(new THREE.BoxGeometry(24, 9.2, 1.2), rigMat));
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(22.6, 8.0),
    new THREE.MeshStandardMaterial({
      color: 0x161c24,
      emissive: new THREE.Color('#2d3a4a'),
      emissiveIntensity: 0.85,
      roughness: 0.4,
    }),
  );
  boardFace.position.z = 0.65;
  boardGroup.add(boardFace);
  scene.add(boardGroup);

  // Ribbed arched stadium roof canopy (Allianz Arena style radial structural ribs + subtle membrane glow)
  const roofMembraneMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    emissive: new THREE.Color('#141c24'),
    emissiveIntensity: 0.25,
    roughness: 0.85,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const roof = new THREE.Mesh(new THREE.CircleGeometry(150, 48), roofMembraneMat);
  roof.rotation.x = -Math.PI / 2;
  roof.position.set(0, 58, 8);
  scene.add(roof);

  // Radial arched stadium roof ribs framing the open bowl perimeter
  const ribGeo = new THREE.BoxGeometry(0.85, 1.25, 44);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.65, roughness: 0.45 });
  const ribCount = 48;
  const ribs = new THREE.InstancedMesh(ribGeo, ribMat, ribCount);
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const rx = Math.cos(a) * 92;
    const rz = Math.sin(a) * 92 + 8;
    dummy.position.set(rx, 55.2, rz);
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  ribs.frustumCulled = false;
  scene.add(ribs);

  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(128, 128, 78, 40, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x05060a, side: THREE.BackSide }),
  );
  shell.position.set(0, 32, 10);
  scene.add(shell);

  // Truss, instanced.
  const trussGeo = new THREE.BoxGeometry(1, 1, 1);
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.7, roughness: 0.45 });
  const trussPieces = [];
  for (let x = -72; x <= 72; x += 16) {
    trussPieces.push({ p: [x, 54.5, 6], s: [0.35, 0.35, 130] });
  }
  for (let z = -36; z <= 70; z += 16) {
    trussPieces.push({ p: [0, 54.5, z], s: [150, 0.28, 0.28] });
  }
  const truss = new THREE.InstancedMesh(trussGeo, trussMat, trussPieces.length);
  trussPieces.forEach((piece, i) => {
    dummy.position.set(piece.p[0], piece.p[1], piece.p[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(piece.s[0], piece.s[1], piece.s[2]);
    dummy.updateMatrix();
    truss.setMatrixAt(i, dummy.matrix);
  });
  truss.frustumCulled = false;
  scene.add(truss);

  // Ultra-dark concert arena: lasers cut through fog without flooding walls/ceiling.
  scene.add(new THREE.AmbientLight(0x707a8a, 0.02));
  scene.add(new THREE.HemisphereLight(0x0c1e1c, 0x0a0504, 0.05));

  const wash = new THREE.DirectionalLight(0xffe2c4, 2.2);
  wash.position.set(0, 36, -50);
  wash.target.position.set(0, 4, 20);
  scene.add(wash, wash.target);

  const key = new THREE.SpotLight(0xfff0dc, 0, 0, Math.PI / 7, 0.5, 1);
  key.position.set(18, 26, 2);
  key.target.position.set(ANDROID.x, STAGE.y + 16, ANDROID.z);
  scene.add(key, key.target);

  // 4 strategic pyro cluster lights (replaces 24 individual point lights for ~3x faster GPU shading)
  const fireLightDefs = [
    { x: -6, y: STAGE.y + 6.5, z: STAGE.crossZ + 4, hero: true, dist: 34 },
    { x: 6, y: STAGE.y + 6.5, z: STAGE.crossZ + 4, hero: true, dist: 34 },
    { x: 0, y: STAGE.y + 4.5, z: 40, hero: false, dist: 30 },
    { x: 0, y: STAGE.y + 5.5, z: STAGE.crossZ - 8, hero: true, dist: 30 },
  ];
  const fireLights = fireLightDefs.map((f) => {
    const light = new THREE.PointLight(0xff6a2c, 0, f.dist, 1.8);
    light.position.set(f.x, f.y, f.z);
    light.userData.hero = f.hero;
    scene.add(light);
    return light;
  });

  // Localized fog-wash accents placed well clear of the statue so no pinpoint glare sits on her body
  const cool = new THREE.PointLight(0x7dfff0, 0, 38, 2);
  cool.position.set(0, 32, ANDROID.z + 12);
  scene.add(cool);

  const crimson = new THREE.PointLight(0xff2a3a, 0, 38, 2);
  crimson.position.set(-14, 10, ANDROID.z + 12);
  scene.add(crimson);

  // Dedicated crisp follow-spot + rim light tracking The Weeknd on the side catwalk
  const performerLight = new THREE.SpotLight(0xfff6ea, 0, 42, Math.PI / 11, 0.45, 1);
  performerLight.position.set(PERFORMER_X, 9.5, PERFORMER_Z + 8.5);
  performerLight.target.position.set(PERFORMER_X, STAGE.y + 1.25, PERFORMER_Z);
  scene.add(performerLight, performerLight.target);

  const performerRim = new THREE.PointLight(0xff4252, 0, 14, 1.8);
  performerRim.position.set(PERFORMER_X, STAGE.y + 2.4, PERFORMER_Z - 2.2);
  scene.add(performerRim);

  const mouth = new THREE.PointLight(0xffb27a, 25, 36, 2);
  mouth.position.set(0, 3.2, 74);
  scene.add(mouth);

  // Sculpted 3D Weeknd performer standing & pacing inside the golden catwalk arches
  const performer = createPerformer();
  performer.root.position.set(PERFORMER_X, STAGE.y, PERFORMER_Z);
  scene.add(performer.root);

  const tmpCol = new THREE.Color();

  function update(dt, time, cue) {
    const kCol = 1 - Math.exp(-3.2 * dt);
    if (cue.laserColor) {
      tmpCol.set(cue.laserColor);
      cool.color.lerp(tmpCol, kCol);
      lipMat.emissive.lerp(tmpCol, kCol);
      puckMat.emissive.lerp(tmpCol, kCol);
      rampLightMat.emissive.lerp(tmpCol, kCol);
      edgeBarUniforms.uPrimary.value.lerp(tmpCol, kCol);
    }
    if (cue.laserAlt) {
      tmpCol.set(cue.laserAlt);
      edgeBarUniforms.uSecondary.value.lerp(tmpCol, kCol);
    }
    if (cue.fasciaColor) {
      tmpCol.set(cue.fasciaColor);
      fasciaRibbonMat.emissive.lerp(tmpCol, kCol);
      roofMembraneMat.emissive.lerp(tmpCol, kCol * 0.45);
    }

    edgeBarUniforms.uTime.value = time;
    edgeBarUniforms.uPulse.value = cue.pulse || 0;
    edgeBarUniforms.uSnare.value = cue.snare || 0;
    edgeBarUniforms.uEnergy.value = cue.id === 'blackout' || cue.id === 'end' ? 0 : (cue.energy || 0.25);

    lipMat.emissiveIntensity = 0.03 + cue.green * 0.08 + cue.pulse * 0.04;
    hoopMat.emissiveIntensity = 0.08 + cue.core * 0.22 + cue.pulse * 0.08;
    puckMat.emissiveIntensity = 0.14 + cue.green * 0.42 + cue.pulse * 0.16;
    rampLightMat.emissiveIntensity = 0.35 + cue.energy * 0.85 + cue.pulse * 0.3;
    fasciaRibbonMat.emissiveIntensity = 0.18 + cue.energy * 0.45 + cue.pulse * 0.25;
    roofMembraneMat.emissiveIntensity = 0.0;

    const burst = flameBurst(time);
    const heroFire = cue.pyroHero !== undefined ? cue.pyroHero : cue.fire * burst;
    const edgeFire = cue.pyroEdge !== undefined ? cue.pyroEdge : cue.fire * burst;
    key.intensity = 45 + cue.core * 145 + cue.pulse * 30;
    fireLights.forEach((light) => {
      light.intensity = light.userData.hero ? heroFire * 210 : edgeFire * 90;
    });
    // Lasers do not flood the arena; keep hub fog lights subtle & localized
    cool.intensity = cue.canopy * 55;
    crimson.intensity = cue.crimson * 110;
    performerLight.intensity = 75 + cue.performer * 240;
    performerRim.intensity = 16 + cue.performer * 55 + (cue.pulse || 0) * 22;
    wash.intensity = 0.015 + cue.wash * 0.04;
    const ruinGlow = 14 + cue.energy * 48 + cue.crimson * 35;
    ruins.lights.forEach((light) => {
      const pulse = 0.78 + 0.22 * Math.sin(time * 1.4 + light.userData.phase);
      light.intensity = ruinGlow * pulse;
    });
    stripMat.emissiveIntensity = 0.7 + (cue.id === 'arrival' || cue.id === 'preshow' ? 0.5 : 0.15);

    updatePerformer(performer, dt, time, cue);
    const px = performer.root.position.x;
    const py = performer.root.position.y;
    const pz = performer.root.position.z;
    // Follow-spot smoothly tracks The Weeknd anywhere across the cross & front B-stage
    performerLight.position.set(px * 0.65, py + 12.5, pz + 11.5);
    performerLight.target.position.set(px, py + 1.25, pz);
    performerRim.position.set(px, py + 2.4, pz - 2.2);
  }

  return {
    occluders,
    update,
    performer,
    canopyAnchor: new THREE.Vector3(0, 51.5, 8),
  };
}
