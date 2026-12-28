// Builds public/library from the cached facts. See docs/LIBRARY.md.
// Usage: node scripts/library/build.mjs [topic ...]   (named topics are only reported, not written)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { CACHE, OUT } from './shared.mjs';
import { readRole } from './developer.mjs';
import { seeded, shuffled } from './facts.mjs';
import { plain, problemWith } from './quality.mjs';
import { generate, recipeIds } from './recipes.mjs';
import { TOPICS } from './topics.mjs';

const wanted = process.argv.slice(2);
const PACK = 50;
const MAX_GENERATED = 2400;
const LEVELS = ['easy', 'medium', 'hard'];

/** One kind of question, or one answer, must not flood a topic. */
function balance(id, questions) {
  const random = seeded(`${id}/balance`);
  const perAnswer = new Map();
  const asked = new Set();
  const byKind = new Map();
  for (const q of [...questions].sort((a, b) => b.fame - a.fame)) {
    const text = plain(`${q.question} ${q.question.startsWith('Which of these') ? q.correct : ''}`);
    const answer = `${q.kind}/${plain(q.correct)}`;
    if (asked.has(text) || (perAnswer.get(answer) ?? 0) >= 40) continue;
    asked.add(text);
    perAnswer.set(answer, (perAnswer.get(answer) ?? 0) + 1);
    if (!byKind.has(q.kind)) byKind.set(q.kind, []);
    byKind.get(q.kind).push(q);
  }
  // Take turns between kinds, best known subjects first, until the topic is full.
  const queues = [...byKind.values()];
  const kept = [];
  for (let i = 0; kept.length < MAX_GENERATED && queues.some((q) => q.length > i); i++) {
    for (const queue of queues) if (queue[i] && kept.length < MAX_GENERATED) kept.push(queue[i]);
  }
  // Level: how well known the subject is within the topic, plus how hard the kind of question is.
  const rank = new Map([...kept].sort((a, b) => a.fame - b.fame).map((q, i) => [q, i / kept.length]));
  const difficulty = (q) => 1 - rank.get(q) + q.harder;
  const cuts = kept.map(difficulty).sort((a, b) => a - b);
  const [low, high] = [cuts[Math.floor(cuts.length / 3)], cuts[Math.floor((cuts.length * 2) / 3)]];
  for (const q of kept) q.level = difficulty(q) < low ? 'easy' : difficulty(q) < high ? 'medium' : 'hard';
  return shuffled(kept, random);
}

/** Copied questions whose answer changes over time, or already has. */
const DATED = /\b(currently|current|as of|latest|most recent|newest|upcoming|to date|so far)\b|Rolls-Royce model called the 'Spectre'|^What does SSD stand for/i;

function copied({ opentdb = [], only }) {
  // Only previews may run on an incomplete copy.
  const ready = opentdb.filter((n) => !wanted.length || existsSync(`${CACHE}/opentdb/${n}.json`));
  return ready.flatMap((n) => JSON.parse(readFileSync(`${CACHE}/opentdb/${n}.json`, 'utf8')))
    .filter((q) => !only || only.test([q.question, q.correct].join(' ')))
    .filter((q) => !DATED.test(q.question) && !problemWith(q))
    .filter((q, i, all) => all.findIndex((other) => plain(other.question) === plain(q.question) && plain(other.correct) === plain(q.correct)) === i);
}

/** Our own questions. A mistake here is ours to fix, so it stops the build. */
function written(id) {
  const questions = readRole(id);
  for (const q of questions) if (problemWith(q)) throw new Error(`${q.skill}: ${problemWith(q)}: ${q.question}`);
  return questions;
}

const index = { packSize: PACK, total: 0, topics: [] };
if (!wanted.length) rmSync(OUT, { recursive: true, force: true });
const everything = new Set(); // Some questions are in several topics.
let total = 0;
for (const topic of TOPICS) {
  if (wanted.length && !wanted.includes(topic.id)) continue;
  const made = recipeIds.includes(topic.id) ? generate(topic.id) : { questions: [], rejected: {} };
  const sources = { w: balance(topic.id, made.questions), o: shuffled(copied(topic), seeded(`${topic.id}/copied`)), d: shuffled(written(topic.id), seeded(`${topic.id}/written`)) };
  const packs = [];
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const [source, questions] of Object.entries(sources)) {
    for (const level of LEVELS) {
      const list = questions.filter((q) => q.level === level);
      counts[level] += list.length;
      for (const q of list) everything.add(`${q.question}|${q.correct}`);
      for (let i = 0; i < list.length; i += PACK) {
        const part = list.slice(i, i + PACK);
        const name = `${level}-${source}${i / PACK + 1}`;
        packs.push([name, part.length]);
        if (wanted.length) continue;
        mkdirSync(`${OUT}/${topic.id}`, { recursive: true });
        // [question, right answer, wrong answers, explanation]
        writeFileSync(`${OUT}/${topic.id}/${name}.json`, JSON.stringify(part.map((q) => [q.question, q.correct, q.wrong, ...(q.why ? [q.why] : [])])));
      }
    }
  }
  const count = counts.easy + counts.medium + counts.hard;
  total += count;
  index.topics.push({ id: topic.id, name: topic.name, group: topic.group, counts, packs });
  console.log(`${topic.id}: ${count} (${sources.w.length} generated, ${sources.o.length} copied, ${sources.d.length} written) easy ${counts.easy} medium ${counts.medium} hard ${counts.hard}`);
  if (wanted.length) {
    const kinds = {};
    for (const q of sources.w) (kinds[q.kind] ??= []).push(q);
    console.log('  rejected', JSON.stringify(made.rejected));
    for (const [kind, list] of Object.entries(kinds)) {
      console.log(`  ${kind} (${list.length})`);
      for (const q of list.slice(0, Number(process.env.SHOW ?? 2))) console.log(`    [${q.level}] ${q.question} => ${q.correct} | ${q.wrong.join(' | ')}`);
    }
  }
}
if (!wanted.length) {
  index.total = everything.size;
  writeFileSync(`${OUT}/index.json`, JSON.stringify(index));
  console.log(`Total: ${total} questions, ${everything.size} different`);
}
