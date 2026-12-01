# InfoGen-Qoder

> 加入了AI的SpaceEngine详细信息生成器，适配0.99x，可向下兼容0.980。
>
> New SpaceEngine Detailed Information Generator with AI

注：本插件本身也是千问写的

InfoGen-Qoder 是 [DetailedInfoGen（InfoGen）](../../../README.md) 为 Qoder 提供的官方 Agent 插件，版本 `26H2`。
它把 InfoGen 的 MCP 查询工具、全局提示词与数据使用约束打包成一个开箱即用的行星系统扩展设定生成专家：
基于已导入数据库的天体数据与用户设定文档，生成矿产资源、文明形态、生态圈、宜居度评价、历史沿革等扩展设定。

## 插件构成

| 路径 | 作用 |
| --- | --- |
| `.qoder-plugin/plugin.json` | 插件清单（标识 `InfoGen-Qoder`，版本 `26H2`） |
| `.mcp.json` | 声明 InfoGen MCP 服务，默认连接 `http://localhost:8000/mcp` |
| `skills/infogen/SKILL.md` | 用户显式启用入口（`/infogen`），承载工作流与各项契约 |
| `agents/infogen.md` | InfoGen 扩展设定生成子代理，供隔离上下文执行 |
| `skills/infogen/references/tools.md` | 三个查询工具的参数、返回格式、单位制与字段枚举 |
| `skills/infogen/references/Global.txt` | 全局提示词副本，MCP 未下发 `instructions` 时作为回退 |

插件暴露的三个查询工具：`QuerySystem`（系统概要）、`QueryAllObjectsInSystem`（系统内全部物体）、
`QueryObject`（单个物体的轨道/物理/大气/水圈/生物圈/环/子系统完整数据）。

## 前提条件

1. 已通过 `create system --store` 把行星系统数据导入数据库，并记住导入时使用的命名空间。
2. 以 HTTP 模式启动 InfoGen 的 MCP 服务，并下发全局提示词：

   ```bash
   python InfoGen.py service mcp -n<namespace> -Dtransport=http --mcp-global-prompt-instruction
   ```

   - 加上 `--mcp-global-prompt-instruction`，服务才会把 `Global.txt` 放进 MCP 的 `instructions` 字段；
     不加时插件会回退读取包内 `references/Global.txt` 副本。
   - 需要换端口时用 `-Dport=<端口>`，并同步修改插件的 MCP 地址（见下文）。

## 手动导入

本插件采用**手动导入**，不含安装脚本，也不发布到 NPM 等安装源。

1. 打开 Qoder 的 **扩展（Extensions）** 视图，选择手动导入本地插件。
2. 指向本插件目录（源码树或安装前缀下的 `InfoGen_Data/Plug-ins/Qoder`），确认 `.qoder-plugin/plugin.json` 位于所选目录根下，不要多选或漏选一层父目录。
3. 导入后在 **扩展 → 已安装** 中可见 `InfoGen-Qoder`。插件目录会随 `cmake --install` 一起安装到 `<安装前缀>/InfoGen_Data/Plug-ins/`，导入时填源码树或安装前缀下的绝对路径均可。

## 启用方式

本 Agent **仅在用户显式启用时生效**，其他情况不连接 MCP、不查询数据、不生成内容，也不影响其他对话：

- 在会话输入框输入 `/infogen <任务>`，例如 `/infogen 为太阳系地球的火星生成矿产资源与文明设定`；
- 或明确声明启用，如「启用 InfoGen-Qoder」「用 InfoGen 帮我查系统并生成设定」。

未被显式启用时，插件不会自动激活。

## 在端内修改 MCP 地址

默认地址为 `http://localhost:8000/mcp`。换端口或换主机时，任选其一：

- 在 Qoder 的 MCP 连接器设置中找到 `InfoGen` 服务，直接修改其 URL；
- 或编辑本插件 `.mcp.json` 中 `mcpServers.InfoGen.url` 字段。

服务支持 stdio/http 等多种传输模式；本插件默认按 HTTP（Streamable HTTP）接入。若改用其他传输方式，请相应调整连接器配置。

## 服务不可达时的行为

MCP 服务未启动或暂时不可达不会让 Qoder 崩溃：插件会自动重试，连续失败 3 次后给出一条静默提醒并正常结束本次请求，
不影响客户端其他功能；服务恢复后工具自动可用，无需手动重连。

## 版本与兼容

- 插件版本：`26H2`，与 InfoGen 软件版本一致。
- 适配 SpaceEngine 0.99x，可向下兼容 0.980。