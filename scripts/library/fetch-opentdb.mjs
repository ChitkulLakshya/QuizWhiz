// Copies the checked questions of Open Trivia DB (CC BY-SA 4.0) into the cache.
// It allows one request per IP every 5 seconds, so a full copy takes about 10 minutes.
// Safe to stop and run again: finished categories are skipped.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { CACHE, sleep } from './shared.mjs';

const API = 'https://opentdb.com';
const GAP_MS = 5300;

let last = 0;
async function get(path) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(Math.max(0, last + GAP_MS - Date.now()));
    last = Date.now();
    const res = await fetch(API + path).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      if (data.response_code !== 5) return data;
    }
  }
  throw new Error(`Open Trivia DB did not answer ${path}`);
}

mkdirSync(`${CACHE}/opentdb`, { recursive: true });
const { trivia_categories: categories } = await get('/api_category.php');
const { categories: counts } = await get('/api_count_global.php');
const { token } = await get('/api_token.php?command=request');

for (const { id, name } of categories) {
  const file = `${CACHE}/opentdb/${id}.json`;
  if (existsSync(file)) continue;
  const total = counts[id].total_num_of_verified_questions;
  const questions = [];
  // The token never repeats a question, so ask for exactly what is left.
  while (questions.length < total) {
    const amount = Math.min(50, total - questions.length);
    const data = await get(`/api.php?category=${id}&amount=${amount}&token=${token}&encode=url3986`);
    if (data.response_code !== 0) break;
    for (const q of data.results) {
      questions.push({
        question: decodeURIComponent(q.question),
        correct: decodeURIComponent(q.correct_answer),
        wrong: q.incorrect_answers.map(decodeURIComponent),
        level: q.difficulty,
      });
    }
  }
  writeFileSync(file, JSON.stringify(questions));
  console.log(`${name}: ${questions.length} of ${total}`);
}
