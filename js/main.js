// 游戏主循环与状态机:待机 -> 游戏中 -> 结算,另有商店。
(function (root) {
  var Platform = root.Platform;
  var Ads = root.Ads;
  var Fly = root.Fly;
  var Effects = root.Effects;
  var UI = root.UI;

  var DURATION = 60;

  // 苍蝇拍:reach 是拍面半径,参与命中判定。
  var TOOLS = [
    { id: 'classic', name: '经典苍蝇拍', price: 0, desc: '最朴素的一把', reach: 16, chain: 0, score: 1, color: '#8a5a2b' },
    { id: 'big', name: '加大号拍', price: 150, desc: '拍面更大,更好中', reach: 24, chain: 0, score: 1, color: '#2f6f4f' },
    { id: 'electric', name: '电蚊拍', price: 320, desc: '命中后电弧连锁', reach: 16, chain: 95, score: 1, color: '#2b6f9e' },
    { id: 'golden', name: '黄金拍', price: 600, desc: '每拍双倍得分', reach: 18, chain: 0, score: 2, color: '#c9962a' }
  ];

  // 局内消耗道具。
  var PROPS = [
    { id: 'spray', name: '杀虫喷雾', price: 30, desc: '清空全场苍蝇' },
    { id: 'hourglass', name: '时间沙漏', price: 45, desc: '增加 6 秒时间' },
    { id: 'slow', name: '慢动作', price: 55, desc: '苍蝇减速 6 秒' }
  ];

  var TOOL_BY_ID = {};
  var PROP_BY_ID = {};
  TOOLS.forEach(function (t) { TOOL_BY_ID[t.id] = t; });
  PROPS.forEach(function (p) { PROP_BY_ID[p.id] = p; });

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hitRect(r, x, y) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  // 触摸命中留一点余量,小按钮更好点。
  function hitRectPad(r, x, y, pad) {
    return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
  }

  // 激励视频失败提示:区分「没看完就关」和「真的加载失败」。
  function rewardFailText(reason) {
    return reason === 'skipped' ? '看完视频才能领取奖励' : '广告加载失败,稍后再试';
  }

  function Game() {
    this.state = 'ready';
    // 切后台时的状态,回到前台恢复。
    this.paused = null;
    this.last = Date.now();
    this.t = 0;
    this.flies = [];
    this.decor = [];
    this.effects = new Effects();
    this.score = 0;
    this.scoreShown = 0;
    this.best = Number(Platform.getStorage('killfly_best')) || 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboPop = 0;
    this.hits = 0;
    this.timeLeft = DURATION;
    this.playTime = 0;
    this.level = 1;
    this.levelPop = 0;
    this.spawnTimer = 0;
    this.overAt = 0;
    this.newRecord = false;
    this.coinsEarned = 0;
    this.fog = 0;
    this.slowTimer = 0;
    this.propPulse = {};
    this.toastMsg = null;
    this.adNotice = null;
    this.shopTab = 'tools';
    this._shopGeo = null;
    this._pauseRect = null;
    this.bg = null;
    this.bgW = 0;
    this.bgH = 0;

    // ---- 存档 ----
    this.coins = Number(Platform.getStorage('killfly_coins')) || 0;
    this.gamesPlayed = Number(Platform.getStorage('killfly_games')) || 0;

    var owned = Platform.getStorage('killfly_tools');
    this.ownedTools = Array.isArray(owned) ? owned.slice() : [];
    if (this.ownedTools.indexOf('classic') < 0) this.ownedTools.unshift('classic');

    var eq = Platform.getStorage('killfly_equipped');
    this.equipped = TOOL_BY_ID[eq] ? eq : 'classic';
    if (this.ownedTools.indexOf(this.equipped) < 0) this.equipped = 'classic';

    var stock = Platform.getStorage('killfly_props');
    this.propStock = (stock && typeof stock === 'object') ? stock : {};

    // 声音开关,默认开;关掉后 platform 层的音效直接不发声。
    this.muted = !!Platform.getStorage('killfly_muted');
    Platform.setMuted(this.muted);

    this.rewardedThisRun = false;

    Ads.init();
    this.showBannerIfAllowed();

    this.loop = this.loop.bind(this);
    Platform.onTap(this.tap.bind(this));
    Platform.onKey(this.keyDown.bind(this));
    Platform.onVisibility(this.setPaused.bind(this));
    Platform.onShare(this.shareMessage.bind(this));

    for (var i = 0; i < 3; i++) this.decor.push(this.makeDecorFly());

    requestAnimationFrame(this.loop);
  }

  // ---- 存档 ----

  Game.prototype.saveWallet = function () {
    Platform.setStorage('killfly_coins', this.coins);
  };

  Game.prototype.saveTools = function () {
    Platform.setStorage('killfly_tools', this.ownedTools);
    Platform.setStorage('killfly_equipped', this.equipped);
  };

  Game.prototype.saveProps = function () {
    Platform.setStorage('killfly_props', this.propStock);
  };

  // 声音开关:立即生效并记住,下次打开还是这个设置。
  Game.prototype.toggleMute = function () {
    this.muted = !this.muted;
    Platform.setMuted(this.muted);
    Platform.setStorage('killfly_muted', this.muted);
    if (!this.muted) Platform.sfx.buy();
  };

  // 新玩家先体验:首局结束前不挂横幅广告。
  Game.prototype.showBannerIfAllowed = function () {
    if (this.gamesPlayed >= 1) Ads.showBanner();
  };

  Game.prototype.tool = function () {
    return TOOL_BY_ID[this.equipped] || TOOLS[0];
  };

  // ---- 主循环 ----

  Game.prototype.makeDecorFly = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    return new Fly(w * (0.15 + Math.random() * 0.7), h * (0.18 + Math.random() * 0.5), {
      size: 10 + Math.random() * 6,
      speed: 34 + Math.random() * 22,
      life: Infinity,
      minY: Platform.safeTop + 40
    });
  };

  // 暂停:真正停下 update,画面停在原处,draw 时叠一层「已暂停」。
  // manual 为 true(按 P / Esc)时,切后台回来不会自动继续。
  Game.prototype.pause = function (manual) {
    if (this.state !== 'playing' || this.paused) return false;
    this.paused = { state: 'playing', manual: !!manual, since: Date.now() };
    return true;
  };

  Game.prototype.resume = function () {
    if (!this.paused) return false;
    this.paused = null;
    this.last = Date.now();
    return true;
  };

  // 切后台 / 回前台:visible=false 表示离开,true 表示回来。
  // 手动暂停(P / Esc)不会被切后台回来打断,等玩家自己点继续。
  Game.prototype.setPaused = function (visible) {
    if (!visible) {
      this.pause(false);
      return;
    }
    if (!this.paused || this.paused.manual) return;

    var away = Date.now() - this.paused.since;
    var wasPlaying = this.paused.state === 'playing';
    this.resume();

    if (wasPlaying && this.state === 'playing') {
      if (away > 30000 && this.timeLeft > 0) this.timeLeft = Math.min(this.timeLeft, 3);
      this.effects.popup(Platform.getWidth() / 2, Platform.safeTop + 200, '继续!', '#4c7a3a');
    }
  };

  // 微信转发文案:带上最高分,蹭分享者的成绩。
  Game.prototype.shareMessage = function () {
    return {
      title: '打苍蝇:我最高拍了 ' + this.best + ' 分,你能超过吗?'
    };
  };

  Game.prototype.loop = function () {
    var now = Date.now();
    var dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;

    this.update(dt);
    this.draw();

    requestAnimationFrame(this.loop);
  };

  Game.prototype.update = function (dt) {
    // 暂停时整个世界冻结:倒计时、苍蝇、特效都不走。
    if (this.paused) return;

    var i;

    if (this.state === 'ready' || this.state === 'shop') {
      for (i = 0; i < this.decor.length; i++) this.decor[i].update(dt);
    }

    if (this.state === 'playing') {
      this.playTime += dt;
      this.timeLeft -= dt;

      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.gameOver();
      } else {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) this.spawn();
      }

      // 每 12 秒升一级,难度随等级与进度一起涨。
      var lvl = 1 + Math.floor(this.playTime / 12);
      if (lvl !== this.level) {
        this.level = lvl;
        this.levelPop = 1;
        this.effects.popup(Platform.getWidth() / 2, Platform.safeTop + 160, '难度提升!', '#d63c1e');
      }
      this.levelPop = Math.max(0, this.levelPop - dt * 2);

      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }
      this.comboPop = Math.max(0, this.comboPop - dt * 4);
    }

    // 分数数字滚动追上来,像计数器一样跳。
    this.scoreShown += (this.score - this.scoreShown) * Math.min(1, dt * 9);
    if (Math.abs(this.score - this.scoreShown) < 0.6) this.scoreShown = this.score;

    if (this.toastMsg) {
      this.toastMsg.life -= dt;
      if (this.toastMsg.life <= 0) this.toastMsg = null;
    }

    if (this.adNotice) {
      this.adNotice.life -= dt;
      if (this.adNotice.life <= 0) this.adNotice = null;
    }

    this.fog = Math.max(0, this.fog - dt);

    for (var pid in this.propPulse) {
      this.propPulse[pid] = Math.max(0, this.propPulse[pid] - dt * 4);
    }

    // 慢动作只影响苍蝇,不影响计时和刷新。
    var flyDt = this.slowTimer > 0 ? dt * 0.35 : dt;
    for (i = this.flies.length - 1; i >= 0; i--) {
      var f = this.flies[i];
      f.update(flyDt);
      if (f.escaped || f.dead) this.flies.splice(i, 1);
    }

    this.effects.update(dt);
  };

  Game.prototype.spawn = function () {
    if (this.flies.length >= 10) return;

    var progress = clamp(this.playTime / DURATION, 0, 1);
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    var top = Platform.safeTop + 118;
    // 底部道具栏占一条,苍蝇的活动范围和生成位置都避开它,
    // 否则想拍按钮后面的苍蝇会先点到按钮、白白用掉道具。
    var bottomPad = 96 + Platform.safeBottom;
    var golden = Math.random() < 0.07 + progress * 0.05;

    var x = 36 + Math.random() * (w - 72);
    var y = top + Math.random() * Math.max(40, h - top - bottomPad - 40);

    this.flies.push(new Fly(x, y, {
      size: golden ? 13 : 15 + Math.random() * 6,
      speed: lerp(55, 150, progress) * (golden ? 1.45 : 1),
      life: lerp(5.5, 3.2, progress) * (golden ? 0.7 : 1),
      golden: golden,
      minY: top,
      bottomPad: bottomPad
    }));

    this.spawnTimer = lerp(0.78, 0.3, progress) * (0.62 + Math.random() * 0.76);
    if (progress > 0.5 && Math.random() < 0.3) this.spawnTimer *= 0.45;
  };

  // ---- 状态切换 ----

  Game.prototype.start = function () {
    this.state = 'playing';
    this.flies.length = 0;
    this.score = 0;
    this.scoreShown = 0;
    this.hits = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboPop = 0;
    this.timeLeft = DURATION;
    this.playTime = 0;
    this.level = 1;
    this.levelPop = 0;
    this.spawnTimer = 0.25;
    this.newRecord = false;
    this.coinsEarned = 0;
    this.rewardedThisRun = false;
    this.revivedThisRun = false;
    this.adNotice = null;
    this.fog = 0;
    this.slowTimer = 0;
    this.propPulse = {};
    this.effects.clear();
    Ads.hideBanner();
  };

  Game.prototype.openShop = function () {
    this.state = 'shop';
    this._shopGeo = null;
    this.toastMsg = null;
    this.showBannerIfAllowed();
  };

  Game.prototype.gameOver = function () {
    this.state = 'over';
    this.overAt = this.t;
    this.rewardedThisRun = false;

    // 首局结束后才开始出横幅广告。复活算同一局,不重复计数。
    if (!this.revivedThisRun) this.gamesPlayed += 1;
    Platform.setStorage('killfly_games', this.gamesPlayed);
    this.showBannerIfAllowed();

    if (this.score > this.best) {
      this.best = this.score;
      this.newRecord = true;
      Platform.setStorage('killfly_best', this.best);
    }

    this.coinsEarned = this.score;
    this.coins += this.coinsEarned;
    this.saveWallet();

    Platform.sfx.over();
    Platform.vibrate(true);
  };

  Game.prototype.canRevive = function () {
    return !this.revivedThisRun && Ads.canReward();
  };

  Game.prototype.canDoubleCoins = function () {
    return !this.rewardedThisRun && Ads.canReward();
  };

  Game.prototype.rewardAvailable = function () {
    return this.canRevive() || this.canDoubleCoins();
  };

  // 同一个激励视频按钮:能复活时优先复活,否则金币翻倍。
  Game.prototype.rewardText = function () {
    if (this.canRevive()) return '看视频 · 复活 +10 秒';
    if (this.canDoubleCoins()) return '看视频 · 金币 ×2';
    return null;
  };

  Game.prototype.watchReward = function () {
    var self = this;
    this.adNotice = null;

    if (this.canRevive()) {
      Ads.hideBanner();
      Ads.showReward(function (ok, reason) {
        if (ok && !self.revivedThisRun) {
          self.revive();
        } else {
          if (!ok) self.adNotice = { text: rewardFailText(reason), life: 2 };
          self.showBannerIfAllowed();
        }
      });
      return;
    }

    if (!this.canDoubleCoins()) return;
    var bonus = Math.max(1, this.coinsEarned);

    Ads.hideBanner();
    Ads.showReward(function (ok, reason) {
      if (!ok) {
        self.adNotice = { text: rewardFailText(reason), life: 2 };
        self.showBannerIfAllowed();
        return;
      }
      if (self.rewardedThisRun) {
        self.showBannerIfAllowed();
        return;
      }

      self.rewardedThisRun = true;
      self.coins += bonus;
      self.saveWallet();
      if (self.state === 'over') self.coinsEarned += bonus;

      Platform.sfx.buy();
      self.showBannerIfAllowed();
    });
  };

  // 复活:回滚这次结算发放的金币,补 10 秒继续打。每局一次。
  Game.prototype.revive = function () {
    this.coins = Math.max(0, this.coins - this.coinsEarned);
    this.coinsEarned = 0;
    this.saveWallet();

    this.revivedThisRun = true;
    this.state = 'playing';
    this.timeLeft = Math.max(this.timeLeft, 10);
    this.flies.length = 0;
    this.spawnTimer = 0.8;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboPop = 0;
    this.slowTimer = 0;
    this.effects.clear();
    Ads.hideBanner();

    var w = Platform.getWidth();
    var h = Platform.getHeight();
    this.effects.popup(w / 2, h * 0.4, '复活!', '#d63c1e');

    Platform.sfx.time();
    Platform.vibrate(true);
  };

  // ---- 输入 ----

  Game.prototype.tap = function (x, y) {
    Platform.unlockAudio();

    // 暂停中:第一下只负责继续,不拍苍蝇也不点道具。
    if (this.paused) {
      this.resume();
      return;
    }

    if (this.state === 'ready') {
      var rl = this.readyLayout();
      if (hitRectPad(rl.mute, x, y, 4)) this.toggleMute();
      else if (hitRect(rl.secondary, x, y)) this.openShop();
      else this.start();
      return;
    }

    if (this.state === 'over') {
      var ol = this.overLayout();
      if (this.rewardAvailable() && hitRect(ol.reward, x, y)) {
        this.watchReward();
        return;
      }
      if (hitRect(ol.shop, x, y)) {
        this.openShop();
        return;
      }
      // 「再来一局」按钮立即生效;点面板其他地方保留 0.5 秒防误触。
      if (hitRect(ol.replay, x, y) || this.t - this.overAt > 0.5) {
        Ads.showInterstitial();
        this.start();
      }
      return;
    }

    if (this.state === 'shop') {
      this.shopTap(x, y);
      return;
    }

    // 游戏中:先判暂停按钮,再判道具按钮,最后拍苍蝇。
    if (hitRectPad(this.pauseRect(), x, y, 6)) {
      this.pause(true);
      return;
    }

    var rects = this.propRects();
    for (var i = 0; i < rects.length; i++) {
      if (hitRectPad(rects[i], x, y, 8)) {
        this.useProp(rects[i].id);
        return;
      }
    }

    this.swat(x, y);
  };

  // 网页版键盘:空格 / 回车开始或重开,P / Esc 暂停或继续。
  Game.prototype.keyDown = function (key, e) {
    // 长按只算一次,避免暂停/继续来回跳。
    if (e && e.repeat) return true;

    // 键盘也是用户手势:和点击一样顺手解锁音频,否则纯键盘玩家第一声可能是哑的。
    Platform.unlockAudio();

    if (key === 'm' || key === 'M') {
      this.toggleMute();
      return true;
    }

    // 商店里 Esc 等价于左上角的返回按钮。
    if (key === 'Escape' && this.state === 'shop') {
      this.state = 'ready';
      return true;
    }

    // 数字键 1/2/3 对应道具栏的三个道具(网页版键盘操作的补全)。
    if (key === '1' || key === '2' || key === '3') {
      if (this.state === 'playing' && !this.paused) {
        this.useProp(PROPS[Number(key) - 1].id);
        return true;
      }
      return false;
    }

    if (key === 'p' || key === 'P' || key === 'Escape') {
      if (this.paused) this.resume();
      else this.pause(true);
      return true;
    }

    if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
      if (this.paused) {
        this.resume();
        return true;
      }
      if (this.state === 'ready') {
        this.start();
        return true;
      }
      // 结算页保留 0.5 秒防误触,和点面板空白处一致。
      if (this.state === 'over' && this.t - this.overAt > 0.5) {
        Ads.showInterstitial();
        this.start();
        return true;
      }
    }

    return false;
  };

  // ---- 拍苍蝇 ----

  Game.prototype.swat = function (x, y) {
    var tool = this.tool();
    this.effects.swat(x, y, tool.color, tool.chain > 0, tool.reach);
    var target = null;

    for (var i = this.flies.length - 1; i >= 0; i--) {
      if (this.flies[i].hitTest(x, y, tool.reach)) {
        target = this.flies[i];
        this.flies.splice(i, 1);
        break;
      }
    }

    if (!target) {
      this.combo = 0;
      this.comboTimer = 0;
      this.effects.mark(x, y);
      Platform.sfx.miss();

      // 苍蝇对危险很敏感:拍子落在旁边就会惊飞。
      var startled = false;
      for (var k = 0; k < this.flies.length; k++) {
        if (this.flies[k].startle(x, y)) startled = true;
      }
      if (startled) Platform.sfx.buzz();
      return;
    }

    this.hits += 1;
    this.combo += 1;
    this.comboTimer = 1.5;
    this.comboPop = 1;

    var mult = clamp(1 + Math.floor(this.combo / 3), 1, 5);
    var points = (target.golden ? 5 : 1) * mult * tool.score;
    this.score += points;

    this.effects.splat(target.x, target.y, target.golden);
    this.effects.burst(target.x, target.y, target.golden);
    this.effects.popup(
      target.x,
      target.y - 24,
      '+' + points,
      target.golden ? '#c98f0a' : (mult > 1 ? '#ff7a1a' : '#4c4436')
    );
    this.effects.shake = Math.min(12, 3 + mult * 1.5);

    // 电蚊拍:电弧连锁到附近的苍蝇。
    if (tool.chain > 0) {
      for (var j = this.flies.length - 1; j >= 0; j--) {
        var other = this.flies[j];
        var dx = other.x - target.x;
        var dy = other.y - target.y;
        if (dx * dx + dy * dy <= tool.chain * tool.chain) {
          this.flies.splice(j, 1);
          // 电弧电死的也算拍中,结算的「拍中 N 只」才和击杀数一致。
          this.hits += 1;
          var cp = (other.golden ? 5 : 1) * mult;
          this.score += cp;
          this.effects.splat(other.x, other.y, other.golden);
          this.effects.popup(other.x, other.y - 24, '+' + cp, '#3f8fc4');
          this.effects.bolt(target.x, target.y, other.x, other.y);
        }
      }
    }

    Platform.vibrate(false);
    Platform.sfx.hit();
    if (mult > 1) Platform.sfx.combo(mult);
  };

  // ---- 道具 ----

  // 暂停按钮:放在时间条右端。苍蝇的活动底线在更下方,
  // 所以这个按钮不会抢走拍苍蝇的点击。
  Game.prototype.pauseRect = function () {
    var w = Platform.getWidth();
    var key = w + 'x' + Platform.safeTop;
    if (this._pauseRect && this._pauseRect.key === key) return this._pauseRect.rect;

    var barY = Platform.safeTop + 14 + 64;
    var rect = { x: w - 20 - 36, y: barY - 14, w: 36, h: 36 };

    this._pauseRect = { key: key, rect: rect };
    return rect;
  };

  Game.prototype.propRects = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    var key = w + 'x' + h + ':' + Platform.safeBottom;
    if (this._propRects && this._propRects.key === key) return this._propRects.rects;

    var size = 54;
    var gap = 18;
    var total = PROPS.length * size + (PROPS.length - 1) * gap;
    var x0 = (w - total) / 2;
    var y = h - size - 30 - Platform.safeBottom;

    var rects = [];
    for (var i = 0; i < PROPS.length; i++) {
      rects.push({ id: PROPS[i].id, x: x0 + i * (size + gap), y: y, w: size, h: size });
    }

    this._propRects = { key: key, rects: rects };
    return rects;
  };

  Game.prototype.useProp = function (id) {
    if (this.state !== 'playing') return;

    var count = this.propStock[id] || 0;
    if (count <= 0) {
      var w = Platform.getWidth();
      var h = Platform.getHeight();
      this.effects.popup(w / 2, h - 110, '没有道具了,去商店买', '#6b5b41');
      return;
    }

    this.propStock[id] = count - 1;
    this.saveProps();
    this.propPulse[id] = 1;

    if (id === 'spray') this.useSpray();
    else if (id === 'hourglass') this.useHourglass();
    else if (id === 'slow') this.useSlow();
  };

  Game.prototype.useSpray = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    var gained = 0;

    for (var i = this.flies.length - 1; i >= 0; i--) {
      var f = this.flies[i];
      gained += f.golden ? 3 : 1;
      this.effects.splat(f.x, f.y, f.golden);
      this.flies.splice(i, 1);
    }

    this.score += gained;
    this.fog = 1;

    if (gained > 0) this.effects.popup(w / 2, h * 0.45, '+' + gained, '#4f7d3a');

    Platform.sfx.spray();
    Platform.vibrate(false);
  };

  Game.prototype.useHourglass = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    this.timeLeft += 6;
    this.effects.popup(w / 2, h * 0.4, '+6s', '#3f8fc4');
    Platform.sfx.time();
  };

  Game.prototype.useSlow = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    this.slowTimer = Math.min(12, this.slowTimer + 6);
    this.effects.popup(w / 2, h * 0.4, '慢动作!', '#3f8fc4');
    Platform.sfx.slow();
  };

  // ---- 商店 ----

  Game.prototype.shopEntries = function () {
    var self = this;
    var entries = [];

    if (this.shopTab === 'tools') {
      TOOLS.forEach(function (t) {
        entries.push({
          kind: 'tool', id: t.id, name: t.name, desc: t.desc, price: t.price, color: t.color,
          owned: self.ownedTools.indexOf(t.id) >= 0,
          equipped: self.equipped === t.id
        });
      });
    } else {
      PROPS.forEach(function (p) {
        entries.push({
          kind: 'prop', id: p.id, name: p.name, desc: p.desc, price: p.price,
          count: self.propStock[p.id] || 0
        });
      });
    }

    return entries;
  };

  Game.prototype.shopGeometry = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    var key = w + 'x' + h + ':' + Platform.safeTop + ':' + this.shopTab;
    if (this._shopGeo && this._shopGeo.key === key) return this._shopGeo;

    var top = Platform.safeTop;
    var geo = {
      key: key,
      back: { x: 16, y: top + 10, w: 42, h: 42 },
      titleY: top + 31,
      tabs: [],
      rows: []
    };

    var tabY = top + 66;
    var tabW = (w - 48) / 2;
    var tabH = 42;
    geo.tabs.push({ id: 'tools', label: '苍蝇拍', rect: { x: 16, y: tabY, w: tabW, h: tabH } });
    geo.tabs.push({ id: 'props', label: '道具', rect: { x: 16 + tabW + 16, y: tabY, w: tabW, h: tabH } });

    var count = this.shopTab === 'tools' ? TOOLS.length : PROPS.length;
    var rowY = tabY + tabH + 18;
    var gap = 10;
    // 矮屏(横屏手机、小窗口)里把行压扁,保证最后一行不被切掉、还点得到。
    var avail = h - rowY - 16 - Platform.safeBottom;
    var rowH = Math.max(32, Math.min(78, (avail - (count - 1) * gap) / count));

    for (var i = 0; i < count; i++) {
      var rect = { x: 16, y: rowY + i * (rowH + gap), w: w - 32, h: rowH };
      var actionH = Math.min(44, rowH - 10);
      geo.rows.push({
        rect: rect,
        action: { x: rect.x + rect.w - 104, y: rect.y + (rowH - actionH) / 2, w: 92, h: actionH }
      });
    }

    this._shopGeo = geo;
    return geo;
  };

  Game.prototype.shopTap = function (x, y) {
    var geo = this.shopGeometry();

    if (hitRectPad(geo.back, x, y, 4)) {
      this.state = 'ready';
      return;
    }

    for (var i = 0; i < geo.tabs.length; i++) {
      if (hitRectPad(geo.tabs[i].rect, x, y, 4)) {
        if (this.shopTab !== geo.tabs[i].id) {
          this.shopTab = geo.tabs[i].id;
          this._shopGeo = null;
        }
        return;
      }
    }

    var entries = this.shopEntries();
    for (var j = 0; j < geo.rows.length; j++) {
      if (hitRectPad(geo.rows[j].action, x, y, 6)) {
        this.buyOrEquip(entries[j].kind, entries[j].id);
        return;
      }
    }
  };

  Game.prototype.buyOrEquip = function (kind, id) {
    if (kind === 'tool') {
      var t = TOOL_BY_ID[id];

      if (this.ownedTools.indexOf(id) >= 0) {
        if (this.equipped !== id) {
          this.equipped = id;
          this.saveTools();
          Platform.sfx.buy();
        }
        return;
      }

      if (this.coins < t.price) {
        this.toast('金币不够,再打几局吧');
        return;
      }

      this.coins -= t.price;
      this.ownedTools.push(id);
      this.equipped = id;
      this.saveWallet();
      this.saveTools();
      Platform.sfx.buy();
      this.toast('已购买并装备');
    } else {
      var p = PROP_BY_ID[id];

      if (this.coins < p.price) {
        this.toast('金币不够,再打几局吧');
        return;
      }

      this.coins -= p.price;
      this.propStock[id] = (this.propStock[id] || 0) + 1;
      this.saveWallet();
      this.saveProps();
      Platform.sfx.buy();
      this.toast('已购买 ' + p.name);
    }
  };

  Game.prototype.toast = function (text) {
    this.toastMsg = { text: text, life: 1.6 };
  };

  // ---- 各界面布局(绘制与点击判定共用) ----

  Game.prototype.readyLayout = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    var bw = Math.min(260, w - 96);
    var bh = 62;
    // 商店在上(次要),开始游戏在下(主要,更靠近拇指)。
    // 矮屏(横屏手机、小窗口)里整摞内容上移:按钮、最高分一行都不能被切掉。
    var secondary = {
      x: (w - bw) / 2,
      y: Math.min(h * 0.52, h - Platform.safeBottom - 179),
      w: bw,
      h: 50
    };
    var primary = { x: (w - bw) / 2, y: secondary.y + secondary.h + 14, w: bw, h: bh };
    // 左上角的声音开关,离开始按钮远,误触代价小。
    var mute = { x: 12, y: Platform.safeTop + 4, w: 44, h: 44 };

    var titleFont = Math.min(64, w * 0.17);
    var titleY = Math.min(h * 0.24, secondary.y - 70);

    return {
      primary: primary,
      secondary: secondary,
      mute: mute,
      titleY: titleY,
      titleFont: titleFont,
      subtitleY: titleY + 54,
      bestY: primary.y + primary.h + 30
    };
  };

  Game.prototype.overLayout = function () {
    var w = Platform.getWidth();
    var h = Platform.getHeight();
    var pw = Math.min(320, w - 48);
    var ph = Math.min(440, h - 56);
    var px = (w - pw) / 2;
    var py = (h - ph) / 2;
    var bw = (pw - 64 - 12) / 2;
    var bh = 54;
    var by = py + ph - bh - 26;
    // 奖励按钮的位置和大小跟文字一起按内容区高度缩放,点击区与画出来的药丸一致。
    var m = UI.overMetrics(py, by);

    return {
      panel: { x: px, y: py, w: pw, h: ph },
      replay: { x: px + 32, y: by, w: bw, h: bh },
      shop: { x: px + 32 + bw + 12, y: by, w: bw, h: bh },
      reward: { x: px + 44, y: m.rewardY, w: pw - 88, h: m.rewardH }
    };
  };

  // ---- 绘制 ----

  Game.prototype.draw = function () {
    var ctx = Platform.ctx;
    var w = Platform.getWidth();
    var h = Platform.getHeight();

    this.drawBackground(ctx, w, h);

    // 世界层:震屏只影响它,不影响 HUD。
    ctx.save();
    if (this.effects.shake > 0.5) {
      ctx.translate(
        (Math.random() - 0.5) * this.effects.shake,
        (Math.random() - 0.5) * this.effects.shake
      );
    }

    this.effects.drawSplats(ctx);

    var i;
    if (this.state === 'ready' || this.state === 'shop') {
      for (i = 0; i < this.decor.length; i++) this.decor[i].draw(ctx);
    }
    for (i = 0; i < this.flies.length; i++) this.flies[i].draw(ctx);

    this.effects.drawBolts(ctx);
    this.effects.drawParticles(ctx);
    this.effects.drawMarks(ctx);
    this.effects.drawPopups(ctx);
    this.effects.drawSwats(ctx);

    ctx.restore();

    if (this.fog > 0) this.drawFog(ctx, w, h);
    if (this.slowTimer > 0) this.drawSlowVeil(ctx, w, h);

    if (this.state === 'playing') {
      UI.drawHUD(ctx, {
        w: w, h: h,
        safeTop: Platform.safeTop,
        score: this.score,
        scoreShown: this.scoreShown,
        best: this.best,
        combo: this.combo,
        mult: clamp(1 + Math.floor(this.combo / 3), 1, 5),
        comboPop: this.comboPop,
        level: this.level,
        levelPop: this.levelPop,
        timeLeft: this.timeLeft,
        duration: DURATION,
        pause: this.pauseRect()
      });
      UI.drawPropBar(ctx, this.propRects(), this.propStock, this.slowTimer > 0, this.propPulse);
    } else if (this.state === 'ready') {
      UI.drawStart(ctx, {
        w: w, h: h,
        safeTop: Platform.safeTop,
        best: this.best,
        coins: this.coins,
        muted: this.muted,
        layout: this.readyLayout()
      });
    } else if (this.state === 'shop') {
      UI.drawShop(ctx, {
        w: w, h: h,
        coins: this.coins,
        tab: this.shopTab,
        geo: this.shopGeometry(),
        entries: this.shopEntries(),
        toast: this.toastMsg
      });
    } else {
      UI.drawOver(ctx, {
        w: w, h: h,
        score: this.score,
        best: this.best,
        hits: this.hits,
        newRecord: this.newRecord,
        coinsEarned: this.coinsEarned,
        rewardText: this.adNotice ? this.adNotice.text : this.rewardText(),
        rewardNotice: !!this.adNotice,
        rewardUsed: this.rewardedThisRun,
        layout: this.overLayout()
      });
    }

    if (this.paused) {
      UI.drawPause(ctx, { w: w, h: h, keyHint: !Platform.isWeChat });
    }
  };

  Game.prototype.drawFog = function (ctx, w, h) {
    var a = Math.min(1, this.fog);
    var g = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, 'rgba(126, 176, 96,' + (0.28 * a) + ')');
    g.addColorStop(1, 'rgba(126, 176, 96, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  Game.prototype.drawSlowVeil = function (ctx, w, h) {
    var a = Math.min(1, this.slowTimer / 0.6);
    var g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(110, 170, 240, 0)');
    g.addColorStop(1, 'rgba(110, 170, 240,' + (0.22 * a) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  // 背景只在尺寸变化时重画一次,平时直接贴图。
  Game.prototype.drawBackground = function (ctx, w, h) {
    if (!this.bg || this.bgW !== w || this.bgH !== h) {
      var made = Platform.createCanvas(w, h);
      this.paintBackground(made.ctx, w, h);
      this.bg = made.canvas;
      this.bgW = w;
      this.bgH = h;
    }
    ctx.drawImage(this.bg, 0, 0, w, h);
  };

  Game.prototype.paintBackground = function (ctx, w, h) {
    var base = ctx.createRadialGradient(w * 0.5, h * 0.4, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    base.addColorStop(0, '#fdf4e0');
    base.addColorStop(0.55, '#f7e5c2');
    base.addColorStop(1, '#e7c996');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // 淡淡的野餐桌布格子
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#b5543a';
    var cell = 52;
    for (var x = 0; x < w; x += cell * 2) ctx.fillRect(x, 0, cell, h);
    for (var y = 0; y < h; y += cell * 2) ctx.fillRect(0, y, w, cell);
    ctx.restore();

    // 暗角
    var vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.max(w, h) * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(74, 40, 8, 0.16)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  };

  var game = new Game();
  root.KillFly = game;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
