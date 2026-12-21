# 네이버 식당 리뷰 별점 낮은순 확장 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 네이버 플레이스 식당 리뷰 탭에 "별점 낮은순" 버튼을 붙이는 크롬 확장(Manifest V3)을 만든다. 버튼을 누르면 리뷰를 최대 150개까지 불러온 뒤 별점이 낮은 순으로 보여 준다.

**Architecture:** 순수 로직(`src/core.js`: 별점 파싱, 정렬 순서, 요약)과 DOM 조작(`src/content.js`)을 분리한다. 정렬은 DOM 노드를 옮기지 않고 리뷰 목록 `ul`을 flex column으로 바꾼 뒤 `li.style.order`로 순서를 바꾼다. 네이버(React)가 관리하는 DOM을 건드리지 않아야 이후 "더보기"나 재렌더링이 깨지지 않는다.

**Tech Stack:** 순수 JS(빌드 도구 없음), Chrome MV3 content script, 테스트는 Node 22 `node --test`

**Spec:** `docs/design.md`

## Global Constraints

- 대상 URL: `https://pcmap.place.naver.com/*`, `https://m.place.naver.com/*`. content script는 `all_frames: true`. 동작은 pathname에 `/review/`가 있을 때만.
- 불러올 최대 리뷰 수: `MAX_REVIEWS = 150` (상수, 옵션 화면 없음)
- 외부 요청 없음, 저장 없음, `permissions` 비움
- 별점이 없는 리뷰는 맨 아래. 같은 별점 안에서는 원래 순서 유지(안정 정렬)
- UI 문구: 버튼 `별점 낮은순` / 진행 `불러오는 중 {n}/150` / 요약 `1점 {a} · 2점 {b} · 3점 {c} · 4점 {d} · 5점 {e}` (별점 없음이 있으면 ` · 별점 없음 {x}` 추가) / 토글 `1~2점만 보기` / 복원 `원래 순서로`

## 실제 페이지에서 확인한 구조 (2026-12-21, m.place·pcmap 동일)

- 리뷰 목록: `ul#_review_list`, 리뷰 항목: `li[data-review-id]`. 광고 등 `data-review-id`가 없는 `li`가 섞여 있다.
- 별점: 항목 안의 `<div><span class="pui__blind">별점</span><svg/>5<span class="pui__blind">점</span></div>`. 그 div의 textContent는 `별점5점`이다.
- 더보기: `a[data-nlog-area="plc_rrv.more"]` (텍스트 `펼쳐서 더보기`). 누르면 같은 `ul`에 10개씩 추가된다. 더 불러올 게 없으면 사라진다.

## Review Focus

1. 리뷰 본문에 "별점 1점" 같은 글이 있는 경우: 본문이 아니라 별점 표시 요소에서만 읽어야 한다 → Task 1의 `parseRatingText`는 별점 div 텍스트만 받고, Task 2는 `별점` 라벨의 부모 div만 넘긴다.
2. 광고 `li`(`data-review-id` 없음): 정렬 후 맨 아래로 보내고, "1~2점만 보기"에서는 숨긴다 → Task 2 수동 검증 항목
3. 리뷰가 150개보다 적거나 0개인 가게: 더보기가 사라지면 즉시 멈추고, 0개면 `리뷰가 없어요`를 보여 준다 → Task 2
4. 더보기가 남아 있는데 클릭해도 개수가 늘지 않는 경우(네트워크 지연·차단): 6초 동안 늘지 않으면 지금까지 불러온 만큼만 정렬한다 → Task 2 `loadReviews`의 timeout
5. 소수점 별점(예: `4.5`)이나 SPA로 탭을 이동한 경우: 소수 파싱은 Task 1 테스트로 다룬다. 탭 이동은 `/review/`를 떠나면 버튼을 숨기고 돌아오면 다시 붙인다 → Task 2 (URL 변화 감시)

---

### Task 1: 순수 로직 `core.js`

**Files:**
- Create: `src/core.js`
- Test: `tests/core.test.js`
- Create: `package.json` (`{"name":"naver-review-sorter","private":true,"scripts":{"test":"node --test tests/"}}`)

**Interfaces:**
- Produces (전역 `globalThis.NRS`와 `module.exports` 양쪽으로 노출):
  - `parseRatingText(text: string) -> number | null`: `/별점\s*(\d+(?:\.\d+)?)\s*점?/`로 읽고, 범위가 0~5가 아니면 null
  - `computeOrder(ratings: (number|null)[]) -> number[]`: 각 인덱스의 CSS order 값(0부터). 오름차순 안정 정렬, null은 맨 뒤
  - `summarize(ratings: (number|null)[]) -> {1:n,2:n,3:n,4:n,5:n,none:n}`: 소수는 `Math.floor`(최소 1)로 구간에 넣는다
  - `formatSummary(s) -> string`: Global Constraints의 요약 문구

- [ ] **Step 1: 실패하는 테스트 작성** `tests/core.test.js` (`node:test`, `node:assert/strict`, `require('../src/core.js')`)

```js
test('parseRatingText', () => {
  assert.equal(parseRatingText('별점5점'), 5);
  assert.equal(parseRatingText('별점 1 점'), 1);
  assert.equal(parseRatingText('별점4.5점'), 4.5);
  assert.equal(parseRatingText('맛있어요'), null);
  assert.equal(parseRatingText('별점9점'), null);
});
test('computeOrder: 오름차순, 안정, null은 뒤', () => {
  assert.deepEqual(computeOrder([5, 1, null, 3, 1]), [3, 0, 4, 2, 1]);
  assert.deepEqual(computeOrder([]), []);
});
test('summarize/formatSummary', () => {
  const s = summarize([5, 1, null, 4.5, 1]);
  assert.deepEqual(s, {1: 2, 2: 0, 3: 0, 4: 1, 5: 1, none: 1});
  assert.equal(formatSummary(s), '1점 2 · 2점 0 · 3점 0 · 4점 1 · 5점 1 · 별점 없음 1');
  assert.equal(formatSummary(summarize([2])), '1점 0 · 2점 1 · 3점 0 · 4점 0 · 5점 0');
});
```

