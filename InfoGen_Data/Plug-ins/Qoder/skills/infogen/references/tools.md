# InfoGen 查询工具参考

InfoGen 通过 MCP 服务（服务器名 `InfoGen`）暴露三个只读查询工具。在 Qoder 中其完整名称通常为
`mcp__InfoGen__QuerySystem`、`mcp__InfoGen__QueryAllObjectsInSystem`、`mcp__InfoGen__QueryObject`
（若端内对服务器做了重命名，前缀随之变化）。三者都只读取数据库，不写入、不修改任何数据。

数据来自事先用 `create system --store` 导入数据库的行星系统，命名空间在启动 MCP 服务时以 `-n<namespace>` 指定。
工具内部已绑定该命名空间，调用时无需也不应再传命名空间参数。

## QuerySystem

查询指定系统的概要信息。

- 参数
  - `SystemName` (str，必填)：系统名称或 ID。
- 返回
  - 命中：系统信息的 JSON 字符串，含 `system_id`、`main_id`、`n_stars`、`n_planets`、`n_dwarf_planets`、
    `n_satellites`、`n_minor_planets`、`n_comets`、`spectral_types`、`annotations`、`create_date`、`modified_date` 等。
  - 未命中：文本「没找到任何资源」。
- 用途：先确认系统是否存在、了解系统规模与恒星光谱型，再决定后续查询。

## QueryAllObjectsInSystem

列出指定系统内的全部物体（可按类型过滤）。

- 参数
  - `SystemName` (str，必填)：系统名称或 ID。
  - `ObjectType` (str，可选)：类型过滤，取值
    `Barycenter`（质心）、`Star`（恒星）、`Planet`（行星）、`DwarfPlanet`（矮行星）、
    `Moon`（卫星）、`DwarfMoon`（小卫星）、`Asteroid`（小行星）、`Comet`（彗星）。不传则不限制类型。
- 返回
  - 命中：TSV（制表符分隔）字符串，列含 `system`、`object_id`、`otype`、`ident`（主名称）、
    `parent_body`（父天体主名称）、`class`、`depth`，不含行索引。
  - 未命中：文本「没找到任何资源」。
- 用途：在生成前掌握系统成员清单与层级关系，定位目标物体的准确主名称或 ID。

## QueryObject

查询某个物体的完整模块数据（轨道、物理、大气、水圈、生物圈、环、子系统）。

- 参数
  - `ObjectName` (str，必填)：物体名称、别名或 ID。
  - `SystemName` (str，可选)：限定检索的系统；不传则搜索所有系统。
  - `ObjectType` (str，可选)：类型过滤，取值同 QueryAllObjectsInSystem。
- 返回
  - 命中唯一：该物体信息的 JSON 字符串（`ensure_ascii=False`）。只包含该物体实际“拥有”的属性，
    例如只有存在大气时才出现 `atmosphere` 及相关字段。可能含 `orbital_characteristics`、
    `physical_characteristics`、`atmosphere`、`hydrosphere`、`biosphere`、`rings`、`sub_systems`、
    `other_designations`、`annotations` 等。
  - 匹配多个：文本「匹配到多个物体：」加候选列表（系统、主名称、父天体）。此时必须列出候选请用户确认，不得自行选择后继续。
  - 未命中：文本「没有那个系统或物体」。
- 用途：在确认目标唯一后，获取生成所需的精确参数。

## 单位制（国际单位制）

QueryObject 返回的所有字段遵循国际单位制，引用时不得换算或混用：

- 长度米（面积平方米、体积立方米）；质量千克（密度千克每立方米）。
- 时间秒（`age` 为年，轨道 `epoch` 为 JD）；重力米每平方秒；速度米每秒。
- 光度瓦特；温度开氏度；压强帕斯卡；角度度。
- 成分 `fraction` 为体积分数的百分比。

## 字段枚举释义

行星类型 `class`：
- Ferria 铁质行星；Terra 岩质行星（类地行星）；Aquaria 水/冰质行星；Carbonia 碳质行星。
- Neptune / IceGiant 冰巨星；Jupiter / GasGiant 气态行星。
  当 `otype` 为 `Star` 却出现此值时，表示该物体为自由漂浮气态巨行星（亚棕矮星）。
- Chthonia / HeliumGiant 氦行星；Asteroid 小型物体（无实际意义）。
- 查询小行星/彗星时，工具会移除其 `class` 字段，避免误导生成。

环系统类型 `rings/ring_type`：
- CircumplanetaryDisk 星周盘；SaturnELike 类土星 E 环渐变环；JupiterTransparent 类木星暗环；
  NeptuneNarrow 类海王星窄环；UranusSparse 类天王星稀疏环；Colorful 彩色环。

生命字段：
- `biosphere/class`：Organic 有机生命；Exotic 奇异生命。
- `biosphere/type`：Unicellular 单细胞；Multicellular 多细胞。
- `biosphere/biome`：Marine 海洋；Terrestrial 陆地；Aerial/Floaters 空中；Subglacial 冰下。

## 推荐查询流程

1. 用 `QuerySystem` 确认系统存在并了解规模。
2. 用 `QueryAllObjectsInSystem` 列出成员，定位目标物体的准确主名称/ID 与层级。
3. 用 `QueryObject` 取目标完整数据；若返回「匹配到多个物体」，列出候选请用户确认后再继续。
4. 多星系统中，若用户未特别说明，“母恒星”指系统内所有恒星，而非仅物体环绕的那一颗。
5. 数据缺失时明确写出“该数据缺失”并说明影响，不得静默跳过或编造。