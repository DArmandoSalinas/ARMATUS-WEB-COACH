import type { Metadata } from "next";
import { CoachPortalApp } from "@/components/coach/CoachPortalApp";

const description = "Ve cómo van tus atletas, asígnales entrenos y mándales notas. Todo llega a su app.";

export const metadata: Metadata = {
  title: { absolute: "ARMATUS Coach Portal" },
  description,
};

export default function CoachPortalPage() {
  return <CoachPortalApp />;
}
