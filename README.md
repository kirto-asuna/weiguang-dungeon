# 微光地牢 · 单关 Boss Demo

> 零构建、纯 Canvas 的像素风俯视角动作小游戏。v0.3 把完整流程压缩为 **一个 Boss 房间**：清掉先遣怪、击败双阶段 Boss，然后重开。

[在线试玩](https://kirto-asuna.github.io/weiguang-dungeon/) · [问题反馈](https://github.com/kirto-asuna/weiguang-dungeon/issues) · [v0.3 说明](docs/v0.3-单关BossDemo.md) · [六房 v0.2 历史版](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)

<p align="center">
  <img src="screenshots/01-title.png" width="49%" alt="标题画面">
  <img src="screenshots/02-wave.png" width="49%" alt="开场先遣波">
  <img src="screenshots/03-boss.png" width="49%" alt="深渊看守登场">
  <img src="screenshots/04-boss-warning.png" width="49%" alt="Boss 狂暴预警">
</p>

## 立即游玩

- **在线版**：打开 <https://kirto-asuna.github.io/weiguang-dungeon/>。
- **离线版**：下载仓库后双击 `index.html`；无需构建、无需安装依赖。推荐桌面版 Edge / Chrome，按 `F11` 全屏。
- 一局约 **1～3 分钟**：先遣波 → Boss 两阶段 → 结算。失败或通关后可在两次点击内重开。
- 想玩回原来的六房完整流程，请查看标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)。

## 一局流程

1. **单房间 · 深渊王座**：开局 5 点生命，同时持有微光法杖与星屑霰弹。
2. **先遣波**：2 只史莱姆 + 2 只蝠；Boss 此时不会出现。
3. **Boss 入场**：先遣怪清空后约 0.9 秒，深渊看守登场。
4. **Boss 战**：240 HP；半血时进入 0.9 秒无敌狂暴预警，随后进入二阶段，弹幕更密并召唤 2 只史莱姆。
5. **结算**：击败 Boss 后短暂停顿并结算；通关时间取历史最佳。失败或通关后都可立即重开。

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | `WASD` 或方向键 |
| 瞄准 | 鼠标 |
| 施法 | 鼠标左键（按住连发） |
| 冲刺 | `空格`（带无敌帧） |
| 切换武器 | `Q` |
| 暂停 | `Esc` |
| 静音 | `M` |

## 这一版有什么

- **单房间 Boss 战**：场景加载即进入战斗，没有地图房间、传送门或跑图。
- **双武器开局**：微光法杖（中距离稳定单发）、星屑霰弹（近距离五连爆发），按 `Q` 切换。
- **敌人**：史莱姆、蝠、Boss 深渊看守；二阶段召唤 2 只史莱姆。
- **Boss 预警**：半血时 0.9 秒无敌前摇 + 屏幕提示，预警结束才进入二阶段。
- **其他**：程序化音效与 BGM；最佳通关时间与静音状态存于浏览器本地；整数倍缩放保持像素质感。
- **标题背景**：沿用 v0.2 的 `assets/title-bg.svg`。
- 原六房版的升级、宝箱、祭坛代码仍在 `src/game.js` 中，但不在本 Demo 主流程中启用；v0.2 的截图与功能说明见对应历史文档和标签。

## 验证

仓库自带零依赖烟测，需要 Node.js 22+ 和本机 Edge（使用无头 Edge + CDP）。

本地：

```powershell
node tools/smoke-test.mjs
```

线上（对 GitHub Pages 做冷启动与全流程检查）：

```powershell
$env:TEST_URL = 'https://kirto-asuna.github.io/weiguang-dungeon/'
node tools/smoke-test.mjs
```

烟测会打开 `?debug=1` 的页面，自动验证：标题与背景、开场先遣波、双武器开局、真实鼠标瞄准与射击击杀、移动/冲刺/切换武器、清波后 Boss 入场、Boss 狂暴预警与预警期间无敌、二阶段召唤、击败 Boss 通关、重开、暂停/恢复、失败页、关闭页面再打开后最佳时间保留，以及无 JavaScript 异常、控制台错误或 HTTP ≥400 响应。

