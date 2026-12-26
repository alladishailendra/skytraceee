import Link from "next/link";
import { connection } from "next/server";
import type { LucideIcon } from "lucide-react";
import {
  Activity, ArrowUpRight, CheckCircle2, Clock3, Database,
  FileImage, ScanSearch, Telescope,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AnalyticsCharts } from "@/components/analytics/analytics-charts";
import { SavedObservationAnalyzer } from "@/components/analytics/saved-observation-analyzer";
import { LiveRouteRefresh } from "@/components/ui/live-route-refresh";

type DailyActivity = {
  key: string;
  day: string;
  observations: number;
  analyses: number;
  temperatureValues: number[];
};

type AnalysisJob = {
  id: string;
  observation_id: string;
  analysis_type: string;
  status: string;
  processing_method: string;
  parameters: Record<string, unknown>;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

type AnalysisResultRecord = {
  id: string;
  job_id: string;
  observation_id: string;
  result_type: string;
  summary: string | null;
  detected_objects: unknown;
  measurements: unknown;
  result_data: unknown;
  created_at: string;
};

type ScientificMeasurement = {
  id: string;
  observation_id: string;
  measurement_type: string;
  numeric_value: number | null;
  text_value: string | null;
  unit: string | null;
  uncertainty: number | null;
  provenance: string;
  method: string | null;
  instrument_name: string | null;
  measured_at: string | null;
  created_at: string;
};

function readCandidateCount(result: AnalysisResultRecord | undefined) {
  if (!result) return 0;
  if (result.measurements && typeof result.measurements === "object" && !Array.isArray(result.measurements)) {
    const count = Number((result.measurements as Record<string, unknown>).candidateCount);
    if (Number.isFinite(count) && count >= 0) return count;
  }
  return Array.isArray(result.detected_objects) ? result.detected_objects.length : 0;
}

function displayValue(value: number | null, unit: string | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: 5 }) + (unit ? " " + unit : "");
}

