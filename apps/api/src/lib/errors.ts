import type { ErrorCode } from '@by/shared';

/** The HTTP status that goes with each error the browser can receive. */
export const STATUS: Record<ErrorCode, number> = {
  validation: 400,
  unknown_product: 400,
  not_verified: 401,
  not_signed_in: 401,
  wrong_password: 401,
  forbidden: 403,
  not_found: 404,
  sold_out: 409,
  too_many_orders: 409,
  key_reused: 409,
  cannot_cancel: 409,
  bad_transition: 409,
  dare_pending: 409,
  dare_limit: 409,
  order_cancelled: 409,
  too_large: 413,
  rate_limited: 429,
  server: 500,
  network: 503,
};
