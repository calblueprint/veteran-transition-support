import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dateRange,
  DEFAULT_FILTERS,
  filterEvents,
  formatOf,
  locationOptions,
  longDate,
} from "../lib/events-filter.ts";

const w = (id, start_date, extra = {}) => ({
  id,
  name: `Workshop ${id}`,
  description: null,
  start_date,
  end_date: null,
  location: "Berkeley",
  capacity: null,
  ...extra,
});
// 2026-12-08 is a Tuesday.
const TODAY = "2026-12-08";
const run = (workshops, filters = {}, registered = []) =>
  filterEvents(
    workshops,
    { ...DEFAULT_FILTERS, ...filters },
    new Set(registered),
    TODAY,
  ).map(x => x.id);

test("format comes from the location text", () => {
  assert.equal(formatOf(w("a", null, { location: "Online" })), "remote");
  assert.equal(formatOf(w("a", null, { location: "Zoom call" })), "remote");
  assert.equal(formatOf(w("a", null, { location: "MLK Hall" })), "in-person");
  assert.equal(formatOf(w("a", null, { location: null })), null);
});

test("date ranges", () => {
  assert.deepEqual(dateRange("any", TODAY), null);
  assert.deepEqual(dateRange("tomorrow", TODAY), ["2026-12-09", "2026-12-09"]);
  assert.deepEqual(dateRange("weekend", TODAY), ["2026-12-12", "2026-12-13"]);
  assert.deepEqual(dateRange("week", TODAY), ["2026-12-08", "2026-12-12"]);
  assert.deepEqual(dateRange("month", TODAY), ["2026-12-08", "2026-12-31"]);
  assert.deepEqual(dateRange("next-month", TODAY), [
    "2027-01-01",
    "2027-01-31",
  ]);
  // On a Sunday the weekend is just that day and the day before.
  assert.deepEqual(dateRange("weekend", "2026-12-13"), [
    "2026-12-12",
    "2026-12-13",
  ]);
});

test("filters by date, including multi-day events in progress", () => {
  const list = [
    w("today", TODAY),
    w("running", "2026-12-06", { end_date: "2026-12-09" }),
    w("jan", "2027-01-15"),
    w("none", null),
  ];
  assert.deepEqual(run(list, { date: "today" }), ["running", "today"].sort());
  assert.deepEqual(run(list, { date: "next-month" }), ["jan"]);
});

test("search, format, location and registered only", () => {
  const list = [
    w("a", "2026-12-10", { name: "Resume Workshop" }),
    w("b", "2026-12-11", { location: "Online", description: "Networking" }),
    w("c", "2026-12-12", { location: "Oakland" }),
  ];
  assert.deepEqual(run(list, { query: "resume" }), ["a"]);
  assert.deepEqual(run(list, { query: "networking" }), ["b"]);
  assert.deepEqual(run(list, { format: "remote" }), ["b"]);
  assert.deepEqual(run(list, { format: "in-person" }), ["a", "c"]);
  assert.deepEqual(run(list, { location: "Oakland" }), ["c"]);
  assert.deepEqual(run(list, { registeredOnly: true }, ["c"]), ["c"]);
});

test("sorting keeps undated events last", () => {
  const list = [
    w("none", null, { name: "A first" }),
    w("late", "2026-12-20", { name: "Zed" }),
    w("soon", "2026-12-10", { name: "Mid" }),
  ];
  assert.deepEqual(run(list), ["soon", "late", "none"]);
  assert.deepEqual(run(list, { sort: "latest" }), ["late", "soon", "none"]);
  assert.deepEqual(run(list, { sort: "name" }), ["none", "soon", "late"]);
});

test("location options are unique and sorted; long date reads well", () => {
  assert.deepEqual(
    locationOptions([
      w("a", null, { location: "Oakland" }),
      w("b", null, { location: "Berkeley" }),
      w("c", null, { location: "Oakland" }),
      w("d", null, { location: null }),
    ]),
    ["Berkeley", "Oakland"],
  );
  assert.equal(longDate("2026-11-07"), "Saturday, November 7");
});
