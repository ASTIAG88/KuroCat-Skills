# 激光笔逗猫 (`laser-pointer-toy` · `KCS-LASER-TOY`)

官方开源的 **KuroCat Skills API v3 桌面互动玩具参考范例**（需要 KuroCat `v5.2.7+`）。

## 展示的 API v3 能力

- `window.mode = "interactive"`：以迷你胶囊悬浮条运行，宿主提供不可伪造的 **`Esc 退出`** 按钮。
- `pet.stage`：`KuroSkill.stage.acquire / getScreenState / moveTo / release` 独占舞台并平滑移动小猫窗口，退出自动归位。
- `pet.pose`：`KuroSkill.pet.playMotion('watch' | 'stalk' | 'pounce' | 'chase' | 'skid' | 'bonk' | 'catch')` 驱动全套 2D/3D 与社区皮肤角色动作。
- `pet.overlay`：`KuroSkill.overlay.setCursorProp({ style: 'laser' })` 在安全透明覆盖层投射发光小红点（绝不隐藏系统光标）+ `spawnVfx` 漫画特效。
- `pet.events`：监听脱敏敲键脉冲 `keyPulse` 触发霓虹加速模式，并在 `privacyChanged` / `stageReleased` 时自动暂停释放。

## 本地调试

```bash
# 方式 1：浏览器虚拟桌面舞台调试
npm run dev -- laser-pointer-toy

# 方式 2：直接加载到 KuroCat 桌面端实机调试
KuroCat.exe --dev-skill ./skills/laser-pointer-toy
```

## 隐私说明

100% 本地纯离线运行，零网络请求；绝不读取按键字符、剪贴板或密码框内容，密码框聚焦或按 `Esc` 时自动秒退归位。
