// 별점 파싱·정렬·요약 (DOM 없음). content script와 Node 테스트에서 함께 쓴다.
(function () {
  function parseRatingText(text) {
    const m = /별점\s*(\d+(?:\.\d+)?)\s*점?/.exec(String(text || ''));
    if (!m) return null;
    const n = Number(m[1]);
    return n >= 0 && n <= 5 ? n : null;
  }

  // 각 인덱스의 CSS order 값. 오름차순 안정 정렬, null은 맨 뒤.
  function computeOrder(ratings) {
    const idx = ratings.map((r, i) => i);
    idx.sort((a, b) => {
      const ra = ratings[a], rb = ratings[b];
      if (ra === null && rb === null) return a - b;
      if (ra === null) return 1;
      if (rb === null) return -1;
      return ra - rb || a - b;
    });
    const order = new Array(ratings.length);
    idx.forEach((orig, pos) => { order[orig] = pos; });
    return order;
  }

  function summarize(ratings) {
    const s = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, none: 0 };
    for (const r of ratings) {
      if (r === null) s.none++;
      else s[Math.min(5, Math.max(1, Math.floor(r)))]++;
    }
    return s;
  }

  function formatSummary(s) {
    const parts = [1, 2, 3, 4, 5].map((k) => `${k}점 ${s[k]}`);
    if (s.none > 0) parts.push(`별점 없음 ${s.none}`);
    return parts.join(' · ');
  }

  // 가게 상세 페이지(/업종/숫자ID/...)이면서 리뷰 탭이 아닐 때만 안내를 띄운다.
  function shouldShowHint(pathname) {
    const p = String(pathname || '');
    return /^\/[a-z]+\/\d+(\/|$)/.test(p) && !p.includes('/review/');
  }

  const api = { parseRatingText, computeOrder, summarize, formatSummary, shouldShowHint };
  globalThis.NRS = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
