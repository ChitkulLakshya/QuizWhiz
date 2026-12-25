import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let cache: { keys: (JsonWebKey & { kid: string })[]; expires: number } | null = null;

async function getKeys(fresh: boolean) {
  if (cache && !fresh && cache.expires > Date.now()) return cache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error('Could not load Firebase signing keys');
  cache = { keys: (await res.json()).keys, expires: Date.now() + 60 * 60 * 1000 };
  return cache.keys;
}

/** Returns the uid of a valid Firebase ID token (guests included), or null. */
export async function verifyIdToken(header: string | null): Promise<string | null> {
  const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
  const [head, body, signature] = token.split('.');
  if (!head || !body) return null;
  try {
    const { kid, alg } = JSON.parse(Buffer.from(head, 'base64url').toString());
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const now = Date.now() / 1000;
    if (
      claims.aud !== projectId ||
      claims.iss !== `https://securetoken.google.com/${projectId}` ||
      claims.exp < now ||
      !claims.sub
    ) {
      return null;
    }
    // Emulator tokens are unsigned; only `demo-*` projects can be emulated here.
    if (process.env.NODE_ENV !== 'production' && projectId?.startsWith('demo-')) return claims.sub;

    if (alg !== 'RS256' || !signature) return null;
    const find = async (fresh: boolean) => (await getKeys(fresh)).find((k) => k.kid === kid);
    const jwk = (await find(false)) ?? (await find(true));
    if (!jwk) return null;
    const valid = verify(
      'RSA-SHA256',
      Buffer.from(`${head}.${body}`),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(signature, 'base64url'),
    );
    return valid ? claims.sub : null;
  } catch (error) {
    console.error('ID token check failed:', error);
    return null;
  }
}
