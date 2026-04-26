/* ============================================
   极映空间 – Shared Scripts
   ============================================ */

function safeGetStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch (_) {
        return null;
    }
}

function safeSetStorage(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (_) {
        // Ignore storage write failures (e.g. privacy mode / blocked storage).
    }
}

/* ---------- Theme Toggle ---------- */
(function () {
    const saved = safeGetStorage('theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
})();

function updateThemeToggleVisual(btn, isDark) {
    if (!btn) return;
    const icon = btn.querySelector('.theme-toggle-icon');
    if (icon) {
        icon.src = isDark ? 'assets/icons/ui-theme-sun.svg' : 'assets/icons/ui-theme-moon.svg';
        return;
    }
    btn.textContent = isDark ? '☀' : '☾';
}

function toggleTheme() {
    const html = document.documentElement;
    const current = html.getAttribute('data-theme');
    const isDark = current === 'dark' ||
        (!current && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = isDark ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    safeSetStorage('theme', next);

    const toggleBtn = document.querySelector('.theme-toggle');
    updateThemeToggleVisual(toggleBtn, next === 'dark');
}

function initThemeIcon() {
    const saved = safeGetStorage('theme');
    const isDark = saved === 'dark' ||
        (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const btn = document.querySelector('.theme-toggle');
    updateThemeToggleVisual(btn, isDark);
}

function initLocalSearch() {
    const input = document.getElementById('site-search');
    if (!input) return;

    const counter = document.getElementById('search-count');
    const cards = document.querySelectorAll('.resource-card');
    const hubCards = document.querySelectorAll('.hub-card');
    const allCards = cards.length ? cards : hubCards;

    input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;

        allCards.forEach(card => {
            const text = card.textContent.toLowerCase();
            const match = !q || text.includes(q);

            if (match) {
                card.classList.remove('search-hidden');
                shown++;
            } else {
                card.classList.add('search-hidden');
            }
        });

        if (counter) {
            if (q) {
                counter.textContent = shown > 0 ? `找到 ${shown} 个结果` : '未找到匹配结果';
            } else {
                counter.textContent = '';
            }
        }
    });
}

function normalizePanSource(source) {
    if (!source) return '';
    if (source.startsWith('plugin:')) return '';
    if (source.startsWith('tg:')) return `TG · ${source.replace('tg:', '')}`;
    return source;
}

function buildPanSearchEndpoint(keyword, driveTypes, stage = '') {
    const baseRaw = (window.PAN_SEARCH_API_BASE || safeGetStorage('pan_search_api_base') || '/api').trim();
    const base = baseRaw.replace(/\/+$/, '');
    const params = new URLSearchParams({
        kw: keyword,
        src: 'all',
        res: 'merge'
    });

    const selectedTypes = Array.isArray(driveTypes)
        ? driveTypes.map((v) => String(v || '').trim()).filter(Boolean)
        : [];
    if (selectedTypes.length) {
        params.set('cloud_types', selectedTypes.join(','));
    }
    if (stage) {
        params.set('stage', stage);
    }

    const searchPath = base.endsWith('/api') ? `${base}/search` : `${base}/api/search`;
    return `${searchPath}?${params.toString()}`;
}

function getPanSearchPath() {
    const baseRaw = (window.PAN_SEARCH_API_BASE || safeGetStorage('pan_search_api_base') || '/api').trim();
    const base = baseRaw.replace(/\/+$/, '');
    return base.endsWith('/api') ? `${base}/search` : `${base}/api/search`;
}

function getLatestResourcesEndpoint(limit = 60) {
    const baseRaw = (window.PAN_SEARCH_API_BASE || safeGetStorage('pan_search_api_base') || '/api').trim();
    const base = baseRaw.replace(/\/+$/, '');
    const latestPath = base.endsWith('/api') ? `${base}/latest-resources` : `${base}/api/latest-resources`;
    const params = new URLSearchParams({ range: 'today', limit: String(limit) });
    return `${latestPath}?${params.toString()}`;
}

function initLatestPanResources() {
    const section = document.getElementById('latest-pan-resources');
    const summaryNode = document.getElementById('latest-pan-summary');
    const listNode = document.getElementById('latest-pan-list');
    const moreBtn = document.getElementById('latest-pan-more');
    const detailModal = document.getElementById('latest-pan-detail-modal');
    const detailBackdrop = document.getElementById('latest-pan-detail-backdrop');
    const detailClose = document.getElementById('latest-pan-detail-close');
    const detailTitle = document.getElementById('latest-pan-detail-title');
    const detailSummary = document.getElementById('latest-pan-detail-summary');
    const detailFilters = document.getElementById('latest-pan-detail-filters');
    const detailList = document.getElementById('latest-pan-detail-list');
    if (!section || !summaryNode || !listNode || !moreBtn) return;

    const DRIVE_LABELS = {
        baidu: '百度网盘',
        aliyun: '阿里云盘',
        quark: '夸克网盘',
        tianyi: '天翼云盘',
        uc: 'UC网盘',
        xunlei: '迅雷网盘',
        '115': '115网盘',
        '123': '123网盘',
        mobile: '移动云盘',
        pikpak: 'PikPak',
        magnet: '磁力',
        ed2k: '电驴'
    };
    const INITIAL_COUNT = 12;
    let allGroups = [];
    let expanded = false;
    let activeGroup = null;
    let activeDriveType = 'all';

    const getDriveLabel = (type) => DRIVE_LABELS[String(type || '').trim().toLowerCase()] || '网盘资源';
    const formatTime = (raw) => {
        const dt = new Date(raw || '');
        if (Number.isNaN(dt.getTime())) return '今日';
        return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    };
    const formatSource = (source) => {
        const raw = String(source || '').trim();
        if (raw.startsWith('tg:')) return 'TG';
        if (raw.startsWith('plugin:')) return '插件';
        return raw || '索引';
    };
    const truncate = (text, max = 52) => {
        const value = String(text || '').replace(/\s+/g, ' ').trim();
        if (!value) return '未命名资源';
        return value.length > max ? `${value.slice(0, max)}…` : value;
    };
    const cleanPassword = (password) => {
        const value = String(password || '').trim();
        return /^word$/i.test(value) ? '' : value;
    };
    const cleanLatestText = (value) => String(value || '')
        .replace(/&(?:lrm|rlm);?/gi, ' ')
        .replace(/[\u200e\u200f\u202a-\u202e]/g, ' ')
        .replace(/\b(?:lrm|rlm)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const chineseSeasonToNumber = (value) => {
        const raw = String(value || '').trim();
        if (/^\d+$/.test(raw)) return String(Number(raw));
        const digits = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
        if (raw === '十') return '10';
        const tenMatch = raw.match(/^([一二两三四五六七八九])?十([一二两三四五六七八九])?$/);
        if (tenMatch) {
            const tens = tenMatch[1] ? digits[tenMatch[1]] : 1;
            const ones = tenMatch[2] ? digits[tenMatch[2]] : 0;
            return String(tens * 10 + ones);
        }
        if (raw.length === 1 && digits[raw]) return String(digits[raw]);
        return '';
    };
    const extractFallbackSeasonSuffix = (text) => {
        const value = cleanLatestText(text);
        const special = value.match(/(?:探索季|探案季|特别季|番外季|先导季)/);
        if (special) return special[0];
        const cnSeason = value.match(/第\s*([一二两三四五六七八九十\d]{1,4})\s*季/);
        if (cnSeason) return chineseSeasonToNumber(cnSeason[1]);
        const trailingSeason = value.match(/[\u4e00-\u9fa5]\s*(\d{1,2})(?!\.\d)(?=\s*(?:$|[【\[\(（]|全|更|已|。|,|，))/);
        return trailingSeason ? String(Number(trailingSeason[1])) : '';
    };
    const normalizeKnownLatestTitle = (title, seasonSuffix) => {
        const value = cleanLatestText(title);
        if (/(?:^|\s)(?:明星)?大侦探/.test(value)) {
            const season = value.match(/(?:明星)?大侦探\s*(\d{1,2})/);
            return `大侦探${season ? String(Number(season[1])) : (seasonSuffix || '')}`;
        }
        return value;
    };
    const normalizeFallbackTitle = (note) => {
        let title = cleanLatestText(note);
        title = title
            .replace(/^[^\p{L}\p{N}\u4e00-\u9fa5]+/u, '')
            .replace(/^(?:名称|片名|剧名|动画|动漫|电影|电视剧|资源标题|资源名称|资源描述)\s*[:：|｜]\s*/i, '')
            .replace(/^(?:【|\[)?\s*(?:电视剧|电影|动漫|动画|纪录片|国剧|国产剧|欧美剧|美剧|韩剧|日剧|剧集)\s*(?:】|\])?\s*[:：|｜]?\s*/i, '')
            .replace(/^(?:名称|片名|剧名|资源标题|资源名称)\s+/i, '')
            .replace(/^[A-Z]\s+(?=[\u4e00-\u9fa5])/i, '');
        title = cleanLatestText(title);
        const seasonSuffix = extractFallbackSeasonSuffix(title);
        const bracketMatches = /^[\[【]/.test(title.trim())
            ? Array.from(title.matchAll(/[\[【]\s*([^\]】]{1,60})\s*[\]】]/g))
            : [];
        const bracketTitle = bracketMatches
            .map((match) => String(match[1] || '').replace(/\s+/g, '').trim())
            .find((candidate) => {
                if (!candidate || !/[\u4e00-\u9fa5]/.test(candidate)) return false;
                return !/^(?:欧美剧|国产剧|国剧|电视剧|电影|动漫|动画|韩剧|日剧|美剧|英剧|更\d*集|更新\d*集|更至\d*集|全?\d+.*|英语中字|中字|内封|4k|hdr|web|bd|blu|remux|\d+(?:\.\d+)?g)$/i.test(candidate);
            });
        if (bracketTitle) title = bracketTitle;
        title = title
            .split(/\s*[.。]?\s*(?:描述|简介|导演|主演|上映|更新|豆瓣|TMDB\s*ID|评分|类型|地区|语言)\s*[:：]/i)[0]
            .split(/\s(?:WEB|BluRay|BD|HD|UHD|HDR|REMUX|DV|DDP|Atmos|TMDB|评分|类型|主演|导演)\b/i)[0]
            .split(/\s+(?=(?:4k|8k|1080p|2160p|720p|blu|remux|sdr|hdr|dv|内封|内嵌|外挂|中字|中文字幕|简中|高码率))/i)[0]
            .split(/[|｜]/)[0]
            .split(/\s*\/\s*/)[0]
            .split(/\s[-–—]\s/)[0]
            .split(/[【\[]/)[0]
            .replace(/^(?:电视剧|电影|动漫|动画|纪录片|国剧|国产剧|欧美剧|美剧|韩剧|日剧|剧集)\s+/i, '')
            .replace(/名称\s+/i, '')
            .replace(/&(?:lrm|rlm);?/gi, ' ')
            .replace(/[\u200e\u200f\u202a-\u202e]/g, ' ')
            .replace(/(?:探索季|探案季|特别季|番外季|先导季)$/g, '')
            .replace(/[（(][^）)]*(?:季合集|合集)[^）)]*[）)]/gi, '')
            .replace(/[（(]\s*(?:19|20)\d{2}\s*[）)]/g, '')
            .replace(/\bS\d{1,2}E\d{1,3}\b/gi, '')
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
            .replace(/\b(?:4k|8k|1080p|2160p|720p)\b/gi, '')
            .replace(/[^\p{L}\p{N}\u4e00-\u9fa5\s]+/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        title = normalizeKnownLatestTitle(title, seasonSuffix);
        const leadingChineseAlias = title.match(/^([\u4e00-\u9fa5]{2,12})\s+[\u4e00-\u9fa5]{2,16}之\1/);
        if (leadingChineseAlias) title = leadingChineseAlias[1];
        const latinChineseAlias = title.match(/^[A-Za-z][A-Za-z0-9 .'\-]{1,48}\s+([\u4e00-\u9fa5][\u4e00-\u9fa5\s]{1,30})/);
        if (latinChineseAlias) title = latinChineseAlias[1].replace(/\s+/g, '');
        const compactTitle = title.replace(/\s+/g, '');
        const repeatedCompact = compactTitle.match(/^(.{2,12})(?:探索季|探案季)?\1\d{0,2}$/);
        if (repeatedCompact) title = repeatedCompact[1];
        else if (/^[\u4e00-\u9fa5\s]{2,18}$/.test(title)) title = compactTitle;
        if (seasonSuffix && title && !title.endsWith(seasonSuffix)) {
            title = `${title}${seasonSuffix}`;
        }
        return title || '未命名资源';
    };
    const isDisplayableLatestGroup = (group) => {
        const title = String(group && group.title || '').trim();
        if (!title || /^(?:未命名资源|电视剧|电影|动漫|动画|剧集|国剧|国产剧)$/i.test(title)) return false;
        if (/(?:电影|剧集|动漫|影视|热门影视剧).*合集\s*\d{6,8}/.test(title)) return false;
        return true;
    };
    const normalizeGroupKey = (title) => String(title || '')
        .toLowerCase()
        .replace(/[\s"'“”‘’《》【】\[\]（）(){}<>:：,，.。!！?？\-–—_·•|｜/\\]+/g, '')
        .trim() || 'untitled';
    const normalizeGroup = (group) => {
        const items = Array.isArray(group.items) ? group.items.map((item) => ({
            ...item,
            password: cleanPassword(item.password)
        })) : [];
        const driveCounts = group.drive_counts && typeof group.drive_counts === 'object' ? group.drive_counts : {};
        return {
            id: group.id || normalizeGroupKey(group.title || ''),
            title: group.title || normalizeFallbackTitle(items[0] && items[0].note),
            poster: group.poster || group.cover || '',
            share_count: Number(group.share_count || items.length) || 0,
            drive_counts: driveCounts,
            drive_types: Array.isArray(group.drive_types) ? group.drive_types : Object.keys(driveCounts),
            latest_seen_at: group.latest_seen_at || (items[0] && (items[0].seen_at || items[0].datetime)) || '',
            items
        };
    };
    const buildGroupsFromItems = (items) => {
        const map = new Map();
        (Array.isArray(items) ? items : []).forEach((rawItem) => {
            if (!rawItem || !rawItem.url) return;
            const item = { ...rawItem, password: cleanPassword(rawItem.password) };
            const title = normalizeFallbackTitle(item.note);
            const key = normalizeGroupKey(title);
            const group = map.get(key) || {
                id: key,
                title,
                share_count: 0,
                drive_counts: {},
                drive_types: [],
                latest_seen_at: '',
                items: []
            };
            const driveType = String(item.drive_type || '').trim();
            group.share_count += 1;
            if (driveType) {
                group.drive_counts[driveType] = (group.drive_counts[driveType] || 0) + 1;
                if (!group.drive_types.includes(driveType)) group.drive_types.push(driveType);
            }
            const seenAt = item.seen_at || item.first_seen_at || item.datetime || '';
            if (!group.latest_seen_at || Date.parse(seenAt || '') > Date.parse(group.latest_seen_at || '')) {
                group.latest_seen_at = seenAt;
            }
            group.items.push(item);
            map.set(key, group);
        });
        return Array.from(map.values()).sort((a, b) => Date.parse(b.latest_seen_at || '') - Date.parse(a.latest_seen_at || ''));
    };
    const buildPosterLookup = (payload) => {
        const map = new Map();
        const visit = (value) => {
            if (Array.isArray(value)) {
                value.forEach(visit);
                return;
            }
            if (!value || typeof value !== 'object') return;
            const name = String(value.name || value.title || '').trim();
            const cover = String(value.cover || value.poster || value.src || value.image || '').trim();
            if (name && cover) {
                const key = normalizeGroupKey(name);
                if (key && !map.has(key)) map.set(key, cover);
            }
            Object.values(value).forEach(visit);
        };
        visit(payload);
        return map;
    };
    const attachPoster = (group, posterLookup) => {
        if (!group) return group;
        if (group.poster) return group;
        const poster = posterLookup && posterLookup.get(normalizeGroupKey(group.title));
        return poster ? { ...group, poster } : group;
    };
    const getGeneratedPosterSources = (title) => {
        const cleanTitle = cleanLatestText(title).replace(/\s+/g, '');
        if (!cleanTitle) return [];
        const names = [cleanTitle];
        if (/^大侦探\d+$/.test(cleanTitle)) names.push('明星大侦探');
        const sources = [];
        names.forEach((name) => {
            ['douban', 'tmdb', 'maoyan'].forEach((provider) => {
                sources.push(`posters/${name}_${provider}.webp`);
                sources.push(`posters/${name}_${provider}.jpg`);
            });
        });
        return Array.from(new Set(sources));
    };

    const renderEmpty = (text, isError = false) => {
        listNode.innerHTML = '';
        const empty = document.createElement('div');
        empty.className = isError ? 'latest-pan-empty is-error' : 'latest-pan-empty';
        empty.textContent = text;
        listNode.appendChild(empty);
        moreBtn.hidden = true;
    };

    const renderDetailItems = () => {
        if (!activeGroup || !detailList) return;
        detailList.innerHTML = '';
        const items = activeDriveType === 'all'
            ? activeGroup.items
            : activeGroup.items.filter((item) => String(item.drive_type || '') === activeDriveType);

        if (!items.length) {
            const empty = document.createElement('div');
            empty.className = 'latest-pan-detail-empty';
            empty.textContent = '这个网盘暂时没有可展示的分享';
            detailList.appendChild(empty);
            return;
        }

        items.forEach((item) => {
            const row = document.createElement('article');
            row.className = 'latest-pan-detail-item';

            const meta = document.createElement('div');
            meta.className = 'latest-pan-detail-meta';

            const type = document.createElement('span');
            type.className = 'latest-pan-type';
            type.textContent = getDriveLabel(item.drive_type);

            const time = document.createElement('span');
            time.className = 'latest-pan-time';
            time.textContent = formatTime(item.seen_at || item.first_seen_at || item.datetime);

            const source = document.createElement('span');
            source.className = 'latest-pan-source';
            source.textContent = formatSource(item.source);

            const title = document.createElement('h4');
            title.className = 'latest-pan-detail-item-title';
            title.textContent = truncate(item.note, 86);
            title.title = item.note || '未命名资源';

            const footer = document.createElement('div');
            footer.className = 'latest-pan-detail-footer';

            const password = document.createElement('span');
            password.className = 'latest-pan-password';
            password.textContent = `提取码：${cleanPassword(item.password) || '无'}`;

            const link = document.createElement('a');
            link.className = 'latest-pan-link';
            link.href = item.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = '打开';
            link.title = item.url;

            meta.appendChild(type);
            meta.appendChild(time);
            meta.appendChild(source);
            footer.appendChild(password);
            footer.appendChild(link);
            row.appendChild(meta);
            row.appendChild(title);
            row.appendChild(footer);
            detailList.appendChild(row);
        });
    };

    const renderDetailFilters = () => {
        if (!activeGroup || !detailFilters) return;
        detailFilters.innerHTML = '';
        const options = [
            ['all', `全部 ${activeGroup.share_count || activeGroup.items.length}`],
            ...Object.entries(activeGroup.drive_counts || {})
                .sort((a, b) => b[1] - a[1])
                .map(([driveType, count]) => [driveType, `${getDriveLabel(driveType)} ${count}`])
        ];

        options.forEach(([driveType, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = driveType === activeDriveType ? 'latest-pan-detail-filter is-active' : 'latest-pan-detail-filter';
            button.textContent = label;
            button.addEventListener('click', () => {
                activeDriveType = driveType;
                renderDetailFilters();
                renderDetailItems();
            });
            detailFilters.appendChild(button);
        });
    };

    const closeDetail = () => {
        if (!detailModal) return;
        detailModal.hidden = true;
        document.body.classList.remove('latest-pan-detail-open');
        activeGroup = null;
        activeDriveType = 'all';
    };

    const openDetail = (group) => {
        if (!detailModal || !detailTitle || !detailSummary || !detailFilters || !detailList) return;
        activeGroup = group;
        activeDriveType = 'all';
        detailTitle.textContent = group.title || '资源详情';
        const driveCount = Object.keys(group.drive_counts || {}).length;
        detailSummary.textContent = `今天新增 ${group.share_count || group.items.length} 个分享，覆盖 ${driveCount || 1} 个网盘`;
        renderDetailFilters();
        renderDetailItems();
        detailModal.hidden = false;
        document.body.classList.add('latest-pan-detail-open');
    };

    const render = () => {
        listNode.innerHTML = '';
        const visibleGroups = expanded ? allGroups : allGroups.slice(0, INITIAL_COUNT);
        visibleGroups.forEach((group) => {
            const card = document.createElement('article');
            card.className = 'latest-pan-card';
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('aria-label', `查看 ${group.title} 的网盘分享`);

            const poster = document.createElement('div');
            poster.className = 'latest-pan-poster';
            const renderPosterFallback = () => {
                poster.innerHTML = '';
                const fallback = document.createElement('div');
                fallback.className = 'latest-pan-poster-fallback';
                fallback.textContent = truncate(group.title, 6);
                poster.appendChild(fallback);
            };
            if (group.poster) {
                const img = document.createElement('img');
                img.alt = `${group.title || '作品'}海报`;
                img.loading = 'lazy';
                img.decoding = 'async';
                applyImageSourceChain(
                    img,
                    [
                        ...resolveRankingCover(group.poster, { includeGlobalFallback: false }),
                        ...getGeneratedPosterSources(group.title)
                    ],
                    { onExhausted: renderPosterFallback }
                );
                poster.appendChild(img);
            } else {
                const img = document.createElement('img');
                img.alt = `${group.title || '作品'}海报`;
                img.loading = 'lazy';
                img.decoding = 'async';
                applyImageSourceChain(
                    img,
                    getGeneratedPosterSources(group.title),
                    { onExhausted: renderPosterFallback }
                );
                if (img.getAttribute('src')) poster.appendChild(img);
                else renderPosterFallback();
            }

            const body = document.createElement('div');
            body.className = 'latest-pan-card-body';

            const title = document.createElement('h3');
            title.className = 'latest-pan-card-title';
            title.textContent = truncate(group.title, 34);

            const meta = document.createElement('div');
            meta.className = 'latest-pan-card-meta latest-pan-card-meta--group';

            const share = document.createElement('span');
            share.className = 'latest-pan-share-count';
            share.textContent = `${group.share_count || group.items.length} 个分享`;

            const drives = document.createElement('span');
            drives.className = 'latest-pan-drive-count';
            const driveCount = Object.keys(group.drive_counts || {}).length;
            drives.textContent = `${driveCount || 1} 个网盘可选`;

            const time = document.createElement('span');
            time.className = 'latest-pan-time';
            time.textContent = formatTime(group.latest_seen_at);

            const footer = document.createElement('div');
            footer.className = 'latest-pan-card-footer';

            const hint = document.createElement('span');
            hint.className = 'latest-pan-card-hint';
            hint.textContent = '点击选择网盘';

            const arrow = document.createElement('span');
            arrow.className = 'latest-pan-card-arrow';
            arrow.textContent = '›';

            meta.appendChild(share);
            meta.appendChild(drives);
            meta.appendChild(time);
            body.appendChild(title);
            body.appendChild(meta);
            footer.appendChild(hint);
            footer.appendChild(arrow);
            body.appendChild(footer);
            card.appendChild(poster);
            card.appendChild(body);
            card.addEventListener('click', () => openDetail(group));
            card.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openDetail(group);
                }
            });
            listNode.appendChild(card);
        });

        moreBtn.hidden = allGroups.length <= INITIAL_COUNT;
        moreBtn.textContent = expanded ? '收起今日新增' : `查看更多今日新增（${Math.max(0, allGroups.length - INITIAL_COUNT)}）`;
    };

    moreBtn.addEventListener('click', () => {
        expanded = !expanded;
        render();
    });
    if (detailBackdrop) detailBackdrop.addEventListener('click', closeDetail);
    if (detailClose) detailClose.addEventListener('click', closeDetail);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && detailModal && !detailModal.hidden) closeDetail();
    });

    (async () => {
        try {
            const resp = await fetch(getLatestResourcesEndpoint(60), { method: 'GET' });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const payload = await resp.json();
            if (!payload || payload.code !== 0 || !payload.data) {
                throw new Error(payload && payload.message ? payload.message : '响应格式错误');
            }

            allGroups = Array.isArray(payload.data.groups) && payload.data.groups.length
                ? payload.data.groups.map(normalizeGroup)
                : buildGroupsFromItems(payload.data.items);
            const posterPayload = await fetchDailyRankingPayload().catch(() => null);
            const posterLookup = posterPayload ? buildPosterLookup(posterPayload) : new Map();
            allGroups = allGroups.map((group) => attachPoster(group, posterLookup));
            allGroups = allGroups.filter(isDisplayableLatestGroup);
            const totalGroups = allGroups.length;
            const totalItems = allGroups.reduce((sum, group) => sum + (group.share_count || group.items.length), 0);
            summaryNode.textContent = totalGroups > 0 ? `今天已整理 ${totalGroups} 个作品 · ${totalItems} 条分享` : '今天暂未发现新资源';
            if (!allGroups.length) {
                renderEmpty('今天暂未发现新资源，稍后自动同步后会出现在这里');
                return;
            }
            render();
        } catch (_) {
            summaryNode.textContent = '今日新增暂时不可用';
            renderEmpty('今日新增加载失败，请稍后刷新重试', true);
        }
    })();
}

function extractPanItems(searchData, selectedDriveTypes) {
    const merged = (searchData && searchData.merged_by_type) || {};
    const entries = [];
    const selected = new Set(
        Array.isArray(selectedDriveTypes)
            ? selectedDriveTypes.map((v) => String(v || '').trim()).filter(Boolean)
            : []
    );

    const pushByType = (type, links) => {
        if (!Array.isArray(links)) return;
        links.forEach((item) => {
            if (!item || !item.url) return;
            entries.push({
                driveType: type,
                url: item.url,
                password: item.password || '',
                note: item.note || '未命名资源',
                source: normalizePanSource(item.source || ''),
                datetime: item.datetime || ''
            });
        });
    };

    if (selected.size) {
        selected.forEach((type) => {
            if (merged[type]) pushByType(type, merged[type]);
        });
    } else {
        Object.entries(merged).forEach(([type, links]) => pushByType(type, links));
    }

    // 与后端保持一致，按 driveType + url 去重，避免误删不同网盘类型下的同链结果
    const dedupMap = new Map();
    entries.forEach((item) => {
        const key = `${item.driveType || ''}|${item.url}`;
        const prev = dedupMap.get(key);
        if (!prev) {
            dedupMap.set(key, item);
            return;
        }
        const prevTs = Date.parse(prev.datetime || '');
        const nextTs = Date.parse(item.datetime || '');
        if (!Number.isNaN(nextTs) && (Number.isNaN(prevTs) || nextTs > prevTs)) {
            dedupMap.set(key, item);
        }
    });

    return Array.from(dedupMap.values());
}

function mergePanItems(existingItems, nextItems) {
    const dedupMap = new Map();
    const source = [
        ...(Array.isArray(existingItems) ? existingItems : []),
        ...(Array.isArray(nextItems) ? nextItems : []),
    ];

    source.forEach((item) => {
        if (!item || !item.url) return;
        const key = `${item.driveType || ''}|${item.url}`;
        const prev = dedupMap.get(key);
        if (!prev) {
            dedupMap.set(key, item);
            return;
        }
        const prevTs = Date.parse(prev.datetime || '');
        const nextTs = Date.parse(item.datetime || '');
        if (!Number.isNaN(nextTs) && (Number.isNaN(prevTs) || nextTs > prevTs)) {
            dedupMap.set(key, item);
        }
    });

    return Array.from(dedupMap.values());
}

function initPanSearch() {
    const input = document.getElementById('site-search');
    const counter = document.getElementById('search-count');
    const driveFilterNode = document.getElementById('pan-drive-filters');
    const searchBtn = document.getElementById('pan-search-btn');
    const modalNode = document.getElementById('pan-search-modal');
    const modalCloseBtn = document.getElementById('pan-search-modal-close');
    const modalSubtitleNode = document.getElementById('pan-search-modal-subtitle');
    const modalSummaryNode = document.getElementById('pan-search-modal-summary');
    const activeFilterNode = document.getElementById('pan-search-active-filter');
    const resultsNode = document.getElementById('pan-search-results');
    const metaNode = document.getElementById('pan-search-meta');
    const paginationNode = document.getElementById('pan-search-pagination');
    const pageInfoNode = document.getElementById('pan-search-page-info');
    const prevPageBtn = document.getElementById('pan-search-prev');
    const nextPageBtn = document.getElementById('pan-search-next');

    if (!input || !counter || !driveFilterNode || !searchBtn || !modalNode || !modalCloseBtn || !modalSubtitleNode || !modalSummaryNode || !activeFilterNode || !resultsNode || !metaNode || !paginationNode || !pageInfoNode || !prevPageBtn || !nextPageBtn) return;

    const PAGE_SIZE = 10;
    const SEARCH_TIMEOUT_MS = Math.max(
        3000,
        Math.min(
            Number(window.PAN_SEARCH_TIMEOUT_MS || safeGetStorage('pan_search_timeout_ms') || 30000),
            120000
        )
    );
    let allItems = [];
    let currentItems = [];
    let currentPage = 1;
    let isSearching = false;
    let isSupplementing = false;
    let activeSearchController = null;
    let activeSupplementController = null;
    let activeSearchRunId = 0;
    let activeMetaFilterType = 'all';
    let lastKeyword = '';
    let lastDriveTypes = [];
    let suppressStatusUntilNextSearch = false;

    const renderSearchMessage = (text, isError = false) => {
        resultsNode.innerHTML = '';
        const node = document.createElement('div');
        node.className = isError ? 'pan-search-empty is-error' : 'pan-search-empty';
        node.textContent = text;
        resultsNode.appendChild(node);
    };

    const setStatus = (text, force = false) => {
        if (suppressStatusUntilNextSearch && !force) {
            counter.textContent = '';
            return;
        }
        counter.textContent = text || '';
    };

    const setModalHead = (keyword, summary) => {
        modalSubtitleNode.textContent = keyword ? `关键词：${keyword}` : '输入关键词后查看聚合结果';
        modalSummaryNode.textContent = summary || '等待搜索';
    };

    const DRIVE_TYPE_LABELS = {
        baidu: '百度网盘',
        aliyun: '阿里云盘',
        quark: '夸克网盘',
        tianyi: '天翼云盘',
        uc: 'UC网盘',
        xunlei: '迅雷网盘',
        '115': '115网盘',
        '123': '123网盘',
        mobile: '移动云盘',
        pikpak: 'PikPak',
        magnet: '磁力',
        ed2k: '电驴'
    };

    const getDriveTypeLabel = (type) => {
        const key = String(type || '').trim().toLowerCase();
        if (!key) return '全部网盘';
        return DRIVE_TYPE_LABELS[key] || type;
    };

    const driveChips = Array.from(driveFilterNode.querySelectorAll('.pan-drive-chip[data-drive-type]'));
    const selectedDriveTypes = new Set(
        driveChips
            .filter((chip) => chip.classList.contains('is-active'))
            .map((chip) => String(chip.dataset.driveType || '').trim())
            .filter((type) => type && type !== 'all')
    );

    const getSelectedDriveTypes = () => driveChips
        .map((chip) => String(chip.dataset.driveType || '').trim())
        .filter((type) => type && type !== 'all' && selectedDriveTypes.has(type));

    const syncDriveChipUI = () => {
        const allActive = selectedDriveTypes.size === 0;
        driveChips.forEach((chip) => {
            const type = String(chip.dataset.driveType || '').trim();
            const active = type === 'all' ? allActive : selectedDriveTypes.has(type);
            chip.classList.toggle('is-active', active);
            chip.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    };

    const openModal = () => {
        modalNode.hidden = false;
        modalNode.setAttribute('aria-hidden', 'false');
        document.body.classList.add('pan-search-modal-open');
        requestAnimationFrame(() => {
            modalCloseBtn.focus({ preventScroll: true });
        });
    };

    const closeModal = () => {
        suppressStatusUntilNextSearch = true;
        modalNode.hidden = true;
        modalNode.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('pan-search-modal-open');
        setStatus('', true);
        if (activeSearchController) activeSearchController.abort();
        if (activeSupplementController) activeSupplementController.abort();
        requestAnimationFrame(() => {
            input.focus({ preventScroll: true });
        });
    };

    const appendTypeBadge = (type, label, count, active = false) => {
        const badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'pan-search-type-badge';
        if (active) badge.classList.add('is-active');
        badge.dataset.metaFilterType = type;
        badge.setAttribute('aria-pressed', active ? 'true' : 'false');
        badge.textContent = typeof count === 'number' ? `${label} ${count}` : label;
        metaNode.appendChild(badge);
    };

    const renderMeta = (keyword, driveTypes, items, activeFilterType = 'all') => {
        metaNode.innerHTML = '';

        const kwPrefix = document.createElement('span');
        kwPrefix.className = 'pan-meta-prefix';
        kwPrefix.textContent = '关键词：';
        const kwValue = document.createElement('span');
        kwValue.className = 'pan-meta-keyword';
        kwValue.textContent = keyword;

        const sep = document.createElement('span');
        sep.className = 'pan-meta-sep';
        sep.textContent = ' · ';

        const typePrefix = document.createElement('span');
        typePrefix.className = 'pan-meta-prefix';
        typePrefix.textContent = '类型：';

        metaNode.appendChild(kwPrefix);
        metaNode.appendChild(kwValue);
        metaNode.appendChild(sep);
        metaNode.appendChild(typePrefix);

        const normalizedItems = Array.isArray(items) ? items : [];
        const countMap = new Map();
        const discoveredTypes = [];
        normalizedItems.forEach((item) => {
            const type = String(item && item.driveType ? item.driveType : '').trim();
            if (!type) return;
            if (!countMap.has(type)) {
                countMap.set(type, 0);
                discoveredTypes.push(type);
            }
            countMap.set(type, countMap.get(type) + 1);
        });

        const normalizedTypes = Array.isArray(driveTypes) ? driveTypes : [];
        const visibleTypes = normalizedTypes.length ? normalizedTypes : discoveredTypes;

        appendTypeBadge('all', '全部网盘', normalizedItems.length, activeFilterType === 'all');
        visibleTypes.forEach((type) => {
            appendTypeBadge(type, getDriveTypeLabel(type), countMap.get(type) || 0, type === activeFilterType);
        });
    };

    const updateFilteredStatus = () => {
        const suffix = isSupplementing ? '，正在补充 TG 实时结果...' : '';
        if (!allItems.length) {
            setStatus(isSupplementing ? '正在补充 TG 实时结果...' : '未找到匹配结果');
            setModalHead(lastKeyword, isSupplementing ? '快速结果为空，正在补充 TG 实时结果...' : '共 0 条结果');
            activeFilterNode.hidden = true;
            activeFilterNode.textContent = '';
            return;
        }

        if (activeMetaFilterType === 'all') {
            setStatus(`找到 ${allItems.length} 条网盘结果${suffix}`);
            setModalHead(lastKeyword, `共 ${allItems.length} 条结果${isSupplementing ? ' · 正在补充 TG 实时结果...' : ''}`);
            activeFilterNode.hidden = true;
            activeFilterNode.textContent = '';
            return;
        }

        setStatus(`找到 ${currentItems.length} 条${getDriveTypeLabel(activeMetaFilterType)}结果${suffix}`);
        setModalHead(lastKeyword, `${getDriveTypeLabel(activeMetaFilterType)} · ${currentItems.length} 条${isSupplementing ? ' · 正在补充 TG 实时结果...' : ''}`);
        activeFilterNode.hidden = false;
        activeFilterNode.textContent = `当前仅看：${getDriveTypeLabel(activeMetaFilterType)}`;
    };

    const syncCurrentItemsByFilter = () => {
        if (activeMetaFilterType === 'all') {
            currentItems = allItems.slice();
        } else {
            currentItems = allItems.filter((item) => String(item.driveType || '').trim() === activeMetaFilterType);
        }
    };

    const applyMetaFilter = (type, options = {}) => {
        const nextType = String(type || 'all').trim() || 'all';
        const preservePage = Boolean(options.preservePage);
        const prevPage = currentPage;
        activeMetaFilterType = nextType;
        syncCurrentItemsByFilter();
        currentPage = preservePage ? prevPage : 1;
        renderMeta(lastKeyword, lastDriveTypes, allItems, activeMetaFilterType);
        updateFilteredStatus();
        renderCurrentPage();
    };

    const formatDate = (raw) => {
        if (!raw) return '';
        const dt = new Date(raw);
        if (Number.isNaN(dt.getTime())) return '';
        return `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`;
    };

    const truncateTitle = (text, max = 54) => {
        const v = String(text || '').replace(/\s+/g, ' ').trim();
        if (!v) return '未命名资源';
        if (v.length <= max) return v;
        return `${v.slice(0, max)}…`;
    };

    const renderRows = (items) => {
        resultsNode.innerHTML = '';

        if (!items.length) {
            const empty = document.createElement('div');
            empty.className = 'pan-search-empty';
            empty.textContent = '没有找到匹配的网盘资源';
            resultsNode.appendChild(empty);
            return;
        }

        items.forEach((item) => {
            const row = document.createElement('article');
            row.className = 'pan-result-row';

            const left = document.createElement('div');
            left.className = 'pan-result-main';

            const title = document.createElement('h4');
            title.className = 'pan-result-title';
            title.textContent = truncateTitle(item.note || '未命名资源');
            title.title = item.note || '未命名资源';

            const link = document.createElement('a');
            link.className = 'pan-result-link';
            link.href = item.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = item.url;
            link.title = item.url;

            const right = document.createElement('aside');
            right.className = 'pan-result-side';

            const date = document.createElement('span');
            date.className = 'pan-result-date';
            date.textContent = formatDate(item.datetime) || '--';

            const extras = document.createElement('span');
            extras.className = 'pan-result-extras';
            extras.textContent = `提取码：${item.password || '无'}`;

            left.appendChild(title);
            left.appendChild(link);

            right.appendChild(date);
            right.appendChild(extras);

            row.appendChild(left);
            row.appendChild(right);
            resultsNode.appendChild(row);
        });
    };

    const renderPagination = (totalPages) => {
        if (!currentItems.length) {
            paginationNode.hidden = true;
            pageInfoNode.textContent = '';
            prevPageBtn.disabled = true;
            nextPageBtn.disabled = true;
            return;
        }

        paginationNode.hidden = false;
        pageInfoNode.textContent = `第 ${currentPage} / ${totalPages} 页 · 共 ${currentItems.length} 条`;
        prevPageBtn.disabled = currentPage <= 1;
        nextPageBtn.disabled = currentPage >= totalPages;
    };

    const renderCurrentPage = () => {
        const totalPages = Math.max(1, Math.ceil(currentItems.length / PAGE_SIZE));
        currentPage = Math.max(1, Math.min(currentPage, totalPages));
        const start = (currentPage - 1) * PAGE_SIZE;
        const pageItems = currentItems.slice(start, start + PAGE_SIZE);
        renderRows(pageItems);
        renderPagination(totalPages);
        resultsNode.scrollTop = 0;
    };

    const runSupplementSearch = async (keyword, driveTypes, searchRunId) => {
        if (activeSupplementController) {
            activeSupplementController.abort();
        }

        const controller = new AbortController();
        activeSupplementController = controller;
        isSupplementing = true;
        updateFilteredStatus();

        try {
            const endpoint = buildPanSearchEndpoint(keyword, driveTypes, 'tg_live');
            const resp = await fetch(endpoint, { method: 'GET', signal: controller.signal });
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}`);
            }

            const payload = await resp.json();
            if (!payload || payload.code !== 0 || !payload.data) {
                throw new Error(payload && payload.message ? payload.message : '响应格式错误');
            }

            if (searchRunId !== activeSearchRunId || modalNode.hidden) return;

            const items = extractPanItems(payload.data, driveTypes);
            allItems = mergePanItems(allItems, items);
            syncCurrentItemsByFilter();
            renderMeta(lastKeyword, lastDriveTypes, allItems, activeMetaFilterType);
            updateFilteredStatus();
            renderCurrentPage();
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (searchRunId !== activeSearchRunId || modalNode.hidden) return;
            syncCurrentItemsByFilter();
            renderMeta(lastKeyword, lastDriveTypes, allItems, activeMetaFilterType);
            updateFilteredStatus();
        } finally {
            if (activeSupplementController === controller) {
                activeSupplementController = null;
            }
            if (searchRunId === activeSearchRunId) {
                isSupplementing = false;
                updateFilteredStatus();
            }
        }
    };

    const runSearch = async () => {
        if (isSearching) return;
        const keyword = input.value.trim();
        const driveTypes = getSelectedDriveTypes();
        if (!keyword) {
            setStatus('请输入关键词');
            return;
        }

        suppressStatusUntilNextSearch = false;
        activeSearchRunId += 1;
        const searchRunId = activeSearchRunId;
        isSearching = true;
        isSupplementing = false;
        if (activeSupplementController) {
            activeSupplementController.abort();
            activeSupplementController = null;
        }
        searchBtn.disabled = true;
        searchBtn.textContent = '搜索中...';
        setStatus('正在加载快速结果...');
        setModalHead(keyword, '正在加载快速结果...');
        openModal();
        paginationNode.hidden = true;
        metaNode.textContent = '';
        renderSearchMessage('正在拉取结果，请稍候...');

        const controller = new AbortController();
        let didTimeout = false;
        activeSearchController = controller;
        const timeoutId = window.setTimeout(() => {
            didTimeout = true;
            controller.abort();
        }, SEARCH_TIMEOUT_MS);

        try {
            const endpoint = buildPanSearchEndpoint(keyword, driveTypes, 'fast');
            const resp = await fetch(endpoint, { method: 'GET', signal: controller.signal });
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}`);
            }

            const payload = await resp.json();
            if (!payload || payload.code !== 0 || !payload.data) {
                throw new Error(payload && payload.message ? payload.message : '响应格式错误');
            }
            if (searchRunId !== activeSearchRunId) return;

            const items = extractPanItems(payload.data, driveTypes);
            allItems = items;
            lastKeyword = keyword;
            lastDriveTypes = driveTypes.slice();
            applyMetaFilter('all');

            const pendingSources = Array.isArray(payload?.data?.meta?.pending_sources) ? payload.data.meta.pending_sources : [];
            if (pendingSources.includes('tg_live')) {
                runSupplementSearch(keyword, driveTypes, searchRunId);
            }
        } catch (err) {
            allItems = [];
            currentItems = [];
            activeMetaFilterType = 'all';
            isSupplementing = false;
            setStatus('网盘搜索失败，请稍后重试');
            setModalHead(keyword, '请求失败');
            const searchPath = getPanSearchPath();
            const message = err && err.name === 'AbortError'
                ? (didTimeout ? '请求超时，请稍后重试' : '请求已取消')
                : String(err && err.message ? err.message : err);
            metaNode.textContent = `当前接口：${searchPath}`;
            renderSearchMessage(`请求失败：${message}`, true);
            paginationNode.hidden = true;
        } finally {
            window.clearTimeout(timeoutId);
            if (activeSearchController === controller) {
                activeSearchController = null;
            }
            isSearching = false;
            searchBtn.disabled = false;
            searchBtn.textContent = '网盘搜索';
        }
    };

    driveFilterNode.addEventListener('click', (event) => {
        const target = event.target.closest('.pan-drive-chip[data-drive-type]');
        if (!target) return;
        const type = String(target.dataset.driveType || '').trim();
        if (!type) return;

        if (type === 'all') {
            selectedDriveTypes.clear();
            syncDriveChipUI();
            return;
        }

        if (selectedDriveTypes.has(type)) {
            selectedDriveTypes.delete(type);
        } else {
            selectedDriveTypes.add(type);
        }
        syncDriveChipUI();
    });

    modalCloseBtn.addEventListener('click', closeModal);
    modalNode.addEventListener('click', (event) => {
        const target = event.target;
        if (target && target.dataset && target.dataset.modalClose === 'true') {
            closeModal();
            return;
        }
        const filterBadge = target && target.closest ? target.closest('.pan-search-type-badge[data-meta-filter-type]') : null;
        if (filterBadge) {
            applyMetaFilter(filterBadge.dataset.metaFilterType || 'all');
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modalNode.hidden) {
            closeModal();
            return;
        }
        if (event.key === 'Tab' && !modalNode.hidden) {
            const focusable = Array.from(
                modalNode.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
            );
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement;
            if (event.shiftKey) {
                if (active === first || !modalNode.contains(active)) {
                    event.preventDefault();
                    last.focus();
                }
                return;
            }
            if (active === last || !modalNode.contains(active)) {
                event.preventDefault();
                first.focus();
            }
        }
    });

    prevPageBtn.addEventListener('click', () => {
        if (currentPage <= 1) return;
        currentPage -= 1;
        renderCurrentPage();
    });

    nextPageBtn.addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(currentItems.length / PAGE_SIZE));
        if (currentPage >= totalPages) return;
        currentPage += 1;
        renderCurrentPage();
    });

    syncDriveChipUI();
    searchBtn.addEventListener('click', runSearch);
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            runSearch();
        }
    });
}

