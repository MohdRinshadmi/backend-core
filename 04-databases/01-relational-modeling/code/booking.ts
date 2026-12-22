/**
 * A cinema where double booking is impossible, because the schema refuses it.
 * Run: npx tsx 04-databases/01-relational-modeling/code/booking.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:"); // node:sqlite checks foreign keys by default
db.exec(`
  CREATE TABLE screens (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
  CREATE TABLE seats (screen_id INTEGER NOT NULL REFERENCES screens(id), label TEXT NOT NULL, PRIMARY KEY (screen_id, label)) STRICT;
  CREATE TABLE showings (
    id INTEGER PRIMARY KEY, screen_id INTEGER NOT NULL REFERENCES screens(id), film TEXT NOT NULL,
    starts_at TEXT NOT NULL, price INTEGER NOT NULL CHECK (price >= 0),
    UNIQUE (screen_id, starts_at),
    UNIQUE (id, screen_id)                                              -- lets bookings refer to both columns
  ) STRICT;
  CREATE TABLE bookings (
    id INTEGER PRIMARY KEY,
    showing_id INTEGER NOT NULL, screen_id INTEGER NOT NULL, seat TEXT NOT NULL,
    customer TEXT NOT NULL,
    price_paid INTEGER NOT NULL CHECK (price_paid >= 0),                -- the price then, not the price now
    status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
    cancelled_at TEXT,
    CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)),        -- the two can never disagree
    FOREIGN KEY (showing_id, screen_id) REFERENCES showings (id, screen_id),
    FOREIGN KEY (screen_id, seat) REFERENCES seats (screen_id, label)   -- same screen_id, so the seat is in the right room
  ) STRICT;
  CREATE UNIQUE INDEX one_live_booking_per_seat ON bookings (showing_id, seat) WHERE status = 'booked';

  INSERT INTO screens VALUES (1, 'Large'), (2, 'Small');
  INSERT INTO seats VALUES (1, 'A1'), (1, 'A2'), (1, 'Z9'), (2, 'A1');
  INSERT INTO showings VALUES (10, 1, 'Metropolis', '2026-03-01T19:00Z', 1200), (20, 2, 'Nosferatu', '2026-03-01T19:00Z', 900);
`);

const insert = db.prepare(`INSERT INTO bookings (showing_id, screen_id, seat, customer, price_paid)
                           SELECT id, screen_id, ?, ?, price FROM showings WHERE id = ?`);
const book = (showing: number, seat: string, customer: string) => insert.run(seat, customer, showing);

function refused(label: string, action: () => unknown, rule: RegExp) {
  assert.throws(action, rule);
  console.log(`refused: ${label}`);
}

book(10, "A1", "Ada");
refused("the same seat twice", () => book(10, "A1", "Bob"), /UNIQUE/);
refused("a seat that this screen does not have", () => book(20, "Z9", "Bob"), /FOREIGN KEY/);
refused("cancelled without a date", () => db.exec("UPDATE bookings SET status = 'cancelled'"), /CHECK/);
refused("an unknown status", () => db.exec("UPDATE bookings SET status = 'maybe'"), /CHECK/);
refused("deleting a showing that has bookings", () => db.exec("DELETE FROM showings WHERE id = 10"), /FOREIGN KEY/);
refused("two films on one screen at once", () => db.exec("INSERT INTO showings VALUES (30, 1, 'M', '2026-03-01T19:00Z', 1)"), /UNIQUE/);

// A cancelled seat may be sold again, and the history stays
db.exec("UPDATE bookings SET status = 'cancelled', cancelled_at = '2026-02-20T10:00Z' WHERE customer = 'Ada'");
book(10, "A1", "Bob");

// Raising the price later does not rewrite what Bob paid
db.exec("UPDATE showings SET price = 1500 WHERE id = 10");
const rows = db.prepare(`SELECT b.customer, b.status, b.price_paid, s.film, s.price AS price_now
                         FROM bookings b JOIN showings s ON s.id = b.showing_id ORDER BY b.id`).all() as Record<string, unknown>[];
console.table(rows.map((r) => ({ ...r })));
assert.deepEqual(rows.map((r) => [r.customer, r.status, r.price_paid]), [["Ada", "cancelled", 1200], ["Bob", "booked", 1200]]);
