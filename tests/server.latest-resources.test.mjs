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

test('今日新增接口按北京时间筛选本地合并索引并限制返回数量', async (t) => {
  const port = 19146;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T02:00:00.000Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/the-boys-s05e04',
        password: 'q123',
        note: '📺 黑袍纠察队 (2026) S05E04 ✨ 4K WEB-DL HDR10 DDP',
        source: 'tg:demo',
        datetime: '2026-04-24T12:00:00.000Z',
        first_seen_at: '2026-04-25T11:00:00+08:00',
      },
      {
        drive_type: '115',
        url: 'https://115cdn.com/s/the-boys-s05e04',
        password: 'word',
        note: '电视剧： 黑袍纠察队 (2026) - S05E04 TMDB ID: 76479 评分 8.4',
        source: 'tg:demo',
        datetime: '2026-04-25T10:59:00+08:00',
      },
      {
        drive_type: '115',
        url: 'https://115cdn.com/s/the-boys-s05e03',
        password: '',
        note: '名称：黑袍纠察队1-5季(2026) 【更02集】[4K.HDR10]',
        source: 'tg:demo',
        datetime: '2026-04-25T10:58:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/old-first-seen',
        password: '',
        note: '首次收录是昨天的资源',
        source: 'tg:demo',
        datetime: '2026-04-25T13:00:00+08:00',
        first_seen_at: '2026-04-24T23:50:00+08:00',
      },
      {
        drive_type: '115',
        url: 'https://115cdn.com/s/today-third',
        password: 't58d',
        note: '今天 115 新资源 (2025)',
        source: 'tg:demo',
        datetime: '2026-04-24T08:00:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/today-short-drama',
        password: 'vtpa',
        note: '名称：2026年4月24日 短剧更新目录9',
        source: 'tg:demo',
        datetime: '2026-04-25T10:59:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/today-ebook',
        password: '',
        note: '电子书合集 EPUB MOBI PDF',
        source: 'tg:demo',
        datetime: '2026-04-25T10:30:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/1todayAnime',
        password: '',
        note: '新番动漫合集 (2026) 1080P',
        source: 'tg:demo',
        datetime: '2026-04-25T09:40:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/today-short-desc',
        password: '',
        note: '资源描述：2026-04-24，《沈先生你认错人了》讲述了故事现实感与爽感并存，在高密度冲突中呈现人物成长与命运转向。',
        source: 'tg:demo',
        datetime: '2026-04-25T10:58:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/today-short-title',
        password: '',
        note: '资源标题：婆媳联手，侯府搬空（60 集）张楚萱 ＆ 莉莉崽',
        source: 'tg:demo',
        datetime: '2026-04-25T10:57:00+08:00',
      },
    ],
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING: 'false',
      LATEST_RESOURCES_SOURCE: 'tg:demo',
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
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=2`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.equal(json.data.total, 3);
  assert.equal(json.data.total_groups, 3);
  assert.equal(json.data.total_items, 4);
  assert.equal(json.data.groups.length, 2);
  assert.equal(json.data.items.length, 2);
  assert.equal(json.data.groups[0].title, '黑袍纠察队5');
  assert.equal(json.data.groups[0].share_count, 2);
  assert.deepEqual(json.data.groups[0].drive_counts, { '115': 1, quark: 1 });
  assert.equal(json.data.groups[0].items.some((item) => item.password === 'word'), false);
  assert.equal(json.data.items[0].drive_type, 'quark');
  assert.equal(json.data.items[0].seen_at, '2026-04-25T11:00:00+08:00');
  assert.equal(json.data.meta.date, '2026-04-25');
  assert.equal(json.data.meta.timezone, 'Asia/Shanghai');

  const baiduResp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&cloud_types=baidu`);
  const baiduJson = await baiduResp.json();
  assert.equal(baiduJson.code, 0);
  assert.equal(baiduJson.data.total, 1);
  assert.equal(baiduJson.data.total_items, 1);
  assert.equal(baiduJson.data.groups[0].title, '新番动漫合集');
  assert.equal(baiduJson.data.items[0].drive_type, 'baidu');
  
  const fullResp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  const fullJson = await fullResp.json();
  assert.deepEqual(
    fullJson.data.groups.flatMap((group) => group.items).map((item) => item.note).filter((note) => /短剧|电子书|EPUB|MOBI|PDF|爽感|高密度冲突|资源标题：婆媳/i.test(note)),
    [],
  );
});

