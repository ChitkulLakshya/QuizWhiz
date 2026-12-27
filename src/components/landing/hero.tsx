'use client';

import { useEffect, useRef, useState } from 'react';
import { DEFAULT_POINTS, DEFAULT_SETTINGS, DEFAULT_TIME_LIMIT, scoreAnswer } from '@/lib/game/scoring';
import { AnswerTile, GameButton, GameLink } from '@/components/game/parts';
import { cn } from '@/lib/utils';
import { Screen, type DemoQuestion, type DemoStanding, type View } from './screen';

const QUESTIONS: DemoQuestion[] = [
  { text: 'Which planet is the largest?', options: ['Saturn', 'Jupiter', 'Neptune', 'Earth'], correct: 1 },
  { text: 'Who won the first football World Cup?', options: ['Brazil', 'Italy', 'Uruguay', 'France'], correct: 2 },
  { text: 'What does the H in HTTP stand for?', options: ['Hypertext', 'Host', 'High', 'Hybrid'], correct: 0 },
];
/** The made-up rivals: what each picks, and how fast, per question. */
const RIVALS = [
  { id: 'maya', name: 'Maya', avatar: '🦊', picks: [1, 2, 1], ms: [3000, 6000, 4000] },
  { id: 'leo', name: 'Leo', avatar: '🐙', picks: [0, 2, 0], ms: [5000, 9000, 7000] },
  { id: 'sam', name: 'Sam', avatar: '🐸', picks: [1, 0, 0], ms: [11000, 8000, 5000] },
];
const LIMIT_SEC = DEFAULT_TIME_LIMIT;

/** The game's own scoring, without the streak bonus. */
const points = (round: number, pick: number, ms: number) =>
  scoreAnswer({ correctOptionIndex: QUESTIONS[round].correct, timeLimit: LIMIT_SEC, points: DEFAULT_POINTS }, pick, ms, 0, DEFAULT_SETTINGS).points;

