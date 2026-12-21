import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { LucideIcon } from "lucide-react";
import { Archive, Database, FileImage, NotebookPen } from "lucide-react";
import { ArchiveBrowser } from "@/components/archive/archive-browser";
import { ObservationCapture } from "@/components/archive/observation-capture";

export default async function ArchivePage() {
  await connection();
  const supabase = await createClient();
  const [
    recordsResult,
    imagesResult,
    manualResult,
    totalResult,
  ] = await Promise.all([
    supabase
      .from("observations")
      .select("id,title,description,observation_type,uploaded_at,captured_at,visibility,image_path,camera_model,exposure_seconds,iso_value,latitude,longitude")
      .order("uploaded_at", { ascending: false })
      .limit(200),
    supabase.from("observations").select("id", { count: "exact", head: true }).eq("observation_type", "image"),
    supabase.from("observations").select("id", { count: "exact", head: true }).eq("observation_type", "manual"),
    supabase.from("observations").select("id", { count: "exact", head: true }),
  ]);

  const records = recordsResult.data ?? [];
  const imagePaths = records
    .map((record) => record.image_path)
    .filter((path): path is string => Boolean(path));

  const signedResult = imagePaths.length
    ? await supabase.storage.from("skytrace-originals").createSignedUrls(imagePaths, 10 * 60)
    : null;
  const signedUrls = new Map(
    (signedResult?.data ?? [])
      .filter((item) => Boolean(item.path && item.signedUrl))
      .map((item) => [item.path as string, item.signedUrl as string])
  );

  const archiveRecords = records.map((record) => ({
    ...record,
    imageUrl: record.image_path ? signedUrls.get(record.image_path) ?? null : null,
  }));

  const queryErrors = [
    recordsResult.error && "Observation records",
    imagesResult.error && "Image totals",
    manualResult.error && "Manual note totals",
    totalResult.error && "Archive totals",
    signedResult?.error && "Private image previews",
  ].filter((value): value is string => Boolean(value));

  return (
    <main className="st-archive-page">
      <header className="st-archive-hero">
        <span className="st-archive-eyebrow">SKYTRACE / OBSERVATION / PRIVATE RECORDS</span>
        <h1>Every observation<br /><em>has a story.</em></h1>
        <p>
          Preserve original image files, capture conditions and field notes.
          Your archive is the source record that future analysis and datasets
          can build upon.
        </p>
        <div className="st-archive-hero__footer">
          <span>OWNER-SCOPED OBSERVATIONS / PRIVATE ORIGINAL STORAGE</span>
          <span>{totalResult.count ?? "—"} TOTAL RECORDS VISIBLE TO THIS ACCOUNT</span>
        </div>
      </header>

      {queryErrors.length > 0 && (
        <div className="st-archive-query-warning" role="status">
          Some archive information could not be loaded: {queryErrors.join(", ")}.
        </div>
      )}

      <section className="st-archive-metrics">
        <Metric icon={Archive} label="Total observation records" value={totalResult.count ?? 0} />
        <Metric icon={FileImage} label="Image / FITS records" value={imagesResult.count ?? 0} />
        <Metric icon={NotebookPen} label="Manual field notes" value={manualResult.count ?? 0} />
        <Metric icon={Database} label="Records loaded below" value={records.length} />
      </section>

      <ObservationCapture />

      <ArchiveBrowser records={archiveRecords} />

      <p className="st-archive-disclaimer">
        Original files are stored in a private Supabase bucket and displayed
        through short-lived signed links. The archive shows the latest 200
        records visible to your account. Observation records and dataset
        membership are separate database objects.
      </p>
    </main>
  );
}

function Metric({ icon: Icon, label, value }: {
  icon: LucideIcon;
  label: string;
  value: number;
}) {
  return (
    <div className="st-archive-metric">
      <Icon size={16} strokeWidth={1.5} />
      <strong>{value.toLocaleString()}</strong>
      <span>{label}</span>
    </div>
  );
}
