"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, FileImage, Search, SlidersHorizontal } from "lucide-react";

type RecordItem = {
  id: string;
  title: string;
  description: string | null;
  observation_type: string;
  uploaded_at: string;
  captured_at: string | null;
  visibility: string;
  image_path: string | null;
  imageUrl: string | null;
  camera_model: string | null;
  exposure_seconds: number | null;
  iso_value: number | null;
  latitude: number | null;
  longitude: number | null;
};

const filters = [
  { value: "all", label: "All records" },
  { value: "image", label: "Images / FITS" },
  { value: "manual", label: "Field notes" },
  { value: "sensor", label: "Sensor records" },
  { value: "video", label: "Video" },
];

function formatDate(value: string | null) {
  if (!value) return "Not supplied";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid date" : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function ArchiveBrowser({ records }: { records: RecordItem[] }) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return records.filter((record) => {
      const typeMatches = typeFilter === "all" || record.observation_type === typeFilter;
      const textMatches = !search || [
        record.title,
        record.description ?? "",
        record.observation_type,
        record.camera_model ?? "",
      ].join(" ").toLowerCase().includes(search);
      return typeMatches && textMatches;
    });
  }, [records, query, typeFilter]);

  const selected = filtered.find((record) => record.id === selectedRecord) ?? null;

  return (
    <section className="st-archive-browser">
      <div className="st-archive-browser__heading">
        <div>
          <span className="st-archive-eyebrow">ARCHIVE / ACCOUNT RECORDS</span>
          <h2>Observation <em>journal.</em></h2>
          <p>{filtered.length} of {records.length} records currently visible to this account.</p>
        </div>
        <div className="st-archive-search">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search titles, notes or instruments…" aria-label="Search observations" />
        </div>
      </div>

      <div className="st-archive-filters" role="group" aria-label="Filter observations by type">
        <span><SlidersHorizontal size={13} /> RECORD TYPE</span>
        {filters.map((filter) => (
          <button
            type="button"
            key={filter.value}
            onClick={() => setTypeFilter(filter.value)}
            className={typeFilter === filter.value ? "is-active" : ""}
            aria-pressed={typeFilter === filter.value}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="st-archive-empty">
          <FileImage size={23} />
          <span>{records.length ? "NO MATCHING OBSERVATIONS" : "YOUR OBSERVATION JOURNAL IS EMPTY"}</span>
          <p>{records.length ? "Try another search term or record type." : "Save an original astronomical image or a manual field note to create your first research record."}</p>
        </div>
      ) : (
        <div className="st-archive-list">
          {filtered.map((record, index) => {
            const expanded = selectedRecord === record.id;
            return (
              <article className={"st-archive-record" + (expanded ? " is-expanded" : "")} key={record.id}>
                <button
                  type="button"
                  className="st-archive-record__main"
                  onClick={() => setSelectedRecord(expanded ? null : record.id)}
                  aria-expanded={expanded}
                >
                  <span className="st-archive-record__index">{String(index + 1).padStart(3, "0")}</span>
                  <span className="st-archive-record__thumb">
                    {record.imageUrl ? <img src={record.imageUrl} alt="" loading="lazy" /> : record.observation_type === "image" ? <FileImage size={21} /> : <CalendarDays size={20} />}
                  </span>
                  <span className="st-archive-record__copy">
                    <strong>{record.title}</strong>
                    <small>{record.observation_type.toUpperCase()} · {record.visibility.toUpperCase()} · UPLOADED {formatDate(record.uploaded_at)}</small>
                    <span>{record.description || "No field notes supplied."}</span>
                  </span>
                  <span className="st-archive-record__open">{expanded ? "CLOSE" : "DETAILS"} <ArrowUpRight size={13} /></span>
                </button>
                {expanded && (
                  <div className="st-archive-record__details">
                    <div><span>CAPTURED</span><strong>{formatDate(record.captured_at)}</strong></div>
                    <div><span>INSTRUMENT</span><strong>{record.camera_model || "Not supplied"}</strong></div>
                    <div><span>EXPOSURE</span><strong>{record.exposure_seconds === null ? "Not supplied" : record.exposure_seconds + " s"}</strong></div>
                    <div><span>ISO</span><strong>{record.iso_value ?? "Not supplied"}</strong></div>
                    <div><span>LOCATION</span><strong>{record.latitude === null || record.longitude === null ? "Not supplied" : record.latitude.toFixed(5) + "°, " + record.longitude.toFixed(5) + "°"}</strong></div>
                    <div><span>ORIGINAL FILE</span><strong>{record.image_path ? "Private original stored" : "No file attached"}</strong></div>
                    {record.imageUrl && (
                      <a href={record.imageUrl} target="_blank" rel="noreferrer">Open signed original <ArrowUpRight size={13} /></a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {selected && <p className="st-archive-selection-note">Showing metadata for: {selected.title}. Original files remain private and are exposed only through short-lived signed links.</p>}
    </section>
  );
}
