import type { NewQuestion } from '@/types/quiz';

export const MAX_QUESTIONS = 100;

/** What stops a question from being played, in words for the host. */
export function questionProblem(q: NewQuestion): string | null {
  if (!q.questionText.trim()) return 'Write the question';
  const options = q.options.map((o) => o.trim());
  if (options.some((o) => !o)) return 'Fill in every answer or remove the empty ones';
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return 'Two answers are the same';
  if (q.correctOptionIndex < 0 || q.correctOptionIndex >= options.length) return 'Mark the correct answer';
  return null;
}

/** Remove an option and keep the correct answer pointing at the same text. */
export function withoutOption(q: NewQuestion, index: number): NewQuestion {
  const correct = q.correctOptionIndex;
  return {
    ...q,
    options: q.options.filter((_, i) => i !== index),
    correctOptionIndex: correct === index ? -1 : correct > index ? correct - 1 : correct,
  };
}

export function tidy(q: NewQuestion, order: number): NewQuestion {
  const { explanation, doublePoints, ...rest } = q;
  return {
    ...rest,
    order,
    questionText: q.questionText.trim(),
    options: q.options.map((o) => o.trim()),
    ...(doublePoints ? { doublePoints: true } : {}),
    ...(explanation?.trim() ? { explanation: explanation.trim() } : {}),
  };
}
