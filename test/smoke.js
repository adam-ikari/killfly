// 无头冒烟测试:用假 Canvas / 假 wx 环境跑一遍完整状态机。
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

// 待机画面
for (let i = 0; i < 10; i++) frame(16);
assert(game.state === 'ready', '初始状态应为 ready');

// 声音开关:点了就切换并写进存档,不会误开局
const muteRect = game.readyLayout().mute;
const mutedBefore = game.muted;
game.tap(muteRect.x + 5, muteRect.y + 5);
assert(game.state === 'ready', '点喇叭不会开局');
assert(game.muted === !mutedBefore, '点喇叭切换静音');
assert(global.Platform.isMuted() === game.muted, '静音状态同步到平台层');
assert(global.localStorage.getItem('killfly_muted') === String(game.muted), '静音设置写入存档');
game.tap(muteRect.x + 5, muteRect.y + 5);
assert(game.muted === mutedBefore, '再点一次恢复原设置');
assert(global.Platform.isMuted() === mutedBefore, '平台层也跟着恢复');

// 有钱之后进商店
game.coins = 1000;
const readyLayout = game.readyLayout();
game.tap(readyLayout.secondary.x + 10, readyLayout.secondary.y + 10);
assert(game.state === 'shop', '点商店按钮应进入 shop');

// 买加大号拍
let geo = game.shopGeometry();
game.tap(geo.rows[1].action.x + 5, geo.rows[1].action.y + 5);
assert(game.ownedTools.indexOf('big') >= 0, '应已购买加大号拍');
assert(game.equipped === 'big', '购买后应自动装备');
assert(game.coins === 850, '买完应扣 150 金币,当前 ' + game.coins);

// 切到道具页,买喷雾
game.tap(geo.tabs[1].rect.x + 5, geo.tabs[1].rect.y + 5);
assert(game.shopTab === 'props', '应切到道具页');
geo = game.shopGeometry();
game.tap(geo.rows[0].action.x + 5, geo.rows[0].action.y + 5);
assert(game.propStock.spray === 1, '应买到 1 个喷雾');
assert(game.coins === 820, '买完喷雾应剩 820 金币,当前 ' + game.coins);

// 返回并开局(先验证 Esc 也能返回)
assert(game.keyDown('Escape') === true, 'Esc 在商店里被处理');
assert(game.state === 'ready', 'Esc 从商店返回待机页');

game.tap(game.readyLayout().secondary.x + 10, game.readyLayout().secondary.y + 10);
assert(game.state === 'shop', '再次进入商店');
geo = game.shopGeometry();
game.tap(geo.back.x + 5, geo.back.y + 5);
assert(game.state === 'ready', '返回后应回到 ready');

game.tap(195, 300);
assert(game.state === 'playing', '点击后应进入 playing');

// 跑一会儿,拍一只苍蝇
let hitDone = false;
for (let i = 0; i < 300 && !hitDone; i++) {
  frame(16);
  if (game.flies.length > 0) {
    const f = game.flies[0];
    const before = game.score;
    game.tap(f.x, f.y);
    if (game.score > before) hitDone = true;
  }
}
assert(hitDone, '应至少拍中一只苍蝇并得分');
assert(game.hits >= 1, '命中数应 >= 1');

// 苍蝇不会钻到道具栏按钮下面:否则想拍它,点下去反而会用掉道具。
const H = global.Platform.getHeight();
const floorFly = new global.Fly(120, H - 20, { size: 18, speed: 0, bottomPad: 96 });
floorFly.vy = 400;
floorFly.update(0.016);
assert(floorFly.y <= H - 10 - 96, '苍蝇不会落进道具栏,当前 y=' + floorFly.y.toFixed(1));

game.flies.length = 0;
game.spawn();
const newFly = game.flies[0];
newFly.y = H - 20;
newFly.vy = 400;
newFly.update(0.016);
assert(newFly.y <= game.propRects()[0].y - 10, '开局的苍蝇也碰不到道具栏');

// 分数显示值滚动追上真实分数
assert(game.scoreShown < game.score, '刚得分时显示值还在滚动,落后于真实分数');
for (let i = 0; i < 60; i++) frame(16);
assert(game.scoreShown === game.score, '跑一会儿后显示值追上真实分数');

// 切后台暂停 / 回前台恢复
game.setPaused(true);
assert(game.paused === null, '前台时没有暂停标记');
game.setPaused(false);
assert(game.paused && game.paused.state === 'playing', '切后台时记下游戏状态');

// 暂停期间世界冻结,点击只负责继续
const pauseTime = game.timeLeft;
const pauseScore = game.score;
for (let i = 0; i < 30; i++) frame(16);
assert(game.timeLeft === pauseTime, '暂停期间倒计时不走');
game.tap(195, 300);
assert(game.paused === null, '点击后继续');
assert(game.score === pauseScore, '点继续的那一下不拍苍蝇');
frame(16);
assert(game.timeLeft < pauseTime, '继续后倒计时恢复');

