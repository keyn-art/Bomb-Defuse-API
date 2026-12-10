// UNIT tests of the scoring rule. pointsFor is a pure function: no database, no fakes.
const { pointsFor } = require('../../src/services/scoring');

const question = {};

test('a correct answer at once scores the base points', () => {
  expect(pointsFor(question, true, 0)).toBe(1000);
});

test('a correct answer after half of the limit scores 750', () => {
  expect(pointsFor(question, true, 10 * 1000)).toBe(750);
});

test('a correct answer exactly at the limit scores half of the base points', () => {
  expect(pointsFor(question, true, 20 * 1000)).toBe(500);
});

test('a wrong answer scores 0, however fast it is', () => {
  expect(pointsFor(question, false, 100)).toBe(0);
});

test('a late answer scores 0, even when it is right', () => {
  expect(pointsFor(question, true, 20 * 1000 + 1)).toBe(0);
});

test('a question with its own time limit uses it', () => {
  expect(pointsFor({ time_limit_ms: 10 * 1000 }, true, 5 * 1000)).toBe(750);
});