import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, Database, ImagePlus } from "lucide-react";
import { DatasetCreation } from "@/components/research/research-creation-forms";

export default async function DatasetsPage() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("datasets")
    .select("id,name,description,dataset_type,observation_count,visibility,created_at,updated_at")
    .order("updated_at", { ascending: false })
    .limit(100);

  const datasets = data ?? [];
  const totalObservations = datasets.reduce((sum, dataset) => sum + (dataset.observation_count || 0), 0);
  const privateCount = datasets.filter((dataset) => dataset.visibility === "private").length;
  const publicCount = datasets.filter((dataset) => dataset.visibility === "public").length;

  return (
    <main className="st-research-page">
      <header className="st-research-hero">
        <span className="st-research-eyebrow">SKYTRACE / RESEARCH / DATA MANAGEMENT</span>
        <h1>Keep the evidence.<br /><em>Build the record.</em></h1>
        <p>
          Scientific datasets turn individual observations into structured
          material for comparison, analysis and reproducible research.
        </p>
        <div className="st-research-hero__footer">
          <span>DATASET REGISTRY / ACCOUNT-SCOPED RECORDS</span>
          <span>{datasets.length} COLLECTIONS IN VIEW</span>
        </div>
      </header>

      <section className="st-research-metrics">
        <div><strong>{datasets.length}</strong><span>COLLECTIONS</span></div>
        <div><strong>{totalObservations}</strong><span>OBSERVATION ENTRIES</span></div>
        <div><strong>{privateCount}</strong><span>PRIVATE</span></div>
        <div><strong>{publicCount}</strong><span>PUBLIC</span></div>
      </section>

      <DatasetCreation />

      <section className="st-research-register">
        <div className="st-research-register__heading">
          <div>
            <span className="st-research-eyebrow">01 / CURATED RESEARCH MATERIAL</span>
            <h2>Dataset <em>registry.</em></h2>
            <p>Collections stored in the SKYTRACE database. Creating a dataset does not automatically add observations or upload files.</p>
          </div>
          <Database size={25} strokeWidth={1.2} />
        </div>

        {error ? (
          <p className="st-research-empty">Dataset records could not be loaded. Check the database connection and account permissions.</p>
        ) : datasets.length === 0 ? (
          <div className="st-research-empty">
            <span>NO DATASETS HAVE BEEN CREATED</span>
            <p>Create a collection with a clear scientific purpose. You can then use it to organise related observations and research material.</p>
            <Link href="/archive" className="st-research-inline-link">Review observation archive <ArrowUpRight size={14} /></Link>
          </div>
        ) : (
          <div className="st-dataset-list">
            {datasets.map((dataset, index) => (
              <article className="st-dataset-row" key={dataset.id}>
                <span className="st-dataset-row__index">{String(index + 1).padStart(2, "0")}</span>
                <div className="st-dataset-row__main">
                  <div className="st-dataset-row__title">
                    <h3>{dataset.name}</h3>
                    <span className={"st-dataset-visibility st-dataset-visibility--" + dataset.visibility}>{dataset.visibility}</span>
                  </div>
                  <p>{dataset.description || "No dataset description has been added."}</p>
                  <div className="st-dataset-row__meta">
                    <span>{dataset.dataset_type.replaceAll("_", " ").toUpperCase()}</span>
                    <span>{dataset.observation_count} OBSERVATION ENTRIES</span>
                    <span>UPDATED {new Date(dataset.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="st-dataset-row__count">
                  <strong>{dataset.observation_count}</strong>
                  <small>RECORDS</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="st-dataset-next-step">
        <div><ImagePlus size={19} /><span><strong>Have an image to inspect?</strong><small>Open the local image workbench to examine pixel structure and bright-region candidates.</small></span></div>
        <Link href="/image-analysis">Open image workbench <ArrowUpRight size={14} /></Link>
      </div>
      <p className="st-research-disclaimer">Counts reflect dataset records and their stored observation_count field. SKYTRACE does not infer dataset membership from uploads or simulate missing entries.</p>
    </main>
  );
}
