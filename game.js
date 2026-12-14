
// 1. РЕНДЕР И ОПТИМИЗАЦИЯ META QUEST 3S (72-90 FPS)
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x8fb3c9, 0.005);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 300);
const rig = new THREE.Group();
rig.position.set(0, 0.22, 1.6); // Жесткая посадка в фидерном кресле
rig.add(camera);
scene.add(rig);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setFoveation(1);
document.body.appendChild(renderer.domElement);
const vrBtn = document.createElement('button');
vrBtn.textContent = 'ЗАГРУЗКА VR...';
document.getElementById('vr-btn').appendChild(vrBtn);
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then(ok => {
    vrBtn.textContent = ok ? 'ENTER VR' : 'VR ШЛЕМ НЕ НАЙДЕН (ОТКРОЙТЕ В QUEST)';
    if (ok) vrBtn.onclick = async () => {
      const ses = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      renderer.xr.setSession(ses);
      document.getElementById('overlay').style.display = 'none';
    };
  });
} else {
  vrBtn.textContent = 'ОТКРОЙТЕ ССЫЛКУ В META QUEST BROWSER';
}

const hemiLight = new THREE.HemisphereLight(0xe6f2ff, 0x3b4a30, 1.15);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff4dc, 1.05);
sunLight.position.set(40, 65, 30);
scene.add(sunLight);

// 2. ЗВУКОВОЙ ДВИЖОК (ПРИРОДА, ПТИЦЫ/ЧАЙКИ, СВИСТ ЗАБРОСА, ШНУР, ФРИКЦИОН, ПЛЕСК)
const actx = new (window.AudioContext || window.webkitAudioContext)();
let envAudioStarted = false;

function initEnvironmentAudio() {
  if (envAudioStarted) return;
  if (actx.state === 'suspended') actx.resume();
  envAudioStarted = true;

  const bufLen = actx.sampleRate * 4;
  const buf = actx.createBuffer(1, bufLen, actx.sampleRate);
  const data = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufLen; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = (lastOut + 0.03 * white) / 1.03;
    lastOut = data[i];
    data[i] *= 0.18;
  }
  const noiseSrc = actx.createBufferSource();
  noiseSrc.buffer = buf; noiseSrc.loop = true;

  const waveFilter = actx.createBiquadFilter();
  waveFilter.type = 'lowpass'; waveFilter.frequency.value = 320;

  const lfo = actx.createOscillator(); lfo.frequency.value = 0.18;
  const lfoGain = actx.createGain(); lfoGain.gain.value = 140;
  lfo.connect(lfoGain); lfoGain.connect(waveFilter.frequency);

  const envGain = actx.createGain(); envGain.gain.value = 0.28;
  noiseSrc.connect(waveFilter); waveFilter.connect(envGain); envGain.connect(actx.destination);
  noiseSrc.start(); lfo.start();

  setInterval(() => {
    if (actx.state !== 'running') return;
    const t = actx.currentTime;
    const isBigWater = save.loc === 'dam_spb' || save.loc === 'neva_spb';
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.connect(g); g.connect(actx.destination);
    if (isBigWater) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450, t);
      osc.frequency.exponentialRampToValueAtTime(2100, t + 0.12);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.45);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.start(t); osc.stop(t + 0.5);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3200, t); osc.frequency.setValueAtTime(3800, t + 0.07); osc.frequency.setValueAtTime(3100, t + 0.14);
      g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.start(t); osc.stop(t + 0.24);
    }
  }, 6500);
}

function sfx(type) {
  initEnvironmentAudio();
  const t = actx.currentTime, osc = actx.createOscillator(), gain = actx.createGain();
  osc.connect(gain); gain.connect(actx.destination);
  if (type === 'click') {
    osc.type = 'square'; osc.frequency.setValueAtTime(1150, t); osc.frequency.exponentialRampToValueAtTime(320, t + 0.022);
    gain.gain.setValueAtTime(0.08, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
    osc.start(t); osc.stop(t + 0.025);
  } else if (type === 'bail_snap') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(1800, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
    gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.start(t); osc.stop(t + 0.055);
  } else if (type === 'whoosh') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(180, t); osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.start(t); osc.stop(t + 0.29);
  } else if (type === 'splash') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(42, t + 0.32);
    gain.gain.setValueAtTime(0.24, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.start(t); osc.stop(t + 0.35);
  } else if (type === 'bell') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(2800, t); osc.frequency.setValueAtTime(3550, t + 0.06);
    gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.start(t); osc.stop(t + 0.33);
  }
}

// 3. РЕАЛЬНЫЕ ВОДОЕМЫ, СНАСТИ И БАЗА РЫБ РР4
const LOCATIONS = {
  toshnya: {
    name: 'Р. Тошня (Изгиб у луга 30м)',
    photo: './photos/toshnya.jpg',
    fallbackUrl: 'https://polyhaven.org',
    flovSpeed:, flowSpeed: 0.35, minFeederG: 40, hasOppositeBank: true,
    skyTop: '#7fa8c9', skyBot: '#e3ede6', waterCol: 0x1e382d,
    fish: ['bream', 'roach', 'dace', 'white_bream', 'perch', 'crucian_s']
  },
  volkhov: {
    name: 'Р. Волхов (Бровка 34м)',
    photo: './photos/volkhov.jpg',
    fallbackUrl: 'https://polyhaven.org',
    flovSpeed:, flowSpeed: 0.65, minFeederG: 80, hasOppositeBank: false,
    skyTop: '#6b9ac4', skyBot: '#d9e6f0', waterCol: 0x224f4a,
    fish: ['bream', 'white_bream', 'blue_bream', 'ide', 'roach', 'perch']
  },
  dam_spb: {
    name: 'Дамба Финского залива',
    photo: './photos/dam.jpg',
    fallbackUrl: 'https://polyhaven.org',
    flovSpeed:, flowSpeed: 0.20, minFeederG: 50, hasOppositeBank: false,
    skyTop: '#8aa4b8', skyBot: '#dce3e8', waterCol: 0x294d5c,
    fish: ['bream', 'crucian_s', 'white_bream', 'roach', 'rudd', 'carp']
  },
  neva_spb: {
    name: 'Р. Нева (Свал 42м)',
    photo: './photos/neva.jpg',
    fallbackUrl: 'https://polyhaven.org',
    flowSpeed: 1.00, minFeederG: 120, hasOppositeBank: false,
    skyTop: '#708fa6', skyBot: '#cfd9e0', waterCol: 0x1c3f4d,
    fish: ['bream', 'vimba', 'ide', 'white_bream', 'roach', 'eel']
  }
};

const FISH_DB = {
  bream:       { name: 'Лещ',                 minW: 0.45, maxW: 6.8,  trophyW: 4.4,  rareW: 6.0,  price: 9.2,  xp: 220, col: '#8f7d64', shape: 'deep',   baits: ['pearl', 'maggot', 'worm', 'garlic_dough', 'boilie', 'sandwich'] },
  white_bream: { name: 'Густера',             minW: 0.15, maxW: 1.8,  trophyW: 1.2,  rareW: 1.6,  price: 8.0,  xp: 180, col: '#b8c0c4', shape: 'deep',   baits: ['maggot', 'pearl', 'worm', 'bloodworm', 'sandwich'] },
  blue_bream:  { name: 'Синец',               minW: 0.15, maxW: 1.4,  trophyW: 0.9,  rareW: 1.25, price: 11.5, xp: 240, col: '#7d92a6', shape: 'deep',   baits: ['maggot', 'bloodworm', 'pearl', 'sandwich'] },
  vimba:       { name: 'Рыбец (Сырть)',       minW: 0.25, maxW: 2.2,  trophyW: 1.5,  rareW: 1.95, price: 14.5, xp: 290, col: '#75828a', shape: 'normal', baits: ['worm', 'maggot', 'bloodworm', 'sandwich'] },
  ide:         { name: 'Язь',                 minW: 0.50, maxW: 5.8,  trophyW: 4.0,  rareW: 5.2,  price: 11.0, xp: 270, col: '#b59f6b', shape: 'normal', baits: ['pearl', 'worm', 'maggot', 'boilie'] },
  roach:       { name: 'Плотва обыкновенная', minW: 0.10, maxW: 1.75, trophyW: 1.2,  rareW: 1.55, price: 7.5,  xp: 165, col: '#c4cdd4', shape: 'normal', baits: ['maggot', 'pearl', 'bloodworm', 'garlic_dough', 'sandwich'] },
  dace:        { name: 'Елец',                minW: 0.06, maxW: 0.55, trophyW: 0.38, rareW: 0.48, price: 12.0, xp: 190, col: '#cfd6d9', shape: 'long',   baits: ['maggot', 'bloodworm', 'worm'] },
  crucian_s:   { name: 'Карась серебряный',   minW: 0.18, maxW: 2.9,  trophyW: 1.9,  rareW: 2.6,  price: 6.0,  xp: 140, col: '#b5bec4', shape: 'deep',   baits: ['garlic_dough', 'worm', 'pearl', 'maggot'] },
  rudd:        { name: 'Красноперка',         minW: 0.12, maxW: 1.9,  trophyW: 1.3,  rareW: 1.7,  price: 8.8,  xp: 175, col: '#c2a655', shape: 'deep',   baits: ['maggot', 'bloodworm', 'pearl'] },
  perch:       { name: 'Окунь',               minW: 0.12, maxW: 2.2,  trophyW: 1.6,  rareW: 2.0,  price: 8.5,  xp: 190, col: '#4c6b3c', shape: 'normal', stripe: true, baits: ['worm', 'maggot', 'bloodworm'] },
  carp:        { name: 'Карп зеркальный',     minW: 1.40, maxW: 25.0, trophyW: 18.0, rareW: 23.0, price: 10.5, xp: 390, col: '#c29244', shape: 'mirror', baits: ['boilie', 'pearl', 'worm', 'garlic_dough'] },
  eel:         { name: 'Угорь',               minW: 0.65, maxW: 5.4,  trophyW: 4.0,  rareW: 5.0,  price: 28.0, xp: 520, col: '#3b3e36', shape: 'long',   baits: ['worm', 'bloodworm'] }
};

