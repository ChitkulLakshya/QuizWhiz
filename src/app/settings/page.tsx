'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteUser, signOut, updateProfile, type User } from 'firebase/auth';
import { auth } from '@/firebase';
import { sendSupportEmail } from '@/app/actions/auth-actions';
import { deleteQuiz, getMyQuizzes } from '@/lib/firebase-service';
import { getPreference, setPreference } from '@/lib/preferences';
import { useUser } from '@/hooks/use-user';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { GameButton, GameLink, Loading, Panel } from '@/components/game/parts';

const FIELD = 'mt-2 w-full rounded-xl bg-white/[0.07] px-4 font-normal outline-none ring-1 ring-inset ring-white/15 focus-visible:ring-2 focus-visible:ring-primary [&>option]:bg-[#141414]';
/** Firebase refuses to delete an account that signed in longer ago than this. */
const RECENT_LOGIN_MS = 4 * 60 * 1000;

export default function SettingsPage() {
  const user = useUser();
  if (user === undefined) return <Loading />;
  const account = user && !user.isAnonymous ? user : null;
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-12 text-white md:px-8">
      <h1 className="font-archivo text-4xl md:text-6xl">Settings</h1>
      <div className="mt-8 grid items-start gap-6 md:grid-cols-2">
        <div className="space-y-6">
          {account ? (
            <Account user={account} />
          ) : (
            <Panel title="You're playing as a guest">
              <p className="mb-5 text-white/70">Sign in to save quizzes and see reports on any device.</p>
              <GameLink href="/login?redirect=/settings">Sign in</GameLink>
            </Panel>
          )}
          <Preferences />
        </div>
        <div className="space-y-6">
          <Support user={account} />
          {account && <DeleteAccount user={account} />}
        </div>
      </div>
      <nav aria-label="More" className="mt-10 flex flex-wrap gap-6 text-white/60">
        <Link href="/downloads/coming-soon" className="hover:text-white">Desktop apps</Link>
        <Link href="/privacy" className="hover:text-white">Privacy</Link>
        <Link href="/terms" className="hover:text-white">Terms</Link>
      </nav>
    </main>
  );
}

function Account({ user }: { user: User }) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(user.displayName ?? '');
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(user, { displayName: name.trim() });
      toast({ title: 'Name saved' });
    } catch (error) {
      console.error('Profile update failed', error);
      toast({ variant: 'destructive', title: "Your name didn't save", description: 'Check your connection and try again.' });
    }
    setSaving(false);
  };
  return (
    <Panel title="Account">
      <p className="break-words text-white/70">{user.email}</p>
      <form onSubmit={save} className="mt-4">
        <label className="block font-bold">
          Your name
          <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} className={`${FIELD} h-12`} />
        </label>
        <div className="mt-5 flex gap-3">
          <GameButton type="submit" disabled={saving || !name.trim()}>Save name</GameButton>
          <GameButton variant="dark" onClick={() => signOut(auth).then(() => router.push('/'))}>Sign out</GameButton>
        </div>
      </form>
    </Panel>
  );
}

function Preferences() {
  const [sound, setSound] = useState(true);
  const [haptics, setHaptics] = useState(true);
  useEffect(() => {
    setSound(getPreference('sound'));
    setHaptics(getPreference('haptics'));
  }, []);
  return (
    <Panel title="On this device">
      <div className="space-y-5">
        <label className="flex items-center justify-between gap-4 font-bold">
          Sound effects
          <Switch checked={sound} onCheckedChange={(on) => { setSound(on); setPreference('sound', on); }} />
        </label>
        <label className="flex items-center justify-between gap-4 font-bold">
          <span>Vibration<span className="block font-normal text-white/60">On phones that support it</span></span>
          <Switch checked={haptics} onCheckedChange={(on) => { setHaptics(on); setPreference('haptics', on); }} />
        </label>
      </div>
    </Panel>
  );
}

function Support({ user }: { user: User | null }) {
  const [category, setCategory] = useState('General question');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  if (!user) {
    return (
      <Panel title="Contact support">
        <p className="mb-5 text-white/70">Sign in first so we know where to reply.</p>
        <GameLink href="/login?redirect=/settings" variant="dark">Sign in</GameLink>
      </Panel>
    );
  }
  if (state === 'sent') {
    return <Panel title="Message sent"><p className="text-white/70">We'll reply to {user.email}.</p></Panel>;
  }
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    const result = await sendSupportEmail({ name: user.displayName || user.email!.split('@')[0], email: user.email!, category, subject: subject.trim(), message: message.trim() });
    setState(result.success ? 'sent' : 'failed');
  };
  return (
    <Panel title="Contact support">
      <form onSubmit={send} className="space-y-4">
        <label className="block font-bold">
          About
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${FIELD} h-12`}>
            {['General question', 'Something is broken', 'Feature idea', 'My account'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="block font-bold">
          Subject
          <input required maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} className={`${FIELD} h-12`} />
        </label>
        <label className="block font-bold">
          Message
          <textarea required maxLength={1000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={`${FIELD} py-3`} />
        </label>
        {state === 'failed' && <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">Your message didn't send. Please try again.</p>}
        <p className="text-sm text-white/60">We'll reply to {user.email}.</p>
        <GameButton type="submit" disabled={state === 'sending' || !subject.trim() || !message.trim()}>{state === 'sending' ? 'Sending...' : 'Send message'}</GameButton>
      </form>
    </Panel>
  );
}

function DeleteAccount({ user }: { user: User }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    // Check before deleting quizzes, or a refusal would leave the account empty.
    if (Date.now() - Date.parse(user.metadata.lastSignInTime ?? '') > RECENT_LOGIN_MS) {
      setError('For your security, sign out, sign in again and then delete your account.');
      return;
    }
    setBusy(true);
    try {
      for (const quiz of await getMyQuizzes(user.uid)) await deleteQuiz(quiz.id);
      await deleteUser(user);
      router.push('/');
    } catch (err) {
      console.error('Account deletion failed', err);
      setError("Your account wasn't fully deleted. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <Panel title="Delete account">
      <p className="text-white/70">Deletes your account and every quiz and result in it. This can't be undone.</p>
      {open ? (
        <form onSubmit={remove} className="mt-4 space-y-4">
          <label className="block font-bold">
            Type {user.email} to confirm
            <input autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={`${FIELD} h-12`} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">{error}</p>}
          <div className="flex gap-3">
            <GameButton type="submit" variant="secondary" disabled={busy || typed.trim().toLowerCase() !== user.email?.toLowerCase()}>{busy ? 'Deleting...' : 'Delete everything'}</GameButton>
            <GameButton variant="dark" disabled={busy} onClick={() => setOpen(false)}>Keep my account</GameButton>
          </div>
        </form>
      ) : (
        <GameButton variant="dark" className="mt-5" onClick={() => setOpen(true)}>Delete account</GameButton>
      )}
    </Panel>
  );
}
