// 通用绘制工具:微信小游戏的部分 Canvas 实现缺 ellipse 等 API,这里统一兜底。
(function (root) {
  var TAU = Math.PI * 2;

  var Draw = {};

  // 用缩放后的圆弧画椭圆,兼容不支持 ctx.ellipse 的环境。
  // 路径在缩放坐标系里构建,restore 之后依然有效。
  Draw.ellipse = function (ctx, x, y, rx, ry, rot) {
    rx = Math.max(0.01, rx);
    ry = Math.max(0.01, ry);
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(rx, ry);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.restore();
  };

  Draw.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  Draw.font = function (size, weight) {
    return (weight || 'bold') + ' ' + Math.round(size) + 'px sans-serif';
  };

  root.Draw = Draw;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