const TACKLE_DB = {
  tips: [
    { id: 'tip_15', name: '1.5 oz (Зелёный — стояк / Тошня)', color: 0x76ff03, sens: 1.4, stiff: 1.5 },
    { id: 'tip_30', name: '3.0 oz (Оранжевый — Волхов / Дамба)', color: 0xff9100, sens: 1.0, stiff: 0.9 },
    { id: 'tip_50', name: '5.0 oz (Красный — сильное течение Невы)', color: 0xff2a00, sens: 0.7, stiff: 0.5 }
  ],
  cages: [
    { id: 'c_50',  name: 'Кормушка-клетка 50 г', grams: 50, price: 0 },
    { id: 'c_90',  name: 'Кормушка-пуля 90 г', grams: 90, price: 35 },
    { id: 'c_130', name: 'Грунтозацеп 130 г (Нева)', grams: 130, price: 65 },
    { id: 'c_160', name: 'Грунтозацеп 160 г (Экстра)', grams: 160, price: 90 }
  ],
  leaderLengths: [
    { id: 'len_30',  name: '30 см (быстрая подсечка)', cm: 30, stealth: 0.85 },
        { id: 'len_60',  name: '60 см (универсальный)', cm: 60, stealth: 1.0 },
    { id: 'len_100', name: '100 см (осторожный лещ)', cm: 100, stealth: 1.25 },
    { id: 'len_150', name: '150 см (трофейный на струе)', cm: 150, stealth: 1.4 }
  ],
  leaderDiams: [
    { id: 'd_010', name: 'Флюр 0.10 мм (тест 1.8 кг)', mm: 0.10, maxKg: 1.8, stealth: 1.35 },
    { id: 'd_012', name: 'Флюр 0.12 мм (тест 2.6 кг)', mm: 0.12, maxKg: 2.6, stealth: 1.15 },
    { id: 'd_014', name: 'Флюр 0.14 мм (тест 3.5 кг)', mm: 0.14, maxKg: 3.5, stealth: 1.0 },
    { id: 'd_018', name: 'Флюр 0.18 мм (тест 5.4 кг)', mm: 0.18, maxKg: 5.4, stealth: 0.8 }
  ],
  hooks: [
    { id: 'h_16', name: 'Крючок #16 (мелкий: мотыль, плотва)', size: 16, minW: 0.05, maxW: 1.5 },
    { id: 'h_12', name: 'Крючок #12 (средний: лещ, густера)', size: 12, minW: 0.15, maxW: 4.5 },
    { id: 'h_8',  name: 'Крючок #8 (крупный: крупный лещ, язь)', size: 8, minW: 0.40, maxW: 9.0 },
    { id: 'h_4',  name: 'Крючок #4 (карповый: бойлы, трофеи)', size: 4, minW: 1.00, maxW: 25.0 }
  ],
  baits: [
    { id: 'worm',         name: 'Червь навозный', price: 0 },
    { id: 'maggot',       name: 'Опарыш белый', price: 15 },
    { id: 'bloodworm',    name: 'Мотыль крупный', price: 22 },
    { id: 'sandwich',     name: 'Бутерброд (Опарыш + Мотыль)', price: 30 },
    { id: 'pearl',        name: 'Перловка запаренная', price: 12 },
    { id: 'garlic_dough', name: 'Тесто чесночное', price: 18 },
    { id: 'boilie',       name: 'Бойлы Специи 16 мм', price: 45 }
  ],
  mixBases: [
    { id: 'mix_bream',  name: 'База: Лещ Пряный', target: 'bream' },
    { id: 'mix_river',  name: 'База: Речная Струя', target: 'ide' },
    { id: 'mix_black',  name: 'База: Чёрный Лещ (Холод)', target: 'roach' },
    { id: 'mix_carp',   name: 'База: Карп-Карась Сладкий', target: 'carp' }
  ],
  mixAdditives: [
    { id: 'add_none',   name: 'Добавка: Без добавок', bonus: 1.0 },
    { id: 'add_blood',  name: 'Добавка: Кормовой мотыль', bonus: 1.25 },
    { id: 'add_worm',   name: 'Добавка: Рубленый червь', bonus: 1.20 },
    { id: 'add_millet', name: 'Добавка: Пареное пшено', bonus: 1.18 },
    { id: 'add_pellet', name: 'Добавка: Пеллетс 4 мм', bonus: 1.30 }
  ],
  mixAromas: [
    { id: 'ar_coriander', name: 'Арома: Кориандр и специи' },
    { id: 'ar_garlic',    name: 'Арома: Чеснок' },
    { id: 'ar_vanilla',   name: 'Арома: Сладкая ваниль' },
    { id: 'ar_blood',     name: 'Арома: Мотыльный экстракт' }
  ],
  sonars: [
    { id: 'none',       name: 'Рабочая кормушка (без эхолота)', price: 0, palette: 'praktik' },
    { id: 'praktik_8',  name: 'Эхолот «Практик Маяк 8» (Оранжевый шар)', price: 120, palette: 'praktik' },
    { id: 'deeper_pro', name: 'Эхолот «Deeper CHIRP+ 2» (Высокая четкость)', price: 240, palette: 'deeper' },
    { id: 'lowrance_s', name: 'Эхолот «Lowrance Structure» (DownScan)', price: 380, palette: 'lowrance' }
  ]
};

let save = JSON.parse(localStorage.getItem('feeder_vr_final_v1') || 'null') || {
  lvl: 21, xp: 94200, nextXp: 115000, silver: 580.0, feederSkill: 58.4,
  en: 92, hun: 80, hp: 100, comf: 88,
  loc: 'toshnya',
  tip: 'tip_15', cage: 'c_50', lLen: 'len_60', lDiam: 'd_014', hook: 'h_12', bait: 'maggot',
  mixBase: 'mix_bream', mixAdd: 'add_blood', mixAroma: 'ar_coriander',
  activeSonar: 'none',
  ownedCages: ['c_50', 'c_90'], ownedBaits: ['worm', 'maggot', 'pearl'], ownedSonars: ['none', 'praktik_8'],
  net: [], maxW: 0, dayW: 0
};
const persist = () => localStorage.setItem('feeder_vr_final_v1', JSON.stringify(save));
const getWeakestLinkKg = () => Math.min(9.8, (TACKLE_DB.leaderDiams.find(d => d.id === save.lDiam) || TACKLE_DB.leaderDiams[2]).maxKg);

// 4. 360-ПАНОРАМА, РЕАЛЬНАЯ ГИДРОЛОГИЯ ДНА, ПРОТИВОПОЛОЖНЫЙ БЕРЕГ ТОШНИ И КРЕСЛО
const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');

const skyMat = new THREE.MeshBasicMaterial();
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20).scale(-1, 1, 1), skyMat);
scene.add(skyDome);

function buildFallbackSky(L) {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
  const cx = cv.getContext('2d');
  const g = cx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, L.skyTop); g.addColorStop(1, L.skyBot);
  cx.fillStyle = g; cx.fillRect(0, 0, 2048, 1024);
  cx.fillStyle = '#2d422c';
  for (let x = 0; x < 2048; x += 8) {
    const h = 42 + Math.sin(x * 0.015) * 18 + Math.random() * 24;
    cx.fillRect(x, 512 - h, 10, h + 20);
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}

function createSurfaceTex(c1, c2, c3) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const cx = cv.getContext('2d'); cx.fillStyle = c1; cx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) { cx.fillStyle = i % 2 === 0 ? c2 : c3; cx.fillRect(Math.random()*512, Math.random()*512, 3, 3); }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(24, 24);
  tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
const bankTex = createSurfaceTex('#475c35', '#354726', '#5e7348');
const waterNormalTex = createSurfaceTex('#3a6e68', '#4c8780', '#2b5752');

const terrGeo = new THREE.PlaneGeometry(180, 180, 64, 64); terrGeo.rotateX(-Math.PI / 2);
const terrainMesh = new THREE.Mesh(terrGeo, new THREE.MeshStandardMaterial({ map: bankTex, roughness: 0.92 }));
scene.add(terrainMesh);

const waterMat = new THREE.MeshStandardMaterial({ map: waterNormalTex, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.78, depthWrite: false });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(180, 180).rotateX(-Math.PI / 2), waterMat));

