import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const NASA_SEARCH = "https://images-api.nasa.gov/search";
const PAGE_SIZE = 30;

type NasaItem = {
  data?: Array<Record<string, unknown>>;
  links?: Array<{ href?: string; rel?: string; render?: string }>;
};

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const query = (params.get("q") || "galaxy").trim().slice(0, 100);
  const page = Math.max(1, Math.min(100, Number(params.get("page") || 1)));
  if (!query) return NextResponse.json({ error: "Enter a search term." }, { status: 400 });

  const url = new URL(NASA_SEARCH);
  url.searchParams.set("q", query);
  url.searchParams.set("media_type", "image");
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", String(PAGE_SIZE));

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(18000),
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "NASA Image and Video Library is temporarily unavailable.", providerStatus: response.status }, { status: 502 });
    }

    const payload = await response.json();
    const collection = payload?.collection;
    const items: NasaItem[] = Array.isArray(collection?.items) ? collection.items : [];
    const results = items.map((item) => {
      const data = item.data?.[0] || {};
      const preview = item.links?.find((link) => link.rel === "preview")?.href
        || item.links?.[0]?.href || null;
      return {
        nasaId: String(data.nasa_id || ""),
        title: String(data.title || "Untitled NASA media record"),
        description: String(data.description || ""),
        dateCreated: String(data.date_created || ""),
        center: String(data.center || ""),
        photographer: String(data.photographer || ""),
        keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
        previewUrl: typeof preview === "string" ? preview.replace(/^http:/, "https:") : null,
        nasaUrl: `https://images.nasa.gov/details/${encodeURIComponent(String(data.nasa_id || ""))}`,
      };
    }).filter((item) => item.nasaId);

    const totalHits = Number(collection?.metadata?.total_hits || 0);
    const totalPages = Math.min(100, Math.ceil(totalHits / PAGE_SIZE));
    return NextResponse.json({
      success: true,
      query,
      page,
      pageSize: PAGE_SIZE,
      totalHits,
      totalPages,
      hasMore: page < totalPages && results.length > 0,
      results,
      provenance: {
        provider: "NASA Image and Video Library",
        endpoint: NASA_SEARCH,
        retrievedAt: new Date().toISOString(),
        notice: "NASA archive search results. Each item retains its original NASA record and attribution metadata.",
      },
    }, { headers: { "Cache-Control": "private, max-age=60, stale-while-revalidate=300" } });
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === "TimeoutError";
    return NextResponse.json({ error: timedOut ? "NASA search timed out. Try again." : "Unable to retrieve NASA archive results." }, { status: timedOut ? 504 : 503 });
  }
}
