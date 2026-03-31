import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROJECT_ROOT = '/Users/beck/movie-navigation';

function base64url(value) {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function makeJwt(url) {
  const header = base64url(JSON.stringify({ typ: 'JWT', alg: 'HS256' }));
  const payload = base64url(JSON.stringify({ data: { url } }));
  return `${header}.${payload}.signature`;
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

async function startFakeSusuServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');

    if (url.pathname === '/' && url.searchParams.get('type') === 'post') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <!doctype html>
        <html><body>
          <ul>
            <li class="post-list-item item-post-style-1" id="item-6607">
              <div class="post-info">
                <h2><a href="http://127.0.0.1:9999/6607.html">太阳之子 Sun Children (2020)</a></h2>
                <div class="post-excerpt">伊朗电影《太阳之子》资源</div>
                <div class="post-list-meta-box">
                  <div class="post-list-cat"><a class="post-list-cat-item">其他电影</a></div>
                </div>
                <div class="list-footer">
                  <time class="b2timeago" datetime="2023-01-25 17:47:41">23年1月25日</time>
                </div>
              </div>
            </li>
            <li class="post-list-item item-post-style-1" id="item-9999">
              <div class="post-info">
                <h2><a href="http://127.0.0.1:9999/9999.html">完全无关的标题</a></h2>
                <div class="post-excerpt">无关内容</div>
                <div class="list-footer">
                  <time class="b2timeago" datetime="2024-01-01 00:00:00">24年1月1日</time>
                </div>
              </div>
            </li>
          </ul>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/wp-json/b2/v1/getDownloadData') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify([
        {
          name: '网盘下载',
          button: [
            { name: '夸克网盘', url: '' },
            { name: '阿里云盘', url: '' },
          ],
        },
      ]));
      return;
    }

    if (url.pathname === '/wp-json/b2/v1/getDownloadPageData') {
      const index = Number(url.searchParams.get('i') || 0);
      const realUrl = index === 0
        ? 'https://pan.quark.cn/s/ecaab9579af3'
        : 'https://www.aliyundrive.com/s/xt4h5vH8ypZ';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        button: {
          name: index === 0 ? '夸克网盘' : '阿里云盘',
          url: makeJwt(realUrl),
        },
      }));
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

test('只开启 susu 时应返回搜索结果并按网盘类型归类', async (t) => {
  const upstream = await startFakeSusuServer();
  t.after(async () => {
    await upstream.close();
  });

  const port = 19130;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_susu_${Date.now()}.json`);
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
      SUSU_ENABLED: 'true',
      SUSU_BASE_URL: upstream.origin,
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
  assert.equal(healthJson.data.susu_enabled, true);

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge`);
  const searchJson = await searchResp.json();

  assert.equal(searchJson.code, 0);
  assert.equal(searchJson.data.total, 2);
  assert.equal(searchJson.data.meta.provider_stats.susu.count, 2);
  assert.ok(Array.isArray(searchJson.data.merged_by_type.quark));
  assert.ok(Array.isArray(searchJson.data.merged_by_type.aliyun));
  assert.equal(searchJson.data.merged_by_type.quark[0].note, '太阳之子 Sun Children (2020)');
  assert.equal(searchJson.data.merged_by_type.aliyun[0].url, 'https://www.aliyundrive.com/s/xt4h5vH8ypZ');
});
