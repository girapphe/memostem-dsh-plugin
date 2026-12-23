// Compare skills/memostem with its upstream source, or copy a newer version.
// Usage: node scripts/sync-skill.js [--write]
// Without --write it only reports drift, and exits 1 when there is any.

import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'

export const SKILL_DIR = new URL('../skills/memostem/', import.meta.url)
export const MANIFEST_URL = new URL('skill-upstream.json', import.meta.url)

const HOST_NOTES = /<!-- dsh-host-notes:start -->\n[\s\S]*?<!-- dsh-host-notes:end -->\n\n/

/** The hash Git and the GitHub tree API use for a file. */
export function gitBlobSha(content) {
  const body = Buffer.from(content)
  return createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')
}

/** Separate the dsh-only section from the upstream text of SKILL.md. */
export function splitHostNotes(text) {
  const notes = HOST_NOTES.exec(text)?.[0]
  if (!notes) throw new Error('SKILL.md has no dsh-host-notes section')
  return { notes, upstream: text.replace(notes, () => '') }
}

/** Insert the dsh-only section directly after the frontmatter. */
export function addHostNotes(upstream, notes) {
  const header = /^---\n[\s\S]*?\n---\n\n/.exec(upstream)?.[0]
  if (!header) throw new Error('upstream SKILL.md has no frontmatter')
  return header + notes + upstream.slice(header.length)
}

/** List the paths that were added, changed, or removed between two path-to-hash maps. */
export function diffFiles(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((path) => before[path] !== after[path])
    .sort()
}

async function get(url, headers) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) })
  if (!response.ok) throw new Error(`GET ${url} returned HTTP ${response.status}`)
  return response
}

async function main(write) {
  const manifest = JSON.parse(await readFile(MANIFEST_URL, 'utf8'))
  const { repository, path, omitted } = manifest
  const token = process.env.GITHUB_TOKEN
  const api = async (route) => (await get(`https://api.github.com/repos/${repository}/${route}`, {
    Accept: 'application/vnd.github+json',
    ...(token && { Authorization: `Bearer ${token}` }),
  })).json()
  const filesAt = async (ref) => {
    const { tree } = await api(`git/trees/${ref}:${encodeURIComponent(path)}?recursive=1`)
    return Object.fromEntries(tree
      .filter((entry) => entry.type === 'blob' && !omitted.includes(entry.path))
      .map((entry) => [entry.path, entry.sha]))
  }

  const [latest] = await api(`commits?sha=main&per_page=1&path=${encodeURIComponent(path)}`)
  const files = await filesAt(latest.sha)
  const changed = diffFiles(manifest.files, files)
  if (!write) {
    const wrong = diffFiles(await filesAt(manifest.commit), manifest.files)
    if (wrong.length) {
      throw new Error(`skill-upstream.json does not match upstream ${manifest.commit}: ${wrong.join(', ')}`)
    }
    if (changed.length) {
      throw new Error(`Upstream ${latest.sha} changed: ${changed.join(', ')}. Run: node scripts/sync-skill.js --write`)
    }
    console.log(`skills/memostem is up to date with ${repository} (recorded commit ${manifest.commit}).`)
    return
  }

  const { notes } = splitHostNotes(await readFile(new URL('SKILL.md', SKILL_DIR), 'utf8'))
  const downloads = await Promise.all(Object.entries(files).map(async ([file, sha]) => {
    const url = `https://raw.githubusercontent.com/${repository}/${latest.sha}/${path}/${file}`
    const content = Buffer.from(await (await get(url)).arrayBuffer())
    if (gitBlobSha(content) !== sha) throw new Error(`${file} does not match its upstream hash`)
    return [file, file === 'SKILL.md' ? addHostNotes(content.toString('utf8'), notes) : content]
  }))
  for (const [file, content] of downloads) {
    const target = new URL(file, SKILL_DIR)
    await mkdir(new URL('.', target), { recursive: true })
    await writeFile(target, content)
  }
  for (const file of Object.keys(manifest.files).filter((name) => !(name in files))) {
    await rm(new URL(file, SKILL_DIR), { force: true })
  }
  await writeFile(MANIFEST_URL, `${JSON.stringify({ ...manifest, commit: latest.sha, files }, null, 2)}\n`)
  console.log(`Synced skills/memostem to ${latest.sha}: ${changed.join(', ') || 'no upstream changes'}`)
}

if (import.meta.main) {
  await main(process.argv.includes('--write')).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
