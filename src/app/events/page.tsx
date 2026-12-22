import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, CalendarDays, Orbit } from "lucide-react";

type EventRecord = {
  id: string;
  event_name: string;
  event_type: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  visibility_scope: string;
  source_url: string | null;
  attribution_text: string | null;
  last_synced_at: string | null;
};
type MoonPhaseEvent = {
  phase: string;
  year: number;
  month: number;
  day: number;
  time: string;
  sortAt: number;
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  });
}

function trustedUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default async function EventsPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/auth?next=%2Fevents");
  }

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const phaseUrl = new URL("https://aa.usno.navy.mil/api/moon/phases/date");
  phaseUrl.searchParams.set("date", nowDate.getUTCFullYear() + "-" + (nowDate.getUTCMonth() + 1) + "-" + nowDate.getUTCDate());
  phaseUrl.searchParams.set("nump", "12");

  const [upcomingResult, recentResult, phasesResponse] = await Promise.all([
    supabase
      .from("astronomical_events")
      .select("id,event_name,event_type,description,starts_at,ends_at,visibility_scope,source_url,attribution_text,last_synced_at")
      .gte("starts_at", now)
      .order("starts_at", { ascending: true })
      .limit(100),
    supabase
      .from("astronomical_events")
      .select("id,event_name,event_type,description,starts_at,ends_at,visibility_scope,source_url,attribution_text,last_synced_at")
      .lt("starts_at", now)
      .order("starts_at", { ascending: false })
      .limit(8),
    fetch(phaseUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    }).catch(() => null),
  ]);

  let moonPhases: MoonPhaseEvent[] = [];
  let moonPhaseError = "";

  if (!phasesResponse || !phasesResponse.ok) {
    moonPhaseError = "The U.S. Naval Observatory Moon phase service is temporarily unavailable.";
  } else {
    try {
      const payload: unknown = await phasesResponse.json();
      const phaseRows = isRecord(payload) && Array.isArray(payload.phasedata)
        ? payload.phasedata.filter(isRecord)
        : [];

      moonPhases = phaseRows.flatMap((row) => {
        const year = Number(row.year);
        const month = Number(row.month);
        const day = Number(row.day);
        const time = typeof row.time === "string" ? row.time : "00:00";
        const phase = typeof row.phase === "string" ? row.phase : "";

        if (!phase || !Number.isInteger(year) || !Number.isInteger(month) ||
            !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31) {
          return [];
        }

        const timeMatch = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
        if (!timeMatch) return [];

        const hour = Number(timeMatch[1]);
        const minute = Number(timeMatch[2]);
        const second = Number(timeMatch[3] ?? "0");
        if (hour > 23 || minute > 59 || second > 59) return [];

        return [{
          phase,
          year,
          month,
          day,
          time,
          sortAt: Date.UTC(year, month - 1, day, hour, minute, second),
        }];
      });
    } catch {
      moonPhaseError = "The Moon phase response could not be interpreted.";
    }
  }

  const upcoming = (upcomingResult.data ?? []) as EventRecord[];
  const recent = (recentResult.data ?? []) as EventRecord[];
  const queryError = upcomingResult.error || recentResult.error;

  return (
    <main className="st-events-page">
      <header className="st-events-hero">
        <span>SKYTRACE / THE SKY / EVENT REGISTER</span>
        <p>CELESTIAL TIMING · SOURCE-ATTRIBUTED EVENTS</p>
        <h1>Know when<br /><em>to look up.</em></h1>
        <p className="st-events-intro">
          Browse astronomical events synchronized into your SKYTRACE event registry. Each event retains its source attribution and recorded time.
        </p>
        <div><span>MOON PHASES {moonPhases.length} FOUND</span><span>DATABASE EVENTS {upcoming.length} UPCOMING</span><span>U.S. NAVAL OBSERVATORY / UT1</span></div>
      </header>

      <section className="st-events-phases">
        <div className="st-events-section-head">
          <div><span>01 / LIVE ASTRONOMICAL DATA</span><h2>The Moon through <em>its phases.</em></h2></div>
          <Orbit size={24} />
        </div>
        {moonPhaseError ? (
          <p className="st-events-warning">{moonPhaseError}</p>
        ) : moonPhases.length === 0 ? (
          <p className="st-events-empty-note">No Moon phase records were returned by the source for this query.</p>
        ) : (
          <div className="st-events-phase-list">
            {moonPhases.map((phase,index) => (
              <article key={phase.sortAt + "-" + phase.phase}>
                <span>{String(index + 1).padStart(2,"0")}</span>
                <div><strong>{phase.phase}</strong><small>{phase.year}-{String(phase.month).padStart(2,"0")}-{String(phase.day).padStart(2,"0")}</small></div>
                <time>{phase.time} UT1</time>
              </article>
            ))}
          </div>
        )}
        <p className="st-events-source">Source: U.S. Naval Observatory Astronomical Applications API. Phase times are returned in Universal Time (UT1). <a href="https://aa.usno.navy.mil/data/api" target="_blank" rel="noreferrer">API documentation <ArrowUpRight size={12} /></a></p>
      </section>

      {queryError && <p className="st-events-warning" role="status">The astronomical event register could not be fully loaded. Check the connected database and event-source synchronization.</p>}

      <section className="st-events-upcoming">
        <div className="st-events-section-head">
          <div><span>02 / SYNCHRONIZED EVENT RECORDS</span><h2>On the <em>calendar.</em></h2></div>
          <CalendarDays size={24} />
        </div>

        {upcoming.length === 0 ? (
          <div className="st-events-empty">
            <Orbit size={24} />
            <h3>No upcoming events are synchronized yet.</h3>
            <p>The event registry is ready, but it contains no future source records at the moment. SKYTRACE will not invent eclipse, transit or meteor-shower dates. Once a trusted event feed is connected, its attributed records will appear here.</p>
          </div>
        ) : (
          <div className="st-events-list">
            {upcoming.map((event,index) => {
              const source = trustedUrl(event.source_url);
              return (
                <article key={event.id} className="st-events-row">
                  <span className="st-events-row__index">{String(index + 1).padStart(2,"0")}</span>
                  <div className="st-events-row__main">
                    <div><span>{event.event_type.replaceAll("_"," ").toUpperCase()}</span><span>{event.visibility_scope.toUpperCase()}</span></div>
                    <h3>{event.event_name}</h3>
                    <p>{event.description || "No event description supplied by the source."}</p>
                    <small>STARTS {dateLabel(event.starts_at)}{event.ends_at ? " · ENDS " + dateLabel(event.ends_at) : ""}</small>
                    {event.attribution_text && <small>{event.attribution_text}</small>}
                    {source && <a href={source} target="_blank" rel="noreferrer">OPEN EVENT SOURCE <ArrowUpRight size={12} /></a>}
                  </div>
                  <CalendarDays size={20} className="st-events-row__icon" />
                </article>
              );
            })}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section className="st-events-recent">
          <div className="st-events-section-head"><div><span>03 / RECENT</span><h2>Recently <em>started.</em></h2></div></div>
          <div className="st-events-recent__list">
            {recent.map((event) => (
              <article key={event.id}><span>{dateLabel(event.starts_at)}</span><strong>{event.event_name}</strong><small>{event.event_type.replaceAll("_"," ")}</small></article>
            ))}
          </div>
        </section>
      )}

      <p className="st-events-method">Source note: upcoming Moon phases are retrieved live from the U.S. Naval Observatory API and displayed in UT1. Additional event records are read from the SKYTRACE astronomical_events table. The database event list requires its own source synchronization; an empty list means no future event records are currently available, not that the sky has no upcoming events.</p>
    </main>
  );
}
