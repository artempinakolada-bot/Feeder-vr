export class SonarDisplay {
  constructor(canvas, texture, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.texture = texture;
    this.world = world;

    this.history = [];
    this.maxSamples = 90;
    this.screenMode = 'sonar';
    this.sampleTimer = 0;
  }

  recordScan(x, dist, fishCountAtSpot = 0) {
    const info = this.world.getBottomInfo(x, dist);
    this.history.push({
      dist: Number(dist.toFixed(1)),
      depth: info.depth,
      bottomType: info.bottomType,
      hardness: info.hardness,
      hasFish: fishCountAtSpot > 0
    });
    if (this.history.length > this.maxSamples) {
      this.history.shift();
    }
  }

  update(dt, physicsState, economyState, shopItems, selectedShopIndex) {
    if (this.screenMode === 'sonar' && physicsState.mode === 'sonar' && physicsState.phase === 'bottom') {
      this.sampleTimer -= dt;
      if (this.sampleTimer <= 0) {
        const dist = Math.max(0, -(physicsState.rigPos?.z || 0));
        this.recordScan(0, dist, 0);
        this.sampleTimer = 0.25;
      }
    }

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#0b1117';
    ctx.fillRect(0, 0, w, h);

    if (this.screenMode === 'shop') {
      this._renderShop(ctx, w, h, economyState, shopItems, selectedShopIndex);
    } else {
      this._renderSonar(ctx, w, h, physicsState);
    }

    this.texture.needsUpdate = true;
  }

  _renderSonar(ctx, w, h, physicsState) {
    ctx.fillStyle = '#15202b';
    ctx.fillRect(0, 0, w, 90);
    ctx.fillStyle = '#ff8c24';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('ЭХОЛОТ МАЯК PRO', 24, 42);

    const last = this.history[this.history.length - 1];
    ctx.fillStyle = '#e6edf3';
    ctx.font = '24px sans-serif';
    ctx.fillText(
      last ? `Глубина: ${last.depth} м  |  Дист: ${last.dist} м` : 'Забросьте эхолот в воду',
      24,
      76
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

    if (this.history.length > 1) {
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

        if (s.hasFish) {
          ctx.strokeStyle = '#00f5d4';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(x + stepX * 0.5, bottomY - 35, 14, Math.PI * 1.15, Math.PI * 1.85);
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
    ctx.fillStyle = '#9fb0c0';
    ctx.font = '24px sans-serif';
    ctx.fillText(`Грунт: ${last ? groundNames[last.bottomType] : '—'}`, 24, 815);
    ctx.fillText(`Клипса: ${physicsState.clipDistance.toFixed(1)} м  |  Дужка: ${physicsState.bailOpen ? 'ОТКРЫТА' : 'ЗАКРЫТА'}`, 24, 855);
    ctx.fillText(`Промокание: ${Math.round(this.world.env.wetness * 100)}%`, 24, 895);
  }

  _renderShop(ctx, w, h, economyState, shopItems, selectedIndex) {
    ctx.fillStyle = '#182430';
    ctx.fillRect(0, 0, w, 95);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('МАГАЗИН СНАСТЕЙ', 24, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px sans-serif';
    ctx.fillText(`Баланс: ${economyState.money} ₽`, 24, 78);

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
}
