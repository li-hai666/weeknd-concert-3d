import * as THREE from 'three';
import { ANDROID, FIELD, FLAMES, STAGE, flameBurst } from './layout.js';
import { softCircleTexture } from './textures.js';

// A sheet beam extends along local +Y from its origin. aimSheet rolls it so
// local +Z faces the camera: the gaussian across local X stays a constant
// width instead of collapsing to an edge-on line.
const UP = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _z = new THREE.Vector3();
const _qAlign = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();

const laserMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
  uniforms: {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uGain: { value: 1.4 },
    uCore: { value: 0.4 },
    uSharp: { value: 18 },
    uTint: { value: new THREE.Color(0xffffff) },
  },
  vertexShader: `
    attribute vec3 color;
    varying vec2 vUv;
    varying vec3 vColor;
    void main() {
      vUv = uv;
      vColor = color;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    varying vec3 vColor;
    uniform float uTime;
    uniform float uOpacity;
    uniform float uGain;
    uniform float uCore;
    uniform float uSharp;
    uniform vec3 uTint;
    float hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x),
        mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    void main() {
      float d = abs(vUv.x - 0.5) * 2.0;
      float core = exp(-d * d * uSharp);
      float haze = exp(-d * d * 3.8);
      float along = smoothstep(0.0, 0.02, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
      // Drifting stadium smoke wisps catching the laser beam
      float smoke = 0.65 + 0.45 * vnoise(vec2(vUv.y * 5.5 - uTime * 0.45, vUv.x * 2.5 + uTime * 0.15));
      float speckle = 0.88 + 0.12 * sin(vUv.y * 140.0 + uTime * 28.0);
      float a = (haze * 0.14 * smoke + core * 0.85) * along * speckle * uOpacity;
      vec3 baseCol = vColor * uTint;
      // Keep beams vividly colored instead of blowing out to white
      vec3 col = mix(baseCol, vec3(1.0), core * uCore * 0.35);
      gl_FragColor = vec4(col * a * uGain, a);
    }
  `,
});

const geoCache = new Map();

function laserGeometry(nearHex, farHex) {
  const key = `${nearHex}|${farHex}`;
  const cached = geoCache.get(key);
  if (cached) return cached;
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
  geo.translate(0, 0.5, 0);
  const near = new THREE.Color(nearHex);
  const far = new THREE.Color(farHex);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = pos.getY(i) < 0.5 ? near : far;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geoCache.set(key, geo);
  return geo;
}

export function createLaserCard(scene, near, far, width, gain, coreWhite = 0.4, sharp = 18) {
  const mesh = new THREE.Mesh(laserGeometry(near, far), laserMat);
  mesh.userData.width = width;
  mesh.userData.gain = gain;
  mesh.userData.coreWhite = coreWhite;
  mesh.userData.sharp = sharp;
  mesh.userData.opacity = 0;
  mesh.userData.tint = new THREE.Color(0xffffff);
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => {
    laserMat.uniforms.uOpacity.value = mesh.userData.opacity;
    laserMat.uniforms.uGain.value = mesh.userData.gain;
    laserMat.uniforms.uCore.value = mesh.userData.coreWhite;
    laserMat.uniforms.uSharp.value = mesh.userData.sharp;
    laserMat.uniforms.uTint.value.copy(mesh.userData.tint);
  };
  scene.add(mesh);
  return mesh;
}

export function aimSheet(mesh, origin, dir, length, camera) {
  _dir.copy(dir);
  if (_dir.lengthSq() < 1e-8) return;
  _dir.normalize();
  mesh.position.copy(origin);
  mesh.scale.set(mesh.userData.width, Math.max(0.2, length), 1);
  _qAlign.setFromUnitVectors(UP, _dir);
  _toCam.copy(camera.position).sub(origin);
  _toCam.addScaledVector(_dir, -_toCam.dot(_dir));
  if (_toCam.lengthSq() < 1e-8) {
    mesh.quaternion.copy(_qAlign);
    return;
  }
  _toCam.normalize();
  _z.set(0, 0, 1).applyQuaternion(_qAlign);
  _axis.crossVectors(_z, _toCam);
  const sign = Math.sign(_axis.dot(_dir)) || 1;
  const ang = Math.acos(THREE.MathUtils.clamp(_z.dot(_toCam), -1, 1)) * sign;
  _qRoll.setFromAxisAngle(UP, ang);
  mesh.quaternion.copy(_qAlign).multiply(_qRoll);
}

