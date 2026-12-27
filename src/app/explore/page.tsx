"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight, ExternalLink, LoaderCircle, Orbit, Search, Telescope,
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

type SearchResponse = {
  success: boolean;
  query: string;
  page: number;
  totalHits: number;
  totalPages: number;
  hasMore: boolean;
  results: NasaRecord[];
  error?: string;
};

const suggestedSearches = [
  "galaxy",
  "nebula",
  "star cluster",
  "exoplanet",
  "supernova",
  "black hole",
  "Jupiter",
  "solar eclipse",
];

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
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/nasa/explore?q=" + encodeURIComponent(term) + "&page=" + nextPage,
        { cache: "no-store" }
      );
      const payload = await response.json() as SearchResponse;
      if (!response.ok) throw new Error(payload.error || "NASA archive search failed.");

      setRecords((current) => append
        ? [...current, ...payload.results.filter((record) => !current.some((item) => item.nasaId === record.nasaId))]
        : payload.results
      );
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

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void load("galaxy", 1, false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setActiveQuery(term);
    void load(term, 1, false);
  }

  function searchSuggested(term: string) {
    setQuery(term);
    setActiveQuery(term);
    void load(term, 1, false);
  }

  return (
    <main className="st-explorer">
      <header className="st-explorer-hero">
        <div className="st-explorer-hero__image" />
        <div className="st-explorer-hero__veil" />
        <div className="st-explorer-hero__content">
          <span className="st-explorer-eyebrow"><i /> NASA IMAGE & VIDEO LIBRARY / SEARCH</span>
          <p className="st-explorer-hero__overline">THE ARCHIVE IS AN OPEN DOOR</p>
          <h1>Follow your<br /><em>curiosity outward.</em></h1>
          <p className="st-explorer-hero__description">
            Search NASA&apos;s public image and video collection. Discover missions,
            inspect image records and follow the source back to the original archive.
          </p>

          <form onSubmit={search} className="st-explorer-search">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search galaxies, nebulae, planets, missions…"
              aria-label="Search NASA image and video library"
            />
            <button type="submit" disabled={!query.trim() || loading}>
              {loading ? <LoaderCircle size={15} /> : <ArrowUpRight size={16} />}
              Search archive
            </button>
          </form>

          <div className="st-explorer-suggestions">
            <span>START WITH</span>
            {suggestedSearches.map((term) => (
              <button type="button" key={term} onClick={() => searchSuggested(term)}>
                {term}
              </button>
            ))}
          </div>
        </div>
        <div className="st-explorer-hero__caption">
          <span>NASA PUBLIC ARCHIVE</span>
          <span>PROVIDER QUERY · NOT A LIVE SKY FEED</span>
        </div>
      </header>

      <section className="st-explorer-results">
        <div className="st-explorer-results__heading">
          <div>
            <span className="st-explorer-eyebrow">01 / DISCOVERY RESULTS</span>
            <h2>Records for <em>“{activeQuery}”.</em></h2>
            <p>{totalHits.toLocaleString()} matching records reported by NASA · Page {page}</p>
          </div>
          <a href="https://images.nasa.gov/" target="_blank" rel="noreferrer">
            NASA archive <ExternalLink size={13} />
          </a>
        </div>

        {error && <div className="st-explorer-error" role="alert">{error}</div>}

        {loading ? (
          <div className="st-explorer-loading">
            <LoaderCircle size={19} />
            <span>Retrieving records from the NASA archive…</span>
          </div>
        ) : records.length === 0 ? (
          <div className="st-explorer-empty">
            <Telescope size={25} />
            <strong>No matching archive records</strong>
            <span>Try a different scientific term or mission name.</span>
          </div>
        ) : (
          <div className="st-explorer-grid">
            {records.map((record, index) => (
              <article className={"st-explorer-record" + (index === 0 ? " is-featured" : "")} key={record.nasaId}>
                <Link href={"/explore/" + encodeURIComponent(record.nasaId)} className="st-explorer-record__link">
                  <span className="st-explorer-record__visual">
                    {record.previewUrl ? (
                      <img src={record.previewUrl} alt={record.title} loading={index < 2 ? "eager" : "lazy"} />
                    ) : (
                      <span className="st-explorer-record__placeholder"><Orbit size={30} /></span>
                    )}
                    <span className="st-explorer-record__number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="st-explorer-record__open"><ArrowUpRight size={17} /></span>
                  </span>
                  <span className="st-explorer-record__body">
                    <span className="st-explorer-record__meta">
                      <span>{record.center || "NASA ARCHIVE"}</span>
                      <span>{record.dateCreated ? new Date(record.dateCreated).getFullYear() : "DATE NOT LISTED"}</span>
                    </span>
                    <strong>{record.title}</strong>
                    <span className="st-explorer-record__description">
                      {record.description || "NASA archive record. Open to review available metadata and original source information."}
                    </span>
                    <span className="st-explorer-record__footer">
                      <span>{record.photographer ? "IMAGE CREDIT: " + record.photographer : "NASA PROVIDER RECORD"}</span>
                      <span>OPEN RECORD <ArrowUpRight size={12} /></span>
                    </span>
                  </span>
                </Link>
              </article>
            ))}
          </div>
        )}

        {!loading && hasMore && (
          <div className="st-explorer-more">
            <button type="button" disabled={loadingMore} onClick={() => void load(activeQuery, page + 1, true)}>
              {loadingMore ? <LoaderCircle size={15} /> : <ArrowUpRight size={15} />}
              {loadingMore ? "Loading archive records…" : "Load more from NASA"}
            </button>
          </div>
        )}
      </section>

      <footer className="st-explorer-footer">
        <span>NASA IMAGE & VIDEO LIBRARY · SOURCE RECORDS RETAIN THEIR ORIGINAL IDENTIFIERS</span>
        <a href="https://images.nasa.gov/" target="_blank" rel="noreferrer">OPEN NASA ARCHIVE <ExternalLink size={11} /></a>
      </footer>
    </main>
  );
}
