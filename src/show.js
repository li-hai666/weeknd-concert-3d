// Independent channel concert controller:
// - Overall Mode (M / H): `auto` (moody beat-sync), `climax` (max beat-sync + crowd jump), `manual` (user desk)
// - Pyro channel (G, Q to fire): `hub` (around Sorayama only) | `all` (full stage) | `off`
// - Laser channel (E): `rainbow` (full-arena perimeter multi-color) | `white` (crisp white) | `off`
// - Sky Lights channel (L): `strobe` (4 left + 4 right wide flashing sky beams) | `on` | `off`

export const THEMES = [
  {
    name: 'Crimson',
    laserColor: '#88d8ff',
    laserAlt: '#ff2c3c',
    hazeColor: '#48141c',
    rimColor: '#ff3828',
    fasciaColor: '#ff1826',
    wristColor: '#ff1826',
    crimson: 0.9,
  },
  {
    name: 'Emerald',
    laserColor: '#22ff88',
    laserAlt: '#78ffd6',
    hazeColor: '#144432',
    rimColor: '#36ff98',
    fasciaColor: '#22ff88',
    wristColor: '#22ff88',
    crimson: 0.15,
  },
  {
    name: 'Violet',
    laserColor: '#5c8cff',
    laserAlt: '#d45eff',
    hazeColor: '#2c1a54',
    rimColor: '#9872ff',
    fasciaColor: '#7a52ff',
    wristColor: '#8a5cff',
    crimson: 0.2,
  },
  {
    name: 'Amber',
    laserColor: '#ff9e2c',
    laserAlt: '#78d4ff',
    hazeColor: '#462614',
    rimColor: '#ffb448',
    fasciaColor: '#ff9628',
    wristColor: '#ff9824',
    crimson: 0.45,
  },
  {
    name: 'Ice Blue',
    laserColor: '#7ce4ff',
    laserAlt: '#d8f4ff',
    hazeColor: '#142a44',
    rimColor: '#8ce6ff',
    fasciaColor: '#58c8ff',
    wristColor: '#66d0ff',
    crimson: 0.1,
  },
];

export const PYRO_MODES = [
  { id: 'hub', name: 'Hub Only' },
  { id: 'all', name: 'All Stage' },
  { id: 'off', name: 'Off' },
];

export const LASER_MODES = [
  { id: 'rainbow', name: 'Rainbow' },
  { id: 'white', name: 'White' },
  { id: 'off', name: 'Off' },
];

export const SKYLIGHT_MODES = [
  { id: 'strobe', name: 'Strobe' },
  { id: 'on', name: 'Steady' },
  { id: 'off', name: 'Off' },
];

