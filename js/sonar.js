export class SonarDisplay {
  constructor(canvas, texture, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.texture = texture;
    this.world = world;

    this.history = [];
    this.maxSamples = 90;
    this.screenMode = 'sonar'; // 'sonar' | 'shop' | 'locations'
    this.sampleTimer = 0;
  }

  recordScan(x, dist, fishCountAtSpot = 0, feedConc = 0) {
    const info = this.world.getBottomInfo(x, dist);
    this.history.push({
      dist: Number(dist.toFixed(1)),
      depth: info.depth,
      bottomType: info.bottomType,
      hardness: info.hardness,
      hasFish: fishCountAtSpot > 0,
      hasFeed: feedConc > 0.5
    });
    if (this.history.length > this.maxSamples) {
      this.history.shift();
    }
  }

  update(dt, physicsState, economyState, shopItems, selectedShopIndex, locations, selectedLocIndex, fishSim = null) {
    const pos = physicsState.rigPos;
    const inWater = pos && pos.z < -0.8 && pos.y <= 0.15;

    if (physicsState.mode === 'sonar' && inWater) {
      this.sampleTimer -= dt;
      if (this.sampleTimer <= 0) {
        const dist = Math.hypot(pos.x, Math.max(0, -pos.z));
        const feedConc = fishSim ? fishSim.getFeedConcentrationAt(pos.x, dist) : 0;
        const fishHere = feedConc >= 1.0 || Math.random() < 0.28 ? 1 : 0;
        this.recordScan(pos.x, dist, fishHere, feedConc);
        this.sampleTimer = 0.16;
      }
    }

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#0b1117';
    ctx.fillRect(0, 0, w, h);

    if (this.screenMode === 'shop') {
      this._renderShop(ctx, w, h, economyState, shopItems, selectedShopIndex);
    } else if (this.screenMode === 'locations') {
      this._renderLocations(ctx, w, h, locations, selectedLocIndex);
    } else {
      this._renderSonar(ctx, w, h, physicsState);
    }

    this.texture.needsUpdate = true;
  }

  _renderSonar(ctx, w, h, physicsState) {
    ctx.fillStyle = '#15202b';
    ctx.fillRect(0, 0, w, 90);
    ctx.fillStyle = '#ff8c24';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`ЭХОЛОТ | ${this.world.currentLocation.name}`, 20, 40);

    const last = this.history[this.history.length - 1];
    ctx.fillStyle = '#e6edf3';
    ctx.font = '23px sans-serif';
    ctx.fillText(
      last ? `Глубина: ${last.depth} м  |  Дист: ${last.dist} м` : 'Кнопка A -> Эхолот -> Заброс',
      20,
      74
    );

    const chartTop = 110;
    const chartHeight = 640;
    ctx.strokeStyle = '#1e2d3d';
    ctx.lineWidth = 2;
    for (let m = 0; m <= 10; m += 2) {
      const y = chartTop + (m / 10) * chartHeight;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillStyle = '#6e8399';
      ctx.font = '20px sans-serif';
      ctx.fillText(`${m}м`, w - 55, y - 6);
    }

    if (this.history.length > 0) {
      const stepX = w / this.maxSamples;
      for (let i = 0; i < this.history.length; i++) {
        const s = this.history[i];
        const x = i * stepX;
        const bottomY = chartTop + (Math.min(10, s.depth) / 10) * chartHeight;

        ctx.fillStyle = 'rgba(20, 75, 115, 0.25)';
        ctx.fillRect(x, chartTop, stepX + 1, bottomY - chartTop);

        ctx.fillStyle =
          s.bottomType === 'stones' ? '#ff4d24' :
          s.bottomType === 'shell' ? '#ffb020' :
          s.bottomType === 'sand' ? '#639a67' : '#3d4c5c';

        ctx.fillRect(x, bottomY, stepX + 1, chartHeight + chartTop - bottomY);

        if (s.hasFeed) {
          ctx.fillStyle = 'rgba(180, 140, 70, 0.65)';
          ctx.beginPath();
          ctx.arc(x + stepX * 0.5, bottomY - 12, 10, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.hasFish) {
          ctx.strokeStyle = '#00f5d4';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x + stepX * 0.5, bottomY - 38, 14, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }
    }

    ctx.fillStyle = '#15202b';
    ctx.fillRect(0, 770, w, 190);
    const groundNames = {
      silt: 'Мягкий ил',
      sand: 'Плотный песок',
      shell: 'Ракушечник (перспективно!)',
      stones: 'Каменистая бровка'
    };
    const modeNames = { feeder: 'Фидер', marker: 'Маркер', sonar: 'Эхолот' };
    const feederType = physicsState.isBigFeeder ? 'Закорм. стакан' : 'Рабочая клетка';
    ctx.fillStyle = '#9fb0c0';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Режим (A): ${modeNames[physicsState.mode]} | ${feederType}`, 20, 810);
    const clipText = physicsState.clipDistance !== null ? `${physicsState.clipDistance.toFixed(0)} м` : 'СНЯТА';
    ctx.fillText(`Грунт: ${last ? groundNames[last.bottomType] : '—'} | Клипса (B): ${clipText}`, 20, 850);
    ctx.fillText(`Дужка: ${physicsState.bailOpen ? 'ОТКРЫТА' : 'ЗАКРЫТА'} | Влага: ${Math.round(this.world.env.wetness * 100)}%`, 20, 890);
    ctx.fillStyle = '#6e8399';
    ctx.font = '19px sans-serif';
    ctx.fillText('Кнопка X: Эхолот -> Магазин -> Локации', 20, 932);
  }

  _renderShop(ctx, w, h, economyState, shopItems, selectedIndex) {
    ctx.fillStyle = '#182430';
    ctx.fillRect(0, 0, w, 95);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('МАГАЗИН СНАСТЕЙ (Y — купить)', 20, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px sans-serif';
    ctx.fillText(`Баланс: ${economyState.money} ₽`, 20, 78);

    let y = 125;
    shopItems.forEach((item, idx) => {
      const selected = idx === selectedIndex;
      ctx.fillStyle = selected ? '#25394d' : '#111922';
      ctx.fillRect(18, y - 32, w - 36, 78);

      ctx.fillStyle = selected ? '#ff9d3b' : '#e6edf3';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(item.name, 30, y);

      ctx.fillStyle = '#9fb0c0';
      ctx.font = '19px sans-serif';
      ctx.fillText(item.desc, 30, y + 28);

      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(`${item.price} ₽`, w - 135, y + 10);

      y += 90;
    });
  }

  _renderLocations(ctx, w, h, locations, selectedIndex) {
    ctx.fillStyle = '#182430';
    ctx.fillRect(0, 0, w, 95);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('ВЫБОР ВОДОЁМА', 20, 42);
    ctx.fillStyle = '#9fb0c0';
    ctx.font = '21px sans-serif';
    ctx.fillText('Левый стик — выбор, Y — перейти на водоём', 20, 78);

    let y = 140;
    locations.forEach((loc, idx) => {
      const isCurrent = idx === this.world.currentLocationIndex;
      const selected = idx === selectedIndex;
      ctx.fillStyle = selected ? '#25394d' : '#111922';
      ctx.fillRect(18, y - 36, w - 36, 130);

      ctx.fillStyle = selected ? '#ff9d3b' : '#e6edf3';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`${loc.name}${isCurrent ? ' [ВЫ ТУТ]' : ''}`, 30, y);

      ctx.fillStyle = '#9fb0c0';
      ctx.font = '20px sans-serif';
      ctx.fillText(loc.desc.slice(0, 42), 30, y + 36);
      ctx.fillText(loc.desc.slice(42), 30, y + 64);

      y += 155;
    });
  }
}