const oppositeBankGroup = new THREE.Group();
const oppGrass = new THREE.Mesh(new THREE.BoxGeometry(160, 2.2, 40), new THREE.MeshStandardMaterial({ map: bankTex, roughness: 0.95 }));
oppGrass.position.set(0, 0.3, -50);
oppositeBankGroup.add(oppGrass);
const bushMat = new THREE.MeshStandardMaterial({ color: 0x2b4522, roughness: 0.9 });
for (let x = -55; x <= 55; x += 4.5) {
  const bush = new THREE.Mesh(new THREE.SphereGeometry(2.2 + Math.random()*1.4, 8, 6), bushMat);
  bush.position.set(x, 1.8, -31 + Math.sin(x * 0.12) * 2.5);
  oppositeBankGroup.add(bush);
}
scene.add(oppositeBankGroup);

function getDetailedRiverBed(worldX, worldZ, distMeters, locKey) {
  let depth = 1.0, hardness = 0.4, snag = false, groundType = 'Песок';
  const lateralWave = Math.sin(worldX * 0.11) * 2.8 + Math.cos(worldX * 0.23) * 1.1;
  const d = Math.max(0, distMeters + lateralWave);

  if (locKey === 'volkhov') {
    if (d < 18) { depth = 0.6 + d * 0.12; hardness = 0.28; groundType = 'Заиленный песок'; }
    else if (d < 34) { depth = 2.76 + (d - 18) * 0.06; hardness = 0.55; groundType = 'Плотная глина'; }
    else if (d < 39) { depth = 3.72 + (d - 34) * 0.52; hardness = 0.95; groundType = 'РАКУШЕЧНИК (БРОВКА)'; }
    else { depth = 6.32 + Math.sin(d * 0.2) * 0.35; hardness = 0.65; groundType = 'Русловой ил / галька'; }
  } else if (locKey === 'toshnya') {
    if (d < 5) { depth = 0.5 + d * 0.24; hardness = 0.45; groundType = 'Береговая глина'; }
    else if (d < 20) { depth = 1.7 + (d - 5) * 0.04; hardness = 0.32; groundType = 'Мягкий ил'; }
    else if (d < 26) { const gr = Math.sin(((d - 20) / 6) * Math.PI) * 1.45; depth = 2.3 + gr; hardness = 0.78; groundType = 'РУСЛОВАЯ ГАЛЬКА'; }
    else { depth = Math.max(0.6, 2.3 - (d - 26) * 0.25); hardness = 0.25; groundType = 'Коряжник у того берега'; snag = d > 27; }
  } else if (locKey === 'dam_spb') {
    if (d < 15) { depth = 0.5 + d * 0.27; hardness = 0.98; groundType = 'ГРАНИТНЫЕ ВАЛУНЫ'; snag = d > 6 && d < 14 && Math.cos(worldX * 0.8 + d) > 0.75; }
    else { depth = 4.55 + (d - 15) * 0.015; const sh = Math.sin(worldX*0.25)*Math.cos(d*0.18) > 0.65; hardness = sh ? 0.86 : 0.38; groundType = sh ? 'ПЯТНО РАКУШКИ' : 'Песчаный стол'; }
  } else {
    if (d < 12) { depth = 1.2 + d * 0.14; hardness = 0.68; groundType = 'Плотный песок'; }
    else if (d < 28) { depth = 2.88 + (d - 12) * 0.36; hardness = 0.92; groundType = 'КАМЕНИСТЫЙ СВАЛ'; }
    else { depth = 8.64 + Math.sin(d * 0.35) * 0.45; hardness = 0.85; groundType = 'Каменная гряда'; }
  }
  return { depth: +depth.toFixed(2), hardness, snag, groundType };
}

function applyLocationVisuals(locKey) {
  const L = LOCATIONS[locKey];
  waterMat.color.setHex(L.waterCol);
  oppositeBankGroup.visible = !!L.hasOppositeBank;
  terrainMesh.material.color.setHex((locKey === 'dam_spb' || locKey === 'neva_spb') ? 0x8e9499 : 0xffffff);

  const posAttr = terrGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), z = posAttr.getZ(i);
    if (z >= 0) posAttr.setY(i, Math.min(3.5, z * (locKey === 'dam_spb' ? 0.28 : 0.15)));
    else posAttr.setY(i, -getDetailedRiverBed(x, z, Math.abs(z), locKey).depth);
  }
  posAttr.needsUpdate = true; terrGeo.computeVertexNormals();

  texLoader.load(L.photo,
    (tx) => { tx.colorSpace = THREE.SRGBColorSpace; skyMat.map = tx; skyMat.needsUpdate = true; },
    undefined,
    () => {
      texLoader.load(L.fallbackUrl,
        (tx2) => { tx2.colorSpace = THREE.SRGBColorSpace; skyMat.map = tx2; skyMat.needsUpdate = true; },
        undefined,
        () => { skyMat.map = buildFallbackSky(L); skyMat.needsUpdate = true; }
      );
    }
  );
}

// Фидерное кресло, ноги (сидя), ведро с прикормкой и стойка фидер-арм
const chairGroup = new THREE.Group(); chairGroup.position.set(0, 0.22, 1.6);
const chFrame = new THREE.MeshStandardMaterial({ color: 0x1c1e21, metalness: 0.7, roughness: 0.35 });
const chCloth = new THREE.MeshStandardMaterial({ color: 0x2b3b28, roughness: 0.9 });
const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.50), chCloth); seat.position.y = 0.44;
const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.07), chCloth); back.position.set(0, 0.76, 0.23); back.rotation.x = -0.14;
const bodyGroup = new THREE.Group();
[-0.13, 0.13].forEach(x => {
  const g = new THREE.Group(); g.position.set(x, 0.56, -0.05); g.rotation.x = -Math.PI / 2.2;
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 8), new THREE.MeshStandardMaterial({ color: 0x242e20, roughness: 0.9 })); l.position.y = -0.32;
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.26), new THREE.MeshStandardMaterial({ color: 0x181a18, roughness: 0.6 })); b.position.set(0, -0.65, 0.05);
  g.add(l, b); bodyGroup.add(g);
});
scene.add(bodyGroup);

const stationGroup = new THREE.Group(); stationGroup.position.set(-0.52, 0.22, 1.35);
const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.34, 16), new THREE.MeshStandardMaterial({ color: 0x264d32, roughness: 0.5 })); bucket.position.y = 0.17;
const bFill = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), new THREE.MeshStandardMaterial({ color: 0x7a5c32, roughness: 0.95 })); bFill.rotation.x = -Math.PI/2; bFill.position.y = 0.31;
stationGroup.add(bucket, bFill); scene.add(stationGroup);

const feederArm = new THREE.Group(); feederArm.position.set(0.28, 0.22, 1.35);
const armPost = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 8), chFrame); armPost.position.y = 0.47;
const armRest = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe65100 }));
armRest.position.y = 0.96; armRest.rotation.z = Math.PI;
feederArm.add(armPost, armRest); scene.add(feederArm);

applyLocationVisuals(save.loc);

// 5. КОНТРОЛЛЕРЫ, НАРУЧНЫЕ ЧАСЫ, ХЭВИ-ФИДЕР 200Г, #MOTALKA PRO 5000 И ПОДСАЧЕК
const ctrlR = renderer.xr.getController(0), ctrlL = renderer.xr.getController(1);
rig.add(ctrlR, ctrlL);
[ctrlR, ctrlL].forEach(c => {
  c.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.14), new THREE.MeshStandardMaterial({ color: 0x332c26, roughness: 0.8 })));
  c.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -4)]), new THREE.LineBasicMaterial({ color: 0xa4d65e, transparent: true, opacity: 0.45 })));
});

const inp = { rTrig: 0, lTrig: 0, rGrip: 0, lGrip: 0 };
ctrlR.addEventListener('selectstart', () => { inp.rTrig = 1; onRightDown(); });
ctrlR.addEventListener('selectend',   () => { inp.rTrig = 0; onRightUp(); });
ctrlR.addEventListener('squeezestart',() => inp.rGrip = 1); ctrlR.addEventListener('squeezeend', () => inp.rGrip = 0);
ctrlL.addEventListener('selectstart', () => { inp.lTrig = 1; onLeftDown(); });
ctrlL.addEventListener('selectend',   () => { inp.lTrig = 0; });
ctrlL.addEventListener('squeezestart',() => inp.lGrip = 1); ctrlL.addEventListener('squeezeend', () => inp.lGrip = 0);

// Наручные часы на левом запястье
const watchGroup = new THREE.Group();
watchGroup.position.set(0.01, 0.035, 0.06);
watchGroup.rotation.set(-Math.PI / 2.2, 0, 0.25);
ctrlL.add(watchGroup);

const watchCanvas = document.createElement('canvas'); watchCanvas.width = 256; watchCanvas.height = 256;
const wctx = watchCanvas.getContext('2d');
const watchTex = new THREE.CanvasTexture(watchCanvas); watchTex.colorSpace = THREE.SRGBColorSpace;
const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.009, 20), new THREE.MeshStandardMaterial({ color: 0x3b4248, metalness: 0.85, roughness: 0.25 }));
watchCase.position.y = 0.036;
const watchDial = new THREE.Mesh(new THREE.CircleGeometry(0.021, 20), new THREE.MeshBasicMaterial({ map: watchTex }));
watchDial.rotation.x = -Math.PI / 2; watchDial.position.y = 0.041;
watchGroup.add(watchCase, watchDial);

