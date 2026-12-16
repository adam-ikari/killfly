// 确定性模糊测试:随机状态切换 + 随机输入,查崩溃与不变量破坏。
// Math.random 也被种子替换,失败可复现(同一个 seed 重跑即可)。
// 只依赖 Node,无头、无浏览器。
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

// ---- 确定性随机 ----
const INITIAL_SEED = Number(process.env.FUZZ_SEED) || 12345;
let seed = INITIAL_SEED;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
Math.random = rnd;

let now = 1000;
Date.now = () => now;

// ---- 假 Canvas / window(与 smoke.js 同一套路) ----
function makeCtx() {
  const fn = function () { return proxy; };
  const proxy = new Proxy({}, {
    get(t, p) { if (p in t) return t[p]; return fn; },
    set(t, p, v) { t[p] = v; return true; }
  });
  return proxy;
}

const ctxStub = makeCtx();

function makeCanvas() {
  return {
    width: 0,
    height: 0,
    style: {},
    getContext: () => ctxStub,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
    addEventListener: () => {}
  };
}

global.window = global;
global.innerWidth = 390;
global.innerHeight = 844;
global.devicePixelRatio = 2;
global.addEventListener = () => {};
global.document = {
  createElement: () => makeCanvas(),
  body: { appendChild: () => {} }
};
global.localStorage = {
  _data: {},
  getItem(k) { return this._data[k] == null ? null : this._data[k]; },
  setItem(k, v) { this._data[k] = String(v); }
};

let rafQueue = [];
global.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };

function frame(ms) {
  now += ms;
  const queue = rafQueue;
  rafQueue = [];
  queue.forEach(cb => cb(now));
}

['js/draw.js', 'js/platform.js', 'js/ads.js', 'js/fly.js', 'js/effects.js', 'js/ui.js', 'js/main.js']
  .forEach(f => require(path.join(ROOT, f)));

const game = global.KillFly;

// 让激励视频路径也可点:随机返回成功/失败/中途关闭。
game.rewardAvailable = () => true;
global.Ads.canReward = () => true;
global.Ads.showReward = (cb) => {
  const r = rnd();
  cb(r < 0.6, r < 0.3 ? 'error' : (r < 0.6 ? null : 'skipped'));
};

const keys = [' ', 'Enter', 'p', 'P', 'Escape', 'm', 'M', 'x', '1', '2', '3'];
const states = ['ready', 'playing', 'shop', 'over'];

// 偏向当前界面上的真实按钮,否则随机点大部分都落在空白处,覆盖不到道具/商店/结算。
function randomTap() {
  if (game.state === 'playing' && rnd() < 0.35) {
    const rects = game.propRects();
    const r = rects[Math.floor(rnd() * rects.length)];
    game.tap(r.x + r.w / 2, r.y + r.h / 2);
    return;
  }
  if (game.state === 'ready' && rnd() < 0.5) {
    const L = game.readyLayout();
    const r = [L.primary, L.secondary, L.mute][Math.floor(rnd() * 3)];
    game.tap(r.x + r.w / 2, r.y + r.h / 2);
    return;
  }
  if (game.state === 'shop' && rnd() < 0.6) {
    const geo = game.shopGeometry();
    const pick = rnd();
    if (pick < 0.15) {
      game.tap(geo.back.x + 5, geo.back.y + 5);
    } else if (pick < 0.3) {
      const t = geo.tabs[Math.floor(rnd() * geo.tabs.length)].rect;
      game.tap(t.x + 5, t.y + 5);
    } else {
      const row = geo.rows[Math.floor(rnd() * geo.rows.length)].action;
      game.tap(row.x + 5, row.y + 5);
    }
    return;
  }
  if (game.state === 'over' && rnd() < 0.7) {
    const L = game.overLayout();
    const r = [L.reward, L.replay, L.shop][Math.floor(rnd() * 3)];
    game.tap(r.x + 5, r.y + 5);
    return;
  }
  // 其余:完全随机的点,包括屏幕外
  game.tap(rnd() * 600 - 100, rnd() * 1000 - 100);
}

function checkInvariants(tag) {
  if (states.indexOf(game.state) < 0) throw new Error(tag + ': 非法状态 ' + game.state);
  if (game.paused && game.state !== 'playing') throw new Error(tag + ': 非游戏中却有暂停标记');
  ['coins', 'score', 'best', 'hits', 'combo', 'timeLeft'].forEach(k => {
    const v = game[k];
    if (typeof v !== 'number' || isNaN(v)) throw new Error(tag + ': ' + k + ' = ' + v);
    if (v < -1) throw new Error(tag + ': ' + k + ' 为负 ' + v);
  });
  Object.keys(game.propStock).forEach(k => {
    if (game.propStock[k] < 0) throw new Error(tag + ': 道具库存为负 ' + k + '=' + game.propStock[k]);
  });
  if (game.flies.length > 60) throw new Error(tag + ': 苍蝇数量失控 ' + game.flies.length);
}

const N = Number(process.env.FUZZ_STEPS) || 4000;
for (let i = 0; i < N; i++) {
  const r = rnd();
  try {
    if (r < 0.42) {
      randomTap();
    } else if (r < 0.60) {
      game.keyDown(keys[Math.floor(rnd() * keys.length)], { repeat: rnd() < 0.2 });
    } else if (r < 0.68) {
      game.setPaused(rnd() < 0.5);
    } else if (r < 0.88) {
      frame(Math.floor(rnd() * 40));
    } else if (r < 0.92) {
      game.draw();
    } else if (r < 0.96) {
      game.coins += Math.floor(rnd() * 500);
      game.propStock.spray = (game.propStock.spray || 0) + 1;
    } else if (rnd() < 0.5) {
      game.timeLeft = 0.001; // 逼出结算
    } else {
      game.start(); // 强制开局
    }
    checkInvariants('i=' + i);
  } catch (e) {
    console.error('CRASH at i=' + i + ' state=' + game.state + ' · 重跑: FUZZ_SEED=' + INITIAL_SEED + '\n' + (e && e.stack || e));
    process.exit(1);
  }
}

console.log('fuzz ok · ' + N + ' 步 · state=' + game.state + ' coins=' + game.coins + ' flies=' + game.flies.length);
