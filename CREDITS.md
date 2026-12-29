# 素材与 AI 协作署名

## 美术与音频素材

### 0x72 · 16x16 DungeonTileset II（CC0 1.0）

- 作者：Robert Norenberg（0x72）
- 来源：<https://0x72.itch.io/dungeontileset-ii>；本次使用的角色/地形/UI 帧经公开镜像 [`lewiji/MagicMissile`](https://github.com/lewiji/MagicMissile) 取得。
- 许可证：CC0 1.0 Universal，可自由使用、修改和商用，无需署名；本项目主动署名。说明文件保存在 `assets/0x72/LICENSE-0x72.txt`。
- 使用范围：v0.4 的主角（`wizzard_m`）、史莱姆（`swampy`）、蝠（`chort`）、Boss（`big_demon`）、地面/墙体/旗帜/火把/法阵装饰、心形图标与武器图标；v0.5 新增火灵（`imp`）与冰灵（`ice_zombie`）的 idle/run 帧；v0.7 新增试炼长剑的 HUD 图标（`weapon_golden_sword`）。文件均位于 `assets/0x72/`。
- 许可证核验来源：0x72 资产页与公开使用说明均标注 CC0；镜像仓库的代码为 MIT，但本项目没有使用其代码，只使用标注为 CC0 的美术帧。
- 与《元气骑士》的关系：仅把其 Boss 的轮廓、压迫感与预警表现作为设计参考；没有使用其素材、代码或标识。

### Fusion Pixel Font 12px（SIL Open Font License 1.1）

- 项目：<https://github.com/TakWolf/fusion-pixel-font>
- 使用范围：标题、HUD、按钮与网页正文的中文像素字体；文件为 `assets/fonts/fusion-pixel-12px-proportional-zh_hans.ttf.woff2`。
- 许可证：SIL Open Font License 1.1；许可文本在 `assets/fonts/OFL.txt`，发布包附带的其它上游字体许可（Ark Pixel、Cubic 11、Galmuri 等）保留在 `assets/fonts/LICENSES/`。
- 下载版本：官方发布包 2026.11.10（简体中文 proportional WOFF2）。

### Kenney Tiny Dungeon 1.0（CC0 1.0）

- 作者：Kenney（www.kenney.nl）
- 来源：<https://kenney.nl/assets/tiny-dungeon>
- 许可证：Creative Commons Zero（CC0 1.0），可免费用于个人、教育和商业项目，无需署名；本项目仍主动署名。
- 使用范围：v0.1～v0.3 的旧场景与角色曾使用；v0.4 起房间地面/墙体、主角、敌人、Boss、心形与武器图标改用 0x72，`assets/tilemap_packed.png` 仅保留给旧备选图标（药水、宝箱、匕首等）。原始许可证保存在 `assets/LICENSE-kenney-tiny-dungeon.txt`。
- 说明：本项目未对 Kenney 素材做“临摹式重绘”，也未将 AI 生成的图片冒充为原素材。

### 本项目自制 / 程序生成

- 代码、房间生成、战斗逻辑与界面布局：本项目编写。
- 音效与 BGM：运行时由 Web Audio API 程序合成，无外部音频文件。
- 16×16 升级图标 `assets/icons/upgrade-leech.png`、`assets/icons/upgrade-adrenaline.png`：本项目自行绘制，不是 Kenney 素材，也不是豆包生成的图片。
- 640×360 标题背景 `assets/title-bg.png`：由本项目使用 0x72 CC0 帧（墙面、地面、火把、法阵、Boss、主角、史莱姆与蝠）合成，并叠加本项目的矩形光晕、暗角与微尘；不是 AI 生成的位图，也不是 0x72 原宣传图。

### 豆包生成的标题背景

- 文件：`assets/title-bg.svg`（640×360 视图框、纯矩形/多边形、无外部资源）。
- 来源：豆包工作/创作对话；提示词、原始生成代码与对话截图线索见 `docs/ai/doubao-v0.2-SVG与文案原文.md` 和 `docs/AI协作记录.md`。
- 集成方式：v0.2 时嵌入标题界面作为背景；**v0.4 起不再作为当前标题背景**，当前标题背景是 `assets/title-bg.png`，该 SVG 仅作为历史资源保留。原始 SVG 未做位图化。
- 说明：豆包图片生成额度在本次会话中已用尽，因此没有使用豆包位图美术；v0.4 也没有新的豆包生成内容。

## AI 协作

### DeepSeek 编程智能体

- 负责 v0.1～v0.7 的代码实现、测试扩展、素材集成、界面设计与仓库文档。
- 实际改动以仓库提交记录为准；功能通过 `tools/smoke-test.mjs` 验证。

### WorkBuddy（v5.13.2，Hy4.1 flash）

- 角色：游戏制作项目经理 / QA。
- 贡献：给出 v0.2 的最小范围（≤10 小时、总投入 <100 小时）、最高优先级风险、12 项上线验收清单，以及给豆包的 3 条美术提示方向。
- 采用情况：接受“控制范围、加 2 项升级到 6 项、补 Boss 前摇、先做真人测试、补齐发布检查”的方向；其中“受击无敌帧/受击反馈不足”等反馈在 v0.1 已有部分实现，v0.2 未重复添加；没有让 WorkBuddy 直接修改仓库。
- 原文：`docs/ai/workbuddy-v0.2-建议原文.md`。
- 第二轮（2026-12-29 晚）发布前 Go/No-Go 复核：对“称正式版”投 **No-Go**，建议只标“公开试玩版 / Beta”；提出线上冷启动强刷、真人 ≥10 局、补 LICENSE 三项发布前动作，并列出兼容/音频、平衡/手感、视觉完成度三条风险。原文：`docs/ai/workbuddy-v0.2-上线评审.md`。
- 第三轮（v0.4）：给像素视觉升级做设计/验收复核，强调对齐脚底基线、暗部可读性、预警层置顶、Fusion Pixel 字体回退、1x/2x 图标清晰度以及 720p/1080p 基线截图。摘要：`docs/ai/workbuddy-v0.4-视觉评审摘要.md`。

