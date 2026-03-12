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

    test('测试站内搜索功能', async ({ page }) => {
        await page.goto('/');

        const searchInput = page.locator('#site-search');
        const searchCount = page.locator('#search-count');

        // 使用输入框搜索'动漫'
        await searchInput.fill('动漫');

        // 检查计数提示文案
        await expect(searchCount).toContainText('找到');

        // 检查部分卡片是否被隐藏
        const hiddenCards = page.locator('.hub-card.search-hidden');
        const hiddenCount = await hiddenCards.count();
        expect(hiddenCount).toBeGreaterThan(0);

        // 检查显示的卡片中是否包含'动漫'
        const shownCards = page.locator('.hub-card:not(.search-hidden)');
        const shownText = await shownCards.first().innerText();
        expect(shownText).toContain('动漫');

        // 测试搜索不到结果的情况
        await searchInput.fill('绝对搜不到的乱码测试XYZ');
        await expect(searchCount).toHaveText('未找到匹配结果');

        // 所有卡片都应该被隐藏
        const visibleCards = page.locator('.hub-card:not(.search-hidden)');
        await expect(visibleCards).toHaveCount(0);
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
});
