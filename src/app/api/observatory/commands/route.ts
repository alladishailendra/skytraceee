import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createObservatoryAdminClient, isUuid, observatoryAgentReader } from "@/lib/observatory-agent";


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
  if (typeof input.agentId !== "string" || !isUuid(input.agentId)) {
    return NextResponse.json({ error: "A valid agentId is required." }, { status: 400 });
  }
  const commandType = input.commandType;
  let parameters: Record<string, number | boolean> = {};

  if (commandType === "slew_equatorial") {
    const ra = input.rightAscension;
    const dec = input.declination;
    if (typeof ra !== "number" || !Number.isFinite(ra) || ra < 0 || ra >= 24) {
      return NextResponse.json({ error: "Right Ascension must be between 0 (inclusive) and 24 hours (exclusive)." }, { status: 400 });
    }
    if (typeof dec !== "number" || !Number.isFinite(dec) || dec < -90 || dec > 90) {
      return NextResponse.json({ error: "Declination must be between -90 and +90 degrees." }, { status: 400 });
    }
    if (input.operatorConfirmed !== true) {
      return NextResponse.json({ error: "Confirm the mount's clear travel path and observing conditions before slewing." }, { status: 409 });
    }
    parameters = { rightAscension: ra, declination: dec };
  } else if (commandType === "expose") {
    const duration = input.durationSeconds;
    if (typeof duration !== "number" || !Number.isFinite(duration) || duration < 0.1 || duration > 120) {
      return NextResponse.json({ error: "Exposure duration must be between 0.1 and 120 seconds." }, { status: 400 });
    }
    parameters = { durationSeconds: duration, light: true };
  } else if (commandType !== "abort_slew" && commandType !== "park" &&
             commandType !== "start_preview" && commandType !== "stop_preview") {
    return NextResponse.json({ error: "Unsupported telescope command." }, { status: 400 });
  }

  const { data: agent, error: agentError } = await observatoryAgentReader(supabase)
    .from("observatory_agents")
    .select("id,observatory_id,owner_id,status,last_seen_at,mount_state")
    .eq("id", input.agentId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (agentError || !agent) return NextResponse.json({ error: "Observatory agent not found in your account." }, { status: 404 });
  const heartbeatAge = agent.last_seen_at
    ? Date.now() - new Date(agent.last_seen_at).getTime()
    : Number.POSITIVE_INFINITY;
  if (agent.status !== "online" || heartbeatAge > 15000) {
    return NextResponse.json({ error: "The observatory agent has no recent heartbeat. No movement or camera command was queued." }, { status: 409 });
  }

  const mountState = agent.mount_state && typeof agent.mount_state === "object"
    ? agent.mount_state as Record<string, unknown>
    : {};
  const mountCommands = ["slew_equatorial", "abort_slew", "park"];
  const cameraCommands = ["expose", "start_preview", "stop_preview"];
  if (mountCommands.includes(String(commandType)) && mountState.connected !== true) {
    return NextResponse.json({ error: "The local agent reports that the telescope mount is disconnected. No mount command was queued." }, { status: 409 });
  }
  if (cameraCommands.includes(String(commandType)) && mountState.cameraConnected !== true) {
    return NextResponse.json({ error: "The local agent reports that the astronomy camera is disconnected. No camera command was queued." }, { status: 409 });
  }

  try {
    const admin = createObservatoryAdminClient();
    const { data: command, error } = await admin.from("observatory_commands").insert({
      agent_id: agent.id,
      observatory_id: agent.observatory_id,
      owner_id: user.id,
      issued_by: user.id,
      command_type: commandType,
      parameters,
      expires_at: new Date(Date.now() + 90_000).toISOString(),
    }).select("id,command_type,status,created_at,expires_at").single();

    if (error || !command) {
      console.error("SKYTRACE command queue:", error);
      return NextResponse.json({ error: "Could not queue the command. Confirm migration 005 and service-role configuration." }, { status: 503 });
    }
    return NextResponse.json({ command }, { status: 201 });
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : "Command queue unavailable." }, { status: 503 });
  }
}
