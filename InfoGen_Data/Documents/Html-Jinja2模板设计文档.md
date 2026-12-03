# Html-Jinja2模板设计文档

详细信息生成器在指定生成Html文档后，可以支持自行设计模板。模板设计好后使用-Dtemplate-path=<模板目录>传入。

## 设计要求

1. 可以由一个或多个后缀为Html的文件组成。
2. 必须包含一个index.html作为索引页面，其余页面只能作为Jinja2的{% include %}/{% extends %}或{% import %}编译期片段，会被内联进最终那一个 Html。
3. CSS/JS/图标必须全部内联在页面中（\<style\>、\<script\>、内联SVG或data: URI）。
4. 目录名即模板ID，建议ASCII、无空格、大小写稳定
5. 建议一个模板支持一种语言。
6. 数据字段名是渲染时按-L/--lcid本地化后的字符串，必须经LOC("中文源键") 访问/比较（LOC 在任意片段中都可用）
7. 可以在模板文档里注明该模板使用的语言（中文：2052、EnglishGB：2057、EnglishUS：1033...）。

## 渲染上下文变量

```python
Template.render(
    MainID, Title,                      # str，系统名（两者当前相同，Title 用于展示、MainID 用于标识）
    SystemInfo,                         # dict[str, Any]
    Objects,                            # list[dict]
    MinorObjects,                       # dict{"Columns": list[str], "Rows": list[dict]}
)
Env.globals["LOC"] = LOC # → 模板内可直接调用 LOC("轨道数据")
autoescape = select_autoescape(["html", "xml"]) # → .html 自动转义
```

### SystemInfo

| 键（经 LOC） | 类型 | 说明 |
|---|---|---|
| 恒星数量 / 行星数量 / 矮行星数量 / 卫星数量 / 小行星数量 / 彗星数量 | int | 计数 |
| 光谱型 | str | 多星以`" + "`连接，如`G2V + K1V`，可能为空串 |

顺序固定（6 个计数在前，光谱型在末），直接`SystemInfo.items()`遍历即可。

### Objects（已按先序DFS排好）

| 字段 | 类型 | 说明 |
|---|---|---|
| `Ident` | str | 系统内唯一名，可能含空格/符号；**不要**直接拿它做DOM id |
| `Type` | str | 本地化分类（类地行星 / 气态巨行星 / 恒星 / 质心...），可能为空串 |
| `Depth` | int | 0 = 系统根，子体+1（用于缩进/配色） |
| `Sections` | list | 0..n 个小节，见下 |

根节点质心、`DwarfMoon`不进入列表。

`Sections`元素只有两种形态（用`sec.Fields is defined`区分）：

```jinja
{ "Title": "...", "Fields":  {字段名: 值} }                      # 单行表（DataFrame 只有 1 行）
{ "Title": "...", "Columns": [列名...], "Rows": [{列名: 值}...] }  # 多行表
```

可能出现的小节（`Title` 均为 LOC 后的字符串，顺序即下列顺序）：

| 小节 | 形态 | 典型字段 |
|---|---|---|
| 轨道数据 | 单行 | 参考系统、半长轴 (a)、离心率 (e)、轨道倾角 (i)、升交点经度 (Ω)、历元 (T)、近心点辐角 (ω)、平近点角 (M0)... |
| 物理数据 | 单行 | 平均半径、赤道半径、极半径、扁率、质量、平均密度、表面重力、逃逸速度、温度、反照率... |
| 大气 | 单行 | 大气压强 + **大气成分**（多行文本） |
| 海洋 | 单行 | 海洋深度 + **海洋成分**（可能整字段缺失） |
| 生物圈 | 单行 | 生物形式、生物种类、生物群系 |
| 环系统 | 多行 | 类型、半径、宽度、厚度、最大物体直径、物体数量（后两列可能缺列） |
| 卫星列表 | 多行 | 卫星名、直径、质量、半长轴 (a)、周期 (P)、轨道倾角 (i)、离心率 (e) |

**值形态（关键）**：
- 绝大多数值是**已格式化好的字符串，单位在串尾**（`"6.371e+06 m"`、`"288 °K"`、`"12.3 °"`），模板不要重新换算单位，按原样展示，最多做「数值+单位」的视觉拆分。
- 少数值是int/float（如部分天体的「扁率」），也可能是`NaN`；渲染前要容错。
- **大气成分/海洋成分**是`"\n"`分隔的多行文本，每行`"78.08% N2"`（按体积占比）。
- **周期/远近点类字段名随天体类型变化**：恒星年 (P) / 恒星月 (P) / 朔望月 (P) / 周期 (P)、远日点 / 近日点 / 远地点 / 近地点。
- 小节数量因数据而异（恒星通常没有「轨道数据」，无大气则没有「大气」）。

### MinorObjects

```jinja
{ "Columns": ["小行星/彗星", "平均直径", "直径", "质量", "恒星日", "半长轴 (a)", "轨道倾角 (i)", "物体类型", ...],
  "Rows":    [ {列名: 值, ...}, ... ] }
```

- `Columns`为空列表表示没有小行星/彗星数据 → 必须显示空态而不是空白区块。
- 只有存在彗星时才会多出`彗星绝对星等 (M1)`与`Comet total magnitude slope (K1)`两列（后者是源码里的英文LOC键，原样出现），且仅彗星行有值。
- 行内值同样可能为`NaN`（多行表缺列时）。

## 示例

以下为一个最小可运行示例，可直接根据这个改写：

