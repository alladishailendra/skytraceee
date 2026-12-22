import { NextRequest, NextResponse } from "next/server";
import { authenticateObservatoryAgent } from "@/lib/observatory-agent";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const result = await authenticateObservatoryAgent(request);
  if (!result.agent || !result.admin) {
    return NextResponse.json({ error: result.error || "Agent authentication failed." }, { status: 401 });
  }

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/jpeg") {
    return NextResponse.json({ error: "Only JPEG camera frames are accepted." }, { status: 415 });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length < 4 || bytes.length > 5 * 1024 * 1024 ||
      bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    return NextResponse.json({ error: "Invalid JPEG frame or frame exceeds the 5 MB limit." }, { status: 413 });
  }

  const path = result.agent.observatory_id + "/" + result.agent.id + "/" + Date.now() + ".jpg";
  const { error: uploadError } = await result.admin.storage
    .from("observatory-live-frames")
    .upload(path, bytes, { contentType: "image/jpeg", upsert: false, cacheControl: "10" });
  if (uploadError) return NextResponse.json({ error: "Camera frame could not be stored." }, { status: 503 });

  const { data: previous } = await result.admin.from("observatory_agents")
    .select("latest_frame_path")
    .eq("id", result.agent.id)
    .maybeSingle();

  const capturedAt = new Date().toISOString();
  const { error: updateError } = await result.admin.from("observatory_agents").update({
    latest_frame_path: path,
    latest_frame_at: capturedAt,
    last_seen_at: capturedAt,
    status: "online",
    updated_at: capturedAt,
  }).eq("id", result.agent.id);

  if (updateError) {
    await result.admin.storage.from("observatory-live-frames").remove([path]);
    return NextResponse.json({ error: "Camera frame metadata could not be stored." }, { status: 503 });
  }
  if (previous?.latest_frame_path) {
    await result.admin.storage.from("observatory-live-frames").remove([previous.latest_frame_path]);
  }

  return NextResponse.json({ success: true, capturedAt });
}
