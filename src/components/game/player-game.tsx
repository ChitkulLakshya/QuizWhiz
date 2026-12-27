'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Flame, Volume2, VolumeX } from 'lucide-react';
import { participantRef, submitAnswer, subscribeToMe } from '@/lib/game/engine';
import { syncClock, useQuestionClock } from '@/lib/game/clock';
import { useGameSounds } from '@/hooks/use-game-sounds';
import { useAnswerKeys } from '@/hooks/use-answer-keys';
import { useToast } from '@/hooks/use-toast';
import { buzz } from '@/lib/preferences';
import { cn } from '@/lib/utils';
import type { Participant, Quiz } from '@/types/quiz';
import { JoinForm } from './join-form';
import { AnswerTile, Avatar, FullScreenMessage, GameLink, GetReady, Loading, Podium, StandingsList, TimerBar } from './parts';

const ordinal = (n: number) => {
  const suffix = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffix[(v - 20) % 10] ?? suffix[v] ?? suffix[0]);
};

export function PlayerGame({ quiz, uid }: { quiz: Quiz; uid: string | null }) {
  const [playerId, setPlayerId] = useState(uid);
  const [me, setMe] = useState<Participant | null | undefined>(undefined);
  const wasIn = useRef(false);

  useEffect(() => {
    if (!playerId) {
      setMe(null);
      return;
    }
    return subscribeToMe(quiz.id, playerId, (p) => {
      if (p) wasIn.current = true;
      setMe(p);
    });
  }, [quiz.id, playerId]);

  const joined = !!me;
  useEffect(() => {
    if (joined && playerId) syncClock(participantRef(quiz.id, playerId));
  }, [joined, playerId, quiz.id]);

  if (me === undefined) return <Loading label="Finding your seat" />;
  if (!me) {
    if (wasIn.current) {
      return (
        <FullScreenMessage title="The host removed you from this game">
          <Link href="/" className="font-bold text-primary underline underline-offset-4">Back to home</Link>
        </FullScreenMessage>
      );
    }
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center gap-8 px-6 py-10 text-white">
        <h1 className="font-archivo text-3xl leading-tight">{quiz.title}</h1>
        <JoinForm quiz={quiz} onJoined={setPlayerId} />
      </main>
    );
  }
  return <Playing quiz={quiz} me={me} />;
}

