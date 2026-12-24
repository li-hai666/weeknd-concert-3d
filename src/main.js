import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildEnvironment } from './textures.js';
import { createWorld } from './world.js';
import { createAndroid } from './android.js';
import { createCrowd } from './crowd.js';
import { createFx } from './fx.js';
import { createPlayer } from './player.js';
import { createShow } from './show.js';
import { createAudio } from './audio.js';
import { showVideo } from './showreel.js';
import { createUi } from './ui.js';
import { VIEWS } from './shots.js';
import { cameraPlanarBasis, selfTestFrameMath } from './frame.js';
import { AFTER_HOURS_START, AFTER_HOURS_DURATION, buildDirectorCue, getDirectorSegment } from './director.js';

const params = new URLSearchParams(location.search);
const autostart = params.get('autostart') === '1';
const recordMode = params.get('record') === '1';
const directorParam = params.get('director') === 'afterhours';
const cleanMode = params.get('clean') === '1';
if (cleanMode) document.body.classList.add('is-clean');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(recordMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.15));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020305);
scene.fog = new THREE.FogExp2(0x020305, 0.0044);
scene.environment = buildEnvironment(renderer);
scene.environmentIntensity = 0.24;

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 420);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5)),
  0.3,
  0.46,
  0.84,
);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const fogBase = new THREE.Color(0x020305);
const fogTarget = new THREE.Color();
const blendColA = new THREE.Color();
const blendColB = new THREE.Color();
const blendColH = new THREE.Color();

