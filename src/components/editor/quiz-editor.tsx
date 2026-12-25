'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronUp, Copy, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { createQuiz, updateQuiz } from '@/lib/firebase-service';
import { DEFAULT_POINTS, DEFAULT_SETTINGS, DEFAULT_TIME_LIMIT, resolveSettings } from '@/lib/game/scoring';
import { MAX_QUESTIONS, questionProblem, tidy, withoutOption } from '@/lib/game/draft';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import type { NewQuestion, Question, Quiz } from '@/types/quiz';
import { GameButton, Panel, letter } from '@/components/game/parts';
import { SettingsToggles } from '@/components/game/settings-toggles';
import { Switch } from '@/components/ui/switch';
import { AiDialog } from './ai-dialog';

export interface EditorStart {
  quiz: Quiz;
  questions: Question[];
}

/** `key` keeps React and focus stable while questions are reordered. */
type Draft = NewQuestion & { key: string };

const newKey = () => crypto.randomUUID();
const blank = (trueFalse = false): Draft => ({
  key: newKey(),
  questionText: '',
  options: trueFalse ? ['True', 'False'] : ['', '', '', ''],
  correctOptionIndex: -1,
  timeLimit: DEFAULT_TIME_LIMIT,
  points: DEFAULT_POINTS,
  order: 0,
});

const FIELD = 'w-full rounded-xl bg-white/[0.07] px-4 text-white outline-none ring-1 ring-inset ring-white/15 placeholder:text-white/50 focus-visible:ring-2 focus-visible:ring-primary';
const TIMES = [10, 15, 20, 30, 45, 60, 90, 120];

