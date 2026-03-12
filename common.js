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

function initSearch() {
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

function resolveRankingCover(cover) {
    if (!cover) return 'assets/images/posters/poster_00.jpg';
    const val = String(cover).trim();
    if (/^https?:\/\//i.test(val) || val.startsWith('/')) return val;
    return val;
}

async function fetchDailyRankingPayload() {
    const candidates = ['data/daily_rankings.json', 'data/data_20260310.json'];
    for (const path of candidates) {
        try {
            const resp = await fetch(path, { cache: 'no-store' });
            if (!resp.ok) continue;
            return await resp.json();
        } catch (_) {
            // Try next candidate.
        }
    }
    throw new Error('daily ranking payload unavailable');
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
    if (!updateNode || !tvTabWrap || !showTabWrap || !tvListNode || !showListNode || !maoyanListNode) return;

    const state = {
        tvTab: '综合',
        showTab: '综合',
        payload: null,
        expandedPanels: { tv: false, show: false, maoyan: false }
    };

    const formatTodayUpdateLabel = () => {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth() + 1;
        const d = now.getDate();
        return `更新日期：${y}.${m}.${d}`;
    };

    const COLLAPSED_COUNT = 5;
    const EXPANDED_COUNT = 10;
    const topN = (panelKey) => state.expandedPanels[panelKey] ? EXPANDED_COUNT : COLLAPSED_COUNT;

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
        const allRows = Array.isArray(items) ? items.slice(0, EXPANDED_COUNT) : [];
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
            cover.src = resolveRankingCover(item.cover);
            cover.alt = `${item.name}海报`;
            cover.loading = 'lazy';
            cover.decoding = 'async';
            cover.addEventListener('error', () => {
                cover.src = 'assets/images/posters/poster_00.jpg';
            }, { once: true });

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
            const readFn = panelKey === 'tv' ? readTvItems
                        : panelKey === 'show' ? readShowItems
                        : readMaoyanItems;
            renderPanelItems(listNode, readFn(), mode, panelKey);
        };
    };

    const renderAll = () => {
        renderPanelItems(tvListNode, readTvItems(), 'douban', 'tv');
        renderPanelItems(showListNode, readShowItems(), 'douban', 'show');
        renderPanelItems(maoyanListNode, readMaoyanItems(), 'maoyan', 'maoyan');
    };

    const initTabsByPayload = () => {
        const douban = state.payload && state.payload.douban ? state.payload.douban : {};
        const tvMap = douban.tv || {};
        const showMap = douban.show || {};
        const tvCategories = orderCategories(tvMap);
        const showCategories = orderCategories(showMap);

        if (!tvCategories.includes(state.tvTab)) {
            state.tvTab = tvCategories.includes('综合') ? '综合' : (tvCategories[0] || '综合');
        }
        if (!showCategories.includes(state.showTab)) {
            state.showTab = showCategories.includes('综合') ? '综合' : (showCategories[0] || '综合');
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

    window.addEventListener('resize', () => {
        if (!state.payload) return;
        renderAll();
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
        updateNode.textContent = formatTodayUpdateLabel();

        try {
            state.payload = await fetchDailyRankingPayload();
            updateNode.textContent = formatTodayUpdateLabel();
            initTabsByPayload();
            renderAll();
        } catch (_) {
            updateNode.textContent = formatTodayUpdateLabel();
            renderPanelEmpty(tvListNode, '榜单加载失败，请稍后重试', true);
            renderPanelEmpty(showListNode, '榜单加载失败，请稍后重试', true);
            renderPanelEmpty(maoyanListNode, '榜单加载失败，请稍后重试', true);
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
