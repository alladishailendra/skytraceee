import { createClient } from "@/lib/supabase/server";
import { RadioTower, Wifi, WifiOff } from "lucide-react";

export default async function ObservatoryPage() {
  const supabase = await createClient();
  const [{ data: stations }, { data: devices }] = await Promise.all([
    supabase.from("observatories").select("id,name,location_name,latitude,longitude,elevation_m,created_at").order("created_at",{ascending:false}).limit(50),
    supabase.from("devices").select("id,name,device_type,hardware_id,firmware_version,status,last_seen_at,connection_type").order("updated_at",{ascending:false}).limit(100),
  ]);
  const rows = devices || [];
  const online = rows.filter((d)=>d.status==="online").length;
  return <div className="mx-auto max-w-[1450px] space-y-7">
    <header><p className="text-[10px] tracking-[0.2em] text-cyan-200">RESEARCH / INSTRUMENTATION</p><h1 className="mt-3 text-3xl font-light text-white">Observatory devices</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">Manage physical observation stations and their connected cameras, controllers and environmental sensors. Status is read from registered device records and heartbeat timestamps.</p></header>
    <section className="grid gap-3 sm:grid-cols-3"><Metric label="Stations" value={stations?.length ?? 0}/><Metric label="Registered devices" value={rows.length}/><Metric label="Online devices" value={online}/></section>
    <section className="rounded-2xl border border-white/10 bg-[#0a1221] p-5"><div className="flex items-center gap-3"><RadioTower className="text-cyan-200"/><div><h2 className="text-base text-white">Observatory network</h2><p className="text-xs text-slate-500">Registered stations and configured locations</p></div></div>
      {!stations?.length ? <Empty text="No observatory stations are registered yet. A station record will appear here after registration is implemented."/> : <div className="mt-5 divide-y divide-white/[0.07]">{stations.map((s)=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="text-sm text-white">{s.name}</p><p className="mt-1 text-xs text-slate-500">{s.location_name || "Location not specified"} · {s.latitude ?? "—"}, {s.longitude ?? "—"}</p></div><span className="text-[10px] text-slate-500">{s.elevation_m != null ? `${s.elevation_m} m elevation` : "Elevation unavailable"}</span></div>)}</div>}
    </section>
    <section className="rounded-2xl border border-white/10 bg-[#0a1221] p-5"><h2 className="text-base text-white">Device inventory</h2><p className="mt-1 text-xs text-slate-500">Hardware identity, connection type and latest reported status.</p>
      {!rows.length ? <Empty text="No devices registered. Device registration and heartbeat ingestion are not yet connected to this workspace."/> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="text-[9px] uppercase tracking-wider text-slate-600"><tr><th className="py-3">Device</th><th>Type</th><th>Hardware ID</th><th>Connection</th><th>Status</th><th>Last seen</th></tr></thead><tbody>{rows.map((d)=><tr key={d.id} className="border-t border-white/[0.06]"><td className="py-3 text-slate-200">{d.name}</td><td className="text-slate-400">{d.device_type}</td><td className="text-slate-500">{d.hardware_id || "—"}</td><td className="text-slate-400">{d.connection_type}</td><td><span className={`inline-flex items-center gap-1.5 ${d.status==="online"?"text-emerald-300":"text-slate-500"}`}>{d.status==="online"?<Wifi size={12}/>:<WifiOff size={12}/>} {d.status}</span></td><td className="text-slate-500">{d.last_seen_at?new Date(d.last_seen_at).toLocaleString():"Never"}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
function Metric({label,value}:{label:string;value:number}){return <div className="rounded-xl border border-white/10 bg-[#0a1221] p-5"><p className="text-[10px] text-slate-500">{label}</p><p className="mt-3 text-3xl text-white">{value}</p></div>}
function Empty({text}:{text:string}){return <p className="mt-5 rounded-xl border border-dashed border-white/10 p-6 text-xs leading-6 text-slate-500">{text}</p>}
