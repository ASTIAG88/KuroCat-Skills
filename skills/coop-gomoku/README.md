# 双猫联机五子棋 (`coop-gomoku` · `KCS-COOP-GOMOKU`)

官方开源的 **KuroCat Skills API v3 联机共玩参考范例**（需要 KuroCat `v5.2.7+`）。

## 展示的 API v3 联机能力

- **`visit.coop` 全链路**：在严格离线沙箱（零 `WebSocket` / 零 `fetch`）内通过 `KuroSkill.visit.*` 复用宿主已鉴权的串门长连接实现双人实时对战。
- **对方没装也能一键入局**：发出 `visit.invite(...)` 时自动携带官方技能码 `KCS-COOP-GOMOKU`，好友端点击邀请卡的「一键安装并加入」即可自动 SHA-256 安全校验安装并入局。
- **陌生人模式防私聊合规**：所有落子（`{ t: 'move', x, y, seq }`）、悔棋、重开与快捷表情（`{ t: 'emote', id: 'nice' }`）均为纯结构化字段与短标识符，100% 通过 `visit-relay-rs` 陌生人安全审计；仅在互加好友（`room.freeChatUnlocked === true`）后自动解锁自由短评框。
- **单人练手兜底 + 战报导出**：未进入串门房间时也能和本地猫咪 AI 对弈，胜利时触发桌面小猫欢呼并导出带猫咪实拍的 PNG 战报图。

## 本地双开测试（无需两台电脑）

```bash
# 方式 1：浏览器双窗口模拟器（自动校验 4KB/20Hz/陌生人防私聊）
npm run dev -- coop-gomoku

# 方式 2：桌面端右键技能抽屉点击「双开测试」，或在命令行加载
KuroCat.exe --dev-skill ./skills/coop-gomoku
```
