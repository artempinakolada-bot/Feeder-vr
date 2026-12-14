const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x8fb3c9, 0.005);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 300);
const rig = new THREE.Group();
rig.position.set(0, 0.22, 1.6);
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
    vrBtn.textContent = ok ? 'ENTER VR' : 'ОТКРОЙТЕ В META QUEST BROWSER';
    if (ok) vrBtn.onclick = async () => {
      const ses = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      renderer.xr.setSession(ses);
      document.getElementById('overlay').style.display = 'none';
    };
  });
} else {
  vrBtn.textContent = 'ОТКРОЙТЕ В META QUEST BROWSER';
}

const hemiLight = new THREE.HemisphereLight(0xe6f2ff, 0x3b4a30, 1.15);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff4dc, 1.05);
sunLight.position.set(40, 65, 30);
scene.add(sunLight);

const actx = new (window.AudioContext || window.webkitAudioContext)();
let envAudioStarted = false;
function initEnvironmentAudio() {
  if (envAudioStarted) return;
  if (actx.state === 'suspended') actx.resume();
  envAudioStarted = true;
  const bufLen = actx.sampleRate * 4, buf = actx.createBuffer(1, bufLen, actx.sampleRate), data = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufLen; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = ((lastOut + 0.03 * white) / 1.03) * 0.18;
    lastOut = data[i] / 0.18;
  }
  const noiseSrc = actx.createBufferSource(); noiseSrc.buffer = buf; noiseSrc.loop = true;
  const waveFilter = actx.createBiquadFilter(); waveFilter.type = 'lowpass'; waveFilter.frequency.value = 320;
  const lfo = actx.createOscillator(); lfo.frequency.value = 0.18;
  const lfoGain = actx.createGain(); lfoGain.gain.value = 140;
  lfo.connect(lfoGain); lfoGain.connect(waveFilter.frequency);
  const envGain = actx.createGain(); envGain.gain.value = 0.28;
  noiseSrc.connect(waveFilter); waveFilter.connect(envGain); envGain.connect(actx.destination);
  noiseSrc.start(); lfo.start();
  setInterval(() => {
    if (actx.state !== 'running') return;
    const t = actx.currentTime, isBigWater = save.loc === 'dam_spb' || save.loc === 'neva_spb';
    const osc = actx.createOscillator(), g = actx.createGain(); osc.connect(g); g.connect(actx.destination);
    osc.type = 'sine';
    if (isBigWater) {
      osc.frequency.setValueAtTime(1450, t); osc.frequency.exponentialRampToValueAtTime(2100, t + 0.12); osc.frequency.exponentialRampToValueAtTime(980, t + 0.45);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.start(t); osc.stop(t + 0.5);
    } else {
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
    gain.gain.setValueAtTime(0.08, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024); osc.start(t); osc.stop(t + 0.025);
  } else if (type === 'bail_snap') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(1800, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
    gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05); osc.start(t); osc.stop(t + 0.055);
  } else if (type === 'whoosh') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(180, t); osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28); osc.start(t); osc.stop(t + 0.29);
  } else if (type === 'splash') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(42, t + 0.32);
    gain.gain.setValueAtTime(0.24, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34); osc.start(t); osc.stop(t + 0.35);
  } else if (type === 'bell') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(2800, t); osc.frequency.setValueAtTime(3550, t + 0.06);
    gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32); osc.start(t); osc.stop(t + 0.33);
  }
}

