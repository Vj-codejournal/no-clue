import type { Api } from '@by/shared';
import { httpApi } from './http.ts';

/** Nothing here is real: no server, no orders. */
export const isPretend = __PRETEND__;

/** The stand-in is only loaded, and only shipped, in the pretend builds. */
export const api: Api =
  __PRETEND__ ? (await import('../demo/demoApi.ts')).demoApi : httpApi;
