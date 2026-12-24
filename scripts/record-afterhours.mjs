import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const URL = 'http://localhost:5174/?director=afterhours&clean=1&record=1';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const START_SEC = 608;
const DURATION_SEC = 58;
const TOTAL_FRAMES = FPS * DURATION_SEC;
const OUT_FILE = 'after-hours-10m08s.mp4';

console.log(`Recording ${DURATION_SEC}s (${TOTAL_FRAMES} frames @ ${FPS}fps, ${WIDTH}x${HEIGHT}) -> ${OUT_FILE}`);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    `--window-size=${WIDTH},${HEIGHT}`,
    '--use-gl=angle',
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
  ],
});

const page = await browser.newPage();
await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('[page error]', msg.text());
});
page.on('pageerror', (err) => console.error('[pageexception]', err.message));

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await page.waitForFunction(
  () => window.__game && window.__game.ready && window.__game.video && window.__game.video.readyState >= 2,
  { timeout: 60000 },
);

await page.evaluate((startSec) => {
  const v = window.__game.video;
  v.pause();
  v.muted = true;
  v.currentTime = startSec;
  // Pre-warm all climax FX shaders (flames, rainbow lasers, sky strobes, bloom) before frame 0
  window.__game.startDirector({ seekVideo: false });
  window.__game.renderDirectorFrame(18.0, 1 / 30);
  window.__game.renderDirectorFrame(18.05, 1 / 30);
  // Clean reset back to t=0
  window.__game.startDirector({ seekVideo: false });
}, START_SEC);

await new Promise((r) => setTimeout(r, 400));

// Audio filtergraph:
// - 0..35s: full open-stadium sound
// - 35..38.0s: muffled tunnel audio (lowpass 460Hz + lower gain) as player starts inside tunnel
// - 38.0..40.2s: smooth bloom from muffled tunnel sound to full crystal-clear roaring stadium vocals as player exits tunnel!
// - 56.2..58.0s: smooth cinematic audio fade-out matching video fade-to-black
const audioFilter = [
  '[1:a]asplit=2[dry][muf]',
  "[dry]volume='if(lt(t,35),1,if(lt(t,38),0,if(lt(t,40.2),(t-38)/2.2,1)))':eval=frame[dry_env]",
  "[muf]lowpass=f=460,lowpass=f=460,volume='0.52*if(lt(t,35),0,if(lt(t,38),1,if(lt(t,40.2),1-(t-38)/2.2,0)))':eval=frame[muf_env]",
  '[dry_env][muf_env]amix=inputs=2:normalize=0,afade=t=out:st=56.2:d=1.8[aout]',
].join(';');

const ff = spawn('ffmpeg', [
  '-y',
  '-f', 'image2pipe',
  '-vcodec', 'mjpeg',
  '-framerate', String(FPS),
  '-i', 'pipe:0',
  '-ss', String(START_SEC),
  '-t', String(DURATION_SEC),
  '-i', 'public/show.mp4',
  '-filter_complex', `[0:v]fade=t=out:st=56.6:d=1.4[vout];${audioFilter}`,
  '-map', '[vout]',
  '-map', '[aout]',
  '-c:v', 'libx264',
  '-preset', 'fast',
  '-crf', '18',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-shortest',
  '-movflags', '+faststart',
  OUT_FILE,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const client = await page.createCDPSession();
const t0 = Date.now();

for (let f = 0; f < TOTAL_FRAMES; f++) {
  const t = f / FPS;
  const dt = 1 / FPS;
  const shouldSeekVideo = f % 2 === 0;

  await page.evaluate(async ({ t, dt, videoT, shouldSeekVideo }) => {
    const v = window.__game.video;
    if (shouldSeekVideo && v && Math.abs(v.currentTime - videoT) > 0.02) {
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          v.removeEventListener('seeked', finish);
          resolve();
        };
        v.addEventListener('seeked', finish, { once: true });
        v.currentTime = videoT;
        setTimeout(finish, 180);
      });
    }
    window.__game.renderDirectorFrame(t, dt);
  }, { t, dt, videoT: START_SEC + t, shouldSeekVideo });

  const { data } = await client.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 92,
  });
  const buf = Buffer.from(data, 'base64');
  if (!ff.stdin.write(buf)) {
    await new Promise((resolve) => ff.stdin.once('drain', resolve));
  }

  if (f % 150 === 0 || f === TOTAL_FRAMES - 1) {
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    const pct = (((f + 1) / TOTAL_FRAMES) * 100).toFixed(0);
    console.log(`Frame ${f + 1}/${TOTAL_FRAMES} (${pct}%) | t=${t.toFixed(2)}s | wall=${elapsed}s`);
  }
}

ff.stdin.end();
await new Promise((resolve, reject) => {
  ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
});

await browser.close();
console.log(`Done! Saved ${OUT_FILE}`);