function initSearch() {
    const page = document.body && document.body.dataset ? document.body.dataset.page : '';
    if (page === 'index') {
        initPanSearch();
        return;
    }
    initLocalSearch();
}


function initCardHoverEffect() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const cards = document.querySelectorAll('.hub-card, .resource-card');
    cards.forEach(card => {
        let rafId = null;
        card.addEventListener('mousemove', e => {
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                card.style.setProperty('--x', `${x}px`);
                card.style.setProperty('--y', `${y}px`);
                rafId = null;
            });
        });
    });
}

function initBackToTop() {
    const btn = document.getElementById('back-to-top');
    if (!btn) return;

    const showOffset = Number(btn.dataset.showOffset) || 300;
    const onScroll = () => btn.classList.toggle('visible', window.scrollY > showOffset);

    window.addEventListener('scroll', onScroll, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    onScroll();
}

function initNavScrollState() {
    const nav = document.querySelector('.nav-bar, .sub-nav');
    if (!nav) return;

    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

function initSubNavOverflowHint() {
    const navInner = document.querySelector('.sub-nav-inner');
    const subNav = document.querySelector('.sub-nav');
    if (!navInner) return;

    const update = () => {
        const hasOverflow = navInner.scrollWidth - navInner.clientWidth > 8;
        navInner.classList.toggle('is-overflowing', hasOverflow);
        if (!hasOverflow) {
            navInner.classList.remove('at-start', 'at-end');
            if (subNav) subNav.classList.remove('nav-scroll-hint');
            return;
        }

        navInner.classList.toggle('at-start', navInner.scrollLeft <= 4);
        navInner.classList.toggle('at-end', navInner.scrollLeft + navInner.clientWidth >= navInner.scrollWidth - 4);
        if (subNav) {
            subNav.classList.toggle('nav-scroll-hint', navInner.scrollLeft <= 4);
        }
    };

    navInner.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    requestAnimationFrame(update);
}

function countCards(pageData) {
    if (!pageData || !Array.isArray(pageData.sections)) return 0;
    return pageData.sections.reduce((sum, section) => {
        const cards = Array.isArray(section.cards) ? section.cards.length : 0;
        return sum + cards;
    }, 0);
}

async function initHomeCounts() {
    const totalNode = document.getElementById('total-site-count');
    const countNodes = document.querySelectorAll('[data-page-count]');
    if (!totalNode && !countNodes.length) return;

    try {
        const resp = await fetch('data/resources.json', { cache: 'no-store' });
        if (!resp.ok) return;

        const payload = await resp.json();
        const pages = payload && payload.pages ? payload.pages : {};

        let total = 0;
        Object.values(pages).forEach(pageData => {
            total += countCards(pageData);
        });

        if (totalNode && total > 0) {
            totalNode.textContent = `${total}+`;
        }

        countNodes.forEach(node => {
            const page = node.getAttribute('data-page-count');
            if (!page || !pages[page]) return;
            const count = countCards(pages[page]);
            if (count > 0) node.textContent = String(count);
        });
    } catch (_) {
        // Keep fallback static text when JSON is unavailable.
    }
}

function normalizeExternalHref(href) {
    try {
        const url = new URL(href, window.location.href);
        url.hash = '';
        return url.href;
    } catch (_) {
        return String(href || '').split('#', 1)[0];
    }
}

function getLinkHealthRecord(links, href) {
    const normalized = normalizeExternalHref(href);
    return links[normalized] || links[normalized.replace(/\/$/, '')] || null;
}

function normalizeLinkHealthStatus(record) {
    if (!record) return null;
    const rawStatus = String(record.status || '').toLowerCase();
    if (record.ok === true || rawStatus === 'ok') {
        return { key: 'ok', label: '最近可访问', className: 'is-ok' };
    }
    if (rawStatus === 'timeout' || rawStatus === 'warning' || rawStatus === 'suspect') {
        return { key: 'warning', label: '近期异常', className: 'is-warning' };
    }
    return { key: 'down', label: '可能失效', className: 'is-down' };
}

function addLinkHealthBadge(card, status, record) {
    const existing = card.querySelector('.resource-health');
    if (existing) existing.remove();

    const badge = document.createElement('div');
    badge.className = `resource-health ${status.className}`;
    badge.textContent = status.label;

    const detailParts = [];
    if (record.code) detailParts.push(`HTTP ${record.code}`);
    if (record.note) detailParts.push(record.note);
    if (detailParts.length) badge.title = detailParts.join(' · ');

    const button = card.querySelector('.btn-visit');
    if (button) {
        card.insertBefore(badge, button);
    } else {
        card.appendChild(badge);
    }
}

function attachLinkHealthGuard(button, status, record) {
    if (status.key === 'ok' || button.dataset.linkHealthGuard === '1') return;
    button.dataset.linkHealthGuard = '1';
    button.addEventListener('click', (event) => {
        const name = button.closest('.resource-card')?.querySelector('.resource-name')?.textContent?.trim() || '该站点';
        const reason = record.note ? `\n检测结果：${record.note}` : '';
        const shouldContinue = window.confirm(`${name} 最近检测异常，可能无法访问。${reason}\n\n是否继续打开？`);
        if (!shouldContinue) {
            event.preventDefault();
            event.stopPropagation();
        }
    });
}

async function initLinkHealth() {
    const buttons = Array.from(document.querySelectorAll('.resource-card .btn-visit[href^="http"]'));
    if (!buttons.length) return;

    try {
        const resp = await fetch('data/link_health.json', { cache: 'no-store' });
        if (!resp.ok) return;

        const payload = await resp.json();
        const links = payload && payload.links ? payload.links : {};

        buttons.forEach((button) => {
            const record = getLinkHealthRecord(links, button.getAttribute('href'));
            const status = normalizeLinkHealthStatus(record);
            if (!record || !status) return;

            const card = button.closest('.resource-card');
            if (!card) return;

            card.dataset.linkHealth = status.key;
            button.dataset.linkHealth = status.key;
            addLinkHealthBadge(card, status, record);
            attachLinkHealthGuard(button, status, record);
        });
    } catch (_) {
        // Health data is an optional enhancement; pages should remain usable without it.
    }
}

function normalizeMaoyanItems(items) {
    if (!Array.isArray(items)) return [];
    return items.map((item, index) => ({
        rank: Number(item.rank) || index + 1,
        name: item.name || `未命名条目 ${index + 1}`,
        cover: item.cover || '',
        url: item.url || '',
        sub: [item.share ? `票房占比 ${item.share}` : '', item.showing ? `排片 ${item.showing}` : ''].filter(Boolean).join(' · '),
        extra: item.days || '',
        total: item.total || ''
    }));
}

function normalizeDoubanItems(items) {
    if (!Array.isArray(items)) return [];
    return items.map((item, index) => ({
        rank: Number(item.rank) || index + 1,
        name: item.name || `未命名条目 ${index + 1}`,
        cover: item.cover || '',
        url: item.url || '',
        sub: item.rating ? `豆瓣评分 ${item.rating}` : '暂无评分',
        extra: '豆瓣热榜',
        value: item.rating ? `★ ${item.rating}` : '',
        valueLabel: item.rating ? '豆瓣评分' : ''
    }));
}

function normalizeWeeklyItems(items) {
    if (!Array.isArray(items)) return [];
    return items.map((item, index) => ({
        rank: Number(item.rank) || index + 1,
        name: item.name || `未命名条目 ${index + 1}`,
        cover: item.cover || '',
        url: item.url || '',
        sub: '豆瓣热门口碑佳作',
        extra: '',
        value: item.trend || '',
        valueLabel: '排名趋势'
    }));
}

function normalizeAiringItems(items) {
    if (!Array.isArray(items)) return [];
    return items.map((item, index) => ({
        rank: Number(item.rank) || index + 1,
        name: item.name || `未命名条目 ${index + 1}`,
        cover: item.cover || '',
        url: item.url || '',
        sub: item.rating ? `豆瓣评分 ${item.rating}` : '暂无评分',
        extra: item.days || '',
        value: item.rating ? `★ ${item.rating}` : '',
        valueLabel: item.rating ? '豆瓣评分' : '',
        platform: item.platform || ''
    }));
}

function resolveRankingCover(cover, options = {}) {
    const fallbackWebp = 'assets/images/posters/webp/poster_00.webp';
    const fallbackJpg = 'assets/images/posters/poster_00.jpg';
    const includeGlobalFallback = options.includeGlobalFallback !== false;
    if (!cover) return includeGlobalFallback ? [fallbackWebp, fallbackJpg] : [];

    const val = String(cover).trim();
    if (!val) return includeGlobalFallback ? [fallbackWebp, fallbackJpg] : [];

    const sources = [];
    const isRemote = /^https?:\/\//i.test(val);
    if (!isRemote) {
        if (/\.(jpe?g|png)$/i.test(val)) {
            sources.push(val.replace(/\.(jpe?g|png)$/i, '.webp'));
        } else if (/\.webp$/i.test(val)) {
            sources.push(val.replace(/\.webp$/i, '.jpg'));
            sources.push(val.replace(/\.webp$/i, '.jpeg'));
            sources.push(val.replace(/\.webp$/i, '.png'));
        }
    }
    sources.push(val, fallbackWebp, fallbackJpg);
    return includeGlobalFallback ? sources : sources.filter((src) => src !== fallbackWebp && src !== fallbackJpg);
}

function applyImageSourceChain(img, candidateSources, options = {}) {
    if (!img) return;
    const sources = [];
    const seen = new Set();
    (candidateSources || []).forEach((src) => {
        const val = String(src || '').trim();
        if (!val || seen.has(val)) return;
        seen.add(val);
        sources.push(val);
    });
    if (!sources.length) return;

    let idx = 0;
    let exhausted = false;
    const loadNext = () => {
        if (idx >= sources.length) {
            if (!exhausted && typeof options.onExhausted === 'function') {
                exhausted = true;
                options.onExhausted();
            }
            return;
        }
        img.src = sources[idx];
        idx += 1;
    };

    img.addEventListener('error', loadNext);
    loadNext();
}

async function fetchDailyRankingPayload() {
    const toYmd = (date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}${m}${d}`;
    };
    const CACHE_KEY_LAST_SUCCESS_PATH = 'daily_rankings_last_success_path';
    // Keep the homepage usable even when the repo only has older snapshot data files.
    const RECENT_DAY_SCAN_LIMIT = 45;
    const now = new Date();
    const isDatedDataPath = (value) => /^data\/data_\d{8}\.json$/.test(String(value || '').trim());
    const getDatedPathOffset = (offset) => {
        const date = new Date(now);
        date.setDate(now.getDate() - offset);
        return `data/data_${toYmd(date)}.json`;
    };

    const hasArrayData = (value) => Array.isArray(value) && value.length > 0;
    const hasObjectData = (value) => !!value && typeof value === 'object' && Object.keys(value).length > 0;
    const hasCompleteSections = (payload) => {
        const douban = payload && payload.douban ? payload.douban : {};
        return hasObjectData(douban.movie)
            && hasObjectData(douban.tv)
            && hasObjectData(douban.show)
            && hasArrayData(payload && payload.maoyan)
            && hasArrayData(payload && payload.airing_today)
            && hasArrayData(payload && payload.douban_weekly);
    };

    const todayPath = `data/data_${toYmd(now)}.json`;

    const candidates = [];
    const dedupCandidates = new Set();
    const pushCandidate = (path) => {
        if (!path || dedupCandidates.has(path)) return;
        dedupCandidates.add(path);
        candidates.push(path);
    };
    const cachedPath = String(safeGetStorage(CACHE_KEY_LAST_SUCCESS_PATH) || '').trim();

    pushCandidate(todayPath); // today
    if (isDatedDataPath(cachedPath)) pushCandidate(cachedPath); // previously successful dated file
    for (let offset = 1; offset <= RECENT_DAY_SCAN_LIMIT; offset++) {
        pushCandidate(getDatedPathOffset(offset));
    }
    pushCandidate('data/daily_rankings.json');

    const mergePayload = (target, data) => {
        for (const key of Object.keys(data)) {
            if (key === 'douban') {
                if (!target.douban) target.douban = {};
                for (const subKey of Object.keys(data.douban || {})) {
                    if (!target.douban[subKey] || Object.keys(target.douban[subKey]).length === 0) {
                        target.douban[subKey] = data.douban[subKey];
                    }
                }
            } else if (!(key in target) || (Array.isArray(target[key]) && target[key].length === 0)) {
                target[key] = data[key];
            }
        }
    };

    const merged = {};
    let startIndex = 0;
    let firstSuccessfulDatedPath = '';

    // Fast path: if today's file is complete, return immediately to avoid dozens of fallback requests.
    try {
        const todayResp = await fetch(todayPath, { cache: 'no-store' });
        startIndex = 1; // today's file has already been attempted once; don't request it again in fallback
        if (todayResp.ok) {
            const todayData = await todayResp.json();
            firstSuccessfulDatedPath = todayPath;
            if (hasCompleteSections(todayData)) {
                safeSetStorage(CACHE_KEY_LAST_SUCCESS_PATH, todayPath);
                return todayData;
            }
            mergePayload(merged, todayData);
            if (hasCompleteSections(merged)) return merged;
        }
    } catch (_) {
        // Ignore and continue fallback merge.
    }

    for (let i = startIndex; i < candidates.length; i++) {
        const path = candidates[i];
        try {
            const isToday = i === 0;
            const resp = await fetch(path, { cache: isToday ? 'no-store' : 'force-cache' });
            if (!resp.ok) continue;
            const data = await resp.json();
            if (!firstSuccessfulDatedPath && isDatedDataPath(path)) {
                firstSuccessfulDatedPath = path;
            }
            if (hasCompleteSections(data)) {
                if (isDatedDataPath(path)) safeSetStorage(CACHE_KEY_LAST_SUCCESS_PATH, path);
                return data;
            }
            mergePayload(merged, data);
            if (hasCompleteSections(merged)) break;
        } catch (_) {
            // Try next candidate.
        }
    }
    if (!Object.keys(merged).length) throw new Error('daily ranking payload unavailable');
    if (firstSuccessfulDatedPath) safeSetStorage(CACHE_KEY_LAST_SUCCESS_PATH, firstSuccessfulDatedPath);
    return merged;
}

function initDailyRankings() {
    const section = document.getElementById('daily-rankings');
    if (!section) return;

    const updateNode = document.getElementById('daily-rankings-update');
    const tvTabWrap = document.getElementById('daily-rank-tv-tabs');
    const showTabWrap = document.getElementById('daily-rank-show-tabs');
    const tvListNode = document.getElementById('daily-rank-tv-list');
    const showListNode = document.getElementById('daily-rank-show-list');
    const maoyanListNode = document.getElementById('daily-rank-maoyan-list');
    const airingListNode = document.getElementById('daily-rank-airing-list');
    const weeklyListNode = document.getElementById('daily-rank-weekly-list');
    const movieTabWrap = document.getElementById('daily-rank-movie-tabs');
    const movieListNode = document.getElementById('daily-rank-movie-list');
    if (!updateNode || !tvTabWrap || !showTabWrap || !tvListNode || !showListNode || !maoyanListNode) return;

    const state = {
        movieTab: '综合',
        tvTab: '综合',
        showTab: '综合',
        payload: null,
        expandedPanels: { movie: false, tv: false, show: false, maoyan: false, weekly: false, airing: false }
    };

    const formatTodayUpdateLabel = () => {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth() + 1;
        const d = now.getDate();
        return `更新日期：${y}.${m}.${d}`;
    };

    const formatPayloadUpdateLabel = (rawValue) => {
        const value = String(rawValue || '').trim();
        if (!value) return formatTodayUpdateLabel();

        const match = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
        if (!match) return `更新日期：${value}`;

        const [, year, month, day] = match;
        return `更新日期：${Number(year)}.${Number(month)}.${Number(day)}`;
    };

    const loadingUpdateLabel = () => '更新日期：加载中...';
    const failedUpdateLabel = () => '更新日期：加载失败';

    const COLLAPSED_COUNT = 5;
    const EXPANDED_COUNT = 20;
    const MAX_ITEMS = EXPANDED_COUNT;
    const topN = (panelKey) => {
        if (!state.expandedPanels[panelKey]) return COLLAPSED_COUNT;
        return EXPANDED_COUNT;
    };

    const orderCategories = (mapLike) => {
        const keys = Object.keys(mapLike || {});
        if (!keys.length) return [];
        const front = ['综合'];
        const seen = new Set();
        const ordered = [];
        front.forEach((key) => {
            if (keys.includes(key) && !seen.has(key)) {
                ordered.push(key);
                seen.add(key);
            }
        });
        keys.forEach((key) => {
            if (!seen.has(key)) {
                ordered.push(key);
                seen.add(key);
            }
        });
        return ordered;
    };

    const setActiveState = (buttons, activeKey, attr) => {
        buttons.forEach(btn => {
            const on = btn.getAttribute(attr) === activeKey;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
    };

    const buildTabs = (wrapNode, categories, attrName, activeKey, onChange) => {
        wrapNode.innerHTML = '';
        if (!categories.length) return;

        categories.forEach((category, index) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `daily-rank-tab${category === activeKey ? ' is-active' : ''}`;
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', category === activeKey ? 'true' : 'false');
            btn.setAttribute(attrName, category);
            btn.textContent = category;
            btn.addEventListener('click', () => {
                onChange(category);
                const buttons = Array.from(wrapNode.querySelectorAll(`[${attrName}]`));
                setActiveState(buttons, category, attrName);
            });
            wrapNode.appendChild(btn);
            if (index === 0) btn.setAttribute('tabindex', '0');
        });
    };

    const enhanceTabsScroller = (wrapNode) => {
        const shell = wrapNode.closest('[data-tabs-shell]');
        if (!shell) return;
        const prevBtn = shell.querySelector('[data-scroll="prev"]');
        const nextBtn = shell.querySelector('[data-scroll="next"]');
        if (!prevBtn || !nextBtn) return;

        const updateState = () => {
            const maxLeft = Math.max(0, wrapNode.scrollWidth - wrapNode.clientWidth);
            const hasOverflow = maxLeft > 2;
            prevBtn.disabled = !hasOverflow || wrapNode.scrollLeft <= 2;
            nextBtn.disabled = !hasOverflow || wrapNode.scrollLeft >= maxLeft - 2;
        };

        if (!shell.dataset.tabsEnhanced) {
            const step = () => Math.max(140, Math.round(wrapNode.clientWidth * 0.65));
            prevBtn.addEventListener('click', () => {
                wrapNode.scrollBy({ left: -step(), behavior: 'smooth' });
            });
            nextBtn.addEventListener('click', () => {
                wrapNode.scrollBy({ left: step(), behavior: 'smooth' });
            });
            wrapNode.addEventListener('scroll', updateState, { passive: true });
            window.addEventListener('resize', updateState, { passive: true });
            shell.dataset.tabsEnhanced = '1';
        }

        requestAnimationFrame(updateState);
    };

    const renderPanelLoading = (listNode) => {
        listNode.innerHTML = '';
        for (let i = 0; i < COLLAPSED_COUNT; i++) {
            const row = document.createElement('div');
            row.className = 'daily-rank-mini-item is-skeleton';
            row.innerHTML = '<span class="daily-rank-mini-rank"></span><div class="daily-rank-mini-cover"></div><div class="daily-rank-mini-meta"><div class="daily-rank-mini-name"></div><div class="daily-rank-mini-sub"></div></div><div class="daily-rank-mini-value"></div>';
            listNode.appendChild(row);
        }
    };

    const renderPanelEmpty = (listNode, message, isError = false) => {
        listNode.innerHTML = '';
        const empty = document.createElement('div');
        empty.className = `daily-rankings-empty${isError ? ' is-error' : ''}`;
        empty.textContent = message;
        listNode.appendChild(empty);
    };

    const renderPanelItems = (listNode, items, mode, panelKey) => {
        // Route airing panel to card-based renderer
        if (mode === 'airing') {
            renderAiringCards(listNode, items, panelKey);
            return;
        }
        const allRows = Array.isArray(items) ? items.slice(0, MAX_ITEMS) : [];
        const limit = topN(panelKey);
        const rows = allRows.slice(0, limit);
        if (!rows.length) {
            renderPanelEmpty(listNode, '暂无数据');
            removeExpandBtn(listNode);
            return;
        }

        listNode.innerHTML = '';
        rows.forEach(item => {
            const row = document.createElement('div');
            row.className = 'daily-rank-mini-item';

            const rank = document.createElement('span');
            rank.className = 'daily-rank-mini-rank';
            rank.textContent = String(item.rank || '');

            const cover = document.createElement('img');
            cover.className = 'daily-rank-mini-cover';
            cover.alt = `${item.name}海报`;
            cover.loading = 'lazy';
            cover.decoding = 'async';
            applyImageSourceChain(cover, resolveRankingCover(item.cover));

            const meta = document.createElement('div');
            meta.className = 'daily-rank-mini-meta';

            const name = document.createElement('div');
            name.className = 'daily-rank-mini-name';
            name.textContent = item.name || '未命名';

            const sub = document.createElement('div');
            sub.className = 'daily-rank-mini-sub';
            sub.textContent = item.sub || '';

            const extra = document.createElement('div');
            extra.className = 'daily-rank-mini-extra';
            extra.textContent = item.extra || '';

            meta.appendChild(name);
            if (item.sub) meta.appendChild(sub);

            if (item.extra) meta.appendChild(extra);

            const value = document.createElement('div');
            value.className = `daily-rank-mini-value${mode === 'maoyan' ? ' is-hot' : ''}`;
            value.textContent = mode === 'maoyan' ? (item.total || '--') : (item.value || '');

            row.appendChild(rank);
            row.appendChild(cover);
            row.appendChild(meta);
            row.appendChild(value);
            listNode.appendChild(row);
        });

        // Render expand/collapse button if there are more items
        if (allRows.length > COLLAPSED_COUNT) {
            renderExpandBtn(listNode, panelKey, mode);
        } else {
            removeExpandBtn(listNode);
        }
    };

    /* ── Airing: poster card grid renderer ── */
    const renderAiringCards = (listNode, items, panelKey) => {
        const allRows = Array.isArray(items) ? items.slice(0, MAX_ITEMS) : [];
        if (!allRows.length) {
            listNode.innerHTML = '';
            const empty = document.createElement('div');
            empty.className = 'daily-rankings-empty';
            empty.textContent = '暂无数据';
            listNode.appendChild(empty);
            return;
        }

        listNode.innerHTML = '';
        allRows.forEach(item => {
            const card = document.createElement('a');
            card.className = 'airing-card';
            card.href = item.url || '#';
            card.target = '_blank';
            card.rel = 'noopener noreferrer';

            const imgWrap = document.createElement('div');
            imgWrap.className = 'airing-card-poster';

            const img = document.createElement('img');
            img.alt = `${item.name}海报`;
            img.loading = 'lazy';
            img.decoding = 'async';
            const applyPosterFallback = () => {
                if (imgWrap.dataset.coverFallback === '1') return;
                imgWrap.dataset.coverFallback = '1';
                card.classList.add('is-cover-fallback');
                img.remove();

                const fallback = document.createElement('div');
                fallback.className = 'airing-card-fallback';

                const fallbackTitle = document.createElement('span');
                fallbackTitle.className = 'airing-card-fallback-title';
                fallbackTitle.textContent = item.name || '未命名';

                fallback.appendChild(fallbackTitle);
                imgWrap.appendChild(fallback);
            };
            applyImageSourceChain(
                img,
                resolveRankingCover(item.cover, { includeGlobalFallback: false }),
                { onExhausted: applyPosterFallback }
            );
            imgWrap.appendChild(img);

            // Rank badge overlay
            const rankBadge = document.createElement('span');
            rankBadge.className = 'airing-card-rank';
            rankBadge.textContent = item.rank;
            imgWrap.appendChild(rankBadge);

            // Rating overlay
            if (item.value) {
                const ratingBadge = document.createElement('span');
                ratingBadge.className = 'airing-card-rating';
                ratingBadge.textContent = item.value;
                imgWrap.appendChild(ratingBadge);
            }

            const info = document.createElement('div');
            info.className = 'airing-card-info';

            const title = document.createElement('div');
            title.className = 'airing-card-title';
            title.textContent = item.name || '未命名';

            info.appendChild(title);

            if (item.platform) {
                const platform = document.createElement('div');
                platform.className = 'airing-card-platform';
                platform.textContent = item.platform;
                info.appendChild(platform);
            }

            if (item.extra) {
                const extra = document.createElement('div');
                extra.className = 'airing-card-extra';
                extra.textContent = item.extra;
                info.appendChild(extra);
            }

            card.appendChild(imgWrap);
            card.appendChild(info);
            listNode.appendChild(card);
        });
    };

    const readTvItems = () => {
        const tvMap = state.payload && state.payload.douban ? state.payload.douban.tv || {} : {};
        const categories = orderCategories(tvMap);
        const fallback = categories[0] || '综合';
        const key = tvMap[state.tvTab] ? state.tvTab : (tvMap['综合'] ? '综合' : fallback);
        return normalizeDoubanItems(tvMap[key] || []);
    };

    const readShowItems = () => {
        const showMap = state.payload && state.payload.douban ? state.payload.douban.show || {} : {};
        const categories = orderCategories(showMap);
        const fallback = categories[0] || '综合';
        const key = showMap[state.showTab] ? state.showTab : (showMap['综合'] ? '综合' : fallback);
        return normalizeDoubanItems(showMap[key] || []);
    };

    const readMaoyanItems = () => normalizeMaoyanItems((state.payload && state.payload.maoyan) || []);
    const readAiringItems = () => normalizeAiringItems((state.payload && state.payload.airing_today) || []);
    const readWeeklyItems = () => normalizeWeeklyItems((state.payload && state.payload.douban_weekly) || []);

    const readMovieItems = () => {
        const movieMap = state.payload && state.payload.douban ? state.payload.douban.movie || {} : {};
        const categories = orderCategories(movieMap);
        const fallback = categories[0] || '综合';
        const key = movieMap[state.movieTab] ? state.movieTab : (movieMap['综合'] ? '综合' : fallback);
        return normalizeDoubanItems(movieMap[key] || []);
    };

    const removeExpandBtn = (listNode) => {
        const panel = listNode.closest('.daily-rank-panel');
        if (!panel) return;
        const existing = panel.querySelector('.daily-rank-expand-btn');
        if (existing) existing.remove();
    };

    const renderExpandBtn = (listNode, panelKey, mode) => {
        const panel = listNode.closest('.daily-rank-panel');
        if (!panel) return;

        let btn = panel.querySelector('.daily-rank-expand-btn');
        const isExpanded = state.expandedPanels[panelKey];

        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'daily-rank-expand-btn';
            panel.appendChild(btn);
        }

        btn.textContent = isExpanded ? '收起 ▲' : '查看完整榜单 ▼';
        btn.onclick = () => {
            state.expandedPanels[panelKey] = !state.expandedPanels[panelKey];
            const readFn = panelKey === 'movie' ? readMovieItems
                        : panelKey === 'tv' ? readTvItems
                        : panelKey === 'show' ? readShowItems
                        : panelKey === 'airing' ? readAiringItems
                        : readMaoyanItems;
            renderPanelItems(listNode, readFn(), mode, panelKey);
        };
    };

    const renderAll = () => {
        if (movieListNode) renderPanelItems(movieListNode, readMovieItems(), 'douban', 'movie');
        renderPanelItems(tvListNode, readTvItems(), 'douban', 'tv');
        renderPanelItems(showListNode, readShowItems(), 'douban', 'show');
        renderPanelItems(maoyanListNode, readMaoyanItems(), 'maoyan', 'maoyan');
        if (weeklyListNode) renderPanelItems(weeklyListNode, readWeeklyItems(), 'airing', 'weekly');
        if (airingListNode) renderPanelItems(airingListNode, readAiringItems(), 'airing', 'airing');
    };

    /* ── Carousel arrow navigation ── */
    const initCarouselArrows = (prevId, nextId, listNode) => {
        const prevBtn = document.getElementById(prevId);
        const nextBtn = document.getElementById(nextId);
        if (!prevBtn || !nextBtn || !listNode) return;

        const updateArrows = () => {
            const { scrollLeft, scrollWidth, clientWidth } = listNode;
            const prevHidden = scrollLeft <= 20;
            const nextHidden = scrollLeft + clientWidth >= scrollWidth - 4;
            prevBtn.classList.toggle('is-hidden', prevHidden);
            nextBtn.classList.toggle('is-hidden', nextHidden);
            prevBtn.disabled = prevHidden;
            nextBtn.disabled = nextHidden;
            prevBtn.setAttribute('aria-disabled', prevHidden ? 'true' : 'false');
            nextBtn.setAttribute('aria-disabled', nextHidden ? 'true' : 'false');
        };

        const scrollBy = (dir) => {
            const cardWidth = listNode.querySelector('.airing-card')?.offsetWidth || 140;
            const gap = 12;
            const visibleCards = Math.floor(listNode.clientWidth / (cardWidth + gap));
            const distance = visibleCards * (cardWidth + gap);
            const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            listNode.scrollBy({ left: dir * distance, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        };

        prevBtn.addEventListener('click', () => scrollBy(-1));
        nextBtn.addEventListener('click', () => scrollBy(1));
        listNode.addEventListener('scroll', updateArrows, { passive: true });
        window.addEventListener('resize', updateArrows, { passive: true });

        // Initial state
        requestAnimationFrame(updateArrows);
    };

    const initTabsByPayload = () => {
        const douban = state.payload && state.payload.douban ? state.payload.douban : {};
        const movieMap = douban.movie || {};
        const tvMap = douban.tv || {};
        const showMap = douban.show || {};
        const movieCategories = orderCategories(movieMap);
        const tvCategories = orderCategories(tvMap);
        const showCategories = orderCategories(showMap);

        if (!movieCategories.includes(state.movieTab)) {
            state.movieTab = movieCategories.includes('综合') ? '综合' : (movieCategories[0] || '综合');
        }
        if (!tvCategories.includes(state.tvTab)) {
            state.tvTab = tvCategories.includes('综合') ? '综合' : (tvCategories[0] || '综合');
        }
        if (!showCategories.includes(state.showTab)) {
            state.showTab = showCategories.includes('综合') ? '综合' : (showCategories[0] || '综合');
        }

        if (movieTabWrap) {
            buildTabs(movieTabWrap, movieCategories, 'data-movie-tab', state.movieTab, (next) => {
                state.movieTab = next;
                renderPanelItems(movieListNode, readMovieItems(), 'douban', 'movie');
            });
            enhanceTabsScroller(movieTabWrap);
        }

        buildTabs(tvTabWrap, tvCategories, 'data-tv-tab', state.tvTab, (next) => {
            state.tvTab = next;
            renderPanelItems(tvListNode, readTvItems(), 'douban', 'tv');
        });
        enhanceTabsScroller(tvTabWrap);

        buildTabs(showTabWrap, showCategories, 'data-show-tab', state.showTab, (next) => {
            state.showTab = next;
            renderPanelItems(showListNode, readShowItems(), 'douban', 'show');
        });
        enhanceTabsScroller(showTabWrap);
    };

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        if (!state.payload) return;
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            resizeTimer = null;
            renderAll();
        }, 250);
    }, { passive: true });

    (async () => {
        if (window.location.protocol === 'file:') {
            updateNode.textContent = formatTodayUpdateLabel();
            const tip = '请通过本地服务器访问（不要直接双击 HTML）';
            renderPanelEmpty(tvListNode, tip, true);
            renderPanelEmpty(showListNode, tip, true);
            renderPanelEmpty(maoyanListNode, tip, true);
            return;
        }

        renderPanelLoading(tvListNode);
        renderPanelLoading(showListNode);
        renderPanelLoading(maoyanListNode);
        if (movieListNode) renderPanelLoading(movieListNode);
        if (airingListNode) renderPanelLoading(airingListNode);
        updateNode.textContent = loadingUpdateLabel();

        try {
            state.payload = await fetchDailyRankingPayload();
            updateNode.textContent = formatPayloadUpdateLabel(state.payload && state.payload.update_time);
            renderAll();
            initTabsByPayload();
            initCarouselArrows('weekly-prev', 'weekly-next', weeklyListNode);
            initCarouselArrows('airing-prev', 'airing-next', airingListNode);
        } catch (_) {
            updateNode.textContent = failedUpdateLabel();
            renderPanelEmpty(tvListNode, '榜单加载失败，请稍后重试', true);
            renderPanelEmpty(showListNode, '榜单加载失败，请稍后重试', true);
            renderPanelEmpty(maoyanListNode, '榜单加载失败，请稍后重试', true);
            if (movieListNode) renderPanelEmpty(movieListNode, '榜单加载失败，请稍后重试', true);
            if (airingListNode) renderPanelEmpty(airingListNode, '榜单加载失败，请稍后重试', true);
        }
    })();
}

document.addEventListener('DOMContentLoaded', () => {
    initThemeIcon();
    initSearch();
    initBackToTop();
    initNavScrollState();
    initSubNavOverflowHint();
    initLatestPanResources();
    initDailyRankings();
    initHomeCounts();
    initLinkHealth();
    initCardObserver();
    initCardHoverEffect();
});

/* ---------- Card Entrance Animation ---------- */
function initCardObserver() {
    const cards = document.querySelectorAll('.resource-card');
    if (!cards.length) return;

    if (!('IntersectionObserver' in window)) {
        cards.forEach((card) => card.classList.add('card-visible'));
        return;
    }

    const isLargeList = cards.length > 40;
    const staggerStep = isLargeList ? 20 : 36;
    const maxDelay = isLargeList ? 140 : 280;

    const observer = new IntersectionObserver((entries) => {
        let batchIndex = 0;
        entries.forEach((e) => {
            if (e.isIntersecting) {
                const delay = Math.min(batchIndex * staggerStep, maxDelay);
                batchIndex++;
                if (delay === 0) {
                    e.target.classList.add('card-visible');
                } else {
                    setTimeout(() => e.target.classList.add('card-visible'), delay);
                }
                observer.unobserve(e.target);
            }
        });
    }, {
        threshold: 0.02,
        rootMargin: isLargeList ? '220px 0px' : '120px 0px'
    });

    cards.forEach(c => observer.observe(c));
}
