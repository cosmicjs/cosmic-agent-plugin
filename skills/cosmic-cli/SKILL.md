---
name: cosmic-cli
description: Use the Cosmic CLI from a coding agent with a terminal. Covers agent signup, content modeling, drafts, --json and --yes, cosmic build, scoped tokens, and payment links. Use when the agent can run shell commands, when the user has no Cosmic account, or when deciding between the CLI and the Cosmic MCP server.
license: MIT
---

# Cosmic CLI

Use `@cosmicjs/cli` when you have a terminal. Prefer MCP when you only have MCP tools and no shell.

Install: `npm install -g @cosmicjs/cli` or `bun add -g @cosmicjs/cli`. Confirm with `cosmic --version`. Current docs assume 1.25.0 or later.

Always pass `--json` on data and mutation commands. Pass `--yes` when a command would otherwise prompt.

## CLI or MCP

| Situation | Use |
|---|---|
| You have a terminal | CLI |
| No account, and you have a terminal | `cosmic agent-signup` |
| MCP client, no terminal | MCP. Signup: the `cosmic-signup` server |
| Existing bucket in an MCP client | The `cosmic` MCP server with a project token or bucket keys |
| Payment link, and you have a terminal | `cosmic upgrade --json` or `cosmic billing ... --json` |

Do not mix both for the same write unless you are recovering from a missing tool.

## No Cosmic account

Ask for the human's email. Do not invent one.

```bash
cosmic agent-signup --email user@example.com --project "Recipe Blog" --agent-id my-agent --json
cosmic types create --title "Posts" --slug posts --metafields '[{"key":"body","title":"Body","type":"rich-text"}]' --json
cosmic objects create --type posts --title "Hello" --status draft --json
```

When the human pastes the 6-digit code:

```bash
cosmic agent-verify 123456 --json
```

Give the human `dashboard_url` from that JSON. Do not open it yourself. Unclaimed projects are deleted after 14 days.

If you have no terminal, call `cosmic_agent_signup` on `cosmic-signup`, keep `agent_key`, and pass it to `cosmic_agent_verify` and `cosmic_agent_status`. Then create content with the returned bucket keys through the SDK, or ask the human to reconnect the bucket server.

On `user_already_exists`, stop. Ask the human to log in and grant a project token.

## Existing project

```bash
export COSMIC_PROJECT_TOKEN=cos_YOUR_PROJECT_TOKEN
export COSMIC_BUCKET_SLUG=your-bucket-slug
cosmic types list --json
```

A drafts-only token (`drafts:write`) can create drafts. Publishing returns an error.

## Build and payment links

```bash
cosmic build -p "A recipe blog" --repo-name recipe-blog --yes
cosmic upgrade team --json
```

`--json` on billing commands returns `payment_url`. Send that link to the account owner. Creating a link charges nothing.

## Rules

- Ask for `human_email`. Never guess it.
- Give the human `dashboard_url` after verify.
- Never commit tokens or bucket keys.
