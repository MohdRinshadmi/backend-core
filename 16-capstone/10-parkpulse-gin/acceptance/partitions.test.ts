/** Milestone M3: one partition for each day, made in time and dropped in time. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { expectInvalid, expectProblem, requireService, collectPages, uniq } from "../../tools/acceptance-kit.ts";
import { ago, DAY, expectFields, newPlace, ok, operator, OPERATOR_KEY, reading, type Partition, type Place, type Spot, type StoredReading, type UsageHour } from "./helpers.ts";

let place: Place;
before(async () => { await requireService(); place = await newPlace(8); });
const RETENTION = Number(process.env.RETENTION_DAYS ?? 30);
const midnight = (daysAgo: number) => { const d = new Date(); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysAgo); };
const iso = (ms: number) => new Date(ms).toISOString();
const history = (spot: Spot, from: string, to: string, limit = 100) =>
  collectPages<StoredReading>(`/spots/${spot.id}/readings?from=${from}&to=${to}&limit=${limit}`, { apiKey: OPERATOR_KEY });

describe("partitions", () => {
  it("cover each day without a gap, from the oldest that is kept to some days ahead", async () => {
    const { data } = ok(await operator.get<{ data: Partition[] }>("/operations/partitions"));
    expectFields(data[0], "name from to size_bytes");
    for (const [i, p] of data.entries()) {
      assert.equal(Date.parse(p.from) % (DAY * 1000), 0, `${p.name} does not begin at midnight in UTC`);
      assert.equal(Date.parse(p.to) - Date.parse(p.from), DAY * 1000, `${p.name} is not one day long`);
      if (i > 0) assert.equal(Date.parse(p.from), Date.parse(data[i - 1]!.to), `there is a gap before ${p.name}`);
    }
    assert.ok(Date.parse(data.at(-1)!.to) >= midnight(-4), "partitions for the next three days must exist already");
    assert.ok(Date.parse(data[0]!.from) <= midnight(7), "a gateway may send readings that are 7 days old");
    assert.ok(Date.parse(data[0]!.to) >= midnight(RETENTION), `${data[0]!.name} is older than ${RETENTION} days`);
  });

  it("take one batch with readings of a whole week, in any order", async () => {
    const spot = place.spots[0]!;
    const times = [3, 0, 6, 1, 5, 2, 4].map((d) => ago(d * DAY + 3600));
    await place.gateway.store(times.map((t, i) => reading(spot, i % 2 === 0, t)));
    const found = await history(spot, ago(7 * DAY), ago(1800), 3);
    assert.deepEqual(found.map((r) => Date.parse(r.recorded_at)), times.map((t) => Date.parse(t)).sort((a, b) => b - a), "newest first, across pages and days");
    expectFields(found[0], "spot_id occupied recorded_at received_at");
    assert.ok(found.every((r) => Date.parse(r.received_at) > Date.now() - 60_000));
  });

  it("keep both sides of midnight apart", async () => {
    const [spot, night] = [place.spots[1]!, midnight(1)];
    await place.gateway.store([reading(spot, true, iso(night - 1)), reading(spot, false, iso(night)), reading(spot, true, iso(night + DAY * 1000 - 1))]);
    const at = async (from: number, to: number) => (await history(spot, iso(from), iso(to))).map((r) => Date.parse(r.recorded_at) - night);
    assert.deepEqual(await at(night, night + DAY * 1000), [DAY * 1000 - 1, 0], "from is included, to is not");
    assert.deepEqual(await at(night - DAY * 1000, night), [-1]);
  });

  it("answer only an operator, and only a sensible question", async () => {
    const spot = place.spots[0]!;
    expectProblem(await operator.get(`/spots/${uniq("spot")}/readings`), 404, "not_found");
    expectInvalid(await operator.get(`/spots/${spot.id}/readings?from=yesterday&to=2026-13-01T00:00:00Z&limit=0`), "from", "to", "limit");
    expectInvalid(await operator.get(`/spots/${spot.id}/readings?from=${ago(0)}&to=${ago(60)}`), "from");
    expectProblem(await operator.get(`/spots/${spot.id}/readings`, { apiKey: place.gateway.key }), 403, "not_allowed");
  });
});

describe("usage", () => {
  const usage = async (from: number, to: number) => ok(await operator.get<{ data: UsageHour[] }>(`/garages/${place.garage.id}/usage?from=${iso(from)}&to=${iso(to)}`)).data
    .map((h) => ({ ...h, hour: iso(Date.parse(h.hour)) })); // with or without milliseconds

  it("is counted for each hour in UTC, and knows late readings, too", async () => {
    const [a, b, c] = place.spots.slice(2, 5) as [Spot, Spot, Spot];
    const start = midnight(2) + 23 * 3_600_000; // the last hour of a day, and the first of the next one
    const minute = (m: number) => iso(start + m * 60_000);
    await place.gateway.store([reading(a, true, minute(0)), reading(b, false, minute(10)), reading(c, false, minute(59)), reading(a, true, minute(60)), reading(b, true, minute(90))]);
    const range = [start, start + 3 * 3_600_000] as const;
    assert.deepEqual(await usage(...range), [{ hour: iso(start), readings: 3, occupied_percent: 33.3 }, { hour: iso(start + 3_600_000), readings: 2, occupied_percent: 100 }]);
    await place.gateway.store([reading(c, true, minute(30))]);
    assert.deepEqual((await usage(...range))[0], { hour: iso(start), readings: 4, occupied_percent: 50 });
  });

  it("has a limit of 7 days", async () => {
    const path = `/garages/${place.garage.id}/usage`;
    expectInvalid(await operator.get(`${path}?from=${ago(8 * DAY)}&to=${ago(0)}`), "from");
    assert.ok(Array.isArray(ok(await operator.get<{ data: UsageHour[] }>(path)).data), "without a range: the last 24 hours");
    expectProblem(await operator.get(`/garages/${uniq("garage")}/usage`), 404, "not_found");
  });
});
