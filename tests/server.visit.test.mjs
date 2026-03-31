import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROJECT_ROOT = '/Users/beck/movie-navigation';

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
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`server start timeout: ${logs}`);
}

test('访问统计接口会累计首页访问次数并持久化总数', async (t) => {
  const port = 19140;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_visit_${Date.now()}.json`);
  const visitStatsPath = path.join(os.tmpdir(), `visit_stats_${Date.now()}.json`);
  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      VISIT_STATS_PATH: visitStatsPath,
      HAISOU_ENABLED: 'false',
      TG_ENABLED: 'false',
      HUNHEPAN_ENABLED: 'false',
      WANOU_ENABLED: 'false',
      QUARK4K_ENABLED: 'false',
      PANTA_ENABLED: 'false',
      MUOU_ENABLED: 'false',
      PS138039_ENABLED: 'false',
      GYING_ENABLED: 'false',
      PANSEARCH_ENABLED: 'false',
      SUSU_ENABLED: 'false',
      JIKEPAN_ENABLED: 'false',
      QUPANSOU_ENABLED: 'false',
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
    try {
      fs.unlinkSync(visitStatsPath);
    } catch {}
  });

  await waitForServer(child, port);

  const firstVisitResp = await fetch(`http://127.0.0.1:${port}/api/visit`, {
    method: 'POST',
  });
  assert.equal(firstVisitResp.status, 200);
  const firstVisitJson = await firstVisitResp.json();
  assert.equal(firstVisitJson.code, 0);
  assert.equal(firstVisitJson.total, 1);
  assert.equal(firstVisitJson.data.total, 1);

  const secondVisitResp = await fetch(`http://127.0.0.1:${port}/api/visit`, {
    method: 'POST',
  });
  assert.equal(secondVisitResp.status, 200);
  const secondVisitJson = await secondVisitResp.json();
  assert.equal(secondVisitJson.total, 2);
  assert.equal(secondVisitJson.data.total, 2);

  const getVisitResp = await fetch(`http://127.0.0.1:${port}/api/visit`);
  assert.equal(getVisitResp.status, 200);
  const getVisitJson = await getVisitResp.json();
  assert.equal(getVisitJson.total, 2);
  assert.equal(getVisitJson.data.total, 2);

  const persisted = JSON.parse(fs.readFileSync(visitStatsPath, 'utf8'));
  assert.equal(persisted.total, 2);
});
