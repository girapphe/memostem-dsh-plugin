# @girapphe/dsh-plugin-memostem

> **Experimental.** This plugin is early-stage. Its behavior and install steps may change between releases.

This is a [DeepSeek Harness (dsh)](https://www.npmjs.com/package/@deepseek-ai/dsh) plugin bundle for MemoStem. It contributes two Cordis plugin rows:

| Row | Module | Needs | What it does |
|---|---|---|---|
| `memostem` | `index.js` | `ctx.mcpManager` | Registers the remote MemoStem MCP server (`streamable-http`, `https://mcp.memostem.com/mcp`) with `Authorization: Bearer ${credential:MEMOSTEM_MCP_TOKEN}` |
| `memostem-skill` | `skill.js` | `ctx.skills` | Provides the `memostem` skill (`skills/memostem/`) |

The MCP manager is mounted by the shipped `web` profile and Desktop, and since dsh 0.3 also by `sdk`. In profiles without it, such as `headless`, only the skill row activates, so the skill loads but has no MemoStem tools.

## Why a token instead of OAuth

dsh 0.2 has no OAuth flow for MCP servers. dsh 0.3 adds one, but this plugin supports both versions and does not use it yet. It authenticates with a **MemoStem MCP access token**, a personal token (`memostem_mcp_…`) that MemoStem issues to a signed-in account. The token is valid for 90 days and can be revoked at any time.

## Install

Requires dsh `>=0.2.2-rc.5 <0.4.0-0`. Tested with dsh `0.2.2-rc.5`, `0.3.0-rc.4`, and `0.3.0-rc.5`. Releases up to 0.1.1 stop at dsh 0.3 prereleases: dsh `0.3.0` itself refuses them, so update the plugin first.

```sh
dsh plugin --profile web add @girapphe/dsh-plugin-memostem
dsh --profile web --dump-config | grep -A4 '== @girapphe/dsh-plugin-memostem'
```

To update it, run the `add` command again with `@girapphe/dsh-plugin-memostem@latest`. To remove it: `dsh plugin --profile web remove @girapphe/dsh-plugin-memostem`.

The package is plain JavaScript with no build step and no runtime dependencies, so it needs no `allowBuilds` entry. To try an unreleased revision, install from git: `dsh plugin --profile web add github:girapphe/memostem-dsh-plugin#<sha>`.

## Token setup

1. Sign in at <https://www.memostem.com>, open **Settings → AI connections → Developer advanced settings**, enter a connection label, and click **Create token**. The new token is shown only once, so copy it right away. Select the scopes you need (`knowledge:drafts:create` is checked by default):
   - `knowledge:context:read`: read, search, and browse your approved knowledge (`list_knowledge_catalog`, `search_knowledge`, `get_knowledge_context`, `browse_memostem_cards`, …). It is unchecked by default, so select it for any retrieval task.
   - `knowledge:drafts:create`: create private, pending drafts, and save selected text as a private note where MemoStem offers `save_private_note`
   - `knowledge:drafts:status`: check submitted draft batches
2. Store the token as the dsh credential `MEMOSTEM_MCP_TOKEN`. Use one of these places, listed from highest priority to lowest:
   - `$DSH_HOME/.credentials.yaml` (default `~/.dsh/.credentials.yaml`, mode `600`):
     ```yaml
     version: 1
     refs:
       MEMOSTEM_MCP_TOKEN: <your token>
     ```
   - the launch environment: `MEMOSTEM_MCP_TOKEN=… dsh --profile web`
   - the project's `.env`
   - `$DSH_HOME/.env`

   Never commit the token or paste it into a chat.

Until the credential exists, the server stays in `waiting-credentials` and exposes no tools. An empty value counts as missing. If the token is invalid, expired, or revoked, MemoStem answers `401`. dsh reports that as a connection failure and retries a limited number of times, so create a new token.

## Verify

From a checkout of the repository (the diagnostic overlay is not part of the npm package):

```sh
dsh --profile web --patch scripts/diag.patch.yml --no-open --port 0   # Ctrl-C after "[memostem-diag] done"
```

The overlay prints the server status, the skill catalog entry, and a probe that only connects and lists tools. Expected results:

| State | `probe` / status |
|---|---|
| No credential | `waiting-credentials` … `credential "MEMOSTEM_MCP_TOKEN" is not configured` |
| Invalid, expired, or revoked token | `Version negotiation failed: the server requires authorization (HTTP 401)` |
| Token containing a line break | `"Bearer [redacted]" is an invalid header value` |
| Valid token | `ok: true` and MemoStem tool names (`check_memostem_connection`, `list_knowledge_catalog`, …) |

Then, in the web UI, ask the agent to "check my MemoStem connection". This calls the read-only `check_memostem_connection`.

## Endpoint

The default is `https://mcp.memostem.com/mcp`, the production endpoint documented in upstream [`docs/mcp.md`](https://github.com/girapphe/memostem-plugins/blob/main/docs/mcp.md). To use another one, override the row's config in your profile `cordis.patch.yml`:

```yaml
- id: memostem
  config:
    url: https://www.memostem.com/api/mcp
```

The URL above is the one releases up to 0.1.0 used, and it is still served. An omitted or null `url` means the default. dsh reports an empty string as a row that did not activate, and a malformed URL as a connection failure (`Invalid URL`).

dsh sends your token to whatever URL you configure, so use only an `https` endpoint you trust.

## Skill source

`skills/memostem/` is copied from [`girapphe/memostem-plugins`](https://github.com/girapphe/memostem-plugins/tree/main/plugins/memostem/skills/memostem). `scripts/skill-upstream.json` records the exact upstream commit and the Git hash of each file. There are two deliberate differences:

- `SKILL.md` has an added "DSH host notes" section between the `dsh-host-notes` markers. It tells the agent to use a token wherever the skill mentions OAuth, and to save with `provider: "other"`.
- `agents/openai.yaml` is omitted because it is specific to ChatGPT.

Make every other change upstream, then sync it here:

```sh
npm run skill:check   # report drift from upstream main; exits 1 if there is any (network)
npm run skill:sync    # copy the latest upstream files, keep the host notes, and record the commit (network)
```

`npm test` compares the files with the recorded hashes offline. The **Skill drift** workflow runs `skill:check` weekly and on pull requests that touch the skill.

## Development checks

```sh
npm ci
npm test
```

The tests load both modules with stub services, compare the skill with its recorded upstream hashes, check the supported dsh range, and check the exact contents of the `npm pack` tarball. They need no credential and make no network calls. CI runs them on Node 24.9.0, 24, and 26 for pull requests and `main`. Maintainers release by following [RELEASING.md](https://github.com/girapphe/memostem-dsh-plugin/blob/main/.github/RELEASING.md).

## Known limitations

- Token-only. There is no in-dsh sign-in, and the OAuth-oriented onboarding tools (`connect_memostem`, guest shelf claim) are not useful here.
- The MCP server registers only in profiles that mount `dsh-mcp-manager`.
- dsh 0.4 and later are refused until they are tested.
