# KuroCat Skills API v3 开发者文档（桌面互动玩具 + 双猫联机共玩）

> 适用客户端版本：**KuroCat `v5.2.7+`**
> 两个官方开源参考实现：
> - 桌面互动玩具范例：[`skills/laser-pointer-toy`](../skills/laser-pointer-toy)（`KCS-LASER-TOY` · 激光笔逗猫）
> - 联机共玩范例：[`skills/coop-gomoku`](../skills/coop-gomoku)（`KCS-COOP-GOMOKU` · 双猫联机五子棋）

---

## 1. 权限清单（`apiVersion: 3` 新增 5 项）

| 权限名 | 用途 | 核心安全边界 |
| --- | --- | --- |
| `pet.stage` | 申请独占桌面舞台、查询鼠标/窗口/屏幕坐标、平滑移动小猫窗口 | 坐标强制裁剪在屏幕工作区内；`Esc` / 输密码 / 切模式瞬间强退并归位 |
| `pet.pose` | 驱动 2D/3D/社区皮肤猫咪眼神、朝向、预设动作与连续程序化姿态 | 全部数值通道宿主侧安全裁剪；500ms 无心跳自动看门狗淡出归零 |
| `pet.overlay` | 宿主安全透明层投射光标道具（`laser`/`feather`/`butterfly`/`yarn`/`fish`）+ 漫画特效 | **绝不隐藏或修改系统光标**；窗口关闭或输密码时 Rust 内核秒撤 |
| `pet.events` | 订阅脱敏敲键节奏脉冲（`{ hand: 'L'|'R', zone: 0..3 }`）、摸猫/喂零食事件、密码框隐私状态变化 | **零按键字符、零密码内容**；密码框聚焦时停止派发 |
| `visit.coop` | 通过宿主串门通道发起联机邀请、收发双人游戏同步包 | 沙箱内仍严格禁用 `WebSocket`/`fetch`；单包 `<= 4096 B`、`<= 20 msg/s`；陌生人房禁止夹带自由文本；`pluginId` 由宿主锁定防冒充 |

---

## 2. 迷你交互模式（`window.mode = "interactive"`）

桌面互动玩具可在 `manifest.json` 中声明：

```json
"window": {
  "mode": "interactive",
  "width": 340,
  "height": 46,
  "resizable": false
}
```

宿主会自动以置顶透明迷你胶囊运行，并提供不可被技能隐藏/伪造的 **`Esc 退出`** 按钮，让玩家无遮挡在桌面上和猫互动。

---

## 3. JavaScript SDK 速查（`window.KuroSkill`）

### 3.1 舞台控制（`pet.stage`）

```js
await KuroSkill.stage.acquire({ restoreOnRelease: true, hidePeripherals: true });
const st = await KuroSkill.stage.getScreenState();
// { cursorX, cursorY, winX, winY, winW, winH, monitorLeft, monitorTop, monitorRight, monitorBottom, scaleFactor }
await KuroSkill.stage.moveTo(x, y);
await KuroSkill.stage.release();
```

### 3.2 姿态与动作（`pet.pose`）

```js
await KuroSkill.pet.setLookAt(nx, ny); // -1..1
await KuroSkill.pet.setFacing(-1);     // -1 左 | 1 右
await KuroSkill.pet.playMotion('stalk', { facing: 1, progress: 0.6, gazeX: 0.5, gazeYUp: 0.2, velX: 0, velY: 0 });
// 预设: 'watch' | 'stalk' | 'creep' | 'pounce' | 'chase' | 'skid' | 'bonk' | 'catch' | 'celebrate' | 'idle'
await KuroSkill.pet.setPose({ torsoRumpLift: 0.4, airplaneEars: 0.7, rootRoll: 0.15 });
await KuroSkill.pet.clearPose();
```

### 3.3 桌面道具与漫画特效（`pet.overlay`）

