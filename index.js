/**
 * EXPERIMENTAL: registers the MemoStem remote MCP server on dsh's MCP manager.
 *
 * Authentication uses a MemoStem MCP access token (a `memostem_mcp_…` personal
 * token issued in MemoStem settings) that dsh resolves from its credential
 * store as MEMOSTEM_MCP_TOKEN. The token value never appears in this package or
 * in the registered entry.
 */

export const name = 'memostem'
export const inject = ['mcpManager']

export const DEFAULT_URL = 'https://mcp.memostem.com/mcp'

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ url?: string | null } | null} [config] `null` when the row has an empty `config:`.
 */
export function apply(ctx, config) {
  ctx.mcpManager.register('memostem', {
    transport: 'streamable-http',
    url: config?.url ?? DEFAULT_URL,
    headers: { Authorization: 'Bearer ${credential:MEMOSTEM_MCP_TOKEN}' },
  })
}
