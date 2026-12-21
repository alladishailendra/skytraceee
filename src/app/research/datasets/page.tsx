import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Database, ImagePlus } from "lucide-react";

export default async function DatasetsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("datasets").select("id,name,description,dataset_type,observation_count,visibility,created_at,updated_at").order("updated_at",{ascending:false}).limit(100);
  const datasets = data || [];
  return <div className="mx-auto max-w-[1450px] space-y-7">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] tracking-[0.2em] text-cyan-200">RESEARCH / DATA MANAGEMENT</p><h1 className="mt-3 text-3xl font-light text-white">Scientific datasets</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">A catalogue of your research collections, their data types, observation counts and visibility. This page lists saved database records, not example datasets.</p></div><Link href="/image-analysis" className="inline-flex items-center gap-2 rounded-lg border border-cyan-200/20 bg-cyan-200/10 px-4 py-3 text-xs text-cyan-100"><ImagePlus size={14}/> Analyse an image</Link></header>
    <div className="grid gap-3 sm:grid-cols-3"><Metric label="Collections" value={datasets.length}/><Metric label="Observation entries" value={datasets.reduce((sum,d)=>sum+(d.observation_count||0),0)}/><Metric label="Private collections" value={datasets.filter(d=>d.visibility==="private").length}/></div>
    <section className="rounded-2xl border border-white/10 bg-[#0a1221] p-5"><div className="flex items-center gap-3"><Database className="text-cyan-200"/><div><h2 className="text-base text-white">Dataset registry</h2><p className="text-xs text-slate-500">Recently updated collections</p></div></div>
      {error ? <p className="mt-5 text-xs text-rose-200">Dataset records could not be loaded. Check database permissions and connection.</p> : !datasets.length ? <p className="mt-5 rounded-xl border border-dashed border-white/10 p-6 text-xs leading-6 text-slate-500">No datasets have been created yet. Uploads and observations are not automatically treated as curated research datasets.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead className="text-[9px] uppercase tracking-wider text-slate-600"><tr><th className="py-3">Dataset</th><th>Type</th><th>Observations</th><th>Visibility</th><th>Updated</th></tr></thead><tbody>{datasets.map(d=><tr key={d.id} className="border-t border-white/[0.06]"><td className="py-4"><p className="text-sm text-slate-200">{d.name}</p><p className="mt-1 max-w-md truncate text-[10px] text-slate-600">{d.description || "No description"}</p></td><td className="text-slate-400">{d.dataset_type}</td><td className="text-slate-300">{d.observation_count}</td><td className="text-slate-400">{d.visibility}</td><td className="text-slate-500">{new Date(d.updated_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
function Metric({label,value}:{label:string;value:number}){return <div className="rounded-xl border border-white/10 bg-[#0a1221] p-5"><p className="text-[10px] text-slate-500">{label}</p><p className="mt-3 text-3xl text-white">{value}</p></div>}
