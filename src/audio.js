// The concert clip is the music. It enters the same low-pass as the old bed,
// so the tunnel still muffles it. An AnalyserNode taps the pre-filter signal
// so real-time drum/beat detection works accurately for ANY video.

export function createAudio(video) {
  let ctx = null;
  let master;
  let filter;
  let music;
  let crowdGain;
  let droneA;
  let droneB;
  let showSource = null;
  let showGain = null;
  let analyser = null;
  let freqData = null;
  let prevSpec = null;
  let nextKick = 0;
  let started = false;

  // Real-time statistical onset & beat detector (works accurately on compressed concert audio & any music)
  const HIST = 45;
  const bassFluxHist = new Float32Array(HIST);
  const midFluxHist = new Float32Array(HIST);
  const kickTimes = [];
  let histPos = 0;

  const beatState = {
    active: false,
    bass: 0,
    mid: 0,
    high: 0,
    rms: 0,
    pulse: 0,
    snare: 0,
    pyroKick: 0,
    pyroHeavy: 0,
    drop: 0,
    tempo: 0,
    beatCount: 0,
    snapIndex: 0,
    rmsAvg: 0.1,
    kickCd: 0,
    heavyCd: 0,
    snareCd: 0,
  };

  function noiseBuffer(seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function build() {
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);

    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.4;
    filter.connect(master);

    music = ctx.createGain();
    music.gain.value = 0;
    music.connect(filter);

    const crowd = ctx.createBufferSource();
    crowd.buffer = noiseBuffer(2);
    crowd.loop = true;
    const crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 620;
    crowdFilter.Q.value = 0.35;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;
    crowd.connect(crowdFilter);
    crowdFilter.connect(crowdGain);
    crowdGain.connect(filter);
    crowd.start();

    const makeDrone = (freq, type, gainValue) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = gainValue;
      osc.connect(gain);
      gain.connect(music);
      osc.start();
      return { osc, gain };
    };
    droneA = makeDrone(55, 'sawtooth', 0.045);
    droneB = makeDrone(82.5, 'sine', 0.03);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.02;
    padFilter.connect(padGain);
    padGain.connect(music);
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 110;
      osc.detune.value = detune;
      osc.connect(padFilter);
      osc.start();
    }
  }

  function bandStats(minHz, maxHz) {
    const nyquist = ctx.sampleRate * 0.5;
    const n = freqData.length;
    const i0 = Math.max(0, Math.floor((minHz / nyquist) * n));
    const i1 = Math.min(n - 1, Math.ceil((maxHz / nyquist) * n));
    let sum = 0;
    let flux = 0;
    const count = Math.max(1, i1 - i0 + 1);
    for (let i = i0; i <= i1; i++) {
      // Expand compressed dB byte values (v^3) so real drum punches stand out cleanly above room reverb
      const raw = freqData[i] / 255;
      const pow = raw * raw * raw;
      const prev = prevSpec[i];
      sum += pow;
      if (pow > prev) flux += (pow - prev);
    }
    return { level: sum / count, flux: flux / count };
  }

  function statsOf(arr) {
    let mean = 0;
    for (let i = 0; i < arr.length; i++) mean += arr[i];
    mean /= arr.length;
    let varSum = 0;
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i] - mean;
      varSum += d * d;
    }
    return { mean, std: Math.sqrt(varSum / arr.length) };
  }

  function analyzeVideo(dt) {
    if (!analyser || !freqData || !video || video.paused || video.readyState < 2 || video.error) {
      beatState.active = false;
      beatState.pulse *= Math.exp(-dt * 6);
      beatState.snare *= Math.exp(-dt * 8);
      beatState.pyroKick *= Math.exp(-dt * 3.0);
      beatState.pyroHeavy *= Math.exp(-dt * 2.2);
      return;
    }

    analyser.getByteFrequencyData(freqData);

    // Sub-bass kick (40-135 Hz), snare/clap punch (200-2200 Hz), air/hi-hat (4500-12000 Hz)
    const bassStat = bandStats(40, 135);
    const midStat = bandStats(200, 2200);
    const highStat = bandStats(4500, 12000);

    for (let i = 0; i < freqData.length; i++) {
      const r = freqData[i] / 255;
      prevSpec[i] = r * r * r;
    }

    const rms = bassStat.level * 0.5 + midStat.level * 0.35 + highStat.level * 0.15;
    const hasSignal = rms > 0.004;
    beatState.active = hasSignal;
    if (!hasSignal) return;

    // Push current spectral flux into ring buffers and compute adaptive mean + stddev
    bassFluxHist[histPos] = bassStat.flux;
    midFluxHist[histPos] = midStat.flux;
    histPos = (histPos + 1) % HIST;
    const bStats = statsOf(bassFluxHist);
    const mStats = statsOf(midFluxHist);

    const kMed = 1 - Math.exp(-dt * 4.5);
    beatState.bass += (Math.min(1, bassStat.level * 2.2) - beatState.bass) * kMed;
    beatState.mid += (Math.min(1, midStat.level * 2.6) - beatState.mid) * kMed;
    beatState.high += (Math.min(1, highStat.level * 3.5) - beatState.high) * kMed;
    beatState.rms += (rms - beatState.rms) * kMed;
    beatState.rmsAvg += (rms - beatState.rmsAvg) * (1 - Math.exp(-dt * 0.25));

    const relDrop = Math.min(1.2, Math.max(0, (rms / Math.max(0.015, beatState.rmsAvg) - 0.55) * 1.15));
    beatState.drop += (relDrop - beatState.drop) * (1 - Math.exp(-dt * 2.4));

    beatState.kickCd = Math.max(0, beatState.kickCd - dt);
    beatState.heavyCd = Math.max(0, beatState.heavyCd - dt);
    beatState.snareCd = Math.max(0, beatState.snareCd - dt);

    // Statistical onset peak-picking: triggers cleanly on true drum attacks even in loud compressed video
    const kickThresh = bStats.mean + Math.max(0.008, bStats.std * 1.25);
    const heavyThresh = bStats.mean + Math.max(0.018, bStats.std * 2.05);

    if (bassStat.flux > kickThresh && bassStat.level > 0.045 && beatState.kickCd <= 0) {
      const strength = Math.min(1, 0.58 + (bassStat.flux - kickThresh) / Math.max(0.02, bStats.std * 2.2));
      beatState.pulse = Math.max(beatState.pulse, strength);
      beatState.pyroKick = Math.max(beatState.pyroKick, strength);
      beatState.beatCount += 1;
      beatState.kickCd = 0.26;
      kickTimes.push(ctx.currentTime);
      if (kickTimes.length > 16) kickTimes.shift();

      if ((bassStat.flux > heavyThresh || beatState.beatCount % 8 === 0) && beatState.heavyCd <= 0) {
        beatState.pyroHeavy = 1;
        beatState.heavyCd = 1.05;
      }
    }

    // Estimate real-time beat density / tempo over the last 3.6 seconds (0 = slow/quiet, 1 = fast drop)
    const tNow = ctx.currentTime;
    while (kickTimes.length && tNow - kickTimes[0] > 3.6) kickTimes.shift();
    const kicksPerSec = kickTimes.length / 3.6;
    const targetTempo = Math.min(1, Math.max(0, (kicksPerSec - 0.35) / 1.85));
    beatState.tempo += (targetTempo - beatState.tempo) * (1 - Math.exp(-dt * 1.1));

    const snareThresh = mStats.mean + Math.max(0.006, mStats.std * 1.35);
    if (midStat.flux > snareThresh && midStat.level > 0.025 && beatState.snareCd <= 0) {
      beatState.snare = 1;
      beatState.snareCd = 0.2;
      beatState.snapIndex = (beatState.snapIndex + 1) % 8;
    }

    beatState.pulse *= Math.exp(-dt * 7.8);
    beatState.snare *= Math.exp(-dt * 9.5);
    beatState.pyroKick *= Math.exp(-dt * 3.1);
    beatState.pyroHeavy *= Math.exp(-dt * 2.15);
  }

  function kick(when, amp) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, when);
    osc.frequency.exponentialRampToValueAtTime(40, when + 0.14);
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.32);
    osc.connect(gain);
    gain.connect(music);
    osc.start(when);
    osc.stop(when + 0.34);
  }

  function hat(when, amp) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.08);
    const gain = ctx.createGain();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5000;
    gain.gain.setValueAtTime(amp, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(music);
    src.start(when);
    src.stop(when + 0.06);
  }

  return {
    start() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ctx) {
        ctx = new AC();
        build();
      }
      if (video && !video.error && !showSource) {
        try {
          showSource = ctx.createMediaElementSource(video);
          showGain = ctx.createGain();
          showGain.gain.value = 0.85;
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.18;
          analyser.minDecibels = -75;
          analyser.maxDecibels = -12;
          freqData = new Uint8Array(analyser.frequencyBinCount);
          prevSpec = new Float32Array(analyser.frequencyBinCount);
          // Tap analyser before tunnel low-pass so stage beat detection stays crisp everywhere
          showSource.connect(analyser);
          showSource.connect(showGain);
          showGain.connect(filter);
          video.muted = false;
          video.volume = 1;
        } catch {
          showSource = null;
          showGain = null;
          analyser = null;
        }
      }
      started = true;
      nextKick = ctx.currentTime + 0.05;
      if (video) video.play().catch(() => {});
      return ctx.resume();
    },
    reelConnected() {
      return !!showSource && !video?.error;
    },
    get beat() {
      return beatState;
    },
    update(cue, muffle, dt) {
      if (!ctx || !started || ctx.state !== 'running') {
        beatState.active = false;
        return;
      }
      const now = ctx.currentTime;
      const open = 420 + (1 - muffle) * 15000;
      filter.frequency.setTargetAtTime(open, now, 0.25);
      if (showGain && !video?.error) {
        music.gain.setTargetAtTime(0, now, 0.15);
        crowdGain.gain.setTargetAtTime(0, now, 0.2);
        showGain.gain.setTargetAtTime(0.85, now, 0.3);
        analyzeVideo(dt);
        return;
      }
      beatState.active = false;
      const musicLevel = (cue.energy || 0) * 0.85;
      music.gain.setTargetAtTime(musicLevel, now, 0.35);
      const bed = 0.03 + (cue.energy || 0) * 0.1 + (cue.id === 'blackout' ? 0.06 : 0) + muffle * 0.02;
      crowdGain.gain.setTargetAtTime(bed, now, 0.3);
      if (cue.drone) {
        droneA.osc.frequency.setTargetAtTime(cue.drone, now, 0.6);
        droneB.osc.frequency.setTargetAtTime(cue.drone * 1.5, now, 0.6);
      }
      droneA.gain.gain.setTargetAtTime(0.02 + (cue.energy || 0) * 0.05, now, 0.4);

      if (cue.bpm > 0 && cue.energy > 0.08) {
        const interval = 60 / cue.bpm;
        if (nextKick < now - 0.2) nextKick = now + 0.02;
        let guard = 0;
        while (nextKick < now + 0.12 && guard < 4) {
          kick(nextKick, 0.35 + cue.energy * 0.45);
          if (cue.energy > 0.45) hat(nextKick + interval * 0.5, 0.025 * cue.energy);
          nextKick += interval;
          guard += 1;
        }
      } else {
        nextKick = now + 0.1;
      }
      void dt;
    },
  };
}
