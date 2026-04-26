# Homepage Airing Card Fix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 修复首页 `今日热播动态` 的异常卡片高度和缺图重复海报问题。

**Architecture:** 保持现有榜单数据结构不变，只在首页热播卡片渲染链路增加更稳健的封面候选解析、缺图占位渲染和更严格的卡片宽高约束。通过 Playwright 回归测试覆盖缺图和布局稳定性，避免同类问题再次出现。

**Tech Stack:** 原生 HTML/CSS/JavaScript、Playwright、Node test

---

### Task 1: 为热播卡片补充失败用例

**Files:**
- Modify: `tests/navigation.spec.js`

**Step 1: Write the failing test**

- 增加一个首页测试，mock 榜单请求返回 2 条缺图热播数据。
- 断言：
  - `.airing-card.is-cover-fallback` 数量为 2
  - 两张占位卡分别展示各自作品名
  - 两张卡片宽度一致

**Step 2: Run test to verify it fails**

Run: `npx playwright test tests/navigation.spec.js -g "首页热播缺图时展示独立占位海报并保持统一宽度" --reporter=line`

Expected: FAIL，因为当前实现仍会回退统一默认海报，且没有 fallback class。

**Step 3: Commit**

```bash
git add tests/navigation.spec.js
git commit -m "test: cover homepage airing card fallback behavior"
```

### Task 2: 修复热播卡片缺图和候选封面解析

**Files:**
- Modify: `common.js`

**Step 1: Write minimal implementation**

- 扩展 `resolveRankingCover()`，支持本地 `jpg/webp/png` 的互相兜底。
- 扩展 `applyImageSourceChain()`，允许在候选资源全部失败时触发回调。
- 在 `renderAiringCards()` 中为热播卡片注入缺图占位态，避免落到统一默认海报。

**Step 2: Run targeted test**

Run: `npx playwright test tests/navigation.spec.js -g "首页热播缺图时展示独立占位海报并保持统一宽度" --reporter=line`

Expected: PASS

**Step 3: Commit**

```bash
git add common.js tests/navigation.spec.js
git commit -m "fix: harden homepage airing card cover fallback"
```

### Task 3: 收紧热播卡片布局

**Files:**
- Modify: `style.css`

**Step 1: Write minimal implementation**

- 为 `.airing-card-scroll` 增加统一起始对齐。
- 为 `.airing-card` 增加显式宽度、最小宽度、最大宽度和列布局。
- 增加 `.airing-card.is-cover-fallback` 及占位海报样式。

**Step 2: Run targeted tests**

Run: `npx playwright test tests/navigation.spec.js -g "首页热播缺图时展示独立占位海报并保持统一宽度" --reporter=line`

Expected: PASS

**Step 3: Commit**

```bash
git add style.css common.js tests/navigation.spec.js
git commit -m "fix: stabilize homepage airing card layout"
```

### Task 4: 验证整站无回归

**Files:**
- Verify only

**Step 1: Run full frontend suite**

Run: `npx playwright test --reporter=line`

Expected: PASS

**Step 2: Run backend suite**

Run: `node --test tests/*.mjs --test-reporter=spec`

Expected: PASS

**Step 3: Commit**

```bash
git add common.js style.css tests/navigation.spec.js docs/plans/2026-04-17-homepage-airing-card-design.md docs/plans/2026-04-17-homepage-airing-card-fix.md
git commit -m "fix: harden homepage airing cards"
```
