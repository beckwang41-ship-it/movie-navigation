import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROJECT_ROOT = '/Users/beck/movie-navigation';

function detectDriveType(url) {
  const target = String(url || '');
  if (/https?:\/\/(?:www\.)?(?:alipan|aliyundrive)\.com\/s\//i.test(target)) return 'aliyun';
  if (/https?:\/\/pan\.baidu\.com\/s\//i.test(target)) return 'baidu';
  if (/https?:\/\/pan\.quark\.cn\/s\//i.test(target)) return 'quark';
  if (/https?:\/\/cloud\.189\.cn\/t\//i.test(target)) return 'tianyi';
  if (/https?:\/\/(?:drive\.)?uc\.cn\/s\//i.test(target)) return 'uc';
  if (/https?:\/\/caiyun\.139\.com\//i.test(target)) return 'mobile';
  if (/https?:\/\/115\.com\/s\//i.test(target)) return '115';
  if (/https?:\/\/pan\.xunlei\.com\/s\//i.test(target)) return 'xunlei';
  if (/https?:\/\/(?:www\.)?123(?:684)?pan\.com\/s\//i.test(target)) return '123';
  if (/https?:\/\/(?:www\.)?mypikpak\.com\/s\//i.test(target)) return 'pikpak';
  if (/^magnet:\?/i.test(target)) return 'magnet';
  if (/^ed2k:\/\//i.test(target)) return 'ed2k';
  return '';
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

async function startFakePansearchServer(initialState = {}) {
  const state = {
    buildId: 'build-test',
    websiteMode: 'regex',
    keyword: '绝命毒师',
    ...initialState,
  };

  const makePayload = (keyword) => ({
    pageProps: {
      data: {
        total: 1,
        data: [
          {
            id: 1,
            content: `名称：${keyword} 链接：<a href="https://pan.quark.cn/s/fake-${encodeURIComponent(keyword)}">查看</a> 提取码：1234`,
            time: '2026-03-28T12:00:00+08:00',
            pan: 'quark',
          }
        ],
      },
    },
  });

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/search') {
      if (state.websiteMode === 'fail') {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('upstream unavailable');
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      if (state.websiteMode === 'next-data-only') {
        res.end(`<!doctype html><html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ buildId: state.buildId })}</script></body></html>`);
        return;
      }

      res.end(`<!doctype html><html><body>{"buildId":"${state.buildId}"}</body></html>`);
      return;
    }

    const match = url.pathname.match(/^\/_next\/data\/([^/]+)\/search\.json$/);
    if (match) {
      if (match[1] !== state.buildId) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'buildId expired' }));
        return;
      }
      const keyword = url.searchParams.get('keyword') || state.keyword;
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(makePayload(keyword)));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;

  return {
    origin,
    state,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

test('pansearch 结果只保留真实网盘链接并按实际网盘类型归类', async (t) => {
  const port = 19124;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_pansearch_${Date.now()}.json`);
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
      PANSEARCH_ENABLED: 'true',
      EMBEDDED_PROVIDER_TIMEOUT_MS: '15000',
      PANSEARCH_MAX_PAGES: '3',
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

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('绝命毒师')}&src=all&res=merge`);
  const searchJson = await searchResp.json();

  assert.equal(searchJson.code, 0);
  assert.ok(searchJson.data.meta.provider_stats.pansearch.count > 0);

  for (const [type, list] of Object.entries(searchJson.data.merged_by_type || {})) {
    for (const item of list) {
      const actualType = detectDriveType(item.url);
      assert.notEqual(actualType, '', `pansearch 返回了非网盘链接: ${item.url}`);
      assert.equal(actualType, type, `pansearch 分类错误: ${item.url} 被归到 ${type}，实际应是 ${actualType}`);
      assert.ok(!/yiso\.eu\.org/i.test(item.url), `pansearch 不应返回导航站链接: ${item.url}`);
    }
  }
});

test('pansearch 会过滤混合清单中与关键词无关的条目文案', async (t) => {
  const port = 19127;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_pansearch_relevance_${Date.now()}.json`);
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
      PANSEARCH_ENABLED: 'true',
      EMBEDDED_PROVIDER_TIMEOUT_MS: '15000',
      PANSEARCH_MAX_PAGES: '3',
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

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('绝命毒师')}&src=all&res=merge`);
  const searchJson = await searchResp.json();
  assert.equal(searchJson.code, 0);

  const notes = Object.values(searchJson.data.merged_by_type || {})
    .flatMap((list) => list.map((item) => String(item.note || '')));

  assert.ok(notes.length > 0);
  assert.ok(notes.every((note) => !/^\s*\d+[、.．]/.test(note)), '混合清单不应整段作为 note 原样保留');
  assert.ok(notes.every((note) => !note.includes('更多精彩资源')), '不应把导航推广文案带进 note');
});

test('pansearch 能从 __NEXT_DATA__ 提取 buildId 并返回结果', async (t) => {
  const upstream = await startFakePansearchServer({
    buildId: 'build-next-data',
    websiteMode: 'next-data-only',
    keyword: '太阳之子',
  });
  t.after(async () => {
    await upstream.close();
  });

  const port = 19128;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_pansearch_next_data_${Date.now()}.json`);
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
      PANSEARCH_ENABLED: 'true',
      PANSEARCH_WEBSITE_URL: `${upstream.origin}/search`,
      PANSEARCH_DATA_URL_TEMPLATE: `${upstream.origin}/_next/data/%s/search.json`,
      PANSEARCH_BUILDID_REFRESH_MIN: '0',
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

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge`);
  const searchJson = await searchResp.json();

  assert.equal(searchJson.code, 0);
  assert.equal(searchJson.data.meta.provider_stats.pansearch.count, 1);
  assert.ok(Array.isArray(searchJson.data.merged_by_type.quark));
  assert.match(searchJson.data.merged_by_type.quark[0].url, /fake-|pan\.quark\.cn\/s\//);
  assert.match(searchJson.data.merged_by_type.quark[0].note, /太阳之子/);
});

test('pansearch 刷新 buildId 失败时会回退旧缓存继续搜索', async (t) => {
  const upstream = await startFakePansearchServer({
    buildId: 'build-cached',
    websiteMode: 'regex',
    keyword: '太阳之子',
  });
  t.after(async () => {
    await upstream.close();
  });

  const port = 19129;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_pansearch_cached_${Date.now()}.json`);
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
      PANSEARCH_ENABLED: 'true',
      PANSEARCH_WEBSITE_URL: `${upstream.origin}/search`,
      PANSEARCH_DATA_URL_TEMPLATE: `${upstream.origin}/_next/data/%s/search.json`,
      PANSEARCH_BUILDID_TTL_MIN: '0',
      PANSEARCH_BUILDID_REFRESH_MIN: '0',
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

  const firstResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge`);
  const firstJson = await firstResp.json();
  assert.equal(firstJson.code, 0);
  assert.equal(firstJson.data.meta.provider_stats.pansearch.count, 1);

  upstream.state.websiteMode = 'fail';

  const secondResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&src=all&res=merge&cloud_types=quark`);
  const secondJson = await secondResp.json();
  assert.equal(secondJson.code, 0);
  assert.equal(secondJson.data.meta.provider_stats.pansearch.count, 1);
  assert.ok(Array.isArray(secondJson.data.merged_by_type.quark));
});
