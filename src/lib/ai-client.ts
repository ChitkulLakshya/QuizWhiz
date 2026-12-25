import { Capacitor } from '@capacitor/core';
import type { NewQuestion } from '@/types/quiz';
import { ensureUser } from '@/lib/game/engine';
import { toQuestions, type Difficulty, type RawQuestion } from '@/lib/game/questions';

const isPackagedApp = () =>
  Capacitor.isNativePlatform() || process.env.NEXT_PUBLIC_ELECTRON_BUILD === 'true';

const HOSTED_SITE = process.env.NEXT_PUBLIC_API_ORIGIN || 'https://quizwhiz-live.vercel.app';

/** Packaged apps have no server of their own and call the hosted site. */
const apiBase = () => (isPackagedApp() ? HOSTED_SITE : '');

/** Address players can open in any browser to join. */
export const joinUrl = (code: string) =>
  `${isPackagedApp() ? HOSTED_SITE : window.location.origin}/join/?code=${code}`;

export interface GenerateOptions {
  topic: string;
  difficulty: Difficulty;
  count: number;
  /** Notes or an article to base the questions on. */
  sourceText?: string;
  style?: 'multiple' | 'boolean' | 'mixed';
}

export async function generateQuestions(options: GenerateOptions): Promise<NewQuestion[]> {
  const user = await ensureUser();
  const res = await fetch(`${apiBase()}/api/generate-quiz/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(options),
  });
  const body = (await res.json().catch(() => ({}))) as { questions?: RawQuestion[]; error?: string };
  if (!res.ok) throw new Error(body.error || 'Question generation failed. Please try again.');
  const questions = toQuestions(body.questions ?? []);
  if (questions.length === 0) throw new Error('The AI returned no usable questions. Try rewording the topic.');
  return questions;
}
