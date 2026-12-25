CREATE TABLE stops (
  id         text PRIMARY KEY,
  position   integer NOT NULL UNIQUE,
  name       text NOT NULL,
  x          double precision NOT NULL,
  y          double precision NOT NULL,
  date       date NOT NULL,
  happening  text NOT NULL
);

-- One row only: the auto is in one city at a time.
CREATE TABLE trip (
  only_row        boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  current_stop_id text NOT NULL REFERENCES stops (id),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE milestones (
  target  integer PRIMARY KEY CHECK (target > 0),
  reward  text NOT NULL
);

CREATE TABLE products (
  id          text PRIMARY KEY,
  position    integer NOT NULL UNIQUE,
  flavour     text NOT NULL,
  name        text NOT NULL,
  tagline     text NOT NULL,
  taste       text NOT NULL,
  ingredients text NOT NULL,
  contents    jsonb NOT NULL,
  price       integer NOT NULL CHECK (price > 0),
  sold_out    boolean NOT NULL DEFAULT false
);

CREATE TABLE orders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number    text NOT NULL UNIQUE,
  status          text NOT NULL DEFAULT 'reserved'
                  CHECK (status IN ('reserved', 'paid', 'shipped', 'delivered', 'cancelled')),
  name            text NOT NULL,
  phone           text NOT NULL,
  address         text NOT NULL,
  city            text NOT NULL,
  state           text NOT NULL,
  pincode         text NOT NULL,
  total           integer NOT NULL CHECK (total > 0),
  idempotency_key uuid NOT NULL UNIQUE,
  request_hash    text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_newest ON orders (created_at DESC, id);
CREATE INDEX orders_phone ON orders (phone);

CREATE TABLE order_items (
  order_id   uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products (id),
  -- Name and price as they were when the order was placed.
  name       text NOT NULL,
  quantity   integer NOT NULL CHECK (quantity > 0),
  price      integer NOT NULL CHECK (price > 0),
  PRIMARY KEY (order_id, product_id)
);

-- Who changed an order, and when. Rows are only ever added.
CREATE TABLE order_events (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  status   text NOT NULL,
  actor    text NOT NULL CHECK (actor IN ('buyer', 'crew')),
  at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order ON order_events (order_id, id);

CREATE TABLE dares (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Empty for dares the crew wrote themselves.
  order_id    uuid REFERENCES orders (id) ON DELETE CASCADE,
  text        text NOT NULL,
  by_name     text NOT NULL,
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  became      text CHECK (became IN ('milestone', 'event')),
  milestone   integer REFERENCES milestones (target),
  stop_id     text REFERENCES stops (id),
  -- Name of a poster in the website's art, for dares that have one.
  art         text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  CHECK ((milestone IS NOT NULL) = (became IS NOT DISTINCT FROM 'milestone')),
  CHECK ((stop_id IS NOT NULL) = (became IS NOT DISTINCT FROM 'event')),
  CHECK (became IS NULL OR status = 'approved')
);
-- One dare waits for review at a time, even if two requests arrive together.
CREATE UNIQUE INDEX dares_one_pending ON dares (order_id) WHERE status = 'pending';
CREATE INDEX dares_status ON dares (status, created_at DESC);
CREATE INDEX dares_order ON dares (order_id);
