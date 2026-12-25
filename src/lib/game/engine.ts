/**
 * Live game engine.
 *
 * The host's browser is the referee: it alone can read the answer key, it
 * publishes one question at a time (without the answer) on the quiz document,
 * and it scores each round. Players may only write their own answer, which
 * firestore.rules stamps with server time and freezes. See
 * docs/IMPLEMENTATION_PLAN.md section 3.
 */
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '@/firebase';
import type { GameSettings, Participant, Question, Quiz } from '@/types/quiz';
import { LEAD_MS, countOptions, resolveSettings, scoreRound } from './scoring';

const BATCH_LIMIT = 400;
/** Players see this many rows after each question; the full table is kept at the end. */
const LIVE_STANDINGS = 5;
const FINAL_STANDINGS = 100;

export const quizRef = (quizId: string) => doc(db, 'quizzes', quizId);
export const participantsRef = (quizId: string) => collection(db, 'quizzes', quizId, 'participants');
export const participantRef = (quizId: string, uid: string) => doc(participantsRef(quizId), uid);

/** Current user, signing in anonymously if needed. */
export async function ensureUser() {
  await auth.authStateReady();
  return auth.currentUser ?? (await signInAnonymously(auth)).user;
}

// ---------------------------------------------------------------- players

export class JoinError extends Error {}

export async function joinGame(quiz: Quiz, name: string, avatar: string): Promise<string> {
  const user = await ensureUser();
  const ref = participantRef(quiz.id, user.uid);
  // Rejoining after a refresh or dropped connection keeps the score.
  if ((await getDoc(ref)).exists()) return user.uid;

  const lateJoin = resolveSettings(quiz.settings).lateJoin;
  if (quiz.status === 'completed') throw new JoinError('This game has finished.');
  if (quiz.status === 'draft') throw new JoinError("The host hasn't opened this game yet.");
  if (quiz.status === 'active' && !lateJoin) throw new JoinError('This game has already started.');

  await setDoc(ref, {
    quizId: quiz.id,
    name: name.trim(),
    avatar,
    joinedAt: serverTimestamp(),
    totalScore: 0,
    currentStreak: 0,
    answers: {},
  });
  return user.uid;
}

export async function submitAnswer(quizId: string, uid: string, index: number, option: number) {
  await updateDoc(participantRef(quizId, uid), {
    [`answers.${index}`]: option,
    [`answeredAt.${index}`]: serverTimestamp(),
  });
}

export function subscribeToMe(quizId: string, uid: string, cb: (p: Participant | null) => void) {
  return onSnapshot(
    participantRef(quizId, uid),
    (snap) => cb(snap.exists() ? ({ ...snap.data(), id: snap.id } as Participant) : null),
    (error) => {
      console.error('Participant listener failed', error);
      cb(null);
    },
  );
}

// ------------------------------------------------------------------- host

/** Host only: players never subscribe to each other, which keeps reads linear. */
export function subscribeToParticipants(quizId: string, cb: (players: Participant[]) => void) {
  return onSnapshot(
    participantsRef(quizId),
    (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Participant)),
    (error) => console.error('Participants listener failed', error),
  );
}

export async function openLobby(quizId: string, questionCount: number) {
  await updateDoc(quizRef(quizId), {
    status: 'lobby',
    currentQuestionIndex: -1,
    questionCount,
    phase: deleteField(),
    live: null,
    reveal: null,
    standings: [],
    // Older quizzes stored questions, with answers, on this public document.
    questions: deleteField(),
  });
}

export const updateSettings = (quizId: string, settings: GameSettings) =>
  updateDoc(quizRef(quizId), { settings });

export const publishPlayerCount = (quizId: string, participantCount: number) =>
  updateDoc(quizRef(quizId), { participantCount });

export const removePlayer = (quizId: string, uid: string) => deleteDoc(participantRef(quizId, uid));

export async function startQuestion(quizId: string, questions: Question[], index: number) {
  const q = questions[index];
  if (!q) throw new Error(`No question at position ${index + 1}`);
  await updateDoc(quizRef(quizId), {
    status: 'active',
    phase: 'question',
    currentQuestionIndex: index,
    questionCount: questions.length,
    questionStartedAt: serverTimestamp(),
    leadMs: LEAD_MS,
    reveal: null,
    questions: deleteField(),
    live: {
      index,
      questionText: q.questionText,
      options: q.options,
      timeLimit: q.timeLimit,
      points: q.points,
      doublePoints: q.doublePoints ?? false,
    },
  });
}

/**
 * Close the current question, score it and publish the result. Safe to repeat:
 * a host who refreshes mid-way simply runs it again.
 */
export async function revealQuestion(quiz: Quiz, question: Question) {
  const index = quiz.currentQuestionIndex;
  // Close first, then read: no answer can land after the ones we score.
  await updateDoc(quizRef(quiz.id), { phase: 'closing' });
  const players = (await getDocsFromServer(participantsRef(quiz.id))).docs.map(
    (d) => ({ ...d.data(), id: d.id }) as Participant,
  );

  const opensAt = (quiz.questionStartedAt?.toMillis() ?? 0) + (quiz.leadMs ?? 0);
  const { scored, standings } = scoreRound(
    players.map((p) => ({
      ...p,
      responseMs: (p.answeredAt?.[String(index)]?.toMillis() ?? Infinity) - opensAt,
    })),
    question,
    index,
    resolveSettings(quiz.settings),
  );
  for (let i = 0; i < scored.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const { id, ...fields } of scored.slice(i, i + BATCH_LIMIT)) {
      batch.update(participantRef(quiz.id, id), fields);
    }
    await batch.commit();
  }

  await updateDoc(quizRef(quiz.id), {
    phase: 'reveal',
    reveal: {
      index,
      correctOptionIndex: question.correctOptionIndex,
      optionCounts: countOptions(players, index, question.options.length),
      ...(question.explanation ? { explanation: question.explanation } : {}),
    },
    standings: standings.slice(0, LIVE_STANDINGS),
  });
}

export function rankPlayers(players: Participant[]) {
  const rows = players
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? '',
      score: p.totalScore ?? 0,
      rank: 0,
      gained: 0,
      correct: Object.values(p.results ?? {}).filter((r) => r.correct).length,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  rows.forEach((r, i) => {
    r.rank = i > 0 && rows[i - 1].score === r.score ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

export async function endGame(quizId: string, players: Participant[]) {
  await updateDoc(quizRef(quizId), {
    status: 'completed',
    phase: deleteField(),
    live: null,
    standings: rankPlayers(players).slice(0, FINAL_STANDINGS),
  });
}

/** Back to the lobby with the same players and zeroed scores. */
export async function restartGame(quizId: string, questionCount: number) {
  const docs = (await getDocs(participantsRef(quizId))).docs;
  for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    docs.slice(i, i + BATCH_LIMIT).forEach((d) =>
      batch.update(d.ref, {
        totalScore: 0,
        currentStreak: 0,
        bestStreak: 0,
        rank: deleteField(),
        answers: {},
        answeredAt: {},
        results: {},
      }),
    );
    await batch.commit();
  }
  await openLobby(quizId, questionCount);
}
