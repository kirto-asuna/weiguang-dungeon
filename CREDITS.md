# 素材与 AI 协作署名

## 美术与音频素材

### Kenney Tiny Dungeon 1.0（CC0 1.0）

- 作者：Kenney（www.kenney.nl）
- 来源：<https://kenney.nl/assets/tiny-dungeon>
- 许可证：Creative Commons Zero（CC0 1.0），可免费用于个人、教育和商业项目，无需署名；本项目仍主动署名。
- 使用范围：房间瓦片（`assets/tilemap_packed.png`）与角色/敌人/箱子/药水等 16×16 图标。原始许可证保存在 `assets/LICENSE-kenney-tiny-dungeon.txt`。
- 说明：本项目未对 Kenney 素材做“临摹式重绘”，也未将 AI 生成的图片冒充为原素材。

### 本项目自制 / 程序生成

- 代码、房间生成、战斗逻辑与界面布局：本项目编写。
- 音效与 BGM：运行时由 Web Audio API 程序合成，无外部音频文件。
- 16×16 升级图标 `assets/icons/upgrade-leech.png`、`assets/icons/upgrade-adrenaline.png`：本项目自行绘制，不是 Kenney 素材，也不是豆包生成的图片。

### 豆包生成的标题背景

- 文件：`assets/title-bg.svg`（640×360 视图框、纯矩形/多边形、无外部资源）。
- 来源：豆包工作/创作对话；提示词、原始生成代码与对话截图线索见 `docs/ai/doubao-v0.2-SVG与文案原文.md` 和 `docs/AI协作记录.md`。
- 集成方式：嵌入标题界面作为背景；通过半透明遮罩和面板保证 UI 可读性。原始 SVG 未做位图化。
- 说明：豆包图片生成额度在本次会话中已用尽，因此没有使用豆包位图美术。

## AI 协作

### DeepSeek 编程智能体

- 负责 v0.2 的代码实现、测试扩展、集成与仓库文档。
- 实际改动以仓库提交记录为准；功能通过 `tools/smoke-test.mjs` 验证。

### WorkBuddy（v5.13.2，Hy4.1 flash）

- 角色：游戏制作项目经理 / QA。
- 贡献：给出 v0.2 的最小范围（≤10 小时、总投入 <100 小时）、最高优先级风险、12 项上线验收清单，以及给豆包的 3 条美术提示方向。
- 采用情况：接受“控制范围、加 2 项升级到 6 项、补 Boss 前摇、先做真人测试、补齐发布检查”的方向；其中“受击无敌帧/受击反馈不足”等反馈在 v0.1 已有部分实现，v0.2 未重复添加；没有让 WorkBuddy 直接修改仓库。
- 原文：`docs/ai/workbuddy-v0.2-建议原文.md`。
- 第二轮（2026-12-29 晚）发布前 Go/No-Go 复核：对“称正式版”投 **No-Go**，建议只标“公开试玩版 / Beta”；提出线上冷启动强刷、真人 ≥10 局、补 LICENSE 三项发布前动作，并列出兼容/音频、平衡/手感、视觉完成度三条风险。原文：`docs/ai/workbuddy-v0.2-上线评审.md`。

### 豆包（豆包工作 / 创作）

- 图像额度已用尽后，双方改用“文字 + SVG 代码”的方式协作。
- 贡献：
  - 生成标题背景 `title-bg.svg`；
  - 为新升级命名：“汲血锋刃”“濒死疾走”（第三项建议“荆棘反甲”未纳入 v0.2，留作候选）；
  - 给出 Boss 狂暴预警文案“首领狂暴了，保持走位！”；
  - 提出初始操作提示“WASD 移动，鼠标左键攻击，靠近拾取道具”，因与本项目“E 键互动”不一致未采用。
- 两项新升级的具体数值（每命中 6 次回复 1 点生命；受击后 2 秒内移速 +30%）由本项目确定，并通过烟测验证。
- 原文：`docs/ai/doubao-v0.2-SVG与文案原文.md`。

## v0.3 单关 Boss Demo

- 本版本没有新增美术、音频或 AI 生成内容，沿用 v0.2 的 Kenney CC0 素材、标题背景 SVG 与升级图标。
- 由本会话（DeepSeek 编程智能体）按用户要求将六房流程裁剪为单关 Boss 试炼；WorkBuddy 与豆包没有参与 v0.3 的实现，之前的建议、文案与 SVG 作为历史协作内容保留在仓库中。
- 旧六房版本与完整 AI 协作素材可通过标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta) 查看。

## 许可证说明

- 本仓库的代码、文档与项目自制内容：**MIT License**（© 2026 kirto-asuna），见 `LICENSE`。
- Kenney Tiny Dungeon 素材：CC0 1.0，见 `assets/LICENSE-kenney-tiny-dungeon.txt`。
- AI 生成内容（标题背景 SVG、文案）：由本项目在 MIT 许可证下作为项目内容收录；AI 生成内容的可版权性因地区和平台条款而异，原始生成内容仍可能受对应 AI 平台条款约束，来源与使用方式见上。
