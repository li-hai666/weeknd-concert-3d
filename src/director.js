import * as THREE from 'three';

// Dedicated director choreography for the iconic Wake Me Up -> After Hours transition:
// - 10:08 (608s, t=0..17s): Clean Drone intro out of tunnel mouth, threads Sorayama's legs (moody white lasers)
// - 10:25 (625s, t=17..35s): Drums drop! Instant Climax (all-stage jellyfish flames + full-arena rainbow lasers + 4+4 sky strobes)
// - 10:43 (643s, t=35..53s): Vocals enter -> Free-Play Walk-In Mode! Enters from tunnel (muffled -> roaring vocals),
//   sprints up the front stairs onto the stage catwalk to meet The Weeknd face-to-face & cheer!
// - 11:01 (661s, t=53..58s): Epic Crane Pull-Back Ending with final golden Sorayama pyro swell over the 60k crowd sea!
export const AFTER_HOURS_START = 608;
export const AFTER_HOURS_DURATION = 58;

// Exact low-end kick/drum onset timestamps (seconds relative to 10:08) extracted from public/show.mp4
const DRUM_BEATS = [
  { t: 16.19, strength: 0.72, heavy: false },
  { t: 17.00, strength: 1.00, heavy: true },
  { t: 17.39, strength: 0.55, heavy: false },
  { t: 17.80, strength: 0.80, heavy: false },
  { t: 18.23, strength: 0.82, heavy: false },
  { t: 18.65, strength: 0.96, heavy: true },
  { t: 19.04, strength: 0.55, heavy: false },
  { t: 19.49, strength: 0.75, heavy: false },
  { t: 19.88, strength: 0.72, heavy: false },
  { t: 20.24, strength: 0.74, heavy: false },
  { t: 20.62, strength: 0.92, heavy: true },
  { t: 20.98, strength: 0.65, heavy: false },
  { t: 21.34, strength: 0.72, heavy: false },
  { t: 21.71, strength: 0.76, heavy: false },
  { t: 22.13, strength: 0.78, heavy: false },
  { t: 22.50, strength: 0.98, heavy: true },
  { t: 23.05, strength: 0.78, heavy: false },
  { t: 23.60, strength: 0.85, heavy: false },
  { t: 24.15, strength: 1.00, heavy: true },
  { t: 24.53, strength: 0.70, heavy: false },
  { t: 24.95, strength: 0.68, heavy: false },
  { t: 25.34, strength: 0.75, heavy: false },
  { t: 25.79, strength: 0.76, heavy: false },
  { t: 26.24, strength: 0.86, heavy: false },
  { t: 26.61, strength: 0.90, heavy: false },
  { t: 27.00, strength: 0.72, heavy: false },
  { t: 27.45, strength: 0.94, heavy: true },
  { t: 27.90, strength: 0.80, heavy: false },
  { t: 28.26, strength: 0.88, heavy: false },
  { t: 28.68, strength: 1.00, heavy: true },
  { t: 29.09, strength: 1.00, heavy: true },
  { t: 29.53, strength: 0.65, heavy: false },
  { t: 29.90, strength: 0.78, heavy: false },
  { t: 30.36, strength: 0.88, heavy: false },
  { t: 30.75, strength: 0.98, heavy: true },
  { t: 31.14, strength: 0.68, heavy: false },
  { t: 31.50, strength: 0.66, heavy: false },
  { t: 31.86, strength: 1.00, heavy: true },
  { t: 32.30, strength: 0.80, heavy: false },
  { t: 32.71, strength: 0.88, heavy: false },
  { t: 33.08, strength: 0.82, heavy: false },
  { t: 33.50, strength: 1.00, heavy: true },
  { t: 34.05, strength: 0.95, heavy: true },
  { t: 34.56, strength: 0.72, heavy: false },
  { t: 36.81, strength: 0.85, heavy: true },
  { t: 53.10, strength: 0.92, heavy: true },
  { t: 54.80, strength: 0.96, heavy: true },
];

