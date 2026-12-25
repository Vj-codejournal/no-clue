import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

const digest = (key: Buffer, text: string) => createHmac('sha256', key).update(text).digest();

/** Compares two secrets without leaking, through timing, how much of them matches. */
export function sameSecret(a: string, b: string): boolean {
  const key = randomBytes(32);
  return timingSafeEqual(digest(key, a), digest(key, b));
}

export interface Sessions {
  issue(subject: string): string;
  /** The subject, or null when the token is missing, altered or out of date. */
  read(token: string | undefined): string | null;
  maxAgeSeconds: number;
}

/**
 * Signed tokens that need no table. `purpose` gives each kind its own key, so a
 * buyer's token can never pass as the crew's.
 */
export function createSessions(secret: string, purpose: string, maxAgeSeconds: number): Sessions {
  const key = Buffer.from(hkdfSync('sha256', secret, '', purpose, 32));
  return {
    maxAgeSeconds,
    issue(subject) {
      const body = `${subject}.${Math.floor(Date.now() / 1000) + maxAgeSeconds}`;
      return `${body}.${digest(key, body).toString('base64url')}`;
    },
    read(token) {
      const match = /^([\w-]+)\.(\d+)\.([\w-]+)$/.exec(token ?? '');
      if (!match) return null;
      const [, subject = '', expires = '', signature = ''] = match;
      const given = Buffer.from(signature, 'base64url');
      const expected = digest(key, `${subject}.${expires}`);
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
      return Number(expires) > Date.now() / 1000 ? subject : null;
    },
  };
}