### 豆包（豆包工作 / 创作）

- 图像额度已用尽后，双方改用“文字 + SVG 代码”的方式协作。
- 贡献：
  - 生成标题背景 `title-bg.svg`；
  - 为新升级命名：“汲血锋刃”“濒死疾走”（第三项建议“荆棘反甲”未纳入 v0.2，留作候选）；
  - 给出 Boss 狂暴预警文案“首领狂暴了，保持走位！”；
  - 提出初始操作提示“WASD 移动，鼠标左键攻击，靠近拾取道具”，因与本项目“E 键互动”不一致未采用。
- 两项新升级的具体数值（每命中 6 次回复 1 点生命；受击后 2 秒内移速 +30%）由本项目确定，并通过烟测验证。
- 原文：`docs/ai/doubao-v0.2-SVG与文案原文.md`。
- v0.4 期间豆包图片生成额度仍不可用（预计 2027-01-05 01:55 恢复），因此没有新的豆包位图或文案；v0.2 的 SVG 标题背景改为历史资源。

## v0.3 单关 Boss Demo

- 本版本没有新增美术、音频或 AI 生成内容，沿用 v0.2 的 Kenney CC0 素材、标题背景 SVG 与升级图标。
- 由本会话（DeepSeek 编程智能体）按用户要求将六房流程裁剪为单关 Boss 试炼；WorkBuddy 与豆包没有参与 v0.3 的实现，之前的建议、文案与 SVG 作为历史协作内容保留在仓库中。
- 旧六房版本与完整 AI 协作素材可通过标签 [`v0.2-beta`](https://github.com/kirto-asuna/weiguang-dungeon/tree/v0.2-beta) 查看。

## v0.4 像素视觉升级

- 新增 0x72 DungeonTileset II 像素美术（CC0 1.0）与 Fusion Pixel 12px 字体（OFL 1.1），具体文件与许可见上文。
- 标题背景改为本项目用 0x72 帧合成的 `assets/title-bg.png`；v0.2 豆包 SVG 保留为历史资源。
- 视觉方向由 WorkBuddy 复核建议，具体实现、素材集成与测试由本会话（DeepSeek 编程智能体）完成；豆包未参与 v0.4 的新增内容。
- 只将《元气骑士》作为 Boss 轮廓、压迫感和预警表现的设计参考，没有使用其素材、代码或标识。

## v0.5 三关元素试炼

- 新增 0x72 `imp` 与 `ice_zombie` 的 idle/run 各 4 帧，共 16 个 PNG（CC0 1.0），用于火灵与冰灵；其余素材沿用 v0.4。
- v0.5 的关卡、敌人 AI、元素弹幕、Boss 落雷、星辉新星技能与界面更新由本会话（DeepSeek 编程智能体）实现；本版本没有新增 WorkBuddy 或豆包内容。
- 仍只将《元气骑士》作为玩法节奏与 Boss 表现的参考，没有使用其素材、代码或标识。

## v0.6 精英、宝箱与大厅天赋

- 本版本没有新增外部美术、音频、字体或 AI 生成内容；继续使用 0x72 CC0 与 Fusion Pixel OFL 素材。
- 三关敌人配置、精英火灵/精英冰灵、结算宝箱、每关三选一加成、大厅金币与永久天赋（生命/移速）的实现、测试与文档均由本会话（DeepSeek 编程智能体）完成。
- 本版本没有新增 WorkBuddy 或豆包输出；此前 v0.2～v0.4 的 AI 协作记录保留在 `docs/` 中。
- 只把《元气骑士》每关结束后三选一的节奏作为设计参考，没有使用其素材、代码或标识。

## v0.7 近战剑与攻速天赋

- 本版本新增的外部美术仅 0x72 `weapon_golden_sword.png` 一个 HUD 图标，沿用 `assets/0x72/LICENSE-0x72.txt` 的 CC0 1.0 许可；其余继续使用既有 0x72 与 Fusion Pixel 素材。
- 大厅三项新天赋（疾速连击/星辉专注/寻宝直觉）、试炼长剑、霜刃近战改造与全部测试文档由本会话（DeepSeek 编程智能体）完成。
- 本版本没有新增 WorkBuddy 或豆包输出；没有使用《元气骑士》的素材、代码或标识，仅参考其近战与每关成长节奏。

## 许可证说明

- 本仓库的代码、文档与项目自制内容：**MIT License**（© 2026 kirto-asuna），见 `LICENSE`。
- 0x72 DungeonTileset II 素材：CC0 1.0，说明见 `assets/0x72/LICENSE-0x72.txt`。
- Fusion Pixel 字体：SIL Open Font License 1.1，许可文本见 `assets/fonts/OFL.txt` 与 `assets/fonts/LICENSES/`。
- Kenney Tiny Dungeon 素材：CC0 1.0，见 `assets/LICENSE-kenney-tiny-dungeon.txt`；v0.4 只保留给旧备选图标使用。
- AI 生成内容（v0.2 的标题背景 SVG、文案）：由本项目在 MIT 许可证下作为项目内容收录；AI 生成内容的可版权性因地区和平台条款而异，原始生成内容仍可能受对应 AI 平台条款约束，来源与使用方式见上。v0.4 的标题背景与像素美术不是 AI 位图。