/** The visitor is a player: they answer on the phone and the big screen reacts. */
export function Hero() {
  const [round, setRound] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [mine, setMine] = useState<number[]>([]);
  const [over, setOver] = useState(false);
  const askedAt = useRef(0);
  const scene = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  const question = QUESTIONS[round];
  useEffect(() => {
    askedAt.current = Date.now();
    const ids = RIVALS.map((_, i) => setTimeout(() => setAnswered((n) => Math.max(n, i + 1)), 1200 * (i + 1)));
    return () => ids.forEach(clearTimeout);
  }, [round]);
  useEffect(() => {
    if (choice === null) return;
    const id = setTimeout(() => setRevealed(true), 700);
    return () => clearTimeout(id);
  }, [choice]);
  useEffect(() => {
    if (revealed) nextButton.current?.focus({ preventScroll: true });
  }, [revealed]);

  const answer = (i: number) => {
    if (choice !== null) return;
    setChoice(i);
    setAnswered(RIVALS.length + 1);
    setMine((m) => [...m, points(round, i, Math.min(Date.now() - askedAt.current, LIMIT_SEC * 900))]);
  };
  const next = () => {
    if (round === QUESTIONS.length - 1) return setOver(true);
    setRound(round + 1);
    setAnswered(0);
    setChoice(null);
    setRevealed(false);
  };

  const standings: DemoStanding[] = [
    { id: 'you', name: 'You', avatar: '🦄', score: mine.reduce((a, b) => a + b, 0), rank: 0 },
    ...RIVALS.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, rank: 0, score: r.picks.slice(0, round + 1).reduce((sum, pick, i) => sum + points(i, pick, r.ms[i]), 0) })),
  ].sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }));
  const myRank = standings.find((r) => r.id === 'you')!.rank;

  const view: View = over
    ? { kind: 'podium', standings }
    : revealed
      ? { kind: 'reveal', question, standings, counts: question.options.map((_, i) => RIVALS.filter((r) => r.picks[round] === i).length + (choice === i ? 1 : 0)) }
      : { kind: 'question', question, answered, of: RIVALS.length + 1 };
  const good = choice === question.correct;

  /** On a laptop the scene leans a little toward the pointer. */
  const lean = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    scene.current?.style.setProperty('--x', String(e.clientX / window.innerWidth - 0.5));
    scene.current?.style.setProperty('--y', String(e.clientY / window.innerHeight - 0.5));
  };

  return (
    <section onPointerMove={lean} className="overflow-x-clip">
      <div className="mx-auto grid max-w-md gap-5 px-5 pb-16 pt-3 lg:min-h-[calc(100dvh-4rem)] lg:max-w-[90rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-16 lg:gap-y-10 lg:px-8 lg:py-8">
        <div className="lg:row-start-2">
          <h1 className="text-[clamp(2.75rem,13vw,3.75rem)] font-medium leading-[0.95] tracking-[-0.04em] lg:whitespace-nowrap lg:text-[clamp(3.25rem,5.6vw,5.5rem)]">
            One screen.<br />Every phone.
          </h1>
          <p className="mt-3 max-w-md text-lg text-white/60 lg:mt-6 lg:text-xl">Put a quiz on the big screen. Everyone answers on their own phone. Try it.</p>
        </div>

        <div className="lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-center lg:[perspective:1800px]">
          <div
            ref={scene}
            className="grid gap-3 lg:block lg:pb-20 lg:transition-transform lg:duration-500 lg:ease-out lg:[transform-style:preserve-3d] lg:[transform:rotateY(calc(-16deg+var(--x,0)*8deg))_rotateX(calc(5deg-var(--y,0)*6deg))]"
          >
            <div aria-live="polite"><Screen view={view} className="lg:ml-[38%] lg:w-[62%] xl:ml-[20%] xl:w-[80%]" /></div>
            <div className="lg:absolute lg:bottom-0 lg:left-0 lg:w-56 lg:rounded-[2.25rem] lg:bg-background lg:p-3 lg:shadow-[-20px_30px_60px_rgba(0,0,0,0.8)] lg:ring-1 lg:ring-white/25 lg:[transform:translateZ(120px)_rotateY(6deg)]">
              <div className="flex min-h-[17.5rem] flex-col justify-end lg:min-h-[24rem]">
                {revealed ? (
                  <div className={cn('flex flex-1 flex-col justify-between gap-6 rounded-3xl p-5 font-medium motion-safe:animate-in motion-safe:fade-in lg:p-4', good || over ? 'bg-primary text-black' : 'bg-magenta text-white')}>
                    <div>
                      <p className="text-4xl leading-none tracking-tight">{over ? `${['1st', '2nd', '3rd', '4th'][myRank - 1]} place` : good ? 'Correct' : 'Not this time'}</p>
                      <p className="mt-2 text-lg">{over ? `${standings.find((r) => r.id === 'you')!.score.toLocaleString('en')} points` : good ? `+${mine[round].toLocaleString('en')} points` : `It was ${question.options[question.correct]}`}</p>
                    </div>
                    {over ? (
                      <GameLink href="/play" size="lg" arrow variant="ink" className="whitespace-nowrap px-4 lg:min-h-12 lg:px-2 lg:text-base">Pick a topic</GameLink>
                    ) : (
                      <GameButton ref={nextButton} size="lg" arrow variant="ink" className="whitespace-nowrap px-4 lg:min-h-12 lg:px-2 lg:text-base" onClick={next}>{round === QUESTIONS.length - 1 ? 'See who won' : 'Next question'}</GameButton>
                    )}
                  </div>
                ) : (
                  <>
                    <p aria-hidden className="hidden flex-1 items-center px-2 text-xl font-medium leading-tight tracking-tight lg:flex">{question.text}</p>
                    <div role="group" aria-label={question.text} className="space-y-2">
                      {question.options.map((o, i) => (
                        <AnswerTile
                          key={`${round}-${i}`}
                          index={i}
                          text={o}
                          onSelect={() => answer(i)}
                          disabled={choice !== null}
                          state={choice === null ? 'idle' : choice === i ? 'chosen' : 'dimmed'}
                          className="lg:min-h-14 lg:px-4 lg:[&>kbd]:hidden lg:[&>span]:text-lg"
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 lg:row-start-3 lg:flex lg:pt-0">
          <GameLink href="/play" size="lg" arrow className="px-4 lg:px-8">Play now</GameLink>
          <GameLink href="/join" size="lg" variant="secondary" className="px-4 lg:px-8">Enter a code</GameLink>
        </div>
      </div>
    </section>
  );
}
