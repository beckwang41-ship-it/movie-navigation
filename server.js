const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { URL, pathToFileURL } = require('url');

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8080);
const SEARCH_PROVIDER = (process.env.SEARCH_PROVIDER || 'embedded_multi').trim();
const PANSOU_API_BASE = (process.env.PANSOU_API_BASE || 'http://127.0.0.1:8888').replace(/\/+$/, '');

const LOCAL_INDEX_PATH = process.env.LOCAL_INDEX_PATH || path.join(ROOT, 'data', 'pan_index.json');
const VISIT_STATS_PATH = process.env.VISIT_STATS_PATH || path.join(ROOT, 'data', 'visit_stats.json');
const LOCAL_INDEX_LIMIT = Math.max(1000, Math.min(Number(process.env.LOCAL_INDEX_LIMIT || 20000), 100000));
const LATEST_RESOURCES_TIMEZONE = process.env.LATEST_RESOURCES_TIMEZONE || 'Asia/Shanghai';
const LATEST_RESOURCES_DEFAULT_LIMIT = Math.max(1, Math.min(Number(process.env.LATEST_RESOURCES_DEFAULT_LIMIT || 60), 200));
const LATEST_RESOURCES_RELEASE_YEAR = Math.max(1900, Math.min(Number(process.env.LATEST_RESOURCES_RELEASE_YEAR || 2026), 2100));
const LATEST_RESOURCES_SOURCE = String(process.env.LATEST_RESOURCES_SOURCE || 'tg:leoziyuan').trim();
const LATEST_RESOURCES_REQUIRE_POSTER =
  process.env.LATEST_RESOURCES_REQUIRE_POSTER !== 'false'
  && process.env.LATEST_RESOURCES_REQUIRE_DOUBAN_RANKING !== 'false';
const LATEST_RESOURCES_POSTER_DATA_PATHS = String(process.env.LATEST_RESOURCES_POSTER_DATA_PATHS || [
  path.join(ROOT, 'data', 'daily_rankings.json'),
  path.join(ROOT, 'data', 'latest.json'),
  path.join(ROOT, 'data', 'poster_manifest.json'),
].join(path.delimiter)).split(path.delimiter).map((v) => v.trim()).filter(Boolean);

const HAISOU_ENABLED = process.env.HAISOU_ENABLED !== 'false';
const HAISOU_SEARCH_PAGES_PER_TYPE = Math.max(1, Math.min(Number(process.env.HAISOU_SEARCH_PAGES_PER_TYPE || 1), 3));
const HAISOU_FETCH_LIMIT = Math.max(20, Math.min(Number(process.env.HAISOU_FETCH_LIMIT || 80), 200));
const HAISOU_CONCURRENCY = Math.max(2, Math.min(Number(process.env.HAISOU_CONCURRENCY || 8), 20));
const HAISOU_SUPPORTED_PAN_TYPES = ['ali', 'baidu', 'quark', 'xunlei', 'tianyi'];

const TG_ENABLED = process.env.TG_ENABLED !== 'false';
const TG_CHANNELS = (process.env.TG_CHANNELS || 'dianying4k,QukanMovie,vip115hot,Lsp115,Quark_Movies,shareAliyun,leoziyuan,Netdisk_Movies,bdwpzhpd,yunpanx,yunpanuc,yunpan139,yp123pan,wp123zy,yingshifenxiang123,tyypzhpd,tianyirigeng,cloudtianyi,ucwpzy,pikpakpan,yunpan189,zyfb123,clouddriveresources,gimy115')
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean);
const TG_LIVE_API_BASE = String(process.env.TG_LIVE_API_BASE || '').trim().replace(/\/+$/, '');
const TG_CONCURRENCY = Math.max(1, Math.min(Number(process.env.TG_CONCURRENCY || 4), 12));
const TG_TIMEOUT_MS = Math.max(5000, Math.min(Number(process.env.TG_TIMEOUT_MS || 12000), 30000));

const HUNHEPAN_ENABLED = process.env.HUNHEPAN_ENABLED !== 'false';
const HUNHEPAN_APIS = (process.env.HUNHEPAN_APIS || 'https://hunhepan.com/open/search/disk,https://kuake8.com/v1/search/disk,https://qkpanso.com/v1/search/disk')
  .split(',')
  .map((v) => v.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const HUNHEPAN_MAX_PAGES = Math.max(1, Math.min(Number(process.env.HUNHEPAN_MAX_PAGES || 4), 4));
const HUNHEPAN_PAGE_SIZE = Math.max(10, Math.min(Number(process.env.HUNHEPAN_PAGE_SIZE || 50), 50));
const HUNHEPAN_CONCURRENCY = Math.max(2, Math.min(Number(process.env.HUNHEPAN_CONCURRENCY || 6), 24));
const HUNHEPAN_TIMEOUT_MS = Math.max(4000, Math.min(Number(process.env.HUNHEPAN_TIMEOUT_MS || 12000), 25000));

const WANOU_ENABLED = process.env.WANOU_ENABLED !== 'false';
const WANOU_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.WANOU_TIMEOUT_MS || 10000), 20000));

const QUARK4K_ENABLED = process.env.QUARK4K_ENABLED !== 'false';
const QUARK4K_MAX_PAGES = Math.max(1, Math.min(Number(process.env.QUARK4K_MAX_PAGES || 2), 3));
const QUARK4K_PAGE_SIZE = Math.max(10, Math.min(Number(process.env.QUARK4K_PAGE_SIZE || 50), 50));
const QUARK4K_CONCURRENCY = Math.max(1, Math.min(Number(process.env.QUARK4K_CONCURRENCY || 2), 4));
const QUARK4K_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.QUARK4K_TIMEOUT_MS || 12000), 25000));

const PANTA_ENABLED = process.env.PANTA_ENABLED !== 'false';
const PANTA_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.PANTA_TIMEOUT_MS || 12000), 25000));
const PANTA_MAX_ITEMS = Math.max(10, Math.min(Number(process.env.PANTA_MAX_ITEMS || 30), 100));
const PANTA_DETAIL_CONCURRENCY = Math.max(1, Math.min(Number(process.env.PANTA_DETAIL_CONCURRENCY || 6), 12));

const MUOU_ENABLED = process.env.MUOU_ENABLED !== 'false';
const MUOU_BASE_URL = (process.env.MUOU_BASE_URL || 'https://666.666291.xyz').replace(/\/+$/, '');
const MUOU_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.MUOU_TIMEOUT_MS || 12000), 25000));
const MUOU_MAX_ITEMS = Math.max(5, Math.min(Number(process.env.MUOU_MAX_ITEMS || 24), 60));
const MUOU_DETAIL_CONCURRENCY = Math.max(1, Math.min(Number(process.env.MUOU_DETAIL_CONCURRENCY || 6), 12));

const PS138039_ENABLED = process.env.PS138039_ENABLED !== 'false';
const PS138039_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.PS138039_TIMEOUT_MS || 12000), 25000));
const PS138039_API_URL = process.env.PS138039_API_URL || 'https://psapi.138039.xyz/pansou-api/search';
const PS138039_API_KEY = process.env.PS138039_API_KEY || 'pansou_mEfjTEVHdD45tCwLs9tE1X0vJAfigZ-pc2lbeS115yI';
const PS138039_ORIGIN = process.env.PS138039_ORIGIN || 'https://ps.138039.xyz';
const PS138039_WASM_JS_URL = process.env.PS138039_WASM_JS_URL || 'https://ps.138039.xyz/wasm/pansou_crypto.js';
const PS138039_WASM_BIN_URL = process.env.PS138039_WASM_BIN_URL || 'https://ps.138039.xyz/wasm/pansou_crypto.wasm';
const PS138039_FINGERPRINT_UA = process.env.PS138039_FINGERPRINT_UA || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';
const PS138039_FINGERPRINT_LANG = process.env.PS138039_FINGERPRINT_LANG || 'zh-CN';
const PS138039_FINGERPRINT_SCREEN = process.env.PS138039_FINGERPRINT_SCREEN || '1440x900';
const PS138039_FINGERPRINT_TZ_OFFSET = Number(process.env.PS138039_FINGERPRINT_TZ_OFFSET || -480);

const PANSEARCH_ENABLED = process.env.PANSEARCH_ENABLED !== 'false';
const PANSEARCH_MAX_PAGES = Math.max(1, Math.min(Number(process.env.PANSEARCH_MAX_PAGES || 20), 20));
const PANSEARCH_PAGE_SIZE = 10;
const PANSEARCH_CONCURRENCY = Math.max(1, Math.min(Number(process.env.PANSEARCH_CONCURRENCY || 8), 16));
const PANSEARCH_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.PANSEARCH_TIMEOUT_MS || 12000), 25000));
const PANSEARCH_BUILDID_TTL_MS = Math.max(0, Math.min(Number(process.env.PANSEARCH_BUILDID_TTL_MIN || 30), 180)) * 60 * 1000;
const PANSEARCH_BUILDID_REFRESH_MS = Math.max(0, Math.min(Number(process.env.PANSEARCH_BUILDID_REFRESH_MIN || 10), 180)) * 60 * 1000;
const PANSEARCH_RETRIES = Math.max(0, Math.min(Number(process.env.PANSEARCH_RETRIES || 2), 5));
const PANSEARCH_RETRY_BASE_MS = Math.max(50, Math.min(Number(process.env.PANSEARCH_RETRY_BASE_MS || 200), 2000));
const PANSEARCH_WEBSITE_URL = process.env.PANSEARCH_WEBSITE_URL || 'https://www.pansearch.me/search';
const PANSEARCH_DATA_URL_TEMPLATE = process.env.PANSEARCH_DATA_URL_TEMPLATE || 'https://www.pansearch.me/_next/data/%s/search.json';

const THEPIRATEBAY_ENABLED = process.env.THEPIRATEBAY_ENABLED !== 'false';
const THEPIRATEBAY_API_URL = process.env.THEPIRATEBAY_API_URL || 'https://apibay.org/q.php';
const THEPIRATEBAY_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.THEPIRATEBAY_TIMEOUT_MS || 10000), 25000));
const THEPIRATEBAY_MAX_ITEMS = Math.max(10, Math.min(Number(process.env.THEPIRATEBAY_MAX_ITEMS || 80), 300));

const NYAA_ENABLED = process.env.NYAA_ENABLED !== 'false';
const NYAA_BASE_URL = (process.env.NYAA_BASE_URL || 'https://nyaa.si').replace(/\/+$/, '');
const NYAA_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.NYAA_TIMEOUT_MS || 12000), 25000));
const NYAA_MAX_ITEMS = Math.max(10, Math.min(Number(process.env.NYAA_MAX_ITEMS || 80), 300));

const CLDI_ENABLED = process.env.CLDI_ENABLED !== 'false';
const CLDI_BASE_URL = (process.env.CLDI_BASE_URL || 'https://wvmzbxki.1122132.xyz').replace(/\/+$/, '');
const CLDI_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.CLDI_TIMEOUT_MS || 12000), 25000));
const CLDI_MAX_PAGES = Math.max(1, Math.min(Number(process.env.CLDI_MAX_PAGES || 3), 5));
const CLDI_MAX_ITEMS = Math.max(10, Math.min(Number(process.env.CLDI_MAX_ITEMS || 120), 400));

const PAN666_ENABLED = process.env.PAN666_ENABLED !== 'false';
const PAN666_API_URL = process.env.PAN666_API_URL || 'https://pan666.net/api/discussions';
const PAN666_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.PAN666_TIMEOUT_MS || 12000), 25000));
const PAN666_PAGE_SIZE = Math.max(10, Math.min(Number(process.env.PAN666_PAGE_SIZE || 50), 100));
const PAN666_MAX_PAGES = Math.max(1, Math.min(Number(process.env.PAN666_MAX_PAGES || 2), 4));
const PAN666_MAX_ITEMS = Math.max(10, Math.min(Number(process.env.PAN666_MAX_ITEMS || 120), 300));

const XDPAN_ENABLED = process.env.XDPAN_ENABLED !== 'false';
const XDPAN_BASE_URL = (process.env.XDPAN_BASE_URL || 'https://xiongdipan.com').replace(/\/+$/, '');
const XDPAN_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.XDPAN_TIMEOUT_MS || 12000), 25000));
const XDPAN_MAX_ITEMS = Math.max(5, Math.min(Number(process.env.XDPAN_MAX_ITEMS || 30), 100));
const XDPAN_DETAIL_CONCURRENCY = Math.max(1, Math.min(Number(process.env.XDPAN_DETAIL_CONCURRENCY || 6), 16));

const XINJUC_ENABLED = process.env.XINJUC_ENABLED !== 'false';
const XINJUC_BASE_URL = (process.env.XINJUC_BASE_URL || 'https://www.xinjuc.com').replace(/\/+$/, '');
const XINJUC_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.XINJUC_TIMEOUT_MS || 12000), 25000));
const XINJUC_MAX_ITEMS = Math.max(5, Math.min(Number(process.env.XINJUC_MAX_ITEMS || 30), 100));
const XINJUC_DETAIL_CONCURRENCY = Math.max(1, Math.min(Number(process.env.XINJUC_DETAIL_CONCURRENCY || 6), 16));

const HDMOLI_ENABLED = process.env.HDMOLI_ENABLED !== 'false';
const HDMOLI_BASE_URL = (process.env.HDMOLI_BASE_URL || 'https://www.hdmoli.pro').replace(/\/+$/, '');
const HDMOLI_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.HDMOLI_TIMEOUT_MS || 12000), 25000));
const HDMOLI_MAX_ITEMS = Math.max(5, Math.min(Number(process.env.HDMOLI_MAX_ITEMS || 30), 100));
const HDMOLI_DETAIL_CONCURRENCY = Math.max(1, Math.min(Number(process.env.HDMOLI_DETAIL_CONCURRENCY || 6), 16));

const SUSU_ENABLED = process.env.SUSU_ENABLED !== 'false';
const SUSU_BASE_URL = (process.env.SUSU_BASE_URL || 'https://susuifa.com').replace(/\/+$/, '');
const SUSU_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.SUSU_TIMEOUT_MS || 12000), 25000));
const SUSU_DETAIL_CONCURRENCY = Math.max(1, Math.min(Number(process.env.SUSU_DETAIL_CONCURRENCY || 6), 16));
const SUSU_MAX_POSTS = Math.max(5, Math.min(Number(process.env.SUSU_MAX_POSTS || 20), 50));

const JIKEPAN_ENABLED = process.env.JIKEPAN_ENABLED !== 'false';
const JIKEPAN_API_URL = process.env.JIKEPAN_API_URL || 'https://api.jikepan.xyz/search';
const JIKEPAN_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.JIKEPAN_TIMEOUT_MS || 12000), 25000));
const JIKEPAN_IS_ALL = process.env.JIKEPAN_IS_ALL === 'true';

const QUPANSOU_ENABLED = process.env.QUPANSOU_ENABLED !== 'false';
const QUPANSOU_API_URL = process.env.QUPANSOU_API_URL || 'https://v.funletu.com/search';
const QUPANSOU_TIMEOUT_MS = Math.max(3000, Math.min(Number(process.env.QUPANSOU_TIMEOUT_MS || 12000), 25000));
const QUPANSOU_PAGE_SIZE = Math.max(20, Math.min(Number(process.env.QUPANSOU_PAGE_SIZE || 200), 1000));

const GYING_ENABLED = process.env.GYING_ENABLED !== 'false';
const GYING_ACCOUNTS_RAW = process.env.GYING_ACCOUNTS || '';
const GYING_ACCOUNTS_FILE = process.env.GYING_ACCOUNTS_FILE || path.join(ROOT, 'data', 'gying_accounts.json');
const GYING_TIMEOUT_MS = Math.max(4000, Math.min(Number(process.env.GYING_TIMEOUT_MS || 15000), 30000));
const GYING_LOGIN_CONCURRENCY = Math.max(1, Math.min(Number(process.env.GYING_LOGIN_CONCURRENCY || 2), 6));
const GYING_USER_CONCURRENCY = Math.max(1, Math.min(Number(process.env.GYING_USER_CONCURRENCY || 2), 6));
const GYING_DETAIL_CONCURRENCY = Math.max(2, Math.min(Number(process.env.GYING_DETAIL_CONCURRENCY || 12), 40));
const GYING_MAX_DETAILS = Math.max(5, Math.min(Number(process.env.GYING_MAX_DETAILS || 80), 160));
const GYING_SESSION_TTL_MS = Math.max(10, Math.min(Number(process.env.GYING_SESSION_TTL_MIN || 120), 1440)) * 60 * 1000;
const EMBEDDED_PROVIDER_TIMEOUT_MS = Math.max(1500, Math.min(Number(process.env.EMBEDDED_PROVIDER_TIMEOUT_MS || 6000), 30000));
const SEARCH_RESULT_CACHE_TTL_MS = Math.max(5000, Math.min(Number(process.env.SEARCH_RESULT_CACHE_TTL_MS || 120000), 1800000));
const SEARCH_RESULT_CACHE_MAX = Math.max(50, Math.min(Number(process.env.SEARCH_RESULT_CACHE_MAX || 300), 2000));

const RATE_LIMIT_SEARCH_RPM = Math.max(1, Math.min(Number(process.env.RATE_LIMIT_SEARCH_RPM || 15), 120));
const RATE_LIMIT_VISIT_RPM = Math.max(1, Math.min(Number(process.env.RATE_LIMIT_VISIT_RPM || 30), 200));
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const CLOUD_TO_HAISOU_PAN = {
  aliyun: 'ali',
  baidu: 'baidu',
  quark: 'quark',
  xunlei: 'xunlei',
  tianyi: 'tianyi',
};

const PLATFORM_TO_CLOUD = {
  ali: 'aliyun',
  baidu: 'baidu',
  quark: 'quark',
  xunlei: 'xunlei',
  tianyi: 'tianyi',
};

const HUNHEPAN_DISK_TYPE_TO_CLOUD = {
  BDY: 'baidu',
  ALY: 'aliyun',
  QUARK: 'quark',
  XUNLEI: 'xunlei',
  TIANYI: 'tianyi',
  UC: 'uc',
  '115': '115',
  '123PAN': '123',
  PIKPAK: 'pikpak',
  CAIYUN: 'mobile',
};

const CLOUD_TO_HUNHEPAN_DISK_TYPE = {
  baidu: 'BDY',
  aliyun: 'ALY',
  quark: 'QUARK',
  xunlei: 'XUNLEI',
  tianyi: 'TIANYI',
  uc: 'UC',
  '115': '115',
  '123': '123PAN',
  pikpak: 'PIKPAK',
  mobile: 'CAIYUN',
};

