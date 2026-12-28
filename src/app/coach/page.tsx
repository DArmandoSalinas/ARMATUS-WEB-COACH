import type { Metadata } from "next";
import { CoachPortalApp } from "@/components/coach/CoachPortalApp";

const description =
  "ARMATUS Coach Studio: más que otra hoja de cálculo. Planeado vs hecho, roster y reportes. Gratis para empezar. More than another spreadsheet — prescribed vs actual, free to start.";

export const metadata: Metadata = {
  title: { absolute: "ARMATUS Coach Studio" },
  description,
};

export default function CoachPortalPage() {
  return <CoachPortalApp />;
}
