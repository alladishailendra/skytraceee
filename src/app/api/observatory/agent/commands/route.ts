import { NextRequest, NextResponse } from "next/server";
import { authenticateObservatoryAgent } from "@/lib/observatory-agent";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const result = await authenticateObservatoryAgent(request);
  if (!result.agent || !result.admin) {
    return NextResponse.json({ error: result.error || "Agent authentication failed." }, { status: 401 });
  }

  const now = new Date().toISOString();
  await result.admin.from("observatory_commands")
    .update({ status: "expired" })
    .eq("agent_id", result.agent.id)
    .eq("status", "pending")
    .lt("expires_at", now);

  const { data: commands, error } = await result.admin.from("observatory_commands")
    .select("id,command_type,parameters,created_at,expires_at")
    .eq("agent_id", result.agent.id)
    .eq("status", "pending")
    .gt("expires_at", now)
    .order("created_at", { ascending: true })
    .limit(5);

  if (error) return NextResponse.json({ error: "Command queue unavailable." }, { status: 503 });
  const ids = (commands || []).map((command) => command.id);
  if (ids.length) {
    const { error: updateError } = await result.admin.from("observatory_commands")
      .update({ status: "dispatched" })
      .in("id", ids)
      .eq("agent_id", result.agent.id)
      .eq("status", "pending");
    if (updateError) return NextResponse.json({ error: "Could not claim commands." }, { status: 503 });
  }

  return NextResponse.json({ commands: commands || [], polledAt: now }, {
    headers: { "Cache-Control": "no-store" },
  });
}
