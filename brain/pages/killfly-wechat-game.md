---
id: killfly-wechat-game
title: "打苍蝇微信小游戏"
category: project
status: active
tags: [game, wechat, canvas]
created: "2026-12-09T22:46:09"
updated: "2026-12-16T20:21:00"
---

<!-- compiled_truth -->
微信小游戏「打苍蝇」:纯 Canvas 2D 矢量绘制,零图片/音频资源、零引擎、零构建链。

- 入口:game.js(game.json + project.config.json,appid 用 touristappid 测试号)。
- 双端运行:js/platform.js 隔离 wx 与浏览器差异,preview/index.html 可直接在浏览器试玩(本机 Linux 没有微信开发者工具)。
- 模块通过 GameGlobal(微信)/ window(浏览器)挂载,CommonJS require 按序加载,无打包步骤。
- 坐标用逻辑像素 + dpr 缩放;背景在离屏画布上缓存,尺寸变化才重绘。
- 玩法:60 秒限时;每 12 秒升一级难度;连击每 3 次升一档倍率(最高 ×5);金色苍蝇 5 分。
- 商店:4 款苍蝇拍(经典 / 加大 / 电蚊拍电弧连锁 / 黄金双倍得分)+ 3 种消耗道具(喷雾清场、沙漏 +6s、慢动作 6s)。
- 经济与存档:金币 = 每局得分;localStorage / wx storage 保存最高分、金币、已购拍子、装备、道具库存。
- 验证:node --check;无头冒烟测试 /tmp/opencode/killfly-smoke.js(假 Canvas + 假 wx 跑完整状态机);Chromium 无头截图核对开始页、商店、游戏中。


## Timeline

- time: 2026-12-09T22:46:09
  kind: decision
  summary: "Created this page: 打苍蝇微信小游戏"
  source: session 2026-12-09
  affects: [killfly-wechat-game]

- time: 2026-12-09T22:46:29
  kind: decision
  summary: "纯 Canvas 双端实现:微信小游戏 + 浏览器预览,含商店与道具"
  source: brain update-truth
  affects: [killfly-wechat-game]

- time: 2026-12-09T23:39:33
  kind: note
  summary: "测试固化到 test/:smoke.js(无头逻辑冒烟)、e2e.html + e2e.sh(无头 Chromium 用真实指针事件驱动完整玩法,28 项断言全过)"
  source: session 2026-12-09
  affects: [killfly-wechat-game]

- time: 2026-12-10T00:13:42
  kind: note
  summary: "苍蝇加惊飞反应:近失时朝反方向冲刺并进入 1.1s 警觉期(速度 ×1.8、频繁急转);开始页商店按钮移到开始按钮上方"
  source: session 2026-12-10
  affects: [killfly-wechat-game]

- time: 2026-12-10T10:42:56
  kind: note
  summary: "代码托管到 GitHub(adam-ikari/killfly),GitHub Pages 从 master 根目录部署网页版:https://adam-ikari.github.io/killfly/"
  source: session 2026-12-10
  affects: [killfly-wechat-game]

- time: 2026-12-10T15:16:34
  kind: note
  summary: "触摸优化:微信多指触控(changedTouches 全量分发)、命中区外扩(苍蝇 +4px、道具 ±8、商店按钮 ±6)、道具栏适配 safeBottom;点击时在触点绘制当前苍蝇拍的挥拍动画(电蚊拍带闪电),道具按钮加按压脉冲;E2E 新增双指触控与挥拍断言"
  source: session 2026-12-10
  affects: [killfly-wechat-game]

- time: 2026-12-10T16:23:06
  kind: note
  summary: "广告与复活:js/ads.js 封装 BannerAd/激励视频/插屏(adUnitId 为空自动关闭);激励视频在结算页优先复活(+10 秒,回滚该次结算金币,每局一次),用完后金币翻倍;插屏重开时按 90 秒/每 2 次节流;横幅只在待机/商店/结算显示"
  source: session 2026-12-10
  affects: [killfly-wechat-game]

- time: 2026-12-10T21:22:34
  kind: note
  summary: "广告细节:首局结束前不出横幅;激励视频结束后 90 秒内跳过插屏;激励视频失败在结算页提示「广告加载失败,稍后再试」并可直接重试"
  source: session 2026-12-10
  affects: [killfly-wechat-game]

