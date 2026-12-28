'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { DEFAULT_SETTINGS, scoreAnswer, streakAt } from '@/lib/game/scoring';
import { useAnswerKeys } from '@/hooks/use-answer-keys';
import { useGameSounds } from '@/hooks/use-game-sounds';
import { buzz } from '@/lib/preferences';
import type { NewQuestion, RoundResult } from '@/types/quiz';
import { cn } from '@/lib/utils';
import { AnswerTile, GameButton, Panel, QuestionStage, RESULT_TITLE, ResultStage, TimerBar } from './parts';
import { Inline, QuestionHeading, QuestionInList } from './question-text';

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
      <header className="flex shrink-0 items-center gap-5 px-5 py-3 lg:px-16 lg:py-6">
        <p className="min-w-0 flex-1 truncate font-medium">{title}</p>
        {!finished && <span className="whitespace-nowrap text-white/60">{index + 1} of {questions.length}</span>}
        <span className="text-lg font-medium tabular-nums">{score.toLocaleString()}</span>
        <button onClick={onExit} aria-label="Leave practice" title="Leave practice" className="-mr-3 flex h-11 w-11 items-center justify-center text-white/60 transition-colors hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </header>

      <main className={cn('flex w-full flex-1 flex-col', !finished && 'px-5 pb-6 lg:px-16 lg:pb-16')}>
        {finished ? (
          <ResultStage good headline={<>
            <h1 className={RESULT_TITLE}>{correct} of {questions.length}</h1>
            <p>{score.toLocaleString()} points</p>
          </>}>
            <div className="flex flex-col gap-3 sm:flex-row">
              <GameButton size="lg" onClick={onAgain}>New questions</GameButton>
              <GameButton variant="secondary" size="lg" onClick={onExit}>Choose another topic</GameButton>
            </div>
            <Panel title="Your answers">
              <ol className="space-y-6">
                {questions.map((q, i) => {
                  const right = results[String(i)]?.correct;
                  return (
                    <li key={i} className="flex gap-3">
                      {right ? <Check aria-label="Correct" className="mt-1 h-4 w-4 shrink-0 text-primary" strokeWidth={3} /> : <X aria-label="Incorrect" className="mt-1 h-4 w-4 shrink-0 text-[#ff4da6]" strokeWidth={3} />}
                      <div>
                        <QuestionInList text={q.questionText} />
                        <p className="text-primary"><Inline>{q.options[q.correctOptionIndex]}</Inline></p>
                        {!right && <p className="text-white/60">{choices[i] === undefined ? 'You ran out of time' : <>You chose <Inline>{q.options[choices[i]!]}</Inline></>}</p>}
                        {q.explanation && <p className="mt-1 text-white/60"><Inline>{q.explanation}</Inline></p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Panel>
          </ResultStage>
        ) : (
          <QuestionStage question={<>
            <TimerBar timeLeft={timeLeft} limitSec={question.timeLimit} />
            <QuestionHeading text={question.questionText} />
            <div role="status">
              {result && (
                <div className="motion-safe:animate-in motion-safe:fade-in">
                  <p className={cn('text-xl font-medium', result.correct && 'text-primary')}>{result.correct ? `Correct, +${result.points.toLocaleString()} points` : choices[index] === undefined ? "Time's up" : 'Not this time'}</p>
                  {question.explanation && <p className="mt-1 max-w-prose text-white/60"><Inline>{question.explanation}</Inline></p>}
                </div>
              )}
            </div>
          </>}>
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
            {/* The space is held from the start, so nothing jumps when the button appears. */}
            <div className="h-16 pt-2">
              {result && (
                <GameButton size="lg" arrow autoFocus className="w-full" onClick={() => setIndex(index + 1)}>
                  {index === questions.length - 1 ? 'See results' : 'Next question'}
                </GameButton>
              )}
            </div>
          </QuestionStage>
        )}
      </main>
    </div>
  );
}
