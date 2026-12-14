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