// Подсачек в левой руке (по нажатию на левый стик)
const netGroup = new THREE.Group(); netGroup.visible = false; ctrlL.add(netGroup);
const netHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 1.45, 8), new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.3, metalness: 0.6 }));
netHandle.rotation.x = -Math.PI / 2; netHandle.position.set(0, 0, -0.72);
const netRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.01, 8, 20), new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.8, roughness: 0.25 }));
netRim.rotation.x = Math.PI / 2; netRim.scale.set(0.88, 1.15, 1); netRim.position.set(0, 0, -1.72);
const netBag = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.42, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f2e24, wireframe: true, transparent: true, opacity: 0.55 }));
netBag.scale.set(0.88, 1, 1.15); netBag.position.set(0, -0.21, -1.72);
netGroup.add(netHandle, netRim, netBag);

// Хэви-фидер 200 г (EVA + пробка, красно-золотой комель, кольца SiC, строй Fast)
const rodGrp = new THREE.Group(); ctrlR.add(rodGrp);
const buttCv = document.createElement('canvas'); buttCv.width = 64; buttCv.height = 512;
const bcx = buttCv.getContext('2d');
const bGrad = bcx.createLinearGradient(0, 512, 0, 0);
bGrad.addColorStop(0.0, '#14171a'); bGrad.addColorStop(0.45, '#b8251e'); bGrad.addColorStop(0.68, '#d4af37'); bGrad.addColorStop(0.88, '#b8251e'); bGrad.addColorStop(1.0, '#181b1f');
bcx.fillStyle = bGrad; bcx.fillRect(0, 0, 64, 512);
const buttTex = new THREE.CanvasTexture(buttCv); buttTex.colorSpace = THREE.SRGBColorSpace;

const evaMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.92 });
const corkMat = new THREE.MeshStandardMaterial({ color: 0xb89264, roughness: 0.85 });
const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.22, metalness: 0.65 });
const tipRedMat = new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x224400, roughness: 0.3 });
const sicMat = new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.85, roughness: 0.2 });

const evaButt = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.017, 0.34, 10), evaMat); evaButt.rotation.x = -Math.PI/2; evaButt.position.set(0, 0.02, 0.02);
const corkGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.0155, 0.16, 10), corkMat); corkGrip.rotation.x = -Math.PI/2; corkGrip.position.set(0, 0.02, -0.23);
const sec1Butt = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0135, 0.72, 10), new THREE.MeshStandardMaterial({ map: buttTex, roughness: 0.25, metalness: 0.45 }));
sec1Butt.rotation.x = -Math.PI/2; sec1Butt.position.set(0, 0.022, -0.85);

const midPivot = new THREE.Group(); midPivot.position.set(0, 0.022, -1.21);
const sec2Mid = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0102, 0.78, 8), carbonMat); sec2Mid.rotation.x = -Math.PI/2; sec2Mid.position.set(0, 0, -0.39);
const upperPivot = new THREE.Group(); upperPivot.position.set(0, 0, -0.78);
const sec3Upper = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0070, 0.68, 8), carbonMat); sec3Upper.rotation.x = -Math.PI/2; sec3Upper.position.set(0, 0, -0.34);
const quiverPivot = new THREE.Group(); quiverPivot.position.set(0, 0, -0.68);
const quiverBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0043, 0.36, 8), carbonMat); quiverBase.rotation.x = -Math.PI/2; quiverBase.position.set(0, 0, -0.18);
const quiverTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0028, 0.28, 8), tipRedMat); quiverTip.rotation.x = -Math.PI/2; quiverTip.position.set(0, 0, -0.50);
quiverPivot.add(quiverBase, quiverTip); upperPivot.add(sec3Upper, quiverPivot); midPivot.add(sec2Mid, upperPivot);
rodGrp.add(evaButt, corkGrip, sec1Butt, midPivot);

function addSicRing(parent, zPos, rad, yOff = 0.022) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.0014, 6, 12), sicMat);
  ring.position.set(0, yOff - rad - 0.004, zPos); parent.add(ring);
}
addSicRing(rodGrp, -0.95, 0.018, 0.022); addSicRing(midPivot, -0.35, 0.013, 0); addSicRing(upperPivot, -0.34, 0.009, 0); addSicRing(quiverPivot, -0.635, 0.0032, 0);

// Катушка @SNASTIZDRASTE #MOTALKA Feeder PRO 5000 (4.9:1)
const reelGrp = new THREE.Group(); reelGrp.position.set(0, -0.015, -0.375);
const gunmetal = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.32, metalness: 0.85 });
const braidLineMat = new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 0.65 });
const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.038, 14), evaMat); rBody.rotation.z = Math.PI/2; rBody.position.set(0, -0.018, 0.015);
const rotorPivot = new THREE.Group(); rotorPivot.position.set(0, -0.016, -0.022);
const rotorCup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.034, 14, 1, true), evaMat); rotorCup.rotation.x = Math.PI/2; rotorCup.material.side = THREE.DoubleSide;
const bailPivot = new THREE.Group(); bailPivot.position.set(0, 0, -0.038);
const bailWire = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0016, 6, 16, Math.PI), gunmetal); bailPivot.add(bailWire); rotorPivot.add(rotorCup, bailPivot);
const spoolCore = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.042, 16), gunmetal); spoolCore.rotation.x = Math.PI/2; spoolCore.position.set(0, -0.016, -0.042);
const lineWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 0.030, 16), braidLineMat); lineWrap.rotation.x = Math.PI/2; lineWrap.position.set(0, -0.016, -0.042);
const dragKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.012, 12), evaMat); dragKnob.rotation.x = Math.PI/2; dragKnob.position.set(0, -0.016, -0.067);
const rHandle = new THREE.Group(); rHandle.position.set(-0.022, -0.018, 0.015);
const crank = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.056, 0.010), gunmetal); crank.position.set(-0.008, 0.024, -0.012); crank.rotation.x = -0.45;
const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), evaMat); knob.position.set(-0.018, 0.048, -0.024);
rHandle.add(crank, knob); reelGrp.add(rBody, rotorPivot, spoolCore, lineWrap, dragKnob, rHandle); rodGrp.add(reelGrp);

// 6. КОРМУШКА, ЭХОЛОТ НА ШТАТИВЕ, МУЛЬТИКОЛОР-ШНУР 0.14 И 3D-РЫБА
const cageMesh = new THREE.Group(); cageMesh.visible = false; scene.add(cageMesh);
const fTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.062, 14, 1, true), gunmetal); fTube.rotation.z = Math.PI/2;
const fPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.056, 12), new THREE.MeshStandardMaterial({ color: 0x6e4f28, roughness: 0.95 })); fPlug.rotation.z = Math.PI/2; fPlug.name = 'feedPlug';
cageMesh.add(fTube, fPlug);

const sonarBall = new THREE.Group(); sonarBall.visible = false; scene.add(sonarBall);
const sonarTopMat = new THREE.MeshStandardMaterial({ color: 0xff5722, roughness: 0.3 });
sonarBall.add(new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), sonarTopMat));

const tripodGroup = new THREE.Group(); tripodGroup.position.set(-0.42, 0.22, 1.18); tripodGroup.rotation.y = 0.55; tripodGroup.visible = false; scene.add(tripodGroup);
const phoneCanvas = document.createElement('canvas'); phoneCanvas.width = 512; phoneCanvas.height = 288;
const pctx = phoneCanvas.getContext('2d'); const phoneTex = new THREE.CanvasTexture(phoneCanvas); phoneTex.colorSpace = THREE.SRGBColorSpace;
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.88, 8), gunmetal); pole.position.y = 0.44;
const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.085), new THREE.MeshBasicMaterial({ map: phoneTex })); pScreen.position.set(0, 0.88, 0.01); pScreen.rotation.x = -0.22;
tripodGroup.add(pole, pScreen);
const sonarScan = Array.from({ length: 72 }, () => ({ depth: 2.0, hardness: 0.4, snag: false, fish: null }));

// Мультиколор-шнур 0.14мм (смена цвета каждые 10 метров)
const LINE_COLS = [0x8bc34a, 0xff6d00, 0x2979ff, 0xf50057, 0xffea00, 0xd50000];
const linePos = new Float32Array(24 * 3), lineCol = new Float32Array(24 * 3);
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3));
const lineMesh = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })); scene.add(lineMesh);

const fish3D = new THREE.Group(); fish3D.visible = false; scene.add(fish3D);
function buildFish(fid, w) {
  fish3D.clear(); const sp = FISH_DB[fid], sc = THREE.MathUtils.clamp(0.45 + Math.pow(w, 0.42) * 0.48, 0.4, 2.3);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const cx = cv.getContext('2d');
  const gr = cx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#1e241b'); gr.addColorStop(0.45, sp.col); gr.addColorStop(1, '#e6e2d3');
  cx.fillStyle = gr; cx.fillRect(0, 0, 512, 256);
  cx.strokeStyle = 'rgba(255,255,255,0.22)'; for (let y = 20; y < 230; y += 16) for (let x = 50; x < 440; x += 18) { cx.beginPath(); cx.arc(x, y, 9, -0.8, 0.8); cx.stroke(); }
  cx.fillStyle = '#f5d76e'; cx.beginPath(); cx.arc(55, 92, 11, 0, Math.PI*2); cx.fill(); cx.fillStyle = '#050505'; cx.beginPath(); cx.arc(53, 92, 6, 0, Math.PI*2); cx.fill();
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.18, metalness: 0.35 });
  const ry = (sp.shape === 'deep' || sp.shape === 'mirror') ? 0.36 : (sp.shape === 'long' ? 0.15 : 0.25);
  const bg = new THREE.SphereGeometry(0.5, 20, 14); bg.scale(1, ry * 2, 0.26);
  const tg = new THREE.ConeGeometry(ry * 0.9, 0.32, 5); tg.rotateZ(Math.PI/2);
  const tl = new THREE.Mesh(tg, mat); tl.position.set(0.56, 0, 0); tl.name = 'tail';
  fish3D.add(new THREE.Mesh(bg, mat), tl); fish3D.scale.setScalar(sc);
}

