import { initI18n } from './i18n.js';

function $(id) {
  return document.getElementById(id);
}

function formatClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createUi() {
  initI18n();
  const gate = $('gate');
  const endcard = $('endcard');
  const phaseEl = $('phase');
  const subEl = $('sub');
  const clockEl = $('clock');
  const viewBtn = $('viewToggle');
  const resumeEl = $('resume');
  const scenarioEl = $('scenario');
  const pyroEl = $('pyroMode');
  const laserEl = $('laserMode');
  const skyEl = $('skyMode');

  return {
    onEnter(fn) {
      $('enter').addEventListener('click', fn);
    },
    onReplay(fn) {
      $('replay').addEventListener('click', fn);
    },
    onView(fn) {
      viewBtn.addEventListener('change', () => fn(viewBtn.value));
    },
    onScenario(fn) {
      scenarioEl.addEventListener('change', () => fn(scenarioEl.value));
    },
    onPyro(fn) {
      if (pyroEl) pyroEl.addEventListener('change', () => fn(pyroEl.value));
    },
    onLaser(fn) {
      if (laserEl) laserEl.addEventListener('change', () => fn(laserEl.value));
    },
    onSky(fn) {
      if (skyEl) skyEl.addEventListener('change', () => fn(skyEl.value));
    },
    hideGate() {
      const ask = $('reel-ask');
      if (ask && !ask.hidden) {
        ask.classList.add('is-floating');
        document.body.appendChild(ask);
      }
      gate.classList.add('is-gone');
    },
    showEnd(sentence) {
      $('endstat').textContent = sentence;
      endcard.hidden = false;
      document.body.classList.add('is-end');
    },
    hideEnd() {
      endcard.hidden = true;
      document.body.classList.remove('is-end');
    },
    setCinema(on) {
      document.body.classList.toggle('is-cinema', on);
    },
    update({ cue, mode, elapsed, paused }) {
      phaseEl.textContent = cue.title || 'Arrival';
      subEl.textContent = cue.sub || '';
      clockEl.textContent = formatClock(elapsed);
      if (viewBtn && document.activeElement !== viewBtn && viewBtn.value !== mode) {
        viewBtn.value = mode;
      }
      if (
        scenarioEl
        && document.activeElement !== scenarioEl
        && cue.id
        && scenarioEl.querySelector(`option[value="${cue.id}"]`)
      ) {
        scenarioEl.value = cue.id;
      }
      if (pyroEl && document.activeElement !== pyroEl && cue.pyroMode) pyroEl.value = cue.pyroMode;
      if (laserEl && document.activeElement !== laserEl && cue.laserMode) laserEl.value = cue.laserMode;
      if (skyEl && document.activeElement !== skyEl && cue.skyLightMode) skyEl.value = cue.skyLightMode;
      resumeEl.hidden = !paused;
      document.body.classList.toggle('is-live', cue.started && !cue.ended);
    },
  };
}
