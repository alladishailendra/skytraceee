import { NextRequest, NextResponse } from "next/server";
import { authenticateObservatoryAgent, isUuid } from "@/lib/observatory-agent";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ commandId: string }> }
) {
  const { commandId } = await context.params;
  if (!isUuid(commandId)) return NextResponse.json({ error: "Invalid command identifier." }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const input = body && typeof body === "object" && !Array.isArray(body)
    ? body as Record<string, unknown>
    : {};
  const result = await authenticateObservatoryAgent(request);
  if (!result.agent || !result.admin) {
    return NextResponse.json({ error: result.error || "Agent authentication failed." }, { status: 401 });
  }

  const success = input.success === true;
  const { data: command, error } = await result.admin.from("observatory_commands")
    .update({
      status: success ? "completed" : "failed",
      result: {
        message: typeof input.message === "string" ? input.message.slice(0, 500) : "",
        completedByAgent: true,
      },
      completed_at: new Date().toISOString(),
    })
    .eq("id", commandId)
    .eq("agent_id", result.agent.id)
    .eq("status", "dispatched")
    .select("id,status")
    .maybeSingle();

  if (error || !command) return NextResponse.json({ error: "Command not found, expired or already acknowledged." }, { status: 404 });
  return NextResponse.json({ success: true, command });
}