- [ ] **Step 2:** `npm test` → `parseRatingText is not a function` 등으로 FAIL
- [ ] **Step 3:** `src/core.js` 구현 (IIFE. 마지막에 `globalThis.NRS = api; if (typeof module !== 'undefined') module.exports = api;`)
- [ ] **Step 4:** `npm test` → 3 tests PASS
- [ ] **Step 5:** `git add -A && git commit -m "feat: rating parse/sort/summary core"`

### Task 2: content script, UI, manifest

**Files:**
- Create: `manifest.json`, `src/content.js`, `src/content.css`, `icons/icon128.png` (단색 별 아이콘. 없으면 manifest에서 icons를 빼도 된다)

**Interfaces:**
- Consumes: `globalThis.NRS` (Task 1). manifest의 `content_scripts.js` 순서는 `["src/core.js","src/content.js"]`
- content.js 내부 함수:
  - `getRatingEl(li) -> Element|null`: li 안에서 textContent가 정확히 `별점`인 `span`의 부모
  - `loadReviews(max: number, onProgress: (n) => void) -> Promise<number>`: `#_review_list > li[data-review-id]` 개수가 `max` 이상이거나 더보기 버튼이 없으면 끝낸다. 클릭 뒤 300ms 간격으로 개수를 확인하고, 6초 동안 늘지 않으면 끝낸다
  - `applySort()` / `restore()` / `setLowOnly(on: boolean)`

**manifest.json 핵심값:** `manifest_version: 3`, `name: "네이버 리뷰 별점 낮은순"`, `version: "1.0.0"`, `content_scripts[0].matches`는 Global Constraints의 두 URL, `css: ["src/content.css"]`, `run_at: "document_idle"`, `all_frames: true`

**UI 동작:**
- `/review/` 경로에서만 오른쪽 아래 고정 버튼(`#nrs-btn`, 문구 `별점 낮은순`)을 둔다. 1초마다 `location.pathname`을 확인해 붙이거나 뗀다
- 버튼을 누르면 `loadReviews` 동안 버튼이 비활성화되고 문구가 `불러오는 중 {n}/150`으로 바뀐다
- `applySort`: `ul#_review_list`에 클래스 `nrs-sorted`(CSS `display:flex; flex-direction:column`)를 단다. 리뷰 li에는 `computeOrder` 값을, 그 밖의 li에는 `order: 9999`를 준다. 목록 바로 위(`ul.before`)에 패널 `#nrs-panel`(요약 문구, `1~2점만 보기` 체크박스, `원래 순서로` 버튼)을 넣고, 패널로 스크롤한다
- `setLowOnly(true)`: 별점이 3 이상이거나 없는 li와 광고 li에 클래스 `nrs-hidden`(`display:none !important`)을 단다
- `restore`: `nrs-sorted`, 각 li의 `style.order`, `nrs-hidden`, 패널을 모두 제거한다
- 정렬 상태에서 더보기로 새 li가 들어오는 경우는 따로 처리하지 않는다(order가 없는 li는 0이라 위로 감). 대신 정렬 중에는 더보기 링크의 부모에 `nrs-hidden`을 달고, restore할 때 다시 보이게 한다
- 리뷰가 0개면 패널에 `리뷰가 없어요`만 보여 준다

- [ ] **Step 1:** 위 파일들을 작성한다
- [ ] **Step 2: 실제 페이지에서 검증 (Playwright).** `https://m.place.naver.com/restaurant/36250128/review/visitor`를 열고 `core.js`, `content.js`, `content.css` 내용을 `addScriptTag`/`addStyleTag`로 주입한다. `#nrs-btn`을 클릭하고 확인할 것:
  - 정렬 뒤 리뷰 li 개수가 `>= 100`이고 `<= 160`
  - 보이는 순서대로 읽은 별점이 오름차순(`getComputedStyle(li).order` 기준으로 정렬해서 확인)
  - 패널 요약 문구가 `/^1점 \d+ · 2점 \d+ · 3점 \d+ · 4점 \d+ · 5점 \d+/`에 맞음
  - 광고 li의 order가 9999
  - `1~2점만 보기`를 켜면 보이는 리뷰 li가 모두 별점 2 이하
  - `원래 순서로`를 누르면 `.nrs-sorted`, `#nrs-panel`, `[style*="order"]`가 모두 0개
  - 콘솔 에러 0개
- [ ] **Step 3:** `https://pcmap.place.naver.com/restaurant/36250128/review/visitor`에서 Step 2를 반복한다
- [ ] **Step 4:** 리뷰가 적은 가게(검색 결과 중 리뷰 50개 미만인 곳)에서 더보기가 사라지면 멈추는지 확인한다
- [ ] **Step 5:** `git add -A && git commit -m "feat: content script, UI, manifest"`

### Task 3: 설치 안내

**Files:** Create: `README.md` (한국어: `chrome://extensions` → 개발자 모드 → "압축해제된 확장 프로그램을 로드" → 이 폴더 선택. 네이버 지도에서 식당 → 리뷰 탭 → 오른쪽 아래 버튼. 한계: 네이버가 화면 구조를 바꾸면 동작하지 않을 수 있음)

- [ ] **Step 1:** README를 작성하고 `node -e "JSON.parse(require('fs').readFileSync('manifest.json'))"`로 manifest를 검사한다
- [ ] **Step 2:** `git add -A && git commit -m "docs: install guide"`
