import type { Participant, Question, Standing } from '@/types/quiz';
import { plainQuestion } from './text.ts';

export interface QuestionReport {
  answered: number;
  correct: number;
  counts: number[];
  /** Share of all players who were right, 0 to 1. */
  accuracy: number;
}

export function reportQuestions(questions: Question[], players: Participant[]): QuestionReport[] {
  return questions.map((q, i) => {
    const counts = q.options.map((_, o) => players.filter((p) => p.answers?.[String(i)] === o).length);
    const correct = counts[q.correctOptionIndex] ?? 0;
    return {
      counts,
      correct,
      answered: counts.reduce((a, b) => a + b, 0),
      accuracy: players.length ? correct / players.length : 0,
    };
  });
}

/** Quote a CSV cell and stop spreadsheets from running names as formulas. */
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function reportCsv(questions: Question[], players: Participant[], rows: Standing[]): string {
  const byId = new Map(players.map((p) => [p.id, p]));
  const header = ['Rank', 'Player', 'Score', 'Correct', ...questions.map((q, i) => `Q${i + 1}: ${plainQuestion(q.questionText)}`)];
  const lines = rows.map((r) => {
    const answers = byId.get(r.id)?.answers ?? {};
    return [r.rank, r.name, r.score, r.correct, ...questions.map((q, i) => q.options[answers[String(i)]] ?? '')];
  });
  return [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n');
}
