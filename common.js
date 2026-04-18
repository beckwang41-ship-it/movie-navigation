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
    initDailyRankings();
    initHomeCounts();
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