test('今日新增接口只展示能识别为 2026 年作品的资源', async (t) => {
  const port = 19148;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_year_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/panda-2026',
        password: '',
        note: '熊猫计划之部落奇遇记 (2026) 4K 高码率',
        source: 'tg:demo',
        datetime: '2026-04-25T16:00:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/old-movie',
        password: '',
        note: '旧片重发 (2025) 1080P',
        source: 'tg:demo',
        datetime: '2026-04-25T15:59:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/date-only',
        password: '',
        note: '名称：没有年份的新资源 描述：2026-04-25 今日发布',
        source: 'tg:demo',
        datetime: '2026-04-25T15:58:00+08:00',
      },
      {
        drive_type: 'xunlei',
        url: 'https://pan.xunlei.com/s/catalog-date',
        password: '',
        note: '电影 剧集 动漫 热门影视剧合集 20260425',
        source: 'tg:demo',
        datetime: '2026-04-25T15:57:00+08:00',
      },
    ],
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING: 'false',
      LATEST_RESOURCES_SOURCE: 'tg:demo',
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
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.deepEqual(json.data.groups.map((group) => group.title), ['熊猫计划之部落奇遇记']);
  assert.equal(json.data.total_items, 1);
});

test('今日新增接口默认只展示 leoziyuan 这个 TG 源', async (t) => {
  const port = 19149;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_source_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/panda-leoziyuan',
        password: '',
        note: '熊猫计划之部落奇遇记 (2026) 4K 高码',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T16:00:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/panda-yunpanx',
        password: '',
        note: '熊猫计划之部落奇遇记 (2026) 4K 高码',
        source: 'tg:yunpanx',
        datetime: '2026-04-25T15:59:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/other-leoziyuan',
        password: '',
        note: '追恶 (2026) 1080P',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:58:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/plugin-source',
        password: '',
        note: '插件来源新片 (2026) 1080P',
        source: 'plugin:demo',
        datetime: '2026-04-25T15:57:00+08:00',
      },
    ],
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING: 'false',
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
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.deepEqual(json.data.groups.map((group) => group.title), [
    '熊猫计划之部落奇遇记',
    '追恶',
  ]);
  assert.equal(json.data.total_items, 2);
  assert.equal(json.data.groups[0].share_count, 1);
  assert.deepEqual(json.data.groups.flatMap((group) => group.items).map((item) => item.source), [
    'tg:leoziyuan',
    'tg:leoziyuan',
  ]);
  assert.equal(json.data.meta.source, 'tg:leoziyuan');
});

