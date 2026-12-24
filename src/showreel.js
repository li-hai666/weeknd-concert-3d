import * as THREE from 'three';

// The supplied concert clip. Screens share one texture; audio is wired on the
// enter gesture (see createAudio). Starts muted so frames can decode before that.

let video = null;
let texture = null;
let samplerCanvas = null;
let samplerCtx = null;
let lastSampleMs = 0;

// Real-time dominant & secondary color + luminance extracted from ANY playing video
const videoMood = {
  active: false,
  luma: 0.3,
  primary: new THREE.Color('#28ff9a'),
  secondary: new THREE.Color('#78d4ff'),
  haze: new THREE.Color('#18382c'),
  _targetPrimary: new THREE.Color('#28ff9a'),
  _targetSecondary: new THREE.Color('#78d4ff'),
  _targetHaze: new THREE.Color('#18382c'),
};

function sampleVideoMood(dt) {
  if (!video || video.readyState < 2 || video.paused || video.error) {
    videoMood.active = false;
    return videoMood;
  }
  const now = performance.now();
  if (now - lastSampleMs > 260) {
    lastSampleMs = now;
    if (!samplerCanvas) {
      samplerCanvas = document.createElement('canvas');
      samplerCanvas.width = 16;
      samplerCanvas.height = 9;
      samplerCtx = samplerCanvas.getContext('2d', { willReadFrequently: true });
    }
    try {
      samplerCtx.drawImage(video, 0, 0, 16, 9);
      const data = samplerCtx.getImageData(0, 0, 16, 9).data;
      let lumaSum = 0;
      let rBest = 0, gBest = 0, bBest = 0, wBest = 0;
      let rAvg = 0, gAvg = 0, bAvg = 0;
      const n = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC > 0.01 ? (maxC - minC) / maxC : 0;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        lumaSum += lum;
        rAvg += r;
        gAvg += g;
        bAvg += b;
        // Weight vibrant stage colors heavily over dark crowd silhouettes
        const w = sat * sat * (0.25 + maxC) + 0.02 * lum;
        rBest += r * w;
        gBest += g * w;
        bBest += b * w;
        wBest += w;
      }
      const luma = lumaSum / n;
      videoMood.luma += (luma - videoMood.luma) * 0.35;
      if (wBest > 0.15) {
        videoMood._targetPrimary.setRGB(rBest / wBest, gBest / wBest, bBest / wBest);
        // Keep sampled colors deeply saturated and never washed-out white
        const hsl = { h: 0, s: 0, l: 0 };
        videoMood._targetPrimary.getHSL(hsl);
        videoMood._targetPrimary.setHSL(hsl.h, Math.min(1, Math.max(0.84, hsl.s * 1.35)), Math.min(0.54, Math.max(0.42, hsl.l)));
        // Secondary laser color shifts toward a distinct vibrant accent
        videoMood._targetSecondary.setHSL((hsl.h + 0.22) % 1, Math.min(1, Math.max(0.82, hsl.s * 1.25)), 0.52);
        videoMood._targetHaze.setRGB(rAvg / n, gAvg / n, bAvg / n).multiplyScalar(0.85);
        videoMood.active = luma > 0.03;
      }
    } catch {
      videoMood.active = false;
    }
  }
  const k = 1 - Math.exp(-3.2 * (dt || 0.016));
  videoMood.primary.lerp(videoMood._targetPrimary, k);
  videoMood.secondary.lerp(videoMood._targetSecondary, k);
  videoMood.haze.lerp(videoMood._targetHaze, k);
  return videoMood;
}

function frameUsable(clip) {
  if (clip.readyState < 2) return false;
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  try {
    ctx.drawImage(clip, 0, 0, 2, 2);
    ctx.getImageData(0, 0, 1, 1);
    return true;
  } catch {
    return false;
  }
}

function askForFile(clip) {
  const ask = document.getElementById('reel-ask');
  const pick = document.getElementById('reel-pick');
  const dismiss = document.getElementById('reel-dismiss');
  const input = document.getElementById('reel-file');
  if (!ask || !pick || !input || ask.dataset.bound === '1') {
    if (ask && ask.dataset.dismissed !== '1') ask.hidden = false;
    return;
  }
  ask.hidden = false;
  ask.dataset.bound = '1';
  pick.addEventListener('click', () => input.click());
  if (dismiss) {
    dismiss.addEventListener('click', () => {
      ask.dataset.dismissed = '1';
      ask.hidden = true;
    });
  }
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) return;
    if (clip.dataset.blob) URL.revokeObjectURL(clip.dataset.blob);
    const url = URL.createObjectURL(file);
    clip.dataset.blob = url;
    clip.src = url;
    clip.play().catch(() => {});
    ask.hidden = true;
  });
}

function formatReel(t) {
  if (!Number.isFinite(t)) return '--:--';
  const total = Math.max(0, Math.floor(t));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bindScrub(clip) {
  const range = document.getElementById('reel-scrub');
  const nowEl = document.getElementById('reel-now');
  const endEl = document.getElementById('reel-end');
  if (!range || range.dataset.bound === '1') return;
  range.dataset.bound = '1';
  let dragging = false;

  const paint = () => {
    const dur = clip.duration;
    const ready = Number.isFinite(dur) && dur > 0;
    range.disabled = !ready;
    if (ready) {
      range.max = String(dur);
      if (endEl) endEl.textContent = formatReel(dur);
    }
    const shown = dragging ? Number(range.value) : clip.currentTime;
    if (!dragging && Number.isFinite(clip.currentTime)) range.value = String(clip.currentTime);
    if (nowEl) nowEl.textContent = formatReel(shown);
  };

  const seek = () => {
    const t = Number(range.value);
    if (!Number.isFinite(t) || clip.readyState < 1) return;
    dragging = true;
    try {
      clip.currentTime = t;
    } catch {
      /* metadata not ready yet */
    }
    paint();
  };

  range.addEventListener('pointerdown', () => { dragging = true; });
  range.addEventListener('input', seek);
  range.addEventListener('change', () => { dragging = false; paint(); });
  range.addEventListener('lostpointercapture', () => { dragging = false; });
  clip.addEventListener('timeupdate', paint);
  clip.addEventListener('durationchange', paint);
  clip.addEventListener('loadedmetadata', paint);
  clip.addEventListener('seeked', paint);
  paint();
}

function dropUnusable(clip) {
  clip.pause();
  clip.removeAttribute('src');
  clip.load();
  askForFile(clip);
}

export function showVideo() {
  if (video) return { video, texture, sampleMood: sampleVideoMood };
  video = document.createElement('video');
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.tabIndex = -1;
  video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.appendChild(video);

  texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  bindScrub(video);

  const playMuted = () => {
    video.play().catch(() => {});
  };

  // A file:// page and a sibling mp4 are different origins in Chrome.
  // The element can play, but WebGL refuses the frames and the screens stay black.
  if (location.protocol === 'file:') {
    askForFile(video);
  } else {
    video.src = '/show.mp4';
    video.addEventListener('loadeddata', () => {
      if (!frameUsable(video)) dropUnusable(video);
    }, { once: true });
    video.addEventListener('error', () => askForFile(video), { once: true });
    video.addEventListener('canplay', playMuted);
    playMuted();
  }
  return { video, texture, sampleMood: sampleVideoMood };
}
