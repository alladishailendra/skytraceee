import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RemoteObservatoryWorkspace } from "@/components/observatory/remote-observatory-workspace";
import { observatoryAgentReader } from "@/lib/observatory-agent";

type Props = { params: Promise<{ id: string }> };

export default async function RemoteObservatoryPage({ params }: Props) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) notFound();

  const { data: station, error: stationError } = await supabase
    .from("observatories")
    .select("id,name,location_name,latitude,longitude,elevation_m,timezone,description")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (stationError || !station) notFound();

  const [{ data: devices }, { data: agents, error: agentError }] = await Promise.all([
    supabase.from("devices")
      .select("id,name,device_type,status,connection_type,hardware_id")
      .eq("observatory_id", id)
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true }),
    observatoryAgentReader(supabase).from("observatory_agents")
      .select("id,observatory_id,name,protocol,status,capabilities,mount_state,latest_frame_at,last_seen_at,last_error,created_at")
      .eq("observatory_id", id)
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <RemoteObservatoryWorkspace
      station={station}
      devices={devices || []}
      initialAgents={agents || []}
      migrationMissing={Boolean(agentError)}
    />
  );
}