const LOCATIONS = {
  toshnya:  { name: 'Р. Тошня (Изгиб 30м)',    photo: './photos/toshnya.jpg', flowSpeed: 0.35, minFeederG: 40,  hasOppositeBank: true,  skyTop: '#7fa8c9', skyBot: '#e3ede6', waterCol: 0x1e382d, fish: ['bream', 'roach', 'dace', 'white_bream', 'perch', 'crucian_s'] },
  volkhov:  { name: 'Р. Волхов (Бровка 34м)',  photo: './photos/volkhov.jpg', flowSpeed: 0.65, minFeederG: 80,  hasOppositeBank: false, skyTop: '#6b9ac4', skyBot: '#d9e6f0', waterCol: 0x224f4a, fish: ['bream', 'white_bream', 'blue_bream', 'ide', 'roach', 'perch'] },
  dam_spb:  { name: 'Дамба Финского залива',   photo: './photos/dam.jpg',     flowSpeed: 0.20, minFeederG: 50,  hasOppositeBank: false, skyTop: '#8aa4b8', skyBot: '#dce3e8', waterCol: 0x294d5c, fish: ['bream', 'crucian_s', 'white_bream', 'roach', 'rudd', 'carp'] },
  neva_spb: { name: 'Р. Нева (Свал 42м)',      photo: './photos/neva.jpg',    flowSpeed: 1.00, minFeederG: 120, hasOppositeBank: false, skyTop: '#708fa6', skyBot: '#cfd9e0', waterCol: 0x1c3f4d, fish: ['bream', 'vimba', 'ide', 'white_bream', 'roach', 'eel'] }
};

function initEnvironmentAudio() {
  if (envAudioStarted) return;
  if (actx.state === 'suspended') actx.resume();
  envAudioStarted = true;
  const bufLen = actx.sampleRate * 4, buf = actx.createBuffer(1, bufLen, actx.sampleRate), data = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufLen; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = ((lastOut + 0.03 * white) / 1.03) * 0.18;
    lastOut = data[i] / 0.18;
  }
  const noiseSrc = actx.createBufferSource(); noiseSrc.buffer = buf; noiseSrc.loop = true;
  const waveFilter = actx.createBiquadFilter(); waveFilter.type = 'lowpass'; waveFilter.frequency.value = 320;
  const lfo = actx.createOscillator(); lfo.frequency.value = 0.18;
  const lfoGain = actx.createGain(); lfoGain.gain.value = 140;
  lfo.connect(lfoGain); lfoGain.connect(waveFilter.frequency);
  const envGain = actx.createGain(); envGain.gain.value = 0.28;
  noiseSrc.connect(waveFilter); waveFilter.connect(envGain); envGain.connect(actx.destination);
  noiseSrc.start(); lfo.start();
  setInterval(() => {
    if (actx.state !== 'running') return;
    const t = actx.currentTime, isBigWater = save.loc === 'dam_spb' || save.loc === 'neva_spb';
    const osc = actx.createOscillator(), g = actx.createGain(); osc.connect(g); g.connect(actx.destination);
    osc.type = 'sine';
    if (isBigWater) {
      osc.frequency.setValueAtTime(1450, t); osc.frequency.exponentialRampToValueAtTime(2100, t + 0.12); osc.frequency.exponentialRampToValueAtTime(980, t + 0.45);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.start(t); osc.stop(t + 0.5);
    } else {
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
    gain.gain.setValueAtTime(0.08, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024); osc.start(t); osc.stop(t + 0.025);
  } else if (type === 'bail_snap') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(1800, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
    gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05); osc.start(t); osc.stop(t + 0.055);
  } else if (type === 'whoosh') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(180, t); osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28); osc.start(t); osc.stop(t + 0.29);
  } else if (type === 'splash') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(42, t + 0.32);
    gain.gain.setValueAtTime(0.24, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34); osc.start(t); osc.stop(t + 0.35);
  } else if (type === 'bell') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(2800, t); osc.frequency.setValueAtTime(3550, t + 0.06);
    gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32); osc.start(t); osc.stop(t + 0.33);
  }
}

