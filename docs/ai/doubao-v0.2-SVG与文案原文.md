## 1) `title-bg.svg`（可直接保存使用）

```
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" shape-rendering="crispEdges" width="640" height="360">
  <!-- 全局底色：暗紫，上半部为标题留白暗区 -->
  <rect x="0" y="0" width="640" height="360" fill="#171224"/>
  <rect x="0" y="0" width="640" height="112" fill="#0e0a19"/>

  <!-- 后墙（远景）暗蓝紫砖石 -->
  <polygon points="120,112 520,112 520,176 120,176" fill="#2a2340"/>
  <rect x="120" y="112" width="400" height="10" fill="#332b4d"/>
  <rect x="140" y="132" width="60" height="14" fill="#3d3359"/>
  <rect x="440" y="132" width="60" height="14" fill="#3d3359"/>
  <rect x="200" y="138" width="40" height="12" fill="#2a2340"/>
  <rect x="400" y="138" width="40" height="12" fill="#2a2340"/>

  <!-- 黑暗拱门：远景中心黑洞 -->
  <polygon points="272,104 368,104 384,176 256,176" fill="#0a0714"/>
  <rect x="272" y="104" width="96" height="10" fill="#0a0714"/>
  <rect x="264" y="118" width="8" height="58" fill="#151026"/>
  <rect x="368" y="118" width="8" height="58" fill="#151026"/>

  <!-- 拱门铁栅：竖条硬边像素 -->
  <rect x="284" y="112" width="6" height="60" fill="#3a3348"/>
  <rect x="300" y="112" width="6" height="60" fill="#3a3348"/>
  <rect x="316" y="112" width="6" height="60" fill="#3a3348"/>
  <rect x="332" y="112" width="6" height="60" fill="#3a3348"/>
  <rect x="348" y="112" width="6" height="60" fill="#3a3348"/>

  <!-- 左右墙体：暗蓝紫，向近景展开 -->
  <polygon points="0,112 120,112 150,360 0,360" fill="#2a2340"/>
  <polygon points="640,112 520,112 490,360 640,360" fill="#2a2340"/>
  <!-- 左墙砖块 -->
  <rect x="18" y="150" width="46" height="18" fill="#332b4d"/>
  <rect x="52" y="196" width="52" height="20" fill="#3d3359"/>
  <rect x="10" y="246" width="58" height="22" fill="#332b4d"/>
  <rect x="60" y="300" width="60" height="24" fill="#3d3359"/>
  <!-- 右墙砖块 -->
  <rect x="576" y="150" width="46" height="18" fill="#332b4d"/>
  <rect x="536" y="196" width="52" height="20" fill="#3d3359"/>
  <rect x="572" y="246" width="58" height="22" fill="#332b4d"/>
  <rect x="520" y="300" width="60" height="24" fill="#3d3359"/>

  <!-- 地面：赭黄石板，纵深梯形 -->
  <polygon points="120,112 520,112 490,360 150,360" fill="#7a5c32"/>
  <!-- 石板色块（近大远小） -->
  <rect x="176" y="316" width="90" height="30" fill="#8a6a3a"/>
  <rect x="330" y="316" width="90" height="30" fill="#96743f"/>
  <rect x="196" y="268" width="76" height="26" fill="#96743f"/>
  <rect x="336" y="268" width="76" height="26" fill="#8a6a3a"/>
  <rect x="214" y="224" width="64" height="22" fill="#8a6a3a"/>
  <rect x="332" y="224" width="64" height="22" fill="#96743f"/>
  <rect x="230" y="184" width="54" height="18" fill="#96743f"/>
  <rect x="330" y="184" width="54" height="18" fill="#8a6a3a"/>
  <!-- 石板裂缝暗缝 -->
  <rect x="150" y="352" width="340" height="8" fill="#4a3a22"/>
  <rect x="184" y="298" width="272" height="6" fill="#4a3a22"/>
  <rect x="210" y="256" width="220" height="6" fill="#4a3a22"/>
  <rect x="230" y="216" width="180" height="5" fill="#4a3a22"/>

  <!-- 残破石阶：由拱门向近景逐级抬升的断阶 -->
  <rect x="262" y="176" width="116" height="14" fill="#6b512b"/>
  <rect x="250" y="196" width="140" height="16" fill="#7a5c32"/>
  <rect x="236" y="218" width="168" height="18" fill="#6b512b"/>
  <rect x="220" y="244" width="200" height="20" fill="#7a5c32"/>
  <!-- 台阶残缺缺口 -->
  <rect x="250" y="196" width="18" height="16" fill="#171224"/>
  <rect x="372" y="218" width="22" height="18" fill="#171224"/>
  <rect x="220" y="244" width="20" height="20" fill="#171224"/>

  <!-- 火把：左墙一支，暖橙硬边色块（无光晕渐变） -->
  <rect x="96" y="188" width="10" height="26" fill="#5a3a1e"/>
  <rect x="92" y="170" width="18" height="18" fill="#e06a2a"/>
  <rect x="96" y="164" width="10" height="10" fill="#ffc266"/>
  <rect x="88" y="166" width="26" height="26" fill="#c25420" opacity="0.35"/>
  <!-- 火把：右墙一支 -->
  <rect x="534" y="188" width="10" height="26" fill="#5a3a1e"/>
  <rect x="530" y="170" width="18" height="18" fill="#e06a2a"/>
  <rect x="534" y="164" width="10" height="10" fill="#ffc266"/>
  <rect x="526" y="166" width="26" height="26" fill="#c25420" opacity="0.35"/>

  <!-- 火光映在近处地面的暖色色块 -->
  <rect x="120" y="240" width="60" height="30" fill="#b57a34" opacity="0.4"/>
  <rect x="460" y="240" width="60" height="30" fill="#b57a34" opacity="0.4"/>

  <!-- 顶部与中部压暗暗区，预留标题叠加位置 -->
  <rect x="180" y="14" width="280" height="80" fill="#0e0a19" opacity="0.85"/>
</svg>
```

## 2) 升级命名与说明

| 编号 | 机制 | 升级名 | 说明（≤16 汉字） |
| --- | --- | --- | --- |
| A | 命中敌人回复少量生命 | **汲血锋刃** | 命中敌人时回复少量生命 |
| B | 受击后 2 秒内移速提升 | **濒死疾走** | 受击后两秒内移动速度提升 |
| C（补充） | 受击反弹伤害 | **荆棘反甲** | 受击时反弹少量伤害给敌人 |

## 3) 文案

- **Boss 狂暴预警**（≤14 字）：首领狂暴了，保持走位！
- **初始操作提示**（≤20 字）：WASD 移动，鼠标左键攻击，靠近拾取道具
