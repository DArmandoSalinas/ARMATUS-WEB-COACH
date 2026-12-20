import { CoachAthletePage } from "@/components/coach/CoachAthletePage";

type PageProps = {
  params: Promise<{ athleteId: string }>;
};

export default async function CoachAthleteRoute({ params }: PageProps) {
  const { athleteId } = await params;
  return <CoachAthletePage athleteId={athleteId} />;
}
