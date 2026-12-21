import { createClient } from "@/lib/supabase/server";
import { FolderKanban, Users } from "lucide-react";

export default async function ProjectsPage() {
  const supabase=await createClient();
  const {data:projects,error}=await supabase.from("research_projects").select("id,name,description,status,visibility,created_at,updated_at").order("updated_at",{ascending:false}).limit(100);
  const rows=projects||[];
  const active=rows.filter(p=>p.status==="active").length;
  return <div className="mx-auto max-w-[1450px] space-y-7">
    <header><p className="text-[10px] tracking-[0.2em] text-cyan-200">RESEARCH / COLLABORATION</p><h1 className="mt-3 text-3xl font-light text-white">Research projects</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">A project register for research goals, ownership, visibility and collaboration. Projects shown here are actual records visible to your signed-in account.</p></header>
    <div className="grid gap-3 sm:grid-cols-3"><Metric label="Total projects" value={rows.length}/><Metric label="Active projects" value={active}/><Metric label="Archived / completed" value={rows.length-active}/></div>
    <section className="rounded-2xl border border-white/10 bg-[#0a1221] p-5"><div className="flex items-center gap-3"><FolderKanban className="text-cyan-200"/><div><h2 className="text-base text-white">Project register</h2><p className="text-xs text-slate-500">Research initiatives accessible to this account</p></div></div>
      {error?<p className="mt-5 text-xs text-rose-200">Project records could not be loaded. Check database permissions.</p>:!rows.length?<div className="mt-5 rounded-xl border border-dashed border-white/10 p-7"><Users className="text-slate-500"/><p className="mt-3 text-sm text-white">No research projects yet</p><p className="mt-2 text-xs leading-5 text-slate-500">Create a project workflow to group team members, datasets, observations and model experiments. Project creation is not enabled in this release.</p></div>:<div className="mt-4 grid gap-3 md:grid-cols-2">{rows.map(p=><article key={p.id} className="rounded-xl border border-white/[0.08] p-4"><div className="flex items-start justify-between gap-2"><h3 className="text-sm text-white">{p.name}</h3><span className="text-[10px] text-cyan-200">{p.status}</span></div><p className="mt-2 min-h-10 text-xs leading-5 text-slate-500">{p.description||"No project description provided."}</p><div className="mt-4 flex justify-between border-t border-white/[0.07] pt-3 text-[10px] text-slate-600"><span>{p.visibility} project</span><span>Updated {new Date(p.updated_at).toLocaleDateString()}</span></div></article>)}</div>}
    </section>
  </div>;
}
function Metric({label,value}:{label:string;value:number}){return <div className="rounded-xl border border-white/10 bg-[#0a1221] p-5"><p className="text-[10px] text-slate-500">{label}</p><p className="mt-3 text-3xl text-white">{value}</p></div>}
