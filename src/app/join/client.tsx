'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getQuizByCode } from '@/lib/firebase-service';
import { useUser } from '@/hooks/use-user';
import { JoinForm } from '@/components/game/join-form';
import { GameButton, Loading } from '@/components/game/parts';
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

  return (
    <main className="mx-auto flex min-h-[75dvh] w-full max-w-md flex-col justify-center gap-8 px-6 py-8 text-white">
      {quiz ? (
        <>
          <div>
            <h1 className="font-archivo text-3xl leading-tight">{quiz.title}</h1>
            <button onClick={() => { setQuiz(null); setCode(''); }} className="mt-3 text-sm font-bold text-white/60 underline underline-offset-4 hover:text-white">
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
          className="space-y-5"
        >
          <h1 className="font-archivo text-4xl leading-tight md:text-5xl">Join a game</h1>
          <div>
            <label htmlFor="code" className="mb-2 block font-bold">6-digit game code</label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              aria-describedby={error ? 'code-error' : undefined}
              className="h-20 w-full rounded-2xl bg-white text-center font-archivo text-4xl tracking-[0.2em] text-black outline-none focus-visible:ring-4 focus-visible:ring-primary"
            />
          </div>
          {error && <p id="code-error" role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">{error}</p>}
          <GameButton type="submit" size="lg" className="w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Looking...' : 'Continue'}
          </GameButton>
        </form>
      )}
    </main>
  );
}
