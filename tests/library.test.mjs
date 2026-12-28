import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { choosePacks, keyOf, pickQuestions } from '../src/lib/game/pick.ts';
import { toQuestions } from '../src/lib/game/questions.ts';
import { givesAway, overlaps, problemWith } from '../scripts/library/quality.mjs';
import { ROLES, SKILLS, readRole, readSkill } from '../scripts/library/developer.mjs';
import { splitQuestion } from '../src/lib/game/text.ts';

const topic = { id: 't', name: 'T', group: 'G', counts: { easy: 60, medium: 50, hard: 4 }, packs: [['easy-w1', 50], ['easy-o1', 10], ['medium-w1', 50], ['hard-w1', 4]] };
const bank = (n, open = 'Unique') => Array.from({ length: n }, (_, i) => [`${open} ${i} a b c?`, `right ${i}`, ['x', 'y', 'z']]);

test('packs match the level and mix both sources', () => {
  assert.deepEqual(choosePacks(topic, 'easy', 10).sort(), ['easy-o1', 'easy-w1']);
});
test('a thin level borrows from its neighbour', () => {
  const packs = choosePacks(topic, 'hard', 10);
  assert.ok(packs.includes('hard-w1') && packs.includes('medium-w1'));
});
test('mixed opens every level', () => {
  const levels = new Set(choosePacks(topic, 'mixed', 10).map((p) => p.split('-')[0]));
  assert.deepEqual([...levels].sort(), ['easy', 'hard', 'medium']);
});
test('questions already seen come last, but still fill the quiz', () => {
  const all = bank(12);
  const seen = new Set(all.slice(0, 8).map(keyOf));
  const picked = pickQuestions(all, 6, seen);
  assert.equal(new Set(picked).size, 6);
  assert.equal(picked.filter((q) => !seen.has(keyOf(q))).length, 4);
});
test('one kind of question does not fill the quiz', () => {
  const picked = pickQuestions([...bank(40, 'Who directed the film').map((q, i) => ['Who directed the film ' + i, ...q.slice(1)]), ...bank(20)], 10, new Set());
  assert.ok(picked.filter((q) => q[0].startsWith('Who directed')).length <= 3);
});

test('checks catch answers that give themselves away or overlap', () => {
  assert.ok(givesAway('Which series does Far Cry belong to?', 'Far Cry', ['Doom', 'Halo', 'Portal']));
  assert.ok(!givesAway('Who directed Jaws?', 'Steven Spielberg', ['A', 'B', 'C']));
  assert.ok(overlaps('Naruto', 'Naruto: Shippūden'));
  assert.ok(!overlaps('Oman', 'Romania'));
  assert.equal(problemWith({ question: 'Q?', correct: 'a', wrong: ['b', 'c', 'A'] }), 'repeated option');
  assert.equal(problemWith({ question: 'Q?', correct: 'Q12345', wrong: ['b', 'c', 'd'] }), 'missing name');
});

test('every published question is complete, playable and listed in the index', () => {
  const root = new URL('../public/library/', import.meta.url);
  const { topics } = JSON.parse(readFileSync(new URL('index.json', root)));
  assert.ok(topics.length >= 25);
  for (const t of topics) {
    const texts = new Set();
    let total = 0;
    assert.equal(readdirSync(new URL(`${t.id}/`, root)).length, t.packs.length, t.id);
    for (const [name, size] of t.packs) {
      const file = new URL(`${t.id}/${name}.json`, root);
      assert.ok(existsSync(file), `${t.id}/${name}`);
      const list = JSON.parse(readFileSync(file));
      assert.equal(list.length, size);
      total += size;
      for (const [question, correct, wrong] of list) {
        assert.equal(problemWith({ question, correct, wrong }, { generated: name.includes('-w') }), null, `${t.id}: ${question}`);
        texts.add(`${question}|${correct}`);
      }
      assert.equal(toQuestions(list.map(([question, correctAnswer, wrong]) => ({ question, correctAnswer, options: [correctAnswer, ...wrong] }))).length, size, name);
    }
    assert.equal(total, t.counts.easy + t.counts.medium + t.counts.hard, t.id);
    assert.ok(texts.size >= total * 0.99, `${t.id} repeats itself`);
  }
});

test('developer questions show their code and never give the answer away by length', () => {
  const all = SKILLS.flatMap(readSkill);
  assert.ok(all.length >= 400);
  for (const role of Object.keys(ROLES)) assert.ok(readRole(role).length >= 70, role);
  for (const q of all) {
    assert.equal(problemWith(q), null, q.prompt);
    const parts = splitQuestion(q.question);
    assert.equal(parts.prose, q.prompt);
    assert.equal(parts.code, q.code?.text);
    assert.equal((q.prompt + q.correct + q.wrong.join('') + q.why).split('`').length % 2, 1, `unclosed code mark: ${q.prompt}`);
  }
  const longest = all.filter((q) => q.wrong.every((w) => w.length < q.correct.length)).length / all.length;
  assert.ok(longest < 0.35, `the longest answer is right ${Math.round(longest * 100)}% of the time`);
});
