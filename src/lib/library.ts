import { toQuestions } from '@/lib/game/questions';
import { choosePacks, keyOf, pickQuestions, type Level, type LibraryTopic, type StoredQuestion } from '@/lib/game/pick';
import { splitQuestion } from '@/lib/game/text';
import type { NewQuestion } from '@/types/quiz';

const ROOT = '/library';
const SEEN_KEY = 'quizwhiz.seen';
const SEEN_LIMIT = 3000;
/** Seconds. Developer answers are longer to read, and code longer still. */
const TIME = { normal: 20, developer: 30, code: 45 };

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${ROOT}/${path}`).catch(() => null);
  if (!res?.ok) throw new Error("The question library didn't load. Check your connection and try again.");
  return res.json();
}

let index: Promise<LibraryTopic[]> | undefined;
export function getTopics(): Promise<LibraryTopic[]> {
  index ??= getJson<{ topics: LibraryTopic[] }>('index.json').then((d) => d.topics);
  index.catch(() => { index = undefined; }); // Let the next visit try again.
  return index;
}

export const topicSize = (t: LibraryTopic) => t.counts.easy + t.counts.medium + t.counts.hard;

function readSeen(): string[] {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]'); } catch { return []; }
}
function rememberSeen(keys: string[]) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen(), ...keys].slice(-SEEN_LIMIT))); } catch { /* Private mode: repeats are possible. */ }
}

export async function fetchFromLibrary(topic: LibraryTopic, count: number, level: Level): Promise<NewQuestion[]> {
  const packs = await Promise.all(choosePacks(topic, level, count).map((name) => getJson<StoredQuestion[]>(`${topic.id}/${name}.json`)));
  const picked = pickQuestions(packs.flat(), count, new Set(readSeen()));
  rememberSeen(picked.map(keyOf));
  const raw = picked.map(([question, correctAnswer, wrong, explanation]) => ({ question, correctAnswer, options: [correctAnswer, ...wrong], explanation }));
  return toQuestions(raw, topic.group === 'Developer' ? TIME.developer : TIME.normal)
    .map((q) => (splitQuestion(q.questionText).code ? { ...q, timeLimit: TIME.code } : q));
}
