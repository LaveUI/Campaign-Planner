import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDMO 360 — Campaign Planner | Connected University",
  description:
    "Agentic admissions campaign planner for Connected University with compliance checks, human approvals, role-based access, and audit trails.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
