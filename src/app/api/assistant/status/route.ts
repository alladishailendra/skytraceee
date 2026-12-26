import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Please sign in to inspect the research engine." }, { status: 401 });
  }

  const baseUrl = process.env.NEBULA_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return NextResponse.json({
      engine: "nebula",
      configured: false,
      connected: false,
      model: process.env.NEBULA_MODEL?.trim() || "nebula-space",
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const authToken = process.env.NEBULA_AUTH_TOKEN?.trim();
  try {
    const response = await fetch(baseUrl + "/models", {
      method: "GET",
      headers: authToken ? { Authorization: "Bearer " + authToken } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) {
      return NextResponse.json({
        engine: "nebula",
        configured: true,
        connected: false,
        model: process.env.NEBULA_MODEL?.trim() || "nebula-space",
        detail: "The private model endpoint did not pass its health check.",
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const payload = await response.json().catch(() => ({})) as {
      data?: Array<{ id?: string }>;
    };
    const models = Array.isArray(payload.data)
      ? payload.data.map((entry) => entry.id).filter((value): value is string => typeof value === "string")
      : [];

    return NextResponse.json({
      engine: "nebula",
      configured: true,
      connected: true,
      model: process.env.NEBULA_MODEL?.trim() || models[0] || "nebula-space",
      availableModels: models,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      engine: "nebula",
      configured: true,
      connected: false,
      model: process.env.NEBULA_MODEL?.trim() || "nebula-space",
      detail: "The private model endpoint could not be reached.",
    }, { headers: { "Cache-Control": "no-store" } });
  }
}
