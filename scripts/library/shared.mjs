import { fileURLToPath } from 'node:url';

export const CACHE = fileURLToPath(new URL('../../.library-cache', import.meta.url));
export const OUT = fileURLToPath(new URL('../../public/library', import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
