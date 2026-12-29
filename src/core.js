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

  // 최신순으로 불러올 때 끝의 k개가 모두 별점 없음이면, 별점 도입(2026-07) 이전 구간에 들어선 것.
  function endsWithStarlessRun(ratings, k) {
    if (ratings.length < k) return false;
    return ratings.slice(-k).every((r) => r === null);
  }

  // reason: 'target'(목표 개수 도달) | 'end'(더 없음) | 'starless'(별점 없는 구간 도달) | 'stall'(응답 없음)
  // rated: 불러온 것 중 별점이 있는 리뷰 수 ('starless'일 때 사용)
  function formatScope(n, reason, rated) {
    if (reason === 'end') return `리뷰 ${n}개 전체 기준`;
    if (reason === 'starless') return `별점이 있는 리뷰 ${rated}개 전체 기준`;
    return `최근 리뷰 ${n}개 기준`;
  }

  // 필터·분포에서 쓰는 별점 칸: 소수는 내림, 1~5로 자름. 별점 없음은 null.
  function ratingBucket(r) {
    if (r === null || r === undefined || Number.isNaN(r)) return null;
    return Math.min(5, Math.max(1, Math.floor(r)));
  }

  // 별점 분포 막대용. ratio는 가장 많은 칸을 1로 둔 상대 길이.
  function distributionRows(s) {
    const max = Math.max(1, s[1], s[2], s[3], s[4], s[5]);
    const any = s[1] + s[2] + s[3] + s[4] + s[5] > 0;
    return [1, 2, 3, 4, 5].map((star) => ({ star, count: s[star], ratio: any ? s[star] / max : 0 }));
  }

  // og:title("가게 이름 : 네이버")에서 가게 이름만 꺼낸다.
  function placeName(og) {
    if (!og) return null;
    const name = String(og).replace(/[\u0000-\u001f]/g, '').replace(/\s*:\s*네이버\s*$/, '').trim();
    return name || null;
  }

  // 공유용 주소. PC 지도 안쪽 주소 대신 휴대폰에서도 열리는 모바일 플레이스 홈으로.
  function placeUrl(pathname) {
    const m = /^\/([a-z]+)\/(\d+)(\/|$)/.exec(pathname || '');
    return m ? `https://m.place.naver.com/${m[1]}/${m[2]}/home` : null;
  }

  // QSCV: 맛(Quality)·서비스(Service)·청결(Cleanliness)·가성비(Value).
  const QSCV = [
    {
      key: 'Q', label: '맛', icon: '🍽',
      good: /맛있|질이 좋|신선|잡내|특별한 메뉴|메뉴 구성|반찬|건강한 맛|술이 다양/,
      bad: /맛\s*(이|은|도)?\s*없|맛없|노맛|짜(요|고|서|다|더)|싱거|느끼|비리|비린|질기|질겨|식어|덜\s*익|안\s*익|익지\s*(도|않|않)|퍽퍽|간이\s*안|맛이\s*(별로|그냥|변)|상한/,
    },
    {
      key: 'S', label: '서비스', icon: '🙋',
      good: /친절|빨리 나와|구워|응대|서비스가 좋/,
      bad: /불친절|싫은\s*티|티를?\s*(팍팍|내)|귀찮|예약|명단|친절하지\s*않|무례|무시|응대|태도|기다렸|기다리|웨이팅|대기|늦게|안\s*나와|누락|빠뜨|서비스가?\s*(별로|엉망|최악)|직원/,
    },
    {
      key: 'C', label: '청결', icon: '🧼',
      good: /청결|깨끗/,
      bad: /위생|더러|지저분|청결|끈적|머리카락|벌레|물때|악취|환기|냄새/,
    },
    {
      key: 'V', label: '가성비', icon: '💰',
      good: /가성비|양이 많|가치|저렴/,
      bad: /비싸|비쌈|가격|가성비|양이?\s*(너무\s*)?적|돈\s*아깝|바가지/,
    },
  ];

  const keywordCategories = (kw) => QSCV.filter((c) => c.good.test(kw)).map((c) => c.key);
  const complaintCategories = (text) => QSCV.filter((c) => c.bad.test(String(text || ''))).map((c) => c.key);

  const GRADE_LABEL = { good: '좋음', fair: '보통', warn: '주의', none: '언급 없음' };

  // 불만 비율로 등급. rated = 별점 있는 리뷰 수(불만은 1~2점 리뷰에서만 세므로).
  // 100개 기준 0~1건 좋음, 2건 보통, 3건 이상 주의. 적게 불러왔을 땐 1건만으로 주의가 되지 않게 2건 이상부터.
  function qscvGrade({ good, bad }, rated) {
    if (!good && !bad) return 'none';
    const rate = rated ? bad / rated : 0;
    if (bad >= 2 && rate >= 0.03) return 'warn';
    if (rate < 0.015) return 'good';
    return 'fair';
  }

  // 불러온 리뷰에서 항목별 개수. 좋아요 = 그 항목 키워드를 고른 리뷰 수(별점 무관),
  // 아쉬워요 = 1~2점 리뷰 중 본문에 그 항목 불만이 있는 리뷰 수.
  function qscvSummary(reviews) {
    const rows = QSCV.map((c) => ({ key: c.key, label: c.label, icon: c.icon, good: 0, bad: 0 }));
    const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
    let hasKeywords = false;
    let rated = 0;
    for (const { rating, keywords, text } of reviews) {
      if (rating !== null && rating !== undefined) rated++;
      if (keywords && keywords.length) hasKeywords = true;
      const good = new Set((keywords || []).flatMap(keywordCategories));
      good.forEach((k) => { byKey[k].good++; });
      if (rating !== null && rating !== undefined && rating < 3) {
        complaintCategories(text).forEach((k) => { byKey[k].bad++; });
      }
    }
    for (const r of rows) {
      r.grade = qscvGrade(r, rated);
      r.gradeLabel = GRADE_LABEL[r.grade];
    }
    return { rows, hasKeywords };
  }

  const STORE_URL = 'https://chromewebstore.google.com/detail/nnpnidpmfojmedmdklnjljbkijghockl';
  const SHARE_LOWS = 3;
  const SHARE_CHARS = 40;
  const SHARE_BAR = 10;

  // 카톡 등에 붙여넣을 가게 요약 글. 메신저엔 굵기·색이 없으니 아이콘·줄바꿈·글자 막대로 정리한다.
  function buildShareText({ name, scope, sum, lows, url, qscv }) {
    const rated = sum[1] + sum[2] + sum[3] + sum[4] + sum[5];
    const avg = rated ? (sum[1] + 2 * sum[2] + 3 * sum[3] + 4 * sum[4] + 5 * sum[5]) / rated : null;
    const lines = [
      `📍 ${name || '이 가게'}`,
      avg === null ? `⭐ ${scope}` : `⭐ 평균 ${avg.toFixed(1)} · ${scope}`,
      '',
    ];
    for (const r of distributionRows(sum)) {
      // 1개라도 있으면 막대 한 칸은 보이게.
      const filled = r.count ? Math.max(1, Math.round(r.ratio * SHARE_BAR)) : 0;
      lines.push(`${r.star}점 ${'■'.repeat(filled)}${'□'.repeat(SHARE_BAR - filled)} ${r.count}`);
    }
    lines.push('');
    if (qscv) {
      lines.push('📋 항목별 평가');
      for (const r of qscv.rows) {
        const grade = r.grade === 'none' ? '–' : r.gradeLabel;
        lines.push(`${r.icon} ${r.label} ${grade}${r.bad ? ` (불만 ${r.bad}건)` : ''}`);
      }
      lines.push('');
    }
    if (lows.length === 0) {
      lines.push('👍 1~2점 리뷰가 없어요');
    } else {
      lines.push('😣 아쉬웠다는 리뷰');
      for (const { rating, text } of lows.slice(0, SHARE_LOWS)) {
        const t = String(text).replace(/\s+/g, ' ').trim();
        lines.push(`★${ratingBucket(rating)} “${t.length > SHARE_CHARS ? `${t.slice(0, SHARE_CHARS).trimEnd()}…` : t}”`);
      }
    }
    if (url) lines.push('', `🔗 ${url}`);
    // 받은 사람도 써 볼 수 있게 설치 안내를 덧붙인다.
    lines.push('', '──────────', '🔍 다른 가게 리뷰도 궁금하다면?',
      '크롬 확장 「별점 낮은순 리뷰 보기」로 단점부터 바로 확인해 보세요', `👉 ${STORE_URL}`);
    return lines.join('\n');
  }

  const api = {
    parseRatingText, computeOrder, summarize, formatSummary, shouldShowHint,
    endsWithStarlessRun, formatScope, distributionRows, ratingBucket,
    placeName, placeUrl, buildShareText,
    keywordCategories, complaintCategories, qscvSummary, qscvGrade, STORE_URL,
  };
  globalThis.NRS = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