function Playing({ quiz, me }: { quiz: Quiz; me: Participant }) {
  const { toast } = useToast();
  const { playCorrect, playWrong, playTick, playResults, isMuted, toggleMute } = useGameSounds();
  const live = quiz.live;
  const index = quiz.currentQuestionIndex;
  const [pending, setPending] = useState<{ index: number; option: number } | null>(null);

  // A restarted game reuses question numbers.
  useEffect(() => {
    if (quiz.status === 'lobby') setPending(null);
  }, [quiz.status]);

  const asking = quiz.status === 'active' && quiz.phase === 'question' && !!live;
  const clock = useQuestionClock(
    quiz.questionStartedAt?.toMillis() ?? null,
    quiz.leadMs ?? 0,
    live?.timeLimit ?? 20,
    asking,
  );
  const saved = me.answers?.[String(index)];
  const choice = saved ?? (pending?.index === index ? pending.option : undefined);
  const open = asking && clock.leadLeft === 0 && clock.timeLeft > 0;
  const result = me.results?.[String(index)];
  const revealed = quiz.status === 'active' && quiz.phase === 'reveal' && quiz.reveal?.index === index;

  const answer = async (option: number) => {
    if (!open || choice !== undefined) return;
    setPending({ index, option });
    buzz(30);
    try {
      await submitAnswer(quiz.id, me.id, index, option);
    } catch (error) {
      console.error('Answer rejected', error);
      setPending(null);
      toast({ variant: 'destructive', title: "Your answer didn't go through", description: 'Try again if there is still time.' });
    }
  };
  useAnswerKeys(open && choice === undefined ? (live?.options.length ?? 0) : 0, answer);

  const secondsLeft = Math.ceil(clock.timeLeft / 1000);
  useEffect(() => {
    if (open && choice === undefined && secondsLeft <= 5) playTick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, open]);
  useEffect(() => {
    if (!revealed || !result) return;
    if (result.correct) playCorrect();
    else playWrong();
    buzz(result.correct ? [40, 40, 40] : 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, !!result]);
  useEffect(() => {
    if (quiz.status === 'completed') playResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz.status]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-white">
      <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <Avatar name={me.name} avatar={me.avatar} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold leading-tight">{me.name}</p>
          <p className="text-sm text-white/60">
            {quiz.status === 'active' ? `Question ${index + 1} of ${quiz.questionCount ?? '?'}` : quiz.title}
          </p>
        </div>
        {me.currentStreak > 1 && quiz.status === 'active' && (
          <span className="flex items-center gap-1 rounded-xl bg-magenta px-3 py-1.5 font-bold" title="Correct answers in a row">
            <Flame aria-hidden className="h-4 w-4" /> {me.currentStreak}
            <span className="sr-only">correct in a row</span>
          </span>
        )}
        <span className="font-mono text-lg font-bold tabular-nums">{me.totalScore.toLocaleString()}</span>
        <button onClick={toggleMute} aria-label={isMuted ? 'Turn sound on' : 'Turn sound off'} className="flex h-11 w-11 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white">
          {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 md:px-8">
        {(quiz.status === 'lobby' || quiz.status === 'draft') && (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Avatar name={me.name} avatar={me.avatar} className="h-32 w-32 rounded-3xl bg-primary text-7xl motion-safe:animate-in motion-safe:zoom-in-50" />
            <h1 className="font-archivo text-4xl md:text-5xl">You're in, {me.name}</h1>
            <p className="text-lg text-white/60">
              {(quiz.participantCount ?? 0) > 1 ? `${quiz.participantCount} players are waiting for the host to start.` : 'Waiting for the host to start.'}
            </p>
          </div>
        )}

        {quiz.status === 'active' && live && !revealed && (
          <div className="flex flex-1 flex-col gap-6">
            {live.doublePoints && <DoublePoints />}
            <h1 className="text-balance text-2xl font-bold leading-snug md:text-4xl">{live.questionText}</h1>
            {asking && clock.leadLeft > 0 ? (
              <GetReady leadLeft={clock.leadLeft} />
            ) : (
              <>
                <TimerBar timeLeft={asking ? clock.timeLeft : 0} limitSec={live.timeLimit} />
                <div className="grid flex-1 content-end gap-4 pb-3 md:grid-cols-2 md:content-center">
                  {live.options.map((option, i) => (
                    <AnswerTile
                      key={i}
                      index={i}
                      text={option}
                      onSelect={() => answer(i)}
                      disabled={!open || choice !== undefined}
                      state={choice === undefined ? (open ? 'idle' : 'dimmed') : choice === i ? 'chosen' : 'dimmed'}
                    />
                  ))}
                </div>
                <p aria-live="polite" className="min-h-7 text-center text-lg font-bold text-white/70">
                  {choice !== undefined ? 'Answer locked in' : open ? '' : "Time's up"}
                </p>
              </>
            )}
          </div>
        )}

        {revealed && live && (
          <div className="flex flex-1 flex-col gap-6">
            <div
              role="status"
              className={cn(
                'rounded-3xl px-6 py-8 text-center motion-safe:animate-in motion-safe:zoom-in-95',
                result?.correct ? 'bg-primary text-black' : 'bg-magenta text-white',
              )}
            >
              <h1 className="font-archivo text-4xl md:text-6xl">
                {!result ? 'Scoring...' : result.correct ? 'Correct' : choice === undefined ? 'No answer' : 'Not this time'}
              </h1>
              {result?.correct && (
                <p className="mt-3 text-xl font-bold">
                  +{result.points.toLocaleString()} points
                  {result.streakBonus > 0 && ` (${result.streakBonus.toLocaleString()} for your streak)`}
                </p>
              )}
              {result && me.rank && <p className="mt-1 text-lg">You're in {ordinal(me.rank)} place</p>}
            </div>
            <div>
              <h2 className="mb-1 text-white/60">{live.questionText}</h2>
              <p className="text-2xl font-bold text-primary">{live.options[quiz.reveal!.correctOptionIndex]}</p>
              {quiz.reveal!.explanation && <p className="mt-2 max-w-prose text-white/80">{quiz.reveal!.explanation}</p>}
            </div>
            <StandingsList rows={quiz.standings ?? []} highlight={me.id} showGain />
          </div>
        )}

        {quiz.status === 'completed' && (
          <div className="flex flex-1 flex-col items-center gap-8 pt-6">
            <div className="text-center">
              <h1 className="font-archivo text-4xl md:text-6xl">
                {me.rank === 1 ? 'You won!' : me.rank ? `You finished ${ordinal(me.rank)}` : 'Game over'}
              </h1>
              <p className="mt-3 text-lg text-white/70">
                {Object.values(me.results ?? {}).filter((r) => r.correct).length} of {quiz.questionCount ?? 0} correct
                {(me.bestStreak ?? 0) > 1 && `, best streak ${me.bestStreak}`}
              </p>
            </div>
            <Podium standings={quiz.standings ?? []} />
            {quiz.standings && quiz.standings.length > 3 && (
              <div className="w-full max-w-2xl"><StandingsList rows={quiz.standings.slice(3)} highlight={me.id} /></div>
            )}
            <GameLink href="/play" size="lg" className="mb-8">Play another quiz</GameLink>
          </div>
        )}
      </main>
    </div>
  );
}

export function DoublePoints() {
  return (
    <span className="inline-flex w-fit items-center rounded-xl bg-magenta px-4 py-1.5 font-bold text-white motion-safe:animate-in motion-safe:slide-in-from-left-4">
      Double points
    </span>
  );
}
