import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65_535).default(8787),
  /** Where the built-in database lives when there is no DATABASE_URL. */
  DATA_DIR: z.string().optional(),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must start with postgres://').optional(),
  ADMIN_PASSWORD: z.string().min(12, 'must be at least 12 characters').optional(),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters').optional(),
  STARTING_PREORDERS: z.coerce.number().int().min(0).default(0),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
});

export interface Config {
  production: boolean;
  host: string;
  port: number;
  databaseUrl: string | null;
  dataDir: string | null;
  adminPassword: string;
  /** Set when nobody chose a password, so the start-up log can show the made-up one. */
  adminPasswordGenerated: boolean;
  sessionSecret: string;
  startingPreorders: number;
  trustProxy: number;
  logLevel: string;
}

export function readConfig(env: NodeJS.ProcessEnv): Config {
  // An empty line in .env means "not set".
  const filled = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const parsed = envSchema.safeParse(filled);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`These settings need fixing:\n${lines.join('\n')}`);
  }
  const e = parsed.data;
  const production = e.NODE_ENV === 'production';
  if (production) {
    const missing = (['DATABASE_URL', 'ADMIN_PASSWORD', 'SESSION_SECRET'] as const).filter((k) => !e[k]);
    if (missing.length > 0) {
      throw new Error(`Set ${missing.join(', ')} before starting in production.`);
    }
  }
  return {
    production,
    host: e.HOST,
    port: e.PORT,
    databaseUrl: e.DATABASE_URL ?? null,
    dataDir: e.DATA_DIR ?? null,
    adminPassword: e.ADMIN_PASSWORD ?? randomBytes(9).toString('base64url'),
    adminPasswordGenerated: !e.ADMIN_PASSWORD,
    sessionSecret: e.SESSION_SECRET ?? randomBytes(32).toString('base64url'),
    startingPreorders: e.STARTING_PREORDERS,
    trustProxy: e.TRUST_PROXY,
    logLevel: e.LOG_LEVEL,
  };
}