function mergeLiveCue(baseCue, beat, mood) {
  const live = { ...baseCue };
  const isManual = baseCue.id === 'manual';
  const isClimax = baseCue.id === 'climax';
  const pyroOff = baseCue.pyroMode === 'off';
  const laserOff = baseCue.laserMode === 'off';

  if (isManual) {
    // Manual desk: user directly drives flames (Q), pyro (G), lasers (E), sky lights (L), color (R), flash (T)
    live.pyroDrive = pyroOff ? 0 : (baseCue.manualFire || 0);
    live.pyroHero = live.pyroDrive;
    live.pyroEdge = live.pyroDrive;
    live.pyroBeat = beat && beat.active ? beat.beatCount : baseCue.beatCount;
    live.tempo = laserOff ? 0 : 0.85;
    if (laserOff) {
      live.fan = 0;
      live.canopy = 0;
    }
    if (beat && beat.active) {
      live.pulse = Math.max(baseCue.pulse * 0.25, beat.pulse);
      live.snare = beat.snare;
      live.high = beat.high;
      live.hop = Math.min(0.65, Math.max(baseCue.hop * 0.4, beat.bass * 0.55));
    }
    return live;
  }

  if (isClimax) {
    // Climax mode (高潮模式): thicker bold lasers, rhythmic strobe flashes, dense rolling fog, beat-synced pyro & jumping crowd
    const hasAudio = !!(beat && beat.active);
    live.climax = 1;
    live.pulse = hasAudio ? Math.max(baseCue.pulse * 0.2, beat.pulse) : baseCue.pulse;
    live.snare = hasAudio ? beat.snare : (baseCue.pulse > 0.7 ? 0.65 : 0);
    live.high = hasAudio ? beat.high : 0.5;
    live.snapIndex = hasAudio ? beat.snapIndex : baseCue.beatCount % 8;
    live.pyroBeat = hasAudio ? beat.beatCount : baseCue.beatCount;
    live.tempo = 1.0;
    live.fan = laserOff ? 0 : 1.0;
    live.canopy = laserOff ? 0 : 0.92;
    live.haze = 1.0;
    live.hop = 1.7 + live.pulse * 0.45;
    live.core = 0.95 + live.pulse * 0.4;
    // Rhythmic concert strobe flashes on snares & heavy kicks
    const strobe = (hasAudio && (beat.pyroHeavy > 0.72 || beat.snare > 0.78))
      ? 0.55
      : (!hasAudio && baseCue.pulse > 0.85 && baseCue.beatCount % 2 === 0 ? 0.45 : 0);
    live.flash = Math.max(baseCue.flash || 0, strobe);

    const beatFire = hasAudio
      ? Math.max(beat.pyroKick * 1.15, beat.pyroHeavy, beat.pulse * 0.95)
      : Math.max(baseCue.pulse * 1.1, 0.35);
    live.pyroDrive = pyroOff ? 0 : Math.min(1, Math.max(beatFire, baseCue.manualFire || 0));
    live.pyroHero = live.pyroDrive;
    live.pyroEdge = live.pyroDrive;
  } else if (beat && beat.active) {
    // Normal Auto mode: dark moody fog-lights, beat-synced pyro (within chosen pyroMode) & lasers (within chosen laserMode)
    live.pulse = Math.max(baseCue.pulse * 0.15, beat.pulse);
    live.snare = beat.snare;
    live.high = beat.high;
    live.snapIndex = beat.snapIndex;
    live.tempo = beat.tempo;
    live.hop = Math.min(0.45, 0.08 + beat.tempo * 0.25 + beat.bass * 0.15);
    live.pyroBeat = beat.beatCount;

    const drive = pyroOff ? 0 : Math.min(0.85, Math.max(beat.pyroKick * 0.72, beat.pyroHeavy * 0.9, baseCue.manualFire || 0));
    live.pyroDrive = drive;
    live.pyroHero = drive;
    live.pyroEdge = drive;
    const intensity = Math.min(0.75, beat.tempo * 0.65 + beat.drop * 0.2);
    live.fan = laserOff ? 0 : Math.min(0.65, 0.25 + intensity * 0.55 + beat.snare * 0.12);
    live.canopy = laserOff ? 0 : Math.min(0.5, 0.18 + intensity * 0.45);
    live.core = Math.min(0.85, 0.32 + intensity * 0.35 + beat.pulse * 0.2);
  } else {
    // Muted / pre-audio fallback
    live.pyroBeat = baseCue.beatCount;
    live.tempo = 0.28;
    live.fan = laserOff ? 0 : 0.32;
    live.canopy = laserOff ? 0 : 0.22;
    live.hop = 0.12;
    if (!pyroOff && baseCue.manualFire > 0.02) {
      live.pyroDrive = baseCue.manualFire;
      live.pyroHero = baseCue.manualFire;
      live.pyroEdge = baseCue.manualFire;
    } else {
      live.pyroDrive = 0;
      live.pyroHero = 0;
      live.pyroEdge = 0;
    }
  }

  if (mood && mood.active) {
    const w = 0.72;
    blendColA.set(baseCue.laserColor || '#48ffbe').lerp(mood.primary, w);
    blendColB.set(baseCue.laserAlt || '#8ef8ee').lerp(mood.secondary, w);
    blendColH.set(baseCue.hazeColor || '#1a2e2c').lerp(mood.haze, w);
    const moodHex = `#${blendColA.getHexString()}`;
    if (baseCue.laserMode !== 'white') {
      live.laserColor = moodHex;
      live.laserAlt = `#${blendColB.getHexString()}`;
    } else {
      live.laserColor = '#f2f7ff';
      live.laserAlt = '#dce8ff';
    }
    live.hazeColor = `#${blendColH.getHexString()}`;
    live.rimColor = moodHex;
    live.fasciaColor = moodHex;
    live.wristColor = moodHex;
    live.haze = Math.min(0.85, (baseCue.haze ?? 0.35) * (0.75 + mood.luma * 0.5));
  }
  return live;
}

const world = createWorld(scene);
const android = await createAndroid(scene);
const crowd = createCrowd(scene);
const fx = createFx(scene);
const player = createPlayer(scene);
const show = createShow();
const reel = showVideo();
const audio = createAudio(reel.video);
const ui = createUi();

player.placeCamera(camera);

const keys = new Set();
const input = { f: 0, r: 0, sprint: false, cheer: false, jump: false, crouch: false, lookX: 0, lookY: 0, wheel: 0 };
const emptyLook = { f: 0, r: 0, sprint: false, cheer: false, jump: false, crouch: false, lookX: 0, lookY: 0, wheel: 0 };

let running = false;
let sessionStart = 0;
let frozenElapsed = null;
let endShown = false;
let forced = null;
let directorActive = false;
let directorTime = 0;
let lastDirectorSeg = -1;
const directorExploreInput = { f: 0, r: 0, sprint: false, cheer: false, jump: false, crouch: false, lookX: 0, lookY: 0, wheel: 0 };
const directorEnding = {
  from: new THREE.Vector3(),
  to: new THREE.Vector3(26, 26, 74),
  look0: new THREE.Vector3(),
  look1: new THREE.Vector3(0, 13.5, 12),
};

