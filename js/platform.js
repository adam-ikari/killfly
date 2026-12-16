// 平台适配层:同一份游戏代码同时跑在微信小游戏与浏览器里。
(function (root) {
  var isWeChat = typeof wx !== 'undefined' && typeof wx.createCanvas === 'function';

  var canvas;
  var ctx;
  var width = 0;
  var height = 0;
  var dpr = 1;
  var safeTop = 0;
  var safeBottom = 0;

  // 网页版没有 wx 的安全区数据:用 CSS env() 探针读刘海和底部手势条。
  // 不支持 env() 的浏览器读出来是 0,和以前一样。
  function readInsets() {
    safeTop = 0;
    safeBottom = 0;
    if (typeof window.getComputedStyle !== 'function' || !document.body) return;

    var probe = null;
    try {
      probe = document.createElement('div');
      probe.setAttribute('data-inset-probe', '');
      probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;' +
        'padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);';
      document.body.appendChild(probe);
      var cs = window.getComputedStyle(probe);
      safeTop = parseFloat(cs.paddingTop) || 0;
      safeBottom = parseFloat(cs.paddingBottom) || 0;
    } catch (e) {
      safeTop = 0;
      safeBottom = 0;
    }
    if (probe && probe.parentNode) probe.parentNode.removeChild(probe);
  }

  if (isWeChat) {
    canvas = wx.createCanvas();
    var info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    width = info.windowWidth;
    height = info.windowHeight;
    dpr = Math.min(info.pixelRatio || 1, 3);
    safeTop = (info.safeArea && info.safeArea.top) || info.statusBarHeight || 0;
    if (info.safeArea) {
      safeBottom = Math.max(0, (info.screenHeight || height) - info.safeArea.bottom);
    }
  } else {
    canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    readInsets();
  }

  // 逻辑像素坐标 + dpr 缩放:游戏代码只和 CSS 像素打交道。
  function fitCanvas() {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (!isWeChat) {
      // 显示尺寸必须和逻辑尺寸一致。用 100vw/100vh 时,手机浏览器地址栏
      // 伸缩会让 100vh ≠ innerHeight,画面被拉伸,点击坐标也会错位。
      canvas.style.cssText = 'display:block;touch-action:none;background:#1c1a17;';
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }
    if (!ctx) ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
  }

  fitCanvas();

  if (!isWeChat) {
    window.addEventListener('resize', function () {
      width = window.innerWidth;
      height = window.innerHeight;
      // 浏览器缩放、拖到另一块屏幕都可能改像素比,resize 时一起重算。
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      // 横竖屏切换时刘海和手势条的位置也会变。
      readInsets();
      if (root.Platform) {
        root.Platform.safeTop = safeTop;
        root.Platform.safeBottom = safeBottom;
      }
      fitCanvas();
    });
  }

  var tapHandlers = [];

  function emitTap(x, y) {
    for (var i = 0; i < tapHandlers.length; i++) tapHandlers[i](x, y);
  }

  if (isWeChat) {
    wx.onTouchStart(function (e) {
      // 多指同时落下时逐个分发,而不是只取第一根手指。
      var list = e.changedTouches || e.touches || [];
      for (var i = 0; i < list.length; i++) emitTap(list[i].clientX, list[i].clientY);
    });
  } else {
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var rect = canvas.getBoundingClientRect();
      emitTap(e.clientX - rect.left, e.clientY - rect.top);
    });
  }

  var memory = {};

  // ---- 键盘(只有网页版有物理键盘) ----

  var keyHandlers = [];

  if (!isWeChat) {
    window.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var handled = false;
      for (var i = 0; i < keyHandlers.length; i++) {
        if (keyHandlers[i](e.key, e)) handled = true;
      }
      // 空格、回车这类键按下会滚动页面,游戏处理了就别让它滚。
      if (handled && e.preventDefault) e.preventDefault();
    });
  }

  // ---- 切后台 / 分享 ----

  var visibilityHandlers = [];

  function emitVisibility(visible) {
    for (var i = 0; i < visibilityHandlers.length; i++) visibilityHandlers[i](visible);
  }

  if (isWeChat) {
    if (wx.onHide) wx.onHide(function () { emitVisibility(false); });
    if (wx.onShow) wx.onShow(function () { emitVisibility(true); });
  } else if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () { emitVisibility(!document.hidden); });
    // 切窗口(页面仍可见但失去焦点)不一定触发 visibilitychange,blur/focus 补上。
    window.addEventListener('blur', function () { emitVisibility(false); });
    window.addEventListener('focus', function () { emitVisibility(true); });
  }

  var shareProvider = null;

  if (isWeChat && wx.onShareAppMessage) {
    // 右上角菜单 / 转发卡片都用游戏层给的文案。
    wx.onShareAppMessage(function () {
      return shareProvider ? shareProvider() : { title: '打苍蝇' };
    });
    if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage', 'shareTimeline'] });
  }

  function getStorage(key) {
    try {
      if (isWeChat) {
        var v = wx.getStorageSync(key);
        return v === '' || v == null ? null : v;
      }
      var raw = window.localStorage.getItem(key);
      return raw == null ? null : JSON.parse(raw);
    } catch (e) {
      return memory[key] == null ? null : memory[key];
    }
  }

  function setStorage(key, value) {
    try {
      if (isWeChat) wx.setStorageSync(key, value);
      else window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      memory[key] = value;
    }
  }

  function vibrate(strong) {
    try {
      if (isWeChat) {
        if (wx.vibrateShort) wx.vibrateShort({ type: strong ? 'medium' : 'light' });
      } else if (navigator.vibrate) {
        navigator.vibrate(strong ? 30 : 10);
      }
    } catch (e) { /* 不支持就算了 */ }
  }

  // ---- 合成音效:不依赖任何音频资源文件 ----
  var audio;
  var audioReady = false;
  var muted = false;

  function setMuted(m) {
    muted = !!m;
  }

  function isMuted() {
    return muted;
  }

  function ensureAudio() {
    if (audioReady) return audio;
    audioReady = true;
    try {
      if (isWeChat && wx.createWebAudioContext) {
        audio = wx.createWebAudioContext();
      } else if (!isWeChat) {
        var AC = window.AudioContext || window.webkitAudioContext;
        audio = AC ? new AC() : null;
      }
    } catch (e) {
      audio = null;
    }
    return audio;
  }

  function unlockAudio() {
    if (muted) return;
    var ac = ensureAudio();
    if (ac && ac.state === 'suspended' && ac.resume) {
      try { ac.resume(); } catch (e) { /* ignore */ }
    }
  }

  function blip(opts) {
    if (muted) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var t0 = ac.currentTime + (opts.delay || 0);
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq, t0);
      if (opts.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + opts.dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(opts.vol || 0.2, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + opts.dur + 0.02);
    } catch (e) { /* 静音降级 */ }
  }

  var sfx = {
    hit: function () {
      blip({ freq: 760, slideTo: 200, dur: 0.12, type: 'triangle', vol: 0.22 });
      blip({ freq: 110, slideTo: 70, dur: 0.1, type: 'sine', vol: 0.25 });
    },
    miss: function () {
      blip({ freq: 220, slideTo: 130, dur: 0.1, type: 'sine', vol: 0.1 });
    },
    combo: function (n) {
      blip({ freq: 520 + n * 90, dur: 0.1, type: 'sine', vol: 0.14, delay: 0.02 });
    },
    over: function () {
      blip({ freq: 480, slideTo: 240, dur: 0.45, type: 'triangle', vol: 0.18 });
      blip({ freq: 320, slideTo: 160, dur: 0.5, type: 'sine', vol: 0.12, delay: 0.08 });
    },
    buy: function () {
      blip({ freq: 520, dur: 0.08, type: 'sine', vol: 0.15 });
      blip({ freq: 780, dur: 0.1, type: 'sine', vol: 0.15, delay: 0.08 });
    },
    spray: function () {
      blip({ freq: 1300, slideTo: 380, dur: 0.35, type: 'sawtooth', vol: 0.05 });
      blip({ freq: 220, slideTo: 120, dur: 0.25, type: 'sine', vol: 0.1 });
    },
    time: function () {
      blip({ freq: 660, dur: 0.09, type: 'sine', vol: 0.14 });
      blip({ freq: 990, dur: 0.12, type: 'sine', vol: 0.14, delay: 0.09 });
    },
    slow: function () {
      blip({ freq: 700, slideTo: 260, dur: 0.4, type: 'sine', vol: 0.12 });
    },
    buzz: function () {
      blip({ freq: 240, slideTo: 320, dur: 0.1, type: 'sawtooth', vol: 0.04 });
    }
  };

  root.Platform = {
    canvas: canvas,
    ctx: ctx,
    isWeChat: isWeChat,
    safeTop: safeTop,
    safeBottom: safeBottom,
    getWidth: function () { return width; },
    getHeight: function () { return height; },
    onTap: function (fn) { tapHandlers.push(fn); },
    // 键盘按键(网页版):fn(key, event) 返回 true 表示已处理。
    onKey: function (fn) { keyHandlers.push(fn); },
    // 切后台(false)/ 回前台(true)。
    onVisibility: function (fn) { visibilityHandlers.push(fn); },
    // 注册转发文案:返回 { title, imageUrl? }。
    onShare: function (fn) { shareProvider = fn; },
    getStorage: getStorage,
    setStorage: setStorage,
    vibrate: vibrate,
    unlockAudio: unlockAudio,
    setMuted: setMuted,
    isMuted: isMuted,
    sfx: sfx,
    // 离屏画布:主画布之外再调用 wx.createCanvas() 得到的就是离屏画布。
    createCanvas: function (w, h) {
      var c = isWeChat ? wx.createCanvas() : document.createElement('canvas');
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      var cx = c.getContext('2d');
      cx.scale(dpr, dpr);
      return { canvas: c, ctx: cx };
    }
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