2026-12-29 本地与 GitHub Pages 线上各运行一次，均为 **35 项 PASS，`ALL CHECKS PASSED`，exit 0**；无 JavaScript 异常、控制台错误或 HTTP ≥400 响应。测试同时刷新 `screenshots/` 下的 8 张图。详见 [v0.3 说明](docs/v0.3-单关BossDemo.md)。

## AI 如何参与

| 参与方 | 实际参与 | 产物 |
| --- | --- | --- |
| DeepSeek 编程智能体（本会话） | v0.1～v0.3 的代码、测试、集成、文档、浏览器与 GitHub 操作 | `src/`、`tools/`、本仓库文档 |
| WorkBuddy | v0.2 的项目经理 / QA：范围、风险、上线验收清单；对正式版发布投 No-Go | [v0.2 建议](docs/ai/workbuddy-v0.2-建议原文.md)、[上线评审](docs/ai/workbuddy-v0.2-上线评审.md) |
| 豆包 | v0.2 的标题背景 SVG、升级命名、Boss 预警文案；图片额度用完后改用 SVG 与文字 | [原文](docs/ai/doubao-v0.2-SVG与文案原文.md) |

v0.3 没有新增 AI 素材或新的 AI 调用：按用户要求，把 v0.2 的六房流程裁剪成单关 Boss Demo。完整过程见 [AI 协作记录](docs/AI协作记录.md)；所有 AI 输出都经过筛选、改写或测试后才进入仓库。

## 已知限制

- 还没有完成真人多局试玩；自动烟测只能保证流程与机制，不代表难度、手感和音效听感合适。
- 自动化仅在 Edge 上跑过；Chrome / Firefox / Safari 未验证，触屏与手柄不支持。
- 自动测试不验证扬声器听感；音效与 BGM 均由程序生成。
- 只有最佳通关时间与静音设置会持久化；局内进度刷新即丢失。
- 这是一个 **单关 demo**，不是完整游戏；v0.3 不启用升级、宝箱、祭坛或传送门。
- 代码、文档与项目自制内容采用 MIT License（见 `LICENSE`）；Kenney 素材为 CC0。AI 生成内容仍可能受各平台条款约束，详见 `CREDITS.md`。

## 目录结构

```text
weiguang-dungeon/
├─ index.html
├─ LICENSE                    # MIT（代码/文档）
├─ .github/ISSUE_TEMPLATE/    # 试玩反馈表单
├─ src/
│  ├─ game.js                 # 全部玩法逻辑（经典脚本，无打包）
│  └─ style.css               # 界面与 HUD 样式
├─ assets/
│  ├─ tilemap_packed.png
│  ├─ LICENSE-kenney-tiny-dungeon.txt
│  ├─ title-bg.svg            # 标题背景（v0.2 豆包协作产物）
│  └─ icons/                  # 升级图标（v0.2 保留资源）
├─ screenshots/               # 当前 v0.3 的 8 张自动验收图
├─ tools/smoke-test.mjs       # 零依赖自动化烟测
├─ docs/
│  ├─ v0.3-单关BossDemo.md    # 当前版本说明
│  ├─ v0.2-迭代说明.md        # 六房历史版说明
│  ├─ AI协作记录.md
│  └─ ai/                     # WorkBuddy / 豆包原始回答
├─ CREDITS.md
└─ .nojekyll
```

## 历史版本

- **v0.2 公开试玩版（六房）**：标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)，含 6 个房间、6 项升级、宝箱、祭坛与传送门；发布复核记录见 [WorkBuddy 上线评审](docs/ai/workbuddy-v0.2-上线评审.md)。
- **v0.1 CC0 流程验证版**：最早的单关卡灰盒原型，之后才扩展为六房版。
- **v0.3 单关 Boss Demo**：当前 `main` 分支，见 [v0.3 说明](docs/v0.3-单关BossDemo.md)。

## License

- 代码、文档与项目自制内容：[MIT License](LICENSE)（© 2026 kirto-asuna）。
- Kenney Tiny Dungeon：CC0 1.0，详见 `CREDITS.md`。
