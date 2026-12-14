import * as THREE from 'three';
import { FISH_SPECIES_RR4 } from './tackleData.js';

export class FishSimulation {
  constructor(scene, world, audio, rig) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.rig = rig;

    // Кормовые пятна на дне (без закорма клёва со старта почти нет)
    this.feedSpots = [];

    // Состояние поклёвки / вываживания / улова в руке
    this.bite = {
      active: false,
      species: null,
      weight: 0,
      isTrophy: false,
      timer: 0,
      biteElapsed: 0
    };

    this.fight = {
      active: false,
      species: null,
      weight: 0,
      isTrophy: false,
      stamina: 1.0,
      jerkTimer: 0
    };

    this.landedFish = {
      active: false,
      hooked: true,
      species: null,
      weight: 0,
      isTrophy: false,
      mesh: this._createFishMesh(),
      wigglePhase: 0
    };
    this.landedFish.mesh.visible = false;
    this.scene.add(this.landedFish.mesh);

    this.catchLog = [];
    this.totalWeight = 0;
  }

  _createFishMesh() {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x8f9ba6,
      roughness: 0.18,
      metalness: 0.35
    });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mat);
    body.scale.set(1.6, 0.85, 0.38);
    group.add(body);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 4), mat);
    tail.rotation.z = Math.PI / 2;
    tail.position.x = -0.24;
    group.add(tail);

    group.userData = { body, tail, mat };
    return group;
  }

  // Вызывается при каждом падении забитой кормушки на дно
  addFeedSpot(x, dist, baitType, isOverWet) {
    const existing = this.feedSpots.find(s => Math.hypot(s.x - x, s.dist - dist) < 2.5);
    const amount = isOverWet ? 0.45 : 1.0; // Переувлажнённая под дождём прикормка хуже пылит
    if (existing) {
      existing.concentration = Math.min(10, existing.concentration + amount);
      existing.baitType = baitType;
    } else {
      this.feedSpots.push({
        x,
        dist,
        concentration: amount,
        baitType
      });
    }
  }

  getFeedConcentrationAt(x, dist) {
    let total = 0;
    for (const s of this.feedSpots) {
      const d = Math.hypot(s.x - x, s.dist - dist);
      if (d < 3.0) {
        total += s.concentration * (1 - d / 3.0);
      }
    }
    return total;
  }

  // Проверка ручной подсечки (резкий рывок тюльпаном вверх/назад во время поклёвки)
  tryHookSet(tipVelocity) {
    if (!this.bite.active) return false;

    const upwardJerk = tipVelocity.y > 1.6 || tipVelocity.length() > 2.4;
    if (upwardJerk) {
      this.bite.active = false;
      this.fight.active = true;
      this.fight.species = this.bite.species;
      this.fight.weight = this.bite.weight;
      this.fight.isTrophy = this.bite.isTrophy;
      this.fight.stamina = 1.0;
      this.rig.pulseHaptic('both', 0.85, 110);
      return true;
    }
    return false;
  }

  update(dt, physics, rigPos, tipVelocity, activeHookSize, activeBaitType, keepnetPos, onCatchResolved) {
    // 1. Постепенное размывание кормовых пятен
    for (let i = this.feedSpots.length - 1; i >= 0; i--) {
      this.feedSpots[i].concentration -= dt * 0.015;
      if (this.feedSpots[i].concentration <= 0) {
        this.feedSpots.splice(i, 1);
      }
    }

    // 2. Генерация поклёвки ТОЛЬКО когда оснастка лежит на закормленной точке
    if (physics.state.mode === 'feeder' && physics.state.phase === 'bottom' && !this.bite.active && !this.fight.active && !this.landedFish.active) {
      const dist = Math.max(0, -rigPos.z);
      const feedLevel = this.getFeedConcentrationAt(rigPos.x, dist);

      // Без закорма вероятность поклёвки близка к нулю (никакого автоклёва со старта)
      if (feedLevel >= 1.5) {
        const bottom = this.world.getBottomInfo(rigPos.x, dist);
        const candidates = FISH_SPECIES_RR4.filter(
          sp => sp.preferredBottom.includes(bottom.bottomType) && sp.preferredHooks.includes(activeHookSize)
        );
        const pool = candidates.length > 0 ? candidates : FISH_SPECIES_RR4;

        // Время суток влияет на клёв (утро и вечер активнее)
        const h = this.world.env.timeOfDay;
        const primeTime = (h >= 4.5 && h <= 9.5) || (h >= 18.0 && h <= 22.0) ? 1.8 : 0.7;
        const biteChancePerSec = 0.018 * Math.min(6, feedLevel) * primeTime;

        if (Math.random() < biteChancePerSec * dt) {
          const species = pool[Math.floor(Math.random() * pool.length)];
          const roll = Math.pow(Math.random(), 2.4);
          const weight = Number((species.minWeight + roll * (species.maxWeight - species.minWeight)).toFixed(3));

          this.bite.active = true;
          this.bite.species = species;
          this.bite.weight = weight;
          this.bite.isTrophy = weight >= species.trophyWeight;
          this.bite.biteElapsed = 0;
        }
      }
    }

    // 3. Поклёвка: передаём движение на квивертип и виброимпульсы в джойстик (БЕЗ текстовых подсказок)
    if (this.bite.active) {
      this.bite.biteElapsed += dt;
      const style = this.bite.species.biteStyle;

      if (style === 'tremor') {
        physics.state.tension = 0.15 + Math.abs(Math.sin(this.bite.biteElapsed * 24)) * 0.45;
        if (Math.random() < dt * 8) this.rig.pulseHaptic('right', 0.25, 22);
      } else if (style === 'dropback') {
        // Лещовый «отстрел» квивертипа
        physics.state.tension = this.bite.biteElapsed < 1.2 ? 0.55 : 0.0;
        if (Math.random() < dt * 5) this.rig.pulseHaptic('right', 0.4, 35);
      } else {
        physics.state.tension = 0.95;
        if (Math.random() < dt * 6) this.rig.pulseHaptic('right', 0.65, 45);
      }

      // Если рыболов вовремя не подсёк сам — рыба бросает насадку
      if (this.bite.biteElapsed > 5.5) {
        this.bite.active = false;
        physics.state.tension = 0.05;
      }

      // Проверяем ручную подсечку игрока
      if (this.tryHookSet(tipVelocity)) {
        physics.state.phase = 'fight';
      }
    }

    // 4. Вываживание рыбы
    if (this.fight.active) {
      const dist = Math.max(0, -rigPos.z);
      this.fight.stamina = Math.max(0.15, this.fight.stamina - dt * 0.045);

      let jerkIntensity = 0;
      this.fight.jerkTimer -= dt;
      if (this.fight.jerkTimer <= 0) {
        jerkIntensity = Math.min(1.0, 0.35 + this.fight.weight * 0.14 * this.fight.stamina);
        this.fight.jerkTimer = 0.6 + Math.random() * 1.4;
      }

      const basePull = this.fight.weight * (0.65 + this.fight.stamina * 0.85);
      const pullKg = basePull + (jerkIntensity > 0 ? this.fight.weight * 0.7 : 0);

      // Рыба доведена до берега — переходит в руки рыболова для снятия с крючка!
      if (dist <= 1.8) {
        this.fight.active = false;
        physics.state.phase = 'idle';
        physics.state.tension = 0;

        this.landedFish.active = true;
        this.landedFish.hooked = true;
        this.landedFish.species = this.fight.species;
        this.landedFish.weight = this.fight.weight;
        this.landedFish.isTrophy = this.fight.isTrophy;

        const m = this.landedFish.mesh;
        m.visible = true;
        m.userData.mat.color.setHex(this.fight.species.color);
        const s = 0.65 + Math.pow(this.fight.weight, 0.33) * 0.55;
        m.scale.set(
          s * this.fight.species.bodyScale[0],
          s * this.fight.species.bodyScale[1],
          s * this.fight.species.bodyScale[2]
        );
        this.audio.playSplash(0.6);
      }

      return { pullKg, jerkIntensity };
    }

    // 5. Пойманная рыба в руках: ручное снятие с крючка и бросок в садок или в воду
    if (this.landedFish.active) {
      this._updateLandedFishInteraction(dt, keepnetPos, onCatchResolved);
    }

    return { pullKg: 0, jerkIntensity: 0 };
  }

  _updateLandedFishInteraction(dt, keepnetPos, onCatchResolved) {
    const leftCtrl = this.rig.inputState.left.controller;
    const rightCtrl = this.rig.inputState.right.controller;
    if (!leftCtrl || !rightCtrl) return;

    const leftPos = new THREE.Vector3();
    const rightPos = new THREE.Vector3();
    leftCtrl.getWorldPosition(leftPos);
    rightCtrl.getWorldPosition(rightPos);

    // Рыба держится левой рукой и бьёт хвостом
    this.landedFish.wigglePhase += dt * 18;
    const m = this.landedFish.mesh;
    m.position.copy(leftPos).add(new THREE.Vector3(0, -0.05, -0.05));
    m.userData.tail.rotation.y = Math.sin(this.landedFish.wigglePhase) * 0.45;

    if (Math.random() < dt * 4) {
      this.rig.pulseHaptic('left', 0.25, 30);
    }

    // Шаг А: Снятие с крючка (подносим правую руку к голове рыбы и нажимаем Trigger)
    if (this.landedFish.hooked) {
      if (rightPos.distanceTo(m.position) < 0.18 && this.rig.inputState.right.trigger) {
        this.landedFish.hooked = false;
        this.rig.pulseHaptic('both', 0.4, 50);
      }
      return;
    }

    // Шаг Б: Рыба снята с крючка — отпускаем Grip левой руки над садком (в садок) или над водой (отпустить)
    if (!this.rig.inputState.left.grip) {
      const distToKeepnet = leftPos.distanceTo(keepnetPos);
      const isKept = distToKeepnet < 0.65;

      this.audio.playSplash(0.55);
      this.rig.pulseHaptic('left', 0.35, 60);

      if (isKept) {
        this.catchLog.push({
          name: this.landedFish.species.name,
          weight: this.landedFish.weight,
          isTrophy: this.landedFish.isTrophy
        });
        this.totalWeight = Number((this.totalWeight + this.landedFish.weight).toFixed(3));
      }

      if (onCatchResolved) {
        onCatchResolved({
          kept: isKept,
          species: this.landedFish.species,
          weight: this.landedFish.weight,
          isTrophy: this.landedFish.isTrophy
        });
      }

      this.landedFish.active = false;
      m.visible = false;
    }
  }
}
