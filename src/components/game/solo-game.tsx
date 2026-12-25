'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { DEFAULT_SETTINGS, scoreAnswer, streakAt } from '@/lib/game/scoring';
import { useAnswerKeys } from '@/hooks/use-answer-keys';
import { useGameSounds } from '@/hooks/use-game-sounds';
import { buzz } from '@/lib/preferences';
import type { NewQuestion, RoundResult } from '@/types/quiz';
import { AnswerTile, GameButton, Panel, TimerBar } from './parts';

interface SoloGameProps {
  title: string;
  questions: NewQuestion[];
  onExit: () => void;
  onAgain: () => void;
}

/** Practice on one device. Nothing is stored online. */
export function SoloGame({ title, questions, onExit, onAgain }: SoloGameProps) {
  const [index, setIndex] = useState(0);
  const [choices, setChoices] = useState<(number | undefined)[]>([]);
  const [results, setResults] = useState<Record<string, RoundResult>>({});
  const [now, setNow] = useState(() => Date.now());
  const startedAt = useRef(Date.now());
  const screen = useRef<HTMLDivElement>(null);
  const { playCorrect, playWrong, playResults } = useGameSounds();

  const question = questions[index];
  const result = results[String(index)];
  const finished = index >= questions.length;
  const running = !finished && !result;
  const limitMs = (question?.timeLimit ?? 0) * 1000;
  const timeLeft = Math.max(0, limitMs - Math.max(0, now - startedAt.current));
  const score = Object.values(results).reduce((sum, r) => sum + r.points, 0);

  const answer = (choice: number | undefined) => {
    if (!running) return;
    const round = scoreAnswer(question, choice, Date.now() - startedAt.current, streakAt(results, index - 1), DEFAULT_SETTINGS);
    setChoices((c) => { const copy = [...c]; copy[index] = choice; return copy; });
    setResults((r) => ({ ...r, [String(index)]: round }));
    if (round.correct) playCorrect();
    else playWrong();
    buzz(round.correct ? 40 : 200);
  };
  useAnswerKeys(running ? question.options.length : 0, answer);

  useEffect(() => {
    if (!running) return;
    startedAt.current = Date.now();
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [index, running]);
  useEffect(() => {
    if (running && timeLeft === 0) answer(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, timeLeft === 0]);
  useEffect(() => {
    if (finished) playResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);
  useEffect(() => {
    screen.current?.scrollTo(0, 0);
  }, [index]);

  const correct = Object.values(results).filter((r) => r.correct).length;

  return (
    <div ref={screen} className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background text-white">
      <header className="flex items-center gap-4 border-b border-white/10 px-4 py-3 md:px-8">
        <p className="min-w-0 flex-1 truncate font-bold">{title}</p>
        {!finished && <span className="whitespace-nowrap text-white/60">{index + 1} of {questions.length}</span>}
        <span className="font-mono text-lg font-bold tabular-nums">{score.toLocaleString()}</span>
        <button onClick={onExit} aria-label="Leave practice" className="flex h-11 w-11 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6 md:px-8">
        {finished ? (
          <>
            <div className="rounded-3xl bg-primary px-6 py-10 text-center text-black">
              <h1 className="font-archivo text-5xl md:text-7xl">{correct} of {questions.length}</h1>
              <p className="mt-2 text-xl font-bold">{score.toLocaleString()} points</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <GameButton variant="dark" size="lg" onClick={onAgain}>New questions</GameButton>
                <GameButton variant="secondary" size="lg" onClick={onExit}>Choose another topic</GameButton>
              </div>
            </div>
            <Panel title="Your answers">
              <ol className="space-y-5">
                {questions.map((q, i) => {
                  const right = results[String(i)]?.correct;
                  return (
                    <li key={i} className="flex gap-3">
                      {right ? <Check aria-label="Correct" className="mt-1 h-5 w-5 shrink-0 text-primary" strokeWidth={4} /> : <X aria-label="Incorrect" className="mt-1 h-5 w-5 shrink-0 text-white/60" strokeWidth={4} />}
                      <div>
                        <p className="font-bold">{q.questionText}</p>
                        <p className="text-primary">{q.options[q.correctOptionIndex]}</p>
                        {!right && <p className="text-white/60">{choices[i] === undefined ? 'You ran out of time' : `You chose ${q.options[choices[i]!]}`}</p>}
                        {q.explanation && <p className="mt-1 text-white/80">{q.explanation}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Panel>
          </>
        ) : (
          <>
            <TimerBar timeLeft={timeLeft} limitSec={question.timeLimit} />
            <h1 className="text-balance text-2xl font-bold leading-snug md:text-4xl">{question.questionText}</h1>
            <div className="grid flex-1 content-end gap-4 md:grid-cols-2 md:content-center">
              {question.options.map((option, i) => (
                <AnswerTile
                  key={`${index}-${i}`}
                  index={i}
                  text={option}
                  onSelect={() => answer(i)}
                  disabled={!running}
                  state={!result ? 'idle' : i === question.correctOptionIndex ? 'right' : choices[index] === i ? 'wrong' : 'dimmed'}
                />
              ))}
            </div>
            <div className="flex min-h-20 flex-col gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div role="status">
                {result && (
                  <>
                    <p className="text-xl font-bold">{result.correct ? `Correct, +${result.points.toLocaleString()} points` : choices[index] === undefined ? "Time's up" : 'Not this time'}</p>
                    {question.explanation && <p className="max-w-prose text-white/80">{question.explanation}</p>}
                  </>
                )}
              </div>
              {result && (
                <GameButton size="lg" autoFocus className="shrink-0" onClick={() => setIndex(index + 1)}>
                  {index === questions.length - 1 ? 'See results' : 'Next question'}
                </GameButton>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
