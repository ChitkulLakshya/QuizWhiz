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
import { ErrorNote, FIELD as INPUT, GameButton, GameLink, Loading, PAGE_TITLE, SplitPanel } from '@/components/game/parts';

const FIELD = `${INPUT} mt-2`;
/** Firebase refuses to delete an account that signed in longer ago than this. */
const RECENT_LOGIN_MS = 4 * 60 * 1000;

export default function SettingsPage() {
  const user = useUser();
  if (user === undefined) return <Loading />;
  const account = user && !user.isAnonymous ? user : null;
  return (
    <main className="mx-auto w-full max-w-[90rem] px-5 pb-12 pt-4 text-white lg:px-8 lg:pt-16">
      <h1 className={`${PAGE_TITLE} mb-8 lg:mb-16`}>Settings</h1>
      {account ? (
        <Account user={account} />
      ) : (
        <SplitPanel title="You're playing as a guest">
          <p className="mb-5 text-white/60">Sign in to save quizzes and see reports on any device.</p>
          <GameLink href="/login?redirect=/settings">Sign in</GameLink>
        </SplitPanel>
      )}
      <Preferences />
      <Support user={account} />
      {account && <DeleteAccount user={account} />}
      <nav aria-label="More" className="flex flex-wrap gap-6 border-t border-white/10 pt-8 text-white/60">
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
    <SplitPanel title="Account">
      <p className="break-words text-white/60">{user.email}</p>
      <form onSubmit={save} className="mt-4">
        <label className="block font-medium">
          Your name
          <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} className={`${FIELD} h-12`} />
        </label>
        <div className="mt-5 flex gap-3">
          <GameButton type="submit" disabled={saving || !name.trim()}>Save name</GameButton>
          <GameButton variant="dark" onClick={() => signOut(auth).then(() => router.push('/'))}>Sign out</GameButton>
        </div>
      </form>
    </SplitPanel>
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
    <SplitPanel title="On this device">
      <div className="space-y-5">
        <label className="flex items-center justify-between gap-4 font-medium">
          Sound effects
          <Switch checked={sound} onCheckedChange={(on) => { setSound(on); setPreference('sound', on); }} />
        </label>
        <label className="flex items-center justify-between gap-4 font-medium">
          <span>Vibration<span className="block text-white/60">On phones that support it</span></span>
          <Switch checked={haptics} onCheckedChange={(on) => { setHaptics(on); setPreference('haptics', on); }} />
        </label>
      </div>
    </SplitPanel>
  );
}

function Support({ user }: { user: User | null }) {
  const [category, setCategory] = useState('General question');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  if (!user) {
    return (
      <SplitPanel title="Contact support">
        <p className="mb-5 text-white/60">Sign in first so we know where to reply.</p>
        <GameLink href="/login?redirect=/settings" variant="dark">Sign in</GameLink>
      </SplitPanel>
    );
  }
  if (state === 'sent') {
    return <SplitPanel title="Message sent"><p className="text-white/60">We'll reply to {user.email}.</p></SplitPanel>;
  }
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    const result = await sendSupportEmail({ name: user.displayName || user.email!.split('@')[0], email: user.email!, category, subject: subject.trim(), message: message.trim() });
    setState(result.success ? 'sent' : 'failed');
  };
  return (
    <SplitPanel title="Contact support">
      <form onSubmit={send} className="space-y-4">
        <label className="block font-medium">
          About
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${FIELD} h-12`}>
            {['General question', 'Something is broken', 'Feature idea', 'My account'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="block font-medium">
          Subject
          <input required maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} className={`${FIELD} h-12`} />
        </label>
        <label className="block font-medium">
          Message
          <textarea required maxLength={1000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={`${FIELD} py-3`} />
        </label>
        {state === 'failed' && <ErrorNote>Your message didn't send. Please try again.</ErrorNote>}
        <p className="text-sm text-white/60">We'll reply to {user.email}.</p>
        <GameButton type="submit" disabled={state === 'sending' || !subject.trim() || !message.trim()}>{state === 'sending' ? 'Sending...' : 'Send message'}</GameButton>
      </form>
    </SplitPanel>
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
    <SplitPanel title="Delete account">
      <p className="text-white/60">Deletes your account and every quiz and result in it. This can't be undone.</p>
      {open ? (
        <form onSubmit={remove} className="mt-4 space-y-4">
          <label className="block font-medium">
            Type {user.email} to confirm
            <input autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={`${FIELD} h-12`} />
          </label>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="flex gap-3">
            <GameButton type="submit" variant="secondary" disabled={busy || typed.trim().toLowerCase() !== user.email?.toLowerCase()}>{busy ? 'Deleting...' : 'Delete everything'}</GameButton>
            <GameButton variant="dark" disabled={busy} onClick={() => setOpen(false)}>Keep my account</GameButton>
          </div>
        </form>
      ) : (
        <GameButton variant="dark" className="mt-5" onClick={() => setOpen(true)}>Delete account</GameButton>
      )}
    </SplitPanel>
  );
}
