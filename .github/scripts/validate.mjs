#!/usr/bin/env node

/**
 * Validates this repository as an Agent Plugins v1.0.0 package.
 *
 * Checks, in order:
 *   1. plugin.json against the canonical plugin schema
 *   2. mcp.json against the canonical MCP schema
 *   3. the Agent Plugins version declared by both files matches (spec 10.1)
 *   4. MCP server entries against the spec rules JSON Schema cannot express
 *   5. every skills/<dir>/SKILL.md against the Agent Skills frontmatter rules
 *   6. that no credential ever got committed
 *
 * The vendored schemas in ../schemas are byte-for-byte copies of the published
 * ones. Nothing here fetches over the network, so CI stays deterministic and
 * offline-safe; drift from the published schemas is caught by a separate job.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { parse as parseYaml } from 'yaml';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
// Defaults to this repository. `--root <dir>` lets the CI self-test point the
// validator at committed fixtures to prove it still rejects bad input.
const rootFlag = process.argv.indexOf('--root');
const REPO_ROOT =
  rootFlag === -1 ? resolve(SCRIPT_DIR, '..', '..') : resolve(process.argv[rootFlag + 1]);
const SCHEMA_DIR = join(SCRIPT_DIR, '..', 'schemas');

const SPEC_VERSION = '1.0.0';
const PLUGIN_SCHEMA_ID = `https://agent-plugins.org/schemas/${SPEC_VERSION}/plugin.schema.json`;
const MCP_SCHEMA_ID = `https://agent-plugins.org/schemas/${SPEC_VERSION}/mcp.schema.json`;

const SKILL_NAME_RE = /^(?!.*--)[a-z0-9]+(?:-[a-z0-9]+)*$/;

const failures = [];
const notes = [];

function fail(check, message) {
  failures.push(`${check}: ${message}`);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function exists(path) {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

const ajv = new Ajv2020({ allErrors: true, strict: false });

function validateAgainstSchema(check, schemaPath, dataPath) {
  const validate = ajv.compile(readJson(schemaPath));
  let data;
  try {
    data = readJson(dataPath);
  } catch (error) {
    fail(check, `is not valid JSON: ${error.message}`);
    return null;
  }
  if (!validate(data)) {
    for (const err of validate.errors) {
      fail(check, `${err.instancePath || '/'} ${err.message}`);
    }
  }
  return data;
}

// 1 + 2. Canonical schema validation.
const pluginPath = join(REPO_ROOT, 'plugin.json');
if (!exists(pluginPath)) {
  console.error('\n  FAIL   plugin.json: missing; a plugin MUST have a manifest at the plugin root (spec 4.1)\n');
  process.exit(1);
}
const plugin = validateAgainstSchema(
  'plugin.json',
  join(SCHEMA_DIR, 'plugin.schema.json'),
  pluginPath,
);

const mcpPath = join(REPO_ROOT, 'mcp.json');
const mcp = exists(mcpPath)
  ? validateAgainstSchema('mcp.json', join(SCHEMA_DIR, 'mcp.schema.json'), mcpPath)
  : null;

if (!exists(mcpPath)) notes.push('mcp.json absent, skipping MCP checks (valid per spec 6.2)');

// 3. Both documents must target the same Agent Plugins version (spec 10.1).
if (plugin && plugin.$schema !== PLUGIN_SCHEMA_ID) {
  fail('plugin.json', `$schema must be ${PLUGIN_SCHEMA_ID}`);
}
if (mcp && mcp.$schema !== MCP_SCHEMA_ID) {
  fail('mcp.json', `$schema must be ${MCP_SCHEMA_ID}, matching plugin.json (spec 10.1)`);
}

// 4. Spec rules for server entries that the JSON Schema does not encode.
for (const [name, server] of Object.entries(mcp?.mcpServers ?? {})) {
  const where = `mcp.json mcpServers.${name}`;

  if (server.type === 'stdio' && typeof server.command === 'string') {
    // A command is one executable token: a bare name or a ./ plugin-relative
    // path. Anything else is a shell string masquerading as a command (7.2.1).
    if (/\s/.test(server.command)) {
      fail(where, `command "${server.command}" must be a single token, not a shell string`);
    }
    if (server.command.startsWith('../') || server.command.startsWith('/')) {
      fail(where, `command "${server.command}" must be a bare name or a ./ plugin-relative path`);
    }
    if (server.command.startsWith('./') && !exists(join(REPO_ROOT, server.command))) {
      fail(where, `command "${server.command}" does not exist in the package`);
    }
    // Placeholder expansion covers only args, env, and cwd (spec 9.2).
    if (/\$\{PLUGIN_(ROOT|DATA)\}/.test(server.command)) {
      fail(where, 'command does not support placeholder expansion (spec 7.2.1)');
    }
    for (const [key, value] of Object.entries(server.env ?? {})) {
      // ${FOO} in env stays literal: clients expand only PLUGIN_ROOT and
      // PLUGIN_DATA, so this would ship the literal string to the server.
      const unexpandable = String(value).match(/\$\{(?!PLUGIN_ROOT|PLUGIN_DATA)([A-Z0-9_]+)\}/);
      if (unexpandable) {
        fail(
          where,
          `env.${key} references \${${unexpandable[1]}}, which no client expands (spec 9.2)`,
        );
      }
    }
  }

  if (server.type === 'streamable-http' || server.type === 'sse') {
    let url;
    try {
      url = new URL(server.url);
    } catch {
      fail(where, `url "${server.url}" is not an absolute URL`);
      continue;
    }
    if (!['http:', 'https:'].includes(url.protocol)) {
      fail(where, 'url must be http or https');
    }
    if (url.username || url.password) fail(where, 'url must not contain user information');
    if (url.hash) fail(where, 'url must not contain a fragment');
    const loopback =
      url.hostname === 'localhost' || /^(127\.|\[?::1\]?$)/.test(url.hostname);
    if (url.protocol === 'http:' && !loopback) {
      fail(where, 'non-loopback endpoints must use HTTPS (spec 7.2.1)');
    }
    const seen = new Set();
    for (const header of Object.keys(server.headers ?? {})) {
      const lower = header.toLowerCase();
      if (seen.has(lower)) fail(where, `duplicate header "${header}" under different casing`);
      seen.add(lower);
      if (['authorization', 'cookie', 'proxy-authorization'].includes(lower)) {
        fail(where, `header "${header}" would commit a credential; headers are public (spec 7.2.1)`);
      }
    }
  }
}

// 5. Agent Skills frontmatter (https://agentskills.io/specification).
const skillsDir = join(REPO_ROOT, 'skills');
if (!exists(skillsDir)) {
  notes.push('skills/ absent, skipping skill checks (valid per spec 6.2)');
} else {
  const skillDirs = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  if (skillDirs.length === 0) fail('skills/', 'contains no skill directories');

  for (const dir of skillDirs) {
    const where = `skills/${dir}/SKILL.md`;
    const skillPath = join(skillsDir, dir, 'SKILL.md');
    if (!exists(skillPath)) {
      fail(where, 'missing; a skill directory MUST contain SKILL.md');
      continue;
    }

    const raw = readFileSync(skillPath, 'utf8');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!match) {
      fail(where, 'missing YAML frontmatter delimited by ---');
      continue;
    }

    let front;
    try {
      front = parseYaml(match[1]);
    } catch (error) {
      fail(where, `frontmatter is not valid YAML: ${error.message}`);
      continue;
    }

    const { name, description } = front ?? {};

    if (typeof name !== 'string' || name.length === 0) {
      fail(where, 'frontmatter name is required');
    } else {
      if (name.length > 64) fail(where, `name is ${name.length} characters, max is 64`);
      if (!SKILL_NAME_RE.test(name)) {
        fail(where, `name "${name}" must be lowercase alphanumeric and single hyphens`);
      }
      if (name !== dir) fail(where, `name "${name}" must match its directory "${dir}"`);
    }

    if (typeof description !== 'string' || description.trim().length === 0) {
      fail(where, 'frontmatter description is required');
    } else if (description.length > 1024) {
      fail(where, `description is ${description.length} characters, max is 1024`);
    } else if (!/\bUse (when|this|for)\b/i.test(description)) {
      // The description is the only thing an agent sees before activating a
      // skill, so it has to say when to invoke it, not just what it does.
      fail(where, 'description must state when an agent should invoke the skill');
    }

    const body = raw.slice(match[0].length);
    const lines = body.split('\n').length;
    if (lines > 500) notes.push(`${where} body is ${lines} lines; the spec recommends under 500`);
  }
}

// 6. Nothing in the package may carry a credential or a real bucket slug.
const FORBIDDEN = [
  { re: /\bCOSMIC_(READ|WRITE)_KEY\s*[:=]\s*['"]?[A-Za-z0-9_-]{12,}/, what: 'a Cosmic API key' },
  { re: /\bcos_[A-Za-z0-9_-]{16,}/, what: 'a Cosmic project token' },
  { re: /\bCOSMIC_BUCKET_SLUG\s*[:=]\s*['"]?[a-z0-9-]{6,}/, what: 'a real bucket slug' },
  { re: /\bBearer\s+[A-Za-z0-9_-]{20,}/, what: 'a bearer token' },
  { re: /\bmongodb(\+srv)?:\/\/[^\s'"]+/, what: 'a database connection string' },
];
const PLACEHOLDERS =
  /(your-|YOUR_|example|placeholder|\.\.\.|<[a-z_]+>|\$\{|process\.env|xxx|recipe-blog)/i;

function scanTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'fixtures'].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      scanTree(full);
      continue;
    }
    if (!/\.(json|md|ya?ml|mjs|js|ts|env)$/.test(entry.name) && entry.name !== 'LICENSE') continue;

    const rel = full.slice(REPO_ROOT.length + 1);
    if (rel === '.github/scripts/validate.mjs') continue;

    readFileSync(full, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        for (const { re, what } of FORBIDDEN) {
          if (re.test(line) && !PLACEHOLDERS.test(line)) {
            fail('secret scan', `${rel}:${index + 1} looks like ${what}`);
          }
        }
      });
  }
}
scanTree(REPO_ROOT);

report();

function report() {
  for (const note of notes) console.log(`note     ${note}`);

  if (failures.length > 0) {
    console.error(`\n${failures.length} problem(s) found:\n`);
    for (const failure of failures) console.error(`  FAIL   ${failure}`);
    console.error('');
    process.exit(1);
  }

  const skillCount = exists(skillsDir)
    ? readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).length
    : 0;
  const serverCount = Object.keys(mcp?.mcpServers ?? {}).length;

  console.log(
    `\nOK  Agent Plugins ${SPEC_VERSION}: plugin "${plugin.name}" v${plugin.version ?? '(unversioned)'}, ` +
      `${skillCount} skill(s), ${serverCount} MCP server(s)\n`,
  );
}
