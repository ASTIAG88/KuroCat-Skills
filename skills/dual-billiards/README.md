# 双猫黑八 · Dual-Cat Billiards (`dual-billiards` · `KCS-DUAL-BILLIARDS`)

> 作者 **又一冬**，MIT License。适配 **KuroCat v5.2.7+ / Skills API v3.1** 的联机共玩技能：两只小猫串门时开一局回合制黑八，纯本地运行、零外网请求。

![category](https://img.shields.io/badge/category-coop-ff8b7a) ![api](https://img.shields.io/badge/API-v3.1-2f9a75) ![license](https://img.shields.io/badge/license-MIT-7a5cff)

## 功能亮点 · Features

- **真实猫咪上场**：通过 `visit.getRoom()` 读取双方 `avatarDataUrl` 与 `pawDataUrl`，头像直接进球员卡，猫爪贴图握住球杆；无 SDK 或单人练习时使用内置手绘猫爪与小臂，保证任何环境都不空窗。
- **完整黑八规则**：开球、开放球台、首颗合法进球定花色、连杆、犯规自由球、黑八胜负、开球黑八重摆一应俱全，不是“打进就赢”的简化版。
- **确定性物理**：固定 1/240 s 步长，摩擦、库边反弹、球球弹性碰撞、6 袋口吸附与防飞出兜底；双端用同一发球参数各自演算，再用 ≤300 B 快照校正，滚球过程不刷屏。
- **拉杆瞄准体验**：鼠标悬停实时瞄准显示预测线、幽灵球与走位切线，按住左键向后拉杆蓄力、松手出杆（右键/回推取消）；松手出杆，支持自由球拖放摆位。
- **单人 AI 陪练**：选球、选袋、路径遮挡与切角评分，带随机误差；没人串门时也能立刻开一局。
- **联机零自由文本**：`visit.send()` 只传短枚举与数值（`hi / rk / sh / ss / rs / em / ng / by`），陌生人房不会出现任何可输入的自由文本，气泡走 `visit.sendBubble({ presetId })` 预设表情。
- **3D 可爱动漫风**：奶油-蜜桃-薄荷配色、木质球台、绒布猫爪暗纹、径向渐变高光球体、发光头像环与弹性按钮，全部纯 CSS / Canvas / 内联 SVG 绘制。
- **一键邀请**：`visit.invite()` 发起邀请，对方未安装时由客户端完成安全校验与一键安装；支持加好友、表情、重新摆球、认输与断线重同步。

## 玩法与规则 · How to Play

1. 串门后点击顶部 **邀请好友**，对方接受即自动入局；也可点 **单人练习** 与 AI 对打。
2. 开球与瞄准：移动鼠标悬停即可实时瞄准并看到预测线与幽灵球，按住左键向**反方向**拉杆蓄力（力度环越满力量越大），松手出杆；右键或回推可取消。
3. 开球后球台为**开放状态**，双方均可先打任意花色；第一颗合法进袋的球决定己方花色（全色 1–7 / 花色 9–15）。
4. 合法进球可继续出杆；未进球或犯规则交换回合。
5. 犯规（白球落袋、未碰库、先碰对方花色、空杆）判自由球，对手可拖动白球摆位。
6. 清完己方 7 颗球后打进 8 号球获胜；提前打进 8 号球或打 8 时白球落袋判负。
7. 开球直接把 8 号球打袋不判负，自动重新摆球。

## 权限说明 · Permissions

| 权限 | 用途 |
| --- | --- |
| `visit.coop` | 读取串门房间、邀请好友、同步对局与发送预设气泡 |
| `pet.meta` | 读取双方昵称、头像、猫爪贴图与品种配色 |
| `pet.react` | 进球 / 获胜时让桌面小猫欢呼反应 |
| `storage.local` | 仅保存本地战绩 `db_stats_v1`（胜、负、静音），不写任何对局内容 |

> 不申请 `pet.stage`、不读取剪贴板、不访问文件系统；技能包内无 `fetch` / `WebSocket` / `eval` / `localStorage` / 外链脚本样式。

## 联机协议 · Protocol

| 类型 | 方向 | 说明 |
| --- | --- | --- |
| `hi` | 双向 | 握手，声明座位 |
| `rk` | 房主 → 客 | 开局 / 重摆：局号 + 随机种子 |
| `sh` | 射手 → 对方 | 出杆参数：角度、力度、杆序号 |
| `ss` | 双向 | 状态快照：16 颗球坐标、回合、花色、阶段（约 200 B） |
| `rs` | 双向 | 请求重同步 |
| `em` | 双向 | 预设表情枚举 |
| `ng` | 双向 | 再来一局协商 |
| `by` | 双向 | 离开 / 认输 |

- 单条消息 ≤ 4 KB，发送频率远低于 20 Hz（仅出杆、结算、重同步时发送）。
- 陌生人房只允许短枚举与数值，**零自由文本**；射手本地权威，对方以快照校正漂移。
- 断线后重连自动 `hi` + `rs`，由房主回发最新快照。

## 本地自测 · Local Development

```bash
# 浏览器双窗口联机模拟器（内置 4 KB / 20 Hz / 陌生人规则校验）
npm run dev -- dual-billiards

# 或让桌面端直接加载本地技能目录
KuroCat.exe --dev-skill ./skills/dual-billiards

# 构建与静态审计（禁用 API、图标、manifest、包体）
node scripts/build-skills.mjs --only=dual-billiards --check
npm run build
```

在线沙盒：<https://kurocat.org/skills/dev/>

## 文件结构 · Structure

```
skills/dual-billiards/
├── manifest.json   # schemaVersion 1 / apiVersion 3 / panel 940×742 / coop
├── icon.svg        # 8 号球 + 猫耳 + 球台
├── index.html      # 球员卡、球桌、邀请横幅、结算与规则弹窗
├── style.css       # 3D 可爱动漫风视觉与响应式
├── sfx.js          # Apache-2.0 实录台球撞击/击球/碰库/落袋离线无损采样
├── skill.js        # 规则 / 物理 / 渲染 / AI / 联机协议
└── README.md
```

- 包体 < 2 MB，本地存储 < 512 KB；`window.mode: "panel"`，最小面板 720×600。
- 无构建依赖、无第三方库、无网络请求，全部逻辑在 `skill.js` 内完成。

## 隐私 · Privacy

- 纯本地运行，不向任何服务器发送数据；联机数据只经过 KuroCat 的串门通道。
- 不记录按键内容，不读取聊天、文件或剪贴板。
- 本地只存胜负场次与静音开关，可随时在客户端清除技能数据。

## 许可 · License

MIT License © 2026 **又一冬**

欢迎提交 PR / Issue 一起把猫猫球房做得更好。

## 音效鸣谢
- 真实台球撞击 / 球杆击打 / 碰库 / 落袋采样改编自开源项目 [ekiefl/pooltool](https://github.com/ekiefl/pooltool)（Apache License 2.0），经 24 kHz 单声道无损 PCM 离线内联，全程零外网请求。
