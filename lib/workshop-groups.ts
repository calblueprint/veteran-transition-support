import type { Workshop } from "../types/workshop";

/**
 * Splits workshops for the admin list. Workshop dates are SQL DATE strings, so
 * a workshop stays upcoming through its last calendar day. Workshops with no
 * date stay in upcoming (last) so they are not buried with old ones.
 * Upcoming is soonest first; past is most recent first.
 */
export function groupWorkshops(workshops: Workshop[], today: string) {
  const upcoming: Workshop[] = [];
  const past: Workshop[] = [];

  for (const workshop of workshops) {
    const lastDay = (workshop.end_date ?? workshop.start_date)?.slice(0, 10);
    if (lastDay && lastDay < today) past.push(workshop);
    else upcoming.push(workshop);
  }

  const start = (workshop: Workshop) => workshop.start_date ?? "";
  upcoming.sort((a, b) => {
    if (!a.start_date || !b.start_date) {
      return Number(!a.start_date) - Number(!b.start_date);
    }
    return start(a).localeCompare(start(b));
  });
  past.sort((a, b) => start(b).localeCompare(start(a)));

  return { upcoming, past };
}
