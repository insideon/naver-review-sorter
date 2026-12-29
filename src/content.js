// 네이버 플레이스 리뷰 탭에 "별점 낮은순" 버튼을 붙인다.
// 정렬은 DOM 노드를 옮기지 않고 CSS order로만 바꾼다 (네이버 React 렌더링 보호).
(function () {
  if (window.__nrsLoaded) return;
  window.__nrsLoaded = true;

  const NRS = globalThis.NRS;
  const STEP = 100;            // 한 번에 불러올 리뷰 수 (처음, 그리고 "더 불러오기"마다)
  const STARLESS_RUN = 10;     // 최신순에서 끝의 이만큼이 모두 별점 없음이면 별점 도입 이전 구간
  const SORT_SEL = 'a[data-nlog-area^="plc_rrv.sort"]';
  const SORT_RECENT_SEL = 'a[data-nlog-area="plc_rrv.sortrecent"]';
  const LIST_SEL = '#_review_list';
  const ITEM_SEL = '#_review_list > li[data-review-id]';
  const MORE_SEL = 'a[data-nlog-area="plc_rrv.more"]';
  const STALL_MS = 6000;
  const POLL_MS = 300;

  // gen이 바뀌면 진행 중인 불러오기는 취소된다. 정렬 상태는 teardown() 하나로만 정리한다.
  let gen = 0;
  let busy = false;
  let hiddenMore = null;
  let observer = null;
  let activePath = null;
  let target = STEP;           // 이번에 불러올 목표 개수
  let prevSortArea = null;     // 확장이 최신순으로 바꿨다면, 사용자가 원래 보던 정렬 버튼의 data-nlog-area
  const filterStars = new Set(); // 분포 막대에서 고른 별점 칸들. 비어 있으면 전체 보기.

  // "리뷰 탭 안내를 닫았음" 표시 하나만 확장 전용 저장소에 둔다 (외부 전송 없음).
  // chrome.storage가 없는 환경(테스트용 페이지 주입)에서는 메모리에만 둔다.
  const HINT_KEY = 'hintDismissed';
  const mem = {};
  const hasStorage = () => typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  const store = {
    async get(k) {
      try { if (hasStorage()) return (await chrome.storage.local.get(k))[k]; } catch (e) { /* 무시 */ }
      return mem[k];
    },
    async set(k, v) {
      try { if (hasStorage()) { await chrome.storage.local.set({ [k]: v }); return; } } catch (e) { /* 무시 */ }
      mem[k] = v;
    },
  };
  let hintDismissed = null; // 저장소를 읽기 전에는 null → 안내를 띄우지 않는다
  store.get(HINT_KEY).then((v) => { hintDismissed = !!v; });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isReviewPage = () => location.pathname.includes('/review/');

  function getRatingEl(li) {
    for (const s of li.querySelectorAll('span')) {
      if (s.children.length === 0 && s.textContent.trim() === '별점') return s.parentElement;
    }
    return null;
  }

  function getRating(li) {
    const el = getRatingEl(li);
    return el ? NRS.parseRatingText(el.textContent) : null;
  }

  const isRecentSort = () => document.querySelector(SORT_RECENT_SEL)?.getAttribute('aria-selected') === 'true';
  const loadedRatings = () => [...document.querySelectorAll(ITEM_SEL)].map(getRating);

  // 네이버 정렬을 최신순으로 바꾼다. 원래 정렬은 prevSortArea에 기억한다.
  // 정렬 버튼이 없으면 그대로 진행한다. 취소되면 false.
  async function ensureRecentSort(cancelled) {
    const recent = document.querySelector(SORT_RECENT_SEL);
    if (!recent || isRecentSort()) return true;
    const selected = [...document.querySelectorAll(SORT_SEL)].find((a) => a.getAttribute('aria-selected') === 'true');
    const oldUl = document.querySelector(LIST_SEL);
    recent.click();
    const start = Date.now();
    while (Date.now() - start < STALL_MS) {
      await sleep(POLL_MS);
      if (cancelled()) return false;
      const ul = document.querySelector(LIST_SEL);
      if (isRecentSort() && ul && ul !== oldUl && ul.querySelector(':scope > li[data-review-id]')) break;
    }
    if (isRecentSort() && selected) prevSortArea = selected.dataset.nlogArea;
    return !cancelled();
  }

  // {n, reason}을 돌려주고, 취소되면 null (gen 변경 또는 페이지 이동).
  // reason: 'target' | 'end' | 'starless' | 'stall'
  async function loadReviews(max, onProgress) {
    const myGen = gen;
    const path = location.pathname;
    const cancelled = () => gen !== myGen || location.pathname !== path;
    const count = () => document.querySelectorAll(ITEM_SEL).length;
    const reachedStarless = () => isRecentSort() && NRS.endsWithStarlessRun(loadedRatings(), STARLESS_RUN);
    let n = count();
    onProgress(n);
    let reason = 'target';
    while (n < max) {
      if (cancelled()) return null;
      if (reachedStarless()) { reason = 'starless'; break; }
      const more = document.querySelector(MORE_SEL);
      if (!more) { reason = 'end'; break; }
      more.click();
      const start = Date.now();
      let grew = false;
      while (Date.now() - start < STALL_MS) {
        await sleep(POLL_MS);
        if (cancelled()) return null;
        const c = count();
        if (c > n) { n = c; grew = true; break; }
      }
      onProgress(Math.min(n, max));
      if (!grew) { reason = 'stall'; break; }
    }
    if (reason === 'target' && reachedStarless()) reason = 'starless';
    if (reason === 'target' && !document.querySelector(MORE_SEL)) reason = 'end';
    return cancelled() ? null : { n, reason };
  }

  function el(tag, props, children) {
    const e = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach((c) => e.append(c));
    return e;
  }

  function buildPanel(ratings, reason, reviews) {
    const panel = el('div', { id: 'nrs-panel' });
    if (ratings.length === 0) {
      panel.append(el('div', { className: 'nrs-summary', textContent: '리뷰가 없어요' }));
    } else {
      const sum = NRS.summarize(ratings);
      const scope = NRS.formatScope(ratings.length, reason, ratings.length - sum.none);
      const share = el('button', { type: 'button', className: 'nrs-share', title: '가게 별점 요약을 복사해요. 카톡 등에 붙여넣으세요' });
      setShareLabel(share);
      const qscv = NRS.qscvSummary(reviews.map((li, i) => ({ rating: ratings[i], keywords: getKeywords(li), text: getReviewText(li) })));
      share.addEventListener('click', () => shareSummary(share, scope, sum, qscv));
      panel.append(el('div', { className: 'nrs-head' }, [el('div', { className: 'nrs-scope', textContent: scope }), share]));
      // 앱 스토어식 별점 분포. 막대를 누르면 그 별점만 보고, 여러 개를 눌러 함께 볼 수 있다.
      const dist = el('div', { className: 'nrs-dist nrs-summary' });
      dist.setAttribute('role', 'group');
      dist.setAttribute('aria-label', `${NRS.formatSummary(sum)}. 막대를 눌러 해당 별점만 볼 수 있어요`);
      for (const r of NRS.distributionRows(sum)) {
        const fill = el('span', { className: 'nrs-fill' });
        fill.style.width = `${Math.round(r.ratio * 100)}%`;
        const row = el('button', {
          type: 'button',
          className: `nrs-row nrs-s${r.star}${r.count === 0 ? ' nrs-zero' : ''}`,
          disabled: r.count === 0,
          title: `${r.star}점 리뷰만 보기 (다시 누르면 해제)`,
        }, [
          el('span', { className: 'nrs-star', textContent: `★ ${r.star}` }),
          el('span', { className: 'nrs-track' }, [fill]),
          el('span', { className: 'nrs-count', textContent: String(r.count) }),
        ]);
        row.dataset.star = String(r.star);
        row.addEventListener('click', () => toggleStar(r.star));
        dist.append(row);
      }
      panel.append(dist);
      panel.append(buildQscv(qscv));
      if (sum.none > 0) {
        panel.append(el('div', { className: 'nrs-help', textContent: `별점 없음 ${sum.none}개 · 2026년 7월 이전 리뷰` }));
      }
    }
    const clear = el('button', { type: 'button', className: 'nrs-clear', textContent: '전체 보기' });
    clear.addEventListener('click', () => { filterStars.clear(); applyFilter(); });
    const tip = el('span', { className: 'nrs-tip', textContent: '막대를 눌러 원하는 별점만 볼 수 있어요' });
    const right = el('div', { className: 'nrs-actions' });
    if (reason === 'target' || reason === 'stall') {
      const more = el('button', { type: 'button', className: 'nrs-more', textContent: `${STEP}개 더 보기` });
      more.addEventListener('click', loadMore);
      right.append(more);
    }
    const reset = el('button', { type: 'button', className: 'nrs-reset', textContent: '원래대로', title: '정렬을 풀고 보던 화면으로 돌아가요' });
    reset.addEventListener('click', resetToOriginal);
    right.append(reset);
    panel.append(el('div', { className: 'nrs-controls' }, [
      el('div', { className: 'nrs-left' }, ratings.length ? [tip, clear] : []),
      right,
    ]));
    return panel;
  }

  // 리뷰 본문: 네이버의 본문 영역(펼치기 링크)이 있으면 그 글, 없으면 리뷰 안에서 가장 긴 글.
  // 네이버 클래스 이름은 자주 바뀌어서 쓰지 않는다.
  const REVIEW_TEXT_SEL = '[data-nlog-area="plc_rrv.rvshowmore"]';
  function getReviewText(li) {
    const body = li.querySelector(REVIEW_TEXT_SEL);
    if (body) {
      const t = (body.innerText || body.textContent).replace(/\s*더보기\s*$/, '').trim();
      if (t) return t;
    }
    let best = '';
    for (const e of li.querySelectorAll('a, span, div, p')) {
      if (e.children.length !== 0) continue;
      const t = e.textContent.trim();
      if (t.length > best.length) best = t;
    }
    return best;
  }

  // 리뷰에 방문자가 고른 키워드들 ("음식이 맛있어요" 등).
  const KEYWORD_SEL = '[data-nlog-area="plc_rrv.keywordmore"] li';
  const getKeywords = (li) => [...li.querySelectorAll(KEYWORD_SEL)].map((k) => k.textContent.trim()).filter(Boolean);

  // 맛·서비스·청결·가성비 항목별 등급 (좋음·보통·주의).
  function buildQscv(qscv) {
    const box = el('div', { className: 'nrs-qscv' });
    box.title = '불러온 리뷰 중 1~2점 리뷰에 그 항목 불만이 적힌 비율로 정해요. 좋음: 1.5% 미만 · 보통 · 주의: 3% 이상(2건 이상). 글로 찾는 거라 가끔 틀릴 수 있어요.';
    box.append(el('div', { className: 'nrs-qscv-head', textContent: '항목별 평가' }));
    const grid = el('div', { className: 'nrs-qscv-grid' });
    for (const r of qscv.rows) {
      const right = el('span', { className: 'nrs-qscv-nums' });
      right.append(el('span', { className: `nrs-grade nrs-grade-${r.grade}`, textContent: r.grade === 'none' ? '–' : r.gradeLabel }));
      const cell = el('div', { className: 'nrs-qscv-cell' }, [el('span', { className: 'nrs-qscv-name', textContent: `${r.icon} ${r.label}` }), right]);
      cell.title = r.grade === 'none' ? '이 항목을 언급한 리뷰가 없어요' : `좋았다는 리뷰 ${r.good}개 · 불만 리뷰 ${r.bad}개`;
      grid.append(cell);
    }
    box.append(grid);
    return box;
  }

  // 정렬된 순서대로 1~2점 리뷰들.
  function lowReviews() {
    return [...document.querySelectorAll(ITEM_SEL)]
      .map((li) => ({ li, rating: li.dataset.nrsRating === '' ? null : Number(li.dataset.nrsRating), order: Number(li.style.order) }))
      .filter((x) => x.rating !== null && !Number.isNaN(x.rating) && x.rating < 3)
      .sort((a, b) => a.order - b.order)
      .map((x) => ({ rating: x.rating, text: getReviewText(x.li) }));
  }

  // 붙여넣기용 글을 클립보드에 넣는다. 네이버 지도 안쪽 화면(iframe)에선 클립보드 API가 막힐 수 있어 예전 방식도 쓴다.
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = el('textarea', { value: text });
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  // 공유 아이콘(점 세 개를 이은 모양) + "공유".
  function shareIcon() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('nrs-share-icon');
    for (const [cx, cy] of [[18, 5], [6, 12], [18, 19]]) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', '3');
      svg.append(c);
    }
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4');
    svg.append(path);
    return svg;
  }

  function setShareLabel(btn) {
    btn.replaceChildren(shareIcon(), document.createTextNode('공유'));
  }

  async function shareSummary(btn, scope, sum, qscv) {
    const text = NRS.buildShareText({
      qscv,
      name: NRS.placeName(document.querySelector('meta[property="og:title"]')?.content),
      scope,
      sum,
      lows: lowReviews(),
      url: NRS.placeUrl(location.pathname),
    });
    const ok = await copyText(text);
    // 글자 대신 아이콘만 바꿔 버튼 크기가 그대로 유지되게 한다. 읽어 주는 프로그램용 설명은 aria-label로.
    btn.textContent = ok ? '✓' : '!';
    btn.setAttribute('aria-label', ok ? '복사했어요' : '복사하지 못했어요');
    btn.classList.toggle('nrs-done', ok);
    btn.classList.toggle('nrs-fail', !ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      setShareLabel(btn);
      btn.removeAttribute('aria-label');
      btn.classList.remove('nrs-done', 'nrs-fail');
    }, 1500);
  }

  function applySort(reason) {
    const ul = document.querySelector(LIST_SEL);
    if (!ul) return;
    restore();
    const items = [...ul.children];
    const reviews = items.filter((li) => li.matches('li[data-review-id]'));
    const ratings = reviews.map(getRating);
    const order = NRS.computeOrder(ratings);

    ul.classList.add('nrs-sorted');
    reviews.forEach((li, i) => {
      li.style.order = String(order[i]);
      li.dataset.nrsRating = ratings[i] === null ? '' : String(ratings[i]);
    });
    items.filter((li) => !li.matches('li[data-review-id]')).forEach((li) => {
      li.style.order = '9999';
      li.dataset.nrsRating = 'ad';
    });

    const more = document.querySelector(MORE_SEL);
    if (more && more.parentElement) {
      hiddenMore = more.parentElement;
      hiddenMore.classList.add('nrs-hidden');
    }

    const panel = buildPanel(ratings, reason, reviews);
    ul.before(panel);
    activePath = location.pathname;
    applyFilter();
    watch(ul);
    scrollToPanel(panel);
  }

  // 지금 화면 위쪽을 덮고 있는 고정 영역(네이버 상단 탭·필터)의 아래쪽 끝 위치.
  function coveredTop() {
    const bars = [];
    for (const e of document.querySelectorAll('body *')) {
      if (e.id === 'nrs-btn' || e.id === 'nrs-hint') continue;
      const pos = getComputedStyle(e).position;
      if (pos !== 'fixed' && pos !== 'sticky') continue;
      const r = e.getBoundingClientRect();
      if (r.height > 0 && r.height < innerHeight / 2) bars.push(r);
    }
    bars.sort((a, b) => a.top - b.top);
    let cov = 0;
    for (const r of bars) if (r.top <= cov + 2) cov = Math.max(cov, r.bottom);
    return cov;
  }

  // 네이버 상단 메뉴는 스크롤해야 화면 위에 달라붙으므로, 스크롤한 뒤 가린 만큼 다시 맞춘다.
  async function scrollToPanel(panel) {
    for (let i = 0; i < 4; i++) {
      const delta = panel.getBoundingClientRect().top - coveredTop() - 12;
      if (Math.abs(delta) < 4) break;
      scrollBy(0, delta);
      await sleep(250);
    }
  }

  // 네이버가 목록을 다시 그리면(정렬 탭 변경 등) 정렬 상태가 어긋나므로 정리한다.
  function watch(ul) {
    observer = new MutationObserver(() => teardown());
    observer.observe(ul, { childList: true, attributes: true, attributeFilter: ['class'] });
    if (ul.parentElement) observer.observe(ul.parentElement, { childList: true });
  }

  // 정렬 상태를 모두 정리한다. 네이버가 다시 그리거나 페이지를 떠날 때도 불린다.
  function teardown() {
    gen++;
    if (observer) { observer.disconnect(); observer = null; }
    activePath = null;
    prevSortArea = null;
    filterStars.clear();
    restore();
  }

  // "원래 순서로": 정렬을 풀고, 확장이 최신순으로 바꿨다면 원래 정렬로 되돌린다.
  function resetToOriginal() {
    const prev = prevSortArea;
    teardown();
    if (prev) document.querySelector(`a[data-nlog-area="${prev}"]`)?.click();
  }

  function toggleStar(star) {
    if (filterStars.has(star)) filterStars.delete(star);
    else filterStars.add(star);
    applyFilter();
  }

  // 고른 별점 칸만 보이게 한다 (아무것도 안 골랐으면 전체). 광고·별점 없음은 필터 중엔 숨긴다.
  function applyFilter() {
    const ul = document.querySelector(LIST_SEL);
    const panel = document.getElementById('nrs-panel');
    if (!ul || !ul.classList.contains('nrs-sorted') || !panel) return;
    const on = filterStars.size > 0;
    let shown = 0;
    for (const li of ul.children) {
      const r = li.dataset.nrsRating;
      const bucket = r === undefined || r === '' || r === 'ad' ? null : NRS.ratingBucket(Number(r));
      const visible = !on || (bucket !== null && filterStars.has(bucket));
      if (visible && bucket !== null) shown++;
      li.classList.toggle('nrs-hidden', !visible);
    }
    for (const row of panel.querySelectorAll('.nrs-row')) {
      const sel = filterStars.has(Number(row.dataset.star));
      row.classList.toggle('nrs-selected', sel);
      row.setAttribute('aria-pressed', String(sel));
    }
    panel.classList.toggle('nrs-filtering', on);
    panel.querySelector('.nrs-empty')?.remove();
    if (on && shown === 0) {
      panel.append(el('div', { className: 'nrs-empty', textContent: '선택한 별점의 리뷰가 없어요' }));
    }
  }

  function restore() {
    if (observer) { observer.disconnect(); observer = null; }
    const ul = document.querySelector(LIST_SEL);
    if (ul) {
      ul.classList.remove('nrs-sorted');
      for (const li of ul.children) {
        li.style.removeProperty('order');
        if (!li.getAttribute('style')) li.removeAttribute('style');
        li.classList.remove('nrs-hidden');
        delete li.dataset.nrsRating;
      }
    }
    if (hiddenMore) { hiddenMore.classList.remove('nrs-hidden'); hiddenMore = null; }
    document.getElementById('nrs-panel')?.remove();
  }

  function onButton() {
    dismissHint();
    filterStars.clear();
    target = STEP;
    return run();
  }

  function loadMore() {
    target = document.querySelectorAll(ITEM_SEL).length + STEP;
    return run();
  }

  // 최신순으로 바꾸고 → target개까지 불러오고 → 별점 낮은순으로 정렬한다.
  async function run() {
    if (busy) return;
    const btnNow = () => document.getElementById('nrs-btn');
    // 숫자 대신 버튼 안에 진행 막대를 채운다. 리뷰는 10개씩 들어와 실제 진행(real)이 계단식이라,
    // 화면에 보이는 값(shown)은 매 프레임 조금씩 따라가고, 다음 계단 직전까지는 천천히 미리 차오르게 한다.
    let real = 0;
    let shown = 0;
    let stepRatio = 0.1;
    let label = '';
    const targets = () => [btnNow(), document.querySelector('#nrs-panel .nrs-more')].filter(Boolean);
    const paint = () => {
      for (const e of targets()) {
        if (!e.classList.contains('nrs-loading')) {
          e.disabled = true;
          e.classList.add('nrs-loading');
          e.replaceChildren(el('span', { className: 'nrs-bar' }), el('span', { className: 'nrs-label' }));
        }
        e.querySelector('.nrs-bar').style.transform = `scaleX(${shown.toFixed(3)})`;
        e.querySelector('.nrs-label').textContent = label;
      }
    };
    // 200ms마다 목표값만 정하고, 실제 움직임은 CSS transition(transform)이 맡는다.
    // transform 애니메이션은 페이지가 리뷰를 그리느라 바쁠 때도 끊기지 않는다.
    const timer = setInterval(() => {
      const cap = Math.min(0.97, real + stepRatio * 0.9);
      if (shown < real) shown = real;
      else if (shown < cap) shown += (cap - shown) * 0.12;
      paint();
    }, 200);
    const progress = (text, ratio) => {
      label = text;
      real = Math.max(real, Math.max(0, Math.min(1, ratio)));
      paint();
    };
    busy = true;
    const keepPrev = prevSortArea;
    const keepFilter = [...filterStars];
    teardown();
    prevSortArea = keepPrev;
    keepFilter.forEach((x) => filterStars.add(x));
    const myGen = gen;
    const path = location.pathname;
    const cancelled = () => gen !== myGen || location.pathname !== path;
    try {
      const base = document.querySelectorAll(ITEM_SEL).length;
      progress('리뷰 불러오는 중', 0.03);
      if (!(await ensureRecentSort(cancelled))) return;
      const start = document.querySelectorAll(ITEM_SEL).length;
      const from = Math.min(base, start);
      stepRatio = 10 / Math.max(10, target - from);
      const res = await loadReviews(target, (k) => progress('리뷰 불러오는 중', (k - from) / Math.max(1, target - from)));
      if (res !== null && gen === myGen) {
        progress('리뷰 불러오는 중', 1);
        await sleep(300); // 게이지가 끝까지 차는 걸 보여 준 뒤 결과를 띄운다
        if (gen === myGen) applySort(res.reason);
      }
    } finally {
      clearInterval(timer);
      busy = false;
      const b = btnNow();
      if (b) {
        b.disabled = false;
        b.classList.remove('nrs-loading');
        b.textContent = '별점 낮은순';
      }
    }
  }

  // 리뷰 목록이 있는 리뷰 화면에서만 버튼을 보인다 (리뷰 0개 가게, 블로그 리뷰 탭 제외).
  function syncButton() {
    const show = isReviewPage() && !!document.querySelector(LIST_SEL);
    if (activePath !== null && location.pathname !== activePath) teardown();
    if (busy && !isReviewPage()) gen++;
    let btn = document.getElementById('nrs-btn');
    if (show && !btn) {
      btn = el('button', { id: 'nrs-btn', type: 'button', textContent: '별점 낮은순' });
      btn.addEventListener('click', onButton);
      document.body.append(btn);
    } else if (!show && btn) {
      btn.remove();
    }
  }

  function findReviewTab() {
    return [...document.querySelectorAll('a[role="tab"], [role="tab"]')]
      .find((a) => a.textContent.trim() === '리뷰') || null;
  }

  function dismissHint() {
    hintDismissed = true;
    store.set(HINT_KEY, true);
    document.getElementById('nrs-hint')?.remove();
  }

  // 가게 페이지인데 리뷰 탭이 아닐 때, 어디서 쓰는지 알려 주는 작은 안내.
  function syncHint() {
    const show = hintDismissed === false && NRS.shouldShowHint(location.pathname) && !!findReviewTab();
    let hint = document.getElementById('nrs-hint');
    if (show && !hint) {
      const go = el('button', { type: 'button', className: 'nrs-hint-go', textContent: '리뷰 보기' });
      go.addEventListener('click', () => findReviewTab()?.click());
      const close = el('button', { type: 'button', className: 'nrs-hint-close', textContent: '×', title: '다시 보지 않기' });
      close.setAttribute('aria-label', '안내 닫기');
      close.addEventListener('click', dismissHint);
      hint = el('div', { id: 'nrs-hint' }, [
        el('span', { className: 'nrs-hint-text', textContent: '리뷰 탭에서 별점 낮은 순으로 볼 수 있어요' }),
        go,
        close,
      ]);
      document.body.append(hint);
    } else if (!show && hint) {
      hint.remove();
    }
  }

  function tick() {
    syncButton();
    syncHint();
  }

  tick();
  setInterval(tick, 1000);
})();
