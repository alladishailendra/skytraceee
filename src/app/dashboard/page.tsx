import Link from "next/link";
import { connection } from "next/server";
import {
  Activity,
  ArrowUpRight,
  Database,
  Image as ImageIcon,
  Orbit,
  Telescope,
  BrainCircuit,
  Radio,
  Wifi,
  WifiOff,
  AlertTriangle,
  Gauge,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MissionControlCharts } from "@/components/dashboard/mission-control-charts";

function formatTime(value: string | null) {
  if (!value) return "Never reported";

  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function DashboardPage() {
  await connection();

  const supabase = await createClient();
  const since = new Date(Date.now() - 13 * 86400000);

  const [
    observationsResult,
    devicesResult,
    datasetsResult,
    activityResult,
    jobsResult,
    sensorsResult,
  ] = await Promise.all([
    supabase.from("observations").select("id", {
      count: "exact",
      head: true,
    }),
    supabase
      .from("devices")
      .select(
        "id,name,device_type,hardware_id,firmware_version,status,last_seen_at,connection_type"
      )
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("datasets").select("id", {
      count: "exact",
      head: true,
    }),
    supabase
      .from("observations")
      .select("uploaded_at,observation_type")
      .gte("uploaded_at", since.toISOString())
      .order("uploaded_at", { ascending: false })
      .limit(5000),
    supabase
      .from("analysis_jobs")
      .select("created_at,status")
      .gte("created_at", since.toISOString())
      .limit(5000),
    supabase
      .from("sensor_readings")
      .select(
        "device_id,recorded_at,temperature_c,humidity_percent,pressure_hpa"
      )
      .order("recorded_at", { ascending: false })
      .limit(5000),
  ]);

  const devices = devicesResult.data ?? [];
  const observations = activityResult.data ?? [];
  const jobs = jobsResult.data ?? [];
  const sensors = sensorsResult.data ?? [];

  const online = devices.filter((d) => d.status === "online").length;
  const offline = devices.filter((d) => d.status === "offline").length;
  const errors = devices.filter((d) => d.status === "error").length;
  const maintenance = devices.filter(
    (d) => d.status === "maintenance"
  ).length;

  const latestReading = sensors[0] ?? null;

  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(since);
    date.setDate(date.getDate() + index);

    return {
      key: date.toISOString().slice(0, 10),
      day: date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      observations: 0,
      analyses: 0,
      temperatures: [] as number[],
    };
  });

  const dayMap = new Map(days.map((day) => [day.key, day]));

  for (const row of observations) {
    const day = dayMap.get(String(row.uploaded_at).slice(0, 10));
    if (day) day.observations++;
  }

  for (const row of jobs) {
    const day = dayMap.get(String(row.created_at).slice(0, 10));
    if (day) day.analyses++;
  }

  for (const row of sensors) {
    const day = dayMap.get(String(row.recorded_at).slice(0, 10));

    if (day && row.temperature_c !== null) {
      day.temperatures.push(Number(row.temperature_c));
    }
  }

  const chartData = days.map((day) => ({
    day: day.day,
    observations: day.observations,
    analyses: day.analyses,
    temperature: day.temperatures.length
      ? day.temperatures.reduce((sum, value) => sum + value, 0) /
        day.temperatures.length
      : null,
  }));

  const completedJobs = jobs.filter(
    (job) => job.status === "completed"
  ).length;

  const recentObservations = observations.slice(0, 6);

  const queryErrors = [
    observationsResult.error && "Observation records",
    devicesResult.error && "Device inventory",
    datasetsResult.error && "Dataset inventory",
    activityResult.error && "Observation activity",
    jobsResult.error && "Analysis jobs",
    sensorsResult.error && "Sensor telemetry",
  ].filter(Boolean);

  const metrics = [
    {
      label: "Observations",
      value: observationsResult.count ?? "—",
      detail: "Stored observation records",
      icon: ImageIcon,
    },
    {
      label: "Registered devices",
      value: devicesResult.error ? "—" : devices.length,
      detail: `${online} currently marked online`,
      icon: Telescope,
    },
    {
      label: "Scientific datasets",
      value: datasetsResult.count ?? "—",
      detail: "Saved research datasets",
      icon: Database,
    },
    {
      label: "Analysis jobs",
      value: jobsResult.error ? "—" : jobs.length,
      detail: `${completedJobs} completed in 14 days`,
      icon: Activity,
    },
  ];

  const modules = [
    {
      title: "Explore the sky",
      description: "Discover celestial objects and astronomical targets.",
      href: "/explore",
      icon: Orbit,
      code: "DISCOVERY / 01",
    },
    {
      title: "Image analysis",
      description: "Inspect astronomical images and their pixel properties.",
      href: "/image-analysis",
      icon: ImageIcon,
      code: "IMAGING / 02",
    },
    {
      title: "AI intelligence",
      description: "Ask Gemini astronomy and research questions.",
      href: "/intelligence",
      icon: BrainCircuit,
      code: "INTELLIGENCE / 03",
    },
    {
      title: "Observatory",
      description: "Manage registered instruments and hardware readiness.",
      href: "/research/observatory",
      icon: Radio,
      code: "INSTRUMENTS / 04",
    },
  ];

  return (
    <div className="mission-page mx-auto max-w-[1680px]">
      <section className="mission-hero">
        <div className="mission-hero__copy">
          <p className="eyebrow"><span className="eyebrow__mark" /> SKYTRACE / OBSERVATORY NETWORK</p>
          <p className="mission-hero__index">MISSION CONTROL <span>—</span> 01</p>
          <h1>Observe beyond<br/><em>the ordinary.</em></h1>
          <p className="mission-hero__intro">
            One workspace for astronomical observations, instrument operations and scientific discovery.
          </p>
          <div className="mission-hero__actions">
            <Link href="/explore" className="editorial-link editorial-link--primary">Explore the sky <ArrowUpRight size={16}/></Link>
            <Link href="/research/observatory" className="editorial-link">Open observatory <ArrowUpRight size={16}/></Link>
          </div>
        </div>
        <div className="mission-hero__art" aria-label="Abstract orbital illustration">
          <div className="planet planet--main"><span /></div>
          <div className="planet planet--small" />
          <div className="orbit orbit--one" />
          <div className="orbit orbit--two" />
          <div className="orbit orbit--three" />
          <span className="mission-hero__art-label">SKYTRACE<br/>DEEP FIELD / 001</span>
          <span className="mission-hero__art-coordinate">RA 05h 34m · DEC +22° 01′</span>
        </div>
        <div className="mission-hero__foot">
          <span>ASTRONOMY · INSTRUMENTATION · RESEARCH</span>
          <span className="mission-status"><i className={online > 0 ? "is-online" : ""}/>{devicesResult.error ? "DEVICE DATA UNAVAILABLE" : online > 0 ? `${online} INSTRUMENTS REPORTING ONLINE` : "AWAITING INSTRUMENT TELEMETRY"}</span>
        </div>
      </section>

      {queryErrors.length > 0 && (
        <section className="inline-alert"><AlertTriangle size={16}/><span>Some database information could not be loaded: {queryErrors.join(", ")}.</span></section>
      )}

      <section className="overview-strip" aria-label="Platform overview">
        <div className="overview-strip__heading">
          <span className="eyebrow">THE OBSERVATORY AT A GLANCE</span>
          <span className="overview-strip__period">DATABASE TOTALS · LAST 14 DAYS WHERE NOTED</span>
        </div>
        <div className="overview-stats">
          {metrics.map((metric, index) => (
            <article className="overview-stat" key={metric.label}>
              <span className="overview-stat__number">{metric.value}</span>
              <span className="overview-stat__label">{metric.label}</span>
              <span className="overview-stat__detail">{metric.detail}</span>
              <span className="overview-stat__index">0{index + 1}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="mission-section">
        <div className="mission-section__intro">
          <div><p className="eyebrow">01 / INSTRUMENTATION</p><h2>Observatory network</h2><p>Hardware registered with SKYTRACE and its latest reported state.</p></div>
          <Link href="/research/observatory" className="editorial-link">Manage instruments <ArrowUpRight size={15}/></Link>
        </div>
        <div className="network-summary">
          <div><strong>{online}</strong><span>Online</span></div>
          <div><strong>{offline}</strong><span>Offline</span></div>
          <div><strong>{errors}</strong><span>Errors</span></div>
          <div><strong>{maintenance}</strong><span>Maintenance</span></div>
          <p>{devicesResult.error ? "Device inventory could not be retrieved." : devices.length === 0 ? "No instruments have been registered yet. Add an observatory device to begin tracking connectivity and telemetry." : `${devices.length} registered instruments · ${online} currently online`}</p>
        </div>
        {devices.length > 0 && !devicesResult.error && (
          <div className="editorial-table-wrap"><table className="editorial-table"><thead><tr><th>Instrument</th><th>Type</th><th>Connection</th><th>Status</th><th>Last heartbeat</th></tr></thead><tbody>{devices.map(device => <tr key={device.id}><td><strong>{device.name}</strong><small>{device.hardware_id || "Hardware ID unavailable"}</small></td><td>{device.device_type}</td><td>{device.connection_type}</td><td><span className={`device-state device-state--${device.status}`}>{device.status}</span></td><td>{formatTime(device.last_seen_at)}</td></tr>)}</tbody></table></div>
        )}
      </section>

      <section className="analysis-band">
        <div className="analysis-band__chart"><div className="mission-section__intro"><div><p className="eyebrow">02 / SCIENTIFIC ACTIVITY</p><h2>Research, in motion.</h2><p>Observation uploads and analysis jobs recorded over the last two weeks.</p></div><Link href="/analytics" className="editorial-link">Full analysis <ArrowUpRight size={15}/></Link></div><MissionControlCharts data={chartData}/></div>
        <aside className="telemetry-note"><p className="eyebrow">03 / ENVIRONMENT</p><h3>Latest telemetry</h3>{sensorsResult.error ? <p>Sensor data is currently unavailable.</p> : !latestReading ? <p className="telemetry-note__empty">No sensor readings have been recorded. Environmental values will appear here when an instrument reports them.</p> : <><p className="telemetry-note__time">Recorded {formatTime(latestReading.recorded_at)}</p>{[["Temperature",latestReading.temperature_c,"°C"],["Humidity",latestReading.humidity_percent,"%"],["Pressure",latestReading.pressure_hpa,"hPa"]].map(([label,value,unit])=><div className="telemetry-reading" key={String(label)}><span>{label}</span><strong>{value === null ? "—" : `${Number(value).toFixed(1)} ${unit}`}</strong></div>)}</>}<small>Stored readings only · not a continuous live stream</small></aside>
      </section>

      <section className="mission-section observations-section">
        <div className="mission-section__intro"><div><p className="eyebrow">04 / OBSERVATION LOG</p><h2>Recent observations</h2><p>Latest records available in the SKYTRACE database.</p></div><Link href="/archive" className="editorial-link">Browse archive <ArrowUpRight size={15}/></Link></div>
        {recentObservations.length ? <div className="editorial-table-wrap"><table className="editorial-table"><thead><tr><th>Record type</th><th>Uploaded</th><th>Source</th></tr></thead><tbody>{recentObservations.map((record,index)=><tr key={`${record.uploaded_at}-${index}`}><td><strong>{record.observation_type || "Unspecified"}</strong></td><td>{formatTime(record.uploaded_at)}</td><td>SKYTRACE database</td></tr>)}</tbody></table></div> : <p className="empty-editorial">No observation records are available in this period. New records will appear here after they are uploaded.</p>}
      </section>

      <section className="workspace-links">
        <div><p className="eyebrow">05 / RESEARCH WORKSPACES</p><h2>Go deeper.</h2></div>
        {modules.map((module,index)=>{const Icon=module.icon;return <Link key={module.href} href={module.href} className="workspace-link"><span className="workspace-link__index">0{index+1}</span><Icon size={19}/><span><strong>{module.title}</strong><small>{module.description}</small></span><ArrowUpRight size={16}/></Link>})}
      </section>
      <p className="mission-footnote">Reporting reflects records currently stored in your SKYTRACE database. No measurements or instrument states are simulated.</p>
    </div>
  );

}
