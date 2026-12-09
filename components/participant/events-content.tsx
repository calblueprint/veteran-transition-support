"use client";

import type { EventFilters } from "@/lib/events-filter";
import type { ParticipantProfile } from "@/lib/participant-profile";
import type { Workshop } from "@/types/workshop";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { fetchUpcomingWorkshops } from "@/actions/supabase/queries/workshops";
import { useAuth } from "@/contexts/AuthContext";
import { dateBlock, shortDate } from "@/lib/dashboard";
import {
  DATE_OPTIONS,
  DEFAULT_FILTERS,
  filterEvents,
  filtersActive,
  FORMAT_OPTIONS,
  formatOf,
  locationOptions,
  longDate,
  SORT_OPTIONS,
} from "@/lib/events-filter";
import { createMyEventsData, localToday } from "@/lib/my-events";
import { supabase } from "@/lib/supabase";
import {
  CalendarIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  CloseIcon,
  LockIcon,
  MonitorIcon,
  PinIcon,
  SearchIcon,
  UsersIcon,
} from "./dashboard-icons";
import dash from "./dashboard.module.css";
import styles from "./events.module.css";
import { ParticipantAccess } from "./participant-access";
import { ParticipantShell } from "./participant-shell";

const api = createMyEventsData(supabase);
const PAGE_SIZE = 9;

type Profile = Pick<
  ParticipantProfile,
  "first_name" | "last_name" | "verification_status"
>;

export function EventsContent() {
  return (
    <ParticipantAccess>
      {(user, profile) =>
        profile && <Events userId={user.id} profile={profile} />
      }
    </ParticipantAccess>
  );
}

