import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { status: "error", message: "Supabase environment variables are missing." },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      method: "GET",
      headers: {
        apikey: key,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          status: "error",
          message: "Supabase health endpoint returned an error.",
          supabaseStatus: response.status,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: "connected",
      service: "SKYTRACE API",
      supabase: "healthy",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "error", message: "Could not reach Supabase." },
      { status: 503 }
    );
  }
}
