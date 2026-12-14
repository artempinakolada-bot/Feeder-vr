import * as THREE from 'three';

function createProceduralTextures() {
  const corkCanvas = document.createElement('canvas');
  corkCanvas.width = 256;
  corkCanvas.height = 256;
  const cCtx = corkCanvas.getContext('2d');
  cCtx.fillStyle = '#c4965e';
  cCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    cCtx.fillStyle = Math.random() > 0.4 ? '#8a6236' : '#dab07a';
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 1 + Math.random() * 3);
  }
  const corkTex = new THREE.CanvasTexture(corkCanvas);
  corkTex.wrapS = corkTex.wrapT = THREE.RepeatWrapping;

  const gradCanvas = document.createElement('canvas');
  gradCanvas.width = 64;
  gradCanvas.height = 512;
  const gCtx = gradCanvas.getContext('2d');
  const grad = gCtx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, '#141619');
  grad.addColorStop(0.22, '#141619');
  grad.addColorStop(0.32, '#c81d1d');
  grad.addColorStop(0.45, '#f26a1b');
  grad.addColorStop(0.58, '#f5c542');
  grad.addColorStop(0.70, '#c81d1d');
  grad.addColorStop(0.80, '#141619');
  grad.addColorStop(1.0, '#141619');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 64, 512);
  const dralkaGradTex = new THREE.CanvasTexture(gradCanvas);

  const spoolCanvas = document.createElement('canvas');
  spoolCanvas.width = 256;
  spoolCanvas.height = 128;
  const sCtx = spoolCanvas.getContext('2d');
  sCtx.fillStyle = '#1e2228';
  sCtx.fillRect(0, 0, 256, 128);
  sCtx.fillStyle = '#090b0d';
  for (let x = 16; x < 256; x += 28) {
    sCtx.save();
    sCtx.translate(x, 64);
    sCtx.rotate(-0.35);
    sCtx.fillRect(-4, -22, 8, 44);
    sCtx.restore();
  }
  sCtx.fillStyle = '#d4d8de';
  sCtx.font = 'bold 14px sans-serif';
  sCtx.fillText('5000  4.9:1', 12, 114);
  const spoolTex = new THREE.CanvasTexture(spoolCanvas);
  spoolTex.wrapS = spoolTex.wrapT = THREE.RepeatWrapping;

  const baitCanvas = document.createElement('canvas');
  baitCanvas.width = 256;
  baitCanvas.height = 256;
  const bCtx = baitCanvas.getContext('2d');
  bCtx.fillStyle = '#3d2a18';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const r = Math.random();
    bCtx.fillStyle = r > 0.75 ? '#c99738' : (r > 0.35 ? '#593d22' : '#24170c');
    bCtx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const baitTex = new THREE.CanvasTexture(baitCanvas);
  baitTex.wrapS = baitTex.wrapT = THREE.RepeatWrapping;

  return { corkTex, dralkaGradTex, spoolTex, baitTex };
}
export class TackleAndCampBuilder {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.textures = createProceduralTextures();
  }

  createDralkaMasterRod() {
    const rodRoot = new THREE.Group();

    const evaMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88, metalness: 0.05 });
    const corkMat = new THREE.MeshStandardMaterial({ map: this.textures.corkTex, roughness: 0.82, metalness: 0.02 });
    const buttBlankMat = new THREE.MeshStandardMaterial({ map: this.textures.dralkaGradTex, roughness: 0.28, metalness: 0.35 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.3, metalness: 0.4 });
    const sicFrameMat = new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.35, metalness: 0.8 });
    const sicInsertMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.1, metalness: 0.9 });
    const tipOrangeMat = new THREE.MeshStandardMaterial({ color: 0xff4518, roughness: 0.25, emissive: 0x330800 });

    this.world.registerWettableMaterial(evaMat, 0.88, 0.4, 0.78);
    this.world.registerWettableMaterial(corkMat, 0.82, 0.35, 0.62);
    this.world.registerWettableMaterial(carbonMat, 0.3, 0.08, 0.85);

    const lowerEva = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.0135, 0.34, 16), evaMat);
    lowerEva.position.y = 0.17;
    rodRoot.add(lowerEva);

    const corkGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 16), corkMat);
    corkGrip.position.y = 0.42;
    rodRoot.add(corkGrip);

    const reelSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.14, 16), evaMat);
    reelSeat.position.y = 0.57;
    rodRoot.add(reelSeat);

    const buttSec = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0105, 1.21, 16), buttBlankMat);
    buttSec.position.y = 1.245;
    rodRoot.add(buttSec);

    const midPivot = new THREE.Group();
    midPivot.position.y = 1.85;
    rodRoot.add(midPivot);

    const midSec = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0062, 1.20, 14), carbonMat);
    midSec.position.y = 0.60;
    midPivot.add(midSec);

    const tipPivot = new THREE.Group();
    tipPivot.position.y = 1.20;
    midPivot.add(tipPivot);

    const tipBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0031, 0.42, 12), carbonMat);
    tipBase.position.y = 0.21;
    tipPivot.add(tipBase);

    const tipSignal = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0016, 0.18, 12), tipOrangeMat);
    tipSignal.position.y = 0.51;
    tipPivot.add(tipSignal);

    const addRing = (parent, y, radius, stemLen) => {
      const ringGroup = new THREE.Group();
      ringGroup.position.set(0, y, 0);

      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0025, stemLen), sicFrameMat);
      stem.position.z = -stemLen * 0.5;
      ringGroup.add(stem);

      const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0011, 8, 18), sicInsertMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.z = -(stemLen + radius * 0.7);
      ringGroup.add(torus);

      parent.add(ringGroup);
      return torus;
    };

    addRing(rodRoot, 1.15, 0.013, 0.028);
    addRing(rodRoot, 1.75, 0.0095, 0.021);
    addRing(midPivot, 0.45, 0.007, 0.016);
    addRing(midPivot, 0.95, 0.005, 0.012);
    addRing(tipPivot, 0.16, 0.0035, 0.008);
    addRing(tipPivot, 0.36, 0.0028, 0.006);
    const tulipRing = addRing(tipPivot, 0.595, 0.0024, 0.003);

    return {
      root: rodRoot,
      midPivot,
      tipPivot,
      tulipRing,
      reelMountPoint: new THREE.Vector3(0, 0.56, -0.014)
    };
  }
  createMotalka5000Reel() {
    const reelRoot = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.52, metalness: 0.35 });
    const spoolMat = new THREE.MeshStandardMaterial({ map: this.textures.spoolTex, roughness: 0.24, metalness: 0.85 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.25, metalness: 0.9 });
    const evaKnobMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.88, metalness: 0.04 });

    this.world.registerWettableMaterial(bodyMat, 0.52, 0.15, 0.85);
    this.world.registerWettableMaterial(evaKnobMat, 0.88, 0.42, 0.8);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.062, 0.012), bodyMat);
    foot.position.set(0, 0, -0.006);
    reelRoot.add(foot);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.056), bodyMat);
    stem.position.set(0, -0.008, -0.034);
    stem.rotation.x = -0.22;
    reelRoot.add(stem);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.068, 16), bodyMat);
    body.rotation.x = Math.PI / 2 - 0.15;
    body.position.set(0, -0.022, -0.064);
    reelRoot.add(body);

    const rearCap = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), metalMat);
    rearCap.position.set(0, -0.054, -0.068);
    reelRoot.add(rearCap);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 0.014, -0.062);
    reelRoot.add(rotorGroup);

    const rotorCup = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.024, 0.024, 20, 1, true), bodyMat);
    rotorCup.position.y = 0.008;
    rotorGroup.add(rotorCup);

    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.042, 24), spoolMat);
    spool.position.y = 0.026;
    rotorGroup.add(spool);

    const dragKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.012, 16), metalMat);
    dragKnob.position.y = 0.050;
    rotorGroup.add(dragKnob);

    const lineSpoolMat = new THREE.MeshStandardMaterial({ color: 0x4b5c3b, roughness: 0.65 });
    const lineSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.0238, 0.0238, 0.030, 20), lineSpoolMat);
    lineSpool.position.y = 0.026;
    rotorGroup.add(lineSpool);

    const bailPivot = new THREE.Group();
    bailPivot.position.set(0, 0.014, -0.062);
    reelRoot.add(bailPivot);

    const bailWire = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0018, 8, 20, Math.PI), metalMat);
    bailWire.position.y = 0.032;
    bailPivot.add(bailWire);

    const handlePivot = new THREE.Group();
    handlePivot.position.set(-0.025, -0.020, -0.064);
    reelRoot.add(handlePivot);

    const handleArm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.052, 0.009), metalMat);
    handleArm.position.set(-0.006, -0.020, 0);
    handlePivot.add(handleArm);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 16), evaKnobMat);
    knob.position.set(-0.016, -0.045, 0);
    handlePivot.add(knob);

    return {
      root: reelRoot,
      rotorGroup,
      bailPivot,
      handlePivot,
      knob,
      lineExitPoint: new THREE.Vector3(0, 0.065, -0.062)
    };
  }

  createWirelessSonarBobber() {
    const group = new THREE.Group();
    const topMat = new THREE.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.25, metalness: 0.1 });
    const botMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.3, metalness: 0.4 });

    const topDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      topMat
    );
    const botDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      botMat
    );
    group.add(topDome, botDome);
    return group;
  }
  buildFishingStation() {
    const station = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.5, metalness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.25, metalness: 0.9 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x2d3826, roughness: 0.85 });
    const plasticMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.55 });
    const baitMixMat = new THREE.MeshStandardMaterial({ map: this.textures.baitTex, roughness: 0.96 });
    const netFabricMat = new THREE.MeshStandardMaterial({
      color: 0x1b261d,
      roughness: 0.85,
      wireframe: true,
      transparent: true,
      opacity: 0.85
    });

    this.world.registerWettableMaterial(fabricMat, 0.85, 0.4, 0.65);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.50), fabricMat);
    seat.position.set(0, 0.44, 0.05);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.08), fabricMat);
    back.position.set(0, 0.76, 0.28);
    back.rotation.x = -0.14;
    station.add(seat, back);

    const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.85, 10), frameMat);
    armBar.position.set(0.34, 0.56, -0.35);
    armBar.rotation.x = 1.15;
    const restHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.032), plasticMat);
    restHead.position.set(0.34, 0.74, -0.72);
    station.add(armBar, restHead);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.34), plasticMat);
    tray.position.set(-0.46, 0.56, -0.22);
    station.add(tray);

    const baitColors = [0xf2ead3, 0xb81d24, 0xf5c518];
    for (let i = 0; i < 3; i++) {
      const box = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.035, 16), plasticMat);
      box.position.set(-0.58 + i * 0.085, 0.59, -0.31);
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.01, 14),
        new THREE.MeshStandardMaterial({ color: baitColors[i], roughness: 0.5 })
      );
      fill.position.set(-0.58 + i * 0.085, 0.605, -0.31);
      station.add(box, fill);
    }

    const dipColors = [0x8a2be2, 0xd9381e, 0x5c3317];
    for (let i = 0; i < 3; i++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.075, 12),
        new THREE.MeshStandardMaterial({ color: dipColors[i], roughness: 0.25, transparent: true, opacity: 0.85 })
      );
      bottle.position.set(-0.59 + i * 0.052, 0.61, -0.19);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.022, 10), frameMat);
      cap.position.set(-0.59 + i * 0.052, 0.655, -0.19);
      station.add(bottle, cap);
    }

    const waterBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.052, 0.055, 18, 1, true), plasticMat);
    waterBowl.position.set(-0.34, 0.60, -0.16);
    const waterSurface = new THREE.Mesh(
      new THREE.CircleGeometry(0.061, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b7a8c, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.8 })
    );
    waterSurface.rotation.x = -Math.PI / 2;
    waterSurface.position.set(-0.34, 0.618, -0.16);
    station.add(waterBowl, waterSurface);

    const pebblesGroup = new THREE.Group();
    pebblesGroup.position.set(-0.34, 0.58, -0.30);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x6e6a63, roughness: 0.85 });
    for (let i = 0; i < 14; i++) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.011, 0), pebbleMat);
      p.position.set((Math.random() - 0.5) * 0.08, Math.random() * 0.018, (Math.random() - 0.5) * 0.08);
      pebblesGroup.add(p);
    }
    station.add(pebblesGroup);
    const tripodCenter = new THREE.Vector3(-0.62, 0.66, -0.46);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.72, 8), frameMat);
      leg.position.set(
        tripodCenter.x + Math.cos(angle) * 0.11,
        0.33,
        tripodCenter.z + Math.sin(angle) * 0.11
      );
      leg.rotation.z = -Math.cos(angle) * 0.28;
      leg.rotation.x = Math.sin(angle) * 0.28;
      station.add(leg);
    }
    const tripodNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8), frameMat);
    tripodNeck.position.set(tripodCenter.x, 0.78, tripodCenter.z);
    station.add(tripodNeck);

    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 0.012), frameMat);
    phoneBody.position.set(tripodCenter.x, 0.94, tripodCenter.z);
    phoneBody.rotation.set(-0.22, 0.55, 0);
    station.add(phoneBody);

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 960;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    const phoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.10, 0.188),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    phoneScreen.position.set(0, 0, 0.007);
    phoneBody.add(phoneScreen);

    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.34, 24, 1, true), plasticMat);
    bucket.position.set(0.48, 0.17, -0.15);
    const baitLevel = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.03, 24), baitMixMat);
    baitLevel.position.set(0.48, 0.25, -0.15);
    station.add(bucket, baitLevel);

    const keepnetMouth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.03), frameMat);
    keepnetMouth.position.set(-0.65, 0.32, -1.05);
    keepnetMouth.rotation.set(-0.55, 0.35, 0);
    const keepnetTube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 2.6, 12, 8, true), netFabricMat);
    keepnetTube.position.set(-0.85, -0.35, -2.25);
    keepnetTube.rotation.x = 1.25;
    station.add(keepnetMouth, keepnetTube);

    const netGroup = new THREE.Group();
    netGroup.position.set(0.68, 0.42, -0.55);
    netGroup.rotation.x = 1.38;

    const netPole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 2.1, 10), frameMat);
    netGroup.add(netPole);

    const spreader = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.025), metalMat);
    spreader.position.set(0, -1.06, 0);
    netGroup.add(spreader);

    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.56, 8), frameMat);
    leftArm.position.set(-0.14, -1.30, 0);
    leftArm.rotation.z = -0.48;
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.56, 8), frameMat);
    rightArm.position.set(0.14, -1.30, 0);
    rightArm.rotation.z = 0.48;
    const frontArc = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.006, 8, 20, Math.PI), frameMat);
    frontArc.rotation.z = Math.PI;
    frontArc.position.set(0, -1.53, 0);
    netGroup.add(leftArm, rightArm, frontArc);

    const netBag = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.58, 16, 6, true), netFabricMat);
    netBag.rotation.x = -Math.PI / 2;
    netBag.position.set(0, -1.42, 0.28);
    netGroup.add(netBag);

    station.add(netGroup);

    this.scene.add(station);

    return {
      station,
      restPos: new THREE.Vector3(0.34, 0.77, -0.72),
      bucketPos: new THREE.Vector3(0.48, 0.26, -0.15),
      pebblesPos: new THREE.Vector3(-0.34, 0.58, -0.30),
      waterBowlPos: new THREE.Vector3(-0.34, 0.61, -0.16),
      keepnetMouthPos: new THREE.Vector3(-0.65, 0.32, -1.05),
      phoneScreenCanvas: screenCanvas,
      phoneScreenTex: screenTex,
      baitMixMat
    };
  }
}
