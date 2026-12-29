# 微光地牢 · 单关 Boss Demo

> 零构建、纯 Canvas 的像素风俯视角动作小游戏。v0.4 在单关 Boss 流程上完成 0x72 像素美术、程序化光影与像素 UI 升级：清掉先遣怪、击败双阶段 Boss，然后重开。

[在线试玩](https://kirto-asuna.github.io/weiguang-dungeon/) · [问题反馈](https://github.com/kirto-asuna/weiguang-dungeon/issues) · [v0.4 说明](docs/v0.4-像素视觉升级.md) · [v0.3 说明](docs/v0.3-单关BossDemo.md) · [六房 v0.2 历史版](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)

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
- 想玩原来的六房完整流程，请查看标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)。

## v0.4 视觉升级

- **像素美术**：主角改用 `wizzard_m`，史莱姆改用 `swampy`，蝠改用 `chort`，Boss 改用 `big_demon`（2 倍整数缩放）；地面、墙体、旗帜、火把、心、武器图标全部换成 0x72 DungeonTileset II。
- **角色动画**：主角与敌人都有 idle / run 帧循环；视线方向、脚底阴影、冲刺残影、受击闪白和 Boss 半血发光状态保持一致。
- **场景光影**：程序化火把光照、暖色光池、暗角、漂浮微尘、法阵与 Boss 狂暴预警圈；预警圈绘制在暗部遮罩之上，保证弹幕和预警不会被光照吞掉。
- **像素 UI**：Fusion Pixel 12px 中文像素字体；心形图标、星尘钻石、武器图标框、分段冲刺条、带刻度 Boss 血条、硬边横幅与方形准星。
- **标题画面**：用 0x72 素材合成的 640×360 标题背景（`assets/title-bg.png`），左侧深色渐变留出标题和操作区，右侧展示 Boss 与法阵；面板、按钮、键帽和统计线全部改为硬边像素风格。
- **玩法不变**：仍是单房间、5 点生命、双武器开局、2 只史莱姆 + 2 只蝠的先遣波、240 HP 双阶段 Boss、半血 0.9 秒无敌预警和二阶段召唤小怪。
- **边界**：项目只把《元气骑士》当作玩法与视觉参考，没有使用其素材或代码；豆包图片额度仍不可用，本轮没有豆包新位图，标题背景由本项目的 0x72 素材合成。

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

烟测会打开 `?debug=1` 的页面，自动验证：v0.4 标题与像素背景、Fusion Pixel 字体、开场先遣波、双武器开局、真实鼠标瞄准与射击击杀、移动/冲刺/切换武器、清波后 Boss 入场、Boss 狂暴预警与预警期间无敌、二阶段召唤、击败 Boss 通关、重开、暂停/恢复、失败页、关闭页面再打开后最佳时间保留，以及无 JavaScript 异常、控制台错误或 HTTP ≥400 响应。

2026-12-29 本地无头 Edge 运行 v0.4 烟测：**36 项 PASS，`ALL CHECKS PASSED`，exit 0**；无 JavaScript 异常、控制台错误或 HTTP ≥400 响应。720p 标题/战斗与 1920×1080 标题基线均已截图检查。随后对 GitHub Pages（构建提交 `9ea88c7`）用 `TEST_URL` 做冷启动复测，同样 **36 项 PASS，`ALL CHECKS PASSED`，exit 0**；详细结果见 [v0.4 说明](docs/v0.4-像素视觉升级.md)。

## AI 如何参与

| 参与方 | 实际参与 | 产物 |
| --- | --- | --- |
| DeepSeek 编程智能体（本会话） | v0.1～v0.4 的代码、测试、素材集成、界面设计、文档、浏览器与 GitHub 操作 | `src/`、`tools/`、本仓库文档 |
| WorkBuddy | v0.2 的项目经理 / QA 与发布复核；v0.4 的视觉方向与验收建议（像素字体、脚底对齐、预警层级、720p/1080p 检查） | [v0.2 建议](docs/ai/workbuddy-v0.2-建议原文.md)、[上线评审](docs/ai/workbuddy-v0.2-上线评审.md)、[v0.4 视觉评审摘要](docs/ai/workbuddy-v0.4-视觉评审摘要.md) |
| 豆包 | v0.2 的标题背景 SVG、升级命名、Boss 预警文案；图片额度用完后改用 SVG 与文字 | [原文](docs/ai/doubao-v0.2-SVG与文案原文.md) |
| GitHub 公开素材 | 提供 0x72 DungeonTileset II 的 CC0 角色/地形帧、Fusion Pixel 字体发布包 | `assets/0x72/`、`assets/fonts/` |

