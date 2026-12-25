'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { NAV_ITEMS } from './nav-items';

export default function MobileNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="fixed bottom-0 left-0 z-50 w-full border-t border-white/10 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-md justify-between px-3 py-2">
        {NAV_ITEMS.map(({ name, href, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={name} className="flex-1">
              <Link href={href} aria-current={active ? 'page' : undefined} className={clsx('flex flex-col items-center gap-1 rounded-xl py-1.5 text-xs font-bold', active ? 'text-primary' : 'text-white/60')}>
                <span className={clsx('rounded-full px-4 py-1', active && 'bg-primary text-black')}><Icon aria-hidden className="h-5 w-5" /></span>
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
