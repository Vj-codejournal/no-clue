import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { ApiError, FIELD_CODES, type ErrorBody, type FieldCode } from '@by/shared';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { z, ZodError } from 'zod';
import { createCampaignStore } from './campaign.ts';
import type { Config } from './config.ts';
import type { Db } from './db/db.ts';
import { STATUS } from './lib/errors.ts';
import { adminRoutes } from './routes/admin.ts';
import { publicRoutes } from './routes/public.ts';

const WEB = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const MINUTE = 60_000;

export interface AppOptions {
  config: Config;
  db: Db;
  /** Folder of the built website. Left out, only the API is served. */
  webRoot?: string | null;
}

export async function buildApp({ config, db, webRoot = WEB }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    // Only the nearest proxies are believed about a visitor's address.
    trustProxy: (_address: string, hop: number) => hop < config.trustProxy,
    bodyLimit: 16 * 1024,
    logger: {
      level: config.logLevel,
      serializers: {
        // The path only: a search on the crew page can hold a buyer's name or phone.
        req: (req: FastifyRequest) => ({ method: req.method, path: req.url.split('?')[0], id: req.id }),
      },
    },
  });
  // JSON only. A form on another site can send text/plain but not JSON.
  app.removeContentTypeParser('text/plain');

  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'same-origin' },
  });
  await app.register(compress);
  await app.register(cookie);
  // Indian mobile networks put many phones behind one address, so the general
  // limit is high. Pictures and pages are not counted: one visit loads over 100.
  await app.register(rateLimit, {
    max: 1_200,
    timeWindow: MINUTE,
    allowList: (req) => !req.url.startsWith('/api/'),
  });

  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return;
    reply.header('cache-control', 'no-store');
    if (req.method === 'GET' || req.method === 'HEAD') return;
    // Cookies are SameSite=Strict already. This also stops a sibling subdomain.
    const { origin } = req.headers;
    if (origin && !sameHost(origin, req.host)) throw new ApiError('forbidden');
  });

  app.setErrorHandler((error, req, reply) => {
    const known = toApiError(error);
    if (known.code === 'server') req.log.error({ err: error }, 'request failed');
    const body: ErrorBody = {
      error: {
        code: known.code,
        ...(Object.keys(known.fields).length > 0 && { fields: known.fields }),
      },
    };
    return reply.code(STATUS[known.code]).send(body);
  });

  const campaign = createCampaignStore(db, config.startingPreorders);
  await app.register(publicRoutes, { prefix: '/api', config, db, campaign });
  await app.register(adminRoutes, { prefix: '/api/admin', config, db, campaign });

  const hasWeb = webRoot !== null && existsSync(`${webRoot}/index.html`);
  if (hasWeb) {
    await app.register(fastifyStatic, {
      root: webRoot,
      wildcard: false,
      setHeaders(reply, path) {
        // Files in assets/ carry a hash of their content in the name.
        const forever = path.includes('/assets/');
        reply.header('cache-control', forever ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }
  app.setNotFoundHandler((req, reply) => {
    const wantsPage = req.method === 'GET' && (req.headers.accept ?? '').includes('text/html');
    if (hasWeb && wantsPage && !req.url.startsWith('/api/')) {
      return reply.header('cache-control', 'no-cache').sendFile('index.html');
    }
    throw new ApiError('not_found');
  });
  return app;
}

function sameHost(origin: string, host: string): boolean {
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const isFieldCode = (code: string): code is FieldCode => (FIELD_CODES as readonly string[]).includes(code);
const httpError = z.object({ statusCode: z.number() });

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    const fields: Record<string, FieldCode> = {};
    for (const issue of error.issues) {
      const name = String(issue.path[0] ?? 'form');
      fields[name] ??= isFieldCode(issue.message) ? issue.message : 'invalid';
    }
    return new ApiError('validation', fields);
  }
  const status = httpError.safeParse(error).data?.statusCode;
  if (status === 413) return new ApiError('too_large');
  if (status === 429) return new ApiError('rate_limited');
  if (status !== undefined && status >= 400 && status < 500) return new ApiError('validation');
  return new ApiError('server');
}
