import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordsFrom(payload: unknown): UnknownRecord[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  for (const key of ["results", "items", "schedules", "data", "records"]) {
    const candidate = payload[key];
    if (Array.isArray(candidate)) return candidate.filter(isRecord);
    if (isRecord(candidate)) {
      for (const nestedKey of ["items", "results", "schedules", "records"]) {
        if (Array.isArray(candidate[nestedKey])) return (candidate[nestedKey] as unknown[]).filter(isRecord);
      }
    }
  }
  return [];
}

function asText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function nestedName(value: unknown): string {
  if (typeof value === "string") return value;
  if (isRecord(value)) return asText(value.name || value.short_name || value.title);
  return "";
}

function scheduleMission(row: UnknownRecord): "hubble" | "webb" | null {
  const haystack = [
    asText(row.name),
    asText(row.external_id),
    asText(row.telescope_name),
    asText(row.observatory_name),
    nestedName(row.telescope),
    nestedName(row.observatory),
  ].join(" ").toLowerCase();

  if (haystack.includes("webb") || haystack.includes("jwst")) return "webb";
  if (haystack.includes("hubble") || haystack.includes("hst")) return "hubble";
  return null;
}

function dateRange(row: UnknownRecord) {
  const range = isRecord(row.date_range) ? row.date_range : {};
  return {
    begin: asText(range.begin || row.begin || row.date_begin || row.start_time),
    end: asText(range.end || row.end || row.date_end || row.end_time),
  };
}

function normaliseSchedule(row: UnknownRecord, mission: "hubble" | "webb") {
  const range = dateRange(row);
  const observations = Array.isArray(row.observations)
    ? row.observations.filter(isRecord)
    : [];
  const telescope = nestedName(row.telescope) || asText(row.telescope_name);
  const observatory = nestedName(row.observatory) || asText(row.observatory_name);

  const targets = observations
    .map((observation) => ({
      name: asText(observation.object_name || observation.target_name || observation.name),
      instrument: nestedName(observation.instrument) || asText(observation.instrument_name),
      status: asText(observation.status),
      begin: dateRange(observation).begin,
      end: dateRange(observation).end,
    }))
    .filter((observation) => observation.name || observation.instrument)
    .slice(0, 5);

  return {
    id: asText(row.id || row.external_id || row.name),
    name: asText(row.name) || (mission === "webb" ? "James Webb Space Telescope schedule" : "Hubble Space Telescope schedule"),
    mission,
    telescope: telescope || (mission === "webb" ? "James Webb Space Telescope" : "Hubble Space Telescope"),
    observatory,
    begin: range.begin,
    end: range.end,
    status: asText(row.status || row.schedule_status || "unknown").toLowerCase(),
    fidelity: asText(row.fidelity || "unknown").toLowerCase(),
    observationCount: Number(row.observation_count ?? row.number_of_observations ?? observations.length) || observations.length,
    targets,
  };
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const now = new Date();
  const begin = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const end = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);
  const endpoint = new URL("https://science.data.nasa.gov/across/api/v1/schedule/history");
  endpoint.searchParams.set("page", "1");
  endpoint.searchParams.set("page_limit", "100");
  endpoint.searchParams.set("include_observations", "true");
  endpoint.searchParams.set("date_range_begin", begin.toISOString());
  endpoint.searchParams.set("date_range_end", end.toISOString());
  endpoint.searchParams.append("telescope_names", "James Webb Space Telescope");
  endpoint.searchParams.append("telescope_names", "Hubble Space Telescope");
  endpoint.searchParams.append("observatory_names", "James Webb Space Telescope");
  endpoint.searchParams.append("observatory_names", "Hubble Space Telescope");

  try {
    let response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    // Some API gateways do not accept repeated array query values. Retry with the date window only.
    if (!response.ok) {
      const fallback = new URL("https://science.data.nasa.gov/across/api/v1/schedule/history");
      fallback.searchParams.set("page", "1");
      fallback.searchParams.set("page_limit", "100");
      fallback.searchParams.set("include_observations", "true");
      fallback.searchParams.set("date_range_begin", begin.toISOString());
      fallback.searchParams.set("date_range_end", end.toISOString());
      response = await fetch(fallback, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
    }

    if (!response.ok) {
      return NextResponse.json({
        error: "NASA ACROSS schedule service is temporarily unavailable.",
        providerStatus: response.status,
        source: "NASA ACROSS",
      }, { status: 502 });
    }

    const payload: unknown = await response.json();
    const rows = recordsFrom(payload);
    const schedules = { hubble: [] as ReturnType<typeof normaliseSchedule>[], webb: [] as ReturnType<typeof normaliseSchedule>[] };

    for (const row of rows) {
      const mission = scheduleMission(row);
      if (!mission) continue;
      schedules[mission].push(normaliseSchedule(row, mission));
    }

    for (const mission of ["hubble", "webb"] as const) {
      schedules[mission].sort((a, b) => {
        const aTime = Date.parse(a.begin) || 0;
        const bTime = Date.parse(b.begin) || 0;
        return bTime - aTime;
      });
    }

    return NextResponse.json({
      success: true,
      schedules,
      fetchedAt: new Date().toISOString(),
      source: {
        name: "NASA Astrophysics Cross-observatory Science Support (ACROSS)",
        url: "https://science.data.nasa.gov/across/app/schedules",
        api: "https://science.data.nasa.gov/across/api/v1/schedule/history",
        note: "Schedule metadata is not spacecraft telemetry. Planned and scheduled windows can differ from execution; performed records indicate reported observations.",
      },
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === "TimeoutError";
    return NextResponse.json({
      error: timedOut ? "NASA ACROSS schedule query timed out." : "Unable to retrieve NASA telescope schedules.",
      source: "NASA ACROSS",
    }, { status: timedOut ? 504 : 503 });
  }
}
