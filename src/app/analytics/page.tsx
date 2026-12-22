import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { LucideIcon } from "lucide-react";
import { Activity, BarChart3, Database, FileImage, Telescope } from "lucide-react";
import { AnalyticsCharts } from "@/components/analytics/analytics-charts";
import { LiveRouteRefresh } from "@/components/ui/live-route-refresh";

type DailyActivity = {
  key: string;
  day: string;
  observations: number;
  analyses: number;
  temperatureValues: number[];
};

export default async function AnalyticsPage() {
  await connection();
  const supabase = await createClient();

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startUtc = todayUtc - 13 * 24 * 60 * 60 * 1000;
  const since = new Date(startUtc).toISOString();
  const until = new Date(todayUtc + 24 * 60 * 60 * 1000).toISOString();

  const [
    observationsResult,
    jobsResult,
    sensorsResult,
    datasetsResult,
    devicesResult,
    devicesStatusResult,
  ] = await Promise.all([
    supabase
      .from("observations")
      .select("uploaded_at,observation_type")
      .gte("uploaded_at", since)
      .lt("uploaded_at", until)
      .order("uploaded_at", { ascending: true })
      .limit(10000),
    supabase
      .from("analysis_jobs")
      .select("created_at,status")
      .gte("created_at", since)
      .lt("created_at", until)
      .order("created_at", { ascending: true })
      .limit(10000),
    supabase
      .from("sensor_readings")
      .select("recorded_at,temperature_c")
      .gte("recorded_at", since)
      .lt("recorded_at", until)
      .not("temperature_c", "is", null)
      .order("recorded_at", { ascending: true })
      .limit(10000),
    supabase.from("datasets").select("id", { count: "exact", head: true }),
    supabase.from("devices").select("id", { count: "exact", head: true }),
    supabase.from("devices").select("status").limit(5000),
  ]);

  const observations = observationsResult.data ?? [];
  const jobs = jobsResult.data ?? [];
  const sensors = sensorsResult.data ?? [];
  const devices = devicesStatusResult.data ?? [];

  const days: DailyActivity[] = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(startUtc + index * 24 * 60 * 60 * 1000);
    return {
      key: date.toISOString().slice(0, 10),
      day: date.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }),
      observations: 0,
      analyses: 0,
      temperatureValues: [],
    };
  });
  const byDay = new Map(days.map((day) => [day.key, day]));

  for (const row of observations) {
    if (!row.uploaded_at) continue;
    const day = byDay.get(row.uploaded_at.slice(0, 10));
    if (day) day.observations += 1;
  }

  for (const row of jobs) {
    if (!row.created_at) continue;
    const day = byDay.get(row.created_at.slice(0, 10));
    if (day) day.analyses += 1;
  }

  for (const row of sensors) {
    if (!row.recorded_at || row.temperature_c === null) continue;
    const day = byDay.get(row.recorded_at.slice(0, 10));
    if (day) day.temperatureValues.push(Number(row.temperature_c));
  }

  const chartData = days.map((day) => ({
    day: day.day,
    observations: day.observations,
    analyses: day.analyses,
    temperature: day.temperatureValues.length
      ? day.temperatureValues.reduce((sum, value) => sum + value, 0) / day.temperatureValues.length
      : null,
  }));

  const totalObservations = observations.length;
  const totalJobs = jobs.length;
  const completedJobs = jobs.filter((job) => job.status === "completed").length;
  const failedJobs = jobs.filter((job) => job.status === "failed").length;
  const activeJobs = jobs.filter((job) => ["queued", "processing"].includes(job.status)).length;

  const deviceStates = {
    online: devices.filter((device) => device.status === "online").length,
    offline: devices.filter((device) => device.status === "offline").length,
    error: devices.filter((device) => device.status === "error").length,
    maintenance: devices.filter((device) => device.status === "maintenance").length,
  };

  const queryErrors = [
    observationsResult.error && "Observation activity",
    jobsResult.error && "Analysis jobs",
    sensorsResult.error && "Environmental telemetry",
    datasetsResult.error && "Dataset inventory",
    devicesResult.error && "Device totals",
    devicesStatusResult.error && "Device status summary",
  ].filter((value): value is string => Boolean(value));

  const metrics: {
    label: string;
    value: number | string;
    detail: string;
    icon: LucideIcon;
  }[] = [
    {
      label: "Observation uploads",
      value: observationsResult.error ? "—" : totalObservations,
      detail: "In the selected 14-day window",
      icon: FileImage,
    },
    {
      label: "Analysis jobs",
      value: jobsResult.error ? "—" : totalJobs,
      detail: completedJobs + " completed · " + failedJobs + " failed",
      icon: Activity,
    },
    {
      label: "Research datasets",
      value: datasetsResult.error ? "—" : datasetsResult.count ?? 0,
      detail: "Current database total",
      icon: Database,
    },
    {
      label: "Registered devices",
      value: devicesResult.error ? "—" : devicesResult.count ?? 0,
      detail: devicesStatusResult.error ? "Status unavailable" : deviceStates.online + " marked online",
      icon: Telescope,
    },
  ];

  const windowLabel =
    new Date(startUtc).toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" }) +
    " — " +
    new Date(todayUtc).toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" }) +
    " UTC";

  return (
    <main className="st-analytics">
      <header className="st-analytics-hero">
        <span className="st-analytics-eyebrow">SKYTRACE / SCIENTIFIC ACTIVITY / ANALYSIS</span>
        <p className="st-analytics-overline">MEASURE WHAT HAS BEEN RECORDED</p>
        <h1>Evidence has<br /><em>a pattern.</em></h1>
        <p className="st-analytics-description">
          Follow observation uploads, analysis workloads and environmental
          readings from your SKYTRACE records. Each chart is derived from
          stored database entries, not simulated system activity.
        </p>
        <div className="st-analytics-window">
          <span>REPORTING WINDOW</span>
          <strong>{windowLabel}</strong>
          <LiveRouteRefresh intervalMs={60000} />
        </div>
      </header>

      {queryErrors.length > 0 && (
        <div className="st-analytics-warning" role="status">
          Some metrics could not be loaded: {queryErrors.join(", ")}. A dash indicates an unavailable query; zero indicates a successful query with no matching records.
        </div>
      )}

      <section className="st-analytics-metrics" aria-label="Scientific activity metrics">
        <div className="st-analytics-metrics__heading">
          <span className="st-analytics-eyebrow">01 / WORKSPACE MEASUREMENTS</span>
          <span>DATABASE COUNTS · 14-DAY WINDOW WHERE SPECIFIED</span>
        </div>
        <div className="st-analytics-metric-list">
          {metrics.map((metric, index) => {
            const Icon = metric.icon;
            return (
              <article className="st-analytics-metric" key={metric.label}>
                <span className="st-analytics-metric__index">0{index + 1}</span>
                <Icon size={17} strokeWidth={1.5} />
                <strong>{metric.value}</strong>
                <span>{metric.label}</span>
                <small>{metric.detail}</small>
              </article>
            );
          })}
        </div>
      </section>

      <section className="st-analytics-chart-area">
        <div className="st-analytics-section-heading">
          <div>
            <span className="st-analytics-eyebrow">02 / TIME SERIES</span>
            <h2>Activity through <em>time.</em></h2>
            <p>Daily upload counts, analysis job creation and the mean of stored temperature readings.</p>
          </div>
        </div>
        <AnalyticsCharts data={chartData} observationError={Boolean(observationsResult.error)} jobError={Boolean(jobsResult.error)} sensorError={Boolean(sensorsResult.error)} />
      </section>

      <section className="st-analytics-operational">
        <div className="st-analytics-section-heading">
          <div>
            <span className="st-analytics-eyebrow">03 / WORKLOAD & INSTRUMENT STATE</span>
            <h2>Operational <em>context.</em></h2>
            <p>Counts reflect job states and the stored status of registered devices.</p>
          </div>
        </div>
        <div className="st-analytics-operational__grid">
          <article>
            <span>ANALYSIS JOB STATES / 14 DAYS</span>
            <div><strong>{completedJobs}</strong><small>COMPLETED</small></div>
            <div><strong>{activeJobs}</strong><small>QUEUED OR PROCESSING</small></div>
            <div><strong>{failedJobs}</strong><small>FAILED</small></div>
            <p>{jobsResult.error ? "Job status data is unavailable." : totalJobs === 0 ? "No analysis jobs were created in this reporting window." : "Job status is derived from the current database state for jobs created within the reporting window."}</p>
          </article>
          <article>
            <span>REGISTERED DEVICE STATES</span>
            <div><strong>{devicesStatusResult.error ? "—" : deviceStates.online}</strong><small>ONLINE</small></div>
            <div><strong>{devicesStatusResult.error ? "—" : deviceStates.offline}</strong><small>OFFLINE</small></div>
            <div><strong>{devicesStatusResult.error ? "—" : deviceStates.error + deviceStates.maintenance}</strong><small>ERROR + MAINTENANCE</small></div>
            <p>{devicesStatusResult.error ? "Device states could not be retrieved." : "These are stored status fields, not an independent connectivity probe. Hardware heartbeats must be implemented to make the status current."}</p>
          </article>
        </div>
      </section>

      <p className="st-analytics-method-note">
        Method note: observation and job series count records by their creation
        or upload date. Temperature is the arithmetic mean of non-null
        temperature_c readings recorded on each UTC day. It is not a forecast,
        calibration assessment or continuous sensor stream. Queries are limited
        to 10,000 activity and sensor rows each for this page.
      </p>
    </main>
  );
}
