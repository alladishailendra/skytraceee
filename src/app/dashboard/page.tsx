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
    <div className="mx-auto max-w-[1700px] space-y-6">

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="instrument-label flex items-center gap-2">
            <span className="h-1.5 w-1.5 bg-[var(--amber)]" />
            SKYTRACE / MISSION CONTROL
          </div>

          <h1 className="editorial-heading mt-4 text-[var(--foreground)]">
            Observatory overview
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
            Research operations, observation activity, instrument
            connectivity and environmental telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2 border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <span className={`h-2 w-2 rounded-full ${
            devicesResult.error
              ? "bg-red-400"
              : online > 0
                ? "bg-[var(--green)]"
                : "bg-[var(--amber)]"
          }`} />

          <span className="text-[10px] tracking-wider text-[var(--muted)]">
            {devicesResult.error
              ? "DEVICE INVENTORY UNAVAILABLE"
              : online > 0
                ? `${online} DEVICE(S) ONLINE`
                : "NO DEVICE REPORTING ONLINE"}
          </span>
        </div>
      </header>

      {queryErrors.length > 0 && (
        <section className="border border-red-500/30 bg-red-500/5 p-4">
          <div className="flex items-center gap-2 text-sm text-red-300">
            <AlertTriangle size={16} />
            Some database information could not be loaded.
          </div>
          <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
            Unavailable sections: {queryErrors.join(", ")}.
            Check the Supabase query permissions and server logs.
          </p>
        </section>
      )}

      <section className="grid grid-cols-2 gap-x-8 gap-y-7 border-y border-[var(--border)] bg-transparent py-6 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.label}
              className="min-w-0 bg-transparent py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="instrument-label">{metric.label}</span>
                <Icon size={16} className="shrink-0 text-[var(--amber)]" />
              </div>

              <div className="mt-4 text-3xl font-semibold tabular-nums text-[var(--foreground)]">
                {metric.value}
              </div>

              <p className="mt-2 text-[10px] text-[var(--muted)]">
                {metric.detail}
              </p>
            </article>
          );
        })}
      </section>

      <section className="border-y border-[var(--border)] bg-transparent py-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="instrument-label">
              01 / Instrument network
            </div>
            <h2 className="mt-2 text-base text-[var(--foreground)]">
              Observatory device status
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Device inventory and latest recorded heartbeat.
            </p>
          </div>

          <Link
            href="/research/observatory"
            className="flex items-center gap-2 text-xs text-[var(--amber)] hover:underline"
          >
            Manage instruments <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["ONLINE", online, "text-[var(--green)]"],
            ["OFFLINE", offline, "text-[var(--muted)]"],
            ["ERROR", errors, "text-red-400"],
            ["MAINTENANCE", maintenance, "text-[var(--amber)]"],
          ].map(([label, value, color]) => (
            <div
              key={String(label)}
              className="border-0 border-l border-[var(--border)] bg-transparent px-4 py-2"
            >
              <p className="instrument-label">{label}</p>
              <p className={`mt-2 text-2xl font-semibold ${color}`}>
                {value}
              </p>
            </div>
          ))}
        </div>

        {devicesResult.error ? (
          <div className="mt-4 border border-dashed border-red-500/30 p-6 text-center text-xs text-[var(--muted)]">
            Device inventory could not be retrieved.
          </div>
        ) : devices.length === 0 ? (
          <div className="mt-4 border border-dashed border-[var(--border)] p-8 text-center">
            <Radio size={22} className="mx-auto text-[var(--muted)]" />
            <p className="mt-3 text-sm text-[var(--foreground)]">
              No instruments registered
            </p>
            <p className="mt-2 text-xs text-[var(--muted)]">
              Register an observatory device to begin monitoring its
              connection and telemetry.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead className="border-y border-[var(--border)] text-[9px] tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="py-3 pr-4 font-medium">INSTRUMENT</th>
                  <th className="py-3 pr-4 font-medium">TYPE</th>
                  <th className="py-3 pr-4 font-medium">CONNECTION</th>
                  <th className="py-3 pr-4 font-medium">STATUS</th>
                  <th className="py-3 font-medium">LAST HEARTBEAT</th>
                </tr>
              </thead>

              <tbody>
                {devices.map((device) => (
                  <tr
                    key={device.id}
                    className="border-b border-[var(--border)] last:border-0"
                  >
                    <td className="py-4 pr-4">
                      <p className="text-[var(--foreground)]">
                        {device.name}
                      </p>
                      <p className="mt-1 text-[10px] text-[var(--muted)]">
                        {device.hardware_id || "Hardware ID unavailable"}
                      </p>
                    </td>

                    <td className="pr-4 text-[var(--muted)]">
                      {device.device_type}
                    </td>

                    <td className="pr-4 text-[var(--muted)]">
                      {device.connection_type}
                    </td>

                    <td className="pr-4">
                      <span className={`inline-flex items-center gap-1.5 ${
                        device.status === "online"
                          ? "text-[var(--green)]"
                          : device.status === "error"
                            ? "text-red-400"
                            : "text-[var(--muted)]"
                      }`}>
                        {device.status === "online"
                          ? <Wifi size={12} />
                          : <WifiOff size={12} />}
                        {device.status}
                      </span>
                    </td>

                    <td className="text-[var(--muted)]">
                      {formatTime(device.last_seen_at)}
                      {device.firmware_version && (
                        <p className="mt-1 text-[10px]">
                          Firmware {device.firmware_version}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_0.8fr]">
        <MissionControlCharts data={chartData} />

        <section className="border-y border-[var(--border)] bg-transparent py-5">
          <div className="instrument-label">
            02 / Latest telemetry
          </div>

          <h2 className="mt-2 text-base text-[var(--foreground)]">
            Environmental readings
          </h2>

          {sensorsResult.error ? (
            <p className="mt-5 text-xs text-red-300">
              Telemetry query unavailable.
            </p>
          ) : !latestReading ? (
            <div className="mt-5 border border-dashed border-[var(--border)] p-6 text-center">
              <Gauge size={22} className="mx-auto text-[var(--muted)]" />
              <p className="mt-3 text-xs text-[var(--muted)]">
                No sensor readings have been recorded yet.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-2 text-[10px] text-[var(--muted)]">
                Recorded {formatTime(latestReading.recorded_at)}
              </p>

              <div className="mt-5 space-y-0">
                {[
                  ["Temperature", latestReading.temperature_c, "°C"],
                  ["Humidity", latestReading.humidity_percent, "%"],
                  ["Pressure", latestReading.pressure_hpa, "hPa"],
                ].map(([label, value, unit]) => (
                  <div
                    key={String(label)}
                    className="flex items-center justify-between border-t border-[var(--border)] py-4"
                  >
                    <span className="text-xs text-[var(--muted)]">
                      {label}
                    </span>
                    <span className="text-sm tabular-nums text-[var(--foreground)]">
                      {value === null
                        ? "—"
                        : `${Number(value).toFixed(1)} ${unit}`}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          <p className="mt-4 text-[10px] leading-5 text-[var(--muted)]">
            Values are the latest stored database readings, not a
            continuous live stream.
          </p>
        </section>
      </section>

      <section className="instrument-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="instrument-label">
              03 / Observation log
            </div>
            <h2 className="mt-2 text-base text-[var(--foreground)]">
              Recent observation records
            </h2>
          </div>

          <Link
            href="/archive"
            className="text-[10px] text-[var(--amber)] hover:underline"
          >
            Open archive →
          </Link>
        </div>

        {activityResult.error ? (
          <p className="mt-5 text-xs text-red-300">
            Observation activity could not be loaded.
          </p>
        ) : recentObservations.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead className="border-y border-[var(--border)] text-[9px] tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="py-3 pr-4 font-medium">RECORD TYPE</th>
                  <th className="py-3 pr-4 font-medium">UPLOADED</th>
                  <th className="py-3 font-medium">SOURCE</th>
                </tr>
              </thead>
              <tbody>
                {recentObservations.map((record, index) => (
                  <tr
                    key={`${record.uploaded_at}-${index}`}
                    className="border-b border-[var(--border)] last:border-0"
                  >
                    <td className="py-3 pr-4 text-[var(--foreground)]">
                      {record.observation_type || "Unspecified"}
                    </td>
                    <td className="py-3 pr-4 text-[var(--muted)]">
                      {formatTime(record.uploaded_at)}
                    </td>
                    <td className="text-[var(--muted)]">
                      SKYTRACE database
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 border border-dashed border-[var(--border)] p-8 text-center text-xs leading-6 text-[var(--muted)]">
            No observation records are available in this period.
          </div>
        )}
      </section>

      <section>
        <div className="mb-3">
          <div className="instrument-label">
            04 / Platform modules
          </div>
          <h2 className="mt-2 text-base text-[var(--foreground)]">
            Research workspaces
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {modules.map((module) => {
            const Icon = module.icon;

            return (
              <Link
                key={module.href}
                href={module.href}
                className="instrument-panel group p-4 transition hover:border-[var(--amber)]"
              >
                <div className="flex items-center justify-between">
                  <Icon size={19} className="text-[var(--amber)]" />
                  <ArrowUpRight
                    size={15}
                    className="text-[var(--muted)] transition group-hover:text-[var(--amber)]"
                  />
                </div>

                <div className="mt-5 instrument-label">
                  {module.code}
                </div>

                <h3 className="mt-2 text-sm font-semibold text-[var(--foreground)]">
                  {module.title}
                </h3>

                <p className="mt-2 min-h-10 text-xs leading-5 text-[var(--muted)]">
                  {module.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-[var(--border)] pt-3 text-[9px] text-[var(--muted)]">
        <span>SKYTRACE / MISSION CONTROL</span>
        <span>Authenticated Supabase records</span>
      </footer>
    </div>
  );
}
