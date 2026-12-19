// Load test with stub services. Makes no network calls and needs no credential.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const skillDir = new URL('../skills/memostem/', import.meta.url)

test('every module passes node --check', () => {
  for (const file of ['index.js', 'skill.js', 'scripts/diag.js', 'test/load.test.js']) {
    execFileSync(process.execPath, ['--check', file], { cwd: root })
  }
})

test('index.js registers the MemoStem MCP server with a credential reference', async () => {
  const mod = await import('../index.js')
  assert.equal(mod.name, 'memostem')
  assert.deepEqual(mod.inject, ['mcpManager'])
  assert.equal(mod.DEFAULT_URL, 'https://mcp.memostem.com/mcp')

  const calls = []
  const ctx = { mcpManager: { register: (...args) => calls.push(args) } }
  mod.apply(ctx)
  mod.apply(ctx, { url: 'https://example.test/mcp' })

  assert.deepEqual(calls[0], ['memostem', {
    transport: 'streamable-http',
    url: 'https://mcp.memostem.com/mcp',
    headers: { Authorization: 'Bearer ${credential:MEMOSTEM_MCP_TOKEN}' },
  }])
  assert.equal(calls[1][1].url, 'https://example.test/mcp')
})

test('skill.js provides the packaged memostem skill', async () => {
  const mod = await import('../skill.js')
  assert.equal(mod.name, 'memostem-skill')
  assert.deepEqual(mod.inject, ['skills'])

  let factory
  mod.apply({ skills: { registerProvider: (f) => { factory = f } } })
  const provider = factory()
  const [entry] = await provider.list()
  assert.equal(entry.name, 'memostem')
  assert.equal(entry.provider, 'memostem')
  assert.equal(entry.resourceBase.kind, 'directory')
  assert.equal(entry.resourceBase.path, fileURLToPath(skillDir))
  assert.match(entry.description, /^Use when /)
  assert.notEqual(entry.description, 'Save, review, and reuse knowledge with MemoStem.')

  const body = await provider.get(entry)
  assert.equal(body.content, readFileSync(new URL('SKILL.md', skillDir), 'utf8'))
  assert.match(body.content, /^---\nname: "memostem"\n/)
  assert.ok(body.content.includes('## DSH host notes'))
})

test('skill files load and relative reference links resolve', () => {
  const refs = readdirSync(new URL('references/', skillDir))
  for (const file of refs.filter((f) => f.endsWith('.json'))) {
    JSON.parse(readFileSync(new URL(`references/${file}`, skillDir), 'utf8'))
  }
  for (const file of ['SKILL.md', ...refs.filter((f) => f.endsWith('.md')).map((f) => `references/${f}`)]) {
    const text = readFileSync(new URL(file, skillDir), 'utf8')
    for (const [, target] of text.matchAll(/\]\(((?:references\/)?[\w-]+\.(?:md|json))(?:#[\w-]+)?\)/g)) {
      const resolved = new URL(target, new URL(file, skillDir))
      assert.doesNotThrow(() => readFileSync(resolved), `${file} links to missing ${target}`)
    }
  }
})
