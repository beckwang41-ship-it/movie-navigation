import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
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
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`server start timeout: ${logs}`);
}

async function startJsonServer(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    origin: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('只开启 jikepan 和 qupansou 时应返回新增插件结果', async (t) => {
  const jikepanUpstream = await startJsonServer((req, res) => {
    if (req.method === 'POST' && req.url === '/search') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        msg: 'success',
        list: [
          {
            name: '太阳之子 Sun Children (2020)',
            links: [
              { service: 'aliyun', link: 'https://www.aliyundrive.com/s/jikepanAli', pwd: '' },
              { service: 'quark', link: 'https://pan.quark.cn/s/jikepanQuark', pwd: 'k123' },
            ],
          },
        ],
      }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });

  const qupansouUpstream = await startJsonServer((req, res) => {
    if (req.method === 'POST' && req.url === '/search') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        status: 200,
        message: 'success',
        data: [
          {
            id: 1,
            title: '<em>太阳之子</em> 1990',
            url: 'https://pan.baidu.com/s/1qupansouDemo?pwd=abcd',
            updatetime: '2026-03-28 12:00:00',
            extcode: '',
            unzipcode: '',
          },
        ],
      }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });

  t.after(async () => {
    await jikepanUpstream.close();
    await qupansouUpstream.close();
  });

  const port = 19131;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_extra_${Date.now()}.json`);
  const child = spawn(process.execPath, ['server.js'], {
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
      MUOU_ENABLED: 'false',
      PS138039_ENABLED: 'false',
      GYING_ENABLED: 'false',
      PANSEARCH_ENABLED: 'false',
      SUSU_ENABLED: 'false',
      JIKEPAN_ENABLED: 'true',
      JIKEPAN_API_URL: `${jikepanUpstream.origin}/search`,
      QUPANSOU_ENABLED: 'true',
      QUPANSOU_API_URL: `${qupansouUpstream.origin}/search`,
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
  assert.equal(healthJson.data.jikepan_enabled, true);
  assert.equal(healthJson.data.qupansou_enabled, true);

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge`);
  const searchJson = await searchResp.json();

  assert.equal(searchJson.code, 0);
  assert.equal(searchJson.data.meta.provider_stats.jikepan.count, 2);
  assert.equal(searchJson.data.meta.provider_stats.qupansou.count, 1);
  assert.ok(Array.isArray(searchJson.data.merged_by_type.aliyun));
  assert.ok(Array.isArray(searchJson.data.merged_by_type.quark));
  assert.ok(Array.isArray(searchJson.data.merged_by_type.baidu));
  assert.equal(searchJson.data.merged_by_type.quark[0].password, 'k123');
});
