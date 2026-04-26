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

    if (url.pathname === '/pan666') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        links: { next: null },
        data: [
          {
            id: '200',
            attributes: {
              title: '太阳之子 Sun Children (2020)',
            },
          },
        ],
        included: [
          {
            id: 'post-200',
            type: 'posts',
            attributes: {
              contentHtml: `
                <p>阿里盘 https://www.alipan.com/s/sunchildrenali 提取码: 2020</p>
                <p>百度盘 https://pan.baidu.com/s/1sunchildren?pwd=2020</p>
              `,
            },
          },
        ],
      }));
      return;
    }

    if (url.pathname === '/xdpan/search') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <div class="post-item">
            <h2><a href="/resource/300.html">太阳之子 1990</a></h2>
            <p class="excerpt">经典电影资源</p>
          </div>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/resource/300.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <h1>太阳之子 1990</h1>
          <div class="entry-content">
            <p>夸克网盘：https://pan.quark.cn/s/xdpansunchildren</p>
            <p>UC 网盘：https://drive.uc.cn/s/xdpanucsun</p>
          </div>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/xinjuc' || url.pathname === '/xinjuc/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <div class="row-xs post-list">
            <article class="post-item">
              <div class="post-image"><a href="/1234.html">封面</a></div>
              <h5 class="post-title"><a href="/1234.html">太阳之子（1990）</a></h5>
            </article>
          </div>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/1234.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <article class="article-content">
            <p>经典电影资源</p>
            <p>百度网盘：https://pan.baidu.com/s/1xinjucsunchild?pwd=1990</p>
            <p>提取码：1990</p>
          </article>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/hdmoli/search.php') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <ul id="searchList">
            <li class="active clearfix">
              <div class="detail">
                <h4 class="title"><a href="/movie/5678.html">太阳之子 Sun Children 2020</a></h4>
              </div>
            </li>
          </ul>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/movie/5678.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <div class="article-content">
            <p>阿里盘：https://www.alipan.com/s/hdmolisunchild</p>
            <p>夸克：https://pan.quark.cn/s/hdmoliquarksun</p>
          </div>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/xinjuc-115' || url.pathname === '/xinjuc-115/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <div class="row-xs post-list">
            <article class="post-item">
              <div class="post-image"><a href="/115case.html">封面</a></div>
              <h5 class="post-title"><a href="/115case.html">八千里路云和月（2026）</a></h5>
            </article>
          </div>
        </body></html>
      `);
      return;
    }

    if (url.pathname === '/115case.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <html><body>
          <article class="article-content">
            <p>115 网盘：https://115cdn.com/s/abcdefg123?password=t58d</p>
            <p>提取码：t58d</p>
          </article>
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

test('pan666 + xdpan 插件可返回网盘结果', async (t) => {
  const upstream = await startMockTorrentServer();
  t.after(async () => {
    await upstream.close();
  });

  const port = 19134;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_pan666_xdpan_${Date.now()}.json`);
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
      THEPIRATEBAY_ENABLED: 'false',
      NYAA_ENABLED: 'false',
      CLDI_ENABLED: 'false',
      PAN666_ENABLED: 'true',
      PAN666_API_URL: `${upstream.origin}/pan666`,
      XDPAN_ENABLED: 'true',
      XDPAN_BASE_URL: `${upstream.origin}/xdpan`,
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
  assert.equal(health.data.pan666_enabled, true);
  assert.equal(health.data.xdpan_enabled, true);

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&res=merge&src=all`);
  const search = await searchResp.json();

  assert.equal(search.code, 0);
  assert.ok(search.data.meta.provider_stats.pan666.count >= 1);
  assert.ok(search.data.meta.provider_stats.xdpan.count >= 1);
  assert.ok(Array.isArray(search.data.merged_by_type.aliyun));
  assert.ok(Array.isArray(search.data.merged_by_type.quark));
  assert.ok(search.data.merged_by_type.aliyun.length >= 1);
  assert.ok(search.data.merged_by_type.quark.length >= 1);
});

test('xinjuc + hdmoli 插件可返回网盘结果', async (t) => {
  const upstream = await startMockTorrentServer();
  t.after(async () => {
    await upstream.close();
  });

  const port = 19135;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_xinjuc_hdmoli_${Date.now()}.json`);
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
      THEPIRATEBAY_ENABLED: 'false',
      NYAA_ENABLED: 'false',
      CLDI_ENABLED: 'false',
      PAN666_ENABLED: 'false',
      XDPAN_ENABLED: 'false',
      XINJUC_ENABLED: 'true',
      XINJUC_BASE_URL: `${upstream.origin}/xinjuc`,
      HDMOLI_ENABLED: 'true',
      HDMOLI_BASE_URL: `${upstream.origin}/hdmoli`,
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
  assert.equal(health.data.xinjuc_enabled, true);
  assert.equal(health.data.hdmoli_enabled, true);

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('太阳之子')}&res=merge&src=all`);
  const search = await searchResp.json();

  assert.equal(search.code, 0);
  assert.ok(search.data.meta.provider_stats.xinjuc.count >= 1);
  assert.ok(search.data.meta.provider_stats.hdmoli.count >= 1);
  assert.ok(Array.isArray(search.data.merged_by_type.baidu));
  assert.ok(Array.isArray(search.data.merged_by_type.aliyun));
  assert.ok(search.data.merged_by_type.baidu.length >= 1);
  assert.ok(search.data.merged_by_type.aliyun.length >= 1);
});

test('115cdn 分享链接会被识别为 115 网盘', async (t) => {
  const upstream = await startMockTorrentServer();
  t.after(async () => {
    await upstream.close();
  });

  const port = 19136;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_115cdn_${Date.now()}.json`);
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
      THEPIRATEBAY_ENABLED: 'false',
      NYAA_ENABLED: 'false',
      CLDI_ENABLED: 'false',
      PAN666_ENABLED: 'false',
      XDPAN_ENABLED: 'false',
      XINJUC_ENABLED: 'true',
      XINJUC_BASE_URL: `${upstream.origin}/xinjuc-115`,
      HDMOLI_ENABLED: 'false',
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

  const searchResp = await fetch(`http://127.0.0.1:${port}/api/search?kw=${encodeURIComponent('八千里路云和月')}&res=merge&src=all`);
  const search = await searchResp.json();

  assert.equal(search.code, 0);
  assert.ok(search.data.meta.provider_stats.xinjuc.count >= 1);
  assert.ok(Array.isArray(search.data.merged_by_type['115']));
  assert.ok(search.data.merged_by_type['115'].length >= 1);
  assert.equal(search.data.merged_by_type['115'][0].password, 't58d');
});
