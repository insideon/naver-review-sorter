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
