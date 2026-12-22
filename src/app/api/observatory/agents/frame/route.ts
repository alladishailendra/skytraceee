import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createObservatoryAdminClient, isUuid, observatoryAgentReader } from "@/lib/observatory-agent";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const agentId = request.nextUrl.searchParams.get("agentId");
  if (!agentId || !isUuid(agentId)) return NextResponse.json({ error: "A valid agentId is required." }, { status: 400 });

  const { data: agent, error } = await observatoryAgentReader(supabase)
    .from("observatory_agents")
    .select("latest_frame_path,latest_frame_at")
    .eq("id", agentId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error || !agent) return NextResponse.json({ error: "Agent not found." }, { status: 404 });
  if (!agent.latest_frame_path) return NextResponse.json({ frameUrl: null, capturedAt: null });

  const admin = createObservatoryAdminClient();
  const { data: signed, error: signedError } = await admin.storage
    .from("observatory-live-frames")
    .createSignedUrl(agent.latest_frame_path, 90);
  if (signedError || !signed?.signedUrl) return NextResponse.json({ error: "Private frame could not be opened." }, { status: 503 });

  return NextResponse.json({ frameUrl: signed.signedUrl, capturedAt: agent.latest_frame_at }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
