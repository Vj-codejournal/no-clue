import {
  ApiError,
  createDareSchema,
  createOrderSchema,
  DARES_PER_ORDER,
  ORDER_NUMBER_ALPHABET,
  ORDER_NUMBER_LENGTH,
  ORDER_NUMBER_PREFIX,
  ORDER_TRANSITIONS,
  verifySchema,
  type AdminApi,
  type Api,
  type Buyer,
  type Campaign,
  type OrderStatus,
  type Page,
  type WallDare,
} from '@by/shared';
import { fieldCodes } from '../forms.ts';
import { getState, restored, seeds, update, type DemoDare, type DemoOrder, type DemoState } from './store.ts';

/** The website's back end, played by the browser. It keeps the real one's rules. */

const pause = (ms = 260) => new Promise((done) => setTimeout(done, ms));
const PAGE = 25;

export const preordersIn = (state: DemoState): number =>
  state.others + state.orders.filter((o) => o.status !== 'cancelled').length;

function campaignFrom(state: DemoState): Campaign {
  const approved = state.dares.filter((d) => d.status === 'approved');
  const wall: WallDare[] = [...approved.filter((d) => d.became), ...approved.filter((d) => !d.became)].map(
    ({ id, text, by, became, milestone, stopId, art }) => ({ id, text, by, became, milestone, stopId, art }),
  );
  return {
    preorders: preordersIn(state),
    currentStopId: state.currentStopId,
    milestones: seeds.milestones.map((m) => ({ ...m, dare: wall.find((d) => d.milestone === m.target)?.text ?? null })),
    stops: seeds.stops.map((stop) => ({
      ...stop,
      ...state.stopEdits[stop.id],
      dare: wall.find((d) => d.stopId === stop.id)?.text ?? null,
    })),
    products: seeds.products.map((p) => ({ ...p, soldOut: state.soldOut.includes(p.id) })),
    dares: wall,
  };
}

function buyerFrom(state: DemoState): Buyer | null {
  const order = state.orders.find((o) => o.id === state.buyerOrderId);
  if (!order) return null;
  const dares = state.dares.filter((d) => d.orderId === order.id);
  return {
    order: {
      orderNumber: order.orderNumber,
      status: order.status,
      firstName: order.name.split(' ')[0] ?? order.name,
      city: order.city,
      total: order.total,
      items: order.items,
      events: order.events,
      placedAt: order.placedAt,
    },
    dares: dares.map(({ id, text, status, became, milestone, stopId }) => ({ id, text, status, became, milestone, stopId })),
    daresLeft: order.status === 'cancelled' ? 0 : Math.max(0, DARES_PER_ORDER - dares.length),
  };
}

function theBuyer(): Buyer {
  const buyer = buyerFrom(getState());
  if (!buyer) throw new ApiError('not_verified');
  return buyer;
}

const newNumber = (): string => {
  const picks = crypto.getRandomValues(new Uint32Array(ORDER_NUMBER_LENGTH));
  return `${ORDER_NUMBER_PREFIX}-${[...picks].map((n) => ORDER_NUMBER_ALPHABET[n % ORDER_NUMBER_ALPHABET.length]).join('')}`;
};

function moveOrder(id: string, to: OrderStatus): DemoOrder {
  const order = getState().orders.find((o) => o.id === id);
  if (!order) throw new ApiError('not_found');
  if (!ORDER_TRANSITIONS[order.status].includes(to)) throw new ApiError('bad_transition');
  const moved = { ...order, status: to, events: [...order.events, { status: to, at: new Date().toISOString() }] };
  update((old) => ({
    ...old,
    orders: old.orders.map((o) => (o.id === id ? moved : o)),
    dares: to === 'cancelled' ? old.dares.filter((d) => d.orderId !== id || d.status !== 'pending') : old.dares,
  }));
  return moved;
}

const pageOf = <T,>(all: T[], page = 1): Page<T> => ({
  rows: all.slice((page - 1) * PAGE, page * PAGE),
  total: all.length,
  page,
  pageSize: PAGE,
});

const keys = new Map<string, string>();

