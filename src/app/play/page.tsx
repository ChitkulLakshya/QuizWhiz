'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { fetchFromLibrary, getTopics, topicSize } from '@/lib/library';
import type { Level, LibraryTopic } from '@/lib/game/pick';
import { generateQuestions } from '@/lib/ai-client';
import { createQuiz } from '@/lib/firebase-service';
import { DEFAULT_SETTINGS } from '@/lib/game/scoring';
import type { NewQuestion } from '@/types/quiz';
import { cn } from '@/lib/utils';
import { ErrorNote, FIELD, GameButton, PAGE_TITLE, Segmented } from '@/components/game/parts';
import { SoloGame } from '@/components/game/solo-game';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

interface Topic {
  name: string;
  /** Without a library topic, the AI writes the questions. */
  library?: LibraryTopic;
}

const LEVELS: { value: Level; label: string }[] = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];
const COUNTS = [5, 10, 15].map((n) => ({ value: n, label: String(n) }));

export default function PlayPage() {
  const router = useRouter();
  const [custom, setCustom] = useState('');
  const [topic, setTopic] = useState<Topic | null>(null);
  const [level, setLevel] = useState<Level>('mixed');
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState<'solo' | 'live' | null>(null);
  const [error, setError] = useState('');
  const [topics, setTopics] = useState<LibraryTopic[] | null>(null);
  const [topicsError, setTopicsError] = useState('');
  const [group, setGroup] = useState('All');
  const [solo, setSolo] = useState<{ topic: Topic; questions: NewQuestion[]; round: number } | null>(null);

  const loadTopics = () => {
    setTopicsError('');
    getTopics().then(setTopics, (err: Error) => setTopicsError(err.message));
  };
  useEffect(loadTopics, []);

  // The home page links straight to a topic: /play?topic=marvel
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('topic');
    const library = topics?.find((t) => t.id === id);
    if (!library) return;
    setTopic({ name: library.name, library });
    window.history.replaceState(null, '', window.location.pathname);
  }, [topics]);

  const load = (t: Topic) =>
    t.library
      ? fetchFromLibrary(t.library, count, level)
      : generateQuestions({ topic: t.name, difficulty: level === 'mixed' ? 'medium' : level, count });

  /** "marvel" should open the ready-made topic instead of asking the AI. */
  const openTyped = () => {
    const name = custom.trim();
    if (!name) return;
    const library = topics?.find((t) => [t.name.toLowerCase(), t.id].includes(name.toLowerCase()));
    setError('');
    setTopic({ name: library?.name ?? name, library });
  };

  const start = async (t: Topic, mode: 'solo' | 'live') => {
    setBusy(mode);
    setError('');
    try {
      const questions = await load(t);
      if (mode === 'solo') {
        setSolo((s) => ({ topic: t, questions, round: (s?.round ?? 0) + 1 }));
        setTopic(null);
      } else {
        const id = await createQuiz({
          title: t.name,
          description: '',
          settings: DEFAULT_SETTINGS,
          questions,
          source: t.library ? 'api' : 'ai',
        });
        router.push(`/play/game?quizId=${id}`);
        return; // Keep the dialog busy until the game opens.
      }
    } catch (err) {
      console.error('Could not start', err);
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setTopic(t);
      setSolo(null);
    }
    setBusy(null);
  };

  if (solo) {
    return (
      <SoloGame
        key={solo.round}
        title={solo.topic.name}
        questions={solo.questions}
        onExit={() => setSolo(null)}
        onAgain={() => { setTopic(solo.topic); setSolo(null); }}
      />
    );
  }

  const groups = [...new Set(topics?.map((t) => t.group))];
  const shownGroups = group === 'All' ? groups : [group];

  return (
    <main className="mx-auto w-full max-w-[90rem] px-5 pb-12 pt-4 text-white lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24 lg:px-8 lg:pt-16">
      <div className="lg:sticky lg:top-32 lg:self-start">
        <h1 className={PAGE_TITLE}>Pick a topic</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            openTyped();
          }}
          className="relative mt-6 lg:mt-10"
        >
          <label htmlFor="custom-topic" className="mb-2 block text-white/60">Quiz me on anything</label>
          <input
            id="custom-topic"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            maxLength={120}
            placeholder="Volcanoes, 90s cartoons"
            className={cn(FIELD, 'h-16 pr-20 text-lg')}
          />
          <button type="submit" aria-label="Write my quiz" title="Write my quiz" disabled={!custom.trim()} className="absolute bottom-2 right-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-black transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:bg-transparent disabled:text-white/40">
            <ArrowRight aria-hidden className="h-5 w-5" />
          </button>
        </form>
        {groups.length > 0 && (
          <div role="group" aria-label="Show topics from" className="scrollbar-hide -mx-5 mt-6 flex gap-6 overflow-x-auto px-5 lg:mx-0 lg:mt-12 lg:flex-col lg:gap-1 lg:px-0">
            {['All', ...groups].map((g) => (
              <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} className={cn('min-h-11 shrink-0 rounded-lg text-left text-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary', g === group ? 'text-primary' : 'text-white/60 hover:text-white')}>
                {g}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 lg:mt-0">
        {topicsError && (
          <div className="space-y-4 border-t border-white/10 pt-6">
            <p role="alert" className="text-xl font-medium">{topicsError}</p>
            <GameButton onClick={loadTopics}>Try again</GameButton>
          </div>
        )}
        {!topics && !topicsError && (
          <div role="status" aria-label="Loading topics" className="divide-y divide-white/10">
            {Array.from({ length: 9 }, (_, i) => <div key={i} className="flex h-16 items-center lg:h-20"><span className="h-5 w-40 rounded-full bg-white/10 motion-safe:animate-pulse" /></div>)}
          </div>
        )}
        {shownGroups.map((g) => (
          <section key={g} aria-label={g} className="mb-10 motion-safe:animate-in motion-safe:fade-in lg:mb-16">
            {group === 'All' && <h2 className="pb-2 pt-4 text-white/60 lg:pt-0">{g}</h2>}
            <ul className="divide-y divide-white/10">
              {topics?.filter((t) => t.group === g).map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => { setError(''); setTopic({ name: t.name, library: t }); }}
                    className="group flex min-h-16 w-full items-center justify-between gap-4 text-left transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:min-h-20"
                  >
                    <span className="text-xl font-medium tracking-tight transition-transform duration-300 lg:text-3xl lg:group-hover:translate-x-3">{t.name}</span>
                    <span className="shrink-0 tabular-nums text-white/60"><span className="sr-only">, </span>{topicSize(t).toLocaleString('en')}<span className="sr-only"> questions</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {topics && (
          <p className="max-w-xl text-sm text-white/60">
            Questions are built from <a className="underline hover:text-white" href="https://www.wikidata.org">Wikidata</a> (CC0) and{' '}
            <a className="underline hover:text-white" href="https://opentdb.com">Open Trivia DB</a> (
            <a className="underline hover:text-white" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>). Developer questions are our own. QuizWhiz is not
            affiliated with or endorsed by the owners of the films, series, games, teams or brands mentioned.
          </p>
        )}
      </div>

      <Dialog open={!!topic} onOpenChange={(open) => !open && !busy && setTopic(null)}>
        <DialogContent className="md:max-w-md">
          <div>
            <DialogTitle className="break-words pr-8 text-3xl font-medium leading-tight tracking-tight">{topic?.name}</DialogTitle>
            <DialogDescription className="mt-1 text-base text-white/60">
              {topic?.library ? `${topicSize(topic.library).toLocaleString('en')} questions to draw from.` : 'Questions are written by AI, so check anything that surprises you.'}
            </DialogDescription>
          </div>
          <Segmented label="Difficulty" options={LEVELS} value={level} onChange={setLevel} />
          <Segmented label="Questions" options={COUNTS} value={count} onChange={setCount} />
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="grid gap-3 pt-2">
            <GameButton size="lg" disabled={!!busy} onClick={() => start(topic!, 'solo')}>
              {busy === 'solo' ? 'Getting questions...' : 'Practise alone'}
            </GameButton>
            <GameButton size="lg" variant="secondary" disabled={!!busy} onClick={() => start(topic!, 'live')}>
              {busy === 'live' ? 'Opening a game...' : 'Play with friends'}
            </GameButton>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
