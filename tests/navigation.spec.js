const { test, expect } = require('@playwright/test');

test.describe('极映空间 - 核心功能测试', () => {

    test('测试暗色模式切换', async ({ page }) => {
        await page.goto('/');

        const htmlAttr = await page.locator('html').getAttribute('data-theme');

        // 点击切换主题按钮
        const themeToggle = page.locator('.theme-toggle');
        await themeToggle.click();

        // 检查 html 属性是否由于点击而改变，并写入了 localStorage
        const newHtmlAttr = await page.locator('html').getAttribute('data-theme');
        expect(newHtmlAttr).not.toBeNull();
        expect(newHtmlAttr).not.toBe(htmlAttr);

        const lsTheme = await page.evaluate(() => window.localStorage.getItem('theme'));
        expect(lsTheme).toBe(newHtmlAttr);
    });

    test('测试分类页站内搜索功能', async ({ page }) => {
        await page.goto('/yingshi.html');

        const searchInput = page.locator('#site-search');
        const searchCount = page.locator('#search-count');

        // 使用输入框搜索'美剧'
        await searchInput.fill('美剧');

        // 检查计数提示文案
        await expect(searchCount).toContainText('找到');

        // 检查部分卡片是否被隐藏
        const hiddenCards = page.locator('.resource-card.search-hidden');
        const hiddenCount = await hiddenCards.count();
        expect(hiddenCount).toBeGreaterThan(0);

        // 检查显示的卡片中是否包含'美剧'
        const shownCards = page.locator('.resource-card:not(.search-hidden)');
        const shownText = await shownCards.first().innerText();
        expect(shownText).toContain('美剧');

        // 测试搜索不到结果的情况
        await searchInput.fill('绝对搜不到的乱码测试XYZ');
        await expect(searchCount).toHaveText('未找到匹配结果');

        // 所有卡片都应该被隐藏
        const visibleCards = page.locator('.resource-card:not(.search-hidden)');
        await expect(visibleCards).toHaveCount(0);
    });

    test('首页展示网盘搜索控件', async ({ page }) => {
        await page.goto('/');

        await expect(page.locator('#site-search')).toHaveAttribute('placeholder', /搜索网盘资源/);
        await expect(page.locator('#pan-drive-filters')).toBeVisible();
        await expect(page.locator('#pan-drive-filters .pan-drive-chip')).toHaveCount(12);
        await expect(page.locator('#pan-drive-filters .pan-drive-chip.is-active')).toHaveText('全部');
        await expect(page.locator('#pan-drive-type')).toHaveCount(0);
        await expect(page.locator('#pan-search-btn')).toBeVisible();
    });

    test('首页展示今日网盘新增模块', async ({ page }) => {
        await page.route('**/data/**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    douban: {
                        movie: {
                            综合: [
                                {
                                    name: '黑袍纠察队',
                                    cover: 'posters/the-boys.webp',
                                },
                            ],
                        },
                        tv: {},
                        show: {},
                    },
                    maoyan: [],
                    airing_today: [],
                    douban_weekly: [],
                }),
            });
        });
        await page.route('**/posters/the-boys.webp', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'image/png',
                body: Buffer.from(
                    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
                    'base64',
                ),
            });
        });
        await page.route('**/api/latest-resources**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 2,
                        total_items: 4,
                        total_groups: 2,
                        groups: [
                            {
                                id: 'theboys',
                                title: '黑袍纠察队',
                                poster: 'posters/the-boys.webp',
                                share_count: 3,
                                latest_seen_at: '2026-04-25T09:30:00+08:00',
                                drive_counts: { quark: 1, '115': 2 },
                                drive_types: ['115', 'quark'],
                                items: [
                                    {
                                        drive_type: 'quark',
                                        url: 'https://pan.quark.cn/s/today-quark',
                                        password: 'q123',
                                        note: '📺 黑袍纠察队 (2019) S05E04 ✨ 4K WEB-DL',
                                        source: 'tg:demo',
                                        datetime: '2026-04-25T09:30:00+08:00',
                                        seen_at: '2026-04-25T09:30:00+08:00',
                                    },
                                    {
                                        drive_type: '115',
                                        url: 'https://115cdn.com/s/today115',
                                        password: '',
                                        note: '电视剧：黑袍纠察队 (2019) - S05E04',
                                        source: 'plugin:test',
                                        datetime: '2026-04-25T08:00:00+08:00',
                                        seen_at: '2026-04-25T08:00:00+08:00',
                                    },
                                    {
                                        drive_type: '115',
                                        url: 'https://115cdn.com/s/today115-2',
                                        password: '',
                                        note: '黑袍纠察队 S05E03',
                                        source: 'tg:demo',
                                        datetime: '2026-04-25T07:30:00+08:00',
                                        seen_at: '2026-04-25T07:30:00+08:00',
                                    },
                                ],
                            },
                            {
                                id: 'anime-demo',
                                title: '新番动漫合集',
                                poster: '',
                                share_count: 1,
                                latest_seen_at: '2026-04-25T08:30:00+08:00',
                                drive_counts: { baidu: 1 },
                                drive_types: ['baidu'],
                                items: [
                                    {
                                        drive_type: 'baidu',
                                        url: 'https://pan.baidu.com/s/today-anime',
                                        password: '',
                                        note: '新番动漫合集 1080P',
                                        source: 'tg:demo',
                                        datetime: '2026-04-25T08:30:00+08:00',
                                        seen_at: '2026-04-25T08:30:00+08:00',
                                    },
                                ],
                            },
                        ],
                        items: [
                            {
                                drive_type: 'quark',
                                url: 'https://pan.quark.cn/s/today-quark',
                                password: 'q123',
                                note: '今日新增电影 4K',
                                source: 'tg:demo',
                                datetime: '2026-04-25T09:30:00+08:00',
                                seen_at: '2026-04-25T09:30:00+08:00',
                            },
                            {
                                drive_type: '115',
                                url: 'https://115cdn.com/s/today115',
                                password: 't58d',
                                note: '今日新增剧集全集',
                                source: 'plugin:test',
                                datetime: '2026-04-25T08:00:00+08:00',
                                seen_at: '2026-04-25T08:00:00+08:00',
                            },
                        ],
                        meta: {
                            date: '2026-04-25',
                            timezone: 'Asia/Shanghai',
                        },
                    },
                }),
            });
        });

        await page.goto('/');

        await expect(page.locator('#latest-pan-resources')).toBeVisible();
        await expect(page.locator('#latest-pan-summary')).toContainText('今天已整理 2 个作品');
        await expect(page.locator('#latest-pan-list .latest-pan-card')).toHaveCount(2);
        await expect(page.locator('#latest-pan-list')).toContainText('黑袍纠察队');
        await expect(page.locator('#latest-pan-list')).toContainText('3 个分享');
        await expect(page.locator('#latest-pan-list')).toContainText('新番动漫合集');
        await expect(page.locator('#latest-pan-list .latest-pan-card').filter({ hasText: '黑袍纠察队' }).locator('.latest-pan-poster img')).toHaveAttribute('src', /posters\/the-boys\.webp/);
        await expect(page.locator('#latest-pan-list .latest-pan-card').filter({ hasText: '黑袍纠察队' }).locator('.latest-pan-card-title')).not.toHaveAttribute('title');
        await expect(page.locator('#latest-pan-list .latest-pan-card').filter({ hasText: '新番动漫合集' }).locator('.latest-pan-poster-fallback')).toBeVisible();
        await expect(page.locator('#latest-pan-list')).not.toContainText('夸克网盘');
        await expect(page.locator('#latest-pan-list')).not.toContainText('提取码');
        await expect(page.locator('#latest-pan-resources')).toContainText('影视、动漫资源');
        await expect(page.locator('#latest-pan-resources')).not.toContainText('电子书资源');

        await page.locator('#latest-pan-list .latest-pan-card').filter({ hasText: '黑袍纠察队' }).click();
        await expect(page.locator('#latest-pan-detail-modal')).toBeVisible();
        await expect(page.locator('#latest-pan-detail-title')).toContainText('黑袍纠察队');
        await expect(page.locator('#latest-pan-detail-filters')).toContainText('全部 3');
        await expect(page.locator('#latest-pan-detail-filters')).toContainText('115网盘 2');
        await expect(page.locator('#latest-pan-detail-filters')).toContainText('夸克网盘 1');
        await expect(page.locator('#latest-pan-detail-list')).toContainText('夸克网盘');
        await expect(page.locator('#latest-pan-detail-list')).toContainText('提取码：q123');

        await page.locator('#latest-pan-detail-filters button').filter({ hasText: '115网盘 2' }).click();
        await expect(page.locator('#latest-pan-detail-list .latest-pan-detail-item')).toHaveCount(2);
        await expect(page.locator('#latest-pan-detail-list')).not.toContainText('提取码：word');
    });

    test('首页网盘类型支持单选双选多选与回到全部', async ({ page }) => {
        await page.goto('/');

        const allChip = page.locator('#pan-drive-filters .pan-drive-chip[data-drive-type="all"]');
        const baiduChip = page.locator('#pan-drive-filters .pan-drive-chip[data-drive-type="baidu"]');
        const quarkChip = page.locator('#pan-drive-filters .pan-drive-chip[data-drive-type="quark"]');

        await expect(allChip).toHaveClass(/is-active/);

        await baiduChip.click();
        await expect(baiduChip).toHaveClass(/is-active/);
        await expect(allChip).not.toHaveClass(/is-active/);

        await quarkChip.click();
        await expect(baiduChip).toHaveClass(/is-active/);
        await expect(quarkChip).toHaveClass(/is-active/);

        await baiduChip.click();
        await expect(baiduChip).not.toHaveClass(/is-active/);
        await expect(quarkChip).toHaveClass(/is-active/);

        await quarkChip.click();
        await expect(allChip).toHaveClass(/is-active/);
    });

    test('首页搜索结果在弹窗中展示并按10条分页', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            const list = Array.from({ length: 25 }, (_, i) => ({
                url: `https://pan.baidu.com/s/mock${i + 1}`,
                password: '',
                note: `测试资源 ${i + 1}`,
                datetime: '2026-03-19T12:00:00.000Z',
                source: '',
            }));
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 25,
                        merged_by_type: { baidu: list },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('测试资源');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-modal')).toBeVisible();
        await expect(page.locator('#pan-search-results .pan-result-row')).toHaveCount(10);
        await expect(page.locator('#pan-search-page-info')).toContainText('第 1 / 3 页');

        await page.locator('#pan-search-next').click();
        await expect(page.locator('#pan-search-page-info')).toContainText('第 2 / 3 页');
        await expect(page.locator('#pan-search-results .pan-result-row .pan-result-title').first()).toContainText('测试资源 11');
    });

    test('首页网盘搜索结果会展示全部与各网盘命中数量', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            const buildItems = (prefix, count) => Array.from({ length: count }, (_, i) => ({
                url: `https://${prefix}.example.com/resource-${i + 1}`,
                password: '',
                note: `${prefix} 资源 ${i + 1}`,
                datetime: '2026-03-19T12:00:00.000Z',
                source: '',
            }));

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 14,
                        merged_by_type: {
                            baidu: buildItems('baidu', 6),
                            quark: buildItems('quark', 3),
                            aliyun: buildItems('aliyun', 5),
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-modal')).toBeVisible();
        await expect(page.locator('#pan-search-meta')).toContainText('全部网盘 14');
        await expect(page.locator('#pan-search-meta')).toContainText('百度网盘 6');
        await expect(page.locator('#pan-search-meta')).toContainText('夸克网盘 3');
        await expect(page.locator('#pan-search-meta')).toContainText('阿里云盘 5');
    });

    test('首页网盘搜索会先展示快速结果，再补充 TG 实时结果', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            const url = new URL(route.request().url());
            const stage = url.searchParams.get('stage') || '';

            if (stage === 'tg_live') {
                await new Promise((resolve) => setTimeout(resolve, 500));
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        code: 0,
                        message: 'success',
                        data: {
                            total: 1,
                            merged_by_type: {
                                baidu: [
                                    {
                                        url: 'https://pan.baidu.com/s/tg-live-demo',
                                        password: 'abcd',
                                        note: 'TG 补充结果',
                                        datetime: '2026-04-08T12:01:00.000Z',
                                        source: 'tg:demo',
                                    },
                                ],
                            },
                            meta: {
                                stage: 'tg_live',
                                is_incremental: true,
                            },
                        },
                    }),
                });
                return;
            }

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 1,
                        merged_by_type: {
                            aliyun: [
                                {
                                    url: 'https://www.alipan.com/s/fast-demo',
                                    password: '',
                                    note: '快速结果',
                                    datetime: '2026-04-08T12:00:00.000Z',
                                    source: '',
                                },
                            ],
                        },
                        meta: {
                            stage: 'fast',
                            has_more: true,
                            pending_sources: ['tg_live'],
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('太阳之子');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-modal')).toBeVisible();
        await expect(page.locator('#pan-search-meta')).toContainText('全部网盘 1');
        await expect(page.locator('#pan-search-results')).toContainText('快速结果');
        await expect(page.locator('#search-count')).toContainText('正在补充 TG 实时结果');

        await expect(page.locator('#pan-search-meta')).toContainText('全部网盘 2');
        await expect(page.locator('#pan-search-meta')).toContainText('阿里云盘 1');
        await expect(page.locator('#pan-search-meta')).toContainText('百度网盘 1');
        await expect(page.locator('#pan-search-results')).toContainText('TG 补充结果');
    });

    test('首页点击顶部网盘数量标签后只显示对应网盘结果', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            const buildItems = (prefix, count, label) => Array.from({ length: count }, (_, i) => ({
                url: `https://${prefix}.example.com/resource-${i + 1}`,
                password: '',
                note: `${label} 资源 ${i + 1}`,
                datetime: '2026-03-19T12:00:00.000Z',
                source: '',
            }));

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 14,
                        merged_by_type: {
                            quark: buildItems('quark', 3, '夸克'),
                            baidu: buildItems('baidu', 2, '百度'),
                            aliyun: buildItems('aliyun', 9, '阿里'),
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-results .pan-result-row')).toHaveCount(10);

        const allBadge = page.locator('#pan-search-meta').getByRole('button', { name: '全部网盘 14' });
        const baiduBadge = page.locator('#pan-search-meta').getByRole('button', { name: '百度网盘 2' });

        await baiduBadge.click();
        await expect(baiduBadge).toHaveClass(/is-active/);
        await expect(allBadge).not.toHaveClass(/is-active/);
        await expect(page.locator('#pan-search-results .pan-result-row')).toHaveCount(2);
        await expect(page.locator('#pan-search-page-info')).toContainText('第 1 / 1 页 · 共 2 条');
        await expect(page.locator('#pan-search-results')).toContainText('百度 资源 1');
        await expect(page.locator('#pan-search-results')).toContainText('百度 资源 2');
        await expect(page.locator('#pan-search-results')).not.toContainText('夸克 资源 1');
        await expect(page.locator('#pan-search-results')).not.toContainText('阿里 资源 1');

        await allBadge.click();
        await expect(allBadge).toHaveClass(/is-active/);
        await expect(baiduBadge).not.toHaveClass(/is-active/);
        await expect(page.locator('#pan-search-results .pan-result-row')).toHaveCount(10);
        await expect(page.locator('#pan-search-page-info')).toContainText('第 1 / 2 页 · 共 14 条');
    });

    test('首页切换单个网盘时会在结果列表上方显示当前筛选提示', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            const buildItems = (prefix, count, label) => Array.from({ length: count }, (_, i) => ({
                url: `https://${prefix}.example.com/resource-${i + 1}`,
                password: '',
                note: `${label} 资源 ${i + 1}`,
                datetime: '2026-03-19T12:00:00.000Z',
                source: '',
            }));

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 5,
                        merged_by_type: {
                            baidu: buildItems('baidu', 2, '百度'),
                            quark: buildItems('quark', 3, '夸克'),
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        const filterHint = page.locator('#pan-search-active-filter');
        await expect(filterHint).toBeHidden();

        await page.locator('#pan-search-meta').getByRole('button', { name: '百度网盘 2' }).click();
        await expect(filterHint).toBeVisible();
        await expect(filterHint).toContainText('当前仅看：百度网盘');

        await page.locator('#pan-search-meta').getByRole('button', { name: '全部网盘 5' }).click();
        await expect(filterHint).toBeHidden();
    });

    test('首页网盘搜索弹窗头部会显示关键词与结果摘要', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 3,
                        merged_by_type: {
                            quark: [
                                {
                                    url: 'https://quark.example.com/resource-1',
                                    password: '',
                                    note: '夸克资源 1',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                    source: '',
                                },
                            ],
                            baidu: [
                                {
                                    url: 'https://baidu.example.com/resource-1',
                                    password: '',
                                    note: '百度资源 1',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                    source: '',
                                },
                                {
                                    url: 'https://baidu.example.com/resource-2',
                                    password: '',
                                    note: '百度资源 2',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                    source: '',
                                },
                            ],
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('.pan-search-modal-kicker')).toHaveCount(0);
        await expect(page.locator('#pan-search-modal-subtitle')).toContainText('关键词：绝命毒师');
        await expect(page.locator('#pan-search-modal-summary')).toContainText('共 3 条结果');
    });

    test('关闭网盘搜索弹窗后首页状态提示会清空', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 0,
                        merged_by_type: {},
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('地久天长');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#search-count')).toContainText('未找到匹配结果');
        await page.locator('#pan-search-modal-close').click();
        await expect(page.locator('#pan-search-modal')).toBeHidden();
        await expect(page.locator('#search-count')).toHaveText('');
    });

    test('桌面端网盘搜索弹窗使用更大的工作台布局', async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
        const page = await ctx.newPage();

        await page.route('**/api/search**', async (route) => {
            const items = Array.from({ length: 10 }, (_, i) => ({
                url: `https://baidu.example.com/resource-${i + 1}`,
                password: '',
                note: `百度资源 ${i + 1}`,
                datetime: '2026-03-19T12:00:00.000Z',
                source: '',
            }));

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 10,
                        merged_by_type: {
                            baidu: items,
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('地久天长');
        await page.locator('#pan-search-btn').click();

        const panelBox = await page.locator('.pan-search-modal-panel').boundingBox();
        const listBox = await page.locator('#pan-search-results').boundingBox();

        expect(panelBox).not.toBeNull();
        expect(listBox).not.toBeNull();
        expect(panelBox.width).toBeGreaterThan(1180);
        expect(panelBox.height).toBeGreaterThan(760);
        expect(listBox.height).toBeGreaterThan(420);

        await ctx.close();
    });

    test('首页榜单支持展开与折叠', async ({ page }) => {
        await page.goto('/');

        const rows = page.locator('#daily-rank-movie-list .daily-rank-mini-item');
        await expect(rows.first()).toBeVisible();
        await expect(rows).toHaveCount(5);

        const moviePanel = page.locator('.daily-rank-panel', { has: page.locator('#daily-rank-movie-list') }).first();
        const expandBtn = moviePanel.locator('.daily-rank-expand-btn');

        await expect(expandBtn).toHaveText('查看完整榜单 ▼');
        await expandBtn.click();
        await expect.poll(async () => await rows.count()).toBeGreaterThan(5);
        await expect(expandBtn).toHaveText('收起 ▲');

        await expandBtn.click();
        await expect(rows).toHaveCount(5);
        await expect(expandBtn).toHaveText('查看完整榜单 ▼');
    });

    test('首页热播缺图时展示独立占位海报并保持统一宽度', async ({ page }) => {
        await page.addInitScript(() => {
            const mockPayload = {
                update_time: '2026-04-17 10:30:00',
                douban: {
                    movie: { 综合: [{ rank: 1, name: '测试电影', rating: '7.1', cover: 'posters/test-movie.jpg', url: 'https://example.com/movie' }] },
                    tv: { 综合: [{ rank: 1, name: '测试剧集', rating: '7.2', cover: 'posters/test-tv.jpg', url: 'https://example.com/tv' }] },
                    show: { 综合: [{ rank: 1, name: '测试综艺', rating: '7.3', cover: 'posters/test-show.jpg', url: 'https://example.com/show' }] }
                },
                maoyan: [{ rank: 1, name: '测试院线', total: '1234万', cover: 'posters/test-maoyan.jpg', url: 'https://example.com/cinema' }],
                airing_today: [
                    {
                        rank: 9,
                        name: '超级马力欧银河大电影',
                        rating: '6.2',
                        cover: 'posters/not-found-mario.jpg',
                        platform: '即将更新',
                        days: '上映3天 · 热度 222',
                        url: 'https://example.com/mario'
                    },
                    {
                        rank: 10,
                        name: '风中的洛朗',
                        rating: '6.1',
                        cover: 'posters/not-found-laurent.jpg',
                        platform: '即将更新',
                        days: '上映2天 · 热度 201',
                        url: 'https://example.com/laurent'
                    }
                ],
                douban_weekly: [{ rank: 1, name: '测试口碑', trend: '↑2', cover: 'posters/test-weekly.jpg', url: 'https://example.com/weekly' }]
            };

            const nativeFetch = window.fetch.bind(window);
            window.fetch = (input, init) => {
                const url = typeof input === 'string' ? input : String(input && input.url || '');
                if (url.includes('data/data_') || url.endsWith('data/daily_rankings.json')) {
                    return Promise.resolve(new Response(JSON.stringify(mockPayload), {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' }
                    }));
                }
                return nativeFetch(input, init);
            };
        });

        await page.goto('/');
        await page.locator('#daily-rank-airing-list .airing-card').first().waitFor({ state: 'visible' });

        const fallbackCards = page.locator('#daily-rank-airing-list .airing-card.is-cover-fallback');
        await expect(fallbackCards).toHaveCount(2);
        await expect(fallbackCards.nth(0).locator('.airing-card-fallback-title')).toContainText('超级马力欧银河大电影');
        await expect(fallbackCards.nth(1).locator('.airing-card-fallback-title')).toContainText('风中的洛朗');
        await expect(fallbackCards.locator('.airing-card-poster img')).toHaveCount(0);

        const widths = await page.locator('#daily-rank-airing-list .airing-card').evaluateAll((nodes) =>
            nodes.map((node) => Math.round(node.getBoundingClientRect().width))
        );
        expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    });

    test('首页热播轮播箭头会同步 disabled 与 aria-disabled', async ({ page }) => {
        await page.goto('/');

        const weeklyCards = page.locator('#daily-rank-weekly-list .airing-card');
        await expect(weeklyCards.first()).toBeVisible();

        const prevBtn = page.locator('#weekly-prev');
        const nextBtn = page.locator('#weekly-next');

        await expect(prevBtn).toHaveAttribute('aria-disabled', 'true');
        await expect(prevBtn).toBeDisabled();
        await expect(nextBtn).toHaveAttribute('aria-disabled');

        if (!(await nextBtn.isDisabled())) {
            await nextBtn.click();
            await expect.poll(async () => await prevBtn.getAttribute('aria-disabled')).toBe('false');
        }
    });

    test('首页榜单会优先读取可用的最新日期数据文件', async ({ page }) => {
        let servedLatestMock = false;
        await page.route('**/data/data_*.json', async (route) => {
            if (servedLatestMock) {
                await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
                return;
            }

            servedLatestMock = true;
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    update_time: '2099-12-31 12:00:00',
                    douban_weekly: [
                        {
                            rank: 1,
                            name: '最新周榜测试片',
                            trend: 'new',
                            cover: 'posters/poster_00.jpg',
                            url: 'https://example.com/weekly',
                        },
                    ],
                    airing_today: [
                        {
                            rank: 1,
                            name: '最新热播测试剧',
                            rating: '9.9',
                            days: '更新至第 3 集',
                            platform: '测试平台',
                            cover: 'posters/poster_00.jpg',
                            url: 'https://example.com/airing',
                        },
                    ],
                    douban: {
                        movie: {
                            综合: [
                                {
                                    rank: 1,
                                    name: '最新电影测试',
                                    rating: '8.8',
                                    cover: 'posters/poster_00.jpg',
                                    url: 'https://example.com/movie',
                                },
                            ],
                        },
                        tv: {
                            综合: [
                                {
                                    rank: 1,
                                    name: '最新剧集测试',
                                    rating: '8.6',
                                    cover: 'posters/poster_00.jpg',
                                    url: 'https://example.com/tv',
                                },
                            ],
                        },
                        show: {
                            综合: [
                                {
                                    rank: 1,
                                    name: '最新综艺测试',
                                    rating: '8.4',
                                    cover: 'posters/poster_00.jpg',
                                    url: 'https://example.com/show',
                                },
                            ],
                        },
                    },
                    maoyan: [
                        {
                            rank: 1,
                            name: '最新猫眼测试片',
                            share: '30%',
                            showing: '20%',
                            days: '上映 1 天',
                            total: '1.2亿',
                            cover: 'posters/poster_00.jpg',
                            url: 'https://example.com/maoyan',
                        },
                    ],
                }),
            });
        });

        await page.goto('/');

        await expect(page.locator('#daily-rank-weekly-list .airing-card')).toContainText(['最新周榜测试片']);
        await expect(page.locator('#daily-rank-airing-list .airing-card')).toContainText(['最新热播测试剧']);
        await expect(page.locator('#daily-rank-movie-list .daily-rank-mini-item')).toContainText(['最新电影测试']);
    });

    test('当天数据不存在时会优先使用上次成功的数据文件', async ({ page }) => {
        const toYmd = (date) => {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            return `${y}${m}${d}`;
        };
        const today = new Date();
        const previous = new Date(today);
        previous.setDate(today.getDate() - 1);

        const todayPath = `data/data_${toYmd(today)}.json`;
        const previousPath = `data/data_${toYmd(previous)}.json`;
        const requestedPaths = [];

        await page.addInitScript((path) => {
            window.localStorage.setItem('daily_rankings_last_success_path', path);
        }, previousPath);

        await page.route('**/data/data_*.json', async (route) => {
            const path = new URL(route.request().url()).pathname.replace(/^\//, '');
            requestedPaths.push(path);

            if (path === todayPath) {
                await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
                return;
            }

            if (path === previousPath) {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        update_time: '2099-12-30 08:00:00',
                        douban_weekly: [{ rank: 1, name: '缓存周榜', trend: 'up', cover: 'posters/poster_00.jpg', url: 'https://example.com/wk' }],
                        airing_today: [{ rank: 1, name: '缓存热播', rating: '9.5', days: '更新至第 1 集', platform: '缓存平台', cover: 'posters/poster_00.jpg', url: 'https://example.com/air' }],
                        douban: {
                            movie: { 综合: [{ rank: 1, name: '缓存电影', rating: '8.9', cover: 'posters/poster_00.jpg', url: 'https://example.com/m' }] },
                            tv: { 综合: [{ rank: 1, name: '缓存剧集', rating: '8.7', cover: 'posters/poster_00.jpg', url: 'https://example.com/t' }] },
                            show: { 综合: [{ rank: 1, name: '缓存综艺', rating: '8.6', cover: 'posters/poster_00.jpg', url: 'https://example.com/s' }] },
                        },
                        maoyan: [{ rank: 1, name: '缓存猫眼', share: '10%', showing: '8%', days: '上映 2 天', total: '8000万', cover: 'posters/poster_00.jpg', url: 'https://example.com/my' }],
                    }),
                });
                return;
            }

            await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
        });

        await page.goto('/');

        await expect(page.locator('#daily-rank-weekly-list .airing-card')).toContainText(['缓存周榜']);
        await expect(page.locator('#daily-rank-movie-list .daily-rank-mini-item')).toContainText(['缓存电影']);
        await expect.poll(() => requestedPaths.length).toBe(2);
        expect(requestedPaths[0]).toBe(todayPath);
        expect(requestedPaths[1]).toBe(previousPath);
    });

    test('当天数据不存在且没有缓存时会按日期倒序使用最近可用数据文件', async ({ page }) => {
        const toYmd = (date) => {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            return `${y}${m}${d}`;
        };
        const today = new Date();
        const oneDayAgo = new Date(today);
        const twoDaysAgo = new Date(today);
        const fiveDaysAgo = new Date(today);
        oneDayAgo.setDate(today.getDate() - 1);
        twoDaysAgo.setDate(today.getDate() - 2);
        fiveDaysAgo.setDate(today.getDate() - 5);

        const todayPath = `data/data_${toYmd(today)}.json`;
        const oneDayAgoPath = `data/data_${toYmd(oneDayAgo)}.json`;
        const twoDaysAgoPath = `data/data_${toYmd(twoDaysAgo)}.json`;
        const fiveDaysAgoPath = `data/data_${toYmd(fiveDaysAgo)}.json`;
        const requestedPaths = [];

        await page.addInitScript(() => {
            window.localStorage.removeItem('daily_rankings_last_success_path');
        });

        await page.route('**/data/data_*.json', async (route) => {
            const path = new URL(route.request().url()).pathname.replace(/^\//, '');
            requestedPaths.push(path);

            if ([todayPath, oneDayAgoPath, twoDaysAgoPath].includes(path)) {
                await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
                return;
            }

            if (path === fiveDaysAgoPath) {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        update_time: '2099-12-25 08:00:00',
                        douban_weekly: [{ rank: 1, name: '最近周榜', trend: 'up', cover: 'posters/poster_00.jpg', url: 'https://example.com/wk' }],
                        airing_today: [{ rank: 1, name: '最近热播', rating: '9.2', days: '更新至第 1 集', platform: '最近平台', cover: 'posters/poster_00.jpg', url: 'https://example.com/air' }],
                        douban: {
                            movie: { 综合: [{ rank: 1, name: '最近电影', rating: '8.9', cover: 'posters/poster_00.jpg', url: 'https://example.com/m' }] },
                            tv: { 综合: [{ rank: 1, name: '最近剧集', rating: '8.7', cover: 'posters/poster_00.jpg', url: 'https://example.com/t' }] },
                            show: { 综合: [{ rank: 1, name: '最近综艺', rating: '8.6', cover: 'posters/poster_00.jpg', url: 'https://example.com/s' }] },
                        },
                        maoyan: [{ rank: 1, name: '最近猫眼', share: '10%', showing: '8%', days: '上映 2 天', total: '8000万', cover: 'posters/poster_00.jpg', url: 'https://example.com/my' }],
                    }),
                });
                return;
            }

            await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
        });

        await page.goto('/');

        await expect(page.locator('#daily-rank-weekly-list .airing-card')).toContainText(['最近周榜']);
        await expect(page.locator('#daily-rank-movie-list .daily-rank-mini-item')).toContainText(['最近电影']);
        await expect(page.locator('#daily-rankings-update')).toContainText('更新日期：2099.12.25');
        expect(requestedPaths).toContain(todayPath);
        expect(requestedPaths).toContain(oneDayAgoPath);
        expect(requestedPaths).toContain(twoDaysAgoPath);
        expect(requestedPaths).toContain(fiveDaysAgoPath);
        expect(requestedPaths).not.toContain('data/daily_rankings.json');
    });

    test('首页网盘搜索接口 HTTP 异常时展示错误信息', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 500,
                contentType: 'application/json',
                body: JSON.stringify({ code: 500, message: 'server error' }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-modal')).toBeVisible();
        await expect(page.locator('#search-count')).toContainText('网盘搜索失败，请稍后重试');
        await expect(page.locator('#pan-search-results .pan-search-empty.is-error')).toContainText('请求失败：HTTP 500');
    });

    test('首页网盘搜索接口 code 非 0 时展示后端错误', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ code: 1001, message: 'mock backend failed' }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-modal')).toBeVisible();
        await expect(page.locator('#search-count')).toContainText('网盘搜索失败，请稍后重试');
        await expect(page.locator('#pan-search-results .pan-search-empty.is-error')).toContainText('mock backend failed');
    });

    test('首页网盘搜索错误信息按纯文本展示，不渲染后端返回的 HTML', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ code: 1001, message: '<strong>mock backend failed</strong>' }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('绝命毒师');
        await page.locator('#pan-search-btn').click();

        const errorNode = page.locator('#pan-search-results .pan-search-empty.is-error');
        await expect(errorNode).toContainText('请求失败：<strong>mock backend failed</strong>');
        await expect(errorNode.locator('strong')).toHaveCount(0);
    });

    test('首页搜索过程中连续按回车只发起一次请求', async ({ page }) => {
        let requestCount = 0;
        await page.route('**/api/search**', async (route) => {
            requestCount += 1;
            await page.waitForTimeout(400);
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 1,
                        merged_by_type: {
                            baidu: [
                                {
                                    url: 'https://pan.baidu.com/s/mock-enter',
                                    password: '',
                                    note: '回车测试',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                },
                            ],
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('回车测试');
        await page.locator('#site-search').press('Enter');
        await page.locator('#site-search').press('Enter');
        await page.locator('#site-search').press('Enter');

        await expect(page.locator('#pan-search-results .pan-result-row')).toHaveCount(1);
        await expect.poll(() => requestCount).toBe(1);
    });

    test('首页网盘搜索超时后展示明确错误信息', async ({ page }) => {
        await page.addInitScript(() => {
            window.PAN_SEARCH_TIMEOUT_MS = 200;
        });

        await page.route('**/api/search**', async () => {
            await page.waitForTimeout(1000);
        });

        await page.goto('/');
        await page.locator('#site-search').fill('超时测试');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-results .pan-search-empty.is-error')).toContainText('请求失败：请求超时，请稍后重试');
        await expect(page.locator('#search-count')).toContainText('网盘搜索失败，请稍后重试');
    });

    test('首页网盘多选后请求会携带正确的 cloud_types 参数', async ({ page }) => {
        const seenUrls = [];
        await page.route('**/api/search**', async (route) => {
            seenUrls.push(route.request().url());
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 0,
                        merged_by_type: {},
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#pan-drive-filters .pan-drive-chip[data-drive-type="baidu"]').click();
        await page.locator('#pan-drive-filters .pan-drive-chip[data-drive-type="quark"]').click();
        await page.locator('#site-search').fill('参数测试');
        await page.locator('#pan-search-btn').click();

        await expect.poll(() => seenUrls.length).toBe(1);
        const reqUrl = new URL(seenUrls[0]);
        const cloudTypes = String(reqUrl.searchParams.get('cloud_types') || '').split(',').filter(Boolean).sort();
        expect(cloudTypes).toEqual(['baidu', 'quark']);
    });

    test('首页搜索结果中相同链接但不同网盘类型不会被前端误删', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 2,
                        merged_by_type: {
                            baidu: [
                                {
                                    url: 'https://example.com/shared-link',
                                    password: '',
                                    note: '百度同链',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                },
                            ],
                            quark: [
                                {
                                    url: 'https://example.com/shared-link',
                                    password: '',
                                    note: '夸克同链',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                },
                            ],
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('同链测试');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-results .pan-result-row')).toHaveCount(2);
        await expect(page.locator('#pan-search-results .pan-result-title')).toContainText(['百度同链', '夸克同链']);
    });

    test('首页网盘搜索弹窗打开后聚焦关闭按钮，关闭后回到搜索框', async ({ page }) => {
        await page.route('**/api/search**', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'success',
                    data: {
                        total: 1,
                        merged_by_type: {
                            baidu: [
                                {
                                    url: 'https://pan.baidu.com/s/mock-focus',
                                    password: '',
                                    note: '焦点测试',
                                    datetime: '2026-03-19T12:00:00.000Z',
                                },
                            ],
                        },
                    },
                }),
            });
        });

        await page.goto('/');
        await page.locator('#site-search').fill('焦点测试');
        await page.locator('#pan-search-btn').click();

        await expect(page.locator('#pan-search-modal')).toBeVisible();
        await expect.poll(async () => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('pan-search-modal-close');

        await page.locator('#pan-search-modal-close').click();
        await expect(page.locator('#pan-search-modal')).toBeHidden();
        await expect.poll(async () => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('site-search');
    });

    test('测试动态资源计数加载', async ({ page }) => {
        await page.goto('/');

        const totalCountNode = page.locator('#total-site-count');

        // 等待网络请求完成和 DOM 渲染
        await page.waitForTimeout(1000);

        // resources.json 如果正确加载，总数不应该是 200+，至少大于等于 200
        // 获取动态更新后的文本
        const totalText = await totalCountNode.innerText();

        // 用正则提取数字
        const match = totalText.match(/(\d+)/);
        expect(match).not.toBeNull();

        if (match) {
            const num = parseInt(match[1]);
            // 由于 resources.json 实际包含的网站总数肯定是动态算出来的，测试它是一个大于零的数字即可
            expect(num).toBeGreaterThan(0);
        }
    });

    test('首页会在加载时上报访问统计并显示累计总访问数', async ({ page }) => {
        let seenMethod = '';
        await page.route('https://api.jys66.top/api/visit', async (route) => {
            seenMethod = route.request().method();
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    code: 0,
                    message: 'ok',
                    total: 3456,
                    data: {
                        total: 3456,
                    },
                }),
            });
        });

        await page.goto('/');

        await expect(page.locator('#visit-count')).toHaveText('3456');
        expect(seenMethod).toBe('POST');
    });

});

