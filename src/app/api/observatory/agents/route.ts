import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  createAgentToken,
  createObservatoryAdminClient,
  hashAgentToken,
  isUuid,
  observatoryAgentReader,
} from "@/lib/observatory-agent";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const agentId = request.nextUrl.searchParams.get("agentId");
  const observatoryId = request.nextUrl.searchParams.get("observatoryId");
  if (agentId && !isUuid(agentId)) return NextResponse.json({ error: "Invalid agent identifier." }, { status: 400 });
  if (observatoryId && !isUuid(observatoryId)) return NextResponse.json({ error: "Invalid observatory identifier." }, { status: 400 });
  if (!agentId && !observatoryId) return NextResponse.json({ error: "Provide agentId or observatoryId." }, { status: 400 });

  let query = observatoryAgentReader(supabase).from("observatory_agents")
    .select("id,observatory_id,name,protocol,status,capabilities,mount_state,latest_frame_path,latest_frame_at,last_seen_at,last_error,created_at")
    .eq("owner_id", user.id);
  if (agentId) {
    query = query.eq("id", agentId);
  } else if (observatoryId) {
    query = query.eq("observatory_id", observatoryId);
  }
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load observatory agents. Apply migration 005 first." }, { status: 503 });

  const admin = createObservatoryAdminClient();
  const agents = await Promise.all((data || []).map(async (agent) => {
    let frameUrl: string | null = null;
    if (agent.latest_frame_path) {
      const { data: signed } = await admin.storage
        .from("observatory-live-frames")
        .createSignedUrl(agent.latest_frame_path, 90);
      frameUrl = signed?.signedUrl || null;
    }
    const heartbeatAge = agent.last_seen_at
      ? Date.now() - new Date(agent.last_seen_at).getTime()
      : Number.POSITIVE_INFINITY;
    const reportedStatus = heartbeatAge > 15000 ? "offline" : agent.status;
    return { ...agent, status: reportedStatus, frameUrl };
  }));

  return NextResponse.json({ agents, retrievedAt: new Date().toISOString() }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "A JSON object is required." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  if (typeof input.observatoryId !== "string" || !isUuid(input.observatoryId)) {
    return NextResponse.json({ error: "A valid observatoryId is required." }, { status: 400 });
  }
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 100) : "";
  if (!name) return NextResponse.json({ error: "Give this observatory agent a name." }, { status: 400 });
  if (input.protocol !== "alpaca") {
    return NextResponse.json({ error: "The first agent release supports ASCOM Alpaca. INDI support is planned separately." }, { status: 400 });
  }

  const { data: observatory, error: siteError } = await supabase
    .from("observatories")
    .select("id")
    .eq("id", input.observatoryId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (siteError || !observatory) return NextResponse.json({ error: "Observatory not found in your account." }, { status: 404 });

  try {
    const admin = createObservatoryAdminClient();
    const token = createAgentToken();
    const { data: agent, error } = await admin.from("observatory_agents").insert({
      observatory_id: observatory.id,
      owner_id: user.id,
      name,
      protocol: "alpaca",
      token_hash: hashAgentToken(token),
    }).select("id,observatory_id,name,protocol,status,created_at").single();

    if (error || !agent) {
      console.error("SKYTRACE remote observatory registration:", error);
      return NextResponse.json({ error: "Could not register the agent. Confirm migration 005 and the server service-role environment variable." }, { status: 503 });
    }
    return NextResponse.json({ agent, token }, { status: 201 });
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : "Agent registration failed." }, { status: 503 });
  }
}
