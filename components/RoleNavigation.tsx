"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function RoleNavigation() {
  const { user, isAdmin, loading } = useAuth();
  const pathname = usePathname();

  if (loading || !user) {
    return null;
  }

  if (
    !isAdmin &&
    (pathname === "/profile" ||
      pathname === "/dashboard" ||
      pathname === "/events" ||
      pathname === "/my-events" ||
      pathname === "/onboarding" ||
      pathname.startsWith("/onboarding/"))
  ) {
    return null;
  }

  return (
    <nav aria-label="Main navigation">
      {isAdmin ? (
        <>
          <Link href="/profile">My Profile</Link>{" "}
          <Link href="/workshops">Admin Workshops</Link>{" "}
          <Link href="/verifications">ID verifications</Link>{" "}
          <Link href="/jobs">Admin Jobs</Link>
        </>
      ) : (
        <Link href="/profile">My Profile</Link>
      )}
    </nav>
  );
}