function startDirector({ seekVideo = true } = {}) {
  running = true;
  directorActive = true;
  directorTime = 0;
  lastDirectorSeg = -1;
  endShown = false;
  frozenElapsed = null;
  sessionStart = performance.now();
  crane.active = false;
  show.start();
  player.reset();
  crowd.reset();
  ui.hideGate();
  ui.hideEnd();
  ui.setCinema(false);
  if (seekVideo && reel.video) {
    try {
      reel.video.currentTime = AFTER_HOURS_START;
      if (!recordMode) reel.video.play().catch(() => {});
    } catch {
      /* metadata not ready yet */
    }
  }
  if (!recordMode) audio.start();
}

function syncDirectorCamera(t) {
  const seg = getDirectorSegment(t);
  if (seg.index !== lastDirectorSeg) {
    lastDirectorSeg = seg.index;
    if (seg.mode === 'drone' && seg.phase === 'intro') {
      player.reset();
      player.setMode('drone');
    } else if (seg.tunnelWalk) {
      player.teleport(0, 88.5);
      player.state.orbitYaw = 0;
      player.state.orbitPitch = 0.16;
      player.state.yaw = 0;
      player.setMode('third');
      player.placeCamera(camera);
    } else if (seg.endingCrane) {
      directorEnding.from.copy(camera.position);
      camera.getWorldDirection(dirScratch);
      directorEnding.look0.copy(camera.position).addScaledVector(dirScratch, 14);
    } else {
      player.setMode(seg.mode);
      if (seg.seekU !== undefined) player.seekShot(seg.seekU);
    }
  }
  return seg;
}

function computeTunnelWalkInput(t) {
  const pz = player.position.z;
  const px = player.position.x;
  directorExploreInput.sprint = false;
  directorExploreInput.cheer = false;
  directorExploreInput.jump = false;
  directorExploreInput.crouch = false;
  directorExploreInput.lookX = 0;
  directorExploreInput.lookY = 0;
  directorExploreInput.wheel = 0;

  if (pz > 77.5) {
    // Walking out of the tunnel: muffled vocals bloom into roaring stadium sound
    directorExploreInput.f = 1;
    directorExploreInput.r = THREE.MathUtils.clamp(-px * 0.4, -0.3, 0.3);
  } else if (pz > 25.0) {
    // Sprint across the floor, up front stairs, across B-stage & down the main catwalk toward The Weeknd!
    directorExploreInput.f = 1;
    directorExploreInput.sprint = true;
    directorExploreInput.r = THREE.MathUtils.clamp(-px * 0.45, -0.35, 0.35);
    directorExploreInput.cheer = pz < 46 && pz > 36;
  } else {
    // Arrived face-to-face with The Weeknd on stage: stop, cheer, jump, gentle hero orbit!
    directorExploreInput.f = 0;
    directorExploreInput.r = 0;
    directorExploreInput.cheer = true;
    directorExploreInput.jump = t >= 50.4 && t <= 50.68;
    directorExploreInput.lookX = -2.0;
    directorExploreInput.lookY = -0.35;
  }
  return directorExploreInput;
}

function applyDirectorEndingCrane(t, segStart) {
  const u = THREE.MathUtils.clamp((t - segStart) / 4.8, 0, 1);
  const k = u * u * (3 - 2 * u);
  camera.position.lerpVectors(directorEnding.from, directorEnding.to, k);
  lookScratch.lerpVectors(directorEnding.look0, directorEnding.look1, k);
  camera.lookAt(lookScratch);
}

const crane = {
  active: false,
  t: 0,
  from: new THREE.Vector3(),
  to: new THREE.Vector3(20, 28, 84),
  look0: new THREE.Vector3(),
  look1: new THREE.Vector3(0, 14, -54),
};
const lookScratch = new THREE.Vector3();
const dirScratch = new THREE.Vector3();

function readInput() {
  if (!running || player.state.locked) {
    input.f = 0;
    input.r = 0;
    input.sprint = false;
    input.cheer = false;
    input.jump = false;
    input.crouch = false;
    return;
  }
  const down = (code) => keys.has(code);
  input.f = (down('KeyW') || down('ArrowUp') ? 1 : 0) - (down('KeyS') || down('ArrowDown') ? 1 : 0);
  input.r = (down('KeyD') || down('ArrowRight') ? 1 : 0) - (down('KeyA') || down('ArrowLeft') ? 1 : 0);
  input.sprint = down('ShiftLeft') || down('ShiftRight');
  input.cheer = down('KeyF');
  input.jump = down('Space');
  input.crouch = down('KeyC') || down('ControlLeft') || down('ControlRight');
}

