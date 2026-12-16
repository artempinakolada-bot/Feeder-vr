import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const LOCATIONS = [
  {
    id: 'pond',
    name: 'Карасёвый пруд',
    desc: 'Стоячая вода, ил и песок, глубина до 3.5 м. Карась, карп, плотва.',
    waterColor: 0x1b3d32,
    farShoreRadius: 95,
    farShoreColor: 0x26381c,
    currentSpeed: 0.0,
    skyTurbidity: 6
  },
  {
    id: 'toshnya',
    name: 'Река Тошня',
    desc: 'Живое течение, глинистые бровки, ракушка на 17 м и яма 5.5 м. Лещ, плотва.',
    waterColor: 0x1a3833,
    farShoreRadius: 125,
    farShoreColor: 0x23331a,
    currentSpeed: 0.55,
    skyTurbidity: 4.5
  },
  {
    id: 'river',
    name: 'Река Волхов (Бровка)',
    desc: 'Умеренное течение, ракушечник на 21 м и русло 6 м. Лещ, густера, плотва.',
    waterColor: 0x14333b,
    farShoreRadius: 190,
    farShoreColor: 0x1f2e20,
    currentSpeed: 0.45,
    skyTurbidity: 4
  },
  {
    id: 'lake',
    name: 'Озеро Ладожское (Свал)',
    desc: 'Каменистая гряда на 32 м, глубина до 9 м. Трофейный лещ и крупный карп.',
    waterColor: 0x102936,
    farShoreRadius: 340,
    farShoreColor: 0x1a2624,
    currentSpeed: 0.15,
    skyTurbidity: 3
  }
];

export class FishingWorld {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    this.currentLocationIndex = 1; // По умолчанию Река Тошня
    this.env = {
      timeOfDay: 6.5,
      timeSpeed: 1 / 60,
      weather: 'clear',
      rainIntensity: 0.0,
      windSpeed: 2.0,
      windDirection: new THREE.Vector2(0.7, 0.7).normalize(),
      wetness: 0.0
    };

    this.wettableMaterials = [];
    this.reeds = [];
    this.ripples = [];
    this.baitClouds = [];
    this.rainSystem = null;