// Camera cut plan synced to the exact heavy drum hits & vocal entrance
const CAMERA_SEGMENTS = [
  // 0.00 -> 20.62: One continuous, zero-jump Drone flight (tunnel mouth -> through Sorayama's legs -> climb into high stadium orbit right through the 10:25 drop!)
  { start: 0.00, end: 20.62, mode: 'drone', phase: 'intro' },
  // 20.62 -> 24.15: Low-angle Pit hero shot looking straight up at Sorayama & jellyfish flames
  { start: 20.62, end: 24.15, mode: 'pit' },
  // 24.15 -> 27.45: Drone orbit sweeping left flank over PixMob wristband ocean
  { start: 24.15, end: 27.45, mode: 'drone', seekU: 0.44 },
  // 27.45 -> 30.75: Close 360 Orbit circling Sorayama statue at peak bass
  { start: 27.45, end: 30.75, mode: 'orbit', seekU: 0.12 },
  // 30.75 -> 33.50: Reverse stage shot looking out over the entire 60k stadium & perimeter rainbow lasers
  { start: 30.75, end: 33.50, mode: 'reverse' },
  // 33.50 -> 35.00: Wide stadium panorama on the massive final drum hit
  { start: 33.50, end: 35.00, mode: 'wide' },
  // 35.00 -> 53.00: Vocals enter -> Free-Play Tunnel Walk-In! Walk out of tunnel (vocals bloom), sprint up stairs onto stage to meet The Weeknd!
  { start: 35.00, end: 53.00, mode: 'third', tunnelWalk: true },
  // 53.00 -> 58.00: Epic Crane Pull-Back Ending overlooking Player, The Weeknd, Sorayama & 60k glowing crowd sea!
  { start: 53.00, end: 99.00, mode: 'third', endingCrane: true },
];

const _colA = new THREE.Color();
const _colB = new THREE.Color();
const _colH = new THREE.Color();

function sampleBeats(t) {
  let pulse = 0;
  let heavy = 0;
  let snare = 0;
  let beatCount = 0;
  for (let i = 0; i < DRUM_BEATS.length; i++) {
    const b = DRUM_BEATS[i];
    if (t >= b.t) {
      beatCount = i + 1;
      const dt = t - b.t;
      if (dt < 0.65) {
        const p = b.strength * Math.exp(-dt * 6.8);
        if (p > pulse) pulse = p;
        if (b.heavy) {
          const h = b.strength * Math.exp(-dt * 4.5);
          if (h > heavy) heavy = h;
        }
        if (dt < 0.25 && i % 2 === 1) {
          const s = b.strength * Math.exp(-dt * 11.0);
          if (s > snare) snare = s;
        }
      }
    }
  }
  return { pulse, heavy, snare, beatCount };
}

export function getDirectorSegment(t) {
  for (let i = CAMERA_SEGMENTS.length - 1; i >= 0; i--) {
    if (t >= CAMERA_SEGMENTS[i].start) return { index: i, ...CAMERA_SEGMENTS[i] };
  }
  return { index: 0, ...CAMERA_SEGMENTS[0] };
}

