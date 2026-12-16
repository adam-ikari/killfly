// 界面绘制:开始页、HUD、道具栏、商店、结算面板。
(function (root) {
  var Draw = root.Draw;
  var TAU = Math.PI * 2;

  function textWidth(ctx, text) {
    if (!ctx.measureText) return text.length * 8;
    var m = ctx.measureText(text);
    return m && typeof m.width === 'number' ? m.width : text.length * 8;
  }

  function coin(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = '#f3c33c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, TAU);
    ctx.fillStyle = '#d89a1a';
    ctx.fill();
  }

  function drawButton(ctx, r, label, variant) {
    ctx.save();

    // 底部投影
    Draw.roundRect(ctx, r.x, r.y + 4, r.w, r.h, r.h / 2);
    ctx.fillStyle = 'rgba(140, 70, 20, 0.35)';
    ctx.fill();

    // 主体
    Draw.roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2);
    if (variant === 'soft') {
      ctx.fillStyle = '#fffaf0';
      ctx.fill();
      ctx.strokeStyle = 'rgba(61, 51, 37, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      var g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, '#ffa04d');
      g.addColorStop(1, '#ff7326');
      ctx.fillStyle = g;
      ctx.fill();
    }

    if (variant !== 'soft') {
      Draw.roundRect(ctx, r.x + 5, r.y + 5, r.w - 10, r.h * 0.4, r.h * 0.2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.fill();
    }

    ctx.fillStyle = variant === 'soft' ? '#3d3325' : '#fff';
    ctx.font = Draw.font(r.h * 0.34, 'bold');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);

    ctx.restore();
  }

  // ---- 图标 ----

  function iconSwatter(ctx, x, y, s, color, electric) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.55);

    // 柄
    Draw.roundRect(ctx, -s * 0.05, s * 0.12, s * 0.1, s * 0.45, s * 0.05);
    ctx.fillStyle = '#8a5a2b';
    ctx.fill();

    // 拍面
    Draw.roundRect(ctx, -s * 0.3, -s * 0.44, s * 0.6, s * 0.52, s * 0.16);
    ctx.fillStyle = color;
    ctx.fill();

    // 网纹
    ctx.save();
    Draw.roundRect(ctx, -s * 0.3, -s * 0.44, s * 0.6, s * 0.52, s * 0.16);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(1, s * 0.035);
    for (var i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.3 + i * s * 0.15, -s * 0.44);
      ctx.lineTo(-s * 0.3 + i * s * 0.15, s * 0.08);
      ctx.stroke();
    }
    for (var j = 1; j < 3; j++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.44 + j * s * 0.17);
      ctx.lineTo(s * 0.3, -s * 0.44 + j * s * 0.17);
      ctx.stroke();
    }
    ctx.restore();

    // 电蚊拍的闪电
    if (electric) {
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = Math.max(1.5, s * 0.05);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.38);
      ctx.lineTo(-s * 0.08, -s * 0.22);
      ctx.lineTo(s * 0.04, -s * 0.2);
      ctx.lineTo(-s * 0.06, -s * 0.04);
      ctx.stroke();
    }

    ctx.restore();
  }

  function iconSpray(ctx, x, y, s) {
    // 瓶身
    Draw.roundRect(ctx, x - s * 0.28, y - s * 0.18, s * 0.5, s * 0.6, s * 0.1);
    ctx.fillStyle = '#7fae5a';
    ctx.fill();

    // 喷头
    Draw.roundRect(ctx, x - s * 0.1, y - s * 0.4, s * 0.3, s * 0.18, s * 0.06);
    ctx.fillStyle = '#4f7d3a';
    ctx.fill();

    // 喷嘴
    ctx.fillStyle = '#4f7d3a';
    ctx.fillRect(x + s * 0.18, y - s * 0.36, s * 0.16, s * 0.06);

    // 雾气
    ctx.fillStyle = 'rgba(80, 130, 60, 0.7)';
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + s * 0.42 + i * s * 0.1, y - s * 0.4 + (i % 2) * s * 0.12, s * 0.045, 0, TAU);
      ctx.fill();
    }
  }

  function iconHourglass(ctx, x, y, s) {
    // 上下横梁
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x - s * 0.34, y - s * 0.44, s * 0.68, s * 0.07);
    ctx.fillRect(x - s * 0.34, y + s * 0.38, s * 0.68, s * 0.07);

    // 玻璃
    ctx.beginPath();
    ctx.moveTo(x - s * 0.3, y - s * 0.4);
    ctx.lineTo(x + s * 0.3, y - s * 0.4);
    ctx.lineTo(x + s * 0.07, y);
    ctx.lineTo(x + s * 0.3, y + s * 0.4);
    ctx.lineTo(x - s * 0.3, y + s * 0.4);
    ctx.lineTo(x - s * 0.07, y);
    ctx.closePath();
    ctx.fillStyle = '#e0a23a';
    ctx.fill();

    // 沙子
    ctx.beginPath();
    ctx.moveTo(x - s * 0.16, y + s * 0.3);
    ctx.lineTo(x + s * 0.16, y + s * 0.3);
    ctx.lineTo(x, y + s * 0.05);
    ctx.closePath();
    ctx.fillStyle = '#8a5a2b';
    ctx.fill();
  }

  function iconSlow(ctx, x, y, s) {
    ctx.beginPath();
    ctx.arc(x, y, s * 0.4, 0, TAU);
    ctx.fillStyle = '#6fa7d8';
    ctx.fill();

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.2);
    ctx.lineTo(x, y);
    ctx.lineTo(x + s * 0.15, y + s * 0.1);
    ctx.stroke();

    // 小雪花
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.24, y - s * 0.3);
    ctx.lineTo(x + s * 0.38, y - s * 0.3);
    ctx.moveTo(x + s * 0.31, y - s * 0.37);
    ctx.lineTo(x + s * 0.31, y - s * 0.23);
    ctx.stroke();
  }

  function iconProp(ctx, id, x, y, s) {
    if (id === 'spray') iconSpray(ctx, x, y, s);
    else if (id === 'hourglass') iconHourglass(ctx, x, y, s);
    else iconSlow(ctx, x, y, s);
  }

  // 声音开关:喇叭 + 声波,静音时换成叉。
  function iconSpeaker(ctx, x, y, s, muted) {
    var color = muted ? 'rgba(61, 51, 37, 0.35)' : '#8a5a2b';

    ctx.save();
    ctx.translate(x, y);

    // 喇叭
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.16);
    ctx.lineTo(-s * 0.26, -s * 0.16);
    ctx.lineTo(-s * 0.02, -s * 0.42);
    ctx.lineTo(-s * 0.02, s * 0.42);
    ctx.lineTo(-s * 0.26, s * 0.16);
    ctx.lineTo(-s * 0.5, s * 0.16);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.lineCap = 'round';

    if (muted) {
      ctx.beginPath();
      ctx.moveTo(s * 0.14, -s * 0.15);
      ctx.lineTo(s * 0.36, s * 0.15);
      ctx.moveTo(s * 0.36, -s * 0.15);
      ctx.lineTo(s * 0.14, s * 0.15);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.5, -0.7, 0.7);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ---- 开始页 ----

  function drawStart(ctx, v) {
    var w = v.w;
    var h = v.h;
    var cx = w / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 金币
    var coinText = String(v.coins);
    ctx.textAlign = 'right';
    ctx.font = Draw.font(16, 'bold');
    ctx.fillStyle = '#8a5a2b';
    ctx.fillText(coinText, w - 20, v.safeTop + 26);
    coin(ctx, w - 20 - textWidth(ctx, coinText) - 12, v.safeTop + 26, 8);

    // 声音开关
    var mr = v.layout.mute;
    iconSpeaker(ctx, mr.x + mr.w / 2, mr.y + mr.h / 2, 18, v.muted);

    // 标题
    ctx.save();
    ctx.translate(cx, h * 0.24);
    ctx.rotate(-0.04);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3d3325';
    ctx.font = Draw.font(Math.min(64, w * 0.17), 'bold');
    ctx.fillText('打苍蝇', 0, 0);
    ctx.restore();

    // 副标题
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(61, 51, 37, 0.6)';
    ctx.font = Draw.font(17, 'normal');
    ctx.fillText('60 秒,看看你能拍中多少只', cx, h * 0.24 + 54);

    // 按钮
    drawButton(ctx, v.layout.primary, '开始游戏');
    drawButton(ctx, v.layout.secondary, '商店', 'soft');

    // 最高分
    ctx.fillStyle = 'rgba(61, 51, 37, 0.5)';
    ctx.font = Draw.font(15, 'normal');
    ctx.fillText('最高分 ' + v.best, cx, v.layout.primary.y + v.layout.primary.h + 30);

    ctx.restore();
  }

  // ---- 游戏中 HUD ----

  function drawHUD(ctx, v) {
    var w = v.w;
    var top = v.safeTop + 14;

    ctx.save();
    ctx.textBaseline = 'top';

    // 分数(显示值带滚动动画)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3d3325';
    ctx.font = Draw.font(38, 'bold');
    ctx.fillText(String(Math.round(v.scoreShown)), 20, top - 6);

    // 连击
    if (v.combo >= 2) {
      var s = 1 + v.comboPop * 0.3;
      ctx.save();
      ctx.translate(24, top + 46);
      ctx.scale(s, s);
      ctx.fillStyle = '#e8621d';
      ctx.font = Draw.font(16, 'bold');
      var label = '连击 ×' + v.mult;
      ctx.fillText(label, 0, 0);
      if (v.mult < 5) {
        var lw2 = textWidth(ctx, label);
        ctx.fillStyle = 'rgba(232, 98, 29, 0.45)';
        ctx.font = Draw.font(11, 'normal');
        ctx.fillText(v.mult * 3 - v.combo + ' 只后升档', lw2 + 8, 4);
      }
      ctx.restore();
    }

    // 关卡
    var lw = 62;
    var lh = 24;
    ctx.save();
    ctx.translate(w / 2, top + 12);
    var ls = 1 + v.levelPop * 0.15;
    ctx.scale(ls, ls);
    Draw.roundRect(ctx, -lw / 2, -lh / 2, lw, lh, lh / 2);
    ctx.fillStyle = 'rgba(61, 51, 37, 0.10)';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = v.level >= 4 ? '#d63c1e' : '#6b5b41';
    ctx.font = Draw.font(12, 'bold');
    ctx.fillText('第 ' + v.level + ' 关', 0, 1);
    ctx.restore();

    // 剩余时间
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = v.timeLeft <= 10 ? '#d63c1e' : '#3d3325';
    ctx.font = Draw.font(26, 'bold');
    ctx.fillText(Math.ceil(v.timeLeft) + 's', w - 20, top);

    // 最高分
    ctx.fillStyle = 'rgba(61, 51, 37, 0.5)';
    ctx.font = Draw.font(13, 'normal');
    ctx.fillText('最高 ' + v.best, w - 20, top + 36);

    // 时间条(右端留给暂停按钮)
    var barX = 20;
    var barY = top + 64;
    var barW = w - 40 - 46;
    var barH = 8;
    var frac = Math.max(0, Math.min(1, v.timeLeft / v.duration));

    Draw.roundRect(ctx, barX, barY, barW, barH, barH / 2);
    ctx.fillStyle = 'rgba(61, 51, 37, 0.12)';
    ctx.fill();

    if (frac > 0.001) {
      Draw.roundRect(ctx, barX, barY, Math.max(barH, barW * frac), barH, barH / 2);
      var g = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      g.addColorStop(0, '#ffb03a');
      g.addColorStop(1, '#ff6a2b');
      ctx.fillStyle = g;
      ctx.fill();
    }

    // 暂停按钮:时间条右端,触摸设备上唯一能主动暂停的入口。
    var pr = v.pause;
    if (pr) {
      Draw.roundRect(ctx, pr.x, pr.y, pr.w, pr.h, pr.h / 2);
      ctx.fillStyle = 'rgba(61, 51, 37, 0.10)';
      ctx.fill();

      var pw = Math.max(3, pr.w * 0.11);
      var ph = pr.h * 0.38;
      var gap = Math.max(4, pr.w * 0.14);
      var py = pr.y + (pr.h - ph) / 2;
      ctx.fillStyle = '#6b5b41';
      Draw.roundRect(ctx, pr.x + pr.w / 2 - gap / 2 - pw, py, pw, ph, pw / 2);
      ctx.fill();
      Draw.roundRect(ctx, pr.x + pr.w / 2 + gap / 2, py, pw, ph, pw / 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---- 局内道具栏 ----

  function drawPropBar(ctx, rects, stock, slowActive, pulse) {
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      var count = stock[r.id] || 0;
      var enabled = count > 0;
      var cx = r.x + r.w / 2;
      var cy = r.y + r.h / 2;
      var p = (pulse && pulse[r.id]) || 0;

      ctx.save();
      ctx.globalAlpha = enabled ? 1 : 0.35;

      if (p > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, r.w / 2 + 8 * p, 0, TAU);
        ctx.strokeStyle = 'rgba(255, 115, 38, ' + (p * 0.75).toFixed(2) + ')';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      if (slowActive && r.id === 'slow') {
        ctx.beginPath();
        ctx.arc(cx, cy, r.w / 2 + 3, 0, TAU);
        ctx.strokeStyle = 'rgba(111, 167, 216, 0.9)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, r.w / 2, 0, TAU);
      ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(61, 51, 37, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      iconProp(ctx, r.id, cx, cy, r.w * 0.55);

      if (count > 0) {
        var bx = r.x + r.w - 8;
        var by = r.y + r.h - 8;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, TAU);
        ctx.fillStyle = '#ff7326';
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = Draw.font(11, 'bold');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(count), bx, by + 0.5);
      }

      ctx.restore();
    }
  }

  // ---- 商店 ----

  function drawShopAction(ctx, a, e) {
    var label;
    var fill;
    var color;
    var withCoin = false;

    if (e.kind === 'tool') {
      if (e.equipped) {
        label = '使用中';
        fill = 'rgba(61, 51, 37, 0.10)';
        color = 'rgba(61, 51, 37, 0.45)';
      } else if (e.owned) {
        label = '装备';
        fill = '#3f8f5a';
        color = '#fff';
      } else {
        label = String(e.price);
        fill = '#ff7326';
        color = '#fff';
        withCoin = true;
      }
    } else {
      label = String(e.price);
      fill = '#ff7326';
      color = '#fff';
      withCoin = true;
    }

    Draw.roundRect(ctx, a.x, a.y, a.w, a.h, a.h / 2);
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    var cx = a.x + a.w / 2;
    var cy = a.y + a.h / 2 + 1;

    if (withCoin) {
      var tw = textWidth(ctx, label);
      coin(ctx, cx - tw / 2 - 3, cy, 6.5);
      ctx.fillStyle = color;
      ctx.font = Draw.font(14, 'bold');
      ctx.fillText(label, cx + 5, cy);
    } else {
      ctx.fillStyle = color;
      ctx.font = Draw.font(14, 'bold');
      ctx.fillText(label, cx, cy);
    }
  }

  function drawShop(ctx, v) {
    var w = v.w;
    var h = v.h;

    ctx.save();

    // 让背景淡一点,卡片更清楚
    ctx.fillStyle = 'rgba(255, 250, 240, 0.66)';
    ctx.fillRect(0, 0, w, h);

    // 返回按钮
    Draw.roundRect(ctx, v.geo.back.x, v.geo.back.y, v.geo.back.w, v.geo.back.h, 13);
    ctx.fillStyle = 'rgba(61, 51, 37, 0.08)';
    ctx.fill();

    var bx = v.geo.back.x + 22;
    var by = v.geo.back.y + v.geo.back.h / 2;
    ctx.strokeStyle = '#3d3325';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 6, by - 7);
    ctx.lineTo(bx - 2, by);
    ctx.lineTo(bx + 6, by + 7);
    ctx.stroke();

    // 标题
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3d3325';
    ctx.font = Draw.font(21, 'bold');
    ctx.fillText('商店', w / 2, v.geo.titleY);

    // 金币
    var coinText = String(v.coins);
    ctx.textAlign = 'right';
    ctx.font = Draw.font(17, 'bold');
    ctx.fillStyle = '#8a5a2b';
    ctx.fillText(coinText, w - 20, v.geo.titleY);
    coin(ctx, w - 20 - textWidth(ctx, coinText) - 12, v.geo.titleY, 8);

    // 标签页
    for (var i = 0; i < v.geo.tabs.length; i++) {
      var tab = v.geo.tabs[i];
      var tr = tab.rect;
      var active = v.tab === tab.id;
      Draw.roundRect(ctx, tr.x, tr.y, tr.w, tr.h, tr.h / 2);
      ctx.fillStyle = active ? '#3d3325' : 'rgba(61, 51, 37, 0.08)';
      ctx.fill();
      ctx.fillStyle = active ? '#fffaf0' : '#3d3325';
      ctx.font = Draw.font(15, 'bold');
      ctx.textAlign = 'center';
      ctx.fillText(tab.label, tr.x + tr.w / 2, tr.y + tr.h / 2 + 1);
    }

    // 商品列表
    for (var j = 0; j < v.geo.rows.length; j++) {
      var row = v.geo.rows[j];
      var e = v.entries[j];
      var r = row.rect;

      Draw.roundRect(ctx, r.x, r.y + 3, r.w, r.h, 18);
      ctx.fillStyle = 'rgba(120, 90, 50, 0.10)';
      ctx.fill();

      Draw.roundRect(ctx, r.x, r.y, r.w, r.h, 18);
      ctx.fillStyle = '#fffaf0';
      ctx.fill();

      // 行矮的时候(横屏)只留图标和名称,描述让位。
      var compact = r.h < 60;
      var iconSize = Math.min(30, r.h * 0.75);
      var iconR = Math.min(24, r.h / 2 - 3);

      // 图标底盘
      ctx.beginPath();
      ctx.arc(r.x + 42, r.y + r.h / 2, iconR, 0, TAU);
      ctx.fillStyle = e.kind === 'tool' ? 'rgba(138, 90, 43, 0.12)' : 'rgba(90, 130, 70, 0.12)';
      ctx.fill();

      if (e.kind === 'tool') iconSwatter(ctx, r.x + 42, r.y + r.h / 2, iconSize, e.color, e.id === 'electric');
      else iconProp(ctx, e.id, r.x + 42, r.y + r.h / 2, iconSize);

      // 文字区裁到按钮左边,数量再多也不会压到价格按钮上。
      var textX = r.x + 76;
      ctx.save();
      ctx.beginPath();
      ctx.rect(textX, r.y, Math.max(20, row.action.x - textX - 8), r.h);
      ctx.clip();

      // 名称
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3d3325';
      ctx.font = Draw.font(compact ? 14 : 17, 'bold');
      var name = e.name;
      if (e.kind === 'prop' && e.count > 0) name += '  ×' + e.count;
      ctx.fillText(name, textX, compact ? r.y + r.h / 2 : r.y + 28);

      // 描述
      if (!compact) {
        ctx.fillStyle = 'rgba(61, 51, 37, 0.5)';
        ctx.font = Draw.font(12, 'normal');
        ctx.fillText(e.desc, textX, r.y + 51);
      }
      ctx.restore();

      drawShopAction(ctx, row.action, e);
    }

    // 提示条
    if (v.toast) {
      ctx.globalAlpha = Math.min(1, v.toast.life / 0.4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = Draw.font(14, 'normal');
      var tw = textWidth(ctx, v.toast.text);
      Draw.roundRect(ctx, w / 2 - tw / 2 - 18, h - 70, tw + 36, 38, 19);
      ctx.fillStyle = 'rgba(61, 51, 37, 0.85)';
      ctx.fill();
      ctx.fillStyle = '#fffaf0';
      ctx.fillText(v.toast.text, w / 2, h - 51 + 1);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  // ---- 暂停遮罩 ----

  function drawPause(ctx, v) {
    var w = v.w;
    var h = v.h;
    var cy = h * 0.42;

    ctx.save();
    ctx.fillStyle = 'rgba(40, 28, 14, 0.45)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#fffaf0';
    ctx.font = Draw.font(30, 'bold');
    ctx.fillText('已暂停', w / 2, cy);

    ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.font = Draw.font(16, 'normal');
    ctx.fillText('点击继续', w / 2, cy + 42);

    if (v.keyHint) {
      ctx.fillStyle = 'rgba(255, 250, 240, 0.6)';
      ctx.font = Draw.font(13, 'normal');
      ctx.fillText('按 P / 空格 继续', w / 2, cy + 70);
    }

    ctx.restore();
  }

  // ---- 结算 ----

  // 结算面板的文字布局:以按钮上沿为内容区边界,高度不足 360 时整体等比压缩,
  // 保证矮窗口(横屏、小窗口)里大分数和下面的几行文字不会叠在一起。
  function overMetrics(py, by) {
    var contentH = Math.max(1, by - py);
    var s = Math.min(1, contentH / 360);
    function y(v) { return py + v * s; }
    function f(v) { return Math.max(1, v * s); }
    return {
      s: s,
      titleY: y(57), titleFont: f(26),
      badgeY: y(106), badgeW: 104 * s, badgeH: 28 * s, badgeFont: f(14), labelFont: f(13),
      scoreY: y(180), scoreFont: f(72),
      bestY: y(229), metaFont: f(15),
      hitsY: y(257),
      coinsY: y(286), coinsFont: f(17), coinR: Math.max(2, 7.5 * s),
      rewardY: y(308), rewardH: 38 * s, rewardFont: f(14), iconScale: s
    };
  }

  function drawOver(ctx, v) {
    var w = v.w;
    var h = v.h;
    var L = v.layout;
    var px = L.panel.x;
    var py = L.panel.y;
    var pw = L.panel.w;
    var ph = L.panel.h;
    var m = overMetrics(py, L.replay.y);
    var s = m.s;

    ctx.save();
    ctx.fillStyle = 'rgba(40, 28, 14, 0.45)';
    ctx.fillRect(0, 0, w, h);

    // 面板
    ctx.shadowColor = 'rgba(60, 30, 5, 0.3)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    Draw.roundRect(ctx, px, py, pw, ph, 26);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#3d3325';
    ctx.font = Draw.font(m.titleFont, 'bold');
    ctx.fillText('时间到!', w / 2, m.titleY);

    // 新纪录徽章 / 小标题
    if (v.newRecord) {
      ctx.save();
      ctx.translate(w / 2, m.badgeY);
      ctx.rotate(-0.06);
      Draw.roundRect(ctx, -m.badgeW / 2, -m.badgeH / 2, m.badgeW, m.badgeH, m.badgeH / 2);
      ctx.fillStyle = '#ffe3b8';
      ctx.fill();
      ctx.fillStyle = '#e8621d';
      ctx.font = Draw.font(m.badgeFont, 'bold');
      ctx.fillText('新纪录!', 0, 1);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(61, 51, 37, 0.45)';
      ctx.font = Draw.font(m.labelFont, 'normal');
      ctx.fillText('本局得分', w / 2, m.badgeY);
    }

    // 大分数
    ctx.fillStyle = '#ff7326';
    ctx.font = Draw.font(m.scoreFont, 'bold');
    ctx.fillText(String(v.score), w / 2, m.scoreY);

    ctx.fillStyle = 'rgba(61, 51, 37, 0.55)';
    ctx.font = Draw.font(m.metaFont, 'normal');
    ctx.fillText('最高分 ' + v.best, w / 2, m.bestY);
    ctx.fillText('本局拍中 ' + v.hits + ' 只', w / 2, m.hitsY);

    // 金币奖励
    var earn = '+' + v.coinsEarned + ' 金币';
    ctx.font = Draw.font(m.coinsFont, 'bold');
    var ew = textWidth(ctx, earn);
    ctx.fillStyle = '#c98f0a';
    ctx.fillText(earn, w / 2 + 6 * s, m.coinsY);
    coin(ctx, w / 2 - ew / 2 - 4 * s, m.coinsY, m.coinR);

    // 激励视频:复活 / 金币翻倍
    if (v.rewardText) {
      var rr = { x: L.reward.x, y: m.rewardY, w: L.reward.w, h: m.rewardH };
      Draw.roundRect(ctx, rr.x, rr.y, rr.w, rr.h, rr.h / 2);
      ctx.fillStyle = v.rewardNotice ? 'rgba(61, 51, 37, 0.08)' : '#ffe3b8';
      ctx.fill();

      var rcy = rr.y + rr.h / 2;
      if (!v.rewardNotice) {
        var tri = rr.h * 0.36;
        ctx.beginPath();
        ctx.moveTo(rr.x + 18 * s, rcy - tri / 2);
        ctx.lineTo(rr.x + 18 * s, rcy + tri / 2);
        ctx.lineTo(rr.x + 18 * s + tri * 0.85, rcy);
        ctx.closePath();
        ctx.fillStyle = '#e8621d';
        ctx.fill();
      }

      ctx.fillStyle = v.rewardNotice ? 'rgba(61, 51, 37, 0.55)' : '#b4571a';
      ctx.font = Draw.font(m.rewardFont, 'bold');
      ctx.fillText(v.rewardText, rr.x + rr.w / 2 + (v.rewardNotice ? 0 : 8 * s), rcy + 1);
    } else if (v.rewardUsed) {
      ctx.fillStyle = 'rgba(61, 51, 37, 0.4)';
      ctx.font = Draw.font(m.labelFont, 'normal');
      ctx.fillText('金币已翻倍', w / 2, m.rewardY + m.rewardH / 2);
    }

    // 按钮
    drawButton(ctx, L.replay, '再来一局');
    drawButton(ctx, L.shop, '商店', 'soft');

    ctx.restore();
  }

  root.UI = {
    drawStart: drawStart,
    drawHUD: drawHUD,
    drawPropBar: drawPropBar,
    drawShop: drawShop,
    drawPause: drawPause,
    overMetrics: overMetrics,
    drawOver: drawOver
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