const WANOU_SOURCE_TO_CLOUD = {
  BD: 'baidu',
  KG: 'quark',
  UC: 'uc',
  ALY: 'aliyun',
  XL: 'xunlei',
  TY: 'tianyi',
  '115': '115',
  MB: 'mobile',
  '123': '123',
  PIKPAK: 'pikpak',
};

const PANSEARCH_PAN_TO_CLOUD = {
  aliyundrive: 'aliyun',
  aliyun: 'aliyun',
  baidu: 'baidu',
  quark: 'quark',
  xunlei: 'xunlei',
  tianyi: 'tianyi',
  uc: 'uc',
  '115': '115',
  '123': '123',
  pikpak: 'pikpak',
};

const SUPPORTED_CLOUD_TYPES = new Set([
  'aliyun',
  'baidu',
  'quark',
  'tianyi',
  'uc',
  'xunlei',
  '123',
  '115',
  'mobile',
  'pikpak',
  'magnet',
  'ed2k',
]);

const CLOUD_TYPE_ALIASES = {
  ali: 'aliyun',
  alipan: 'aliyun',
  aliyundrive: 'aliyun',
  baiduyun: 'baidu',
  quarkpan: 'quark',
  xunleiyp: 'xunlei',
  tianyiyun: 'tianyi',
  '123pan': '123',
  pan123: '123',
  '115pan': '115',
  caiyun: 'mobile',
  '139': 'mobile',
  all: 'all',
  '*': 'all',
  '全部': 'all',
  '全部网盘': 'all',
};

