# InfoGen-MiniMax

加入了 AI 的 SpaceEngine 详细信息生成器（InfoGen）插件，适配 SpaceEngine 0.99x，可向下兼容 0.980。

New SpaceEngine Detailed Information Generator with AI.

| 项目 | 内容 |
| --- | --- |
| 插件名 | `infogen-minimax`（显示名 InfoGen-MiniMax） |
| 插件版本 | 26.2.0（对应 InfoGen 软件版本 26H2；插件清单要求 SemVer，所以写作 26.2.0） |
| 作者 | StellarDX |
| 导入方式 | 手动导入，没有安装脚本，不推送任何安装源 |

## 这个插件提供什么

- 一个子 Agent `infogen-minimax:infogen`（InfoGen 助手）：通过 InfoGen 的 MCP 服务查询行星系统数据，并按 InfoGen 的全局提示词生成扩展设定。
- 一个扩展（`hooks/`）：只观察 InfoGen MCP 工具的调用结果，连续 3 次失败时在窗口顶部弹一条静默提示，不添加任何常驻界面。
- 插件不自带 MCP 配置，也不自带 Skill：InfoGen 的 MCP 服务在端内「MCP 服务器」页面添加，地址和启用状态都可以随时在端内修改（见下文）。

## 目录结构

```text
MiniMax-Code/
├── .minimax-plugin/plugin.json   插件清单
├── agents/infogen.md             子 Agent（InfoGen 助手）
├── hooks/hooks.json              扩展入口声明
├── hooks/register.tsx            扩展模块：观察 InfoGen 工具结果并提示
├── hooks/state.ts                扩展的会话状态
├── icon.png / icon-dark.png      占位图标（软件本身没有 Logo，可自行替换）
└── README.md
```

## 前置条件：启动 InfoGen 的 MCP 服务

```bash
python InfoGen.py service mcp -n<namespace> -Dtransport=http --mcp-global-prompt-instruction
```

- `-n<namespace>` 必填，且要与导入数据时使用的命名空间一致。
- 默认监听 8000 端口；换端口加 `-Dport=<端口>`。
- 加上 `--mcp-global-prompt-instruction`，服务才会把 `Global.txt` 放进 MCP 的 `instructions` 字段。
- 加 `-6` 改为监听 IPv6 地址 `::1`。

## 导入（手动）

1. 把整个 `MiniMax-Code` 目录复制到 MiniMax Code 本地插件目录下的 `plugins` 文件夹，目录名保持 `MiniMax-Code`：
   - Windows：`C:\Users\<用户名>\.minimax\plugins\MiniMax-Code\`
   - macOS / Linux：`~/.minimax/plugins/MiniMax-Code/`
   - 如果使用了独立 profile，路径是 `<数据目录>-<profile>/plugins/`。
2. 在 MiniMax Code 的插件管理里启用 InfoGen-MiniMax。
3. 新建一个会话（旧会话不会自动加载新插件）。

插件没有安装脚本，也不从任何安装源下载；删除该目录即可卸载。

## 在端内添加 InfoGen 的 MCP 服务器（一次性）

插件不自带 MCP 配置，需要在端内添加一次，之后地址、端口、启用状态都可以在端内随时修改：

1. 打开 MiniMax Code 的「MCP 服务器」页面，新增一个服务器。
2. 名称必须填 `infogen`（子 Agent 只认这个名字）。
3. 传输方式选 `streamable-http`，URL 填 `http://localhost:8000/mcp`。
4. 保存并启用；可以在同一页面用连接测试确认服务可达。

JSON 模式下可以直接粘贴：

```json
{
  "mcpServers": {
    "infogen": {
      "type": "streamable-http",
      "url": "http://localhost:8000/mcp",
      "description": "InfoGen 查询服务",
      "timeout": 30000
    }
  }
}
```

- 换端口或改用 IPv6（`http://[::1]:8000/mcp`）时，只改这个 URL 即可，不需要改插件。
- 不使用 InfoGen 时，可以在同一页面停用该服务器。

## 使用

只有你明确声明启用时，InfoGen 助手才会被调用，其他情况不会触发。例如：

- "使用 InfoGen 助手，查询 RS-1234 系统里有哪些行星，并为最像地球的那颗生成文明设定"
- "用 infogen-minimax:infogen 为 Kepler-1512 的行星写一份矿产资源设定"

主 Agent 会通过 `task` 工具把任务委派给 `infogen-minimax:infogen`。

## 全局提示词的获取顺序

1. InfoGen MCP 服务通过 `instructions` 字段下发的全局提示词（启动服务时加 `--mcp-global-prompt-instruction`）；
2. 会话工作区里的 `InfoGen_Data/StreamingAssets/Prompts/Global.txt`；
3. 插件 `agents/infogen.md` 内嵌的 26H2 版本副本。

## MCP 服务未启动时

- InfoGen 助手遇到工具调用失败时最多尝试 3 次，每次调用都会让客户端重新尝试连接。
- 连续 3 次失败后，助手停止重试、不编造数据，用一两句话说明服务未启动或不可达，然后正常结束本次任务。
- 同时扩展会在窗口顶部弹一条静默提示（无声音、不打断、不影响其他功能）。
- 服务恢复后工具自动可用，不需要重新导入插件。
- 扩展自身异常会被客户端自动熔断，不影响插件的其他能力；被用户拒绝授权的调用不算服务故障。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 找不到 InfoGen 助手 | 确认导入的是含 `.minimax-plugin/plugin.json` 的 `MiniMax-Code` 目录本身，插件已启用，并新建了会话 |
| 助手说没有 InfoGen 工具 | 确认端内已添加名为 `infogen` 的服务器并启用；名称必须是 `infogen` |
| 连接失败或工具报错 | 确认 MCP 服务已启动、URL 与端口一致；用 IPv6 时服务要以 `-6` 启动 |
| 连接成功但查询无结果 | 确认服务启动时的 `-n<namespace>` 与导入数据时的命名空间一致，且数据库配置仍然有效 |
| 助手没有遵守全局提示词 | 启动服务时加上 `--mcp-global-prompt-instruction`；或者在 InfoGen 所在的工作区里提问，让助手读到 `Global.txt` |
| 插件在旧版客户端里无法加载 | 子 Agent 与扩展需要较新的 MiniMax Code 版本，请升级客户端 |

## 说明

- 插件包内不含任何凭据、令牌或用户数据。
- `icon.png` 与 `icon-dark.png` 是占位图标（软件本身没有 Logo），可以替换为任意 PNG、JPEG 或 WebP 图片。
