# NoKlu Bharat Yatra

The pre-order website for NoKlu: jelly in pouches, driven across India in an auto. Visitors pre-order a box, watch the auto go from Jammu to Kanyakumari and dare the crew.

- **Visitors** get a progress bar that never leaves the header, a live route map, flavour cards, a checkout, an order page and the dare box.
- **The crew** gets a password-protected room at `/crew` to move orders along, review dares, drive the auto to the next city and mark flavours sold out.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer. No database to install.

```sh
npm install
npm run dev
```

Open http://localhost:5173. The crew password for this run is printed in the terminal. Data is kept in `.data/`; delete that folder to start over.

## Put it online

The site is one Docker image and one Postgres database.

**On Render:** choose New, then Blueprint, and pick this repository. `render.yaml` sets up both, and Render asks for a crew password. Both plans in the file are paid.

**Anywhere else that runs Docker:**

```sh
ADMIN_PASSWORD='a long crew password' SESSION_SECRET=$(openssl rand -hex 32) docker compose up --build
```

The settings are explained in [.env.example](.env.example). In production the server refuses to start without a database, a crew password and a session secret.

## Before you take real orders

These are placeholders. Everything else works as it is.

| What | Where to change it |
| --- | --- |
| Milestone rewards | `packages/shared/src/seed.ts`, before the first start |
| City dates and the line for each city | The crew room, under Trip |
| Taste notes and ingredient lists, now marked "Sample list" | `packages/shared/src/seed.ts`, before the first start |
| The box, the pouches and the map board | `apps/web/src/art/jelly/` |
| Pre-orders you already have | `STARTING_PREORDERS` |

**No payment is taken.** An order is a reservation, and the site says that the crew gets in touch about payment. The site also sends no messages: the order number is shown on screen, and the crew downloads the orders as a spreadsheet.

The seed is written to the database once, at the first start. After that, change it in the crew room or in the database.

## How it is built

| Folder | What is in it |
| --- | --- |
| `packages/shared` | The rules both sides agree on: field checks, milestones, the route, API types |
| `apps/api` | Fastify and Postgres |
| `apps/web` | React and Vite. `src/ui` is the design system, `src/strings.ts` holds every word on the site |
| `e2e` | Browser tests against the real server |

A few decisions worth knowing:

- **Prices come from the database, never from the browser.** The browser sends flavours and quantities.
- **Pressing the button twice makes one order.** Each checkout has a key, and the server answers a repeat with the first order.
- **An order opens with its number and phone.** That sets a signed cookie that scripts can't read, for 24 hours.
- **Limits:** 10 boxes per order, 5 open orders per phone, 3 dares per order with one waiting at a time, and a cap on requests per address.
- **Strict headers:** the content security policy allows only the site's own files.
- **The counter** is every order that isn't cancelled, plus `STARTING_PREORDERS`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | The site and the API, reloading as you edit |
| `npm run build` and `npm start` | The production site on one port. It needs the settings in `.env` |
| `npm run check` | Everything below, in order |
| `npm run lint`, `npm run typecheck` | Code checks |
| `npm test` | Rules and API tests. Set `TEST_DATABASE_URL` to run them on a real Postgres |
| `npm run e2e` | Browser tests at phone and laptop size, with accessibility checks. `ALL_BROWSERS=1` adds Safari and Firefox |
| `npm run build:demo` | A version that runs without a server, with buttons to jump to every state |

GitHub runs all of this on every push, in Chrome, Safari and Firefox, and starts the Docker setup once.
