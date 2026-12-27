"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowDownToLine, ArrowUpRight, Check, ChevronLeft, ChevronRight,
  Database, ExternalLink, LoaderCircle, Plus, Search, Telescope, X,
} from "lucide-react";

type NasaRecord = {
  nasaId: string;
  title: string;
  description: string;
  dateCreated: string;
  center: string;
  photographer: string;
  keywords: string[];
  previewUrl: string | null;
  nasaUrl: string;
};

type SearchPayload = {
  results: NasaRecord[];
  totalHits: number;
  totalPages: number;
  hasMore: boolean;
  error?: string;
};

type DatasetOption = { id: string; name: string };

export function NasaDatasetDiscovery({ datasets }: { datasets: DatasetOption[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("galaxy");
  const [records, setRecords] = useState<NasaRecord[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalHits, setTotalHits] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [targetDataset, setTargetDataset] = useState("new");
  const [collectionName, setCollectionName] = useState("");
  const [collectionDescription, setCollectionDescription] = useState("");

  const selectedRecords = useMemo(
    () => records.filter((record) => selected.includes(record.nasaId)),
    [records, selected]
  );

  async function search(nextPage = 1, append = false) {
    if (!query.trim()) {
      setError("Enter an astronomical topic or object name.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/nasa/explore?q=${encodeURIComponent(query.trim())}&page=${nextPage}`,
        { cache: "no-store" }
      );
      const payload = await response.json() as SearchPayload;
      if (!response.ok) throw new Error(payload.error || "NASA archive search failed.");
      setRecords((current) => append
        ? [...current, ...payload.results.filter((record) => !current.some((item) => item.nasaId === record.nasaId))]
        : payload.results);
      setSelected(append ? selected : []);
      setTotalHits(payload.totalHits);
      setTotalPages(payload.totalPages);
      setPage(nextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to search the NASA archive.");
    } finally {
      setLoading(false);
    }
  }

  function toggleRecord(id: string) {
    setSelected((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }

  async function saveSelection() {
    if (!selectedRecords.length) {
      setError("Select at least one NASA record first.");
      return;
    }
    if (targetDataset === "new" && !collectionName.trim()) {
      setError("Name the dataset collection before saving.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");

      const importedRecords = selectedRecords.map((record) => ({
        provider: "NASA Image and Video Library",
        provider_record_id: record.nasaId,
        title: record.title,
        description: record.description,
        date_created: record.dateCreated,
        center: record.center,
        photographer: record.photographer,
        keywords: record.keywords,
        preview_url: record.previewUrl,
        source_url: record.nasaUrl,
        imported_at: new Date().toISOString(),
      }));

      let saveMessage = `${importedRecords.length} NASA source record(s) saved to your dataset metadata.`;
      if (targetDataset === "new") {
        const { error: insertError } = await supabase.from("datasets").insert({
          owner_id: user.id,
          name: collectionName.trim(),
          description: collectionDescription.trim() || `Selected records from the NASA Image and Video Library for the search “${query.trim()}”.`,
          dataset_type: "astronomical_images",
          visibility: "private",
          metadata: {
            source_provider: "NASA Image and Video Library",
            source_endpoint: "https://images-api.nasa.gov/search",
            source_query: query.trim(),
            imported_at: new Date().toISOString(),
            external_records: importedRecords,
            provenance_note: "Imported as source metadata and record references. Original NASA media remains hosted by NASA; SKYTRACE has not copied the full-resolution files.",
          },
        });
        if (insertError) throw insertError;
      } else {
        const existing = datasets.find((dataset) => dataset.id === targetDataset);
        if (!existing) throw new Error("The selected dataset is no longer available. Refresh and try again.");
        const { data: current, error: readError } = await supabase
          .from("datasets")
          .select("metadata")
          .eq("id", targetDataset)
          .eq("owner_id", user.id)
          .single();
        if (readError) throw readError;
        const metadata = current?.metadata && typeof current.metadata === "object"
          ? current.metadata as Record<string, unknown>
          : {};
        const prior = Array.isArray(metadata.external_records)
          ? metadata.external_records as Array<{ provider_record_id?: string }>
          : [];
        const priorIds = new Set(prior.map((record) => record.provider_record_id));
        const additions = importedRecords.filter((record) => !priorIds.has(record.provider_record_id));
        const { error: updateError } = await supabase
          .from("datasets")
          .update({
            metadata: {
              ...metadata,
              source_provider: metadata.source_provider || "NASA Image and Video Library",
              external_records: [...prior, ...additions],
              last_imported_at: new Date().toISOString(),
            },
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetDataset)
          .eq("owner_id", user.id);
        if (updateError) throw updateError;
        if (!additions.length) {
          saveMessage = "Those NASA records are already referenced in this dataset.";
        } else {
          saveMessage = `${additions.length} new NASA source record(s) added to the dataset.`;
        }
      }

      setSelected([]);
      setNotice(saveMessage);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The selected records could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="overflow-hidden border border-white/10 bg-[#081321]">
      <div className="border-b border-white/10 px-5 py-5 sm:px-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[9px] tracking-[0.22em] text-cyan-200/70">02 / EXTERNAL ARCHIVE DISCOVERY</p>
            <h2 className="mt-2 text-xl font-light text-white">Find research material <em className="font-serif text-cyan-100">in the archive.</em></h2>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-400">Search genuine NASA Image and Video Library records, inspect their source metadata, then curate selected references into a private SKYTRACE dataset.</p>
          </div>
          <span className="inline-flex items-center gap-2 border border-cyan-200/15 bg-cyan-200/[0.04] px-3 py-2 text-[9px] tracking-wider text-cyan-100"><Telescope size={13}/> LIVE PROVIDER SEARCH</span>
        </div>
        <form className="mt-5 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); void search(1); }}>
          <label className="flex min-w-0 flex-1 items-center gap-3 border border-white/10 bg-black/20 px-3 py-2.5">
            <Search size={15} className="shrink-0 text-slate-500"/>
            <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} placeholder="Try: Orion Nebula, Andromeda, Saturn…" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"/>
          </label>
          <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 border border-cyan-100/20 bg-cyan-100/10 px-5 py-3 text-[10px] tracking-wider text-cyan-50 disabled:opacity-50">
            {loading ? <LoaderCircle size={14} className="animate-spin"/> : <Search size={14}/>} SEARCH NASA
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-600">
          <span>PROVIDER: images-api.nasa.gov · IMAGE RECORDS</span>
          {totalHits > 0 && <span>{totalHits.toLocaleString()} MATCHING RECORDS · PAGE {page} OF {totalPages}</span>}
        </div>
      </div>

      {error && <p role="alert" className="mx-5 mt-4 border border-rose-300/20 bg-rose-300/[0.04] px-3 py-2 text-xs text-rose-200 sm:mx-7">{error}</p>}
      {notice && <p role="status" className="mx-5 mt-4 border border-emerald-300/20 bg-emerald-300/[0.04] px-3 py-2 text-xs text-emerald-100 sm:mx-7">{notice}</p>}

      {records.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <Database size={24} className="mx-auto text-slate-600"/>
          <p className="mt-3 text-sm text-slate-300">Search the NASA archive to discover source records.</p>
          <p className="mt-1 text-xs text-slate-600">Results are fetched live when you search; no sample records are preloaded.</p>
          <button type="button" onClick={() => void search(1)} disabled={loading} className="mt-4 inline-flex items-center gap-2 border border-white/10 px-4 py-2 text-[10px] text-slate-300 disabled:opacity-50">
            {loading ? <LoaderCircle size={13} className="animate-spin"/> : <Search size={13}/>} LOAD GALAXY RECORDS
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-px bg-white/[0.06] sm:grid-cols-2 xl:grid-cols-3">
            {records.map((record) => {
              const isSelected = selected.includes(record.nasaId);
              return (
                <article key={record.nasaId} className={"group min-w-0 bg-[#081321] " + (isSelected ? "ring-1 ring-inset ring-cyan-200/50" : "")}>
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#050b13]">
                    {record.previewUrl
                      ? <img src={record.previewUrl} alt={record.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.025]"/>
                      : <div className="flex h-full items-center justify-center text-slate-700"><Telescope size={28}/></div>}
                    <button type="button" onClick={() => toggleRecord(record.nasaId)} aria-pressed={isSelected} className={"absolute right-3 top-3 inline-flex items-center gap-2 border px-3 py-2 text-[9px] tracking-wider backdrop-blur " + (isSelected ? "border-cyan-100/40 bg-cyan-100/20 text-white" : "border-white/20 bg-black/60 text-slate-200")}>
                      {isSelected ? <Check size={12}/> : <Plus size={12}/>} {isSelected ? "SELECTED" : "SELECT RECORD"}
                    </button>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 text-[9px] tracking-wider text-slate-600"><span>{record.center || "NASA ARCHIVE"}</span><span>{record.dateCreated ? new Date(record.dateCreated).getFullYear() : "DATE NOT PROVIDED"}</span></div>
                    <h3 className="mt-2 line-clamp-2 text-sm leading-5 text-slate-100">{record.title}</h3>
                    <p className="mt-2 line-clamp-3 min-h-[3.75rem] text-[10px] leading-5 text-slate-500">{record.description || "NASA has not supplied a description for this record."}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {record.keywords.slice(0, 4).map((keyword) => <span key={keyword} className="border border-white/[0.08] px-2 py-1 text-[8px] text-slate-500">{keyword}</span>)}
                    </div>
                    <a href={record.nasaUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-[9px] tracking-wider text-cyan-100/80 hover:text-cyan-50">OPEN NASA SOURCE <ExternalLink size={11}/></a>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
            <span className="text-[10px] text-slate-500">{selected.length} RECORDS SELECTED</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void search(Math.max(1, page - 1))} disabled={loading || page <= 1} className="inline-flex items-center gap-1 border border-white/10 px-3 py-2 text-[9px] text-slate-300 disabled:opacity-30"><ChevronLeft size={13}/> PREVIOUS</button>
              <button type="button" onClick={() => void search(Math.min(totalPages, page + 1), true)} disabled={loading || page >= totalPages} className="inline-flex items-center gap-1 border border-white/10 px-3 py-2 text-[9px] text-slate-300 disabled:opacity-30">LOAD NEXT PAGE <ChevronRight size={13}/></button>
            </div>
          </div>
        </>
      )}

      <div className="border-t border-white/10 bg-black/15 px-5 py-5 sm:px-7">
        <div className="flex items-center gap-2"><ArrowDownToLine size={14} className="text-cyan-100"/><h3 className="text-xs tracking-wider text-white">CURATE SELECTED SOURCE RECORDS</h3></div>
        <p className="mt-1 text-[10px] leading-5 text-slate-500">Save record identifiers, descriptions, keywords, preview links and original NASA URLs into a SKYTRACE collection. This stores provenance metadata, not a copy of the full-resolution NASA files.</p>
        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
          <label className="text-[9px] tracking-wider text-slate-500">DESTINATION DATASET
            <select value={targetDataset} onChange={(event) => setTargetDataset(event.target.value)} className="mt-2 block w-full border border-white/10 bg-[#07101d] px-3 py-3 text-xs text-slate-200 outline-none">
              <option value="new">Create a new private dataset…</option>
              {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
            </select>
          </label>
          {targetDataset === "new" ? (
            <label className="text-[9px] tracking-wider text-slate-500">NEW DATASET NAME
              <input value={collectionName} onChange={(event) => setCollectionName(event.target.value)} maxLength={120} placeholder="e.g. Orion Nebula image references" className="mt-2 block w-full border border-white/10 bg-[#07101d] px-3 py-3 text-xs text-white outline-none placeholder:text-slate-600"/>
            </label>
          ) : (
            <label className="text-[9px] tracking-wider text-slate-500">SELECTION
              <span className="mt-2 flex min-h-[42px] items-center border border-white/10 bg-[#07101d] px-3 text-xs text-slate-300">{selected.length} NASA records ready to add</span>
            </label>
          )}
          <button type="button" onClick={() => void saveSelection()} disabled={saving || !selected.length} className="mt-auto inline-flex min-h-[42px] items-center justify-center gap-2 border border-cyan-100/25 bg-cyan-100/10 px-4 py-3 text-[9px] tracking-wider text-cyan-50 disabled:opacity-40">
            {saving ? <LoaderCircle size={13} className="animate-spin"/> : <ArrowUpRight size={13}/>} {saving ? "SAVING…" : "SAVE TO DATASET"}
          </button>
        </div>
        {targetDataset === "new" && <label className="mt-3 block text-[9px] tracking-wider text-slate-500">COLLECTION PURPOSE (OPTIONAL)
          <textarea value={collectionDescription} onChange={(event) => setCollectionDescription(event.target.value)} maxLength={2000} rows={2} placeholder="Describe why these records belong together and how you intend to analyse them." className="mt-2 block w-full resize-y border border-white/10 bg-[#07101d] px-3 py-3 text-xs text-white outline-none placeholder:text-slate-600"/>
        </label>}
        <div className="mt-3 flex items-start gap-2 text-[9px] leading-5 text-slate-600"><X size={12} className="mt-0.5 shrink-0"/> NASA records retain their original source links and attribution metadata. Check the provider&apos;s terms before redistributing media or building a public training dataset.</div>
      </div>
    </section>
  );
}
