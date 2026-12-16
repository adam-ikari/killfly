// 苍蝇实体:会飞、会歇脚、会逃跑,也能被拍中。
(function (root) {
  var TAU = Math.PI * 2;

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function Fly(x, y, opts) {
    opts = opts || {};
    this.x = x;
    this.y = y;
    this.size = opts.size || 18;
    this.golden = !!opts.golden;
    this.speed = opts.speed || 70;
    this.life = opts.life == null ? 6 : opts.life;
    this.minY = opts.minY || 0;
    // 底部留出的高度(道具栏等),苍蝇不会飞到这下面去。
    this.bottomPad = opts.bottomPad || 0;

    var a = Math.random() * TAU;
    this.heading = a;
    this.vx = Math.cos(a) * this.speed;
    this.vy = Math.sin(a) * this.speed;

    this.age = 0;
    this.dead = false;
    this.escaped = false;
    this.fleeing = false;
    this.fleeTimer = 0;
    this.resting = false;
    this.restTimer = 0;
    this.alert = 0;
    this.jukeTimer = 0;
    this.wingPhase = Math.random() * TAU;
    this.spawnT = 0;
    this.alpha = 1;
    this.tilt = 0;
  }

  Fly.prototype.update = function (dt) {
    var w = root.Platform.getWidth();
    var h = root.Platform.getHeight();
    // 可活动的最低点:屏幕底部再扣掉道具栏之类的占位。
    var floorY = Math.max(this.minY + 6, h - 10 - this.bottomPad);

    this.age += dt;
    this.spawnT = Math.min(1, this.spawnT + dt * 3);
    this.wingPhase += dt * (this.resting ? 24 : (this.alert > 0 ? 80 : 52));
    this.tilt += (clamp(this.vx * 0.0035, -0.3, 0.3) - this.tilt) * Math.min(1, dt * 8);

    // 警觉期:被拍子惊到后,飞得更快、更爱急转。
    if (this.alert > 0) {
      this.alert = Math.max(0, this.alert - dt);
      this.jukeTimer -= dt;
      if (this.jukeTimer <= 0) {
        this.jukeTimer = 0.15 + Math.random() * 0.25;
        this.heading += (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 1.1);
      }
    }

    if (this.dead) return;

    // 寿命到了:加速飞走并淡出。
    if (this.age > this.life && !this.fleeing) {
      this.fleeing = true;
      this.fleeTimer = 0.9;
      this.resting = false;
    }

    if (this.fleeing) {
      this.fleeTimer -= dt;
      this.x += this.vx * dt * 2;
      this.y += (this.vy - 140) * dt * 2;
      this.alpha = Math.max(0, this.fleeTimer / 0.9);
      if (this.fleeTimer <= 0) this.escaped = true;
      return;
    }

    if (this.resting) {
      this.restTimer -= dt;
      this.vx *= Math.pow(0.02, dt);
      this.vy *= Math.pow(0.02, dt);
      if (this.restTimer <= 0) {
        this.resting = false;
        this.heading = Math.random() * TAU;
        this.vx = Math.cos(this.heading) * this.speed;
        this.vy = Math.sin(this.heading) * this.speed;
      }
    } else {
      // 随机游走 + 边界回弹 + 偶尔停歇,让每只苍蝇的轨迹都不一样。
      var agility = this.alert > 0 ? 1.8 : 1;
      this.heading += (Math.random() - 0.5) * dt * 7 * agility;

      var tx = Math.cos(this.heading) * this.speed * agility;
      var ty = Math.sin(this.heading) * this.speed * agility;
      var margin = 26;

      if (this.x < margin) tx = Math.abs(tx) + 24;
      if (this.x > w - margin) tx = -Math.abs(tx) - 24;
      if (this.y < this.minY + margin) ty = Math.abs(ty) + 24;
      if (this.y > floorY - margin) ty = -Math.abs(ty) - 24;

      var k = Math.min(1, dt * 5 * agility);
      this.vx += (tx - this.vx) * k;
      this.vy += (ty - this.vy) * k;

      if (this.alert <= 0 && Math.random() < dt * 0.4) {
        this.resting = true;
        this.restTimer = 0.45 + Math.random() * 1.1;
      }
    }

    this.x = clamp(this.x + this.vx * dt, 10, w - 10);
    this.y = clamp(this.y + this.vy * dt, this.minY + 6, floorY);
  };

  // 触摸命中判定:苍蝇本体半径 + 当前苍蝇拍的拍面半径。
  Fly.prototype.hitTest = function (x, y, swatterReach) {
    if (this.dead || this.escaped) return false;
    var bodyR = Math.max(this.size, 18) * (0.5 + 0.5 * this.spawnT);
    var r = bodyR + (swatterReach || 0);
    var dx = x - this.x;
    var dy = y - this.y;
    return dx * dx + dy * dy <= r * r;
  };

  // 拍子落在近旁时惊飞:朝远离落点的方向冲刺,并短暂进入警觉状态。
  Fly.prototype.startle = function (x, y) {
    if (this.dead || this.escaped || this.fleeing) return false;

    var dx = this.x - x;
    var dy = this.y - y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var radius = 90 + this.size * 2;
    if (dist > radius) return false;

    if (dist < 0.001) {
      dx = Math.random() - 0.5;
      dy = Math.random() - 0.5;
      dist = Math.sqrt(dx * dx + dy * dy) || 1;
    }

    this.heading = Math.atan2(dy, dx);
    this.vx = (dx / dist) * this.speed * 2.6;
    this.vy = (dy / dist) * this.speed * 2.6;
    this.resting = false;
    this.alert = 1.1;
    this.jukeTimer = 0.12;
    return true;
  };

  Fly.prototype.draw = function (ctx) {
    var s = this.size * (0.4 + 0.6 * this.spawnT);
    if (s <= 0.1) return;

    var flap = 0.3 + Math.abs(Math.sin(this.wingPhase)) * 0.7;

    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);

    // 金色苍蝇自带光晕
    if (this.golden) {
      var halo = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 2.1);
      halo.addColorStop(0, 'rgba(255, 214, 92, 0.4)');
      halo.addColorStop(1, 'rgba(255, 214, 92, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, s * 2.1, 0, TAU);
      ctx.fill();
    }

    // 地面阴影
    ctx.fillStyle = 'rgba(60, 35, 5, 0.12)';
    root.Draw.ellipse(ctx, s * 0.12, s * 0.95, s * 0.72, s * 0.3, 0);
    ctx.fill();

    this.drawWing(ctx, s, -1, flap);
    this.drawWing(ctx, s, 1, flap);

    // 腿
    ctx.strokeStyle = this.golden ? 'rgba(120, 82, 8, 0.9)' : 'rgba(24, 27, 33, 0.9)';
    ctx.lineWidth = Math.max(0.8, s * 0.07);
    ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      var y0 = -s * 0.25 + i * s * 0.3;
      var len = s * (0.62 + i * 0.1);
      for (var side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        ctx.moveTo(side * s * 0.3, y0);
        ctx.quadraticCurveTo(side * (s * 0.3 + len * 0.65), y0 + s * 0.08, side * (s * 0.3 + len), y0 + s * 0.42);
        ctx.stroke();
      }
    }

    // 腹部
    var body = ctx.createLinearGradient(0, -s, 0, s * 1.1);
    if (this.golden) {
      body.addColorStop(0, '#ffe9a3');
      body.addColorStop(0.5, '#f0be33');
      body.addColorStop(1, '#9c6a08');
    } else {
      body.addColorStop(0, '#5d6675');
      body.addColorStop(0.45, '#333a45');
      body.addColorStop(1, '#101319');
    }
    ctx.fillStyle = body;
    root.Draw.ellipse(ctx, 0, s * 0.38, s * 0.56, s * 0.8, 0);
    ctx.fill();

    // 腹部纹路
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = Math.max(0.8, s * 0.05);
    for (var k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4 + k * s * 0.05, s * (0.24 + k * 0.34));
      ctx.quadraticCurveTo(0, s * (0.34 + k * 0.34), s * 0.4 - k * s * 0.05, s * (0.24 + k * 0.34));
      ctx.stroke();
    }

    // 胸部
    ctx.fillStyle = body;
    root.Draw.ellipse(ctx, 0, -s * 0.28, s * 0.46, s * 0.44, 0);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    root.Draw.ellipse(ctx, -s * 0.14, -s * 0.4, s * 0.18, s * 0.12, -0.4);
    ctx.fill();

    // 头部
    ctx.fillStyle = this.golden ? '#5a3d05' : '#23272f';
    root.Draw.ellipse(ctx, 0, -s * 0.72, s * 0.3, s * 0.28, 0);
    ctx.fill();

    // 复眼
    ctx.fillStyle = this.golden ? '#8a4b12' : '#e8452e';
    root.Draw.ellipse(ctx, -s * 0.17, -s * 0.74, s * 0.15, s * 0.2, -0.15);
    ctx.fill();
    root.Draw.ellipse(ctx, s * 0.17, -s * 0.74, s * 0.15, s * 0.2, 0.15);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    root.Draw.ellipse(ctx, -s * 0.21, -s * 0.8, s * 0.05, s * 0.07, 0);
    ctx.fill();
    root.Draw.ellipse(ctx, s * 0.13, -s * 0.8, s * 0.05, s * 0.07, 0);
    ctx.fill();

    // 金色苍蝇的闪光
    if (this.golden) {
      for (var q = 0; q < 3; q++) {
        var ang = this.wingPhase * 0.4 + q * 2.1;
        var px = Math.cos(ang) * s * 1.05;
        var py = Math.sin(ang) * s * 0.85;
        var rr = s * (0.1 + 0.05 * Math.sin(this.wingPhase * 2 + q));
        ctx.strokeStyle = 'rgba(255, 236, 160, 0.9)';
        ctx.lineWidth = Math.max(1, s * 0.06);
        ctx.beginPath();
        ctx.moveTo(px - rr, py);
        ctx.lineTo(px + rr, py);
        ctx.moveTo(px, py - rr);
        ctx.lineTo(px, py + rr);
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  Fly.prototype.drawWing = function (ctx, s, side, flap) {
    ctx.save();
    ctx.translate(side * s * 0.22, -s * 0.46);
    ctx.rotate(side * (0.85 - flap * 0.22));
    ctx.scale(1, 0.55 + flap * 0.45);

    root.Draw.ellipse(ctx, 0, -s * 0.52, s * 0.33, s * 0.6, 0);
    ctx.fillStyle = 'rgba(202, 228, 255, 0.40)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -s * 1.02);
    ctx.quadraticCurveTo(side * s * 0.08, -s * 0.55, 0, -s * 0.08);
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.3)';
    ctx.stroke();

    ctx.restore();
  };

  root.Fly = Fly;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
