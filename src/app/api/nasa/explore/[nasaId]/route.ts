import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectionItems(payload: unknown): UnknownRecord[] {
  if (!isRecord(payload) || !isRecord(payload.collection)) return [];
  const items = payload.collection.items;
  return Array.isArray(items) ? items.filter(isRecord) : [];
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ nasaId: string }> }
) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { nasaId } = await context.params;
  if (!/^[A-Za-z0-9._-]{1,120}$/.test(nasaId)) {
    return NextResponse.json({ error: "Invalid NASA media identifier." }, { status: 400 });
  }

  try {
    const url = new URL("https://images-api.nasa.gov/search");
    url.searchParams.set("nasa_id", nasaId);
    url.searchParams.set("media_type", "image");
    url.searchParams.set("page_size", "5");

    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "NASA record is temporarily unavailable." }, { status: 502 });
    }

    const payload: unknown = await response.json();
    const items = collectionItems(payload);
    const item = items.find((entry) => {
      const data = Array.isArray(entry.data) ? entry.data[0] : null;
      return isRecord(data) && data.nasa_id === nasaId;
    }) ?? items[0];

    if (!item) {
      return NextResponse.json({ error: "NASA record not found." }, { status: 404 });
    }

    const data = Array.isArray(item.data) ? item.data[0] : null;
    if (!isRecord(data)) {
      return NextResponse.json({ error: "NASA record not found." }, { status: 404 });
    }

    const links = Array.isArray(item.links) ? item.links.filter(isRecord) : [];
    const previewLink = links.find((link) => link.rel === "preview") ?? links[0];
    const previewUrl = previewLink && typeof previewLink.href === "string"
      ? previewLink.href
      : null;

    const assetUrl = "https://images-api.nasa.gov/asset/" + encodeURIComponent(nasaId);
    let assets: string[] = [];

    try {
      const assetResponse = await fetch(assetUrl, {
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });

      if (assetResponse.ok) {
        const assetPayload: unknown = await assetResponse.json();
        assets = collectionItems(assetPayload)
          .map((entry) => entry.href)
          .filter((href): href is string =>
            typeof href === "string" && /\.(jpg|jpeg|png|tif|webp)$/i.test(href)
          )
          .slice(0, 12)
          .map((href) => href.replace(/^http:/, "https:"));
      }
    } catch {
      // Asset manifest is supplementary; the record remains usable.
    }

    return NextResponse.json({
      success: true,
      object: {
        nasaId,
        title: typeof data.title === "string" ? data.title : "Untitled NASA media record",
        description: typeof data.description === "string" ? data.description : "",
        dateCreated: typeof data.date_created === "string" ? data.date_created : "",
        center: typeof data.center === "string" ? data.center : "",
        photographer: typeof data.photographer === "string" ? data.photographer : "",
        keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
        location: typeof data.location === "string" ? data.location : null,
        previewUrl: previewUrl ? previewUrl.replace(/^http:/, "https:") : null,
        assets,
        nasaUrl: "https://images.nasa.gov/details/" + encodeURIComponent(nasaId),
        source: "NASA Image and Video Library",
        retrievedAt: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to retrieve this NASA record." }, { status: 503 });
  }
}
