import { NextRequest, NextResponse } from "next/server";
import { authenticateObservatoryAgent } from "@/lib/observatory-agent";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "A JSON object is required." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  const result = await authenticateObservatoryAgent(request);
  if (!result.agent || !result.admin) {
    return NextResponse.json({ error: result.error || "Agent authentication failed." }, { status: 401 });
  }

  const safeNumber = (value: unknown, min: number, max: number) =>
    typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;

  const mountState = {
    connected: input.mountConnected === true,
    cameraConnected: input.cameraConnected === true,
    slewing: input.slewing === true,
    atPark: input.atPark === true,
    tracking: input.tracking === true,
    rightAscension: safeNumber(input.rightAscension, 0, 24),
    declination: safeNumber(input.declination, -90, 90),
    altitude: safeNumber(input.altitude, -90, 90),
    azimuth: safeNumber(input.azimuth, 0, 360),
  };
  const capabilities = {
    mount: input.mountAvailable === true,
    camera: input.cameraAvailable === true,
    abortSlew: input.abortSlewAvailable === true,
    park: input.parkAvailable === true,
    asynchronousSlew: input.asynchronousSlewAvailable === true,
  };
  const agentStatus = input.error ? "error" : "online";
  const { error } = await result.admin.from("observatory_agents").update({
    status: agentStatus,
    capabilities,
    mount_state: mountState,
    last_seen_at: new Date().toISOString(),
    last_error: typeof input.error === "string" ? input.error.slice(0, 500) : null,
    updated_at: new Date().toISOString(),
  }).eq("id", result.agent.id);

  if (error) return NextResponse.json({ error: "Heartbeat could not be stored." }, { status: 503 });
  return NextResponse.json({ success: true, receivedAt: new Date().toISOString() });
}
