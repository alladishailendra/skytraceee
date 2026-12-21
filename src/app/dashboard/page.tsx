"use server";

import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MissionControlExperience } from "@/components/dashboard/mission-control-experience";

export default async function DashboardPage() {
  await connection();

  const supabase = await createClient();
  const todayUtc = new Date();
  const endUtc = Date.UTC(
    todayUtc.getUTCFullYear(),
    todayUtc.getUTCMonth(),
    todayUtc.getUTCDate()
  );
  const startUtc = endUtc - 13 * 24 * 60 * 60 * 1000;
  const since = new Date(startUtc).toISOString();

  const [
    observationsCountResult,
    devicesResult,
    datasetsResult,
    activityResult,
    jobsResult,
    sensorsResult,
  ] = await Promise.all([
    supabase.from("observations").select("id", { count: "exact", head: true }),
    supabase
      .from("devices")
      .select("id,name,device_type,hardware_id,firmware_version,status,last_seen_at,connection_type")
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("datasets").select("id", { count: "exact", head: true }),
    supabase
      .from("observations")
      .select("id,uploaded_at,observation_type")
      .gte("uploaded_at", since)
      .order("uploaded_at", { ascending: false })
      .limit(5000),
    supabase
      .from("analysis_jobs")
      .select("created_at,status")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase
      .from("sensor_readings")
      .select("recorded_at,temperature_c,humidity_percent,pressure_hpa")
      .order("recorded_at", { ascending: false })
      .limit(1),
  ]);

  const observations = activityResult.data ?? [];
  const jobs = jobsResult.data ?? [];
  const devices = devicesResult.data ?? [];
  const latestReading = sensorsResult.data?.[0] ?? null;

  const chartData = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(startUtc + index * 24 * 60 * 60 * 1000);
    return {
      key: date.toISOString().slice(0, 10),
      day: date.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }),
      observations: 0,
      analyses: 0,
    };
  });

  const dayMap = new Map(chartData.map((day) => [day.key, day]));

  for (const record of observations) {
    if (!record.uploaded_at) continue;
    const day = dayMap.get(record.uploaded_at.slice(0, 10));
    if (day) day.observations += 1;
  }

  for (const job of jobs) {
    if (!job.created_at) continue;
    const day = dayMap.get(job.created_at.slice(0, 10));
    if (day) day.analyses += 1;
  }

  const queryErrors = [
    observationsCountResult.error && "Observation totals",
    devicesResult.error && "Instrument inventory",
    datasetsResult.error && "Dataset totals",
    activityResult.error && "Observation activity",
    jobsResult.error && "Analysis activity",
    sensorsResult.error && "Environmental telemetry",
  ].filter((item): item is string => Boolean(item));

  return (
    <MissionControlExperience
      observationsCount={observationsCountResult.count ?? null}
      datasetsCount={datasetsResult.count ?? null}
      jobsCount={jobs.length}
      completedJobsCount={jobs.filter((job) => job.status === "completed").length}
      devices={devices}
      latestReading={latestReading}
      chartData={chartData.map(({ day, observations: observationTotal, analyses }) => ({
        day,
        observations: observationTotal,
        analyses,
      }))}
      recentObservations={observations.slice(0, 6)}
      queryErrors={queryErrors}
    />
  );
}
