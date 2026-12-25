/** Limits used by the forms in the browser and enforced again by the API. */
export const DARE_MAX_LENGTH = 80;
export const DARES_PER_ORDER = 3;
export const MAX_BOXES_PER_ORDER = 10;
export const POUCHES_PER_BOX = 6;

export const ORDER_NUMBER_PREFIX = 'NK';
/** No 0/O, 1/I/L or U, so a number read out over the phone is hard to get wrong. */
export const ORDER_NUMBER_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const ORDER_NUMBER_LENGTH = 6;

export const ORDER_STATUSES = ['reserved', 'paid', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Which status an order may move to next. Anything else is refused by the API. */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  reserved: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const DARE_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type DareStatus = (typeof DARE_STATUSES)[number];

export const FLAVOURS = ['orange', 'currant', 'lychee'] as const;
export type Flavour = (typeof FLAVOURS)[number];

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;
