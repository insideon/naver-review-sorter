// 네이버 플레이스 리뷰 탭에 "별점 낮은순" 버튼을 붙인다.
// 정렬은 DOM 노드를 옮기지 않고 CSS order로만 바꾼다 (네이버 React 렌더링 보호).
(function () {
  if (window.__nrsLoaded) return;
  window.__nrsLoaded = true;

  const NRS = globalThis.NRS;
  const MAX_REVIEWS = 150;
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

  // 취소되면 null을 돌려준다 (gen 변경 또는 페이지 이동).
  async function loadReviews(max, onProgress) {
    const myGen = gen;
    const path = location.pathname;
    const cancelled = () => gen !== myGen || location.pathname !== path;
    const count = () => document.querySelectorAll(ITEM_SEL).length;
    let n = count();
    onProgress(n);
    while (n < max) {
      if (cancelled()) return null;
      const more = document.querySelector(MORE_SEL);
      if (!more) break;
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
      if (!grew) break;
    }
    return cancelled() ? null : n;
  }

  function el(tag, props, children) {
    const e = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach((c) => e.append(c));
    return e;
  }

  function buildPanel(ratings) {
    const panel = el('div', { id: 'nrs-panel' });
    if (ratings.length === 0) {
      panel.append(el('div', { className: 'nrs-summary', textContent: '리뷰가 없어요' }));
    } else {
      const sum = NRS.summarize(ratings);
      panel.append(el('div', { className: 'nrs-summary', textContent: NRS.formatSummary(sum) }));
      const tips = [];
      if (sum.none > 0) tips.push('별점 없음은 2026년 7월 이전 리뷰예요 (당시엔 별점이 없었어요).');
      tips.push('최근 단점을 보려면 위에서 최신순을 고른 뒤 버튼을 다시 누르세요.');
      panel.append(el('div', { className: 'nrs-help', textContent: tips.join(' ') }));
    }
    const box = el('input', { type: 'checkbox', className: 'nrs-low' });
    box.addEventListener('change', () => setLowOnly(box.checked));
    const reset = el('button', { type: 'button', className: 'nrs-reset', textContent: '원래 순서로' });
    reset.addEventListener('click', teardown);
    panel.append(el('div', { className: 'nrs-controls' }, [
      el('label', {}, [box, ' 1~2점만 보기']),
      reset,
    ]));
    return panel;
  }

  function applySort() {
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

    const panel = buildPanel(ratings);
    ul.before(panel);
    activePath = location.pathname;
    watch(ul);
    panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // 네이버가 목록을 다시 그리면(정렬 탭 변경 등) 정렬 상태가 어긋나므로 정리한다.
  function watch(ul) {
    observer = new MutationObserver(() => teardown());
    observer.observe(ul, { childList: true, attributes: true, attributeFilter: ['class'] });
    if (ul.parentElement) observer.observe(ul.parentElement, { childList: true });
  }

  function teardown() {
    gen++;
    if (observer) { observer.disconnect(); observer = null; }
    activePath = null;
    restore();
  }

  function setLowOnly(on) {
    const ul = document.querySelector(LIST_SEL);
    if (!ul || !ul.classList.contains('nrs-sorted')) return;
    let lowCount = 0;
    for (const li of ul.children) {
      const r = li.dataset.nrsRating;
      const low = r !== undefined && r !== '' && r !== 'ad' && Number(r) < 3;
      if (low) lowCount++;
      li.classList.toggle('nrs-hidden', on && !low);
    }
    const panel = document.getElementById('nrs-panel');
    if (!panel) return;
    panel.querySelector('.nrs-empty')?.remove();
    if (on && lowCount === 0) {
      panel.append(el('div', { className: 'nrs-empty', textContent: '불러온 리뷰 중 1~2점 리뷰가 없어요' }));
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

  async function onButton() {
    if (busy) return;
    dismissHint();
    const btnNow = () => document.getElementById('nrs-btn');
    busy = true;
    teardown();
    const myGen = gen;
    try {
      const n = await loadReviews(MAX_REVIEWS, (k) => {
        const b = btnNow();
        if (b) { b.disabled = true; b.textContent = `불러오는 중 ${k}/${MAX_REVIEWS}`; }
      });
      if (n !== null && gen === myGen) applySort();
    } finally {
      busy = false;
      const b = btnNow();
      if (b) { b.disabled = false; b.textContent = '별점 낮은순'; }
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
