'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, type User } from 'firebase/auth';
import { BarChart3, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { auth } from '@/firebase';
import { deleteQuiz, getMyQuizzes } from '@/lib/firebase-service';
import { useToast } from '@/hooks/use-toast';
import type { Quiz } from '@/types/quiz';
import { RequireHost } from '@/components/require-host';
import { GameButton, GameLink, Loading } from '@/components/game/parts';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const STATUS: Record<Quiz['status'], { label: string; action: string; className: string }> = {
  draft: { label: 'Ready to host', action: 'Host', className: 'bg-white/10 text-white' },
  lobby: { label: 'Lobby open', action: 'Open lobby', className: 'bg-magenta text-white' },
  active: { label: 'Live now', action: 'Return to game', className: 'bg-magenta text-white' },
  completed: { label: 'Finished', action: 'See results', className: 'bg-white/10 text-white' },
};

export default function DashboardPage() {
  return <RequireHost>{(user) => <Dashboard user={user} />}</RequireHost>;
}

function Dashboard({ user }: { user: User }) {
  const router = useRouter();
  const { toast } = useToast();
  const [quizzes, setQuizzes] = useState<Quiz[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<Quiz | null>(null);

  useEffect(() => {
    getMyQuizzes(user.uid).then(setQuizzes, (error) => {
      console.error('Could not load quizzes', error);
      setFailed(true);
    });
  }, [user.uid]);

  const remove = async (quiz: Quiz) => {
    setDeleting(null);
    try {
      await deleteQuiz(quiz.id);
      setQuizzes((all) => all?.filter((q) => q.id !== quiz.id) ?? null);
      toast({ title: 'Quiz deleted' });
    } catch (error) {
      console.error('Delete failed', error);
      toast({ variant: 'destructive', title: "The quiz wasn't deleted", description: 'Check your connection and try again.' });
    }
  };

  if (failed) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center text-white">
        <h1 className="font-archivo text-3xl">Your quizzes didn't load</h1>
        <GameButton size="lg" className="mt-6" onClick={() => window.location.reload()}>Try again</GameButton>
      </main>
    );
  }
  if (!quizzes) return <Loading label="Loading your quizzes" />;

  const term = search.trim().toLowerCase();
  const shown = quizzes.filter((q) => !term || q.title.toLowerCase().includes(term) || q.code?.includes(term));

  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-12 text-white md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="font-archivo text-4xl md:text-6xl">Your quizzes</h1>
          <p className="mt-2 text-white/60">
            Signed in as {user.displayName || user.email}.{' '}
            <button onClick={() => signOut(auth).then(() => router.push('/'))} className="font-bold text-white underline underline-offset-4 hover:text-primary">Sign out</button>
          </p>
        </div>
        <GameLink href="/host/create" size="lg"><Plus aria-hidden className="h-5 w-5" /> New quiz</GameLink>
      </div>

      {quizzes.length === 0 ? (
        <section className="mt-10 rounded-3xl bg-primary p-8 text-black md:p-12">
          <h2 className="font-archivo text-3xl md:text-4xl">Make your first quiz</h2>
          <p className="mt-3 max-w-prose text-lg">Write a few questions, or paste your notes and let the AI draft them. You'll get a code to share as soon as you host.</p>
          <GameLink href="/host/create" size="lg" variant="dark" className="mt-7">Create a quiz</GameLink>
        </section>
      ) : (
        <>
          <div className="relative mt-8 max-w-md">
            <Search aria-hidden className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/60" />
            <input type="search" aria-label="Search your quizzes" placeholder="Search by title or code" value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 w-full rounded-xl bg-white/[0.07] pl-12 pr-4 outline-none ring-1 ring-inset ring-white/15 placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-primary" />
          </div>
          {shown.length === 0 && <p className="mt-10 text-lg text-white/60">No quiz matches "{search}".</p>}
          <ul className="mt-6 space-y-3">
            {shown.map((quiz) => {
              const status = STATUS[quiz.status] ?? STATUS.draft;
              const played = quiz.status === 'completed' || quiz.status === 'active';
              return (
                <li key={quiz.id} className="flex flex-col gap-4 rounded-3xl bg-[#0e0e0e] p-5 ring-1 ring-inset ring-white/10 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-xl font-bold">{quiz.title}</h2>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-white/60">
                      <span className={`rounded-lg px-2.5 py-1 text-sm font-bold ${status.className}`}>{status.label}</span>
                      {quiz.questionCount !== undefined && <span>{quiz.questionCount} {quiz.questionCount === 1 ? 'question' : 'questions'}</span>}
                      <span>Code <span className="font-mono font-bold text-white">{quiz.code}</span></span>
                      {quiz.createdAt > 0 && <span>{new Date(quiz.createdAt).toLocaleDateString()}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {quiz.status !== 'active' && <RowLink href={`/host/create?quizId=${quiz.id}`} label={`Edit ${quiz.title}`}><Pencil className="h-5 w-5" /></RowLink>}
                    {played && <RowLink href={`/host/report?quizId=${quiz.id}`} label={`Report for ${quiz.title}`}><BarChart3 className="h-5 w-5" /></RowLink>}
                    <button aria-label={`Delete ${quiz.title}`} title="Delete" onClick={() => setDeleting(quiz)} className="flex h-11 w-11 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white"><Trash2 className="h-5 w-5" /></button>
                    <GameLink href={`/play/game?quizId=${quiz.id}`} className="ml-auto min-w-32">{status.action}</GameLink>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="font-display rounded-3xl border-white/10 bg-[#0e0e0e] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">Delete "{deleting?.title}"?</AlertDialogTitle>
            <AlertDialogDescription className="text-base text-white/70">Its questions, players and results are deleted too. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3">
            <AlertDialogCancel className="min-h-11 rounded-xl">Keep quiz</AlertDialogCancel>
            <AlertDialogAction className="min-h-11 rounded-xl bg-magenta text-white hover:bg-magenta hover:brightness-110" onClick={() => deleting && remove(deleting)}>Delete quiz</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function RowLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return <Link href={href} aria-label={label} title={label.split(' ')[0]} className="flex h-11 w-11 items-center justify-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white">{children}</Link>;
}
