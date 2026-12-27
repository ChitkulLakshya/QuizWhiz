'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import MobileNav from './mobile-nav';
import { NAV_ITEMS, isFullScreen } from './nav-items';

/** Phone: logo and settings on top, the menu at the bottom. Laptop: one line on top. */
export default function Navbar() {
  const pathname = usePathname();
  if (isFullScreen(pathname)) return null;
  return (
    <>
      <header className="pt-[env(safe-area-inset-top)] text-white md:sticky md:top-0 md:z-50 md:bg-background/90 md:backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[90rem] items-center justify-between px-5 md:h-16 md:px-8">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg text-lg font-medium tracking-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          <Image src="/logo.png" alt="" width={28} height={28} className="rounded-md" />
          QuizWhiz
        </Link>
        <div className="flex items-center gap-8">
          <nav aria-label="Main" className="hidden gap-8 md:flex">
            {NAV_ITEMS.slice(1).map(({ name, href, match }) => (
              <Link key={name} href={href} aria-current={match(pathname) ? 'page' : undefined} className={cn('py-3 transition-colors hover:text-white', match(pathname) ? 'text-primary' : 'text-white/60')}>
                {name}
              </Link>
            ))}
          </nav>
          <Link href="/settings" aria-label="Settings" title="Settings" className={cn('-mr-3 flex h-11 w-11 items-center justify-center transition-colors hover:text-white', pathname.startsWith('/settings') ? 'text-primary' : 'text-white/60')}>
            <Settings className="h-5 w-5" />
          </Link>
        </div>
        </div>
      </header>
      <MobileNav />
    </>
  );
}
