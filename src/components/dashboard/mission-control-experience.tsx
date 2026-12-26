"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Aperture, Compass,
  Database, Image as ImageIcon,
} from "lucide-react";
import { GaiaFieldPlot } from "@/components/dashboard/gaia-field-plot";
import { LiveRouteRefresh } from "@/components/ui/live-route-refresh";
import { SpaceTelescopeOperations } from "@/components/space/space-telescope-operations";

type DeviceRecord = {
  id: string;
  name: string;
  device_type: string | null;
  hardware_id: string | null;
  firmware_version: string | null;
  status: string | null;
  last_seen_at: string | null;
  connection_type: string | null;
};

type SensorRecord = {
  recorded_at: string;
  temperature_c: number | null;
  humidity_percent: number | null;
  pressure_hpa: number | null;
};

type ObservationRecord = {
  id: string;
  title: string;
  uploaded_at: string | null;
  observation_type: string | null;
};

type DailyRecord = {
  day: string;
  observations: number;
  analyses: number;
};

type DashboardData = {
  observationsCount: number | null;
  datasetsCount: number | null;
  jobsCount: number;
  completedJobsCount: number;
  devices: DeviceRecord[];
  latestReading: SensorRecord | null;
  chartData: DailyRecord[];
  recentObservations: ObservationRecord[];
  queryErrors: string[];
};

function formatTime(value: string | null) {
  if (!value) return "No timestamp";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Timestamp unavailable";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: reduceMotion ? 0 : 0.62, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function DeviceStatus({ status }: { status: string | null }) {
  const value = status?.toLowerCase() ?? "unknown";
  return (
    <span className={"st-device-status st-device-status--" + value}>
      <i /> {status || "Unknown"}
    </span>
  );
}

