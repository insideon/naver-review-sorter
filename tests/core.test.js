const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRatingText, computeOrder, summarize, formatSummary } = require('../src/core.js');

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
  assert.deepEqual(s, { 1: 2, 2: 0, 3: 0, 4: 1, 5: 1, none: 1 });
  assert.equal(formatSummary(s), '1점 2 · 2점 0 · 3점 0 · 4점 1 · 5점 1 · 별점 없음 1');
  assert.equal(formatSummary(summarize([2])), '1점 0 · 2점 1 · 3점 0 · 4점 0 · 5점 0');
});

test('shouldShowHint: 가게 상세의 리뷰 탭 밖에서만', () => {
  const { shouldShowHint } = require('../src/core.js');
  assert.equal(shouldShowHint('/restaurant/1722443845/home'), true);
  assert.equal(shouldShowHint('/restaurant/1722443845/menu/list'), true);
  assert.equal(shouldShowHint('/restaurant/1722443845'), true);
  assert.equal(shouldShowHint('/restaurant/1722443845/review/visitor'), false);
  assert.equal(shouldShowHint('/restaurant/list'), false);
  assert.equal(shouldShowHint('/'), false);
});

test('endsWithStarlessRun: 끝의 k개가 모두 별점 없음', () => {
  const { endsWithStarlessRun } = require('../src/core.js');
  assert.equal(endsWithStarlessRun([5, 4, null, null, null], 3), true);
  assert.equal(endsWithStarlessRun([5, null, 4, null, null], 3), false);
  assert.equal(endsWithStarlessRun([null, null], 3), false); // k개보다 적으면 판단하지 않음
});

test('formatScope: 몇 개 기준인지 알려 주는 문구', () => {
  const { formatScope } = require('../src/core.js');
  assert.equal(formatScope(100, 'target'), '최근 리뷰 100개 기준');
  assert.equal(formatScope(37, 'end'), '리뷰 37개 전체 기준');
  assert.equal(formatScope(20, 'starless', 1), '별점이 있는 리뷰 1개 전체 기준');
  assert.equal(formatScope(60, 'stall'), '최근 리뷰 60개 기준');
});

test('distributionRows: 1~5점 막대 비율 (가장 많은 칸 = 1)', () => {
  const { distributionRows, summarize } = require('../src/core.js');
  const rows = distributionRows(summarize([5, 5, 4, 1, null]));
  assert.deepEqual(rows.map((r) => r.star), [1, 2, 3, 4, 5]);
  assert.deepEqual(rows.map((r) => r.count), [1, 0, 0, 1, 2]);
  assert.deepEqual(rows.map((r) => r.ratio), [0.5, 0, 0, 0.5, 1]);
  assert.deepEqual(distributionRows(summarize([null])).map((r) => r.ratio), [0, 0, 0, 0, 0]);
});

test('ratingBucket: 필터용 별점 칸 (소수는 내림, 0.5는 1칸)', () => {
  const { ratingBucket } = require('../src/core.js');
  assert.equal(ratingBucket(1), 1);
  assert.equal(ratingBucket(2.5), 2);
  assert.equal(ratingBucket(0.5), 1);
  assert.equal(ratingBucket(5), 5);
  assert.equal(ratingBucket(null), null);
});

test('placeName: og:title에서 가게 이름만 (": 네이버"와 제어문자 제거)', () => {
  const { placeName } = require('../src/core.js');
  assert.equal(placeName('화설 강남직영점 : 네이버\u001c'), '화설 강남직영점');
  assert.equal(placeName('예시 식당'), '예시 식당');
  assert.equal(placeName(''), null);
  assert.equal(placeName(undefined), null);
});

test('placeUrl: 어떤 경로든 모바일 플레이스 홈 주소로', () => {
  const { placeUrl } = require('../src/core.js');
  assert.equal(placeUrl('/restaurant/1722443845/review/visitor'), 'https://m.place.naver.com/restaurant/1722443845/home');
  assert.equal(placeUrl('/place/123/review'), 'https://m.place.naver.com/place/123/home');
  assert.equal(placeUrl('/list'), null);
});

test('buildShareText: 이름·평균·막대 분포·아쉬운 리뷰 3개(따옴표, 잘라냄)·링크', () => {
  const { buildShareText, summarize } = require('../src/core.js');
  const long = '가'.repeat(60);
  const text = buildShareText({
    name: '예시 식당',
    scope: '최근 리뷰 100개 기준',
    sum: summarize([1, 1, 2, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, null]),
    lows: [{ rating: 1, text: '  40분을\n 기다렸어요  ' }, { rating: 1, text: long }, { rating: 2, text: '시끄러워요' }, { rating: 2, text: '네 번째는 빠짐' }],
    url: 'https://m.place.naver.com/restaurant/1/home',
  });
  assert.equal(text, [
    '📍 예시 식당',
    '⭐ 평균 4.1 · 최근 리뷰 100개 기준',
    '',
    '1점 ■■□□□□□□□□ 2',
    '2점 ■□□□□□□□□□ 1',
    '3점 □□□□□□□□□□ 0',
    '4점 ■□□□□□□□□□ 1',
    '5점 ■■■■■■■■■■ 10',
    '',
    '😣 아쉬웠다는 리뷰',
    '★1 “40분을 기다렸어요”',
    `★1 “${'가'.repeat(40)}…”`,
    '★2 “시끄러워요”',
    '',
    '🔗 https://m.place.naver.com/restaurant/1/home',
  ].join('\n'));
});

test('buildShareText: 낮은 별점이 없고 이름·링크를 모를 때', () => {
  const { buildShareText, summarize } = require('../src/core.js');
  const text = buildShareText({ name: null, scope: '리뷰 2개 전체 기준', sum: summarize([5, 4]), lows: [], url: null });
  assert.equal(text, [
    '📍 이 가게',
    '⭐ 평균 4.5 · 리뷰 2개 전체 기준',
    '',
    '1점 □□□□□□□□□□ 0',
    '2점 □□□□□□□□□□ 0',
    '3점 □□□□□□□□□□ 0',
    '4점 ■■■■■■■■■■ 1',
    '5점 ■■■■■■■■■■ 1',
    '',
    '👍 1~2점 리뷰가 없어요',
  ].join('\n'));
});

test('buildShareText: 별점 있는 리뷰가 하나도 없으면 평균 없이', () => {
  const { buildShareText, summarize } = require('../src/core.js');
  const text = buildShareText({ name: 'A', scope: '리뷰 3개 전체 기준', sum: summarize([null, null, null]), lows: [], url: null });
  assert.equal(text.split('\n')[1], '⭐ 리뷰 3개 전체 기준');
});

test('buildShareText: 자른 자리에 공백이 있으면 … 앞 공백을 없앤다', () => {
  const { buildShareText, summarize } = require('../src/core.js');
  const t = `${'가'.repeat(39)} 나다라`;
  const text = buildShareText({ name: 'A', scope: 's', sum: summarize([1]), lows: [{ rating: 1, text: t }], url: null });
  assert.ok(text.includes(`★1 “${'가'.repeat(39)}…”`), text);
});
