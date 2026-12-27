"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Image as ImageIcon,
  RadioTower,
  RefreshCw,
  Satellite,
  Telescope,
} from "lucide-react";

type Mission = "webb" | "hubble";
type Variant = "observatory" | "mission-control";

type TargetRecord = {
  name: string;
  instrument: string;
  status: string;
  begin: string;
  end: string;
};

type ScheduleRecord = {
  id: string;
  name: string;
  mission: Mission;
  telescope: string;
  observatory: string;
  begin: string;
  end: string;
  status: string;
  fidelity: string;
  observationCount: number;
  targets: TargetRecord[];
};

type SchedulePayload = {
  success?: boolean;
  schedules?: Record<Mission, ScheduleRecord[]>;
  fetchedAt?: string;
  source?: { name?: string; url?: string; note?: string };
  error?: string;
};

type NasaImage = {
  nasaId: string;
  title: string;
  description: string;
  dateCreated: string;
  center: string;
  photographer: string;
  previewUrl: string | null;
  nasaUrl: string;
};

type NasaImagePayload = { results?: NasaImage[]; error?: string };

const MISSION_META: Record<Mission, {
  label: string;
  short: string;
  liveUrl: string;
  imageQuery: string;
  imageGalleryUrl: string;
  description: string;
}> = {
  webb: {
    label: "James Webb Space Telescope",
    short: "JWST",
    liveUrl: "https://spacetelescopelive.org/webb",
    imageQuery: "James Webb Space Telescope",
    imageGalleryUrl: "https://science.nasa.gov/mission/webb/multimedia/images/",
    description: "Infrared observations of the early universe, galaxies, stars, exoplanets and planetary systems.",
  },
  hubble: {
    label: "Hubble Space Telescope",
    short: "HST",
    liveUrl: "https://spacetelescopelive.org/hubble",
    imageQuery: "Hubble Space Telescope",
    imageGalleryUrl: "https://science.nasa.gov/mission/hubble/multimedia/hubble-images/",
    description: "Ultraviolet, visible and near-infrared observations of galaxies, stars, nebulae and the solar system.",
  },
};

function formatDate(value: string, includeDate = true) {
  if (!value) return "Time not supplied";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Time not supplied";
  return date.toLocaleString(undefined, includeDate
    ? { dateStyle: "medium", timeStyle: "short" }
    : { timeStyle: "short" });
}

function scheduleState(record: ScheduleRecord, now: number) {
  const start = Date.parse(record.begin);
  const end = Date.parse(record.end);
  if (record.status === "performed") return "PERFORMED";
  if (record.status === "scheduled" && Number.isFinite(start) && Number.isFinite(end) && start <= now && end >= now) {
    return "SCHEDULE WINDOW";
  }
  if (record.status === "planned") return "PLANNED";
  if (record.status === "scheduled") return "SCHEDULED";
  if (record.status === "not_successful") return "NOT SUCCESSFUL";
  return record.status ? record.status.replaceAll("_", " ").toUpperCase() : "STATUS UNKNOWN";
}

function stateClass(state: string) {
  if (state === "PERFORMED") return "is-performed";
  if (state === "SCHEDULE WINDOW") return "is-window";
  if (state === "SCHEDULED") return "is-scheduled";
  if (state === "PLANNED") return "is-planned";
  if (state === "NOT SUCCESSFUL") return "is-error";
  return "is-unknown";
}