// 离开超过 30 秒:回来后剩余时间压到 3 秒
game.setPaused(false);
frame(31000);
game.setPaused(true);
assert(game.timeLeft <= 3, '离开太久回来只剩 3 秒,当前 ' + game.timeLeft.toFixed(1));
assert(game.state === 'playing', '回前台后游戏继续');

// 用喷雾
frame(16);
const sprayRect = game.propRects()[0];
const fliesBefore = game.flies.length;
game.tap(sprayRect.x + 10, sprayRect.y + 10);
assert(game.propStock.spray === 0, '喷雾应被消耗');
assert(game.flies.length === 0 || fliesBefore === 0, '喷雾应清空苍蝇');

// 用沙漏(先给库存)
game.propStock.hourglass = 1;
const timeBefore = game.timeLeft;
frame(16);
const hourRect = game.propRects()[1];
game.tap(hourRect.x + 10, hourRect.y + 10);
assert(game.timeLeft > timeBefore, '沙漏应增加时间');

// 强制结算
game.timeLeft = 0.001;
frame(16);
assert(game.state === 'over', '时间到应进入 over');
assert(game.coins > 820, '结算应获得金币,当前 ' + game.coins);
assert(game.best >= game.score, '最高分应更新');

// 结算界面的商店按钮
const overLayout = game.overLayout();
game.tap(overLayout.shop.x + 5, overLayout.shop.y + 5);
assert(game.state === 'shop', '结算页商店按钮应生效');

// 键盘:空格开局,P 暂停 / 继续
const back = game.shopGeometry().back;
game.tap(back.x + 5, back.y + 5);
assert(game.state === 'ready', '回到待机页');
assert(game.keyDown(' ') === true, '空格在待机页被处理');
assert(game.state === 'playing', '空格开局');
assert(game.keyDown('p') === true && !!game.paused, 'P 暂停');
assert(game.keyDown('p') === true && !game.paused, 'P 继续');
assert(game.keyDown('x') === false, '无关按键不处理');

// HUD 暂停按钮:触摸设备没有键盘,这是唯一能主动暂停的入口
frame(16);
const pauseRect = game.pauseRect();
game.tap(pauseRect.x + pauseRect.w / 2, pauseRect.y + pauseRect.h / 2);
assert(game.paused && game.paused.state === 'playing', '点暂停按钮暂停');
const tPauseBtn = game.timeLeft;
for (let i = 0; i < 10; i++) frame(16);
assert(game.timeLeft === tPauseBtn, '按钮暂停期间倒计时不走');
game.tap(pauseRect.x + pauseRect.w / 2, pauseRect.y + pauseRect.h / 2);
assert(game.paused === null, '再点一下继续');
assert(pauseRect.y + pauseRect.h <= global.Platform.safeTop + 118, '暂停按钮在苍蝇活动区之上');

// 键盘输入也要解锁音频(纯键盘玩家没有点击):浏览器的自动播放策略要求在手势里 resume
let unlockCalls = 0;
const realUnlock = global.Platform.unlockAudio;
global.Platform.unlockAudio = function () { unlockCalls++; };
game.keyDown('m');
game.keyDown('m');
assert(unlockCalls === 2, '每次按键都尝试解锁音频,当前 ' + unlockCalls);
global.Platform.unlockAudio = realUnlock;

// 复活算同一局:局数只加一次
const gamesBefore = game.gamesPlayed;
game.timeLeft = 0.001;
frame(16);
assert(game.state === 'over', '时间到结算');
const gamesAfterFirst = game.gamesPlayed;
assert(gamesAfterFirst === gamesBefore + 1, '一局结束局数 +1');
game.revive();
assert(game.state === 'playing', '复活回到游戏');
game.timeLeft = 0.001;
frame(16);
assert(game.state === 'over', '复活后再次结算');
assert(game.gamesPlayed === gamesAfterFirst, '复活不重复计局数');

// 数字键 1/2/3 使用道具
game.start();
game.propStock.spray = 1;
game.spawn();
game.spawn();
assert(game.flies.length >= 2, '先放两只苍蝇进来');
game.keyDown('1');
assert(game.propStock.spray === 0, '1 键用掉喷雾');
assert(game.flies.length === 0, '1 键清空全场');
assert(game.keyDown('2') === true, '2 键即使没库存也响应');
game.propStock.hourglass = 1;
const timeBeforeKey = game.timeLeft;
game.keyDown('2');
assert(game.propStock.hourglass === 0 && game.timeLeft > timeBeforeKey, '2 键用掉沙漏并加时');
game.keyDown('p');
assert(game.keyDown('3') === false && game.propStock.slow === undefined, '暂停时数字键不生效');
game.keyDown('p');

if (failures) {
  console.error(failures + ' 项失败');
  process.exit(1);
}
console.log('smoke ok · score=' + game.score + ' best=' + game.best + ' coins=' + game.coins);
