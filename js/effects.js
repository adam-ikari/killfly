// 打击特效:残留血渍、飞溅颗粒、得分飘字、空拍痕迹和震屏。
(function (root) {
  var TAU = Math.PI * 2;

  function Effects() {
    this.splats = [];
    this.popups = [];
    this.particles = [];
    this.marks = [];
    this.bolts = [];
    this.shake = 0;
  }

  Effects.prototype.clear = function () {
    this.splats.length = 0;
    this.popups.length = 0;
    this.particles.length = 0;
    this.marks.length = 0;
    this.bolts.length = 0;
    this.shake = 0;
  };

  // 电蚊拍的电弧
  Effects.prototype.bolt = function (x1, y1, x2, y2) {
    this.bolts.push({ x1: x1, y1: y1, x2: x2, y2: y2, life: 0.2, maxLife: 0.2 });
  };

  Effects.prototype.splat = function (x, y, golden) {
    var drops = [];
    var n = 7 + Math.floor(Math.random() * 5);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU;
      var d = 10 + Math.random() * 26;
      drops.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 1.5 + Math.random() * 4 });
    }

    var blob = [];
    var m = 11;
    for (var j = 0; j < m; j++) blob.push(0.7 + Math.random() * 0.5);

    this.splats.push({
      x: x, y: y,
      golden: golden,
      life: 5, maxLife: 5,
      drops: drops,
      blob: blob,
      rot: Math.random() * TAU
    });
    if (this.splats.length > 14) this.splats.shift();
  };

  Effects.prototype.popup = function (x, y, text, color) {
    this.popups.push({ x: x, y: y, text: text, color: color, life: 0.9, maxLife: 0.9 });
  };

  Effects.prototype.burst = function (x, y, golden) {
    var n = golden ? 14 : 8;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU;
      var sp = 60 + Math.random() * 160;
      this.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: 1.5 + Math.random() * 3,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color: golden ? '#f3c33c' : '#3d4a36'
      });
    }
  };

  Effects.prototype.mark = function (x, y) {
    this.marks.push({ x: x, y: y, life: 0.28, maxLife: 0.28, rot: (Math.random() - 0.5) * 0.6 });
  };

  Effects.prototype.update = function (dt) {
    var i;
    var p;

    for (i = this.splats.length - 1; i >= 0; i--) {
      this.splats[i].life -= dt;
      if (this.splats[i].life <= 0) this.splats.splice(i, 1);
    }

    for (i = this.popups.length - 1; i >= 0; i--) {
      p = this.popups[i];
      p.life -= dt;
      p.y -= dt * 48;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    for (i = this.particles.length - 1; i >= 0; i--) {
      p = this.particles[i];
      p.life -= dt;
      p.vy += 320 * dt;
      p.vx *= Math.pow(0.2, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (i = this.marks.length - 1; i >= 0; i--) {
      this.marks[i].life -= dt;
      if (this.marks[i].life <= 0) this.marks.splice(i, 1);
    }

    for (i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    this.shake = Math.max(0, this.shake - dt * 55);
  };

  Effects.prototype.drawBolts = function (ctx) {
    for (var i = 0; i < this.bolts.length; i++) {
      var b = this.bolts[i];
      var a = b.life / b.maxLife;

      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      var segs = 4;
      for (var s = 1; s < segs; s++) {
        var t = s / segs;
        var mx = b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 18;
        var my = b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 18;
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(b.x2, b.y2);

      ctx.strokeStyle = 'rgba(143, 212, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = 'rgba(143, 212, 255, 0.6)';
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.restore();
    }
  };

  Effects.prototype.drawSplats = function (ctx) {
    for (var i = 0; i < this.splats.length; i++) {
      var s = this.splats[i];
      var a = Math.min(1, s.life / 1.4);

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = s.golden ? '#c9a02b' : '#55613f';

      ctx.beginPath();
      for (var j = 0; j < s.blob.length; j++) {
        var ang = (j / s.blob.length) * TAU;
        var rr = 13 * s.blob[j];
        var px = Math.cos(ang) * rr;
        var py = Math.sin(ang) * rr;
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      for (var k = 0; k < s.drops.length; k++) {
        var d = s.drops[k];
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, TAU);
        ctx.fill();
      }

      ctx.globalAlpha = a * 0.45;
      ctx.fillStyle = s.golden ? '#6b4f08' : '#2f3524';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, TAU);
      ctx.fill();

      ctx.restore();
    }
  };

  Effects.prototype.drawParticles = function (ctx) {
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  Effects.prototype.drawPopups = function (ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < this.popups.length; i++) {
      var p = this.popups[i];
      var a = Math.max(0, Math.min(1, p.life / 0.35));
      var pop = 1 + (1 - p.life / p.maxLife) * 0.25;

      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.scale(pop, pop);
      ctx.font = root.Draw.font(22, 'bold');
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  };

  Effects.prototype.drawMarks = function (ctx) {
    for (var i = 0; i < this.marks.length; i++) {
      var m = this.marks[i];
      var t = 1 - m.life / m.maxLife;

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot);
      ctx.globalAlpha = (1 - t) * 0.5;
      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.arc(0, 0, 16 + t * 14, 0, TAU);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, 8);
      ctx.moveTo(8, -8);
      ctx.lineTo(-8, 8);
      ctx.stroke();

      ctx.restore();
    }
  };

  root.Effects = Effects;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
