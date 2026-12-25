'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FirebaseError } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  linkWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '@/firebase';
import { logNewUser, sendOtp, sendWelcomeEmailAction } from '@/app/actions/auth-actions';
import { useUser } from '@/hooks/use-user';
import { GameButton, Loading } from '@/components/game/parts';

const ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don\'t match.',
  'auth/user-not-found': 'No account uses that email.',
  'auth/wrong-password': 'That email and password don\'t match.',
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/credential-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/weak-password': 'Use at least 6 characters for your password.',
  'auth/invalid-email': "That email address doesn't look right.",
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': "Couldn't connect. Check your internet and try again.",
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/unauthorized-domain': "Google sign-in isn't enabled for this web address.",
};
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];
const FIELD = 'mt-2 h-14 w-full rounded-xl bg-white px-5 text-lg font-normal text-black outline-none focus-visible:ring-4 focus-visible:ring-primary';

const describe = (error: unknown) =>
  (error instanceof FirebaseError && ERRORS[error.code]) || 'Something went wrong. Please try again.';

/** Only paths on this site, so a crafted link can't send people elsewhere. */
const safePath = (path: string | null) => (path && /^\/(?![/\\])/.test(path) ? path : '/admin');

export default function LoginClient() {
  const router = useRouter();
  const redirectTo = safePath(useSearchParams().get('redirect'));
  const user = useUser();
  const [mode, setMode] = useState<'login' | 'signup' | 'code'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sentCode, setSentCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Guests are signed in anonymously and still need this page.
  const signedIn = !!user && !user.isAnonymous;
  useEffect(() => {
    if (signedIn) router.replace(redirectTo);
  }, [signedIn, redirectTo, router]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (err) {
      if (!(err instanceof FirebaseError && CANCELLED.includes(err.code))) {
        console.error('Sign-in failed', err);
        setError(err instanceof FirebaseError ? describe(err) : err instanceof Error ? err.message : describe(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const login = () => run(async () => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  });

  const google = () => run(async () => {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    if (getAdditionalUserInfo(result)?.isNewUser && result.user.email) {
      logNewUser({ name: result.user.displayName || result.user.email.split('@')[0], email: result.user.email });
    }
  });

  const requestCode = () => run(async () => {
    if (password.length < 6) throw new Error(ERRORS['auth/weak-password']);
    const next = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    if (process.env.NEXT_PUBLIC_ELECTRON_BUILD === 'true' || /Electron/i.test(navigator.userAgent)) {
      // The standalone app has no mail server.
      window.alert(`Your QuizWhiz code is ${next}`);
    } else {
      const sent = await sendOtp(email.trim(), next);
      if (!sent.success) throw new Error("Couldn't send the code. Check the address and try again.");
    }
    setSentCode(next);
    setCode('');
    setMode('code');
  });

  const signUp = () => run(async () => {
    if (code !== sentCode) throw new Error("That code isn't right. Check the latest email.");
    const address = email.trim();
    // A guest who signs up keeps the games they have already made.
    const guest = auth.currentUser?.isAnonymous ? auth.currentUser : null;
    const { user: created } = guest
      ? await linkWithCredential(guest, EmailAuthProvider.credential(address, password))
      : await createUserWithEmailAndPassword(auth, address, password);
    const name = address.split('@')[0];
    if (created.email) {
      logNewUser({ name, email: created.email });
      sendWelcomeEmailAction(created.email, name);
    }
    router.replace(redirectTo);
  });

  const resetPassword = () => run(async () => {
    if (!email.trim()) throw new Error('Enter your email first, then choose "Forgot password".');
    await sendPasswordResetEmail(auth, email.trim());
    setNotice('If that email has an account, a reset link is on its way.');
  });

  if (user === undefined || signedIn) return <Loading />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') login();
    else if (mode === 'signup') requestCode();
    else signUp();
  };

  return (
    <main className="mx-auto grid min-h-[75dvh] w-full max-w-6xl items-center gap-12 px-6 pb-12 text-white md:px-8 lg:grid-cols-2">
      <div className="hidden rounded-3xl bg-primary p-12 text-black lg:flex lg:min-h-[34rem] lg:flex-col lg:justify-end">
        <p className="text-balance font-archivo text-6xl leading-[0.95]">Your quiz, on every phone in the room</p>
        <p className="mt-5 max-w-sm text-lg">Write it once, share a six-digit code and watch the scores come in.</p>
      </div>
      <form onSubmit={submit} className="mx-auto w-full max-w-md space-y-5">
        <h1 className="font-archivo text-4xl">{mode === 'login' ? 'Sign in to host' : mode === 'signup' ? 'Create your account' : 'Check your email'}</h1>
        {mode === 'code' ? (
          <>
            <p className="text-white/70">We sent a 6-digit code to {email}.</p>
            <label className="block font-bold">
              Code
              <input inputMode="numeric" autoComplete="one-time-code" autoFocus required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className={`${FIELD} text-center font-archivo text-3xl tracking-[0.2em]`} />
            </label>
          </>
        ) : (
          <>
            <label className="block font-bold">
              Email
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
            </label>
            <label className="block font-bold">
              Password
              <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
            </label>
          </>
        )}
        {error && <p role="alert" className="rounded-xl bg-magenta px-4 py-3 font-bold">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-white/10 px-4 py-3 font-bold">{notice}</p>}
        <GameButton type="submit" size="lg" className="w-full" disabled={busy || (mode === 'code' && code.length !== 6)}>
          {busy ? 'One moment...' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Email me a code' : 'Create account'}
        </GameButton>
        {mode === 'code' ? (
          <TextButton onClick={() => { setMode('signup'); setError(''); }}>Use a different email</TextButton>
        ) : (
          <>
            <GameButton variant="secondary" size="lg" className="w-full" disabled={busy} onClick={google}>Continue with Google</GameButton>
            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <TextButton onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setNotice(''); }}>
                {mode === 'login' ? 'Create an account' : 'I already have an account'}
              </TextButton>
              {mode === 'login' && <TextButton onClick={resetPassword}>Forgot password</TextButton>}
            </div>
          </>
        )}
      </form>
    </main>
  );
}

function TextButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="py-2 font-bold text-white/80 underline underline-offset-4 hover:text-primary">{children}</button>;
}
