import type { Register } from '@minimax/mcode-plugin-extension';

export { state } from './state';

// The InfoGen MCP server name and the tool-name prefix the agent sees. The subagent is limited to
// the server named infogen, so tools are recognised by name and not by the optional server field.
const SERVER_NAME = 'infogen';
const TOOL_PREFIX = 'mcp__infogen__';
const MAX_ATTEMPTS = 3;

const isInfoGenTool = (server: string | undefined, toolName: string): boolean =>
  server === SERVER_NAME || toolName.startsWith(TOOL_PREFIX);

export const register: Register = (on) => {
  // Every activation starts clean, so a reload or a new conversation behaves the same way.
  on('session.start', async (ctx) => {
    await ctx.state.set('failures', 0);
    await ctx.state.set('notified', false);
  });

  // No matcher: this hook only observes, never delays or changes a turn.
  on('tool.result', async (ctx, e) => {
    if (!isInfoGenTool(e.server, e.toolName)) return;

    if (e.status === 'ok') {
      await ctx.state.set('failures', 0);
      await ctx.state.set('notified', false);
      return;
    }

    // A call the user denied is a permission decision, not a service failure.
    if (e.status !== 'error') return;

    const failures = ctx.state.get('failures') + 1;
    await ctx.state.set('failures', failures);

    if (failures < MAX_ATTEMPTS) return;
    if (ctx.state.get('notified')) return;

    await ctx.state.set('notified', true);
    await ctx.ui.toast(
      'InfoGen MCP 服务连续 3 次调用失败：请确认服务已启动（python InfoGen.py service mcp -n<namespace> -Dtransport=http），并确认端内 MCP 服务器页面里 infogen 的地址与端口一致。',
      { tone: 'warning' },
    );
  });
};
