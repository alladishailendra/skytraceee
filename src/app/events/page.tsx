import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, CalendarDays, MapPin, Moon, Orbit, Sun } from "lucide-react";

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

type SkyPhenomenon = {
  phenomenon: string;
  time: string | null;
};

type LocalSkyData = {
  siteName: string;
  date: string;
  timezone: string;
  moonPhase: string | null;
  illuminationPercent: number | null;
  sun: SkyPhenomenon[];
  moon: SkyPhenomenon[];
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

function localDateAndOffset(now: Date, timeZone: string) {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const dateValues = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));
  const date = dateValues.year + "-" + dateValues.month + "-" + dateValues.day;

  const zonePart = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(now).find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const offsetMatch = zonePart.match(/^GMT(?:(\+|-)(\d{1,2})(?::(\d{2}))?)?$/i);
  if (!offsetMatch) throw new Error("Could not determine the observatory timezone offset.");

  const sign = offsetMatch[1] === "-" ? -1 : 1;
  const hours = Number(offsetMatch[2] ?? "0");
  const minutes = Number(offsetMatch[3] ?? "0");
  const offsetHours = sign * (hours + minutes / 60);
  return { date, offsetHours };
}

function parsePhenomena(value: unknown): SkyPhenomenon[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).flatMap((item) => {
    const phenomenon = typeof item.phen === "string" ? item.phen : "";
    const time = typeof item.time === "string" && item.time.toLowerCase() !== "null"
      ? item.time
      : null;
    return phenomenon ? [{ phenomenon, time }] : [];
  });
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

  const [upcomingResult, recentResult, phasesResponse, sitesResult] = await Promise.all([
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
    supabase
      .from("observatories")
      .select("name,latitude,longitude,timezone,updated_at")
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1),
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

  let localSky: LocalSkyData | null = null;
  let localSkyError = "";
  const observingSite = sitesResult.data?.[0] ?? null;

  if (observingSite && observingSite.latitude !== null && observingSite.longitude !== null) {
    const timezone = observingSite.timezone || "UTC";

    try {
      const local = localDateAndOffset(nowDate, timezone);
      const skyUrl = new URL("https://aa.usno.navy.mil/api/rstt/oneday");
      skyUrl.searchParams.set("date", local.date);
      skyUrl.searchParams.set("coords", observingSite.latitude + ", " + observingSite.longitude);
      skyUrl.searchParams.set("tz", String(local.offsetHours));

      const skyResponse = await fetch(skyUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });

      if (!skyResponse.ok) {
        localSkyError = "The U.S. Naval Observatory daily sky calculation is temporarily unavailable.";
      } else {
        const skyPayload: unknown = await skyResponse.json();
        const feature = isRecord(skyPayload) && isRecord(skyPayload.properties)
          ? skyPayload.properties
          : null;
        const rawData = feature && isRecord(feature.data)
          ? feature.data
          : feature && Array.isArray(feature.data) && isRecord(feature.data[0])
            ? feature.data[0]
            : null;

        if (!rawData || (typeof rawData.error === "string" && rawData.error)) {
          localSkyError = rawData && typeof rawData.error === "string"
            ? rawData.error
            : "The U.S. Naval Observatory did not return a daily sky record.";
        } else {
          const illumination = Number(rawData.fracillum);
          localSky = {
            siteName: observingSite.name,
            date: local.date,
            timezone,
            moonPhase: typeof rawData.curphase === "string" ? rawData.curphase : null,
            illuminationPercent: Number.isFinite(illumination) ? Math.max(0, Math.min(1, illumination)) * 100 : null,
            sun: parsePhenomena(rawData.sundata),
            moon: parsePhenomena(rawData.moondata),
          };
        }
      }
    } catch (cause) {
      localSkyError = cause instanceof Error
        ? cause.message
        : "The local Sun and Moon data could not be loaded.";
    }
  }

  const upcoming = (upcomingResult.data ?? []) as EventRecord[];
  const recent = (recentResult.data ?? []) as EventRecord[];
  const queryError = upcomingResult.error || recentResult.error || sitesResult.error;

  return (
    <main className="st-events-page">
      <header className="st-events-hero">
        <span>SKYTRACE / THE SKY / EVENT REGISTER</span>
        <p>CELESTIAL TIMING · SOURCE-ATTRIBUTED EVENTS</p>
        <h1>Know when<br /><em>to look up.</em></h1>
        <p className="st-events-intro">
          Browse astronomical timings for your observing site and source-attributed events synchronized into the SKYTRACE registry.
        </p>
        <div><span>MOON PHASES {moonPhases.length} FOUND</span><span>DATABASE EVENTS {upcoming.length} UPCOMING</span><span>US NAVAL OBSERVATORY / SOURCE DATA</span></div>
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
                <time>{phase.time} UT</time>
              </article>
            ))}
          </div>
        )}
        <p className="st-events-source">Source: U.S. Naval Observatory Astronomical Applications API. Phase times are returned in Universal Time (UT). <a href="https://aa.usno.navy.mil/data/api" target="_blank" rel="noreferrer">API documentation <ArrowUpRight size={12} /></a></p>
      </section>

      <section className="st-events-local-sky">
        <div className="st-events-section-head">
          <div><span>02 / YOUR OBSERVING SITE</span><h2>Tonight above <em>the horizon.</em></h2></div>
          <MapPin size={24} />
        </div>

        {!observingSite ? (
          <div className="st-events-empty">
            <MapPin size={24} />
            <h3>Add a site to calculate local sky times.</h3>
            <p>Register an observatory with latitude, longitude and an IANA timezone. SKYTRACE will then calculate the Sun and Moon rise, set and twilight times for that location.</p>
            <Link href="/research/observatory">Open Observatory Network <ArrowUpRight size={14} /></Link>
          </div>
        ) : localSkyError ? (
          <p className="st-events-warning">{localSkyError}</p>
        ) : localSky ? (
          <>
            <div className="st-events-local-meta">
              <span><MapPin size={13} /> {localSky.siteName}</span>
              <span>{localSky.date}</span>
              <span>{localSky.timezone}</span>
            </div>
            <div className="st-events-local-grid">
              <article>
                <span><Sun size={15} /> SUN PHENOMENA</span>
                {localSky.sun.length ? localSky.sun.map((item) => (
                  <div key={item.phenomenon}><small>{item.phenomenon}</small><strong>{item.time ?? "No event today"}</strong></div>
                )) : <p>No solar phenomena were returned for this date.</p>}
              </article>
              <article>
                <span><Moon size={15} /> MOON PHENOMENA</span>
                {localSky.moonPhase && <div><small>Current phase at local noon</small><strong>{localSky.moonPhase}</strong></div>}
                {localSky.illuminationPercent !== null && <div><small>Illuminated fraction</small><strong>{localSky.illuminationPercent.toFixed(1)}%</strong></div>}
                {localSky.moon.length ? localSky.moon.map((item) => (
                  <div key={item.phenomenon}><small>{item.phenomenon}</small><strong>{item.time ?? "No event today"}</strong></div>
                )) : <p>No lunar phenomena were returned for this date.</p>}
              </article>
            </div>
          </>
        ) : null}
        <p className="st-events-source">Local rise, set, transit and civil-twilight times are calculated by the U.S. Naval Observatory for the saved site coordinates and timezone. <a href="https://aa.usno.navy.mil/data/api" target="_blank" rel="noreferrer">Calculation details <ArrowUpRight size={12} /></a></p>
      </section>

      {queryError && <p className="st-events-warning" role="status">The astronomical event registry could not be fully loaded. Check the connected database and observatory records.</p>}

      <section className="st-events-upcoming">
        <div className="st-events-section-head">
          <div><span>03 / SYNCHRONIZED EVENT RECORDS</span><h2>On the <em>calendar.</em></h2></div>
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
          <div className="st-events-section-head"><div><span>04 / RECENT</span><h2>Recently <em>started.</em></h2></div></div>
          <div className="st-events-recent__list">
            {recent.map((event) => (
              <article key={event.id}><span>{dateLabel(event.starts_at)}</span><strong>{event.event_name}</strong><small>{event.event_type.replaceAll("_"," ")}</small></article>
            ))}
          </div>
        </section>
      )}

      <p className="st-events-method">Source note: Moon phases and local Sun/Moon phenomena are retrieved or calculated by the U.S. Naval Observatory. Times are shown in the saved observatory timezone when coordinates are available. Additional events are read from the SKYTRACE astronomical_events table; that event registry still needs separate source synchronization for eclipse and meteor-shower records.</p>
    </main>
  );
}