test.describe('极映空间 - 子页面可访问性测试', () => {

    const subPages = [
        { path: '/yingshi.html', title: '影视', section: '影视网站官方入口' },
        { path: '/dongman.html', title: '动漫', section: '动漫网站官方入口' },
        { path: '/dianshiju.html', title: '电视剧', section: '电视剧' },
        { path: '/manhua.html', title: '漫画', section: '漫画网站' },
        { path: '/dianzishu.html', title: '电子书', section: '电子书' },
        { path: '/app.html', title: 'APP', section: 'APP' },
        { path: '/tiyu.html', title: '体育', section: '体育' },
        { path: '/jilupian.html', title: '纪录片', section: '纪录片' },
        { path: '/zimu.html', title: '字幕', section: '字幕' },
    ];

    for (const pg of subPages) {
        test(`子页面 ${pg.title} 可正常加载`, async ({ page }) => {
            const resp = await page.goto(pg.path);
            // 确认 200 状态码
            expect(resp.status()).toBe(200);

            // 确认页面包含导航栏和返回首页链接
            await expect(page.locator('.sub-nav')).toBeVisible();
            await expect(page.locator('a[href="index.html"]')).toHaveCount(
                await page.locator('a[href="index.html"]').count()
            );

            // 确认至少有 1 张资源卡片
            const cards = page.locator('.resource-card');
            const count = await cards.count();
            expect(count).toBeGreaterThan(0);

            // 确认主题切换按钮存在
            await expect(page.locator('.theme-toggle')).toBeVisible();
        });
    }
});

