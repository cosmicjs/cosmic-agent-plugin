---
name: cosmic-cli
description: Use the Cosmic CLI from a coding agent with a terminal. Covers agent signup, content modeling, drafts, --json and --yes, cosmic build, scoped tokens, and payment links. Use when the agent can run shell commands, when the user has no Cosmic account, or when deciding between the CLI and the Cosmic MCP server.
license: MIT
---

# Cosmic CLI

Use `@cosmicjs/cli` when you have a terminal. Prefer MCP when you only have MCP tools and no shell.

Install: `npm install -g @cosmicjs/cli` or `bun add -g @cosmicjs/cli`. Confirm with `cosmic --version`. Current docs assume 1.25.0 or later.

Always pass `--json` on data and mutation commands. Pass `--yes` when a non-billing command would otherwise prompt, such as creating a repository. Never pass `--yes` on a billing command unless the human approved that charge.

## CLI or MCP

| Situation | Use |
|---|---|
| You have a terminal | CLI |
| No account, and you have a terminal | `cosmic agent-signup` |
| MCP client, no terminal | MCP. Signup: the `cosmic-signup` server |
| Existing bucket in an MCP client | The `cosmic` MCP server with a project token or bucket keys |
| Payment link, and you have a terminal | `cosmic upgrade <plan> --json` or `cosmic billing buy-tokens --pack ... --json`. Do not add `--yes`. |
| Website traffic | `cosmic insights --json`. Add `--today`, `--days`, or `--project`. |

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

## Website traffic

`cosmic insights --json` reads the selected project's pageviews, visitors, sessions, bounce rate, top pages, and sources. `pages`, `sources`, and `events` return one report. Dates are UTC and default to the last 7 days. `--project` takes an ID or exact title and does not change the selected project. `--bucket` counts only traffic tagged with that bucket. This needs a login or an account token. Project tokens cannot read Insights. If no project is selected, the error lists the projects and their IDs.

## Build and payment links

```bash
cosmic build -p "A recipe blog" --repo-name recipe-blog --yes
```

```bash
cosmic upgrade team --json
```

`--json` without `--yes` returns `payment_url` and charges nothing. Send that link to the account owner.

`--yes` on `cosmic upgrade` or `cosmic billing` can charge the card on file. Do not pass `--yes` on a billing command unless the human approved that charge. `--link` also forces a payment link.

## Rules

- Ask for `human_email`. Never guess it.
- Give the human `dashboard_url` after verify.
- Never pass `--yes` on a billing command unless the human approved that charge.
- Never commit tokens or bucket keys.
