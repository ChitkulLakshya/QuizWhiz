/** Quiz and question storage. The live game itself is in lib/game/engine.ts. */
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { db } from '@/firebase';
import type { GameSettings, NewQuestion, Participant, Question, Quiz } from '@/types/quiz';
import { ensureUser } from '@/lib/game/engine';
import { DEFAULT_SETTINGS } from '@/lib/game/scoring';

const quizzes = () => collection(db, 'quizzes');
const questionsRef = (quizId: string) => collection(db, 'quizzes', quizId, 'questions');

function toQuiz(snap: DocumentSnapshot<DocumentData>): Quiz {
  const data = snap.data({ serverTimestamps: 'estimate' }) as DocumentData;
  return {
    ...data,
    id: snap.id,
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.parse(data.createdAt) || 0,
  } as Quiz;
}

export async function getQuiz(quizId: string): Promise<Quiz | null> {
  const snap = await getDoc(doc(quizzes(), quizId));
  return snap.exists() ? toQuiz(snap) : null;
}

export async function getQuizByCode(code: string): Promise<Quiz | null> {
  const snap = await getDocs(query(quizzes(), where('code', '==', code), limit(1)));
  return snap.empty ? null : toQuiz(snap.docs[0]);
}

export async function getMyQuizzes(uid: string): Promise<Quiz[]> {
  // Sorted here rather than in the query, which would need a composite index.
  const snap = await getDocs(query(quizzes(), where('ownerId', '==', uid)));
  return snap.docs.map(toQuiz).sort((a, b) => b.createdAt - a.createdAt);
}

export function subscribeToQuiz(
  quizId: string,
  onQuiz: (quiz: Quiz | null) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(doc(quizzes(), quizId), (s) => onQuiz(s.exists() ? toQuiz(s) : null), onError);
}

/** Host only: questions include the answer key. */
export async function getQuestions(quizId: string): Promise<Question[]> {
  const snap = await getDocs(query(questionsRef(quizId), orderBy('order', 'asc')));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Question);
}

/** Host only: every player's answers and results. */
export async function getParticipants(quizId: string): Promise<Participant[]> {
  const snap = await getDocs(collection(db, 'quizzes', quizId, 'participants'));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Participant);
}

/** A 6-digit code no other quiz is using. */
async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    if (!(await getQuizByCode(code))) return code;
  }
  throw new Error('Could not reserve a game code. Please try again.');
}

export interface QuizDraft {
  title: string;
  description: string;
  settings: GameSettings;
  questions: NewQuestion[];
  source?: Quiz['source'];
}

export async function createQuiz(draft: QuizDraft): Promise<string> {
  const user = await ensureUser();
  const ref = doc(quizzes());
  // The quiz must exist first: question rules check who owns it.
  await setDoc(ref, {
    title: draft.title,
    description: draft.description,
    createdBy: user.displayName || 'Host',
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    status: 'draft',
    source: draft.source ?? 'manual',
    settings: draft.settings ?? DEFAULT_SETTINGS,
    currentQuestionIndex: -1,
    questionCount: draft.questions.length,
    participantCount: 0,
    code: await uniqueCode(),
  });
  await replaceQuestions(ref.id, draft.questions);
  return ref.id;
}

export async function updateQuiz(quizId: string, draft: QuizDraft): Promise<void> {
  await replaceQuestions(quizId, draft.questions);
  await updateDoc(doc(quizzes(), quizId), {
    title: draft.title,
    description: draft.description,
    settings: draft.settings,
    questionCount: draft.questions.length,
  });
}

async function replaceQuestions(quizId: string, questions: NewQuestion[]) {
  const existing = await getDocs(questionsRef(quizId));
  const batch = writeBatch(db);
  existing.docs.forEach((d) => batch.delete(d.ref));
  questions.forEach((q, order) => batch.set(doc(questionsRef(quizId)), { ...q, quizId, order }));
  await batch.commit();
}

export async function deleteQuiz(quizId: string): Promise<void> {
  const children = await Promise.all([
    getDocs(questionsRef(quizId)),
    getDocs(collection(db, 'quizzes', quizId, 'participants')),
  ]);
  const refs = children.flatMap((s) => s.docs.map((d) => d.ref));
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
  await writeBatch(db).delete(doc(quizzes(), quizId)).commit();
}