- time: 2026-12-16T12:36:31
  kind: note
  summary: "上线准备:新增 RELEASE.md(资质/审核/流量主广告位/网页部署清单);新增分数滚动+连击升档提示、切后台暂停(离开超 30 秒回来剩余时间压到 3 秒)、微信转发文案(带最高分)"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T15:05:28
  kind: note
  summary: "网页版画布适配修复:显示尺寸改用与逻辑尺寸一致的 px(100vw/100vh 在手机浏览器地址栏伸缩时 ≠ innerHeight,画面被拉伸、点击错位),resize 时重算 devicePixelRatio;e2e 新增「显示尺寸 = 逻辑尺寸」与像素比变化断言"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T15:47:48
  kind: note
  summary: "网页版真正暂停:update 在暂停时整体冻结(倒计时/苍蝇/特效都不走),点击或 P/Esc/空格继续,空格与回车在待机/结算页开局;窗口失焦(blur)也自动暂停。顺带修正 onVisibility 的语义:platform 一直传 visible,main 却按 hidden 解读,两边相反;统一为 visible 后,离开超 30 秒回来把剩余时间压到 3 秒的规则才真正生效"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T16:01:44
  kind: note
  summary: "苍蝇活动范围避开底部道具栏:Fly 新增 bottomPad,活动底线与生成范围都扣掉道具栏高度(96+safeBottom)。原来苍蝇能停在三颗道具按钮正下方,点击先被按钮吃掉,有库存时会白白用掉道具"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T16:13:11
  kind: note
  summary: "声音开关:开始页左上角喇叭切换,M 键同效,状态存 killfly_muted。静音由 platform 层统一拦截(blip/unlockAudio 直接返回,连 AudioContext 都不创建),游戏逻辑不感知"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T16:21:49
  kind: note
  summary: "网页版安全区:浏览器端没有 wx 数据,原来 safeTop/safeBottom 恒为 0,刘海屏上分数与商店返回键会压到状态栏。现在用 CSS env() 探针读 safe-area-inset-top/bottom,resize(横竖屏)时重算并回写 Platform;道具栏与商店的布局缓存键加入安全区"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T16:30:26
  kind: note
  summary: "商店矮屏适配:行高按可用高度自适应(78 压到最低 32),行矮于 60 时只画图标和名称、按钮高度跟着行缩;文字区裁到价格按钮左边,库存数字再大也不重叠。横屏 844x320 下最后一行从 380 收到 304"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T17:27:12
  kind: note
  summary: "HUD 加暂停按钮:时间条右端一颗圆形按钮(时间条相应缩短),点击暂停/继续,是触摸设备上唯一主动暂停入口;按钮位于苍蝇活动区之上,不会抢拍苍蝇的点击。smoke 与 e2e 新增按钮暂停、冻结时间、继续断言"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T17:45:19
  kind: note
  summary: "结算面板矮屏适配:文字与奖励药丸按内容区高度等比压缩(UI.overMetrics,以按钮上沿为界,360 为基准高度),矮窗口(横屏 844x320、640x300)里大分数不再压住最高分/命中/金币几行;奖励按钮的点击区跟画出来的药丸一致。e2e 新增四种尺寸的相邻元素不重叠断言"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T17:59:59
  kind: note
  summary: "开始页矮屏适配:readyLayout 输出标题/副标题/最高分位置,按钮区整摞在矮屏(横屏 568x320)里上移到 h-179 以内,最高分一行不再被切出屏幕;标题与副标题跟着压缩,不压商店按钮。e2e 新增四种尺寸的开始页布局断言"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T18:10:09
  kind: note
  summary: "激励视频回调带失败原因:showReward 的 cb(ok, reason),onClose 没看完给 'skipped',加载/播放失败给 'error'; 结算页据此提示「看完视频才能领取奖励」而不是误报「广告加载失败」。e2e 增加两种提示的文案断言"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T18:19:06
  kind: note
  summary: "新增 test/smoke-wx.js:假 wx(createCanvas/getWindowInfo/safeArea/onTouchStart/onHide/onShow/onShareAppMessage/storage)下跑微信分支 - 安全区取值、触摸分发(含双指)、切后台暂停、转发文案、存档读写、无音频上下文不崩。已用变异验证(去掉多指分发该测试会报错)确保不是空跑。README/RELEASE 的验证命令补上这一项"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T18:27:38
  kind: note
  summary: "计数口径修正:电蚊拍电弧电死的苍蝇也计入 hits(结算「拍中 N 只」与击杀一致);复活后再次结算不再把同一局算成两局。e2e 断言连锁 +2 命中,smoke 断言复活前后 gamesPlayed 只 +1(均做过变异验证)"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T18:44:17
  kind: note
  summary: "新增 test/fuzz.js:种子化(Math.random 也替换)的确定性模糊测试,随机点击/按键/暂停/推进/结算,点击偏向当前界面的真实按钮(道具栏、商店行、结算奖励),激励视频随机成功/失败/中途关闭;不变量: 状态合法、暂停标记只在游戏中、数值非负且非 NaN、道具库存非负、苍蝇数量不失控。用变异验证过(去掉商店金币校验,第 28 步报 coins 为负);失败会打印重跑用的 FUZZ_SEED。README/RELEASE 验证清单已加入"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T18:56:08
  kind: note
  summary: "商店里 Esc 等价于返回按钮(回待机页);README 的控制说明补上 Esc 返回与时间条右端的暂停按钮。smoke 覆盖 Esc 返回并做过变异验证"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T19:06:41
  kind: note
  summary: "网页版键盘补全:数字键 1/2/3 对应道具栏三个道具(喷雾/沙漏/慢动作),暂停时不生效,无库存时给提示;README 控制说明同步。smoke 覆盖有库存、无库存、暂停三种情况并做过变异验证"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T19:13:42
  kind: note
  summary: "e2e 新增金色苍蝇断言:拍中后消失、得分为 5 × 连击倍率 × 拍子倍率、计入命中数;变异验证过(把 5 改 3 会 FAIL)"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T19:41:40
  kind: note
  summary: "e2e.sh 端口顺延:默认端口被占用时自动 +1(用 bash /dev/tcp 探测),避免临时服务器起不来、chromium 连到别的服务后只得到空输出。已验证: 18081 被别的目录占用时旧脚本 exit 1、新脚本 ALL PASS"
  source: session 2026-12-16
  affects: [killfly-wechat-game]

- time: 2026-12-16T20:21:00
  kind: note
  summary: "键盘手势解锁音频:keyDown 里和 tap 一样调用 Platform.unlockAudio - 浏览器自动播放策略要求在手势内 resume,之前只用键盘开局时第一声音效可能是哑的。smoke 用 spy 断言每次按键都尝试解锁(变异验证过)"
  source: session 2026-12-16
  affects: [killfly-wechat-game]
