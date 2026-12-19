# 双猫五子棋 · Dual-Cat Gomoku (`dual-gomoku` · `KCS-DUAL-GOMOKU`)

> 社区开发者 **[@YuanXia119](https://github.com/YuanXia119)** 贡献（原始 PR：[qianyiai/KuroCat#323](https://github.com/qianyiai/KuroCat/pull/323)），已完整适配 **KuroCat Skills API v3** 联机共玩规范（适用客户端 `v5.2.7+`）。

## 功能亮点 · Features

- **温润木纹 15×15 棋盘**：高 DPI Canvas 木纹质感、天元星位、红点/手数编号与坐标自由切换、落子涟漪动画与五连金色高亮。
- **连珠禁手规则（可选）**：开局前可勾选「黑方禁手（三三 / 四四 / 长连）」，悬停禁手位实时标红叉提示，双端自动同步规则。
- **双猫自定义毛色 SVG 动态头像**：内置 7+ 种经典猫咪毛色配色（小黑猫、大橘猫、白团子、奶牛猫、三花猫、暹罗猫、布偶猫等），实时读取宿主猫咪品种与昵称，并根据局势（杀招、获胜、思考、快捷表情）动态切换眼神与腮红。
- **90ms 实时对手瞄准环 & 无死锁协商**：联机时实时显示对手鼠标悬停预览圈；支持防死锁的双向悔棋协商、换先再来一局协商、认输与紧凑状态重同步（`v_gomoku_state_sync`）。
- **陌生人房间全链路合规**：联机气泡仅传输短英文枚举（`hi` / `think` / `nice` / `gg`）并在本地映射猫语；所有数据包均控制在 1 KB 以内且零自由文本，100% 通过 `visit-relay-rs` 陌生人安全审查。
- **单人 AI 陪练 & 本地战绩**：未串门时随时可与内置猫咪 AI 对弈（支持偶数局 AI 执黑先手与禁手感知），获胜时触发桌面小猫欢呼并自动保存本地累计胜负记录。
- **一键邀请 & 对方免预装加入**：串门中点击顶部「🎮 邀请好友对弈」即可发起联机，即使好友尚未安装本技能，也会收到 SHA-256 安全校验的一键安装加入卡片。

## 本地双开自测 · Local Dev Testing

```bash
# 浏览器双窗口联机模拟器（自动校验 4KB / 20Hz / 陌生人防私聊规则）
npm run dev -- dual-gomoku

# 或通过 KuroCat 桌面端直接加载本地技能目录
KuroCat.exe --dev-skill ./skills/dual-gomoku
```

## 致谢 · Credits

- Core Gomoku engine, Renju forbidden-move checker, SVG cat avatar renderer, canvas board, Web Audio clacks, and real-time sync protocol by **[@YuanXia119](https://github.com/YuanXia119)** ([KuroCat PR #323](https://github.com/qianyiai/KuroCat/pull/323)).
- Packaged & bridged to **KuroCat Skills API v3** (`KCS-DUAL-GOMOKU`) under the MIT License.
