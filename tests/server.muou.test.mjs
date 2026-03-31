import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROJECT_ROOT = '/Users/beck/movie-navigation';
const NODE_BIN = '/root/.nvm/versions/node/v22.22.0/bin/node';

function getNodeBin() {
  if (fs.existsSync(NODE_BIN)) return NODE_BIN;
  return process.execPath;
}

async function waitForServer(proc, port) {
  let logs = '';
  proc.stdout?.on('data', (chunk) => {
    logs += String(chunk || '');
  });
  proc.stderr?.on('data', (chunk) => {
    logs += String(chunk || '');
  });

  const startedAt = Date.now();
  while (Date.now() - startedAt < 30000) {
    if (proc.exitCode !== null) {
      throw new Error(`server exited early: ${logs}`);
    }
    try {
      const resp = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (resp.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`server start timeout: ${logs}`);
}

test('只开启 muou 时应返回网盘搜索结果', async (t) => {
  const port = 19121;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_muou_${Date.now()}.json`);
  const child = spawn(getNodeBin(), ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      HAISOU_ENABLED: 'false',
      TG_ENABLED: 'false',
      HUNHEPAN_ENABLED: 'false',
      WANOU_ENABLED: 'false',
      QUARK4K_ENABLED: 'false',
      PANTA_ENABLED: 'false',
      PS138039_ENABLED: 'false',
      GYING_ENABLED: 'false',
      PANSEARCH_ENABLED: 'false',
      MUOU_ENABLED: 'true',
      EMBEDDED_PROVIDER_TIMEOUT_MS: '12000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(async () => {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await once(child, 'exit').catch(() => {});
    }
    try {
      fs.unlinkSync(localIndexPath);
    } catch {}
  });

  await waitForServer(child, port);

  const healthResp = await fetch(`http://127.0.0.1:${port}/api/health`);
  const healthJson = await healthResp.json();
  assert.equal(healthJson.data.muou_enabled, true);

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('绝命毒师')}&src=all&res=merge`);
  const searchJson = await searchResp.json();

  assert.equal(searchJson.code, 0);
  assert.ok(searchJson.data.total > 0);
  assert.ok(searchJson.data.meta.provider_stats.muou.count > 0);
  assert.ok(searchJson.data.merged_by_type.quark || searchJson.data.merged_by_type.uc);
});
