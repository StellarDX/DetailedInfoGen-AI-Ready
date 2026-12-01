# DeepSeek-Navy · 深空蓝辉光

InfoGen 的 Jinja2 行星系统档案模板，按《DeepSeek Harness Navy Glow》设计语言实现：
深空蓝渐变 × 发丝级暗面 × 液态玻璃。输出单文件 HTML，零构建、零第三方脚本。

源网页：[Deepseek Harness官网](https://www.deepseek.com/harness/)\
模板提示词来源：[骆谦实. Beautiful Web Template/Flat](https://github.com/luoqianshi/beautiful_web_template)\
使用模型：DeepSeek-V4.1-Flash (DeepSeek Harness)

## 使用

```bash
# 需要 InfoGen 已导出 SC 文件；-L 2052 为简体中文
python InfoGen.py system -S "路径/xxx.sc" -B "./Export" -f Jinja2 -D template-path=DeepSeek-Navy -L 2052
```

- `-f Jinja2`（或 `-f HTML`）使用本模板；`-D template-path=DeepSeek-Navy` 指定模板目录。
- 输出文件名由生成器决定：`<主天体名>.Html`，页面为自包含的 HTML（CSS/JS 均已内联）。
- 主天体、字段名、天体类型全部来自数据与 `LOC`，模板不硬编码具体天体。

## 目录结构

```
DeepSeek-Navy/
├── index.html          页面骨架与 Jinja2 逻辑
├── parts/
│   ├── tokens.css      设计 Token、基础排版、动效、无障碍
│   ├── layout.css      导航 / Hero / 骨架 / 响应式 / 无 JS 降级 / 打印
│   ├── components.css  目录树、卡片、表格、图表、按钮、面板
│   └── app.js          零依赖交互（目录、搜索、图表、折叠、抽屉）
└── README.md
```

> `index.html` 通过 `{% include "DeepSeek-Navy/parts/…" %}` 内联资源。若重命名模板目录，需要同步修改这三处 include 路径。

## 数据契约

模板接收生成器传入的五个变量：

| 变量 | 结构 |
|:--|:--|
| `MainID` / `Title` | 系统名（用于标题与 Hero） |
| `SystemInfo` | `{ 字段名: 值 }`；数值字段渲染为概览统计，文本字段渲染为元信息条 |
| `Objects` | `[{ Ident, Type, Depth, Sections }]`，DFS 顺序、含层级深度 |
| `MinorObjects` | `{ Columns: [...], Rows: [{...}] }` |

`Sections` 有两种形态（由 `SystemLoader.Jinja2Generator` 产生）：

- `{ "Title": "大气", "Fields": { 字段: 值 } }` —— 单行键值面板。字段值中带 `%`（如“大气成分”“海洋成分”）时自动渲染为成分图表，无需模板判断字段名。
- `{ "Title": "卫星列表", "Columns": [...], "Rows": [...] }` —— 表格，按行数自动决定展开/折叠。

## 交互与功能

- **侧边栏层级目录**：按 `Depth` 构建可折叠树；搜索框按名称/类型过滤并高亮、自动展开祖先；`/` 聚焦搜索；支持展开全部 / 折叠全部；点击定位正文；滚动时高亮当前天体并自动展开其路径。
- **正文折叠**：卫星列表、环系统等表格均可折叠；超过 6 行默认折叠，长表头部显示记录数。
- **成分图表**：大气 / 海洋成分以 SVG 环形图 + 比例条呈现，超过 8 种成分自动合并为“其他 N 种”，并显示按体积的合计百分比。
- **小行星列表**：独立搜索框按名称、类型或数值过滤，实时计数与空状态提示；列较多时横向滚动。
- **其他**：滚动进度条、滚动后收拢的液态玻璃导航、移动端抽屉目录（含关闭按钮与遮罩）、打印样式、`prefers-reduced-motion` 降级、无 JavaScript 时仍可阅读全部文本数据。

## 设计要点

- 深空蓝 → 近黑垂直渐变 Hero，叠加极光模糊、淡网格与星尘粒子。
- Hero 中的“档案窗口”以 macOS 红黄绿灯 + 等宽微标签还原产品实景感。
- 近黑卡片 `#151517` + `0.5px` 内发光发丝边；阴影只用于浮层。
- 胶囊导航滚动后 morph 为居中玻璃条（`backdrop-filter: blur(32px) saturate(1.25)`）。
- 字体：Montserrat（展示）、DM Sans / Noto Sans SC（正文）、Fragment Mono（微标签）；通过 Google Fonts 加载，离线时回退到系统字体，不影响布局与可读性。

## 浏览器

面向现代浏览器（Chromium / Edge / Firefox / Safari 的近两年版本）：使用 CSS Grid、`backdrop-filter`、`IntersectionObserver`、`prefers-reduced-motion`。无外部 JS 依赖；字体是唯一可选的网络资源。
