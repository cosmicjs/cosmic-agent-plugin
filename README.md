# Cosmic Agent Plugin

Cosmic's MCP server and Agent Skills packaged as one portable
[Agent Plugin](https://agent-plugins.org) targeting spec version **1.0.0**.

[Cosmic](https://www.cosmicjs.com) is an AI-powered headless CMS with a REST API.
This repository is packaging only: it contains no product code. The MCP server it
configures is published as [`@cosmicjs/mcp`](https://www.npmjs.com/package/@cosmicjs/mcp),
and the skills are documentation for the
[`@cosmicjs/sdk`](https://www.npmjs.com/package/@cosmicjs/sdk) JavaScript and
TypeScript SDK and the [`@cosmicjs/cli`](https://www.npmjs.com/package/@cosmicjs/cli).

## Layout

```text
cosmic-agent-plugin/
├── plugin.json                              # manifest (Agent Plugins 1.0.0)
├── mcp.json                                 # MCP server configuration
├── skills/
│   ├── cosmic-cli/SKILL.md                  # CLI for agents with a terminal
│   ├── cosmic-sdk/SKILL.md                  # read and write content with the SDK
│   └── cosmic-content-modeling/SKILL.md     # object types and metafields
├── README.md
└── LICENSE
```

## What you get

Two MCP servers and three skills.

**`cosmic`** (stdio, via `npx @cosmicjs/mcp`) is the working server. With bucket
credentials it exposes tools for:

| Area | Tools |
|------|-------|
| Objects | list, get, create, update, delete |
| Media | list, get, upload, delete |
| Object types | list, get, create, update, delete |
| AI generation | text, image, video, audio |
| Content blocks | list |

Create, update, delete, upload, and AI generation require a write key. Everything
else works with a read key alone. Full tool reference:
[cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server).

Without bucket credentials, the stdio server starts the signup tools instead of
exiting.

**`cosmic-signup`** (Streamable HTTP, hosted at `mcp.cosmicjs.com/v1/agent`) is
the bootstrap server. It takes **no credentials at all** and exposes three tools
for provisioning a project: `cosmic_agent_signup`, `cosmic_agent_verify`, and
`cosmic_agent_status`. Pass `agent_key` from signup to verify and status. See
[the two-server split](#the-two-server-split) for why it exists and when an agent
should use it.

**Skills**

- `cosmic-cli`: signup, content modeling, drafts, `cosmic build`, scoped tokens,
  and payment links, for agents with a terminal.
- `cosmic-sdk`: objects, queries, media, imgix transforms, AI generation, and
  provisioning a free project when the user has no credentials yet.
- `cosmic-content-modeling`: object types, the metafield type table, validation
  rules, relationships, and rich-text fields.

## Environment variables

The `cosmic` server reads its credentials from the environment. Nothing in this
repository contains a key or a bucket slug, and nothing ever should.

The `cosmic-signup` server needs none of these, which is the point of it: if you
have no credentials yet, it can get you a bucket that has them.

| Variable | Required | Purpose |
|----------|----------|---------|
| `COSMIC_BUCKET_SLUG` | For bucket tools | Which bucket to operate on. Omit it to start signup tools |
| `COSMIC_TOKEN` | Yes, unless using bucket keys | Project API token (`cos_...`). Its scopes decide which tools succeed |
| `COSMIC_READ_KEY` | Only without a token | Authorizes read tools |
| `COSMIC_WRITE_KEY` | No | With a read key, authorizes writes, uploads, and AI generation. Omit it for a read-only install |

A project token is the safer choice for an agent: it is limited to the Buckets,
actions, and Object types you grant, and it can expire. Grant **Write drafts
only** (`drafts:write`) and the agent can create drafts and propose changes as
draft revisions, but publishing or deleting returns `403`, so a person publishes.
Create one in the Cosmic dashboard under **Project settings → API tokens**.
Bucket keys are under **Bucket → Settings → API Access**.
Sign up at [cosmicjs.com](https://www.cosmicjs.com): the free plan is free
forever and requires no credit card.

### Where to set them

Agent Plugins v1 has no portable mechanism for supplying a secret to a plugin.
Configured `env` values in `mcp.json` are visible package data, and clients expand
only `${PLUGIN_ROOT}` and `${PLUGIN_DATA}`, never `${COSMIC_READ_KEY}`
([spec §9.2](https://agent-plugins.org/specification#92-placeholder-expansion)).
So `mcp.json` here declares no credentials at all, and you supply them one of two
ways:

1. **Export them in the environment your client inherits** (shell profile, launch
   agent, or the client's own environment settings). This is the portable option.
2. **Set them in your client's native MCP configuration**, which is outside the
   Agent Plugins format but supported by every client listed below.

Treat `COSMIC_TOKEN` and `COSMIC_WRITE_KEY` as production credentials. Never put it in a browser
bundle, a client-side env var such as `NEXT_PUBLIC_*`, or a committed file.

## Install

### GitHub Copilot

```bash
copilot plugin install cosmicjs/cosmic-agent-plugin
```

Or `/plugin install` inside an interactive session. To enable it for a repository
instead, add it to `enabledPlugins` in `.github/copilot/settings.json`, which is
also the only form the Copilot cloud agent supports. See the
[CLI plugin reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference).

Note: Copilot's documented MCP config locations are `.mcp.json` at the plugin root
or `.github/mcp.json`. Whether its Agent Plugins mode reads the portable
`mcp.json` is not documented, so the skills may load while the MCP server does
not. If that happens, configure the server through Copilot's own MCP settings
using the environment variables below.

### VS Code

Set `chat.plugins.enabled` to `true`, then run **Chat: Install Plugin From
Source** from the Command Palette and enter:

```text
https://github.com/cosmicjs/cosmic-agent-plugin.git
```

For a local checkout, use the `chat.pluginLocations` setting instead:

```json
"chat.pluginLocations": {
  "/absolute/path/to/cosmic-agent-plugin": true
}
```

VS Code reads the portable `skills/` and `mcp.json` directly. See the
[Agent Plugins docs](https://code.visualstudio.com/docs/agent-customization/agent-plugins).

### Grok Build (formerly Cursor)

Install from the marketplace via **Customize** in the sidebar, or link a local
checkout for development:

```bash
git clone https://github.com/cosmicjs/cosmic-agent-plugin.git
ln -s "$PWD/cosmic-agent-plugin" ~/.cursor/plugins/local/cosmic
```

Restart Grok Build (formerly Cursor) or run **Developer: Reload Window**. See the
[Grok Build (formerly Cursor) plugins reference](https://cursor.com/docs/reference/plugins).

### Kiro

Kiro calls these "powers" and follows the Agent Plugins spec. In the Powers
panel, choose **Add Custom Power → Import power from GitHub**, enter
`https://github.com/cosmicjs/cosmic-agent-plugin`, and select **Install**. **Import
power from a folder** loads a local checkout. See the
[Kiro powers docs](https://kiro.dev/docs/powers/installation/).

Kiro manages MCP servers internally rather than writing to
`~/.kiro/settings/mcp.json`, and namespaces server names, so the `cosmic` server
appears prefixed.

### ChatGPT and Codex

Not supported through this package yet. OpenAI's plugin documentation specifies a
`.codex-plugin/plugin.json` manifest and a `.mcp.json` MCP config, neither of
which is the portable Agent Plugins layout, and its docs do not mention Agent
Plugins support. Until that changes, configure the Cosmic MCP server directly per
[cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server).

### Any conformant client

Every conformant client loads a plugin from a directory containing `plugin.json`,
so cloning the repository and pointing the client at the directory works
generally:

```bash
git clone https://github.com/cosmicjs/cosmic-agent-plugin.git
```

## Quickstart

```bash
git clone https://github.com/cosmicjs/cosmic-agent-plugin.git
# No account: load the plugin and ask it to sign up, or:
# cosmic agent-signup --email you@example.com --project "My Project" --agent-id local --json
export COSMIC_BUCKET_SLUG=your-bucket-slug
export COSMIC_TOKEN=cos_...   # from Project settings → API tokens
# Or, with bucket keys from Bucket → Settings → API Access:
# export COSMIC_READ_KEY=your-read-key
# export COSMIC_WRITE_KEY=your-write-key   # omit for a read-only install
# Load the cloned directory as a plugin, then ask: "List the object types in my Cosmic bucket"
```

## Validation

The package is validated on every push and pull request by
[`.github/workflows/validate.yml`](.github/workflows/validate.yml):

```bash
cd .github/scripts && npm install
node validate.mjs
```

`validate.mjs` checks `plugin.json` and `mcp.json` against byte-for-byte copies of
the canonical schemas from [agent-plugins.org/schemas](https://agent-plugins.org/schemas),
vendored into [`.github/schemas/`](.github/schemas). It also enforces the rules
JSON Schema cannot express: matching spec versions across both files, single-token
MCP commands, HTTPS on remote endpoints, no credentials in headers, no `env` value
that depends on expansion no client performs, valid
[Agent Skills](https://agentskills.io/specification) frontmatter, and a scan that
fails the build if a key or bucket slug is ever committed.

Two guards keep the job honest. A self-test runs the validator against
deliberately broken fixtures in
[`.github/scripts/fixtures/invalid/`](.github/scripts/fixtures) and fails if the
validator accepts them, so the check cannot decay into a no-op. A separate
`schema-drift` job diffs the vendored schemas against the published ones, so
validation stays offline and deterministic while drift still surfaces.

## The two-server split

`mcp.json` declares two servers because Cosmic's two hosted scopes have opposite
credential requirements, and only one of them can be expressed portably.

**`cosmic-signup` is remote**, because `https://mcp.cosmicjs.com/v1/agent` is one
fixed URL for every user and needs no credentials. That satisfies the spec's remote
rules with nothing left over, so the plugin points straight at it. An agent can
call `cosmic_agent_signup` on a machine that has never heard of Cosmic.

**`cosmic` is stdio**, because the hosted bucket endpoint cannot be expressed
portably. Its URL embeds the bucket slug
(`https://mcp.cosmicjs.com/v1/buckets/{bucket-slug}`) and it authenticates with an
`Authorization` header, while the spec forbids placeholder or environment expansion
in `url` and `headers` and forbids credentials in `headers`
([§7.2.1](https://agent-plugins.org/specification#721-discovery-and-configuration)).
A remote entry would therefore mean committing one customer's bucket slug and key
into a public repository. Running the same server locally over stdio moves the
credentials into your environment, where they belong.

### Which server an agent should use

Prefer `cosmic` whenever `COSMIC_BUCKET_SLUG` is set along with `COSMIC_TOKEN` or
`COSMIC_READ_KEY`. Reach
for `cosmic-signup` only when they are not, and note that a freshly provisioned
bucket starts restricted: 50 objects, 5 MB of media, no AI credits, and deleted
after 14 days unless the human completes the emailed verification. The `cosmic-sdk`
skill documents the whole flow, including the OTP the human has to relay back.

Clients that implement only stdio will skip `cosmic-signup` and keep everything
else, per [§7.2.2](https://agent-plugins.org/specification#722-loading-rules).

To use the hosted bucket endpoint anyway, configure it directly in your client as
described at [cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server).

## Registry submission checklist

The Agent Plugins spec deliberately leaves distribution to each client, so there
is no single registry. Four of the five clients need separate action and one is
blocked upstream.

**Prerequisites**

- [ ] Publish this repository as public at `github.com/cosmicjs/cosmic-agent-plugin`
- [ ] Confirm the `validate` workflow passes on `main`
- [ ] Confirm `@cosmicjs/mcp` on npm is at or above the version pinned in `mcp.json`
- [ ] Tag `v1.0.0` and cut a GitHub release

**Grok Build (formerly Cursor)**: the only client with a dedicated submission portal.

- [ ] Submit the repository URL at [cursor.com/marketplace/publish](https://cursor.com/marketplace/publish)
- [ ] Confirm the plugin passes Grok Build (formerly Cursor)'s submission checklist (open source, unique
      lowercase kebab-case `name`, conforms to the published schemas)
- [ ] Await manual review

**GitHub Copilot and VS Code** — one listing covers both, since VS Code consumes
the same GitHub-hosted marketplaces (`github/copilot-plugins` and
`github/awesome-copilot` by default).

- [ ] Open a pull request against [github/copilot-plugins](https://github.com/github/copilot-plugins)
      per its `CONTRIBUTING.md`
- [ ] Verify whether Copilot's Agent Plugins mode reads the portable `mcp.json`;
      if not, decide whether to add a `.mcp.json` alongside it
- [ ] Optional: self-host a marketplace via `.github/plugin/marketplace.json` so
      users can run `copilot plugin marketplace add cosmicjs/cosmic-agent-plugin`

**Kiro** — no documented submission process; the gallery is curated launch
partners.

- [ ] Confirm the manifest carries all six fields Kiro documents as required
      (`$schema`, `name`, `version`, `description`, `author`, `keywords`)
- [ ] Review `keywords`, which Kiro uses as the activation trigger
- [ ] Contact the Kiro team about gallery inclusion, since the only documented
      distribution path is a public repository plus **Import power from GitHub**

**ChatGPT / Codex** — blocked upstream. OpenAI documents `.codex-plugin/plugin.json`
and does not mention Agent Plugins, and its directory submission is a heavier
process requiring a verified developer identity, test cases, per-tool hints, and
domain verification.

- [ ] Decide whether to dual-package a `.codex-plugin/plugin.json` and `.mcp.json`
      or wait for OpenAI to adopt the portable format
- [ ] If dual-packaging, submit via the
      [plugin submission portal](https://developers.openai.com/plugins/deploy/submission)

**Ecosystem**

- [ ] Add the plugin to the [Compatible Clients](https://agent-plugins.org) listing
      if agent-plugins.org accepts plugin submissions
- [ ] Cross-link from [cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server)

The MCP server itself is separately listed on the
[MCP registry](https://registry.modelcontextprotocol.io) under the `com.cosmicjs`
namespace; that listing is maintained in the
[cosmicjs/cosmic-mcp](https://github.com/cosmicjs/cosmic-mcp) repository and is
not affected by this plugin.

## Versioning

`plugin.json` `version` follows Semantic Versioning and is independent of the
`@cosmicjs/mcp` version it configures. The `$schema` values in `plugin.json` and
`mcp.json` must always declare the same Agent Plugins version
([spec §10.1](https://agent-plugins.org/specification#101-specification-and-schema-versions));
CI enforces it.

## Links

- [Cosmic MCP server](https://www.cosmicjs.com/mcp-server)
- [Cosmic documentation](https://www.cosmicjs.com/docs)
- [Cosmic REST API reference](https://www.cosmicjs.com/docs/api)
- [Agent Plugins specification](https://agent-plugins.org/specification)
- [Agent Skills specification](https://agentskills.io/specification)
- [Discord community](https://discord.gg/cosmicjs)

## License

MIT. See [LICENSE](LICENSE).
