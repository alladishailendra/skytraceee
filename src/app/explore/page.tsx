"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ExternalLink, LoaderCircle, Orbit, Search, Telescope } from "lucide-react";

type NasaRecord = {
  nasaId: string; title: string; description: string; dateCreated: string;
  center: string; photographer: string; keywords: string[]; previewUrl: string | null; nasaUrl: string;
};
type SearchResponse = {
  success: boolean; query: string; page: number; totalHits: number; totalPages: number;
  hasMore: boolean; results: NasaRecord[]; error?: string;
};

export default function ExplorePage() {
  const [query, setQuery] = useState("galaxy");
  const [activeQuery, setActiveQuery] = useState("galaxy");
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState<NasaRecord[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (term: string, nextPage: number, append: boolean) => {
    append ? setLoadingMore(true) : setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/nasa/explore?q=${encodeURIComponent(term)}&page=${nextPage}`);
      const payload = await response.json() as SearchResponse;
      if (!response.ok) throw new Error(payload.error || "NASA archive search failed.");
      setRecords((current) => append ? [...current, ...payload.results.filter((r) => !current.some((c) => c.nasaId === r.nasaId))] : payload.results);
      setTotalHits(payload.totalHits);
      setHasMore(payload.hasMore);
      setPage(nextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load NASA records.");
      if (!append) setRecords([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { void load("galaxy", 1, false); }, [load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setActiveQuery(term);
    void load(term, 1, false);
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-9">
      <section className="relative overflow-hidden border border-[var(--border)] bg-[linear-gradient(120deg,#101923_0%,#0a1018_54%,#10151d_100%)] p-7 sm:p-12">
        <div className="pointer-events-none absolute -right-10 -top-20 h-80 w-80 rounded-full border border-[rgba(142,184,200,.12)]" /><div className="pointer-events-none absolute right-10 top-10 h-56 w-56 rounded-full border border-[rgba(201,164,119,.08)]" />
        <div className="relative max-w-4xl">
          <div className="flex items-center gap-2 text-[10px] tracking-[0.22em] text-[var(--amber)]"><Orbit size={15}/> NASA ARCHIVE / CELESTIAL DISCOVERY</div>
          <h1 className="mt-5 editorial-heading font-medium text-white">Explore the sky</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">Discover real astronomical imagery and mission records from NASA. Search the archive, open an individual record, and explore its original description and source information.</p>
          <form onSubmit={search} className="mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row">
            <div className="flex flex-1 items-center gap-3 border border-[var(--border-strong)] bg-black/30 px-4">
              <Search size={17} className="text-[var(--amber)]"/>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search galaxies, nebulae, stars, missions..." className="h-12 w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-600"/>
            </div>
            <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-cyan-200 px-6 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100"><Search size={15}/> Search NASA</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {["galaxy","nebula","star cluster","exoplanet","supernova","black hole"].map((term) => <button key={term} onClick={() => {setQuery(term);setActiveQuery(term);void load(term,1,false);}} className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-slate-400 hover:border-cyan-200/40 hover:text-cyan-100">{term}</button>)}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] tracking-[0.2em] text-slate-500">LIVE ARCHIVE RESULTS</p><h2 className="mt-2 text-xl text-white">NASA records for “{activeQuery}”</h2><p className="mt-1 text-xs text-slate-500">{totalHits.toLocaleString()} matching records reported by NASA · Page {page}</p></div>
        <div className="flex items-center gap-2 text-[10px] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/> Live provider query</div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/5 p-4 text-sm text-rose-200">{error}</div>}
      {loading ? <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400"><LoaderCircle className="animate-spin"/> Loading NASA archive records…</div> :
        records.length === 0 ? <div className="rounded-2xl border border-white/10 p-10 text-center"><Telescope className="mx-auto text-slate-500" size={28}/><h3 className="mt-4 text-white">No matching records</h3><p className="mt-2 text-sm text-slate-500">Try a different astronomy term.</p></div> :
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {records.map((record) => <article key={record.nasaId} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0a1221] transition hover:border-cyan-200/30">
            <Link href={`/explore/${encodeURIComponent(record.nasaId)}`} className="block">
              <div className="aspect-[16/10] overflow-hidden bg-[#050a12]">
                {record.previewUrl ? <img src={record.previewUrl} alt={record.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"/> : <div className="flex h-full items-center justify-center text-slate-600"><Orbit size={36}/></div>}
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3 text-[9px] tracking-wider text-cyan-200/80"><span>{record.center || "NASA ARCHIVE"}</span><span>{record.dateCreated ? new Date(record.dateCreated).getFullYear() : "DATE NOT LISTED"}</span></div>
                <h3 className="mt-3 line-clamp-2 text-base font-medium text-white">{record.title}</h3>
                <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-500">{record.description || "NASA archive record. Open for available metadata and source information."}</p>
                <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-3 text-[10px] text-slate-500"><span>ID {record.nasaId}</span><span className="inline-flex items-center gap-1 text-cyan-200">Open record <ArrowRight size={12}/></span></div>
              </div>
            </Link>
          </article>)}
        </div>
      }
      {!loading && hasMore && <div className="flex justify-center"><button disabled={loadingMore} onClick={() => void load(activeQuery,page+1,true)} className="inline-flex h-12 items-center gap-2 rounded-xl border border-cyan-200/20 bg-cyan-200/10 px-6 text-sm text-cyan-100 disabled:opacity-50">{loadingMore && <LoaderCircle size={15} className="animate-spin"/>}Load more NASA records</button></div>}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4 text-[10px] text-slate-600"><span>Source: NASA Image and Video Library</span><a href="https://images.nasa.gov/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-300">NASA archive <ExternalLink size={11}/></a></footer>
    </div>
  );
}