// 7. ВРЕМЯ СУТОК (1 ЧАС = 10 МИН), ПОГОДА, ИНТЕРФЕЙС РР4 И МЕНЮ
const clockState = { min: 330, weather: 'clear', temp: 15.4 };
const WEATHERS = { clear: { n: 'Ясно', ic: '☀' }, cloudy: { n: 'Облачно', ic: '⛅' }, rain: { n: 'Дождь', ic: '🌧' }, fog: { n: 'Туман', ic: '🌫' } };

const st = { ph: 'idle', chg: 0, fric: 18, rSpd: 0, dist: 0, clip: 0, loaded: false, spotD: 0, spotC: 0, onArm: false, load: 0, biteT: 0, fish: null, reel: false, pAng: 0, clk: 0, menu: false, tab: 'rig', toast: '', toastT: 0, fricPop: 0, scanAcc: 0, biteStyle: 'pull' };
const toast = m => { st.toast = m; st.toastT = 3.2; };
const btns = [];

function makePanel(w, h, pw, ph) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  return { cv, cx: cv.getContext('2d'), tx, m: new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tx, transparent: true })) };
}
const hud = makePanel(1280, 320, 1.15, 0.29); hud.m.material.depthTest = false; hud.m.position.set(0, -0.34, -0.95); hud.m.rotation.x = -0.22; camera.add(hud.m);
const card = makePanel(1280, 768, 1.6, 0.96); card.m.visible = false; scene.add(card.m);
const menu = makePanel(1400, 860, 1.75, 1.08); menu.m.visible = false; scene.add(menu.m);

function drawHUD() {
  const c = hud.cx; c.clearRect(0, 0, 1280, 320);
  c.fillStyle = 'rgba(18,26,22,.72)'; c.beginPath(); c.arc(85, 225, 52, 0, Math.PI*2); c.fill(); c.strokeStyle = '#a4d65e'; c.lineWidth = 7; c.beginPath(); c.arc(85, 225, 48, -Math.PI/2, -Math.PI/2 + Math.PI*2*(save.xp/save.nextXp)); c.stroke();
  c.fillStyle = '#fff'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText(save.lvl, 85, 236);
  c.font = '13px sans-serif'; c.fillStyle = '#cfd8d3'; c.fillText(`Фидер ${save.feederSkill}%`, 85, 256);

  [['⚡', save.en, 178], ['🍴', save.hun, 204], ['❤', save.hp, 230], ['☀', save.comf, 256]].forEach(([ic, v, y]) => {
    c.fillStyle = '#d8e3dc'; c.font = '16px sans-serif'; c.textAlign = 'left'; c.fillText(ic, 152, y + 13);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(178, y, 145, 14);
    c.fillStyle = v > 25 ? '#9cd159' : '#e0533c'; c.fillRect(178, y, 145 * (v / 100), 14);
  });

  const maxKg = getWeakestLinkKg(), lr = Math.min(1, st.load / maxKg);
  c.fillStyle = 'rgba(16,22,19,.78)'; c.fillRect(410, 185, 460, 98);
  c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(428, 200, 424, 18);
  c.fillStyle = lr < 0.65 ? '#8bc34a' : (lr < 0.88 ? '#ffc107' : '#f44336'); c.fillRect(428, 200, 424 * lr, 18);
  c.fillStyle = '#fff'; c.font = 'bold 17px sans-serif'; c.textAlign = 'left';
  c.fillText(`Фрикцион: ${st.fric === 30 ? 'КЛИН' : st.fric} | Катушка: ${Math.round(st.rSpd)}`, 428, 242);
  c.fillStyle = '#a4d65e'; c.fillText(`Дист: ${st.dist.toFixed(1)}м | Клипса: ${st.clip > 0 ? st.clip.toFixed(1)+'м' : 'Нет'} | Закорм: ${Math.round(st.spotC)}%`, 428, 268);

  const tm = Math.floor(clockState.min), hh = String(Math.floor(tm/60)).padStart(2,'0'), mm = String(tm%60).padStart(2,'0'), ws = WEATHERS[clockState.weather];
  c.fillStyle = 'rgba(18,26,22,.72)'; c.fillRect(1020, 18, 235, 44);
  c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif'; c.textAlign = 'right'; c.fillText(`${ws.ic} ${hh}:${mm} | ${clockState.temp.toFixed(1)}°`, 1240, 47);

  c.fillStyle = 'rgba(18,26,22,.78)'; c.fillRect(1135, 130, 100, 32);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(`🐟 ${save.net.length}/100`, 1185, 152);

  if (st.fricPop > 0) {
    c.fillStyle = 'rgba(16,23,19,.88)'; c.beginPath(); c.arc(640, 95, 54, 0, Math.PI*2); c.fill(); c.strokeStyle = st.fric === 30 ? '#ff3d00' : '#a4d65e'; c.lineWidth = 7; c.beginPath(); c.arc(640, 95, 45, Math.PI*0.75, Math.PI*0.75 + Math.PI*1.5*(st.fric/30)); c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 28px sans-serif'; c.fillText(st.fric === 30 ? 'КЛИН' : st.fric, 640, 104);
  } else if (st.toastT > 0) {
    c.fillStyle = 'rgba(104,159,56,.94)'; c.fillRect(310, 20, 660, 44);
    c.fillStyle = '#fff'; c.font = 'bold 19px sans-serif'; c.fillText(st.toast, 640, 49);
  } else if (st.ph === 'chg') {
    c.fillStyle = 'rgba(0,0,0,.78)'; c.fillRect(490, 135, 300, 34);
    c.fillStyle = '#a4d65e'; c.fillRect(494, 139, 292 * st.chg, 26);
  }
  hud.tx.needsUpdate = true;
}

function showCatchCard(f) {
  st.ph = 'card'; st.onArm = false; btns.length = 0;
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const hp = new THREE.Vector3(); camera.getWorldPosition(hp);
  card.m.position.copy(hp).addScaledVector(fwd, 1.55); card.m.position.y = hp.y - 0.05; card.m.lookAt(hp); card.m.visible = true;
  fish3D.visible = true; fish3D.position.copy(card.m.position).addScaledVector(fwd, -0.18); fish3D.position.y += 0.06; fish3D.lookAt(hp); fish3D.rotateY(Math.PI/2);

  const sp = FISH_DB[f.fid], xp = Math.round(f.w * sp.xp * (f.tr ? 1.5 : 1)), relXp = Math.round(xp * 0.35);
  save.feederSkill = Math.min(100, +(save.feederSkill + 0.1).toFixed(1));
  save.xp += xp; if (save.xp >= save.nextXp) { save.lvl++; save.xp -= save.nextXp; save.nextXp = Math.round(save.nextXp * 1.25); }
  save.dayW = +(save.dayW + f.w).toFixed(3);

  const c = card.cx; c.clearRect(0, 0, 1280, 768); c.fillStyle = 'rgba(18,25,22,.82)'; c.fillRect(0, 0, 1280, 768);
  c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = 'bold 42px sans-serif';
  c.fillText(`${f.rr ? '🔷 ' : (f.tr ? '🟩 ' : '✅ ')}${sp.name}`, 640, 72);
  c.fillStyle = '#d0dad4'; c.font = '26px sans-serif'; c.fillText(`${f.w.toFixed(3).replace('.', ',')} кг / ${f.len} см`, 640, 112);
  c.fillStyle = '#a4d65e'; c.font = 'bold 26px sans-serif'; c.fillText(`+${xp} XP  |  Донная ловля: ${save.feederSkill}%`, 640, 615);

  c.strokeStyle = '#fff'; c.lineWidth = 2; c.fillStyle = 'rgba(255,255,255,.12)';
  c.fillRect(390, 675, 230, 58); c.strokeRect(390, 675, 230, 58);
  c.fillRect(660, 675, 230, 58); c.strokeRect(660, 675, 230, 58);
  c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.fillText('В садок', 505, 711); c.fillText('Отпустить', 775, 711);
  card.tx.needsUpdate = true;

  const close = () => { card.m.visible = false; fish3D.visible = false; st.ph = 'idle'; st.fish = null; btns.length = 0; persist(); };
  btns.push(
    { m: card.m, u0: 660/1280, u1: 890/1280, v0: 1-733/768, v1: 1-675/768, fn: () => { save.xp += relXp; close(); } }
  );
}

function toggleMenu(tab = null) {
  if (st.ph === 'card') return;
  st.menu = tab ? true : !st.menu; if (tab) st.tab = tab; menu.m.visible = st.menu;
  if (!st.menu) { btns.length = 0; return; }
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const hp = new THREE.Vector3(); camera.getWorldPosition(hp);
  menu.m.position.copy(hp).addScaledVector(fwd, 1.5); menu.m.position.y = hp.y - 0.05; menu.m.lookAt(hp);
  drawMenu();
}
function addBtn(x, y, w, h, fn) { btns.push({ m: menu.m, u0: x/1400, u1: (x+w)/1400, v0: 1-(y+h)/860, v1: 1-y/860, fn }); }

