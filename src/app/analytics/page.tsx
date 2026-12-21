import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AnalyticsCharts } from "@/components/analytics/analytics-charts";
import { BarChart3, Database, Image, Telescope } from "lucide-react";

export default async function AnalyticsPage() {
  await connection();

  const supabase = await createClient();
  const since = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);

  const [
    { data: observations },
    { data: jobs },
    { data: sensors },
    { count: datasetCount },
    { count: deviceCount },
  ] = await Promise.all([
    supabase.from("observations")
      .select("uploaded_at,observation_type")
      .gte("uploaded_at", since.toISOString()),
    supabase.from("analysis_jobs")
      .select("created_at,status")
      .gte("created_at", since.toISOString()),
    supabase.from("sensor_readings")
      .select("recorded_at,temperature_c")
      .gte("recorded_at", since.toISOString())
      .not("temperature_c", "is", null)
      .limit(5000),
    supabase.from("datasets").select("id", { count: "exact", head: true }),
    supabase.from("devices").select("id", { count: "exact", head: true }),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since);
    d.setDate(d.getDate() + i);

    return {
      key: d.toISOString().slice(0, 10),
      day: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      observations: 0,
      analyses: 0,
      temperatureValues: [] as number[],
    };
  });

  const byDay = new Map(days.map((d) => [d.key, d]));

  for (const row of observations || []) {
    const day = byDay.get(String(row.uploaded_at).slice(0, 10));
    if (day) day.observations++;
  }

  for (const row of jobs || []) {
    const day = byDay.get(String(row.created_at).slice(0, 10));
    if (day) day.analyses++;
  }

  for (const row of sensors || []) {
    const day = byDay.get(String(row.recorded_at).slice(0, 10));
    if (day && row.temperature_c !== null) {
      day.temperatureValues.push(Number(row.temperature_c));
    }
  }

  const chartData = days.map((d) => ({
    day: d.day,
    observations: d.observations,
    analyses: d.analyses,
    temperature: d.temperatureValues.length
      ? d.temperatureValues.reduce((a, b) => a + b, 0) /
        d.temperatureValues.length
      : null,
  }));

  const totalObs = (observations || []).length;
  const totalJobs = (jobs || []).length;
  const completed = (jobs || []).filter(
    (j) => j.status === "completed"
  ).length;

  return (
    <div className="mx-auto max-w-[1450px] space-y-7">
      <header>
        <p className="text-[10px] tracking-[0.2em] text-cyan-200">
          PLATFORM / PERFORMANCE & SCIENCE
        </p>
        <h1 className="mt-3 text-3xl font-light text-white">Analytics</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
          Operational and scientific activity derived from your SKYTRACE
          database. Graphs show recorded observations, analysis jobs and
          actual sensor telemetry over the last 14 days.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [Image, "Observations", totalObs],
          [BarChart3, "Analysis jobs", totalJobs],
          [Database, "Datasets", datasetCount ?? 0],
          [Telescope, "Devices", deviceCount ?? 0],
        ].map(([Icon, label, value]: any) => (
          <div
            key={label}
            className="rounded-xl border border-white/10 bg-[#0a1221] p-5"
          >
            <Icon size={17} className="text-cyan-200" />
            <p className="mt-4 text-[10px] text-slate-500">{label}</p>
            <p className="mt-2 text-3xl text-white">{value}</p>
          </div>
        ))}
      </section>

      <AnalyticsCharts data={chartData} />

      <section className="grid gap-3 sm:grid-cols-3">
        <Summary label="Completed jobs" value={completed} />
        <Summary label="Non-completed jobs" value={totalJobs - completed} />
        <Summary
          label="Observation types"
          value={new Set((observations || []).map((o) => o.observation_type)).size}
        />
      </section>

      <p className="text-[10px] leading-5 text-slate-600">
        Time window: {since.toLocaleDateString()} to{" "}
        {new Date().toLocaleDateString()}. Missing database records are shown
        as zero or empty chart states; SKYTRACE does not fabricate measurements.
      </p>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/10 p-4">
      <p className="text-[10px] text-slate-500">{label}</p>
      <p className="mt-2 text-2xl text-white">{value}</p>
    </div>
  );
}
