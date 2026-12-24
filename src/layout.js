// Shared stadium coordinates, meters. Y up, stage toward −z, tunnel toward +z.
// Playable region and the meshes that suggest it are both derived from these numbers.
//
// Symmetric narrow plus: long arm both ways, equal side arms, octagon at the
// crossing. The rear tongue runs up to the video wall. It is not covered by a
// wide deck. Ruined towers stand on the floor behind that wall and beside the
// rear tongue. Gold hoops stand on the side arms only.

export const FIELD = { rx: 34, rz: 60, cz: 10 };
export const STAGE = {
  y: 1.75,
  hubR: 8.2,
  armReach: 26,
  crossZ: 12,
  armLen: 40,
  frontLen: 30,
};
// Arm width matches one flat of the 8-sided hub, so the joint has no notch.
STAGE.runwayHalf = STAGE.hubR * Math.sin(Math.PI / 8);
STAGE.hubFlat = STAGE.hubR * Math.cos(Math.PI / 8);
STAGE.runwayTip = STAGE.crossZ + STAGE.frontLen;
STAGE.zBack = STAGE.crossZ - STAGE.runwayHalf;
STAGE.zFront = STAGE.crossZ + STAGE.runwayHalf;
STAGE.halfW = STAGE.armReach;
// Rear tongue runs back to the LED wall.
STAGE.runwayBack = STAGE.crossZ - STAGE.armLen;
// Front lower octagonal B-stage platform & grand stairs (pulled cleanly back from the tunnel mouth)
export const BSTAGE = {
  z: STAGE.runwayTip + 5.6,
  r: 4.6,
  y: 0.85,
};
export const ANDROID = { x: 0, z: STAGE.crossZ };
export const DAIS_H = 0.4;
// Side-arm hoop centers (x). All sit at crossZ. Opening runs along the arm (±x).
export const HOOPS = [-22, -16.2, -11.2, 11.2, 16.2, 22];
// Jets at each corner of the hub, plus both edges of every arm.
// Corner jets are the tall ones: their peak meets her waist, not her head.
const flameEdge = STAGE.runwayHalf - 0.45;
const cornerInset = 0.55;
export const FLAMES = [];
for (let i = 0; i < 8; i++) {
  const theta = -Math.PI / 8 + (i * Math.PI) / 4;
  FLAMES.push({
    x: (STAGE.hubR - cornerInset) * Math.sin(theta),
    z: STAGE.crossZ + (STAGE.hubR - cornerInset) * Math.cos(theta),
    hero: true,
    group: 'hub',
    angleIndex: i,
  });
}
for (const z of [25, 33, 40, -4, -14]) {
  FLAMES.push({ x: -flameEdge, z, group: 'runway' });
  FLAMES.push({ x: flameEdge, z, group: 'runway' });
}
for (const x of [-23.6, -15.4, 15.4, 23.6]) {
  FLAMES.push({ x, z: STAGE.crossZ - flameEdge, group: 'wing' });
  FLAMES.push({ x, z: STAGE.crossZ + flameEdge, group: 'wing' });
}
// Performer stands inside the inner hoop on the +x arm.
export const PERFORMER_X = 11.2;
export const PERFORMER_Z = STAGE.crossZ;
// LED is a wall at the back edge of the rear tongue, not the face of a wide deck.
// Center keeps the 1280×720 frame. Side panels are the portrait flanks.
export const SCREEN = {
  z: STAGE.runwayBack,
  centerH: 32,
  sideW: 7,
  sideH: 22,
  gap: 3.2,
};
SCREEN.centerW = SCREEN.centerH * (16 / 9);
SCREEN.halfW = SCREEN.centerW / 2 + SCREEN.gap + SCREEN.sideW;

