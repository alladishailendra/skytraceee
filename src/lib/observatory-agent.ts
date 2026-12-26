import { createHash, randomBytes } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export function createObservatoryAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Remote Observatory requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.");
  }
  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function createAgentToken() {
  return randomBytes(32).toString("base64url");
}

export function hashAgentToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export async function authenticateObservatoryAgent(request: NextRequest) {
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,})$/i.exec(header);
  if (!match) return { admin: null, agent: null, error: "A valid agent bearer token is required." };

  const admin = createObservatoryAdminClient();
  const { data: agent, error } = await admin
    .from("observatory_agents")
    .select("id,observatory_id,owner_id,name,protocol,status")
    .eq("token_hash", hashAgentToken(match[1]))
    .maybeSingle();

  if (error || !agent) return { admin, agent: null, error: "Agent token is invalid or revoked." };
  return { admin, agent, error: null };
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}


export type ObservatoryAgentRecord = {
  id: string;
  observatory_id: string;
  owner_id: string;
  name: string;
  protocol: string;
  status: "online" | "offline" | "error";
  capabilities: Record<string, boolean>;
  mount_state: Record<string, unknown>;
  latest_frame_path: string | null;
  latest_frame_at: string | null;
  last_seen_at: string | null;
  last_error: string | null;
  created_at: string;
};

type AgentReadResult<T> = {
  data: T | null;
  error: { message: string } | null;
};

type AgentReadQuery = {
  select(columns: string): AgentReadQuery;
  eq(column: string, value: string): AgentReadQuery;
  order(column: string, options: { ascending: boolean }): Promise<AgentReadResult<ObservatoryAgentRecord[]>>;
  maybeSingle(): Promise<AgentReadResult<ObservatoryAgentRecord>>;
};

type AgentReadClient = {
  from(table: "observatory_agents"): AgentReadQuery;
};

export function observatoryAgentReader(client: unknown): AgentReadClient {
  return client as AgentReadClient;
}
