(function () {
  'use strict';

  // STORE_KEY 与 manifest.version 保持一致：发布新版本时一起更新；历史版本键同样按版本号命名
  var STORE_KEY = 'spinner.v1.1.0';
  var LEGACY_STORE_KEYS = ['spinner.v1.0.0'];
  var STORE_VERSION = 3;
  var MAX_HISTORY_DAYS = 35;
  // 上限 5200：0~1800 铺满超载前的速度条，4200 起进入「熔毁」高转速区。
  var MAX_RPM = 5200;
  var BAR_RPM = 5200;
  var TIER_STEADY = 300;
  var TIER_FAST = 900;
  var TIER_OVER = 1800;
  var TIER_MELT = 4200;
  var MAX_RUNS = 6;

  // 每日目标与过热冷却
  var DAILY_GOAL_TURNS = 600;
  var HEAT_BUILD_RATE = 1 / 3;
  var HEAT_COOL_RATE = 0.4;
  var OVERHEAT_CAP_RPM = Math.round(TIER_OVER * 0.75);
  var OVERHEAT_DRAIN = 1.1;

  // 三个叶片按 0°/120°/240° 均布，转角对 120° 取模之后才是人眼看到的变化量。
  // 一步超过 60° 时视觉会挑更短的路径，于是转速越高反而越像在倒转（车轮效应）。
  // 所以可见转角用软饱和压到 55° 以内：只要角度一直增，方向就永远朝前。
  var VISUAL_STEP_CAP = 55;
  // 软饱和的「半速点」：转角到这里时差不多用掉一半的可见行程。
  // 取 26° 让 300 RPM 以下基本线性（慢转看得清），再往上逐渐吃满并停在 55°。
  var VISUAL_KNEE = 26;
  // 模糊从 400 RPM 起递增到满速，让高频区和低速区在视觉上仍然分得开
  var BLUR_FROM_RPM = 400;

  // 鼠标拖动速度采样与映射：
  // 以最近 DRAG_SAMPLE_WINDOW 毫秒内的指针位移路径计算拖动速度（px/s），
  // 再线性映射到 0~MAX_RPM。只有拖动速度达到 DRAG_MAX_SPEED（标准手感）时才会到满转速。
  var DRAG_SAMPLE_WINDOW = 120;
  var DRAG_IDLE_TIMEOUT = 90;
  var DRAG_MAX_SPEED = MAX_RPM;

  // 单步可见转角：deg 越大越接近 VISUAL_STEP_CAP，但永远不会超过，
  // 同时严格单调递增 —— 不会像硬截断那样把高速区全压成同一个速度。
  function visualStep(deg) {
    if (deg <= 0) return deg;
    return VISUAL_STEP_CAP * (deg / (deg + VISUAL_KNEE));
  }

  var I18N = {
    zh: {
      appName: '指尖陀螺',
      tierStop: '停着',
      tierSlow: '慢转',
      tierSteady: '稳转',
      tierFast: '高速',
      tierOver: '超载',
      tierMelt: '熔毁',
      tierMax: '极限',
      nextTier: '再 {n} 到{tier}',
      best: '最佳 {n}',
      goalTitle: '今日目标',
      goalMeta: '{n} / {goal} 圈 · 连续 {streak} 天',
      goalDoneToast: '今日目标达成！连续 {streak} 天',
      challengeTitle: '今日挑战',
      challengeStart: '开始挑战',
      challengeActive: '进行中 {s}s',
      challengeSuccess: '已完成 ✓',
      challengeFailed: '失败 · 再试',
      challengeRpmGoal: '{s} 秒内冲到{tier}',
      challengeTurnsGoal: '{s} 秒内转满 {n} 圈',
      challengeFlicksGoal: '{s} 秒内拨动 {n} 次',
      challengeStartToast: '挑战开始，开甩！',
      challengeWinToast: '挑战成功！用时 {s} 秒',
      challengeFailToast: '时间到，再来一次吧',
      challengeWinBubble: '今日挑战完成',
      challengeWinBubbleSub: '{goal} · 用时 {s} 秒',
      overheatCooling: '过热冷却中 {s}s',
      overheatToast: '过热了！冷却后再甩',
      hintOverheat: '过热冷却中，等陀螺降温再甩',
      achievementsTitle: '成就徽章',
      achievementsSum: '已解锁 {a} / {b}',
      achvMore: '更多',
      achvCatAll: '全部',
      achvCatSpeed: '转速',
      achvCatTurns: '圈数',
      achvCatFlicks: '拨动',
      achvCatGoals: '目标',
      achvCatChallenge: '挑战',
      achvCatCollect: '收集',
      achvLocked: '未解锁',
      achvUnlockedToast: '解锁徽章：{name}',
      achvUnlockedMany: '解锁 {n} 枚新徽章',
      achvDescBest: '最佳转速达到 {n} RPM',
      achvDescTurns: '累计转满 {n} 圈',
      achvDescFlicks: '累计拨动 {n} 次',
      achvDescRecords: '累计打破 {n} 次纪录',
      achvDescChain: '连续 {n} 次打破纪录',
      achvDescStreak: '连续 {n} 天完成每日目标',
      achvDescGoals: '累计 {n} 天达成每日目标',
      achvDescActiveStreak: '连续 {n} 天来转陀螺',
      achvDescChallenges: '完成 {n} 次每日挑战',
      achvDescChallengeTypes: '三种类型的每日挑战全部完成过',
      achvDescOverheats: '累计触发 {n} 次过热冷却',
      achvDescEarly: '在清晨 5–8 点之间转过陀螺',
      achvDescNoon: '在午间 11–13 点之间转过陀螺',
      achvDescEvening: '在傍晚 18–21 点之间转过陀螺',
      achvDescNight: '在深夜 22–4 点之间转过陀螺',
      achvDescHours: '在 {n} 个不同小时段转过陀螺',
      achvDescThemes: '体验全部 {n} 种陀螺配色',
      achvDescFrictions: '体验全部 {n} 档摩擦手感',
      achvDescPosters: '体验全部 {n} 套成绩图模板',
      achvDescBlades: '解锁全部 {n} 种叶片造型',
      achvDescHubs: '解锁全部 {n} 种轴承光效',
      achvDescTrails: '解锁全部 {n} 种拖尾粒子',
      achvDescOutfits: '解锁全部 {n} 件外观',
      achvDescFullOutfit: '同时装备非默认的叶片、光效与拖尾',
      achvDescBadges: '累计解锁 {n} 枚成就徽章',
      achvDescAll: '解锁其余全部成就徽章',
      bladeLabel: '叶片造型',
      hubLabel: '轴承光效',
      trailLabel: '拖尾粒子',
      bladeClassic: '经典',
      bladePetal: '花瓣',
      bladeFang: '锐刃',
      hubClassic: '经典',
      hubHalo: '光环',
      hubEmber: '余烬',
      trailNone: '关闭',
      trailSpark: '星屑',
      trailComet: '彗尾',
      unlockNeedTurns: '累计 {n} 圈解锁',
      unlockNeedBest: '最佳 {n} RPM 解锁',
      lockedTap: '{name}：{need}',
      summaryTitle: '本周 / 本月',
      weekTurns: '本周圈数',
      weekFlicks: '本周拨动',
      weekPeak: '本周最高',
      monthTurns: '本月圈数',
      monthFlicks: '本月拨动',
      monthPeak: '本月最高',
      peakAtLabel: '今日峰值 {r} · {t}',
      todayTrendTitle: '今日趋势',
      todayTrendSum: '拨动 {f} 次 · 圈数 {t}',
      trendTurns: '圈数',
      trendFlicks: '拨动',
      trendEmpty: '今天还没转起来，先甩一把',
      soundLabel: '音效',
      posterTemplate: '成绩图模板',
      posterSimple: '简洁数据卡',
      posterCat: '猫猫战绩卡',
      posterWeek: '周报长图',
      posterWeekTitle: '陀螺周报',
      posterWeekRange: '{start} ~ {end}',
      posterWeekTurns: '本周圈数',
      posterWeekFlicks: '本周拨动',
      posterWeekPeak: '本周最高',
      posterStreakLabel: '连续达标天数',
      posterTrendTitle: '最近七天最佳曲线',
      posterAchv: '已解锁徽章 {a}/{b}',
      posterChallenge: '今日挑战：{status}',
      posterChallengeDone: '已完成',
      posterChallengeTodo: '待挑战',
      bubbleRecordChain: '连续 {n} 次破纪录 · {r} RPM',
      bubbleGoal: '今日目标达成 · 连续 {n} 天',
      bubbleGoalSub: '今日已转 {t} 圈',
      bubbleOverheat: '过热冷却中',
      bubbleOverheatSub: '等陀螺降温后再甩',
      dockTitle: '贴猫小条',
      dockOn: '已同步 RPM',
      dockOff: '小条已收起',
      details: '陀螺的底细',
      timeline: '最近几次转速',
      timelineEmpty: '陀螺还没转过，先甩一把',
      timelineSum: '{n} 次 · 最高 {r}',
      detailsSum: '今天拨了 {n} 次 · 峰值 {r}',
      history: '最近七天',
      historyAvg: '区间峰值 {n}',
      settings: '陀螺的规矩',
      settingsOpen: '打开陀螺设置',
      settingsBack: '返回陀螺',
      settingsNote: '只在技能开着时生效',
      theme: '陀螺配色',
      friction: '摩擦手感',
      bubble: '桌面气泡',
      sway: '猫跟着晃',
      copy: '复制成绩图',
      save: '保存高清 PNG',
      copied: '成绩图复制好了，去群里显摆吧',
      saved: '存好了：{path}',
      copyFail: '没复制成，再点一次？',
      saveFail: '没存成，再点一次？',
      resetToday: '今日归零',
      clearHistory: '全清了',
      resetOk: '今天重新开始',
      clearOk: '记录清空了，陀螺失忆了',
      resetConfirm: '再点一下，今天就从零开始',
      clearConfirm: '再点一下，记录就真没了',
      privacy: '🔒 只存转速 · 不联网 · 不看你键盘',
      hintDrag: '按住陀螺左右甩，松手就开转',
      hintSpin: '继续甩，看能不能破纪录',
      hintOver: '要飞了，按住陀螺能刹住',
      hintMelt: '熔毁区！猫的头顶快冒烟了',
      demoNote: '这是示例数据，装上桌面端就能看见自家猫',
      posterTitle: '陀螺成绩单',
      posterToday: '今日最高',
      posterFlicks: '今日拨动',
      posterTurns: '今日圈数',
      posterBest: '历史最佳',
      posterLocal: 'KuroCat · 只存在本地 · 不联网',
      bubbles: {
        stop: [
          '顶稳了，甩我一把试试',
          '陀螺落好了，等你下手',
          '猫一动不动，怕陀螺掉下来',
          '我稳着呢，来啊'
        ],
        slow: [
          '慢慢悠悠，猫都困了',
          '这也叫转？再使点劲',
          '刚热身，别急着夸我',
          '有点意思了，继续'
        ],
        steady: [
          '稳了稳了，猫开始摇尾巴',
          '这个节奏猫很满意',
          '手感对了，再来一把',
          '照这样下去能破纪录'
        ],
        fast: [
          '猫的头顶在嗡嗡响',
          '转这么快，猫毛都立起来了',
          '再快一点，猫要起飞了',
          '稳住！猫已经不敢眨眼'
        ],
        over: [
          '超载了，猫的耳朵在抖',
          '要飞走了，快抓住',
          '猫：这玩意儿转得我头晕',
          '继续！猫陪你一起疯'
        ],
        melt: [
          '熔毁了，猫的头顶在冒烟',
          '这已经不是陀螺，是风扇',
          '猫：我不认识这个转速',
          '陀螺在尖叫，猫也在'
        ]
      },
      bubbleTitle: '陀螺 {r} RPM',
      bubbleSub: '{tier} · 猫的头顶都要起飞了',
      bubbleRecord: '新纪录 {r} RPM',
      bubbleRecordSub: '{tier} · 猫说这手法可以吹一年',
      themeNames: { violet: '薰衣草', mint: '薄荷', amber: '琥珀', rose: '玫瑰' },
      frictionNames: { soft: '顺滑', normal: '标准', grip: '紧一点' },
      weekdays: ['日', '一', '二', '三', '四', '五', '六'],
      quotes: {
        melt: [
          '陀螺已经进入物理课本的反面。',
          '这个转速，猫的头顶在发光。',
          '别停下，猫想看看世界纪录长什么样。'
        ],
        over: [
          '猫头顶的陀螺快过猫的理智。',
          '这转速，猫已经不认识你了。',
          '陀螺在飞，猫在飘。'
        ],
        fast: [
          '手感不错，猫的尾巴跟着打拍子。',
          '转得漂亮，猫勉强给你鼓个掌。',
          '这个速度，够猫看一整天。'
        ],
        steady: [
          '不紧不慢，猫开始打哈欠。',
          '节奏在线，陀螺很给面子。',
          '这样转下去，猫能睡着。'
        ],
        idle: [
          '陀螺歇着，猫也歇着。',
          '还没开始转，猫已经等急了。',
          '一只停着的陀螺，和一只无聊的猫。'
        ]
      }
    },
    en: {
      appName: 'Fidget Spinner',
      tierStop: 'Idle',
      tierSlow: 'Slow',
      tierSteady: 'Steady',
      tierFast: 'Fast',
      tierOver: 'Overdrive',
      tierMelt: 'Meltdown',
      tierMax: 'the limit',
      nextTier: '{n} more to {tier}',
      best: 'Best {n}',
      goalTitle: 'Daily goal',
      goalMeta: '{n} / {goal} turns · {streak}-day streak',
      goalDoneToast: 'Daily goal complete! {streak}-day streak',
      challengeTitle: 'Daily challenge',
      challengeStart: 'Start challenge',
      challengeActive: 'Active {s}s',
      challengeSuccess: 'Done ✓',
      challengeFailed: 'Failed · Retry',
      challengeRpmGoal: 'Hit {tier} within {s}s',
      challengeTurnsGoal: 'Spin {n} turns within {s}s',
      challengeFlicksGoal: 'Do {n} flicks within {s}s',
      challengeStartToast: 'Challenge started — drag!',
      challengeWinToast: 'Challenge complete in {s}s',
      challengeFailToast: 'Time is up — try again',
      challengeWinBubble: 'Daily challenge complete',
      challengeWinBubbleSub: '{goal} · {s}s',
      overheatCooling: 'Cooling {s}s',
      overheatToast: 'Overheated! Let it cool down',
      hintOverheat: 'Overheated — wait for the spinner to cool down',
      achievementsTitle: 'Achievements',
      achievementsSum: '{a} / {b} unlocked',
      achvMore: 'More',
      achvCatAll: 'All',
      achvCatSpeed: 'Speed',
      achvCatTurns: 'Turns',
      achvCatFlicks: 'Flicks',
      achvCatGoals: 'Goals',
      achvCatChallenge: 'Challenge',
      achvCatCollect: 'Collection',
      achvLocked: 'Locked',
      achvUnlockedToast: 'Badge unlocked: {name}',
      achvUnlockedMany: '{n} new badges unlocked',
      achvDescBest: 'Reach a best of {n} RPM',
      achvDescTurns: 'Accumulate {n} turns',
      achvDescFlicks: 'Complete {n} flicks in total',
      achvDescRecords: 'Break your record {n} times',
      achvDescChain: 'Break your record {n} times in a row',
      achvDescStreak: 'Hit the daily goal {n} days in a row',
      achvDescGoals: 'Complete the daily goal on {n} days',
      achvDescActiveStreak: 'Spin on {n} days in a row',
      achvDescChallenges: 'Complete {n} daily challenges',
      achvDescChallengeTypes: 'Complete all three types of daily challenges',
      achvDescOverheats: 'Trigger overheat cooldown {n} times',
      achvDescEarly: 'Spin between 5 and 8 AM',
      achvDescNoon: 'Spin between 11 AM and 1 PM',
      achvDescEvening: 'Spin between 6 and 9 PM',
      achvDescNight: 'Spin between 10 PM and 4 AM',
      achvDescHours: 'Spin during {n} different hours of the day',
      achvDescThemes: 'Try all {n} blade colour themes',
      achvDescFrictions: 'Try all {n} friction feels',
      achvDescPosters: 'Try all {n} poster templates',
      achvDescBlades: 'Unlock all {n} blade styles',
      achvDescHubs: 'Unlock all {n} bearing glows',
      achvDescTrails: 'Unlock all {n} trail particle styles',
      achvDescOutfits: 'Unlock all {n} outfit items',
      achvDescFullOutfit: 'Equip a non-default blade, glow and trail together',
      achvDescBadges: 'Unlock {n} achievement badges',
      achvDescAll: 'Unlock every other achievement badge',
      bladeLabel: 'Blade style',
      hubLabel: 'Bearing glow',
      trailLabel: 'Trail particles',
      bladeClassic: 'Classic',
      bladePetal: 'Petal',
      bladeFang: 'Fang',
      hubClassic: 'Classic',
      hubHalo: 'Halo',
      hubEmber: 'Ember',
      trailNone: 'Off',
      trailSpark: 'Stardust',
      trailComet: 'Comet',
      unlockNeedTurns: 'Unlock at {n} total turns',
      unlockNeedBest: 'Unlock at {n} RPM best',
      lockedTap: '{name}: {need}',
      summaryTitle: 'This week / month',
      weekTurns: 'Week turns',
      weekFlicks: 'Week flicks',
      weekPeak: 'Week best',
      monthTurns: 'Month turns',
      monthFlicks: 'Month flicks',
      monthPeak: 'Month best',
      peakAtLabel: 'Today peak {r} · {t}',
      todayTrendTitle: 'Today trend',
      todayTrendSum: '{f} flicks · {t} turns',
      trendTurns: 'Turns',
      trendFlicks: 'Flicks',
      trendEmpty: 'Nothing spinning yet — give it a drag',
      soundLabel: 'Sound',
      posterTemplate: 'Poster template',
      posterSimple: 'Simple card',
      posterCat: 'Cat card',
      posterWeek: 'Weekly long',
      posterWeekTitle: 'Spinner Weekly',
      posterWeekRange: '{start} ~ {end}',
      posterWeekTurns: 'Week turns',
      posterWeekFlicks: 'Week flicks',
      posterWeekPeak: 'Week best',
      posterStreakLabel: 'Goal streak (days)',
      posterTrendTitle: '7-day best curve',
      posterAchv: 'Badges {a}/{b}',
      posterChallenge: 'Daily challenge: {status}',
      posterChallengeDone: 'Done',
      posterChallengeTodo: 'Pending',
      bubbleRecordChain: '{n} records in a row · {r} RPM',
      bubbleGoal: 'Daily goal complete · {n}-day streak',
      bubbleGoalSub: '{t} turns today',
      bubbleOverheat: 'Overheating — cooling down',
      bubbleOverheatSub: 'Wait for the spinner to cool, then drag again',
      dockTitle: 'Skill Dock',
      dockOn: 'RPM mirrored',
      dockOff: 'Dock cleared',
      details: 'Spinner details',
      timeline: 'Recent spins',
      timelineEmpty: 'Nothing spun yet — give it a flick',
      timelineSum: '{n} spins · peak {r}',
      detailsSum: '{n} flicks today · peak {r}',
      history: 'Last seven days',
      historyAvg: 'Range peak {n}',
      settings: 'House rules',
      settingsOpen: 'Open spinner settings',
      settingsBack: 'Back to the spinner',
      settingsNote: 'Only while the skill is open',
      theme: 'Blade colours',
      friction: 'Friction',
      bubble: 'Desktop bubble',
      sway: 'Cat sways',
      copy: 'Copy the score card',
      save: 'Save HD PNG',
      copied: 'Score card copied — go show it off',
      saved: 'Saved: {path}',
      copyFail: 'Did not copy. Try again?',
      saveFail: 'Did not save. Try again?',
      resetToday: 'Reset today',
      clearHistory: 'Wipe it all',
      resetOk: 'Today starts over',
      clearOk: 'Wiped. The spinner forgot everything.',
      resetConfirm: 'Tap again to start today over',
      clearConfirm: 'Tap again and it is really gone',
      privacy: '🔒 Spin data only · No network · No keystrokes',
      hintDrag: 'Drag the spinner sideways, let go and it spins',
      hintSpin: 'Keep flicking — can you beat the record?',
      hintOver: 'It is flying. Press and hold the spinner to brake.',
      hintMelt: 'Meltdown zone — the cat head is smoking',
      demoNote: 'Sample data — install the desktop app to see your own cat',
      posterTitle: 'Spinner Score Card',
      posterToday: 'Today peak',
      posterFlicks: 'Flicks',
      posterTurns: 'Turns',
      posterBest: 'All-time best',
      posterLocal: 'KuroCat · stays local · no network',
      bubbles: {
        stop: [
          'Sitting pretty. Flick me.',
          'Balanced on the cat. Your move.',
          'The cat is frozen so I do not fall',
          'Ready when you are'
        ],
        slow: [
          'Barely moving. The cat yawned.',
          'That is it? Push harder.',
          'Just warming up',
          'Now we are talking'
        ],
        steady: [
          'Nice and steady — tail is wagging',
          'The cat approves this rhythm',
          'Good feel. One more.',
          'On pace for a record'
        ],
        fast: [
          'The cat head is humming',
          'Spinning this fast, fur stands up',
          'Faster — the cat might take off',
          'Hold it! The cat stopped blinking'
        ],
        over: [
          'Overdrive. Ears are shaking.',
          'About to fly — grab it',
          'Cat says: this is dizzying',
          'Keep going. The cat is in.'
        ],
        melt: [
          'Meltdown. The cat head is smoking.',
          'That is no longer a spinner, it is a fan',
          'Cat: I do not know this speed',
          'The spinner is screaming. So is the cat.'
        ]
      },
      bubbleTitle: 'Spinner at {r} RPM',
      bubbleSub: '{tier} · the cat head is about to lift off',
      bubbleRecord: 'New record {r} RPM',
      bubbleRecordSub: '{tier} · the cat says that was clean',
      themeNames: { violet: 'Lavender', mint: 'Mint', amber: 'Amber', rose: 'Rose' },
      frictionNames: { soft: 'Slick', normal: 'Standard', grip: 'Grippy' },
      weekdays: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
      quotes: {
        melt: [
          'The spinner crossed into the wrong side of physics.',
          'At this speed the cat head is glowing.',
          'Do not stop — the cat wants to see a world record.'
        ],
        over: [
          'The spinner outran the cat\u2019s common sense.',
          'At this speed the cat no longer recognises you.',
          'Spinner flying, cat floating.'
        ],
        fast: [
          'Good hands — the tail keeps time.',
          'Clean spin. The cat claps once.',
          'Fast enough to entertain a cat all day.'
        ],
        steady: [
          'Unhurried. The cat started yawning.',
          'On rhythm. The spinner is being polite.',
          'Keep this up and the cat falls asleep.'
        ],
        idle: [
          'Spinner resting, cat resting.',
          'Not spinning yet — the cat is waiting.',
          'A still spinner and a bored cat.'
        ]
      }
    }
  };

  var THEMES = {
    violet: ['#a99cf7', '#7c6cf0', '#5b49d6'],
    mint: ['#7fe0c8', '#33c1a3', '#1e9b83'],
    amber: ['#f6c471', '#e79a34', '#c47a1c'],
    rose: ['#f4a3bd', '#e2668a', '#bf476b']
  };

  // 三种摩擦手感：
  // - decay：松手后的转速衰减系数，越大掉得越快
  // - gain：拖动带转系数，越大同样拖动速度带起的转速越高（满转所需的拖动速度 = DRAG_MAX_SPEED / gain）
  // - response：转速追随目标的响应速度（1/s），越大越跟手
  var FRICTION = {
    soft: { decay: 0.18, gain: 1.2, response: 24 },
    normal: { decay: 0.3, gain: 1, response: 20 },
    grip: { decay: 0.52, gain: 0.75, response: 15 }
  };

  var POSTERS = { simple: 1, cat: 1, week: 1 };

  var CHALLENGE_POOL = [
    { id: 'rush-over', type: 'rpm', target: TIER_OVER, seconds: 10 },
    { id: 'rush-melt', type: 'rpm', target: TIER_MELT, seconds: 12 },
    { id: 'turns-120', type: 'turns', target: 120, seconds: 15 },
    { id: 'flicks-4', type: 'flicks', target: 4, seconds: 15 }
  ];

  // 外观解锁：叶片造型 / 轴承光效 / 拖尾粒子，分别挂在累计圈数与最佳转速上
  var OUTFITS = {
    blade: [
      { id: 'classic', nameKey: 'bladeClassic', unlock: { type: 'always' } },
      { id: 'petal', nameKey: 'bladePetal', unlock: { type: 'turns', value: 300 } },
      { id: 'fang', nameKey: 'bladeFang', unlock: { type: 'turns', value: 1500 } }
    ],
    hub: [
      { id: 'classic', nameKey: 'hubClassic', unlock: { type: 'always' } },
      { id: 'halo', nameKey: 'hubHalo', unlock: { type: 'best', value: TIER_FAST } },
      { id: 'ember', nameKey: 'hubEmber', unlock: { type: 'best', value: TIER_MELT } }
    ],
    trail: [
      { id: 'none', nameKey: 'trailNone', unlock: { type: 'always' } },
      { id: 'spark', nameKey: 'trailSpark', unlock: { type: 'turns', value: 600 } },
      { id: 'comet', nameKey: 'trailComet', unlock: { type: 'best', value: MAX_RPM } }
    ]
  };

  // [id, icon, 中文名, English name, metric, target, descKey]
  var ACHIEVEMENT_ROWS = [
    // 转速里程碑（16）
    ['first', '👆', '初试身手', 'First Spin', 'best', 60, 'achvDescBest'],
    ['rpm300', '🌱', '慢转起步', 'Warming Up', 'best', 300, 'achvDescBest'],
    ['rpm600', '🍃', '渐入佳境', 'Finding Rhythm', 'best', 600, 'achvDescBest'],
    ['rpm900', '💨', '高速新星', 'Speed Rookie', 'best', 900, 'achvDescBest'],
    ['rpm1200', '⚡', '风驰电掣', 'Wind Runner', 'best', 1200, 'achvDescBest'],
    ['rpm1500', '🏃', '追风少年', 'Chasing Wind', 'best', 1500, 'achvDescBest'],
    ['rpm1800', '🚀', '超载入场', 'Overdrive Entry', 'best', 1800, 'achvDescBest'],
    ['rpm2200', '♨️', '超载行家', 'Overdrive Pro', 'best', 2200, 'achvDescBest'],
    ['rpm2500', '💥', '超载专家', 'Overdrive Expert', 'best', 2500, 'achvDescBest'],
    ['rpm3000', '🌟', '三千猛将', 'Three-K Champ', 'best', 3000, 'achvDescBest'],
    ['rpm3500', '🗡️', '疾风之刃', 'Gale Blade', 'best', 3500, 'achvDescBest'],
    ['rpm3800', '🌪️', '极限边缘', 'Edge of Limit', 'best', 3800, 'achvDescBest'],
    ['melt', '🔥', '熔毁警告', 'Meltdown Warning', 'best', 4200, 'achvDescBest'],
    ['rpm4600', '☄️', '熔毁冲刺', 'Meltdown Rush', 'best', 4600, 'achvDescBest'],
    ['rpm4900', '🌋', '熔毁之巅', 'Meltdown Peak', 'best', 4900, 'achvDescBest'],
    ['max', '👑', '满速传说', 'Top Speed Legend', 'best', 5200, 'achvDescBest'],
    // 累计圈数（13）
    ['turns100', '🌿', '百圈起步', 'First Hundred', 'turnsTotal', 100, 'achvDescTurns'],
    ['turns300', '🧭', '三百圈', 'Three Hundred', 'turnsTotal', 300, 'achvDescTurns'],
    ['turns600', '🌊', '六百圈', 'Six Hundred', 'turnsTotal', 600, 'achvDescTurns'],
    ['turns1000', '🌀', '千圈老手', 'Thousand-Turn Pro', 'turnsTotal', 1000, 'achvDescTurns'],
    ['turns1500', '🎡', '一千五百圈', 'Fifteen Hundred', 'turnsTotal', 1500, 'achvDescTurns'],
    ['turns2000', '🎠', '两千圈', 'Two Thousand', 'turnsTotal', 2000, 'achvDescTurns'],
    ['turns3000', '🛞', '三千圈', 'Three Thousand', 'turnsTotal', 3000, 'achvDescTurns'],
    ['turns5000', '🎢', '五千圈', 'Five Thousand', 'turnsTotal', 5000, 'achvDescTurns'],
    ['turns8000', '🚂', '八千圈', 'Eight Thousand', 'turnsTotal', 8000, 'achvDescTurns'],
    ['turns12000', '🌌', '一万二千圈', 'Twelve Thousand', 'turnsTotal', 12000, 'achvDescTurns'],
    ['turns20000', '🪐', '两万圈', 'Twenty Thousand', 'turnsTotal', 20000, 'achvDescTurns'],
    ['turns30000', '🌠', '三万圈', 'Thirty Thousand', 'turnsTotal', 30000, 'achvDescTurns'],
    ['turns50000', '🎇', '五万圈', 'Fifty Thousand', 'turnsTotal', 50000, 'achvDescTurns'],
    // 拨动、破纪录与连击（13）
    ['flicks10', '👋', '拨动新秀', 'Flick Rookie', 'flicks', 10, 'achvDescFlicks'],
    ['flicks50', '✋', '熟能生巧', 'Practice Makes Perfect', 'flicks', 50, 'achvDescFlicks'],
    ['flicks100', '🙌', '百次拨动', 'Hundred Flicks', 'flicks', 100, 'achvDescFlicks'],
    ['flicks300', '💪', '三百次拨动', 'Three Hundred Flicks', 'flicks', 300, 'achvDescFlicks'],
    ['flicks1000', '🦾', '千次拨动', 'Thousand Flicks', 'flicks', 1000, 'achvDescFlicks'],
    ['record1', '🎉', '首次破纪录', 'First Record', 'records', 1, 'achvDescRecords'],
    ['record5', '📈', '五次破纪录', 'Five Records', 'records', 5, 'achvDescRecords'],
    ['record15', '🚩', '十五次破纪录', 'Fifteen Records', 'records', 15, 'achvDescRecords'],
    ['record30', '🏵️', '三十次破纪录', 'Thirty Records', 'records', 30, 'achvDescRecords'],
    ['chain2', '✌️', '连破两纪录', 'Double Record', 'chain', 2, 'achvDescChain'],
    ['chain3', '🥉', '连破三纪录', 'Triple Record', 'chain', 3, 'achvDescChain'],
    ['chain5', '🥈', '连破五纪录', 'Five in a Row', 'chain', 5, 'achvDescChain'],
    ['chain8', '🥇', '连破八纪录', 'Eight in a Row', 'chain', 8, 'achvDescChain'],
    // 每日目标与连续打卡（12）
    ['streak3', '📅', '三日不辍', 'Three Days Running', 'streak', 3, 'achvDescStreak'],
    ['streak7', '🏆', '一周连胜', 'Perfect Week', 'streak', 7, 'achvDescStreak'],
    ['streak14', '📆', '两周连胜', 'Two-Week Streak', 'streak', 14, 'achvDescStreak'],
    ['streak30', '🗓️', '满月连胜', 'Full-Month Streak', 'streak', 30, 'achvDescStreak'],
    ['goals1', '✅', '首次达标', 'First Goal', 'goals', 1, 'achvDescGoals'],
    ['goals7', '☑️', '七次达标', 'Seven Goals', 'goals', 7, 'achvDescGoals'],
    ['goals30', '🏁', '三十次达标', 'Thirty Goals', 'goals', 30, 'achvDescGoals'],
    ['goals100', '💯', '百次达标', 'Hundred Goals', 'goals', 100, 'achvDescGoals'],
    ['active3', '🐾', '连续打卡三天', 'Three-Day Check-In', 'activeStreak', 3, 'achvDescActiveStreak'],
    ['active7', '🐱', '连续打卡七天', 'Seven-Day Check-In', 'activeStreak', 7, 'achvDescActiveStreak'],
    ['active14', '🏡', '连续打卡两周', 'Two-Week Check-In', 'activeStreak', 14, 'achvDescActiveStreak'],
    ['active30', '🎖️', '连续打卡三十天', 'Thirty-Day Check-In', 'activeStreak', 30, 'achvDescActiveStreak'],
    // 挑战、过热与时段（12）
    ['challenge1', '🎯', '挑战新星', 'Challenger', 'challengesWon', 1, 'achvDescChallenges'],
    ['challenge5', '🏅', '挑战达人', 'Challenge Master', 'challengesWon', 5, 'achvDescChallenges'],
    ['challenge10', '🎊', '挑战十胜', 'Ten Challenge Wins', 'challengesWon', 10, 'achvDescChallenges'],
    ['challenge25', '💎', '挑战二十五胜', 'Twenty-Five Challenge Wins', 'challengesWon', 25, 'achvDescChallenges'],
    ['challengeTypes', '🧩', '全能挑战者', 'All-Round Challenger', 'challengeTypes', 3, 'achvDescChallengeTypes'],
    ['overheat1', '🌡️', '首次过热', 'First Overheat', 'overheats', 1, 'achvDescOverheats'],
    ['overheat5', '🧯', '冷却专家', 'Cooling Expert', 'overheats', 5, 'achvDescOverheats'],
    ['earlyBird', '🌅', '早起鸟', 'Early Bird', 'earlyBird', 1, 'achvDescEarly'],
    ['noon', '☀️', '午间冲刺', 'Noon Rush', 'noon', 1, 'achvDescNoon'],
    ['evening', '🌇', '黄昏旋转', 'Evening Spinner', 'evening', 1, 'achvDescEvening'],
    ['nightOwl', '🦉', '夜猫子', 'Night Owl', 'nightOwl', 1, 'achvDescNight'],
    ['activeHours', '🕰️', '全天候陀螺', 'Around-the-Clock', 'activeHours', 8, 'achvDescHours'],
    // 外观收集与徽章收集（12）
    ['theme4', '🌈', '四色收集', 'Colour Collector', 'themes', 4, 'achvDescThemes'],
    ['friction3', '🎚️', '三档手感', 'Feel Master', 'frictions', 3, 'achvDescFrictions'],
    ['poster3', '🖼️', '三套模板', 'Template Collector', 'posters', 3, 'achvDescPosters'],
    ['bladeAll', '✂️', '叶片全解', 'Blade Collector', 'bladeAll', 3, 'achvDescBlades'],
    ['hubAll', '💡', '光效全解', 'Glow Collector', 'hubAll', 3, 'achvDescHubs'],
    ['trailAll', '✨', '拖尾全解', 'Trail Collector', 'trailAll', 3, 'achvDescTrails'],
    ['outfits', '🎨', '外观收藏家', 'Outfit Collector', 'outfits', 9, 'achvDescOutfits'],
    ['fullOutfit', '🪄', '全套上阵', 'Full Outfit', 'fullOutfit', 1, 'achvDescFullOutfit'],
    ['badge10', '🔖', '徽章收藏家', 'Badge Collector', 'unlockedTotal', 10, 'achvDescBadges'],
    ['badge30', '🎗️', '徽章大师', 'Badge Master', 'unlockedTotal', 30, 'achvDescBadges'],
    ['badge50', '🎁', '徽章传奇', 'Badge Legend', 'unlockedTotal', 50, 'achvDescBadges'],
    ['allAchv', '💠', '全成就大师', 'Completionist', 'unlockedTotal', 0, 'achvDescAll']
  ];

  var ACHV_METRIC_CAT = {
    best: 'speed',
    turnsTotal: 'turns',
    flicks: 'flicks',
    records: 'flicks',
    chain: 'flicks',
    streak: 'goals',
    goals: 'goals',
    activeStreak: 'goals',
    challengesWon: 'challenge',
    challengeTypes: 'challenge',
    overheats: 'challenge',
    earlyBird: 'challenge',
    noon: 'challenge',
    evening: 'challenge',
    nightOwl: 'challenge',
    activeHours: 'challenge',
    themes: 'collect',
    frictions: 'collect',
    posters: 'collect',
    bladeAll: 'collect',
    hubAll: 'collect',
    trailAll: 'collect',
    outfits: 'collect',
    fullOutfit: 'collect',
    unlockedTotal: 'collect'
  };

  var ACHV_CATS = [
    ['all', 'achvCatAll'],
    ['speed', 'achvCatSpeed'],
    ['turns', 'achvCatTurns'],
    ['flicks', 'achvCatFlicks'],
    ['goals', 'achvCatGoals'],
    ['challenge', 'achvCatChallenge'],
    ['collect', 'achvCatCollect']
  ];

  var ACHIEVEMENTS = ACHIEVEMENT_ROWS.map(function (r) {
    return {
      id: r[0],
      icon: r[1],
      names: [r[2], r[3]],
      metric: r[4],
      target: r[5],
      descKey: r[6],
      cat: ACHV_METRIC_CAT[r[4]] || 'collect'
    };
  });
  for (var achvIdx = 0; achvIdx < ACHIEVEMENTS.length; achvIdx++) {
    if (ACHIEVEMENTS[achvIdx].id === 'allAchv') {
      ACHIEVEMENTS[achvIdx].target = ACHIEVEMENTS.length - 1;
    }
  }

  var state = {
    lang: 'zh',
    host: false,
    ready: false,
    prefs: {
      theme: 'violet',
      friction: 'normal',
      dock: true,
      bubble: true,
      sway: true,
      sound: true,
      blade: 'classic',
      hub: 'classic',
      trail: 'none',
      poster: 'cat'
    },
    rpm: 0,
    angle: 0,
    dragging: false,
    dragSamples: [],
    dragSpeed: 0,
    dragLastMoveAt: 0,
    dragRpmAt: 0,
    lastPointerX: 0,
    lastFrameAt: 0,
    frameId: 0,
    flicksToday: 0,
    turnsTotal: 0,
    best: 0,
    days: {},
    runs: [],
    achievements: {},
    career: { flicks: 0, records: 0, maxChain: 0, overheats: 0, goals: 0, themes: {}, frictions: {}, posters: {} },
    challengesWon: 0,
    challengeDays: {},
    challenge: { status: 'idle', elapsed: 0, remain: 0, startTurns: 0, startFlicks: 0 },
    heat: 0,
    overheated: false,
    recordChain: 0,
    uiDirty: false,
    lastChallengeUiAt: 0,
    lastSoundAt: 0,
    migratedFromLegacy: false,
    reducedMotion: false,
    activeOutfit: { blade: 'classic', hub: 'classic', trail: 'none' },
    audioCtx: null,
    soundNodes: null,
    today: '',
    catUrl: '',
    catTopRatio: 0.22,
    catCenterX: 0.5,
    petMeta: null,
    detailsOpen: false,
    achvOpen: false,
    achvFilter: 'all',
    toastTimer: null,
    lastUiAt: 0,
    lastCountAt: 0,
    lastDockAt: 0,
    lastBubbleAt: 0,
    lastCardBubbleAt: 0,
    lastBubbleLine: '',
    confirming: '',
    confirmAt: 0,
    dockVisible: false,
    bgTimer: 0,
    bgAt: 0,
    bumpTimer: 0
  };

  function $(id) {
    return document.getElementById(id);
  }

  function dict() {
    return I18N[state.lang] || I18N.zh;
  }

  function fmt(tpl, map) {
    var out = tpl;
    for (var k in map) {
      if (Object.prototype.hasOwnProperty.call(map, k)) {
        out = out.split('{' + k + '}').join(String(map[k]));
      }
    }
    return out;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function num(n) {
    var v = Math.max(0, Math.round(Number(n) || 0));
    return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function dateKey(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function shiftKey(key, delta) {
    var p = key.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + delta);
    return dateKey(d);
  }

  function clockHM(d) {
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function pickLine(pool) {
    if (!pool || !pool.length) return '';
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* ---------- 档位 ---------- */

  function tierOf(rpm) {
    if (rpm >= TIER_MELT) return 'melt';
    if (rpm >= TIER_OVER) return 'over';
    if (rpm >= TIER_FAST) return 'fast';
    if (rpm >= TIER_STEADY) return 'steady';
    if (rpm >= 1) return 'slow';
    return 'stop';
  }

  function tierRank(tier) {
    return { stop: 0, slow: 1, steady: 2, fast: 3, over: 4, melt: 5 }[tier] || 0;
  }

  function tierLabel(tier) {
    var d = dict();
    return {
      stop: d.tierStop,
      slow: d.tierSlow,
      steady: d.tierSteady,
      fast: d.tierFast,
      over: d.tierOver,
      melt: d.tierMelt
    }[tier] || d.tierStop;
  }

  function nextTierHint(rpm) {
    var d = dict();
    if (rpm >= MAX_RPM) return d.tierMax;
    if (rpm >= TIER_MELT) return fmt(d.nextTier, { n: Math.ceil(MAX_RPM - rpm), tier: d.tierMax });
    if (rpm >= TIER_OVER) return fmt(d.nextTier, { n: Math.ceil(TIER_MELT - rpm), tier: d.tierMelt });
    if (rpm < TIER_STEADY) return fmt(d.nextTier, { n: Math.ceil(TIER_STEADY - rpm), tier: d.tierSteady });
    if (rpm < TIER_FAST) return fmt(d.nextTier, { n: Math.ceil(TIER_FAST - rpm), tier: d.tierFast });
    return fmt(d.nextTier, { n: Math.ceil(TIER_OVER - rpm), tier: d.tierOver });
  }

  /* ---------- 目标 / 挑战 / 外观解锁（纯函数） ---------- */

  // 连续达标天数：今天已达标就从今天往前数；今天还没达标则保留截至昨天的连续纪录
  function calcStreakFrom(days, today, check) {
    if (!days || typeof days !== 'object' || !today) return 0;
    var key = today;
    if (!check(days[key])) {
      key = shiftKey(today, -1);
      if (!check(days[key])) return 0;
    }
    var count = 0;
    while (count < 366 && check(days[key])) {
      count++;
      key = shiftKey(key, -1);
    }
    return count;
  }

  function calcGoalStreak(days, today, goal) {
    var g = Number(goal) || DAILY_GOAL_TURNS;
    return calcStreakFrom(days, today, function (d) {
      return !!d && (Number(d.turns) || 0) >= g;
    });
  }

  function calcActiveStreak(days, today) {
    return calcStreakFrom(days, today, function (d) {
      return !!d && ((Number(d.turns) || 0) > 0 || (Number(d.flicks) || 0) > 0);
    });
  }

  // 每日挑战按日期确定性抽取，刷新页面后当天挑战保持不变
  function challengeForDay(dateKeyStr) {
    var s = String(dateKeyStr || '');
    var hash = 0;
    for (var i = 0; i < s.length; i++) {
      hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
    }
    var def = CHALLENGE_POOL[hash % CHALLENGE_POOL.length];
    return { id: def.id, type: def.type, target: def.target, seconds: def.seconds };
  }

  function outfitUnlocked(opt, turnsTotal, best) {
    var u = (opt && opt.unlock) || { type: 'always' };
    if (u.type === 'turns') return (Number(turnsTotal) || 0) >= u.value;
    if (u.type === 'best') return (Number(best) || 0) >= u.value;
    return true;
  }

  function unlockedOutfitIds(turnsTotal, best) {
    var slots = ['blade', 'hub', 'trail'];
    var out = {};
    for (var s = 0; s < slots.length; s++) {
      var slot = slots[s];
      var list = OUTFITS[slot] || [];
      var ids = [];
      for (var i = 0; i < list.length; i++) {
        if (outfitUnlocked(list[i], turnsTotal, best)) ids.push(list[i].id);
      }
      out[slot] = ids;
    }
    return out;
  }

  function summarizeDays(days, today, range) {
    var out = { turns: 0, flicks: 0, peak: 0 };
    var n = Math.max(1, Number(range) || 1);
    for (var i = 0; i < n; i++) {
      var key = shiftKey(today, -i);
      var d = days && days[key];
      if (!d) continue;
      out.turns += Number(d.turns) || 0;
      out.flicks += Number(d.flicks) || 0;
      var p = Number(d.peak) || 0;
      if (p > out.peak) out.peak = p;
    }
    return out;
  }

  /* ---------- 存储与迁移 ---------- */

  function emptyHours() {
    var arr = [];
    for (var i = 0; i < 24; i++) arr.push([0, 0]);
    return arr;
  }

  function normalizeHours(raw) {
    var hours = emptyHours();
    if (!Array.isArray(raw)) return hours;
    for (var i = 0; i < 24 && i < raw.length; i++) {
      var pair = raw[i];
      if (Array.isArray(pair)) {
        hours[i] = [clamp(Number(pair[0]) || 0, 0, 5000000), clamp(Number(pair[1]) || 0, 0, 100000)];
      } else if (pair && typeof pair === 'object') {
        hours[i] = [clamp(Number(pair.turns) || 0, 0, 5000000), clamp(Number(pair.flicks) || 0, 0, 100000)];
      }
    }
    return hours;
  }

  function createEmptyDay() {
    return { turns: 0, flicks: 0, peak: 0, peakAt: '', goalHit: false, hours: emptyHours() };
  }

  function sanitizeDay(raw) {
    var d = raw && typeof raw === 'object' ? raw : {};
    var turns = clamp(Number(d.turns) || 0, 0, 5000000);
    return {
      turns: turns,
      flicks: clamp(Number(d.flicks) || 0, 0, 100000),
      peak: clamp(Number(d.peak) || 0, 0, 100000),
      peakAt: typeof d.peakAt === 'string' ? d.peakAt.slice(0, 5) : '',
      goalHit: typeof d.goalHit === 'boolean' ? d.goalHit : turns >= DAILY_GOAL_TURNS,
      hours: normalizeHours(d.hours)
    };
  }

  function pruneDaysMap(days) {
    var keys = Object.keys(days).sort();
    while (keys.length > MAX_HISTORY_DAYS) delete days[keys.shift()];
    return days;
  }

  function outfitOption(slot, id) {
    var list = OUTFITS[slot] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function normalizePrefs(p) {
    var raw = p && typeof p === 'object' ? p : {};
    return {
      theme: THEMES[raw.theme] ? raw.theme : 'violet',
      friction: FRICTION[raw.friction] ? raw.friction : 'normal',
      dock: raw.dock !== false,
      bubble: raw.bubble !== false,
      sway: raw.sway !== false,
      sound: raw.sound !== false,
      blade: outfitOption('blade', raw.blade) ? raw.blade : 'classic',
      hub: outfitOption('hub', raw.hub) ? raw.hub : 'classic',
      trail: outfitOption('trail', raw.trail) ? raw.trail : 'none',
      poster: POSTERS[raw.poster] ? raw.poster : 'cat'
    };
  }

  function normalizeAchievements(raw) {
    var valid = {};
    var out = {};
    var i;
    for (i = 0; i < ACHIEVEMENTS.length; i++) valid[ACHIEVEMENTS[i].id] = 1;
    if (raw && typeof raw === 'object') {
      for (var k in raw) {
        if (Object.prototype.hasOwnProperty.call(raw, k) && valid[k] && raw[k]) {
          out[k] = typeof raw[k] === 'number' ? raw[k] : 1;
        }
      }
    }
    return out;
  }

  function normalizeChallengeDays(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object') return out;
    var keys = Object.keys(raw).sort();
    if (keys.length > MAX_HISTORY_DAYS) keys = keys.slice(-MAX_HISTORY_DAYS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      var v = raw[k];
      if (!v || typeof v !== 'object') continue;
      var item = {
        won: !!v.won,
        tries: clamp(Math.round(Number(v.tries) || 0), 0, 100000)
      };
      if (typeof v.time === 'number' && isFinite(v.time)) item.time = clamp(v.time, 0, 3600);
      out[k] = item;
    }
    return out;
  }

  function cleanCareerSet(src, allowed) {
    var out = {};
    if (src && typeof src === 'object') {
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k) && src[k] && allowed[k]) out[k] = 1;
      }
    }
    return out;
  }

  function emptyCareer(prefs) {
    var p = prefs || {};
    var c = { flicks: 0, records: 0, maxChain: 0, overheats: 0, goals: 0, themes: {}, frictions: {}, posters: {} };
    if (p.theme) c.themes[p.theme] = 1;
    if (p.friction) c.frictions[p.friction] = 1;
    if (p.poster) c.posters[p.poster] = 1;
    return c;
  }

  // 老版本没有 career：从现有天数回填累计拨动与达标天数，并记入当前偏好
  function normalizeCareer(raw, days, prefs) {
    var p = prefs || normalizePrefs(null);
    if (!raw || typeof raw !== 'object') {
      var c = emptyCareer(p);
      if (days && typeof days === 'object') {
        var keys = Object.keys(days);
        for (var i = 0; i < keys.length; i++) {
          var d = days[keys[i]];
          if (!d) continue;
          c.flicks += Number(d.flicks) || 0;
          if (d.goalHit) c.goals++;
        }
        c.flicks = clamp(Math.round(c.flicks), 0, 100000000);
      }
      return c;
    }
    var themes = cleanCareerSet(raw.themes, THEMES);
    var frictions = cleanCareerSet(raw.frictions, FRICTION);
    var posters = cleanCareerSet(raw.posters, POSTERS);
    if (p.theme) themes[p.theme] = 1;
    if (p.friction) frictions[p.friction] = 1;
    if (p.poster) posters[p.poster] = 1;
    return {
      flicks: clamp(Math.round(Number(raw.flicks) || 0), 0, 100000000),
      records: clamp(Math.round(Number(raw.records) || 0), 0, 10000000),
      maxChain: clamp(Math.round(Number(raw.maxChain) || 0), 0, 100000),
      overheats: clamp(Math.round(Number(raw.overheats) || 0), 0, 10000000),
      goals: clamp(Math.round(Number(raw.goals) || 0), 0, 1000000),
      themes: themes,
      frictions: frictions,
      posters: posters
    };
  }

  // 老版本把数据直接存在 spinner.v1 里，没有 version 字段。
  // 迁移时补齐新字段，老用户的纪录、天数与外观偏好都会保留。
  function migrateStore(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var out = {
      version: STORE_VERSION,
      prefs: normalizePrefs(raw.prefs),
      days: {},
      best: 0,
      turnsTotal: 0,
      runs: [],
      achievements: normalizeAchievements(raw.achievements),
      career: null,
      challengesWon: 0,
      challengeDays: normalizeChallengeDays(raw.challengeDays)
    };
    if (raw.days && typeof raw.days === 'object') {
      var keys = Object.keys(raw.days);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
        if (!raw.days[k] || typeof raw.days[k] !== 'object') continue;
        out.days[k] = sanitizeDay(raw.days[k]);
      }
      pruneDaysMap(out.days);
    }
    if (typeof raw.best === 'number' && isFinite(raw.best)) out.best = clamp(raw.best, 0, 100000);
    if (typeof raw.turnsTotal === 'number' && isFinite(raw.turnsTotal)) {
      out.turnsTotal = clamp(raw.turnsTotal, 0, 50000000);
    }
    if (Array.isArray(raw.runs)) {
      for (var j = 0; j < raw.runs.length; j++) {
        var r = raw.runs[j];
        if (!r || typeof r !== 'object') continue;
        out.runs.push({ t: String(r.t || '--:--').slice(0, 5), rpm: clamp(Number(r.rpm) || 0, 0, 100000) });
      }
      out.runs = out.runs.slice(-MAX_RUNS);
    }
    if (typeof raw.challengesWon === 'number' && isFinite(raw.challengesWon)) {
      out.challengesWon = clamp(Math.round(raw.challengesWon), 0, 1000000);
    }
    out.career = normalizeCareer(raw.career, out.days, out.prefs);
    return out;
  }

  function ensureDay() {
    var key = state.today;
    if (!state.days[key] || typeof state.days[key] !== 'object') {
      state.days[key] = createEmptyDay();
    }
    var d = state.days[key];
    d.turns = Math.max(0, Number(d.turns) || 0);
    d.flicks = Math.max(0, Math.round(Number(d.flicks) || 0));
    d.peak = Math.max(0, Math.round(Number(d.peak) || 0));
    if (typeof d.peakAt !== 'string') d.peakAt = '';
    if (typeof d.goalHit !== 'boolean') d.goalHit = d.turns >= DAILY_GOAL_TURNS;
    if (!Array.isArray(d.hours) || d.hours.length !== 24) d.hours = normalizeHours(d.hours);
    return d;
  }

  function pruneDays() {
    pruneDaysMap(state.days);
  }

  function loadStore() {
    if (!window.KuroSkill || !window.KuroSkill.storage) return Promise.resolve(null);
    var storage = window.KuroSkill.storage;
    function readKey(key) {
      return storage.get(key).catch(function () {
        return null;
      });
    }
    function readLegacy(i) {
      if (i >= LEGACY_STORE_KEYS.length) return Promise.resolve(null);
      return readKey(LEGACY_STORE_KEYS[i]).then(function (legacy) {
        if (!legacy) return readLegacy(i + 1);
        state.migratedFromLegacy = true;
        return migrateStore(legacy);
      });
    }
    return readKey(STORE_KEY).then(function (raw) {
      return raw || readLegacy(0);
    });
  }

  function saveStore() {
    pruneDays();
    if (!window.KuroSkill || !window.KuroSkill.storage) return Promise.resolve();
    var payload = {
      version: STORE_VERSION,
      prefs: state.prefs,
      days: state.days,
      best: state.best,
      turnsTotal: state.turnsTotal,
      runs: state.runs.slice(-MAX_RUNS),
      achievements: state.achievements,
      career: state.career,
      challengesWon: state.challengesWon,
      challengeDays: state.challengeDays
    };
    return window.KuroSkill.storage.set(STORE_KEY, payload).catch(function () {});
  }

  function applyStore(raw) {
    var store = migrateStore(raw);
    if (!store) return false;
    state.prefs = store.prefs;
    state.days = store.days;
    state.best = store.best;
    state.turnsTotal = store.turnsTotal;
    state.runs = store.runs;
    state.achievements = store.achievements;
    state.career = store.career;
    state.challengesWon = store.challengesWon;
    state.challengeDays = store.challengeDays;
    return true;
  }

  /* ---------- 渲染 ---------- */

  function applyTheme() {
    var theme = THEMES[state.prefs.theme] || THEMES.violet;
    var root = document.documentElement;
    root.style.setProperty('--blade-a', theme[0]);
    root.style.setProperty('--blade-b', theme[1]);
    root.style.setProperty('--blade-c', theme[2]);
  }

  function renderHeader() {
    var d = dict();
    $('brand-name').textContent = d.appName;
    $('today-date').textContent = state.today;
    $('lbl-dock-title').textContent = d.dockTitle;
    $('lbl-details').textContent = d.details;
    $('lbl-details-title').textContent = d.details;
    $('lbl-timeline').textContent = d.timeline;
    $('lbl-history').textContent = d.history;
    $('lbl-summary').textContent = d.summaryTitle;
    $('lbl-today-trend').textContent = d.todayTrendTitle;
    $('lbl-achievements').textContent = d.achievementsTitle;
    $('lbl-achv-more').textContent = d.achvMore;
    $('lbl-achv-page-title').textContent = d.achievementsTitle;
    $('lbl-settings').textContent = d.settings;
    $('remind-hint').textContent = d.settingsNote;
    $('lbl-blade').textContent = d.bladeLabel;
    $('lbl-hub').textContent = d.hubLabel;
    $('lbl-trail').textContent = d.trailLabel;
    $('lbl-theme').textContent = d.theme;
    $('lbl-friction').textContent = d.friction;
    $('lbl-poster').textContent = d.posterTemplate;
    $('lbl-sound').textContent = d.soundLabel;
    $('lbl-bubble').textContent = d.bubble;
    $('lbl-sway').textContent = d.sway;
    $('lbl-copy').textContent = d.copy;
    $('lbl-save').textContent = d.save;
    $('lbl-reset-today').textContent = d.resetToday;
    $('lbl-clear-history').textContent = d.clearHistory;
    $('privacy-pill').textContent = d.privacy;
    $('btn-settings').setAttribute('aria-label', d.settings);
  }

  function renderStats() {
    var day = ensureDay();
    $('stat-turns').textContent = num(day.turns);
    $('stat-total').textContent = num(state.turnsTotal);
    $('stat-flicks').textContent = num(day.flicks);
    renderMission();
  }

  function renderGoal() {
    var d = dict();
    var day = ensureDay();
    var streak = calcGoalStreak(state.days, state.today, DAILY_GOAL_TURNS);
    var pct = clamp(day.turns / DAILY_GOAL_TURNS, 0, 1);
    $('goal-title').textContent = d.goalTitle;
    $('goal-meta').textContent = fmt(d.goalMeta, {
      n: num(Math.floor(day.turns)),
      goal: num(DAILY_GOAL_TURNS),
      streak: streak
    });
    $('goal-fill').style.width = Math.round(pct * 100) + '%';
    var card = $('goal-title').parentNode && $('goal-title').parentNode.parentNode;
    if (card && card.classList) card.classList.toggle('done', !!day.goalHit);
  }

  function challengeGoalText(def) {
    var d = dict();
    if (def.type === 'rpm') {
      return fmt(d.challengeRpmGoal, { s: def.seconds, tier: tierLabel(tierOf(def.target)) });
    }
    if (def.type === 'turns') return fmt(d.challengeTurnsGoal, { s: def.seconds, n: def.target });
    return fmt(d.challengeFlicksGoal, { s: def.seconds, n: def.target });
  }

  function renderChallenge() {
    var d = dict();
    var def = challengeForDay(state.today);
    var done = state.challengeDays[state.today];
    var st = done && done.won ? 'success' : state.challenge.status;
    var goal = challengeGoalText(def);
    var kicker = $('challenge-kicker');
    var text = $('challenge-text');
    var btn = $('btn-challenge');
    kicker.textContent = st === 'active'
      ? d.challengeTitle + ' · ' + fmt(d.challengeActive, { s: Math.max(0, state.challenge.remain).toFixed(1) })
      : d.challengeTitle;
    text.textContent = st === 'active'
      ? goal
      : st === 'success' ? d.challengeSuccess : st === 'failed' ? d.challengeFailed : d.challengeStart + ' · ' + goal;
    btn.className = 'challenge-btn' + (st === 'active' || st === 'success' || st === 'failed' ? ' ' + st : '');
    btn.disabled = st === 'success';
    btn.title = goal;
  }

  function renderMission() {
    renderGoal();
    renderChallenge();
  }

  function renderSpeed() {
    var d = dict();
    var tier = tierOf(state.rpm);
    var rpmText = Math.round(state.rpm);
    $('rpm-value').textContent = num(rpmText);
    $('rpm-value').style.color = tier === 'melt' ? 'var(--melt)' : tier === 'over' ? 'var(--rose)' : tier === 'fast' ? 'var(--mint)' : 'var(--accent-deep)';

    var chip = $('tier-chip');
    chip.textContent = tierLabel(tier);
    chip.className = 'tier-chip' + (tier === 'steady' ? ' steady' : tier === 'fast' ? ' fast' : tier === 'over' ? ' over' : tier === 'melt' ? ' melt' : '');

    $('speed-fill').style.width = Math.round(clamp(state.rpm / BAR_RPM, 0, 1) * 100) + '%';
    if (state.overheated) {
      $('tier-next').textContent = fmt(d.overheatCooling, { s: Math.max(0, state.heat / HEAT_COOL_RATE).toFixed(1) });
    } else {
      $('tier-next').textContent = nextTierHint(state.rpm);
    }
    $('best-rpm').textContent = fmt(d.best, { n: num(state.best) });

    var heatWrap = $('heat-meter');
    if (heatWrap) {
      heatWrap.hidden = !(state.heat > 0.01 || state.overheated);
      heatWrap.classList.toggle('over', !!state.overheated);
      $('heat-fill').style.width = Math.round(clamp(state.heat, 0, 1) * 100) + '%';
    }

    var visual = $('cat-visual');
    var spinner = $('spinner');
    spinner.classList.toggle('fast', tier === 'fast');
    spinner.classList.toggle('over', tier === 'over');
    spinner.classList.toggle('melt', tier === 'melt');
    spinner.classList.toggle('hot', tier === 'fast' || tier === 'over' || tier === 'melt');
    spinner.classList.toggle('overheated', !!state.overheated);

    // 转速越高叶片越糊：可见转角被软饱和压住之后，靠模糊来区分「快」和「更快」。
    // 上限只给到 1.5px —— blur 会把绘制范围往外扩，糊过头会越过耳尖压住耳朵。
    var blur = state.reducedMotion ? 0 : clamp((state.rpm - BLUR_FROM_RPM) / (MAX_RPM - BLUR_FROM_RPM), 0, 1);
    spinner.style.setProperty('--blade-blur', (blur * 1.5).toFixed(2) + 'px');

    var mount = $('spinner-mount');
    if (mount) {
      var trailAlpha = state.reducedMotion ? 0 : clamp((state.rpm - TIER_STEADY) / (MAX_RPM - TIER_STEADY), 0, 1);
      mount.style.setProperty('--trail-alpha', trailAlpha.toFixed(2));
      mount.style.setProperty('--trail-dur', (1.5 - trailAlpha * 0.9).toFixed(2) + 's');
      var vibe = !state.reducedMotion && (tier === 'fast' || tier === 'over' || tier === 'melt');
      mount.classList.toggle('vibe', !!vibe);
      mount.classList.toggle('vibe-hard', !state.reducedMotion && (tier === 'over' || tier === 'melt'));
    }

    var swayOn = state.prefs.sway && !state.reducedMotion && (tier === 'steady' || tier === 'fast' || tier === 'over' || tier === 'melt');
    visual.classList.toggle('sway', !!swayOn);
    visual.classList.toggle('fast', tier === 'fast' || tier === 'over' || tier === 'melt');
    visual.classList.toggle('melt', tier === 'melt');

    var bubble = $('cat-bubble');
    bubble.classList.toggle('hot', tier === 'over');
    bubble.classList.toggle('melt', tier === 'melt');
  }

  function renderBubble(force, line) {
    var el = $('cat-bubble');
    if (!force && state.lastCardBubbleAt && Date.now() - state.lastCardBubbleAt < 2600) return;
    var next = line || pickLine(dict().bubbles[tierOf(state.rpm)] || dict().bubbles.stop);
    if (!next) return;
    if (next === state.lastBubbleLine) {
      next = pickLine(dict().bubbles[tierOf(state.rpm)] || dict().bubbles.stop) || next;
    }
    state.lastCardBubbleAt = Date.now();
    state.lastBubbleLine = next;
    el.textContent = next;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  function renderHint(tier) {
    var d = dict();
    var el = $('flick-hint');
    if (state.overheated) {
      el.textContent = d.hintOverheat;
      return;
    }
    el.textContent = tier === 'melt' ? d.hintMelt : tier === 'over' ? d.hintOver : state.flicksToday > 0 ? d.hintSpin : d.hintDrag;
  }

  // 最近几次转速画成折线：横轴是先后顺序，纵轴是 RPM，
  // 一眼能看出这一阵子是越甩越高还是越甩越没劲
  function renderTimeline() {
    var d = dict();
    var wrap = $('timeline-list');
    wrap.innerHTML = '';
    if (!state.runs.length) {
      var empty = document.createElement('span');
      empty.className = 'tl-empty';
      empty.textContent = d.timelineEmpty;
      wrap.appendChild(empty);
      $('timeline-sum').textContent = '--';
      return;
    }

    var list = state.runs.slice(-MAX_RUNS);
    var peak = 0;
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].rpm > peak) peak = list[i].rpm;
    }

    var W = 300;
    var H = 88;
    var padL = 10;
    var padR = 16;
    var padT = 12;
    var padB = 16;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    // 纵轴顶取「峰值向上取整到整百」再留一成余量，别让折线贴天花板
    var topRpm = Math.max(TIER_STEADY, Math.ceil(peak / 100) * 100);
    topRpm = Math.ceil((topRpm * 1.15) / 100) * 100;

    function px(idx) {
      if (list.length === 1) return padL + plotW / 2;
      return padL + (plotW * idx) / (list.length - 1);
    }
    function py(v) {
      return padT + plotH - plotH * clamp(v / topRpm, 0, 1);
    }

    var pts = [];
    for (i = 0; i < list.length; i++) {
      pts.push([px(i), py(list[i].rpm)]);
    }

    var line = '';
    for (i = 0; i < pts.length; i++) {
      line += (i ? 'L' : 'M') + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1) + ' ';
    }
    var baseY = (padT + plotH).toFixed(1);
    var area = line + 'L' + pts[pts.length - 1][0].toFixed(1) + ' ' + baseY +
      ' L' + pts[0][0].toFixed(1) + ' ' + baseY + ' Z';

    var svg = '<svg class="tl-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">';
    svg += '<defs><linearGradient id="tlFill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#7c6cf0" stop-opacity="0.22"/>' +
      '<stop offset="100%" stop-color="#7c6cf0" stop-opacity="0"/>' +
      '</linearGradient></defs>';

    // 横向网格线（半量程与满量程）
    var ticks = [0.5, 1];
    for (i = 0; i < ticks.length; i++) {
      var gy = (padT + plotH - plotH * ticks[i]).toFixed(1);
      svg += '<line class="tl-grid" x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '"/>';
    }

    svg += '<path class="tl-area" d="' + area + '"/>';
    svg += '<path class="tl-line" d="' + line.trim() + '"/>';

    for (i = 0; i < pts.length; i++) {
      var isPeak = list[i].rpm === peak;
      svg += '<circle class="tl-pt' + (isPeak ? ' peak' : '') + '" cx="' + pts[i][0].toFixed(1) +
        '" cy="' + pts[i][1].toFixed(1) + '" r="' + (isPeak ? 3.4 : 2.5) + '"/>';
    }
    svg += '</svg>';

    // 时间标签按数据点的实际 x 定位，否则会和折线错位
    var labels = '<div class="tl-labels">';
    for (i = 0; i < list.length; i++) {
      var pct = (pts[i][0] / W) * 100;
      labels += '<span class="tl-time" style="left:' + pct.toFixed(2) + '%">' + list[i].t + '</span>';
    }
    labels += '</div>';

    wrap.innerHTML = svg + labels;
    wrap.title = list
      .map(function (r) {
        return r.t + ' · ' + num(r.rpm) + ' RPM';
      })
      .join('\n');
    $('timeline-sum').textContent = fmt(d.timelineSum, { n: list.length, r: num(peak) + ' RPM' });
  }

  function renderHistory() {
    var d = dict();
    var wrap = $('history-bars');
    var keys = [];
    var i;
    for (i = 6; i >= 0; i--) keys.push(shiftKey(state.today, -i));
    var peaks = [];
    // 基线仍是 1800：七天都没到超载时柱子按老比例画，别因为上限抬高就集体变矮
    var maxPeak = TIER_OVER;
    for (i = 0; i < keys.length; i++) {
      var v = state.days[keys[i]] ? Number(state.days[keys[i]].peak) || 0 : 0;
      peaks.push(v);
      if (v > maxPeak) maxPeak = v;
    }
    wrap.innerHTML = '';
    for (i = 0; i < keys.length; i++) {
      var key = keys[i];
      var peak = peaks[i];
      var col = document.createElement('div');
      col.className = 'hb-col';
      var barWrap = document.createElement('div');
      barWrap.className = 'hb-bar-wrap';
      var bar = document.createElement('div');
      var barTier = peak >= TIER_MELT ? ' melt' : peak >= TIER_OVER ? ' over' : peak >= TIER_FAST ? ' fast' : '';
      bar.className = 'hb-bar' + barTier + (key === state.today ? ' today' : '');
      bar.style.height = Math.max(4, clamp(peak / maxPeak, 0, 1) * 100) + '%';
      bar.title = key + ' · ' + num(peak) + ' RPM';
      barWrap.appendChild(bar);
      var p = key.split('-');
      var dow = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getDay();
      var label = document.createElement('span');
      label.className = 'hb-label' + (key === state.today ? ' today' : '');
      label.textContent = d.weekdays[dow];
      col.appendChild(barWrap);
      col.appendChild(label);
      wrap.appendChild(col);
    }
    var top = 0;
    for (i = 0; i < peaks.length; i++) if (peaks[i] > top) top = peaks[i];
    $('history-avg').textContent = fmt(d.historyAvg, { n: num(top) + ' RPM' });
  }

  function renderSummary() {
    var d = dict();
    var wrap = $('summary-grid');
    var day = ensureDay();
    var week = summarizeDays(state.days, state.today, 7);
    var month = summarizeDays(state.days, state.today, 30);
    var cells = [
      [d.weekTurns, num(Math.floor(week.turns))],
      [d.weekFlicks, num(week.flicks)],
      [d.weekPeak, num(week.peak)],
      [d.monthTurns, num(Math.floor(month.turns))],
      [d.monthFlicks, num(month.flicks)],
      [d.monthPeak, num(month.peak)]
    ];
    var html = '';
    for (var i = 0; i < cells.length; i++) {
      html += '<div class="sum-cell"><span class="sum-val">' + cells[i][1] +
        '</span><span class="sum-lab">' + cells[i][0] + '</span></div>';
    }
    wrap.innerHTML = html;
    $('summary-tag').textContent = fmt(d.peakAtLabel, { r: num(day.peak), t: day.peakAt || '--:--' });
  }

  function renderTodayTrend() {
    var d = dict();
    var day = ensureDay();
    var wrap = $('today-trend');
    var turnsSum = Math.floor(day.turns);
    $('today-trend-sum').textContent = fmt(d.todayTrendSum, { f: num(day.flicks), t: num(turnsSum) });
    var hours = day.hours;
    var maxTurns = 0;
    var maxFlicks = 0;
    var hasData = false;
    var i;
    for (i = 0; i < 24; i++) {
      var p0 = hours[i] || [0, 0];
      if (p0[0] > maxTurns) maxTurns = p0[0];
      if (p0[1] > maxFlicks) maxFlicks = p0[1];
      if (p0[0] > 0 || p0[1] > 0) hasData = true;
    }
    if (!hasData && !day.flicks && !turnsSum) {
      wrap.innerHTML = '<div class="trend-empty">' + d.trendEmpty + '</div>';
      return;
    }
    if (!hasData) {
      // 旧版本数据迁移后没有小时桶：把今天的量兜底画在当前小时
      var curH = new Date().getHours();
      hours[curH] = [day.turns, day.flicks];
      maxTurns = Math.max(maxTurns, day.turns);
      maxFlicks = Math.max(maxFlicks, day.flicks);
    }
    var W = 300;
    var H = 86;
    var padL = 10;
    var padR = 10;
    var padT = 10;
    var padB = 16;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var step = plotW / 24;
    var svg = '<svg class="trend-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">';
    svg += '<line class="tr-axis" x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '"/>';
    for (i = 0; i < 24; i++) {
      var pair = hours[i] || [0, 0];
      if (pair[0] > 0) {
        var bh = maxTurns > 0 ? Math.max(2, (pair[0] / maxTurns) * plotH) : 0;
        var bx = padL + i * step + step * 0.18;
        var bw = Math.max(2, step * 0.64);
        svg += '<rect class="tr-turn" x="' + bx.toFixed(1) + '" y="' + (padT + plotH - bh).toFixed(1) +
          '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2"/>';
      }
    }
    var pts = [];
    for (i = 0; i < 24; i++) {
      var pr = hours[i] || [0, 0];
      if (pr[1] > 0) {
        var fx = padL + i * step + step / 2;
        var fy = padT + plotH - (maxFlicks > 0 ? (pr[1] / maxFlicks) * plotH * 0.85 : 0) - 1;
        pts.push([fx, fy]);
      }
    }
    if (pts.length) {
      var dline = '';
      for (i = 0; i < pts.length; i++) {
        dline += (i ? 'L' : 'M') + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1) + ' ';
      }
      if (pts.length > 1) svg += '<path class="tr-flick-line" d="' + dline.trim() + '"/>';
      for (i = 0; i < pts.length; i++) {
        svg += '<circle class="tr-flick-dot" cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="2.4"/>';
      }
    }
    var ticks = [0, 6, 12, 18, 23];
    for (i = 0; i < ticks.length; i++) {
      var hh = ticks[i];
      svg += '<text class="tr-tick" x="' + (padL + hh * step + step / 2).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">' + hh + '</text>';
    }
    svg += '</svg>';
    svg += '<div class="trend-legend"><span class="tr-leg-turns">' + d.trendTurns + '</span><span class="tr-leg-flicks">' + d.trendFlicks + '</span></div>';
    wrap.innerHTML = svg;
  }

  function achvName(a) {
    return a.names[state.lang === 'en' ? 1 : 0] || a.names[0];
  }

  function achvDesc(a) {
    return fmt(dict()[a.descKey], { n: num(a.target) });
  }

  function renderAchievements() {
    var d = dict();
    var wrap = $('achv-grid');
    var preview = ACHIEVEMENTS.slice(0, 4);
    var html = '';
    for (var i = 0; i < preview.length; i++) html += achvCardHtml(preview[i]);
    wrap.innerHTML = html;
    $('achievements-sum').textContent = fmt(d.achievementsSum, { a: achvUnlockedCount(), b: ACHIEVEMENTS.length });
  }

  function achvUnlockedCount() {
    var n = 0;
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      if (state.achievements && state.achievements[ACHIEVEMENTS[i].id]) n++;
    }
    return n;
  }

  function achvCardHtml(a) {
    var d = dict();
    var got = !!state.achievements[a.id];
    var desc = achvDesc(a);
    return '<div class="achv' + (got ? ' got' : '') + '" title="' + desc + '">' +
      '<span class="achv-icon">' + a.icon + '</span>' +
      '<span class="achv-body"><span class="achv-name">' + achvName(a) + '</span>' +
      '<span class="achv-desc">' + (got ? desc : d.achvLocked) + '</span></span></div>';
  }

  function renderAchvPage() {
    var d = dict();
    var tabs = $('achv-page-tabs');
    var grid = $('achv-page-grid');
    if (!tabs || !grid) return;
    $('achv-page-sum').textContent = fmt(d.achievementsSum, { a: achvUnlockedCount(), b: ACHIEVEMENTS.length });
    var filter = state.achvFilter || 'all';
    var tabHtml = '';
    var i;
    for (i = 0; i < ACHV_CATS.length; i++) {
      var key = ACHV_CATS[i][0];
      var count = key === 'all' ? ACHIEVEMENTS.length : ACHIEVEMENTS.filter(function (a) { return a.cat === key; }).length;
      tabHtml += '<button type="button" class="chip' + (filter === key ? ' active' : '') +
        '" data-cat="' + key + '">' + d[ACHV_CATS[i][1]] + ' ' + count + '</button>';
    }
    tabs.innerHTML = tabHtml;
    var html = '';
    for (i = 0; i < ACHIEVEMENTS.length; i++) {
      if (filter !== 'all' && ACHIEVEMENTS[i].cat !== filter) continue;
      html += achvCardHtml(ACHIEVEMENTS[i]);
    }
    grid.innerHTML = html;
    grid.scrollTop = 0;
  }

  function countUsedKinds(used, current, allowed) {
    var n = 0;
    for (var k in allowed) {
      if (Object.prototype.hasOwnProperty.call(allowed, k) && (current === k || (used && used[k]))) n++;
    }
    return n;
  }

  function currentSummary() {
    var career = state.career || emptyCareer(state.prefs);
    var unlockedOutfits = unlockedOutfitIds(state.turnsTotal, state.best);
    var active = state.activeOutfit || {};
    var days = state.days || {};
    var hourMask = 0;
    for (var dk in days) {
      if (!Object.prototype.hasOwnProperty.call(days, dk)) continue;
      var dd = days[dk];
      if (!dd) continue;
      if (Array.isArray(dd.hours)) {
        for (var h = 0; h < 24 && h < dd.hours.length; h++) {
          var pair = dd.hours[h];
          if (pair && ((Number(pair[0]) || 0) > 0 || (Number(pair[1]) || 0) > 0)) hourMask |= 1 << h;
        }
      }
    }
    function anyHour(from, to) {
      for (var x = from; x <= to; x++) if (hourMask & (1 << x)) return 1;
      return 0;
    }
    var activeHours = 0;
    for (var hh = 0; hh < 24; hh++) if (hourMask & (1 << hh)) activeHours++;
    var typesWon = {};
    var challengeDays = state.challengeDays || {};
    for (var ck in challengeDays) {
      if (Object.prototype.hasOwnProperty.call(challengeDays, ck) && challengeDays[ck] && challengeDays[ck].won) {
        typesWon[challengeForDay(ck).type] = 1;
      }
    }
    var unlockedTotal = 0;
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      if (state.achievements && state.achievements[ACHIEVEMENTS[i].id]) unlockedTotal++;
    }
    return {
      best: state.best,
      turnsTotal: state.turnsTotal,
      flicks: Number(career.flicks) || 0,
      records: Number(career.records) || 0,
      chain: Number(career.maxChain) || 0,
      streak: calcGoalStreak(days, state.today, DAILY_GOAL_TURNS),
      activeStreak: calcActiveStreak(days, state.today),
      goals: Number(career.goals) || 0,
      challengesWon: state.challengesWon,
      challengeTypes: Object.keys(typesWon).length,
      overheats: Number(career.overheats) || 0,
      themes: countUsedKinds(career.themes, state.prefs.theme, THEMES),
      frictions: countUsedKinds(career.frictions, state.prefs.friction, FRICTION),
      posters: countUsedKinds(career.posters, state.prefs.poster, POSTERS),
      earlyBird: anyHour(5, 7),
      noon: anyHour(11, 13),
      evening: anyHour(18, 21),
      nightOwl: anyHour(22, 23) || anyHour(0, 3),
      activeHours: activeHours,
      outfits: unlockedOutfits.blade.length + unlockedOutfits.hub.length + unlockedOutfits.trail.length,
      bladeAll: unlockedOutfits.blade.length,
      hubAll: unlockedOutfits.hub.length,
      trailAll: unlockedOutfits.trail.length,
      fullOutfit: active.blade && active.blade !== 'classic' &&
        active.hub && active.hub !== 'classic' && active.trail && active.trail !== 'none' ? 1 : 0,
      unlockedTotal: unlockedTotal
    };
  }

  function achievementIdsFor(stats) {
    var s = stats && typeof stats === 'object' ? stats : {};
    var ids = [];
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      var a = ACHIEVEMENTS[i];
      if ((Number(s[a.metric]) || 0) >= a.target) ids.push(a.id);
    }
    return ids;
  }

  function checkAllAchievements(announce) {
    var newly = [];
    var progressed = true;
    while (progressed) {
      progressed = false;
      var ids = achievementIdsFor(currentSummary());
      for (var i = 0; i < ids.length; i++) {
        if (!state.achievements[ids[i]]) {
          state.achievements[ids[i]] = Date.now();
          progressed = true;
          for (var j = 0; j < ACHIEVEMENTS.length; j++) {
            if (ACHIEVEMENTS[j].id === ids[i]) newly.push(ACHIEVEMENTS[j]);
          }
        }
      }
    }
    if (newly.length) {
      if (announce) {
        var d = dict();
        showToast(newly.length === 1
          ? fmt(d.achvUnlockedToast, { name: achvName(newly[0]) })
          : fmt(d.achvUnlockedMany, { n: newly.length }));
      }
      renderAchievements();
      if (state.achvOpen) renderAchvPage();
      saveStoreSoon();
    }
    return newly;
  }

  function applyOutfit() {
    var unlocked = unlockedOutfitIds(state.turnsTotal, state.best);
    var slots = ['blade', 'hub', 'trail'];
    var active = {};
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      var pref = state.prefs[slot];
      active[slot] = unlocked[slot].indexOf(pref) >= 0 ? pref : OUTFITS[slot][0].id;
    }
    state.activeOutfit = active;
    var spinner = $('spinner');
    var mount = $('spinner-mount');
    if (spinner) {
      spinner.classList.toggle('blade-petal', active.blade === 'petal');
      spinner.classList.toggle('blade-fang', active.blade === 'fang');
      spinner.classList.toggle('hub-halo', active.hub === 'halo');
      spinner.classList.toggle('hub-ember', active.hub === 'ember');
    }
    if (mount) {
      mount.classList.toggle('trail-spark', active.trail === 'spark');
      mount.classList.toggle('trail-comet', active.trail === 'comet');
    }
  }

  function renderDetailsSub() {
    var day = ensureDay();
    var el = $('details-sub');
    // 有历史拨动记录（含跨天的 runs）就不该显示「还没转过」
    var hasRuns = state.runs.length > 0;
    var hasFlicks = day.flicks > 0;
    if (!hasRuns && !hasFlicks) {
      el.textContent = dict().timelineEmpty;
    } else {
      // 峰值要覆盖全部 runs，不能只看最后一条，否则会和折线图标题的「最高」打架
      var peak = Number(day.peak) || 0;
      for (var i = 0; i < state.runs.length; i++) {
        var rv = Number(state.runs[i].rpm) || 0;
        if (rv > peak) peak = rv;
      }
      el.textContent = fmt(dict().detailsSum, {
        n: num(hasFlicks ? day.flicks : state.runs.length),
        r: num(Math.round(peak)) + ' RPM'
      });
    }
    $('details-sum').textContent = el.textContent;
  }

  function markCareerUsed(kind, key) {
    if (!state.career) state.career = emptyCareer(state.prefs);
    if (!state.career[kind]) state.career[kind] = {};
    state.career[kind][key] = 1;
  }

  function renderSettings() {
    var d = dict();
    var themeWrap = $('theme-chips');
    var fricWrap = $('friction-chips');
    themeWrap.innerHTML = '';
    fricWrap.innerHTML = '';

    function makeChip(wrap, label, active, onClick) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (active ? ' active' : '');
      btn.textContent = label;
      btn.addEventListener('click', onClick);
      wrap.appendChild(btn);
      return btn;
    }

    Object.keys(THEMES).forEach(function (key) {
      makeChip(themeWrap, d.themeNames[key] || key, state.prefs.theme === key, function () {
        state.prefs.theme = key;
        markCareerUsed('themes', key);
        applyTheme();
        checkAllAchievements(true);
        saveStore();
        renderSettings();
      });
    });

    Object.keys(FRICTION).forEach(function (key) {
      makeChip(fricWrap, d.frictionNames[key] || key, state.prefs.friction === key, function () {
        state.prefs.friction = key;
        markCareerUsed('frictions', key);
        checkAllAchievements(true);
        saveStore();
        renderSettings();
      });
    });

    var unlocked = unlockedOutfitIds(state.turnsTotal, state.best);
    function renderOutfitRow(slot, wrapId) {
      var wrap = $(wrapId);
      wrap.innerHTML = '';
      OUTFITS[slot].forEach(function (opt) {
        var isUnlocked = unlocked[slot].indexOf(opt.id) >= 0;
        var name = d[opt.nameKey] || opt.id;
        var needText = '';
        if (!isUnlocked) {
          if (opt.unlock.type === 'turns') needText = fmt(d.unlockNeedTurns, { n: num(opt.unlock.value) });
          else if (opt.unlock.type === 'best') needText = fmt(d.unlockNeedBest, { n: num(opt.unlock.value) });
        }
        var active = state.activeOutfit[slot] || state.prefs[slot];
        var btn = makeChip(wrap, name + (isUnlocked ? '' : ' 🔒'), active === opt.id, function () {
          if (!isUnlocked) {
            showToast(fmt(d.lockedTap, { name: name, need: needText || d.achvLocked }));
            return;
          }
          state.prefs[slot] = opt.id;
          applyOutfit();
          checkAllAchievements(true);
          saveStore();
          renderSpeed();
          renderSettings();
        });
        btn.setAttribute('aria-disabled', isUnlocked ? 'false' : 'true');
        if (!isUnlocked) {
          btn.className += ' locked';
          btn.title = needText;
        }
      });
    }
    renderOutfitRow('blade', 'blade-chips');
    renderOutfitRow('hub', 'hub-chips');
    renderOutfitRow('trail', 'trail-chips');

    var posterWrap = $('poster-chips');
    posterWrap.innerHTML = '';
    Object.keys(POSTERS).forEach(function (key) {
      makeChip(posterWrap, d['poster' + key.charAt(0).toUpperCase() + key.slice(1)] || key, state.prefs.poster === key, function () {
        state.prefs.poster = key;
        markCareerUsed('posters', key);
        checkAllAchievements(true);
        saveStore();
        renderSettings();
      });
    });

    $('chk-sound').checked = !!state.prefs.sound;
    $('chk-bubble').checked = !!state.prefs.bubble;
    $('chk-sway').checked = !!state.prefs.sway;
    $('chk-dock').checked = !!state.prefs.dock;
    renderDockRow();
  }

  function renderGearButton() {
    var gear = $('btn-settings');
    if (!gear) return;
    var d = dict();
    var back = !!(state.detailsOpen || state.achvOpen);
    // 图标是内联 SVG，靠 is-back 切换，不能再用 textContent 覆盖
    gear.classList.toggle('is-back', back);
    gear.setAttribute('aria-label', back ? d.settingsBack : d.settingsOpen);
    gear.setAttribute('aria-expanded', back ? 'true' : 'false');
  }

  function renderCat() {
    var img = $('cat-img');
    var fb = $('cat-fallback');
    if (state.catUrl) {
      var name = state.petMeta && state.petMeta.name ? String(state.petMeta.name) : 'KuroCat';
      img.onload = function () {
        placeSpinner();
      };
      img.src = state.catUrl;
      img.alt = name + ' · KuroCat';
      img.hidden = false;
      fb.hidden = true;
    } else {
      img.hidden = true;
      fb.hidden = false;
    }
    placeSpinner();
  }
  function renderDockRow() {
    var d = dict();
    var row = document.querySelector('.dock-row');
    var on = !!state.prefs.dock;
    $('dock-meta').textContent = on ? d.dockOn : d.dockOff;
    if (row) row.classList.toggle('off', !on);
  }

  function renderAll() {
    renderHeader();
    applyOutfit();
    renderStats();
    renderSpeed();
    renderTimeline();
    renderHistory();
    renderSummary();
    renderTodayTrend();
    renderAchievements();
    if (state.achvOpen) renderAchvPage();
    renderSettings();
    renderDetailsSub();
    renderCat();
    renderHint(tierOf(state.rpm));
    $('details').hidden = !state.detailsOpen || state.achvOpen;
    $('achv-page').hidden = !state.achvOpen;
    var card = $('spinner-card');
    if (card) {
      card.classList.toggle('details-open', state.detailsOpen && !state.achvOpen);
      card.classList.toggle('achv-open', state.achvOpen);
    }
    $('btn-details').setAttribute('aria-expanded', state.detailsOpen && !state.achvOpen ? 'true' : 'false');
    renderGearButton();
  }

  /* ---------- 音效（Web Audio 纯本地合成） ---------- */

  function ensureAudio() {
    if (!state.prefs.sound) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (state.audioCtx) {
      if (state.audioCtx.state === 'suspended' && typeof state.audioCtx.resume === 'function') {
        try {
          state.audioCtx.resume();
        } catch (e) {}
      }
      return state.audioCtx;
    }
    try {
      var ctx = new AC();
      var osc1 = ctx.createOscillator();
      var osc2 = ctx.createOscillator();
      var filter = ctx.createBiquadFilter();
      var gain = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.value = 90;
      osc2.type = 'sine';
      osc2.frequency.value = 180;
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      gain.gain.value = 0;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      state.audioCtx = ctx;
      state.soundNodes = { osc1: osc1, osc2: osc2, filter: filter, gain: gain };
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function updateSound(force) {
    if (!state.soundNodes || !state.audioCtx) return;
    var nowMs = Date.now();
    if (!force && nowMs - state.lastSoundAt < 90) return;
    state.lastSoundAt = nowMs;
    var ctx = state.audioCtx;
    try {
      var t = ctx.currentTime;
      var level = state.prefs.sound ? clamp(state.rpm / MAX_RPM, 0, 1) : 0;
      state.soundNodes.gain.gain.setTargetAtTime(level * 0.035, t, 0.08);
      var base = 65 + state.rpm * 0.16;
      if (state.overheated) base *= 0.7;
      state.soundNodes.osc1.frequency.setTargetAtTime(base, t, 0.06);
      state.soundNodes.osc2.frequency.setTargetAtTime(base * 2.01, t, 0.06);
      state.soundNodes.filter.frequency.setTargetAtTime(500 + level * 1800, t, 0.08);
    } catch (e) {}
  }

  function playChime(kind) {
    if (!state.prefs.sound) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      var seq = kind === 'record' ? [660, 880, 1175] : kind === 'goal' ? [523, 659, 784, 1047] : [523, 784, 1047];
      for (var i = 0; i < seq.length; i++) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = seq[i];
        var start = now + i * 0.085;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      }
    } catch (e) {}
  }

  function closeAudio() {
    if (!state.audioCtx) return;
    try {
      if (typeof state.audioCtx.close === 'function') state.audioCtx.close();
    } catch (e) {}
    state.audioCtx = null;
    state.soundNodes = null;
  }

  /* ---------- 物理（纯函数 + 单步积分） ---------- */

  function applyAngle() {
    $('spinner').style.transform = 'rotate(' + state.angle.toFixed(2) + 'deg)';
  }

  function startLoop() {
    if (state.frameId) return;
    state.lastFrameAt = 0;
    state.frameId = window.requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (!state.frameId) return;
    window.cancelAnimationFrame(state.frameId);
    state.frameId = 0;
  }

  // 窗口收起后 rAF 会被浏览器挂起，转速会停在那儿不动。
  // 用一个不受 rAF 节流影响的定时器接管物理步进，
  // 这样面板关掉之后 Dock 小条和头顶气泡还能继续跑。
  function startBgLoop() {
    if (state.bgTimer) return;
    state.bgAt = Date.now();
    state.bgTimer = window.setInterval(function () {
      if (state.rpm <= 0 && !state.dragging && state.challenge.status !== 'active' &&
          state.heat <= 0 && !state.overheated) {
        stopBgLoop();
        return;
      }
      var now = Date.now();
      var dt = (now - state.bgAt) / 1000;
      state.bgAt = now;
      if (dt <= 0) return;
      step(Math.min(0.25, dt), now);
    }, 100);
  }

  function stopBgLoop() {
    if (!state.bgTimer) return;
    window.clearInterval(state.bgTimer);
    state.bgTimer = 0;
  }

  // 纯函数：把拖动速度按摩擦手感映射到目标转速，过热冷却时强制限速
  function mapDragSpeedToRpm(speed, active, fric, overheated, maxDragSpeed, maxRpm) {
    if (!active || !(speed > 0)) return 0;
    var f = fric || FRICTION.normal;
    var limit = (Number(maxDragSpeed) || DRAG_MAX_SPEED) / f.gain;
    var target = clamp(speed / limit, 0, 1) * (Number(maxRpm) || MAX_RPM);
    if (overheated) target = Math.min(target, OVERHEAT_CAP_RPM);
    return target;
  }

  // 纯函数：指数缓动追随目标转速，足够接近时吸附，避免跳变
  function easeRpmToTarget(rpm, target, dt, response) {
    if (!(dt > 0)) return rpm;
    var stepDt = Math.min(dt, 0.1);
    var alpha = 1 - Math.exp(-(Number(response) || 20) * stepDt);
    var next = clamp(rpm + (target - rpm) * alpha, 0, MAX_RPM);
    if (Math.abs(target - next) < Math.max(0.5, target * 0.002)) next = target;
    return next;
  }

  // 纯函数：摩擦衰减；过热时额外加速掉速
  function applyFrictionDecay(rpm, dt, fric, overheated) {
    var f = fric || FRICTION.normal;
    var decay = f.decay + (overheated ? OVERHEAT_DRAIN : 0);
    var next = Math.max(0, rpm * Math.exp(-decay * dt) - 14 * dt);
    return next < 1 ? 0 : next;
  }

  // 纯函数：熔毁区累计热量，满 100% 触发过热；过热期间自动降温直到冷却完成
  function stepOverheat(heat, overheated, rpm, dt) {
    var h = clamp(Number(heat) || 0, 0, 1);
    var over = !!overheated;
    var triggered = false;
    var cooled = false;
    if (over) {
      h = Math.max(0, h - HEAT_COOL_RATE * dt);
      if (h <= 0) {
        h = 0;
        over = false;
        cooled = true;
      }
    } else if (rpm >= TIER_MELT) {
      h = Math.min(1, h + HEAT_BUILD_RATE * dt);
      if (h >= 1) {
        over = true;
        triggered = true;
      }
    } else {
      h = Math.max(0, h - HEAT_COOL_RATE * dt);
    }
    return { heat: h, overheated: over, triggered: triggered, cooled: cooled };
  }

  // 纯函数：一次交互结束（pointerup / pointercancel）时清理拖拽状态并返回最终转速
  function finishDrag(drag, rpm, maxRpm) {
    var value = clamp(Number(rpm) || 0, 0, Number(maxRpm) || MAX_RPM);
    if (drag && typeof drag === 'object') {
      drag.dragging = false;
      drag.dragSamples = [];
      drag.dragSpeed = 0;
      drag.dragLastMoveAt = 0;
    }
    return value;
  }

  // 单步积分：rAF 与后台定时器共用，保证两条路径的手感完全一致
  function step(dt, now) {
    var before = tierOf(state.rpm);

    if (state.dragging) {
      updateDragRpm(pointerNow());
    } else {
      var fric = FRICTION[state.prefs.friction] || FRICTION.normal;
      state.rpm = applyFrictionDecay(state.rpm, dt, fric, state.overheated);
    }

    var oh = stepOverheat(state.heat, state.overheated, state.rpm, dt);
    state.heat = oh.heat;
    if (oh.triggered) {
      state.overheated = true;
      onOverheatTriggered();
    }
    if (oh.cooled) {
      state.overheated = false;
      onOverheatCooled();
    }

    if (state.rpm > 0 && !state.dragging) {
      // 真实转角决定圈数，可见转角决定画面：
      // 可见转角用软饱和压进 55°，既保证方向永远朝前，又保留高速更快的观感
      var deg = state.rpm * 6 * dt;
      var visDeg = visualStep(deg);
      state.angle = (state.angle + visDeg) % 360;
      applyAngle();
      accumulateTurns(deg);
    }

    if (state.challenge.status === 'active') updateChallenge(dt);

    var after = tierOf(state.rpm);
    var uiDue = now - state.lastUiAt > 90;
    var dirty = state.uiDirty;
    if ((uiDue && (state.rpm > 0 || before !== after || state.heat > 0 || state.overheated)) || dirty) {
      if (dirty) state.uiDirty = false;
      if (uiDue) state.lastUiAt = now;
      if (isVisible()) {
        renderSpeed();
        renderHint(after);
      }
      if (after !== before) onTierChange(before, after);
      var day = ensureDay();
      if (Math.round(state.rpm) > day.peak) {
        day.peak = Math.round(state.rpm);
        day.peakAt = clockHM(new Date());
        saveStoreSoon();
      }
    }

    updateDock(false);
    updateSound(false);
    return before;
  }

  function isVisible() {
    return document.visibilityState !== 'hidden';
  }

  function frame(now) {
    state.frameId = window.requestAnimationFrame(frame);
    if (!state.lastFrameAt) state.lastFrameAt = now;
    var dt = Math.min(0.1, (now - state.lastFrameAt) / 1000);
    state.lastFrameAt = now;
    if (dt <= 0) return;

    var before = step(dt, now);

    var idleDone = state.rpm <= 0 && !state.dragging &&
      state.challenge.status !== 'active' && state.heat <= 0 && !state.overheated;
    if (idleDone) {
      stopLoop();
      if (before !== 'stop') {
        renderSpeed();
        renderStats();
        renderTimeline();
        renderHistory();
        renderSummary();
        renderTodayTrend();
        renderAchievements();
        renderDetailsSub();
        renderBubble(true, pickLine(dict().bubbles.stop));
      }
      saveStore();
    }
  }

  var saveSoonAt = 0;

  function saveStoreSoon() {
    var now = Date.now();
    if (saveSoonAt && now - saveSoonAt < 4000) return;
    saveSoonAt = now;
    saveStore();
  }

  function accumulateTurns(deg) {
    var delta = deg / 360;
    if (delta <= 0) return;
    var day = ensureDay();
    var hour = new Date().getHours();
    day.turns = Math.min(5000000, day.turns + delta);
    if (day.hours && day.hours[hour]) {
      day.hours[hour][0] = Math.min(5000000, day.hours[hour][0] + delta);
    }
    state.turnsTotal = Math.min(50000000, state.turnsTotal + delta);
    if (!day.goalHit && day.turns >= DAILY_GOAL_TURNS) {
      day.goalHit = true;
      onGoalMet();
    }
    var now = Date.now();
    if (now - (state.lastCountAt || 0) > 320) {
      state.lastCountAt = now;
      $('stat-turns').textContent = num(day.turns);
      $('stat-total').textContent = num(state.turnsTotal);
      renderGoal();
    }
  }

  function onGoalMet() {
    var d = dict();
    var day = ensureDay();
    var streak = calcGoalStreak(state.days, state.today, DAILY_GOAL_TURNS);
    state.career.goals = (Number(state.career.goals) || 0) + 1;
    showToast(fmt(d.goalDoneToast, { streak: streak }));
    showDesktopBubble(
      fmt(d.bubbleGoal, { n: streak }),
      fmt(d.bubbleGoalSub, { t: num(Math.floor(day.turns)) }),
      'lime',
      5200
    );
    playChime('goal');
    applyOutfit();
    checkAllAchievements(true);
    renderGoal();
    renderSummary();
    saveStore();
  }

  function onOverheatTriggered() {
    var d = dict();
    state.career.overheats = (Number(state.career.overheats) || 0) + 1;
    checkAllAchievements(false);
    showToast(d.overheatToast);
    showDesktopBubble(d.bubbleOverheat, d.bubbleOverheatSub, 'amber', 4200);
    state.uiDirty = true;
  }

  function onOverheatCooled() {
    state.uiDirty = true;
  }

  function showDesktopBubble(title, sub, accent, ttlMs) {
    if (!state.prefs.bubble) return;
    var api = window.KuroSkill;
    if (!api || !api.bubble || typeof api.bubble.show !== 'function') return;
    state.lastBubbleAt = Date.now();
    try {
      api.bubble.show({
        title: title,
        sub: sub,
        accent: accent || 'violet',
        ttlMs: ttlMs || 5200
      });
    } catch (e) {}
  }

  function onTierChange(before, after) {
    if (tierRank(after) > tierRank(before)) {
      renderBubble(true);
      fireBubble(after);
    }
  }

  function fireBubble(tier) {
    if (!state.prefs.bubble) return;
    var now = Date.now();
    if (now - state.lastBubbleAt < 8000) return;
    var d = dict();
    var accent = tier === 'melt' ? 'amber' : tier === 'over' ? 'rose' : tier === 'fast' ? 'violet' : 'sky';
    showDesktopBubble(
      fmt(d.bubbleTitle, { r: num(Math.round(state.rpm)) }),
      fmt(d.bubbleSub, { tier: tierLabel(tier) }),
      accent,
      5200
    );
  }

  function updateDock(force) {
    if (!state.ready) return;
    var api = window.KuroSkill;
    if (!api || !api.dock) return;

    if (!state.prefs.dock) {
      if (state.dockVisible) clearDock();
      return;
    }

    var now = Date.now();
    if (!force && now - state.lastDockAt < 600) return;
    state.lastDockAt = now;
    if (typeof api.dock.set !== 'function') return;
    state.dockVisible = true;
    var tier = tierOf(state.rpm);
    var accent = state.overheated || tier === 'over' || tier === 'melt' ? 'amber' : tier === 'fast' ? 'lime' : 'violet';
    var pct = Math.round(clamp(state.rpm / MAX_RPM, 0, 1) * 100);
    var badge = tierLabel(tier) + (state.overheated ? ' ' + dict().heatLabel : '') + ' ' + pct + '%';
    try {
      api.dock.set({
        value: num(Math.round(state.rpm)),
        unit: 'RPM',
        badge: badge,
        tooltip: dict().appName + ' · ' + num(Math.round(state.rpm)) + ' RPM · ' + badge,
        accent: accent
      });
    } catch (e) {}
  }

  function clearDock() {
    var api = window.KuroSkill;
    if (!api || !api.dock || typeof api.dock.clear !== 'function') return;
    try {
      api.dock.clear();
    } catch (e) {}
    state.dockVisible = false;
  }

  function dismissBubble() {
    var api = window.KuroSkill;
    if (!api || !api.bubble || typeof api.bubble.dismiss !== 'function') return;
    try {
      api.bubble.dismiss();
    } catch (e) {}
  }

  /* ---------- 交互 ---------- */

  function pointerNow() {
    if (window.performance && typeof window.performance.now === 'function') {
      return window.performance.now();
    }
    return Date.now();
  }

  // 用窗口内的位移路径长度除以窗口时长，方向反转与事件间隔抖动都会被平均掉
  function dragSpeedFromSamples(samples, now, idleTimeout) {
    if (!samples || samples.length < 2) return 0;
    var idle = typeof idleTimeout === 'number' ? idleTimeout : DRAG_IDLE_TIMEOUT;
    var last = samples[samples.length - 1];
    if (now - last.t > idle) return 0;
    var dist = 0;
    for (var i = 1; i < samples.length; i++) {
      dist += Math.abs(samples[i].x - samples[i - 1].x);
    }
    var span = last.t - samples[0].t;
    if (span < 8) span = 8;
    return dist / (span / 1000);
  }

  // 纯函数：追加一个指针采样点并裁掉窗口外的旧点，返回新数组
  function appendDragSample(samples, x, t, windowMs) {
    var win = typeof windowMs === 'number' ? windowMs : DRAG_SAMPLE_WINDOW;
    var next = Array.isArray(samples) ? samples.slice() : [];
    // 停顿超过一个采样窗口后重新起势，避免把停顿时间混进窗口里
    if (next.length && t - next[next.length - 1].t > win) next.length = 0;
    next.push({ t: t, x: x });
    while (next.length > 2 && t - next[1].t > win) next.shift();
    if (next.length > 180) next.splice(0, next.length - 180);
    return next;
  }

  function pushDragSample(x, t) {
    state.dragSamples = appendDragSample(state.dragSamples, x, t, DRAG_SAMPLE_WINDOW);
    state.dragSpeed = dragSpeedFromSamples(state.dragSamples, t, DRAG_IDLE_TIMEOUT);
  }

  // 拖动速度按当前摩擦手感线性映射到目标转速，
  // rpm 再按指数缓动平滑追随：手感越紧，同速拖动带起的转速越低、追随越缓。
  function updateDragRpm(now) {
    if (!state.dragging) return;
    var active = now - state.dragLastMoveAt <= DRAG_IDLE_TIMEOUT;
    if (!active) state.dragSpeed = 0;
    var fric = FRICTION[state.prefs.friction] || FRICTION.normal;
    var target = mapDragSpeedToRpm(state.dragSpeed, active, fric, state.overheated, DRAG_MAX_SPEED, MAX_RPM);
    var dt = (now - state.dragRpmAt) / 1000;
    state.dragRpmAt = now;
    if (dt <= 0) return;
    state.rpm = easeRpmToTarget(state.rpm, target, dt, fric.response);
  }

  function startChallenge() {
    if (state.challenge.status === 'active') return;
    var done = state.challengeDays[state.today];
    if (done && done.won) return;
    var def = challengeForDay(state.today);
    var day = ensureDay();
    state.challenge = {
      status: 'active',
      elapsed: 0,
      remain: def.seconds,
      startTurns: day.turns,
      startFlicks: day.flicks
    };
    state.lastChallengeUiAt = 0;
    renderChallenge();
    showToast(dict().challengeStartToast);
    startLoop();
    if (!isVisible()) startBgLoop();
  }

  function finishChallenge(won, def) {
    var d = dict();
    var prev = state.challengeDays[state.today] || { won: false, tries: 0 };
    var entry = { won: !!prev.won || !!won, tries: clamp((Number(prev.tries) || 0) + 1, 0, 100000) };
    if (typeof prev.time === 'number') entry.time = prev.time;
    state.challenge.status = won ? 'success' : 'failed';
    if (won) {
      var elapsed = Math.round(clamp(state.challenge.elapsed, 0, def.seconds) * 10) / 10;
      if (prev.time === undefined) entry.time = elapsed;
      if (!prev.won) state.challengesWon += 1;
      showToast(fmt(d.challengeWinToast, { s: elapsed.toFixed(1) }));
      showDesktopBubble(
        d.challengeWinBubble,
        fmt(d.challengeWinBubbleSub, { goal: challengeGoalText(def), s: elapsed.toFixed(1) }),
        'lime',
        5200
      );
      playChime('win');
    } else {
      state.challenge.remain = 0;
      showToast(d.challengeFailToast);
    }
    state.challengeDays[state.today] = entry;
    applyOutfit();
    checkAllAchievements(!!won);
    renderChallenge();
    renderGoal();
    renderAchievements();
    saveStore();
  }

  function updateChallenge(dt) {
    if (state.challenge.status !== 'active') return;
    var def = challengeForDay(state.today);
    var day = ensureDay();
    state.challenge.elapsed += dt;
    state.challenge.remain = Math.max(0, def.seconds - state.challenge.elapsed);
    var won = false;
    if (def.type === 'rpm') won = state.rpm >= def.target;
    else if (def.type === 'turns') won = day.turns - state.challenge.startTurns >= def.target;
    else if (def.type === 'flicks') won = day.flicks - state.challenge.startFlicks >= def.target;
    if (won) {
      finishChallenge(true, def);
      return;
    }
    if (state.challenge.elapsed >= def.seconds) {
      finishChallenge(false, def);
      return;
    }
    var now = Date.now();
    if (now - state.lastChallengeUiAt > 100) {
      state.lastChallengeUiAt = now;
      renderChallenge();
    }
  }

  function commitFlick(rpm) {
    var value = Math.round(clamp(Number(rpm) || 0, 0, MAX_RPM));
    var day = ensureDay();
    var nowDate = new Date();
    var timeStr = clockHM(nowDate);
    var hour = nowDate.getHours();
    day.flicks = Math.min(100000, day.flicks + 1);
    state.career.flicks = Math.min(100000000, (Number(state.career.flicks) || 0) + 1);
    if (day.hours && day.hours[hour]) {
      day.hours[hour][1] = Math.min(100000, day.hours[hour][1] + 1);
    }
    state.flicksToday = day.flicks;
    $('stat-flicks').textContent = num(day.flicks);

    state.runs.push({ t: timeStr, rpm: value });
    if (state.runs.length > MAX_RUNS) state.runs = state.runs.slice(-MAX_RUNS);

    // 峰值在这里就记下来：拨动当下转速就是峰值候选，
    // 否则要等下一帧 step() 才更新，详情栏会短暂显示旧峰值
    if (value > day.peak) {
      day.peak = value;
      day.peakAt = timeStr;
    }

    var isRecord = value > state.best;
    if (isRecord) {
      state.best = value;
      state.career.records = (Number(state.career.records) || 0) + 1;
      state.recordChain = (Number(state.recordChain) || 0) + 1;
      if (state.recordChain > (Number(state.career.maxChain) || 0)) {
        state.career.maxChain = state.recordChain;
      }
    } else {
      state.recordChain = 0;
    }

    applyOutfit();
    checkAllAchievements(true);
    saveStore();
    renderStats();
    renderTimeline();
    renderSummary();
    renderTodayTrend();
    renderDetailsSub();
    if (state.detailsOpen) renderSettings();
    if (isRecord) {
      var card = $('spinner-card');
      card.classList.add('celebrate');
      window.setTimeout(function () {
        card.classList.remove('celebrate');
      }, 1200);
      celebrateBubble(value);
      playChime('record');
      return true;
    }
    fireBubble(tierOf(value), false);
    return false;
  }

  function celebrateBubble(rpm) {
    if (!state.prefs.bubble) return;
    var d = dict();
    var title = state.recordChain >= 2
      ? fmt(d.bubbleRecordChain, { n: state.recordChain, r: num(rpm) })
      : fmt(d.bubbleRecord, { r: num(rpm) });
    showDesktopBubble(title, fmt(d.bubbleRecordSub, { tier: tierLabel(tierOf(rpm)) }), 'rose', 6000);
  }

  function bounce() {
    var mount = $('spinner-mount');
    mount.classList.remove('bumped');
    void mount.offsetWidth;
    mount.classList.add('bumped');
    if (state.bumpTimer) window.clearTimeout(state.bumpTimer);
    state.bumpTimer = window.setTimeout(function () {
      mount.classList.remove('bumped');
      state.bumpTimer = 0;
    }, 450);
    $('rpm-value').classList.remove('pop');
    void $('rpm-value').offsetWidth;
    $('rpm-value').classList.add('pop');
  }

  function onPointerDown(ev) {
    var t = pointerNow();
    state.dragging = true;
    state.dragSamples = [{ t: t, x: ev.clientX }];
    state.dragSpeed = 0;
    state.dragLastMoveAt = t;
    state.dragRpmAt = t;
    state.lastPointerX = ev.clientX;
    state.uiDirty = true;
    if (ev.pointerId !== undefined && ev.target.setPointerCapture) {
      try {
        ev.target.setPointerCapture(ev.pointerId);
      } catch (e) {}
    }
    ensureAudio();
    $('flick-hint').classList.add('fade');
    if (ev.cancelable) ev.preventDefault();
    // 拖拽期间循环要持续运行，按住不动时转速才能平滑回落
    startLoop();
    if (!isVisible()) startBgLoop();
  }

  function onPointerMove(ev) {
    if (!state.dragging) return;
    var t = pointerNow();
    var dx = ev.clientX - state.lastPointerX;
    state.lastPointerX = ev.clientX;
    state.dragLastMoveAt = t;

    // 拖拽时同样走软饱和：一次 pointermove 甩出几百像素时，
    // dx*0.8 会轻松超过 60°，画面就会挑短路走成倒转
    if (dx !== 0) {
      state.angle = (state.angle + visualStep(Math.abs(dx) * 0.8) * (dx < 0 ? -1 : 1)) % 360;
      applyAngle();
    }

    pushDragSample(ev.clientX, t);
    updateDragRpm(t);
    // DOM 更新统一交给 rAF 帧节流，高频 pointermove 不再直接触发重排
    state.uiDirty = true;
    if (!state.frameId) startLoop();
    if (ev.cancelable) ev.preventDefault();
  }

  function onPointerUp() {
    if (!state.dragging) return;
    updateDragRpm(pointerNow());
    var rpm = finishDrag(state, state.rpm, MAX_RPM);
    state.uiDirty = true;
    $('flick-hint').classList.remove('fade');
    if (rpm >= 60) {
      state.rpm = rpm;
      commitFlick(rpm);
      renderBubble(true);
      bounce();
      startLoop();
      if (!isVisible()) startBgLoop();
    } else {
      state.rpm = 0;
      renderSpeed();
      renderHint('stop');
      stopLoop();
      stopBgLoop();
    }
    updateSound(true);
  }

  function guardedConfirm(action, label) {
    var now = Date.now();
    if (state.confirming === action && now - state.confirmAt < 2600) {
      state.confirming = '';
      state.confirmAt = 0;
      return true;
    }
    state.confirming = action;
    state.confirmAt = now;
    showToast(label);
    return false;
  }

  function resetToday() {
    if (!guardedConfirm('reset', dict().resetConfirm)) return;
    state.days[state.today] = createEmptyDay();
    state.runs = [];
    state.challenge = { status: 'idle', elapsed: 0, remain: 0, startTurns: 0, startFlicks: 0 };
    if (state.challengeDays) delete state.challengeDays[state.today];
    state.heat = 0;
    state.overheated = false;
    state.recordChain = 0;
    saveStore();
    renderAll();
    showToast(dict().resetOk);
  }

  function clearHistory() {
    if (!guardedConfirm('clear', dict().clearConfirm)) return;
    state.days = {};
    state.days[state.today] = createEmptyDay();
    state.turnsTotal = 0;
    state.best = 0;
    state.runs = [];
    state.achievements = {};
    state.challengesWon = 0;
    state.challengeDays = {};
    state.challenge = { status: 'idle', elapsed: 0, remain: 0, startTurns: 0, startFlicks: 0 };
    state.heat = 0;
    state.overheated = false;
    state.recordChain = 0;
    state.prefs.blade = 'classic';
    state.prefs.hub = 'classic';
    state.prefs.trail = 'none';
    state.career = emptyCareer(state.prefs);
    saveStore();
    renderAll();
    showToast(dict().clearOk);
  }

  function showToast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    el.classList.add('show');
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () {
      el.classList.remove('show');
      window.setTimeout(function () {
        el.hidden = true;
      }, 240);
    }, 2400);
  }

  /* ---------- 猫咪抓拍 ---------- */

  // 抓拍图四周有透明留白，直接把陀螺放到图片顶端会悬空。
  // 这里降采样扫一遍 alpha，找出猫真正开始的那一行，再据此把陀螺坐到头顶。
  // 同时量出猫身的水平中心：抓拍图里猫常常偏左、右边拖着尾巴，
  // 直接放在容器正中会让陀螺歪向一边。
  var topRatioCache = {};

  function measureCatBox(src) {
    return new Promise(function (resolve) {
      var fallback = { top: 0.22, cx: 0.5 };
      if (!src || String(src).indexOf('data:image') !== 0) {
        resolve(fallback);
        return;
      }
      if (topRatioCache[src] !== undefined) {
        resolve(topRatioCache[src]);
        return;
      }
      var img = new Image();
      img.onload = function () {
        try {
          var W = 64;
          var H = Math.max(8, Math.round((img.naturalHeight / img.naturalWidth) * W));
          var canvas = document.createElement('canvas');
          canvas.width = W;
          canvas.height = H;
          var ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(fallback);
            return;
          }
          ctx.drawImage(img, 0, 0, W, H);
          var data = ctx.getImageData(0, 0, W, H).data;
          var top = -1;
          for (var y = 0; y < H; y++) {
            var hits = 0;
            for (var x = 0; x < W; x++) {
              if (data[(y * W + x) * 4 + 3] > 24) hits++;
            }
            if (hits >= Math.max(1, W * 0.04)) {
              top = y;
              break;
            }
          }
          // 只看头顶往下 40% 这一段来算水平中心，
          // 避开尾巴把重心拽到一边
          var headBottom = top > 0 ? Math.min(H - 1, top + Math.round((H - top) * 0.4)) : H - 1;
          var minX = W;
          var maxX = -1;
          for (var yy = Math.max(0, top); yy <= headBottom; yy++) {
            for (var xx = 0; xx < W; xx++) {
              if (data[(yy * W + xx) * 4 + 3] > 24) {
                if (xx < minX) minX = xx;
                if (xx > maxX) maxX = xx;
              }
            }
          }
          var box = {
            top: top > 0 ? top / H : 0.22,
            cx: maxX >= minX ? (minX + maxX) / 2 / W : 0.5
          };
          topRatioCache[src] = box;
          resolve(box);
        } catch (e) {
          resolve(fallback);
        }
      };
      img.onerror = function () {
        resolve(fallback);
      };
      img.src = src;
    });
  }

  // 陀螺按「头顶实测位置 - 一点重叠」落座，看起来像真的顶着
  function placeSpinner(ratio) {
    var mount = $('spinner-mount');
    var visual = $('cat-visual');
    var img = $('cat-img');
    var fb = $('cat-fallback');
    if (!mount || !visual) return;
    var stageH = visual.clientHeight || 254;
    var usingShot = !!(img && !img.hidden);
    var shown = usingShot ? img : fb;
    var catH = shown ? shown.clientHeight : 0;
    if (!catH) catH = 186;
    var r = typeof ratio === 'number' ? ratio : state.catTopRatio;
    // headTop 是从槽位底部往上量的头顶高度
    var headTop = catH - catH * clamp(r, 0, 0.7);
    // 陀螺底端压在头顶下方约 10px，像真的坐上去
    var bottom = headTop - 10;
    mount.style.bottom = Math.round(Math.max(8, Math.min(stageH - 40, bottom))) + 'px';

    // 水平方向跟着猫身的实际中心走，而不是死钉在容器正中
    if (usingShot) {
      var stageW = visual.clientWidth || 0;
      var imgW = img.clientWidth || 0;
      var cx = clamp(state.catCenterX, 0, 1);
      var offset = stageW / 2 - (stageW - imgW) / 2 - imgW * cx;
      mount.style.marginLeft = Math.round(-38 - offset) + 'px';
    } else {
      mount.style.marginLeft = '-38px';
    }
  }

  function captureCat() {
    if (!window.KuroSkill || !window.KuroSkill.pet) return Promise.resolve();
    if (typeof window.KuroSkill.pet.captureSnapshot !== 'function') return Promise.resolve();
    return window.KuroSkill.pet
      .captureSnapshot({ pose: 'current', width: 640, height: 480 })
      .then(function (res) {
        if (!res || !res.dataUrl) return;
        state.catUrl = res.dataUrl;
        renderCat();
        return measureCatBox(res.dataUrl).then(function (box) {
          state.catTopRatio = box.top;
          state.catCenterX = box.cx;
          placeSpinner(box.top);
        });
      })
      .catch(function () {});
  }

  /* ---------- 分享图 ---------- */

  function roundRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) {
        resolve(null);
        return;
      }
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        resolve(null);
      };
      img.src = src;
    });
  }

  function drawSpinner(ctx, cx, cy, r, angleDeg, colors) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);
    for (var i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * 120 * Math.PI) / 180);
      var grad = ctx.createLinearGradient(0, 0, 0, -r);
      grad.addColorStop(0, colors[1]);
      grad.addColorStop(1, colors[0]);
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, 0);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.78, 0, -r);
      ctx.quadraticCurveTo(r * 0.34, -r * 0.78, r * 0.3, 0);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.035);
    ctx.strokeStyle = colors[2];
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = colors[2];
    ctx.fill();
    ctx.restore();
  }

  function posterQuote() {
    var d = dict();
    return pickLine(d.quotes[tierOf(ensureDay().peak)] || d.quotes.idle);
  }

  function buildPosterCat() {
    var d = dict();
    var day = ensureDay();
    var W = 1080;
    var H = 1350;
    var init = initPosterCanvas(W, H);
    var ctx = init.ctx;
    var theme = init.theme;
    drawPosterHeader(ctx, W, d.posterTitle, state.today);
    drawPosterPeakBlock(ctx, W, d, day);
    drawPosterMetrics(ctx, 116, 440, W - 232, 116, [
      [d.posterTurns, num(Math.floor(day.turns))],
      [d.posterFlicks, num(day.flicks)],
      [d.posterBest, num(state.best)]
    ]);

    // 猫和头顶的陀螺：猫脚落在 catBottom，猫顶给陀螺留出 2r 的高度
    var catBottom = 972;
    var boxH = 270;
    var catTop = catBottom - boxH;
    var sr = 60;
    return loadImage(state.catUrl).then(function (img) {
      var hasArt = !!(img && img.naturalWidth > 0);
      var dw = 0;
      var dh = 0;
      var dx = W / 2;
      var dy = catBottom;
      if (hasArt) {
        var scale = Math.min((W - 380) / img.naturalWidth, boxH / img.naturalHeight);
        dw = img.naturalWidth * scale;
        dh = img.naturalHeight * scale;
        dx = (W - dw) / 2;
        dy = catTop + (boxH - dh);
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.fillStyle = 'rgba(124,108,240,0.10)';
        ctx.beginPath();
        ctx.ellipse(W / 2, dy + dh - 4, Math.min(230, Math.max(96, dw * 0.38)), 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // 猫头比例和实时界面共用同一套换算
        var headY = dy + dh * clamp(state.catTopRatio, 0, 0.7);
        drawSpinner(ctx, dx + dw / 2, headY - sr + 16, sr, state.angle, theme);
      } else {
        ctx.fillStyle = '#9b97b4';
        ctx.font = '600 26px ' + POSTER_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.appName + ' · KuroCat', W / 2, catTop + 190);
      }

      // 近七天最高转速柱 + 历史最佳曲线（带 RPM 刻度与柱顶数值标注）
      drawPosterTrend(ctx, 116, 990, W - 232, 214, theme, d.posterTrendTitle);
      drawPosterQuote(ctx, W, H, posterQuote());
      return init.canvas.toDataURL('image/png');
    });
  }

  /* ---------- 分享图模板：简洁数据卡 / 周报长图 ---------- */

  var POSTER_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';

  function initPosterCanvas(W, H) {
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    var theme = THEMES[state.prefs.theme] || THEMES.violet;
    var bg = ctx.createLinearGradient(0, 0, W * 0.5, H);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.5, '#faf8ff');
    bg.addColorStop(1, '#f0ebff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(180, 140, 20, 180, 140, 480);
    glow.addColorStop(0, 'rgba(124,108,240,0.20)');
    glow.addColorStop(1, 'rgba(124,108,240,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    roundRect(ctx, 60, 60, W - 120, H - 120, 40);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(124,108,240,0.20)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return { canvas: canvas, ctx: ctx, theme: theme };
  }

  function drawPosterHeader(ctx, W, title, rightText) {
    ctx.fillStyle = '#5b49d6';
    ctx.font = '800 34px ' + POSTER_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('KuroCat', 116, 116);

    ctx.fillStyle = '#7b7896';
    ctx.font = '600 24px ' + POSTER_FONT;
    ctx.textAlign = 'right';
    ctx.fillText(rightText, W - 116, 122);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#23203a';
    ctx.font = '800 56px ' + POSTER_FONT;
    ctx.fillText(title, 116, 182);
  }

  function drawPosterMetrics(ctx, x, y, w, h, cells) {
    var gap = 12;
    var cellW = (w - gap * (cells.length - 1)) / cells.length;
    var valueSize = cells.length >= 4 ? 38 : 42;
    for (var i = 0; i < cells.length; i++) {
      var cx = x + i * (cellW + gap);
      roundRect(ctx, cx, y, cellW, h, 22);
      ctx.fillStyle = '#faf8ff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(124,108,240,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#23203a';
      ctx.font = '800 ' + valueSize + 'px ' + POSTER_FONT;
      ctx.fillText(cells[i][1], cx + cellW / 2, y + h * 0.28);
      ctx.fillStyle = '#7b7896';
      ctx.font = '600 20px ' + POSTER_FONT;
      ctx.fillText(cells[i][0], cx + cellW / 2, y + h - 42);
    }
  }

  function drawPosterTrend(ctx, x, y, w, h, theme, title) {
    var d = dict();
    roundRect(ctx, x, y, w, h, 24);
    ctx.fillStyle = '#fbfaff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(124,108,240,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    var padL = 78;
    var padR = 30;
    var padTop = 86;
    var padBottom = 46;
    var plotL = x + padL;
    var plotR = x + w - padR;
    var plotW = plotR - plotL;
    var plotH = h - padTop - padBottom;
    var baseY = y + padTop + plotH;
    var step = plotW / 7;
    var barW = Math.min(46, step * 0.44);
    var maxPeak = 0;
    var keys = [];
    var peaks = [];
    var i;
    for (i = 6; i >= 0; i--) keys.push(shiftKey(state.today, -i));
    for (i = 0; i < keys.length; i++) {
      var pv = state.days[keys[i]] ? Number(state.days[keys[i]].peak) || 0 : 0;
      peaks.push(pv);
      if (pv > maxPeak) maxPeak = pv;
    }
    var scaleMax = Math.max(2000, Math.ceil(maxPeak / 1000) * 1000);
    if (title) {
      ctx.fillStyle = '#7b7896';
      ctx.font = '700 22px ' + POSTER_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(title, x + 26, y + 20);
    }
    // 图表单位
    ctx.fillStyle = '#a09cbb';
    ctx.font = '700 18px ' + POSTER_FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('RPM', plotR, y + 22);

    // 纵轴刻度与网格线：0 / 半程 / 满刻度
    var gridLevels = [0, 0.5, 1];
    for (i = 0; i < gridLevels.length; i++) {
      var level = gridLevels[i];
      var gy = baseY - level * plotH;
      ctx.beginPath();
      ctx.moveTo(plotL, gy);
      ctx.lineTo(plotR, gy);
      ctx.strokeStyle = level === 0 ? 'rgba(124,108,240,0.22)' : 'rgba(124,108,240,0.10)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#a09cbb';
      ctx.font = '600 18px ' + POSTER_FONT;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(num(Math.round(scaleMax * level)), plotL - 12, gy);
    }

    var pts = [];
    for (i = 0; i < 7; i++) {
      var peak = peaks[i];
      var bh = Math.max(6, clamp(peak / scaleMax, 0, 1) * plotH);
      var bx = plotL + step * i + (step - barW) / 2;
      var by = baseY - bh;
      roundRect(ctx, bx, by, barW, bh, 10);
      var bgrad = ctx.createLinearGradient(0, by, 0, by + bh);
      bgrad.addColorStop(0, theme[0]);
      bgrad.addColorStop(1, theme[2]);
      ctx.fillStyle = bgrad;
      ctx.fill();
      var cx = plotL + step * i + step / 2;
      pts.push([cx, by]);

      // 柱顶转速数值标注
      ctx.fillStyle = peak > 0 ? '#5b49d6' : '#b8b2d6';
      ctx.font = (peak > 0 ? '800 18px ' : '600 16px ') + POSTER_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(num(peak), cx, by - 9);

      var p = keys[i].split('-');
      var dow = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getDay();
      ctx.fillStyle = keys[i] === state.today ? '#5b49d6' : '#a09cbb';
      ctx.font = '600 20px ' + POSTER_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(d.weekdays[dow], cx, baseY + 12);
    }

    // 历史最佳曲线：把每日峰值柱顶连成折线
    ctx.beginPath();
    for (i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = '#5b49d6';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    for (i = 0; i < pts.length; i++) {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#5b49d6';
      ctx.stroke();
    }
  }

  function drawPosterQuote(ctx, W, H, quote) {
    var d = dict();
    ctx.fillStyle = '#5c5878';
    ctx.font = '600 30px ' + POSTER_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(quote, W / 2, H - 118);

    ctx.fillStyle = '#a09cbb';
    ctx.font = '600 22px ' + POSTER_FONT;
    ctx.fillText(d.posterLocal, W / 2, H - 76);
  }

  function drawPosterTierPill(ctx, W, xRight, y, tier) {
    var tierText = tierLabel(tier);
    ctx.font = '700 26px ' + POSTER_FONT;
    var pillW = ctx.measureText(tierText).width + 52;
    var px = xRight - pillW;
    roundRect(ctx, px, y, pillW, 54, 27);
    ctx.fillStyle = tier === 'melt'
      ? 'rgba(231,154,52,0.16)'
      : tier === 'over' ? 'rgba(226,102,138,0.14)' : 'rgba(124,108,240,0.12)';
    ctx.fill();
    ctx.fillStyle = tier === 'melt' ? '#a86a15' : tier === 'over' ? '#bf476b' : '#5b49d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tierText, px + pillW / 2, y + 27);
  }

  function drawPosterPeakBlock(ctx, W, d, day) {
    ctx.fillStyle = '#7b7896';
    ctx.font = '600 26px ' + POSTER_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(d.posterToday, 116, 268);

    var peakText = num(day.peak);
    ctx.fillStyle = '#5b49d6';
    ctx.font = '800 118px ' + POSTER_FONT;
    ctx.textBaseline = 'alphabetic';
    var peakW = ctx.measureText(peakText).width;
    ctx.fillText(peakText, 116, 400);

    ctx.fillStyle = '#7b7896';
    ctx.font = '800 30px ' + POSTER_FONT;
    ctx.fillText('RPM', 116 + peakW + 14, 398);
    drawPosterTierPill(ctx, W, W - 116, 318, tierOf(state.best || day.peak));
  }

  function buildPosterSimple() {
    var d = dict();
    var day = ensureDay();
    var W = 1080;
    var H = 1080;
    var init = initPosterCanvas(W, H);
    var ctx = init.ctx;
    drawPosterHeader(ctx, W, d.posterTitle, state.today);
    drawPosterPeakBlock(ctx, W, d, day);
    drawPosterMetrics(ctx, 116, 440, W - 232, 116, [
      [d.posterTurns, num(Math.floor(day.turns))],
      [d.posterFlicks, num(day.flicks)],
      [d.posterBest, num(state.best)]
    ]);
    drawPosterTrend(ctx, 116, 594, W - 232, 300, init.theme, d.posterTrendTitle);
    drawPosterQuote(ctx, W, H, posterQuote());
    return Promise.resolve(init.canvas.toDataURL('image/png'));
  }

  function buildPosterWeek() {
    var d = dict();
    var day = ensureDay();
    var W = 1080;
    var H = 1620;
    var init = initPosterCanvas(W, H);
    var ctx = init.ctx;
    drawPosterHeader(ctx, W, d.posterWeekTitle, fmt(d.posterWeekRange, { start: shiftKey(state.today, -6), end: state.today }));
    var week = summarizeDays(state.days, state.today, 7);
    var month = summarizeDays(state.days, state.today, 30);
    var streak = calcGoalStreak(state.days, state.today, DAILY_GOAL_TURNS);
    drawPosterMetrics(ctx, 116, 276, W - 232, 132, [
      [d.posterWeekTurns, num(Math.floor(week.turns))],
      [d.posterWeekFlicks, num(week.flicks)],
      [d.posterWeekPeak, num(week.peak)],
      [d.posterStreakLabel, String(streak)]
    ]);
    drawPosterTrend(ctx, 116, 448, W - 232, 500, init.theme, d.posterTrendTitle);

    var achvCount = 0;
    for (var i = 0; i < ACHIEVEMENTS.length; i++) if (state.achievements[ACHIEVEMENTS[i].id]) achvCount++;
    var todayDone = state.challengeDays[state.today];
    var challengeText = fmt(d.posterChallenge, {
      status: todayDone && todayDone.won ? d.posterChallengeDone : d.posterChallengeTodo
    });
    var rows = [
      [d.achievementsTitle, fmt(d.posterAchv, { a: achvCount, b: ACHIEVEMENTS.length })],
      [d.challengeTitle, challengeText],
      [d.posterToday, fmt(d.peakAtLabel, { r: num(day.peak) + ' RPM', t: day.peakAt || '--:--' })],
      [d.monthPeak, num(month.peak) + ' RPM']
    ];
    var bx = 116;
    var by = 986;
    var bw = W - 232;
    var bh = 356;
    roundRect(ctx, bx, by, bw, bh, 26);
    ctx.fillStyle = '#faf8ff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(124,108,240,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (var r = 0; r < rows.length; r++) {
      var ry = by + 36 + r * 58;
      ctx.fillStyle = '#7b7896';
      ctx.font = '600 24px ' + POSTER_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rows[r][0], bx + 32, ry + 12);
      ctx.fillStyle = '#23203a';
      ctx.font = '800 26px ' + POSTER_FONT;
      ctx.textAlign = 'right';
      ctx.fillText(rows[r][1], bx + bw - 32, ry + 12);
    }
    // 徽章图标条：最多画 10 枚已解锁图标，其余用 +N 表示
    var iconX = bx + 32;
    var iconY = by + bh - 58;
    var shownIcons = 0;
    for (var a = 0; a < ACHIEVEMENTS.length && shownIcons < 10; a++) {
      if (!state.achievements[ACHIEVEMENTS[a].id]) continue;
      ctx.fillStyle = '#23203a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '34px ' + POSTER_FONT;
      ctx.fillText(ACHIEVEMENTS[a].icon, iconX + shownIcons * 52 + 15, iconY);
      shownIcons++;
    }
    if (achvCount > shownIcons) {
      ctx.fillStyle = '#7b7896';
      ctx.font = '700 22px ' + POSTER_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('+' + (achvCount - shownIcons), iconX + shownIcons * 52 + 4, iconY);
    }
    drawPosterQuote(ctx, W, H, posterQuote());
    return Promise.resolve(init.canvas.toDataURL('image/png'));
  }

  function buildPoster() {
    var template = state.prefs.poster || 'cat';
    if (template === 'simple') return buildPosterSimple();
    if (template === 'week') return buildPosterWeek();
    return buildPosterCat();
  }

  function exportPoster(save) {
    var d = dict();
    buildPoster()
      .then(function (dataUrl) {
        var image = window.KuroSkill && window.KuroSkill.image;
        var method = image && (save ? image.savePng : image.copyPng);
        if (typeof method !== 'function') {
          showToast(save ? d.saveFail : d.copyFail);
          return null;
        }
        if (!save) {
          return method.call(image, dataUrl).then(function () {
            showToast(d.copied);
          });
        }
        var fname = 'KuroCat-Spinner-' + state.today + '.png';
        return method.call(image, dataUrl, fname).then(function (res) {
          showToast(res && res.path ? fmt(d.saved, { path: res.path }) : fmt(d.saved, { path: fname }));
        });
      })
      .catch(function () {
        showToast(save ? dict().saveFail : dict().copyFail);
      });
  }

  /* ---------- 启动 ---------- */

  function detectLang(init) {
    var loc = '';
    if (init && typeof init.locale === 'string') loc = init.locale;
    else if (navigator && navigator.language) loc = navigator.language;
    return String(loc || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  }

  function bindEvents() {
    var spinner = $('spinner');
    spinner.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('resize', placeSpinner);

    $('cat-bubble').addEventListener('click', function () {
      renderBubble(true);
    });

    $('btn-challenge').addEventListener('click', startChallenge);

    $('chk-sound').addEventListener('change', function (ev) {
      state.prefs.sound = !!ev.target.checked;
      saveStore();
      if (state.prefs.sound) {
        ensureAudio();
        updateSound(true);
      } else {
        updateSound(true);
      }
    });

    $('btn-settings').addEventListener('click', function () {
      if (state.achvOpen) {
        state.achvOpen = false;
        state.detailsOpen = true;
      } else {
        state.detailsOpen = !state.detailsOpen;
      }
      renderAll();
    });

    $('btn-achv-more').addEventListener('click', function () {
      state.achvOpen = true;
      state.achvFilter = 'all';
      renderAll();
    });

    $('achv-page-tabs').addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
      if (!btn) return;
      var cat = btn.getAttribute('data-cat');
      if (!cat) return;
      state.achvFilter = cat;
      renderAchvPage();
    });

    $('btn-details').addEventListener('click', function () {
      state.detailsOpen = true;
      renderAll();
    });

    $('chk-bubble').addEventListener('change', function (ev) {
      state.prefs.bubble = !!ev.target.checked;
      if (!state.prefs.bubble) dismissBubble();
      saveStore();
    });

    $('chk-sway').addEventListener('change', function (ev) {
      state.prefs.sway = !!ev.target.checked;
      saveStore();
      renderSpeed();
    });

    $('chk-dock').addEventListener('change', function (ev) {
      state.prefs.dock = !!ev.target.checked;
      saveStore();
      renderDockRow();
      if (!state.prefs.dock) {
        clearDock();
      } else {
        state.lastDockAt = 0;
        updateDock(true);
      }
    });

    $('btn-copy').addEventListener('click', function () {
      exportPoster(false);
    });
    $('btn-save').addEventListener('click', function () {
      exportPoster(true);
    });
    $('btn-reset-today').addEventListener('click', resetToday);
    $('btn-clear-history').addEventListener('click', clearHistory);

    // 面板被收起时接管物理步进，让 Dock 小条与头顶气泡继续跟着转速走
    document.addEventListener('visibilitychange', function () {
      var active = state.rpm > 0 || state.dragging || state.challenge.status === 'active' ||
        state.heat > 0 || state.overheated;
      if (document.visibilityState === 'hidden') {
        stopLoop();
        if (active) startBgLoop();
      } else {
        stopBgLoop();
        if (active) {
          startLoop();
          renderAll();
          placeSpinner();
        }
        updateDock(true);
      }
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      state.reducedMotion = !!mq.matches;
      var onMotionPref = function (ev) {
        state.reducedMotion = !!ev.matches;
        renderSpeed();
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMotionPref);
      else if (typeof mq.addListener === 'function') mq.addListener(onMotionPref);
    }

    // 只有真正关掉技能时才收拾桌面挂件
    window.addEventListener('beforeunload', function () {
      stopLoop();
      stopBgLoop();
      closeAudio();
      clearDock();
      dismissBubble();
    });
  }

  function seedDemo() {
    var day = ensureDay();
    day.turns = 326;
    day.flicks = 14;
    day.peak = 1140;
    day.peakAt = '14:05';
    day.hours[10] = [96, 4];
    day.hours[11] = [112, 5];
    day.hours[14] = [118, 5];
    state.turnsTotal = 1284;
    state.best = 1140;
    state.runs = [
      { t: '10:12', rpm: 640 },
      { t: '11:38', rpm: 880 },
      { t: '14:05', rpm: 1140 }
    ];
    var samples = [720, 700, 680, 540, 420, 620];
    for (var i = 6; i >= 1; i--) {
      state.days[shiftKey(state.today, -i)] = sanitizeDay({
        turns: samples[i - 1],
        flicks: 6 + i,
        peak: samples[i - 1] + 200,
        peakAt: '12:00',
        goalHit: false
      });
    }
  }

  function bootstrap() {
    state.today = todayKey();
    bindEvents();
    applyTheme();
    state.challenge = { status: 'idle', elapsed: 0, remain: 0, startTurns: 0, startFlicks: 0 };
    var todayChallenge = state.challengeDays[state.today];
    if (todayChallenge && todayChallenge.won) {
      state.challenge.status = 'success';
    }

    if (!window.KuroSkill) {
      state.lang = detectLang(null);
      applyTheme();
      seedDemo();
      checkAllAchievements(false);
      renderAll();
      renderBubble(true, dict().bubbles.stop[0]);
      applyAngle();
      placeSpinner();
      window.setTimeout(function () {
        showToast(dict().demoNote);
      }, 700);
      return;
    }

    state.host = true;
    window.KuroSkill.ready()
      .then(function (init) {
        state.ready = true;
        state.lang = detectLang(init);
        if (init && init.petMeta) state.petMeta = init.petMeta;
        return loadStore();
      })
      .then(function (raw) {
        applyStore(raw);
        ensureDay();
        state.flicksToday = ensureDay().flicks;
        var todayDone = state.challengeDays[state.today];
        if (todayDone && todayDone.won) state.challenge.status = 'success';
        applyOutfit();
        checkAllAchievements(false);
        applyTheme();
        renderAll();
        renderBubble(true, dict().bubbles.stop[0]);
        applyAngle();
        updateDock(true);
        if (state.migratedFromLegacy) saveStore();
        return captureCat();
      })
      .then(function () {
        if (window.KuroSkill.on) {
          window.KuroSkill.on('pet-changed', function () {
            captureCat();
          });
        }
      })
      .catch(function () {
        renderAll();
        placeSpinner();
        applyAngle();
      });
  }

  // 纯函数导出：Node 单测直接 require 本文件时只暴露核心算法，不启动 DOM
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      constants: {
        STORE_KEY: STORE_KEY,
        LEGACY_STORE_KEYS: LEGACY_STORE_KEYS,
        STORE_VERSION: STORE_VERSION,
        MAX_RPM: MAX_RPM,
        TIER_STEADY: TIER_STEADY,
        TIER_FAST: TIER_FAST,
        TIER_OVER: TIER_OVER,
        TIER_MELT: TIER_MELT,
        DRAG_SAMPLE_WINDOW: DRAG_SAMPLE_WINDOW,
        DRAG_IDLE_TIMEOUT: DRAG_IDLE_TIMEOUT,
        DRAG_MAX_SPEED: DRAG_MAX_SPEED,
        DAILY_GOAL_TURNS: DAILY_GOAL_TURNS,
        OVERHEAT_CAP_RPM: OVERHEAT_CAP_RPM,
        HEAT_BUILD_RATE: HEAT_BUILD_RATE,
        HEAT_COOL_RATE: HEAT_COOL_RATE,
        FRICTION: FRICTION,
        CHALLENGE_POOL: CHALLENGE_POOL,
        OUTFITS: OUTFITS
      },
      clamp: clamp,
      visualStep: visualStep,
      tierOf: tierOf,
      tierRank: tierRank,
      dragSpeedFromSamples: dragSpeedFromSamples,
      appendDragSample: appendDragSample,
      mapDragSpeedToRpm: mapDragSpeedToRpm,
      easeRpmToTarget: easeRpmToTarget,
      applyFrictionDecay: applyFrictionDecay,
      stepOverheat: stepOverheat,
      finishDrag: finishDrag,
      calcGoalStreak: calcGoalStreak,
      calcActiveStreak: calcActiveStreak,
      challengeForDay: challengeForDay,
      outfitUnlocked: outfitUnlocked,
      unlockedOutfitIds: unlockedOutfitIds,
      summarizeDays: summarizeDays,
      sanitizeDay: sanitizeDay,
      createEmptyDay: createEmptyDay,
      normalizePrefs: normalizePrefs,
      migrateStore: migrateStore,
      achievementIdsFor: achievementIdsFor,
      achievements: ACHIEVEMENTS
    };
    return;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
