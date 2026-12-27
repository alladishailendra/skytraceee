import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const BODIES = [
  { name: "Mercury", id: "199" },
  { name: "Venus", id: "299" },
  { name: "Mars", id: "499" },
  { name: "Jupiter", id: "599" },
  { name: "Saturn", id: "699" },
  { name: "Uranus", id: "799" },
  { name: "Neptune", id: "899" },
] as const;

function parseEphemeris(text: string) {
  const block = text.match(/\$\$SOE([\s\S]*?)\$\$EOE/);
  if (!block) throw new Error("JPL Horizons returned no ephemeris rows.");

  const row = block[1].split(/\r?\n/).map((line) => line.trim()).find(Boolean);
  if (!row) throw new Error("JPL Horizons returned an empty ephemeris row.");

  const cells = row.split(",").map((cell) => cell.trim());
  const numeric = cells.map((cell) => Number(cell)).filter(Number.isFinite);
  if (numeric.length < 2) {
    throw new Error("Could not parse right ascension and declination from JPL Horizons.");
  }

  const ra = numeric[numeric.length - 2];
  const dec = numeric[numeric.length - 1];
  if (ra < 0 || ra >= 360 || dec < -90 || dec > 90) {
    throw new Error("JPL Horizons returned out-of-range sky coordinates.");
  }
  return { ra, dec, ephemerisRow: row };
}

async function getBodyPosition(body: (typeof BODIES)[number], timestamp: Date) {
  const start = timestamp.toISOString().slice(0, 16).replace("T", " ");
  const stop = new Date(timestamp.getTime() + 5 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");

  const url = new URL("https://ssd.jpl.nasa.gov/api/horizons.api");
  const params: Record<string, string> = {
    format: "json",
    COMMAND: `'${body.id}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'OBSERVER'",
    CENTER: "'500@399'",
    START_TIME: `'${start}'`,
    STOP_TIME: `'${stop}'`,
    STEP_SIZE: "'1 m'",
    QUANTITIES: "'1'",
    ANG_FORMAT: "'DEG'",
    CSV_FORMAT: "'YES'",
    TIME_TYPE: "'UT'",
    REF_SYSTEM: "'ICRF'",
    EXTRA_PREC: "'YES'",
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`JPL Horizons returned HTTP ${response.status}.`);

  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null || !("result" in payload)) {
    throw new Error("JPL Horizons returned an invalid response.");
  }
  if ("error" in payload && payload.error) {
    throw new Error(String(payload.error));
  }

  const result = String(payload.result);
  const coordinates = parseEphemeris(result);
  return {
    name: body.name,
    ...coordinates,
    retrievedAt: timestamp.toISOString(),
    referenceFrame: "ICRF",
    origin: "Geocentric · Earth centre",
  };
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const now = new Date();
  const settled = await Promise.allSettled(
    BODIES.map((body) => getBodyPosition(body, now))
  );
  const planets = settled.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  const errors = settled.flatMap((result, index) =>
    result.status === "rejected"
      ? [{ name: BODIES[index].name, error: result.reason instanceof Error ? result.reason.message : "Ephemeris unavailable." }]
      : []
  );

  return NextResponse.json({
    success: planets.length > 0,
    planets,
    errors,
    fetchedAt: now.toISOString(),
    source: {
      name: "NASA/JPL Horizons System",
      url: "https://ssd.jpl.nasa.gov/horizons/",
      api: "https://ssd-api.jpl.nasa.gov/doc/horizons.html",
      note: "Geocentric astrometric ICRF coordinates at retrieval time. Earth is the coordinate origin and is therefore not listed as a sky target. Positions are not mount telemetry.",
    },
  }, {
    status: planets.length > 0 ? 200 : 502,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
