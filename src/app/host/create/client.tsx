'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getQuestions, getQuiz } from '@/lib/firebase-service';
import { FullScreenMessage, Loading } from '@/components/game/parts';
import { RequireHost } from '@/components/require-host';
import { QuizEditor, type EditorStart } from '@/components/editor/quiz-editor';

export default function EditorClient() {
  const quizId = useSearchParams().get('quizId');
  return <RequireHost>{(user) => (quizId ? <Existing key={quizId} quizId={quizId} uid={user.uid} /> : <QuizEditor key="new" />)}</RequireHost>;
}

function Existing({ quizId, uid }: { quizId: string; uid: string }) {
  const [start, setStart] = useState<EditorStart | null | undefined>(undefined);
  useEffect(() => {
    (async () => {
      const quiz = await getQuiz(quizId);
      if (!quiz || quiz.ownerId !== uid) return setStart(null);
      setStart({ quiz, questions: await getQuestions(quizId) });
    })().catch((error) => {
      console.error('Could not open quiz', error);
      setStart(null);
    });
  }, [quizId, uid]);

  if (start === undefined) return <Loading label="Opening quiz" />;
  if (start === null) {
    return (
      <FullScreenMessage title="This quiz couldn't be opened">
        <Link href="/admin" className="font-medium text-primary underline underline-offset-4">Back to your quizzes</Link>
      </FullScreenMessage>
    );
  }
  return <QuizEditor start={start} />;
}
