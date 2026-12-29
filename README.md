# 微光地牢 · 三关元素试炼

> 零构建、纯 Canvas 的像素风俯视角动作小游戏。v0.5 把单关 Boss Demo 扩展成三关：火灵与冰灵会发射元素弹并施加灼烧/冰缓，Boss 拥有双元素弹幕和落雷，主角获得主动技能「星辉新星」。

[在线试玩](https://kirto-asuna.github.io/weiguang-dungeon/) · [问题反馈](https://github.com/kirto-asuna/weiguang-dungeon/issues) · [v0.5 说明](docs/v0.5-三关元素试炼.md) · [v0.4 说明](docs/v0.4-像素视觉升级.md) · [v0.3 说明](docs/v0.3-单关BossDemo.md) · [六房 v0.2 历史版](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)

<p align="center">
  <img src="screenshots/01-title.png" width="49%" alt="标题画面">
  <img src="screenshots/02-fire-room.png" width="49%" alt="第一关 余烬前庭">
  <img src="screenshots/03-skill-nova.png" width="49%" alt="主动技能 星辉新星">
  <img src="screenshots/07-boss-phase2.png" width="49%" alt="Boss 二阶段与落雷">
</p>

## 立即游玩

- **在线版**：打开 <https://kirto-asuna.github.io/weiguang-dungeon/>。
- **离线版**：下载仓库后双击 `index.html`；无需构建、无需安装依赖。推荐桌面版 Edge / Chrome，按 `F11` 全屏。
- 一局约 **3～6 分钟**：余烬前庭 → 霜封回廊 → 深渊王座 → 结算。失败或通关后可在两次点击内重开。
- 想玩原来的单关 Boss 流程，请查看标签 [`v0.4-pixel`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.4-pixel)。

## v0.5 新增内容

- **三关推进**：第 1 关「余烬前庭」清掉 2 只史莱姆、1 只蝠和 1 只火灵；第 2 关「霜封回廊」清掉 2 只冰灵和 2 只蝠；第 3 关「深渊王座」先处理 4 只先遣怪，再挑战 Boss。每关清场后走进传送门进入下一关。
- **火灵（fireImp）**：保持距离并蓄力约 0.55 秒后发射火球；命中造成 1 点伤害并施加 1.6 秒灼烧，灼烧结束时再造成 1 点伤害。
- **冰灵（iceMage）**：蓄力约 0.65 秒后扇形发射 3 枚冰弹；命中施加 2.1 秒冰缓，移动速度降为 64%，冲刺仍可脱离。
- **Boss 强化**：生命由 240 提升到 280；一阶段交替发射火/冰三连弹，半血仍保留 0.9 秒无敌预警；二阶段改为五连弹、加快弹幕并召唤史莱姆。Boss 战期间会定期在玩家附近落下带预警圈的落雷（一阶段 2 道、二阶段 3 道，二阶段更频繁）。
- **主角技能「星辉新星」（E）**：以自身为中心释放半径 78 的新星，对范围内敌人造成 28 点伤害、清除范围内敌方弹幕，并获得 0.35 秒无敌；冷却 7.5 秒，每次击杀敌人返还 1.2 秒冷却。技能持续 0.4 秒，期间有扩张光环与粒子效果。
- **难度与续航**：保持 5 点生命、双武器开局；清空战斗房时回复 1 点生命（不超过上限），并显示「清场 +1」。
- **像素 UI 延续**：底栏新增 E 技能槽、冷却填充与秒数；顶栏显示灼烧/冰缓状态；Boss 血条、落雷预告圈与元素弹均使用高对比像素形状，保证暗场景下可读。
- **界面文案**：标题页更新为 v0.5，操作栏加入 `E 星辉新星`；不会再把旧版「E 互动」展示给玩家。

## 一局流程

1. **第 1 关 · 余烬前庭**：2 只史莱姆 + 1 只蝠 + 1 只火灵。优先处理火灵，躲开火球与灼烧。
2. **第 2 关 · 霜封回廊**：2 只冰灵 + 2 只蝠。冰弹会减速，必要时用冲刺或新星突围。
3. **第 3 关 · 深渊王座**：先遣波（2 只史莱姆 + 2 只蝠）清空后约 0.9 秒 Boss 降临；半血时进入 0.9 秒无敌狂暴预警，随后进入二阶段。
4. **结算**：击败 Boss 后短暂停顿并结算；通关时间取历史最佳。失败或通关后都可立即重开。

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | `WASD` 或方向键 |
| 瞄准 | 鼠标 |
| 施法 | 鼠标左键（按住连发） |
| 主动技能·星辉新星 | `E` |
| 冲刺 | `空格`（带无敌帧） |
| 切换武器 | `Q` |
| 暂停 | `Esc` |
| 静音 | `M` |

## 数值速查

| 对象 | 生命 | 移动速度 | 攻击 |
| --- | --- | --- | --- |
| 主角 | 5 | 115 | 微光法杖 / 星屑霰弹，技能 28 伤害 |
| 火灵 | 30 | 42 | 单发火球，灼烧 1.6 秒 |
| 冰灵 | 36 | 31 | 3 发冰弹，冰缓 2.1 秒 |
| 史莱姆 | 18 | 36 | 接触伤害 1 |
| 蝠 | 10 | 68 | 接触伤害 1 |
| 深渊看守 | 280 | 34 | 冰火弹幕、二阶段落雷与召唤 |

以上为便于排障和调参的近似值，精确常量以 `src/game.js` 为准。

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

烟测会打开 `?debug=1` 的页面，自动验证：v0.5 标题与像素背景、Fusion Pixel 字体、三关结构、火灵/冰灵的前摇与元素弹、灼烧与冰缓数值、E 技能伤害与击杀返还冷却、落雷预告圈、Boss 280 HP 与二阶段、通关/失败/暂停/重开、刷新后最佳时间保留，以及无 JavaScript 异常、控制台错误或 HTTP ≥400 响应。烟测只用于验证流程与机制，不替代真人试玩。

2026-12-29 本地无头 Edge 运行 v0.5 烟测：**52 项 PASS，`ALL CHECKS PASSED`，exit 0**。随后对 GitHub Pages（构建提交 `d55d581`）用 `TEST_URL` 做冷启动复测，同样 **52 项 PASS，`ALL CHECKS PASSED`，exit 0**；详细结果见 [v0.5 说明](docs/v0.5-三关元素试炼.md)。验收截图共 10 张，位于 `screenshots/`。

## AI 如何参与

| 参与方 | 实际参与 | 产物 |
| --- | --- | --- |
| DeepSeek 编程智能体（本会话） | v0.1～v0.5 的代码、测试、素材集成、界面设计、文档、浏览器与 GitHub 操作 | `src/`、`tools/`、本仓库文档 |
| WorkBuddy | v0.2 的项目经理 / QA 与发布复核；v0.4 的视觉方向与验收建议（像素字体、脚底对齐、预警层级、720p/1080p 检查） | [v0.2 建议](docs/ai/workbuddy-v0.2-建议原文.md)、[上线评审](docs/ai/workbuddy-v0.2-上线评审.md)、[v0.4 视觉评审摘要](docs/ai/workbuddy-v0.4-视觉评审摘要.md) |
| 豆包 | v0.2 的标题背景 SVG、升级命名、Boss 预警文案；图片额度用完后改用 SVG 与文字 | [原文](docs/ai/doubao-v0.2-SVG与文案原文.md) |
| GitHub 公开素材 | 提供 0x72 DungeonTileset II 的 CC0 角色/地形帧、Fusion Pixel 字体发布包 | `assets/0x72/`、`assets/fonts/` |

完整过程见 [AI 协作记录](docs/AI协作记录.md)；所有 AI 输出和外部素材都经过筛选、改写、对照许可证并跑烟测后才进入仓库。v0.5 由 DeepSeek 智能体直接实现，未新增 WorkBuddy 或豆包内容；新敌人帧沿用 0x72 CC0 素材。

## 已知限制

- 还没有完成真人多局试玩；自动烟测只能保证流程与机制，不代表难度、手感和音效听感合适。v0.5 的数值为第二轮估计，火灵/冰灵与落雷的压迫感需要真人试玩确认。
- 自动化仅在 Edge 上跑过；Chrome / Firefox / Safari 未验证，触屏与手柄不支持。
- 自动测试不验证扬声器听感；音效与 BGM 均由程序生成。
- 只有最佳通关时间与静音设置会持久化；局内进度刷新即丢失。目前没有存档和中途复活。
- 这是一个 **三关 demo**，不是完整游戏；旧版的升级、宝箱、祭坛代码仍留在源文件中但不在当前流程启用。
- 旧版文字升级「汲血锋刃」「濒死疾走」不在 v0.5 主流程中；如后续恢复多房间流程再考虑启用。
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
│  ├─ 0x72/                   # 0x72 DungeonTileset II 帧（CC0，含 v0.5 新敌人）
│  ├─ fonts/                  # Fusion Pixel 12 WOFF2 + OFL 许可
│  ├─ title-bg.png            # v0.4 标题背景（由 0x72 素材合成）
│  ├─ title-bg.svg            # v0.2 豆包 SVG（历史资源）
│  ├─ tilemap_packed.png      # Kenney Tiny Dungeon（历史/备选图标）
│  ├─ icons/                  # v0.2 保留的升级图标
│  ├─ LICENSE-kenney-tiny-dungeon.txt
│  └─ ...
├─ screenshots/               # v0.5 的 10 张自动验收图
├─ tools/smoke-test.mjs       # 零依赖自动化烟测
├─ docs/
│  ├─ v0.5-三关元素试炼.md     # 当前版本说明
│  ├─ v0.4-像素视觉升级.md     # 历史版本说明
│  ├─ v0.3-单关BossDemo.md     # 历史版本说明
│  ├─ v0.2-迭代说明.md         # 六房历史版说明
│  ├─ AI协作记录.md
│  └─ ai/                     # WorkBuddy / 豆包原始回答与摘要
├─ CREDITS.md
└─ .nojekyll
```

## 版本

- **v0.5 三关元素试炼**：当前 `main` 分支（标签 [`v0.5-elements`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.5-elements)），三关推进、火灵/冰灵元素攻击、Boss 落雷与「星辉新星」主动技能。
- **v0.4 像素视觉升级**：标签 [`v0.4-pixel`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.4-pixel)，在 v0.3 单关流程上替换 0x72 像素美术、程序化光影与像素 UI。
- **v0.3 单关 Boss Demo**：标签 [`v0.3-demo`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.3-demo)，把六房流程裁剪为单房间 Boss 试炼。
- **v0.2 公开试玩版（六房）**：标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta)，含 6 个房间、6 项升级、宝箱、祭坛与传送门；发布复核记录见 [WorkBuddy 上线评审](docs/ai/workbuddy-v0.2-上线评审.md)。
- **v0.1 CC0 流程验证版**：最早的单关卡灰盒原型，之后才扩展为六房版。

## License

- 代码、文档与项目自制内容：[MIT License](LICENSE)（© 2026 kirto-asuna）。
- 0x72 DungeonTileset II：CC0 1.0；Fusion Pixel：OFL 1.1；Kenney Tiny Dungeon：CC0 1.0。详见 `CREDITS.md`。
