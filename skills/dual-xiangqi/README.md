# 双猫象棋 · Dual-Cat Xiangqi (`dual-xiangqi` · `KCS-DUAL-XIANGQI`)

> 作者 **鹿台阁** · MIT 开源 · 适配 **KuroCat Skills API v3.1**（客户端 `v5.2.7+`）· 纯本地沙箱运行，零外网直连。

一只猫执红、一只猫执黑，在标准 9×10 中国象棋盘上真刀真枪下一局。落子瞬间，是**你自己的猫爪贴图**从自己这一侧伸到交叉点。

## 功能亮点 · Features

- **完整中国象棋规则**：马腿、象眼、炮架、过河兵、九宫限制、将帅照面全部实现；自动判定将军、将死、困毙无着、三次重复局面与 60 回合自然限着。
- **标准中文记谱**：红方用汉字、黑方用阿拉伯数字，同名子自动以「前 / 后」区分，例如 `炮二平五`、`马8进7`、`前兵进一`。
- **真实猫爪落子**：读取双方 `avatarDataUrl` 头像与 `pawDataUrl` 猫爪手臂贴图，自己的爪从下方向上、对手的爪从上方向下，落点精确贴合交叉点；无贴图时回退为手绘肉球。
- **联机对弈体验**：90ms 对手悬停预览环、双方得子数、上一步落点角标；支持双向悔棋协商、求和、认输、换先再来一局，断线重连自动重同步棋局。
- **陌生人房 100% 合规**：所有数据包仅含短 ASCII 键名与 `0~89` 整数坐标，零自由文本；文字互动走宿主官方 6 条预设气泡，好友房解锁后才出现自由输入框。
- **单人 AI 陪练**：未进入串门房间时随时开练，内置迭代加深 Alpha-Beta（带静态搜索），首手约 0.1~0.6 s 内出招。
- **本地战绩**：胜负和与静音开关写入本技能 512 KB 隔离存储，上报体积远低于上限。

## 权限说明 · Permissions

| 权限 | 用途 | 边界 |
| --- | --- | --- |
| `visit.coop` | 收发落子坐标、悬停位置、悔棋/求和/重开等短 ASCII 指令；发起一键邀请与好友申请 | 单包 < 4 KB、≤ 20 msg/s；坐标悬停节流约 11 Hz；**陌生人房零自由文本** |
| `pet.meta` | 读取猫咪昵称、品种、`avatarDataUrl` 头像、`pawDataUrl` 猫爪贴图 | 只读，仅用于界面绘制 |
| `pet.react` | 胜负时触发 `cheer` / `curious` 反应与提示音 | 遵守宿主 1200ms / 800ms 限流与全局静音 |
| `storage.local` | 保存累计胜负和、静音开关 | 单键 JSON，512 KB 上限内 |

未申请 `pet.stage`、`pet.pose`、`pet.overlay`、`pet.events`、`pet.rhythm` 等任何多余权限。

## 联机协议 · Wire protocol

陌生人房全链路只传数字与短枚举，字段名均为 ≤ 4 字符 ASCII：

| 指令 | 载荷示例 | 含义 |
| --- | --- | --- |
| `xq_sync` | `{ t:'xq_sync', s:1, m:[84,67, ...], n:0 }` | 房主下发执子方与完整着法串（超长局改发 90 字符棋盘串 `k`） |
| `xq_mv` | `{ t:'xq_mv', f:84, d:67, n:12 }` | 第 `n` 手从 `f` 走到 `d`（`f/d` 为 `row*9+col`） |
| `xq_hov` | `{ t:'xq_hov', i:40 }` | 对手悬停格（`-1` 为离开） |
| `xq_undo_req` / `xq_undo_res` | `{ t:'xq_undo_req', n:10 }` / `{ ok:1, n:10 }` | 悔棋协商 |
| `xq_draw_req` / `xq_draw_res` | `{ ok:0 }` | 求和协商 |
| `xq_rematch_req` / `xq_rematch_res` | `{ ok:1 }` | 再来一局（房主换先并重新下发 `xq_sync`） |
| `xq_resign` / `xq_need` / `xq_exit` | `{}` | 认输 / 请求重同步 / 离开对局 |

## 本地自测 · Local dev

```bash
# 浏览器双开联机模拟器（含陌生人防私聊校验、延迟与断线模拟）
npm run dev -- dual-xiangqi

# 或让桌面端直接加载本地目录
KuroCat.exe --dev-skill ./skills/dual-xiangqi

# 提交前校验（两条都要 0 报错）
node scripts/build-skills.mjs --check
npm run build
```

规则内核可脱离界面单测：`node --check` 之外，`xiangqi-engine.js` 末尾导出 CommonJS，可直接在 Node 中跑 perft（44 / 1920 / 79666）与规则特例。

## 文件结构 · Layout

```
skills/dual-xiangqi/
├── manifest.json        # schemaVersion 1 / apiVersion 3 / minClientVersion 5.2.7 / category coop
├── icon.svg             # 标准象棋「帥」棋子图标
├── index.html           # 棋盘画布 + 双猫席位 + 操作栏
├── style.css            # 宣纸木纹 + 朱砂红／墨黑配色
├── xiangqi-engine.js    # 规则引擎、中文记谱、Alpha-Beta AI（无 DOM 依赖）
├── skill.js             # 宿主桥接、Canvas 绘制、猫爪动画、联机协议
└── README.md
```

## 致谢与许可 · Credits & License

- 玩法、规则引擎、界面与联机协议由 **鹿台阁** 独立实现。
- 参考官方文档 [`docs/API-V3.md`](../../docs/API-V3.md) 与社区范例 [`skills/dual-gomoku`](../dual-gomoku) 的桥接写法（真实头像/猫爪贴图、陌生人房合规校验、邀请与加好友流转）。
- 以 **MIT License** 发布，与本仓库一致。
