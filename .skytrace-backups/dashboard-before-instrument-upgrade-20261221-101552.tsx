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
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MissionControlCharts } from "@/components/dashboard/mission-control-charts";

export default async function DashboardPage() {
  await connection();

  const supabase = await createClient();
  const since = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);

  const [
    { count: observationCount },
    { count: deviceCount },
    { count: datasetCount },
    { data: observations },
    { data: jobs },
    { data: sensors },
  ] = await Promise.all([
    supabase.from("observations").select("id", {
      count: "exact",
      head: true,
    }),
    supabase.from("devices").select("id", {
      count: "exact",
      head: true,
    }),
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
      .select("recorded_at,temperature_c")
      .gte("recorded_at", since.toISOString())
      .not("temperature_c", "is", null)
      .limit(5000),
  ]);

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

  for (const row of observations ?? []) {
    const day = dayMap.get(String(row.uploaded_at).slice(0, 10));
    if (day) day.observations++;
  }

  for (const row of jobs ?? []) {
    const day = dayMap.get(String(row.created_at).slice(0, 10));
    if (day) day.analyses++;
  }

  for (const row of sensors ?? []) {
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

  const recentObservations = (observations ?? []).slice(0, 6);
  const totalAnalyses = jobs?.length ?? 0;
  const completedAnalyses = (jobs ?? []).filter(
    (job) => job.status === "completed"
  ).length;

  const metrics = [
    {
      label: "Total observations",
      value: observationCount ?? 0,
      detail: "Stored observation records",
      icon: ImageIcon,
    },
    {
      label: "Registered devices",
      value: deviceCount ?? 0,
      detail: "Database device records",
      icon: Telescope,
    },
    {
      label: "Scientific datasets",
      value: datasetCount ?? 0,
      detail: "Saved dataset records",
      icon: Database,
    },
    {
      label: "Analysis jobs · 14 days",
      value: totalAnalyses,
      detail: `${completedAnalyses} completed`,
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
      description: "Review registered devices and hardware readiness.",
      href: "/research/observatory",
      icon: Radio,
      code: "INSTRUMENTS / 04",
    },
  ];

  return (
    <div className="mx-auto max-w-[1700px] space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="instrument-label flex items-center gap-2">
            <span className="h-1.5 w-1.5 bg-[var(--amber)]" />
            SKYTRACE / MISSION CONTROL
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-4xl">
            Observatory overview
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
            Your astronomical research operations, observation records,
            scientific datasets and instrument readiness.
          </p>
        </div>

        <div className="flex items-center gap-2 border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          <span className="text-[10px] tracking-wider text-[var(--muted)]">
            NO OBSERVATORY DEVICE CONNECTED
          </span>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] xl:grid-cols-4">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.label}
              className="min-w-0 bg-[var(--surface)] p-4 sm:p-5"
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
              <div
                className={`mt-4 h-px w-10 ${
                  index === 0 ? "bg-[var(--amber)]" : "bg-[var(--green)]"
                }`}
              />
            </article>
          );
        })}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_0.8fr]">
        <MissionControlCharts data={chartData} />

        <section className="instrument-panel p-4 sm:p-5">
          <div className="instrument-label">03 / System readiness</div>
          <h2 className="mt-2 text-base text-[var(--foreground)]">
            Operational status
          </h2>

          <div className="mt-5 space-y-0">
            {[
              ["Database", "Connected to application", "AVAILABLE", true],
              ["Observation records", `${observationCount ?? 0} records`, "AVAILABLE", true],
              ["Gemini assistant", "API route configured", "VERIFY LIVE", false],
              ["Observatory hardware", "No device reporting", "OFFLINE", false],
            ].map(([name, detail, status, online]) => (
              <div
                key={String(name)}
                className="flex items-center justify-between gap-3 border-t border-[var(--border)] py-4"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[var(--foreground)]">
                    {name}
                  </p>
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    {detail}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[9px] tracking-wider ${
                    online ? "text-[var(--green)]" : "text-[var(--amber)]"
                  }`}
                >
                  {status}
                </span>
              </div>
            ))}
          </div>

          <Link
            href="/research/observatory"
            className="mt-3 flex items-center justify-between border border-[var(--border)] p-3 text-xs text-[var(--foreground)] transition hover:border-[var(--amber)]"
          >
            Open observatory workspace
            <ArrowUpRight size={15} className="text-[var(--amber)]" />
          </Link>
        </section>
      </section>

      <section className="instrument-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="instrument-label">04 / Observation log</div>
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

        {recentObservations.length > 0 ? (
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
                      {new Date(record.uploaded_at).toLocaleString()}
                    </td>
                    <td className="py-3 text-[var(--muted)]">
                      SKYTRACE database
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 border border-dashed border-[var(--border)] p-8 text-center text-xs leading-6 text-[var(--muted)]">
            No observation records are available in the selected period.
            Upload an observation to begin building your research history.
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="instrument-label">05 / Platform modules</div>
            <h2 className="mt-2 text-base text-[var(--foreground)]">
              Research workspaces
            </h2>
          </div>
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
                <div className="mt-5 instrument-label">{module.code}</div>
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
        <span>Metrics sourced from authenticated database queries</span>
      </footer>
    </div>
  );
}