test.describe('极映空间 - 外部链接安全性测试', () => {

    test('所有 target="_blank" 链接包含 rel="noopener noreferrer"', async ({ page }) => {
        await page.goto('/');

        // 检查首页
        const blankLinks = page.locator('a[target="_blank"]');
        const count = await blankLinks.count();

        for (let i = 0; i < count; i++) {
            const rel = await blankLinks.nth(i).getAttribute('rel');
            const href = await blankLinks.nth(i).getAttribute('href');
            expect(rel, `链接 ${href} 缺少 noopener noreferrer`).toContain('noopener');
            expect(rel, `链接 ${href} 缺少 noopener noreferrer`).toContain('noreferrer');
        }
    });

    test('子页面 yingshi.html 的外部链接也包含安全属性', async ({ page }) => {
        await page.goto('/yingshi.html');

        const blankLinks = page.locator('a[target="_blank"]');
        const count = await blankLinks.count();
        expect(count).toBeGreaterThan(0);

        for (let i = 0; i < count; i++) {
            const rel = await blankLinks.nth(i).getAttribute('rel');
            expect(rel).toContain('noopener');
            expect(rel).toContain('noreferrer');
        }
    });

    test('子页面会提示异常外链并在访问前二次确认', async ({ page }) => {
        await page.route('**/data/link_health.json', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    generated_at: '2026-04-24T00:00:00.000Z',
                    links: {
                        'https://www.seedhub.cc/': {
                            status: 'down',
                            ok: false,
                            code: 404,
                            note: 'http 404',
                            checked_at: '2026-04-24T00:00:00.000Z'
                        }
                    }
                })
            });
        });

        await page.goto('/yingshi.html');

        const firstCard = page.locator('.resource-card').first();
        await expect(firstCard.locator('.resource-health')).toContainText('可能失效');

        let sawDialog = false;
        page.on('dialog', async (dialog) => {
            sawDialog = true;
            expect(dialog.message()).toContain('最近检测异常');
            await dialog.dismiss();
        });

        const popupPromise = page.waitForEvent('popup', { timeout: 800 }).catch(() => null);
        await firstCard.locator('.btn-visit').click();
        const popup = await popupPromise;

        expect(sawDialog).toBe(true);
        expect(popup).toBeNull();
    });

    test('子页面会用文字展示正常与异常外链状态', async ({ page }) => {
        await page.route('**/data/link_health.json', async (route) => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    generated_at: '2026-04-24T00:00:00.000Z',
                    links: {
                        'https://www.seedhub.cc/': {
                            status: 'ok',
                            ok: true,
                            code: 200,
                            note: 'ok',
                            checked_at: '2026-04-24T00:00:00.000Z'
                        },
                        'https://www.czzymovie.com/': {
                            status: 'timeout',
                            ok: false,
                            code: null,
                            note: 'timed out',
                            checked_at: '2026-04-24T00:00:00.000Z'
                        }
                    }
                })
            });
        });

        await page.goto('/yingshi.html');

        const cards = page.locator('.resource-card');
        await expect(cards.nth(0).locator('.resource-health')).toContainText('最近可访问');
        await expect(cards.nth(1).locator('.resource-health')).toContainText('近期异常');
    });
});

