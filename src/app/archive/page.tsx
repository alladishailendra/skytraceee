import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Archive, Database, FileImage } from "lucide-react";
import { ArchiveBrowser } from "@/components/archive/archive-browser";

export default async function ArchivePage() {
  await connection();
  const supabase=await createClient();
  const [{data:records},{count:images},{count:manual}] = await Promise.all([
    supabase.from("observations").select("id,title,description,observation_type,uploaded_at,captured_at,visibility").order("uploaded_at",{ascending:false}).limit(200),
    supabase.from("observations").select("id",{count:"exact",head:true}).eq("observation_type","image"),
    supabase.from("observations").select("id",{count:"exact",head:true}).eq("observation_type","manual"),
  ]);
  return <div className="mx-auto max-w-[1450px] space-y-7">
    <header><p className="text-[10px] tracking-[0.2em] text-cyan-200">PLATFORM / RECORD RETRIEVAL</p><h1 className="mt-3 text-3xl font-light text-white">Observation archive</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">Search and review saved observation records. This archive is separate from the dataset registry: observations are individual records, while datasets are curated collections.</p></header>
    <div className="grid gap-3 sm:grid-cols-3"><Metric icon={Archive} label="Total records loaded" value={records?.length??0}/><Metric icon={FileImage} label="Image observations" value={images??0}/><Metric icon={Database} label="Manual records" value={manual??0}/></div>
    <ArchiveBrowser records={records||[]}/>
    <p className="text-[10px] text-slate-600">Showing the latest 200 records visible to your account. The database remains the source of truth.</p>
  </div>;
}
function Metric({icon:Icon,label,value}:{icon:any;label:string;value:number}){return <div className="rounded-xl border border-white/10 bg-[#0a1221] p-5"><Icon size={16} className="text-cyan-200"/><p className="mt-3 text-[10px] text-slate-500">{label}</p><p className="mt-2 text-3xl text-white">{value}</p></div>}
