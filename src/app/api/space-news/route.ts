import { NextResponse } from "next/server";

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

    const payload = await response.json();

    const articles = (payload.results || [])
      .filter((item: any) => item.title && item.url)
      .map((item: any) => ({
        id: String(item.id),
        title: item.title,
        summary: item.summary || "",
        source: item.news_site || "Space News",
        url: item.url,
        image: item.image_url || null,
        publishedAt: item.published_at,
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