// Ruined city behind the stage. Each box is both the mesh footprint (world.js)
// and the collider. Heights are meters and stay under half the 22m statue.
// Axis-aligned. The rear tongue stays clear: every inner edge is outside
// runwayHalf. Seating is the arc from -0.72 to π+0.72 around (0, 10); these
// boxes sit in the open wedge behind that arc.
export const RUIN_TOP = 10.4;
export const RUINS = [
  { x: -18, z: -20, w: 5.5, d: 5, h: 7.07, kind: 'tower' },
  { x: 18.5, z: -20.5, w: 5.5, d: 5, h: 7.49, kind: 'tower' },
  { x: -12.2, z: -21.2, w: 4.2, d: 4, h: 3.12, kind: 'skeleton' },
  { x: 12.4, z: -21.4, w: 4.2, d: 4, h: 2.7, kind: 'block' },
  { x: -24, z: -24.2, w: 9, d: 3.4, h: 1.87, kind: 'slab' },
  { x: 25, z: -24.6, w: 9, d: 3.4, h: 1.77, kind: 'slab' },
  { x: -28, z: -23, w: 6.5, d: 5.5, h: 8.32, kind: 'tower' },
  { x: 29, z: -23.5, w: 6.5, d: 5.5, h: 9.15, kind: 'tower' },
  { x: -32.5, z: -26.2, w: 5, d: 3.6, h: 4.58, kind: 'slab' },
  { x: 34, z: -26.4, w: 5.2, d: 3.4, h: 5.41, kind: 'skeleton' },
  { x: -23.5, z: -25.6, w: 4.2, d: 4, h: 3.74, kind: 'block' },
  { x: 24, z: -25.8, w: 4.2, d: 4, h: 4.16, kind: 'tower' },
  { x: -14, z: -23, w: 5.2, d: 4.5, h: 1.46, kind: 'block' },
  { x: 14.2, z: -23.2, w: 5, d: 4.4, h: 1.35, kind: 'block' },
  { x: -9, z: -24.5, w: 3.4, d: 3.6, h: 0.75, kind: 'rubble' },
  { x: 9.2, z: -24.6, w: 3.4, d: 3.6, h: 0.83, kind: 'rubble' },
  { x: -42, z: -36, w: 8, d: 6, h: 7.9, kind: 'tower' },
  { x: 44, z: -37, w: 7.5, d: 6, h: 8.74, kind: 'tower' },
  { x: -36, z: -30, w: 5, d: 4, h: 3.95, kind: 'block' },
  { x: 38, z: -30.5, w: 5, d: 4, h: 3.54, kind: 'tower' },
  { x: -36, z: -40, w: 6, d: 5, h: 9.98, kind: 'spire' },
  { x: 37, z: -41, w: 6, d: 5, h: 9.57, kind: 'spire' },
  { x: -48, z: -41, w: 6.5, d: 5, h: 5.41, kind: 'slab' },
  { x: 50, z: -42, w: 6.5, d: 5, h: 6.24, kind: 'slab' },
  { x: -10, z: -42, w: 5, d: 5, h: 10.4, kind: 'spire' },
  { x: 8, z: -44, w: 4.5, d: 4, h: 9.15, kind: 'tower' },
  { x: -2, z: -48, w: 4.5, d: 4, h: 8.32, kind: 'skeleton' },
  { x: 16, z: -40, w: 5, d: 4.5, h: 7.49, kind: 'tower' },
  { x: -18, z: -46, w: 5, d: 4, h: 6.66, kind: 'slab' },
  { x: 22, z: -46, w: 5, d: 4, h: 5.82, kind: 'block' },
  { x: -16, z: -18, w: 6, d: 3.2, h: 0.67, kind: 'rubble' },
  { x: 17, z: -17.5, w: 5.5, d: 3, h: 0.58, kind: 'rubble' },
  { x: -26, z: -24.2, w: 6, d: 3, h: 0.54, kind: 'rubble' },
  { x: 27, z: -24.4, w: 5.5, d: 3, h: 0.62, kind: 'rubble' },
];

/** One pyro shot, then silence. 1 at the peak, 0 for most of the cycle. */
export function flameBurst(time) {
  const period = 2.2;
  const t = ((time % period) + period) % period / period;
  let e = 0;
  if (t < 0.06) e = t / 0.06;
  else if (t < 0.18) e = 1;
  else if (t < 0.34) e = 1 - (t - 0.18) / 0.16;
  return e * e * (3 - 2 * e);
}
export const LOOK_AT = { x: 0, z: ANDROID.z };
export const SPAWN = { x: 1.15, z: 89 };

export const TUNNEL = { zMouth: 78, zBack: 96, half: 3.7, height: 4.55 };
export const BOWL = { centerZ: 10, innerR: 40.5 };

// Security aisle buffer past the deck edge so the crowd never clips the stage,
// perimeter fence, front B-stage, stairs, or angled light ramps.
const STAGE_MARGIN = 1.15;

/** True when (x, z) is inside a ruined-tower footprint. */
export function inRuin(x, z) {
  const pad = 0.45;
  for (let i = 0; i < RUINS.length; i++) {
    const r = RUINS[i];
    if (Math.abs(x - r.x) <= r.w * 0.5 + pad && Math.abs(z - r.z) <= r.d * 0.5 + pad) return true;
  }
  return false;
}

