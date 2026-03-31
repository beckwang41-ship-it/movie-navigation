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

async function startMockTorrentServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');

    if (url.pathname === '/tpb') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify([
        {
          name: '太阳之子 1990 蓝光修复',
          info_hash: '0123456789abcdef0123456789abcdef01234567',
          seeders: '8',
          leechers: '2',
          size: String(1468006400),
          added: String(Math.floor(Date.now() / 1000)),
        },
      ]));
      return;
    }

    if (url.pathname === '/nyaa/' || url.pathname === '/nyaa') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <table><tbody>
            <tr>
              <td><a href="/view/100" title="太阳之子 Sun Children 2020">太阳之子 Sun Children 2020</a></td>
              <td class="text-center">1.4 GB</td>
              <td data-timestamp="${Math.floor(Date.now() / 1000)}"></td>
              <td><a href="magnet:?xt=urn:btih:89abcdef0123456789abcdef0123456789abcdef&dn=sunchildren">磁力</a></td>
            </tr>
          </tbody></table>
        </body></html>
      `);
      return;
    }

    if (url.pathname.startsWith('/cldi/search-')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <div class="ssbox">
            <div class="title">
              <h3><span>电影</span><a href="/detail/1">太阳之子 全集</a></h3>
            </div>
            <div class="sbar">
              <a href="magnet:?xt=urn:btih:fedcba9876543210fedcba9876543210fedcba98&dn=cldi-sunchildren">磁力下载</a>
            </div>
          </div>
        </body></html>
      `);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    origin: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('thepiratebay + nyaa + cldi 插件可返回磁力结果', async (t) => {
  const upstream = await startMockTorrentServer();
  t.after(async () => {
    await upstream.close();
  });

  const port = 19133;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_torrent_${Date.now()}.json`);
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
      JIKEPAN_ENABLED: 'false',
      QUPANSOU_ENABLED: 'false',
      GYING_ENABLED: 'false',
      PANSEARCH_ENABLED: 'false',
      THEPIRATEBAY_ENABLED: 'true',
      THEPIRATEBAY_API_URL: `${upstream.origin}/tpb`,
      NYAA_ENABLED: 'true',
      NYAA_BASE_URL: `${upstream.origin}/nyaa`,
      CLDI_ENABLED: 'true',
      CLDI_BASE_URL: `${upstream.origin}/cldi`,
      CLDI_MAX_PAGES: '1',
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
  const health = await healthResp.json();
  assert.equal(health.data.thepiratebay_enabled, true);
  assert.equal(health.data.nyaa_enabled, true);
  assert.equal(health.data.cldi_enabled, true);

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&res=merge&src=all`);
  const search = await searchResp.json();

  assert.equal(search.code, 0);
  assert.ok(search.data.meta.provider_stats.thepiratebay.count >= 1);
  assert.ok(search.data.meta.provider_stats.nyaa.count >= 1);
  assert.ok(search.data.meta.provider_stats.cldi.count >= 1);
  assert.ok(Array.isArray(search.data.merged_by_type.magnet));
  assert.ok(search.data.merged_by_type.magnet.length >= 3);
});
