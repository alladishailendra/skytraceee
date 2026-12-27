import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type UnknownRecord = Record<string, unknown>;

function finiteParameter(value: string | null, fallback: number) {
  if (value === null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normaliseRows(payload: unknown): UnknownRecord[] {
  if (Array.isArray(payload)) return payload.filter(
    (item): item is UnknownRecord => typeof item === "object" && item !== null && !Array.isArray(item)
  );
  if (typeof payload !== "object" || payload === null) return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];
  const first = data[0];
  if (typeof first === "object" && first !== null && !Array.isArray(first)) {
    return data.filter((item): item is UnknownRecord => typeof item === "object" && item !== null && !Array.isArray(item));
  }
  const metadata = (payload as { metadata?: unknown }).metadata;
  if (!Array.isArray(metadata)) return [];
  const columns = metadata.map((column) =>
    typeof column === "object" && column !== null && "name" in column
      ? String((column as { name: unknown }).name)
      : ""
  );
  return data.filter(Array.isArray).map((row) => {
    const record: UnknownRecord = {};
    columns.forEach((name, index) => {
      if (name) record[name] = row[index];
    });
    return record;
  });
}

function numberOrNull(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const ra = finiteParameter(params.get("ra"), Number.NaN);
  const dec = finiteParameter(params.get("dec"), Number.NaN);
  const radius = finiteParameter(params.get("radius"), Number.NaN);
  const searchTerm = (params.get("q") || "")
    .trim()
    .slice(0, 60)
    .replace(/[^a-zA-Z0-9 +._-]/g, "")
    .trim();
  const globalSearch = searchTerm.length >= 2;

  if (globalSearch && searchTerm.length < 2) {
    return NextResponse.json({ error: "Enter at least two characters to search the confirmed-planet catalogue." }, { status: 400 });
  }

  if (!globalSearch && (
      !Number.isFinite(ra) || ra < 0 || ra >= 360 ||
      !Number.isFinite(dec) || dec < -90 || dec > 90 ||
      !Number.isFinite(radius) || radius <= 0 || radius > 15
  )) {
    return NextResponse.json(
      { error: "Provide a valid sky-centre RA, Dec and search radius (maximum 15 degrees)." },
      { status: 400 }
    );
  }

  const constraints = globalSearch
    ? `and (upper(pl_name) like '%${searchTerm.toUpperCase()}%' or upper(hostname) like '%${searchTerm.toUpperCase()}%')`
    : `and contains(point('ICRS',ra,dec),circle('ICRS',${ra},${dec},${radius}))=1`;
  const query = [
    globalSearch
      ? "select top 150 pl_name,hostname,ra,dec,pl_rade,pl_masse,discoverymethod,disc_year,sy_dist"
      : "select top 250 pl_name,hostname,ra,dec,pl_rade,pl_masse,discoverymethod,disc_year,sy_dist",
    "from ps",
    "where default_flag=1",
    "and upper(soltype) like '%CONF%'",
    constraints,
    "order by hostname,pl_name",
  ].join(" ");

  const url = new URL("https://exoplanetarchive.ipac.caltech.edu/TAP/sync");
  url.searchParams.set("query", query);
  url.searchParams.set("format", "json");

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      return NextResponse.json({
        error: "NASA Exoplanet Archive is temporarily unavailable.",
        providerStatus: response.status,
        source: "NASA Exoplanet Archive TAP",
      }, { status: 502 });
    }

    const payload: unknown = await response.json();
    if (typeof payload === "object" && payload !== null && "error" in payload) {
      return NextResponse.json({
        error: "NASA Exoplanet Archive rejected the confirmed-planet query.",
        detail: String((payload as { error: unknown }).error),
      }, { status: 502 });
    }

    const rows = normaliseRows(payload);
    const planets = rows.map((row) => ({
      planetName: String(row.pl_name ?? ""),
      hostName: String(row.hostname ?? ""),
      ra: numberOrNull(row.ra),
      dec: numberOrNull(row.dec),
      radiusEarth: numberOrNull(row.pl_rade),
      massEarth: numberOrNull(row.pl_masse),
      discoveryMethod: String(row.discoverymethod ?? ""),
      discoveryYear: numberOrNull(row.disc_year),
      distanceParsecs: numberOrNull(row.sy_dist),
    })).filter((row) =>
      row.planetName && row.hostName &&
      row.ra !== null && row.dec !== null
    );

    return NextResponse.json({
      success: true,
      count: planets.length,
      planets,
      fetchedAt: new Date().toISOString(),
      search: globalSearch ? { query: searchTerm } : { ra, dec, radiusDegrees: radius },
      source: {
        name: "NASA Exoplanet Archive · Planetary Systems (PS)",
        url: "https://exoplanetarchive.ipac.caltech.edu/",
        note: "Confirmed planets with default published parameter solutions. The sky position marks the host star; the exoplanet itself is not spatially resolved in this survey image.",
      },
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === "TimeoutError";
    return NextResponse.json({
      error: timedOut ? "NASA Exoplanet Archive query timed out." : "Unable to retrieve confirmed exoplanet records.",
      source: "NASA Exoplanet Archive TAP",
    }, { status: timedOut ? 504 : 503 });
  }
}
