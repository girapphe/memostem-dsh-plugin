/**
 * EXPERIMENTAL: registers the MemoStem remote MCP server on dsh's MCP manager.
 *
 * dsh-mcp-client has no OAuth flow, so authentication uses a MemoStem MCP
 * access token (a `memostem_mcp_…` personal token issued in MemoStem settings)
 * resolved from the dsh credential store as MEMOSTEM_MCP_TOKEN. The token value
 * never appears in this package or in the registered entry.
 */

export const name = 'memostem'
export const inject = ['mcpManager']

export const DEFAULT_URL = 'https://www.memostem.com/api/mcp'

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ url?: string }} [config]
 */
export function apply(ctx, config = {}) {
  ctx.mcpManager.register('memostem', {
    transport: 'streamable-http',
    url: config.url ?? DEFAULT_URL,
    headers: { Authorization: 'Bearer ${credential:MEMOSTEM_MCP_TOKEN}' },
  })
}
