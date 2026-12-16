// 微信广告:横幅、激励视频、插屏。
//
// 接入步骤:
//   1. project.config.json 里的 appid 换成自己的小游戏 AppID(测试号没有广告能力)。
//   2. 微信公众平台 → 流量主 → 广告位管理,分别创建「Banner 广告」「激励式视频广告」「插屏广告」。
//   3. 把生成的 adunit-xxx 填进下面的 AD_UNITS。
//   4. 用真机调试验证:开发者工具里的广告表现和真机不一定一致。
//
// 没填 adUnitId、或在浏览器/测试环境里,所有广告接口自动降级为空操作,不影响游戏。
(function (root) {
  var Platform = root.Platform;

  var AD_UNITS = {
    banner: '',
    rewarded: '',
    interstitial: ''
  };

  var banner = null;
  var bannerWanted = false;
  var rewarded = null;
  var interstitial = null;
  var rewardCallback = null;
  var lastInterstitial = 0;
  var restarts = 0;

  var INTERSTITIAL_MIN_INTERVAL = 90 * 1000; // 两次插屏至少间隔 90 秒
  var INTERSTITIAL_EVERY_N = 2;              // 每 2 次重开一局展示一次

  function hasWx() {
    return Platform.isWeChat && typeof wx !== 'undefined';
  }

  function warn(tag, err) {
    try {
      console.warn('[ads] ' + tag, err || '');
    } catch (e) { /* 忽略 */ }
  }

  var Ads = {};

  Ads.init = function () {
    if (!hasWx()) return;

    var info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();

    try {
      if (AD_UNITS.banner && wx.createBannerAd) {
        banner = wx.createBannerAd({
          adUnitId: AD_UNITS.banner,
          adIntervals: 60,
          style: {
            left: 0,
            top: info.windowHeight - 100,
            width: Math.min(320, info.windowWidth)
          }
        });

        // 广告实际尺寸出来后重新贴到底部居中。
        banner.onResize(function (size) {
          banner.style.left = Math.max(0, (info.windowWidth - size.width) / 2);
          banner.style.top = info.windowHeight - size.height - (Platform.safeBottom || 0);
        });

        banner.onLoad(function () {
          if (bannerWanted) banner.show().catch(function () {});
        });

        banner.onError(function (err) { warn('banner', err); });
      }
    } catch (e) {
      banner = null;
      warn('banner init', e);
    }

    try {
      if (AD_UNITS.rewarded && wx.createRewardedVideoAd) {
        rewarded = wx.createRewardedVideoAd({ adUnitId: AD_UNITS.rewarded });

        rewarded.onClose(function (res) {
          // 老版本基础库 res 为 undefined,视为看完了。
          var ok = !res || res.isEnded !== false;
          // 刚看过激励视频,把插屏冷却往后推,避免连着弹两个广告。
          lastInterstitial = Date.now();
          var cb = rewardCallback;
          rewardCallback = null;
          // 第二个参数让调用方区分「没看完就关了」和「广告加载失败」。
          if (cb) cb(ok, ok ? null : 'skipped');
        });

        rewarded.onError(function (err) { warn('rewarded', err); });
      }
    } catch (e) {
      rewarded = null;
      warn('rewarded init', e);
    }

    try {
      if (AD_UNITS.interstitial && wx.createInterstitialAd) {
        interstitial = wx.createInterstitialAd({ adUnitId: AD_UNITS.interstitial });
        interstitial.onError(function (err) { warn('interstitial', err); });
      }
    } catch (e) {
      interstitial = null;
      warn('interstitial init', e);
    }
  };

  Ads.showBanner = function () {
    bannerWanted = true;
    if (!banner) return;
    try {
      banner.show().catch(function () {});
    } catch (e) { /* 忽略 */ }
  };

  Ads.hideBanner = function () {
    bannerWanted = false;
    if (!banner) return;
    try {
      banner.hide();
    } catch (e) { /* 忽略 */ }
  };

  Ads.canReward = function () {
    return !!rewarded;
  };

  // 看激励视频,cb(是否看完, 失败原因 'skipped' | 'error')。
  Ads.showReward = function (cb) {
    if (!rewarded) {
      if (cb) cb(false, 'error');
      return;
    }

    rewardCallback = cb;

    try {
      rewarded.show().catch(function () {
        // 还没加载好:先 load 再 show。
        rewarded.load().then(function () {
          return rewarded.show();
        }).catch(function (err) {
          warn('rewarded show', err);
          rewardCallback = null;
          if (cb) cb(false, 'error');
        });
      });
    } catch (e) {
      warn('rewarded show', e);
      rewardCallback = null;
      if (cb) cb(false, 'error');
    }
  };

  // 重开一局时调用:内部做频率限制,不适合展示时静默跳过。
  Ads.showInterstitial = function () {
    if (!interstitial) return;

    restarts += 1;
    var now = Date.now();
    if (restarts < INTERSTITIAL_EVERY_N || now - lastInterstitial < INTERSTITIAL_MIN_INTERVAL) return;

    restarts = 0;
    lastInterstitial = now;

    try {
      interstitial.show().catch(function () {
        interstitial.load().then(function () {
          return interstitial.show();
        }).catch(function (err) { warn('interstitial show', err); });
      });
    } catch (e) {
      warn('interstitial show', e);
    }
  };

  root.Ads = Ads;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
