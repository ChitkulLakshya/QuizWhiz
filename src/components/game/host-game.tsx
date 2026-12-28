'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import QRCode from 'react-qr-code';
import { ChevronDown, Copy, Maximize, Volume2, VolumeX, X } from 'lucide-react';
import {
  endGame,
  openLobby,
  publishPlayerCount,
  quizRef,
  removePlayer,
  restartGame,
  revealQuestion,
  startQuestion,
  submitAnswer,
  subscribeToParticipants,
  updateSettings,
} from '@/lib/game/engine';
import { syncClock, useQuestionClock } from '@/lib/game/clock';
import { GRACE_MS, resolveSettings } from '@/lib/game/scoring';
import { splitQuestion } from '@/lib/game/text';
import { getQuestions } from '@/lib/firebase-service';
import { joinUrl } from '@/lib/ai-client';
import { useGameSounds } from '@/hooks/use-game-sounds';
import { useAnswerKeys } from '@/hooks/use-answer-keys';
import { useToast } from '@/hooks/use-toast';
import type { GameSettings, Participant, Question, Quiz } from '@/types/quiz';
import { JoinForm } from './join-form';
import { cn } from '@/lib/utils';
import { DoublePoints } from './player-game';
import { SettingsToggles } from './settings-toggles';
import {
  AnswerTile,
  Avatar,
  FullScreenMessage,
  GameButton,
  GameLink,
  GetReady,
  Loading,
  Podium,
  RESULT_TITLE,
  ResultBars,
  StandingsList,
  TimerBar,
} from './parts';
import { Inline, QuestionHeading } from './question-text';

const Confetti = dynamic(() => import('react-confetti'), { ssr: false });
const AUTO_ADVANCE_SEC = 8;