```js
await KuroSkill.overlay.setCursorProp({ style: 'laser', color: '#ff2e63', size: 22 });
// style: 'laser' | 'feather' | 'butterfly' | 'yarn' | 'fish'
await KuroSkill.overlay.spawnVfx({ kind: 'heart', x: 0.5, y: 0.35, color: '#fb7185' });
// kind: 'spark' | 'sweat' | 'exclamation' | 'question' | 'dust' | 'bonk' | 'heart' | 'star'
await KuroSkill.overlay.clearCursorProp();
```

### 3.4 脱敏事件订阅（`pet.events`）

```js
KuroSkill.pet.on('keyPulse', ({ hand, zone, ts }) => { /* 'L'|'R', 0..3 */ });
KuroSkill.pet.on('interact', ({ zone, extra, ts }) => { /* 'head'|'chin'|'nose'|'tail'|'treat' */ });
KuroSkill.pet.on('privacyChanged', ({ active }) => { /* 输密码时自动暂停 */ });
KuroSkill.on('stageReleased', ({ reason }) => { /* Esc 或切模式强退回调 */ });
```

### 3.5 双猫联机共玩（`visit.coop`）

```js
const room = await KuroSkill.visit.getRoom();
// null 或 { roomId, role: 'host'|'guest', peer: { uid, nick, breed }, freeChatUnlocked, anonymous }

await KuroSkill.visit.invite({ mode: 'gomoku15' }); // 对方未安装时会自动弹出「一键安全安装并加入」！
await KuroSkill.visit.acceptInvite();
await KuroSkill.visit.declineInvite();
await KuroSkill.visit.cancelInvite();
await KuroSkill.visit.send({ t: 'move', x: 7, y: 7, seq: 1 }); // <= 4KB, <= 20/s
await KuroSkill.visit.exit('finished');

KuroSkill.visit.on('roomChanged', (nextRoom) => {});
KuroSkill.visit.on('invite', (ev) => {});
KuroSkill.visit.on('inviteReply', ({ accept }) => {});
KuroSkill.visit.on('inviteCancel', () => {});
KuroSkill.visit.on('msg', (payload) => {});
KuroSkill.visit.on('exit', () => {});
KuroSkill.visit.on('error', ({ code, msg }) => {});
```

> **陌生人房间防私聊规范**：当 `room.freeChatUnlocked === false` 时，中继服务器会拦截任何长字符串、中文句子、URL、连续 6 位以上数字等夹带私聊文本（返回 `PLUGIN_STRANGER_TEXT_BLOCKED`）。请务必在陌生人房间只发送数字、布尔值、坐标数组及短英文枚举标识符（如 `id: "nice"`）；需要打字聊天时仅在 `room.freeChatUnlocked === true` 时开启。

---

## 4. 三层本地开发与联机自测工具链

开发者**不需要两台电脑、不需要服务器、不需要发布上线**即可完成全链路调试：

1. **Tier 1 · 浏览器双开模拟器（秒开热重载）**
   ```bash
   npm run dev -- coop-gomoku
   # 或调试桌面互动玩具：
   npm run dev -- laser-pointer-toy
   ```
   内置 **Host / Guest 双窗口** + **虚拟桌面画布**，实时复刻 4KB / 20Hz / 陌生人防私聊校验、延迟（0/80/250ms）与断线模拟。
2. **Tier 2 · 桌面端本地目录侧载 + 同进程双开回环**
   - 命令行启动：`KuroCat.exe --dev-skill D:\path\to\my-skill`
   - 或在右键菜单「互动 → `+ 添加技能`」输入框直接粘贴本地技能目录路径即可加载（带热重载按钮）！
   - 含 `visit.coop` 权限的技能可在开发者顶栏或抽屉一键点 **「双开测试」**，自动同进程弹出 Host + Guest 双窗口实测联机。
3. **Tier 3 · 跨机真实中继联调**
   - 两位互加好友的开发者在各自机器加载同名本地目录（宿主自动分配 `dev:<id>` 前缀），在真实串门房间内即可跨公网中继实测（中继服务器仅对互加好友房间放行 `dev:*` 前缀）。
