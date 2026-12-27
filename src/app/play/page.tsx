'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Atom, BookOpen, Building2, Calculator, Car, Clapperboard, Cpu, Dices, Dribbble, Flag, Gamepad2, Globe, Goal, Landmark,
  Laugh, Lightbulb, Medal, Moon, Music, Palette, PawPrint, Scale, Shield, Sparkles, Star, Swords, Target, Trophy, Tv,
  UtensilsCrossed, type LucideIcon,
} from 'lucide-react';
import { fetchFromLibrary, getTopics, topicSize } from '@/lib/library';
import type { Level, LibraryTopic } from '@/lib/game/pick';
import { generateQuestions } from '@/lib/ai-client';
import { createQuiz } from '@/lib/firebase-service';
import { DEFAULT_SETTINGS } from '@/lib/game/scoring';
import type { NewQuestion } from '@/types/quiz';
import { cn } from '@/lib/utils';
import { GameButton } from '@/components/game/parts';
import { SoloGame } from '@/components/game/solo-game';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

interface Topic {
  name: string;
  /** Without a library topic, the AI writes the questions. */
  library?: LibraryTopic;
}

const ICONS: Record<string, LucideIcon> = {
  marvel: Shield, dc: Moon, movies: Clapperboard, tv: Tv, anime: Star, cartoons: Laugh, games: Gamepad2, music: Music, books: BookOpen,
  football: Goal, cricket: Target, basketball: Dribbble, tennis: Trophy, f1: Flag, olympics: Medal, sports: Trophy,
  general: Lightbulb, geography: Globe, history: Landmark, science: Atom, animals: PawPrint, mythology: Swords, art: Palette,
  food: UtensilsCrossed, politics: Scale, maths: Calculator, computers: Cpu, technology: Building2, vehicles: Car, boardgames: Dices,
};

const TINTS = ['group-hover:bg-primary group-hover:text-black', 'group-hover:bg-magenta group-hover:text-white', 'group-hover:bg-white group-hover:text-black'];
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
  const [solo, setSolo] = useState<{ topic: Topic; questions: NewQuestion[]; round: number } | null>(null);

  const loadTopics = () => {
    setTopicsError('');
    getTopics().then(setTopics, (err: Error) => setTopicsError(err.message));
  };
  useEffect(loadTopics, []);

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

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-12 text-white md:px-8">
      <h1 className="font-archivo text-4xl md:text-6xl">Pick a topic</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          openTyped();
        }}
        className="mt-8 rounded-3xl bg-[#0e0e0e] p-5 ring-1 ring-inset ring-primary/40 md:p-7"
      >
        <label htmlFor="custom-topic" className="flex items-center gap-2 text-lg font-bold">
          <Sparkles aria-hidden className="h-5 w-5 text-primary" /> Quiz me on anything
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            id="custom-topic"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            maxLength={120}
            placeholder="Volcanoes, 90s cartoons, Python basics"
            className="h-14 w-full min-w-0 rounded-xl sm:flex-1 bg-white px-5 text-lg text-black outline-none placeholder:text-black/50 focus-visible:ring-4 focus-visible:ring-primary"
          />
          <GameButton type="submit" size="lg" className="shrink-0" disabled={!custom.trim()}>Write my quiz</GameButton>
        </div>
      </form>

      {topicsError && (
        <div role="alert" className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-magenta p-5">
          <p className="font-bold">{topicsError}</p>
          <GameButton variant="secondary" onClick={loadTopics}>Try again</GameButton>
        </div>
      )}
      {!topics && !topicsError && (
        <div aria-label="Loading topics" className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => <div key={i} className="min-h-32 animate-pulse rounded-3xl bg-[#0e0e0e] md:min-h-36" />)}
        </div>
      )}
      {[...new Set(topics?.map((t) => t.group))].map((group) => (
        <section key={group} aria-labelledby={`group-${group}`} className="mt-10">
          <h2 id={`group-${group}`} className="font-archivo text-2xl md:text-3xl">{group}</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {topics!.filter((t) => t.group === group).map((t, i) => {
              const Icon = ICONS[t.id] ?? Sparkles;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => { setError(''); setTopic({ name: t.name, library: t }); }}
                    className="group flex h-full min-h-32 w-full flex-col justify-between gap-5 rounded-3xl bg-[#0e0e0e] p-4 text-left ring-1 ring-inset ring-white/10 transition hover:ring-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary md:min-h-36 md:p-5"
                  >
                    <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 transition-colors', TINTS[i % 3])}>
                      <Icon aria-hidden className="h-6 w-6" />
                    </span>
                    <span>
                      <span className="block text-lg font-bold leading-tight">{t.name}</span>
                      <span className="mt-1 block text-sm text-white/60">{topicSize(t).toLocaleString('en')} questions</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {topics && (
        <p className="mt-12 max-w-2xl text-sm text-white/60">
          Questions are built from <a className="underline hover:text-white" href="https://www.wikidata.org">Wikidata</a> (CC0) and{' '}
          <a className="underline hover:text-white" href="https://opentdb.com">Open Trivia DB</a> (
          <a className="underline hover:text-white" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>). QuizWhiz is not
          affiliated with or endorsed by the owners of the films, series, games, teams or brands mentioned.
        </p>
      )}

      <Dialog open={!!topic} onOpenChange={(open) => !open && !busy && setTopic(null)}>
        <DialogContent className="max-w-md rounded-3xl border-white/10 bg-[#0e0e0e] font-display p-6 text-white">
          <DialogTitle className="break-words pr-6 font-archivo text-2xl font-normal leading-tight">{topic?.name}</DialogTitle>
          <DialogDescription className="text-white/60">
            {topic?.library ? `${topicSize(topic.library).toLocaleString('en')} questions to draw from.` : 'Questions are written by AI, so check anything that surprises you.'}
          </DialogDescription>
          <Choice label="Difficulty" options={LEVELS} value={level} onChange={setLevel} />
          <Choice label="Questions" options={COUNTS} value={count} onChange={setCount} />
          {error && <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">{error}</p>}
          <div className="grid gap-4 pt-2">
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

function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{label}</legend>
      <div className={cn('grid gap-2', options.length === 4 ? 'grid-cols-4' : 'grid-cols-3')}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn('min-h-12 rounded-xl font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', o.value === value ? 'bg-primary text-black' : 'bg-white/10 hover:bg-white/20')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