```Html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{ Title }} · InfoGen</title>
<style></style>
</head>
<body>
<h1>{{ Title }}</h1>
{% for k, v in SystemInfo.items() %}<span>{{ k }}：{{ v }}</span>{% endfor %}

{% for obj in Objects %}
<article id="obj-{{ loop.index }}" data-depth="{{ obj.Depth }}">
  <h2>{{ obj.Ident }}{% if obj.Type %} · {{ obj.Type }}{% endif %}</h2>
  {% for sec in obj.Sections %}
    <section>
      <h3>{{ sec.Title }}</h3>
      {% if sec.Fields is defined %}
        <table>{% for k, v in sec.Fields.items() %}<tr><th>{{ k }}</th><td>{{ v }}</td></tr>{% endfor %}</table>
      {% else %}
        <table>
          <thead><tr>{% for c in sec.Columns %}<th>{{ c }}</th>{% endfor %}</tr></thead>
          <tbody>{% for row in sec.Rows %}<tr>{% for c in sec.Columns %}<td>{{ row.get(c, '') }}</td>{% endfor %}</tr>{% endfor %}</tbody>
        </table>
      {% endif %}
    </section>
  {% endfor %}
</article>
{% endfor %}

{% if MinorObjects.Columns %}
<table>
  <thead><tr>{% for c in MinorObjects.Columns %}<th>{{ c }}</th>{% endfor %}</tr></thead>
  <tbody>{% for row in MinorObjects.Rows %}<tr>{% for c in MinorObjects.Columns %}<td>{{ row.get(c, '') }}</td>{% endfor %}</tr>{% endfor %}</tbody>
</table>
{% else %}<p>暂无小行星/彗星数据</p>{% endif %}
</body>
</html>
```

## 自带模板列表

详细信息生成器自带了一些模板，位于./InfoGen_Data/StreamingAssets/Templates/目录下：

| 名称 | 来源 | 简介 |
| --- | --- | --- |
| Default | 自带 | 默认模板 |
| Flat | [Design Prompts](https://designprompts.dev/saas) | 移除一切矫饰，拒绝三维幻觉——无投影、无斜面、无写实渐变、无纹理。它完全依赖通过尺寸、色彩与字体建立的层级。这不是为极简而极简，而是通过纯粹形式创造视觉趣味。 |
| DeepSeek-Navy | [Deepseek Harness官网](https://www.deepseek.com/harness/) | DeepSeek专属模板，用深空蓝的静谧包裹真实的产品界面实景，让工具本身成为最大的视觉说服力。拒绝花哨的插画与营销修辞，一切装饰都服务于"深邃、可信、开源科技"的气质。设计语言的根基是**深空蓝渐变 × 发丝级暗面 × 液态玻璃**。 |
| Qwen-Mint | [Qoder官网](https://qoder.cn/) | 千问专属模板，"清新、可信、有生机"，用大面积薄荷灰白留白建立秩序与专业感，只在关键处投入高饱和的绿色，让绿色成为信号而非底噪。拒绝花哨的渐变堆叠与暗黑赛博感，追求"办公桌上的一盆绿植"式的亲和科技。 |
| Seed-Matrix | [Trae官网](https://www.trae.cn/) | 豆包专属模板，"工程师写给工程师"的界面，黑底是终端的延伸，薄荷绿是唯一的生命信号。追求精确与信号感，拒绝一切装饰性柔和。 |
| Kimi-Οδύσσεια | [月之暗面招聘页面](https://careers.kimi.com/) | Kimi专属模板，一场从月之暗面出发、驶向璀璨星河的沉浸式漫游。主题定义为：“微光下的宇宙世界，璀璨星河在夜空中绽放，如梦如幻。”。用深空蓝黑承接大面积留白，以月白、荧光蓝和少量青紫光建立层级，让星云、星芒与月相成为视觉主角。每个场景只讲一句话，滚动不是翻页，而是推进航程。荧光蓝色星云缓慢移动，繁星从视野下方缓缓升起，所有运动都像呼吸一样安静、连续、可追溯。**本模板设计成本约为12CNY，全场最贵。** |
| MiMo-Halftone | [小米MiMo官网](https://mimo.xiaomimimo.com/desktop/) | 小米专属模板，底子是暖白纸张，纹理是老式半调网点印刷，唯一饱和色是一道橙色荧光笔。所有结构面都像纸叠纸靠暖发丝线与极柔阴影分层，绝不用强阴影或玻璃拟态。 |+

注：所有“模型专属模板”均为对应模型自举生成

## AI生成模板

如果你觉得设计模板太过于复杂，可以把这项工作交给AI，可以尝试使用以下要求让AI生成的结果更符合要求。

### 设计说明模板（扒股闻）

可以使用[这里](./Html设计说明模板)所给的模板（大肥鱼整理）进行填写，填写好以后上传到任意可以访问本地文件的AI客户端，完成后在对话框中输入提示词即可创建，填写示例见下文。

### 示例提示词

```text
根据用户上传的设计风格说明和./InfoGen_Data/Modules/SystemLoader.py:Jinja2Generator类，设计一套Jinja2模板，并写入./InfoGen_Data/StreamingAssets/Templates/<模板名>中。

模板使用语言：<目标语言>

要求：
0. 只能查看或修改给定的目录和文件，不能查看或修改别的地方（含Templates目录下的其他模板），可以使用<Python可执行文件>验证模板有效性，但不能编译或运行此程序
1. 要有侧边栏导航，行星系统分层次在侧边栏展示并可折叠，配备搜索框，点击物体可定位到正文的相应位置
2. 正文每个物体信息中的子物体列表要求可折叠
3. 大气成分和海洋成分以图表的形式呈现
4. 小行星列表配备搜索框
5. ...
...
```