function beginSession() {
  running = true;
  endShown = false;
  frozenElapsed = null;
  sessionStart = performance.now();
  crane.active = false;
  show.reset();
  const picked = document.getElementById('scenario').value;
  if (picked) show.setMode(picked);
  player.reset();
  crowd.reset();
  player.placeCamera(camera);
  ui.hideGate();
  ui.hideEnd();
  ui.setCinema(false);
  audio.start();
}

ui.onEnter(() => {
  beginSession();
  if (!autostart) canvas.requestPointerLock();
});
ui.onReplay(() => {
  beginSession();
  if (!autostart) canvas.requestPointerLock();
});
ui.onView((id) => player.setMode(id));
ui.onScenario((id) => {
  if (id === 'director') {
    startDirector({ seekVideo: true });
  } else {
    directorActive = false;
    show.setMode(id);
  }
});
ui.onPyro((id) => show.setPyroMode(id));
ui.onLaser((id) => show.setLaserMode(id));
ui.onSky((id) => show.setSkyLightMode(id));

window.addEventListener('keydown', (event) => {
  const target = event.target;
  if (target && target.closest && target.closest('#reel-time, #scenario-wrap, #view-wrap, #desk-grid')) return;
  if (target && (target.tagName === 'SELECT' || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  if (event.repeat) return;
  keys.add(event.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === 'KeyU') {
    document.body.classList.toggle('is-clean');
    return;
  }
  if (!running) return;
  // View hotkeys: V cycles views, Digit1-Digit9 jump directly to each view
  if (event.code === 'KeyV') player.toggleMode();
  if (event.code.startsWith('Digit')) {
    const idx = Number(event.code.slice(5)) - 1;
    if (idx >= 0 && idx < VIEWS.length) player.setMode(VIEWS[idx]);
  }
  // Independent show controls: H Climax, M mode, G Pyro, Q fire, E Lasers, L Sky Lights, R Color, T Flash
  if (event.code === 'KeyH') { directorActive = false; show.toggleClimax(); }
  if (event.code === 'KeyM' || event.code === 'KeyN') { directorActive = false; show.toggleMode(); }
  if (event.code === 'KeyQ') show.setManualFire(true);
  if (event.code === 'KeyG') show.cyclePyroMode();
  if (event.code === 'KeyE') show.cycleLaserMode();
  if (event.code === 'KeyL') show.cycleSkyLightMode();
  if (event.code === 'KeyR') show.cycleTheme();
  if (event.code === 'KeyT') show.triggerFlash();
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
  if (event.code === 'KeyQ') show.setManualFire(false);
});

window.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas) return;
  input.lookX += event.movementX;
  input.lookY += event.movementY;
});
window.addEventListener('wheel', (event) => {
  if (!running) return;
  input.wheel += event.deltaY;
}, { passive: true });

canvas.addEventListener('click', () => {
  if (!running || player.state.locked) return;
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloom.setSize(Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5));
});

const clock = new THREE.Clock();

function applyCrane(dt, cue) {
  const cinematic = cue.id === 'outro' || cue.id === 'end';
  ui.setCinema(cinematic && running);
  if (!cinematic || !running) {
    crane.active = false;
    player.state.locked = false;
    return;
  }
  if (!crane.active) {
    crane.active = true;
    crane.t = 0;
    crane.from.copy(camera.position);
    camera.getWorldDirection(dirScratch);
    crane.look0.copy(camera.position).addScaledVector(dirScratch, 12);
  }
  player.state.locked = true;
  if (!reduceMotion) crane.t = Math.min(1, crane.t + dt / 9);
  else crane.t = 1;
  const k = crane.t * crane.t * (3 - 2 * crane.t);
  camera.position.lerpVectors(crane.from, crane.to, k);
  lookScratch.lerpVectors(crane.look0, crane.look1, k);
  camera.lookAt(lookScratch);
}

