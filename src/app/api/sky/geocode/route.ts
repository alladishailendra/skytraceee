import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type GeoResult = {
  place_id?: number;
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  class?: string;
  address?: Record<string, string>;
};

let lastNominatimRequestAt = 0;

async function respectNominatimRateLimit() {
  const wait = Math.max(0, 1000 - (Date.now() - lastNominatimRequestAt));
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastNominatimRequestAt = Date.now();
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const query = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 100);
  if (query.length < 2) {
    return NextResponse.json({ error: "Enter at least two characters." }, { status: 400 });
  }

  await respectNominatimRateLimit();

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "6");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("extratags", "1");

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "SKYTRACE-PlanetaryExplorer/1.0 (https://github.com/alladishailendra/skytraceee)",
      },
      cache: "force-cache",
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      return NextResponse.json({
        error: "OpenStreetMap geocoding is temporarily unavailable.",
        providerStatus: response.status,
      }, { status: 502 });
    }

    const payload: unknown = await response.json();
    const results = (Array.isArray(payload) ? payload : [])
      .filter((item): item is GeoResult => typeof item === "object" && item !== null)
      .map((item) => ({
        id: String(item.place_id ?? ""),
        name: String(item.display_name ?? query),
        latitude: Number(item.lat),
        longitude: Number(item.lon),
        category: String(item.class ?? "place") + " · " + String(item.type ?? "location"),
      }))
      .filter((item) =>
        item.id &&
        Number.isFinite(item.latitude) &&
        Number.isFinite(item.longitude) &&
        item.latitude >= -90 && item.latitude <= 90 &&
        item.longitude >= -180 && item.longitude <= 180
      );

    return NextResponse.json({
      success: true,
      query,
      results,
      source: {
        name: "OpenStreetMap Nominatim",
        url: "https://nominatim.openstreetmap.org/",
        attribution: "© OpenStreetMap contributors",
        note: "Earth place-name lookup only. Imagery is provided separately by the selected basemap.",
      },
    }, { headers: { "Cache-Control": "private, max-age=3600, stale-while-revalidate=86400" } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json({
      error: timedOut ? "Place search timed out. Try again." : "Could not search Earth place names.",
    }, { status: timedOut ? 504 : 503 });
  }
}
