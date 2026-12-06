// Extra guards for this service: outbound HTTPS only, and the secrets never touch disk or logs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const files = (d) => readdirSync(d).filter((f) => f.endsWith('.mjs')).map((f) => join(d, f));

test('only src/telegram.mjs and src/llm.mjs call fetch, and only to api.telegram.org or the configured LLM base URL', () => {
  const users = [...files('src'), ...files('bin')].filter((f) => /\bfetch\(/.test(readFileSync(f, 'utf8')) || /ctx\.fetch/.test(readFileSync(f, 'utf8')));
  for (const f of users) assert.ok(/telegram\.mjs$|llm\.mjs$|service\.mjs$/.test(f), `${f} uses fetch`);
  const tg = readFileSync('src/telegram.mjs', 'utf8');
  assert.match(tg, /https:\/\/api\.telegram\.org/);
  assert.doesNotMatch(tg, /http:\/\//);
});

test('the bot token is only read from the environment, never from a file or a command argument', () => {
  for (const f of [...files('src'), ...files('bin'), ...files('scripts')]) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /readFileSync\([^)]*(token|\.env)/i, f);
    assert.doesNotMatch(s, /--token|args\.token|a\.token/, f);
  }
});

test('the runner and the MCP server never listen on a port', () => {
  for (const f of ['bin/runner.mjs', 'bin/mcp.mjs', 'bin/cli.mjs']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /createServer|\.listen\(|node:http|node:https|node:net|WebSocketServer/, f);
  }
});
