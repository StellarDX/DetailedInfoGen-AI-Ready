# Flat — 行星系统报告模板

扁平化（Flat Design）风格的独立 HTML 报告模板，供 `SystemLoader.Jinja2Generator` 使用。
界面与文档内容均为 **English (UK)**（`<html lang="en-GB">`，LCID 2057 时输出英式英语）。

源网页：[Design Prompts](https://designprompts.dev/saas)\
模板提示词来源：[骆谦实. Beautiful Web Template/Flat](https://github.com/luoqianshi/beautiful_web_template)\
使用模型：DeepSeek-V4.1-Flash (DeepSeek Harness)

## 加载方式

`Jinja2Generator` 以 `InfoGen_Data/StreamingAssets/Templates` 为 Jinja2 `FileSystemLoader`
根目录，加载 `Flat/index.html`；`Flat` 目录内的 `include` / `import` 路径都写作
`Flat/...`。**因此目录名需要保持为 `Flat`**（如需改名，请同步替换所有 include/import 路径）。

### 使用方式

生成报告时通过格式参数指定模板目录，并用 `-L2057` 输出 English (UK)：

```text
-fHTML -L2057 -Dtemplate-path=Flat
```

（`-fJinja2` 等价；`-D` 即 `--format-args`。）

```text
Flat/
├─ index.html            页面骨架（head、侧边栏、hero、正文、页脚、内联脚本）
├─ macros/
│  ├─ icons.html         内联 SVG 图标（lucide 风格，2px 描边）
│  ├─ nav.html           由 Depth 重建层级树，递归渲染可折叠导航
│  ├─ cards.html         物体卡片、分区块、可折叠表格、值格式化
│  └─ charts.html        大气/海洋成分解析 + SVG 环形图与条形图
└─ parts/
   ├─ head.html          meta / 字体 / 内联样式
   ├─ sidebar.html      品牌区、搜索、快速跳转、展开/收起、导航树
   ├─ hero.html         蓝色主视觉区与统计标签
   ├─ overview.html     系统级统计卡片
   ├─ objects.html      物体列表（重建面包屑层级）与空状态
   ├─ minor.html        小行星/彗星表 + 搜索
   ├─ footer.html       深色页脚与返回顶部按钮
   ├─ styles.css        设计 Token 与全部样式（内联进 <style>）
   └─ app.js            交互逻辑（内联进 <script>）
```

## 数据契约

模板只使用 `Jinja2Generator.ExportTextToString()` 传入的以下变量：

| 变量 | 结构 |
| --- | --- |
| `MainID` / `Title` | 系统名（字符串） |
| `SystemInfo` | `{字段名: 值}`，字段名已本地化 |
| `Objects` | `[{Ident, Type, Depth, Sections: [...]}, ...]`，深度优先顺序 |
| `MinorObjects` | `{Columns: [...], Rows: [{列名: 值}, ...]}` |

每个 `Sections` 项为以下两种之一：

- `{Title, Fields: {名称: 值}}` —— 单行数据（轨道、物理、大气、海洋、生物圈）；
- `{Title, Columns: [...], Rows: [...]}` —— 多行表格（环系统、卫星列表）。

大气/海洋成分由生成器预先拼成一行一种成分的字符串（如 `78.084% N2\n20.946% O2`）。
模板用 `is_composition()` 自动识别（首个 token 以 `%` 结尾且可解析为数字），
再解析为环形图 + 条形图，因此不依赖具体语言的分区名。分区标题/列名的比较一律通过
`LOC()` 进行（`LOC` 已由生成器注入为全局），所以任意 LCID 下都能正确匹配。

## 交互（无 JS 时仍可阅读）

- 侧边栏按 `Depth` 重建层级树，可逐级折叠，支持「Expand all / Collapse all」；
- 侧边栏搜索按名称/类型过滤，命中项高亮并自动展开祖先，清空后恢复原折叠状态；
- 点击任一物体跳到正文对应锚点（`#object-N`），滚动时高亮当前物体；
- 正文中卫星列表（>4 行）与超长表格默认折叠，表头可点击展开；
- 小行星表支持逐行搜索并实时更新「Showing X of Y」计数；
- 移动端侧边栏变为抽屉（菜单按钮 + 遮罩 + Esc 关闭），`prefers-reduced-motion`
  下关闭动画；打印时隐藏导航并展开所有内容。

## 设计要点

- 零阴影、零界面渐变、零模糊；层级只由尺寸、字重、色彩色块建立；
- 12 组高饱和强调色循环用于物体卡片、导航圆点与图表扇区；
- 文本对比按 WCAG AA 处理：大面积蓝色区块使用 Blue 600，浅底色标签使用深色
  `--a-ink` 文本，统计数字使用加深后的色值；
- 字体 `Outfit`（Google Fonts），离线时回退到系统几何无衬线字体；
- 组件圆角统一 6/8px，交互以 0.2s 色彩变化与轻微缩放作为反馈。
