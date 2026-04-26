import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const {
  buildItemsFromChannel,
  dedupeItems,
  extractPassword,
  readPayloadItems,
} = require('../scripts/tg-indexer.js');

test('tg-indexer 能从频道 HTML 中提取网盘链接和提取码', () => {
  const html = `
    <div class="tgme_widget_message_wrap">
      <div class="tgme_widget_message_text">太阳之子 1990<br>链接：https://pan.baidu.com/s/1abc123?pwd=xy12<br>提取码：xy12</div>
      <time datetime="2026-03-30T10:00:00+08:00"></time>
    </div>
    <div class="tgme_widget_message_wrap">
      <div class="tgme_widget_message_text">太阳之子 1990<br>链接：https://pan.quark.cn/s/qwe123</div>
      <time datetime="2026-03-30T10:01:00+08:00"></time>
    </div>
  `;

  const items = buildItemsFromChannel('demo_channel', html);
  assert.equal(items.length, 2);
  assert.equal(items[0].source, 'tg:demo_channel');
  assert.equal(items[0].drive_type, 'baidu');
  assert.equal(items[0].password, 'xy12');
  assert.equal(items[1].drive_type, 'quark');
});

test('tg-indexer 去重后保留同链接较新的消息', () => {
  const deduped = dedupeItems([
    {
      drive_type: 'baidu',
      url: 'https://pan.baidu.com/s/1abc123?pwd=1111',
      note: '旧消息',
      source: 'tg:a',
      datetime: '2026-03-28T10:00:00+08:00',
    },
    {
      drive_type: 'baidu',
      url: 'https://pan.baidu.com/s/1abc123?pwd=1111',
      note: '新消息',
      source: 'tg:b',
      datetime: '2026-03-29T10:00:00+08:00',
    },
  ]);

  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].note, '新消息');
  assert.equal(deduped[0].source, 'tg:b');
});

test('tg-indexer 从 password 查询参数提取真实提取码而不是 word', () => {
  assert.equal(extractPassword('https://115cdn.com/s/abcdefg123?password=t58d'), 't58d');
  assert.equal(extractPassword('https://pan.baidu.com/s/1abc123?pwd=xy12'), 'xy12');
  assert.equal(extractPassword('提取码：2020'), '2020');
  assert.equal(extractPassword('This link is password protected'), '');
});

test('tg-indexer 处理 115cdn password 参数时不会把 word 写入结果', () => {
  const html = `
    <div class="tgme_widget_message_wrap">
      <div class="tgme_widget_message_text">八千里路云和月<br>链接：https://115cdn.com/s/abcdefg123?password=t58d</div>
      <time datetime="2026-04-24T10:00:00+08:00"></time>
    </div>
  `;

  const items = buildItemsFromChannel('demo_115', html);
  assert.equal(items.length, 1);
  assert.equal(items[0].drive_type, '115');
  assert.equal(items[0].password, 't58d');
});

test('tg-indexer 读取旧索引 items 并用于历史累计', () => {
  const tmpFile = path.join(os.tmpdir(), `tg_index_read_${Date.now()}.json`);
  fs.writeFileSync(tmpFile, JSON.stringify({
    updated_at: '2026-03-30T00:00:00Z',
    items: [
      {
        drive_type: 'quark',
        url: 'https://pan.quark.cn/s/demo',
        note: '历史数据',
      },
    ],
  }), 'utf8');

  const items = readPayloadItems(tmpFile);
  assert.equal(items.length, 1);
  assert.equal(items[0].note, '历史数据');

  fs.unlinkSync(tmpFile);
});
