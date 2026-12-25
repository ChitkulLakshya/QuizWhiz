/**
 * Security rules, against the local emulator:
 *   npx firebase-tools@14 emulators:start --project demo-quizwhiz
 *   npm run test:rules
 * Uses the emulator's REST API, so it needs no extra packages.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HOST = process.env.FIRESTORE_EMULATOR_URL || 'http://127.0.0.1:8087';
const PROJECT = 'demo-rules-test';
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const API = `${HOST}/v1/${ROOT}`;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (uid) =>
  `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, iat: 1, exp: 9999999999, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, firebase: { sign_in_provider: 'anonymous' } })}.`;
const headers = (who) => ({
  'Content-Type': 'application/json',
  ...(who ? { Authorization: `Bearer ${who === 'owner' ? 'owner' : token(who)}` } : {}),
});

const enc = (v) => {
  if (v === null) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  return { mapValue: { fields: fields(v) } };
};
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));

/** Set/merge a document; `now` lists field paths set to the server time. */
async function write(who, path, data, { mask, now = [], create = false } = {}) {
  const update = { name: `${ROOT}/${path}`, fields: fields(data) };
  const res = await fetch(`${API}:commit`, {
    method: 'POST',
    headers: headers(who),
    body: JSON.stringify({
      writes: [{
        update,
        ...(mask ? { updateMask: { fieldPaths: mask } } : {}),
        ...(create ? { currentDocument: { exists: false } } : {}),
        updateTransforms: now.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
      }],
    }),
  });
  return res.status;
}
const read = async (who, path) => (await fetch(`${API}/${path}`, { headers: headers(who) })).status;
const query = async (who, structuredQuery) =>
  (await fetch(`${API}:runQuery`, { method: 'POST', headers: headers(who), body: JSON.stringify({ structuredQuery }) })).status;

const where = (field, value) => ({ fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: enc(value) } });
const OK = 200, DENIED = 403;
const ago = (ms) => new Date(Date.now() - ms);
const answer = (who, index, option, uid = who, extra = {}) =>
  write(who, `quizzes/q/participants/${uid}`, { answers: { [index]: option }, ...extra }, {
    mask: [`answers.\`${index}\``, ...Object.keys(extra)],
    now: [`answeredAt.\`${index}\``],
  });
const setQuiz = (o = {}) =>
  write('owner', 'quizzes/q', {
    ownerId: 'host', code: '123456', status: 'active', phase: 'question', currentQuestionIndex: 0,
    leadMs: 3000, questionStartedAt: ago(5000), live: { timeLimit: 20, options: ['a', 'b', 'c'] }, ...o,
  });
const seedPlayer = (answers = {}) =>
  write('owner', 'quizzes/q/participants/ana', { quizId: 'q', name: 'Ana', avatar: '', totalScore: 0, currentStreak: 0, answers });
const joinDoc = { quizId: 'q', name: 'Bo', avatar: 'x', totalScore: 0, currentStreak: 0, answers: {} };
const join = (who, data = joinDoc, uid = who) =>
  write(who, `quizzes/q/participants/${uid}`, data, { now: ['joinedAt'], create: true });

test.before(async () => {
  const content = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const res = await fetch(`${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, {
    method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }),
  });
  assert.equal(res.status, 200, await res.text());
});
test.beforeEach(async () => {
  await fetch(`${HOST}/emulator/v1/${ROOT}`, { method: 'DELETE' });
  await setQuiz();
  await seedPlayer();
  await write('owner', 'quizzes/q/questions/1', { correctOptionIndex: 1 });
});

test('the answer key is readable by the host only', async () => {
  assert.equal(await read('host', 'quizzes/q/questions/1'), OK);
  assert.equal(await read('ana', 'quizzes/q/questions/1'), DENIED);
  assert.equal(await read(null, 'quizzes/q/questions/1'), DENIED);
});

test('anyone can look up one code, but not list every quiz', async () => {
  const from = [{ collectionId: 'quizzes' }];
  assert.equal(await query('ana', { from, where: where('code', '123456'), limit: 1 }), OK);
  assert.equal(await query('ana', { from }), DENIED);
  assert.equal(await query('host', { from, where: where('ownerId', 'host') }), OK);
});

test('players can join the lobby and running games', async () => {
  assert.equal(await join('bo'), OK, 'late join is on by default');
  await setQuiz({ status: 'lobby' });
  assert.equal(await join('cy'), OK);
});

test('joining is refused when closed, impersonated or pre-scored', async () => {
  assert.equal(await join('bo', { ...joinDoc, totalScore: 9000 }), DENIED);
  assert.equal(await join('bo', joinDoc, 'someone-else'), DENIED);
  assert.equal(await join('bo', { ...joinDoc, name: 'x'.repeat(21) }), DENIED);
  await setQuiz({ settings: { lateJoin: false } });
  assert.equal(await join('bo'), DENIED);
  await setQuiz({ status: 'completed' });
  assert.equal(await join('bo'), DENIED);
});

test('an answer is accepted once and cannot be changed', async () => {
  assert.equal(await answer('ana', 0, 1), OK);
  assert.equal(await answer('ana', 0, 2), DENIED);
});

test('option 0 is a valid answer; out of range is not', async () => {
  assert.equal(await answer('ana', 0, 3), DENIED);
  assert.equal(await answer('ana', 0, 0), OK);
});

test('answers outside the window or for another question are refused', async () => {
  assert.equal(await answer('ana', 1, 1), DENIED, 'future question');
  await setQuiz({ questionStartedAt: ago(1000) });
  assert.equal(await answer('ana', 0, 1), DENIED, 'still reading the question');
  await setQuiz({ questionStartedAt: ago(30_000) });
  assert.equal(await answer('ana', 0, 1), DENIED, 'too late');
  await setQuiz({ phase: 'closing' });
  assert.equal(await answer('ana', 0, 1), DENIED, 'question closed');
});

test('players cannot touch scores or other players', async () => {
  const path = 'quizzes/q/participants/ana';
  assert.equal(await write('ana', path, { totalScore: 9999 }, { mask: ['totalScore'] }), DENIED);
  assert.equal(await answer('ana', 0, 1, 'ana', { totalScore: 9999 }), DENIED);
  assert.equal(await answer('bo', 0, 1, 'ana'), DENIED);
  assert.equal(await read('bo', path), DENIED);
  assert.equal(await read('ana', path), OK);
});

test('players cannot fake the time of an answer', async () => {
  const status = await write('ana', 'quizzes/q/participants/ana',
    { answers: { 0: 1 }, answeredAt: { 0: ago(4000) } }, { mask: ['answers.`0`', 'answeredAt.`0`'] });
  assert.equal(status, DENIED);
});

test('clock ping is allowed', async () => {
  assert.equal(await write('ana', 'quizzes/q/participants/ana', {}, { mask: [], now: ['pingAt'] }), OK);
});

test('only the host controls the quiz and scores', async () => {
  assert.equal(await write('ana', 'quizzes/q', { status: 'completed' }, { mask: ['status'] }), DENIED);
  assert.equal(await write('host', 'quizzes/q', { status: 'completed' }, { mask: ['status'] }), OK);
  assert.equal(await write('host', 'quizzes/q', { ownerId: 'ana' }, { mask: ['ownerId'] }), DENIED);
  assert.equal(await write('host', 'quizzes/q/participants/ana', { totalScore: 10 }, { mask: ['totalScore'] }), OK);
});