export function QuizEditor({ start }: { start?: EditorStart }) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState(start?.quiz.title ?? '');
  const [description, setDescription] = useState(start?.quiz.description ?? '');
  const [settings, setSettings] = useState(start ? resolveSettings(start.quiz.settings) : DEFAULT_SETTINGS);
  const [questions, setQuestions] = useState<Draft[]>(() =>
    start?.questions.length
      ? start.questions.map(({ id, quizId: _quizId, ...q }) => ({ ...q, key: id }))
      : [blank()],
  );
  const [quizId, setQuizId] = useState(start?.quiz.id);
  const [aiOpen, setAiOpen] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const [saving, setSaving] = useState(false);
  const dirty = useRef(false);

  const change = (update: (qs: Draft[]) => Draft[]) => {
    dirty.current = true;
    setQuestions(update);
  };
  const patch = (key: string, update: (q: Draft) => Draft) => change((qs) => qs.map((q) => (q.key === key ? update(q) : q)));
  const move = (index: number, by: number) =>
    change((qs) => {
      const copy = [...qs];
      const [item] = copy.splice(index, 1);
      copy.splice(index + by, 0, item);
      return copy;
    });

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const isUntouched = (q: Draft) => !q.questionText.trim() && q.options.every((o) => !o.trim() || o === 'True' || o === 'False');
  const problems = questions.map((q) => questionProblem(q));
  const problemCount = problems.filter(Boolean).length;
  const full = questions.length >= MAX_QUESTIONS;

  const save = async (thenHost: boolean) => {
    if (!title.trim() || problemCount > 0 || questions.length === 0) {
      setShowProblems(true);
      const target = title.trim() ? questions[problems.findIndex(Boolean)]?.key : 'quiz-title';
      if (target) document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast({
        variant: 'destructive',
        title: !title.trim() ? 'Give your quiz a title' : questions.length === 0 ? 'Add at least one question' : problemCount === 1 ? '1 question needs attention' : `${problemCount} questions need attention`,
      });
      return;
    }
    setSaving(true);
    try {
      const draft = {
        title: title.trim(),
        description: description.trim(),
        settings,
        questions: questions.map(({ key: _key, ...q }, i) => tidy(q, i)),
      };
      let id = quizId;
      if (id) await updateQuiz(id, draft);
      else {
        id = await createQuiz(draft);
        setQuizId(id);
      }
      dirty.current = false;
      toast({ title: 'Quiz saved' });
      router.push(thenHost ? `/play/game?quizId=${id}` : '/admin');
    } catch (error) {
      console.error('Save failed', error);
      toast({ variant: 'destructive', title: "Your quiz didn't save", description: 'Check your connection and try again. Nothing you typed was lost.' });
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-5 text-white md:px-8">
      <h1 className="font-archivo text-4xl md:text-5xl">{start ? 'Edit quiz' : 'Create a quiz'}</h1>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel>
            <label htmlFor="quiz-title" className="mb-2 block font-bold">Title</label>
            <input
              id="quiz-title"
              value={title}
              maxLength={100}
              aria-invalid={showProblems && !title.trim()}
              onChange={(e) => { dirty.current = true; setTitle(e.target.value); }}
              className={cn(FIELD, 'h-14 text-xl font-bold', showProblems && !title.trim() && 'ring-2 ring-magenta')}
            />
            <label htmlFor="quiz-description" className="mb-2 mt-5 block font-bold">Description <span className="font-normal text-white/60">(optional)</span></label>
            <textarea
              id="quiz-description"
              value={description}
              maxLength={500}
              rows={2}
              onChange={(e) => { dirty.current = true; setDescription(e.target.value); }}
              className={cn(FIELD, 'py-3')}
            />
          </Panel>

          <ol className="space-y-6">
            {questions.map((q, i) => (
              <li key={q.key} id={q.key}>
                <QuestionCard
                  question={q}
                  number={i + 1}
                  problem={showProblems ? problems[i] : null}
                  onChange={(update) => patch(q.key, update)}
                  onUp={i > 0 ? () => move(i, -1) : undefined}
                  onDown={i < questions.length - 1 ? () => move(i, 1) : undefined}
                  onDuplicate={full ? undefined : () => change((qs) => [...qs.slice(0, i + 1), { ...q, key: newKey() }, ...qs.slice(i + 1)])}
                  onDelete={() => change((qs) => qs.filter((x) => x.key !== q.key))}
                />
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap gap-4 pb-4">
            <GameButton variant="secondary" size="lg" disabled={full} onClick={() => change((qs) => [...qs, blank()])}><Plus aria-hidden className="h-5 w-5" /> Add question</GameButton>
            <GameButton variant="dark" size="lg" disabled={full} onClick={() => change((qs) => [...qs, blank(true)])}>Add true or false</GameButton>
          </div>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24">
          <section className="rounded-3xl bg-magenta p-6">
            <h2 className="text-xl font-bold">Short on time?</h2>
            <p className="mt-1 text-white/85">Give the AI a topic or paste your notes, then edit what it writes.</p>
            <GameButton variant="secondary" className="mt-5 w-full" disabled={full} onClick={() => setAiOpen(true)}><Sparkles aria-hidden className="h-4 w-4" /> Write with AI</GameButton>
          </section>
          <Panel title="Game settings">
            <SettingsToggles value={settings} onChange={(s) => { dirty.current = true; setSettings(s); }} />
          </Panel>
        </aside>
      </div>

      <div className="sticky bottom-[5.25rem] z-40 -mx-5 mt-4 flex flex-wrap items-center gap-3 bg-background/95 px-5 py-4 backdrop-blur md:bottom-0 md:-mx-8 md:px-8">
        <span className="mr-auto hidden text-white/60 sm:block">{questions.length} {questions.length === 1 ? 'question' : 'questions'}</span>
        <GameButton variant="dark" size="lg" className="flex-1 sm:flex-none" disabled={saving} onClick={() => save(false)}>Save</GameButton>
        <GameButton size="lg" className="flex-[2] sm:flex-none" disabled={saving} onClick={() => save(true)}>{saving ? 'Saving...' : 'Save and host'}</GameButton>
      </div>

      <AiDialog
        open={aiOpen}
        onOpenChange={setAiOpen}
        maxCount={Math.min(20, MAX_QUESTIONS - questions.filter((q) => !isUntouched(q)).length)}
        onQuestions={(generated, topic) => {
          change((qs) => [...qs.filter((q) => !isUntouched(q)), ...generated.map((q) => ({ ...q, key: newKey() }))]);
          if (!title.trim() && topic) setTitle(topic);
          toast({ title: `Added ${generated.length} questions`, description: 'Check the answers before you host.' });
        }}
      />
    </main>
  );
}

interface QuestionCardProps {
  question: Draft;
  number: number;
  problem: string | null;
  onChange: (update: (q: Draft) => Draft) => void;
  onUp?: () => void;
  onDown?: () => void;
  onDuplicate?: () => void;
  onDelete: () => void;
}

function QuestionCard({ question: q, number, problem, onChange, onUp, onDown, onDuplicate, onDelete }: QuestionCardProps) {
  const id = q.key;
  return (
    <section aria-label={`Question ${number}`} className={cn('rounded-3xl bg-[#0e0e0e] p-5 ring-1 ring-inset md:p-7', problem ? 'ring-2 ring-magenta' : 'ring-white/10')}>
      <div className="mb-4 flex items-center gap-1">
        <h2 className="mr-auto text-xl font-bold">Question {number}</h2>
        <Tool label="Move up" onClick={onUp}><ChevronUp className="h-5 w-5" /></Tool>
        <Tool label="Move down" onClick={onDown}><ChevronDown className="h-5 w-5" /></Tool>
        <Tool label="Duplicate" onClick={onDuplicate}><Copy className="h-4 w-4" /></Tool>
        <Tool label="Delete question" onClick={onDelete}><Trash2 className="h-4 w-4" /></Tool>
      </div>
      {problem && <p role="alert" className="mb-4 w-fit rounded-xl bg-magenta px-4 py-2 font-bold">{problem}</p>}

      <textarea
        aria-label="Question text"
        placeholder="Type your question"
        value={q.questionText}
        maxLength={300}
        rows={2}
        onChange={(e) => onChange((x) => ({ ...x, questionText: e.target.value }))}
        className={cn(FIELD, 'py-3 text-lg font-bold')}
      />

      <fieldset className="mt-5">
        <legend className="mb-2 text-white/60">Answers. Select the letter of the correct one.</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {q.options.map((option, i) => {
            const correct = q.correctOptionIndex === i;
            return (
              <div key={i} className={cn('flex items-center gap-2 rounded-xl p-1.5 ring-1 ring-inset', correct ? 'bg-primary/10 ring-2 ring-primary' : 'bg-white/[0.07] ring-white/15')}>
                <label className={cn('relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg font-archivo text-lg has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary', correct ? 'bg-primary text-black' : 'bg-white/10 hover:bg-white/20')}>
                  <input type="radio" name={`${id}-correct`} checked={correct} onChange={() => onChange((x) => ({ ...x, correctOptionIndex: i }))} className="sr-only" />
                  <span className="sr-only">Correct answer: </span>{letter(i)}
                </label>
                <input
                  aria-label={`Answer ${letter(i)}`}
                  value={option}
                  maxLength={120}
                  onChange={(e) => onChange((x) => ({ ...x, options: x.options.map((o, j) => (j === i ? e.target.value : o)) }))}
                  className="h-11 min-w-0 flex-1 bg-transparent px-1 font-bold outline-none"
                />
                {q.options.length > 2 && (
                  <Tool label={`Remove answer ${letter(i)}`} onClick={() => onChange((x) => ({ ...withoutOption(x, i), key: x.key }))}><X className="h-4 w-4" /></Tool>
                )}
              </div>
            );
          })}
          {q.options.length < 4 && (
            <button type="button" onClick={() => onChange((x) => ({ ...x, options: [...x.options, ''] }))} className="min-h-14 rounded-xl border-2 border-dashed border-white/20 font-bold text-white/70 hover:border-white/50 hover:text-white">
              Add answer
            </button>
          )}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
        <label className="flex items-center gap-3 font-bold">
          Time
          <select value={q.timeLimit} onChange={(e) => onChange((x) => ({ ...x, timeLimit: Number(e.target.value) }))} className={cn(FIELD, 'h-11 w-auto pr-3 [&>option]:bg-[#141414]')}>
            {[...new Set([...TIMES, q.timeLimit])].sort((a, b) => a - b).map((t) => <option key={t} value={t}>{t} seconds</option>)}
          </select>
        </label>
        <label className="flex items-center gap-3 font-bold">
          Double points
          <Switch checked={q.doublePoints ?? false} onCheckedChange={(on) => onChange((x) => ({ ...x, doublePoints: on }))} />
        </label>
      </div>
      <label htmlFor={`${id}-why`} className="mb-2 mt-5 block font-bold">Explanation <span className="font-normal text-white/60">(shown after the answer)</span></label>
      <input id={`${id}-why`} value={q.explanation ?? ''} maxLength={300} onChange={(e) => onChange((x) => ({ ...x, explanation: e.target.value }))} className={cn(FIELD, 'h-12')} />
    </section>
  );
}

function Tool({ label, onClick, children }: { label: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={!onClick} onClick={onClick} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-25">
      {children}
    </button>
  );
}
