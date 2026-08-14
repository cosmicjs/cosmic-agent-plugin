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
│   ├── cosmic-sdk/SKILL.md                  # read and write content with the SDK
│   └── cosmic-content-modeling/SKILL.md     # object types and metafields
├── README.md
└── LICENSE
```

## What you get

**MCP server** (`cosmic`, stdio, via `npx @cosmicjs/mcp`) exposing tools for:

| Area | Tools |
|------|-------|
| Objects | list, get, create, update, delete |
| Media | list, get, upload, delete |
| Object types | list, get, create, update, delete |
| AI generation | text, image, video |
| Content blocks | list |

Create, update, delete, upload, and AI generation require a write key. Everything
else works with a read key alone. Full tool reference:
[cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server).

**Skills**

- `cosmic-sdk` — objects, queries, media, imgix transforms, AI generation, and
  provisioning a free project when the user has no credentials yet.
- `cosmic-content-modeling` — object types, the metafield type table, validation
  rules, relationships, and rich-text fields.

## Environment variables

The MCP server reads its credentials from the environment. Nothing in this
repository contains a key or a bucket slug, and nothing ever should.

| Variable | Required | Purpose |
|----------|----------|---------|
| `COSMIC_BUCKET_SLUG` | Yes | Which bucket to operate on |
| `COSMIC_READ_KEY` | Yes | Authorizes read tools |
| `COSMIC_WRITE_KEY` | No | Authorizes writes, uploads, and AI generation. Omit it for a read-only install |

Find all three in the Cosmic dashboard under **Bucket → Settings → API Access**.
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

Treat `COSMIC_WRITE_KEY` as a production credential. Never put it in a browser
bundle, a client-side env var such as `NEXT_PUBLIC_*`, or a committed file.

## Install

Every conformant client loads a plugin from a directory containing `plugin.json`,
so cloning the repository and pointing your client at the directory works
everywhere:

```bash
git clone https://github.com/cosmicjs/cosmic-agent-plugin.git
```

Client-specific install paths are tracked in the checklist at the bottom of this
README. Consult your client's own Agent Plugins documentation for the exact
command or setting, since these differ per client and change as support lands.

## Quickstart

```bash
git clone https://github.com/cosmicjs/cosmic-agent-plugin.git
export COSMIC_BUCKET_SLUG=your-bucket-slug   # from Bucket → Settings → API Access
export COSMIC_READ_KEY=your-read-key
export COSMIC_WRITE_KEY=your-write-key       # omit for a read-only install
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

## Why stdio rather than the hosted endpoint

Cosmic runs a hosted Streamable HTTP MCP server, but it cannot be expressed as a
portable Agent Plugin today. Its URL embeds the bucket slug
(`https://mcp.cosmicjs.com/v1/buckets/{bucket-slug}`) and it authenticates with an
`Authorization` header. The spec forbids placeholder or environment expansion in
`url` and `headers`, and forbids embedding credentials in `headers`
([§7.2.1](https://agent-plugins.org/specification#721-discovery-and-configuration)),
so a remote entry would mean committing one customer's bucket slug and key into a
public repository.

`mcp.json` therefore declares the stdio transport, which every listed client
supports. To use the hosted endpoint instead, configure it directly in your client
as described at [cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server).

## Registry submission checklist

Listing the plugin with each client. Verify each client's current process against
its own documentation before submitting, since Agent Plugins shipped recently and
these processes are still settling.

- [ ] Publish this repository as public at `github.com/cosmicjs/cosmic-agent-plugin`
- [ ] Tag `v1.0.0` and cut a GitHub release
- [ ] Confirm the `validate` workflow passes on `main`
- [ ] **Cursor** — submit or list per the Cursor plugin documentation
- [ ] **GitHub Copilot** — submit or list per the Copilot extensibility documentation
- [ ] **VS Code** — submit or list per the VS Code Agent Plugins documentation
- [ ] **Kiro** — submit or list per the Kiro plugin documentation
- [ ] **ChatGPT / Codex** — submit or list per the OpenAI Codex plugin documentation
- [ ] Add the plugin to the [Compatible Clients](https://agent-plugins.org) ecosystem
      listing if agent-plugins.org accepts plugin submissions
- [ ] Cross-link from [cosmicjs.com/mcp-server](https://www.cosmicjs.com/mcp-server)
- [ ] Confirm `@cosmicjs/mcp` on npm is at or above the version pinned in `mcp.json`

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
