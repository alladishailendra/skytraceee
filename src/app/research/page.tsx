import Link from "next/link";
import { Activity, ArrowUpRight, Database, FlaskConical, Telescope } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function ResearchPage() {
  const supabase = await createClient();
  const [{ count: devices }, { count: observations }, { count: datasets }, { count: experiments }, { count: projects }] = await Promise.all([
    supabase.from("devices").select("id", { count: "exact", head: true }),
    supabase.from("observations").select("id", { count: "exact", head: true }),
    supabase.from("datasets").select("id", { count: "exact", head: true }),
    supabase.from("ml_experiments").select("id", { count: "exact", head: true }),
    supabase.from("research_projects").select("id", { count: "exact", head: true }),
  ]);
  const modules = [
    { href: "/research/observatory", title: "Observatory devices", description: "Station inventory, connectivity status, hardware identity and telemetry readiness.", icon: Telescope, value: devices ?? 0, label: "registered devices" },
    { href: "/research/datasets", title: "Scientific datasets", description: "Browse research collections, source observations, metadata and dataset provenance.", icon: Database, value: datasets ?? 0, label: "saved datasets" },
    { href: "/research/ml-lab", title: "ML laboratory", description: "Track model versions, experiments, training state and evaluation evidence.", icon: FlaskConical, value: experiments ?? 0, label: "experiments" },
    { href: "/research/projects", title: "Research projects", description: "Organise objectives, members, shared resources and project outputs.", icon: Activity, value: projects ?? 0, label: "projects" },
  ];
  return <div className="mx-auto max-w-[1450px] space-y-8">
    <header><p className="text-[10px] tracking-[0.2em] text-cyan-200">RESEARCH / CONTROL CENTRE</p><h1 className="mt-3 text-3xl font-light text-white sm:text-4xl">Research overview</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">A live entry point into your observatory network, scientific data, model experiments and collaborative projects. Counts below come from the connected SKYTRACE database.</p></header>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[["Observations",observations],["Devices",devices],["Datasets",datasets],["ML experiments",experiments]].map(([label,value])=><div key={String(label)} className="rounded-xl border border-white/10 bg-[#0a1221] p-5"><p className="text-[10px] tracking-wider text-slate-500">{label}</p><p className="mt-3 text-3xl font-light text-white">{value ?? "—"}</p><p className="mt-2 text-[10px] text-slate-600">Database records</p></div>)}
    </section>
    <section><div className="mb-4"><h2 className="text-lg text-white">Research workspaces</h2><p className="mt-1 text-xs text-slate-500">Open a dedicated workspace for each research activity.</p></div><div className="grid gap-4 lg:grid-cols-2">{modules.map((item)=>{const Icon=item.icon;return <Link key={item.href} href={item.href} className="group rounded-2xl border border-white/10 bg-[#0a1221] p-6 transition hover:border-cyan-200/30"><div className="flex items-start justify-between"><div className="rounded-xl border border-cyan-200/15 bg-cyan-200/5 p-3 text-cyan-200"><Icon size={20}/></div><ArrowUpRight size={17} className="text-slate-600 group-hover:text-cyan-200"/></div><div className="mt-5 flex items-end justify-between gap-3"><div><h3 className="text-base text-white">{item.title}</h3><p className="mt-2 max-w-lg text-xs leading-5 text-slate-500">{item.description}</p></div><div className="shrink-0 text-right"><p className="text-2xl text-white">{item.value}</p><p className="text-[9px] text-slate-600">{item.label}</p></div></div></Link>})}</div></section>
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-500">Research data is scoped by the signed-in user's database permissions. Empty metrics mean no records are currently available; SKYTRACE does not insert demo measurements.</div>
  </div>;
}