/** The big-screen view. This browser also referees: see lib/game/engine.ts. */
export function HostGame({ quiz, uid }: { quiz: Quiz; uid: string }) {
  const { toast } = useToast();
  const sounds = useGameSounds();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [players, setPlayers] = useState<Participant[]>([]);
  const [busy, setBusy] = useState(false);
  const [revealFailed, setRevealFailed] = useState(false);
  const revealing = useRef(false);

  useEffect(() => {
    getQuestions(quiz.id).then(setQuestions, (error) => {
      console.error('Could not load questions', error);
      setLoadFailed(true);
    });
    syncClock(quizRef(quiz.id));
    return subscribeToParticipants(quiz.id, setPlayers);
  }, [quiz.id]);

  /** Runs one host action at a time and reports failures. */
  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      if (busy) return;
      setBusy(true);
      try {
        await action();
      } catch (error) {
        console.error('Host action failed', error);
        toast({ variant: 'destructive', title: "That didn't work", description: 'Check your connection and try again.' });
      } finally {
        setBusy(false);
      }
    },
    [busy, toast],
  );

  useEffect(() => {
    if (quiz.status === 'draft' && questions?.length) run(() => openLobby(quiz.id, questions.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz.status, questions]);

  // Players can't list each other, so the host tells them how many have joined.
  useEffect(() => {
    if (quiz.status !== 'lobby' || quiz.participantCount === players.length) return;
    const id = setTimeout(() => publishPlayerCount(quiz.id, players.length).catch(() => {}), 400);
    return () => clearTimeout(id);
  }, [quiz.id, quiz.status, quiz.participantCount, players.length]);

  const index = quiz.currentQuestionIndex;
  const question = questions?.[index];
  const asking = quiz.status === 'active' && quiz.phase === 'question';
  const clock = useQuestionClock(
    quiz.questionStartedAt?.toMillis() ?? null,
    quiz.leadMs ?? 0,
    quiz.live?.timeLimit ?? 20,
    asking,
  );
  const answered = players.filter((p) => p.answers?.[String(index)] !== undefined).length;

  const reveal = useCallback(async () => {
    if (revealing.current || !question) return;
    revealing.current = true;
    setRevealFailed(false);
    try {
      await revealQuestion(quiz, question);
    } catch (error) {
      console.error('Scoring failed', error);
      setRevealFailed(true);
    } finally {
      revealing.current = false;
    }
  }, [quiz, question]);
  const latestReveal = useRef(reveal);
  latestReveal.current = reveal;

  // Close the question when time is up or everyone has answered. `closing` at
  // load means this page was refreshed while scoring, so finish the job.
  const everyoneAnswered = asking && players.length > 0 && answered === players.length;
  const timeUp = asking && !!quiz.questionStartedAt && clock.timeLeft === 0;
  const interrupted = quiz.status === 'active' && quiz.phase === 'closing';
  const ready = !!question;
  useEffect(() => {
    if (!ready || !(everyoneAnswered || timeUp || interrupted)) return;
    const id = setTimeout(() => latestReveal.current(), everyoneAnswered ? 700 : timeUp ? GRACE_MS : 0);
    return () => clearTimeout(id);
  }, [ready, everyoneAnswered, timeUp, interrupted, index]);

  const total = questions?.length ?? 0;
  const isLast = index >= total - 1;
  const revealed = quiz.status === 'active' && quiz.phase === 'reveal';
  const settings = resolveSettings(quiz.settings);

  const next = useCallback(() => {
    if (!questions) return;
    if (quiz.status === 'lobby') {
      if (players.length) run(() => startQuestion(quiz.id, questions, 0));
    } else if (revealed) {
      run(() => (isLast ? endGame(quiz.id, players) : startQuestion(quiz.id, questions, index + 1)));
    }
  }, [questions, quiz.id, quiz.status, players, revealed, isLast, index, run]);
  const latestNext = useRef(next);
  latestNext.current = next;

  // Space, Enter or the right arrow (what presentation clickers send) moves on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !['Enter', ' ', 'ArrowRight', 'PageDown'].includes(e.key)) return;
      if ((e.target as HTMLElement).closest('input, textarea, button, a, [role="switch"]')) return;
      e.preventDefault();
      latestNext.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [advanceIn, setAdvanceIn] = useState<number | null>(null);
  useEffect(() => {
    if (!revealed || !settings.autoAdvance) {
      setAdvanceIn(null);
      return;
    }
    let left = AUTO_ADVANCE_SEC;
    setAdvanceIn(left);
    const id = setInterval(() => {
      left -= 1;
      setAdvanceIn(left);
      if (left === 0) {
        clearInterval(id);
        latestNext.current();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [revealed, settings.autoAdvance, index]);

  useEffect(() => {
    if (revealed || quiz.status === 'completed') sounds.playResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed, quiz.status]);

  if (loadFailed) {
    return (
      <FullScreenMessage title="Your questions didn't load">
        <GameButton size="lg" onClick={() => window.location.reload()}>Try again</GameButton>
      </FullScreenMessage>
    );
  }
  if (!questions) return <Loading label="Setting up your game" />;
  if (questions.length === 0) {
    return (
      <FullScreenMessage title="This quiz has no questions yet">
        <Link href={`/host/create?quizId=${quiz.id}`} className="font-medium text-primary underline underline-offset-4">Add questions</Link>
      </FullScreenMessage>
    );
  }

  const me = players.find((p) => p.id === uid);
  const myChoice = me?.answers?.[String(index)];
  const hasCode = !!quiz.live && !!splitQuestion(quiz.live.questionText).code;
  const answersOpen = asking && clock.leadLeft === 0 && clock.timeLeft > 0;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-white">
      <header className="flex shrink-0 items-center gap-2 px-5 py-3 lg:gap-4 lg:px-16 lg:py-6">
        <p className="min-w-0 flex-1 truncate font-medium">{quiz.title}</p>
        {quiz.status === 'active' && (
          <>
            <span className="whitespace-nowrap text-white/60">{index + 1} of {total}</span>
            <span className="hidden whitespace-nowrap font-medium tabular-nums sm:block" title="Game code">{quiz.code.slice(0, 3)} {quiz.code.slice(3)}</span>
          </>
        )}
        <IconButton label={sounds.isMuted ? 'Turn sound on' : 'Turn sound off'} onClick={sounds.toggleMute}>
          {sounds.isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </IconButton>
        <IconButton label="Full screen" className="hidden lg:flex" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
          <Maximize className="h-5 w-5" />
        </IconButton>
        {quiz.status === 'active' ? (
          <button disabled={busy || !revealed} title={revealed ? undefined : 'Available after this question'} onClick={() => window.confirm('End the game now and show the final results?') && run(() => endGame(quiz.id, players))} className="min-h-11 whitespace-nowrap text-white/60 transition-colors hover:text-white disabled:opacity-40">
            End game
          </button>
        ) : (
          <Link href="/admin" className="py-2.5 text-white/60 transition-colors hover:text-white">Exit</Link>
        )}
      </header>

      <main className="flex w-full flex-1 flex-col px-5 pb-6 lg:px-16 lg:pb-12">
        {(quiz.status === 'lobby' || quiz.status === 'draft') && (
          <Lobby quiz={quiz} players={players} me={me} settings={settings} total={total} busy={busy} onStart={next} />
        )}

        {quiz.status === 'active' && quiz.live && !revealed && (
          <div className="flex flex-1 flex-col gap-6 lg:gap-10">
            {/* Code needs height, so its answers move beside it. */}
            <div className={cn('flex flex-1 flex-col gap-6 lg:gap-10', hasCode && 'lg:grid lg:grid-cols-[3fr_2fr] lg:items-center lg:gap-16')}>
              <div className="flex flex-1 flex-col items-start justify-center gap-4 lg:justify-start lg:pt-6">
                {quiz.live.doublePoints && <DoublePoints />}
                {!(asking && clock.leadLeft > 0) && <TimerBar timeLeft={asking ? clock.timeLeft : 0} limitSec={quiz.live.timeLimit} />}
                <QuestionHeading text={quiz.live.questionText} onBigScreen />
              </div>
              {asking && clock.leadLeft > 0 ? (
                <GetReady leadLeft={clock.leadLeft} />
              ) : (
                <>
                  <div className={cn('grid grid-cols-1 gap-2 lg:gap-4', !hasCode && 'lg:grid-cols-2')}>
                    {quiz.live.options.map((option, i) => (
                      <AnswerTile
                        key={i}
                        index={i}
                        text={option}
                        className={hasCode ? 'lg:min-h-20 lg:px-8 lg:[&>span]:text-2xl' : 'lg:min-h-24 lg:px-8 xl:min-h-28 lg:[&>span]:text-3xl'}
                        onSelect={me ? () => submitAnswer(quiz.id, uid, index, i).catch(() => toast({ variant: 'destructive', title: "Your answer didn't go through" })) : undefined}
                        disabled={!answersOpen || myChoice !== undefined}
                        state={myChoice === undefined ? 'idle' : myChoice === i ? 'chosen' : 'dimmed'}
                      />
                    ))}
                  </div>
                  {me && <HostKeys active={answersOpen && myChoice === undefined} count={quiz.live.options.length} onAnswer={(i) => submitAnswer(quiz.id, uid, index, i).catch(() => {})} />}
                </>
              )}
            </div>
            <div className="flex min-h-14 flex-wrap items-center justify-between gap-4">
              <p className="text-lg lg:text-2xl" aria-live="polite">
                <span className="font-medium tabular-nums">{answered}</span>
                <span className="text-white/60"> of {players.length} answered</span>
              </p>
              {revealFailed ? (
                <div className="flex items-center gap-4">
                  <p role="alert" className="font-medium">Scoring didn't finish.</p>
                  <GameButton onClick={reveal}>Try again</GameButton>
                </div>
              ) : (
                <GameButton variant="secondary" disabled={!asking || clock.leadLeft > 0} onClick={reveal}>
                  {asking ? 'Show answer now' : 'Scoring...'}
                </GameButton>
              )}
            </div>
          </div>
        )}

        {revealed && quiz.live && quiz.reveal && (
          <div className="flex flex-1 flex-col gap-8">
            <div className="grid flex-1 content-start gap-10 lg:grid-cols-2 lg:content-center lg:gap-24">
              <div>
                <div className="space-y-4"><QuestionHeading text={quiz.live.questionText} /></div>
                <div className="mt-8 lg:mt-12"><ResultBars options={quiz.live.options} counts={quiz.reveal.optionCounts} correct={quiz.reveal.correctOptionIndex} /></div>
                {quiz.reveal.explanation && <p className="mt-6 max-w-prose text-lg text-white/60"><Inline>{quiz.reveal.explanation}</Inline></p>}
              </div>
              <section aria-label="Leaderboard" className="lg:self-center lg:[&_li]:py-4 lg:[&_li]:text-2xl"><StandingsList rows={quiz.standings ?? []} highlight={me?.id} showGain /></section>
            </div>
            <div className="sticky bottom-0 -mx-5 flex justify-end bg-background px-5 py-4 lg:-mx-16 lg:px-16">
              <GameButton size="lg" arrow className="w-full lg:w-auto" disabled={busy} onClick={next}>
                {isLast ? 'Show final results' : 'Next question'}
                {advanceIn !== null && ` (${advanceIn})`}
              </GameButton>
            </div>
          </div>
        )}

        {quiz.status === 'completed' && (
          <div className="grid flex-1 content-between gap-10 pt-6 lg:grid-cols-2 lg:content-center lg:gap-16">
            <div className="pointer-events-none fixed inset-0 motion-reduce:hidden" aria-hidden>
              <Confetti recycle={false} numberOfPieces={350} colors={['#ccff00', '#b00b69', '#ffffff']} />
            </div>
            <div className="flex flex-col justify-center gap-8">
              <h1 className={cn(RESULT_TITLE, 'break-words')}>
                {quiz.standings?.length ? `${quiz.standings[0].name} wins` : 'Game over'}
              </h1>
              <div className="hidden gap-3 lg:flex"><EndActions quiz={quiz} busy={busy} onAgain={() => run(() => restartGame(quiz.id, total))} /></div>
            </div>
            <div className="space-y-8">
              <Podium standings={quiz.standings ?? []} />
              {quiz.standings && quiz.standings.length > 3 && <StandingsList rows={quiz.standings.slice(3)} highlight={me?.id} />}
            </div>
            <div className="grid gap-3 lg:hidden"><EndActions quiz={quiz} busy={busy} onAgain={() => run(() => restartGame(quiz.id, total))} /></div>
          </div>
        )}
      </main>
    </div>
  );
}

function EndActions({ quiz, busy, onAgain }: { quiz: Quiz; busy: boolean; onAgain: () => void }) {
  return (
    <>
      <GameButton size="lg" disabled={busy} onClick={onAgain}>Play again</GameButton>
      <GameLink href={`/host/report?quizId=${quiz.id}`} size="lg" variant="secondary">See the report</GameLink>
    </>
  );
}

function HostKeys({ active, count, onAnswer }: { active: boolean; count: number; onAnswer: (i: number) => void }) {
  useAnswerKeys(active ? count : 0, onAnswer);
  return null;
}

function IconButton({ label, onClick, className = 'flex', children }: { label: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`${className} h-11 w-11 shrink-0 items-center justify-center text-white/60 transition-colors hover:text-white`}>
      {children}
    </button>
  );
}

interface LobbyProps {
  quiz: Quiz;
  players: Participant[];
  me?: Participant;
  settings: GameSettings;
  total: number;
  busy: boolean;
  onStart: () => void;
}

function Lobby({ quiz, players, me, settings, total, busy, onStart }: LobbyProps) {
  const { toast } = useToast();
  const [joining, setJoining] = useState(false);
  const url = joinUrl(quiz.code);
  const failed = () => toast({ variant: 'destructive', title: "That didn't save. Try again." });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Join link copied' });
    } catch {
      toast({ variant: 'destructive', title: "Couldn't copy the link", description: url });
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-24">
      <section>
        <p className="break-words text-lg text-white/60 lg:text-2xl">Join at <span className="text-white">{new URL(url).host}/join</span></p>
        <p className="whitespace-nowrap text-[clamp(4rem,21vw,6rem)] font-medium leading-none tracking-tighter text-primary tabular-nums lg:text-[clamp(6rem,10.5vw,12rem)]" aria-label={`Game code ${quiz.code}`}>
          {quiz.code.slice(0, 3)} {quiz.code.slice(3)}
        </p>
        <div className="mt-6 flex items-end gap-6 lg:mt-12">
          <div className="w-28 rounded-2xl bg-white p-3 lg:w-44"><QRCode value={url} size={256} className="h-auto w-full" /></div>
          <GameButton variant="secondary" onClick={copy}><Copy aria-hidden className="h-4 w-4" /> Copy link</GameButton>
        </div>
      </section>

      <div className="flex flex-1 flex-col gap-8 lg:min-h-[60vh] lg:self-stretch">
        <section className="flex-1 border-t border-white/10 pt-6 lg:border-0">
          <h2 className="text-xl font-medium tracking-tight lg:text-3xl">{players.length === 1 ? '1 player' : `${players.length} players`}</h2>
          {players.length === 0 ? (
            <p className="mt-2 text-lg text-white/60">Players appear here when they enter the code.</p>
          ) : (
            <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
              {players.map((p) => (
                <li key={p.id} className="group flex items-center gap-3 border-b border-white/10 py-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
                  <Avatar name={p.name} avatar={p.avatar} />
                  <span className="min-w-0 flex-1 truncate text-lg font-medium">{p.name}</span>
                  <button aria-label={`Remove ${p.name}`} title="Remove" onClick={() => removePlayer(quiz.id, p.id).catch(failed)} className="-mr-3 flex h-11 w-11 items-center justify-center text-white/40 transition-colors hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {joining && !me && (
            <div className="mt-8 max-w-md">
              <JoinForm quiz={quiz} label="Add me" onJoined={() => setJoining(false)} />
            </div>
          )}
        </section>
        <details className="group/settings border-t border-white/10">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between rounded-lg text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
            Game settings, {total} {total === 1 ? 'question' : 'questions'}
            <ChevronDown aria-hidden className="h-5 w-5 transition-transform group-open/settings:rotate-180" />
          </summary>
          <div className="pb-6 pt-2"><SettingsToggles value={settings} onChange={(s) => updateSettings(quiz.id, s).catch(failed)} /></div>
        </details>
        <div className="sticky bottom-0 -mx-5 flex gap-3 bg-background px-5 py-4 lg:static lg:mx-0 lg:p-0">
          {!me && !joining && <GameButton variant="secondary" size="lg" className="flex-1 px-4 lg:flex-none lg:px-8" onClick={() => setJoining(true)}>Play along</GameButton>}
          <GameButton size="lg" className="flex-1 px-4" disabled={busy || players.length === 0} onClick={onStart}>Start game</GameButton>
        </div>
      </div>
    </div>
  );
}
