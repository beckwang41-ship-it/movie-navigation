#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const map = {};
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    const next = argv[i + 1];
    if (!key.startsWith('--')) continue;
    if (!next || next.startsWith('--')) {
      map[key.slice(2)] = 'true';
      continue;
    }
    map[key.slice(2)] = next;
    i += 1;
  }
  return map;
}

function readItems(filePath) {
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

function normalizeUrl(raw) {
  let val = String(raw || '').trim();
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

function mergeItems(baseItems, tgItems, limit) {
  const map = new Map();
  const source = [...(baseItems || []), ...(tgItems || [])];
  source.forEach((item) => {
    if (!item || !item.url) return;
    const url = normalizeUrl(item.url);
    const driveType = item.drive_type || detectDriveType(url);
    if (!url || !driveType) return;
    const key = `${driveType}::${url}`;
    const next = {
      drive_type: driveType,
      url,
      password: String(item.password || ''),
      note: String(item.note || ''),
      source: String(item.source || ''),
      datetime: String(item.datetime || ''),
    };
    const exists = map.get(key);
    if (!exists) {
      map.set(key, next);
      return;
    }
    const existsAt = Date.parse(exists.datetime || '') || 0;
    const nextAt = Date.parse(next.datetime || '') || 0;
    if (nextAt > existsAt) map.set(key, next);
  });

  const merged = Array.from(map.values());
  merged.sort((a, b) => (Date.parse(b.datetime || '') || 0) - (Date.parse(a.datetime || '') || 0));
  if (Number.isFinite(limit) && limit > 0 && merged.length > limit) {
    return merged.slice(0, limit);
  }
  return merged;
}

function writePayload(filePath, items, meta = {}) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const payload = {
    updated_at: new Date().toISOString(),
    items,
    meta,
  };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
}

function main() {
  const args = parseArgs(process.argv);
  const basePath = args.base || path.join(process.cwd(), 'data', 'pan_index.json');
  const tgPath = args.tg || path.join(process.cwd(), 'data', 'pan_index_tg.json');
  const outPath = args.out || path.join(process.cwd(), 'data', 'pan_index_merged.json');
  const limit = Math.max(1000, Math.min(Number(args.limit || 100000), 500000));

  const baseItems = readItems(basePath);
  const tgItems = readItems(tgPath);
  const mergedItems = mergeItems(baseItems, tgItems, limit);
  writePayload(outPath, mergedItems, {
    base_path: basePath,
    tg_path: tgPath,
    base_items: baseItems.length,
    tg_items: tgItems.length,
    merged_items: mergedItems.length,
    limit,
  });

  console.log(`[merge-pan-index] base=${baseItems.length}, tg=${tgItems.length}, merged=${mergedItems.length}, out=${outPath}`);
}

if (require.main === module) {
  main();
}

module.exports = {
  readItems,
  mergeItems,
  detectDriveType,
  normalizeUrl,
};
