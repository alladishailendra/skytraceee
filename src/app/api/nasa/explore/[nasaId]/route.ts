import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ nasaId: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { nasaId } = await context.params;
  if (!/^[A-Za-z0-9._-]{1,120}$/.test(nasaId)) {
    return NextResponse.json({ error: "Invalid NASA media identifier." }, { status: 400 });
  }

  try {
    const url = new URL("https://images-api.nasa.gov/search");
    url.searchParams.set("nasa_id", nasaId);
    url.searchParams.set("media_type", "image");
    url.searchParams.set("page_size", "5");
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: "NASA record is temporarily unavailable." }, { status: 502 });
    const payload = await response.json();
    const items = payload?.collection?.items || [];
    const item = items.find((entry: any) => entry?.data?.[0]?.nasa_id === nasaId) || items[0];
    if (!item?.data?.[0]) return NextResponse.json({ error: "NASA record not found." }, { status: 404 });

    const data = item.data[0];
    const previewUrl = item.links?.find((link: any) => link.rel === "preview")?.href || item.links?.[0]?.href || null;
    const assetUrl = `https://images-api.nasa.gov/asset/${encodeURIComponent(nasaId)}`;
    let assets: string[] = [];
    try {
      const assetResponse = await fetch(assetUrl, { signal: AbortSignal.timeout(12000), cache: "no-store" });
      if (assetResponse.ok) {
        const assetPayload = await assetResponse.json();
        assets = (assetPayload?.collection?.items || [])
          .map((entry: any) => entry.href)
          .filter((href: unknown): href is string => typeof href === "string" && /\.(jpg|jpeg|png|tif|webp)$/i.test(href))
          .slice(0, 12)
          .map((href: string) => href.replace(/^http:/, "https:"));
      }
    } catch { /* Asset manifest is supplementary; the record remains usable. */ }

    return NextResponse.json({
      success: true,
      object: {
        nasaId,
        title: String(data.title || "Untitled NASA media record"),
        description: String(data.description || ""),
        dateCreated: String(data.date_created || ""),
        center: String(data.center || ""),
        photographer: String(data.photographer || ""),
        keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
        location: data.location ? String(data.location) : null,
        previewUrl: typeof previewUrl === "string" ? previewUrl.replace(/^http:/, "https:") : null,
        assets,
        nasaUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
        source: "NASA Image and Video Library",
        retrievedAt: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to retrieve this NASA record." }, { status: 503 });
  }
}