const LOCATIONS = {
  toshnya:  { name: 'Р. Тошня (Изгиб 30м)',    photo: './photos/toshnya.jpg', flowSpeed: 0.35, minFeederG: 40,  hasOppositeBank: true,  skyTop: '#7fa8c9', skyBot: '#e3ede6', waterCol: 0x1e382d, fish: ['bream', 'roach', 'dace', 'white_bream', 'perch', 'crucian_s'] },
  volkhov:  { name: 'Р. Волхов (Бровка 34м)',  photo: './photos/volkhov.jpg', flowSpeed: 0.65, minFeederG: 80,  hasOppositeBank: false, skyTop: '#6b9ac4', skyBot: '#d9e6f0', waterCol: 0x224f4a, fish: ['bream', 'white_bream', 'blue_bream', 'ide', 'roach', 'perch'] },
  dam_spb:  { name: 'Дамба Финского залива',   photo: './photos/dam.jpg',     flowSpeed: 0.20, minFeederG: 50,  hasOppositeBank: false, skyTop: '#8aa4b8', skyBot: '#dce3e8', waterCol: 0x294d5c, fish: ['bream', 'crucian_s', 'white_bream', 'roach', 'rudd', 'carp'] },
  neva_spb: { name: 'Р. Нева (Свал 42м)',      photo: './photos/neva.jpg',    flowSpeed: 1.00, minFeederG: 120, hasOppositeBank: false, skyTop: '#708fa6', skyBot: '#cfd9e0', waterCol: 0x1c3f4d, fish: ['bream', 'vimba', 'ide', 'white_bream', 'roach', 'eel'] }
};
const texLoader = new THREE.TextureLoader();
const skyMat = new THREE.MeshBasicMaterial();
scene.add(new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20).scale(-1, 1, 1), skyMat));

function buildFallbackSky(L) {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
  const cx = cv.getContext('2d'), g = cx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, L.skyTop); g.addColorStop(1, L.skyBot);
  cx.fillStyle = g; cx.fillRect(0, 0, 2048, 1024); cx.fillStyle = '#2d422c';
  for (let x = 0; x < 2048; x += 8) { const h = 42 + Math.sin(x * 0.015) * 18 + Math.random() * 24; cx.fillRect(x, 512 - h, 10, h + 20); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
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
oppGrass.position.set(0, 0.3, -50); oppositeBankGroup.add(oppGrass);
const bushMat = new THREE.MeshStandardMaterial({ color: 0x2b4522, roughness: 0.9 });
for (let x = -55; x <= 55; x += 4.5) {
  const bush = new THREE.Mesh(new THREE.SphereGeometry(2.2 + Math.random()*1.4, 8, 6), bushMat);
  bush.position.set(x, 1.8, -31 + Math.sin(x * 0.12) * 2.5); oppositeBankGroup.add(bush);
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
    else { depth = 6.32 + Math.sin(d * 0.2) * 0.35; hardness = 0.65; groundType = 'Русловой ил'; }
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
  waterMat.color.setHex(L.waterCol); oppositeBankGroup.visible = !!L.hasOppositeBank;
  terrainMesh.material.color.setHex((locKey === 'dam_spb' || locKey === 'neva_spb') ? 0x8e9499 : 0xffffff);
  const posAttr = terrGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), z = posAttr.getZ(i);
    if (z >= 0) posAttr.setY(i, Math.min(3.5, z * (locKey === 'dam_spb' ? 0.28 : 0.15)));
    else posAttr.setY(i, -getDetailedRiverBed(x, z, Math.abs(z), locKey).depth);
  }
  posAttr.needsUpdate = true; terrGeo.computeVertexNormals();
  texLoader.load(L.photo, (tx) => { tx.colorSpace = THREE.SRGBColorSpace; skyMat.map = tx; skyMat.needsUpdate = true; },
    undefined, () => { skyMat.map = buildFallbackSky(L); skyMat.needsUpdate = true; });
}

const chairGroup = new THREE.Group(); chairGroup.position.set(0, 0.22, 1.6);
const chFrame = new THREE.MeshStandardMaterial({ color: 0x1c1e21, metalness: 0.7, roughness: 0.35 });
const chCloth = new THREE.MeshStandardMaterial({ color: 0x2b3b28, roughness: 0.9 });
const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.50), chCloth); seat.position.y = 0.44;
const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.07), chCloth); back.position.set(0, 0.76, 0.23); back.rotation.x = -0.14;
const footp = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.36), chFrame); footp.position.set(0, 0.14, -0.44);
chairGroup.add(seat, back, footp); scene.add(chairGroup);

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

