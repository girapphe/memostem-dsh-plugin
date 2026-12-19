# @girapphe/dsh-plugin-memostem

> **Experimental.** This plugin is early-stage. Its behavior and install steps may change between releases.

This is a [DeepSeek Harness (dsh)](https://www.npmjs.com/package/@deepseek-ai/dsh) plugin bundle for MemoStem. It contributes two Cordis plugin rows:

| Row | Module | Needs | What it does |
|---|---|---|---|
| `memostem` | `index.js` | `ctx.mcpManager` | Registers the remote MemoStem MCP server (`streamable-http`, `https://mcp.memostem.com/mcp`) with `Authorization: Bearer ${credential:MEMOSTEM_MCP_TOKEN}` |
| `memostem-skill` | `skill.js` | `ctx.skills` | Provides the `memostem` skill (`skills/memostem/`) |

The MCP manager is mounted only by profiles built on `@deepseek-ai/dsh-web-app`, such as the shipped `web` profile and Desktop. In other profiles, such as `headless`, only the skill row activates.

## Why a token instead of OAuth

`dsh-mcp-manager` / `dsh-mcp-client` have no OAuth flow. Their README says an authorization challenge "surfaces as an ordinary connection failure". So this plugin authenticates with a **MemoStem MCP access token**, a personal token (`memostem_mcp_…`) that MemoStem issues to a signed-in account. It is valid for 90 days and can be revoked at any time.

## Install

Tested with dsh `0.2.2-rc.5`.

```sh
dsh plugin --profile web add @girapphe/dsh-plugin-memostem
dsh --profile web --dump-config | grep -A4 '== @girapphe/dsh-plugin-memostem'
```

To remove it: `dsh plugin --profile web remove @girapphe/dsh-plugin-memostem`.

The package is plain JavaScript with no build step and no dependencies, so it needs no `allowBuilds` entry. To try an unreleased revision, install from git: `dsh plugin --profile web add github:girapphe/memostem-dsh-plugin#<sha>`.

## Token setup

1. Sign in at <https://www.memostem.com>, open **Settings → AI connections → Developer advanced settings**, enter a connection label, and click **Create token**. The new token is shown only once, so copy it right away. Select the scopes you need (`knowledge:drafts:create` is checked by default):
   - `knowledge:context:read`: read, search, and browse your approved knowledge (`list_knowledge_catalog`, `search_knowledge`, `get_knowledge_context`, `browse_memostem_cards`, …). It is unchecked by default, so select it for any retrieval task.
   - `knowledge:drafts:create`: create private, pending drafts (the default scope)
   - `knowledge:drafts:status`: check submitted draft batches
2. Store the token as the dsh credential `MEMOSTEM_MCP_TOKEN`. Use one of these places, listed from highest priority to lowest:
   - `$DSH_HOME/.credentials.yaml` (default `~/.dsh/.credentials.yaml`, mode `600`):
     ```yaml
     version: 1
     refs:
       MEMOSTEM_MCP_TOKEN: <your token>
     ```
   - the launch environment: `MEMOSTEM_MCP_TOKEN=… dsh --profile web`
   - `$DSH_HOME/.env`

   Never commit the token or paste it into a chat.

Until the credential exists, the server stays in `waiting-credentials` and exposes no tools. If the token is invalid, expired, or revoked, MemoStem answers `401`. dsh reports that as a connection failure, so create a new token.

## Verify

From a checkout of the repository (the diagnostic overlay is not part of the npm package):

```sh
dsh --profile web --patch scripts/diag.patch.yml --no-open --port 0   # Ctrl-C after "[memostem-diag] done"
```

The overlay prints the server status, the skill catalog entry, and a probe that only connects and lists tools. Expected results:

| State | `probe` / status |
|---|---|
| No credential | `waiting-credentials` … `credential "MEMOSTEM_MCP_TOKEN" is not configured` |
| Bad/expired token | `Version negotiation failed: the server requires authorization (HTTP 401)` |
| Valid token | `ok: true` and MemoStem tool names (`check_memostem_connection`, `list_knowledge_catalog`, …) |

Then, in the web UI, ask the agent to "check my MemoStem connection". This calls the read-only `check_memostem_connection`.

## Endpoint

The default is `https://mcp.memostem.com/mcp`, the canonical production endpoint. It is the `url` in upstream `server.json`, the endpoint in `docs/mcp.md`, and the `resource` in its OAuth protected-resource metadata. Upstream `docs/mcp.md` documents personal tokens on this URL with `Authorization: Bearer …`. An unauthenticated `tools/list` returns the same tools from both endpoints, and both reject an invalid bearer token with the same `401` challenge.

Releases up to 0.1.0 used `https://www.memostem.com/api/mcp`. That URL is still served by the same deployment and advertises the same scopes. To keep using it, or to use any other endpoint, override the row's config in your profile `cordis.patch.yml`:

```yaml
- id: memostem
  config:
    url: https://www.memostem.com/api/mcp
```

## Skill source

`skills/memostem/` is copied from `girapphe/memostem-plugins` at `plugins/memostem/skills/memostem` (commit `bce21fd`). The only addition is a "DSH host notes" section about token auth. `agents/openai.yaml` is omitted because it is specific to ChatGPT. Keep this copy in sync with upstream manually.

## Development checks

```sh
npm test   # node --check on every module, plus a load test for index.js, skill.js, and the skill files
```

The test uses stub services and makes no network calls.

## Known limitations

- Token-only. There is no in-dsh sign-in, and the OAuth-oriented onboarding tools (`connect_memostem`, guest shelf claim) are not useful here.
- The MCP server registers only in profiles that mount `dsh-mcp-manager`.
- `engines.dsh` is pinned to `>=0.2.2-rc.5 <0.3.0`, the range tested.
