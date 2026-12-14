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
      phase: 'idle',          // 'idle' | 'aiming' | 'freefall' | 'flying' | 'sinking' | 'bottom' | 'fight'
      bailOpen: false,
      clipDistance: 25.0,
      lineOut: 0.6,
      dragThreshold: 3.8,
      tension: 0.0,
      feederFilled: false,
      hasPebbles: false,
      baseWeight: 0.08,       // 80г пустая кормушка / груз
      totalWeight: 0.08,
      isGrabbingKnob: false,
      rigPos: this.rigPos
    };

    // Детализированная оснастка: кормушка-клетка + набитая прикормка + поводок с крючком
    this.rigGroup = new THREE.Group();
    this.cageMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.048, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.4, metalness: 0.8, wireframe: true })
    );
    this.leadMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.046, 0.006),
      new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.5, metalness: 0.7 })
    );
    this.leadMesh.position.z = 0.015;

    this.baitPlugMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0145, 0.0145, 0.044, 12),
      new THREE.MeshStandardMaterial({ color: 0x4f3822, roughness: 0.95 })
    );
    this.baitPlugMesh.visible = false;

    const hookMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.005, 0.0008, 6, 12, Math.PI * 1.4),
      new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 })
    );
    hookMesh.position.set(0, -0.14, 0);

    this.rigGroup.add(this.cageMesh, this.leadMesh, this.baitPlugMesh, hookMesh);
    this.scene.add(this.rigGroup);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this.lineMesh = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x9ab87a, transparent: true, opacity: 0.78 })
    );
    this.scene.add(this.lineMesh);

    this.prevTipPos = new THREE.Vector3();
    this.tipVelocity = new THREE.Vector3();
    this.prevHandleAngle = null;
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
    this.rigGroup.visible = mode !== 'sonar';
    this.sonarBobber.visible = mode === 'sonar';
    this._recalcWeight();
  }

  setClip(dist) {
    this.state.clipDistance = THREE.MathUtils.clamp(dist, 5, 110);
    this.rig.pulseHaptic('right', 0.25, 25);
  }

  _recalcWeight() {
    if (this.state.mode === 'sonar') {
      this.state.totalWeight = 0.06;
    } else if (this.state.mode === 'marker') {
      this.state.totalWeight = 0.11;
    } else {
      this.state.totalWeight =
        this.state.baseWeight +
        (this.state.feederFilled ? 0.05 : 0) +
        (this.state.hasPebbles ? 0.035 : 0);
    }
    this.baitPlugMesh.visible = this.state.mode === 'feeder' && (this.state.feederFilled || this.state.hasPebbles);
  }

  checkStationInteractions(camp) {
    if (this.state.mode !== 'feeder') return;

    if (!this.state.feederFilled && this.rigPos.distanceTo(camp.bucketPos) < 0.26) {
      this.state.feederFilled = true;
      this._recalcWeight();
      this.rig.pulseHaptic('right', 0.25, 45);
    }

    if (!this.state.hasPebbles && this.rigPos.distanceTo(camp.pebblesPos) < 0.16) {
      this.state.hasPebbles = true;
      this._recalcWeight();
      this.rig.pulseHaptic('right', 0.3, 35);
    }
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

    // 1. Откидывание / закрытие дужки левой рукой у катушки (Trigger)
    if (otherInput && otherInput.controller) {
      const otherPos = new THREE.Vector3();
      otherInput.controller.getWorldPosition(otherPos);
      if (otherPos.distanceTo(reelExitWorld) < 0.18 && otherInput.trigger && !this._bailLock) {
        this.toggleBail();
        this._bailLock = true;
      } else if (!otherInput.trigger) {
        this._bailLock = false;
      }
    }

    // 2. Ручное вращение за кноб катушки с «прилипанием» кисти
    let manualReelingMeters = 0;
    if (otherInput && otherInput.controller && otherInput.grip) {
      const ctrlPos = new THREE.Vector3();
      otherInput.controller.getWorldPosition(ctrlPos);
      const knobWorld = new THREE.Vector3();
      this.reel.knob.getWorldPosition(knobWorld);

      if (this.state.isGrabbingKnob || ctrlPos.distanceTo(knobWorld) < 0.16) {
        this.state.isGrabbingKnob = true;

        const localHand = this.reel.handlePivot.parent.worldToLocal(ctrlPos.clone());
        const angle = Math.atan2(localHand.z, localHand.y);

        if (this.prevHandleAngle !== null) {
          let delta = angle - this.prevHandleAngle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;

          this.reel.handlePivot.rotation.x += delta;
          this.reel.rotorGroup.rotation.y += delta * 4.9;

          if (delta > 0 && !this.state.bailOpen) {
            manualReelingMeters = (delta / (Math.PI * 2)) * 0.85;
          }
        }
        this.prevHandleAngle = angle;

        const newKnobWorld = new THREE.Vector3();
        this.reel.knob.getWorldPosition(newKnobWorld);
        this.rig.hands[otherSide].root.position.copy(
          otherInput.controller.worldToLocal(newKnobWorld)
        );
      }
    } else {
      this.state.isGrabbingKnob = false;
      this.prevHandleAngle = null;
      this.rig.hands[otherSide].root.position.set(0, 0, 0);
    }

    // 3. Удержание шнура пальцем (Trigger на руке с удилищем)
    const fingerHoldingLine = handInput && handInput.trigger;

    if (fingerHoldingLine && (this.state.phase === 'idle' || this.state.phase === 'aiming' || this.state.phase === 'freefall')) {
      this.state.phase = 'aiming';
      const hangLen = Math.max(0.45, Math.min(1.2, this.state.lineOut));
      const targetHang = tipWorld.clone().add(new THREE.Vector3(0, -hangLen, 0));
      this.rigPos.lerp(targetHang, dt * 14);
      this.rigVel.copy(this.tipVelocity);
    }

    // 4. Отпускание курка: силовой заброс или свободное падение при открытой дужке
    if (!fingerHoldingLine && (this.state.phase === 'aiming' || this.state.phase === 'idle' || this.state.phase === 'freefall')) {
      const speed = this.tipVelocity.length();

      if (this.state.phase === 'aiming' && speed > 2.4) {
        if (!this.state.bailOpen) {
          this.state.phase = 'idle';
          this.rig.pulseHaptic(rodHandSide, 0.95, 140);
          this.audio.playBailClick(false);
        } else {
          this.state.phase = 'flying';
          const wetPenalty = 1.0 - this.world.env.wetness * 0.12;
          const forwardDir = new THREE.Vector3(this.tipVelocity.x, 0, this.tipVelocity.z);
          if (forwardDir.length() < 0.2) forwardDir.set(0, 0, -1);
          forwardDir.normalize();

          const power = Math.min(26, speed * 2.4 * wetPenalty);
          this.rigVel.set(
            forwardDir.x * power,
            Math.max(4.8, this.tipVelocity.y * 1.4 + power * 0.42),
            forwardDir.z * power
          );
          this.rig.pulseHaptic(rodHandSide, 0.45, 60);
        }
      } else if (this.state.bailOpen) {
        this.state.phase = 'freefall';
        this.rigVel.y -= 9.81 * dt;
        this.rigPos.addScaledVector(this.rigVel, dt);
        this.state.lineOut = tipWorld.distanceTo(this.rigPos);

        const groundY = this.rigPos.z < -0.5 ? 0 : 0.02;
        if (this.rigPos.y <= groundY) {
          this.rigPos.y = groundY;
          this.rigVel.set(0, 0, 0);
          if (this.rigPos.z < -0.5) {
            this.audio.playSplash(0.35);
            this.state.phase = this.state.mode === 'sonar' ? 'bottom' : 'sinking';
          }
        }
      } else {
        this.state.phase = 'idle';
        const hangLen = Math.max(0.45, Math.min(1.2, this.state.lineOut));
        const targetHang = tipWorld.clone().add(new THREE.Vector3(0, -hangLen, 0));
        this.rigPos.lerp(targetHang, dt * 10);
      }
    }

      // 5. Полёт оснастки в воздухе + удар в клипсу
    if (this.state.phase === 'flying') {
      this.rigVel.y -= 9.81 * dt;
      this.rigVel.x += this.world.env.windDirection.x * this.world.env.windSpeed * 0.12 * dt;
      this.rigVel.z += this.world.env.windDirection.y * this.world.env.windSpeed * 0.12 * dt;

      this.rigPos.addScaledVector(this.rigVel, dt);
      const distFromShore = Math.hypot(this.rigPos.x, Math.max(0, -this.rigPos.z));
      this.state.lineOut = distFromShore;

      if (this.state.lineOut >= this.state.clipDistance) {
        this.rigVel.x *= 0.04;
        this.rigVel.z *= 0.04;
        this.rig.pulseHaptic(rodHandSide, 0.85, 90);
      }

      if (this.rigPos.y <= 0) {
        this.rigPos.y = 0;
        this.audio.playSplash(this.state.mode === 'sonar' ? 0.35 : 0.75);
        this.rig.pulseHaptic(rodHandSide, 0.3, 45);
        this.state.phase = this.state.mode === 'sonar' ? 'bottom' : 'sinking';
      }
    }

    // 6. Погружение на дно
    if (this.state.phase === 'sinking') {
      const dist = Math.hypot(this.rigPos.x, Math.max(0, -this.rigPos.z));
      const bottom = this.world.getBottomInfo(this.rigPos.x, dist);
      const sinkSpeed = 0.55 + this.state.totalWeight * 4.8;
      this.rigPos.y -= sinkSpeed * dt;

      if (this.rigPos.y <= -bottom.depth) {
        this.rigPos.y = -bottom.depth;
        this.state.phase = 'bottom';
        this.rig.pulseHaptic(rodHandSide, 0.25, 40);

        if (onFeederLanded) {
          onFeederLanded(this.rigPos.x, dist, this.state.feederFilled);
        }
        this.state.feederFilled = false;
        this.state.hasPebbles = false;
        this._recalcWeight();
      }
    }

    // 7. Ручная подмотка за кноб катушки (протяжка по дну / проводка эхолота / вываживание)
    if (manualReelingMeters > 0) {
      const toRod = new THREE.Vector3(tipWorld.x, this.rigPos.y, tipWorld.z).sub(this.rigPos);
      const horizDist = Math.hypot(toRod.x, toRod.z);

      if (horizDist > 0.2) {
        toRod.y = 0;
        toRod.normalize();
        this.rigPos.addScaledVector(toRod, manualReelingMeters);
        this.state.lineOut = Math.max(0.5, this.state.lineOut - manualReelingMeters);

        const newDist = Math.hypot(this.rigPos.x, Math.max(0, -this.rigPos.z));
        const bottom = this.world.getBottomInfo(this.rigPos.x, newDist);

        if (this.state.phase === 'bottom' || this.state.phase === 'fight') {
          this.rigPos.y = this.state.mode === 'sonar' ? 0.02 : -bottom.depth;
        }

        if (this.state.phase === 'bottom' && this.state.mode !== 'sonar') {
          this.bottomFeelTimer -= dt;
          if (this.bottomFeelTimer <= 0) {
            if (bottom.bottomType === 'stones') {
              this.rig.pulseHaptic(rodHandSide, 0.9, 38);
              this.bottomFeelTimer = 0.14;
            } else if (bottom.bottomType === 'shell') {
              this.rig.pulseHaptic(rodHandSide, 0.62, 22);
              this.bottomFeelTimer = 0.08;
            } else if (bottom.bottomType === 'sand') {
              this.rig.pulseHaptic(rodHandSide, 0.18, 16);
              this.bottomFeelTimer = 0.1;
            } else {
              this.rig.pulseHaptic(rodHandSide, 0.05, 30);
              this.bottomFeelTimer = 0.22;
            }
          }
        }
      }

      if (horizDist <= 1.2 && this.state.phase !== 'fight') {
        this.state.phase = 'idle';
        this.state.lineOut = 0.55;
        this.rigPos.copy(tipWorld).add(new THREE.Vector3(0, -0.55, 0));
      }
    }

    // 8. Нагрузка при вываживании и прогиб вершинки от веса оснастки
    let staticWeightLoad = 0;
    if (this.state.phase === 'idle' || this.state.phase === 'aiming' || this.state.phase === 'sinking') {
      staticWeightLoad = this.state.totalWeight * 6.5;
    } else if (this.state.phase === 'bottom') {
      staticWeightLoad = 0.35;
    }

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
    } else if (this.state.phase !== 'fight') {
      this.state.tension = Math.max(this.state.tension * 0.85, staticWeightLoad);
    }

    // 9. Динамический изгиб бланка «Дралка Мастер» и квивертипа
    const bend = THREE.MathUtils.clamp(this.state.tension * 0.22, 0, 0.9);
    this.rod.midPivot.rotation.x = THREE.MathUtils.lerp(this.rod.midPivot.rotation.x, bend * 0.45, dt * 14);
    this.rod.tipPivot.rotation.x = THREE.MathUtils.lerp(this.rod.tipPivot.rotation.x, bend * 1.25, dt * 18);

    this.rigGroup.position.copy(this.rigPos);
    this.sonarBobber.position.copy(this.rigPos);

    const linePts = this.lineMesh.geometry.attributes.position;
    linePts.setXYZ(0, reelExitWorld.x, reelExitWorld.y, reelExitWorld.z);
    linePts.setXYZ(1, tipWorld.x, tipWorld.y, tipWorld.z);
    linePts.setXYZ(2, this.rigPos.x, this.rigPos.y, this.rigPos.z);
    linePts.needsUpdate = true;
  }
}