test('今日新增接口会按作品标题补充海报', async (t) => {
  const port = 19150;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_poster_${Date.now()}.json`);
  const posterDataPath = path.join(os.tmpdir(), `daily_rankings_latest_poster_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/zhui-e',
        password: '',
        note: '追恶 (2026) 1080P',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T16:00:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/no-poster',
        password: '',
        note: '没有海报的新片 (2026) 1080P',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:59:00+08:00',
      },
    ],
  }, null, 2), 'utf8');
  fs.writeFileSync(posterDataPath, JSON.stringify({
    douban: {
      movie: {
        综合: [
          {
            name: '追恶',
            cover: 'posters/追恶_douban.webp',
          },
        ],
      },
    },
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_POSTER_DATA_PATHS: posterDataPath,
      LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING: 'false',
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
    for (const filePath of [localIndexPath, posterDataPath]) {
      try {
        fs.unlinkSync(filePath);
      } catch {}
    }
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.equal(json.data.groups[0].title, '追恶');
  assert.equal(json.data.groups[0].poster, 'posters/追恶_douban.webp');
  assert.equal(json.data.groups[1].title, '没有海报的新片');
  assert.equal(json.data.groups[1].poster, '');
});

test('今日新增接口默认只返回有海报的作品并优先使用豆瓣三榜标准名', async (t) => {
  const port = 19152;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_douban_${Date.now()}.json`);
  const rankingPath = path.join(os.tmpdir(), `daily_rankings_latest_douban_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/zhui-e',
        password: '',
        note: '追恶 (2026) 1080P',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T16:00:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/hot-tv',
        password: '',
        note: '名称：金关&lrm; (2026) 4K SDR AAC2.0 中字 更18集',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:59:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/show',
        password: '',
        note: '名称：大侦探 大侦探11 大侦探 第十一季 明星大侦探 (2026) 更新2026 0424期 【综艺】',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:58:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/apex-with-poster',
        password: '',
        note: '巅峰猎杀 Apex (2026) 4K',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:57:00+08:00',
      },
      {
        drive_type: 'xunlei',
        url: 'https://pan.xunlei.com/s/the-boys-s05',
        password: '',
        note: '黑袍纠察队 (2026) S05E04 4K',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:56:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/no-rank',
        password: '',
        note: '没有进榜的新片 (2026) 4K',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:55:00+08:00',
      },
    ],
  }, null, 2), 'utf8');
  fs.writeFileSync(rankingPath, JSON.stringify({
    douban: {
      movie: {
        综合: [
          { name: '追恶', cover: 'posters/追恶_douban.webp' },
        ],
      },
      tv: {
        综合: [
          { name: '金关', cover: 'posters/金关_douban.webp' },
        ],
      },
      show: {
        综合: [
          { name: '明星大侦探', cover: 'posters/明星大侦探_douban.webp' },
        ],
      },
    },
    douban_weekly: [
      { name: '巅峰猎杀', cover: 'posters/巅峰猎杀_tmdb.webp' },
    ],
    airing_today: [
      { name: '黑袍纠察队 第五季', cover: 'posters/黑袍纠察队第五季_tmdb.webp' },
    ],
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_POSTER_DATA_PATHS: rankingPath,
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
    for (const filePath of [localIndexPath, rankingPath]) {
      try {
        fs.unlinkSync(filePath);
      } catch {}
    }
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.deepEqual(json.data.groups.map((group) => group.title), ['追恶', '金关', '明星大侦探', '巅峰猎杀', '黑袍纠察队5']);
  assert.deepEqual(json.data.groups.map((group) => group.poster), [
    'posters/追恶_douban.webp',
    'posters/金关_douban.webp',
    'posters/明星大侦探_douban.webp',
    'posters/巅峰猎杀_tmdb.webp',
    'posters/黑袍纠察队第五季_tmdb.webp',
  ]);
  assert.deepEqual(json.data.groups.map((group) => group.rank_category), ['movie', 'tv', 'show', '', '']);
  assert.equal(json.data.total_groups, 5);
  assert.equal(json.data.total_items, 5);
});

test('今日新增接口会把第一季分集标题合并到作品本名', async (t) => {
  const port = 19153;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_s01_${Date.now()}.json`);
  const posterPath = path.join(os.tmpdir(), `poster_manifest_latest_s01_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: '115',
        url: 'https://115cdn.com/s/bqll-s01e40',
        password: '',
        note: '📺 八千里路云和月 (2026) S01E40 ✨ 4K WEB-DL',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T16:40:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/bqll-update40',
        password: '',
        note: '名称： 八千里路云和月 更40 [2026][4K]',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T11:25:00+08:00',
      },
    ],
  }, null, 2), 'utf8');
  fs.writeFileSync(posterPath, JSON.stringify([
    { name: '八千里路云和月', poster: 'posters/八千里路云和月_douban.webp' },
  ], null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_POSTER_DATA_PATHS: posterPath,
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
    for (const filePath of [localIndexPath, posterPath]) {
      try {
        fs.unlinkSync(filePath);
      } catch {}
    }
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.deepEqual(json.data.groups.map((group) => group.title), ['八千里路云和月']);
  assert.equal(json.data.groups[0].share_count, 2);
  assert.deepEqual(json.data.groups[0].drive_types, ['115', 'quark']);
});