// Volumetric laser fan sheet: renders a continuous glowing smoke-veil cone
// sliced into 10-22 razor-sharp laser blades with atmospheric turbulence.
function createLaserFanMaterial(rays = 14) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color('#1cff8c') },
      uColorB: { value: new THREE.Color('#78d4ff') },
      uRays: { value: rays },
      uSnare: { value: 0 },
      uClimax: { value: 0 },
      uSeed: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uRays;
      uniform float uSnare;
      uniform float uClimax;
      uniform float uSeed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        return noise(p) * 0.62 + noise(p * 2.08 + vec2(3.1, 1.7)) * 0.38;
      }
      void main() {
        // Fan widens from nozzle (vUv.y = 0) to far edge (vUv.y = 1)
        float along = smoothstep(0.0, 0.035, vUv.y) * smoothstep(1.0, 0.52, vUv.y);
        float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        // Subtle drifting stadium haze illuminated inside the laser cone (richer in Climax)
        float haze = fbm(vec2(vUv.x * 4.2 + uSeed, vUv.y * 3.4 - uTime * 0.48));
        float veil = (0.04 + 0.14 * haze + uClimax * 0.08 * haze) * along * edge;
        // Thin in Moody mode, bolder & thicker in Climax mode
        float shift = sin(uTime * 0.9 + uSeed) * 0.35;
        float phase = (vUv.x * uRays + shift) * 3.14159265;
        float sharpness = mix(110.0, 38.0, uClimax) + uSnare * 24.0;
        float blade = pow(abs(cos(phase)), sharpness);
        float border = exp(-pow(vUv.x * mix(48.0, 26.0, uClimax), 2.0)) + exp(-pow((1.0 - vUv.x) * mix(48.0, 26.0, uClimax), 2.0));
        float rays = (blade * (0.7 + 0.45 * haze) + border * 0.58) * along;
        float a = (veil + rays * (0.72 + uClimax * 0.28 + uSnare * 0.32)) * uOpacity;
        if (a < 0.008) discard;
        vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.15, 0.85, vUv.x));
        vec3 col = mix(baseCol, vec3(1.0), clamp((blade + border) * (0.14 + uClimax * 0.12), 0.0, 0.32));
        gl_FragColor = vec4(col * a * (0.82 + uClimax * 0.28), a);
      }
    `,
  });
}

function buildFanGeometry(nearW, farW, length) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
  const pos = geo.attributes.position;
  // PlaneGeometry vertices: top (y=+0.5) -> far end (y=length), bottom (y=-0.5) -> apex (y=0)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.5 or +0.5
    const y = pos.getY(i); // -0.5 or +0.5
    const isFar = y > 0;
    pos.setXYZ(i, x * (isFar ? farW : nearW), isFar ? length : 0, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

// 3D Detached Rising-Fireball ("Jellyfish") Flame Shaders:
// Valve opens (uProgress 0..0.22): pressurized jet shoots up from the nozzle.
// Valve shuts (uProgress 0.22..1.0): bottom detaches & vanishes first while the
// upper fireball mushrooms into a buoyant glowing jellyfish cap that lingers & fades slowly.
function flameShaders() {
  const noise = `
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.56 * noise(p);
      p = p * 2.02 + vec2(1.7, 9.2);
      v += 0.29 * noise(p);
      p = p * 2.03 + vec2(8.3, 2.8);
      v += 0.15 * noise(p);
      return v;
    }
  `;
  const vert = `
    varying vec2 vUv;
    varying float vSeed;
    varying float vRelH;
    varying vec3 vNormW;
    varying vec3 vViewW;
    uniform float uTime;
    uniform float uProgress;
    uniform float uStrength;
    uniform float uSeed;
    void main() {
      vUv = uv;
      vSeed = uSeed;
      // Bottom detaches after valve closes (uProgress > 0.22); top rises & lingers
      float botH = smoothstep(0.18, 0.96, uProgress) * 0.72;
      float topH = clamp(pow(smoothstep(0.0, 0.52, uProgress), 0.58) * 0.82 + uProgress * 0.22, 0.08, 1.0);
      float span = max(0.12, topH - botH);
      // Map cylinder uv.y [0..1] directly onto the active detached packet [botH..topH]
      float worldY = botH + uv.y * span;
      vRelH = uv.y;

      vec3 p = position;
      p.y = worldY;
      // Narrow pressurized jet when valve is open; mushrooms into a jellyfish umbrella cap as it rises!
      float detach = smoothstep(0.16, 0.78, uProgress);
      // Jellyfish bell profile: wide rounded dome around relH = 0.62..0.85, slim trailing stem below
      float bell = sin(clamp((uv.y - 0.15) / 0.85, 0.0, 1.0) * 3.14159);
      float stem = mix(0.45, 1.0, smoothstep(0.0, 0.45, uv.y));
      float jellyRadius = mix(0.65 + 0.45 * uv.y, stem * (0.72 + bell * 1.45), detach);
      float turb = 1.0 + 0.22 * sin(uv.y * 9.0 - uTime * (10.0 + uSeed * 3.0) + uv.x * 6.2831);
      p.xz *= jellyRadius * turb;
      float wob = sin(worldY * 7.0 - uTime * (7.5 + uSeed * 2.5)) * 0.14 * worldY;
      p.x += wob;
      p.z += cos(worldY * 6.0 - uTime * (6.8 + uSeed * 2.0)) * 0.11 * worldY;

      vec4 worldPos = modelMatrix * vec4(p, 1.0);
      vNormW = normalize(mat3(modelMatrix) * normal);
      vViewW = normalize(cameraPosition - worldPos.xyz);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;
  const body = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uProgress: { value: 0 }, uStrength: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: vert,
    fragmentShader: `
      varying vec2 vUv;
      varying float vSeed;
      varying float vRelH;
      varying vec3 vNormW;
      varying vec3 vViewW;
      uniform float uTime;
      uniform float uProgress;
      uniform float uStrength;
      ${noise}
      void main() {
        float h = vRelH;
        float ndv = abs(dot(normalize(vNormW), normalize(vViewW)));
        float fresnel = pow(ndv, 1.25);
        vec2 flow = vec2(vUv.x * 3.2 + vSeed * 5.0, h * 3.2 - uTime * (2.4 + vSeed));
        float warp = noise(flow * 1.4);
        float n = fbm(flow + vec2(warp * 0.85, -warp * 0.55));
        float n2 = noise(flow * 2.2 + vec2(4.2, vSeed * 3.0));

        // Bottom fades out & shreds first as uProgress increases; top cap lingers longest!
        float bottomCut = smoothstep(0.0, 0.22 + uProgress * 0.35, h);
        float topCap = smoothstep(1.0, 0.72, h);
        float lifeFade = smoothstep(1.0, 0.62, uProgress);
        float density = fresnel * bottomCut * topCap * mix(0.9, smoothstep(0.22, 0.72, n), 0.35 + uProgress * 0.5);

        // Temperature cools from blinding white-gold jet -> rich orange jellyfish cap -> crimson ember/smoke
        float cool = uProgress * 0.68;
        float temp = clamp(fresnel * (1.12 - cool) + (n2 - 0.42) * 0.55 + h * 0.15, 0.0, 1.0);
        vec3 crimson = vec3(0.45, 0.04, 0.005);
        vec3 orange = vec3(1.0, 0.32, 0.02);
        vec3 gold = vec3(1.0, 0.78, 0.22);
        vec3 whiteHot = vec3(1.0, 0.98, 0.88);
        vec3 soot = vec3(0.055, 0.045, 0.04);
        vec3 col = mix(crimson, orange, smoothstep(0.12, 0.45, temp));
        col = mix(col, gold, smoothstep(0.42, 0.74, temp));
        col = mix(col, whiteHot, smoothstep(0.72, 0.95, temp));
        float smoke = smoothstep(0.45, 0.98, uProgress) * smoothstep(0.4, 0.95, h) * fresnel * (0.4 + 0.6 * n);
        col = mix(col, soot, smoke * 0.82);

        float alpha = density * lifeFade * (0.65 + 0.35 * uStrength);
        alpha = max(alpha, smoke * 0.38 * lifeFade * uStrength);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
  const core = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uTime: { value: 0 }, uProgress: { value: 0 }, uStrength: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: vert,
    fragmentShader: `
      varying vec2 vUv;
      varying float vSeed;
      varying float vRelH;
      varying vec3 vNormW;
      varying vec3 vViewW;
      uniform float uTime;
      uniform float uProgress;
      uniform float uStrength;
      ${noise}
      void main() {
        float h = vRelH;
        float ndv = abs(dot(normalize(vNormW), normalize(vViewW)));
        float fresnel = pow(ndv, 1.65);
        vec2 nuv = vec2(vUv.x * 2.5 + vSeed * 2.0, h * 3.8 - uTime * 3.4);
        float n = fbm(nuv);
        float bottomCut = smoothstep(0.0, 0.25 + uProgress * 0.4, h);
        float topCap = smoothstep(1.0, 0.65, h);
        // Incandescent core peaks early and lingers inside the rising cap
        float life = smoothstep(0.88, 0.25, uProgress);
        float a = fresnel * bottomCut * topCap * (0.5 + 0.5 * n) * life * uStrength;
        if (a < 0.02) discard;
        vec3 col = mix(vec3(1.0, 0.52, 0.08), vec3(1.0, 0.98, 0.9), smoothstep(0.55, 0.0, uProgress) * fresnel);
        gl_FragColor = vec4(col * a * 2.1, a);
      }
    `,
  });
  return { body, core };
}

function hazeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.25 },
      uColor: { value: new THREE.Color('#1d4436') },
      uFireColor: { value: new THREE.Color('#ff7a2e') },
      uFireGlow: { value: 0 },
      uSeed: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform vec3 uFireColor;
      uniform float uFireGlow;
      uniform float uSeed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        return noise(p) * 0.6 + noise(p * 2.05 + vec2(3.7, 1.9)) * 0.4;
      }
      void main() {
        vec2 p = vUv * vec2(3.2, 2.0) + vec2(uTime * 0.075 + uSeed, -uTime * 0.038);
        float cloud = fbm(p);
        float wisp = noise(p * 2.4 - vec2(uTime * 0.11, uTime * 0.04));
        float edgeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float edgeY = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
        float centerFire = exp(-pow((vUv.x - 0.5) * 2.8, 2.0)) * smoothstep(0.95, 0.08, vUv.y);
        float density = smoothstep(0.22, 0.82, cloud * 0.7 + wisp * 0.35) * edgeX * edgeY;
        vec3 col = mix(uColor, uFireColor, clamp(centerFire * uFireGlow * 1.4, 0.0, 0.92));
        float a = density * (uOpacity + centerFire * uFireGlow * 0.24);
        if (a < 0.005) discard;
        gl_FragColor = vec4(col * a * 1.5, a);
      }
    `,
  });
}

function canopyMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.4 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color('#28ff9a') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sag = sin(uv.x * 3.14159) * sin(uv.y * 3.14159) * 3.5;
        p.z -= sag;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uPulse;
      uniform vec3 uColor;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 uv = vUv * vec2(24.0, 14.0);
        float d1 = abs(fract(uv.x + uv.y) - 0.5);
        float d2 = abs(fract(uv.x - uv.y + 0.5) - 0.5);
        float line = smoothstep(0.042, 0.0, min(d1, d2));
        // Rippling liquid-laser ceiling clouds (matches concert video frame_05)
        vec2 wuv = vUv * vec2(6.5, 4.5);
        float wave = noise(wuv + vec2(uTime * 0.14, -uTime * 0.22));
        float wave2 = noise(wuv * 2.1 - vec2(uTime * 0.25, uTime * 0.12));
        float aurora = smoothstep(0.38, 0.82, wave * 0.6 + wave2 * 0.4) * 0.42;
        float scan = 0.72 + 0.28 * sin(vUv.y * 18.0 - uTime * 0.9 + uPulse * 2.2);
        float fade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        fade *= smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
        float stageSide = mix(1.0, 0.45, vUv.y);
        float a = (line * scan + aurora) * fade * stageSide * uIntensity;
        gl_FragColor = vec4(uColor * a * 1.55, a);
      }
    `,
  });
}

export function createFx(scene) {
  const { body: bodyMat, core: coreMat } = flameShaders();
  // Unit-height 3D cylinder (vertex shader maps uv.y onto the detached rising packet [botH..topH])
  const plumeGeo = new THREE.CylinderGeometry(0.48, 0.24, 1, 12, 12, true);
  plumeGeo.translate(0, 0.5, 0);
  const coreGeo = new THREE.CylinderGeometry(0.24, 0.12, 1, 10, 10, true);
  coreGeo.translate(0, 0.5, 0);

  // Each nozzle has a 2-slot burst pool so rapid beats spawn stacked rising fire-jellyfish!
  const makePacket = (x, z, hero) => {
    const group = new THREE.Group();
    group.name = 'flame-packet';
    group.position.set(x, STAGE.y + 0.05, z);
    group.visible = false;
    const pkt = {
      group,
      active: false,
      age: 0,
      dur: hero ? 0.95 : 0.72,
      strength: 0,
      seed: Math.random() * 10,
      progress: 0,
    };
    const bindUniforms = (mat) => () => {
      mat.uniforms.uProgress.value = pkt.progress;
      mat.uniforms.uStrength.value = pkt.strength;
      mat.uniforms.uSeed.value = pkt.seed;
    };
    const outer = new THREE.Mesh(plumeGeo, bodyMat);
    outer.frustumCulled = false;
    outer.onBeforeRender = bindUniforms(bodyMat);
    const inner = new THREE.Mesh(coreGeo, coreMat);
    inner.frustumCulled = false;
    inner.onBeforeRender = bindUniforms(coreMat);
    group.add(outer, inner);
    group.frustumCulled = false;
    scene.add(group);
    return pkt;
  };

  const columns = FLAMES.map((f) => {
    const hero = !!f.hero;
    return {
      hero,
      zone: f.group || (hero ? 'hub' : 'runway'),
      angleIndex: f.angleIndex ?? -1,
      x: f.x,
      z: f.z,
      seed: Math.random() * 8,
      height: hero ? 14 : 9,
      topY: STAGE.y + 4,
      shot: 0,
      cd: 0,
      nextSlot: 0,
      packets: [makePacket(f.x, f.z, hero), makePacket(f.x, f.z, hero)],
    };
  });

  const puffMap = softCircleTexture();
  // Blooming pyro fireball crowns on the 8 hero corner jets (matches video frame_02)
  const fireballs = [];
  for (const col of columns) {
    if (!col.hero) continue;
    const mat = new THREE.SpriteMaterial({
      map: puffMap,
      color: 0xff8c36,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.frustumCulled = false;
    scene.add(sp);
    fireballs.push({ sprite: sp, col });
  }

  // Layered volumetric stage fog & low-lying rolling mist (catches lasers, strobes & pyro glow)
  const hazeDefs = [
    { x: 0, y: 15, z: -18, w: 98, h: 34, seed: 1.1, gain: 0.44 },
    { x: 0, y: 11, z: 6, w: 92, h: 26, seed: 3.4, gain: 0.36 },
    { x: 0, y: 6.5, z: 24, w: 82, h: 16, seed: 6.2, gain: 0.32 },
    { x: 0, y: 3.4, z: 12, w: 74, h: 9.5, seed: 8.7, gain: 0.34, rotX: -0.35 },
  ];
  const hazeSheets = hazeDefs.map((d) => {
    const mat = hazeMaterial();
    mat.uniforms.uSeed.value = d.seed;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), mat);
    mesh.position.set(d.x, d.y, d.z);
    if (d.rotX) mesh.rotation.x = d.rotX;
    if (d.rotY) mesh.rotation.y = d.rotY;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, mat, gain: d.gain };
  });

  const puffs = [];
  for (const col of columns) {
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({
        map: puffMap,
        color: 0x8d7568,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.frustumCulled = false;
      sprite.userData.life = Math.random();
      sprite.userData.speed = 0.16 + Math.random() * 0.2;
      sprite.userData.col = col;
      sprite.userData.spin = Math.random() * Math.PI * 2;
      scene.add(sprite);
      puffs.push(sprite);
    }
  }

  const emberPer = 16;
  const emberCount = columns.length * emberPer;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = [];
  for (let c = 0; c < columns.length; c++) {
    for (let i = 0; i < emberPer; i++) {
      emberSeeds.push({
        col: columns[c],
        h: Math.random(),
        ang: Math.random() * Math.PI * 2,
        rad: 0.15 + Math.random() * 0.85,
        speed: 0.25 + Math.random() * 0.55,
      });
    }
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
    size: 0.16,
    map: softCircleTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffb15a,
    opacity: 0.0,
  }));
  embers.frustumCulled = false;
  scene.add(embers);

  const canopyMat = canopyMaterial();
  const canopy = new THREE.Mesh(new THREE.PlaneGeometry(168, 128, 1, 1), canopyMat);
  canopy.rotation.x = -Math.PI / 2;
  canopy.position.set(0, 50.5, 6);
  canopy.frustumCulled = false;
  scene.add(canopy);

  const houseMat = new THREE.MeshStandardMaterial({ color: 0x12141a, metalness: 0.78, roughness: 0.36 });
  const lensMats = new Map();
  const lensMaterial = (hex) => {
    let mat = lensMats.get(hex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
      lensMats.set(hex, mat);
    }
    return mat;
  };
  const addHousing = (origin, look, hex) => {
    const rig = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.78), houseMat);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), lensMaterial(hex));
    // Circle faces local +z. lookAt points that axis at the beam target.
    lens.position.z = 0.4;
    rig.add(body, lens);
    rig.position.copy(origin);
    rig.lookAt(look);
    scene.add(rig);
  };

  const beams = [];
  const addBeam = (origin, aim, near, far, width, level, awake = 0, channel = 'primary', sharp = 32, minTempo = 0.25) => {
    const baseWidth = width * 0.58;
    const card = createLaserCard(scene, near, far, baseWidth, 0.88, 0.22, sharp);
    beams.push({ card, origin, aim, awake, level, channel, minTempo, baseWidth, baseSharp: sharp });
  };

  for (let i = 0; i < 9; i++) {
    const x = -40 + i * 10;
    const origin = new THREE.Vector3(x, 50.5, -22);
    // Center beams appear earlier, outer beams unlock as song tempo accelerates
    const minT = 0.22 + (Math.abs(i - 4) / 4) * 0.52;
    addBeam(origin, (out, time) => {
      out.set(x * 1.18 + Math.sin(time * 0.16 + i) * 2.2, 41.2, 44);
    }, '#ffffff', '#d8fff8', 0.22, 0.42, 0, 'primary', 34, minT);
    addHousing(origin, new THREE.Vector3(x * 1.18, 41.2, 44), '#9efcf2');
  }
  for (let i = 0; i < 7; i++) {
    const x = -30 + i * 10;
    const origin = new THREE.Vector3(x, 47.2, 8);
    const minT = 0.35 + (Math.abs(i - 3) / 3) * 0.45;
    addBeam(origin, (out, time) => {
      out.set(-x * 0.5, 38.5 + (i % 3) * 0.6, 52 + Math.sin(time * 0.11 + i) * 2);
    }, '#ffffff', '#e8fffb', 0.18, 0.32, 0, 'alt', 36, minT);
    addHousing(origin, new THREE.Vector3(-x * 0.5, 39, 52), '#d8fff8');
  }
  for (let i = 0; i < 5; i++) {
    const x = -24 + i * 12;
    const origin = new THREE.Vector3(x, 49, -14);
    const minT = 0.18 + (Math.abs(i - 2) / 2) * 0.42;
    addBeam(origin, (out, time) => {
      out.set(x * 0.3 + Math.sin(time * 0.22 + i * 1.3) * 5, 1.6, 6 + i * 5);
    }, '#ffffff', '#d4fff6', 0.3, 0.52, 0, 'primary', 32, minT);
    addHousing(origin, new THREE.Vector3(x * 0.3, 1.6, 10), '#7dffe8');
  }

  // Twin high flank laser fan arrays (unlock at moderate tempo, full density on fast drops)
  for (const side of [-1, 1]) {
    const fanOrigin = new THREE.Vector3(side * 30, 35, -18);
    addHousing(fanOrigin, new THREE.Vector3(side * 12, 4, 24), '#a8fff0');
    for (let j = 0; j < 6; j++) {
      const f = (j / 5) - 0.5;
      const minT = 0.3 + (j / 5) * 0.48;
      addBeam(fanOrigin, (out, time) => {
        const sway = Math.sin(time * 0.55 + side) * 6;
        out.set(side * (8 + f * 34) + sway, 1.5, 22 + f * 38);
      }, '#ffffff', '#d8fff8', 0.2, 0.52, 0, j % 2 === 0 ? 'fanPrimary' : 'fanAlt', 42, minT);
    }
  }

  // Stage / ruin upward searchlight & laser fans (unlock progressively at higher tempo)
  const upOrigins = [-26, -15, -6, 6, 15, 26];
  for (let u = 0; u < upOrigins.length; u++) {
    const ox = upOrigins[u];
    const origin = new THREE.Vector3(ox, 2.4, -20);
    for (let k = -1; k <= 1; k++) {
      const minT = 0.42 + (Math.abs(ox) / 26) * 0.35 + Math.abs(k) * 0.08;
      addBeam(origin, (out, time) => {
        const sweep = Math.sin(time * 0.42 + u * 0.9 + k * 0.6) * 10;
        out.set(ox * 1.55 + k * 14 + sweep, 54, 18 + Math.abs(k) * 16);
      }, '#ffffff', '#e6f6ff', 0.24, 0.48, 0, (u + k) % 2 === 0 ? 'fanAlt' : 'fanPrimary', 38, minT);
    }
  }

  // Volumetric laser fan sheets (continuous smoke-veil + razor-thin colored blades, gated by song tempo)
  const fans = [];
  const addLaserFan = (origin, baseEuler, farW, length, rays, seed, kind, minTempo) => {
    const mat = createLaserFanMaterial(rays);
    mat.uniforms.uSeed.value = seed;
    const geo = buildFanGeometry(0.14, farW, length);
    const group = new THREE.Group();
    group.position.copy(origin);
    group.rotation.set(baseEuler[0], baseEuler[1], baseEuler[2]);
    const m1 = new THREE.Mesh(geo, mat);
    m1.frustumCulled = false;
    group.add(m1);
    scene.add(group);
    fans.push({ group, mat, baseEuler, seed, kind, minTempo });
  };
  // Twin high flank downward laser fan cones (appear at medium rhythm)
  addLaserFan(new THREE.Vector3(-31, 35, -18), [2.35, -0.35, -0.38], 52, 62, 12, 1.3, 'flank', 0.22);
  addLaserFan(new THREE.Vector3(31, 35, -18), [2.35, 0.35, 0.38], 52, 62, 12, 3.7, 'flank', 0.22);
  // Four rear-stage upward crossed laser fans (unlock only when song tempo & energy pick up!)
  addLaserFan(new THREE.Vector3(-9, 2.8, -22), [0.28, -0.1, 0.14], 54, 68, 16, 6.8, 'up', 0.46);
  addLaserFan(new THREE.Vector3(9, 2.8, -22), [0.28, 0.1, -0.14], 54, 68, 16, 8.2, 'up', 0.46);
  addLaserFan(new THREE.Vector3(-24, 2.8, -21), [0.32, 0.15, -0.22], 58, 68, 18, 5.1, 'up', 0.68);
  addLaserFan(new THREE.Vector3(24, 2.8, -21), [0.32, -0.15, 0.22], 58, 68, 18, 9.6, 'up', 0.68);

  const rakeL = new THREE.Vector3(-16, 46, -30);
  const rakeR = new THREE.Vector3(16, 46, -30);
  addBeam(rakeL, (out, time) => {
    out.set(Math.sin(time * 0.2) * 1.6, 13, ANDROID.z);
  }, '#fff0d8', '#ffc478', 0.34, 0.42, 0.32, 'fixed', 26, 0.0);
  addBeam(rakeR, (out, time) => {
    out.set(Math.sin(time * 0.17 + 1) * 1.2, 15, ANDROID.z);
  }, '#fff0d8', '#ffc478', 0.34, 0.42, 0.32, 'fixed', 26, 0.0);
  addHousing(rakeL, new THREE.Vector3(0, 14, ANDROID.z), '#ffe1b8');
  addHousing(rakeR, new THREE.Vector3(0, 16, ANDROID.z), '#ffe1b8');

  // Full-arena perimeter ground lasers: lined along the standing-floor edge, shooting skyward
  const groundLasers = [];
  const perimCount = 24;
  for (let i = 0; i < perimCount; i++) {
    const a = (i / perimCount) * Math.PI * 2;
    const gx = Math.cos(a) * (FIELD.rx * 0.94);
    const gz = FIELD.cz + Math.sin(a) * (FIELD.rz * 0.90);
    // Keep behind-screen wall and tunnel entrance mouth clear
    if (gz < -25.5) continue;
    if (Math.abs(gx) < 9.5 && gz > 56) continue;
    const origin = new THREE.Vector3(gx, 0.25, gz);
    const baseAim = new THREE.Vector3(gx * 0.56, 56, FIELD.cz + (gz - FIELD.cz) * 0.58);
    const card = createLaserCard(scene, '#ffffff', '#e8f6ff', 0.30, 1.05, 0.24, 28);
    addHousing(origin, baseAim, '#ffffff');
    groundLasers.push({ card, origin, gx, gz, idx: groundLasers.length, phase: a });
  }

  // 8 wide flashing front-stage sky-lights (4 left + 4 right, shooting wide beams into the sky)
  const skyLightCoords = [
    // Left 4 (front stage & runway left flank)
    { x: -17.5, z: 16, side: -1, slot: 0 },
    { x: -11.5, z: 22, side: -1, slot: 1 },
    { x: -6.8, z: 30, side: -1, slot: 2 },
    { x: -5.5, z: 39, side: -1, slot: 3 },
    // Right 4 (front stage & runway right flank)
    { x: 5.5, z: 39, side: 1, slot: 3 },
    { x: 6.8, z: 30, side: 1, slot: 2 },
    { x: 11.5, z: 22, side: 1, slot: 1 },
    { x: 17.5, z: 16, side: 1, slot: 0 },
  ];
  const skyLights = skyLightCoords.map((p, i) => {
    const origin = new THREE.Vector3(p.x, STAGE.y + 0.12, p.z);
    const card = createLaserCard(scene, '#fff8ee', '#d8e8ff', 2.45, 0.72, 0.34, 3.8);
    const aimUp = new THREE.Vector3(p.x * 1.35, 62, p.z + 4);
    addHousing(origin, aimUp, '#fff3dc');
    return { card, origin, ...p, idx: i };
  });

  const target = new THREE.Vector3();
  const travel = new THREE.Vector3();
  const start = new THREE.Vector3();
  const curLaser = new THREE.Color('#48ffbe');
  const curLaserAlt = new THREE.Color('#8ef8ee');
  const curHaze = new THREE.Color('#1a2e2c');
  const tmpCol = new THREE.Color();
  const whiteCol = new THREE.Color(0xffffff);
  const crispWhite = new THREE.Color('#f0f6ff');
  const skyTint = new THREE.Color('#fff5e4');
  const rainbowA = new THREE.Color();
  const rainbowB = new THREE.Color();
  let tail = 0;

  function update(dt, time, cue, camera) {
    const kCol = 1 - Math.exp(-3.0 * dt);
    if (cue.laserColor) curLaser.lerp(tmpCol.set(cue.laserColor), kCol);
    if (cue.laserAlt) curLaserAlt.lerp(tmpCol.set(cue.laserAlt), kCol);
    if (cue.hazeColor) curHaze.lerp(tmpCol.set(cue.hazeColor), kCol);

    const fallbackBurst = flameBurst(time);
    const drive = cue.pyroDrive !== undefined ? cue.pyroDrive : (cue.fire || 0) * fallbackBurst;
    const pyroMode = cue.pyroMode || 'hub';
    const laserMode = cue.laserMode || 'rainbow';
    const skyLightMode = cue.skyLightMode || 'strobe';
    const beatNum = cue.pyroBeat ?? cue.beatCount ?? Math.floor(time * 1.9);

    bodyMat.uniforms.uTime.value = time;
    coreMat.uniforms.uTime.value = time;

    let peakShot = 0;
    for (const col of columns) {
      let mask = 0;
      if (pyroMode === 'off') {
        mask = 0;
      } else if (pyroMode === 'all') {
        mask = 1;
      } else if (pyroMode === 'hub' || pyroMode === 'ring') {
        mask = col.zone === 'hub' ? 1 : 0;
      } else if (pyroMode === 'wings') {
        mask = col.zone === 'wing' ? 1 : (col.zone === 'hub' && Math.abs(col.x) > 4 ? 0.45 : 0);
      } else if (pyroMode === 'alternate') {
        const leftTurn = (beatNum & 1) === 0;
        mask = (leftTurn ? col.x < 0 : col.x >= 0) ? 1 : 0;
      } else if (pyroMode === 'chase') {
        const zNorm = THREE.MathUtils.clamp((col.z + 16) / 58, 0, 1);
        const wave = ((time * 1.65) % 1.35) - 0.15;
        const d = zNorm - wave;
        mask = Math.exp(-d * d * 24);
      } else if (pyroMode === 'spiral') {
        if (col.zone === 'hub' && col.angleIndex >= 0) {
          const head = (time * 5.2) % 8;
          let diff = Math.abs(col.angleIndex - head);
          if (diff > 4) diff = 8 - diff;
          mask = Math.max(0, 1 - diff / 1.85);
        }
      }

      col.cd = Math.max(0, col.cd - dt);
      const triggerVal = drive * mask;
      // Fire a new detached rising flame packet ("jellyfish") whenever a beat/pulse hits this nozzle!
      if (triggerVal > 0.32 && col.cd <= 0) {
        const pkt = col.packets[col.nextSlot];
        col.nextSlot = (col.nextSlot + 1) % col.packets.length;
        pkt.active = true;
        pkt.age = 0;
        pkt.dur = (col.hero ? 1.05 : 0.78) * (0.88 + Math.random() * 0.24);
        pkt.strength = Math.min(1, 0.55 + triggerVal * 0.55);
        pkt.seed = Math.random() * 10;
        pkt.progress = 0;
        // Rapid consecutive shots spawn stacked rising jellyfish (~0.32s min valve cycle)
        col.cd = col.hero ? 0.34 : 0.28;
      }

      // Advance all active rising packets for this nozzle
      // Statue is 22m tall on a 0.4m dais: knees ≈ 6.5m above deck, hips ≈ 11.8m above deck.
      // Hub jets stay cleanly below her hips (<= 8.6m); arm jets stay strictly below her knees (<= 4.8m).
      let colEnergy = 0;
      let highestTop = 1.5;
      const maxH = col.hero ? 8.6 : 4.8;
      const maxW = col.hero ? 1.15 : 0.72;
      for (const pkt of col.packets) {
        if (!pkt.active) continue;
        pkt.age += dt;
        const p = pkt.age / pkt.dur;
        if (p >= 1) {
          pkt.active = false;
          pkt.group.visible = false;
          continue;
        }
        pkt.progress = p;
        pkt.group.visible = true;
        const hScale = maxH * (0.76 + pkt.strength * 0.24);
        const wScale = maxW * (0.76 + pkt.strength * 0.24);
        pkt.group.scale.set(wScale, hScale, wScale);
        const alive = Math.sin(Math.min(1, p * 1.15) * Math.PI) * pkt.strength;
        if (alive > colEnergy) colEnergy = alive;
        const topNow = (Math.pow(Math.min(1, p / 0.52), 0.58) * 0.82 + p * 0.22) * hScale;
        if (topNow > highestTop) highestTop = topNow;
      }
      col.shot = colEnergy;
      col.height = highestTop;
      if (colEnergy > peakShot) peakShot = colEnergy;
    }

    tail = Math.max(peakShot, tail - dt * 1.2);
    const heroShot = peakShot;

    // Blooming orange-gold fireball halos crowning the hero pyro jets
    for (const fb of fireballs) {
      const col = fb.col;
      const s = col.shot || 0;
      fb.sprite.visible = s > 0.04;
      if (!fb.sprite.visible) continue;
      const sc = 3.2 + s * 4.4 + Math.sin(time * 18 + col.seed) * 0.4;
      fb.sprite.position.set(col.x, STAGE.y + col.height * 0.72, col.z);
      fb.sprite.scale.set(sc, sc * 0.92, 1);
      fb.sprite.material.opacity = s * 0.46;
    }

    // Sweeping volumetric concert haze & low-lying stage fog
    const climax = cue.climax || 0;
    const hazeBase = Math.min(1.15, (cue.haze ?? 0.42) + climax * 0.32);
    const strobeBoost = (cue.flash || 0) * 0.35;
    for (const h of hazeSheets) {
      h.mat.uniforms.uTime.value = time;
      h.mat.uniforms.uColor.value.copy(curHaze);
      h.mat.uniforms.uOpacity.value = hazeBase * h.gain * (0.95 + (cue.pulse || 0) * 0.28 + strobeBoost);
      h.mat.uniforms.uFireGlow.value = heroShot * 1.1 + tail * 0.4;
      h.mesh.visible = hazeBase > 0.03 || peakShot > 0.04;
    }

    for (const sprite of puffs) {
      const data = sprite.userData;
      data.life = (data.life + dt * data.speed * (0.4 + Math.max(cue.fire || 0, peakShot))) % 1;
      const spread = 0.12 + data.life * (data.col.hero ? 1.05 : 0.65);
      sprite.position.set(
        data.col.x + Math.sin(time * 0.55 + data.spin) * spread,
        STAGE.y + data.col.height * (0.45 + data.life * 0.48) + data.life * 0.8,
        data.col.z + Math.cos(time * 0.4 + data.spin) * spread * 0.75,
      );
      const sc = (data.col.hero ? 2.0 : 1.3) + data.life * 2.2;
      sprite.scale.set(sc, sc * 0.78, 1);
      sprite.material.opacity = tail * (1 - data.life) * (data.col.hero ? 0.36 : 0.24);
      sprite.visible = tail > 0.05;
    }

    embers.material.opacity = peakShot * 0.95;
    embers.visible = peakShot > 0.04;
    for (let i = 0; i < emberCount; i++) {
      const s = emberSeeds[i];
      s.h = (s.h + dt * s.speed * (0.35 + peakShot)) % 1;
      const rad = s.rad * (s.col.hero ? 1.25 : 0.78) * (1.05 - s.h * 0.45);
      emberPos[i * 3] = s.col.x + Math.cos(s.ang + time * 0.8) * rad;
      emberPos[i * 3 + 1] = STAGE.y + 0.4 + Math.pow(s.h, 0.85) * s.col.height;
      emberPos[i * 3 + 2] = s.col.z + Math.sin(s.ang + time * 0.6) * rad * 0.7;
    }
    emberGeo.attributes.position.needsUpdate = true;

    const snare = cue.snare || 0;
    const tempo = cue.tempo ?? 0.5;
    const lasersOn = laserMode !== 'off';
    const isRainbow = laserMode === 'rainbow';
    const isWhiteLaser = laserMode === 'white';
    const fanAmt = lasersOn ? (cue.fan ?? cue.canopy) : 0;
    for (let i = 0; i < fans.length; i++) {
      const f = fans[i];
      if (!lasersOn) {
        f.group.visible = false;
        continue;
      }
      // Tempo gate: fans fade in smoothly only once song rhythm crosses each fan's minTempo
      const gate = THREE.MathUtils.smoothstep(tempo, f.minTempo - 0.08, f.minTempo + 0.16);
      const op = fanAmt * gate * (f.kind === 'flank' ? 0.52 : 0.4) * (0.85 + climax * 0.32 + (cue.pulse || 0) * 0.22 + snare * 0.28 + strobeBoost);
      f.group.visible = op > 0.025;
      if (!f.group.visible) continue;
      f.mat.uniforms.uTime.value = time;
      f.mat.uniforms.uOpacity.value = Math.min(0.88, op);
      if (isRainbow) {
        rainbowA.setHSL((i * 0.17 + time * 0.045) % 1, 0.96, 0.56);
        rainbowB.setHSL((i * 0.17 + 0.2 + time * 0.045) % 1, 0.96, 0.58);
        f.mat.uniforms.uColorA.value.copy(rainbowA);
        f.mat.uniforms.uColorB.value.copy(rainbowB);
      } else if (isWhiteLaser) {
        f.mat.uniforms.uColorA.value.copy(crispWhite);
        f.mat.uniforms.uColorB.value.copy(whiteCol);
      } else {
        f.mat.uniforms.uColorA.value.copy(curLaser);
        f.mat.uniforms.uColorB.value.copy(curLaserAlt);
      }
      f.mat.uniforms.uSnare.value = snare;
      f.mat.uniforms.uClimax.value = climax;
      const snap = ((cue.snapIndex || 0) % 4 - 1.5) * 0.08;
      const sweep = Math.sin(time * (f.kind === 'flank' ? 0.45 : 0.35) + f.seed) * 0.16 + snap;
      f.group.rotation.x = f.baseEuler[0] + sweep * 0.65;
      f.group.rotation.z = f.baseEuler[2] + Math.cos(time * 0.38 + f.seed) * 0.14;
    }

    canopy.visible = lasersOn && (cue.canopy || 0) > 0.02;
    canopyMat.uniforms.uTime.value = time;
    canopyMat.uniforms.uIntensity.value = lasersOn ? cue.canopy * (0.28 + tempo * 0.35 + climax * 0.22 + cue.pulse * 0.22) : 0;
    canopyMat.uniforms.uPulse.value = cue.pulse;
    if (isRainbow) {
      rainbowA.setHSL((time * 0.035) % 1, 0.92, 0.56);
      canopyMat.uniforms.uColor.value.copy(rainbowA);
    } else if (isWhiteLaser) {
      canopyMat.uniforms.uColor.value.copy(crispWhite);
    } else {
      canopyMat.uniforms.uColor.value.copy(curLaser);
    }
    laserMat.uniforms.uTime.value = time;

    if (!camera) return;
    for (let i = 0; i < beams.length; i++) {
      const beam = beams[i];
      if (!lasersOn && beam.channel !== 'fixed') {
        beam.card.visible = false;
        continue;
      }
      const tempoGate = beam.channel === 'fixed'
        ? 1
        : THREE.MathUtils.smoothstep(tempo, beam.minTempo - 0.08, beam.minTempo + 0.16);
      const isFan = beam.channel === 'fanPrimary' || beam.channel === 'fanAlt';
      const driveAmt = isFan ? fanAmt : cue.canopy;
      const flick = 0.9 + 0.1 * Math.sin(time * 31 + i);
      const fromShow = driveAmt * tempoGate * beam.level * flick * (1 + climax * 0.3 + snare * 0.22 + strobeBoost);
      const fromEyes = (cue.awake || 0) * beam.awake;
      beam.card.userData.opacity = Math.max(fromShow, fromEyes);
      beam.card.visible = beam.card.userData.opacity > 0.03;
      if (!beam.card.visible) continue;
      // Bold, thicker searchlights in Climax mode; fine crisp beams in Moody mode
      beam.card.userData.width = beam.baseWidth * (1 + climax * 0.85);
      beam.card.userData.sharp = beam.baseSharp * (1 - climax * 0.35);
      beam.aim(target, time);
      travel.copy(target).sub(beam.origin);
      const dist = Math.max(4, travel.length());
      travel.multiplyScalar(1 / dist);
      start.copy(beam.origin).addScaledVector(travel, 0.45);
      if (beam.channel === 'fixed') {
        beam.card.userData.tint.copy(whiteCol);
      } else if (isRainbow) {
        beam.card.userData.tint.setHSL(((i / beams.length) * 1.45 + time * 0.05) % 1, 0.96, 0.56);
      } else if (isWhiteLaser) {
        beam.card.userData.tint.copy(crispWhite);
      } else if (beam.channel === 'primary' || beam.channel === 'fanPrimary') {
        beam.card.userData.tint.copy(curLaser);
      } else {
        beam.card.userData.tint.copy(curLaserAlt);
      }
      aimSheet(beam.card, start, travel, dist - 0.45, camera);
    }

    // Full-arena perimeter ground lasers shooting upward from the standing-floor edge
    const gTotal = groundLasers.length || 1;
    for (let i = 0; i < groundLasers.length; i++) {
      const gl = groundLasers[i];
      if (!lasersOn) {
        gl.card.visible = false;
        continue;
      }
      const flick = 0.88 + 0.12 * Math.sin(time * 27 + i * 1.9);
      const baseOp = (0.48 + climax * 0.26 + (cue.pulse || 0) * 0.22 + snare * 0.22 + strobeBoost * 0.4) * flick;
      gl.card.userData.opacity = Math.min(0.95, baseOp);
      gl.card.visible = gl.card.userData.opacity > 0.03;
      if (!gl.card.visible) continue;
      gl.card.userData.width = 0.28 + climax * 0.16;
      gl.card.userData.sharp = 28 - climax * 8;
      // Sweep skyward along the stadium dome
      const swayX = Math.sin(time * 0.46 + gl.phase * 2.0) * 10.5;
      const swayZ = Math.cos(time * 0.38 + gl.phase * 1.7) * 9.5;
      target.set(
        gl.gx * 0.52 + swayX,
        58,
        FIELD.cz + (gl.gz - FIELD.cz) * 0.56 + swayZ,
      );
      travel.copy(target).sub(gl.origin);
      const dist = Math.max(8, travel.length());
      travel.multiplyScalar(1 / dist);
      start.copy(gl.origin).addScaledVector(travel, 0.4);
      if (isRainbow) {
        gl.card.userData.tint.setHSL(((i / gTotal) + time * 0.045) % 1, 0.98, 0.56);
      } else {
        gl.card.userData.tint.copy(crispWhite);
      }
      aimSheet(gl.card, start, travel, dist - 0.4, camera);
    }

    // 8 wide flashing stage sky-lights (4 left + 4 right at stage front, wide beams into the sky)
    const skyActive = skyLightMode !== 'off';
    const skyStrobe = skyLightMode === 'strobe';
    for (let i = 0; i < skyLights.length; i++) {
      const sl = skyLights[i];
      if (!skyActive) {
        sl.card.visible = false;
        continue;
      }
      let env = 0.52 + (cue.pulse || 0) * 0.18 + climax * 0.16;
      if (skyStrobe) {
        // Crisp alternating/staggered concert blinder strobe across the 4 left & 4 right fixtures
        const freq = 6.5 + climax * 3.5;
        const phase = time * freq + sl.slot * 0.72 + (sl.side > 0 ? 1.57 : 0);
        const raw = Math.sin(phase);
        const sharpFlash = raw > 0.12 ? Math.pow((raw - 0.12) / 0.88, 0.45) : 0.0;
        const kickBoost = (cue.pulse || 0) > 0.72 && ((beatNum + sl.slot) % 2 === 0) ? 0.55 : 0;
        env = Math.min(1.0, sharpFlash * (0.72 + climax * 0.24) + kickBoost);
      }
      sl.card.userData.opacity = env * 0.62;
      sl.card.visible = sl.card.userData.opacity > 0.025;
      if (!sl.card.visible) continue;
      sl.card.userData.width = 2.45 + climax * 0.55;
      sl.card.userData.sharp = 3.8;
      // Wide skyward fan swaying outward into the night sky
      const sway = Math.sin(time * 0.34 + sl.slot * 0.85 + sl.side * 0.6) * 7.5;
      target.set(
        sl.x * 1.48 + sl.side * (6 + sl.slot * 1.8) + sway,
        64,
        sl.z + 5 + Math.cos(time * 0.28 + sl.slot) * 4.5,
      );
      travel.copy(target).sub(sl.origin);
      const dist = Math.max(10, travel.length());
      travel.multiplyScalar(1 / dist);
      start.copy(sl.origin).addScaledVector(travel, 0.4);
      sl.card.userData.tint.copy(skyTint);
      aimSheet(sl.card, start, travel, dist - 0.4, camera);
    }
  }

  return { update };
}