const SHARE_URL_PATTERNS = [
  { type: 'aliyun', re: /https?:\/\/(?:www\.)?(?:alipan|aliyundrive)\.com\/s\/[^\s"'<>]+/i },
  { type: 'baidu', re: /https?:\/\/pan\.baidu\.com\/s\/[^\s"'<>]+/i },
  { type: 'quark', re: /https?:\/\/pan\.quark\.cn\/s\/[^\s"'<>]+/i },
  { type: 'tianyi', re: /https?:\/\/cloud\.189\.cn\/t\/[^\s"'<>]+/i },
  { type: 'uc', re: /https?:\/\/(?:drive\.)?uc\.cn\/s\/[^\s"'<>]+/i },
  { type: 'mobile', re: /https?:\/\/caiyun\.139\.com\/[^\s"'<>]+/i },
  { type: '115', re: /https?:\/\/(?:115(?:cdn)?\.com)\/s\/[^\s"'<>]+/i },
  { type: 'xunlei', re: /https?:\/\/pan\.xunlei\.com\/s\/[^\s"'<>]+/i },
  { type: '123', re: /https?:\/\/(?:www\.)?123(?:684)?pan\.com\/s\/[^\s"'<>]+/i },
  { type: 'pikpak', re: /https?:\/\/(?:www\.)?mypikpak\.com\/s\/[^\s"'<>]+/i },
  { type: 'magnet', re: /magnet:\?[^\s"'<>]+/i },
  { type: 'ed2k', re: /ed2k:\/\/[^\s"'<>]+/i },
];

let localIndex = null;
let localIndexLoadedAt = 0;
let localIndexUpdatedAt = '';
let latestPosterIndex = null;
let latestDoubanRankingIndex = null;
let pansearchBuildId = '';
let pansearchBuildIdLoadedAt = 0;
let pansearchBuildIdRefreshPromise = null;
let gyingAccountsCache = null;
let gyingAccountsLoadedAt = 0;
const gyingSessions = new Map();
const searchResultCache = new Map();
let ps138039CryptoPromise = null;
let ps138039CryptoModuleURL = '';
let visitStatsCache = null;

function safeJoin(base, targetPath) {
  const normalized = path.normalize(targetPath).replace(/^(\.\.[/\\])+/, '');
  return path.join(base, normalized);
}

function writeJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function writeNoContent(res, status = 204) {
  res.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end();
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtmlComments(str) {
  return String(str || '').replace(/<!--[\s\S]*?-->/g, ' ');
}

function makeSearchCacheKey(keyword, cloudTypes, stage = 'full') {
  const kw = String(keyword || '').trim().toLowerCase();
  const types = Array.isArray(cloudTypes)
    ? cloudTypes.map((v) => String(v || '').trim().toLowerCase()).filter(Boolean).sort()
    : [];
  return `${String(stage || 'full').trim().toLowerCase()}::${kw}::${types.join(',') || 'all'}`;
}

function cloneJsonSafe(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeVisitStats(value) {
  return {
    total: Math.max(0, Number(value && value.total) || 0),
    updated_at: value && value.updated_at ? String(value.updated_at) : '',
  };
}

function loadVisitStats() {
  if (visitStatsCache) return { ...visitStatsCache };
  try {
    if (!fs.existsSync(VISIT_STATS_PATH)) {
      visitStatsCache = normalizeVisitStats({});
      return { ...visitStatsCache };
    }
    const parsed = JSON.parse(fs.readFileSync(VISIT_STATS_PATH, 'utf8'));
    visitStatsCache = normalizeVisitStats(parsed);
  } catch {
    visitStatsCache = normalizeVisitStats({});
  }
  return { ...visitStatsCache };
}

function saveVisitStats(next) {
  const normalized = normalizeVisitStats(next);
  fs.mkdirSync(path.dirname(VISIT_STATS_PATH), { recursive: true });
  fs.writeFileSync(VISIT_STATS_PATH, JSON.stringify(normalized, null, 2), 'utf8');
  visitStatsCache = normalized;
  return { ...visitStatsCache };
}

function recordVisit() {
  const current = loadVisitStats();
  return saveVisitStats({
    total: current.total + 1,
    updated_at: new Date().toISOString(),
  });
}

function makeVisitPayload(stats) {
  return {
    code: 0,
    message: 'ok',
    total: stats.total,
    data: stats,
  };
}

function getCachedSearchResult(cacheKey) {
  const row = searchResultCache.get(cacheKey);
  if (!row) return null;
  if (Date.now() > row.expiresAt) {
    searchResultCache.delete(cacheKey);
    return null;
  }
  return cloneJsonSafe(row.value);
}

/* ---------- IP Rate Limiter ---------- */
const rateLimitBuckets = new Map();

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  const realIp = req.headers['x-real-ip'];
  if (realIp) return String(realIp).trim();
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip, bucketName, maxPerWindow) {
  const key = `${bucketName}:${ip}`;
  const now = Date.now();
  let bucket = rateLimitBuckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [], cleanedAt: now };
    rateLimitBuckets.set(key, bucket);
  }
  // Remove timestamps outside the window
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (bucket.timestamps.length >= maxPerWindow) {
    return false; // rate limited
  }
  bucket.timestamps.push(now);
  return true; // allowed
}

// Periodically clean up stale rate limit entries
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateLimitBuckets) {
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (bucket.timestamps.length === 0) {
      rateLimitBuckets.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

function setCachedSearchResult(cacheKey, value) {
  if (!cacheKey || !value) return;
  if (searchResultCache.size >= SEARCH_RESULT_CACHE_MAX) {
    const firstKey = searchResultCache.keys().next().value;
    if (firstKey) searchResultCache.delete(firstKey);
  }
  searchResultCache.set(cacheKey, {
    value: cloneJsonSafe(value),
    expiresAt: Date.now() + SEARCH_RESULT_CACHE_TTL_MS,
  });
}

async function runProviderWithTimeout(name, runner, timeoutMs) {
  const task = Promise.resolve()
    .then(() => runner())
    .then(
      (data) => ({ type: 'result', data }),
      (error) => ({ type: 'error', error }),
    );

  const winner = await Promise.race([
    task,
    new Promise((resolve) => {
      setTimeout(() => resolve({ type: 'timeout' }), timeoutMs);
    }),
  ]);

  if (winner.type === 'result') return winner.data;
  if (winner.type === 'error') throw winner.error;
  return {
    name,
    items: [],
    errors: [`timeout>${timeoutMs}ms`],
  };
}

function stripHtml(text) {
  return decodeHtml(String(text || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function normalizeUrl(raw) {
  if (!raw) return '';
  let u = decodeHtml(String(raw)).trim();
  u = u.replace(/[),.;#]+$/g, '');
  return u;
}

function extractUrlCandidates(raw) {
  const text = decodeHtml(String(raw || ''))
    // 有些上游会把多个网盘链接拼成 "url1#url2"，先拆开再提取
    .replace(/#(?=(?:https?:\/\/|magnet:\?|ed2k:\/\/))/ig, ' ');
  const urls = text.match(/(?:https?:\/\/[^\s"'<>]+|magnet:\?[^\s"'<>]+|ed2k:\/\/[^\s"'<>]+)/g) || [];
  return urls.map(normalizeUrl).filter(Boolean);
}

function detectDriveType(url) {
  const target = String(url || '');
  for (const p of SHARE_URL_PATTERNS) {
    if (p.re.test(target)) return p.type;
  }
  return '';
}

function extractPassword(text) {
  const content = String(text || '');
  const queryMatch = content.match(/[?&](?:pwd|password|pass)=([a-zA-Z0-9]{3,8})(?=$|[&#\s"'<>])/i);
  if (queryMatch && queryMatch[1]) return queryMatch[1];

  const patterns = [
    /(?:提取码|提取碼|密码|密碼)\s*[：:=]?\s*([a-zA-Z0-9]{3,8})/i,
    /\b(?:password|pass|pwd)\b\s*[：:=]\s*([a-zA-Z0-9]{3,8})/i,
  ];
  for (const p of patterns) {
    const m = content.match(p);
    if (m && m[1]) return m[1];
  }
  return '';
}

function keywordMatch(text, keyword) {
  const t = String(text || '').toLowerCase();
  const kw = String(keyword || '').toLowerCase().trim();
  if (!kw) return true;

  const words = kw.split(/\s+/).filter(Boolean);
  if (words.length && words.every((w) => t.includes(w))) return true;

  // 兼容 <em>绝命</em><em>毒师</em> 这类被HTML清洗后产生空格的标题
  const compactKw = kw.replace(/\s+/g, '');
  if (!compactKw) return true;
  const compactText = t.replace(/\s+/g, '');
  return compactText.includes(compactKw);
}

function extractPrimaryTitle(note) {
  const raw = stripHtml(String(note || '')).replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const normalized = raw
    .replace(/^[#\s]*(?:电影|电视剧|综艺|动漫|资源|名称|标题)[:：]\s*/i, '')
    .trim();
  const cut = normalized.split(/\s*(?:描述[:：]|简介[:：]|剧情[:：]|\||链接[:：]|https?:\/\/)/i)[0].trim();
  return cut || normalized;
}

function resolveAbsoluteUrl(baseUrl, target) {
  const value = String(target || '').trim();
  if (!value) return '';
  if (/^(?:https?:)?\/\//i.test(value)) return value.startsWith('//') ? `https:${value}` : value;
  try {
    return new URL(value, `${String(baseUrl || '').replace(/\/+$/, '')}/`).toString();
  } catch {
    return value;
  }
}

function keywordMatchByTitle(note, keyword) {
  const title = extractPrimaryTitle(note);
  return keywordMatch(title || String(note || ''), keyword);
}

function parseCloudTypes(searchParams) {
  const raw = searchParams.get('cloud_types') || '';
  const list = raw.split(',').map((v) => v.trim()).filter(Boolean);
  if (!list.length) return [];

  const normalized = [];
  for (const item of list) {
    const token = item.toLowerCase();
    const alias = CLOUD_TYPE_ALIASES[token] || token;
    if (alias === 'all') return [];
    if (SUPPORTED_CLOUD_TYPES.has(alias)) normalized.push(alias);
  }

  return Array.from(new Set(normalized));
}

function parseSearchStage(searchParams) {
  const raw = String(searchParams?.get('stage') || '').trim().toLowerCase();
  if (raw === 'fast') return 'fast';
  if (raw === 'tg_live') return 'tg_live';
  return 'full';
}

function parsePositiveInt(value, fallback, min = 1, max = 200) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(Math.floor(n), max));
}

function dateKeyInTimeZone(value, timeZone = LATEST_RESOURCES_TIMEZONE) {
  const dt = value instanceof Date ? value : new Date(value || Date.now());
  if (Number.isNaN(dt.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return map.year && map.month && map.day ? `${map.year}-${map.month}-${map.day}` : '';
}

function normalizeDateParam(raw) {
  const value = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return dateKeyInTimeZone(new Date(), LATEST_RESOURCES_TIMEZONE);
}

function maskUsername(name) {
  const value = String(name || '').trim();
  if (!value) return 'unknown';
  if (value.length <= 2) return value;
  if (value.length <= 4) return `${value[0]}**${value[value.length - 1]}`;
  return `${value.slice(0, 2)}****${value.slice(-2)}`;
}

function parseGyingAccountsRaw(raw) {
  const src = String(raw || '').trim();
  if (!src) return [];

  if (src.startsWith('[')) {
    try {
      const parsed = JSON.parse(src);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((it) => ({
          username: String(it?.username || '').trim(),
          password: String(it?.password || '').trim(),
        }))
        .filter((it) => it.username && it.password);
    } catch (err) {
      return [];
    }
  }

  return src
    .split(',')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const idx = chunk.indexOf(':');
      if (idx <= 0) return null;
      return {
        username: chunk.slice(0, idx).trim(),
        password: chunk.slice(idx + 1).trim(),
      };
    })
    .filter((it) => it && it.username && it.password);
}

function loadGyingAccountsFromFile() {
  if (!fs.existsSync(GYING_ACCOUNTS_FILE)) return [];
  try {
    const raw = fs.readFileSync(GYING_ACCOUNTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((it) => ({
        username: String(it?.username || '').trim(),
        password: String(it?.password || '').trim(),
      }))
      .filter((it) => it.username && it.password);
  } catch (err) {
    return [];
  }
}

function loadGyingAccounts() {
  if (gyingAccountsCache && Date.now() - gyingAccountsLoadedAt < 60 * 1000) return gyingAccountsCache;

  const all = [];
  all.push(...parseGyingAccountsRaw(GYING_ACCOUNTS_RAW));

  const singleUser = String(process.env.GYING_USERNAME || '').trim();
  const singlePass = String(process.env.GYING_PASSWORD || '').trim();
  if (singleUser && singlePass) {
    all.push({ username: singleUser, password: singlePass });
  }

  all.push(...loadGyingAccountsFromFile());

  const dedup = new Map();
  all.forEach((it) => {
    const key = it.username.toLowerCase();
    if (!dedup.has(key)) dedup.set(key, it);
  });

  gyingAccountsCache = Array.from(dedup.values()).map((it) => ({
    ...it,
    masked: maskUsername(it.username),
  }));
  gyingAccountsLoadedAt = Date.now();
  return gyingAccountsCache;
}

function getSetCookieList(headers) {
  if (!headers) return [];
  if (typeof headers.getSetCookie === 'function') {
    const list = headers.getSetCookie();
    if (Array.isArray(list)) return list;
  }
  const single = headers.get('set-cookie');
  if (!single) return [];
  return single.split(/,(?=[^;]+=[^;]+)/g);
}

function mergeCookieJar(jar, setCookieList) {
  const out = { ...(jar || {}) };
  (setCookieList || []).forEach((line) => {
    const first = String(line || '').split(';')[0].trim();
    const idx = first.indexOf('=');
    if (idx <= 0) return;
    const name = first.slice(0, idx).trim();
    const value = first.slice(idx + 1).trim();
    if (!name) return;
    out[name] = value;
  });
  return out;
}

function cookieJarToHeader(jar) {
  const entries = Object.entries(jar || {}).filter(([k, v]) => k && v !== undefined && v !== null && String(v) !== '');
  if (!entries.length) return '';
  return entries.map(([k, v]) => `${k}=${v}`).join('; ');
}

async function gyingRequest(url, options = {}, jar = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GYING_TIMEOUT_MS);
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      Accept: '*/*',
      ...(options.headers || {}),
    };
    const cookie = cookieJarToHeader(jar);
    if (cookie) headers.Cookie = cookie;

    const resp = await fetch(url, {
      ...options,
      headers,
      redirect: 'follow',
      signal: controller.signal,
    });
    const body = await resp.text();
    const mergedJar = mergeCookieJar(jar, getSetCookieList(resp.headers));
    return { status: resp.status, body, jar: mergedJar };
  } finally {
    clearTimeout(timeout);
  }
}

function parseGyingSearchData(htmlText) {
  const m = String(htmlText || '').match(/_obj\.search=(\{.*?\});/s);
  if (!m || !m[1]) return null;
  try {
    return JSON.parse(m[1]);
  } catch (err) {
    return null;
  }
}

function parseGyingRelativeTime(text) {
  const now = new Date();
  const raw = String(text || '').trim();
  if (!raw) return now.toISOString();

  if (raw === '今天') {
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return t.toISOString();
  }
  if (raw === '昨天') {
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return t.toISOString();
  }
  let m = raw.match(/^(\d+)\s*天前$/);
  if (m) {
    const days = Number(m[1]);
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
    return t.toISOString();
  }
  m = raw.match(/^(\d+)\s*月前$/);
  if (m) {
    const months = Number(m[1]);
    const t = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
    return t.toISOString();
  }
  m = raw.match(/^(\d+)\s*年前$/);
  if (m) {
    const years = Number(m[1]);
    const t = new Date(now.getFullYear() - years, now.getMonth(), now.getDate());
    return t.toISOString();
  }
  return now.toISOString();
}

function normalizeGyingLink(url) {
  return normalizeUrl(String(url || '')
    .replace(/（访问码：.*?）/g, '')
    .replace(/\(访问码：.*?\)/g, '')
    .trim());
}

function gyingNeedsLogin(htmlText) {
  const t = String(htmlText || '');
  return t.includes("_BT.PC.HTML('login')") || t.includes('/user/login');
}

async function gyingLoginAccount(account) {
  let jar = {};

  const step1 = await gyingRequest('https://www.gying.net/user/login/', {
    method: 'GET',
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      Referer: 'https://www.gying.net/',
    },
  }, jar);
  jar = step1.jar;

  const postBody = new URLSearchParams({
    code: '',
    siteid: '1',
    dosubmit: '1',
    cookietime: '10506240',
    username: account.username,
    password: account.password,
  }).toString();

  const step2 = await gyingRequest('https://www.gying.net/user/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json, text/plain, */*',
      Origin: 'https://www.gying.net',
      Referer: 'https://www.gying.net/user/login/',
    },
    body: postBody,
  }, jar);
  jar = step2.jar;

  let loginResp = null;
  try {
    loginResp = JSON.parse(step2.body || '{}');
  } catch (err) {
    throw new Error(`gying 登录响应解析失败: ${String(err && err.message ? err.message : err)}`);
  }
  if (Number(loginResp?.code) !== 200) {
    throw new Error(`gying 登录失败(code=${String(loginResp?.code || '')})`);
  }

  const step3 = await gyingRequest('https://www.gying.net/mv/wkMn', {
    method: 'GET',
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      Referer: 'https://www.gying.net/',
    },
  }, jar);
  jar = step3.jar;

  return {
    username: account.username,
    masked: account.masked || maskUsername(account.username),
    jar,
    loggedAt: Date.now(),
  };
}

async function ensureGyingSession(account, forceRelogin = false) {
  const key = String(account.username || '').toLowerCase();
  const exists = gyingSessions.get(key);
  if (!forceRelogin && exists && Date.now() - exists.loggedAt < GYING_SESSION_TTL_MS && cookieJarToHeader(exists.jar)) {
    return exists;
  }
  const session = await gyingLoginAccount(account);
  gyingSessions.set(key, session);
  return session;
}

function toISODate(value, fallback = '') {
  if (value === null || value === undefined || value === '') return fallback || new Date().toISOString();
  const num = Number(value);
  if (!Number.isNaN(num) && Number.isFinite(num) && num > 0) {
    const ms = num > 1e12 ? num : num * 1000;
    return new Date(ms).toISOString();
  }
  const ts = Date.parse(String(value || '').trim());
  if (Number.isNaN(ts)) return fallback || new Date().toISOString();
  return new Date(ts).toISOString();
}

function getHunhepanDiskTypes(cloudTypes) {
  if (!cloudTypes || !cloudTypes.length) {
    return ['QUARK', 'BDY', 'ALY', 'UC', '115', '123PAN', 'XUNLEI', 'TIANYI'];
  }
  return Array.from(new Set(cloudTypes.map((t) => CLOUD_TO_HUNHEPAN_DISK_TYPE[t]).filter(Boolean)));
}

function ensureLocalIndexLoaded() {
  if (localIndex && Date.now() - localIndexLoadedAt < 2000) return;
  try {
    if (fs.existsSync(LOCAL_INDEX_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_INDEX_PATH, 'utf8'));
      localIndex = Array.isArray(parsed.items) ? parsed.items : [];
      localIndexUpdatedAt = parsed && parsed.updated_at ? String(parsed.updated_at) : '';
    } else {
      localIndex = [];
      localIndexUpdatedAt = '';
    }
  } catch (_) {
    localIndex = [];
    localIndexUpdatedAt = '';
  }
  localIndexLoadedAt = Date.now();
}

function persistLocalIndex() {
  try {
    const dir = path.dirname(LOCAL_INDEX_PATH);
    fs.mkdirSync(dir, { recursive: true });
    const payload = { updated_at: new Date().toISOString(), items: localIndex.slice(0, LOCAL_INDEX_LIMIT) };
    fs.writeFileSync(LOCAL_INDEX_PATH, JSON.stringify(payload, null, 2), 'utf8');
    localIndexUpdatedAt = payload.updated_at;
  } catch (err) {
    console.warn('[server] 本地索引写入失败:', String(err && err.message ? err.message : err));
  }
}

function upsertLocalIndex(items) {
  if (!Array.isArray(items) || !items.length) return;
  ensureLocalIndexLoaded();

  const map = new Map();
  localIndex.forEach((it) => {
    if (it && it.url) map.set(`${it.drive_type}|${it.url}`, it);
  });

  const now = new Date().toISOString();
  items.forEach((it) => {
    if (!it || !it.url || !it.drive_type) return;
    const key = `${it.drive_type}|${it.url}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, {
        drive_type: it.drive_type,
        url: it.url,
        password: it.password || '',
        note: it.note || '未命名资源',
        source: it.source || 'unknown',
        datetime: it.datetime || now,
        first_seen_at: now,
        last_seen_at: now,
      });
    } else {
      prev.note = it.note || prev.note;
      prev.password = it.password || prev.password;
      prev.source = it.source || prev.source;
      prev.datetime = it.datetime || prev.datetime;
      prev.last_seen_at = now;
      map.set(key, prev);
    }
  });

  localIndex = Array.from(map.values())
    .sort((a, b) => Date.parse(b.last_seen_at || '') - Date.parse(a.last_seen_at || ''))
    .slice(0, LOCAL_INDEX_LIMIT);
  persistLocalIndex();
}

function searchLocalIndex(keyword, cloudTypes) {
  ensureLocalIndexLoaded();
  const filters = cloudTypes && cloudTypes.length ? new Set(cloudTypes) : null;
  return localIndex
    .filter((it) => {
      if (!it || !it.url || !it.note) return false;
      if (filters && !filters.has(it.drive_type)) return false;
      return keywordMatchByTitle(it.note, keyword);
    })
    .slice(0, 300)
    .map((it) => ({
      drive_type: it.drive_type,
      url: it.url,
      password: it.password || '',
      note: it.note || '未命名资源',
      source: it.source || 'local:index',
      datetime: it.datetime || it.last_seen_at || new Date().toISOString(),
    }));
}

function getLatestResourceSeenAt(item) {
  if (!item) return '';
  return item.first_seen_at || item.datetime || item.last_seen_at || '';
}

function sanitizeLatestPassword(password) {
  const value = String(password || '').trim();
  if (!value) return '';
  // Some Telegram captions contain English prose such as "password protected";
  // older extraction logic could accidentally persist "word" as the code.
  if (/^word$/i.test(value)) return '';
  return value;
}

function chineseSeasonToNumber(value) {
  const raw = String(value || '').trim();
  if (/^\d+$/.test(raw)) return String(Number(raw));
  const digits = {
    零: 0,
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  };
  if (raw === '十') return '10';
  const tenMatch = raw.match(/^([一二两三四五六七八九])?十([一二两三四五六七八九])?$/);
  if (tenMatch) {
    const tens = tenMatch[1] ? digits[tenMatch[1]] : 1;
    const ones = tenMatch[2] ? digits[tenMatch[2]] : 0;
    return String(tens * 10 + ones);
  }
  if (raw.length === 1 && digits[raw]) return String(digits[raw]);
  return '';
}

function cleanLatestText(value) {
  return String(value || '')
    .replace(/&(?:lrm|rlm);?/gi, ' ')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, ' ')
    .replace(/\b(?:lrm|rlm)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLatestSeasonSuffix(text) {
  const value = cleanLatestText(text);
  const special = value.match(/(?:探索季|探案季|特别季|番外季|先导季)/);
  if (special) return special[0];
  const cnSeason = value.match(/第\s*([一二两三四五六七八九十\d]{1,4})\s*季/);
  if (cnSeason) return chineseSeasonToNumber(cnSeason[1]);
  const sSeason = value.match(/\bS0?(\d{1,2})(?:E\d{1,3})?\b/i);
  if (sSeason) return String(Number(sSeason[1]));
  const trailingSeason = value.match(/(?![更第])[\u4e00-\u9fa5]\s*(\d{1,2})(?!\.\d)(?=\s*(?:$|[【\[\(（]|全|更|已|上映|首映|首播|年份|。|,|，))/);
  if (trailingSeason) return String(Number(trailingSeason[1]));
  return '';
}

function normalizeLatestKnownTitle(title, seasonSuffix) {
  const value = cleanLatestText(title);
  if (/(?:^|\s)(?:明星)?大侦探/.test(value)) {
    const season = value.match(/(?:明星)?大侦探\s*(\d{1,2})/);
    return `大侦探${season ? String(Number(season[1])) : (seasonSuffix || '')}`;
  }
  return value;
}

function extractLatestReleaseYear(note) {
  const text = String(note || '').replace(/\s+/g, ' ').trim();
  if (!text) return 0;

  const strongPatterns = [
    /(?:年份|年代|上映|首映|首播|开播|出品|发行)\s*[:：]?\s*((?:19|20)\d{2})/,
    /[（(【\[]\s*((?:19|20)\d{2})(?:\s*[-–—~至]\s*(?:19|20)?\d{2})?\s*[）)】\]]/,
    /(?:^|[^\d])((?:19|20)\d{2})\s*年(?!\s*\d{1,2}\s*月)(?=\s*(?:电影|影片|剧集|电视剧|国产剧|国剧|欧美剧|韩剧|日剧|美剧|动漫|动画|番剧|综艺|纪录片|新片|院线|上映|出品|$))/,
    /(?:^|[\s:：|｜《【\[])(?:电影|影片|剧集|电视剧|动漫|动画|纪录片|综艺|名称|片名|资源标题|资源名称)[\s\S]{0,80}?(?<!\d)((?:19|20)\d{2})(?!\d)(?!\s*[-/]\s*\d{1,2})/,
  ];

  for (const pattern of strongPatterns) {
    const match = text.match(pattern);
    if (match) return Number(match[1]);
  }

  const titleChunk = text
    .replace(/\d{4}\s*[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}\s*日?/g, ' ')
    .replace(/\d{8}/g, ' ')
    .split(/\s*[.。]?\s*(?:描述|简介|导演|主演|更新|豆瓣|TMDB\s*ID|评分|类型|地区|语言|链接)\s*[:：]/i)[0]
    .slice(0, 120);
  const fallback = titleChunk.match(/(?:^|[^\d])((?:19|20)\d{2})(?!\d)/);
  return fallback ? Number(fallback[1]) : 0;
}

function extractLatestWorkTitle(note) {
  let title = cleanLatestText(note);
  if (!title) return '未命名资源';

  title = title
    .replace(/^[\s#>*\-–—·•]+/, '')
    .replace(/^[^\p{L}\p{N}\u4e00-\u9fa5]+/u, '')
    .replace(/^(?:名称|片名|剧名|动画|动漫|电影|电视剧|资源标题|资源名称|资源描述)\s*[:：|｜]\s*/i, '')
    .replace(/^(?:name|title)\s*[:：]\s*/i, '')
    .trim();

  title = title
    .replace(/^(?:【|\[)?\s*(?:电视剧|电影|动漫|动画|纪录片|国剧|国产剧|欧美剧|美剧|韩剧|日剧|剧集)\s*(?:】|\])?\s*[:：|｜]?\s*/i, '')
    .replace(/^(?:名称|片名|剧名|资源标题|资源名称)\s+/i, '')
    .replace(/^[A-Z]\s+(?=[\u4e00-\u9fa5])/i, '')
    .trim();
  title = cleanLatestText(title);
  const seasonSuffix = extractLatestSeasonSuffix(title);

  const bracketMatches = /^[\[【]/.test(title.trim())
    ? Array.from(title.matchAll(/[\[【]\s*([^\]】]{1,60})\s*[\]】]/g))
    : [];
  const bracketTitle = bracketMatches
    .map((match) => String(match[1] || '').replace(/\s+/g, '').trim())
    .find((candidate) => {
      if (!candidate) return false;
      if (!/[\u4e00-\u9fa5]/.test(candidate)) return false;
      return !/^(?:欧美剧|国产剧|国剧|电视剧|电影|动漫|动画|韩剧|日剧|美剧|英剧|更\d*集|更新\d*集|更至\d*集|全?\d+.*|英语中字|中字|内封|4k|hdr|web|bd|blu|remux|\d+(?:\.\d+)?g)$/i.test(candidate);
    });
  if (bracketTitle) {
    title = bracketTitle;
  }

  title = title
    .split(/\s*[.。]?\s*(?:描述|简介|导演|主演|上映|更新|豆瓣|TMDB\s*ID|评分|类型|地区|语言)\s*[:：]/i)[0]
    .trim();

  const titleMatch = title.match(/《([^》]{1,60})》/);
  if (titleMatch) {
    title = titleMatch[1];
  } else {
    title = title
      .split(/\s(?:WEB|BluRay|BD|HD|UHD|HDR|REMUX|DV|DDP|Atmos|TMDB|评分|类型|主演|导演|内封|中字|国语|英语|日语)\b/i)[0]
      .split(/\s+(?=(?:4k|8k|1080p|2160p|720p|blu|remux|sdr|hdr|dv|内封|内嵌|外挂|中字|中文字幕|简中|高码率))/i)[0]
      .split(/[|｜]/)[0]
      .split(/\s*\/\s*/)[0]
      .split(/\s[-–—]\s/)[0]
      .split(/[【\[]/)[0]
      .split(/(?:更至|更新至|更新|更\d+集?|全\d+集|完结|全集)/)[0]
      .trim();
  }

  const leadingChineseAlias = title.match(/^([\u4e00-\u9fa5]{2,12})\s+[\u4e00-\u9fa5]{2,16}之\1/);
  if (leadingChineseAlias) title = leadingChineseAlias[1];

  const latinChineseAlias = title.match(/^[A-Za-z][A-Za-z0-9 .'\-]{1,48}\s+([\u4e00-\u9fa5][\u4e00-\u9fa5\s]{1,30})/);
  if (latinChineseAlias) title = latinChineseAlias[1];

  title = title
    .replace(/&(?:lrm|rlm);?/gi, ' ')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, ' ')
    .replace(/^[^\p{L}\p{N}\u4e00-\u9fa5]+/u, '')
    .replace(/^(?:电视剧|电影|动漫|动画|纪录片|国剧|国产剧|欧美剧|美剧|韩剧|日剧|剧集)\s+/i, '')
    .replace(/名称\s+/i, '')
    .replace(/(?:探索季|探案季|特别季|番外季|先导季)$/g, '')
    .replace(/[（(][^）)]*(?:季合集|合集)[^）)]*[）)]/gi, '')
    .replace(/[（(]\s*(?:19|20)\d{2}\s*[）)]/g, '')
    .replace(/\b(?:19|20)\d{2}\b/g, '')
    .replace(/\bS\d{1,2}E\d{1,3}\b/gi, '')
    .replace(/\bS\d{1,2}\b/gi, '')
    .replace(/第[一二三四五六七八九十0-9]+季/g, '')
    .replace(/第\s*\d+\s*[-~至]\s*\d+\s*集/g, '')
    .replace(/\d+\s*[-~至]\s*\d+\s*季/g, '')
    .replace(/\d+\s*季/g, '')
    .replace(/\d+\s*[-~至]\s*\d+\s*集/g, '')
    .replace(/第?\d+\s*集/g, '')
    .replace(/\b\d+\s*[-~至]\s*\d+\b$/g, '')
    .replace(/(?<=[\u4e00-\u9fa5])\s*\d{1,2}$/g, '')
    .replace(/^([\u4e00-\u9fa5]{2,20})\s+[A-Za-z][A-Za-z0-9 .'\-]{1,48}$/g, '$1')
    .replace(/([\u4e00-\u9fa5])\s+[a-z]{2,6}$/g, '$1')
    .replace(/([\u4e00-\u9fa5])\s+[A-Za-z][A-Za-z0-9 .'\-]{1,48}$/g, '$1')
    .replace(/\b(?:4k|8k)(?:hdr)?(?:\d+fps)?\b/gi, '')
    .replace(/\b(?:1080p|2160p|720p|web[-\s]?dl|hdr\d*|ddp|atmos|remux)\b/gi, '')
    .replace(/[^\p{L}\p{N}\u4e00-\u9fa5\s]+/gu, ' ')
    .replace(/[._]+/g, ' ')
    .replace(/[\s:：\-–—,，;；]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  title = normalizeLatestKnownTitle(title, seasonSuffix);

  const repeatedTitle = title.match(/^(.{2,20})\s+\1(?:\s|$)/);
  if (repeatedTitle) title = repeatedTitle[1].trim();

  const compactTitle = title.replace(/\s+/g, '');
  const repeatedCompact = compactTitle.match(/^(.{2,12})(?:探索季|探案季)?\1\d{0,2}$/);
  if (repeatedCompact) title = repeatedCompact[1];
  else if (/^[\u4e00-\u9fa5\s]{2,18}$/.test(title)) title = compactTitle;

  if (seasonSuffix && title && !title.endsWith(seasonSuffix)) {
    title = `${title}${seasonSuffix}`;
  }

  return title || '未命名资源';
}

function normalizeLatestGroupKey(title) {
  const value = String(title || '').replace(/第\s*([一二两三四五六七八九十\d]{1,4})\s*季/g, (_, season) => {
    const numericSeason = chineseSeasonToNumber(season);
    return numericSeason ? numericSeason : season;
  });
  return value
    .toLowerCase()
    .replace(/[\s"'“”‘’《》【】\[\]（）(){}<>:：,，.。!！?？\-–—_·•|｜/\\]+/g, '')
    .trim() || 'untitled';
}

function normalizeLatestPosterPath(cover) {
  const value = String(cover || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return value.replace(/^\/+/, '');
}

function addLatestTitleKeyAliases(keys, title) {
  const value = cleanLatestText(title);
  const key = normalizeLatestGroupKey(value);
  if (key) keys.add(key);
  if (/\d{1,2}$/.test(value)) {
    const noSeason = value.replace(/\d{1,2}$/g, '').trim();
    const noSeasonKey = normalizeLatestGroupKey(noSeason);
    if (noSeasonKey) keys.add(noSeasonKey);
  }
  if (/^大侦探\d+$/.test(value)) keys.add(normalizeLatestGroupKey('明星大侦探'));
  if (/^明星大侦探\s*$/.test(value)) keys.add(normalizeLatestGroupKey('大侦探'));
}

function getLatestTitleKeys(title) {
  const keys = new Set();
  addLatestTitleKeyAliases(keys, title);
  return Array.from(keys).filter(Boolean);
}

function addLatestPosterEntry(index, item) {
  if (!item || typeof item !== 'object') return;
  const name = String(item.name || item.title || '').trim();
  const poster = normalizeLatestPosterPath(item.cover || item.poster || item.src || item.image || '');
  if (!name || !poster) return;
  getLatestTitleKeys(name).forEach((key) => {
    if (key && !index.has(key)) index.set(key, poster);
  });
}

function addLatestDoubanRankingEntry(index, item, category) {
  if (!item || typeof item !== 'object') return;
  const name = cleanLatestText(item.name || item.title || '');
  const poster = normalizeLatestPosterPath(item.cover || item.poster || item.src || item.image || '');
  if (!name || !poster) return;
  const entry = { name, poster, category };
  getLatestTitleKeys(name).forEach((key) => {
    if (key && !index.has(key)) index.set(key, entry);
  });
}

function collectLatestDoubanRankingEntries(payload, index) {
  const douban = payload && payload.douban && typeof payload.douban === 'object' ? payload.douban : {};
  [
    ['movie', douban.movie && douban.movie['综合']],
    ['tv', douban.tv && douban.tv['综合']],
    ['show', douban.show && douban.show['综合']],
  ].forEach(([category, list]) => {
    (Array.isArray(list) ? list : []).forEach((item) => addLatestDoubanRankingEntry(index, item, category));
  });
}

function collectLatestPosterEntries(value, index) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectLatestPosterEntries(item, index));
    return;
  }
  if (!value || typeof value !== 'object') return;

  addLatestPosterEntry(index, value);
  Object.values(value).forEach((child) => collectLatestPosterEntries(child, index));
}

function loadLatestResourceDataFiles(onPayload) {
  LATEST_RESOURCES_POSTER_DATA_PATHS.forEach((filePath) => {
    try {
      if (!filePath || !fs.existsSync(filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      onPayload(parsed);
      const pointedFile = parsed && typeof parsed === 'object' ? String(parsed.file || '').trim() : '';
      if (pointedFile && !path.isAbsolute(pointedFile)) {
        const pointedPath = path.join(path.dirname(filePath), pointedFile);
        if (fs.existsSync(pointedPath)) {
          onPayload(JSON.parse(fs.readFileSync(pointedPath, 'utf8')));
        }
      }
    } catch (_) {}
  });
}

function loadLatestPosterIndex() {
  if (latestPosterIndex) return latestPosterIndex;
  const index = new Map();
  loadLatestResourceDataFiles((payload) => collectLatestPosterEntries(payload, index));
  latestPosterIndex = index;
  return latestPosterIndex;
}

function loadLatestDoubanRankingIndex() {
  if (latestDoubanRankingIndex) return latestDoubanRankingIndex;
  const index = new Map();
  loadLatestResourceDataFiles((payload) => collectLatestDoubanRankingEntries(payload, index));
  latestDoubanRankingIndex = index;
  return latestDoubanRankingIndex;
}

function findLatestPoster(title) {
  const index = loadLatestPosterIndex();
  for (const key of getLatestTitleKeys(title)) {
    const hit = index.get(key);
    if (hit) return hit;
  }
  return '';
}

function findLatestDoubanRanking(title) {
  const index = loadLatestDoubanRankingIndex();
  for (const key of getLatestTitleKeys(title)) {
    const hit = index.get(key);
    if (hit) return hit;
  }
  return null;
}

function isLatestFirstSeasonEpisodeTitle(item, title) {
  if (!/[\u4e00-\u9fa5]1$/.test(String(title || ''))) return false;
  const note = cleanLatestText(item && item.note);
  return /\bS0?1(?:E\d{1,3})?\b/i.test(note) || /第\s*(?:一|1)\s*季/.test(note);
}

function normalizeLatestResourceItem(item, seenAt, releaseYear) {
  return {
    drive_type: item.drive_type || '',
    url: item.url || '',
    password: sanitizeLatestPassword(item.password),
    note: item.note || '未命名资源',
    source: item.source || 'unknown',
    datetime: item.datetime || '',
    first_seen_at: item.first_seen_at || '',
    last_seen_at: item.last_seen_at || '',
    seen_at: seenAt || '',
    release_year: releaseYear || 0,
  };
}

function isLatestMediaResource(item) {
  const rawNote = String(item?.note || '').trim();
  const text = `${rawNote} ${item?.source || ''}`.toLowerCase();
  if (!rawNote) return false;

  const excluded = [
    /短剧|微短剧|爽剧|短視劇|短视频剧|小程序剧/,
    /(?:电影|剧集|动漫|影视|热门影视剧).*合集\s*\d{6,8}/,
    /(?:更新目录|资源目录|每日更新|日更目录)\s*\d*/,
    /资源描述[:：]\s*\d{4}-\d{2}-\d{2}[\s\S]{0,160}(?:爽感|高密度冲突|命运转向|突发变故|复杂局势)/,
    /资源标题[:：][\s\S]{0,80}[（(]\s*\d{1,3}\s*集\s*[）)]/,
    /电子书|電子書|图书|圖書|书籍|書籍|小说|小說|网文|網文|有声书|有聲書|广播剧|廣播劇/,
    /\b(?:epub|mobi|azw3|kindle|pdf|txt)\b/i,
    /漫画|漫畫|韩漫|韓漫|国漫漫画|日漫漫画/,
    /软件|軟件|app合集|apk|ipa|破解|绿色版|安装包|工具包|插件|脚本/,
    /游戏|遊戲|手游|端游|switch|ps4|ps5|xbox|steam/,
    /课程|課程|教程|教学|教學|讲座|講座|资料|資料|素材|模板|尚硅谷/,
    /音乐|音樂|专辑|專輯|flac|mp3|无损音乐|無損音樂/,
  ];

  return !excluded.some((pattern) => pattern.test(text));
}

function buildLatestResourceGroups(items) {
  const groupMap = new Map();
  (Array.isArray(items) ? items : []).forEach((item) => {
    const rawTitle = extractLatestWorkTitle(item.note);
    if (!rawTitle || rawTitle === '未命名资源') return;
    let ranking = findLatestDoubanRanking(rawTitle);
    let title = ranking ? ranking.name : rawTitle;
    let poster = (ranking && ranking.poster) || findLatestPoster(rawTitle) || findLatestPoster(title);
    if (!ranking && isLatestFirstSeasonEpisodeTitle(item, title)) {
      const baseTitle = title.replace(/1$/g, '').trim();
      const baseRanking = findLatestDoubanRanking(baseTitle);
      const basePoster = (baseRanking && baseRanking.poster) || findLatestPoster(baseTitle);
      if (baseRanking || basePoster) {
        ranking = baseRanking;
        title = baseRanking ? baseRanking.name : baseTitle;
        poster = (baseRanking && baseRanking.poster) || basePoster;
      }
    }
    if (LATEST_RESOURCES_REQUIRE_POSTER && !poster) return;
    const key = normalizeLatestGroupKey(title);
    const seenTs = Date.parse(item.seen_at || item.first_seen_at || item.datetime || '') || 0;
    const driveType = String(item.drive_type || '').trim();
    const prev = groupMap.get(key) || {
      id: key,
      title,
      poster,
      rank_category: ranking ? ranking.category : '',
      share_count: 0,
      drive_counts: {},
      drive_types: [],
      latest_seen_at: '',
      latest_seen_ts: 0,
      items: [],
    };

    prev.share_count += 1;
    if (driveType) {
      prev.drive_counts[driveType] = (prev.drive_counts[driveType] || 0) + 1;
      if (!prev.drive_types.includes(driveType)) prev.drive_types.push(driveType);
    }
    if (seenTs > prev.latest_seen_ts) {
      prev.latest_seen_ts = seenTs;
      prev.latest_seen_at = item.seen_at || item.first_seen_at || item.datetime || '';
    }
    prev.items.push(item);
    groupMap.set(key, prev);
  });

  return Array.from(groupMap.values())
    .map((group) => ({
      ...group,
      drive_types: group.drive_types.sort((a, b) => String(a).localeCompare(String(b))),
      items: group.items.sort((a, b) => {
        const at = Date.parse(a.seen_at || a.first_seen_at || a.datetime || '') || 0;
        const bt = Date.parse(b.seen_at || b.first_seen_at || b.datetime || '') || 0;
        return bt - at;
      }),
    }))
    .sort((a, b) => b.latest_seen_ts - a.latest_seen_ts)
    .map(({ latest_seen_ts, ...group }) => group);
}

function getLatestResources({ dateKey, limit, cloudTypes }) {
  ensureLocalIndexLoaded();
  const filters = Array.isArray(cloudTypes) && cloudTypes.length ? new Set(cloudTypes) : null;
  const items = (Array.isArray(localIndex) ? localIndex : [])
    .map((item) => {
      const seenAt = getLatestResourceSeenAt(item);
      return {
        item,
        seenAt,
        seenTs: Date.parse(seenAt || '') || 0,
        releaseYear: extractLatestReleaseYear(item && item.note),
      };
    })
    .filter(({ item, seenAt, releaseYear }) => {
      if (!item || !item.url || !item.drive_type) return false;
      if (LATEST_RESOURCES_SOURCE && String(item.source || '') !== LATEST_RESOURCES_SOURCE) return false;
      if (filters && !filters.has(item.drive_type)) return false;
      if (!isLatestMediaResource(item)) return false;
      if (releaseYear !== LATEST_RESOURCES_RELEASE_YEAR) return false;
      if (!seenAt) return false;
      return dateKeyInTimeZone(seenAt, LATEST_RESOURCES_TIMEZONE) === dateKey;
    })
    .sort((a, b) => b.seenTs - a.seenTs)
    .map(({ item, seenAt, releaseYear }) => normalizeLatestResourceItem(item, seenAt, releaseYear));
  const groups = buildLatestResourceGroups(items);
  const groupedItems = groups.flatMap((group) => group.items || []);

  return {
    total: groups.length,
    total_items: groupedItems.length,
    total_groups: groups.length,
    groups: groups.slice(0, limit),
    items: groupedItems.slice(0, limit),
  };
}

async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        Referer: 'https://haisou.cc/',
      },
      signal: controller.signal,
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${text.slice(0, 120)}`);
    return JSON.parse(text);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJsonWithInit(url, init = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${text.slice(0, 120)}`);
    return JSON.parse(text);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchTextWithInit(url, init = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${text.slice(0, 120)}`);
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchBufferWithInit(url, init = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const arrayBuffer = await resp.arrayBuffer();
    if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${Buffer.from(arrayBuffer).toString('utf8', 0, 120)}`);
    return Buffer.from(arrayBuffer);
  } finally {
    clearTimeout(timeout);
  }
}

async function ensurePs138039Crypto() {
  if (ps138039CryptoPromise) return ps138039CryptoPromise;

  ps138039CryptoPromise = (async () => {
    const runtimeDir = path.join(os.tmpdir(), 'movie-navigation-ps138039');
    fs.mkdirSync(runtimeDir, { recursive: true });

    const jsPath = path.join(runtimeDir, 'pansou_crypto.mjs');
    const wasmPath = path.join(runtimeDir, 'pansou_crypto_bg.wasm');

    if (!fs.existsSync(jsPath)) {
      const jsContent = await fetchTextWithInit(PS138039_WASM_JS_URL, {
        headers: {
          Accept: 'application/javascript, text/javascript, */*',
          'User-Agent': PS138039_FINGERPRINT_UA,
          Referer: `${PS138039_ORIGIN}/`,
        },
      }, PS138039_TIMEOUT_MS);
      fs.writeFileSync(jsPath, jsContent, 'utf8');
    }

    if (!fs.existsSync(wasmPath)) {
      const wasmContent = await fetchBufferWithInit(PS138039_WASM_BIN_URL, {
        headers: {
          Accept: 'application/wasm, */*',
          'User-Agent': PS138039_FINGERPRINT_UA,
          Referer: `${PS138039_ORIGIN}/`,
        },
      }, PS138039_TIMEOUT_MS);
      fs.writeFileSync(wasmPath, wasmContent);
    }

    const versionToken = fs.statSync(jsPath).mtimeMs;
    const moduleURL = `${pathToFileURL(jsPath).href}?v=${versionToken}`;
    const cryptoModule = await import(moduleURL);
    const wasmBytes = fs.readFileSync(wasmPath);

    if (!ps138039CryptoModuleURL || ps138039CryptoModuleURL !== moduleURL) {
      cryptoModule.initSync({ module: wasmBytes });
      ps138039CryptoModuleURL = moduleURL;
    }

    return {
      generateFingerprint: cryptoModule.generate_fingerprint,
      signRequest: cryptoModule.sign_request,
    };
  })().catch((error) => {
    ps138039CryptoPromise = null;
    throw error;
  });

  return ps138039CryptoPromise;
}

async function mapLimit(items, limit, worker) {
  const out = [];
  let idx = 0;
  async function runOne() {
    while (idx < items.length) {
      const current = items[idx++];
      try {
        out.push(await worker(current));
      } catch (err) {
        out.push({ error: String(err && err.message ? err.message : err) });
      }
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runOne());
  await Promise.all(workers);
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatError(err) {
  if (!err) return 'unknown error';
  const parts = [];
  const message = String(err && err.message ? err.message : err).trim();
  if (message) parts.push(message);
  const cause = err && err.cause ? err.cause : null;
  if (cause && cause !== err) {
    const code = String(cause.code || '').trim();
    const causeMessage = String(cause.message || '').trim();
    if (code && !parts.some((part) => part.includes(code))) parts.push(code);
    if (causeMessage && !parts.includes(causeMessage)) parts.push(causeMessage);
  }
  return parts.filter(Boolean).join(' | ') || 'unknown error';
}

function buildShareURL(platform, shareCode) {
  if (!shareCode) return '';
  switch (String(platform || '').toLowerCase()) {
    case 'ali':
      return `https://www.alipan.com/s/${shareCode}`;
    case 'baidu':
      return `https://pan.baidu.com/s/${shareCode}`;
    case 'quark':
      return `https://pan.quark.cn/s/${shareCode}`;
    case 'xunlei':
      return `https://pan.xunlei.com/s/${shareCode}`;
    case 'tianyi':
      return `https://cloud.189.cn/t/${shareCode}`;
    default:
      return '';
  }
}

async function providerHaisou(keyword, cloudTypes) {
  const panTypes = cloudTypes && cloudTypes.length
    ? Array.from(new Set(cloudTypes.map((v) => CLOUD_TO_HAISOU_PAN[v]).filter(Boolean)))
    : HAISOU_SUPPORTED_PAN_TYPES;

  if (!panTypes.length) return { name: 'haisou', items: [] };

  const shareItems = [];
  const errors = [];

  for (const panType of panTypes) {
    for (let page = 1; page <= HAISOU_SEARCH_PAGES_PER_TYPE; page += 1) {
      const searchUrl = `https://haisou.cc/api/pan/share/search?query=${encodeURIComponent(keyword)}&scope=title&pan=${encodeURIComponent(panType)}&page=${page}&filter_valid=true&filter_has_files=false`;
      try {
        const data = await fetchJson(searchUrl, 18000);
        if (data && data.code === 0 && data.data && Array.isArray(data.data.list)) {
          shareItems.push(...data.data.list);
        }
      } catch (err) {
        errors.push(`pan=${panType},page=${page}: ${String(err && err.message ? err.message : err)}`);
      }
    }
  }

  const picked = shareItems.slice(0, HAISOU_FETCH_LIMIT);
  const fetched = await mapLimit(picked, HAISOU_CONCURRENCY, async (item) => {
    if (!item || !item.hsid || !item.platform) return null;
    const fetchUrl = `https://haisou.cc/api/pan/share/${encodeURIComponent(item.hsid)}/fetch`;
    const data = await fetchJson(fetchUrl, 15000);
    if (!data || data.code !== 0 || !data.data) return null;

    const url = buildShareURL(item.platform, data.data.share_code);
    const driveType = PLATFORM_TO_CLOUD[String(item.platform || '').toLowerCase()] || '';
    if (!url || !driveType) return null;
    if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;

    return {
      drive_type: driveType,
      url,
      password: data.data.share_pwd || '',
      note: stripHtml(item.share_name || '未命名资源') || '未命名资源',
      source: 'plugin:embedded_haisou',
      datetime: new Date().toISOString(),
    };
  });

  return {
    name: 'haisou',
    items: fetched.filter((v) => v && v.url),
    errors,
  };
}

function extractUrlsFromText(content) {
  return extractUrlCandidates(content);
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
    const allUrls = Array.from(new Set([...extractUrlsFromText(textHtml), ...hrefMatches]));

    blocks.push({
      content,
      urls: allUrls,
      datetime: timeMatch ? timeMatch[1] : '',
    });
  });
  return blocks;
}

async function providerTG(keyword, cloudTypes) {
  if (!TG_CHANNELS.length) return { name: 'tg', items: [], errors: ['TG_CHANNELS 为空'] };

  const errors = [];
  const perChannelResults = await mapLimit(TG_CHANNELS, TG_CONCURRENCY, async (channel) => {
    const url = `https://t.me/s/${encodeURIComponent(channel)}?q=${encodeURIComponent(keyword)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TG_TIMEOUT_MS);
    try {
      const resp = await fetch(url, {
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
        signal: controller.signal,
      });
      const html = await resp.text();
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const blocks = parseTgBlocks(html);
      const found = [];
      blocks.forEach((block) => {
        const note = block.content.split('\n')[0].trim().slice(0, 120) || 'TG资源';
        const pwd = extractPassword(block.content);

        block.urls.forEach((u) => {
          const driveType = detectDriveType(u);
          if (!driveType) return;
          if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;
          if (!keywordMatchByTitle(note, keyword)) return;

          found.push({
            drive_type: driveType,
            url: u,
            password: pwd,
            note,
            source: `tg:${channel}`,
            datetime: block.datetime || new Date().toISOString(),
          });
        });
      });
      return { channel, items: found };
    } finally {
      clearTimeout(timeout);
    }
  });

  const items = [];
  perChannelResults.forEach((v) => {
    if (!v) return;
    if (v.error) {
      errors.push(String(v.error));
      return;
    }
    if (Array.isArray(v.items)) items.push(...v.items);
  });

  return { name: 'tg', items, errors };
}

function buildSearchApiUrl(baseUrl, keyword, cloudTypes, stage = '') {
  const base = String(baseUrl || '').trim().replace(/\/+$/, '');
  const apiRoot = base.endsWith('/api') ? base : `${base}/api`;
  const params = new URLSearchParams({
    kw: keyword,
    src: 'all',
    res: 'merge',
  });
  if (Array.isArray(cloudTypes) && cloudTypes.length) {
    params.set('cloud_types', cloudTypes.join(','));
  }
  if (stage) {
    params.set('stage', stage);
  }
  return `${apiRoot}/search?${params.toString()}`;
}

function flattenMergedByType(mergedByType) {
  const out = [];
  const merged = mergedByType && typeof mergedByType === 'object' ? mergedByType : {};
  Object.entries(merged).forEach(([driveType, list]) => {
    if (!Array.isArray(list)) return;
    list.forEach((item) => {
      if (!item || !item.url) return;
      out.push({
        drive_type: driveType,
        url: String(item.url || '').trim(),
        password: String(item.password || ''),
        note: String(item.note || '未命名资源'),
        source: String(item.source || ''),
        datetime: String(item.datetime || ''),
      });
    });
  });
  return out;
}

async function providerTGRemote(keyword, cloudTypes, stage = 'tg_live') {
  if (!TG_LIVE_API_BASE) {
    return { name: 'tg', items: [], errors: ['TG_LIVE_API_BASE 未配置'] };
  }

  const errors = [];
  const candidates = [
    buildSearchApiUrl(TG_LIVE_API_BASE, keyword, cloudTypes, stage),
    buildSearchApiUrl(TG_LIVE_API_BASE, keyword, cloudTypes, ''),
  ];

  for (let idx = 0; idx < candidates.length; idx += 1) {
    try {
      const payload = await fetchJsonWithInit(
        candidates[idx],
        {
          method: 'GET',
          headers: {
            Accept: 'application/json, text/plain, */*',
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
          },
        },
        EMBEDDED_PROVIDER_TIMEOUT_MS,
      );
      if (!payload || Number(payload.code) !== 0 || !payload.data) {
        throw new Error(`unexpected response: ${String(payload && payload.message ? payload.message : 'unknown')}`);
      }
      return {
        name: 'tg',
        items: flattenMergedByType(payload.data.merged_by_type),
        errors,
      };
    } catch (err) {
      errors.push(`${idx === 0 ? 'primary' : 'fallback'}: ${formatError(err)}`);
    }
  }

  return { name: 'tg', items: [], errors };
}

async function providerHunhepan(keyword, cloudTypes) {
  if (!HUNHEPAN_APIS.length) return { name: 'hunhepan', items: [], errors: ['HUNHEPAN_APIS 为空'] };

  const diskTypes = getHunhepanDiskTypes(cloudTypes);
  if (!diskTypes.length) return { name: 'hunhepan', items: [] };

  const combos = [];
  HUNHEPAN_APIS.forEach((apiBase) => {
    let origin = '';
    let host = '';
    try {
      const parsed = new URL(apiBase);
      origin = parsed.origin;
      host = parsed.hostname;
    } catch (err) {
      origin = '';
      host = '';
    }

    diskTypes.forEach((diskType) => {
      combos.push({
        apiBase,
        diskType,
        origin,
        sourceTag: host ? `plugin:hunhepan:${host}` : 'plugin:hunhepan',
      });
    });
  });

  const settled = await mapLimit(combos, HUNHEPAN_CONCURRENCY, async ({ apiBase, diskType, origin, sourceTag }) => {
    const list = [];
    const errors = [];
    let apiTotal = 0;

    for (let page = 1; page <= HUNHEPAN_MAX_PAGES; page += 1) {
      const body = {
        page,
        q: keyword,
        user: '',
        exact: false,
        format: [],
        share_time: '',
        size: HUNHEPAN_PAGE_SIZE,
        type: diskType,
        exclude_user: [],
        adv_params: {
          wechat_pwd: '',
          platform: 'pc',
        },
      };

      let data;
      try {
        data = await fetchJsonWithInit(
          apiBase,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json, text/plain, */*',
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
              ...(origin ? { Origin: origin, Referer: `${origin}/search` } : {}),
            },
            body: JSON.stringify(body),
          },
          HUNHEPAN_TIMEOUT_MS,
        );
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        errors.push(`${sourceTag}(${diskType}) p${page}: ${msg}`);
        if (/HTTP\s*429|too many requests|rate limit/i.test(msg)) break;
        break;
      }

      if (!data || Number(data.code) !== 200 || !data.data || !Array.isArray(data.data.list)) {
        const msg = String(data && data.msg ? data.msg : 'invalid response');
        errors.push(`${sourceTag}(${diskType}) p${page}: ${msg}`);
        if (/too many requests|rate limit/i.test(msg)) break;
        break;
      }

      const rawList = data.data.list;
      if (!rawList.length) break;
      if (Number(data.data.total) > 0) apiTotal = Number(data.data.total);

      rawList.forEach((item) => {
        const url = normalizeUrl(item.link || item.url || '');
        if (!url) return;

        const driveType = HUNHEPAN_DISK_TYPE_TO_CLOUD[String(item.disk_type || '').toUpperCase()] || detectDriveType(url);
        if (!driveType) return;
        if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;

        const note = stripHtml(item.disk_name || item.title || '未命名资源') || '未命名资源';
        if (!keywordMatchByTitle(note, keyword)) return;

        list.push({
          drive_type: driveType,
          url,
          password: item.disk_pass || extractPassword(url),
          note,
          source: sourceTag,
          datetime: toISODate(item.shared_time, new Date().toISOString()),
        });
      });

      if (rawList.length < HUNHEPAN_PAGE_SIZE) break;
      if (apiTotal > 0 && page * HUNHEPAN_PAGE_SIZE >= apiTotal) break;
    }

    return { items: list, errors };
  });

  const items = [];
  const errors = [];
  settled.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(String(row.error));
      return;
    }
    if (row.errors && row.errors.length) errors.push(...row.errors);
    if (row.items && row.items.length) items.push(...row.items);
  });

  return { name: 'hunhepan', items, errors };
}

async function providerWanou(keyword, cloudTypes) {
  const apiUrl = `https://woog.nxog.eu.org/api.php/provide/vod?ac=detail&wd=${encodeURIComponent(keyword)}`;
  const data = await fetchJsonWithInit(
    apiUrl,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        Referer: 'https://woog.nxog.eu.org/',
      },
    },
    WANOU_TIMEOUT_MS,
  );

  if (!data || Number(data.code) !== 1 || !Array.isArray(data.list)) {
    return { name: 'wanou', items: [] };
  }

  const items = [];
  data.list.forEach((item) => {
    const fromParts = String(item.vod_down_from || '').split('$$$');
    const urlParts = String(item.vod_down_url || '').split('$$$');
    const minLen = Math.min(fromParts.length, urlParts.length);
    for (let i = 0; i < minLen; i += 1) {
      const fromType = String(fromParts[i] || '').trim().toUpperCase();
      const title = stripHtml(item.vod_name || '');
      const remark = stripHtml(item.vod_remarks || '');
      const note = [title, remark].filter(Boolean).join(' | ') || '未命名资源';
      if (!keywordMatchByTitle(note, keyword)) continue;
      const linkUrls = Array.from(new Set(extractUrlCandidates(urlParts[i])));
      linkUrls.forEach((linkUrl) => {
        if (!linkUrl || linkUrl.includes('javascript:')) return;
        const driveType = WANOU_SOURCE_TO_CLOUD[fromType] || detectDriveType(linkUrl);
        if (!driveType) return;
        if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;

        items.push({
          drive_type: driveType,
          url: linkUrl,
          password: extractPassword(linkUrl) || extractPassword(remark),
          note,
          source: 'plugin:wanou',
          datetime: toISODate(item.vod_time || item.vod_pubdate, new Date().toISOString()),
        });
      });
    }
  });

  return { name: 'wanou', items };
}

async function providerQuark4k(keyword, cloudTypes) {
  const errors = [];

  const fetchPage = async (offset) => {
    const apiUrl = `https://quark4k.com/api/discussions?include=user%2ClastPostedUser%2CmostRelevantPost%2CmostRelevantPost.user%2Ctags%2Ctags.parent%2CfirstPost&filter[q]=${encodeURIComponent(keyword)}&sort&page[offset]=${offset}&page[limit]=${QUARK4K_PAGE_SIZE}`;
    const data = await fetchJsonWithInit(
      apiUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/plain, */*',
          Referer: 'https://quark4k.com/',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      QUARK4K_TIMEOUT_MS,
    );

    if (!data || !Array.isArray(data.data)) {
      throw new Error('invalid response');
    }

    const postMap = new Map();
    const included = Array.isArray(data.included) ? data.included : [];
    included.forEach((item) => {
      if (item && item.type === 'posts' && item.id) {
        postMap.set(String(item.id), item);
      }
    });

    const items = [];
    data.data.forEach((discussion) => {
      const attrs = discussion?.attributes || {};
      const title = stripHtml(attrs.title || '');
      if (!title || !keywordMatchByTitle(title, keyword)) return;

      const postId = String(discussion?.relationships?.mostRelevantPost?.data?.id || '');
      const post = postMap.get(postId);
      const contentHtml = String(post?.attributes?.contentHtml || '');
      const hrefMatches = [...contentHtml.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => normalizeUrl(m[1]));
      const textUrls = extractUrlCandidates(contentHtml);
      const allUrls = Array.from(new Set([...hrefMatches, ...textUrls])).filter(Boolean);
      if (!allUrls.length) return;

      const contentText = stripHtml(contentHtml).replace(/\s+/g, ' ').trim();
      const note = [title, contentText].filter(Boolean).join(' | ') || title || '未命名资源';
      const password = extractPassword(contentHtml);
      const datetime = toISODate(attrs.createdAt, new Date().toISOString());

      allUrls.forEach((url) => {
        const driveType = detectDriveType(url);
        if (!driveType) return;
        if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;
        items.push({
          drive_type: driveType,
          url,
          password: password || extractPassword(url),
          note,
          source: 'plugin:quark4k',
          datetime,
        });
      });
    });

    return {
      items,
      hasMore: Boolean(data?.links?.next),
    };
  };

  const offsets = Array.from({ length: QUARK4K_MAX_PAGES }, (_, idx) => idx * QUARK4K_PAGE_SIZE);
  const rows = await mapLimit(offsets, QUARK4K_CONCURRENCY, async (offset) => {
    try {
      return await fetchPage(offset);
    } catch (err) {
      return {
        items: [],
        hasMore: false,
        error: `offset=${offset}: ${String(err && err.message ? err.message : err)}`,
      };
    }
  });

  const items = [];
  rows.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(row.error);
      return;
    }
    if (Array.isArray(row.items)) items.push(...row.items);
  });

  return { name: 'quark4k', items, errors };
}

async function providerPanta(keyword, cloudTypes) {
  const searchUrl = `https://www.91panta.cn/search?keyword=${encodeURIComponent(keyword)}`;
  const html = await fetchTextWithInit(
    searchUrl,
    {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Referer: 'https://www.91panta.cn/index',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      },
    },
    PANTA_TIMEOUT_MS,
  );

  const blocks = String(html || '').split('<div class="topicItem">').slice(1, PANTA_MAX_ITEMS + 1);
  const candidates = [];

  blocks.forEach((blockHtml) => {
    const topicId = (blockHtml.match(/thread\?topicId=(\d+)/i) || [])[1] || '';
    const titleHtml = (blockHtml.match(/<h2 class="title[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '';
    const summaryHtml = (blockHtml.match(/<h2 class="summary[\s\S]*?>([\s\S]*?)<\/h2>/i) || [])[1] || '';
    const postTimeRaw = (blockHtml.match(/<span class="postTime">[\s\S]*?：([\d\-:\s]+)<\/span>/i) || [])[1] || '';

    const title = stripHtml(titleHtml).replace(/\s+/g, ' ').trim();
    const summary = stripHtml(summaryHtml).replace(/\s+/g, ' ').trim();
    if (!title) return;
    if (!keywordMatchByTitle(title, keyword) && !keywordMatchByTitle(summary, keyword)) return;

    const summaryUrls = Array.from(new Set(extractUrlCandidates(`${summaryHtml}\n${summary}`))).filter(Boolean);
    candidates.push({
      topicId,
      title,
      summary,
      summaryHtml,
      summaryUrls,
      datetime: toISODate(postTimeRaw.trim(), new Date().toISOString()),
    });
  });

  const rows = await mapLimit(candidates, PANTA_DETAIL_CONCURRENCY, async (candidate) => {
    const { topicId, title, summary, summaryHtml, summaryUrls, datetime } = candidate;
    let contentHtml = summaryHtml;
    let urls = summaryUrls.slice();

    if (topicId) {
      try {
        const detailUrl = `https://www.91panta.cn/thread?topicId=${encodeURIComponent(topicId)}`;
        const detailHtml = await fetchTextWithInit(
          detailUrl,
          {
            method: 'GET',
            headers: {
              Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              Referer: 'https://www.91panta.cn/index',
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
            },
          },
          PANTA_TIMEOUT_MS,
        );
        const sectionStart = detailHtml.indexOf('<div class="topicContent"');
        const sectionEnd = sectionStart >= 0 ? detailHtml.indexOf('<div class="favorite-formModule"', sectionStart) : -1;
        if (sectionStart >= 0) {
          contentHtml = sectionEnd > sectionStart
            ? detailHtml.slice(sectionStart, sectionEnd)
            : detailHtml.slice(sectionStart, sectionStart + 6000);
          contentHtml = stripHtmlComments(contentHtml);
          urls = Array.from(new Set(extractUrlCandidates(contentHtml))).filter(Boolean);
        }
      } catch (err) {
        // Fall back to search-page summary links when detail fetch fails.
      }
    }

    if (!urls.length) return [];

    const contentText = stripHtml(contentHtml).replace(/\s+/g, ' ').trim();
    const detailText = contentText && contentText !== summary ? contentText : '';
    const note = [title, summary, detailText].filter(Boolean).join(' | ') || title || '未命名资源';
    const password = extractPassword(contentHtml) || extractPassword(summaryHtml) || extractPassword(summary);

    return urls.map((url) => {
      const driveType = detectDriveType(url);
      if (!driveType) return null;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;
      return {
        drive_type: driveType,
        url,
        password: password || extractPassword(url),
        note,
        source: topicId ? `plugin:panta:${topicId}` : 'plugin:panta',
        datetime,
      };
    }).filter(Boolean);
  });

  const items = [];
  rows.forEach((row) => {
    if (!row) return;
    if (row.error) return;
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'panta', items };
}

async function providerMuou(keyword, cloudTypes) {
  const searchUrl = `${MUOU_BASE_URL}/index.php/vod/search/wd/${encodeURIComponent(keyword)}/page/1.html`;
  const searchHtml = await fetchTextWithInit(
    searchUrl,
    {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Referer: `${MUOU_BASE_URL}/`,
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Cache-Control': 'max-age=0',
        'Upgrade-Insecure-Requests': '1',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      },
    },
    MUOU_TIMEOUT_MS,
  );

  const blocks = String(searchHtml || '').split('<div class="module-search-item">').slice(1, MUOU_MAX_ITEMS + 1);
  const candidates = [];

  blocks.forEach((blockHtml) => {
    const anchorMatch = blockHtml.match(/<div class="video-info-header"[\s\S]*?<h3>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!anchorMatch) return;

    const detailUrl = resolveAbsoluteUrl(MUOU_BASE_URL, normalizeUrl(anchorMatch[1]));
    const title = stripHtml(anchorMatch[2]).replace(/\s+/g, ' ').trim();
    const serial = stripHtml((blockHtml.match(/<a class="video-serial"[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '').trim();
    const summary = stripHtml(blockHtml).replace(/\s+/g, ' ').trim();

    if (!detailUrl || !title) return;
    if (!keywordMatchByTitle(title, keyword) && !keywordMatchByTitle(summary, keyword)) return;

    const detailId = (detailUrl.match(/\/vod\/detail\/id\/(\d+)\.html/i) || [])[1] || '';
    candidates.push({
      detailId,
      detailUrl,
      title,
      serial,
      summary,
    });
  });

  const rows = await mapLimit(candidates, MUOU_DETAIL_CONCURRENCY, async (candidate) => {
    const detailHtml = await fetchTextWithInit(
      candidate.detailUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: searchUrl,
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'Cache-Control': 'max-age=0',
          'Upgrade-Insecure-Requests': '1',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      MUOU_TIMEOUT_MS,
    );

    const detailTitle = stripHtml((detailHtml.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
    const rowBlocks = String(detailHtml || '').split('<div class="module-row-one">').slice(1);
    const items = [];

    rowBlocks.forEach((rowHtml) => {
      const clipboardUrl = normalizeUrl((rowHtml.match(/data-clipboard-text="([^"]+)"/i) || [])[1] || '');
      const btnUrl = normalizeUrl((rowHtml.match(/<a class="btn-pc btn-down"[^>]*href="([^"]+)"/i) || [])[1] || '');
      const urls = Array.from(new Set([
        ...extractUrlCandidates(rowHtml),
        clipboardUrl,
        btnUrl,
      ].filter(Boolean)));

      if (!urls.length) return;

      const rowTitle = stripHtml((rowHtml.match(/<div class="module-row-title">[\s\S]*?<h4>([\s\S]*?)<\/h4>/i) || [])[1] || '').trim();
      const note = [
        candidate.title,
        candidate.serial,
        rowTitle,
        detailTitle.replace(/[-_－—].*$/, '').trim(),
      ].filter(Boolean).join(' | ') || candidate.title || rowTitle || '未命名资源';
      const password = extractPassword(rowHtml) || extractPassword(note);

      urls.forEach((url) => {
        const driveType = detectDriveType(url);
        if (!driveType) return;
        if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;
        items.push({
          drive_type: driveType,
          url,
          password: password || extractPassword(url),
          note,
          source: candidate.detailId ? `plugin:muou:${candidate.detailId}` : 'plugin:muou',
          datetime: new Date().toISOString(),
        });
      });
    });

    return items;
  });

  const items = [];
  const errors = [];
  rows.forEach((row, idx) => {
    if (!row) return;
    if (row.error) {
      const candidate = candidates[idx];
      const label = candidate?.detailId || candidate?.title || idx;
      errors.push(`detail=${label}: ${row.error}`);
      return;
    }
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'muou', items, errors };
}

async function providerPs138039(keyword, cloudTypes) {
  const crypto = await ensurePs138039Crypto();
  const body = {
    keyword,
    sites: null,
    max_workers: 10,
    save_to_file: false,
    split_links: true,
  };
  const bodyText = JSON.stringify(body);
  const timestamp = Date.now();
  const fingerprint = crypto.generateFingerprint(
    PS138039_FINGERPRINT_UA,
    PS138039_FINGERPRINT_LANG,
    PS138039_FINGERPRINT_TZ_OFFSET,
    PS138039_FINGERPRINT_SCREEN,
  );
  const signature = crypto.signRequest(
    'POST',
    new URL(PS138039_API_URL).pathname,
    bodyText,
    timestamp,
    fingerprint,
  );

  const resp = await fetchJsonWithInit(
    PS138039_API_URL,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/plain, */*',
        'User-Agent': PS138039_FINGERPRINT_UA,
        Origin: PS138039_ORIGIN,
        Referer: `${PS138039_ORIGIN}/`,
        'X-API-Key': PS138039_API_KEY,
        'X-Timestamp': String(timestamp),
        'X-Signature': signature,
        'X-Fingerprint': fingerprint,
      },
      body: bodyText,
    },
    PS138039_TIMEOUT_MS,
  );

  if (!resp || resp.success !== true || !resp.data || !Array.isArray(resp.data.data)) {
    throw new Error(String(resp && resp.message ? resp.message : 'invalid response'));
  }

  const items = [];
  const errors = [];
  const failedSites = Array.isArray(resp.data.failed_sites) ? resp.data.failed_sites : [];
  failedSites.forEach((row) => {
    if (!row) return;
    if (typeof row === 'string') {
      errors.push(row);
      return;
    }
    const siteName = row.site_name || row.site || 'unknown';
    const message = row.error || row.message || 'request failed';
    errors.push(`${siteName}: ${message}`);
  });

  resp.data.data.forEach((entry) => {
    const title = stripHtml(entry.title || '').trim();
    if (!title || !keywordMatchByTitle(title, keyword)) return;

    const linkUrls = Array.isArray(entry.drive_links) ? entry.drive_links : (entry.url ? [entry.url] : []);
    linkUrls.forEach((rawUrl) => {
      const url = normalizeUrl(rawUrl);
      if (!url) return;
      const driveType = detectDriveType(url);
      if (!driveType) return;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;

      const noteParts = [
        title,
        stripHtml(entry.file_preview || ''),
        stripHtml(entry.description || ''),
      ].filter(Boolean);

      items.push({
        drive_type: driveType,
        url,
        password: entry.password || extractPassword(url),
        note: noteParts.join(' | ') || title || '未命名资源',
        source: `plugin:ps138039:${entry.source_site || 'unknown'}`,
        datetime: toISODate(entry.post_date || entry.date || entry.updateTime, new Date().toISOString()),
      });
    });
  });

  return { name: 'ps138039', items, errors };
}

async function getPansearchBuildId(force = false) {
  if (!force && pansearchBuildId && PANSEARCH_BUILDID_TTL_MS > 0 && Date.now() - pansearchBuildIdLoadedAt < PANSEARCH_BUILDID_TTL_MS) {
    return pansearchBuildId;
  }

  const cachedBuildId = pansearchBuildId;
  try {
    const html = await fetchTextWithInit(
      `${PANSEARCH_WEBSITE_URL}?keyword=${encodeURIComponent('test')}`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'Cache-Control': 'max-age=0',
          Connection: 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      PANSEARCH_TIMEOUT_MS,
    );

    const buildIdMatch = html.match(/"buildId":"([^"]+)"/);
    let nextBuildId = buildIdMatch && buildIdMatch[1] ? buildIdMatch[1] : '';
    if (!nextBuildId) {
      const nextDataMatch = html.match(/<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
      if (nextDataMatch && nextDataMatch[1]) {
        try {
          const nextData = JSON.parse(nextDataMatch[1]);
          nextBuildId = String(nextData && nextData.buildId ? nextData.buildId : '').trim();
        } catch {}
      }
    }
    if (!nextBuildId) {
      throw new Error('pansearch buildId not found');
    }

    pansearchBuildId = nextBuildId;
    pansearchBuildIdLoadedAt = Date.now();
    return pansearchBuildId;
  } catch (err) {
    if (cachedBuildId) return cachedBuildId;
    throw err;
  }
}

function clearPansearchBuildId() {
  pansearchBuildId = '';
  pansearchBuildIdLoadedAt = 0;
}

function buildPansearchDataUrl(buildId, keyword, offset) {
  return PANSEARCH_DATA_URL_TEMPLATE.replace('%s', buildId) + `?keyword=${encodeURIComponent(keyword)}&offset=${offset}`;
}

async function refreshPansearchBuildIdInBackground() {
  if (pansearchBuildIdRefreshPromise) return pansearchBuildIdRefreshPromise;
  pansearchBuildIdRefreshPromise = (async () => {
    try {
      await getPansearchBuildId(true);
    } catch {}
  })().finally(() => {
    pansearchBuildIdRefreshPromise = null;
  });
  return pansearchBuildIdRefreshPromise;
}

async function fetchPansearchPage(keyword, offset) {
  let buildId = await getPansearchBuildId(false);
  let lastError = null;

  for (let attempt = 0; attempt <= PANSEARCH_RETRIES; attempt += 1) {
    const url = buildPansearchDataUrl(buildId, keyword, offset);
    try {
      const data = await fetchJsonWithInit(
        url,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json, text/plain, */*',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
            Referer: 'https://www.pansearch.me/',
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
          },
        },
        PANSEARCH_TIMEOUT_MS,
      );
      return data;
    } catch (err) {
      lastError = err;
      const message = formatError(err);
      if (/HTTP 404\b/i.test(message)) {
        clearPansearchBuildId();
        buildId = await getPansearchBuildId(true);
      } else if (attempt < PANSEARCH_RETRIES) {
        if (attempt === 0) {
          buildId = await getPansearchBuildId(true);
        }
        await sleep(PANSEARCH_RETRY_BASE_MS * (2 ** attempt));
      }
    }
  }

  throw new Error(`pansearch offset=${offset}: ${formatError(lastError)}`);
}

function parsePansearchTitle(content, keyword) {
  const raw = stripHtml(String(content || '').replace(/\s+/g, ' '));
  if (!raw) return keyword || '未命名资源';
  const m = raw.match(/名称[:：]\s*([^\n]+?)(?:链接[:：]|提取码[:：]|$)/i);
  const title = (m ? m[1] : raw).replace(/\s+/g, ' ').trim();
  return title || keyword || '未命名资源';
}

function splitPansearchSegments(content) {
  const raw = String(content || '').replace(/\r/g, '');
  const markerRegex = /(?:^|\n)\s*(\d+[、.．])/g;
  const starts = [];
  let match;
  while ((match = markerRegex.exec(raw))) {
    starts.push(match.index + match[0].length - match[1].length);
  }

  if (starts.length < 2) return [raw];

  const segments = [];
  for (let i = 0; i < starts.length; i += 1) {
    const start = starts[i];
    const end = starts[i + 1] || raw.length;
    const chunk = raw.slice(start, end).trim();
    if (chunk) segments.push(chunk);
  }
  return segments.length ? segments : [raw];
}

function buildPansearchNote(segment, keyword) {
  const raw = String(segment || '');
  const explicitTitle = parsePansearchTitle(raw, '').trim();
  if (explicitTitle) {
    const compactTitle = explicitTitle
      .replace(/更多精彩资源[\s\S]*$/i, '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/^\s*\d+[、.．]\s*/, '')
      .replace(/\s*[;；]+\s*$/g, '')
      .replace(/\s*[:：]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (compactTitle) return compactTitle;
  }

  const note = stripHtml(raw)
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/更多精彩资源[\s\S]*$/i, '')
    .replace(/^\s*\d+[、.．]\s*/, '')
    .replace(/\s*[;；]+\s*$/g, '')
    .replace(/\s*[:：]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return note || keyword || '未命名资源';
}

function htmlEntityDecode(text) {
  return String(text || '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function detectDriveTypeFromLabel(name) {
  const raw = String(name || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('百度')) return 'baidu';
  if (raw.includes('阿里')) return 'aliyun';
  if (raw.includes('夸克')) return 'quark';
  if (raw.includes('迅雷')) return 'xunlei';
  if (raw.includes('天翼')) return 'tianyi';
  if (raw.includes('115')) return '115';
  if (raw.includes('uc')) return 'uc';
  if (raw.includes('移动') || raw.includes('彩云')) return 'mobile';
  if (raw.includes('123')) return '123';
  if (raw.includes('pikpak')) return 'pikpak';
  return '';
}

function parseSusuSearchItems(htmlText, keyword) {
  const items = [];
  const itemRegex = /<li[^>]+class="[^"]*post-list-item[^"]*"[^>]*id="item-(\d+)"[^>]*>([\s\S]*?)<\/li>/gi;
  let match;
  while ((match = itemRegex.exec(String(htmlText || '')))) {
    const postId = String(match[1] || '').trim();
    const block = String(match[2] || '');
    if (!postId || !block) continue;

    const titleMatch = block.match(/<h2>\s*<a[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/i);
    const excerptMatch = block.match(/<div[^>]+class="[^"]*post-excerpt[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const timeMatch = block.match(/<time[^>]+class="[^"]*b2timeago[^"]*"[^>]*datetime="([^"]+)"/i);
    const tagMatches = [...block.matchAll(/<a[^>]+class="[^"]*post-list-cat-item[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)];

    const title = htmlEntityDecode(stripHtml(titleMatch && titleMatch[1] ? titleMatch[1] : '')).replace(/\s+/g, ' ').trim();
    const content = htmlEntityDecode(stripHtml(excerptMatch && excerptMatch[1] ? excerptMatch[1] : '')).replace(/\s+/g, ' ').trim();
    if (!title) continue;
    if (!keywordMatch(title, keyword) && !keywordMatch(content, keyword)) continue;

    items.push({
      postId,
      title,
      content,
      datetime: toISODate(timeMatch && timeMatch[1] ? timeMatch[1] : '', ''),
      tags: tagMatches.map((m) => htmlEntityDecode(stripHtml(m[1] || '')).trim()).filter(Boolean),
    });
  }

  return items.slice(0, SUSU_MAX_POSTS);
}

function decodeJwtPayload(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('invalid jwt token');
  const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const raw = Buffer.from(normalized + padding, 'base64').toString('utf8');
  return JSON.parse(raw);
}

async function fetchSusuButtonList(postId) {
  const url = `${SUSU_BASE_URL}/wp-json/b2/v1/getDownloadData?post_id=${encodeURIComponent(postId)}&guest=`;
  const data = await fetchJsonWithInit(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/json',
      Referer: `${SUSU_BASE_URL}/`,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
    },
  }, SUSU_TIMEOUT_MS);
  return Array.isArray(data) ? data : [];
}

async function fetchSusuButtonDetail(postId, index) {
  const url = `${SUSU_BASE_URL}/wp-json/b2/v1/getDownloadPageData?post_id=${encodeURIComponent(postId)}&index=0&i=${index}&guest=`;
  return fetchJsonWithInit(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/json',
      Referer: `${SUSU_BASE_URL}/download?post_id=${encodeURIComponent(postId)}&index=0&i=${index}`,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
    },
  }, SUSU_TIMEOUT_MS);
}

async function providerSusu(keyword, cloudTypes) {
  const errors = [];
  let html = '';
  try {
    html = await fetchTextWithInit(
      `${SUSU_BASE_URL}/?type=post&s=${encodeURIComponent(keyword)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${SUSU_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      SUSU_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'susu', items: [], errors: [formatError(err)] };
  }

  const posts = parseSusuSearchItems(html, keyword);
  if (!posts.length) return { name: 'susu', items: [], errors };

  const detailRows = await mapLimit(posts, SUSU_DETAIL_CONCURRENCY, async (post) => {
    const groups = await fetchSusuButtonList(post.postId);
    const buttonGroup = groups.find((group) => Array.isArray(group && group.button) && group.button.length) || null;
    const buttons = buttonGroup && Array.isArray(buttonGroup.button) ? buttonGroup.button : [];
    if (!buttons.length) return [];

    const detailResults = await mapLimit(buttons.map((button, index) => ({ button, index })), SUSU_DETAIL_CONCURRENCY, async ({ button, index }) => {
      const detail = await fetchSusuButtonDetail(post.postId, index);
      const token = String(detail && detail.button && detail.button.url ? detail.button.url : '').trim();
      if (!token) return null;
      const payload = decodeJwtPayload(token);
      const realUrl = normalizeUrl(payload && payload.data && payload.data.url ? payload.data.url : '');
      if (!realUrl) return null;
      let driveType = detectDriveType(realUrl) || detectDriveTypeFromLabel(button && button.name ? button.name : '');
      if (!driveType) return null;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;
      return {
        drive_type: driveType,
        url: realUrl,
        password: extractPassword(realUrl),
        note: post.title,
        source: 'plugin:susu',
        datetime: post.datetime || new Date().toISOString(),
      };
    });

    return detailResults.filter(Boolean);
  });

  const items = [];
  detailRows.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(String(row.error));
      return;
    }
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'susu', items, errors };
}

function convertJikepanServiceType(service, rawUrl) {
  const token = String(service || '').trim().toLowerCase();
  switch (token) {
    case 'baidu':
      return 'baidu';
    case 'aliyun':
      return 'aliyun';
    case 'xunlei':
      return 'xunlei';
    case 'quark':
      return 'quark';
    case '189cloud':
      return 'tianyi';
    case '115':
      return '115';
    case '123':
      return '123';
    case 'pikpak':
      return 'pikpak';
    case 'caiyun':
      return 'mobile';
    case 'ed2k':
      return 'ed2k';
    case 'magnet':
      return 'magnet';
    default:
      return detectDriveType(rawUrl);
  }
}

async function providerJikepan(keyword, cloudTypes) {
  let payload;
  try {
    payload = await fetchJsonWithInit(
      JIKEPAN_API_URL,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/json',
          Referer: 'https://jikepan.xyz/',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
        body: JSON.stringify({
          name: keyword,
          is_all: JIKEPAN_IS_ALL,
        }),
      },
      JIKEPAN_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'jikepan', items: [], errors: [formatError(err)] };
  }

  if (!payload || payload.msg !== 'success' || !Array.isArray(payload.list)) {
    return { name: 'jikepan', items: [], errors: [`unexpected response: ${String(payload && payload.msg ? payload.msg : 'unknown')}`] };
  }

  const items = [];
  payload.list.forEach((entry) => {
    const note = String(entry && entry.name ? entry.name : '').trim();
    if (!note || !keywordMatchByTitle(note, keyword)) return;
    const links = Array.isArray(entry && entry.links) ? entry.links : [];
    links.forEach((link) => {
      const url = normalizeUrl(link && link.link ? link.link : '');
      if (!url) return;
      const driveType = convertJikepanServiceType(link && link.service ? link.service : '', url);
      if (!driveType) return;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;
      items.push({
        drive_type: driveType,
        url,
        password: String(link && link.pwd ? link.pwd : '').trim(),
        note,
        source: 'plugin:jikepan',
        datetime: new Date().toISOString(),
      });
    });
  });

  return { name: 'jikepan', items, errors: [] };
}

async function providerQupansou(keyword, cloudTypes) {
  const requestBody = {
    style: 'get',
    datasrc: 'search',
    query: {
      id: '',
      datetime: '',
      courseid: 1,
      categoryid: '',
      filetypeid: '',
      filetype: '',
      reportid: '',
      validid: '',
      searchtext: keyword,
    },
    page: {
      pageSize: QUPANSOU_PAGE_SIZE,
      pageIndex: 1,
    },
    order: {
      prop: 'sort',
      order: 'desc',
    },
    message: '请求资源列表数据',
  };

  let payload;
  try {
    payload = await fetchJsonWithInit(
      QUPANSOU_API_URL,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/json',
          Referer: 'https://pan.funletu.com/',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
        body: JSON.stringify(requestBody),
      },
      QUPANSOU_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'qupansou', items: [], errors: [formatError(err)] };
  }

  if (!payload || Number(payload.status) !== 200 || !Array.isArray(payload.data)) {
    return { name: 'qupansou', items: [], errors: [`unexpected response: ${String(payload && payload.message ? payload.message : 'unknown')}`] };
  }

  const items = [];
  payload.data.forEach((entry) => {
    const url = normalizeUrl(entry && (entry.url || entry.link) ? (entry.url || entry.link) : '');
    if (!url) return;
    const note = stripHtml(String(entry && entry.title ? entry.title : '')).replace(/\s+/g, ' ').trim();
    if (!note || !keywordMatchByTitle(note, keyword)) return;
    const driveType = detectDriveType(url);
    if (!driveType) return;
    if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;
    items.push({
      drive_type: driveType,
      url,
      password: extractPassword(url) || String(entry && (entry.extcode || entry.unzipcode) ? (entry.extcode || entry.unzipcode) : '').trim(),
      note,
      source: 'plugin:qupansou',
      datetime: toISODate(entry && (entry.updatetime || entry.createtime) ? (entry.updatetime || entry.createtime) : '', new Date().toISOString()),
    });
  });

  return { name: 'qupansou', items, errors: [] };
}

async function providerPansearch(keyword, cloudTypes) {
  const errors = [];

  try {
    await getPansearchBuildId(false);
  } catch (err) {
    errors.push(`getBuildId: ${formatError(err)}`);
  }

  let firstData;
  try {
    firstData = await fetchPansearchPage(keyword, 0);
  } catch (err) {
    errors.push(formatError(err));
    return { name: 'pansearch', items: [], errors };
  }

  const firstItems = firstData?.pageProps?.data?.data || [];
  const total = Number(firstData?.pageProps?.data?.total || 0);
  const maxPagesByTotal = Math.max(1, Math.ceil(total / PANSEARCH_PAGE_SIZE));
  const pages = Math.min(PANSEARCH_MAX_PAGES, maxPagesByTotal);

  const pageJobs = [];
  for (let pageNo = 2; pageNo <= pages; pageNo += 1) {
    pageJobs.push((pageNo - 1) * PANSEARCH_PAGE_SIZE);
  }

  const otherRows = pageJobs.length
    ? await mapLimit(pageJobs, PANSEARCH_CONCURRENCY, async (offset) => {
      const data = await fetchPansearchPage(keyword, offset);
      return data?.pageProps?.data?.data || [];
    })
    : [];

  const combinedRows = [...firstItems];
  otherRows.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(String(row.error));
      return;
    }
    if (Array.isArray(row)) combinedRows.push(...row);
  });

  const items = combinedRows.map((it) => {
    const content = String(it?.content || '');
    const datetime = toISODate(it?.time, new Date().toISOString());
    const segments = splitPansearchSegments(content);

    return segments.map((segment) => {
      const hrefMatches = [...segment.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => normalizeUrl(m[1]));
      const textUrls = extractUrlsFromText(segment);
      const allUrls = Array.from(new Set([...hrefMatches, ...textUrls])).filter(Boolean);
      if (!allUrls.length) return [];

      const note = buildPansearchNote(segment, keyword);
      if (!keywordMatchByTitle(note, keyword)) return [];

      return allUrls
        .map((url) => {
          const driveType = detectDriveType(url);
          if (!driveType) return null;
          if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;
          return {
            drive_type: driveType,
            url,
            password: extractPassword(segment) || extractPassword(url),
            note,
            source: 'plugin:pansearch',
            datetime,
          };
        })
        .filter(Boolean);
    }).flat();
  }).flat();

  return { name: 'pansearch', items, errors };
}

async function providerThePirateBay(keyword, cloudTypes) {
  if (cloudTypes && cloudTypes.length && !cloudTypes.includes('magnet')) {
    return { name: 'thepiratebay', items: [] };
  }

  let payload;
  try {
    payload = await fetchJsonWithInit(
      `${THEPIRATEBAY_API_URL}?q=${encodeURIComponent(keyword)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/plain, */*',
          Referer: 'https://thepiratebay.org/',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      THEPIRATEBAY_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'thepiratebay', items: [], errors: [formatError(err)] };
  }

  if (!Array.isArray(payload)) {
    return { name: 'thepiratebay', items: [], errors: ['unexpected response'] };
  }

  const items = [];
  payload.slice(0, THEPIRATEBAY_MAX_ITEMS).forEach((entry) => {
    const title = stripHtml(entry && entry.name ? entry.name : '').replace(/\s+/g, ' ').trim();
    const hash = String(entry && entry.info_hash ? entry.info_hash : '').trim();
    if (!title || !/^[a-f0-9]{40}$/i.test(hash)) return;
    if (!keywordMatchByTitle(title, keyword)) return;

    const seeders = Number(entry && entry.seeders ? entry.seeders : 0);
    const leechers = Number(entry && entry.leechers ? entry.leechers : 0);
    const size = Number(entry && entry.size ? entry.size : 0);
    const infoParts = [];
    if (seeders >= 0) infoParts.push(`S:${seeders}`);
    if (leechers >= 0) infoParts.push(`L:${leechers}`);
    if (size > 0) infoParts.push(`Size:${Math.round(size / (1024 * 1024))}MB`);

    items.push({
      drive_type: 'magnet',
      url: `magnet:?xt=urn:btih:${hash.toLowerCase()}&dn=${encodeURIComponent(title)}`,
      password: '',
      note: [title, infoParts.length ? `TPB ${infoParts.join(' ')}` : 'TPB'].filter(Boolean).join(' | '),
      source: 'plugin:thepiratebay',
      datetime: toISODate(entry && entry.added ? entry.added : '', new Date().toISOString()),
    });
  });

  return { name: 'thepiratebay', items, errors: [] };
}

async function providerNyaa(keyword, cloudTypes) {
  if (cloudTypes && cloudTypes.length && !cloudTypes.includes('magnet')) {
    return { name: 'nyaa', items: [] };
  }

  let html;
  try {
    html = await fetchTextWithInit(
      `${NYAA_BASE_URL}/?f=0&c=0_0&q=${encodeURIComponent(keyword)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${NYAA_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      NYAA_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'nyaa', items: [], errors: [formatError(err)] };
  }

  const rows = [...String(html || '').matchAll(/<tr[\s\S]*?<\/tr>/gi)];
  const items = [];

  rows.forEach((match) => {
    if (items.length >= NYAA_MAX_ITEMS) return;
    const rowHtml = String(match[0] || '');
    const magnet = normalizeUrl((rowHtml.match(/href="(magnet:\?[^"]+)"/i) || [])[1] || '');
    if (!magnet) return;

    const titleAttr = decodeHtml((rowHtml.match(/<a[^>]+href="\/view\/\d+"[^>]*title="([^"]+)"/i) || [])[1] || '').trim();
    const titleText = stripHtml((rowHtml.match(/<a[^>]+href="\/view\/\d+"[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '').trim();
    const title = titleAttr || titleText;
    if (!title || !keywordMatchByTitle(title, keyword)) return;

    const ts = (rowHtml.match(/data-timestamp="(\d{9,13})"/i) || [])[1] || '';
    const size = stripHtml((rowHtml.match(/<td[^>]*class="[^"]*text-center[^"]*"[^>]*>\s*([\d.]+\s*(?:B|KB|MB|GB|TB))\s*<\/td>/i) || [])[1] || '').trim();

    items.push({
      drive_type: 'magnet',
      url: magnet,
      password: '',
      note: [title, 'Nyaa', size].filter(Boolean).join(' | '),
      source: 'plugin:nyaa',
      datetime: toISODate(ts, new Date().toISOString()),
    });
  });

  return { name: 'nyaa', items, errors: [] };
}

async function providerCldi(keyword, cloudTypes) {
  if (cloudTypes && cloudTypes.length && !cloudTypes.includes('magnet')) {
    return { name: 'cldi', items: [] };
  }

  const pages = Array.from({ length: CLDI_MAX_PAGES }, (_, idx) => idx + 1);
  const rows = await mapLimit(pages, 2, async (page) => {
    const url = `${CLDI_BASE_URL}/search-${encodeURIComponent(keyword)}-0-2-${page}.html`;
    const html = await fetchTextWithInit(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${CLDI_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      CLDI_TIMEOUT_MS,
    );
    return html;
  });

  const items = [];
  const errors = [];
  rows.forEach((row, idx) => {
    if (!row) return;
    if (row.error) {
      errors.push(`page=${pages[idx]}: ${String(row.error)}`);
      return;
    }
    const html = String(row);
    const blocks = html.split('<div class="ssbox"').slice(1);
    blocks.forEach((block) => {
      if (items.length >= CLDI_MAX_ITEMS) return;
      const blockHtml = `<div class="ssbox"${block}`;
      const magnet = normalizeUrl((blockHtml.match(/href="(magnet:\?[^"]+)"/i) || [])[1] || '');
      if (!magnet) return;

      const title = stripHtml((blockHtml.match(/<h3[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '')
        .replace(/\s+/g, ' ')
        .trim();
      const category = stripHtml((blockHtml.match(/<h3[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '')
        .replace(/\s+/g, ' ')
        .trim();
      const note = [title || '未命名资源', category ? `分类:${category}` : '', 'CLDI磁力'].filter(Boolean).join(' | ');
      if (!keywordMatchByTitle(note, keyword)) return;

      items.push({
        drive_type: 'magnet',
        url: magnet,
        password: '',
        note,
        source: 'plugin:cldi',
        datetime: new Date().toISOString(),
      });
    });
  });

  return { name: 'cldi', items, errors };
}

function mapPan666IncludedContent(included) {
  const out = new Map();
  (Array.isArray(included) ? included : []).forEach((entry) => {
    const postId = String(entry && entry.id ? entry.id : '').trim();
    const contentHtml = String(entry && entry.attributes && entry.attributes.contentHtml ? entry.attributes.contentHtml : '');
    if (!postId || !contentHtml) return;
    out.set(postId, contentHtml);
  });
  return out;
}

async function providerPan666(keyword, cloudTypes) {
  const offsets = Array.from({ length: PAN666_MAX_PAGES }, (_, idx) => idx * PAN666_PAGE_SIZE);
  const rows = await mapLimit(offsets, 2, async (offset) => {
    const url = `${PAN666_API_URL}?filter[q]=${encodeURIComponent(keyword)}&include=mostRelevantPost&page[offset]=${offset}&page[limit]=${PAN666_PAGE_SIZE}`;
    return fetchJsonWithInit(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/plain, */*',
          Referer: 'https://pan666.net/',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      PAN666_TIMEOUT_MS,
    );
  });

  const items = [];
  const errors = [];

  rows.forEach((row, idx) => {
    if (!row) return;
    if (row.error) {
      errors.push(`offset=${offsets[idx]}: ${String(row.error)}`);
      return;
    }

    const payload = row;
    const data = Array.isArray(payload && payload.data) ? payload.data : [];
    const postMap = mapPan666IncludedContent(payload && payload.included);
    const fallbackContentHtml = Array.from(postMap.values()).join('\n');

    data.forEach((discussion) => {
      if (items.length >= PAN666_MAX_ITEMS) return;

      const discussionId = String(discussion && discussion.id ? discussion.id : '').trim();
      const attrs = discussion && discussion.attributes ? discussion.attributes : {};
      const title = stripHtml(attrs.title || '').replace(/\s+/g, ' ').trim();
      if (!title) return;

      const relatedPostId = String(
        discussion
        && discussion.relationships
        && discussion.relationships.mostRelevantPost
        && discussion.relationships.mostRelevantPost.data
        && discussion.relationships.mostRelevantPost.data.id
          ? discussion.relationships.mostRelevantPost.data.id
          : '',
      ).trim();

      const contentHtml = postMap.get(relatedPostId) || fallbackContentHtml || '';
      const contentText = stripHtml(contentHtml).replace(/\s+/g, ' ').trim();
      const keywordText = [title, contentText].filter(Boolean).join(' | ');
      if (!keywordMatchByTitle(keywordText, keyword)) return;

      const urls = Array.from(new Set(extractUrlCandidates(contentHtml))).filter(Boolean);
      if (!urls.length) return;

      const note = [title, contentText.slice(0, 160)].filter(Boolean).join(' | ') || title;
      const password = extractPassword(contentHtml);
      const datetime = toISODate(attrs.createdAt || attrs.created_at || attrs.lastPostedAt, new Date().toISOString());

      urls.forEach((url) => {
        if (items.length >= PAN666_MAX_ITEMS) return;
        const driveType = detectDriveType(url);
        if (!driveType) return;
        if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;
        items.push({
          drive_type: driveType,
          url,
          password: password || extractPassword(url),
          note,
          source: discussionId ? `plugin:pan666:${discussionId}` : 'plugin:pan666',
          datetime,
        });
      });
    });
  });

  return { name: 'pan666', items, errors };
}

function parseXdpanSearchCandidates(htmlText, keyword) {
  const html = String(htmlText || '');
  const candidates = [];
  const seen = new Set();
  const anchorRegex = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorRegex.exec(html))) {
    const href = normalizeUrl(match[1] || '');
    if (!href || /^javascript:/i.test(href) || href === '#') continue;
    if (!/(?:\/s\/|\/resource\/|\.html(?:[?#]|$))/i.test(href)) continue;

    const title = stripHtml(match[2] || '').replace(/\s+/g, ' ').trim();
    if (!title) continue;

    const preview = stripHtml(html.slice(Math.max(0, match.index - 200), Math.min(html.length, match.index + 500)))
      .replace(/\s+/g, ' ')
      .trim();
    if (!keywordMatchByTitle([title, preview].filter(Boolean).join(' | '), keyword)) continue;

    const detailUrl = resolveAbsoluteUrl(XDPAN_BASE_URL, href);
    const key = `${detailUrl}|${title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({
      title,
      detailUrl,
      preview,
    });
  }

  return candidates.slice(0, XDPAN_MAX_ITEMS);
}

async function providerXdpan(keyword, cloudTypes) {
  let searchHtml = '';
  try {
    searchHtml = await fetchTextWithInit(
      `${XDPAN_BASE_URL}/search?page=1&k=${encodeURIComponent(keyword)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${XDPAN_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      XDPAN_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'xdpan', items: [], errors: [formatError(err)] };
  }

  const candidates = parseXdpanSearchCandidates(searchHtml, keyword);
  if (!candidates.length) return { name: 'xdpan', items: [], errors: [] };

  const rows = await mapLimit(candidates, XDPAN_DETAIL_CONCURRENCY, async (candidate) => {
    const detailHtml = await fetchTextWithInit(
      candidate.detailUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${XDPAN_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      XDPAN_TIMEOUT_MS,
    );

    const urls = Array.from(new Set(extractUrlCandidates(detailHtml))).filter(Boolean);
    if (!urls.length) return [];

    const detailText = stripHtml(detailHtml).replace(/\s+/g, ' ').trim();
    const password = extractPassword(detailHtml);
    const datetime = toISODate(
      (detailHtml.match(/(?:时间|日期)[:：]\s*(\d{4}-\d{1,2}-\d{1,2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?)/i) || [])[1] || '',
      new Date().toISOString(),
    );
    const note = [candidate.title, detailText.slice(0, 160)].filter(Boolean).join(' | ') || candidate.title;

    return urls.map((url) => {
      const driveType = detectDriveType(url);
      if (!driveType) return null;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;
      return {
        drive_type: driveType,
        url,
        password: password || extractPassword(url),
        note,
        source: 'plugin:xdpan',
        datetime,
      };
    }).filter(Boolean);
  });

  const items = [];
  const errors = [];

  rows.forEach((row, idx) => {
    if (!row) return;
    if (row.error) {
      errors.push(`detail=${candidates[idx]?.detailUrl || idx}: ${String(row.error)}`);
      return;
    }
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'xdpan', items, errors };
}

function parseXinjucSearchCandidates(htmlText, keyword) {
  const html = String(htmlText || '');
  const candidates = [];
  const seen = new Set();
  const articleRegex = /<article[^>]+class="[^"]*post-item[^"]*"[\s\S]*?<\/article>/gi;
  const articles = html.match(articleRegex) || [];

  articles.forEach((articleHtml) => {
    if (candidates.length >= XINJUC_MAX_ITEMS) return;
    const href = normalizeUrl((articleHtml.match(/<a[^>]+href="([^"]+\.html)"/i) || [])[1] || '');
    const title = stripHtml((articleHtml.match(/<h5[^>]*class="[^"]*post-title[^"]*"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!href || !title) return;
    if (!keywordMatchByTitle(title, keyword)) return;
    const detailUrl = resolveAbsoluteUrl(XINJUC_BASE_URL, href);
    if (seen.has(detailUrl)) return;
    seen.add(detailUrl);
    candidates.push({ title, detailUrl });
  });

  return candidates;
}

async function providerXinjuc(keyword, cloudTypes) {
  let searchHtml = '';
  try {
    searchHtml = await fetchTextWithInit(
      `${XINJUC_BASE_URL}/?s=${encodeURIComponent(keyword)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: XINJUC_BASE_URL,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      XINJUC_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'xinjuc', items: [], errors: [formatError(err)] };
  }

  const candidates = parseXinjucSearchCandidates(searchHtml, keyword);
  if (!candidates.length) return { name: 'xinjuc', items: [], errors: [] };

  const rows = await mapLimit(candidates, XINJUC_DETAIL_CONCURRENCY, async (candidate) => {
    const detailHtml = await fetchTextWithInit(
      candidate.detailUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: XINJUC_BASE_URL,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
        },
      },
      XINJUC_TIMEOUT_MS,
    );

    const contentText = stripHtml(detailHtml).replace(/\s+/g, ' ').trim();
    const urls = Array.from(new Set(extractUrlCandidates(detailHtml))).filter(Boolean);
    const password = extractPassword(detailHtml);
    const datetime = toISODate(
      (detailHtml.match(/(\d{4}-\d{1,2}-\d{1,2})\s*更新/i) || [])[1] || '',
      new Date().toISOString(),
    );
    const note = [candidate.title, contentText.slice(0, 160)].filter(Boolean).join(' | ') || candidate.title;

    return urls.map((url) => {
      const driveType = detectDriveType(url);
      if (!driveType) return null;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;
      return {
        drive_type: driveType,
        url,
        password: password || extractPassword(url),
        note,
        source: 'plugin:xinjuc',
        datetime,
      };
    }).filter(Boolean);
  });

  const items = [];
  const errors = [];
  rows.forEach((row, idx) => {
    if (!row) return;
    if (row.error) {
      errors.push(`detail=${candidates[idx]?.detailUrl || idx}: ${String(row.error)}`);
      return;
    }
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'xinjuc', items, errors };
}

function parseHdmoliSearchCandidates(htmlText, keyword) {
  const html = String(htmlText || '');
  const candidates = [];
  const seen = new Set();
  const blockRegex = /<li[^>]+class="[^"]*active[^"]*clearfix[^"]*"[\s\S]*?<\/li>/gi;
  const blocks = html.match(blockRegex) || [];

  blocks.forEach((blockHtml) => {
    if (candidates.length >= HDMOLI_MAX_ITEMS) return;
    const href = normalizeUrl((blockHtml.match(/<h4[^>]+class="[^"]*title[^"]*"[\s\S]*?<a[^>]+href="([^"]+)"/i) || [])[1] || '');
    const title = stripHtml((blockHtml.match(/<h4[^>]+class="[^"]*title[^"]*"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!href || !title) return;
    const summary = stripHtml(blockHtml).replace(/\s+/g, ' ').trim();
    if (!keywordMatchByTitle([title, summary].filter(Boolean).join(' | '), keyword)) return;
    const detailUrl = resolveAbsoluteUrl(HDMOLI_BASE_URL, href);
    if (seen.has(detailUrl)) return;
    seen.add(detailUrl);
    candidates.push({ title, detailUrl, summary });
  });

  return candidates;
}

async function providerHdmoli(keyword, cloudTypes) {
  let searchHtml = '';
  try {
    searchHtml = await fetchTextWithInit(
      `${HDMOLI_BASE_URL}/search.php?searchkey=${encodeURIComponent(keyword)}&submit=`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${HDMOLI_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138 Safari/537.36',
        },
      },
      HDMOLI_TIMEOUT_MS,
    );
  } catch (err) {
    return { name: 'hdmoli', items: [], errors: [formatError(err)] };
  }

  const candidates = parseHdmoliSearchCandidates(searchHtml, keyword);
  if (!candidates.length) return { name: 'hdmoli', items: [], errors: [] };

  const rows = await mapLimit(candidates, HDMOLI_DETAIL_CONCURRENCY, async (candidate) => {
    const detailHtml = await fetchTextWithInit(
      candidate.detailUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${HDMOLI_BASE_URL}/`,
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138 Safari/537.36',
        },
      },
      HDMOLI_TIMEOUT_MS,
    );

    const detailText = stripHtml(detailHtml).replace(/\s+/g, ' ').trim();
    const urls = Array.from(new Set(extractUrlCandidates(detailHtml))).filter(Boolean);
    const note = [candidate.title, detailText.slice(0, 160)].filter(Boolean).join(' | ') || candidate.title;

    return urls.map((url) => {
      const driveType = detectDriveType(url);
      if (!driveType) return null;
      if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return null;
      return {
        drive_type: driveType,
        url,
        password: extractPassword(url),
        note,
        source: 'plugin:hdmoli',
        datetime: new Date().toISOString(),
      };
    }).filter(Boolean);
  });

  const items = [];
  const errors = [];
  rows.forEach((row, idx) => {
    if (!row) return;
    if (row.error) {
      errors.push(`detail=${candidates[idx]?.detailUrl || idx}: ${String(row.error)}`);
      return;
    }
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'hdmoli', items, errors };
}

async function searchGyingWithSession(session, keyword, cloudTypes) {
  const runOnce = async (activeSession) => {
    const searchUrl = `https://www.gying.net/s/2-0--1/${encodeURIComponent(keyword)}`;
    const searchResp = await gyingRequest(searchUrl, {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Referer: 'https://www.gying.net/',
      },
    }, activeSession.jar);

    if (searchResp.status === 403) throw new Error('GYING_403');
    if (gyingNeedsLogin(searchResp.body)) throw new Error('GYING_NEED_LOGIN');

    const searchData = parseGyingSearchData(searchResp.body);
    if (!searchData || !searchData.l) return [];

    const titles = Array.isArray(searchData.l.title) ? searchData.l.title : [];
    const ids = Array.isArray(searchData.l.i) ? searchData.l.i : [];
    const types = Array.isArray(searchData.l.d) ? searchData.l.d : [];
    const years = Array.isArray(searchData.l.year) ? searchData.l.year : [];
    const info = Array.isArray(searchData.l.info) ? searchData.l.info : [];
    const keywordLower = String(keyword || '').toLowerCase();

    const indexes = [];
    for (let i = 0; i < ids.length; i += 1) {
      if (!ids[i] || !types[i]) continue;
      const title = String(titles[i] || '');
      if (keywordLower && title && !title.toLowerCase().includes(keywordLower)) continue;
      indexes.push(i);
      if (indexes.length >= GYING_MAX_DETAILS) break;
    }

    if (!indexes.length) return [];

    const details = await mapLimit(indexes, GYING_DETAIL_CONCURRENCY, async (idx) => {
      const detailUrl = `https://www.gying.net/res/downurl/${encodeURIComponent(types[idx])}/${encodeURIComponent(ids[idx])}`;
      const detailResp = await gyingRequest(detailUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/plain, */*',
          Referer: searchUrl,
        },
      }, activeSession.jar);

      if (detailResp.status === 403) throw new Error('GYING_403');
      let detail;
      try {
        detail = JSON.parse(detailResp.body || '{}');
      } catch (err) {
        throw new Error('GYING_DETAIL_JSON_INVALID');
      }
      if (Number(detail?.code) === 403) throw new Error('GYING_403');

      const rawUrls = Array.isArray(detail?.panlist?.url) ? detail.panlist.url : [];
      const rawPasswords = Array.isArray(detail?.panlist?.p) ? detail.panlist.p : [];
      const rawTimes = Array.isArray(detail?.panlist?.time) ? detail.panlist.time : [];
      const dedup = new Set();
      const out = [];

      rawUrls.forEach((rawUrl, linkIdx) => {
        const url = normalizeGyingLink(rawUrl);
        if (!url || dedup.has(url)) return;
        dedup.add(url);

        const driveType = detectDriveType(url);
        if (!driveType) return;
        if (cloudTypes && cloudTypes.length && !cloudTypes.includes(driveType)) return;

        const year = Number(years[idx]) > 0 ? `（${Number(years[idx])}）` : '';
        const title = `${stripHtml(titles[idx] || keyword || '未命名资源')}${year}`.trim();
        const noteParts = [title, stripHtml(info[idx] || '')].filter(Boolean);
        const note = noteParts.join(' | ') || title || '未命名资源';
        if (!keywordMatchByTitle(note, keyword)) return;

        const pwd = String(rawPasswords[linkIdx] || '').trim() || extractPassword(url);
        out.push({
          drive_type: driveType,
          url,
          password: pwd,
          note,
          source: `plugin:gying:${activeSession.masked}`,
          datetime: parseGyingRelativeTime(rawTimes[linkIdx] || ''),
        });
      });

      return out;
    });

    const items = [];
    details.forEach((row) => {
      if (!row) return;
      if (row.error) {
        if (String(row.error).includes('GYING_403')) {
          throw new Error('GYING_403');
        }
        return;
      }
      if (Array.isArray(row)) items.push(...row);
    });
    return items;
  };

  try {
    return await runOnce(session);
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    if (msg.includes('GYING_403') || msg.includes('GYING_NEED_LOGIN')) {
      const relogin = await ensureGyingSession({ username: session.username, password: session.password, masked: session.masked }, true);
      return runOnce(relogin);
    }
    throw err;
  }
}

async function providerGying(keyword, cloudTypes) {
  const accounts = loadGyingAccounts();
  if (!accounts.length) return { name: 'gying', items: [] };

  const errors = [];
  const sessionRows = await mapLimit(accounts, GYING_LOGIN_CONCURRENCY, async (account) => {
    try {
      return await ensureGyingSession(account, false);
    } catch (err) {
      return { error: `login(${account.masked}): ${String(err && err.message ? err.message : err)}` };
    }
  });

  const sessions = [];
  sessionRows.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(String(row.error));
      return;
    }
    sessions.push(row);
  });

  if (!sessions.length) return { name: 'gying', items: [], errors };

  const searchRows = await mapLimit(sessions, GYING_USER_CONCURRENCY, async (session) => {
    const withSecret = {
      ...session,
      password: accounts.find((a) => a.username === session.username)?.password || '',
    };
    return searchGyingWithSession(withSecret, keyword, cloudTypes);
  });

  const items = [];
  searchRows.forEach((row) => {
    if (!row) return;
    if (row.error) {
      errors.push(String(row.error));
      return;
    }
    if (Array.isArray(row)) items.push(...row);
  });

  return { name: 'gying', items, errors };
}

function mergeItems(items) {
  const dedup = new Map();
  (items || []).forEach((it) => {
    if (!it || !it.url || !it.drive_type) return;
    const key = `${it.drive_type}|${it.url}`;
    const prev = dedup.get(key);
    if (!prev) {
      dedup.set(key, it);
      return;
    }
    const prevTs = Date.parse(prev.datetime || '');
    const nextTs = Date.parse(it.datetime || '');
    if (!Number.isNaN(nextTs) && (Number.isNaN(prevTs) || nextTs > prevTs)) {
      dedup.set(key, it);
    }
  });

  return Array.from(dedup.values());
}

function toMergedByType(items) {
  const normalizeSourceForClient = (source) => {
    const raw = String(source || '');
    if (raw.startsWith('plugin:')) return '';
    return raw;
  };

  const out = {};
  items.forEach((it) => {
    if (!out[it.drive_type]) out[it.drive_type] = [];
    out[it.drive_type].push({
      url: it.url,
      password: it.password || '',
      note: it.note || '未命名资源',
      datetime: it.datetime || new Date().toISOString(),
      source: normalizeSourceForClient(it.source),
    });
  });

  Object.keys(out).forEach((k) => {
    out[k].sort((a, b) => Date.parse(b.datetime || '') - Date.parse(a.datetime || ''));
  });
  return out;
}

async function embeddedSearch(incoming) {
  const startedAt = Date.now();
  const kw = (incoming.searchParams.get('kw') || '').trim();
  if (!kw) {
    return { status: 400, payload: { code: 400, message: 'kw 参数必填' } };
  }

  const stage = parseSearchStage(incoming.searchParams);
  const cloudTypes = parseCloudTypes(incoming.searchParams);
  const cacheKey = makeSearchCacheKey(kw, cloudTypes, stage);
  const cached = getCachedSearchResult(cacheKey);
  if (cached) {
    if (cached?.payload?.data?.meta) {
      cached.payload.data.meta.cache_hit = true;
      cached.payload.data.meta.elapsed_ms = Date.now() - startedAt;
    }
    return cached;
  }

  const canUseRemoteTg = Boolean(TG_LIVE_API_BASE);
  const canUseAnyTg = canUseRemoteTg || TG_ENABLED;
  const localItems = stage === 'tg_live' ? [] : searchLocalIndex(kw, cloudTypes);

  const providers = [];
  const includeDomesticProviders = stage !== 'tg_live';
  const includeTgProviders = stage === 'full' || stage === 'tg_live';

  if (includeDomesticProviders && HAISOU_ENABLED) providers.push({ name: 'haisou', run: () => providerHaisou(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && HUNHEPAN_ENABLED) providers.push({ name: 'hunhepan', run: () => providerHunhepan(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && WANOU_ENABLED) providers.push({ name: 'wanou', run: () => providerWanou(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && QUARK4K_ENABLED) providers.push({ name: 'quark4k', run: () => providerQuark4k(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && PANTA_ENABLED) providers.push({ name: 'panta', run: () => providerPanta(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && MUOU_ENABLED) providers.push({ name: 'muou', run: () => providerMuou(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && PS138039_ENABLED) providers.push({ name: 'ps138039', run: () => providerPs138039(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && SUSU_ENABLED) providers.push({ name: 'susu', run: () => providerSusu(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && JIKEPAN_ENABLED) providers.push({ name: 'jikepan', run: () => providerJikepan(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && QUPANSOU_ENABLED) providers.push({ name: 'qupansou', run: () => providerQupansou(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && GYING_ENABLED) providers.push({ name: 'gying', run: () => providerGying(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && PANSEARCH_ENABLED) providers.push({ name: 'pansearch', run: () => providerPansearch(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && THEPIRATEBAY_ENABLED) providers.push({ name: 'thepiratebay', run: () => providerThePirateBay(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && NYAA_ENABLED) providers.push({ name: 'nyaa', run: () => providerNyaa(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && CLDI_ENABLED) providers.push({ name: 'cldi', run: () => providerCldi(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && PAN666_ENABLED) providers.push({ name: 'pan666', run: () => providerPan666(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && XDPAN_ENABLED) providers.push({ name: 'xdpan', run: () => providerXdpan(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && XINJUC_ENABLED) providers.push({ name: 'xinjuc', run: () => providerXinjuc(kw, cloudTypes) });
  if (includeDomesticProviders && SEARCH_PROVIDER === 'embedded_multi' && HDMOLI_ENABLED) providers.push({ name: 'hdmoli', run: () => providerHdmoli(kw, cloudTypes) });
  if (SEARCH_PROVIDER === 'embedded_multi' && includeTgProviders && canUseRemoteTg) {
    providers.push({ name: 'tg', run: () => providerTGRemote(kw, cloudTypes, stage === 'full' ? 'tg_live' : stage) });
  } else if (SEARCH_PROVIDER === 'embedded_multi' && includeTgProviders && TG_ENABLED) {
    providers.push({ name: 'tg', run: () => providerTG(kw, cloudTypes) });
  }

  const onlineResults = [];
  const providerErrors = [];
  const providerStats = {};

  if (providers.length) {
    const settled = await Promise.allSettled(
      providers.map(({ name, run }) => runProviderWithTimeout(name, run, EMBEDDED_PROVIDER_TIMEOUT_MS)),
    );
    settled.forEach((r, idx) => {
      const providerName = providers[idx]?.name || 'unknown';
      if (r.status === 'fulfilled') {
        const data = r.value;
        const count = Array.isArray(data.items) ? data.items.length : 0;
        if (count) onlineResults.push(...data.items);
        providerStats[providerName] = {
          count,
          errors: Array.isArray(data.errors) ? data.errors.slice(0, 2) : [],
        };
        if (Array.isArray(data.errors) && data.errors.length) {
          providerErrors.push({ provider: data.name || providerName, errors: data.errors.slice(0, 2) });
        }
      } else {
        providerStats[providerName] = {
          count: 0,
          errors: [String(r.reason && r.reason.message ? r.reason.message : r.reason)],
        };
        providerErrors.push({ provider: providerName, errors: [String(r.reason && r.reason.message ? r.reason.message : r.reason)] });
      }
    });
  }

  const mergedItems = mergeItems([...onlineResults, ...localItems]);

  if (onlineResults.length) upsertLocalIndex(onlineResults);

  if (!mergedItems.length && providers.length && providerErrors.length >= providers.length) {
    return {
      status: 502,
      payload: {
        code: 502,
        message: '网盘搜索上游不可用（embedded）',
        data: {
          keyword: kw,
          cloud_types: cloudTypes,
          provider_errors: providerErrors,
        },
      },
    };
  }

  const mergedByType = toMergedByType(mergedItems);
  const total = Object.values(mergedByType).reduce((sum, list) => sum + list.length, 0);
  const pendingSources = stage === 'fast' && canUseAnyTg ? ['tg_live'] : [];

  const result = {
    status: 200,
    payload: {
      code: 0,
      message: 'success',
      data: {
        total,
        merged_by_type: mergedByType,
        meta: {
          stage,
          search_provider: SEARCH_PROVIDER,
          online_count: onlineResults.length,
          local_cache_count: localItems.length,
          cache_hit: false,
          has_more: pendingSources.length > 0,
          pending_sources: pendingSources,
          is_incremental: stage === 'tg_live',
          elapsed_ms: Date.now() - startedAt,
          provider_stats: providerStats,
          provider_errors: providerErrors,
        },
      },
    },
  };

  setCachedSearchResult(cacheKey, result);
  return result;
}

async function proxyPansouSearch(incoming) {
  const target = `${PANSOU_API_BASE}/api/search${incoming.search}`;
  const upstream = await fetch(target, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const body = await upstream.text();
  return {
    status: upstream.status,
    payload: JSON.parse(body),
  };
}

async function handleSearch(req, res) {
  try {
    const incoming = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let result;
    if (SEARCH_PROVIDER === 'pansou_proxy') {
      result = await proxyPansouSearch(incoming);
    } else {
      result = await embeddedSearch(incoming);
    }
    writeJson(res, result.status, result.payload);
  } catch (err) {
    writeJson(res, 502, {
      code: 502,
      message: `网盘搜索失败: ${String(err && err.message ? err.message : err)}`,
    });
  }
}

function handleLatestResources(req, res) {
  try {
    const incoming = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const dateKey = normalizeDateParam(incoming.searchParams.get('date'));
    const limit = parsePositiveInt(
      incoming.searchParams.get('limit'),
      LATEST_RESOURCES_DEFAULT_LIMIT,
      1,
      200,
    );
    const cloudTypes = parseCloudTypes(incoming.searchParams);
    const latest = getLatestResources({ dateKey, limit, cloudTypes });

    writeJson(res, 200, {
      code: 0,
      message: 'success',
      data: {
        total: latest.total,
        total_items: latest.total_items,
        total_groups: latest.total_groups,
        groups: latest.groups,
        items: latest.items,
        meta: {
          date: dateKey,
          timezone: LATEST_RESOURCES_TIMEZONE,
          source: LATEST_RESOURCES_SOURCE,
          limit,
          cloud_types: cloudTypes,
          local_index_path: LOCAL_INDEX_PATH,
          local_index_updated_at: localIndexUpdatedAt,
        },
      },
    });
  } catch (err) {
    writeJson(res, 502, {
      code: 502,
      message: `今日新增资源读取失败: ${String(err && err.message ? err.message : err)}`,
    });
  }
}

function handleVisit(req, res) {
  if (req.method === 'OPTIONS') {
    writeNoContent(res);
    return;
  }
  if (req.method === 'GET') {
    writeJson(res, 200, makeVisitPayload(loadVisitStats()));
    return;
  }
  if (req.method === 'POST') {
    writeJson(res, 200, makeVisitPayload(recordVisit()));
    return;
  }
  writeJson(res, 405, {
    code: 405,
    message: 'method not allowed',
  });
}

function serveStatic(req, res) {
  let reqPath = decodeURIComponent(req.url.split('?')[0] || '/');
  if (reqPath === '/') reqPath = '/index.html';

  const filePath = safeJoin(ROOT, reqPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      const notFound = path.join(ROOT, '404.html');
      if (fs.existsSync(notFound)) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync(notFound));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const ct = CONTENT_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-cache' });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const pathname = (req.url || '').split('?')[0];
  if (req.method === 'OPTIONS' && pathname.startsWith('/api/')) {
    writeNoContent(res);
    return;
  }
  if (pathname === '/api/search') {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp, 'search', RATE_LIMIT_SEARCH_RPM)) {
      writeJson(res, 429, { code: 429, message: '请求过于频繁，请稍后再试' });
      return;
    }
    await handleSearch(req, res);
    return;
  }

  if (pathname === '/api/latest-resources') {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp, 'latest_resources', RATE_LIMIT_SEARCH_RPM)) {
      writeJson(res, 429, { code: 429, message: '请求过于频繁，请稍后再试' });
      return;
    }
    handleLatestResources(req, res);
    return;
  }

  if (pathname === '/api/visit') {
    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp, 'visit', RATE_LIMIT_VISIT_RPM)) {
      writeJson(res, 429, { code: 429, message: '请求过于频繁' });
      return;
    }
    handleVisit(req, res);
    return;
  }

  if (pathname === '/api/health') {
    ensureLocalIndexLoaded();
    const visitStats = loadVisitStats();
    writeJson(res, 200, {
      code: 0,
      message: 'ok',
      data: {
        app: 'movie-navigation',
        search_provider: SEARCH_PROVIDER,
        haisou_enabled: HAISOU_ENABLED,
        tg_enabled: TG_ENABLED,
        hunhepan_enabled: HUNHEPAN_ENABLED,
        wanou_enabled: WANOU_ENABLED,
        quark4k_enabled: QUARK4K_ENABLED,
        panta_enabled: PANTA_ENABLED,
        muou_enabled: MUOU_ENABLED,
        ps138039_enabled: PS138039_ENABLED,
        susu_enabled: SUSU_ENABLED,
        jikepan_enabled: JIKEPAN_ENABLED,
        qupansou_enabled: QUPANSOU_ENABLED,
        gying_enabled: GYING_ENABLED,
        pansearch_enabled: PANSEARCH_ENABLED,
        thepiratebay_enabled: THEPIRATEBAY_ENABLED,
        nyaa_enabled: NYAA_ENABLED,
        cldi_enabled: CLDI_ENABLED,
        pan666_enabled: PAN666_ENABLED,
        xdpan_enabled: XDPAN_ENABLED,
        xinjuc_enabled: XINJUC_ENABLED,
        hdmoli_enabled: HDMOLI_ENABLED,
        tg_live_api_enabled: Boolean(TG_LIVE_API_BASE),
        embedded_provider_timeout_ms: EMBEDDED_PROVIDER_TIMEOUT_MS,
        tg_channels: TG_CHANNELS.length,
        hunhepan_apis: HUNHEPAN_APIS.length,
        gying_accounts: loadGyingAccounts().length,
        local_index_path: LOCAL_INDEX_PATH,
        local_index_size: Array.isArray(localIndex) ? localIndex.length : 0,
        visit_stats_path: VISIT_STATS_PATH,
        visit_total: visitStats.total,
        search_cache: {
          ttl_ms: SEARCH_RESULT_CACHE_TTL_MS,
          size: searchResultCache.size,
          max: SEARCH_RESULT_CACHE_MAX,
        },
      },
    });
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  ensureLocalIndexLoaded();
  console.log(`[server] movie-navigation 已启动: http://localhost:${PORT}`);
  if (PANSEARCH_ENABLED) {
    refreshPansearchBuildIdInBackground();
    if (PANSEARCH_BUILDID_REFRESH_MS > 0) {
      setInterval(() => {
        refreshPansearchBuildIdInBackground();
      }, PANSEARCH_BUILDID_REFRESH_MS).unref();
    }
  }
  if (SEARCH_PROVIDER === 'pansou_proxy') {
    console.log(`[server] 搜索模式: pansou_proxy -> ${PANSOU_API_BASE}/api/search`);
  } else {
    console.log(`[server] 搜索模式: ${SEARCH_PROVIDER}`);
    console.log(`[server] 内置源: haisou=${HAISOU_ENABLED}, tg=${TG_ENABLED ? `on(${TG_CHANNELS.length})` : 'off'}, tg_live_api=${TG_LIVE_API_BASE || 'off'}, hunhepan=${HUNHEPAN_ENABLED ? `on(${HUNHEPAN_APIS.length})` : 'off'}, wanou=${WANOU_ENABLED}, quark4k=${QUARK4K_ENABLED}, panta=${PANTA_ENABLED}, muou=${MUOU_ENABLED}, ps138039=${PS138039_ENABLED}, susu=${SUSU_ENABLED}, jikepan=${JIKEPAN_ENABLED}, qupansou=${QUPANSOU_ENABLED}, gying=${GYING_ENABLED ? `on(${loadGyingAccounts().length})` : 'off'}, pansearch=${PANSEARCH_ENABLED}, thepiratebay=${THEPIRATEBAY_ENABLED}, nyaa=${NYAA_ENABLED}, cldi=${CLDI_ENABLED}, pan666=${PAN666_ENABLED}, xdpan=${XDPAN_ENABLED}, xinjuc=${XINJUC_ENABLED}, hdmoli=${HDMOLI_ENABLED}, local_index=${LOCAL_INDEX_PATH}`);
    console.log(`[server] 加速参数: provider_timeout=${EMBEDDED_PROVIDER_TIMEOUT_MS}ms, result_cache_ttl=${SEARCH_RESULT_CACHE_TTL_MS}ms, result_cache_max=${SEARCH_RESULT_CACHE_MAX}`);
  }
});