test('今日新增接口会清理线上标题噪声并合并同一作品', async (t) => {
  const port = 19151;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_online_dirty_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/apex-alias',
        password: '',
        note: '名称： 巅峰猎杀 Apex&lrm; (2026) 4K SDR HDR DV杜比视界 DDP5.1 Atmos 内封简繁英多国字幕【15GB】 描述：为了考验自己的极限',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T19:43:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/apex-clean',
        password: '',
        note: '🗄 巅峰猎杀 （2026）4K HDR 杜比全景声 内封简繁 HiveWeb',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T19:42:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/jinguan-lrm',
        password: '',
        note: '名称：金关&lrm; (2026) 4K SDR AAC2.0 中字【700MB/集】更18集',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:55:00+08:00',
      },
      {
        drive_type: 'uc',
        url: 'https://drive.uc.cn/s/jinguan-clean',
        password: '',
        note: '名称：金关 (2026) 更至18集 [4K][悬疑][经超/黄尧]',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T15:54:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/jiaou-range',
        password: '',
        note: '名称：佳偶天成 (2026) 第1-6集【1080P 无广告无台标无字幕 任嘉伦/王鹤润】',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T14:40:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/jiaou-update',
        password: '',
        note: '名称：佳偶天成 2026 4K 更新至06集',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T14:39:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/dazhentan',
        password: '',
        note: '名称：大侦探 大侦探11 大侦探 第十一季 明星大侦探 (2026) 更新2026 0424期 【综艺】',
        source: 'tg:leoziyuan',
        datetime: '2026-04-25T13:04:00+08:00',
      },
    ],
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING: 'false',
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
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.deepEqual(json.data.groups.map((group) => group.title), [
    '巅峰猎杀',
    '金关',
    '佳偶天成',
    '大侦探11',
  ]);
  assert.deepEqual(json.data.groups.map((group) => group.share_count), [2, 2, 2, 1]);
});

