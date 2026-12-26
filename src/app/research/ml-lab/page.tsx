import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  BrainCircuit, Database, FlaskConical, ShieldCheck, Box,
} from "lucide-react";
import { MlExperimentCreation } from "@/components/research/research-creation-forms";

function Status({ value }: { value: string }) {
  return <span className={"st-ml-status st-ml-status--" + value}>{value.replaceAll("_", " ")}</span>;
}

function metricSummary(metrics: unknown) {
  if (!metrics || typeof metrics !== "object" || Array.isArray(metrics)) return [];
  return Object.entries(metrics as Record<string, unknown>)
    .filter(([, value]) => ["string", "number", "boolean"].includes(typeof value))
    .slice(0, 4);
}

function readableDate(value: string | null) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid timestamp" : date.toLocaleString();
}

export default async function MLLabPage() {
  await connection();
  const supabase = await createClient();
  const [experimentsResult, modelsResult, datasetsResult] = await Promise.all([
    supabase
      .from("ml_experiments")
      .select("id,name,description,task_type,framework,status,dataset_id,configuration,metrics,started_at,completed_at,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("ml_models")
      .select("id,name,description,model_type,framework,model_version,storage_path,metrics,is_published,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("datasets")
      .select("id,name")
      .order("name", { ascending: true })
      .limit(200),
  ]);

  const experiments = experimentsResult.data ?? [];
  const models = modelsResult.data ?? [];
  const datasets = datasetsResult.data ?? [];
  const datasetName = new Map(datasets.map((dataset) => [dataset.id, dataset.name]));
  const completed = experiments.filter((item) => item.status === "completed").length;
  const running = experiments.filter((item) => item.status === "running" || item.status === "queued").length;
  const failed = experiments.filter((item) => item.status === "failed").length;
  const published = models.filter((model) => model.is_published).length;
  const errors = [
    experimentsResult.error && "Experiment registry",
    modelsResult.error && "Model registry",
    datasetsResult.error && "Dataset options",
  ].filter((value): value is string => Boolean(value));

  return (
    <main className="st-ml-lab">
      <header className="st-ml-hero">
        <span className="st-ml-eyebrow">SKYTRACE / COMPUTATIONAL ASTROPHYSICS / MODEL RESEARCH</span>
        <p className="st-ml-overline">FROM SCIENTIFIC QUESTION TO COMPUTATIONAL METHOD</p>
        <h1>Train with purpose.<br /><em>Validate with evidence.</em></h1>
        <p className="st-ml-intro">
          Organise machine-learning experiments, connect research datasets and
          preserve model versions with their evaluation evidence. An experiment
          record is not a training run; measured results appear only when a
          real worker writes them.
        </p>
        <div className="st-ml-hero__footer">
          <span>RESEARCH DESIGN / EXPERIMENT REGISTER / MODEL GOVERNANCE</span>
          <span>TRAINING WORKER: NOT CONNECTED</span>
        </div>
      </header>

      {errors.length > 0 && (
        <div className="st-ml-warning" role="status">
          Some registry information could not be loaded: {errors.join(", ")}.
        </div>
      )}

      <section className="st-ml-summary">
        <div className="st-ml-summary__heading">
          <span className="st-ml-eyebrow">01 / RESEARCH REGISTER</span>
          <span>DATABASE RECORDS VISIBLE TO THIS ACCOUNT</span>
        </div>
        <div className="st-ml-metrics">
          <div><strong>{experimentsResult.error ? "—" : experiments.length}</strong><span>EXPERIMENT RECORDS</span></div>
          <div><strong>{experimentsResult.error ? "—" : completed}</strong><span>COMPLETED STATUS</span></div>
          <div><strong>{experimentsResult.error ? "—" : running}</strong><span>QUEUED / RUNNING</span></div>
          <div><strong>{modelsResult.error ? "—" : models.length}</strong><span>REGISTERED MODELS</span></div>
        </div>
      </section>

      <MlExperimentCreation datasets={datasets.map((dataset) => ({ id: dataset.id, name: dataset.name }))} />

      <section className="st-ml-experiments">
        <div className="st-ml-section-head">
          <div>
            <span className="st-ml-eyebrow">02 / EXPERIMENT HISTORY</span>
            <h2>Research <em>designs & runs.</em></h2>
            <p>Each entry is a stored experiment record. Training status and evaluation metrics are only shown when supplied by a connected worker.</p>
          </div>
          <FlaskConical size={23} strokeWidth={1.3} />
        </div>

        {experimentsResult.error ? (
          <p className="st-ml-empty">Experiment records could not be loaded. Check the database connection and account permissions.</p>
        ) : experiments.length === 0 ? (
          <p className="st-ml-empty">No experiment designs have been registered yet. Start with a scientific objective and link a source dataset when one is available.</p>
        ) : (
          <div className="st-ml-experiment-list">
            {experiments.map((experiment, index) => {
              const metrics = metricSummary(experiment.metrics);
              return (
                <article className="st-ml-experiment" key={experiment.id}>
                  <span className="st-ml-experiment__index">{String(index + 1).padStart(2, "0")}</span>
                  <div className="st-ml-experiment__main">
                    <div className="st-ml-experiment__title">
                      <h3>{experiment.name}</h3>
                      <Status value={experiment.status} />
                    </div>
                    <p>{experiment.description || "No research objective was supplied."}</p>
                    <div className="st-ml-experiment__metadata">
                      <span>{experiment.task_type.replaceAll("_", " ").toUpperCase()}</span>
                      <span>{experiment.framework.toUpperCase()}</span>
                      <span>{experiment.dataset_id ? datasetName.get(experiment.dataset_id) || "Dataset not available" : "NO DATASET LINKED"}</span>
                      <span>CREATED {readableDate(experiment.created_at)}</span>
                    </div>
                    {metrics.length > 0 && (
                      <div className="st-ml-metric-values">
                        {metrics.map(([key, value]) => (
                          <div key={key}><span>{key.replaceAll("_", " ")}</span><strong>{String(value)}</strong></div>
                        ))}
                      </div>
                    )}
                    <div className="st-ml-run-times">
                      <span>STARTED: {readableDate(experiment.started_at)}</span>
                      <span>COMPLETED: {readableDate(experiment.completed_at)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="st-ml-models">
        <div className="st-ml-section-head">
          <div>
            <span className="st-ml-eyebrow">03 / VERSIONED ARTIFACTS</span>
            <h2>Model <em>registry.</em></h2>
            <p>Stored model metadata and publication state. Registration alone does not imply an artifact has been evaluated.</p>
          </div>
          <BrainCircuit size={24} strokeWidth={1.3} />
        </div>

        {modelsResult.error ? (
          <p className="st-ml-empty">Model records could not be loaded.</p>
        ) : models.length === 0 ? (
          <p className="st-ml-empty">No models have been registered. A published model should have a stored artifact, reproducible evaluation evidence and a documented version.</p>
        ) : (
          <div className="st-ml-model-list">
            {models.map((model) => {
              const metrics = metricSummary(model.metrics);
              return (
                <article className="st-ml-model" key={model.id}>
                  <span className="st-ml-model__icon"><Box size={17} /></span>
                  <div className="st-ml-model__main">
                    <div className="st-ml-model__title">
                      <h3>{model.name}</h3>
                      <span className={model.is_published ? "is-published" : "is-private"}>{model.is_published ? "PUBLISHED" : "PRIVATE"}</span>
                    </div>
                    <p>{model.description || "No model description supplied."}</p>
                    <div className="st-ml-experiment__metadata">
                      <span>{model.model_type || "TASK NOT SPECIFIED"}</span>
                      <span>{model.framework.toUpperCase()}</span>
                      <span>VERSION {model.model_version || "UNVERSIONED"}</span>
                      <span>{model.storage_path ? "ARTIFACT PATH RECORDED" : "NO ARTIFACT PATH"}</span>
                    </div>
                    {metrics.length > 0 && (
                      <div className="st-ml-metric-values">
                        {metrics.map(([key, value]) => (
                          <div key={key}><span>{key.replaceAll("_", " ")}</span><strong>{String(value)}</strong></div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div className="st-ml-publication-count"><strong>{modelsResult.error ? "—" : published}</strong><span>MODEL RECORDS CURRENTLY MARKED AS PUBLISHED</span></div>
      </section>

      <section className="st-ml-governance">
        <div className="st-ml-governance__heading">
          <ShieldCheck size={18} />
          <span>04 / SCIENTIFIC MODEL GOVERNANCE</span>
        </div>
        <div className="st-ml-governance__grid">
          <div><strong>Dataset provenance</strong><p>Keep the source, licensing, selection criteria and preprocessing steps with the dataset.</p></div>
          <div><strong>Independent evaluation</strong><p>Separate training, validation and test data. Report suitable metrics and uncertainty.</p></div>
          <div><strong>Reproducibility</strong><p>Record framework, model version, configuration, random seeds and software environment.</p></div>
          <div><strong>Publication review</strong><p>Review failure cases, class imbalance, leakage and intended-use limitations before publication.</p></div>
        </div>
        <p className="st-ml-worker-note">
          The current SKYTRACE repository does not include a connected Python
          training worker or artifact-serving pipeline. This workspace manages
          experiment designs and registry metadata; it does not execute model
          training or independently validate registered models.
        </p>
      </section>
    </main>
  );
}
