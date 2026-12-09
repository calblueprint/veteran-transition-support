import type { Metadata } from "next";
import { Oswald } from "next/font/google";
import { EventsContent } from "@/components/participant/events-content";

const heading = Oswald({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-dashboard-heading",
});

export const metadata: Metadata = {
  title: "Events | Veteran Transition Support",
};

export default function EventsPage() {
  return (
    <div className={heading.variable}>
      <EventsContent />
    </div>
  );
}
