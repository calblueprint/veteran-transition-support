import assert from "node:assert/strict";
import { test } from "node:test";
import { groupWorkshops } from "../lib/workshop-groups.ts";

const workshop = (id, start_date, end_date = null) => ({
  id,
  name: `Workshop ${id}`,
  start_date,
  end_date,
});

test("splits upcoming and past, newest past first, soonest upcoming first", () => {
  const { upcoming, past } = groupWorkshops(
    [
      workshop("old", "2026-01-05"),
      workshop("later", "2026-12-20"),
      workshop("older", "2025-06-01"),
      workshop("soon", "2026-12-10"),
    ],
    "2026-12-08",
  );
  assert.deepEqual(
    upcoming.map(w => w.id),
    ["soon", "later"],
  );
  assert.deepEqual(
    past.map(w => w.id),
    ["old", "older"],
  );
});

test("an event ending today or a multi-day event in progress is upcoming", () => {
  const { upcoming, past } = groupWorkshops(
    [
      workshop("today", "2026-12-08"),
      workshop("running", "2026-12-06", "2026-12-09"),
      workshop("ended", "2026-12-01", "2026-12-07"),
    ],
    "2026-12-08",
  );
  assert.deepEqual(upcoming.map(w => w.id).sort(), ["running", "today"]);
  assert.deepEqual(
    past.map(w => w.id),
    ["ended"],
  );
});

test("undated workshops stay in upcoming, after dated ones", () => {
  const { upcoming, past } = groupWorkshops(
    [workshop("none", null), workshop("dated", "2026-12-20")],
    "2026-12-08",
  );
  assert.deepEqual(
    upcoming.map(w => w.id),
    ["dated", "none"],
  );
  assert.equal(past.length, 0);
});
