import type { Metadata } from "next";

/** Shared routine links are for the people who receive them, not for search engines. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function SharedRoutineLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
