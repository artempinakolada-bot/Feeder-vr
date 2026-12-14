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

  return { corkTex, dralkaGradTex, spoolTex };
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

    const lowerEva = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.017, 0.34, 16), evaMat);
    lowerEva.position.y = 0.17;
    rodRoot.add(lowerEva);

    const corkGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.16, 16), corkMat);
    corkGrip.position.y = 0.42;
    rodRoot.add(corkGrip);

    const reelSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 16), evaMat);
    reelSeat.position.y = 0.57;
    rodRoot.add(reelSeat);

    const buttSec = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0145, 1.21, 16), buttBlankMat);
    buttSec.position.y = 1.245;
    rodRoot.add(buttSec);

    const midPivot = new THREE.Group();
    midPivot.position.y = 1.85;
    rodRoot.add(midPivot);

    const midSec = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0085, 1.20, 14), carbonMat);
    midSec.position.y = 0.60;
    midPivot.add(midSec);

    const tipPivot = new THREE.Group();
    tipPivot.position.y = 1.20;
    midPivot.add(tipPivot);

    const tipBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0044, 0.42, 12), carbonMat);
    tipBase.position.y = 0.21;
    tipPivot.add(tipBase);

    const tipSignal = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0022, 0.18, 12), tipOrangeMat);
    tipSignal.position.y = 0.51;
    tipPivot.add(tipSignal);

    const addRing = (parent, y, radius, stemLen) => {
      const ringGroup = new THREE.Group();
      ringGroup.position.set(0, y, 0);

      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.003, stemLen), sicFrameMat);
      stem.position.z = stemLen * 0.5;
      ringGroup.add(stem);

      const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0014, 8, 18), sicInsertMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.z = stemLen + radius * 0.7;
      ringGroup.add(torus);

      parent.add(ringGroup);
      return torus;
    };

    addRing(rodRoot, 1.15, 0.015, 0.032);
    addRing(rodRoot, 1.75, 0.011, 0.024);
    addRing(midPivot, 0.45, 0.008, 0.018);
    addRing(midPivot, 0.95, 0.006, 0.014);
    addRing(tipPivot, 0.16, 0.004, 0.009);
    addRing(tipPivot, 0.36, 0.0032, 0.007);
    const tulipRing = addRing(tipPivot, 0.595, 0.0028, 0.004);

    return {
      root: rodRoot,
      midPivot,
      tipPivot,
      tulipRing,
      reelMountPoint: new THREE.Vector3(0, 0.56, 0.018)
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

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.065, 0.016), bodyMat);
    foot.position.set(0, 0, 0.01);
    reelRoot.add(foot);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.02, 0.055), bodyMat);
    stem.position.set(0, 0, 0.038);
    reelRoot.add(stem);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.075, 16), bodyMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, -0.015, 0.068);
    reelRoot.add(body);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 0.022, 0.068);
    reelRoot.add(rotorGroup);

    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.028, 0.046, 24), spoolMat);
    spool.position.y = 0.025;
    rotorGroup.add(spool);

    const lineSpoolMat = new THREE.MeshStandardMaterial({ color: 0x4b5c3b, roughness: 0.65 });
    const lineSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.032, 20), lineSpoolMat);
    lineSpool.position.y = 0.025;
    rotorGroup.add(lineSpool);

    const bailPivot = new THREE.Group();
    bailPivot.position.set(0, 0.012, 0.068);
    reelRoot.add(bailPivot);

    const bailWire = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.002, 8, 20, Math.PI), metalMat);
    bailWire.position.y = 0.034;
    bailPivot.add(bailWire);

    const handlePivot = new THREE.Group();
    handlePivot.position.set(0.028, -0.01, 0.068);
    reelRoot.add(handlePivot);

    const handleArm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.055, 0.01), metalMat);
    handleArm.position.set(0.006, -0.022, 0);
    handlePivot.add(handleArm);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.017, 16, 16), evaKnobMat);
    knob.position.set(0.018, -0.048, 0);
    handlePivot.add(knob);

    return {
      root: reelRoot,
      rotorGroup,
      bailPivot,
      handlePivot,
      knob,
      lineExitPoint: new THREE.Vector3(0, 0.072, 0.068)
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
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x2d3826, roughness: 0.85 });
    const plasticMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.55 });
    const baitMixMat = new THREE.MeshStandardMaterial({ color: 0x4f3822, roughness: 0.95 });
    const meshNetMat = new THREE.MeshStandardMaterial({ color: 0x19241b, roughness: 0.8, wireframe: true });

    this.world.registerWettableMaterial(fabricMat, 0.85, 0.4, 0.65);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.50), fabricMat);
    seat.position.set(0, 0.44, 0.05);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.08), fabricMat);
    back.position.set(0, 0.76, 0.28);
    back.rotation.x = -0.14;
    station.add(seat, back);

    const armBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 10), frameMat);
    armBar.position.set(0.34, 0.56, -0.35);
    armBar.rotation.x = 1.15;
    const restHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.035), plasticMat);
    restHead.position.set(0.34, 0.74, -0.72);
    station.add(armBar, restHead);

    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.30), plasticMat);
    tray.position.set(-0.44, 0.56, -0.22);
    station.add(tray);

    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.01), frameMat);
    phoneBody.position.set(-0.34, 0.72, -0.34);
    phoneBody.rotation.set(-0.35, 0.45, 0);
    station.add(phoneBody);

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 960;
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    const phoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.082, 0.16),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    phoneScreen.position.set(0, 0, 0.006);
    phoneBody.add(phoneScreen);

    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.34, 20, 1, true), plasticMat);
    bucket.position.set(0.48, 0.17, -0.15);
    const baitLevel = new THREE.Mesh(new THREE.CircleGeometry(0.165, 20), baitMixMat);
    baitLevel.rotation.x = -Math.PI / 2;
    baitLevel.position.set(0.48, 0.24, -0.15);
    station.add(bucket, baitLevel);

    const keepnetMouth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.03), frameMat);
    keepnetMouth.position.set(-0.65, 0.32, -1.05);
    keepnetMouth.rotation.set(-0.55, 0.35, 0);
    const keepnetTube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 2.6, 12, 8, true), meshNetMat);
    keepnetTube.position.set(-0.85, -0.35, -2.25);
    keepnetTube.rotation.x = 1.25;
    station.add(keepnetMouth, keepnetTube);

    const netPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 2.2, 10), frameMat);
    netPole.position.set(0.68, 0.38, -0.65);
    netPole.rotation.x = 1.38;
    const netHead = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 8, 24), frameMat);
    netHead.position.set(0.68, 0.58, -1.72);
    netHead.rotation.x = Math.PI / 2;
    station.add(netPole, netHead);

    this.scene.add(station);

    return {
      station,
      restPos: new THREE.Vector3(0.34, 0.77, -0.72),
      bucketPos: new THREE.Vector3(0.48, 0.26, -0.15),
      keepnetMouthPos: new THREE.Vector3(-0.65, 0.32, -1.05),
      phoneScreenCanvas: screenCanvas,
      phoneScreenTex: screenTex,
      baitMixMat
    };
  }
}
import * as THREE from 'three';

