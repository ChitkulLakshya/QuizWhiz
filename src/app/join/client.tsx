'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getQuizByCode } from '@/lib/firebase-service';
import { useUser } from '@/hooks/use-user';
import { JoinForm } from '@/components/game/join-form';
import { CodeInput, ErrorNote, GameButton, Loading, PAGE_TITLE } from '@/components/game/parts';
import type { Quiz } from '@/types/quiz';

export default function JoinClient() {
  const router = useRouter();
  const user = useUser();
  const linkCode = (useSearchParams().get('code') ?? '').replace(/\D/g, '').slice(0, 6);
  const [code, setCode] = useState(linkCode);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [busy, setBusy] = useState(linkCode.length === 6);
  const [error, setError] = useState('');

  const find = useCallback(async (value: string) => {
    setBusy(true);
    setError('');
    try {
      const found = await getQuizByCode(value);
      if (found) setQuiz(found);
      else setError(`No game uses the code ${value}. Check the host's screen.`);
    } catch (err) {
      console.error('Code lookup failed', err);
      setError("Couldn't look up that code. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (linkCode.length === 6) find(linkCode);
  }, [linkCode, find]);

  // Hosts opening their own link go straight to the host screen.
  const isOwner = !!quiz && !!user && quiz.ownerId === user.uid;
  const goToGame = () => router.push(`/play/game?quizId=${quiz!.id}`);
  useEffect(() => {
    if (isOwner) router.replace(`/play/game?quizId=${quiz!.id}`);
  }, [isOwner, quiz, router]);

  if (isOwner || (busy && linkCode.length === 6 && !quiz && code === linkCode)) return <Loading label="Finding your game" />;

  // On phones everything stays at the top, clear of the keyboard.
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 pb-6 pt-4 text-white md:min-h-[calc(100dvh-10rem)] md:max-w-2xl md:justify-center">
      {quiz ? (
        <>
          <div>
            <h1 className={PAGE_TITLE}>{quiz.title}</h1>
            <button onClick={() => { setQuiz(null); setCode(''); }} className="mt-3 min-h-11 text-left text-white/60 underline underline-offset-4 hover:text-white">
              Not your game? Enter another code
            </button>
          </div>
          <JoinForm quiz={quiz} onJoined={goToGame} />
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) find(code);
          }}
          className="flex flex-col gap-8 md:gap-12 md:text-center"
        >
          <div>
            <h1 className={PAGE_TITLE}>Join a game</h1>
            <label htmlFor="code" className="mt-2 block text-lg text-white/60">6-digit game code</label>
          </div>
          <CodeInput
            id="code"
            autoFocus
            value={code}
            onChange={(value) => { setCode(value); setError(''); }}
            aria-describedby={error ? 'code-error' : undefined}
            className="text-4xl md:text-6xl"
          />
          <div className="space-y-4">
            {error && <ErrorNote id="code-error">{error}</ErrorNote>}
            <GameButton type="submit" size="lg" arrow className="w-full md:w-auto md:min-w-56" disabled={busy || code.length !== 6}>
              {busy ? 'Looking...' : 'Continue'}
            </GameButton>
          </div>
        </form>
      )}
    </main>
  );
}