export function SpaceTelescopeOperations({ variant = "observatory" }: { variant?: Variant }) {
  const [mission, setMission] = useState<Mission>("webb");
  const [schedules, setSchedules] = useState<Record<Mission, ScheduleRecord[]>>({ webb: [], hubble: [] });
  const [scheduleFetchedAt, setScheduleFetchedAt] = useState("");
  const [scheduleSourceNote, setScheduleSourceNote] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [images, setImages] = useState<NasaImage[]>([]);
  const [imageError, setImageError] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [imageFetchedAt, setImageFetchedAt] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [clockNow, setClockNow] = useState(() => Date.now());

  const loadSchedules = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const response = await fetch("/api/mission-operations", { cache: "no-store" });
      const payload = await response.json() as SchedulePayload;
      if (!response.ok) throw new Error(payload.error || "NASA observation schedules are unavailable.");
      setSchedules({
        webb: Array.isArray(payload.schedules?.webb) ? payload.schedules.webb : [],
        hubble: Array.isArray(payload.schedules?.hubble) ? payload.schedules.hubble : [],
      });
      setScheduleFetchedAt(payload.fetchedAt || new Date().toISOString());
      setScheduleSourceNote(payload.source?.note || "");
      setScheduleError("");
    } catch (error) {
      setScheduleError(error instanceof Error ? error.message : "NASA observation schedules are unavailable.");
    } finally {
      setScheduleLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadImages = useCallback(async (selectedMission: Mission) => {
    setImageLoading(true);
    setImageError("");
    try {
      const response = await fetch(
        "/api/nasa/explore?q=" + encodeURIComponent(MISSION_META[selectedMission].imageQuery) + "&page=1",
        { cache: "no-store" }
      );
      const payload = await response.json() as NasaImagePayload;
      if (!response.ok) throw new Error(payload.error || "NASA image archive is unavailable.");
      const results = Array.isArray(payload.results) ? payload.results : [];
      const nonIllustrationImages = results.filter((item) => {
        const description = (item.title + " " + item.description).toLowerCase();
        const isConceptArt = /artist.?s concept|artist.?s impression|illustration|concept art|rendering|infographic|diagram|schematic/.test(description);
        return Boolean(item.previewUrl) && !isConceptArt;
      });
      setImages(nonIllustrationImages.slice(0, 6));
      setImageFetchedAt(new Date().toISOString());
    } catch (error) {
      setImages([]);
      setImageError(error instanceof Error ? error.message : "NASA image archive is unavailable.");
    } finally {
      setImageLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void loadSchedules(); }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadSchedules();
    }, 180000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [loadSchedules]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void loadImages(mission); }, 0);
    return () => window.clearTimeout(initialLoad);
  }, [mission, loadImages]);

  useEffect(() => {
    const interval = window.setInterval(() => setClockNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const selectedSchedules = useMemo(
    () => [...schedules[mission]].sort((a, b) => (Date.parse(b.begin) || 0) - (Date.parse(a.begin) || 0)),
    [mission, schedules]
  );
  const nearNow = useMemo(() => {
    const relevant = selectedSchedules.filter((item) => {
      const start = Date.parse(item.begin);
      const end = Date.parse(item.end);
      return Number.isFinite(start) && Number.isFinite(end) && end >= clockNow - 24 * 60 * 60 * 1000;
    });
    return relevant.slice(0, variant === "mission-control" ? 3 : 8);
  }, [clockNow, selectedSchedules, variant]);

  const counts = useMemo(() => ({
    performed: selectedSchedules.filter((item) => item.status === "performed").length,
    scheduled: selectedSchedules.filter((item) => item.status === "scheduled").length,
    planned: selectedSchedules.filter((item) => item.status === "planned").length,
  }), [selectedSchedules]);

  const meta = MISSION_META[mission];

  return (
    <section className={"st-space-ops " + (variant === "mission-control" ? "is-mission-control" : "is-observatory")} aria-labelledby={"st-space-ops-title-" + variant}>
      <div className="st-space-ops__heading">
        <div>
          <span className="st-space-ops__eyebrow">{variant === "mission-control" ? "LIVE MISSION DESK / NASA OPERATIONS DATA" : "SPACE TELESCOPE NETWORK / NASA & STSCI DATA"}</span>
          <h2 id={"st-space-ops-title-" + variant}>
            {variant === "mission-control" ? <>Mission activity, <em>from the source.</em></> : <>Hubble &amp; Webb, <em>on mission.</em></>}
          </h2>
          <p>
            {variant === "mission-control"
              ? "Use verified observatory schedules to see what is planned, what has been reported as performed, and what to investigate next."
              : "Explore official Hubble and James Webb observation schedules alongside real NASA image-archive releases. These are science operations and published data—not a simulated telescope stream."}
          </p>
        </div>
        <div className="st-space-ops__live-mark"><span /> NASA PUBLIC DATA</div>
      </div>

      <div className="st-space-ops__mission-tabs" role="tablist" aria-label="Select space telescope">
        {(["webb", "hubble"] as const).map((key) => (
          <button
            type="button"
            role="tab"
            aria-selected={mission === key}
            className={mission === key ? "is-active" : ""}
            onClick={() => setMission(key)}
            key={key}
          >
            <Satellite size={15} />
            <span>{MISSION_META[key].label}</span>
            <small>{MISSION_META[key].short}</small>
          </button>
        ))}
      </div>

      <div className="st-space-ops__mission-bar">
        <div className="st-space-ops__mission-title">
          <span className="st-space-ops__eyebrow">SELECTED MISSION</span>
          <h3>{meta.label}</h3>
          <p>{meta.description}</p>
        </div>
        <div className="st-space-ops__mission-links">
          <a href={meta.liveUrl} target="_blank" rel="noreferrer">SPACE TELESCOPE LIVE <ExternalLink size={12} /></a>
          <a href="https://science.data.nasa.gov/across/app/schedules" target="_blank" rel="noreferrer">NASA ACROSS SCHEDULES <ExternalLink size={12} /></a>
        </div>
      </div>

      <div className="st-space-ops__metrics">
        <div><strong>{scheduleLoading ? "—" : selectedSchedules.length}</strong><span>SCHEDULE RECORDS</span></div>
        <div><strong>{scheduleLoading ? "—" : counts.performed}</strong><span>PERFORMED RECORDS</span></div>
        <div><strong>{scheduleLoading ? "—" : counts.scheduled}</strong><span>SCHEDULED</span></div>
        <div><strong>{scheduleLoading ? "—" : counts.planned}</strong><span>PLANNED</span></div>
      </div>

      <div className="st-space-ops__section-head">
        <div>
          <span className="st-space-ops__eyebrow">OBSERVATION TIMELINE</span>
          <h4>Recent &amp; upcoming operations</h4>
        </div>
        <button type="button" onClick={() => void loadSchedules(true)} disabled={refreshing}>
          <RefreshCw size={13} className={refreshing ? "is-spinning" : ""} /> REFRESH
        </button>
      </div>

      {scheduleLoading ? (
        <div className="st-space-ops__empty"><RadioTower size={17} /> Reading NASA observation schedules…</div>
      ) : scheduleError ? (
        <div className="st-space-ops__empty is-error">
          <RadioTower size={17} />
          <span>{scheduleError} <a href="https://science.data.nasa.gov/across/app/schedules" target="_blank" rel="noreferrer">Open NASA ACROSS</a></span>
        </div>
      ) : nearNow.length ? (
        <div className="st-space-ops__timeline">
          {nearNow.map((record) => {
            const state = scheduleState(record, clockNow);
            const targetNames = record.targets.map((target) => target.name).filter(Boolean);
            return (
              <article className="st-space-ops__timeline-row" key={record.id || record.name}>
                <div className="st-space-ops__timeline-time">
                  <strong>{formatDate(record.begin)}</strong>
                  <small>UNTIL {formatDate(record.end, false)}</small>
                </div>
                <div className="st-space-ops__timeline-main">
                  <strong>{targetNames.length ? targetNames.slice(0, 2).join(" · ") : record.name}</strong>
                  <small>{record.telescope}{record.observatory ? " · " + record.observatory : ""}</small>
                  {record.targets.some((target) => target.instrument) && (
                    <small>INSTRUMENTS: {Array.from(new Set(record.targets.map((target) => target.instrument).filter(Boolean))).join(", ")}</small>
                  )}
                </div>
                <div className="st-space-ops__timeline-state">
                  <span className={stateClass(state)}>{state}</span>
                  <small>{record.fidelity ? record.fidelity.toUpperCase() + " FIDELITY" : "FIDELITY NOT SUPPLIED"}</small>
                  <small>{record.observationCount} OBS.</small>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="st-space-ops__empty">
          <CalendarClock size={17} />
          No Hubble or Webb schedules were returned for this window. Check the official schedule source for the latest records.
        </div>
      )}

      <div className="st-space-ops__source-foot">
        <span><Clock3 size={12} /> SCHEDULE DATA UPDATED {scheduleFetchedAt ? formatDate(scheduleFetchedAt) : "NOT YET RETRIEVED"}</span>
        <span>{scheduleSourceNote || "NASA ACROSS schedule metadata; this is not direct spacecraft telemetry."}</span>
      </div>

      {variant === "observatory" && (
        <div className="st-space-ops__image-section">
          <div className="st-space-ops__section-head">
            <div>
              <span className="st-space-ops__eyebrow">PUBLISHED SCIENCE DATA</span>
              <h4>Images from the {mission === "webb" ? "Webb" : "Hubble"} archive</h4>
            </div>
            <span className="st-space-ops__archive-credit"><ImageIcon size={13} /> NASA IMAGE &amp; VIDEO LIBRARY</span>
          </div>
          {imageLoading ? (
            <div className="st-space-ops__empty"><Camera size={16} /> Fetching original NASA archive records…</div>
          ) : imageError ? (
            <div className="st-space-ops__empty is-error"><Camera size={16} /> {imageError}</div>
          ) : images.length ? (
            <div className="st-space-ops__image-grid">
              {images.slice(0, 4).map((image) => (
                <a className="st-space-ops__image-card" href={image.nasaUrl} target="_blank" rel="noreferrer" key={image.nasaId}>
                  {image.previewUrl && (
                    <div className="st-space-ops__image-thumb">
                      <Image src={image.previewUrl} alt={image.title} width={480} height={300} unoptimized />
                    </div>
                  )}
                  <div className="st-space-ops__image-caption">
                    <strong>{image.title}</strong>
                    <small>{image.dateCreated ? formatDate(image.dateCreated) : "Date not supplied"}{image.center ? " · " + image.center : ""}</small>
                    <span>OPEN NASA RECORD <ArrowUpRight size={12} /></span>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <div className="st-space-ops__empty"><ImageIcon size={16} /> No image records were returned for this telescope query.</div>
          )}
          <div className="st-space-ops__source-foot">
            <span><CheckCircle2 size={12} /> ORIGINAL NASA ARCHIVE RECORDS · NOT AI-GENERATED</span>
            <span>{imageFetchedAt ? "Retrieved " + formatDate(imageFetchedAt) : "Awaiting archive response"}</span>
          </div>
        </div>
      )}

      {variant === "mission-control" && (
        <div className="st-space-ops__mission-actions">
          <Link href="/observation"><Camera size={15} /> START AN OBSERVATION <ArrowRight size={13} /></Link>
          <Link href="/research/observatory"><Telescope size={15} /> OPEN OBSERVATORY NETWORK <ArrowRight size={13} /></Link>
          <Link href="/image-analysis"><ImageIcon size={15} /> ANALYSE AN IMAGE <ArrowRight size={13} /></Link>
        </div>
      )}

      <p className="st-space-ops__truth">
        <strong>Data integrity:</strong> Hubble and Webb do not publish a public live eyepiece video. Space Telescope Live reports current and scheduled observations; ACROSS exposes public schedule and observation records; NASA archive thumbnails link to their original records. A “scheduled window” is schedule-based, not a live spacecraft status feed.
      </p>
    </section>
  );
}
