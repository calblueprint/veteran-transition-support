import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildReminders,
  dateBlock,
  daysUntil,
  monthGrid,
  runsOn,
  shiftMonth,
} from "../lib/dashboard.ts";

const workshop = (id, start_date, end_date = null, location = "Berkeley") => ({
  id,
  name: `Workshop ${id}`,
  start_date,
  end_date,
  location,
});

test("date helpers read SQL dates without a timezone shift", () => {
  assert.deepEqual(dateBlock("2026-11-07"), { month: "NOV", day: 7 });
  assert.equal(daysUntil("2026-11-10", "2026-11-07"), 3);
  assert.equal(daysUntil("2026-11-07", "2026-11-07"), 0);
  assert.equal(daysUntil("2026-12-01", "2026-11-30"), 1);
});

test("monthGrid pads to the first weekday and lists every day", () => {
  // November 2026 starts on a Sunday and has 30 days.
  const grid = monthGrid(2026, 11);
  assert.equal(grid.length, 30);
  assert.equal(grid[0], "2026-11-01");
  // December 2026 starts on a Tuesday, so two blank cells come first.
  const december = monthGrid(2026, 12);
  assert.deepEqual(december.slice(0, 3), [null, null, "2026-12-01"]);
  assert.equal(december.length, 2 + 31);
});

test("shiftMonth crosses year boundaries both ways", () => {
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(shiftMonth(2026, 6, 0), { year: 2026, month: 6 });
});

test("runsOn includes every day of a multi-day workshop", () => {
  const multi = workshop("a", "2026-11-07", "2026-11-09");
  assert.equal(runsOn(multi, "2026-11-06"), false);
  assert.equal(runsOn(multi, "2026-11-07"), true);
  assert.equal(runsOn(multi, "2026-11-08"), true);
  assert.equal(runsOn(multi, "2026-11-09"), true);
  assert.equal(runsOn(multi, "2026-11-10"), false);
  assert.equal(runsOn(workshop("b", null), "2026-11-07"), false);
});

test("reminders: unverified accounts get a verify reminder first", () => {
  const reminders = buildReminders({
    workshops: [],
    registeredIds: new Set(),
    verified: false,
    today: "2026-11-01",
  });
  assert.equal(reminders.length, 1);
  assert.equal(reminders[0].kind, "verify");
  assert.equal(reminders[0].href, "/profile#id-verification");
});

test("reminders: only registered events within a week appear, soonest first", () => {
  const workshops = [
    workshop("far", "2026-11-20"),
    workshop("later", "2026-11-06"),
    workshop("today", "2026-11-01"),
    workshop("unregistered", "2026-11-02"),
    workshop("undated", null),
  ];
  const reminders = buildReminders({
    workshops,
    registeredIds: new Set(["far", "later", "today", "undated"]),
    verified: true,
    today: "2026-11-01",
  });
  assert.deepEqual(
    reminders.map(reminder => reminder.id),
    ["soon-today", "soon-later"],
  );
  assert.equal(reminders[0].title, "Workshop today starts today");
  assert.equal(reminders[1].title, "Workshop later starts in 5 days");
  assert.equal(reminders[1].detail, "Nov 6 · Berkeley");
});

test("reminders: no reminders when verified and nothing is coming up", () => {
  assert.deepEqual(
    buildReminders({
      workshops: [workshop("far", "2026-12-25")],
      registeredIds: new Set(["far"]),
      verified: true,
      today: "2026-11-01",
    }),
    [],
  );
});
