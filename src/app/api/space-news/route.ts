import { NextResponse } from "next/server";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET(request: Request) {
  const accept = request.headers.get("accept") || "application/json";

  try {
    const response = await fetch(
      "https://api.spaceflightnewsapi.net/v4/articles/?limit=30&ordering=-published_at",
      { cache: "no-store", headers: { Accept: accept } }
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "Space news provider is temporarily unavailable." },
        { status: 502 }
      );
    }

    const payload: unknown = await response.json();
    const rawResults = isRecord(payload) && Array.isArray(payload.results)
      ? payload.results
      : [];

    const articles = rawResults
      .filter(isRecord)
      .filter((item) => typeof item.title === "string" && typeof item.url === "string")
      .map((item) => ({
        id: String(item.id ?? ""),
        title: item.title as string,
        summary: typeof item.summary === "string" ? item.summary : "",
        source: typeof item.news_site === "string" ? item.news_site : "Space News",
        url: item.url as string,
        image: typeof item.image_url === "string" ? item.image_url : null,
        publishedAt: typeof item.published_at === "string" ? item.published_at : "",
      }));

    return NextResponse.json(
      { articles, fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Space news error:", error);
    return NextResponse.json(
      { error: "Unable to retrieve live space news." },
      { status: 502 }
    );
  }
}