const watchGroup = new THREE.Group(); watchGroup.position.set(0.01, 0.035, 0.06); watchGroup.rotation.set(-Math.PI / 2.2, 0, 0.25); ctrlL.add(watchGroup);
const watchCanvas = document.createElement('canvas'); watchCanvas.width = 256; watchCanvas.height = 256;
const wctx = watchCanvas.getContext('2d'), watchTex = new THREE.CanvasTexture(watchCanvas); watchTex.colorSpace = THREE.SRGBColorSpace;
const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.009, 20), new THREE.MeshStandardMaterial({ color: 0x3b4248, metalness: 0.85, roughness: 0.25 })); watchCase.position.y = 0.036;
const watchDial = new THREE.Mesh(new THREE.CircleGeometry(0.021, 20), new THREE.MeshBasicMaterial({ map: watchTex })); watchDial.rotation.x = -Math.PI / 2; watchDial.position.y = 0.041;
watchGroup.add(watchCase, watchDial);

const netGroup = new THREE.Group(); netGroup.visible = false; ctrlL.add(netGroup);
const netHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 1.45, 8), new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.3, metalness: 0.6 })); netHandle.rotation.x = -Math.PI / 2; netHandle.position.set(0, 0, -0.72);
const netRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.01, 8, 20), new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.8, roughness: 0.25 })); netRim.rotation.x = Math.PI / 2; netRim.scale.set(0.88, 1.15, 1); netRim.position.set(0, 0, -1.72);
const netBag = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.42, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f2e24, wireframe: true, transparent: true, opacity: 0.55 })); netBag.scale.set(0.88, 1, 1.15); netBag.position.set(0, -0.21, -1.72);
netGroup.add(netHandle, netRim, netBag);

const rodGrp = new THREE.Group(); ctrlR.add(rodGrp);
const buttCv = document.createElement('canvas'); buttCv.width = 64; buttCv.height = 512;
const bcx = buttCv.getContext('2d'), bGrad = bcx.createLinearGradient(0, 512, 0, 0);
bGrad.addColorStop(0.0, '#14171a'); bGrad.addColorStop(0.45, '#b8251e'); bGrad.addColorStop(0.68, '#d4af37'); bGrad.addColorStop(0.88, '#b8251e'); bGrad.addColorStop(1.0, '#181b1f');
bcx.fillStyle = bGrad; bcx.fillRect(0, 0, 64, 512);
const buttTex = new THREE.CanvasTexture(buttCv); buttTex.colorSpace = THREE.SRGBColorSpace;

const evaMat = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.92 }), corkMat = new THREE.MeshStandardMaterial({ color: 0xb89264, roughness: 0.85 });
const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181b1f, roughness: 0.22, metalness: 0.65 }), tipRedMat = new THREE.MeshStandardMaterial({ color: 0x76ff03, emissive: 0x224400, roughness: 0.3 });
const sicMat = new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.85, roughness: 0.2 });

const evaButt = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.017, 0.34, 10), evaMat); evaButt.rotation.x = -Math.PI/2; evaButt.position.set(0, 0.02, 0.02);
const corkGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.0155, 0.16, 10), corkMat); corkGrip.rotation.x = -Math.PI/2; corkGrip.position.set(0, 0.02, -0.23);
const sec1Butt = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0135, 0.72, 10), new THREE.MeshStandardMaterial({ map: buttTex, roughness: 0.25, metalness: 0.45 })); sec1Butt.rotation.x = -Math.PI/2; sec1Butt.position.set(0, 0.022, -0.85);

const midPivot = new THREE.Group(); midPivot.position.set(0, 0.022, -1.21);
const sec2Mid = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0102, 0.78, 8), carbonMat); sec2Mid.rotation.x = -Math.PI/2; sec2Mid.position.set(0, 0, -0.39);
const upperPivot = new THREE.Group(); upperPivot.position.set(0, 0, -0.78);
const sec3Upper = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0070, 0.68, 8), carbonMat); sec3Upper.rotation.x = -Math.PI/2; sec3Upper.position.set(0, 0, -0.34);
const quiverPivot = new THREE.Group(); quiverPivot.position.set(0, 0, -0.68);
const quiverBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0043, 0.36, 8), carbonMat); quiverBase.rotation.x = -Math.PI/2; quiverBase.position.set(0, 0, -0.18);
const quiverTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0028, 0.28, 8), tipRedMat); quiverTip.rotation.x = -Math.PI/2; quiverTip.position.set(0, 0, -0.50);
quiverPivot.add(quiverBase, quiverTip); upperPivot.add(sec3Upper, quiverPivot); midPivot.add(sec2Mid, upperPivot);
rodGrp.add(evaButt, corkGrip, sec1Butt, midPivot);

