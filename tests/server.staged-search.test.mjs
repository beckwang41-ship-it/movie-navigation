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
    await new Promise((resolve) => setTimeout(resolve, 300));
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

test('staged search returns fast local/domestic results first and tg live results separately', async (t) => {
  const jikepanUpstream = await startJsonServer((req, res) => {
    if (req.method === 'POST' && req.url === '/search') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        msg: 'success',
        list: [
          {
            name: '太阳之子 国内插件结果',
            links: [
              { service: 'quark', link: 'https://pan.quark.cn/s/domesticQuark', pwd: 'q123' },
            ],
          },
        ],
      }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });

  const tgLiveUpstream = await startJsonServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/api/search') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        code: 0,
        message: 'success',
        data: {
          total: 1,
          merged_by_type: {
            baidu: [
              {
                url: 'https://pan.baidu.com/s/1tgLiveDemo',
                password: 'abcd',
                note: '太阳之子 TG实时结果',
                datetime: '2026-04-08T10:00:00.000Z',
                source: 'tg:demo_channel',
              },
            ],
          },
          meta: {
            stage: url.searchParams.get('stage') || 'full',
          },
        },
      }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });

  const localIndexPath = path.join(os.tmpdir(), `pan_index_staged_${Date.now()}.json`);
  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-08T09:00:00.000Z',
    items: [
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/localAliyunDemo',
        password: '',
        note: '太阳之子 同步索引结果',
        source: 'tg:merged_sync',
        datetime: '2026-04-08T09:00:00.000Z',
      },
    ],
  }, null, 2), 'utf8');

  const port = 19134;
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
      SUSU_ENABLED: 'false',
      JIKEPAN_ENABLED: 'true',
      JIKEPAN_API_URL: `${jikepanUpstream.origin}/search`,
      QUPANSOU_ENABLED: 'false',
      GYING_ENABLED: 'false',
      PANSEARCH_ENABLED: 'false',
      THEPIRATEBAY_ENABLED: 'false',
      NYAA_ENABLED: 'false',
      CLDI_ENABLED: 'false',
      TG_LIVE_API_BASE: tgLiveUpstream.origin,
      EMBEDDED_PROVIDER_TIMEOUT_MS: '12000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  t.after(async () => {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await once(child, 'exit').catch(() => {});
    }
    await jikepanUpstream.close();
    await tgLiveUpstream.close();
    try {
      fs.unlinkSync(localIndexPath);
    } catch {}
  });

  await waitForServer(child, port);

  const fastResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge&stage=fast`);
  const fastJson = await fastResp.json();
  assert.equal(fastJson.code, 0);
  assert.equal(fastJson.data.meta.stage, 'fast');
  assert.equal(fastJson.data.meta.has_more, true);
  assert.deepEqual(fastJson.data.meta.pending_sources, ['tg_live']);
  assert.equal(fastJson.data.meta.local_cache_count, 1);
  assert.equal(fastJson.data.meta.provider_stats.jikepan.count, 1);
  assert.equal(fastJson.data.meta.provider_stats.tg, undefined);
  assert.ok(Array.isArray(fastJson.data.merged_by_type.aliyun));
  assert.ok(Array.isArray(fastJson.data.merged_by_type.quark));
  assert.equal(fastJson.data.merged_by_type.baidu, undefined);

  const tgResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge&stage=tg_live`);
  const tgJson = await tgResp.json();
  assert.equal(tgJson.code, 0);
  assert.equal(tgJson.data.meta.stage, 'tg_live');
  assert.equal(tgJson.data.meta.is_incremental, true);
  assert.equal(tgJson.data.meta.local_cache_count, 0);
  assert.equal(tgJson.data.meta.provider_stats.tg.count, 1);
  assert.ok(Array.isArray(tgJson.data.merged_by_type.baidu));
  assert.equal(tgJson.data.merged_by_type.aliyun, undefined);

  const fullResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge`);
  const fullJson = await fullResp.json();
  assert.equal(fullJson.code, 0);
  assert.equal(fullJson.data.meta.stage, 'full');
  assert.equal(fullJson.data.meta.provider_stats.jikepan.count, 1);
  assert.equal(fullJson.data.meta.provider_stats.tg.count, 1);
  assert.ok(Array.isArray(fullJson.data.merged_by_type.aliyun));
  assert.ok(Array.isArray(fullJson.data.merged_by_type.quark));
  assert.ok(Array.isArray(fullJson.data.merged_by_type.baidu));
});