test('今日新增接口会清洗脏标题、合并别名并过滤合集目录', async (t) => {
  const port = 19147;
  const localIndexPath = path.join(os.tmpdir(), `pan_index_latest_dirty_${Date.now()}.json`);

  fs.writeFileSync(localIndexPath, JSON.stringify({
    updated_at: '2026-04-25T09:00:00.000Z',
    items: [
      {
        drive_type: '115',
        url: 'https://115cdn.com/s/yuming-tv',
        password: '',
        note: '📺 电视剧｜ 玉茗茶骨 (2026) 4KHDR50FPS 全36集已完结 ⭐️ 评分： 8.5 📽 类型： 悬疑',
        source: 'tg:demo',
        datetime: '2026-04-25T15:41:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/yuming-lrm',
        password: '',
        note: '玉茗茶骨 lrm 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:40:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/yuming-guoju',
        password: '',
        note: '国剧 玉茗茶骨 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:39:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/yuming-long',
        password: '',
        note: '名称： 玉茗茶骨 茗门世家之玉茗茶骨 茗门世家（2026）【IQ.4K】【36集全】 . 描述：年轻状元郎陆江来上任后屡破奇案。',
        source: 'tg:demo',
        datetime: '2026-04-25T15:38:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/collection',
        password: '',
        note: '电影 剧集 动漫 热门影视剧合集 20260121',
        source: 'tg:demo',
        datetime: '2026-04-25T15:37:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/fleabag-bracket',
        password: '',
        note: '名称：[欧美剧][ 伦敦生活 ][2026][全1-2季][英语中字][4K HDR][32G] . 描述：本剧主人公是一个绰号为 Fleabag 的单身女子',
        source: 'tg:demo',
        datetime: '2026-04-25T15:36:00+08:00',
      },
      {
        drive_type: 'xunlei',
        url: 'https://pan.xunlei.com/s/fleabag-tv',
        password: '',
        note: '【电视剧】 伦敦 生活 1-2 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:35:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/fleabag-en-cn',
        password: '',
        note: 'Fleabag. 伦敦 生活 1-2季 内封多国字幕 4K 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:34:00+08:00',
      },
      {
        drive_type: 'uc',
        url: 'https://drive.uc.cn/s/unnamed',
        password: '',
        note: '',
        source: 'tg:demo',
        datetime: '2026-04-25T15:33:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/inside-no9-remux',
        password: '',
        note: '名称： 9号秘事 (2026) (九季合集)【BluRay.1080P】【内封简英双语特效字幕】【悬疑/恐怖】 描述：记得《疯城记》吗？',
        source: 'tg:demo',
        datetime: '2026-04-25T15:32:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/inside-no9-director',
        password: '',
        note: '名称： 9号秘事 第一季 (2026) 导演： 大卫·科尔 主演： 里斯·谢尔史密斯',
        source: 'tg:demo',
        datetime: '2026-04-25T15:31:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/inside-no9-subtitle',
        password: '',
        note: '名称：《 9号秘事 》(2014-2024)[9季全][4K/1080P][中文字幕][英国悬疑惊悚单元剧] 上映：2026 描述：《 9号秘事 》是一部来自英国的悬疑惊悚单元剧',
        source: 'tg:demo',
        datetime: '2026-04-25T15:30:00+08:00',
      },
      {
        drive_type: 'tianyi',
        url: 'https://cloud.189.cn/t/slow-horses',
        password: '',
        note: '流人 (2026)第五季 4KHDR&DV 内封简中 内附前 4 季 6 集全',
        source: 'tg:demo',
        datetime: '2026-04-25T15:29:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/jfxi-1',
        password: '',
        note: '守护解放西 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:28:00+08:00',
      },
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/jfxi-6',
        password: '',
        note: '守护解放西6 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:27:00+08:00',
      },
      {
        drive_type: 'baidu',
        url: 'https://pan.baidu.com/s/jfxi-doc',
        password: '',
        note: '纪录片 名称 守护解放西 探索季 守护解放西7 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:26:00+08:00',
      },
      {
        drive_type: 'xunlei',
        url: 'https://pan.xunlei.com/s/jfxi-spaced',
        password: '',
        note: 'S 守护 解放 西 探案季 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:25:00+08:00',
      },
      {
        drive_type: 'aliyun',
        url: 'https://www.alipan.com/s/jfxi-4',
        password: '',
        note: '守护 解放 西 4 上映：2026',
        source: 'tg:demo',
        datetime: '2026-04-25T15:24:00+08:00',
      },
    ],
  }, null, 2), 'utf8');

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      SEARCH_PROVIDER: 'embedded_multi',
      LOCAL_INDEX_PATH: localIndexPath,
      LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING: 'false',
      LATEST_RESOURCES_SOURCE: 'tg:demo',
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
  });

  await waitForServer(child, port);

  const resp = await fetch(`http://127.0.0.1:${port}/api/latest-resources?date=2026-04-25&limit=20`);
  assert.equal(resp.status, 200);
  const json = await resp.json();
  assert.equal(json.code, 0);
  assert.equal(json.data.total_groups, 10);
  assert.deepEqual(json.data.groups.map((group) => group.title), [
    '玉茗茶骨',
    '伦敦生活',
    '9号秘事',
    '9号秘事1',
    '流人5',
    '守护解放西',
    '守护解放西6',
    '守护解放西探索季',
    '守护解放西探案季',
    '守护解放西4',
  ]);
  assert.equal(json.data.groups[0].share_count, 4);
  assert.equal(json.data.groups[1].share_count, 3);
  assert.equal(json.data.groups[2].share_count, 2);
  assert.equal(json.data.groups[3].share_count, 1);
  assert.equal(json.data.groups[4].share_count, 1);
  assert.equal(json.data.groups[5].share_count, 1);
  assert.equal(json.data.groups[6].share_count, 1);
  assert.equal(json.data.groups[7].share_count, 1);
  assert.equal(json.data.groups[8].share_count, 1);
  assert.equal(json.data.groups[9].share_count, 1);
  assert.equal(json.data.groups.some((group) => group.title === '电视剧' || group.title === '未命名资源'), false);
  assert.equal(
    json.data.groups.flatMap((group) => group.items).some((item) => /热门影视剧合集|未命名资源/.test(item.note || '')),
    false,
  );
});
