import type { Milestone, Product, Stop, WallDare } from './api.ts';

/**
 * Placeholder content. The cities, milestone numbers, flavours, pack, price and
 * sample dares come from the website brief. Rewards, dates, city lines, tastes
 * and ingredient lists are stand-ins until the real ones arrive.
 *
 * The API copies this into the database once, on first start. After that the
 * database is the source of truth and the crew page edits it.
 */

type SeedMilestone = Omit<Milestone, 'dare'>;
type SeedStop = Omit<Stop, 'dare'>;
type SeedProduct = Omit<Product, 'soldOut'>;
type SeedDare = Omit<WallDare, 'id'>;

export const SEED_MILESTONES: readonly SeedMilestone[] = [
  { target: 100, reward: 'Free sticker sheet' },
  { target: 250, reward: 'Crew bhangra video' },
  { target: 500, reward: 'Truck-art paint job' },
  { target: 1000, reward: 'Secret flavour reveal' },
  { target: 2500, reward: 'Free jelly day' },
  { target: 5000, reward: 'Yatra round two' },
];

/** x and y place the pin on the map art, in percent of its size. */
export const SEED_STOPS: readonly SeedStop[] = [
  { id: 'jammu', name: 'Jammu', x: 25.24, y: 20.89, date: '2026-12-12', happening: 'Flag-off at sunrise, with kahwa in one hand and jelly in the other.' },
  { id: 'dharamshala', name: 'Dharamshala', x: 29.8, y: 22.27, date: '2026-12-15', happening: 'The auto meets its first real hill. Everyone gets out and pushes.' },
  { id: 'amritsar', name: 'Amritsar', x: 25.27, y: 23.85, date: '2026-12-18', happening: 'Kulcha for breakfast, bhangra on the auto roof by noon.' },
  { id: 'delhi', name: 'Delhi', x: 32.59, y: 31.99, date: '2026-12-21', happening: 'A pouch for every stranger who beats us at gully cricket.' },
  { id: 'jaipur', name: 'Jaipur', x: 28.15, y: 36.56, date: '2026-12-25', happening: 'Truck painters pick up their brushes and the auto gets dressed.' },
  { id: 'kota', name: 'Kota', x: 28.3, y: 41.22, date: '2026-12-28', happening: 'Jelly break at the coaching gates. No homework allowed.' },
  { id: 'ahmedabad', name: 'Ahmedabad', x: 18.08, y: 47.04, date: '2026-12-31', happening: 'Kites up, pouches down, and a New Year countdown from the roof.' },
  { id: 'vadodara', name: 'Vadodara', x: 19.99, y: 48.95, date: '2027-01-02', happening: 'Garba circle around the parked auto. Two claps, one squeeze.' },
  { id: 'mumbai', name: 'Mumbai', x: 19.05, y: 57.65, date: '2027-01-05', happening: 'Straight to Marine Drive before the city wakes up.' },
  { id: 'pune', name: 'Pune', x: 22.11, y: 59.15, date: '2027-01-08', happening: 'The great ghat race: one auto against every scooter in town.' },
  { id: 'goa', name: 'Goa', x: 22.4, y: 67.56, date: '2027-01-11', happening: 'Beach day. The auto wears sunglasses, the crew forgets sunscreen.' },
  { id: 'bangalore', name: 'Bangalore', x: 33.77, y: 74.1, date: '2027-01-15', happening: 'A whole traffic jam gets jelly. We have the time.' },
  { id: 'pondicherry', name: 'Pondicherry', x: 40.72, y: 76.87, date: '2027-01-18', happening: 'Yellow walls, blue sea and a very orange auto.' },
  { id: 'kochi', name: 'Kochi', x: 29.65, y: 82.28, date: '2027-01-21', happening: 'The auto rides a ferry. Nobody has told it how to swim.' },
  { id: 'thiruvananthapuram', name: 'Thiruvananthapuram', x: 31.74, y: 86.08, date: '2027-01-24', happening: 'One long name, one long banana-leaf lunch.' },
  { id: 'kanyakumari', name: 'Kanyakumari', x: 33.65, y: 87.24, date: '2027-01-26', happening: 'End of the road. Three seas, one tired auto and a big finish.' },
];

export const SEED_CURRENT_STOP = 'jaipur';

export const SEED_PRODUCTS: readonly SeedProduct[] = [
  {
    id: 'orange',
    flavour: 'orange',
    name: 'Orange',
    tagline: 'Loud, sunny and a little bit extra.',
    taste: 'Nagpur-orange sweet first, then a tangy kick at the end.',
    ingredients: 'Sample list: water, sugar, orange juice, gelling agent, vitamin C.',
    contents: [
      { flavour: 'orange', count: 4 },
      { flavour: 'currant', count: 1 },
      { flavour: 'lychee', count: 1 },
    ],
    price: 420,
  },
  {
    id: 'black-currant',
    flavour: 'currant',
    name: 'Black Currant',
    tagline: 'The one that turns your tongue purple.',
    taste: 'Deep, jammy and slightly sour. Purple tongue guaranteed.',
    ingredients: 'Sample list: water, sugar, black currant juice, gelling agent, vitamin C.',
    contents: [
      { flavour: 'currant', count: 4 },
      { flavour: 'orange', count: 1 },
      { flavour: 'lychee', count: 1 },
    ],
    price: 420,
  },
  {
    id: 'lychee',
    flavour: 'lychee',
    name: 'Lychee',
    tagline: 'Soft, cool and gone too soon.',
    taste: 'Like a chilled lychee peeled for you by someone who loves you.',
    ingredients: 'Sample list: water, sugar, lychee juice, gelling agent, vitamin C.',
    contents: [
      { flavour: 'lychee', count: 4 },
      { flavour: 'orange', count: 1 },
      { flavour: 'currant', count: 1 },
    ],
    price: 420,
  },
];

export const SEED_DARES: readonly SeedDare[] = [
  { text: 'Name the auto after the 1,000th buyer', by: 'The crew', became: 'milestone', milestone: 1000, stopId: null, art: 'name-the-auto' },
  { text: 'Hand out pouches at Marine Drive at sunrise', by: 'The crew', became: 'event', milestone: null, stopId: 'mumbai', art: 'marine-drive' },
  { text: 'Get a truck artist to paint the back of the auto', by: 'The crew', became: null, milestone: null, stopId: null, art: 'truck-artist' },
];