    this._initSkyAndLighting();
    this._initWater();
    this._initShoreAndVegetation();
    this._initRainParticles();
  }

  get currentLocation() {
    return LOCATIONS[this.currentLocationIndex];
  }

  setLocation(index) {
    this.currentLocationIndex = (index + LOCATIONS.length) % LOCATIONS.length;
    const loc = this.currentLocation;
    this.waterMat.color.setHex(loc.waterColor);
    if (this.farShore) {
      const scale = loc.farShoreRadius / 190;
      this.farShore.scale.set(scale, 1, scale);
      this.farShore.material.color.setHex(loc.farShoreColor);
    }
  }

  registerWettableMaterial(material, dryRoughness, wetRoughness, darkenFactor = 0.72) {
    this.wettableMaterials.push({
      material,
      dryRoughness,
      wetRoughness,
      dryColor: material.color.clone(),
      darkenFactor
    });
  }

  spawnWaterRipple(x, z, maxRadius = 1.4) {
    const ringGeo = new THREE.RingGeometry(0.05, 0.09, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xdbeeff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(x, 0.02, z);
    this.scene.add(mesh);
    this.ripples.push({ mesh, age: 0, maxAge: 1.8, maxRadius });
  }

  spawnBaitCloud(x, y, z, amount = 1.0) {
    const count = Math.round(45 * amount);
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = x + (Math.random() - 0.5) * 0.9;
      positions[i * 3 + 1] = y + Math.random() * 0.35;
      positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.9;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0x8c6d46,
      size: 0.08,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });

    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.baitClouds.push({ points, age: 0, maxAge: 45 + amount * 25 });
  }

  _initSkyAndLighting() {
    this.sky = new Sky();
    this.sky.scale.setScalar(10000);
    this.scene.add(this.sky);

    this.sun = new THREE.Vector3();
    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 80;
    const d = 12;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x9ec5e8, 0x3b4a2e, 0.8);
    this.scene.add(this.hemiLight);

    this.headlamp = new THREE.SpotLight(0xfff5e0, 0, 28, Math.PI / 4, 0.5, 1.2);
    this.headlamp.position.set(0, 1.25, 0.05);
    this.headlamp.target.position.set(0, 0.4, -6);
    this.scene.add(this.headlamp, this.headlamp.target);

    this.scene.fog = new THREE.FogExp2(0x9db4c7, 0.0038);
  }
  _initWater() {
    const waterGeo = new THREE.PlaneGeometry(600, 600, 128, 128);
    waterGeo.rotateX(-Math.PI / 2);

    this.waterMat = new THREE.MeshStandardMaterial({
      color: this.currentLocation.waterColor,
      roughness: 0.14,
      metalness: 0.65
    });

    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.set(0, 0, -260);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    this.waterBaseVertices = Float32Array.from(waterGeo.attributes.position.array);
  }

  _initShoreAndVegetation() {
    const shoreGeo = new THREE.PlaneGeometry(400, 80, 64, 16);
    shoreGeo.rotateX(-Math.PI / 2);
    const pos = shoreGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const y = z < 0 ? z * 0.25 : Math.min(1.2, z * 0.08 + Math.sin(pos.getX(i) * 0.2) * 0.12);
      pos.setY(i, y);
    }
    shoreGeo.computeVertexNormals();

    const shoreMat = new THREE.MeshStandardMaterial({
      color: 0x3a4728,
      roughness: 0.92,
      metalness: 0.02
    });
    this.registerWettableMaterial(shoreMat, 0.92, 0.45, 0.65);

    const shoreMesh = new THREE.Mesh(shoreGeo, shoreMat);
    shoreMesh.position.set(0, 0, 20);
    shoreMesh.receiveShadow = true;
    this.scene.add(shoreMesh);

    const farShoreGeo = new THREE.CylinderGeometry(190, 200, 16, 64, 1, true);
    const farShoreMat = new THREE.MeshStandardMaterial({
      color: this.currentLocation.farShoreColor,
      roughness: 0.95,
      side: THREE.BackSide
    });
    this.farShore = new THREE.Mesh(farShoreGeo, farShoreMat);
    this.farShore.position.set(0, 5.5, -20);
    this.scene.add(this.farShore);

    const reedGeo = new THREE.CylinderGeometry(0.008, 0.018, 1.9, 5);
    reedGeo.translate(0, 0.95, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x4e662b, roughness: 0.75 });
    this.registerWettableMaterial(reedMat, 0.75, 0.35, 0.75);

    for (let i = 0; i < 160; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (3.2 + Math.random() * 24);
      const z = -1.5 - Math.random() * 14;
      const reed = new THREE.Mesh(reedGeo, reedMat);
      reed.position.set(x, -0.2, z);
      reed.scale.y = 0.7 + Math.random() * 0.6;
      reed.rotation.z = (Math.random() - 0.5) * 0.15;
      this.scene.add(reed);
      this.reeds.push({ mesh: reed, phase: Math.random() * Math.PI * 2 });
    }
  }

  _initRainParticles() {
    const count = 2500;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 1] = Math.random() * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24 - 4;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xc8dcf0,
      size: 0.04,
      transparent: true,
      opacity: 0.0
    });

    this.rainSystem = new THREE.Points(geo, mat);
    this.scene.add(this.rainSystem);
  }

  getBottomInfo(x, dist) {
    const locId = this.currentLocation.id;
    const lateralVar = Math.sin(x * 0.18) * 1.5;
    const d = dist + lateralVar;

    if (locId === 'pond') {
      if (d < 10) return { depth: Number((0.7 + d * 0.12).toFixed(2)), bottomType: 'sand', hardness: 0.45 };
      if (d < 26) return { depth: Number((1.9 + Math.sin(d * 0.25) * 0.3).toFixed(2)), bottomType: 'silt', hardness: 0.15 };
      return { depth: 3.2, bottomType: 'silt', hardness: 0.12 };
    }

    if (locId === 'toshnya') {
      if (d < 9) return { depth: Number((0.9 + d * 0.16).toFixed(2)), bottomType: 'sand', hardness: 0.48 };
      if (d >= 15 && d <= 19.5) return { depth: Number((2.3 + ((d - 15) / 4.5) * 1.8).toFixed(2)), bottomType: 'shell', hardness: 0.86 };
      if (d < 32) return { depth: Number((4.1 + Math.sin(d * 0.35) * 0.4).toFixed(2)), bottomType: 'silt', hardness: 0.18 };
      return { depth: 5.5, bottomType: 'stones', hardness: 0.92 };
    }

    if (locId === 'lake') {
      if (d < 15) return { depth: Number((1.2 + d * 0.18).toFixed(2)), bottomType: 'sand', hardness: 0.5 };
      if (d >= 29 && d <= 36) return { depth: Number((3.9 + ((d - 29) / 7) * 3.2).toFixed(2)), bottomType: 'stones', hardness: 0.95 };
      return { depth: Number(Math.min(9.5, 4.5 + d * 0.08).toFixed(2)), bottomType: 'shell', hardness: 0.78 };
    }

    let depth = 1.2;
    let bottomType = 'sand';
    let hardness = 0.5;

    if (d < 12) {
      depth = 0.8 + (d / 12) * 1.4;
      bottomType = 'sand';
      hardness = 0.45;
    } else if (d < 18) {
      depth = 2.2 + ((d - 12) / 6) * 0.8;
      bottomType = 'silt';
      hardness = 0.15;
    } else if (d >= 18 && d <= 23.0) {
      depth = 3.0 + ((d - 18) / 5.0) * 1.9;
      bottomType = 'shell';
      hardness = 0.88;
    } else if (d < 41) {
      depth = 4.9 + Math.sin(d * 0.3) * 0.25;
      bottomType = 'silt';
      hardness = 0.12;
    } else if (d >= 41 && d <= 46.5) {
      depth = 4.9 + ((d - 41) / 5.5) * 2.4;
      bottomType = 'stones';
      hardness = 0.95;
    } else {
      depth = 7.3 + Math.min(2.5, (d - 46.5) * 0.12);
      bottomType = 'silt';
      hardness = 0.2;
    }

    return { depth: Number(depth.toFixed(2)), bottomType, hardness };
  }
  setWeather(weatherType) {
    this.env.weather = weatherType;
    if (weatherType === 'clear') {
      this.env.rainIntensity = 0.0;
      this.env.windSpeed = 1.8;
    } else if (weatherType === 'cloudy') {
      this.env.rainIntensity = 0.0;
      this.env.windSpeed = 4.2;
    } else if (weatherType === 'rain') {
      this.env.rainIntensity = 0.85;
      this.env.windSpeed = 5.5;
    }
  }

  update(dt, elapsedTime) {
    this.env.timeOfDay = (this.env.timeOfDay + dt * this.env.timeSpeed) % 24;
    const sunAngle = ((this.env.timeOfDay - 6) / 24) * Math.PI * 2;
    const elevation = Math.sin(sunAngle);

    const phi = THREE.MathUtils.degToRad(90 - elevation * 65);
    const theta = THREE.MathUtils.degToRad(160);
    this.sun.setFromSphericalCoords(1, phi, theta);

    const uniforms = this.sky.material.uniforms;
    uniforms['sunPosition'].value.copy(this.sun);
    uniforms['turbidity'].value = this.env.weather === 'clear' ? this.currentLocation.skyTurbidity : 14;
    uniforms['rayleigh'].value = this.env.weather === 'clear' ? 2.2 : 0.6;

    this.sunLight.position.copy(this.sun).multiplyScalar(40);
    const dayFactor = THREE.MathUtils.clamp((elevation + 0.15) / 0.6, 0.05, 1.0);
    const weatherDim = this.env.weather === 'rain' ? 0.45 : (this.env.weather === 'cloudy' ? 0.65 : 1.0);

    this.sunLight.intensity = 2.4 * dayFactor * weatherDim;
    this.hemiLight.intensity = (0.25 + 0.65 * dayFactor) * weatherDim;

    const isNight = elevation < 0.05;
    this.headlamp.intensity = isNight ? 2.8 : 0;

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.ripples.splice(i, 1);
      } else {
        const p = r.age / r.maxAge;
        const scale = 1 + p * r.maxRadius * 12;
        r.mesh.scale.set(scale, scale, 1);
        r.mesh.material.opacity = (1 - p) * 0.7;
      }
    }

    const current = this.currentLocation.currentSpeed;
    for (let i = this.baitClouds.length - 1; i >= 0; i--) {
      const c = this.baitClouds[i];
      c.age += dt;
      if (c.age >= c.maxAge) {
        this.scene.remove(c.points);
        c.points.geometry.dispose();
        c.points.material.dispose();
        this.baitClouds.splice(i, 1);
      } else {
        const posAttr = c.points.geometry.attributes.position;
        for (let k = 0; k < posAttr.count; k++) {
          posAttr.setX(k, posAttr.getX(k) + current * dt * 0.15 + (Math.random() - 0.5) * 0.01);
          posAttr.setY(k, posAttr.getY(k) + Math.sin(elapsedTime * 2 + k) * 0.002);
        }
        posAttr.needsUpdate = true;
        c.points.material.opacity = (1 - c.age / c.maxAge) * 0.55;
      }
    }

    const pos = this.waterMesh.geometry.attributes.position;
    const waveAmp = 0.015 + this.env.windSpeed * 0.012;
    for (let i = 0; i < pos.count; i++) {
      const bx = this.waterBaseVertices[i * 3];
      const bz = this.waterBaseVertices[i * 3 + 2];
      const wave =
        Math.sin(bx * 0.45 + elapsedTime * 2.1) * waveAmp +
        Math.cos(bz * 0.6 + elapsedTime * 1.7) * waveAmp * 0.7;
      pos.setY(i, wave);
    }
    pos.needsUpdate = true;

    for (const r of this.reeds) {
      r.mesh.rotation.x = Math.sin(elapsedTime * (1.5 + this.env.windSpeed * 0.3) + r.phase) * 0.04 * this.env.windSpeed;
    }

    if (this.env.rainIntensity > 0.05) {
      this.env.wetness = Math.min(1, this.env.wetness + dt * 0.08 * this.env.rainIntensity);
      this.rainSystem.material.opacity = this.env.rainIntensity * 0.65;
      const rPos = this.rainSystem.geometry.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        let y = rPos.getY(i) - dt * 14;
        if (y < 0) y = 12;
        rPos.setY(i, y);
      }
      rPos.needsUpdate = true;
    } else {
      const dryRate = 0.015 + dayFactor * 0.02 + this.env.windSpeed * 0.004;
      this.env.wetness = Math.max(0, this.env.wetness - dt * dryRate);
      this.rainSystem.material.opacity = 0;
    }

    for (const item of this.wettableMaterials) {
      item.material.roughness = THREE.MathUtils.lerp(
        item.dryRoughness,
        item.wetRoughness,
        this.env.wetness
      );
      const shade = THREE.MathUtils.lerp(1.0, item.darkenFactor, this.env.wetness);
      item.material.color.copy(item.dryColor).multiplyScalar(shade);
    }
  }
}
