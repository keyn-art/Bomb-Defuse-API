// Scoring (the formula given in the course module):
//   correct and on time:  points = round(base × (1 − elapsed / (2 × limit)))
//   wrong or late:        points = 0
// Example: base 1000, limit 20 seconds, correct after 10 seconds -> 750.
const BASE_POINTS = 1000;
const TIME_LIMIT_MS = 20 * 1000;

// A pure function: the same inputs always give the same points, so it is easy to unit-test.
// "question" is there so a question could get its own time limit later.
function pointsFor(question, isCorrect, elapsedMs) {
  const limitMs = (question && question.time_limit_ms) || TIME_LIMIT_MS;
  if (!isCorrect) return 0;
  if (elapsedMs > limitMs) return 0;
  const elapsed = Math.max(0, elapsedMs);
  return Math.round(BASE_POINTS * (1 - elapsed / (2 * limitMs)));
}

module.exports = { pointsFor, BASE_POINTS, TIME_LIMIT_MS };
