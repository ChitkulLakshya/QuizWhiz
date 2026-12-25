import he from 'he';
import type { NewQuestion } from '@/types/quiz';
import { toQuestions, type Difficulty } from '@/lib/game/questions';

/** Open Trivia Database category ids: https://opentdb.com/api_config.php */
export const TRIVIA_CATEGORIES = {
  GENERAL_KNOWLEDGE: 9,
  BOOKS: 10,
  MOVIES: 11,
  MUSIC: 12,
  MUSICALS: 13,
  TV: 14,
  VIDEO_GAMES: 15,
  BOARD_GAMES: 16,
  SCIENCE_NATURE: 17,
  COMPUTERS: 18,
  MATHEMATICS: 19,
  MYTHOLOGY: 20,
  SPORTS: 21,
  GEOGRAPHY: 22,
  HISTORY: 23,
  POLITICS: 24,
  ART: 25,
  CELEBRITIES: 26,
  ANIMALS: 27,
  VEHICLES: 28,
  COMICS: 29,
  GADGETS: 30,
  ANIME: 31,
  CARTOONS: 32,
} as const;

interface OpenTDBResponse {
  response_code: number;
  results: { question: string; correct_answer: string; incorrect_answers: string[] }[];
}

const NOT_ENOUGH = 1;
const RATE_LIMITED = 5;
/** OpenTDB accepts one request per IP every 5 seconds. */
const COOLDOWN_MS = 5200;
let nextAllowedAt = 0;

async function request(params: Record<string, string>): Promise<OpenTDBResponse> {
  const wait = nextAllowedAt - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  nextAllowedAt = Date.now() + COOLDOWN_MS;
  const res = await fetch(`https://opentdb.com/api.php?${new URLSearchParams(params)}`);
  if (res.status === 429) return { response_code: RATE_LIMITED, results: [] };
  if (!res.ok) throw new Error('The trivia database is not responding. Please try again.');
  return res.json();
}

export async function fetchTrivia(
  category: number,
  amount: number,
  difficulty: Difficulty,
): Promise<NewQuestion[]> {
  const base = { category: String(category) };
  // Each step relaxes one constraint; small categories lack 10 hard questions.
  const attempts = [
    { ...base, amount: String(amount), difficulty },
    { ...base, amount: String(amount) },
    { ...base, amount: '5' },
  ];
  for (const params of attempts) {
    let data = await request(params);
    if (data.response_code === RATE_LIMITED) data = await request(params);
    if (data.response_code === 0) {
      return toQuestions(
        data.results.map((q) => ({
          question: he.decode(q.question),
          correctAnswer: he.decode(q.correct_answer),
          options: [q.correct_answer, ...q.incorrect_answers].map((o) => he.decode(o)),
        })),
      );
    }
    if (data.response_code === RATE_LIMITED) {
      throw new Error('The trivia database is busy. Wait a few seconds and try again.');
    }
    if (data.response_code !== NOT_ENOUGH) break;
  }
  throw new Error("Couldn't find enough questions on this topic. Try another one.");
}
