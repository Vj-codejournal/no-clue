import type { Api } from '@by/shared';
import { httpApi } from './http.ts';

export const isDemo = import.meta.env.MODE === 'demo';

/** The demo's stand-in is only loaded, and only shipped, in the demo build. */
export const api: Api =
  import.meta.env.MODE === 'demo' ? (await import('../demo/demoApi.ts')).demoApi : httpApi;