const admin: AdminApi = {
  signedIn: () => restored.then(() => getState().crew),
  async signIn() {
    await pause();
    update((old) => ({ ...old, crew: true }));
  },
  async signOut() {
    update((old) => ({ ...old, crew: false }));
  },
  async orders({ status, search = '', page }) {
    const text = search.trim().toLowerCase();
    return pageOf(
      getState().orders.filter(
        (o) => (!status || o.status === status) && `${o.orderNumber} ${o.name} ${o.phone}`.toLowerCase().includes(text),
      ),
      page,
    );
  },
  async setOrderStatus(id, status) {
    await pause();
    return moveOrder(id, status);
  },
  async dares({ status, page }) {
    return pageOf(getState().dares.filter((d) => !status || d.status === status), page);
  },
  async reviewDare(id, review) {
    await pause();
    const dare = getState().dares.find((d) => d.id === id);
    if (!dare) throw new ApiError('not_found');
    const reviewed: DemoDare = {
      ...dare,
      status: review.decision === 'reject' ? 'rejected' : 'approved',
      became: review.decision === 'milestone' || review.decision === 'event' ? review.decision : null,
      milestone: review.decision === 'milestone' ? review.milestone : null,
      stopId: review.decision === 'event' ? review.stopId : null,
    };
    // The newest decision comes first, as on the real wall.
    update((old) => ({ ...old, dares: [reviewed, ...old.dares.filter((d) => d.id !== id)] }));
    return reviewed;
  },
  async setCurrentStop(currentStopId) {
    update((old) => ({ ...old, currentStopId }));
  },
  async updateStop(id, input) {
    await pause();
    update((old) => ({ ...old, stopEdits: { ...old.stopEdits, [id]: input } }));
  },
  async setSoldOut(id, soldOut) {
    update((old) => ({ ...old, soldOut: soldOut ? [...old.soldOut, id] : old.soldOut.filter((x) => x !== id) }));
  },
};

export const demoApi: Api = {
  campaign: () => restored.then(() => campaignFrom(getState())),
  buyer: () => restored.then(() => buyerFrom(getState())),

  async createOrder(input, key) {
    await pause(500);
    const checked = createOrderSchema.safeParse(input);
    if (!checked.success) throw new ApiError('validation', fieldCodes(checked.error));
    const earlier = keys.get(key);
    if (!earlier) {
      const { items, ...person } = checked.data;
      const lines = items.map(({ productId, quantity }) => {
        const product = seeds.products.find((p) => p.id === productId);
        if (!product) throw new ApiError('unknown_product');
        if (getState().soldOut.includes(productId)) throw new ApiError('sold_out');
        return { productId, name: product.name, quantity, price: product.price };
      });
      const at = new Date().toISOString();
      const order: DemoOrder = {
        ...person,
        id: crypto.randomUUID(),
        orderNumber: newNumber(),
        status: 'reserved',
        items: lines,
        total: lines.reduce((sum, l) => sum + l.price * l.quantity, 0),
        placedAt: at,
        events: [{ status: 'reserved', at }],
      };
      keys.set(key, order.id);
      update((old) => ({ ...old, orders: [order, ...old.orders].slice(0, 30), buyerOrderId: order.id }));
    }
    return theBuyer();
  },

  async verify(input) {
    await pause(450);
    const checked = verifySchema.safeParse(input);
    if (!checked.success) throw new ApiError('validation', fieldCodes(checked.error));
    const { orderNumber, phone } = checked.data;
    const order = getState().orders.find((o) => o.orderNumber === orderNumber && o.phone === phone);
    if (!order) throw new ApiError('not_found');
    update((old) => ({ ...old, buyerOrderId: order.id }));
    return theBuyer();
  },

  async forgetBuyer() {
    update((old) => ({ ...old, buyerOrderId: null }));
  },

  async cancelOrder() {
    await pause();
    const { order } = theBuyer();
    if (order.status !== 'reserved') throw new ApiError('cannot_cancel');
    moveOrder(getState().buyerOrderId ?? '', 'cancelled');
    return theBuyer();
  },

  async sendDare(text) {
    await pause(500);
    const checked = createDareSchema.safeParse({ text });
    if (!checked.success) throw new ApiError('validation', fieldCodes(checked.error));
    const { order, dares, daresLeft } = theBuyer();
    if (order.status === 'cancelled') throw new ApiError('order_cancelled');
    if (dares.some((d) => d.status === 'pending')) throw new ApiError('dare_pending');
    if (daresLeft === 0) throw new ApiError('dare_limit');
    const dare: DemoDare = {
      id: crypto.randomUUID(),
      text: checked.data.text,
      by: order.firstName,
      status: 'pending',
      became: null,
      milestone: null,
      stopId: null,
      art: null,
      orderNumber: order.orderNumber,
      orderId: getState().buyerOrderId,
      createdAt: new Date().toISOString(),
    };
    update((old) => ({ ...old, dares: [dare, ...old.dares] }));
    return theBuyer();
  },
  admin,
};
