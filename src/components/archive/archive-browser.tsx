"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

type RecordItem={id:string;title:string;description:string|null;observation_type:string;uploaded_at:string;captured_at:string|null;visibility:string};
export function ArchiveBrowser({records}:{records:RecordItem[]}) {
  const [query,setQuery]=useState("");
  const filtered=useMemo(()=>records.filter(r=>`${r.title} ${r.description||""} ${r.observation_type}`.toLowerCase().includes(query.toLowerCase())),[records,query]);
  return <section className="rounded-2xl border border-white/10 bg-[#0a1221] p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base text-white">Observation archive</h2><p className="mt-1 text-xs text-slate-500">Latest saved observation records</p></div><div className="flex h-10 items-center gap-2 rounded-lg border border-white/10 px-3"><Search size={14} className="text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Filter archive…" className="w-40 bg-transparent text-xs text-white outline-none placeholder:text-slate-600"/></div></div>
    {!filtered.length?<div className="mt-5 rounded-xl border border-dashed border-white/10 p-7 text-center text-xs leading-6 text-slate-500">{records.length?"No archive records match this filter.":"No observation records have been archived yet. Uploads and observations will appear here when saved to the database."}</div>:<div className="mt-4 divide-y divide-white/[0.07]">{filtered.map(r=><article key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><h3 className="truncate text-sm text-slate-200">{r.title}</h3><p className="mt-1 line-clamp-1 text-xs text-slate-500">{r.description||"No description"}</p><p className="mt-1 text-[10px] text-slate-600">{r.observation_type} · {r.visibility} · {r.captured_at?`Captured ${new Date(r.captured_at).toLocaleString()}`:"Capture time not supplied"}</p></div><span className="shrink-0 text-[10px] text-slate-500">Uploaded {new Date(r.uploaded_at).toLocaleDateString()}</span></article>)}</div>}
  </section>;
}
