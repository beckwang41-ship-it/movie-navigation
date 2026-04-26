#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const TG_CHANNELS = String(process.env.TG_CHANNELS || '')
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean);
const TG_CONCURRENCY = Math.max(1, Math.min(Number(process.env.TG_CONCURRENCY || 4), 20));
const TG_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.TG_TIMEOUT_MS || 12000), 30000));
const TG_MAX_ITEMS_RAW = Number(process.env.TG_MAX_ITEMS || 50000);
const TG_MAX_ITEMS = Number.isFinite(TG_MAX_ITEMS_RAW) && TG_MAX_ITEMS_RAW > 0
  ? Math.max(100, Math.min(Math.floor(TG_MAX_ITEMS_RAW), 2000000))
  : 0;
const TG_INDEX_PATH = process.env.TG_INDEX_PATH || path.join(process.cwd(), 'data', 'pan_index_tg.json');
const TG_KEEP_HISTORY = String(process.env.TG_KEEP_HISTORY || 'true').toLowerCase() !== 'false';

const URL_PATTERNS = [
  { type: 'url', re: /https?:\/\/[^\s"'<>]+/gi },
  { type: 'magnet', re: /magnet:\?[^\s"'<>]+/gi },
  { type: 'ed2k', re: /ed2k:\/\/[^\s"'<>]+/gi },
];

function decodeHtml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(str) {
  return decodeHtml(String(str || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/\s+\n/g, '\n')
    .replace(/\n\s+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function normalizeUrl(raw) {
  let val = decodeHtml(String(raw || '').trim());
  if (!val) return '';
  val = val.replace(/^[('"\[]+/, '').replace(/[)'".,;!?]+$/, '');
  try {
    if (/^https?:\/\//i.test(val)) {
      const u = new URL(val);
      u.hash = '';
      return u.toString();
    }
  } catch {}
  return val;
}

function extractUrlCandidates(text) {
  const set = new Set();
  const raw = String(text || '');
  URL_PATTERNS.forEach((p) => {
    const matches = raw.match(p.re) || [];
    matches.forEach((m) => {
      const normalized = normalizeUrl(m);
      if (normalized) set.add(normalized);
    });
  });
  return Array.from(set);
}

function extractPassword(text) {
  const content = String(text || '');
  const queryMatch = content.match(/[?&](?:pwd|password|pass)=([A-Za-z0-9]{3,8})(?=$|[&#\s"'<>])/i);
  if (queryMatch && queryMatch[1]) return queryMatch[1];

  const patterns = [
    /(?:提取码|提取碼|密码|密碼)\s*[：:=]?\s*([A-Za-z0-9]{3,8})/i,
    /\b(?:password|pass|pwd)\b\s*[：:=]\s*([A-Za-z0-9]{3,8})/i,
  ];
  for (const p of patterns) {
    const m = content.match(p);
    if (m && m[1]) return m[1];
  }
  return '';
}

function detectDriveType(url) {
  const target = String(url || '');
  if (/https?:\/\/(?:www\.)?(?:alipan|aliyundrive)\.com\/s\//i.test(target)) return 'aliyun';
  if (/https?:\/\/pan\.baidu\.com\/s\//i.test(target)) return 'baidu';
  if (/https?:\/\/pan\.quark\.cn\/s\//i.test(target)) return 'quark';
  if (/https?:\/\/cloud\.189\.cn\/t\//i.test(target)) return 'tianyi';
  if (/https?:\/\/(?:drive\.)?uc\.cn\/s\//i.test(target)) return 'uc';
  if (/https?:\/\/caiyun\.139\.com\//i.test(target)) return 'mobile';
  if (/https?:\/\/(?:115(?:cdn)?\.com)\/s\//i.test(target)) return '115';
  if (/https?:\/\/pan\.xunlei\.com\/s\//i.test(target)) return 'xunlei';
  if (/https?:\/\/(?:www\.)?123(?:684)?pan\.com\/s\//i.test(target)) return '123';
  if (/https?:\/\/(?:www\.)?mypikpak\.com\/s\//i.test(target)) return 'pikpak';
  if (/^magnet:\?/i.test(target)) return 'magnet';
  if (/^ed2k:\/\//i.test(target)) return 'ed2k';
  return '';
}

function parseTgBlocks(html) {
  const blocks = [];
  const mark = '<div class="tgme_widget_message_wrap';
  const chunks = String(html || '').split(mark).slice(1);
  chunks.forEach((raw) => {
    const block = `${mark}${raw}`;
    const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"/i);
    const hrefMatches = [...block.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => normalizeUrl(m[1]));
    const textHtml = textMatch ? textMatch[1] : '';
    const content = stripHtml(textHtml);
    const allUrls = Array.from(new Set([...extractUrlCandidates(textHtml), ...hrefMatches]));
    blocks.push({
      content,
      urls: allUrls.filter(Boolean),
      datetime: timeMatch ? timeMatch[1] : '',
    });
  });
  return blocks;
}

function buildItemsFromChannel(channel, html) {
  const items = [];
  const blocks = parseTgBlocks(html);
  blocks.forEach((block) => {
    const note = block.content.split('\n')[0].trim().slice(0, 120) || 'TG资源';
    const password = extractPassword(block.content);
    block.urls.forEach((u) => {
      const driveType = detectDriveType(u);
      if (!driveType) return;
      items.push({
        drive_type: driveType,
        url: u,
        password,
        note,
        source: `tg:${channel}`,
        datetime: block.datetime || new Date().toISOString(),
      });
    });
  });
  return items;
}

async function mapLimit(items, limit, worker) {
  const rows = Array.from(items || []);
  if (!rows.length) return [];
  const size = Math.max(1, Math.min(limit, rows.length));
  const out = new Array(rows.length);
  let cursor = 0;
  async function run() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= rows.length) return;
      try {
        out[idx] = await worker(rows[idx], idx);
      } catch (error) {
        out[idx] = { error: String(error && error.message ? error.message : error) };
      }
    }
  }
  await Promise.all(Array.from({ length: size }, () => run()));
  return out;
}

function dedupeItems(items) {
  const map = new Map();
  (items || []).forEach((item) => {
    if (!item || !item.url) return;
    const url = normalizeUrl(item.url);
    const driveType = item.drive_type || detectDriveType(url);
    if (!url || !driveType) return;
    const key = `${driveType}::${url}`;
    const exists = map.get(key);
    if (!exists) {
      map.set(key, { ...item, url, drive_type: driveType });
      return;
    }
    const existsAt = Date.parse(exists.datetime || '') || 0;
    const nextAt = Date.parse(item.datetime || '') || 0;
    if (nextAt > existsAt) {
      map.set(key, { ...item, url, drive_type: driveType });
    }
  });
  return Array.from(map.values());
}

async function fetchChannelHtml(channel) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TG_TIMEOUT_MS);
  try {
    const resp = await fetch(`https://t.me/s/${encodeURIComponent(channel)}`, {
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      },
      signal: controller.signal,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.text();
  } finally {
    clearTimeout(timeout);
  }
}

function writePayload(filePath, payload) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
}

function readPayloadItems(filePath) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.items)) return parsed.items;
    return [];
  } catch {
    return [];
  }
}

async function run() {
  if (!TG_CHANNELS.length) {
    throw new Error('TG_CHANNELS 为空，无法建立 TG 索引');
  }
  const errors = [];
  const perChannel = await mapLimit(TG_CHANNELS, TG_CONCURRENCY, async (channel) => {
    try {
      const html = await fetchChannelHtml(channel);
      return { channel, items: buildItemsFromChannel(channel, html) };
    } catch (error) {
      return { channel, items: [], error: String(error && error.message ? error.message : error) };
    }
  });

  const allItems = [];
  perChannel.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(`${row.channel}: ${row.error}`);
      return;
    }
    if (Array.isArray(row.items)) allItems.push(...row.items);
  });

  const previousItems = TG_KEEP_HISTORY ? readPayloadItems(TG_INDEX_PATH) : [];
  let items = dedupeItems([...previousItems, ...allItems]);
  if (TG_MAX_ITEMS > 0 && items.length > TG_MAX_ITEMS) items = items.slice(0, TG_MAX_ITEMS);
  items.sort((a, b) => (Date.parse(b.datetime || '') || 0) - (Date.parse(a.datetime || '') || 0));

  const payload = {
    updated_at: new Date().toISOString(),
    items,
    meta: {
      channels: TG_CHANNELS.length,
      keep_history: TG_KEEP_HISTORY,
      previous_items: previousItems.length,
      raw_items: allItems.length,
      deduped_items: items.length,
      max_items: TG_MAX_ITEMS,
      errors,
    },
  };
  writePayload(TG_INDEX_PATH, payload);
  console.log(`[tg-indexer] done, output=${TG_INDEX_PATH}, items=${items.length}, errors=${errors.length}`);
}

if (require.main === module) {
  run().catch((error) => {
    console.error(`[tg-indexer] failed: ${String(error && error.message ? error.message : error)}`);
    process.exitCode = 1;
  });
}

module.exports = {
  decodeHtml,
  stripHtml,
  normalizeUrl,
  extractUrlCandidates,
  extractPassword,
  detectDriveType,
  parseTgBlocks,
  buildItemsFromChannel,
  dedupeItems,
  readPayloadItems,
};
