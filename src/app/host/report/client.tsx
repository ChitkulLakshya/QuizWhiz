'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Download } from 'lucide-react';
import { getParticipants, getQuestions, getQuiz } from '@/lib/firebase-service';
import { rankPlayers } from '@/lib/game/engine';
import { reportCsv, reportQuestions } from '@/lib/game/report';
import { useUser } from '@/hooks/use-user';
import type { Participant, Question, Quiz } from '@/types/quiz';
import { FullScreenMessage, GameButton, GameLink, Loading, PAGE_TITLE, Panel, ResultBars, StandingsList } from '@/components/game/parts';
import { QuestionInList } from '@/components/game/question-text';

interface Data {
  quiz: Quiz;
  questions: Question[];
  players: Participant[];
}

/** Guests who hosted from /play may see their own report, so this checks ownership only. */
export default function ReportClient() {
  const quizId = useSearchParams().get('quizId') ?? '';
  const user = useUser();
  const [data, setData] = useState<Data | null | undefined>(undefined);

  useEffect(() => {
    if (user === undefined) return;
    (async () => {
      const quiz = quizId && user ? await getQuiz(quizId) : null;
      if (!quiz || quiz.ownerId !== user!.uid) return setData(null);
      const [questions, players] = await Promise.all([getQuestions(quizId), getParticipants(quizId)]);
      setData({ quiz, questions, players });
    })().catch((error) => {
      console.error('Could not load the report', error);
      setData(null);
    });
  }, [quizId, user]);

  if (data === undefined) return <Loading label="Loading report" />;
  if (!data) {
    return (
      <FullScreenMessage title="This report couldn't be opened">
        <p className="max-w-md text-white/70">Only the host can see it, on the account they hosted with.</p>
        <Link href="/admin" className="font-medium text-primary underline underline-offset-4">Go to your quizzes</Link>
      </FullScreenMessage>
    );
  }

  const { quiz, questions, players } = data;
  // Counted from the answers, because older games stored no per-question results.
  const right = (p: Participant) => questions.filter((q, i) => p.answers?.[String(i)] === q.correctOptionIndex).length;
  const byId = new Map(players.map((p) => [p.id, p]));
  const rows = rankPlayers(players).map((r) => ({ ...r, correct: right(byId.get(r.id)!) }));
  const report = reportQuestions(questions, players);
  const average = report.length ? report.reduce((sum, r) => sum + r.accuracy, 0) / report.length : 0;
  const hardest = [...report.keys()].sort((a, b) => report[a].accuracy - report[b].accuracy)[0];

  const download = () => {
    // The byte order mark makes Excel read accents and emoji correctly.
    const blob = new Blob(['\ufeff', reportCsv(questions, players, rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quiz.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'quiz'}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto w-full max-w-[90rem] px-5 pb-12 pt-4 text-white lg:px-8 lg:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className={`${PAGE_TITLE} max-w-3xl break-words`}>{quiz.title}</h1>
        <div className="flex gap-3">
          <GameButton variant="secondary" onClick={download} disabled={players.length === 0}><Download aria-hidden className="h-4 w-4" /> Download CSV</GameButton>
          <GameLink href={`/play/game?quizId=${quiz.id}`}>Open game</GameLink>
        </div>
      </div>

      {players.length === 0 ? (
        <p className="mt-10 text-lg text-white/60">Nobody has played this quiz yet. Results appear here after a game.</p>
      ) : (
        <>
          <p className="mt-4 max-w-prose text-lg text-white/60">
            {players.length} {players.length === 1 ? 'player' : 'players'} answered <strong className="text-primary">{Math.round(average * 100)}%</strong> correctly on average.
            {report.length > 1 && report[hardest].accuracy < 1 && <> The hardest was question {hardest + 1}.</>}
          </p>
          <div className="mt-10 grid items-start gap-10 lg:mt-16 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-24">
            <Panel title="Final scores" className="lg:sticky lg:top-24"><StandingsList rows={rows} /></Panel>
            <ol className="space-y-10">
              {questions.map((q, i) => (
                <li key={q.id}>
                  <Panel>
                    <div className="mb-5 flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 text-lg"><QuestionInList number={i + 1} text={q.questionText} /></div>
                      <span className="shrink-0 text-right"><span className="block font-medium tracking-tight text-2xl text-primary">{Math.round(report[i].accuracy * 100)}%</span><span className="text-sm text-white/60">correct</span></span>
                    </div>
                    <ResultBars options={q.options} counts={report[i].counts} correct={q.correctOptionIndex} />
                    {report[i].answered < players.length && <p className="mt-3 text-white/60">{players.length - report[i].answered} did not answer</p>}
                  </Panel>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </main>
  );
}