function drawMenu() {
  btns.length = 0; const c = menu.cx; c.clearRect(0, 0, 1400, 860);
  c.fillStyle = 'rgba(18,26,22,.96)'; c.fillRect(0, 0, 1400, 860);
  c.strokeStyle = '#689f38'; c.lineWidth = 4; c.strokeRect(2, 2, 1396, 856);

  [['rig','ОСНАСТКА И ЭХОЛОТ'],['mix','ПРИКОРМКА'],['net',`САДОК (${save.net.length})`],['market','РЫНОК'],['shop','МАГАЗИН'],['loc','ВОДОЁМЫ']].forEach(([id, lb], i) => {
    const x = 25 + i * 185; c.fillStyle = st.tab === id ? '#689f38' : '#2c3b33'; c.fillRect(x, 22, 175, 52);
    c.fillStyle = '#fff'; c.font = 'bold 17px sans-serif'; c.textAlign = 'center'; c.fillText(lb, x + 87, 55);
    addBtn(x, 22, 175, 52, () => { st.tab = id; drawMenu(); });
  });
  c.fillStyle = '#e0e8e3'; c.font = 'bold 22px sans-serif'; c.textAlign = 'right'; c.fillText(`🪙 ${save.silver.toFixed(2)} сер.`, 1300, 56);
  c.fillStyle = '#b84235'; c.fillRect(1325, 22, 52, 52); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('✕', 1351, 56);
  addBtn(1325, 22, 52, 52, () => toggleMenu());

  c.textAlign = 'left';
  if (st.tab === 'rig') {
    c.fillStyle = '#a4d65e'; c.font = 'bold 19px sans-serif'; c.fillText('Квивертип и Эхолот на штативе:', 35, 110);
    TACKLE_DB.tips.forEach((t, i) => {
      const y = 122 + i * 44, eq = save.tip === t.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(35, y, 620, 38);
      c.fillStyle = '#fff'; c.font = '17px sans-serif'; c.fillText(`${eq ? '✔ ' : ''}${t.name}`, 48, y + 25);
      addBtn(35, y, 620, 38, () => { save.tip = t.id; tipRedMat.color.setHex(t.color); persist(); drawMenu(); });
    });
    TACKLE_DB.sonars.filter(s => save.ownedSonars.includes(s.id)).forEach((s, i) => {
      const y = 265 + i * 44, eq = save.activeSonar === s.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(35, y, 620, 38);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '📡 ' : ''}${s.name}`, 48, y + 25);
      addBtn(35, y, 620, 38, () => { save.activeSonar = s.id; resetTackle(); persist(); drawMenu(); });
    });
    c.fillStyle = '#a4d65e'; c.fillText('Насадка:', 35, 465);
    TACKLE_DB.baits.filter(b => save.ownedBaits.includes(b.id)).forEach((b, i) => {
      const y = 478 + i * 44, eq = save.bait === b.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(35, y, 620, 38);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '✔ ' : ''}${b.name}`, 48, y + 25);
      addBtn(35, y, 620, 38, () => { save.bait = b.id; persist(); drawMenu(); });
    });

    c.fillStyle = '#a4d65e'; c.fillText('Длина и диаметр поводка / Крючок:', 700, 110);
    TACKLE_DB.leaderLengths.forEach((l, i) => {
      const y = 122 + i * 44, eq = save.lLen === l.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(700, y, 660, 38);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '✔ ' : ''}${l.name}`, 715, y + 25);
      addBtn(700, y, 660, 38, () => { save.lLen = l.id; persist(); drawMenu(); });
    });
    TACKLE_DB.leaderDiams.forEach((d, i) => {
      const y = 315 + i * 44, eq = save.lDiam === d.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(700, y, 660, 38);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '✔ ' : ''}${d.name}`, 715, y + 25);
      addBtn(700, y, 660, 38, () => { save.lDiam = d.id; persist(); drawMenu(); });
    });
    TACKLE_DB.hooks.forEach((h, i) => {
      const y = 510 + i * 44, eq = save.hook === h.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(700, y, 660, 38);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '✔ ' : ''}${h.name}`, 715, y + 25);
      addBtn(700, y, 660, 38, () => { save.hook = h.id; persist(); drawMenu(); });
    });
  } else if (st.tab === 'mix') {
    c.fillStyle = '#a4d65e'; c.font = 'bold 20px sans-serif'; c.fillText('Основа и добавки:', 35, 115);
    TACKLE_DB.mixBases.forEach((mb, i) => {
      const y = 130 + i * 50, eq = save.mixBase === mb.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(35, y, 620, 42);
      c.fillStyle = '#fff'; c.font = '18px sans-serif'; c.fillText(`${eq ? '✔ ' : ''}${mb.name}`, 48, y + 28);
      addBtn(35, y, 620, 42, () => { save.mixBase = mb.id; persist(); drawMenu(); });
    });
    TACKLE_DB.mixAdditives.forEach((ad, i) => {
      const y = 360 + i * 50, eq = save.mixAdd === ad.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(35, y, 620, 42);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '✔ ' : ''}${ad.name}`, 48, y + 28);
      addBtn(35, y, 620, 42, () => { save.mixAdd = ad.id; persist(); drawMenu(); });
    });
    TACKLE_DB.mixAromas.forEach((ar, i) => {
      const y = 130 + i * 50, eq = save.mixAroma === ar.id;
      c.fillStyle = eq ? '#3d5932' : '#2a3630'; c.fillRect(700, y, 660, 42);
      c.fillStyle = '#fff'; c.fillText(`${eq ? '✔ ' : ''}${ar.name}`, 715, y + 28);
      addBtn(700, y, 660, 42, () => { save.mixAroma = ar.id; persist(); drawMenu(); });
    });
    c.fillStyle = '#689f38'; c.fillRect(700, 400, 660, 72); c.fillStyle = '#fff'; c.font = 'bold 21px sans-serif';
    c.fillText('🥣 ЗАМЕШАТЬ ПРИКОРМКУ И НАБИТЬ КОРМУШКУ', 745, 444);
    addBtn(700, 400, 660, 72, () => { st.loaded = true; fPlug.visible = true; sfx('click'); toast('Кормушка набита!'); toggleMenu(); });
  } else if (st.tab === 'net') {
    save.net.slice(-10).reverse().forEach((f, i) => {
      const y = 120 + i * 60; c.fillStyle = '#2a3630'; c.fillRect(35, y, 1325, 52);
      c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.fillText(`${FISH_DB[f.fid].name} — ${f.w.toFixed(3)} кг`, 55, y + 34);
    });
  } else if (st.tab === 'market') {
    const sum = save.net.reduce((a, f) => a + f.w * FISH_DB[f.fid].price * (f.rr ? 2.5 : (f.tr ? 1.6 : 1)), 0);
    c.fillStyle = '#a4d65e'; c.font = 'bold 30px sans-serif'; c.fillText(`Рыбный рынок: ${sum.toFixed(2)} сер.`, 35, 160);
    c.fillStyle = '#689f38'; c.fillRect(35, 210, 440, 72); c.fillStyle = '#fff'; c.font = 'bold 24px sans-serif'; c.fillText('💰 ПРОДАТЬ ВСЁ', 115, 255);
    addBtn(35, 210, 440, 72, () => { if (!save.net.length) return; save.silver = +(save.silver + sum).toFixed(2); save.net = []; toast(`+${sum.toFixed(2)} сер.`); persist(); drawMenu(); });
  } else if (st.tab === 'shop') {
    const list = [
      ...TACKLE_DB.sonars.filter(x => x.price > 0).map(x => ({ ...x, k: 'sonar' })),
      ...TACKLE_DB.cages.filter(x => x.price > 0).map(x => ({ ...x, k: 'cage' })),
      ...TACKLE_DB.baits.filter(x => x.price > 0).map(x => ({ ...x, k: 'bait' }))
    ];
    list.slice(0, 10).forEach((it, i) => {
      const y = 115 + i * 66, own = it.k === 'sonar' ? save.ownedSonars.includes(it.id) : (it.k === 'cage' ? save.ownedCages.includes(it.id) : save.ownedBaits.includes(it.id));
      c.fillStyle = '#2a3630'; c.fillRect(35, y, 1325, 56);
      c.fillStyle = '#fff'; c.font = '19px sans-serif'; c.fillText(it.name, 55, y + 35);
      c.fillStyle = own ? '#8fa398' : '#a4d65e'; c.textAlign = 'right'; c.fillText(own ? 'КУПЛЕНО' : `${it.price} сер.`, 1335, y + 35); c.textAlign = 'left';
      if (!own) addBtn(35, y, 1325, 56, () => {
        if (save.silver < it.price) { toast('Мало серебра!'); return; }
        save.silver = +(save.silver - it.price).toFixed(2);
        if (it.k === 'sonar') save.ownedSonars.push(it.id); else if (it.k === 'cage') save.ownedCages.push(it.id); else save.ownedBaits.push(it.id);
        toast(`Куплено: ${it.name}`); persist(); drawMenu();
      });
    });
  } else if (st.tab === 'loc') {
    Object.entries(LOCATIONS).forEach(([k, L], i) => {
      const y = 130 + i * 135; c.fillStyle = save.loc === k ? '#3d5932' : '#2a3630'; c.fillRect(35, y, 1325, 110);
      c.fillStyle = '#fff'; c.font = 'bold 25px sans-serif'; c.fillText(`${save.loc === k ? '📍 ' : ''}${L.name}`, 60, y + 45);
      c.fillStyle = '#cfd8d3'; c.font = '19px sans-serif'; c.fillText(`Течение: ${Math.round(L.flowSpeed*100)}% | Кормушка от ${L.minFeederG} г`, 60, y + 84);
      addBtn(35, y, 1325, 110, () => { save.loc = k; st.spotC = 0; applyLocationVisuals(k); toast(`Водоём: ${L.name}`); persist(); drawMenu(); });
    });
  }
  menu.tx.needsUpdate = true;
}

