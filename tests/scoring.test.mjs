import test from 'node:test';
import assert from 'node:assert/strict';
import { countOptions, resolveSettings, scoreAnswer, scoreRound, streakAt } from '../src/lib/game/scoring.ts';

const on = resolveSettings();
const q = { correctOptionIndex: 1, timeLimit: 20, points: 1000 };
const player = (id, answers, responseMs, extra = {}) => ({ id, name: id, answers, responseMs, ...extra });

test('points fall from full to half over the timer', () => {
  assert.equal(scoreAnswer(q, 1, 0, 0, on).points, 1000);
  assert.equal(scoreAnswer(q, 1, 10_000, 0, on).points, 750);
  assert.equal(scoreAnswer(q, 1, 20_000, 0, on).points, 500);
  assert.equal(scoreAnswer(q, 1, 99_000, 0, on).points, 500, 'clamped during the grace period');
  assert.equal(scoreAnswer(q, 1, -200, 0, on).points, 1000, 'clamped when clocks disagree');
});

test('wrong and missing answers score nothing', () => {
  assert.equal(scoreAnswer(q, 0, 0, 5, on).points, 0);
  assert.equal(scoreAnswer(q, undefined, Infinity, 5, on).points, 0);
});

test('option 0 can be the right answer', () => {
  assert.equal(scoreAnswer({ ...q, correctOptionIndex: 0 }, 0, 0, 0, on).points, 1000);
});

test('streak bonus grows by 10% and is capped at 50%', () => {
  assert.equal(scoreAnswer(q, 1, 0, 2, on).points, 1200);
  assert.equal(scoreAnswer(q, 1, 0, 9, on).points, 1500);
});

test('settings and double points', () => {
  const flat = resolveSettings({ speedBonus: false, streakBonus: false });
  assert.equal(scoreAnswer(q, 1, 20_000, 4, flat).points, 1000);
  assert.equal(scoreAnswer({ ...q, doublePoints: true }, 1, 10_000, 0, on).points, 1500);
});

test('a missed round breaks the streak', () => {
  const ok = { correct: true, points: 1, streakBonus: 0 };
  assert.equal(streakAt({ 0: ok, 1: ok, 3: ok }, 3), 1);
  assert.equal(streakAt({ 0: ok, 1: ok }, 1), 2);
  assert.equal(streakAt({}, -1), 0);
});

test('scoring a round twice does not double the score', () => {
  const players = [player('a', { 0: 1 }, 0), player('b', { 0: 1 }, 10_000), player('c', { 0: 0 }, 0)];
  const first = scoreRound(players, q, 0, on);
  const again = scoreRound(
    players.map((p) => ({ ...p, ...first.scored.find((s) => s.id === p.id) })), q, 0, on);
  assert.deepEqual(again, first);
  assert.deepEqual(first.standings.map((s) => [s.id, s.score, s.rank]), [['a', 1000, 1], ['b', 750, 2], ['c', 0, 3]]);
});

test('equal scores share a rank', () => {
  const r = scoreRound([player('a', { 0: 1 }, 0), player('b', { 0: 1 }, 0), player('c', {}, 0)], q, 0, on);
  assert.deepEqual(r.standings.map((s) => s.rank), [1, 1, 3]);
});

test('option counts ignore missing and invalid answers', () => {
  assert.deepEqual(countOptions([{ answers: { 0: 1 } }, { answers: { 0: 9 } }, { answers: {} }], 0, 3), [0, 1, 0]);
});
