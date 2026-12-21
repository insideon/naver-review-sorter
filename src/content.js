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

  let busy = false;
  let hiddenMore = null;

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

  async function loadReviews(max, onProgress) {
    const count = () => document.querySelectorAll(ITEM_SEL).length;
    let n = count();
    onProgress(n);
    while (n < max) {
      const more = document.querySelector(MORE_SEL);
      if (!more) break;
      more.click();
      const start = Date.now();
      let grew = false;
      while (Date.now() - start < STALL_MS) {
        await sleep(POLL_MS);
        const c = count();
        if (c > n) { n = c; grew = true; break; }
      }
      onProgress(Math.min(n, max));
      if (!grew) break;
    }
    return n;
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
      panel.append(el('div', {
        className: 'nrs-summary',
        textContent: NRS.formatSummary(NRS.summarize(ratings)),
      }));
    }
    const box = el('input', { type: 'checkbox', className: 'nrs-low' });
    box.addEventListener('change', () => setLowOnly(box.checked));
    const reset = el('button', { type: 'button', className: 'nrs-reset', textContent: '원래 순서로' });
    reset.addEventListener('click', restore);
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
    panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function setLowOnly(on) {
    const ul = document.querySelector(LIST_SEL);
    if (!ul) return;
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

  async function onButton(btn) {
    if (busy) return;
    if (!document.querySelector(LIST_SEL)) {
      btn.textContent = '리뷰 목록을 찾지 못했어요';
      setTimeout(() => { btn.textContent = '별점 낮은순'; }, 2000);
      return;
    }
    busy = true;
    btn.disabled = true;
    restore();
    try {
      await loadReviews(MAX_REVIEWS, (n) => { btn.textContent = `불러오는 중 ${n}/${MAX_REVIEWS}`; });
      applySort();
    } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = '별점 낮은순';
    }
  }

  function syncButton() {
    let btn = document.getElementById('nrs-btn');
    if (isReviewPage()) {
      if (!btn) {
        btn = el('button', { id: 'nrs-btn', type: 'button', textContent: '별점 낮은순' });
        btn.addEventListener('click', () => onButton(btn));
        document.body.append(btn);
      }
    } else if (btn) {
      btn.remove();
    }
  }

  syncButton();
  setInterval(syncButton, 1000);
})();
