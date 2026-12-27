import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, Database, ImagePlus } from "lucide-react";
import {
  DatasetCreation,
  DatasetObservationManager,
} from "@/components/research/research-creation-forms";
import { NasaDatasetDiscovery } from "@/components/research/nasa-dataset-discovery";

export default async function DatasetsPage() {
  await connection();
  const supabase = await createClient();

  const [
    { data: { user } },
    datasetsResult,
    observationsResult,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("datasets")
      .select("id,owner_id,name,description,dataset_type,visibility,metadata,created_at,updated_at")
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase
      .from("observations")
      .select("id,title,observation_type,uploaded_at")
      .order("uploaded_at", { ascending: false })
      .limit(500),
  ]);

  const datasets = datasetsResult.data ?? [];
  const ownedDatasets = datasets.filter((dataset) => dataset.owner_id === user?.id);
  const ownedDatasetIds = ownedDatasets.map((dataset) => dataset.id);

  const linksResult = ownedDatasetIds.length
    ? await supabase
        .from("dataset_observations")
        .select("dataset_id,observation_id")
        .in("dataset_id", ownedDatasetIds)
    : null;

  const links = linksResult?.data ?? [];
  const linkCounts = new Map<string, number>();
  for (const link of links) {
    linkCounts.set(link.dataset_id, (linkCounts.get(link.dataset_id) ?? 0) + 1);
  }

  const privateCount = datasets.filter((dataset) => dataset.visibility === "private").length;
  const publicCount = datasets.filter((dataset) => dataset.visibility === "public").length;
  const totalOwnedLinks = links.length;
  const queryErrors = [
    datasetsResult.error && "Dataset registry",
    observationsResult.error && "Observation archive",
    linksResult?.error && "Dataset membership records",
  ].filter((value): value is string => Boolean(value));

  const observationOptions = (observationsResult.data ?? []).map((observation) => ({
    id: observation.id,
    title: observation.title,
    observation_type: observation.observation_type,
    uploaded_at: observation.uploaded_at,
  }));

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
          <span>{datasets.length} COLLECTIONS VISIBLE TO THIS ACCOUNT</span>
        </div>
      </header>

      {queryErrors.length > 0 && (
        <p className="st-research-query-warning" role="status">
          Some dataset information could not be loaded: {queryErrors.join(", ")}.
        </p>
      )}

      <section className="st-research-metrics">
        <div><strong>{datasets.length}</strong><span>COLLECTIONS</span></div>
        <div><strong>{totalOwnedLinks}</strong><span>ATTACHED OBSERVATION LINKS IN YOUR DATASETS</span></div>
        <div><strong>{privateCount}</strong><span>PRIVATE COLLECTIONS</span></div>
        <div><strong>{publicCount}</strong><span>PUBLIC COLLECTIONS</span></div>
      </section>

      <DatasetCreation />

      <NasaDatasetDiscovery datasets={ownedDatasets.map((dataset) => ({ id: dataset.id, name: dataset.name }))} />

      <section className="st-research-register">
        <div className="st-research-register__heading">
          <div>
            <span className="st-research-eyebrow">01 / CURATED RESEARCH MATERIAL</span>
            <h2>Dataset <em>registry.</em></h2>
            <p>Collections stored in the SKYTRACE database. Membership counts below are calculated from actual dataset-to-observation links, not the legacy counter field.</p>
          </div>
          <Database size={25} strokeWidth={1.2} />
        </div>

        {datasetsResult.error ? (
          <p className="st-research-empty">Dataset records could not be loaded. Check the database connection and account permissions.</p>
        ) : datasets.length === 0 ? (
          <div className="st-research-empty">
            <span>NO DATASETS HAVE BEEN CREATED</span>
            <p>Create a collection with a clear scientific purpose, then attach observation records in the membership workspace below.</p>
            <Link href="/archive" className="st-research-inline-link">Review observation archive <ArrowUpRight size={14} /></Link>
          </div>
        ) : (
          <div className="st-dataset-list">
            {datasets.map((dataset, index) => {
              const ownsDataset = dataset.owner_id === user?.id;
              const attachedCount = ownsDataset ? (linkCounts.get(dataset.id) ?? 0) : null;
              const metadata = dataset.metadata && typeof dataset.metadata === "object" ? dataset.metadata as Record<string, unknown> : {};
              const sourceRecordCount = Array.isArray(metadata.external_records) ? metadata.external_records.length : 0;
              return (
                <article className="st-dataset-row" key={dataset.id}>
                  <span className="st-dataset-row__index">{String(index + 1).padStart(2, "0")}</span>
                  <div className="st-dataset-row__main">
                    <div className="st-dataset-row__title">
                      <h3>{dataset.name}</h3>
                      <span className={"st-dataset-visibility st-dataset-visibility--" + dataset.visibility}>{dataset.visibility}</span>
                      {!ownsDataset && <span className="st-dataset-owner-label">SHARED / VIEW ONLY</span>}
                    </div>
                    <p>{dataset.description || "No dataset description has been added."}</p>
                    <div className="st-dataset-row__meta">
                      <span>{dataset.dataset_type.replaceAll("_", " ").toUpperCase()}</span>
                      <span>{ownsDataset ? attachedCount + " LINKED OBSERVATIONS · " + sourceRecordCount + " EXTERNAL SOURCE RECORDS" : "MEMBERSHIP COUNT NOT AVAILABLE"}</span>
                      <span>UPDATED {new Date(dataset.updated_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="st-dataset-row__count">
                    <strong>{attachedCount === null ? "—" : attachedCount}</strong>
                    <small>{ownsDataset ? "LINKED" : "OWNER ONLY"}</small>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="st-dataset-curation-section">
        <div className="st-research-register__heading">
          <div>
            <span className="st-research-eyebrow">02 / CONNECT THE EVIDENCE</span>
            <h2>Dataset <em>membership.</em></h2>
            <p>Add existing observation records to datasets you own. Each relationship is stored independently, and removing one never deletes the observation.</p>
          </div>
          <ImagePlus size={25} strokeWidth={1.2} />
        </div>
        {linksResult?.error ? (
          <p className="st-research-empty">Dataset membership could not be loaded. Check the database policies and connection.</p>
        ) : (
          <DatasetObservationManager
            datasets={ownedDatasets.map((dataset) => ({ id: dataset.id, name: dataset.name }))}
            observations={observationOptions}
            links={links}
            loadError={observationsResult.error ? "The observation archive could not be loaded; new records cannot be attached right now." : ""}
          />
        )}
      </section>

      <div className="st-dataset-next-step">
        <div><ImagePlus size={19} /><span><strong>Have an image to inspect?</strong><small>Open the local image workbench to examine pixel structure and bright-region candidates.</small></span></div>
        <Link href="/image-analysis">Open image workbench <ArrowUpRight size={14} /></Link>
      </div>
      <p className="st-research-disclaimer">Dataset membership counts are derived from the dataset_observations junction table for datasets owned by this account. Shared dataset membership is not exposed where the current row-level policies do not permit reading those links. Creating a collection does not automatically upload files.</p>
    </main>
  );
}
