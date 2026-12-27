'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CodeInput, GameButton, GameLink } from '@/components/game/parts';
import InstallPWAButton from '@/components/InstallPWAButton';

export function Finish() {
  const router = useRouter();
  const [code, setCode] = useState('');
  return (
    <>
      <section className="bg-primary text-black">
        <div className="mx-auto grid max-w-[90rem] gap-16 px-5 py-16 lg:grid-cols-2 lg:gap-24 lg:px-8 lg:py-32">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (code.length === 6) router.push(`/join?code=${code}`);
            }}
          >
            <h2 className="text-5xl font-medium tracking-tight lg:text-7xl">Got a code?</h2>
            <label htmlFor="home-code" className="mt-3 block text-lg">6-digit game code</label>
            <CodeInput id="home-code" onLime value={code} onChange={setCode} className="mt-4 text-4xl" />
            <GameButton type="submit" size="lg" variant="ink" arrow className="mt-4 w-full lg:w-auto" disabled={code.length !== 6}>Join game</GameButton>
          </form>
          <div className="flex flex-col lg:justify-between">
            <div>
              <h2 className="text-5xl font-medium tracking-tight lg:text-7xl">Or host one</h2>
              <p className="mt-3 max-w-md text-lg">Write your own questions, share the code, and keep the results.</p>
            </div>
            <GameLink href="/host/create" size="lg" variant="ink" arrow className="mt-6 w-full lg:mt-4 lg:w-auto lg:self-start">Create a quiz</GameLink>
          </div>
        </div>
      </section>
      <footer className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-8 px-5 py-6 text-white/60 lg:px-8">
        {[['Privacy', '/privacy'], ['Terms', '/terms'], ['Contact', '/settings']].map(([name, href]) => (
          <Link key={name} href={href} className="flex min-h-11 items-center transition-colors hover:text-white">{name}</Link>
        ))}
        <InstallPWAButton />
      </footer>
    </>
  );
}
