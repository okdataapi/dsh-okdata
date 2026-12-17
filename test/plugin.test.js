// npm test: checks what DeepSeek Harness reads from this package (the manifest, the bundle patch with its
// `!!js` values, the locale metadata and the skill), then connects once to the okdata MCP server without a
// key: it lists the tools and runs `find`, which is free. Set OKDATA_TEST_OFFLINE=1 to skip that last test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import jsYaml from 'js-yaml';
import { parse as parseYaml } from 'yaml';

const ROOT = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');
const pkg = JSON.parse(read('package.json'));
const PATCH_TEXT = read('cordis.patch.yml');
const MCP_URL = 'https://api.okdata.online/mcp';
const TOOLS = ['find', 'describe', 'call', 'collect_items', 'read_more', 'account'];

// The Cordis loader keeps a `!!js` value as an expression and evaluates it when the row mounts.
class Js {
  constructor(source) {
    this.source = source;
  }
}
const JS_TYPE = new jsYaml.Type('tag:yaml.org,2002:js', { kind: 'scalar', construct: (source) => new Js(source) });
const PATCH = jsYaml.load(PATCH_TEXT, { schema: jsYaml.DEFAULT_SCHEMA.extend([JS_TYPE]) });
const ROWS = PATCH.flatMap((layer) => layer.insert ?? []);
const row = (id) => ROWS.find((entry) => entry.id === id);

/** Evaluates a `!!js` value the way a mounted row sees it: `process` and the bundle's `baseUrl` in scope. */
function evaluate(value, { env = {}, baseUrl = pathToFileURL(fileURLToPath(new URL('cordis.patch.yml', ROOT))).href } = {}) {
  assert.ok(value instanceof Js, 'expected a !!js value');
  const fakeProcess = { env, getBuiltinModule: (id) => process.getBuiltinModule(id) };
  return vm.runInNewContext(`(${value.source})`, { process: fakeProcess, baseUrl });
}

test('the manifest declares a DSH bundle that npm will ship whole', () => {
  assert.equal(pkg.name, '@okdata/dsh');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.ok(pkg.keywords.includes('dsh-plugin'));
  assert.equal(pkg.repository.url, 'git+https://github.com/okdataapi/dsh-okdata.git');
  // The skill directory is found through require.resolve('@okdata/dsh/package.json'), so the exports map
  // has to expose package.json.
  assert.equal(pkg.exports['./package.json'], './package.json');
  const shipped = (path) => pkg.files.some((entry) => {
    const pattern = entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]+');
    return new RegExp(`^${pattern}(/|$)`).test(path);
  });
  for (const path of ['cordis.patch.yml', 'skills/okdata-social-data/SKILL.md', 'locale/en.json', 'locale/zh.json', 'icon.svg']) {
    assert.ok(existsSync(new URL(path, ROOT)), `${path} exists`);
    assert.ok(shipped(path), `${path} is listed in files`);
  }
  for (const target of Object.values(pkg.exports)) {
    if (!target.includes('*')) assert.ok(existsSync(new URL(target, ROOT)), `${target} exists`);
  }
});

test('the patch inserts the MCP client row and the skill provider row, nothing else', () => {
  assert.ok(Array.isArray(PATCH));
  assert.deepEqual(ROWS.map((entry) => entry.id), ['okdata-mcp', 'okdata-skills']);
  assert.equal(row('okdata-mcp').name, '@deepseek-ai/dsh-mcp-client');
  assert.equal(row('okdata-skills').name, '@deepseek-ai/dsh-skill-filesystem');
  assert.doesNotMatch(PATCH_TEXT, /okd_[A-Za-z0-9]/, 'no key is written into the patch');
});

test('the MCP row points at the okdata server over Streamable HTTP', () => {
  const { config } = row('okdata-mcp');
  assert.match(config.serverName, /^[A-Za-z0-9_-]{1,32}$/);
  assert.equal(config.serverName, 'okdata');
  assert.equal(config.transport, 'streamable-http');
  assert.equal(config.url, MCP_URL);
  assert.ok(Number.isInteger(config.toolCallTimeoutMs) && config.toolCallTimeoutMs >= 60_000);
});

