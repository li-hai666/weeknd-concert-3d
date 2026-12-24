import * as THREE from 'three';

export function softCircleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function asphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#12141a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const v = Math.random() * 40;
    g.fillStyle = `rgba(${v},${v},${v + 6},${0.04 + Math.random() * 0.06})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  g.strokeStyle = 'rgba(255,255,255,0.025)';
  g.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dark panel deck: brushed metal seams, wear scuffs, and bolts repeat across the stage boxes. */
export function stageDeckTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#15181f';
  g.fillRect(0, 0, 512, 512);
  // Subtle panel-to-panel tonal variation (touring deck tiles)
  for (let py = 0; py < 512; py += 128) {
    for (let px = 0; px < 512; px += 128) {
      const shade = 16 + Math.floor(Math.random() * 14);
      g.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
      g.fillRect(px + 2, py + 2, 124, 124);
    }
  }
  // Fine brushed grain + stage scuff marks
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = `rgba(220,230,242,${0.015 + Math.random() * 0.03})`;
    g.lineWidth = 1;
    g.beginPath();
    const y = Math.random() * 512;
    g.moveTo(0, y);
    g.lineTo(512, y + (Math.random() - 0.5) * 6);
    g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  g.lineWidth = 4;
  for (let p = 0; p <= 512; p += 128) {
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, 512);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(512, p);
    g.stroke();
  }
  g.strokeStyle = 'rgba(200,210,224,0.22)';
  g.lineWidth = 1;
  for (let y = 8; y < 512; y += 128) {
    for (let x = 8; x < 512; x += 128) g.strokeRect(x, y, 112, 112);
  }
  g.fillStyle = 'rgba(225,232,240,0.52)';
  for (let y = 16; y < 512; y += 128) {
    for (let x = 16; x < 512; x += 128) {
      for (const [dx, dy] of [[0, 0], [96, 0], [0, 96], [96, 96]]) {
        g.beginPath();
        g.arc(x + dx, y + dy, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 18);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const r = document.createElement('canvas');
  r.width = r.height = 512;
  const rg = r.getContext('2d');
  rg.fillStyle = '#484848';
  rg.fillRect(0, 0, 512, 512);
  // Glossy vs matte wear patches so stage lights streak realistically
  for (let i = 0; i < 120; i++) {
    const v = 42 + Math.floor(Math.random() * 80);
    rg.fillStyle = `rgba(${v},${v},${v},0.22)`;
    rg.fillRect(Math.random() * 512, Math.random() * 512, 24 + Math.random() * 72, 6 + Math.random() * 28);
  }
  rg.strokeStyle = '#dcdcdc';
  rg.lineWidth = 5;
  for (let p = 0; p <= 512; p += 128) {
    rg.beginPath();
    rg.moveTo(p, 0);
    rg.lineTo(p, 512);
    rg.stroke();
    rg.beginPath();
    rg.moveTo(0, p);
    rg.lineTo(512, p);
    rg.stroke();
  }
  const rough = new THREE.CanvasTexture(r);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(8, 18);
  rough.colorSpace = THREE.NoColorSpace;
  return { map, rough };
}

export function scratchRoughness() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#9a9a9a';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.25})`;
    g.lineWidth = Math.random() < 0.8 ? 1 : 2;
    g.beginPath();
    const y = Math.random() * 512;
    g.moveTo(0, y);
    g.lineTo(512, y + (Math.random() - 0.5) * 30);
    g.stroke();
  }
  g.strokeStyle = 'rgba(30,30,30,0.45)';
  g.lineWidth = 2;
  for (let y = 20; y < 512; y += 46) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function signTexture(kicker, title) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#07080c';
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#8dfff0';
  g.font = '600 42px sans-serif';
  g.fillText(kicker, 48, 78);
  g.fillStyle = '#e10600';
  g.fillRect(48, 104, 86, 6);
  g.fillStyle = '#f4efe4';
  g.font = '600 84px sans-serif';
  g.fillText(title, 48, 196);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** High-contrast arena studio equirectangular IBL for liquid-gold chrome & metallic stage glints. */
export function concertEnvTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#040c14');
  grd.addColorStop(0.18, '#0c2c30');
  grd.addColorStop(0.36, '#1f645c');
  grd.addColorStop(0.48, '#0e1620');
  grd.addColorStop(0.56, '#2e160d');
  grd.addColorStop(0.7, '#b85c1e');
  grd.addColorStop(0.82, '#ffd082');
  grd.addColorStop(0.92, '#7a3110');
  grd.addColorStop(1, '#120806');
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 512);

  // Overhead stadium rigging light bars (crisp specular bands on the Sorayama statue)
  const bars = [
    { x: 60, y: 84, w: 140, h: 10, col: '#ffffff' },
    { x: 250, y: 112, w: 180, h: 12, col: '#b8fff2' },
    { x: 480, y: 72, w: 220, h: 14, col: '#fff3d6' },
    { x: 760, y: 118, w: 160, h: 10, col: '#b2e4ff' },
    { x: 140, y: 210, w: 90, h: 22, col: '#ffbe6b' },
    { x: 420, y: 196, w: 160, h: 28, col: '#fff7e6' },
    { x: 690, y: 215, w: 110, h: 20, col: '#ff7048' },
    { x: 880, y: 190, w: 95, h: 18, col: '#6cffd2' },
  ];
  for (const b of bars) {
    const rad = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    rad.addColorStop(0, 'rgba(255,255,255,0)');
    rad.addColorStop(0.5, b.col);
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.fillRect(b.x, b.y, b.w, b.h);
  }
  // Scattered arena pin-spot glints
  g.globalAlpha = 0.9;
  for (let i = 0; i < 36; i++) {
    g.fillStyle = i % 3 === 0 ? '#fff6e4' : i % 3 === 1 ? '#9effea' : '#ffcf88';
    const w = 14 + Math.random() * 52;
    g.fillRect(Math.random() * 1024, 65 + Math.random() * 200, w, 4 + Math.random() * 8);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildEnvironment(renderer) {
  const tex = concertEnvTexture();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}