function Events({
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
        if (active) setError("Could not load events. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  return (
    <EventsView
      profile={profile}
      workshops={workshops}
      registeredIds={registeredIds}
      error={error}
      onRetry={() => {
        setError("");
        setWorkshops(null);
        setAttempt(value => value + 1);
      }}
    />
  );
}

export function EventsView({
  profile,
  workshops,
  registeredIds,
  error,
  onRetry,
  today = localToday(),
}: {
  profile: Profile;
  workshops: Workshop[] | null;
  registeredIds: Set<string>;
  error: string;
  onRetry: () => void;
  today?: string;
}) {
  const { isAdmin } = useAuth();
  // Admins are not participants, so they never see verification prompts.
  const verified = profile.verification_status || isAdmin;
  const [filters, setFilters] = useState<EventFilters>(DEFAULT_FILTERS);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Workshop | null>(null);

  const results = useMemo(
    () => filterEvents(workshops ?? [], filters, registeredIds, today),
    [workshops, filters, registeredIds, today],
  );
  const locations = useMemo(
    () => locationOptions(workshops ?? []),
    [workshops],
  );
  const shown = results.slice(0, visible);

  function update(patch: Partial<EventFilters>) {
    setFilters(current => ({ ...current, ...patch }));
    setVisible(PAGE_SIZE);
  }

  const query = filters.query.trim();
  const countText =
    results.length === 0 && query
      ? `0 results for “${query}”`
      : `${results.length} ${results.length === 1 ? "event" : "events"}`;

  return (
    <ParticipantShell profile={profile} active="events">
      <main className={dash.content}>
        <header className={dash.pageHeading}>
          <h1>Events</h1>
          <div className={dash.goldRule} />
        </header>

        <section className={styles.filters} aria-label="Filter events">
          <div className={styles.filterRow}>
            <label className={styles.search}>
              <SearchIcon size={18} />
              <span className={styles.srOnly}>Search events</span>
              <input
                type="search"
                value={filters.query}
                placeholder="Search events"
                onChange={event => update({ query: event.target.value })}
              />
              {filters.query && (
                <button
                  type="button"
                  className={styles.clearInput}
                  aria-label="Clear search"
                  onClick={() => update({ query: "" })}
                >
                  <CloseIcon size={16} />
                </button>
              )}
            </label>
            <FilterMenu
              label="Date"
              options={DATE_OPTIONS}
              value={filters.date}
              onChange={date => update({ date })}
            />
            <FilterMenu
              label="Format"
              options={FORMAT_OPTIONS}
              value={filters.format}
              onChange={format => update({ format })}
            />
            <FilterMenu
              label="Location"
              options={[
                { value: "", label: "Any location" },
                ...locations.map(location => ({
                  value: location,
                  label: location,
                })),
              ]}
              value={filters.location}
              onChange={location => update({ location })}
              alignRight
            />
          </div>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={filters.registeredOnly}
              onChange={event =>
                update({ registeredOnly: event.target.checked })
              }
            />
            Registered only
          </label>
        </section>

        <div className={styles.resultsHead}>
          <h2 className={styles.count} aria-live="polite">
            {workshops ? countText : "Loading events…"}
          </h2>
          <FilterMenu
            label="Sort"
            options={SORT_OPTIONS}
            value={filters.sort}
            onChange={sort => update({ sort })}
            alignRight
          />
        </div>

        {error ? (
          <div role="alert" className={dash.errorBox}>
            <p>{error}</p>
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : !workshops ? (
          <p role="status" className={dash.empty}>
            Loading events…
          </p>
        ) : results.length === 0 ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>
              <SearchIcon size={22} />
            </span>
            <h3>No events found</h3>
            <p>
              {workshops.length === 0
                ? "There are no upcoming events right now. Please check back soon."
                : "Try a different word or clear your filters."}
            </p>
            {workshops.length > 0 && filtersActive(filters) && (
              <button
                type="button"
                className={styles.outlineButton}
                onClick={() => update({ ...DEFAULT_FILTERS })}
              >
                {query ? "Clear search" : "Clear filters"}
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className={styles.grid}>
              {shown.map(workshop => (
                <li key={workshop.id}>
                  <EventCard
                    workshop={workshop}
                    registered={registeredIds.has(workshop.id)}
                    verified={verified}
                    isAdmin={isAdmin}
                    onOpen={() => setSelected(workshop)}
                  />
                </li>
              ))}
            </ul>
            {results.length > shown.length && (
              <button
                type="button"
                className={dash.showMore}
                onClick={() => setVisible(value => value + PAGE_SIZE)}
              >
                Load more events
                <ChevronDownIcon size={16} />
              </button>
            )}
          </>
        )}
      </main>

      {selected && (
        <EventDialog
          workshop={selected}
          registered={registeredIds.has(selected.id)}
          verified={verified}
          isAdmin={isAdmin}
          onClose={() => setSelected(null)}
        />
      )}
    </ParticipantShell>
  );
}

function FilterMenu<T extends string>({
  label,
  options,
  value,
  onChange,
  alignRight = false,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  alignRight?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = options.find(option => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={styles.menu} ref={root}>
      <button
        type="button"
        className={`${styles.menuButton} ${open ? styles.menuButtonOpen : ""}`}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(isOpen => !isOpen)}
      >
        {label}: {current.label}
        <ChevronDownIcon size={16} />
      </button>
      {open && (
        <div
          className={`${styles.menuPanel} ${alignRight ? styles.menuRight : ""}`}
          role="radiogroup"
          aria-label={label}
        >
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={option.value === value}
              className={`${styles.menuOption} ${
                option.value === value ? styles.menuOptionOn : ""
              }`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              <span className={styles.radio} aria-hidden="true" />
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FormatTag({ workshop }: { workshop: Workshop }) {
  const format = formatOf(workshop);
  if (!format) return null;
  return format === "remote" ? (
    <span className={`${dash.tag} ${styles.tagRemote}`}>
      <MonitorIcon size={13} />
      Remote
    </span>
  ) : (
    <span className={dash.tag}>
      <PinIcon size={13} />
      In person
    </span>
  );
}

function whenText(workshop: Workshop): string {
  const start = workshop.start_date;
  if (!start) return "Date not set";
  const end = workshop.end_date;
  return end && end !== start
    ? `${shortDate(start)} – ${shortDate(end)}`
    : shortDate(start);
}

function EventAction({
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
  if (registered)
    return (
      <div className={dash.registered}>
        <CheckCircleIcon size={16} />
        You’re registered
      </div>
    );
  if (isAdmin)
    return (
      <Link href={`/events/${workshop.id}`} className={dash.registerButton}>
        View event
      </Link>
    );
  if (!verified)
    return (
      <Link
        href="/profile#id-verification"
        className={dash.verifiedOnly}
        aria-label="Verified veterans only. Verify your account to register."
      >
        <LockIcon size={16} />
        Verified veterans only
      </Link>
    );
  return (
    <Link href={`/events/${workshop.id}`} className={dash.registerButton}>
      Register
    </Link>
  );
}

function EventCard({
  workshop,
  registered,
  verified,
  isAdmin,
  onOpen,
}: {
  workshop: Workshop;
  registered: boolean;
  verified: boolean;
  isAdmin: boolean;
  onOpen: () => void;
}) {
  const block = workshop.start_date ? dateBlock(workshop.start_date) : null;
  return (
    <article className={dash.event}>
      <div className={dash.eventTop}>
        {block && (
          <div className={dash.dateBlock} aria-hidden="true">
            <span>{block.month}</span>
            <strong>{block.day}</strong>
          </div>
        )}
        <div className={dash.eventInfo}>
          <h3>
            <button
              type="button"
              className={styles.titleButton}
              onClick={onOpen}
            >
              {workshop.name}
            </button>
          </h3>
          <FormatTag workshop={workshop} />
          <p className={dash.subtle}>
            {[whenText(workshop), workshop.location]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      <div className={dash.eventActions}>
        <EventAction
          workshop={workshop}
          registered={registered}
          verified={verified}
          isAdmin={isAdmin}
        />
      </div>
    </article>
  );
}

function EventDialog({
  workshop,
  registered,
  verified,
  isAdmin,
  onClose,
}: {
  workshop: Workshop;
  registered: boolean;
  verified: boolean;
  isAdmin: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const format = formatOf(workshop);
  const when = workshop.start_date
    ? workshop.end_date && workshop.end_date !== workshop.start_date
      ? `${longDate(workshop.start_date)} to ${longDate(workshop.end_date)}`
      : longDate(workshop.start_date)
    : "Date not set";

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="event-dialog-title"
      onClose={onClose}
      onClick={event => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === ref.current) ref.current?.close();
      }}
    >
      <div className={styles.dialogHead}>
        <button
          type="button"
          className={styles.dialogClose}
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <CloseIcon size={18} />
        </button>
        <p>Workshop</p>
        <h2 id="event-dialog-title">{workshop.name}</h2>
      </div>
      <div className={styles.dialogBody}>
        <div className={styles.dialogMain}>
          <ul className={styles.facts}>
            <li>
              <span className={styles.factIcon}>
                <CalendarIcon size={18} />
              </span>
              {when}
            </li>
            {workshop.location && (
              <li>
                <span className={styles.factIcon}>
                  <PinIcon size={18} />
                </span>
                {workshop.location}
                {format === "in-person" && (
                  <a
                    className={styles.directions}
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(workshop.location)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Get directions
                  </a>
                )}
              </li>
            )}
            <li>
              <span className={styles.factIcon}>
                {format === "remote" ? (
                  <MonitorIcon size={18} />
                ) : (
                  <UsersIcon size={18} />
                )}
              </span>
              {[
                format === "remote"
                  ? "Remote"
                  : format === "in-person"
                    ? "In person"
                    : null,
                workshop.capacity !== null
                  ? `${workshop.capacity} spots`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ") || "Open to all participants"}
            </li>
          </ul>
          {workshop.description && (
            <section className={styles.about}>
              <h3>About</h3>
              <p>{workshop.description}</p>
            </section>
          )}
        </div>
        <aside className={styles.dialogSide}>
          <EventAction
            workshop={workshop}
            registered={registered}
            verified={verified}
            isAdmin={isAdmin}
          />
          <Link
            href={`/events/${workshop.id}`}
            className={styles.outlineButton}
          >
            View full details
          </Link>
        </aside>
      </div>
    </dialog>
  );
}
