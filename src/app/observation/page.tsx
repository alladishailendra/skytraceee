import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, Camera, NotebookPen } from "lucide-react";
import { ObservationCapture } from "@/components/archive/observation-capture";

function formatTime(value: string | null) {
  if (!value) return "Capture time not supplied";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid timestamp" : date.toLocaleString();
}

export default async function ObservationPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/auth?next=%2Fobservation");
  }

  const [recordsResult, totalResult] = await Promise.all([
    supabase
      .from("observations")
      .select("id,title,description,observation_type,captured_at,uploaded_at,camera_model,exposure_seconds,iso_value,device_id")
      .order("uploaded_at", { ascending: false })
      .limit(12),
    supabase.from("observations").select("id", { count: "exact", head: true }),
  ]);

  const records = recordsResult.data ?? [];
  const queryError = recordsResult.error || totalResult.error;

  return (
    <main className="st-observation-workspace">
      <header className="st-observation-workspace__hero">
        <span>SKYTRACE / OBSERVATION / SESSION WORKSPACE</span>
        <p>FIELD NOTEBOOK · IMAGE INTAKE · CAPTURE METADATA</p>
        <h1>Record what<br /><em>the telescope sees.</em></h1>
        <p className="st-observation-workspace__intro">
          Create a private image/FITS record or a manual field note. Preserve capture time, instrument metadata and observing conditions with the original observation.
        </p>
        <div><span>{totalResult.count ?? "—"} RECORDS IN YOUR ARCHIVE</span><span>PRIVATE BY DEFAULT</span></div>
      </header>

      {queryError && <p className="st-observation-workspace__warning" role="status">Some observation records could not be loaded. Check the database connection and your account permissions.</p>}

      <section className="st-observation-workspace__capture">
        <div>
          <span>01 / NEW OBSERVATION</span>
          <h2>Begin a capture <em>record.</em></h2>
          <p>Upload an original astronomical image or FITS file, or preserve a manual note when the observing session does not produce a file.</p>
        </div>
        <ObservationCapture />
      </section>

      <section className="st-observation-workspace__recent">
        <div className="st-observation-workspace__section-head">
          <div><span>02 / RECENT ACTIVITY</span><h2>Your latest <em>observations.</em></h2></div>
          <a href="/archive">Open full archive <ArrowUpRight size={14} /></a>
        </div>

        {records.length === 0 ? (
          <div className="st-observation-workspace__empty">
            <Camera size={22} />
            <strong>No observations have been recorded yet.</strong>
            <p>Use the capture form above to create your first image/FITS record or field note.</p>
          </div>
        ) : (
          <div className="st-observation-workspace__list">
            {records.map((record,index) => (
              <article key={record.id}>
                <span className="st-observation-workspace__index">{String(index + 1).padStart(2,"0")}</span>
                <div>
                  <h3>{record.title}</h3>
                  <p>{record.description || "No field notes supplied."}</p>
                  <small>{record.observation_type.toUpperCase()} · CAPTURED {formatTime(record.captured_at)} · UPLOADED {formatTime(record.uploaded_at)}</small>
                  <div className="st-observation-workspace__metadata">
                    {record.camera_model && <span>CAMERA {record.camera_model}</span>}
                    {record.exposure_seconds !== null && <span>EXPOSURE {record.exposure_seconds} S</span>}
                    {record.iso_value !== null && <span>ISO {record.iso_value}</span>}
                    {record.device_id && <span>DEVICE-LINKED</span>}
                  </div>
                </div>
                <span className="st-observation-workspace__kind">{record.observation_type === "manual" ? <NotebookPen size={17} /> : <Camera size={17} />}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="st-observation-workspace__note">Observation records are private by default. The archive stores original files in private storage and displays them through short-lived signed URLs. This page records what was supplied; it does not claim to operate the camera or telescope.</p>
    </main>
  );
}
