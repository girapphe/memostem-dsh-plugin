// Compares skills/memostem with the hashes recorded for its upstream commit. Makes no network calls;
// `npm run skill:check` compares the recorded commit with upstream itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addHostNotes, diffFiles, gitBlobSha, MANIFEST_URL, SKILL_DIR, splitHostNotes } from '../scripts/sync-skill.js'

test('the bundled skill matches the recorded upstream commit apart from the dsh host notes', () => {
  const manifest = JSON.parse(readFileSync(MANIFEST_URL, 'utf8'))
  assert.match(manifest.commit, /^[0-9a-f]{40}$/)

  const dir = fileURLToPath(SKILL_DIR)
  const bundled = {}
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const file = relative(dir, join(entry.parentPath, entry.name))
    const content = readFileSync(join(dir, file))
    bundled[file] = gitBlobSha(file === 'SKILL.md' ? splitHostNotes(content.toString('utf8')).upstream : content)
  }
  assert.deepEqual(diffFiles(manifest.files, bundled), [], 'edit upstream and run `npm run skill:sync` instead')
})

test('gitBlobSha matches git hash-object', () => {
  assert.equal(gitBlobSha(''), 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
  assert.equal(gitBlobSha('hello\n'), 'ce013625030ba8dba906f756967f9e9ca394464a')
})

test('diffFiles reports added, changed, and removed files', () => {
  assert.deepEqual(diffFiles({ same: '1', changed: '1', removed: '1' }, { same: '1', changed: '2', added: '1' }),
    ['added', 'changed', 'removed'])
})

test('host notes survive a round trip and must be present', () => {
  const upstream = '---\nname: "x"\n---\n\n# Title\n'
  const notes = '<!-- dsh-host-notes:start -->\n$& notes\n<!-- dsh-host-notes:end -->\n\n'
  const combined = addHostNotes(upstream, notes)
  assert.equal(combined, `---\nname: "x"\n---\n\n${notes}# Title\n`)
  assert.deepEqual(splitHostNotes(combined), { notes, upstream })
  assert.throws(() => splitHostNotes(upstream), /no dsh-host-notes section/)
  assert.throws(() => addHostNotes('# Title\n', notes), /no frontmatter/)
})
