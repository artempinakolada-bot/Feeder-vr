import * as THREE from 'three';

export class SoundEngine {
  constructor(camera) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);
    this.ctx = this.listener.context;
    this.isInitialized = false;

    this.windGain = null;
    this.rainGain = null;
    this.waterGain = null;
    this.cricketTimer = 0;
    this.birdTimer = 0;
  }

  init() {
    if (this.isInitialized) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.isInitialized = true;

    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    this.windGain = this._createFilteredLoop(noiseBuffer, 'bandpass', 380, 1.4, 0.02);
    this.rainGain = this._createFilteredLoop(noiseBuffer, 'highpass', 1800, 0.7, 0.0);
    this.waterGain = this._createFilteredLoop(noiseBuffer, 'lowpass', 240, 1.0, 0.03);
  }

  _createFilteredLoop(buffer, type, freq, Q, initialGain) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = Q;

    const gain = this.ctx.createGain();
    gain.gain.value = initialGain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    return gain;
  }

  update(dt, envState) {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;

    const targetWind = 0.015 + envState.windSpeed * 0.012;
    const targetRain = envState.rainIntensity * 0.25;
    const targetWater = 0.02 + envState.windSpeed * 0.006;

    this.windGain.gain.setTargetAtTime(targetWind, now, 0.5);
    this.rainGain.gain.setTargetAtTime(targetRain, now, 0.5);
    this.waterGain.gain.setTargetAtTime(targetWater, now, 0.5);

    const isNight = envState.timeOfDay < 5.5 || envState.timeOfDay > 20.5;
    if (!isNight && envState.rainIntensity < 0.4) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.playBirdChirp();
        this.birdTimer = 3.5 + Math.random() * 7;
      }
    } else if (isNight && envState.rainIntensity < 0.3) {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.playCricket();
        this.cricketTimer = 1.2 + Math.random() * 2.5;
      }
    }
  }

  playBirdChirp() {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 2600 + Math.random() * 1400;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playCricket() {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(4200, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playBailClick(open = true) {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(open ? 1400 : 950, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.03);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playDragClick(speedRatio = 1) {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2100 + speedRatio * 700, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.012);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.018);
  }

  playSplash(intensity = 0.5) {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    const dur = 0.25 + intensity * 0.4;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.28));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }
}
