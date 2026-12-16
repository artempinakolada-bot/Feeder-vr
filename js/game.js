import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { FishingWorld, LOCATIONS } from './world.js';
import { SoundEngine } from './audio.js';
import { TackleAndCampBuilder } from './models.js';
import { PlayerRig } from './body.js';
import { TacklePhysics } from './physics.js';
import { SonarDisplay } from './sonar.js';
import { SHOP_CATALOG } from './tackleData.js';
import { FishSimulation } from './fish.js';

class FeederVRGame {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 12000);
    this.camera.position.set(0, 1.18, 0.05);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.xr.enabled = true;
    document.body.appendChild(this.renderer.domElement);

    const vrBtn = VRButton.createButton(this.renderer);
    document.getElementById('overlay').appendChild(vrBtn);

    this.world = new FishingWorld(this.scene, this.renderer);
    this.audio = new SoundEngine(this.camera);
    this.rig = new PlayerRig(this.renderer, this.scene, this.world);

    this.builder = new TackleAndCampBuilder(this.scene, this.world);
    this.camp = this.builder.buildFishingStation();
    this.rod = this.builder.createDralkaMasterRod();
    this.reel = this.builder.createMotalka5000Reel();
    this.sonarBobber = this.builder.createWirelessSonarBobber();

    this.reel.root.position.copy(this.rod.reelMountPoint);
    this.rod.root.add(this.reel.root);
    this.scene.add(this.rod.root);
    this.scene.add(this.sonarBobber);

    this.physics = new TacklePhysics(
      this.scene,
      this.world,
      this.audio,
      this.rig,
      this.rod,
      this.reel,
      this.sonarBobber
    );

    this.sonar = new SonarDisplay(
      this.camp.phoneScreenCanvas,
      this.camp.phoneScreenTex,
      this.world
    );

    this.fishSim = new FishSimulation(this.scene, this.world, this.audio, this.rig);

    this.economy = {
      money: 15000,
      activeHookSize: 12,
      activeBaitType: 'bream_black',
      sonarTier: 1,
      ownedIds: ['hook_12', 'bait_bream', 'sonar_mayak', 'rod_dralka']
    };
    this.selectedShopIndex = 0;
    this.selectedLocIndex = 1;
    this.rodInHand = false;

    this.renderer.xr.addEventListener('sessionstart', () => {
      this.audio.init();
      document.getElementById('overlay').style.display = 'none';
    });

    window.addEventListener('resize', () => this._onResize());
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this._loop());
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _handleButtonShortcuts() {
    const rightGp = this.rig.inputState.right.gamepad;
    const leftGp = this.rig.inputState.left.gamepad;

    if (rightGp && rightGp.buttons) {
      if (rightGp.buttons[4]?.pressed && !this._btnALock) {
        this._btnALock = true;
        const modes = ['feeder', 'marker', 'sonar'];
        const next = modes[(modes.indexOf(this.physics.state.mode) + 1) % modes.length];
        this.physics.setMode(next);
        this.rig.pulseHaptic('right', 0.3, 30);
      } else if (!rightGp.buttons[4]?.pressed) {
        this._btnALock = false;
      }

      if (rightGp.buttons[5]?.pressed && !this._btnBLock) {
        this._btnBLock = true;
        const currentDist = Math.max(8, Math.round(Math.hypot(this.physics.rigPos.x, -this.physics.rigPos.z)));
        this.physics.setClip(currentDist);
      } else if (!rightGp.buttons[5]?.pressed) {
        this._btnBLock = false;
      }

      if (rightGp.buttons[3]?.pressed && !this._rStickBtnLock) {
        this._rStickBtnLock = true;
        this.physics.toggleBigFeeder();
      } else if (!rightGp.buttons[3]?.pressed) {
        this._rStickBtnLock = false;
      }
    }

    if (leftGp && leftGp.buttons) {
      if (leftGp.buttons[4]?.pressed && !this._btnXLock) {
        this._btnXLock = true;
        const screens = ['sonar', 'shop', 'locations'];
        this.sonar.screenMode = screens[(screens.indexOf(this.sonar.screenMode) + 1) % screens.length];
        this.rig.pulseHaptic('left', 0.25, 25);
      } else if (!leftGp.buttons[4]?.pressed) {
        this._btnXLock = false;
      }

      if (leftGp.buttons[5]?.pressed && !this._btnYLock) {
        this._btnYLock = true;
        if (this.sonar.screenMode === 'shop') {
          this._buySelectedItem();
        } else if (this.sonar.screenMode === 'locations') {
          this.world.setLocation(this.selectedLocIndex);
          this.sonar.history = [];
          this.fishSim.feedSpots = [];
          this.rig.pulseHaptic('both', 0.4, 50);
        } else {
          const weathers = ['clear', 'cloudy', 'rain'];
          const nextW = weathers[(weathers.indexOf(this.world.env.weather) + 1) % weathers.length];
          this.world.setWeather(nextW);
        }
      } else if (!leftGp.buttons[5]?.pressed) {
        this._btnYLock = false;
      }

      if ((this.sonar.screenMode === 'shop' || this.sonar.screenMode === 'locations') && leftGp.axes && leftGp.axes.length >= 4) {
        const yAxis = leftGp.axes[3];
        if (Math.abs(yAxis) > 0.7 && !this._stickLock) {
          this._stickLock = true;
          const dir = yAxis > 0 ? 1 : -1;
          if (this.sonar.screenMode === 'shop') {
            this.selectedShopIndex = (this.selectedShopIndex + dir + SHOP_CATALOG.length) % SHOP_CATALOG.length;
          } else {
            this.selectedLocIndex = (this.selectedLocIndex + dir + LOCATIONS.length) % LOCATIONS.length;
          }
          this.rig.pulseHaptic('left', 0.15, 15);
        } else if (Math.abs(yAxis) < 0.3) {
          this._stickLock = false;
        }
      }
    }
  }

  _buySelectedItem() {
    const item = SHOP_CATALOG[this.selectedShopIndex];
    if (!item || this.economy.money < item.price) {
      this.rig.pulseHaptic('left', 0.6, 80);
      return;
    }

    this.economy.money -= item.price;
    this.economy.ownedIds.push(item.id);

    if (item.category === 'hook') this.economy.activeHookSize = item.hookSize;
    if (item.category === 'bait') this.economy.activeBaitType = item.baitType;
    if (item.category === 'sonar') this.economy.sonarTier = item.sonarTier;

    this.rig.pulseHaptic('both', 0.4, 50);
  }

  _updateRodPlacement() {
    const rightCtrl = this.rig.inputState.right.controller;
    const rightGrip = this.rig.inputState.right.grip;

    if (rightCtrl && rightGrip && !this.fishSim.landedFish.active) {
      this.rodInHand = true;
      const handPos = new THREE.Vector3();
      const handQuat = new THREE.Quaternion();
      rightCtrl.getWorldPosition(handPos);
      rightCtrl.getWorldQuaternion(handQuat);

      this.rod.root.position.copy(handPos);
      this.rod.root.quaternion.copy(handQuat);
      this.rod.root.rotateX(-Math.PI / 2.2);
      this.rod.root.translateY(-0.52);
    } else {
      this.rodInHand = false;
      this.rod.root.position.set(0.34, 0.56, -0.18);
      this.rod.root.rotation.set(-1.32, 0.08, 0);
    }
    this.physics.checkStationInteractions(this.camp);
  }

  _loop() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.world.update(dt, elapsed);
    this.audio.update(dt, this.world.env);
    this.rig.update(dt);
    this._handleButtonShortcuts();
    this._updateRodPlacement();

    const fishForce = this.fishSim.update(
      dt,
      this.physics,
      this.physics.rigPos,
      this.physics.tipVelocity,
      this.economy.activeHookSize,
      this.economy.activeBaitType,
      this.camp.keepnetMouthPos,
      (result) => {
        if (result.kept) {
          const reward = Math.round(result.weight * (result.isTrophy ? 450 : 180));
          this.economy.money += reward;
        }
      }
    );

    this.physics.update(dt, 'right', fishForce, (x, y, z, dist, wasFilled, feedAmount) => {
      if (wasFilled) {
        const isOverWet = this.world.env.wetness > 0.6;
        for (let k = 0; k < Math.ceil(feedAmount); k++) {
          this.fishSim.addFeedSpot(x, dist, this.economy.activeBaitType, isOverWet);
        }
        this.world.spawnBaitCloud(x, y, z, feedAmount);
      }
    });

    this.physics.state.rigPos = this.physics.rigPos;
    this.sonar.update(
      dt,
      this.physics.state,
      this.economy,
      SHOP_CATALOG,
      this.selectedShopIndex,
      LOCATIONS,
      this.selectedLocIndex,
      this.fishSim
    );

    this.renderer.render(this.scene, this.camera);
  }
}

new FeederVRGame();
