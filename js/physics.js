import * as THREE from 'three';

export class TacklePhysics {
  constructor(scene, world, audio, rig, rod, reel, sonarBobber) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.rig = rig;
    this.rod = rod;
    this.reel = reel;
    this.sonarBobber = sonarBobber;

    this.rigPos = new THREE.Vector3(0.34, 0.2, -0.75);
    this.rigVel = new THREE.Vector3();

    this.state = {
      mode: 'feeder',         // 'feeder' | 'marker' | 'sonar'
      phase: 'idle',          // 'idle' | 'aiming' | 'flying' | 'sinking' | 'bottom' | 'retrieving' | 'fight'
      bailOpen: false,
      clipDistance: 21.0,     // заклипсованная дистанция (м)
      lineOut: 0.6,           // длина выпущенного шнура (м)
      dragThreshold: 3.8,     // усилие фрикциона (кг)
      tension: 0.0,           // текущее натяжение (кг)
      feederFilled: false,    // забита ли кормушка прикормкой
      sinkerWeight: 0.08,     // вес оснастки (кг, 80г)
      rigPos: this.rigPos
    };

    this.feederMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.045, 12),
      new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.4, metalness: 0.7 })
    );
    this.scene.add(this.feederMesh);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this.lineMesh = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x9ab87a, transparent: true, opacity: 0.75 })
    );
    this.scene.add(this.lineMesh);

    this.prevTipPos = new THREE.Vector3();
    this.tipVelocity = new THREE.Vector3();
    this.dragSoundTimer = 0;
    this.bottomFeelTimer = 0;
  }

  toggleBail() {
    this.state.bailOpen = !this.state.bailOpen;
    this.reel.bailPivot.rotation.x = this.state.bailOpen ? -1.25 : 0;
    this.audio.playBailClick(this.state.bailOpen);
    this.rig.pulseHaptic('both', 0.35, 35);
  }

  setMode(mode) {
    this.state.mode = mode;
    this.feederMesh.visible = mode !== 'sonar';
    this.sonarBobber.visible = mode === 'sonar';
  }

  setClip(dist) {
    this.state.clipDistance = THREE.MathUtils.clamp(dist, 5, 110);
    this.rig.pulseHaptic('right', 0.25, 25);
  }

  fillFeederFromBucket(bucketPos) {
    if (this.state.mode !== 'feeder') return false;
    if (this.rigPos.distanceTo(bucketPos) < 0.28) {
      this.state.feederFilled = true;
      this.rig.pulseHaptic('right', 0.2, 40);
      return true;
    }
    return false;
  }
  update(dt, rodHandSide, fishForce = null, onFeederLanded = null) {
    const tipWorld = new THREE.Vector3();
    this.rod.tulipRing.getWorldPosition(tipWorld);

    const reelExitWorld = this.reel.lineExitPoint.clone();
    this.reel.root.localToWorld(reelExitWorld);

    if (dt > 0) {
      this.tipVelocity.subVectors(tipWorld, this.prevTipPos).divideScalar(dt);
    }
    this.prevTipPos.copy(tipWorld);

    const handInput = this.rig.inputState[rodHandSide];
    const otherSide = rodHandSide === 'right' ? 'left' : 'right';
    const otherInput = this.rig.inputState[otherSide];

    // 1. Откидывание/закрытие дужки свободной рукой возле катушки
    if (otherInput && otherInput.controller) {
      const otherPos = new THREE.Vector3();
      otherInput.controller.getWorldPosition(otherPos);
      if (otherPos.distanceTo(reelExitWorld) < 0.16 && otherInput.trigger && !this._bailLock) {
        this.toggleBail();
        this._bailLock = true;
      } else if (!otherInput.trigger) {
        this._bailLock = false;
      }
    }

    // 2. Подготовка к забросу (зажат курок — палец прижимает шнур к бланку)
    if (handInput && handInput.trigger && (this.state.phase === 'idle' || this.state.phase === 'aiming')) {
      this.state.phase = 'aiming';
      const targetHang = tipWorld.clone().add(new THREE.Vector3(0, -0.55, 0));
      this.rigPos.lerp(targetHang, dt * 12);
      this.rigVel.copy(this.tipVelocity);
    }

    // 3. МОМЕНТ ОТПУСКАНИЯ КУРКА — БРОСОК
    if (this.state.phase === 'aiming' && handInput && !handInput.trigger) {
      const speed = this.tipVelocity.length();
      if (speed > 2.2) {
        if (!this.state.bailOpen) {
          this.state.phase = 'idle';
          this.rig.pulseHaptic(rodHandSide, 0.95, 140);
          this.audio.playBailClick(false);
        } else {
          this.state.phase = 'flying';
          const wetPenalty = 1.0 - this.world.env.wetness * 0.12;
          this.rigVel.copy(this.tipVelocity).multiplyScalar(1.85 * wetPenalty);
          this.rigVel.y = Math.max(4.5, this.rigVel.y + 5.2);
          this.rig.pulseHaptic(rodHandSide, 0.45, 60);
        }
      } else {
        this.state.phase = 'idle';
      }
    }

    // 4. Полёт оснастки в воздухе (гравитация, ветер и удар в клипсу)
    if (this.state.phase === 'flying') {
      this.rigVel.y -= 9.81 * dt;
      this.rigVel.x += this.world.env.windDirection.x * this.world.env.windSpeed * 0.14 * dt;
      this.rigVel.z += this.world.env.windDirection.y * this.world.env.windSpeed * 0.14 * dt;

      this.rigPos.addScaledVector(this.rigVel, dt);
      const distFromShore = Math.max(0, -this.rigPos.z);
      this.state.lineOut = Math.hypot(this.rigPos.x, distFromShore, tipWorld.y - this.rigPos.y);

      if (this.state.lineOut >= this.state.clipDistance) {
        this.rigVel.x *= 0.05;
        this.rigVel.z *= 0.05;
        this.rig.pulseHaptic(rodHandSide, 0.85, 90);
      }

      if (this.rigPos.y <= 0) {
        this.rigPos.y = 0;
        const splashPower = this.state.mode === 'sonar' ? 0.35 : 0.75;
        this.audio.playSplash(splashPower);
        this.rig.pulseHaptic(rodHandSide, 0.3, 45);
        this.state.phase = this.state.mode === 'sonar' ? 'bottom' : 'sinking';
      }
    }
    // 5. Погружение кормушки/маркерного груза на дно
    if (this.state.phase === 'sinking') {
      const dist = Math.max(0, -this.rigPos.z);
      const bottom = this.world.getBottomInfo(this.rigPos.x, dist);
      const sinkSpeed = 0.65 + this.state.sinkerWeight * 4.5;
      this.rigPos.y -= sinkSpeed * dt;
      this.state.tension = 0.35;

      if (this.rigPos.y <= -bottom.depth) {
        this.rigPos.y = -bottom.depth;
        this.state.phase = 'bottom';
        this.state.tension = 0.05;
        this.rig.pulseHaptic(rodHandSide, 0.25, 40);

        if (onFeederLanded) {
          onFeederLanded(this.rigPos.x, dist, this.state.feederFilled);
        }
        this.state.feederFilled = false;
      }
    }

    // 6. Подмотка катушкой (кнопка Grip второй рукой) и стук дна в джойстик
    const isReeling = otherInput && otherInput.grip && !this.state.bailOpen;
    if (isReeling && (this.state.phase === 'bottom' || this.state.phase === 'retrieving' || this.state.phase === 'fight')) {
      const reelSpeed = 1.45;
      this.reel.handlePivot.rotation.x += dt * 14;
      this.reel.rotorGroup.rotation.y += dt * 14 * 4.9;

      const toRod = new THREE.Vector3(0, this.rigPos.y, 0).sub(this.rigPos).normalize();
      this.rigPos.addScaledVector(toRod, reelSpeed * dt);

      const dist = Math.max(0, -this.rigPos.z);
      const bottom = this.world.getBottomInfo(this.rigPos.x, dist);
      this.rigPos.y = this.state.mode === 'sonar' ? 0.02 : -bottom.depth;

      this.bottomFeelTimer -= dt;
      if (this.bottomFeelTimer <= 0 && this.state.mode !== 'sonar') {
        if (bottom.bottomType === 'stones') {
          this.rig.pulseHaptic(rodHandSide, 0.9, 38);
          this.bottomFeelTimer = 0.14 + Math.random() * 0.12;
        } else if (bottom.bottomType === 'shell') {
          this.rig.pulseHaptic(rodHandSide, 0.62, 22);
          this.bottomFeelTimer = 0.07 + Math.random() * 0.06;
        } else if (bottom.bottomType === 'sand') {
          this.rig.pulseHaptic(rodHandSide, 0.18, 16);
          this.bottomFeelTimer = 0.09;
        } else {
          this.rig.pulseHaptic(rodHandSide, 0.05, 30);
          this.bottomFeelTimer = 0.25;
        }
      }

      if (dist <= 1.5) {
        this.state.phase = 'idle';
        this.rigPos.copy(tipWorld).add(new THREE.Vector3(0, -0.5, 0));
      }
    }

    // 7. Нагрузка при вываживании рыбы и сработка фрикциона
    if (fishForce && fishForce.pullKg > 0) {
      this.state.tension = fishForce.pullKg;
      if (fishForce.pullKg > this.state.dragThreshold) {
        const slipSpeed = (fishForce.pullKg - this.state.dragThreshold) * 0.85;
        this.rigPos.z -= slipSpeed * dt;
        this.reel.rotorGroup.rotation.y -= slipSpeed * 22 * dt;

        this.dragSoundTimer -= dt;
        if (this.dragSoundTimer <= 0) {
          this.audio.playDragClick(Math.min(2, slipSpeed));
          this.rig.pulseHaptic(rodHandSide, 0.55, 18);
          this.dragSoundTimer = Math.max(0.025, 0.09 - slipSpeed * 0.02);
        }
      }
      if (fishForce.jerkIntensity > 0) {
        this.rig.pulseHaptic(rodHandSide, fishForce.jerkIntensity, 95);
      }
    }

    // 8. Динамический изгиб бланка «Дралка Мастер» и квивертипа
    const bend = THREE.MathUtils.clamp(this.state.tension * 0.18, 0, 0.85);
    this.rod.midPivot.rotation.x = THREE.MathUtils.lerp(this.rod.midPivot.rotation.x, bend * 0.45, dt * 14);
    this.rod.tipPivot.rotation.x = THREE.MathUtils.lerp(this.rod.tipPivot.rotation.x, bend * 1.15, dt * 18);

    this.feederMesh.position.copy(this.rigPos);
    this.sonarBobber.position.copy(this.rigPos);

    const linePts = this.lineMesh.geometry.attributes.position;
    linePts.setXYZ(0, reelExitWorld.x, reelExitWorld.y, reelExitWorld.z);
    linePts.setXYZ(1, tipWorld.x, tipWorld.y, tipWorld.z);
    linePts.setXYZ(2, this.rigPos.x, this.rigPos.y, this.rigPos.z);
    linePts.needsUpdate = true;
  }
}
