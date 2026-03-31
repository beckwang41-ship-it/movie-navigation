import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { mergeItems } = require('../scripts/merge-pan-index.js');

test('merge-pan-index 会合并基础索引和 TG 索引并去重', () => {
  const base = [
    {
      drive_type: 'aliyun',
      url: 'https://www.alipan.com/s/abc',
      note: '地久天长',
      datetime: '2026-03-28T10:00:00+08:00',
    },
    {
      drive_type: 'baidu',
      url: 'https://pan.baidu.com/s/1same?pwd=abcd',
      note: '旧条目',
      datetime: '2026-03-28T10:00:00+08:00',
    },
  ];
  const tg = [
    {
      drive_type: 'baidu',
      url: 'https://pan.baidu.com/s/1same?pwd=abcd',
      note: '新条目',
      source: 'tg:test',
      datetime: '2026-03-29T10:00:00+08:00',
    },
    {
      drive_type: 'quark',
      url: 'https://pan.quark.cn/s/xyz',
      note: '新增条目',
      source: 'tg:test',
      datetime: '2026-03-29T11:00:00+08:00',
    },
  ];

  const merged = mergeItems(base, tg, 10000);
  assert.equal(merged.length, 3);
  const baidu = merged.find((v) => v.drive_type === 'baidu');
  assert.equal(baidu.note, '新条目');
  assert.equal(baidu.source, 'tg:test');
});
