import { Home, LogIn, Play, Presentation, Settings } from 'lucide-react';

export const NAV_ITEMS = [
  { name: 'Home', href: '/', icon: Home, match: (p: string) => p === '/' },
  { name: 'Play', href: '/play', icon: Play, match: (p: string) => p.startsWith('/play') },
  { name: 'Join', href: '/join', icon: LogIn, match: (p: string) => p.startsWith('/join') },
  { name: 'Host', href: '/admin', icon: Presentation, match: (p: string) => p.startsWith('/admin') || p.startsWith('/host') },
  { name: 'Settings', href: '/settings', icon: Settings, match: (p: string) => p.startsWith('/settings') },
];

/** Live games use the whole screen, without site navigation. */
export const isFullScreen = (pathname: string) => pathname.startsWith('/play/game');
