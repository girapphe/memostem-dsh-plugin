// Packs the package and checks exactly which files would be published.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MANIFEST_URL } from '../scripts/sync-skill.js'

test('npm pack contains exactly the runtime files and the bundled skill', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'memostem-pack-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  execFileSync('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', dir], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
  })
  const [tarball, ...others] = readdirSync(dir)
  assert.deepEqual(others, [])

  const packed = execFileSync('tar', ['-tzf', join(dir, tarball)], { encoding: 'utf8' }).trim().split('\n')
  const { files } = JSON.parse(readFileSync(MANIFEST_URL, 'utf8'))
  const expected = [
    'LICENSE', 'README.md', 'cordis.patch.yml', 'index.js', 'package.json', 'skill.js',
    ...Object.keys(files).map((file) => `skills/memostem/${file}`),
  ]
  assert.deepEqual(packed.sort(), expected.map((file) => `package/${file}`).sort())
})
