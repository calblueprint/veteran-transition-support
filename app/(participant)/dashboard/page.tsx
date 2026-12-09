import type { Metadata } from "next";
import { Oswald } from "next/font/google";
import { DashboardContent } from "@/components/participant/dashboard-content";

const heading = Oswald({
  subsets: ["latin"],
  weight: "700",
  variable: "--font-dashboard-heading",
});

export const metadata: Metadata = {
  title: "Home | Veteran Transition Support",
};

export default function DashboardPage() {
  return (
    <div className={heading.variable}>
      <DashboardContent />
    </div>
  );
}
