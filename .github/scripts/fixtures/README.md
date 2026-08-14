# Validator fixtures

`invalid/` is a deliberately broken Agent Plugins package. CI runs the validator
against it and fails the build if the validator *passes*, which keeps the real
validation job from silently degrading into a no-op.

Nothing in this directory is part of the portable plugin package. The `fixtures`
directory is skipped by the credential scan, because the fake keys here exist
precisely to prove the scan fires.

Each fixture problem maps to a check in `../validate.mjs`:

| Fixture defect | Check |
|----------------|-------|
| `plugin.json` name `Cosmic--Bad` | plugin name character set and consecutive hyphens (spec 5.5) |
| `plugin.json` top-level `dependencies` | closed manifest schema (spec 5.2) |
| `mcp.json` `env` using `${COSMIC_READ_KEY}` | no client expands arbitrary variables (spec 9.2) |
| `mcp.json` `Authorization` header | credentials must not be committed in headers (spec 7.2.1) |
| `mcp.json` `http://` non-loopback URL | remote endpoints must use HTTPS (spec 7.2.1) |
| `skills/broken/SKILL.md` name mismatch | skill name must match its directory |
| `skills/broken/SKILL.md` description | description must say when to invoke the skill |
