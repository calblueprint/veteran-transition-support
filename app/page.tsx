import { redirect } from "next/navigation";

/** The dashboard gate sends first-time participants to onboarding after authentication. */
export default function Home() {
  redirect("/dashboard");
}