export function buildDirectorCue(t, mood) {
  const { pulse, heavy, snare, beatCount } = sampleBeats(t);
  const inBuild = t < 17.0;
  const inDrop = t >= 17.0 && t < 35.0;
  const inWalkIn = t >= 35.0 && t < 53.0;
  const inEnding = t >= 53.0;

  let pyroMode = 'off';
  let laserMode = 'white';
  let skyLightMode = 'off';
  let pyroDrive = 0;
  let climax = 0;
  let fan = 0.28;
  let canopy = 0.20;
  let haze = 0.56;
  let hop = 0.14;
  let flash = 0;
  let title = 'Wake Me Up';
  let sub = 'Build-up · Drone Intro';
  let performerSpot = null;

  if (inBuild) {
    if (t < 8.0) {
      pyroMode = 'off';
      laserMode = 'white';
      skyLightMode = 'off';
      fan = 0.30 + (t / 8.0) * 0.14;
      canopy = 0.18 + (t / 8.0) * 0.12;
      haze = 0.56;
      hop = 0.12 + (t / 8.0) * 0.08;
    } else if (t < 13.0) {
      pyroMode = 'hub';
      laserMode = 'white';
      skyLightMode = 'on';
      fan = 0.48;
      canopy = 0.34;
      haze = 0.64;
      hop = 0.24;
      if (t >= 9.4 && t < 10.1) pyroDrive = 0.72;
      sub = 'Thread Legs · Sky Lights';
    } else {
      pyroMode = 'hub';
      laserMode = 'white';
      skyLightMode = t < 16.55 ? 'strobe' : 'off';
      fan = t < 16.55 ? 0.62 : 0.15;
      canopy = t < 16.55 ? 0.45 : 0.10;
      haze = 0.72;
      hop = 0.38;
      if ((t >= 14.3 && t < 14.85) || (t >= 16.15 && t < 16.55)) {
        pyroDrive = 0.85;
      }
      sub = 'Pre-Drop Tension';
    }
  } else if (inDrop) {
    title = 'After Hours';
    sub = 'Climax · Rainbow · All Pyro · Strobe';
    climax = 1;
    pyroMode = 'all';
    laserMode = 'rainbow';
    skyLightMode = 'strobe';
    fan = 1.0;
    canopy = 0.94;
    haze = 0.96;
    hop = 1.85 + pulse * 0.45;
    pyroDrive = Math.min(1, Math.max(pulse * 1.15, heavy * 1.2, 0.36));
    const flashHits = [17.00, 20.62, 24.15, 28.68, 30.75, 31.86, 33.50];
    for (const fh of flashHits) {
      const dt = t - fh;
      if (dt >= 0 && dt < 0.32) {
        const f = (fh === 17.00 || fh === 33.50 ? 0.88 : 0.52) * Math.exp(-dt * 9.5);
        if (f > flash) flash = f;
      }
    }
    // Start guiding The Weeknd toward the front runway near the end of the drop
    if (t >= 30.0) {
      performerSpot = { x: 0, z: 22.0, face: [0, 1] };
    }
  } else if (inWalkIn) {
    // 35.0..53.0s (10:43 -> 11:01): Vocals enter! Free-Play walk-in from tunnel -> climb onto stage -> meet The Weeknd!
    title = 'After Hours';
    sub = t < 40.0 ? 'Walk In · Tunnel Reveal' : 'On Stage · Meet The Weeknd';
    climax = 0;
    pyroMode = 'hub';
    laserMode = 'white';
    skyLightMode = 'on';
    fan = 0.46;
    canopy = 0.32;
    haze = 0.54;
    hop = 0.45 + pulse * 0.28;
    // Gentle celebratory hub pyro burst as player climbs onto the stage & reaches Weeknd
    if ((t >= 45.5 && t < 46.2) || (t >= 50.2 && t < 51.0)) {
      pyroDrive = 0.78;
    }
    performerSpot = { x: 0, z: 22.0, face: [0, 1] };
  } else if (inEnding) {
    // 53.0..58.0s (11:01 -> 11:06): Epic Crane Pull-Back Ending with final golden Sorayama swell!
    title = 'After Hours';
    sub = 'Finale · Stadium Panorama';
    climax = 0.55;
    pyroMode = 'hub';
    laserMode = 'rainbow';
    skyLightMode = 'on';
    fan = 0.78;
    canopy = 0.65;
    haze = 0.72;
    hop = 1.15 + pulse * 0.35;
    pyroDrive = Math.min(0.95, Math.max(heavy * 1.05, t < 55.6 ? 0.55 : 0));
    performerSpot = { x: 0, z: 22.0, face: [0, 1] };
  }

  const cue = {
    id: 'director',
    title,
    sub,
    bpm: 146,
    drone: 55,
    beat: (t * 2.43) % 1,
    beatCount,
    pyroBeat: beatCount,
    pulse,
    snare,
    high: inDrop ? 0.65 + snare * 0.35 : 0.32,
    snapIndex: beatCount % 8,
    tempo: inDrop ? 1.0 : (inEnding ? 0.85 : (inBuild ? 0.35 + (t / 17) * 0.45 : 0.52)),
    flash,
    started: true,
    ended: false,
    climax,
    canopy,
    fan,
    fire: pyroDrive,
    pyroDrive,
    pyroHero: pyroDrive,
    pyroEdge: pyroDrive,
    manualFire: 0,
    pyroMode,
    laserMode,
    skyLightMode,
    core: inDrop ? (0.95 + pulse * 0.45) : (inEnding ? 0.75 : (0.48 + pulse * 0.25)),
    wash: inDrop ? 0.24 : 0.12,
    crimson: inDrop ? 0.85 : 0.38,
    hop,
    performer: 1,
    performerSpot,
    phone: inDrop || inEnding ? 1 : 0.88,
    arm: inDrop ? 0.95 : (inWalkIn || inEnding ? 0.75 : 0.35),
    spread: inDrop ? 0.85 : 0.35,
    bow: 0,
    energy: inDrop ? 1.0 : (inEnding ? 0.82 : 0.58),
    green: inDrop ? 1.0 : 0.55,
    awake: inDrop ? 1.0 : 0.78,
    laserColor: laserMode === 'white' ? '#f2f7ff' : '#88d8ff',
    laserAlt: laserMode === 'white' ? '#dce8ff' : '#ff2c3c',
    hazeColor: inDrop ? '#361428' : '#161c2c',
    haze,
    rimColor: inDrop ? '#ff3828' : '#8ce6ff',
    rim: inDrop ? 1.1 : 0.72,
    fasciaColor: inDrop ? '#ff1826' : '#58c8ff',
    wristColor: inDrop ? '#ff1826' : '#8ce6ff',
  };

  if (mood && mood.active) {
    const w = 0.68;
    _colA.set(cue.laserColor).lerp(mood.primary, w);
    _colB.set(cue.laserAlt).lerp(mood.secondary, w);
    _colH.set(cue.hazeColor).lerp(mood.haze, w);
    const moodHex = `#${_colA.getHexString()}`;
    if (laserMode !== 'white') {
      cue.laserColor = moodHex;
      cue.laserAlt = `#${_colB.getHexString()}`;
    }
    cue.hazeColor = `#${_colH.getHexString()}`;
    cue.rimColor = moodHex;
    cue.fasciaColor = moodHex;
    cue.wristColor = moodHex;
  }

  return cue;
}
