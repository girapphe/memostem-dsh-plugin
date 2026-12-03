/**
 * EXPERIMENTAL: provides the packaged `memostem` skill to dsh's skill registry,
 * following the shape of dsh's bundled skill providers (e.g. dsh-skill-badge).
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const name = 'memostem-skill'
export const inject = ['skills']

const PROVIDER_NAME = 'memostem'
// Same value as BUNDLED_SKILL_RANK in @deepseek-ai/dsh-skill (kept local to avoid a dependency).
const BUNDLED_SKILL_RANK = 600
const SKILL_DIR_URL = new URL('./skills/memostem/', import.meta.url)
const SKILL_BODY_URL = new URL('SKILL.md', SKILL_DIR_URL)
const RESOURCE_BASE = { kind: 'directory', path: fileURLToPath(SKILL_DIR_URL) }
const INVOCATION = { modelInvocable: true, userInvocable: true }

/** Read `description` from the SKILL.md frontmatter so the catalog matches the body. */
async function readDescription() {
  const text = await readFile(SKILL_BODY_URL, 'utf8')
  const match = /^description:\s*"(.*)"\s*$/m.exec(text.split(/^---\s*$/m)[1] ?? '')
  return match ? match[1] : 'Save, review, and reuse knowledge with MemoStem.'
}

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx) {
  const provider = {
    name: PROVIDER_NAME,
    async list() {
      return [{
        name: 'memostem',
        description: await readDescription(),
        invocation: INVOCATION,
        provider: PROVIDER_NAME,
        source: 'bundled',
        resourceBase: RESOURCE_BASE,
        rank: BUNDLED_SKILL_RANK,
        locator: SKILL_BODY_URL,
      }]
    },
    async get(candidate) {
      return {
        name: candidate.name,
        description: candidate.description,
        invocation: INVOCATION,
        provider: PROVIDER_NAME,
        source: 'bundled',
        resourceBase: RESOURCE_BASE,
        content: await readFile(SKILL_BODY_URL, 'utf8'),
      }
    },
  }
  ctx.skills.registerProvider(() => provider)
}
