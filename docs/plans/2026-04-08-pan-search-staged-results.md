# Pan Search Staged Results Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make pan search return fast local/domestic results first, then append live TG results from the US collector in a second request.

**Architecture:** Keep the current `/api/search` entry point, but split the backend execution path by a new `stage` query parameter. The frontend performs a fast request first, renders immediately, then sends a second incremental request for `tg_live` and merges the returned items into the open modal without resetting filters or pagination.

**Tech Stack:** Static HTML + browser JavaScript in `common.js`, Node.js HTTP server in `server.js`, existing local merged index, embedded providers, fetch + AbortController, node:test.

---

### Task 1: Define staged search contract

**Files:**
- Modify: `/Users/beck/movie-navigation/server.js`
- Modify: `/Users/beck/movie-navigation/common.js`
- Test: `/Users/beck/movie-navigation/tests/server.staged-search.test.mjs`

**Step 1: Write the failing backend contract test**

Create a new test that starts `server.js` with only local index data plus a mocked TG provider path, then asserts:

- `stage=fast` returns local/domestic results and does not include live TG provider stats
- `stage=tg_live` returns only TG results
- default request without `stage` still works

**Step 2: Run test to verify it fails**

Run: `cd /Users/beck/movie-navigation && node --test tests/server.staged-search.test.mjs`

Expected: FAIL because `stage` is not implemented yet.

**Step 3: Add stage parsing to backend**

In `/Users/beck/movie-navigation/server.js`:

- Parse `stage` from `incoming.searchParams`
- Support values:
  - `fast`
  - `tg_live`
  - default empty
- Include `stage` in cache key generation

**Step 4: Implement provider selection by stage**

Update embedded search provider selection so that:

- `fast`:
  - includes `searchLocalIndex()`
  - includes domestic providers
  - excludes `providerTG()`
- `tg_live`:
  - excludes local/domestic providers
  - includes only `providerTG()`
- default:
  - preserves current full aggregation behavior

**Step 5: Add stage metadata to response**

Ensure response `meta` includes:

- `stage`
- `has_more`
- `pending_sources`
- `is_incremental`

**Step 6: Run backend staged test again**

Run: `cd /Users/beck/movie-navigation && node --test tests/server.staged-search.test.mjs`

Expected: PASS

**Step 7: Commit**

```bash
git add /Users/beck/movie-navigation/server.js /Users/beck/movie-navigation/tests/server.staged-search.test.mjs
git commit -m "feat: add staged search backend contract"
```

### Task 2: Make frontend issue two-phase search requests

**Files:**
- Modify: `/Users/beck/movie-navigation/common.js`
- Test: `/Users/beck/movie-navigation/tests/navigation.spec.js`

**Step 1: Add frontend helpers for staged endpoints**

In `/Users/beck/movie-navigation/common.js`, add endpoint builders:

- `buildPanSearchEndpoint(keyword, driveTypes, stage)`
- `mergePanItems(existingItems, nextItems)`

Keep the existing endpoint behavior when `stage` is omitted.

**Step 2: Track active staged search state**

Add client state fields inside `initPanSearch()`:

- `activeSearchRunId`
- `activeSupplementController`
- `isSupplementing`

**Step 3: Update fast search flow**

Modify `runSearch()` so that:

- it requests `stage=fast`
- renders returned items immediately
- stores `searchRunId`
- checks whether `meta.pending_sources` includes `tg_live`

**Step 4: Trigger TG incremental fetch**

If `tg_live` is pending:

- send second request with `stage=tg_live`
- abort if modal closes or a new search starts
- ignore late responses from stale `searchRunId`

**Step 5: Merge incremental TG results without UI reset**

After TG response:

- extract items with current `extractPanItems()`
- dedupe and merge into `allItems`
- keep active filter
- keep current page where valid
- update badges, counts, rows, pagination

**Step 6: Add modal status messaging**

Show clear states in existing UI:

- fast stage loading
- fast stage ready
- TG supplement in progress
- TG supplement completed

Reuse current subtitle/summary/status nodes instead of adding new DOM structure unless necessary.

**Step 7: Run UI test**

Run the existing relevant Playwright or node-based UI test that covers modal search behavior.

Expected: PASS after adapting assertions if counts now increase after supplement.

**Step 8: Commit**

```bash
git add /Users/beck/movie-navigation/common.js /Users/beck/movie-navigation/tests/navigation.spec.js
git commit -m "feat: render pan search results in two stages"
```

### Task 3: Protect caching, dedupe, and backward compatibility

**Files:**
- Modify: `/Users/beck/movie-navigation/server.js`
- Test: `/Users/beck/movie-navigation/tests/server.staged-search.test.mjs`

**Step 1: Extend cache key to include stage**

Update the cache-key builder so `fast`, `tg_live`, and default searches do not overwrite one another.

**Step 2: Preserve default compatibility**

Verify that no-`stage` calls still return the same shape expected by current frontend consumers.

**Step 3: Add dedupe precedence rule**

When merging frontend items, prefer the newer `datetime`; if equal, keep the already-rendered item to avoid visible row churn.

**Step 4: Add regression assertions**

Extend tests to assert:

- duplicate `driveType + url` does not create two rows
- `stage=fast` and default searches are both valid
- `stage=tg_live` does not include local-only results

**Step 5: Run tests**

Run:

```bash
cd /Users/beck/movie-navigation
node --test tests/server.staged-search.test.mjs
```

Expected: PASS

**Step 6: Commit**

```bash
git add /Users/beck/movie-navigation/server.js /Users/beck/movie-navigation/tests/server.staged-search.test.mjs
git commit -m "fix: isolate staged search cache and dedupe behavior"
```

### Task 4: Verify end-to-end behavior manually

**Files:**
- Modify: `/Users/beck/movie-navigation/common.js` if polish is needed
- Modify: `/Users/beck/movie-navigation/server.js` if polish is needed

**Step 1: Start local server with representative env**

Run with:

```bash
cd /Users/beck/movie-navigation
PORT=8080 SEARCH_PROVIDER=embedded_multi LOCAL_INDEX_PATH=/Users/beck/movie-navigation/data/pan_index.json node server.js
```

**Step 2: Open the homepage and test one keyword**

Verify:

- modal opens quickly
- first batch appears before TG supplement
- counts increase after TG supplement when applicable
- closing modal aborts supplement updates

**Step 3: Sanity check API directly**

Run:

```bash
curl "http://127.0.0.1:8080/api/search?kw=太阳之子&res=merge&src=all&stage=fast"
curl "http://127.0.0.1:8080/api/search?kw=太阳之子&res=merge&src=all&stage=tg_live"
curl "http://127.0.0.1:8080/api/search?kw=太阳之子&res=merge&src=all"
```

Expected:

- first returns fast results only
- second returns TG-only incremental results
- third remains backward compatible

**Step 4: Commit**

```bash
git add /Users/beck/movie-navigation/server.js /Users/beck/movie-navigation/common.js
git commit -m "chore: verify staged pan search behavior"
```