export function createShow() {
  let mode = 'auto'; // 'auto' | 'climax' | 'manual'
  let started = false;
  let beat = 0;
  let beatCount = 0;
  let pulse = 0;
  let flashHold = 0;

  let themeIndex = 0;
  let pyroMode = 'hub';       // 'hub' | 'all' | 'off'
  let laserMode = 'rainbow';  // 'rainbow' | 'white' | 'off'
  let skyLightMode = 'strobe'; // 'strobe' | 'on' | 'off'
  let manualFireHold = false;
  let manualFireEnv = 0;

  function sample() {
    const theme = THEMES[themeIndex];
    const isManual = mode === 'manual';
    const isClimax = mode === 'climax';
    const laserActive = laserMode !== 'off';
    const laserOn = laserActive ? (isClimax ? 1 : (isManual ? 0.85 : 0.65)) : 0;
    const energy = isClimax ? 1 : (isManual ? (laserActive ? 0.8 : 0.3) : 0.5);

    const pLabel = PYRO_MODES.find((x) => x.id === pyroMode)?.name || pyroMode;
    const lLabel = LASER_MODES.find((x) => x.id === laserMode)?.name || laserMode;
    const sLabel = SKYLIGHT_MODES.find((x) => x.id === skyLightMode)?.name || skyLightMode;

    return {
      id: mode,
      title: isClimax ? 'Climax' : isManual ? 'Manual' : 'Auto',
      sub: `${lLabel} · ${pLabel} · Sky ${sLabel}`,
      bpm: 116,
      drone: 55,
      beat,
      beatCount,
      pulse,
      flash: flashHold,
      started,
      ended: false,
      canopy: laserOn,
      fan: laserOn,
      fire: pyroMode === 'off' ? 0 : (isManual ? manualFireEnv : (isClimax ? 1 : 0.6)),
      manualFire: manualFireEnv,
      pyroMode,
      laserMode,
      skyLightMode,
      core: isClimax ? (0.85 + pulse * 0.45) : (0.42 + pulse * 0.25),
      wash: isClimax ? 0.22 : 0.08,
      crimson: isClimax ? theme.crimson : theme.crimson * 0.35,
      hop: isClimax ? 1.65 : (isManual ? 0.3 : 0.15),
      performer: 1,
      phone: isClimax ? 1 : 0.85,
      arm: isClimax ? 0.95 : 0.32,
      spread: isClimax ? 0.8 : 0.2,
      bow: 0,
      energy,
      green: laserOn,
      awake: isClimax ? 1 : (laserActive ? 0.72 : 0.25),
      laserColor: laserMode === 'white' ? '#f2f7ff' : theme.laserColor,
      laserAlt: laserMode === 'white' ? '#dce8ff' : theme.laserAlt,
      hazeColor: theme.hazeColor,
      haze: isClimax ? 0.88 : 0.48,
      rimColor: theme.rimColor,
      rim: isClimax ? 1.05 : 0.55,
      fasciaColor: theme.fasciaColor,
      wristColor: theme.wristColor,
    };
  }

  return {
    get mode() { return mode; },
    get pyroMode() { return pyroMode; },
    get laserMode() { return laserMode; },
    get skyLightMode() { return skyLightMode; },
    start() {
      started = true;
      beat = 0;
      beatCount = 0;
      pulse = 0;
      flashHold = 0;
    },
    reset() {
      this.start();
    },
    setMode(next) {
      if (next === 'auto' || next === 'climax' || next === 'manual') {
        mode = next;
        started = true;
        if (next === 'climax') {
          pyroMode = 'all';
          laserMode = 'rainbow';
          skyLightMode = 'strobe';
        }
      }
    },
    toggleMode() {
      const order = ['auto', 'climax', 'manual'];
      this.setMode(order[(order.indexOf(mode) + 1) % order.length]);
    },
    toggleClimax() {
      this.setMode(mode === 'climax' ? 'auto' : 'climax');
    },
    setPyroMode(next) {
      if (PYRO_MODES.some((m) => m.id === next)) pyroMode = next;
    },
    cyclePyroMode() {
      const i = PYRO_MODES.findIndex((m) => m.id === pyroMode);
      pyroMode = PYRO_MODES[(i + 1) % PYRO_MODES.length].id;
    },
    setLaserMode(next) {
      if (LASER_MODES.some((m) => m.id === next)) laserMode = next;
    },
    cycleLaserMode() {
      const i = LASER_MODES.findIndex((m) => m.id === laserMode);
      laserMode = LASER_MODES[(i + 1) % LASER_MODES.length].id;
    },
    setSkyLightMode(next) {
      if (SKYLIGHT_MODES.some((m) => m.id === next)) skyLightMode = next;
    },
    cycleSkyLightMode() {
      const i = SKYLIGHT_MODES.findIndex((m) => m.id === skyLightMode);
      skyLightMode = SKYLIGHT_MODES[(i + 1) % SKYLIGHT_MODES.length].id;
    },
    scrub(id) {
      started = true;
      if (id === 'manual' || id === 'climax' || id === 'auto') mode = id;
      else mode = 'auto';
    },
    advance() {
      this.toggleMode();
    },
    setManualFire(down) {
      manualFireHold = !!down;
      if (down) manualFireEnv = 1;
    },
    cycleTheme() {
      themeIndex = (themeIndex + 1) % THEMES.length;
    },
    triggerFlash() {
      flashHold = 1;
    },
    update(dt) {
      if (!started) {
        return {
          ...sample(),
          id: 'auto',
          title: 'Arrival',
          sub: 'Walk in',
          started: false,
          canopy: 0.2,
          fan: 0.15,
          fire: 0,
          energy: 0.25,
          hop: 0.08,
          haze: 0.35,
        };
      }

      const prev = beat;
      beat = (beat + dt * 116 / 60) % 1;
      if (beat < prev) {
        pulse = 1;
        beatCount += 1;
      }
      pulse *= Math.exp(-dt * 7.5);
      flashHold = Math.max(0, flashHold - dt * 2.4);

      if (manualFireHold) {
        manualFireEnv = Math.min(1, manualFireEnv + dt * 9);
      } else {
        manualFireEnv *= Math.exp(-dt * 3.2);
        if (manualFireEnv < 0.01) manualFireEnv = 0;
      }

      return sample();
    },
  };
}