function addSicRing(parent, zPos, rad, yOff = 0.022) { const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.0014, 6, 12), sicMat); ring.position.set(0, yOff - rad - 0.004, zPos); parent.add(ring); }
addSicRing(rodGrp, -0.95, 0.018, 0.022); addSicRing(midPivot, -0.35, 0.013, 0); addSicRing(upperPivot, -0.34, 0.009, 0); addSicRing(quiverPivot, -0.635, 0.0032, 0);

const reelGrp = new THREE.Group(); reelGrp.position.set(0, -0.015, -0.375);
const gunmetal = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.32, metalness: 0.85 }), braidLineMat = new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 0.65 });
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

const cageMesh = new THREE.Group(); cageMesh.visible = false; scene.add(cageMesh);
const fTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.062, 14, 1, true), gunmetal); fTube.rotation.z = Math.PI/2;
const fPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.056, 12), new THREE.MeshStandardMaterial({ color: 0x6e4f28, roughness: 0.95 })); fPlug.rotation.z = Math.PI/2; fPlug.name = 'feedPlug';
cageMesh.add(fTube, fPlug);

const sonarBall = new THREE.Group(); sonarBall.visible = false; scene.add(sonarBall);
const sonarTopMat = new THREE.MeshStandardMaterial({ color: 0xff5722, roughness: 0.3 });
sonarBall.add(new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), sonarTopMat));

const tripodGroup = new THREE.Group(); tripodGroup.position.set(-0.42, 0.22, 1.18); tripodGroup.rotation.y = 0.55; tripodGroup.visible = false; scene.add(tripodGroup);
const phoneCanvas = document.createElement('canvas'); phoneCanvas.width = 512; phoneCanvas.height = 288;
const pctx = phoneCanvas.getContext('2d'), phoneTex = new THREE.CanvasTexture(phoneCanvas); phoneTex.colorSpace = THREE.SRGBColorSpace;
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.88, 8), gunmetal); pole.position.y = 0.44;
const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.085), new THREE.MeshBasicMaterial({ map: phoneTex })); pScreen.position.set(0, 0.88, 0.01); pScreen.rotation.x = -0.22;
tripodGroup.add(pole, pScreen);
const sonarScan = Array.from({ length: 72 }, () => ({ depth: 2.0, hardness: 0.4, snag: false, fish: null }));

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

const clockState = { min: 330, weather: 'clear', temp: 15.4 };
const WEATHERS = { clear: { n: 'Ясно', ic: '☀' }, cloudy: { n: 'Облачно', ic: '⛅' }, rain: { n: 'Дождь', ic: '🌧' }, fog: { n: 'Туман', ic: '🌫' } };
const st = { ph: 'idle', chg: 0, fric: 18, rSpd: 0, dist: 0, clip: 0, loaded: false, spotD: 0, spotC: 0, onArm: false, load: 0, biteT: 0, fish: null, reel: false, pAng: 0, clk: 0, menu: false, tab: 'rig', toast: '', toastT: 0, fricPop: 0, scanAcc: 0, biteStyle: 'pull' };
const toast = m => { st.toast = m; st.toastT = 3.2; };
const btns = new Array();

function makePanel(w, h, pw, ph) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  return { cv, cx: cv.getContext('2d'), tx, m: new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tx, transparent: true })) };
}
const hud = makePanel(1280, 320, 1.15, 0.29); hud.m.material.depthTest = false; hud.m.position.set(0, -0.34, -0.95); hud.m.rotation.x = -0.22; camera.add(hud.m);
const card = makePanel(1280, 768, 1.6, 0.96); card.m.visible = false; scene.add(card.m);
const menu = makePanel(1400, 860, 1.75, 1.08); menu.m.visible = false; scene.add(menu.m);
