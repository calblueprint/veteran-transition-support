"use client";

import type { ParticipantProfile } from "@/lib/participant-profile";
import type { ReactNode } from "react";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import {
  CheckCircleIcon,
  HomeIcon,
  ListIcon,
  TicketIcon,
  UserIcon,
} from "./dashboard-icons";
import styles from "./dashboard.module.css";

export type ShellPage = "home" | "events" | "my-events" | "profile";

const NAV_ITEMS: {
  page: ShellPage;
  href: string;
  label: string;
  icon: ReactNode;
}[] = [
  { page: "home", href: "/dashboard", label: "Home", icon: <HomeIcon /> },
  { page: "events", href: "/events", label: "Events", icon: <TicketIcon /> },
  {
    page: "my-events",
    href: "/my-events",
    label: "My events",
    icon: <ListIcon />,
  },
  { page: "profile", href: "/profile", label: "Profile", icon: <UserIcon /> },
];

/** The participant side navigation with the page content beside it. */
export function ParticipantShell({
  profile,
  active,
  children,
}: {
  profile: Pick<
    ParticipantProfile,
    "first_name" | "last_name" | "verification_status"
  >;
  active: ShellPage;
  children: ReactNode;
}) {
  const { signOut, isAdmin } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const name = `${profile.first_name} ${profile.last_name}`.trim();
  const initials =
    `${profile.first_name[0] ?? ""}${profile.last_name[0] ?? ""}`.toUpperCase();

  async function handleSignOut() {
    setError("");
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setError("Unable to log out. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link href="/dashboard" className={styles.logoLink}>
          <Image
            src="/images/vts-logo.png"
            width={87}
            height={64}
            alt="Veterans Transition Support"
            className={styles.logo}
            priority
          />
        </Link>
        <nav aria-label="Participant navigation" className={styles.navList}>
          {NAV_ITEMS.map(item => (
            <Link
              key={item.page}
              href={item.href}
              className={`${styles.navItem} ${
                item.page === active ? styles.navItemActive : ""
              }`}
              aria-current={item.page === active ? "page" : undefined}
            >
              {item.icon}
              {item.label}
            </Link>
          ))}
        </nav>
        <div className={styles.spacer} />
        <div className={styles.userCard}>
          <div className={styles.avatar} aria-hidden="true">
            {initials || "VTS"}
            {(isAdmin || profile.verification_status) && (
              <span className={styles.avatarCheck}>
                <CheckCircleIcon size={16} />
              </span>
            )}
          </div>
          <div className={styles.userText}>
            <p className={styles.userName}>{name || "Your account"}</p>
            <p
              className={
                isAdmin || profile.verification_status
                  ? styles.statusVerified
                  : styles.statusUnverified
              }
            >
              {isAdmin
                ? "Admin"
                : profile.verification_status
                  ? "Verified"
                  : "Unverified"}
            </p>
          </div>
        </div>
        <button
          type="button"
          className={styles.logout}
          onClick={() => void handleSignOut()}
          disabled={signingOut}
        >
          {signingOut ? "Logging out…" : "Log out"}
        </button>
        {error && (
          <p role="alert" className={styles.logoutError}>
            {error}
          </p>
        )}
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
