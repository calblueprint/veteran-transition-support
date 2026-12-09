"use client";

import type { Workshop } from "@/types/workshop";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  isRegisteredForWorkshop,
  isVerifiedParticipant,
  registerForWorkshop,
} from "@/actions/supabase/queries/registrations";
import {
  fetchWorkshop,
  fetchWorkshopRegistrationCount,
} from "@/actions/supabase/queries/workshops";
import { useAuth } from "@/contexts/AuthContext";
import { createMyEventsData, isPastEvent, localToday } from "@/lib/my-events";
import { supabase } from "@/lib/supabase";

const api = createMyEventsData(supabase);

export default function WorkshopDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  return (
    <WorkshopDetails key={`${id}:${user?.id}`} id={id} userId={user?.id} />
  );
}

function WorkshopDetails({ id, userId }: { id: string; userId?: string }) {
  const [workshop, setWorkshop] = useState<Workshop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<"register" | "cancel" | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const [today, setToday] = useState(localToday);
  const busy = useRef(false);
  const mounted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmTrigger = useRef<HTMLButtonElement | null>(null);
  const dismissConfirmation = useRef<HTMLButtonElement>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(
    null,
  );
  const [registeredCount, setRegisteredCount] = useState(0);
  const [registered, setRegistered] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (confirming) dismissConfirmation.current?.focus();
  }, [confirming]);

  useEffect(() => {
    mounted.current = true;
    const timer = setInterval(() => setToday(localToday()), 30_000);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadWorkshop() {
      setLoading(true);
      setError(null);
      setWorkshop(null);
      setRegistered(false);
      setRegistrationError(null);

      try {
        const data = await fetchWorkshop(id);
        // Invalid or missing workshops must not trigger registration queries.
        const [alreadyRegistered, count, isVerified] = data
          ? await Promise.all([
              isRegisteredForWorkshop(id),
              fetchWorkshopRegistrationCount(id),
              isVerifiedParticipant(),
            ])
          : ([false, 0, false] as const);

        if (!ignore) {
          setWorkshop(data);
          setRegistered(alreadyRegistered);
          setRegisteredCount(count);
          setVerified(isVerified);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err instanceof Error ? err.message : "Could not load workshop.",
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadWorkshop();

    return () => {
      ignore = true;
    };
  }, [id]);

  async function confirmRegistration() {
    if (
      busy.current ||
      !confirming ||
      !workshop ||
      (confirming === "register" &&
        (registered ||
          !verified ||
          (workshop.capacity !== null &&
            registeredCount >= workshop.capacity))) ||
      (confirming === "cancel" && (!registered || isPastEvent(workshop)))
    )
      return;

    const action = confirming;
    busy.current = true;
    setSaving(true);
    setRegistrationError(null);
    setMessage("");

    try {
      if (action === "cancel") {
        if (!userId)
          throw new Error("Your session changed. Please sign in again.");
        await api.cancelForWorkshop(userId, id);
      } else {
        await registerForWorkshop(id);
      }
      if (!mounted.current) return;
      setRegistered(action === "register");
      setConfirming(null);
      setMessage(
        action === "cancel"
          ? `Registration for ${workshop.name} cancelled.`
          : `You’re registered for ${workshop.name}.`,
      );
      heading.current?.focus();
    } catch (err) {
      if (mounted.current)
        setRegistrationError(
          err instanceof Error
            ? err.message
            : action === "cancel"
              ? "Could not cancel your registration."
              : "Could not register for workshop.",
        );
    } finally {
      // Refresh capacity after success or a race for the last available spot.
      if (mounted.current) {
        try {
          const latest = await fetchWorkshop(id);
          const [count, isRegistered] = latest
            ? await Promise.all([
                fetchWorkshopRegistrationCount(id),
                isRegisteredForWorkshop(id),
              ])
            : ([0, false] as const);
          if (mounted.current) {
            setWorkshop(latest);
            setRegisteredCount(count);
            setRegistered(isRegistered);
          }
        } catch {
          if (mounted.current)
            setError(
              "Could not refresh workshop availability. Please reload the page.",
            );
        }
      }
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  if (loading) {
    return <p>Loading workshop...</p>;
  }

  if (error) {
    return <p role="alert">{error}</p>;
  }

  if (!workshop) {
    return <p>Workshop not found.</p>;
  }

  const remainingSpots =
    workshop.capacity === null
      ? null
      : Math.max(0, workshop.capacity - registeredCount);
  const full = remainingSpots === 0;
  const past = isPastEvent(workshop, today);

  return (
    <main>
      <nav aria-label="Participant navigation">
        <Link href="/my-events">My Events</Link>
      </nav>
      <h1 ref={heading} tabIndex={-1}>
        {workshop.name}
      </h1>

      <p>{workshop.description ?? "No description provided."}</p>

      <dl>
        <dt>Start date</dt>
        <dd>{workshop.start_date ?? "Not set"}</dd>

        <dt>End date</dt>
        <dd>{workshop.end_date ?? "Not set"}</dd>

        <dt>Location</dt>
        <dd>{workshop.location ?? "Not set"}</dd>

        <dt>Capacity</dt>
        <dd>{workshop.capacity ?? "Unlimited"}</dd>
        <dt>Remaining spots</dt>
        <dd>{remainingSpots ?? "Unlimited"}</dd>
      </dl>

      {registrationError && <p role="alert">{registrationError}</p>}
      <p role="status">{message}</p>

      {registered ? (
        <>
          <p role="status">You’re registered for this workshop.</p>
          {!past && (
            <button
              type="button"
              disabled={saving}
              onClick={click => {
                confirmTrigger.current = click.currentTarget;
                setConfirming("cancel");
                setRegistrationError(null);
                setMessage("");
              }}
              aria-expanded={confirming === "cancel"}
              aria-controls={
                confirming === "cancel" ? "cancel-registration" : undefined
              }
            >
              Cancel registration
            </button>
          )}
        </>
      ) : !verified ? (
        // Unverified users can't sign up; send them to verify instead.
        <p role="status">
          You need to verify your account to register.{" "}
          <Link href="/profile">Verify on your profile</Link>
        </p>
      ) : (
        <button
          type="button"
          onClick={click => {
            confirmTrigger.current = click.currentTarget;
            setConfirming("register");
            setRegistrationError(null);
            setMessage("");
          }}
          disabled={saving || full}
          aria-expanded={confirming === "register"}
          aria-controls={
            confirming === "register" ? "register-confirmation" : undefined
          }
        >
          {full ? "Workshop full" : "Register"}
        </button>
      )}
      {((confirming === "register" && !registered && verified) ||
        (confirming === "cancel" && registered && !past)) && (
        <div
          id={
            confirming === "cancel"
              ? "cancel-registration"
              : "register-confirmation"
          }
          aria-busy={saving}
        >
          <p>
            {confirming === "cancel"
              ? "Cancel your registration for"
              : "Register for"}{" "}
            {workshop.name}?
          </p>
          <button
            type="button"
            ref={dismissConfirmation}
            disabled={saving}
            onClick={() => {
              setConfirming(null);
              setRegistrationError(null);
              confirmTrigger.current?.focus();
            }}
          >
            {confirming === "cancel" ? "Keep registration" : "Not now"}
          </button>{" "}
          <button
            type="button"
            disabled={saving || (confirming === "register" && full)}
            onClick={() => void confirmRegistration()}
          >
            {confirming === "cancel"
              ? saving
                ? "Cancelling…"
                : "Yes, cancel registration"
              : saving
                ? "Registering…"
                : "Confirm"}
          </button>
        </div>
      )}
    </main>
  );
}