export default async function AnalyticsPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const ownerId = user?.id ?? "00000000-0000-0000-0000-000000000000";

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startUtc = todayUtc - 13 * 24 * 60 * 60 * 1000;
  const since = new Date(startUtc).toISOString();
  const until = new Date(todayUtc + 24 * 60 * 60 * 1000).toISOString();

  const [
    observationsResult,
    jobsResult,
    activityJobsResult,
    sensorsResult,
    allObservationsResult,
  ] = await Promise.all([
    supabase
      .from("observations")
      .select("id,title,description,observation_type,image_path,captured_at,uploaded_at,camera_model,exposure_seconds,iso_value")
      .eq("owner_id", ownerId)
      .eq("observation_type", "image")
      .not("image_path", "is", null)
      .order("uploaded_at", { ascending: false })
      .limit(80),
    supabase
      .from("analysis_jobs")
      .select("id,observation_id,analysis_type,status,processing_method,parameters,error_message,started_at,completed_at,created_at")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("analysis_jobs")
      .select("created_at,status")
      .eq("owner_id", ownerId)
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
    supabase
      .from("observations")
      .select("uploaded_at")
      .eq("owner_id", ownerId)
      .gte("uploaded_at", since)
      .lt("uploaded_at", until)
      .order("uploaded_at", { ascending: true })
      .limit(10000),
  ]);

  const observations = observationsResult.data ?? [];
  const jobs = (jobsResult.data ?? []) as AnalysisJob[];
  const observationIds = observations.map((observation) => observation.id);
  const jobIds = jobs.map((job) => job.id);

  const [signedResult, resultsResult, measurementsResult] = await Promise.all([
    observations.length
      ? supabase.storage.from("skytrace-originals").createSignedUrls(
          observations.map((observation) => observation.image_path as string),
          10 * 60
        )
      : Promise.resolve({ data: [], error: null }),
    jobIds.length
      ? supabase
          .from("analysis_results")
          .select("id,job_id,observation_id,result_type,summary,detected_objects,measurements,result_data,created_at")
          .in("job_id", jobIds)
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
    observationIds.length
      ? supabase
          .from("scientific_measurements")
          .select("id,observation_id,measurement_type,numeric_value,text_value,unit,uncertainty,provenance,method,instrument_name,measured_at,created_at")
          .in("observation_id", observationIds)
          .order("created_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const results = (resultsResult.data ?? []) as AnalysisResultRecord[];
  const measurements = (measurementsResult.data ?? []) as ScientificMeasurement[];
  const observationById = new Map(observations.map((observation) => [observation.id, observation]));
  const resultByJob = new Map(results.map((result) => [result.job_id, result]));
  const signedUrlByPath = new Map(
    (signedResult.data ?? [])
      .filter((item) => Boolean(item.path && item.signedUrl))
      .map((item) => [item.path as string, item.signedUrl as string])
  );

  const analyzerObservations = observations.map((observation) => ({
    id: observation.id,
    title: observation.title,
    description: observation.description,
    imagePath: observation.image_path as string,
    imageUrl: signedUrlByPath.get(observation.image_path as string) ?? null,
    uploadedAt: observation.uploaded_at,
    capturedAt: observation.captured_at,
    cameraModel: observation.camera_model,
    exposureSeconds: observation.exposure_seconds,
    isoValue: observation.iso_value,
  }));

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

  for (const row of allObservationsResult.data ?? []) {
    if (!row.uploaded_at) continue;
    const day = byDay.get(row.uploaded_at.slice(0, 10));
    if (day) day.observations += 1;
  }
  for (const row of activityJobsResult.data ?? []) {
    if (!row.created_at) continue;
    const day = byDay.get(row.created_at.slice(0, 10));
    if (day) day.analyses += 1;
  }
  for (const row of sensorsResult.data ?? []) {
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

  const completedJobs = jobs.filter((job) => job.status === "completed").length;
  const activeJobs = jobs.filter((job) => job.status === "queued" || job.status === "processing").length;
  const failedJobs = jobs.filter((job) => job.status === "failed").length;
  const totalCandidateRegions = results.reduce((sum, result) => sum + readCandidateCount(result), 0);
  const queryErrors = [
    observationsResult.error && "Original observation records",
    jobsResult.error && "Analysis job history",
    activityJobsResult.error && "Analysis activity series",
    resultsResult.error && "Analysis result records",
    measurementsResult.error && "Scientific measurements",
    signedResult.error && "Private original-file links",
    sensorsResult.error && "Environmental readings",
    allObservationsResult.error && "Observation activity",
  ].filter((value): value is string => Boolean(value));

  const metrics: { label: string; value: number | string; detail: string; icon: LucideIcon }[] = [
    {
      label: "Image / FITS records",
      value: observationsResult.error ? "—" : observations.length,
      detail: "Original files available to this account",
      icon: FileImage,
    },
    {
      label: "Saved analysis runs",
      value: jobsResult.error ? "—" : jobs.length,
      detail: completedJobs + " completed · " + failedJobs + " failed",
      icon: ScanSearch,
    },
    {
      label: "Calculated measurements",
      value: measurementsResult.error ? "—" : measurements.length,
      detail: "Linked to loaded image observations",
      icon: Database,
    },
    {
      label: "Candidate regions",
      value: resultsResult.error ? "—" : totalCandidateRegions.toLocaleString(),
      detail: "From saved source-inspection results",
      icon: Activity,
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
        <span className="st-analytics-eyebrow">SKYTRACE / SCIENTIFIC COMPUTATION / ANALYSIS</span>
        <p className="st-analytics-overline">FROM ORIGINAL DATA TO REPRODUCIBLE EVIDENCE</p>
        <h1>Measure the signal.<br /><em>Question the result.</em></h1>
        <p className="st-analytics-description">
          Work from original astronomical observations, estimate image statistics,
          inspect bright-region candidates and preserve every run with its method,
          parameters and calculated measurements.
        </p>
        <div className="st-analytics-window">
          <span>WORKSPACE DATA / LAST 14 DAYS FOR ACTIVITY</span>
          <strong>{windowLabel}</strong>
          <LiveRouteRefresh intervalMs={60000} />
        </div>
      </header>

      {queryErrors.length > 0 && (
        <div className="st-analytics-warning" role="status">
          Some records could not be loaded: {queryErrors.join(", ")}. Unavailable queries are not treated as zero.
        </div>
      )}

      <section className="st-analytics-metrics" aria-label="Scientific analysis metrics">
        <div className="st-analytics-metrics__heading">
          <span className="st-analytics-eyebrow">01 / RESEARCH INVENTORY</span>
          <span>OWNER-SCOPED RECORDS · LIVE DATABASE QUERIES</span>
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

      <SavedObservationAnalyzer observations={analyzerObservations} />

      <section className="st-science-history">
        <div className="st-analytics-section-heading">
          <div>
            <span className="st-analytics-eyebrow">02 / REPRODUCIBILITY REGISTER</span>
            <h2>Analysis <em>history.</em></h2>
            <p>Saved jobs and results linked to the original observation record. A job without a result remains visible as an incomplete record.</p>
          </div>
          <Link href="/archive" className="st-science-text-link">Observation archive <ArrowUpRight size={13}/></Link>
        </div>

        {jobsResult.error || resultsResult.error ? (
          <p className="st-science-history__empty">Analysis history could not be loaded. Check database access and migrations 001–003.</p>
        ) : jobs.length ? (
          <div className="st-science-history__list">
            {jobs.slice(0, 20).map((job) => {
              const result = resultByJob.get(job.id);
              const observation = observationById.get(job.observation_id);
              const count = readCandidateCount(result);
              return (
                <article className="st-science-history__row" key={job.id}>
                  <span className="st-science-history__icon"><ScanSearch size={15}/></span>
                  <div className="st-science-history__main">
                    <div className="st-science-history__title">
                      <strong>{observation?.title ?? "Observation record"}</strong>
                      <span className={"st-science-status st-science-status--" + job.status}>{job.status.replaceAll("_", " ")}</span>
                    </div>
                    <p>{result?.summary || job.error_message || "No result record is attached to this job yet."}</p>
                    <small>{job.processing_method.replaceAll("_", " ")} · {new Date(job.created_at).toLocaleString()}</small>
                  </div>
                  <div className="st-science-history__count">
                    <strong>{result ? count.toLocaleString() : "—"}</strong>
                    <small>{result ? "CANDIDATE REGIONS" : "NO RESULT"}</small>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="st-science-history__empty">No analysis jobs have been saved yet. Run an inspection above to create the first versioned scientific record.</p>
        )}
      </section>

      <section className="st-science-measurements">
        <div className="st-analytics-section-heading">
          <div>
            <span className="st-analytics-eyebrow">03 / CALCULATED QUANTITIES</span>
            <h2>Measurement <em>ledger.</em></h2>
            <p>Values saved with their provenance, method, unit and source observation.</p>
          </div>
        </div>
        {measurementsResult.error ? (
          <p className="st-science-history__empty">Scientific measurements could not be loaded. Confirm migration 003 is applied.</p>
        ) : measurements.length ? (
          <div className="st-science-measurements__table-wrap">
            <table>
              <thead><tr><th>Measurement</th><th>Value</th><th>Source observation</th><th>Provenance</th><th>Method / instrument</th><th>Recorded</th></tr></thead>
              <tbody>
                {measurements.slice(0, 30).map((measurement) => (
                  <tr key={measurement.id}>
                    <td>{measurement.measurement_type.replaceAll("_", " ")}</td>
                    <td>{measurement.numeric_value !== null ? displayValue(measurement.numeric_value, measurement.unit) : measurement.text_value || "—"}</td>
                    <td>{observationById.get(measurement.observation_id)?.title ?? "Observation record"}</td>
                    <td><span className="st-science-provenance">{measurement.provenance.replaceAll("_", " ")}</span></td>
                    <td>{[measurement.method, measurement.instrument_name].filter(Boolean).join(" · ") || "Not supplied"}</td>
                    <td>{new Date(measurement.measured_at || measurement.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="st-science-history__empty">No calculated measurements are recorded yet. Saved image analyses add pixel statistics to this ledger; other measurement types can be added by future calibrated workflows.</p>
        )}
      </section>

      <section className="st-analytics-chart-area">
        <div className="st-analytics-section-heading">
          <div>
            <span className="st-analytics-eyebrow">04 / WORKSPACE ACTIVITY</span>
            <h2>Research through <em>time.</em></h2>
            <p>Daily observation uploads, analysis job creation and the mean of stored temperature readings.</p>
          </div>
        </div>
        <AnalyticsCharts
          data={chartData}
          observationError={Boolean(allObservationsResult.error)}
          jobError={Boolean(activityJobsResult.error)}
          sensorError={Boolean(sensorsResult.error)}
        />
      </section>

      <section className="st-analytics-operational">
        <div className="st-analytics-section-heading">
          <div>
            <span className="st-analytics-eyebrow">05 / PROCESSING STATE</span>
            <h2>Execution <em>status.</em></h2>
            <p>Saved job states are separate from the result contents. A completed job should have a corresponding analysis-result record.</p>
          </div>
        </div>
        <div className="st-analytics-operational__grid">
          <article>
            <span>ANALYSIS JOB STATES / LAST 60</span>
            <div><strong>{jobsResult.error ? "—" : completedJobs}</strong><small>COMPLETED</small></div>
            <div><strong>{jobsResult.error ? "—" : activeJobs}</strong><small>QUEUED OR PROCESSING</small></div>
            <div><strong>{jobsResult.error ? "—" : failedJobs}</strong><small>FAILED</small></div>
            <p>{jobsResult.error ? "Job status data is unavailable." : jobs.length ? "Counts reflect the latest 60 analysis jobs visible to this account." : "No analysis jobs have been registered yet."}</p>
          </article>
          <article>
            <span>ANALYSIS METHOD / CURRENT WORKBENCH</span>
            <div><strong>1.0.0</strong><small>ALGORITHM VERSION</small></div>
            <div><strong>1,600 px</strong><small>MAXIMUM ANALYSIS DIMENSION</small></div>
            <div><strong>8-connected</strong><small>REGION GROUPING</small></div>
            <p>FITS primary 2D and raster image inspection runs locally in the browser. No original image is uploaded again during analysis.</p>
          </article>
        </div>
      </section>

      <p className="st-analytics-method-note">
        Scientific limits: this workbench estimates image background using the median and robust noise using 1.4826 × median absolute deviation, then groups connected pixels above the selected threshold. FITS BSCALE/BZERO are applied and integer BLANK pixels are excluded. FITS extensions, cubes, WCS, variance planes, instrument calibration, astrometry and calibrated photometry are not implemented. Bright-region candidates are not confirmed astronomical sources.
      </p>
    </main>
  );
}