export function MissionControlExperience(data: DashboardData) {
  const online = data.devices.filter((device) => device.status === "online").length;
  const offline = data.devices.filter((device) => device.status === "offline").length;
  const errors = data.devices.filter((device) => device.status === "error").length;
  const maintenance = data.devices.filter((device) => device.status === "maintenance").length;
  const totalActivity = data.chartData.reduce(
    (sum, day) => sum + day.observations + day.analyses,
    0
  );
  const maxActivity = Math.max(1, ...data.chartData.map((day) => day.observations + day.analyses));

  return (
    <div className="st-mission-control">
      <section className="st-mission-intro">
        <div className="st-mission-intro__copy">
          <span className="st-mission-eyebrow"><i /> SKYTRACE / MISSION CONTROL</span>
          <p className="st-mission-overline">YOUR WINDOW INTO THE UNIVERSE</p>
          <h1>Know what is happening.<br /><em>Choose what to do next.</em></h1>
          <p className="st-mission-intro__description">
            Mission Control brings your research activity, instrument health and
            real Hubble and Webb observation schedules into one working view.
            Use it to decide what to observe, review and analyse next.
          </p>
          <div className="st-mission-actions">
            <Link href="/research/observatory" className="st-mission-action-primary">
              Open observatory network <ArrowUpRight size={16} />
            </Link>
            <Link href="/observation" className="st-mission-action-secondary">
              Plan an observation <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
        <div className="st-mission-orbit" aria-hidden="true">
          <div className="st-mission-orbit__ring st-mission-orbit__ring--outer" />
          <div className="st-mission-orbit__ring st-mission-orbit__ring--middle" />
          <div className="st-mission-orbit__ring st-mission-orbit__ring--inner" />
          <div className="st-mission-orbit__axis st-mission-orbit__axis--horizontal" />
          <div className="st-mission-orbit__axis st-mission-orbit__axis--vertical" />
          <div className="st-mission-orbit__core"><Aperture size={35} strokeWidth={1} /></div>
          <span className="st-mission-orbit__satellite st-mission-orbit__satellite--one" />
          <span className="st-mission-orbit__satellite st-mission-orbit__satellite--two" />
          <span className="st-mission-orbit__caption">OBSERVE / INTERPRET / DISCOVER</span>
        </div>
        <div className="st-mission-intro__footer">
          <span>ASTRONOMICAL DISCOVERY · SCIENTIFIC ANALYSIS · OBSERVATORY OPERATIONS</span>
          <span>DATA STATUS: <strong>DATABASE-VERIFIED WHERE SHOWN</strong></span>
          <LiveRouteRefresh intervalMs={30000} />
        </div>
      </section>

      {data.queryErrors.length > 0 && (
        <div className="st-mission-warning" role="status">
          <strong>DATA CONNECTION NOTICE</strong>
          Some database queries could not be completed: {data.queryErrors.join(", ")}.
        </div>
      )}

      <SpaceTelescopeOperations variant="mission-control" />

      <section className="st-mission-summary" aria-label="Workspace summary">
        <div className="st-mission-summary__heading">
          <span className="st-mission-eyebrow">01 / YOUR RESEARCH FOOTPRINT</span>
          <span>COUNTS FROM THE SIGNED-IN WORKSPACE</span>
        </div>
        <div className="st-mission-metrics">
          <div className="st-mission-metric">
            <strong>{data.observationsCount ?? "—"}</strong>
            <span>OBSERVATION RECORDS</span>
            <small>Saved observations</small>
          </div>
          <div className="st-mission-metric">
            <strong>{data.datasetsCount ?? "—"}</strong>
            <span>RESEARCH DATASETS</span>
            <small>Curated collections</small>
          </div>
          <div className="st-mission-metric">
            <strong>{data.jobsCount}</strong>
            <span>ANALYSIS JOBS</span>
            <small>{data.completedJobsCount} completed in 14 days</small>
          </div>
          <div className="st-mission-metric">
            <strong>{data.devices.length}</strong>
            <span>REGISTERED DEVICES</span>
            <small>{online} currently marked online</small>
          </div>
        </div>
      </section>

      <Reveal className="st-mission-section st-mission-catalogue">
        <div className="st-mission-section-heading">
          <div>
            <span className="st-mission-eyebrow">02 / CELESTIAL CARTOGRAPHY</span>
            <h2>A field of <em>real stars.</em></h2>
            <p>Explore measured positions and photometry from the European Space Agency&apos;s Gaia DR3 catalogue.</p>
          </div>
          <Link href="/catalogue" className="st-mission-text-link">Open full catalogue <ArrowUpRight size={15} /></Link>
        </div>
        <GaiaFieldPlot />
      </Reveal>

      <section className="st-mission-lower">
        <Reveal className="st-mission-activity">
          <div className="st-mission-section-heading st-mission-section-heading--compact">
            <div>
              <span className="st-mission-eyebrow">03 / OBSERVATION HISTORY</span>
              <h2>Research <em>in motion.</em></h2>
              <p>Uploaded observations and created analysis jobs over the last 14 days.</p>
            </div>
            <Link href="/analytics" className="st-mission-text-link">Full analysis <ArrowUpRight size={14} /></Link>
          </div>
          <div className="st-mission-activity-total">
            <strong>{totalActivity}</strong>
            <span>RECORDED EVENTS IN THIS WINDOW</span>
          </div>
          {totalActivity > 0 ? (
            <div className="st-mission-bars" aria-label="14-day observation and analysis activity">
              {data.chartData.map((day) => (
                <div className="st-mission-bar-day" key={day.day} title={day.day + ": " + day.observations + " observations, " + day.analyses + " analysis jobs"}>
                  <div className="st-mission-bar-day__columns">
                    <i className="bar-observation" style={{ height: Math.max(day.observations ? 4 : 1, (day.observations / maxActivity) * 100) + "%" }} />
                    <i className="bar-analysis" style={{ height: Math.max(day.analyses ? 4 : 1, (day.analyses / maxActivity) * 100) + "%" }} />
                  </div>
                  <span>{day.day}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="st-mission-empty-activity">
              <Activity size={18} />
              <p>No observations or analysis jobs were recorded in this 14-day window.</p>
            </div>
          )}
          <div className="st-mission-chart-legend">
            <span><i className="legend-observation" /> OBSERVATIONS</span>
            <span><i className="legend-analysis" /> ANALYSIS JOBS</span>
          </div>
        </Reveal>

        <Reveal className="st-mission-network" delay={0.08}>
          <div className="st-mission-section-heading st-mission-section-heading--compact">
            <div>
              <span className="st-mission-eyebrow">04 / INSTRUMENTATION</span>
              <h2>Observatory <em>network.</em></h2>
              <p>Most recently updated device records.</p>
            </div>
          </div>
          <div className="st-mission-device-summary">
            <div><strong>{online}</strong><span>ONLINE</span></div>
            <div><strong>{offline}</strong><span>OFFLINE</span></div>
            <div><strong>{errors}</strong><span>ERROR</span></div>
            <div><strong>{maintenance}</strong><span>MAINT.</span></div>
          </div>
          {data.devices.length ? (
            <div className="st-mission-device-list">
              {data.devices.slice(0, 5).map((device) => (
                <div className="st-mission-device" key={device.id}>
                  <div>
                    <strong>{device.name}</strong>
                    <small>{device.device_type || "Instrument"} · {device.connection_type || "Connection not specified"}</small>
                  </div>
                  <DeviceStatus status={device.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="st-mission-device-empty">
              No observatory devices are registered yet. New devices will remain marked offline until the first valid heartbeat is received.
            </div>
          )}
          <Link href="/research/observatory" className="st-mission-text-link">Manage observatory devices <ArrowUpRight size={14} /></Link>
        </Reveal>
      </section>

      <section className="st-mission-records">
        <Reveal className="st-mission-records__main">
          <div className="st-mission-section-heading st-mission-section-heading--compact">
            <div>
              <span className="st-mission-eyebrow">05 / FIELD JOURNAL</span>
              <h2>Latest <em>observations.</em></h2>
              <p>Observation records uploaded within the current 14-day activity window.</p>
            </div>
            <Link href="/archive" className="st-mission-text-link">Browse archive <ArrowUpRight size={14} /></Link>
          </div>
          {data.recentObservations.length ? (
            <div className="st-mission-observation-list">
              {data.recentObservations.map((record, index) => (
                <div className="st-mission-observation-row" key={record.id}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div><strong>{record.title}</strong><small>{record.observation_type || "Unspecified observation"}</small></div>
                  <time>{formatTime(record.uploaded_at)}</time>
                </div>
              ))}
            </div>
          ) : (
            <div className="st-mission-record-empty">Your next uploaded observation will appear here. This list reflects stored records only.</div>
          )}
        </Reveal>
        <Reveal className="st-mission-environment" delay={0.08}>
          <span className="st-mission-eyebrow">06 / ENVIRONMENT</span>
          <h3>Last reported <em>conditions.</em></h3>
          {data.latestReading ? (
            <>
              <p className="st-mission-environment__time">Recorded {formatTime(data.latestReading.recorded_at)}</p>
              <div className="st-mission-environment__values">
                <div><strong>{data.latestReading.temperature_c === null ? "—" : Number(data.latestReading.temperature_c).toFixed(1)}</strong><span>°C / TEMP</span></div>
                <div><strong>{data.latestReading.humidity_percent === null ? "—" : Number(data.latestReading.humidity_percent).toFixed(1)}</strong><span>% / HUMIDITY</span></div>
                <div><strong>{data.latestReading.pressure_hpa === null ? "—" : Number(data.latestReading.pressure_hpa).toFixed(1)}</strong><span>hPa / PRESSURE</span></div>
              </div>
            </>
          ) : (
            <p className="st-mission-environment__empty">No environmental readings have been stored. Values will appear when an instrument reports them.</p>
          )}
          <small>STORED SENSOR RECORDS · NOT A CONTINUOUS LIVE STREAM</small>
        </Reveal>
      </section>

      <section className="st-mission-destinations">
        <div className="st-mission-destinations__heading">
          <span className="st-mission-eyebrow">07 / CONTINUE YOUR INVESTIGATION</span>
          <h2>Choose your <em>next horizon.</em></h2>
        </div>
        <div className="st-mission-destination-list">
          <Link href="/explore"><span>01</span><Compass size={18} /><strong>Explore the sky</strong><small>NASA imagery and missions</small><ArrowDownRight size={16} /></Link>
          <Link href="/image-analysis"><span>02</span><ImageIcon size={18} /><strong>Inspect an image</strong><small>Local pixel and source-region analysis</small><ArrowDownRight size={16} /></Link>
          <Link href="/intelligence"><span>03</span><Activity size={18} /><strong>Ask a research question</strong><small>AI-assisted scientific reasoning</small><ArrowDownRight size={16} /></Link>
          <Link href="/research/projects"><span>04</span><Database size={18} /><strong>Organise a project</strong><small>Datasets, observations and research</small><ArrowDownRight size={16} /></Link>
        </div>
      </section>

      <footer className="st-mission-foot">
        <span><Aperture size={15} /> SKYTRACE / EXPLORE · UNDERSTAND · DISCOVER</span>
        <span>DATABASE COUNTS · ESA GAIA DR3 · SCIENTIFIC PROVENANCE</span>
      </footer>
    </div>
  );
}