/** True when (x, z) is on the cross, hub, or front B-stage/stairs/ramps footprint. */
export function onStage(x, z) {
  const onRunway = Math.abs(x) <= STAGE.runwayHalf + STAGE_MARGIN
    && z <= STAGE.runwayTip + STAGE_MARGIN
    && z >= STAGE.runwayBack - 0.9;
  const onWing = Math.abs(x) <= STAGE.halfW + STAGE_MARGIN
    && z <= STAGE.zFront + STAGE_MARGIN
    && z >= STAGE.zBack - STAGE_MARGIN;
  const dx = x;
  const dz = z - STAGE.crossZ;
  const onHub = dx * dx + dz * dz <= (STAGE.hubR + 1.05) * (STAGE.hubR + 1.05);
  // Front B-stage octagon, connecting stairs, wide front stairs & twin angled light ramps
  const bdz = z - BSTAGE.z;
  const onBStage = dx * dx + bdz * bdz <= (BSTAGE.r + 1.15) * (BSTAGE.r + 1.15);
  const onFrontStairsAndRamps = Math.abs(x) <= 6.2
    && z >= STAGE.runwayTip - 0.4
    && z <= BSTAGE.z + 7.2;
  return onRunway || onWing || onHub || onBStage || onFrontStairsAndRamps;
}

/** Exact walkable deck elevation at (x, z) for the player. */
export function stageHeight(x, z) {
  const inRunway = Math.abs(x) <= STAGE.runwayHalf + 0.35
    && z <= STAGE.runwayTip + 0.2
    && z >= STAGE.runwayBack - 0.2;
  const inWing = Math.abs(x) <= STAGE.halfW + 0.2
    && z <= STAGE.zFront + 0.35
    && z >= STAGE.zBack - 0.35;
  const dzHub = z - STAGE.crossZ;
  const inHub = x * x + dzHub * dzHub <= (STAGE.hubR + 0.25) * (STAGE.hubR + 0.25);
  if (inRunway || inWing || inHub) return STAGE.y;

  // Upper staircase connecting front runway tip down to B-stage
  if (Math.abs(x) <= STAGE.runwayHalf && z > STAGE.runwayTip + 0.2 && z < STAGE.runwayTip + 2.8) {
    const t = (z - (STAGE.runwayTip + 0.2)) / 2.6;
    return STAGE.y + (BSTAGE.y - STAGE.y) * Math.min(1, Math.max(0, t));
  }
  // Front octagonal B-stage deck
  const bdz = z - BSTAGE.z;
  if (x * x + bdz * bdz <= BSTAGE.r * BSTAGE.r) return BSTAGE.y;
  // Lower front staircase descending to arena floor
  if (Math.abs(x) <= 3.4 && z >= BSTAGE.z + 3.8 && z <= BSTAGE.z + 6.6) {
    const t = (z - (BSTAGE.z + 3.8)) / 2.8;
    return BSTAGE.y * (1 - Math.min(1, Math.max(0, t)));
  }
  return 0;
}

export function isPlayable(x, z) {
  if (z > TUNNEL.zBack - 1.2) return false;
  if (z >= TUNNEL.zMouth && z <= TUNNEL.zBack && Math.abs(x) <= TUNNEL.half - 0.55) return true;
  if (z >= 66 && z < TUNNEL.zMouth) {
    const u = (z - 66) / (TUNNEL.zMouth - 66);
    const half = 12.2 + (TUNNEL.half - 0.55 - 12.2) * u;
    if (Math.abs(x) <= half) return true;
  }
  // The video wall closes the back. Nothing past it is a floor.
  if (z < SCREEN.z - 1.8) return false;
  if (Math.abs(x) <= SCREEN.halfW + 0.5 && z < SCREEN.z + 0.4 && z > SCREEN.z - 2.2) return false;
  // Same footprints the ruin meshes are built from.
  if (inRuin(x, z)) return false;
  if (z >= FIELD.cz - FIELD.rz && z <= 72) {
    const dx = x / FIELD.rx;
    const dz = (z - FIELD.cz) / FIELD.rz;
    // The cross is a deck you can walk, so each quadrant connects across it.
    if (dx * dx + dz * dz <= 1) return true;
  }
  return false;
}

export function resolveMovement(prevX, prevZ, nextX, nextZ) {
  if (isPlayable(nextX, nextZ)) return { x: nextX, z: nextZ };
  if (isPlayable(nextX, prevZ)) return { x: nextX, z: prevZ };
  if (isPlayable(prevX, nextZ)) return { x: prevX, z: nextZ };
  return { x: prevX, z: prevZ };
}

/** How closed the tunnel low-pass should be. 1 inside the corridor, 0 on the floor. */
export function tunnelMuffle(z) {
  const t = (z - 72) / 14;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
}
