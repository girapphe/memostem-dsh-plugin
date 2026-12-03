// Diagnostic overlay (not part of the bundle): prints MemoStem MCP status, the
// skill catalog entry, and a probe (connect + tools/list only; calls no tool).
// Usage: dsh --profile web --patch scripts/diag.patch.yml --no-open --port 0

export const name = 'memostem-diag'
export const inject = ['mcpManager', 'skills']
const out = (label, v) => console.log(`[memostem-diag] ${label}: ${JSON.stringify(v)}`)
export function apply(ctx) {
  setTimeout(async () => {
    try {
      out('mcp list', ctx.mcpManager.list().filter(s => s.name === 'memostem'))
      const skills = await ctx.skills.list({ cwd: process.cwd() })
      out('skill', skills.filter(s => s.name === 'memostem').map(s => ({ name: s.name, provider: s.provider, source: s.source })))
      const body = await ctx.skills.get('memostem', { cwd: process.cwd() })
      out('skill body has DSH note', !!body?.content?.includes('DSH host notes'))
      const probe = await ctx.mcpManager.probe('memostem')
      out('probe', probe)
      out('mcp list after', ctx.mcpManager.list().filter(s => s.name === 'memostem'))
    } catch (e) { out('error', String(e?.stack ?? e)) }
    out('done', true)
  }, 4000)
}
