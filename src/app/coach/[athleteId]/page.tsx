import { CoachAthletePage } from "@/components/coach/CoachAthletePage";

type PageProps = {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{ tab?: string | string[]; start?: string | string[] }>;
};

export default async function CoachAthleteRoute({ params, searchParams }: PageProps) {
  const { athleteId } = await params;
  const { tab, start } = await searchParams;
  return (
    <CoachAthletePage
      athleteId={athleteId}
      tab={tab === "assign" || tab === "sessions" ? tab : "summary"}
      start={start === "today" || start === "missed" ? start : null}
    />
  );
}
