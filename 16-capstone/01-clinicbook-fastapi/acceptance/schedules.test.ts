/** Milestone M4: opening hours, time zones and daylight-saving changes. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, requireService } from "../../tools/acceptance-kit.ts";
import { BERLIN, dateIn, DAY_MS, everyDay, expectFields, localTime, newClinic, newPractice, newStaff, setSchedule, slots } from "./helpers.ts";

before(() => requireService());

/** The next dates on which clocks go forward and back, found with the time zone database and not hard-coded. */
function clockChanges(zone: string): { forward: string; back: string } {
  const offsetMin = (t: number) => (Date.parse(`${localTime(new Date(t), zone)}Z`) - t) / 60_000;
  const found: Partial<Record<"forward" | "back", string>> = {};
  const start = Math.floor(Date.now() / DAY_MS) * DAY_MS + 2 * DAY_MS;
  for (let t = start; t < start + 380 * DAY_MS && !(found.forward && found.back); t += 3_600_000) {
    const change = offsetMin(t + 3_600_000) - offsetMin(t);
    if (change !== 0) found[change > 0 ? "forward" : "back"] ??= localTime(new Date(t), zone).slice(0, 10);
  }
  assert.ok(found.forward && found.back, `${zone} has no clock changes`);
  return found as { forward: string; back: string };
}
const times = (list: { local_start: string }[]) => list.map((s) => s.local_start.slice(11, 16));

describe("schedules", () => {
  it("replace the old one and can be read by everybody", async () => {
    const { doctor } = await newPractice();
    const path = `/doctors/${doctor.user.id}/schedule`;
    const json = { slot_minutes: 45, weekly: [{ weekday: 1, start_time: "08:00", end_time: "12:00" }, { weekday: 1, start_time: "13:00", end_time: "24:00" }] };
    const put = await api.put(path, { token: doctor.token, json });
    expectStatus(put, 200);
    const got = await api.get(path);
    expectStatus(got, 200);
    assert.deepEqual(got.body, put.body);
    expectFields(got.body, "doctor_id slot_minutes weekly updated_at");
    assert.deepEqual([got.body.slot_minutes, got.body.weekly], [45, json.weekly]);
    expectProblem(await api.get("/doctors/unknown/schedule"), 404, "not_found");
  });

  it("refuse impossible opening hours and name the exact field", async () => {
    const { doctor } = await newPractice();
    const put = (slot_minutes: unknown, ...weekly: object[]) => api.put(`/doctors/${doctor.user.id}/schedule`, { token: doctor.token, json: { slot_minutes, weekly } });
    const ok = { weekday: 1, start_time: "09:00", end_time: "12:00" };
    expectInvalid(await put(0, ok), "slot_minutes");
    expectInvalid(await put(30, ok, { ...ok, weekday: 8 }), "weekly[1].weekday");
    expectInvalid(await put(30, { ...ok, start_time: "9:00" }), "weekly[0].start_time");
    expectInvalid(await put(30, { ...ok, end_time: "09:00" }), "weekly[0].end_time");
    expectInvalid(await put(30, ok, { ...ok, start_time: "11:00", end_time: "13:00" }), "weekly[1].start_time"); // overlaps the first
    expectStatus(await put(30, ok, { ...ok, start_time: "12:00", end_time: "13:00" }), 200); // touching is fine
  });
});

describe("free slots", () => {
  it("follow the clinic's clock, whatever the server's time zone is", async () => {
    // Kolkata is 5 h 30 min ahead of UTC, New York is behind it and changes its clocks on other days than Berlin.
    await Promise.all([BERLIN, "America/New_York", "Asia/Kolkata"].map(async (zone) => {
      const { doctor } = await newPractice(zone);
      const date = dateIn(7, zone);
      const list = await slots(doctor.user.id, date);
      assert.deepEqual(times(list), ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
      for (const s of list) {
        expectFields(s, "starts_at ends_at local_start time_zone");
        assert.match(s.starts_at, /Z$/, "instants are sent in UTC with Z");
        assert.equal(localTime(s.starts_at, zone), s.local_start);
        assert.equal(Date.parse(s.ends_at) - Date.parse(s.starts_at), 30 * 60_000);
        assert.equal(s.time_zone, zone);
      }
    }));
  });

  it("keep the local time when the clocks change", async () => {
    const { doctor } = await newPractice();
    const { forward, back } = clockChanges(BERLIN);
    for (const date of [forward, back]) {
      const dayBefore = new Date(Date.parse(`${date}T12:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
      const list = await slots(doctor.user.id, dayBefore, date);
      const [a, b] = [list[0]!, list[6]!];
      assert.deepEqual([a.local_start, b.local_start], [`${dayBefore}T09:00:00`, `${date}T09:00:00`]);
      const hours = (Date.parse(b.starts_at) - Date.parse(a.starts_at)) / 3_600_000;
      assert.equal(hours, date === forward ? 23 : 25);
    }
  });

  it("are right during the night of the change", async () => {
    const doctor = await newStaff(await newClinic(), "doctor");
    await setSchedule(doctor.user.id, 30, everyDay("01:00", "04:00"));
    const { forward, back } = clockChanges(BERLIN);
    const spring = await slots(doctor.user.id, forward);
    assert.deepEqual(times(spring), ["01:00", "01:30", "03:00", "03:30"], "02:00 to 03:00 does not exist on this night");
    const autumn = await slots(doctor.user.id, back);
    assert.deepEqual(times(autumn), ["01:00", "01:30", "02:00", "02:30", "02:00", "02:30", "03:00", "03:30"], "02:00 to 03:00 happens twice");
    for (const list of [spring, autumn]) {
      for (let i = 1; i < list.length; i++) assert.equal(list[i]!.starts_at, list[i - 1]!.ends_at, "slots must follow each other without gaps or overlaps");
    }
  });

  it("drop the rest of a window that is too short for a slot", async () => {
    const { doctor } = await newPractice();
    await setSchedule(doctor.user.id, 50, everyDay("09:00", "11:00"));
    assert.deepEqual(times(await slots(doctor.user.id, dateIn(7))), ["09:00", "09:50"]);
  });

  it("never lie in the past", async () => {
    const { doctor } = await newPractice();
    await setSchedule(doctor.user.id, 5, everyDay("00:00", "24:00"));
    const today = await slots(doctor.user.id, dateIn(-1), dateIn(0));
    for (const s of today) assert.ok(Date.parse(s.starts_at) > Date.now() - 2000, `${s.starts_at} has already started`);
  });

  it("check the requested period", async () => {
    const { doctor } = await newPractice();
    const get = (query: string) => api.get(`/doctors/${doctor.user.id}/slots?${query}`);
    expectInvalid(await get(""), "from", "to");
    expectInvalid(await get("from=2027-02-30&to=tomorrow"), "from", "to");
    expectInvalid(await get(`from=${dateIn(5)}&to=${dateIn(4)}`), "to");
    expectInvalid(await get(`from=${dateIn(5)}&to=${dateIn(40)}`), "to");
    expectInvalid(await get(`from=${dateIn(402)}&to=${dateIn(403)}`), "to");
    expectProblem(await api.get(`/doctors/unknown/slots?from=${dateIn(1)}&to=${dateIn(1)}`), 404, "not_found");
  });

  it("are empty without opening hours", async () => {
    const doctor = await newStaff(await newClinic(), "doctor");
    assert.deepEqual(await slots(doctor.user.id, dateIn(1), dateIn(7)), []);
  });
});
