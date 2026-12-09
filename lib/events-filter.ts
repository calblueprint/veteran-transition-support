import type { Workshop } from "../types/workshop";

// Small date helpers are local so this file has no runtime imports and can be
// run directly by the node test runner.
function dateParts(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return { year, month, day };
}
function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export type DateFilter =
  "any" | "today" | "tomorrow" | "weekend" | "week" | "month" | "next-month";
export type FormatFilter = "any" | "in-person" | "remote";
export type SortOption = "soonest" | "latest" | "name";

export const DATE_OPTIONS: { value: DateFilter; label: string }[] = [
  { value: "any", label: "Any date" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "weekend", label: "This weekend" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "next-month", label: "Next month" },
];
export const FORMAT_OPTIONS: { value: FormatFilter; label: string }[] = [
  { value: "any", label: "Any format" },
  { value: "in-person", label: "In person" },
  { value: "remote", label: "Remote" },
];
export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "soonest", label: "Soonest" },
  { value: "latest", label: "Latest" },
  { value: "name", label: "Name A to Z" },
];

export type EventFilters = {
  query: string;
  date: DateFilter;
  format: FormatFilter;
  /** "" means any location. */
  location: string;
  registeredOnly: boolean;
  sort: SortOption;
};

export const DEFAULT_FILTERS: EventFilters = {
  query: "",
  date: "any",
  format: "any",
  location: "",
  registeredOnly: false,
  sort: "soonest",
};

/** Workshops have no format column, so read it from the location text. */
export function formatOf(workshop: Workshop): "in-person" | "remote" | null {
  if (!workshop.location) return null;
  return /\b(online|remote|virtual|zoom|webinar)\b/i.test(workshop.location)
    ? "remote"
    : "in-person";
}

function addDays(iso: string, days: number): string {
  const { year, month, day } = dateParts(iso);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return isoDate(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  );
}

/** Inclusive [from, to] range for a date filter, or null for "any". */
export function dateRange(
  filter: DateFilter,
  today: string,
): [string, string] | null {
  const { year, month } = dateParts(today);
  const weekday = new Date(
    Date.UTC(year, month - 1, dateParts(today).day),
  ).getUTCDay();
  switch (filter) {
    case "any":
      return null;
    case "today":
      return [today, today];
    case "tomorrow":
      return [addDays(today, 1), addDays(today, 1)];
    case "weekend": {
      // Saturday and Sunday of this week; on Sunday it is just today.
      const saturday = weekday === 0 ? -1 : 6 - weekday;
      return [addDays(today, saturday), addDays(today, saturday + 1)];
    }
    case "week":
      // Today through the coming Saturday (weeks start on Sunday).
      return [today, addDays(today, 6 - weekday)];
    case "month": {
      const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
      return [today, isoDate(year, month, last)];
    }
    case "next-month": {
      const next = shiftMonth(year, month, 1);
      const last = new Date(Date.UTC(next.year, next.month, 0)).getUTCDate();
      return [
        isoDate(next.year, next.month, 1),
        isoDate(next.year, next.month, last),
      ];
    }
  }
}

/** True when any day of the workshop falls inside the range. */
function overlaps(workshop: Workshop, [from, to]: [string, string]): boolean {
  if (!workshop.start_date) return false;
  const start = workshop.start_date.slice(0, 10);
  const end = (workshop.end_date ?? workshop.start_date).slice(0, 10);
  return start <= to && end >= from;
}

export function locationOptions(workshops: Workshop[]): string[] {
  return [
    ...new Set(
      workshops.map(workshop => workshop.location?.trim()).filter(Boolean),
    ),
  ].sort((a, b) => (a as string).localeCompare(b as string)) as string[];
}

export function filtersActive(filters: EventFilters): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.date !== "any" ||
    filters.format !== "any" ||
    filters.location !== "" ||
    filters.registeredOnly
  );
}

export function filterEvents(
  workshops: Workshop[],
  filters: EventFilters,
  registeredIds: Set<string>,
  today: string,
): Workshop[] {
  const query = filters.query.trim().toLowerCase();
  const range = dateRange(filters.date, today);

  const result = workshops.filter(workshop => {
    if (
      query &&
      !`${workshop.name} ${workshop.location ?? ""} ${workshop.description ?? ""}`
        .toLowerCase()
        .includes(query)
    )
      return false;
    if (range && !overlaps(workshop, range)) return false;
    if (filters.format !== "any" && formatOf(workshop) !== filters.format)
      return false;
    if (filters.location && workshop.location?.trim() !== filters.location)
      return false;
    if (filters.registeredOnly && !registeredIds.has(workshop.id)) return false;
    return true;
  });

  const start = (workshop: Workshop) => workshop.start_date ?? "";
  // Undated events always sort last.
  result.sort((a, b) => {
    if (filters.sort === "name") return a.name.localeCompare(b.name);
    if (!a.start_date || !b.start_date)
      return Number(!a.start_date) - Number(!b.start_date);
    return filters.sort === "latest"
      ? start(b).localeCompare(start(a))
      : start(a).localeCompare(start(b));
  });
  return result;
}

/** "Saturday, November 7" */
export function longDate(iso: string): string {
  const { year, month, day } = dateParts(iso);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
