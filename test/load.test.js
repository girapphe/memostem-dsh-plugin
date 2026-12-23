// Loads the plugin modules with stub services. Makes no network calls and needs no credential.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import semver from 'semver'
import * as plugin from '../index.js'
import * as skillPlugin from '../skill.js'

const root = new URL('../', import.meta.url)
const skillDir = new URL('skills/memostem/', root)

function register(...config) {
  const calls = []
  plugin.apply({ mcpManager: { register: (...args) => calls.push(args) } }, ...config)
  assert.equal(calls.length, 1)
  return calls[0]
}

function providerOf(module) {
  let factory
  module.apply({ skills: { registerProvider: (f) => { factory = f } } })
  return factory()
}

test('every bundle row names an exported plugin module', async () => {
  const patch = readFileSync(new URL('cordis.patch.yml', root), 'utf8')
  const rows = [...patch.matchAll(/- id: (\S+)\n\s+name: '([^']+)'/g)].map(([, id, name]) => [id, name])
  assert.deepEqual(rows.map(([id]) => id), ['memostem', 'memostem-skill'])
  for (const [id, specifier] of rows) {
    const module = await import(specifier)
    assert.equal(module.name, id)
    assert.equal(typeof module.apply, 'function')
  }
})

test('engines.dsh accepts the dsh versions this plugin supports', () => {
  const { engines } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
  // dsh checks the range with this same call, so prereleases take part in the match.
  const accepts = (version) => semver.satisfies(version, engines.dsh, { includePrerelease: true })
  for (const version of ['0.2.2-rc.5', '0.2.2', '0.3.0-rc.4', '0.3.0-rc.5', '0.3.0', '0.3.1']) {
    assert.ok(accepts(version), `dsh ${version} must be accepted`)
  }
  for (const version of ['0.2.2-rc.4', '0.4.0-alpha.1', '0.4.0']) {
    assert.ok(!accepts(version), `dsh ${version} must be rejected`)
  }
})

test('index.js registers the server with a credential reference, never a token value', () => {
  process.env.MEMOSTEM_MCP_TOKEN = 'placeholder-from-environment'
  try {
    assert.deepEqual(plugin.inject, ['mcpManager'])
    assert.deepEqual(register(), ['memostem', {
      transport: 'streamable-http',
      url: 'https://mcp.memostem.com/mcp',
      headers: { Authorization: 'Bearer ${credential:MEMOSTEM_MCP_TOKEN}' },
    }])
  } finally {
    delete process.env.MEMOSTEM_MCP_TOKEN
  }
})

test('index.js uses the default endpoint when the row config sets no url', () => {
  for (const config of [undefined, null, {}, { url: undefined }, { url: null }]) {
    assert.equal(register(config)[1].url, plugin.DEFAULT_URL, `config ${JSON.stringify(config)}`)
  }
})

test('index.js passes any configured url through for dsh to validate', () => {
  for (const url of ['https://example.test/mcp', '', 'not a url']) {
    assert.equal(register({ url })[1].url, url)
  }
})

test('skill.js lists the packaged skill and loads its body without frontmatter', async () => {
  assert.deepEqual(skillPlugin.inject, ['skills'])
  const provider = providerOf(skillPlugin)
  const [entry, ...others] = await provider.list()
  assert.deepEqual(others, [])
  assert.equal(entry.name, 'memostem')
  assert.equal(entry.provider, provider.name)
  assert.equal(entry.source, 'bundled')
  assert.equal(entry.rank, 600)
  assert.deepEqual(entry.invocation, { modelInvocable: true, userInvocable: true })
  assert.deepEqual(entry.resourceBase, { kind: 'directory', path: fileURLToPath(skillDir) })
  assert.match(entry.description, /^Use when /)

  const skill = await provider.get(entry)
  assert.equal(skill.name, entry.name)
  assert.equal(skill.provider, entry.provider)
  assert.equal(skill.description, entry.description)
  assert.deepEqual(skill.resourceBase, entry.resourceBase)
  assert.match(skill.content, /^<!-- dsh-host-notes:start -->\n## DSH host notes/)
  const file = readFileSync(new URL('SKILL.md', skillDir), 'utf8')
  assert.ok(file.trimEnd().endsWith(skill.content))
})

test('skill.js rejects a missing or malformed SKILL.md', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'memostem-skill-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync(new URL('skill.js', root), join(dir, 'skill.mjs'))
  const provider = providerOf(await import(pathToFileURL(join(dir, 'skill.mjs'))))

  await assert.rejects(provider.list(), { code: 'ENOENT' })
  await assert.rejects(provider.get(), { code: 'ENOENT' })

  const file = join(dir, 'skills/memostem/SKILL.md')
  mkdirSync(join(dir, 'skills/memostem'), { recursive: true })
  for (const text of ['', '# No frontmatter\n', '---\nname: "memostem"\n---\n\nBody\n', '---\ndescription: "Unclosed"\n']) {
    writeFileSync(file, text)
    await assert.rejects(provider.list(), /no quoted description/, JSON.stringify(text))
  }

  writeFileSync(file, '---\ndescription: "Say \\"hi\\""\n---\n\nBody\n')
  assert.equal((await provider.list())[0].description, 'Say "hi"')
  assert.equal((await provider.get()).content, 'Body')
})

test('skill JSON references parse and relative links resolve', () => {
  const files = readdirSync(skillDir, { recursive: true })
  for (const file of files.filter((f) => f.endsWith('.json'))) {
    JSON.parse(readFileSync(new URL(file, skillDir), 'utf8'))
  }
  let links = 0
  for (const file of files.filter((f) => f.endsWith('.md'))) {
    const url = new URL(file, skillDir)
    for (const [, target] of readFileSync(url, 'utf8').matchAll(/\]\((?!https?:|#)([^)#\s]+)(?:#[^)]*)?\)/g)) {
      links += 1
      assert.doesNotThrow(() => readFileSync(new URL(target, url)), `${file} links to missing ${target}`)
    }
  }
  assert.ok(links > 0)
})

test('the diagnostic overlay loads', async () => {
  const diag = await import('../scripts/diag.js')
  assert.deepEqual(diag.inject, ['mcpManager', 'skills'])
  assert.equal(typeof diag.apply, 'function')
})