test('the headers carry the key from OKDATA_API_KEY only when it is set', () => {
  const { headers } = row('okdata-mcp').config;
  const withKey = evaluate(headers, { env: { OKDATA_API_KEY: '  okd_example\n' } });
  assert.deepEqual({ ...withKey }, { 'X-Source': 'dsh-okdata', Authorization: 'Bearer okd_example' });
  for (const env of [{}, { OKDATA_API_KEY: '' }, { OKDATA_API_KEY: ' \n' }]) {
    assert.deepEqual({ ...evaluate(headers, { env }) }, { 'X-Source': 'dsh-okdata' });
  }
  for (const value of Object.values(withKey)) assert.equal(typeof value, 'string');
  // okdata records X-Source when it is 1 to 128 visible ASCII characters without spaces.
  assert.match(withKey['X-Source'], /^[\x21-\x7e]{1,128}$/);
});

test('the skill provider reads only this package\'s skills directory', () => {
  const { config } = row('okdata-skills');
  assert.equal(config.providerName, 'okdata');
  assert.equal(config.includeDefaultRoots, false);
  const dir = evaluate(config.bundledSkillDir);
  assert.equal(dir, fileURLToPath(new URL('skills', ROOT)));
});

test('each skill has the frontmatter DSH requires', () => {
  const dirs = readdirSync(new URL('skills/', ROOT), { withFileTypes: true }).filter((entry) => entry.isDirectory());
  assert.ok(dirs.length > 0);
  for (const { name } of dirs) {
    const text = read(`skills/${name}/SKILL.md`);
    const front = text.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(front, `${name}: frontmatter`);
    const data = parseYaml(front[1]);
    assert.equal(data.name, name, `${name}: name matches the directory`);
    assert.match(data.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${name}: kebab-case name`);
    assert.equal(typeof data.description, 'string');
    assert.ok(data.description.length > 0 && data.description.length <= 1024, `${name}: description length`);
    if ('whenToUse' in data) assert.equal(typeof data.whenToUse, 'string');
    for (const tool of TOOLS) assert.ok(text.includes(`mcp__okdata__${tool}`), `${name}: names ${tool}`);
  }
});

test('the plugin page has a title and a description in English and Chinese', () => {
  for (const locale of ['en', 'zh']) {
    const { meta } = JSON.parse(read(`locale/${locale}.json`));
    assert.ok(meta.title && meta.description, `${locale}: title and description`);
    if (meta.detail) assert.ok(existsSync(new URL(meta.detail, ROOT)), `${locale}: detail document exists`);
  }
});

/** One JSON-RPC request to the MCP server; answers come back as JSON or as server-sent events. */
async function rpc(body, session) {
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'X-Source': 'dsh-okdata-test',
      ...(session ? { 'Mcp-Session-Id': session } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  assert.ok(res.ok, `HTTP ${res.status}`);
  const text = await res.text();
  const nextSession = res.headers.get('mcp-session-id') ?? session;
  if (!('id' in body)) return { session: nextSession };
  const messages = (res.headers.get('content-type') ?? '').includes('text/event-stream')
    ? text.split('\n').filter((line) => line.startsWith('data:')).map((line) => JSON.parse(line.slice(5)))
    : [JSON.parse(text)];
  const message = messages.find((entry) => entry.id === body.id);
  assert.ok(message, 'an answer to the request');
  assert.equal(message.error, undefined, JSON.stringify(message.error));
  return { result: message.result, session: nextSession };
}

test('without a key the server lists its tools and find works', { skip: process.env.OKDATA_TEST_OFFLINE === '1' }, async () => {
  const init = await rpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'dsh-okdata-test', version: pkg.version } },
  });
  const { session } = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, init.session);
  const { result: list } = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, session);
  const names = list.tools.map((tool) => tool.name);
  for (const tool of TOOLS) assert.ok(names.includes(tool), `tool ${tool}`);
  const { result: found } = await rpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'find', arguments: { query: 'comments under a TikTok video' } },
  }, session);
  assert.notEqual(found.isError, true);
  assert.match(found.content.map((part) => part.text ?? '').join('\n'), /tiktok/i);
});
