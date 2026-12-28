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
import { AnswerTile, Avatar, FullScreenMessage, GameLink, GetReady, Loading, PAGE_TITLE, Podium, QuestionStage, RESULT_TITLE, ResultStage, StandingsList, TimerBar } from './parts';
import { Inline, QuestionHeading } from './question-text';
import { splitQuestion } from '@/lib/game/text';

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
          <Link href="/" className="font-medium text-primary underline underline-offset-4">Back to home</Link>
        </FullScreenMessage>
      );
    }
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col gap-8 px-5 py-8 text-white lg:justify-center">
        <h1 className="text-balance text-4xl font-medium tracking-tight">{quiz.title}</h1>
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
      <header className="flex shrink-0 items-center gap-3 px-5 py-3 lg:px-16 lg:py-6">
        <Avatar name={me.name} avatar={me.avatar} />
        <p className="min-w-0 flex-1 truncate font-medium">{me.name}</p>
        {quiz.status === 'active' && <span className="whitespace-nowrap text-white/60">{index + 1} of {quiz.questionCount ?? '?'}</span>}
        {me.currentStreak > 1 && quiz.status === 'active' && (
          <span className="flex items-center gap-1 font-medium" title="Correct answers in a row">
            <Flame aria-hidden className="h-4 w-4 text-[#ff4da6]" /> {me.currentStreak}
            <span className="sr-only">correct in a row</span>
          </span>
        )}
        <span className="text-lg font-medium tabular-nums">{me.totalScore.toLocaleString()}</span>
        <button onClick={toggleMute} aria-label={isMuted ? 'Turn sound on' : 'Turn sound off'} className="-mr-3 flex h-11 w-11 items-center justify-center text-white/60 transition-colors hover:text-white">
          {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </header>

      <main className={cn('flex w-full flex-1 flex-col', !revealed && 'px-5 pb-6 lg:px-16 lg:pb-16')}>
        {(quiz.status === 'lobby' || quiz.status === 'draft') && (
          <div className="flex flex-1 flex-col justify-end gap-4 pb-8 lg:items-center lg:justify-center lg:text-center">
            <Avatar name={me.name} avatar={me.avatar} className="h-24 w-24 text-8xl motion-safe:animate-in motion-safe:zoom-in-75 lg:h-36 lg:w-36 lg:text-9xl" />
            <h1 className={PAGE_TITLE}>You're in, {me.name}</h1>
            <p className="text-lg text-white/60">
              {(quiz.participantCount ?? 0) > 1 ? `${quiz.participantCount} players are waiting for the host to start.` : 'Waiting for the host to start.'}
            </p>
          </div>
        )}

        {quiz.status === 'active' && live && !revealed && (
          <QuestionStage question={<>
            {live.doublePoints && <DoublePoints />}
            {!(asking && clock.leadLeft > 0) && <TimerBar timeLeft={asking ? clock.timeLeft : 0} limitSec={live.timeLimit} />}
            <QuestionHeading text={live.questionText} />
          </>}>
            {asking && clock.leadLeft > 0 ? (
              <GetReady leadLeft={clock.leadLeft} />
            ) : (
              <>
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
                <p aria-live="polite" className="min-h-7 pt-1 text-white/60">
                  {choice !== undefined ? 'Answer locked in' : open ? '' : "Time's up"}
                </p>
              </>
            )}
          </QuestionStage>
        )}

        {revealed && live && (
          <ResultStage good={!!result?.correct} headline={<>
            <h1 className={RESULT_TITLE}>
              {!result ? 'Scoring...' : result.correct ? 'Correct' : choice === undefined ? 'No answer' : 'Not this time'}
            </h1>
            {result?.correct && (
              <p>
                +{result.points.toLocaleString()} points
                {result.streakBonus > 0 && ` (${result.streakBonus.toLocaleString()} for your streak)`}
              </p>
            )}
            {result && me.rank && <p>You're in {ordinal(me.rank)} place</p>}
          </>}>
            <div>
              <h2 className="text-white/60"><Inline>{splitQuestion(live.questionText).prose}</Inline></h2>
              <p className="mt-1 text-2xl font-medium tracking-tight lg:text-4xl"><Inline>{live.options[quiz.reveal!.correctOptionIndex]}</Inline></p>
              {quiz.reveal!.explanation && <p className="mt-2 max-w-prose text-white/60"><Inline>{quiz.reveal!.explanation}</Inline></p>}
            </div>
            <StandingsList rows={quiz.standings ?? []} highlight={me.id} showGain />
          </ResultStage>
        )}

        {quiz.status === 'completed' && (
          <div className="grid flex-1 content-start gap-10 pt-6 lg:grid-cols-2 lg:content-center lg:items-end lg:gap-16">
            <div className="space-y-4 lg:self-center">
              <h1 className={RESULT_TITLE}>
                {me.rank === 1 ? 'You won!' : me.rank ? `You finished ${ordinal(me.rank)}` : 'Game over'}
              </h1>
              <p className="text-lg text-white/60">
                {Object.values(me.results ?? {}).filter((r) => r.correct).length} of {quiz.questionCount ?? 0} correct
                {(me.bestStreak ?? 0) > 1 && `, best streak ${me.bestStreak}`}
              </p>
              <GameLink href="/play" size="lg" arrow className="hidden lg:inline-flex">Play another quiz</GameLink>
            </div>
            <div className="space-y-8">
              <Podium standings={quiz.standings ?? []} />
              {quiz.standings && quiz.standings.length > 3 && <StandingsList rows={quiz.standings.slice(3)} highlight={me.id} />}
            </div>
            <GameLink href="/play" size="lg" arrow className="lg:hidden">Play another quiz</GameLink>
          </div>
        )}
      </main>
    </div>
  );
}

export function DoublePoints() {
  return <span className="w-fit rounded-full bg-magenta px-4 py-1.5 font-medium text-white">Double points</span>;
}
