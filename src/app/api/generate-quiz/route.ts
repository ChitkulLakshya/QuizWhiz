import { NextResponse } from 'next/server';
import { GenerateInput, generateQuizQuestions } from '@/ai/flows/generate-quiz-questions';
import { verifyIdToken } from '@/lib/verify-id-token';

export const maxDuration = 60;

// The Android and desktop apps call this from another origin.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: cors });

/** Per-instance limit: enough to stop one client draining the AI quota. */
const LIMIT = 8;
const WINDOW_MS = 60_000;
const recent = new Map<string, number[]>();
function isRateLimited(uid: string) {
  const now = Date.now();
  const hits = (recent.get(uid) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.size > 5000) recent.clear();
  recent.set(uid, [...hits, now]);
  return hits.length >= LIMIT;
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors });
}

export async function POST(request: Request) {
  const uid = await verifyIdToken(request.headers.get('authorization'));
  if (!uid) return reply({ error: 'Your session has expired. Refresh the page and try again.' }, 401);
  if (isRateLimited(uid)) return reply({ error: 'Too many requests. Wait a minute and try again.' }, 429);

  const input = GenerateInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return reply({ error: input.error.issues[0]?.message ?? 'Invalid request.' }, 400);

  try {
    return reply({ questions: await generateQuizQuestions(input.data) });
  } catch (error) {
    console.error('Quiz generation failed:', error);
    return reply({ error: 'The AI service is unavailable right now. Try again, or add questions yourself.' }, 502);
  }
}
