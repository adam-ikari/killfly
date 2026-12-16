// 微信分支的无头冒烟测试:用假 wx 跑一遍平台层与完整状态机。
// 浏览器分支见 smoke.js,网页端到端见 e2e.html / e2e.sh。
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let now = 1000;
Date.now = () => now;

function makeCtx() {
  const fn = function () { return proxy; };
  const proxy = new Proxy({}, {
    get(t, p) {
      if (p in t) return t[p];
      return fn;
    },
    set(t, p, v) { t[p] = v; return true; }
  });
  return proxy;
}

const ctxStub = makeCtx();

function makeCanvas() {
  return {
    width: 0,
    height: 0,
    getContext: () => ctxStub
  };
}

// ---- 假 wx:形状对齐微信小游戏常用 API ----
const storage = {};
const listeners = {};

global.wx = {
  createCanvas: () => makeCanvas(),
  getWindowInfo: () => ({
    windowWidth: 390,
    windowHeight: 844,
    pixelRatio: 2,
    screenHeight: 844,
    safeArea: { top: 47, bottom: 810, left: 0, right: 390 }
  }),
  onTouchStart: (fn) => { listeners.touch = fn; },
  onHide: (fn) => { listeners.hide = fn; },
  onShow: (fn) => { listeners.show = fn; },
  onShareAppMessage: (fn) => { listeners.share = fn; },
  showShareMenu: () => {},
  getStorageSync: (k) => (k in storage ? storage[k] : ''),
  setStorageSync: (k, v) => { storage[k] = v; },
  vibrateShort: () => {},
  createWebAudioContext: () => null
};
global.GameGlobal = global;

let rafQueue = [];
global.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };

function frame(ms) {
  now += ms;
  const queue = rafQueue;
  rafQueue = [];
  queue.forEach(cb => cb(now));
}

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    failures += 1;
  }
}

['js/draw.js', 'js/platform.js', 'js/ads.js', 'js/fly.js', 'js/effects.js', 'js/ui.js', 'js/main.js']
  .forEach(f => require(path.join(ROOT, f)));

const game = global.KillFly;
const Platform = global.Platform;

// 平台层:微信模式、安全区来自 safeArea
assert(Platform.isWeChat === true, '假 wx 下应识别为微信环境');
assert(Platform.safeTop === 47, 'safeTop 取自 safeArea.top,当前 ' + Platform.safeTop);
assert(Platform.safeBottom === 34, 'safeBottom = screenHeight - safeArea.bottom,当前 ' + Platform.safeBottom);
assert(Platform.canvas && Platform.ctx, '主画布与上下文已创建');

for (let i = 0; i < 10; i++) frame(16);
assert(game.state === 'ready', '初始状态应为 ready');

// 触摸事件走 wx.onTouchStart
const touch = (x, y) => listeners.touch({ changedTouches: [{ clientX: x, clientY: y }] });

// 声音开关:写进 wx 存储
const muteRect = game.readyLayout().mute;
const mutedBefore = game.muted;
touch(muteRect.x + 5, muteRect.y + 5);
assert(game.muted === !mutedBefore, '点喇叭切换静音');
assert(storage.killfly_muted === !mutedBefore, '静音设置写进 wx 存储');
touch(muteRect.x + 5, muteRect.y + 5);

// 开局
const primary = game.readyLayout().primary;
touch(primary.x + 10, primary.y + 10);
assert(game.state === 'playing', '点开始按钮进入 playing');

// 拍中一只苍蝇
let hitDone = false;
for (let i = 0; i < 300 && !hitDone; i++) {
  frame(16);
  if (game.flies.length > 0) {
    const f = game.flies[0];
    const before = game.score;
    touch(f.x, f.y);
    if (game.score > before) hitDone = true;
  }
}
assert(hitDone, '应至少拍中一只苍蝇并得分');

// 切后台自动暂停,回来继续
listeners.hide();
assert(game.paused && game.paused.state === 'playing', 'wx.onHide 触发暂停');
const pausedTime = game.timeLeft;
for (let i = 0; i < 30; i++) frame(16);
assert(game.timeLeft === pausedTime, '暂停期间倒计时不走');
listeners.show();
assert(game.paused === null && game.state === 'playing', 'wx.onShow 回前台继续');

// 多指触控:一次事件里两根手指都要分发
game.flies.length = 0;
game.flies.push(new global.Fly(80, 300, { size: 18, speed: 5 }));
game.flies.push(new global.Fly(320, 620, { size: 18, speed: 5 }));
listeners.touch({ changedTouches: [{ clientX: 80, clientY: 300 }, { clientX: 320, clientY: 620 }] });
assert(game.flies.length === 0, '双指同时拍中两只苍蝇');

// 转发文案:wx.onShareAppMessage 包装游戏层的 provider
assert(typeof listeners.share === 'function', '已注册 onShareAppMessage');
const share = listeners.share();
assert(share && share.title.indexOf(String(game.best)) >= 0, '转发文案带上最高分 (' + (share && share.title) + ')');

// 存档读写走 wx 存储
game.coins = 4321;
game.saveWallet();
assert(storage.killfly_coins === 4321, '金币写进 wx 存储');

// 音效在没有音频上下文时不抛错
Platform.sfx.hit();
Platform.vibrate(true);

if (failures) {
  console.error(failures + ' 项失败');
  process.exit(1);
}
console.log('smoke-wx ok · score=' + game.score + ' best=' + game.best + ' coins=' + game.coins);