function renderDirectorFrame(t, dt = 1 / 30) {
  const seg = syncDirectorCamera(t);
  const mood = reel.sampleMood(dt);
  const cue = buildDirectorCue(t, mood);

  let frameInput = emptyLook;
  if (seg.tunnelWalk) {
    frameInput = computeTunnelWalkInput(t);
  } else if (seg.endingCrane) {
    directorExploreInput.f = 0;
    directorExploreInput.r = 0;
    directorExploreInput.sprint = false;
    directorExploreInput.cheer = true;
    directorExploreInput.jump = false;
    directorExploreInput.crouch = false;
    directorExploreInput.lookX = 0;
    directorExploreInput.lookY = 0;
    frameInput = directorExploreInput;
  }

  player.update(dt, t, camera, frameInput, cue, world.occluders);
  if (seg.endingCrane) {
    applyDirectorEndingCrane(t, seg.start);
  }
  crowd.update(dt, t, cue, player.position, camera.position);
  world.update(dt, t, cue);
  camera.updateMatrixWorld();
  android.update(dt, t, cue, camera);
  fx.update(dt, t, cue, camera);

  const flash = reduceMotion ? 0 : cue.flash;
  renderer.toneMappingExposure = 0.56 + flash * 0.4;
  if (cue.hazeColor) {
    fogTarget.set(cue.hazeColor).multiplyScalar(0.05).add(fogBase);
    const kFog = 1 - Math.exp(-2.2 * dt);
    scene.fog.color.lerp(fogTarget, kFog);
    scene.background.lerp(fogTarget, kFog);
    scene.fog.density = 0.0042 + (cue.haze ?? 0.3) * 0.0016;
  }

  composer.render();
  return cue;
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  const mood = reel.sampleMood(dt);
  let cue;
  let frameInput = emptyLook;
  let activeDirectorSeg = null;

  if (directorActive && running) {
    if (reel.video && !reel.video.paused && reel.video.currentTime >= AFTER_HOURS_START - 0.5) {
      directorTime = Math.max(0, reel.video.currentTime - AFTER_HOURS_START);
    } else {
      directorTime += dt;
    }
    activeDirectorSeg = syncDirectorCamera(directorTime);
    cue = buildDirectorCue(directorTime, mood);
    audio.update(cue, player.muffled, dt);
    readInput();
    const userMoving = input.f !== 0 || input.r !== 0 || input.jump || input.cheer;
    if (activeDirectorSeg.tunnelWalk && !userMoving) {
      frameInput = computeTunnelWalkInput(directorTime);
    } else if (activeDirectorSeg.tunnelWalk) {
      frameInput = input;
    } else if (activeDirectorSeg.endingCrane) {
      directorExploreInput.f = 0;
      directorExploreInput.r = 0;
      directorExploreInput.cheer = true;
      directorExploreInput.jump = false;
      directorExploreInput.lookX = 0;
      directorExploreInput.lookY = 0;
      frameInput = directorExploreInput;
    }
  } else {
    const baseCue = show.update(running ? dt : 0);
    audio.update(baseCue, player.muffled, dt);
    cue = mergeLiveCue(baseCue, audio.beat, mood);
    readInput();
    if (!running) {
      player.state.orbitYaw = Math.sin(time * 0.18) * 0.1;
    }
    frameInput = running ? input : emptyLook;
  }

  player.update(dt, time, camera, frameInput, cue, world.occluders);
  if (activeDirectorSeg && activeDirectorSeg.endingCrane) {
    applyDirectorEndingCrane(directorTime, activeDirectorSeg.start);
  }
  crowd.update(dt, time, cue, player.position, camera.position);
  world.update(dt, time, cue);

  applyCrane(dt, cue);
  if (forced) {
    camera.position.copy(forced.pos);
    camera.lookAt(forced.look);
  }
  camera.updateMatrixWorld();
  android.update(dt, time, cue, camera);
  fx.update(dt, time, cue, camera);

  const flash = reduceMotion ? 0 : cue.flash;
  renderer.toneMappingExposure = 0.56 + flash * 0.4;
  if (cue.hazeColor) {
    fogTarget.set(cue.hazeColor).multiplyScalar(0.05).add(fogBase);
    const kFog = 1 - Math.exp(-2.2 * dt);
    scene.fog.color.lerp(fogTarget, kFog);
    scene.background.lerp(fogTarget, kFog);
    scene.fog.density = 0.0042 + (cue.haze ?? 0.3) * 0.0016;
  }

  composer.render();

  const elapsed = !running
    ? 0
    : (frozenElapsed ?? (performance.now() - sessionStart));
  if (running && cue.ended && frozenElapsed == null) frozenElapsed = performance.now() - sessionStart;

  if (running && endShown && cue.id !== 'outro' && cue.id !== 'end') {
    endShown = false;
    frozenElapsed = null;
    ui.hideEnd();
  }
  if (running && !endShown && ((cue.id === 'outro' && crane.t > 0.58) || cue.id === 'end')) {
    endShown = true;
    const sec = Math.round((frozenElapsed ?? elapsed) / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    ui.showEnd(`You were inside for ${m} min ${s} sec.`);
  }

  const paused = running && !autostart && !directorActive && !endShown && document.pointerLockElement !== canvas && cue.id !== 'outro';
  ui.update({
    cue,
    mode: player.state.mode,
    elapsed,
    paused,
  });

  input.lookX = 0;
  input.lookY = 0;
  input.wheel = 0;
}

if (!recordMode) {
  renderer.setAnimationLoop(frame);
}

async function selfTestControls() {
  const results = [];
  const math = selfTestFrameMath();
  results.push(['math', Object.values(math).every(Boolean), math]);

  const run = (key, sample, axis, sign) => {
    player.teleport(0, 18);
    player.velocity.set(0, 0, 0);
    player.state.mode = 'third';
    player.state.orbitYaw = 0;
    player.state.orbitPitch = 0.32;
    player.state.yaw = 0;
    player.person.root.rotation.y = 0;
    player.state.locked = false;
    player.placeCamera(camera);
    camera.updateMatrixWorld();
    const basisF = new THREE.Vector3();
    const basisR = new THREE.Vector3();
    cameraPlanarBasis(camera, basisF, basisR);
    const p0 = player.position.clone();
    for (let i = 0; i < 45; i++) {
      player.update(1 / 60, i / 60, camera, {
        f: sample.f, r: sample.r, sprint: false, cheer: false, lookX: 0, lookY: 0, wheel: 0,
      }, { phone: 0 }, []);
    }
    const d = player.position.clone().sub(p0);
    d.y = 0;
    if (d.length() < 0.2) {
      results.push([key, false, 'no movement']);
      return;
    }
    const dir = d.clone().normalize();
    const ref = axis === 'f' ? basisF : basisR;
    const along = dir.dot(ref) * sign;
    const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(player.person.root.quaternion);
    const nose = new THREE.Vector3();
    const head = new THREE.Vector3();
    player.person.parts.nose.getWorldPosition(nose);
    player.person.parts.headMesh.getWorldPosition(head);
    const modelFront = nose.sub(head).setY(0);
    if (modelFront.lengthSq() > 1e-6) modelFront.normalize();
    const ok = along > 0.85 && facing.dot(dir) > 0.85 && modelFront.dot(facing) > 0.75;
    results.push([key, ok, {
      along: Number(along.toFixed(3)),
      face: Number(facing.dot(dir).toFixed(3)),
      model: Number(modelFront.dot(facing).toFixed(3)),
    }]);
  };

  run('KeyW', { f: 1, r: 0 }, 'f', 1);
  run('KeyS', { f: -1, r: 0 }, 'f', -1);
  run('KeyD', { f: 0, r: 1 }, 'r', 1);
  run('KeyA', { f: 0, r: -1 }, 'r', -1);

  player.reset();
  player.placeCamera(camera);
  return results;
}

window.__game = {
  ready: true,
  scene,
  camera,
  player,
  show,
  crowdCount: crowd.count,
  video: reel.video,
  reelConnected() {
    return audio.reelConnected();
  },
  selfTestFrameMath,
  selfTestControls,
  teleport(x, z) {
    player.teleport(x, z);
    player.placeCamera(camera);
  },
  scrub(id) {
    running = true;
    show.scrub(id);
  },
  setMode(mode) {
    player.setMode(mode);
  },
  seekShot(u) {
    player.seekShot(u);
  },
  look(pos, target) {
    forced = {
      pos: new THREE.Vector3(pos[0], pos[1], pos[2]),
      look: new THREE.Vector3(target[0], target[1], target[2]),
    };
  },
  clearLook() {
    forced = null;
  },
  startDirector,
  renderDirectorFrame,
  AFTER_HOURS_START,
  AFTER_HOURS_DURATION,
};

if (directorParam) {
  startDirector({ seekVideo: !recordMode });
} else if (autostart) {
  running = true;
  sessionStart = performance.now();
  show.start();
  if (params.get('phase')) show.scrub(params.get('phase'));
  ui.hideGate();
  const cam = params.get('cam');
  if (cam === 'field') player.teleport(0, 20);
  if (cam === 'stage') player.teleport(11.5, 21);
  if (cam === 'fp') {
    player.teleport(2, 12);
    player.setMode('first');
  }
  if (cam === 'wide') {
    forced = {
      pos: new THREE.Vector3(22, 24, 78),
      look: new THREE.Vector3(0, 12, -50),
    };
  }
  player.placeCamera(camera);
}

console.info(`after hours: ${crowd.count} in the bowl`);