完整过程见 [AI 协作记录](docs/AI协作记录.md)；所有 AI 输出和外部素材都经过筛选、改写、对照许可证并跑烟测后才进入仓库。

## 已知限制

- 还没有完成真人多局试玩；自动烟测只能保证流程与机制，不代表难度、手感和音效听感合适。
- 自动化仅在 Edge 上跑过；Chrome / Firefox / Safari 未验证，触屏与手柄不支持。
- 自动测试不验证扬声器听感；音效与 BGM 均由程序生成。
- 只有最佳通关时间与静音设置会持久化；局内进度刷新即丢失。
- 这是一个 **单关 demo**，不是完整游戏；v0.4 不启用升级、宝箱、祭坛或传送门。
- 0x72、Fusion Pixel 与 Kenney 素材均为 CC0 / OFL 许可；豆包 v0.2 SVG 仅作历史资源，不再作为当前标题背景。详见 `CREDITS.md`。

## 目录结构

```text
weiguang-dungeon/
├─ index.html
├─ LICENSE                    # MIT（代码/文档/自制内容）
├─ .github/ISSUE_TEMPLATE/    # 试玩反馈表单
├─ src/
│  ├─ game.js                 # 全部玩法与渲染逻辑（经典脚本，无打包）
│  └─ style.css               # 像素界面、标题与面板样式
├─ assets/
│  ├─ 0x72/                   # 0x72 DungeonTileset II 角色/地形/UI 帧（CC0）
│  ├─ fonts/                  # Fusion Pixel 12 WOFF2 + OFL 许可
│  ├─ title-bg.png            # v0.4 标题背景（由 0x72 素材合成）
│  ├─ title-bg.svg            # v0.2 豆包 SVG（历史资源）
│  ├─ tilemap_packed.png      # Kenney Tiny Dungeon（历史/备选图标）
│  ├─ icons/                  # v0.2 保留的升级图标
│  ├─ LICENSE-kenney-tiny-dungeon.txt
│  └─ ...
├─ screenshots/               # v0.4 的 8 张自动验收图
├─ tools/smoke-test.mjs       # 零依赖自动化烟测
├─ docs/
│  ├─ v0.4-像素视觉升级.md    # 当前版本说明
│  ├─ v0.3-单关BossDemo.md    # v0.3 历史说明
│  ├─ v0.2-迭代说明.md        # 六房历史版说明
│  ├─ AI协作记录.md
│  └─ ai/                     # WorkBuddy / 豆包原始回答与摘要
├─ CREDITS.md
└─ .nojekyll
```

## 历史版本

- **v0.4 像素视觉升级**：当前 `main` 分支（标签 [`v0.4-pixel`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.4-pixel)），在 v0.3 单关流程上替换 0x72 像素美术、程序化光影与像素 UI。
- **v0.3 单关 Boss Demo**：标签 [`v0.3-demo`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.3-demo)，把六房流程裁剪为单房间 Boss 试炼。
- **v0.2 公开试玩版（六房）**：标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)，含 6 个房间、6 项升级、宝箱、祭坛与传送门；发布复核记录见 [WorkBuddy 上线评审](docs/ai/workbuddy-v0.2-上线评审.md)。
- **v0.1 CC0 流程验证版**：最早的单关卡灰盒原型，之后才扩展为六房版。

## License

- 代码、文档与项目自制内容：[MIT License](LICENSE)（© 2026 kirto-asuna）。
- 0x72 DungeonTileset II：CC0 1.0；Fusion Pixel：OFL 1.1；Kenney Tiny Dungeon：CC0 1.0。详见 `CREDITS.md`。
