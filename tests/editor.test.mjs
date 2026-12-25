import test from 'node:test';
import assert from 'node:assert/strict';
import { questionProblem, tidy, withoutOption } from '../src/lib/game/draft.ts';
import { csvCell, reportCsv, reportQuestions } from '../src/lib/game/report.ts';

const q = (over = {}) => ({
  id: 'q', quizId: 'z', questionText: 'Capital of Peru?', options: ['Lima', 'Quito', 'Bogota'],
  correctOptionIndex: 0, timeLimit: 20, points: 1000, order: 0, ...over,
});

test('finds what stops a question from being played', () => {
  assert.equal(questionProblem(q()), null);
  assert.match(questionProblem(q({ questionText: ' ' })), /Write/);
  assert.match(questionProblem(q({ options: ['Lima', ''] })), /empty/);
  assert.match(questionProblem(q({ options: ['Lima', 'lima '] })), /same/);
  assert.match(questionProblem(q({ correctOptionIndex: -1 })), /correct/);
});

test('removing an option keeps the correct answer on the same text', () => {
  assert.equal(withoutOption(q({ correctOptionIndex: 2 }), 0).correctOptionIndex, 1);
  assert.equal(withoutOption(q({ correctOptionIndex: 0 }), 2).correctOptionIndex, 0);
  assert.equal(withoutOption(q({ correctOptionIndex: 1 }), 1).correctOptionIndex, -1);
});

test('never stores undefined or empty optional fields, which Firestore rejects', () => {
  const clean = tidy(q({ explanation: '  ', doublePoints: undefined, questionText: ' Hi ' }), 4);
  assert.equal(clean.questionText, 'Hi');
  assert.equal(clean.order, 4);
  assert.ok(!('explanation' in clean) && !('doublePoints' in clean));
});

const players = [
  { id: 'a', name: '=SUM(A1)', answers: { 0: 0 } },
  { id: 'b', name: 'Bea "B"', answers: { 0: 1 } },
  { id: 'c', name: 'Cy', answers: {} },
];

test('accuracy counts players who did not answer as wrong', () => {
  const [r] = reportQuestions([q()], players);
  assert.deepEqual(r.counts, [1, 1, 0]);
  assert.equal(r.answered, 2);
  assert.equal(r.accuracy, 1 / 3);
});

test('CSV escapes quotes and disarms formulas', () => {
  assert.equal(csvCell('Bea "B"'), '"Bea ""B"""');
  assert.equal(csvCell('=SUM(A1)'), `"'=SUM(A1)"`);
  const rows = players.map((p, i) => ({ id: p.id, name: p.name, rank: i + 1, score: 0, correct: 0 }));
  const lines = reportCsv([q()], players, rows).split('\r\n');
  assert.equal(lines.length, 4);
  assert.ok(lines[1].endsWith('"Lima"'));
  assert.ok(lines[3].endsWith('""'));
});
