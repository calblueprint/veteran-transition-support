import type { Workshop } from "../types/workshop";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Workshop dates are SQL DATE strings; read them without any timezone shift. */
export function dateParts(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return { year, month, day };
}

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function monthName(month: number): string {
  return MONTHS[month - 1];
}

/** "Nov" and "7" for the little date block on an event card. */
export function dateBlock(iso: string) {
  const { month, day } = dateParts(iso);
  return { month: monthName(month).slice(0, 3).toUpperCase(), day };
}

/** "Nov 7" */
export function shortDate(iso: string): string {
  const { month, day } = dateParts(iso);
  return `${monthName(month).slice(0, 3)} ${day}`;
}

/** Whole days from `today` to `iso`, both YYYY-MM-DD. */
export function daysUntil(iso: string, today: string): number {
  const a = dateParts(iso);
  const b = dateParts(today);
  const diff =
    Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day);
  return Math.round(diff / 86_400_000);
}

/** The cells of a month grid: leading blanks (null), then ISO dates. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: days }, (_, index) =>
      isoDate(year, month, index + 1),
    ),
  ];
}

/** Moves a year and month by `delta` months. */
export function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** True when the workshop runs on `day` (inclusive of multi-day events). */
export function runsOn(workshop: Workshop, day: string): boolean {
  if (!workshop.start_date) return false;
  const start = workshop.start_date.slice(0, 10);
  const end = (workshop.end_date ?? workshop.start_date).slice(0, 10);
  return start <= day && day <= end;
}

export type Reminder = {
  id: string;
  kind: "verify" | "soon";
  title: string;
  detail: string;
  href: string;
  action: string;
};

/**
 * Reminders come from real data only: an unverified account, and registered
 * events that start within the next week.
 */
export function buildReminders({
  workshops,
  registeredIds,
  verified,
  today,
}: {
  workshops: Workshop[];
  registeredIds: Set<string>;
  verified: boolean;
  today: string;
}): Reminder[] {
  const reminders: Reminder[] = [];
  if (!verified) {
    reminders.push({
      id: "verify",
      kind: "verify",
      title: "Verify your account to register for events",
      detail: "Upload an ID photo on your profile. An admin will review it.",
      href: "/profile#id-verification",
      action: "Verify now →",
    });
  }
  const soon = workshops
    .filter(
      workshop =>
        registeredIds.has(workshop.id) &&
        workshop.start_date !== null &&
        daysUntil(workshop.start_date, today) >= 0 &&
        daysUntil(workshop.start_date, today) <= 7,
    )
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""));
  for (const workshop of soon.slice(0, 2)) {
    const days = daysUntil(workshop.start_date as string, today);
    reminders.push({
      id: `soon-${workshop.id}`,
      kind: "soon",
      title: `${workshop.name} ${
        days === 0
          ? "starts today"
          : days === 1
            ? "starts tomorrow"
            : `starts in ${days} days`
      }`,
      detail: [shortDate(workshop.start_date as string), workshop.location]
        .filter(Boolean)
        .join(" · "),
      href: `/events/${workshop.id}`,
      action: "View event →",
    });
  }
  return reminders;
}
