'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, type User } from 'firebase/auth';
import { BarChart3, Pencil, Search, Trash2 } from 'lucide-react';
import { auth } from '@/firebase';
import { deleteQuiz, getMyQuizzes } from '@/lib/firebase-service';
import { useToast } from '@/hooks/use-toast';
import type { Quiz } from '@/types/quiz';
import { RequireHost } from '@/components/require-host';
import { FIELD, FullScreenMessage, GameButton, GameLink, Loading, PAGE_TITLE } from '@/components/game/parts';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const STATUS: Record<Quiz['status'], { label: string; action: string; className: string }> = {
  draft: { label: 'Ready to host', action: 'Host', className: 'text-white/60' },
  lobby: { label: 'Lobby open', action: 'Open lobby', className: 'text-primary' },
  active: { label: 'Live now', action: 'Return to game', className: 'text-primary' },
  completed: { label: 'Finished', action: 'See results', className: 'text-white/60' },
};

const ICON_BUTTON = 'flex h-11 w-11 items-center justify-center rounded-full text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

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
      <FullScreenMessage title="Your quizzes didn't load">
        <GameButton size="lg" onClick={() => window.location.reload()}>Try again</GameButton>
      </FullScreenMessage>
    );
  }
  if (!quizzes) return <Loading label="Loading your quizzes" />;

  const term = search.trim().toLowerCase();
  const shown = quizzes.filter((q) => !term || q.title.toLowerCase().includes(term) || q.code?.includes(term));

  return (
    <main className="mx-auto w-full max-w-[90rem] px-5 pb-28 pt-4 text-white lg:px-8 lg:pb-16 lg:pt-16">
      <div className="flex items-end justify-between gap-5">
        <div>
          <h1 className={PAGE_TITLE}>Your quizzes</h1>
          <p className="mt-2 text-white/60">
            {user.displayName || user.email}.{' '}
            <button onClick={() => signOut(auth).then(() => router.push('/'))} className="min-h-11 underline underline-offset-4 hover:text-white">Sign out</button>
          </p>
        </div>
        {quizzes.length > 0 && <GameLink href="/host/create" size="lg" className="hidden md:inline-flex">New quiz</GameLink>}
      </div>

      {quizzes.length === 0 ? (
        <section className="mt-12 max-w-xl lg:mt-24">
          <h2 className="text-2xl font-medium tracking-tight lg:text-4xl">Make your first quiz</h2>
          <p className="mt-3 text-lg text-white/60">Write a few questions, or paste your notes and let the AI draft them. You'll get a code to share as soon as you host.</p>
          <GameLink href="/host/create" size="lg" arrow className="mt-8">Create a quiz</GameLink>
        </section>
      ) : (
        <>
          <div className="relative mt-6 lg:mt-12">
            <Search aria-hidden className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/60" />
            <input type="search" aria-label="Search your quizzes" placeholder="Search by title or code" value={search} onChange={(e) => setSearch(e.target.value)} className={`${FIELD} h-14 pl-14`} />
          </div>
          {shown.length === 0 && <p className="mt-10 text-lg text-white/60">No quiz matches "{search}".</p>}
          <ul className="mt-4 divide-y divide-white/10">
            {shown.map((quiz) => {
              const status = STATUS[quiz.status] ?? STATUS.draft;
              const played = quiz.status === 'completed' || quiz.status === 'active';
              return (
                <li key={quiz.id} className="flex flex-col gap-3 py-5 md:flex-row md:items-center md:gap-8">
                  <div className="min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center md:gap-8">
                    <h2 className="break-words text-xl font-medium tracking-tight">{quiz.title}</h2>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-white/60 md:mt-0">
                      <span className={status.className}>{status.label}</span>
                      {quiz.questionCount !== undefined && <span>{quiz.questionCount} {quiz.questionCount === 1 ? 'question' : 'questions'}</span>}
                      <span className="tabular-nums"><span className="sr-only">Code </span>{quiz.code.slice(0, 3)} {quiz.code.slice(3)}</span>
                    </p>
                  </div>
                  <div className="-ml-3 flex items-center md:ml-0 md:w-72 md:justify-end">
                    {quiz.status !== 'active' && <RowLink href={`/host/create?quizId=${quiz.id}`} label={`Edit ${quiz.title}`}><Pencil className="h-4 w-4" /></RowLink>}
                    {played && <RowLink href={`/host/report?quizId=${quiz.id}`} label={`Report for ${quiz.title}`}><BarChart3 className="h-4 w-4" /></RowLink>}
                    <button aria-label={`Delete ${quiz.title}`} title="Delete" onClick={() => setDeleting(quiz)} className={ICON_BUTTON}><Trash2 className="h-4 w-4" /></button>
                    <GameLink href={`/play/game?quizId=${quiz.id}`} variant="secondary" className="ml-auto min-w-36 md:ml-4">{status.action}</GameLink>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] bg-background px-5 pb-3 pt-3 md:hidden">
            <GameLink href="/host/create" size="lg" className="w-full">New quiz</GameLink>
          </div>
        </>
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-medium tracking-tight">Delete "{deleting?.title}"?</AlertDialogTitle>
            <AlertDialogDescription className="text-base text-white/70">Its questions, players and results are deleted too. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3">
            <AlertDialogCancel className="min-h-12 rounded-full border-0 bg-white/10 text-base hover:bg-white/20">Keep quiz</AlertDialogCancel>
            <AlertDialogAction className="min-h-12 rounded-full bg-magenta text-base text-white hover:bg-magenta hover:brightness-110" onClick={() => deleting && remove(deleting)}>Delete quiz</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function RowLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return <Link href={href} aria-label={label} title={label.split(' ')[0]} className={ICON_BUTTON}>{children}</Link>;
}
