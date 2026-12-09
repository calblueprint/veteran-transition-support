"use client";

import type { ParticipantProfile } from "@/lib/participant-profile";
import type { Workshop } from "@/types/workshop";
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchUpcomingWorkshops } from "@/actions/supabase/queries/workshops";
import { useAuth } from "@/contexts/AuthContext";
import {
  buildReminders,
  dateBlock,
  monthGrid,
  monthName,
  runsOn,
  shiftMonth,
  shortDate,
} from "@/lib/dashboard";
import { createMyEventsData, localToday } from "@/lib/my-events";
import { supabase } from "@/lib/supabase";
import {
  BellIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ClockIcon,
  CloseIcon,
  LockIcon,
  PinIcon,
} from "./dashboard-icons";
import styles from "./dashboard.module.css";
import { ParticipantAccess } from "./participant-access";
import { ParticipantShell } from "./participant-shell";

const api = createMyEventsData(supabase);
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const VISIBLE_EVENTS = 4;

export function DashboardContent() {
  return (
    <ParticipantAccess>
      {(user, profile) =>
        profile && <Dashboard userId={user.id} profile={profile} />
      }
    </ParticipantAccess>
  );
}

function Dashboard({
  userId,
  profile,
}: {
  userId: string;
  profile: ParticipantProfile;
}) {
  const [workshops, setWorkshops] = useState<Workshop[] | null>(null);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([fetchUpcomingWorkshops(), api.list(userId)])
      .then(([upcoming, mine]) => {
        if (!active) return;
        setWorkshops(upcoming);
        setRegisteredIds(new Set(mine.map(event => event.workshop.id)));
      })
      .catch(() => {
        if (active)
          setError("Could not load your dashboard. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  function retry() {
    setError("");
    setWorkshops(null);
    setAttempt(value => value + 1);
  }

  return (
    <DashboardView
      profile={profile}
      workshops={workshops}
      registeredIds={registeredIds}
      error={error}
      onRetry={retry}
    />
  );
}

/** The dashboard layout itself. It takes its data as props so it is easy to preview. */
export function DashboardView({
  profile,
  workshops,
  registeredIds,
  error,
  onRetry,
  today = localToday(),
}: {
  profile: Pick<
    ParticipantProfile,
    "first_name" | "last_name" | "verification_status"
  >;
  workshops: Workshop[] | null;
  registeredIds: Set<string>;
  error: string;
  onRetry: () => void;
  today?: string;
}) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const { isAdmin } = useAuth();
  // CHANGED: admins are not participants, so they never get verify prompts.
  const verified = profile.verification_status || isAdmin;

  const reminders = buildReminders({
    workshops: workshops ?? [],
    registeredIds,
    verified,
    today,
  }).filter(reminder => !dismissed.has(reminder.id));
  const shown = workshops
    ? showAll
      ? workshops
      : workshops.slice(0, VISIBLE_EVENTS)
    : [];

  return (
    <ParticipantShell profile={profile} active="home">
      <main className={styles.content}>
        <header className={styles.pageHeading}>
          <h1>Welcome back, {profile.first_name}</h1>
          <div className={styles.goldRule} />
        </header>

        <section className={styles.card} aria-labelledby="reminders-title">
          <div className={styles.cardHead}>
            <h2 id="reminders-title">Reminders</h2>
            {reminders.length > 0 && (
              <span className={styles.count}>{reminders.length}</span>
            )}
          </div>
          {reminders.length === 0 ? (
            <p className={styles.empty}>
              You’re all caught up. New reminders will show up here.
            </p>
          ) : (
            reminders.map(reminder => (
              <div
                key={reminder.id}
                className={`${styles.reminder} ${
                  reminder.kind === "soon"
                    ? styles.reminderSoon
                    : styles.reminderVerify
                }`}
              >
                <span className={styles.reminderIcon}>
                  {reminder.kind === "soon" ? <ClockIcon /> : <BellIcon />}
                </span>
                <div className={styles.reminderText}>
                  <p>{reminder.title}</p>
                  <p>{reminder.detail}</p>
                </div>
                <Link href={reminder.href} className={styles.textLink}>
                  {reminder.action}
                </Link>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={`Dismiss: ${reminder.title}`}
                  onClick={() =>
                    setDismissed(current => new Set(current).add(reminder.id))
                  }
                >
                  <CloseIcon size={16} />
                </button>
              </div>
            ))
          )}
        </section>

        <div className={styles.row}>
          <section
            className={`${styles.card} ${styles.eventsCard}`}
            aria-labelledby="events-title"
          >
            <div className={styles.cardHead}>
              <div>
                <h2 id="events-title">Upcoming events</h2>
                {workshops && workshops.length > 0 && (
                  <p className={styles.subtle}>
                    Showing {shown.length} of {workshops.length}
                  </p>
                )}
              </div>
              <Link href="/events" className={styles.textLink}>
                View all →
              </Link>
            </div>

            {error ? (
              <div role="alert" className={styles.errorBox}>
                <p>{error}</p>
                <button type="button" onClick={onRetry}>
                  Try again
                </button>
              </div>
            ) : !workshops ? (
              <p role="status" className={styles.empty}>
                Loading events…
              </p>
            ) : workshops.length === 0 ? (
              <p className={styles.empty}>
                There are no upcoming events right now. Please check back soon.
              </p>
            ) : (
              <>
                <ul className={styles.eventList}>
                  {shown.map(workshop => (
                    <li key={workshop.id}>
                      <EventCard
                        workshop={workshop}
                        registered={registeredIds.has(workshop.id)}
                        verified={verified}
                        isAdmin={isAdmin}
                      />
                    </li>
                  ))}
                </ul>
                {workshops.length > VISIBLE_EVENTS && (
                  <button
                    type="button"
                    className={styles.showMore}
                    aria-expanded={showAll}
                    onClick={() => setShowAll(value => !value)}
                  >
                    {showAll ? "Show fewer events" : "Show more events"}
                    {showAll ? (
                      <ChevronUpIcon size={16} />
                    ) : (
                      <ChevronDownIcon size={16} />
                    )}
                  </button>
                )}
              </>
            )}
          </section>

          <CalendarCard workshops={workshops ?? []} today={today} />
        </div>
      </main>
    </ParticipantShell>
  );
}

function EventCard({
  workshop,
  registered,
  verified,
  isAdmin,
}: {
  workshop: Workshop;
  registered: boolean;
  verified: boolean;
  isAdmin: boolean;
}) {
  const start = workshop.start_date;
  const block = start ? dateBlock(start) : null;
  const end = workshop.end_date;
  const when = start
    ? end && end !== start
      ? `${shortDate(start)} – ${shortDate(end)}`
      : shortDate(start)
    : "Date not set";

  return (
    <article className={styles.event}>
      <div className={styles.eventTop}>
        {block && (
          <div className={styles.dateBlock} aria-hidden="true">
            <span>{block.month}</span>
            <strong>{block.day}</strong>
          </div>
        )}
        <div className={styles.eventInfo}>
          <h3>
            <Link href={`/events/${workshop.id}`}>{workshop.name}</Link>
          </h3>
          {workshop.location && (
            <span className={styles.tag}>
              <PinIcon size={13} />
              {workshop.location}
            </span>
          )}
          <p className={styles.subtle}>{when}</p>
        </div>
      </div>
      <div className={styles.eventActions}>
        {registered ? (
          <div className={styles.registered}>
            <CheckCircleIcon size={16} />
            You’re registered
          </div>
        ) : isAdmin ? (
          <Link
            href={`/events/${workshop.id}`}
            className={styles.registerButton}
          >
            View event
          </Link>
        ) : !verified ? (
          <Link
            href="/profile#id-verification"
            className={styles.verifiedOnly}
            aria-label="Verified veterans only. Verify your account to register."
          >
            <LockIcon size={16} />
            Verified veterans only
          </Link>
        ) : (
          <Link
            href={`/events/${workshop.id}`}
            className={styles.registerButton}
          >
            Register
          </Link>
        )}
      </div>
    </article>
  );
}

function CalendarCard({
  workshops,
  today,
}: {
  workshops: Workshop[];
  today: string;
}) {
  const now = {
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  };
  const [view, setView] = useState(now);
  const [selected, setSelected] = useState(today);
  const cells = monthGrid(view.year, view.month);
  const dayEvents = workshops.filter(workshop => runsOn(workshop, selected));
  const selectedLabel = new Date(`${selected}T00:00:00Z`).toLocaleDateString(
    "en-US",
    { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" },
  );

  return (
    <section
      className={`${styles.card} ${styles.calendarCard}`}
      aria-labelledby="calendar-title"
    >
      <div className={styles.cardHead}>
        <div>
          <h2 id="calendar-title">Calendar</h2>
          <p className={styles.subtle}>
            {monthName(view.month)} {view.year}
          </p>
        </div>
        <div className={styles.arrows}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Previous month"
            onClick={() => setView(shiftMonth(view.year, view.month, -1))}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Next month"
            onClick={() => setView(shiftMonth(view.year, view.month, 1))}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </div>
      <div className={styles.days} role="grid" aria-label="Calendar">
        {WEEKDAYS.map((day, index) => (
          <span key={index} className={styles.weekday} role="columnheader">
            {day}
          </span>
        ))}
        {cells.map((iso, index) => {
          if (!iso) return <span key={`blank-${index}`} />;
          const day = Number(iso.slice(8, 10));
          const hasEvent = workshops.some(workshop => runsOn(workshop, iso));
          const classes = [
            styles.day,
            iso === today ? styles.dayToday : "",
            iso === selected ? styles.daySelected : "",
          ].join(" ");
          return (
            <button
              key={iso}
              type="button"
              className={classes}
              aria-pressed={iso === selected}
              aria-label={`${monthName(view.month)} ${day}, ${view.year}${
                hasEvent ? ", has events" : ""
              }`}
              onClick={() => setSelected(iso)}
            >
              <span>{day}</span>
              <span
                className={hasEvent ? styles.dot : styles.dotEmpty}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
      <div className={styles.dayEvents}>
        <p className={styles.dayLabel}>{selectedLabel}</p>
        {dayEvents.length === 0 ? (
          <p className={styles.dayEmpty}>No upcoming events</p>
        ) : (
          dayEvents.map(workshop => (
            <Link
              key={workshop.id}
              href={`/events/${workshop.id}`}
              className={styles.dayEvent}
            >
              <span className={styles.bar} />
              <span>
                <strong>{workshop.name}</strong>
                {workshop.location && <small>{workshop.location}</small>}
              </span>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