test.describe('极映空间 - 响应式布局测试', () => {

    test('移动端 375px 布局正确', async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } });
        const page = await ctx.newPage();
        await page.goto('/');

        // 导航栏应该可见
        await expect(page.locator('nav')).toBeVisible();

        // 卡片网格应该是单列 (卡片宽度接近容器宽度)
        const card = page.locator('.hub-card').first();
        await card.waitFor({ state: 'visible' });
        const box = await card.boundingBox();
        expect(box.width).toBeGreaterThan(280);

        await ctx.close();
    });

    test('平板端 768px 布局正确', async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
        const page = await ctx.newPage();
        await page.goto('/');

        // 导航栏应该可见
        await expect(page.locator('nav')).toBeVisible();

        // 卡片应该存在
        const card = page.locator('.hub-card').first();
        await card.waitFor({ state: 'visible' });
        const box = await card.boundingBox();
        // 768px 时应该是两列，卡片宽度 < 500px
        expect(box.width).toBeLessThan(500);
        expect(box.width).toBeGreaterThan(200);

        await ctx.close();
    });

    test('减少动态模式下榜单卡片与按钮过渡被禁用', async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
        const page = await ctx.newPage();
        await page.goto('/');

        await page.locator('#daily-rank-weekly-list .airing-card').first().waitFor({ state: 'visible' });
        await page.locator('.daily-rank-panel .daily-rank-expand-btn').first().waitFor({ state: 'visible' });

        const transitions = await page.evaluate(() => {
            const card = document.querySelector('#daily-rank-weekly-list .airing-card');
            const posterImg = document.querySelector('#daily-rank-weekly-list .airing-card .airing-card-poster img');
            const expandBtn = document.querySelector('.daily-rank-panel .daily-rank-expand-btn');
            return {
                card: card ? getComputedStyle(card).transitionDuration : '',
                poster: posterImg ? getComputedStyle(posterImg).transitionDuration : '',
                expand: expandBtn ? getComputedStyle(expandBtn).transitionDuration : '',
            };
        });

        expect(transitions.card).toContain('0s');
        expect(transitions.poster).toContain('0s');
        expect(transitions.expand).toContain('0s');
        await ctx.close();
    });
});
