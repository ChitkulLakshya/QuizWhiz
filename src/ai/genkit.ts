import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [googleAI({ apiKey: process.env.GOOGLE_GENAI_API_KEY })],
});

/**
 * Tried in order. gemini-2.5-flash was shut down on 1 December 2026; set
 * GEMINI_MODEL to move to a newer model without a code change.
 * https://ai.google.dev/gemini-api/docs/deprecations
 */
export const MODELS = [
  ...new Set([process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'].filter(Boolean)),
].map((name) => `googleai/${name}`);
