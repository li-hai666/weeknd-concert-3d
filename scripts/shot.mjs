import fs from 'fs';
import puppeteer from 'puppeteer-core';

const dir = '/tmp/concert-shots';
fs.mkdirSync(dir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: [
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--window-size=1440,900',
  ],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

await page.goto('http://127.0.0.1:5173/?autostart=1', { waitUntil: 'networkidle0', timeout: 30000 });
await page.waitForFunction(() => window.__game && window.__game.ready, { timeout: 20000 });
await new Promise((r) => setTimeout(r, 700));

const tests = await page.evaluate(() => window.__game.selfTestControls());

async function shot(name, setup) {
  if (setup) await page.evaluate(setup);
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: `${dir}/${name}.png` });
}

await shot('01-tunnel', () => {
  window.__game.clearLook();
  window.__game.player.state.locked = false;
  window.__game.teleport(1.15, 110);
  window.__game.setMode('third');
  window.__game.scrub('preshow');
});

await shot('02-wide-blade', () => {
  window.__game.scrub('blade');
  window.__game.look([26, 22, 86], [0, 16, -64]);
});

await shot('03-stage', () => {
  window.__game.scrub('blade');
  window.__game.look([14, 7, -24], [0, 18, -67]);
});

await shot('04-pit', () => {
  window.__game.clearLook();
  window.__game.player.state.locked = false;
  window.__game.teleport(0.4, 16);
  window.__game.setMode('third');
  window.__game.scrub('drive');
});

await shot('05-first', () => {
  window.__game.clearLook();
  window.__game.player.state.locked = false;
  window.__game.teleport(0.2, 6);
  window.__game.setMode('first');
  window.__game.scrub('open');
});

await shot('06-dawn', () => {
  window.__game.scrub('dawn');
  window.__game.look([6, 6, 24], [0, 14, -66]);
});

const gate = await browser.newPage();
gate.on('pageerror', (err) => errors.push('gate ' + err));
await gate.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await gate.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle0', timeout: 30000 });
await gate.waitForFunction(() => window.__game && window.__game.ready);
await new Promise((r) => setTimeout(r, 900));
await gate.screenshot({ path: `${dir}/00-gate.png` });
await gate.close();

fs.writeFileSync(`${dir}/report.json`, JSON.stringify({ tests, errors }, null, 2));
console.log(JSON.stringify({ tests, errors }, null, 2));
await browser.close();
