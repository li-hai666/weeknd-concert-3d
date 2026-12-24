const DICT = {
  en: {
    langToggle: '中文',
    kicker: 'Immersive experience',
    lede: 'Walk in with the crowd and stay on the floor. The night plays around you, from the tunnel to the last light.',
    reelLede: 'No local concert video detected. Choose any MP4 to play on the stadium LED screens with real-time beat sync, or click Enter to play with the built-in synth.',
    reelPick: 'Choose video',
    enter: 'Enter',
    modeLabel: 'Mode (M / H)',
    modeAuto: 'Auto · Moody',
    modeClimax: 'Climax · Full Drop',
    modeManual: 'Manual · Desk',
    modeDirector: 'Director · 10:08 After Hours',
    pyroLabel: 'Pyro (G)',
    pyroHub: 'Hub Only',
    pyroAll: 'All Stage',
    pyroOff: 'Off',
    laserLabel: 'Lasers (E)',
    laserRainbow: 'Rainbow',
    laserWhite: 'White',
    laserOff: 'Off',
    skyLabel: 'Sky (L)',
    skyStrobe: 'Strobe',
    skyOn: 'Steady',
    skyOff: 'Off',
    viewLabel: 'View',
    viewThird: '1 · Third person',
    viewFirst: '2 · First person',
    viewStand: '3 · Stand',
    viewDrone: '4 · Drone',
    viewWide: '5 · Wide',
    viewPit: '6 · Pit',
    viewWing: '7 · Wing',
    viewOrbit: '8 · Orbit',
    viewReverse: '9 · Reverse',
    keysHint: 'WASD Move · Space Jump · F Cheer · C Crouch · V / 1-9 View · H Climax · G Pyro · Q Fire · E Laser · L Sky · R Color · T Flash · U Hide UI',
    videoLabel: 'Video',
    resume: 'Click the picture to look around',
    endKicker: 'The night is over',
    replay: 'Enter again',
  },
  zh: {
    langToggle: 'EN',
    kicker: '沉浸式 3D 现场',
    lede: '穿过入场隧道，步入 6 万人的荧光海。从隧道闷音到全场爆发，自由漫游并掌控火焰、激光与灯光。',
    reelLede: '未检测到本地演唱会视频。可选择任意本地 MP4 投屏到巨幕并开启鼓点同步，或直接点击入场体验内置合成器音效。',
    reelPick: '选择本地视频',
    enter: '进入现场',
    modeLabel: '模式 (M / H)',
    modeAuto: '自动 · 氛围',
    modeClimax: '高潮 · 全特效',
    modeManual: '手动 · 控台',
    modeDirector: '导演 · 10:08 衔接',
    pyroLabel: '火焰 (G)',
    pyroHub: '仅主台四周',
    pyroAll: '全场喷火',
    pyroOff: '关闭',
    laserLabel: '激光 (E)',
    laserRainbow: '五彩全场',
    laserWhite: '纯白激光',
    laserOff: '关闭',
    skyLabel: '天空灯 (L)',
    skyStrobe: '交替闪烁',
    skyOn: '常亮缓扫',
    skyOff: '关闭',
    viewLabel: '机位视角',
    viewThird: '1 · 第三人称',
    viewFirst: '2 · 第一人称',
    viewStand: '3 · 看台全景',
    viewDrone: '4 · 无人机穿场',
    viewWide: '5 · 宏大远景',
    viewPit: '6 · 内场仰拍',
    viewWing: '7 · 侧翼扫镜',
    viewOrbit: '8 · 雕像环绕',
    viewReverse: '9 · 舞台反拍',
    keysHint: 'WASD 移动 · Space 跳 · F 欢呼 · C 蹲 · V/1-9 机位 · H 高潮全开 · G 火焰 · Q 点火 · E 激光 · L 天空灯 · R 配色 · T 频闪 · U 隐藏界面',
    videoLabel: '视频进度',
    resume: '点击画面自由环顾',
    endKicker: '演出落幕',
    replay: '再次入场',
  },
};

function detectInitialLang() {
  try {
    const saved = localStorage.getItem('concert_lang');
    if (saved === 'zh' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function initI18n() {
  let lang = detectInitialLang();

  function apply() {
    const pack = DICT[lang] || DICT.en;
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && pack[key]) el.textContent = pack[key];
    });
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = pack.langToggle;
  }

  function setLang(next) {
    lang = next === 'zh' ? 'zh' : 'en';
    try {
      localStorage.setItem('concert_lang', lang);
    } catch { /* ignore */ }
    apply();
  }

  const btn = document.getElementById('lang-toggle');
  if (btn) {
    btn.addEventListener('click', () => setLang(lang === 'zh' ? 'en' : 'zh'));
  }
  apply();
  return { get lang() { return lang; }, setLang, apply };
}
