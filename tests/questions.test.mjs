import test from 'node:test';
import assert from 'node:assert/strict';
import { shuffle, toQuestions } from '../src/lib/game/questions.ts';

const raw = (o = {}) => ({ question: 'Q?', options: ['a', 'b', 'c', 'd'], correctAnswer: 'c', ...o });

test('the right answer is still marked after shuffling', () => {
  for (let i = 0; i < 50; i++) {
    const [q] = toQuestions([raw()]);
    assert.equal(q.options[q.correctOptionIndex], 'c');
    assert.equal(q.options.length, 4);
  }
});
test('answers match despite case and spacing', () => {
  const [q] = toQuestions([raw({ correctAnswer: ' C ' })]);
  assert.equal(q.options[q.correctOptionIndex], 'c');
});
test('questions without a verifiable answer are dropped and order stays continuous', () => {
  const qs = toQuestions([raw(), raw({ correctAnswer: 'z' }), raw({ question: ' ' }), raw({ options: ['c'] }), raw()]);
  assert.deepEqual(qs.map((q) => q.order), [0, 1]);
});
test('true/false keeps its natural order', () => {
  const [q] = toQuestions([raw({ options: ['False', 'True'], correctAnswer: 'false' })]);
  assert.deepEqual(q.options, ['True', 'False']);
  assert.equal(q.correctOptionIndex, 1);
});
test('shuffle keeps every item and leaves the input alone', () => {
  const input = [1, 2, 3, 4];
  assert.deepEqual(shuffle(input).sort(), input);
  assert.deepEqual(input, [1, 2, 3, 4]);
});
