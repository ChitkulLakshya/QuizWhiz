import type { NewQuestion } from '@/types/quiz';

/** A question as returned by the AI route or Open Trivia DB. */
export interface RawQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

const POINTS = 1000;
const normalise = (s: string) => s.trim().toLowerCase();

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const isTrueFalse = (options: string[]) =>
  options.length === 2 && options.every((o) => ['true', 'false'].includes(normalise(o)));

/**
 * Turn raw questions into playable ones. Anything without a verifiable correct
 * answer is dropped: a missing question is better than one that marks the
 * wrong option as right.
 */
export function toQuestions(raw: RawQuestion[], timeLimit = 20): NewQuestion[] {
  const questions: NewQuestion[] = [];
  for (const item of raw) {
    const options = [...new Set((item.options ?? []).map((o) => String(o).trim()).filter(Boolean))];
    const correct = options.find((o) => normalise(o) === normalise(String(item.correctAnswer ?? '')));
    if (!item.question?.trim() || !correct || options.length < 2 || options.length > 4) continue;
    const ordered = isTrueFalse(options) ? ['True', 'False'] : shuffle(options);
    questions.push({
      questionText: item.question.trim(),
      options: ordered,
      correctOptionIndex: ordered.findIndex((o) => normalise(o) === normalise(correct)),
      timeLimit,
      points: POINTS,
      order: questions.length,
      ...(item.explanation?.trim() ? { explanation: item.explanation.trim() } : {}),
    });
  }
  return questions;
}
