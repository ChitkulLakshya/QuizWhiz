'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { GameButton } from '@/components/game/parts';

/** Phone home screen: the three things people open the app to do. */
export function MobileHome() {
  const router = useRouter();
  const [code, setCode] = useState('');
  return (
    <main className="flex min-h-[calc(100dvh-6rem)] font-display flex-col gap-4 bg-background px-5 pb-6 pt-8 text-white">
      <div className="flex items-center gap-2">
        <Image src="/logo.png" alt="" width={36} height={36} className="rounded-lg" />
        <span className="text-xl font-bold">Quiz<span className="text-primary">Whiz</span></span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) router.push(`/join?code=${code}`);
        }}
        className="mt-3 rounded-3xl bg-primary p-6 text-black"
      >
        <h1 className="font-archivo text-4xl leading-none">Got a code?</h1>
        <label htmlFor="home-code" className="mt-5 block font-bold">6-digit game code</label>
        <input
          id="home-code"
          inputMode="numeric"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="mt-2 h-16 w-full rounded-xl bg-white text-center font-archivo text-3xl tracking-[0.2em] text-black outline-none focus-visible:ring-4 focus-visible:ring-black"
        />
        <GameButton type="submit" size="lg" variant="dark" className="mt-4 w-full disabled:opacity-60" disabled={code.length !== 6}>Join game</GameButton>
      </form>
      <HomeCard href="/play" className="bg-magenta" title="Play now" text="Pick a topic. Go solo or invite friends." />
      <HomeCard href="/host/create" className="bg-[#141414] ring-1 ring-inset ring-white/15" title="Create a quiz" text="Write your own or let AI draft it." />
    </main>
  );
}

function HomeCard({ href, title, text, className }: { href: string; title: string; text: string; className: string }) {
  return (
    <Link href={href} className={`flex flex-1 items-end justify-between gap-4 rounded-3xl p-6 transition-transform active:scale-[0.98] ${className}`}>
      <span>
        <span className="block font-archivo text-3xl leading-tight">{title}</span>
        <span className="mt-1 block text-white/80">{text}</span>
      </span>
      <ArrowRight aria-hidden className="mb-1 h-7 w-7 shrink-0" />
    </Link>
  );
}