export class PlayerRig {
  constructor(renderer, scene, world) {
    this.renderer = renderer;
    this.scene = scene;
    this.world = world;

    this.rigGroup = new THREE.Group();
    this.scene.add(this.rigGroup);

    this.hands = {
      left: this._buildHandMesh('left'),
      right: this._buildHandMesh('right')
    };

    this.controllers = [
      this._setupController(0),
      this._setupController(1)
    ];

    this.inputState = {
      left: { trigger: false, grip: false, controller: null, gamepad: null },
      right: { trigger: false, grip: false, controller: null, gamepad: null }
    };
  }

  _buildHandMesh(handedness) {
    const sign = handedness === 'left' ? -1 : 1;
    const root = new THREE.Group();

    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x263127, roughness: 0.85, metalness: 0.05 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.78, metalness: 0.08 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8a484, roughness: 0.65 });

    this.world.registerWettableMaterial(sleeveMat, 0.85, 0.35, 0.65);
    this.world.registerWettableMaterial(gloveMat, 0.78, 0.3, 0.75);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.054, 0.28, 14), sleeveMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, -0.01, 0.16);
    root.add(forearm);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.028, 0.088), gloveMat);
    palm.position.set(0, 0, -0.02);
    root.add(palm);

    const fingers = [];
    const fingerOffsets = [-0.027, -0.009, 0.009, 0.027];
    for (let i = 0; i < 4; i++) {
      const fPivot = new THREE.Group();
      fPivot.position.set(fingerOffsets[i] * sign, 0, -0.062);

      const prox = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0085, 0.036, 8), gloveMat);
      prox.rotation.x = Math.PI / 2;
      prox.position.z = -0.018;
      fPivot.add(prox);

      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0075, 0.028, 8), skinMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = -0.046;
      fPivot.add(tip);

      root.add(fPivot);
      fingers.push(fPivot);
    }

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-0.038 * sign, -0.005, -0.015);
    const thumbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.0095, 0.048, 8), skinMat);
    thumbMesh.rotation.set(0.8, 0, -0.5 * sign);
    thumbMesh.position.set(-0.012 * sign, -0.008, -0.018);
    thumbPivot.add(thumbMesh);
    root.add(thumbPivot);

    return { root, fingers, thumbPivot, curlAmount: 0 };
  }

  _setupController(index) {
    const controller = this.renderer.xr.getController(index);
    this.rigGroup.add(controller);

    controller.addEventListener('connected', (event) => {
      const handedness = event.data.handedness || (index === 0 ? 'left' : 'right');
      const side = handedness === 'left' ? 'left' : 'right';
      controller.userData.side = side;

      this.inputState[side].controller = controller;
      this.inputState[side].gamepad = event.data.gamepad;

      controller.add(this.hands[side].root);
    });

    controller.addEventListener('selectstart', () => {
      const side = controller.userData.side;
      if (side) this.inputState[side].trigger = true;
    });
    controller.addEventListener('selectend', () => {
      const side = controller.userData.side;
      if (side) this.inputState[side].trigger = false;
    });
    controller.addEventListener('squeezestart', () => {
      const side = controller.userData.side;
      if (side) this.inputState[side].grip = true;
    });
    controller.addEventListener('squeezeend', () => {
      const side = controller.userData.side;
      if (side) this.inputState[side].grip = false;
    });

    return controller;
  }

  pulseHaptic(side, intensity, durationMs) {
    const sides = side === 'both' ? ['left', 'right'] : [side];
    for (const s of sides) {
      const gp = this.inputState[s]?.gamepad;
      if (gp && gp.hapticActuators && gp.hapticActuators.length > 0) {
        gp.hapticActuators[0].pulse(THREE.MathUtils.clamp(intensity, 0, 1), durationMs);
      }
    }
  }

  update(dt) {
    for (const side of ['left', 'right']) {
      const state = this.inputState[side];
      const hand = this.hands[side];
      const targetCurl = state.grip ? 1.15 : (state.trigger ? 0.65 : 0.12);
      hand.curlAmount = THREE.MathUtils.lerp(hand.curlAmount, targetCurl, dt * 18);

      for (let i = 0; i < hand.fingers.length; i++) {
        const curl = (i === 0 && state.trigger && !state.grip) ? 0.85 : hand.curlAmount;
        hand.fingers[i].rotation.x = -curl;
      }
      hand.thumbPivot.rotation.z = (side === 'left' ? -1 : 1) * hand.curlAmount * 0.45;
    }
  }
}

