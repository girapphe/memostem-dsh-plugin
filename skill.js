/**
 * EXPERIMENTAL: provides the packaged `memostem` skill to dsh's skill registry,
 * following the shape of dsh's bundled skill providers (e.g. dsh-skill-badge).
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const name = 'memostem-skill'
export const inject = ['skills']

// Same value as BUNDLED_SKILL_RANK in @deepseek-ai/dsh-skill (kept local to avoid a dependency).
const BUNDLED_SKILL_RANK = 600
const SKILL_DIR_URL = new URL('./skills/memostem/', import.meta.url)
const SKILL_BODY_URL = new URL('SKILL.md', SKILL_DIR_URL)

const SKILL = {
  name: 'memostem',
  invocation: { modelInvocable: true, userInvocable: true },
  provider: 'memostem',
  source: 'bundled',
  resourceBase: { kind: 'directory', path: fileURLToPath(SKILL_DIR_URL) },
}

/** Split SKILL.md into its frontmatter description and the body dsh shows to the model. */
async function readSkill() {
  const text = await readFile(SKILL_BODY_URL, 'utf8')
  const [header, frontmatter] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text) ?? []
  const description = /^description: (".*")\r?$/m.exec(frontmatter ?? '')?.[1]
  if (!description) throw new Error('memostem SKILL.md has no quoted description in its frontmatter')
  return { description: JSON.parse(description), content: text.slice(header.length).trim() }
}

const provider = {
  name: SKILL.provider,
  async list() {
    const { description } = await readSkill()
    return [{ ...SKILL, description, rank: BUNDLED_SKILL_RANK, locator: SKILL_BODY_URL }]
  },
  async get() {
    return { ...SKILL, ...await readSkill() }
  },
}

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx) {
  ctx.skills.registerProvider(() => provider)
}
