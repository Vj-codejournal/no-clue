import {
  ApiError,
  type AdminApi,
  type AdminDare,
  type AdminOrder,
  type Api,
  type Buyer,
  type Campaign,
  type ErrorBody,
  type Page,
} from '@by/shared';

const TIMEOUT = 15_000;

async function call<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch {
    throw new ApiError('network');
  }
  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as ErrorBody | null;
    throw new ApiError(problem?.error.code ?? 'server', problem?.error.fields);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

const query = (values: Record<string, string | number | undefined>): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) params.set(key, String(value));
  return params.size > 0 ? `?${params}` : '';
};

const admin: AdminApi = {
  signedIn: async () => (await call<{ signedIn: boolean }>('GET', '/admin/session')).signedIn,
  signIn: (password) => call('POST', '/admin/login', { password }),
  signOut: () => call('DELETE', '/admin/session'),
  orders: (q) => call<Page<AdminOrder>>('GET', `/admin/orders${query(q)}`),
  setOrderStatus: (id, status) => call('PATCH', `/admin/orders/${id}`, { status }),
  dares: (q) => call<Page<AdminDare>>('GET', `/admin/dares${query(q)}`),
  reviewDare: (id, review) => call('PATCH', `/admin/dares/${id}`, review),
  setCurrentStop: (currentStopId) => call('PUT', '/admin/trip', { currentStopId }),
  updateStop: (id, input) => call('PATCH', `/admin/stops/${id}`, input),
  setSoldOut: (id, soldOut) => call('PATCH', `/admin/products/${id}`, { soldOut }),
};

export const httpApi: Api = {
  campaign: () => call<Campaign>('GET', '/campaign'),
  createOrder: (input, key) => call<Buyer>('POST', '/orders', input, { 'idempotency-key': key }),
  verify: (input) => call<Buyer>('POST', '/buyer', input),
  buyer: async () => (await call<{ buyer: Buyer | null }>('GET', '/buyer')).buyer,
  forgetBuyer: () => call('DELETE', '/buyer'),
  cancelOrder: () => call<Buyer>('POST', '/buyer/cancel'),
  sendDare: (text) => call<Buyer>('POST', '/buyer/dares', { text }),
  admin,
};