// 8. ЗАБРОС, ЭХОЛОТ НА ШТАТИВЕ, ПОДСАЧЕК И ВЫВАЖИВАНИЕ
const ray = new THREE.Raycaster(), mat4 = new THREE.Matrix4();
function hitRay(ctrl) {
  mat4.identity().extractRotation(ctrl.matrixWorld); ray.ray.origin.setFromMatrixPosition(ctrl.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(mat4);
  if (btns.length) {
    const h = ray.intersectObjects([...new Set(btns.map(b => b.m))]);
    if (h.length && h.uv) {
      const { x: u, y: v } = h.uv;
      for (const b of btns) if (b.m === h.object && u >= b.u0 && u <= b.u1 && v >= b.v0 && v <= b.v1) { sfx('click'); b.fn(); return true; }
    }
  }
  return false;
}

function resetTackle() { st.ph = 'idle'; st.load = 0; st.rSpd = 0; st.dist = 0; st.onArm = false; cageMesh.visible = sonarBall.visible = fish3D.visible = false; midPivot.rotation.x = upperPivot.rotation.x = quiverPivot.rotation.x = 0; }
function onRightDown() {
  if (hitRay(ctrlR) || st.menu || st.ph === 'card') return;
  if (st.ph === 'idle') { st.ph = 'chg'; st.chg = 0.15; bailPivot.rotation.x = Math.PI * 0.45; }
  else if (st.ph === 'bite') {
    fish3D.position.copy(cageMesh.position); fish3D.position.y = -0.8; toast(`Подсечка! ${FISH_DB[st.fish.fid].name}`);
  } else if (st.ph === 'cast') { resetTackle(); toast('Снасть вымотана'); }
}
function onRightUp() {
  if (st.ph !== 'chg') return;
  let d = 10 + st.chg * 45;
  if (LOCATIONS[save.loc].hasOppositeBank && d > 29.5) d = 29.5;
  if (st.clip > 0 && d > st.clip) { d = st.clip; toast(`Удар в клипсу: ${d.toFixed(1)} м!`); }
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
  const targetPt = rig.position.clone().addScaledVector(dir, d);
  const bed = getDetailedRiverBed(targetPt.x, targetPt.z, d, save.loc);

  st.dist = d; st.ph = 'cast'; sfx('whoosh'); setTimeout(() => sfx('splash'), 220);

  if (save.activeSonar !== 'none') {
    sonarBall.position.set(targetPt.x, 0.01, targetPt.z); sonarBall.visible = true;
    toast(`Эхолот заброшен на ${d.toFixed(1)} м — крутите катушку для сканирования дна`);
  } else {
    cageMesh.position.set(targetPt.x, -bed.depth + 0.03, targetPt.z); cageMesh.visible = true;
    if (st.loaded) {
      st.loaded = false; fPlug.visible = false;
      if (Math.abs(d - st.spotD) <= 2.5) st.spotC = Math.min(100, st.spotC + 35);
      else { st.spotD = d; st.spotC = 35; }
      toast(`Закорм на ${d.toFixed(1)} м (${bed.groundType}) — Закорм: ${Math.round(st.spotC)}%`);
    }
    const bonus = (st.spotC > 15 && Math.abs(d - st.spotD) <= 2.5) ? 0.55 : 1.0;
    st.biteT = (3.5 + Math.random() * 5.0) * bonus;
  }
}
function onLeftDown() {
  if (hitRay(ctrlL)) return;
  if (st.ph === 'cast' || st.ph === 'bite') { st.onArm = !st.onArm; toast(st.onArm ? 'Фидер на стойке' : 'Фидер в руке'); }
}
function spawnFish() {
  const L = LOCATIONS[save.loc]; let pool = L.fish.filter(id => FISH_DB[id].baits.includes(save.bait));
  if (!pool.length) pool = L.fish;
  const fid = pool[Math.floor(Math.random() * pool.length)], sp = FISH_DB[fid];
  const hookObj = TACKLE_DB.hooks.find(h => h.id === save.hook) || TACKLE_DB.hooks[1];
  const minW = Math.max(sp.minW, hookObj.minW * 0.5), maxW = Math.min(sp.maxW, hookObj.maxW);
  const w = +(minW + Math.pow(Math.random(), 2.0) * Math.max(0.1, maxW - minW)).toFixed(3);
  st.biteStyle = (fid === 'bream' && Math.random() < 0.45) ? 'dropback' : (fid === 'roach' ? 'tremor' : 'pull');
  return { fid, w, len: Math.round(22 + Math.pow(w, 0.38)*32), tr: w >= sp.trophyW, rr: w >= sp.rareW, stam: 100, pull: w * (0.85 + Math.random()*0.4) };
}

// 9. ГЛАВНЫЙ ЦИКЛ QUEST 3S (72-90 FPS)
const clock = new THREE.Clock(), tipW = new THREE.Vector3(), rw = new THREE.Vector3(), netW = new THREE.Vector3(), tmpCol = new THREE.Color();
let cd = 0, stkTrack = false, stkAng = 0, stkAcc = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), el = clock.getElapsedTime();
  if (st.toastT > 0) st.toastT -= dt; if (cd > 0) cd -= dt; if (st.fricPop > 0) st.fricPop -= dt;
  if (st.spotC > 0) st.spotC = Math.max(0, st.spotC - dt * 0.4);
  waterNormalTex.offset.set(el * 0.03 * LOCATIONS[save.loc].flowSpeed, el * 0.015);

  clockState.min = (clockState.min + dt * 0.1) % 1440;
  const hr = clockState.min / 60;
  clockState.temp = +(11.5 + Math.sin(((hr - 4)/24)*Math.PI*2)*5.5).toFixed(1);
  tipRedMat.emissiveIntensity = (hr >= 21 || hr < 4.5) ? 2.2 : 0.35;

  const tm = Math.floor(clockState.min);
  wctx.fillStyle = (hr >= 21 || hr < 4.5) ? '#0e241b' : '#161b1e'; wctx.fillRect(0, 0, 256, 256);
  wctx.fillStyle = '#fff'; wctx.font = 'bold 54px monospace'; wctx.textAlign = 'center';
  wctx.fillText(`${String(Math.floor(tm/60)).padStart(2,'0')}:${String(tm%60).padStart(2,'0')}`, 128, 136);
  wctx.fillStyle = '#a4d65e'; wctx.font = 'bold 20px sans-serif'; wctx.fillText(`${WEATHERS[clockState.weather].ic} ${clockState.temp}°C`, 128, 178);
  watchTex.needsUpdate = true;

  const ses = renderer.xr.getSession();
  if (ses) for (const s of ses.inputSources) if (s.gamepad) {
    const gp = s.gamepad;
    if (gp.buttons[5]?.pressed && cd <= 0) { cd = 0.4; toggleMenu(); }
    if (s.handedness === 'right') {
      if (gp.buttons[3]?.pressed && cd <= 0 && st.dist > 2) {
        cd = 0.45; st.clip = st.clip > 0 ? 0 : st.dist; sfx('bail_snap');
        toast(st.clip > 0 ? `Клипса: ${st.clip.toFixed(1)} м` : 'Клипса снята');
      }
      const ax = gp.axes[2] || 0, ay = gp.axes[3] || 0;
      if (Math.hypot(ax, ay) > 0.55) {
        const ang = Math.atan2(ay, ax);
        if (stkTrack) {
          let da = ang - stkAng; if (da > Math.PI) da -= Math.PI*2; if (da < -Math.PI) da += Math.PI*2;
          stkAcc += da;
          if (Math.abs(stkAcc) >= 0.36) {
            const steps = Math.trunc(stkAcc / 0.36); stkAcc -= steps * 0.36;
            st.fric = THREE.MathUtils.clamp(st.fric + steps, 1, 30); st.fricPop = 2.0; sfx('click');
            dragKnob.rotation.z += steps * 0.25;
          }
        }
        stkAng = ang; stkTrack = true;
      } else { stkTrack = false; stkAcc = 0; }
    } else if (s.handedness === 'left') {
      if (gp.buttons[3]?.pressed && cd <= 0) {
        cd = 0.45; netGroup.visible = !netGroup.visible; sfx('click');
        toast(netGroup.visible ? 'Подсачек в левой руке' : 'Подсачек убран');
      }
    }
  }

  const rPos = new THREE.Vector3(); ctrlR.getWorldPosition(rPos);
  if (st.ph === 'idle' && !st.loaded && save.activeSonar === 'none' && rPos.distanceTo(stationGroup.position) < 0.55) {
    st.loaded = true; fPlug.visible = true; sfx('click'); toast('Кормушка набита из ведра!');
  }

  if (st.onArm) {
    rodGrp.parent !== scene && scene.attach(rodGrp);
    rodGrp.position.lerp(new THREE.Vector3(feederArm.position.x, feederArm.position.y + 0.96, feederArm.position.z + 0.25), 0.2);
    rodGrp.rotation.set(0.28, 0, 0);
  } else if (rodGrp.parent !== ctrlR) { ctrlR.attach(rodGrp); rodGrp.position.set(0, 0, 0); rodGrp.rotation.set(0, 0, 0); }

  reelGrp.getWorldPosition(rw);
  const lrPos = rig.worldToLocal(rw.clone());
  if (inp.lGrip && !netGroup.visible && ctrlL.position.distanceTo(lrPos) < 0.28 && !st.onArm) {
    const ang = Math.atan2(ctrlL.position.y - lrPos.y, ctrlL.position.z - lrPos.z);
    if (st.reel) {
      let da = ang - st.pAng; if (da > Math.PI) da -= Math.PI*2; if (da < -Math.PI) da += Math.PI*2;
      st.rSpd = THREE.MathUtils.lerp(st.rSpd, THREE.MathUtils.clamp((Math.abs(da)/dt)*4.5, 0, 50), 0.25);
      rHandle.rotation.x += da; rotorPivot.rotation.z += da * 4.9;
      if (bailPivot.rotation.x > 0) { bailPivot.rotation.x = 0; sfx('bail_snap'); }
    }
    st.pAng = ang; st.reel = true;
  } else { st.reel = false; st.rSpd = THREE.MathUtils.lerp(st.rSpd, 0, 0.15); }

  tripodGroup.visible = save.activeSonar !== 'none';
  if (tripodGroup.visible) {
    if (st.ph === 'cast' && st.rSpd > 1.5) {
      st.scanAcc += (st.rSpd / 50) * 2.4 * dt;
      if (st.scanAcc >= 0.6) {
        st.scanAcc = 0;
        const bed = getDetailedRiverBed(sonarBall.position.x, sonarBall.position.z, st.dist, save.loc);
        sonarScan.shift();
        sonarScan.push({ depth: bed.depth, hardness: bed.hardness, snag: bed.snag, fish: Math.random() < (bed.hardness > 0.75 ? 0.3 : 0.08) ? (0.3 + Math.random()*0.8) : null });
      }
    }
    pctx.fillStyle = '#05141c'; pctx.fillRect(0, 0, 512, 288);
    sonarScan.forEach((pt, i) => {
      const x = i * (512 / 72), by = Math.min(280, (pt.depth / 10.5) * 265 + 18);
      pctx.fillStyle = pt.hardness > 0.75 ? '#ffd54f' : '#29b6f6'; pctx.fillRect(x, by, 8, 288 - by);
      if (pt.fish) {
        pctx.strokeStyle = '#ff3d00'; pctx.lineWidth = 3; pctx.beginPath();
        pctx.arc(x + 4, Math.max(24, by - pt.fish * 25), 6, Math.PI*1.15, Math.PI*1.85); pctx.stroke();
      }
    });
    const cur = sonarScan[sonarScan.length - 1];
    pctx.fillStyle = '#fff'; pctx.font = 'bold 28px monospace'; pctx.textAlign = 'left'; pctx.fillText(`${cur.depth.toFixed(1)} м | ${st.dist.toFixed(1)} м`, 12, 36);
    phoneTex.needsUpdate = true;
  }

  const L = LOCATIONS[save.loc], cageObj = TACKLE_DB.cages.find(c => c.id === save.cage) || TACKLE_DB.cages[0];
  const flowBend = Math.min(0.45, (L.flowSpeed * 80 / cageObj.grams) * 0.16);
  const setRodBend = (ratio, biteRad = 0) => {
    midPivot.rotation.x = -ratio * 0.14; upperPivot.rotation.x = -ratio * 0.28; quiverPivot.rotation.x = -ratio * 0.58 + biteRad;
  };

  if (st.ph === 'chg') st.chg = Math.min(1, st.chg + dt * 0.85);
  else if (st.ph === 'cast') {
    setRodBend(flowBend);
    const activeObj = save.activeSonar !== 'none' ? sonarBall : cageMesh;
    if (st.rSpd > 1 && !st.onArm) {
      const pull = (st.rSpd / 50) * 2.4 * dt; st.dist = Math.max(2, st.dist - pull);
      const dp = new THREE.Vector3().subVectors(rig.position, activeObj.position).setY(0).normalize();
      activeObj.position.addScaledVector(dp, pull);
      if (st.dist <= 2.5) { resetTackle(); toast('Снасть у берега'); }
    }
    if (save.activeSonar === 'none') {
      st.biteT -= dt;
      if (st.biteT <= 0) {
        st.ph = 'bite'; st.fish = spawnFish(); st.biteT = 6.5; sfx('bell');
        toast('ПОКЛЁВКА НА ФИДЕР! Подсекайте!');
        ses?.inputSources.forEach(s => s.gamepad?.hapticActuators?.[0]?.pulse(0.75, 260));
      }
    }
  } else if (st.ph === 'bite') {
    const bRad = st.biteStyle === 'dropback' ? 0.25 : -Math.abs(Math.sin(el * (st.biteStyle === 'tremor' ? 32 : 12))) * 0.35;
    setRodBend(flowBend, bRad);
    st.biteT -= dt;
    if (st.biteT <= 0) { st.ph = 'cast'; st.biteT = 4 + Math.random()*4; toast('Рыба сошла'); }
  } else if (st.ph === 'fight' && st.fish) {
    const f = st.fish, maxKg = getWeakestLinkKg();
    f.stam = Math.max(12, f.stam - dt * 3.2);
    const pull = f.pull * (f.stam / 100) * (Math.sin(el * 3.0) > 0.4 ? 1.4 : 0.7);
    const lim = st.fric === 30 ? Infinity : (st.fric / 29) * maxKg, tot = pull + st.rSpd * 0.045;
    setRodBend(Math.min(1.1, tot / maxKg));

    if (tot > lim) {
      if (st.clk >= 1) { st.clk = 0; sfx('click'); }
    } else {
      st.load = tot; if (st.rSpd > 2) st.dist = Math.max(1.2, st.dist - (st.rSpd / 50) * 2.5 * dt);
    }

    if (st.load > maxKg) { sfx('splash'); toast('ОБРЫВ ПОВОДКА! Ослабьте фрикцион!'); resetTackle(); }
    else if (st.dist <= 2.3) { cageMesh.visible = false; st.load = 0; showCatchCard(f); }
    else {
      const dp = new THREE.Vector3().subVectors(rig.position, fish3D.position).setY(0).normalize();
      const sw = new THREE.Vector3(-dp.z, 0, dp.x).multiplyScalar(Math.sin(el * 2.2) * 1.6 * dt);
      const tp = rig.position.clone().addScaledVector(dp, -st.dist).add(sw); tp.y = st.dist < 6 ? -0.25 : -1.2;
      fish3D.position.lerp(tp, 0.14); fish3D.lookAt(rig.position.x, tp.y, rig.position.z); fish3D.rotateY(Math.PI/2);
      const tl = fish3D.getObjectByName('tail'); if (tl) tl.rotation.y = Math.sin(el * 18) * 0.48;
      cageMesh.position.copy(fish3D.position);

      if (netGroup.visible && st.dist <= 3.4) {
        netRim.getWorldPosition(netW);
        if (netW.distanceTo(fish3D.position) < 0.65) {
          sfx('splash'); netGroup.visible = false; cageMesh.visible = false; st.load = 0; showCatchCard(f);
        }
      }
    }
  } else if (st.ph === 'card') {
    const tl = fish3D.getObjectByName('tail'); if (tl) tl.rotation.y = Math.sin(el * 10) * 0.25;
  }

  const endObj = save.activeSonar !== 'none' ? sonarBall : cageMesh;
  if (endObj.visible) {
    lineMesh.visible = true; tipW.set(0, 0, -0.64); quiverPivot.localToWorld(tipW);
    const sag = Math.max(0.02, 0.45 / (1 + st.load * 2.5));
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      linePos[i*3]   = THREE.MathUtils.lerp(tipW.x, endObj.position.x, t);
      linePos[i*3+1] = THREE.MathUtils.lerp(tipW.y, endObj.position.y, t) - Math.sin(t * Math.PI) * sag;
      linePos[i*3+2] = THREE.MathUtils.lerp(tipW.z, endObj.position.z, t);
      tmpCol.setHex(LINE_COLS[Math.floor((t * st.dist) / 10) % LINE_COLS.length]);
      lineCol[i*3] = tmpCol.r; lineCol[i*3+1] = tmpCol.g; lineCol[i*3+2] = tmpCol.b;
    }
    braidLineMat.color.setHex(LINE_COLS[Math.floor(st.dist / 10) % LINE_COLS.length]);
    lineGeo.attributes.position.needsUpdate = true; lineGeo.attributes.color.needsUpdate = true;
  } else lineMesh.visible = false;

  if (Math.floor(el * 60) % 3 === 0) drawHUD();
  renderer.render(scene, camera);
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
