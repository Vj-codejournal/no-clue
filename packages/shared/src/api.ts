import type { DareStatus, Flavour, OrderStatus } from './constants.ts';
import type { CreateOrderInput, FieldCode, ReviewDare, VerifyInput } from './schemas.ts';

export interface Milestone {
  target: number;
  reward: string;
  /** The dare that became part of this milestone, if one did. */
  dare: string | null;
}

export interface Stop {
  id: string;
  name: string;
  /** Position on the map art, in percent of its width and height. */
  x: number;
  y: number;
  /** Calendar date in India, YYYY-MM-DD. */
  date: string;
  happening: string;
  /** The dare that became an event here, if one did. */
  dare: string | null;
}

export interface Product {
  id: string;
  flavour: Flavour;
  name: string;
  tagline: string;
  taste: string;
  ingredients: string;
  contents: { flavour: Flavour; count: number }[];
  /** Whole rupees, tax included. */
  price: number;
  soldOut: boolean;
}

export interface WallDare {
  id: string;
  text: string;
  by: string;
  became: 'milestone' | 'event' | null;
  /** The milestone number or the city it became part of. */
  milestone: number | null;
  stopId: string | null;
  /** Name of the poster drawn for it, if there is one. */
  art: string | null;
}

export interface Campaign {
  preorders: number;
  milestones: Milestone[];
  stops: Stop[];
  currentStopId: string;
  products: Product[];
  dares: WallDare[];
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface OrderEvent {
  status: OrderStatus;
  at: string;
}

/** What a buyer sees of their own order. The full address is never sent back. */
export interface BuyerOrder {
  orderNumber: string;
  status: OrderStatus;
  firstName: string;
  city: string;
  total: number;
  items: OrderItem[];
  events: OrderEvent[];
  placedAt: string;
}

export interface BuyerDare {
  id: string;
  text: string;
  status: DareStatus;
  became: 'milestone' | 'event' | null;
  milestone: number | null;
  stopId: string | null;
}

export interface Buyer {
  order: BuyerOrder;
  dares: BuyerDare[];
  daresLeft: number;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  total: number;
  items: OrderItem[];
  placedAt: string;
}

export interface AdminDare extends WallDare {
  status: DareStatus;
  orderNumber: string | null;
  createdAt: string;
}

export interface Page<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ErrorCode =
  | 'validation'
  | 'not_found'
  | 'not_verified'
  | 'not_signed_in'
  | 'wrong_password'
  | 'sold_out'
  | 'unknown_product'
  | 'too_many_orders'
  | 'key_reused'
  | 'cannot_cancel'
  | 'bad_transition'
  | 'dare_pending'
  | 'dare_limit'
  | 'order_cancelled'
  | 'rate_limited'
  | 'forbidden'
  | 'too_large'
  | 'server'
  | 'network';

export interface ErrorBody {
  error: { code: ErrorCode; fields?: Record<string, FieldCode> };
}

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly fields: Record<string, FieldCode>;
  constructor(code: ErrorCode, fields: Record<string, FieldCode> = {}) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.fields = fields;
  }
}

/**
 * Everything the website can ask for. The real site talks HTTP; the demo keeps
 * the same promises in the browser, so both run the same screens.
 */
export interface Api {
  campaign(): Promise<Campaign>;
  createOrder(input: CreateOrderInput, idempotencyKey: string): Promise<Buyer>;
  verify(input: VerifyInput): Promise<Buyer>;
  /** The buyer verified in this browser, or null. */
  buyer(): Promise<Buyer | null>;
  forgetBuyer(): Promise<void>;
  cancelOrder(): Promise<Buyer>;
  sendDare(text: string): Promise<Buyer>;
  admin: AdminApi;
}

export interface AdminApi {
  signedIn(): Promise<boolean>;
  signIn(password: string): Promise<void>;
  signOut(): Promise<void>;
  orders(query: { status?: string; search?: string; page?: number }): Promise<Page<AdminOrder>>;
  setOrderStatus(id: string, status: OrderStatus): Promise<AdminOrder>;
  dares(query: { status?: string; page?: number }): Promise<Page<AdminDare>>;
  reviewDare(id: string, review: ReviewDare): Promise<AdminDare>;
  setCurrentStop(stopId: string): Promise<void>;
  updateStop(stopId: string, input: { date: string; happening: string }): Promise<void>;
  setSoldOut(productId: string, soldOut: boolean): Promise<void>;
}
