'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import QRCode from 'react-qr-code';
import { Copy, Maximize, Volume2, VolumeX, X } from 'lucide-react';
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
import { getQuestions } from '@/lib/firebase-service';
import { joinUrl } from '@/lib/ai-client';
import { useGameSounds } from '@/hooks/use-game-sounds';
import { useAnswerKeys } from '@/hooks/use-answer-keys';
import { useToast } from '@/hooks/use-toast';
import type { GameSettings, Participant, Question, Quiz } from '@/types/quiz';
import { JoinForm } from './join-form';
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
  Panel,
  Podium,
  ResultBars,
  StandingsList,
  TimerBar,
} from './parts';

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
        <Link href={`/host/create?quizId=${quiz.id}`} className="font-bold text-primary underline underline-offset-4">Add questions</Link>
      </FullScreenMessage>
    );
  }

  const me = players.find((p) => p.id === uid);
  const myChoice = me?.answers?.[String(index)];
  const answersOpen = asking && clock.leadLeft === 0 && clock.timeLeft > 0;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-white">
      <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3 md:px-8">
        <p className="min-w-0 flex-1 truncate font-bold">{quiz.title}</p>
        {quiz.status === 'active' && (
          <>
            <span className="whitespace-nowrap text-white/60">{index + 1} of {total}</span>
            <span className="hidden whitespace-nowrap rounded-xl bg-white/10 px-3 py-1.5 font-mono font-bold sm:block" title="Game code">
              {quiz.code}
            </span>
          </>
        )}
        <IconButton label={sounds.isMuted ? 'Turn sound on' : 'Turn sound off'} onClick={sounds.toggleMute}>
          {sounds.isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </IconButton>
        <IconButton label="Full screen" className="hidden md:flex" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>
          <Maximize className="h-5 w-5" />
        </IconButton>
        {quiz.status === 'active' ? (
          <GameButton variant="dark" disabled={busy || !revealed} title={revealed ? undefined : 'Available after this question'} onClick={() => window.confirm('End the game now and show the final results?') && run(() => endGame(quiz.id, players))}>
            End game
          </GameButton>
        ) : (
          <Link href="/admin" className="rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/10 hover:text-white">Exit</Link>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 md:px-8">
        {(quiz.status === 'lobby' || quiz.status === 'draft') && (
          <Lobby quiz={quiz} players={players} me={me} settings={settings} total={total} busy={busy} onStart={next} />
        )}

        {quiz.status === 'active' && quiz.live && !revealed && (
          <div className="flex flex-1 flex-col gap-6">
            {quiz.live.doublePoints && <DoublePoints />}
            <h1 className="text-balance text-3xl font-bold leading-tight md:text-5xl lg:text-6xl">{quiz.live.questionText}</h1>
            {asking && clock.leadLeft > 0 ? (
              <div className="flex flex-1 items-center justify-center"><GetReady leadLeft={clock.leadLeft} /></div>
            ) : (
              <>
                <TimerBar timeLeft={asking ? clock.timeLeft : 0} limitSec={quiz.live.timeLimit} />
                <div className="grid flex-1 content-center gap-5 md:grid-cols-2">
                  {quiz.live.options.map((option, i) => (
                    <AnswerTile
                      key={i}
                      index={i}
                      text={option}
                      className="md:min-h-36 lg:min-h-44"
                      onSelect={me ? () => submitAnswer(quiz.id, uid, index, i).catch(() => toast({ variant: 'destructive', title: "Your answer didn't go through" })) : undefined}
                      disabled={!answersOpen || myChoice !== undefined}
                      state={myChoice === undefined ? 'idle' : myChoice === i ? 'chosen' : 'dimmed'}
                    />
                  ))}
                </div>
                {me && <HostKeys active={answersOpen && myChoice === undefined} count={quiz.live.options.length} onAnswer={(i) => submitAnswer(quiz.id, uid, index, i).catch(() => {})} />}
              </>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <p className="text-lg" aria-live="polite">
                <span className="font-archivo text-3xl text-primary tabular-nums">{answered}</span>
                <span className="text-white/60"> of {players.length} answered</span>
              </p>
              {revealFailed ? (
                <div className="flex items-center gap-4">
                  <p role="alert" className="font-bold">Scoring didn't finish.</p>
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
          <div className="flex flex-1 flex-col gap-6">
            <h1 className="text-balance text-2xl font-bold leading-snug md:text-4xl">{quiz.live.questionText}</h1>
            <div className="grid flex-1 content-start gap-6 lg:grid-cols-2">
              <div>
                <ResultBars options={quiz.live.options} counts={quiz.reveal.optionCounts} correct={quiz.reveal.correctOptionIndex} />
                {quiz.reveal.explanation && <p className="mt-5 max-w-prose text-lg text-white/80">{quiz.reveal.explanation}</p>}
              </div>
              <Panel title="Leaderboard"><StandingsList rows={quiz.standings ?? []} highlight={me?.id} showGain /></Panel>
            </div>
            <div className="sticky bottom-0 -mx-4 flex justify-end bg-background/90 px-4 py-4 backdrop-blur md:-mx-8 md:px-8">
              <GameButton size="lg" className="w-full sm:w-auto" disabled={busy} onClick={next}>
                {isLast ? 'Show final results' : 'Next question'}
                {advanceIn !== null && ` (${advanceIn})`}
              </GameButton>
            </div>
          </div>
        )}

        {quiz.status === 'completed' && (
          <div className="flex flex-1 flex-col items-center gap-8 pt-4">
            <div className="pointer-events-none fixed inset-0 motion-reduce:hidden" aria-hidden>
              <Confetti recycle={false} numberOfPieces={350} colors={['#ccff00', '#b00b69', '#ffffff']} />
            </div>
            <h1 className="text-center font-archivo text-4xl md:text-6xl">
              {quiz.standings?.length ? `${quiz.standings[0].name} wins` : 'Game over'}
            </h1>
            <Podium standings={quiz.standings ?? []} />
            {quiz.standings && quiz.standings.length > 3 && (
              <div className="w-full max-w-2xl"><StandingsList rows={quiz.standings.slice(3)} highlight={me?.id} /></div>
            )}
            <div className="flex flex-wrap justify-center gap-4 pb-8">
              <GameButton size="lg" disabled={busy} onClick={() => run(() => restartGame(quiz.id, total))}>Play again</GameButton>
              <GameLink href={`/host/report?quizId=${quiz.id}`} size="lg" variant="secondary">See the report</GameLink>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function HostKeys({ active, count, onAnswer }: { active: boolean; count: number; onAnswer: (i: number) => void }) {
  useAnswerKeys(active ? count : 0, onAnswer);
  return null;
}

function IconButton({ label, onClick, className = 'flex', children }: { label: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className={`${className} h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white`}>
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
    <div className="grid flex-1 content-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-6">
        <section className="rounded-3xl bg-primary p-6 text-black md:p-8">
          <p className="break-words text-lg font-bold">Join at {new URL(url).host}/join</p>
          <p className="mt-1 whitespace-nowrap font-archivo text-[clamp(3rem,6.2vw,5.75rem)] leading-none tracking-tight" aria-label={`Game code ${quiz.code}`}>
            {quiz.code.slice(0, 3)} {quiz.code.slice(3)}
          </p>
          <div className="mt-6 flex items-end justify-between gap-4">
            <div className="rounded-2xl bg-white p-3"><QRCode value={url} size={148} /></div>
            <GameButton variant="dark" onClick={copy}><Copy aria-hidden className="h-4 w-4" /> Copy link</GameButton>
          </div>
        </section>
        <Panel title="Game settings">
          <SettingsToggles value={settings} onChange={(s) => updateSettings(quiz.id, s).catch(failed)} />
        </Panel>
      </div>

      <div className="flex flex-col gap-6">
        <Panel className="flex-1" title={players.length === 1 ? '1 player' : `${players.length} players`}>
          {players.length === 0 ? (
            <p className="py-10 text-center text-lg text-white/60">Players appear here when they enter the code.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {players.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white/5 py-2 pl-3 pr-1 motion-safe:animate-in motion-safe:zoom-in-75">
                  <Avatar name={p.name} avatar={p.avatar} />
                  <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                  <button aria-label={`Remove ${p.name}`} title="Remove" onClick={() => removePlayer(quiz.id, p.id).catch(failed)} className="flex h-11 w-9 items-center justify-center rounded-lg text-white/40 hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {joining && !me && (
            <div className="mt-8 max-w-md border-t border-white/10 pt-6">
              <JoinForm quiz={quiz} label="Add me" onJoined={() => setJoining(false)} />
            </div>
          )}
        </Panel>
        <div className="sticky bottom-0 flex flex-col gap-4 bg-background/90 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-end">
          <span className="text-white/60 sm:mr-auto">{total} {total === 1 ? 'question' : 'questions'}</span>
          {!me && !joining && <GameButton variant="dark" size="lg" onClick={() => setJoining(true)}>Play along</GameButton>}
          <GameButton size="lg" disabled={busy || players.length === 0} onClick={onStart}>Start game</GameButton>
        </div>
      </div>
    </div>
  );
}
