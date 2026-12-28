import { shuffle, type Difficulty } from './questions.ts';

/** How questions are stored: [question, right answer, wrong answers, explanation]. */
export type StoredQuestion = [string, string, string[], string?];

export interface LibraryTopic {
  id: string;
  name: string;
  group: string;
  counts: Record<Difficulty, number>;
  /** [file name, number of questions]. Names look like "easy-w3". */
  packs: [string, number][];
}

export type Level = Difficulty | 'mixed';

/**
 * Which files to open. One pack from each source, so generated questions are
 * mixed with ones written by people, then more until there is enough choice.
 */
export function choosePacks(topic: LibraryTopic, level: Level, count: number, random: () => number = Math.random): string[] {
  const order = level === 'mixed' ? [['easy', 'medium', 'hard']] : [[level], level === 'medium' ? ['easy', 'hard'] : ['medium'], ['easy', 'medium', 'hard']];
  const chosen = new Map<string, number>();
  const total = () => [...chosen.values()].reduce((a, b) => a + b, 0);
  for (const levels of order) {
    const packs = shuffle(topic.packs.filter(([name]) => levels.includes(name.split('-')[0])), random);
    const wanted = level === 'mixed' ? levels.map((l) => (n: string) => n.startsWith(l)) : [(n: string) => n.includes('-o'), (n: string) => n.includes('-w')];
    for (const matches of wanted) {
      const pack = packs.find(([name]) => matches(name));
      if (pack) chosen.set(...pack);
    }
    for (const pack of packs) if (total() < count * 3) chosen.set(...pack);
    if (total() >= count) break;
  }
  return [...chosen.keys()];
}

const opening = (question: string) => question.split(/\s+/).slice(0, 4).join(' ');

/** Prefers questions this device hasn't seen, and avoids ten of the same kind in a row. */
export function pickQuestions(stored: StoredQuestion[], count: number, seen: ReadonlySet<string>, random: () => number = Math.random): StoredQuestion[] {
  const pool = shuffle(stored, random).sort((a, b) => Number(seen.has(keyOf(a))) - Number(seen.has(keyOf(b))));
  const picked = new Set<StoredQuestion>();
  const answers = new Set<string>();
  const openings = new Map<string, number>();
  const most = Math.max(1, Math.ceil(count / 4));
  for (const strict of [true, false]) {
    for (const q of pool) {
      if (picked.size === count) break;
      const kind = opening(q[0]);
      if (picked.has(q) || (strict && (seen.has(keyOf(q)) || answers.has(q[1]) || (openings.get(kind) ?? 0) >= most))) continue;
      picked.add(q);
      answers.add(q[1]);
      openings.set(kind, (openings.get(kind) ?? 0) + 1);
    }
  }
  return shuffle([...picked], random);
}

/** Short, stable id for "have I seen this": question and answer together. */
export function keyOf([question, answer]: StoredQuestion): string {
  let h = 5381;
  for (const c of `${question}|${answer}`) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
