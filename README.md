# 微光地牢 · Weiguang Dungeon

> 零构建、纯 Canvas 的像素风俯视角动作小游戏。v0.2 公开试玩版（Beta），不是正式版。

[在线试玩](https://kirto-asuna.github.io/weiguang-dungeon/) · [问题反馈](https://github.com/kirto-asuna/weiguang-dungeon/issues) · [v0.2 变更](docs/v0.2-迭代说明.md) · [AI 协作记录](docs/AI协作记录.md) · [上线评审](docs/ai/workbuddy-v0.2-上线评审.md)

> **发布状态：公开试玩版（Beta）。** WorkBuddy 的 Go/No-Go 复核结论是：对“称正式版”投 No-Go，只宜标为公开试玩版 / Beta。线上版已通过自动烟测；真人试玩、跨浏览器与音频听感仍待补，详见[AI 协作记录](docs/AI协作记录.md)。

<p align="center">
  <img src="screenshots/01-title.png" width="49%" alt="标题画面">
  <img src="screenshots/03-combat-room.png" width="49%" alt="战斗房间">
  <img src="screenshots/06-upgrade.png" width="49%" alt="祭坛三选一">
  <img src="screenshots/09-boss-phase2.png" width="49%" alt="Boss 二阶段">
</p>

## 立即游玩

- **在线版**：打开 <https://kirto-asuna.github.io/weiguang-dungeon/>。
- **离线版**：下载仓库后双击 `index.html`；无需构建、无需安装依赖。推荐桌面版 Edge / Chrome，按 `F11` 全屏。
- 一局约 **2～5 分钟**，共 6 个房间；失败或通关后可在两次点击内重开。

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | `WASD` 或方向键 |
| 瞄准 | 鼠标 |
| 施法 | 鼠标左键（按住连发） |
| 冲刺 | `空格`（带无敌帧） |
| 互动 / 开箱 | `E` |
| 切换武器 | `Q` |
| 暂停 | `Esc` |
| 静音 | `M` |

## 一局流程

| 房间 | 内容 |
| --- | --- |
| 1 · 遗迹入口 | 起始房；初次使用传送门有 3 秒冷却 |
| 2 · 史莱姆巢穴 | 4 只史莱姆，清场后传送门开启 |
| 3 · 蝠影回廊 | 2 只史莱姆 + 4 只蝠，清场后传送门开启 |
| 4 · 星屑宝库 | 按 `E` 开宝箱获得星屑霰弹；开箱后传送门开启 |
| 5 · 微光祭坛 | 进入回复 1 点生命；从 6 个祝福中三选一（唯一池）；选择后传送门开启 |
| 6 · 深渊王座 | 240 HP 双阶段 Boss；半血触发 0.9 秒狂暴预警，随后召唤小怪；击败后通关 |

## 内容

- **武器**：微光法杖（中距离稳定单发）、星屑霰弹（近距离五连爆发）。
- **普通敌人**：史莱姆、蝠；**Boss**：深渊看守。
- **升级池（6 选 3，不重复）**：

| 升级 | 效果 |
| --- | --- |
| 强健 | 生命上限 +2，并回复 2 点生命 |
| 奥能 | 所有伤害提高 25% |
| 迅捷 | 攻击间隔缩短 20% |
| 轻盈 | 冲刺冷却缩短 25% |
| 汲血锋刃 | 每命中敌人 6 次，回复 1 点生命 |
| 濒死疾走 | 受击后 2 秒内，移动速度提高 30% |

- 程序化音效与 BGM；最佳通关时间与静音状态保存在浏览器本地。
- 自动缩放至整数倍，保持像素质感。

## v0.2 有什么新东西

1. **AI 提议并落地的两项升级**：汲血锋刃、濒死疾走，升级池由 4 项扩到 6 项。
2. **Boss 狂暴前摇**：Boss 在半血时进入 0.9 秒预警（文字 + 屏幕闪光），预警期间不会受伤，预警结束才进入二阶段，避免“半血瞬间暴毙”。
3. **豆包生成的标题背景**：`assets/title-bg.svg`，在半透明标题面板下方显示；适配整数缩放。
4. **文案**：Boss 狂暴预警“首领狂暴了，保持走位！”来自豆包建议。
5. **自动化验证扩展**：41 项检查覆盖 v0.2 新机制；详见下方。
6. **发布状态与许可**：按 WorkBuddy 上线评审改为“公开试玩版（Beta）”，补充 MIT 代码许可证；标题标签同步改为“公开试玩版 · v0.2”。

## AI 怎么参与了这个版本

| 角色 | 参与内容 | 产物 |
| --- | --- | --- |
| DeepSeek 编程智能体 | 代码实现、测试、集成、文档 | `src/`、`tools/`、本仓库文档 |
| WorkBuddy | 以 PM/QA 视角给出 v0.2 范围、风险和 12 项上线检查；发布前 Go/No-Go 复核（结论：仅标公开试玩版 / Beta） | [建议原文](docs/ai/workbuddy-v0.2-建议原文.md)、[上线评审](docs/ai/workbuddy-v0.2-上线评审.md)、[AI 协作记录](docs/AI协作记录.md) |
| 豆包 | 生成标题背景 SVG；为两项新升级起名；给出 Boss 预警文案；由于图片额度已用完，本次未生成位图 | [原文](docs/ai/doubao-v0.2-SVG与文案原文.md) |

所有 AI 输出均经过筛选、改写或测试后才进入仓库；未直接采纳的内容也记录在 `docs/AI协作记录.md` 中。WorkBuddy 与豆包的实际操作过程见该记录。

## 验证

仓库内自带零依赖烟测（需要 Node.js 22+、本机 Edge；使用 Node 24 验证）。

本地：

```powershell
node tools/smoke-test.mjs
```

线上（对 GitHub Pages 做冷启动与全流程检查）：

```powershell
$env:TEST_URL = 'https://kirto-asuna.github.io/weiguang-dungeon/'
node tools/smoke-test.mjs
```

烟测会启动无界面 Edge、以 `?debug=1` 打开游戏并自动验证：标题/暂停/失败/通关、真实鼠标瞄准与射击、冲刺、宝箱、三选一、清房、Boss 两阶段、重开、刷新后最佳时间，以及 v0.2 的 Boss 预警、预警免疫、升级池、汲血锋刃和濒死疾走。2026-12-29 本地与线上各执行一次，均 **41 项 PASS，exit 0**；无 JavaScript 异常、控制台错误或 HTTP ≥400 响应。测试同时刷新 `screenshots/` 下的 12 张图。

## 已知限制

- 还没有完成真人多局试玩；自动烟测只能保证流程与机制，不代表难度与手感合适。
- 自动化仅在 Edge 上跑过；Firefox / Safari 未验证，触屏与手柄不支持。
- 自动测试不验证扬声器听感；音效由程序生成。
- 只有最佳通关时间与静音设置会持久化；局内进度刷新即丢失。
- 豆包图片生成额度已用完，所以本次没有位图美术产物；标题画面使用的是豆包生成的 SVG 代码背景。
- 代码、文档与项目自制内容采用 MIT License（见 `LICENSE`）；Kenney 素材为 CC0。AI 生成内容仍可能受各平台条款约束，详见 `CREDITS.md`。

## 目录结构

```text
weiguang-dungeon/
├─ index.html
├─ LICENSE             # MIT（代码/文档）
├─ .github/ISSUE_TEMPLATE/  # 试玩反馈表单
├─ src/
│  ├─ game.js          # 全部玩法逻辑（经典脚本，无打包）
│  └─ style.css        # 界面与 HUD 样式
├─ assets/
│  ├─ tilemap_packed.png
│  ├─ LICENSE-kenney-tiny-dungeon.txt
│  ├─ title-bg.svg     # 豆包生成的标题背景
│  └─ icons/           # 自制 16×16 升级图标
├─ screenshots/        # 自动烟测生成的 12 张验收图
├─ tools/
│  └─ smoke-test.mjs   # 自带 CDP 烟测，零 npm 依赖
├─ docs/
│  ├─ AI协作记录.md
│  ├─ v0.2-迭代说明.md
│  └─ ai/              # WorkBuddy / 豆包对话原文与上线评审
├─ CREDITS.md
└─ README.md
```

## 下一步

1. **真人 ≥10 局试玩**：记录通关率（目标 30–50%）、死亡点与手感评分，重点测试汲血锋刃、濒死疾走与 Boss 0.9 秒预警。
2. **跨浏览器与音频**：在 Chrome / Firefox / Safari 和真实扬声器上检查 60fps、自动播放、静音、削波与听感；移动端当前不支持，会在说明中标注“仅桌面键鼠”。
3. 收集反馈后再决定是否加入豆包建议的“受击反弹伤害”第三项升级与新远程敌人；满足上述条件后再从“公开试玩版（Beta）”转为正式版。
4. 试玩反馈请直接提交到 [Issues](https://github.com/kirto-asuna/weiguang-dungeon/issues/new/choose)。

素材与 AI 贡献的完整署名见 [CREDITS.md](CREDITS.md)。
