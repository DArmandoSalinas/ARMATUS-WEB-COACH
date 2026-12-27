import { NextResponse } from "next/server";

export const RETIRED_GENERATOR_ERROR =
  "The standalone session generator has been retired. Use the ARMATUS Coach Portal at /coach.";

/** Immediate 410 for retired unauthenticated generator and Blob-write routes. */
export function retiredGeneratorResponse() {
  return NextResponse.json(
    { error: RETIRED_GENERATOR_ERROR },
    { status: 410 },
  );
}
