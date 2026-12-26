"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle, ArrowUpRight, Check, ChevronDown, Database,
  FlaskConical, ImagePlus, Plus, RadioTower, Save, Telescope, X,
} from "lucide-react";

type StationOption = { id: string; name: string };

function CreationFrame({
  eyebrow,
  title,
  description,
  icon: Icon,
  buttonLabel,
  open,
  setOpen,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  buttonLabel: string;
  open: boolean;
  setOpen: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section className="st-creation">
      <div className="st-creation__intro">
        <span className="st-creation__icon"><Icon size={17} strokeWidth={1.6} /></span>
        <div className="st-creation__copy">
          <span>{eyebrow}</span>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <button
          type="button"
          className="st-creation__toggle"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? "Close" : buttonLabel}
          {open ? <ChevronDown className="is-open" size={15} /> : <Plus size={15} />}
        </button>
      </div>
      {open && <div className="st-creation__body">{children}</div>}
    </section>
  );
}

function FormNotice({ error, success }: { error: string; success: string }) {
  if (!error && !success) return null;
  return (
    <p className={"st-form-notice" + (error ? " is-error" : " is-success")} role="status">
      {error ? <AlertCircle size={14} /> : <Check size={14} />}
      {error || success}
    </p>
  );
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="st-creation-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function SaveButton({ saving, label }: { saving: boolean; label: string }) {
  return (
    <button type="submit" className="st-creation-save" disabled={saving}>
      {saving ? <Save className="st-save-spinner" size={14} /> : <ArrowUpRight size={14} />}
      {saving ? "Saving record…" : label}
    </button>
  );
}

export function ProjectCreation() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!name.trim()) {
      setError("Give this research project a name.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");
      const { error: insertError } = await supabase.from("research_projects").insert({
        name: name.trim(),
        description: description.trim() || null,
        visibility,
        owner_id: user.id,
      });
      if (insertError) throw insertError;
      setName("");
      setDescription("");
      setVisibility("private");
      setSuccess("Research project created. Your account is its owner.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The project could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CreationFrame
      eyebrow="RESEARCH / INITIATIVE"
      title="Start a research project"
      description="Create a workspace for a question, investigation or long-running study."
      icon={FlaskConical}
      buttonLabel="New project"
      open={open}
      setOpen={setOpen}
    >
      <form onSubmit={submit} className="st-creation-form">
        <div className="st-creation-grid">
          <Field label="PROJECT NAME">
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Variable star monitoring" required />
          </Field>
          <Field label="VISIBILITY" hint="Public projects can be visible to other visitors.">
            <select value={visibility} onChange={(event) => setVisibility(event.target.value as "private" | "public")}>
              <option value="private">Private — only you and authorized members</option>
              <option value="public">Public — visible to everyone</option>
            </select>
          </Field>
        </div>
        <Field label="RESEARCH OBJECTIVE" hint="Describe the scientific question or scope.">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={3000} rows={3} placeholder="What are you investigating, and what would count as useful evidence?" />
        </Field>
        <div className="st-creation-actions">
          <FormNotice error={error} success={success} />
          <SaveButton saving={saving} label="Create research project" />
        </div>
      </form>
    </CreationFrame>
  );
}

export function DatasetCreation() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("astronomical_images");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!name.trim()) {
      setError("Give this dataset a name.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");
      const { error: insertError } = await supabase.from("datasets").insert({
        name: name.trim(),
        description: description.trim() || null,
        dataset_type: type,
        visibility,
        owner_id: user.id,
      });
      if (insertError) throw insertError;
      setName("");
      setDescription("");
      setType("astronomical_images");
      setVisibility("private");
      setSuccess("Dataset collection created. Add observation records to it from the research workflow.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The dataset could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CreationFrame
      eyebrow="DATA / COLLECTION"
      title="Create a scientific dataset"
      description="Define a curated collection before attaching observation records or research files."
      icon={Database}
      buttonLabel="New dataset"
      open={open}
      setOpen={setOpen}
    >
      <form onSubmit={submit} className="st-creation-form">
        <div className="st-creation-grid">
          <Field label="DATASET NAME">
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. M31 photometric observations" required />
          </Field>
          <Field label="DATA TYPE">
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="astronomical_images">Astronomical images</option>
              <option value="photometric">Photometric measurements</option>
              <option value="spectroscopic">Spectroscopic data</option>
              <option value="catalogue">Catalogue records</option>
              <option value="mixed">Mixed research data</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="VISIBILITY">
            <select value={visibility} onChange={(event) => setVisibility(event.target.value as "private" | "public")}>
              <option value="private">Private</option>
              <option value="public">Public</option>
            </select>
          </Field>
        </div>
        <Field label="DATASET DESCRIPTION">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={3000} rows={3} placeholder="Describe the source, scope, selection criteria and intended use." />
        </Field>
        <div className="st-creation-actions">
          <FormNotice error={error} success={success} />
          <SaveButton saving={saving} label="Create dataset" />
        </div>
      </form>
    </CreationFrame>
  );
}

export function ObservatoryCreation() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [elevation, setElevation] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!name.trim()) {
      setError("Give this observatory station a name.");
      return;
    }
    const lat = latitude.trim() ? Number(latitude) : null;
    const lon = longitude.trim() ? Number(longitude) : null;
    const elev = elevation.trim() ? Number(elevation) : null;
    if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
      setError("Latitude must be between −90° and +90°.");
      return;
    }
    if (lon !== null && (!Number.isFinite(lon) || lon < -180 || lon > 180)) {
      setError("Longitude must be between −180° and +180°.");
      return;
    }
    if (elev !== null && (!Number.isFinite(elev) || Math.abs(elev) > 10000)) {
      setError("Enter a valid elevation in metres.");
      return;
    }
    const zone = timezone.trim() || null;
    if (zone) {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: zone });
      } catch {
        setError("Enter a valid IANA timezone, for example Asia/Kolkata.");
        return;
      }
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");
      const { error: insertError } = await supabase.from("observatories").insert({
        name: name.trim(),
        location_name: location.trim() || null,
        latitude: lat,
        longitude: lon,
        elevation_m: elev,
        timezone: zone,
        description: description.trim() || null,
        owner_id: user.id,
      });
      if (insertError) throw insertError;
      setName("");
      setLocation("");
      setLatitude("");
      setLongitude("");
      setElevation("");
      setTimezone("Asia/Kolkata");
      setDescription("");
      setSuccess("Observatory station registered. No hardware connection is implied.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The observatory station could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CreationFrame
      eyebrow="OBSERVATION / SITE"
      title="Register an observatory station"
      description="Record a physical observing site. Coordinates and elevation are optional but recommended."
      icon={RadioTower}
      buttonLabel="Register station"
      open={open}
      setOpen={setOpen}
    >
      <form onSubmit={submit} className="st-creation-form">
        <div className="st-creation-grid">
          <Field label="STATION NAME">
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Campus rooftop observatory" required />
          </Field>
          <Field label="LOCATION NAME">
            <input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={180} placeholder="City, campus or site" />
          </Field>
          <Field label="LATITUDE (DEGREES)">
            <input inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="e.g. 17.45" />
          </Field>
          <Field label="LONGITUDE (DEGREES)">
            <input inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="e.g. 78.36" />
          </Field>
          <Field label="ELEVATION (METRES)">
            <input inputMode="decimal" value={elevation} onChange={(event) => setElevation(event.target.value)} placeholder="Optional" />
          </Field>
          <Field label="TIMEZONE (IANA)" hint="Used for local sunrise, sunset and Moon rise/set times.">
            <input value={timezone} onChange={(event) => setTimezone(event.target.value)} maxLength={80} placeholder="e.g. Asia/Kolkata" />
          </Field>
        </div>
        <Field label="SITE NOTES">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={2} placeholder="Site conditions, access notes or telescope setup." />
        </Field>
        <div className="st-creation-actions">
          <FormNotice error={error} success={success} />
          <SaveButton saving={saving} label="Register station" />
        </div>
      </form>
    </CreationFrame>
  );
}

export function DeviceRegistration({ stations }: { stations: StationOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("telescope");
  const [hardwareId, setHardwareId] = useState("");
  const [firmware, setFirmware] = useState("");
  const [connection, setConnection] = useState("serial");
  const [stationId, setStationId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!name.trim()) {
      setError("Give this instrument a name.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");
      const { error: insertError } = await supabase.from("devices").insert({
        name: name.trim(),
        device_type: type,
        hardware_id: hardwareId.trim() || null,
        firmware_version: firmware.trim() || null,
        connection_type: connection,
        observatory_id: stationId || null,
        owner_id: user.id,
        status: "offline",
      });
      if (insertError) throw insertError;
      setName("");
      setHardwareId("");
      setFirmware("");
      setStationId("");
      setSuccess("Instrument registered with offline status. It will only become online after a real heartbeat is received.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The instrument could not be registered.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CreationFrame
      eyebrow="OBSERVATION / INSTRUMENT"
      title="Register research equipment"
      description="Add telescope, camera, controller or sensor records to your inventory."
      icon={Telescope}
      buttonLabel="Add instrument"
      open={open}
      setOpen={setOpen}
    >
      <form onSubmit={submit} className="st-creation-form">
        <div className="st-creation-grid">
          <Field label="INSTRUMENT NAME">
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Main imaging telescope" required />
          </Field>
          <Field label="DEVICE TYPE">
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="telescope">Telescope</option>
              <option value="camera">Astronomy camera</option>
              <option value="sky_station">Sky station</option>
              <option value="controller">Controller</option>
              <option value="environmental_sensor">Environmental sensor</option>
              <option value="mount">Mount</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="HARDWARE ID" hint="Must be unique if supplied.">
            <input value={hardwareId} onChange={(event) => setHardwareId(event.target.value)} maxLength={120} placeholder="Serial or device identifier" />
          </Field>
          <Field label="FIRMWARE VERSION">
            <input value={firmware} onChange={(event) => setFirmware(event.target.value)} maxLength={80} placeholder="e.g. 1.0.0" />
          </Field>
          <Field label="CONNECTION TYPE">
            <select value={connection} onChange={(event) => setConnection(event.target.value)}>
              <option value="serial">USB Serial</option>
              <option value="wifi">Wi-Fi</option>
              <option value="ethernet">Ethernet</option>
              <option value="bluetooth">Bluetooth</option>
              <option value="other">Other / not configured</option>
            </select>
          </Field>
          <Field label="OBSERVATORY STATION">
            <select value={stationId} onChange={(event) => setStationId(event.target.value)}>
              <option value="">Not assigned</option>
              {stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}
            </select>
          </Field>
        </div>
        <p className="st-device-offline-note">New instruments are created as offline. Registration alone does not establish a hardware connection or start telemetry ingestion.</p>
        <div className="st-creation-actions">
          <FormNotice error={error} success={success} />
          <SaveButton saving={saving} label="Register instrument" />
        </div>
      </form>
    </CreationFrame>
  );
}


export type DatasetManagerOption = {
  id: string;
  name: string;
};

export type ObservationManagerOption = {
  id: string;
  title: string;
  observation_type: string;
  uploaded_at: string;
};

export type DatasetObservationLink = {
  dataset_id: string;
  observation_id: string;
};

export function DatasetObservationManager({
  datasets,
  observations,
  links,
  loadError = "",
}: {
  datasets: DatasetManagerOption[];
  observations: ObservationManagerOption[];
  links: DatasetObservationLink[];
  loadError?: string;
}) {
  const router = useRouter();
  const [datasetId, setDatasetId] = useState(datasets[0]?.id ?? "");
  const [observationId, setObservationId] = useState("");
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState("");
  const [error, setError] = useState(loadError);
  const [success, setSuccess] = useState("");

  const selectedDataset = datasets.find((dataset) => dataset.id === datasetId);
  const attachedIds = new Set(
    links.filter((link) => link.dataset_id === datasetId).map((link) => link.observation_id)
  );
  const availableObservations = observations.filter((observation) => !attachedIds.has(observation.id));
  const attachedObservations = links
    .filter((link) => link.dataset_id === datasetId)
    .map((link) => ({
      id: link.observation_id,
      observation: observations.find((observation) => observation.id === link.observation_id),
    }));

  async function attachObservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!datasetId || !observationId) {
      setError("Choose a dataset and an observation to attach.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");

      const { error: insertError } = await supabase
        .from("dataset_observations")
        .insert({ dataset_id: datasetId, observation_id: observationId });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("This observation is already attached to the selected dataset.");
        }
        throw insertError;
      }

      setObservationId("");
      setSuccess("Observation attached to the dataset. The relationship is stored as a database record.");
      router.refresh();
    } catch (cause) {
      const message = cause && typeof cause === "object" && "message" in cause
        ? String(cause.message)
        : cause instanceof Error ? cause.message : "The observation could not be attached.";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function removeObservation(observationIdToRemove: string) {
    setError("");
    setSuccess("");
    setRemovingId(observationIdToRemove);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");

      const { error: deleteError } = await supabase
        .from("dataset_observations")
        .delete()
        .eq("dataset_id", datasetId)
        .eq("observation_id", observationIdToRemove);

      if (deleteError) throw deleteError;
      setSuccess("Observation removed from this dataset. The original observation record was not deleted.");
      router.refresh();
    } catch (cause) {
      const message = cause && typeof cause === "object" && "message" in cause
        ? String(cause.message)
        : cause instanceof Error ? cause.message : "The observation could not be removed.";
      setError(message);
    } finally {
      setRemovingId("");
    }
  }

  return (
    <section className="st-dataset-manager">
      <div className="st-dataset-manager__heading">
        <div>
          <span>DATA CURATION / OBSERVATION MEMBERSHIP</span>
          <h3>Build the dataset from <em>real observations.</em></h3>
          <p>Attach records already saved in your SKYTRACE archive. Removing a link never deletes the original observation.</p>
        </div>
        <Database size={21} strokeWidth={1.3} />
      </div>

      {loadError && <p className="st-dataset-manager__error" role="alert">{loadError}</p>}

      {!datasets.length ? (
        <div className="st-dataset-manager__empty">
          Create a dataset you own to begin attaching observation records. Shared or public datasets can be viewed, but only their owners can change membership.
        </div>
      ) : (
        <>
          <div className="st-dataset-manager__selector">
            <label>
              <span>SELECT YOUR DATASET</span>
              <select value={datasetId} onChange={(event) => { setDatasetId(event.target.value); setSuccess(""); setError(""); }}>
                {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
              </select>
            </label>
            <div><strong>{attachedObservations.length}</strong><span>ATTACHED RECORDS</span></div>
          </div>

          <form className="st-dataset-manager__form" onSubmit={attachObservation}>
            <label>
              <span>OBSERVATION FROM YOUR ARCHIVE</span>
              <select value={observationId} onChange={(event) => setObservationId(event.target.value)} disabled={!availableObservations.length}>
                <option value="">Choose an observation…</option>
                {availableObservations.map((observation) => (
                  <option key={observation.id} value={observation.id}>
                    {observation.title} · {observation.observation_type} · {new Date(observation.uploaded_at).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={saving || !observationId || !selectedDataset}>
              {saving ? <Save size={14} /> : <Plus size={14} />}
              {saving ? "Attaching…" : "Attach observation"}
            </button>
          </form>

          {!availableObservations.length && observations.length > 0 && (
            <p className="st-dataset-manager__hint">All currently loaded observations are already attached to this dataset.</p>
          )}
          {!observations.length && (
            <p className="st-dataset-manager__hint">No observation records are currently visible to this account. Save an observation first, then return here.</p>
          )}

          <div className="st-dataset-manager__links">
            <div className="st-dataset-manager__links-head">
              <span>DATASET MEMBERSHIP</span>
              <span>{selectedDataset?.name ?? "No dataset selected"}</span>
            </div>
            {attachedObservations.length ? attachedObservations.map(({ id, observation }) => (
              <div className="st-dataset-manager__link" key={id}>
                <span className="st-dataset-manager__link-icon"><ImagePlus size={14} /></span>
                <div>
                  <strong>{observation?.title ?? "Observation record"}</strong>
                  <small>{observation ? observation.observation_type + " · uploaded " + new Date(observation.uploaded_at).toLocaleDateString() : "Linked record is not in the currently loaded observation list"}</small>
                </div>
                <button type="button" onClick={() => void removeObservation(id)} disabled={removingId === id} aria-label={"Remove observation " + (observation?.title ?? id) + " from dataset"}>
                  {removingId === id ? <Save size={13} /> : <X size={14} />}
                  <span>{removingId === id ? "Removing…" : "Remove"}</span>
                </button>
              </div>
            )) : (
              <p className="st-dataset-manager__empty">This dataset has no observation links yet. Attach a record above to begin building the collection.</p>
            )}
          </div>
        </>
      )}

      {(error || success) && (
        <p className={"st-dataset-manager__message" + (error ? " is-error" : " is-success")} role="status">
          {error || success}
        </p>
      )}
    </section>
  );
}


export type ExperimentDatasetOption = {
  id: string;
  name: string;
};

export function MlExperimentCreation({
  datasets,
}: {
  datasets: ExperimentDatasetOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [objective, setObjective] = useState("");
  const [taskType, setTaskType] = useState("classification");
  const [framework, setFramework] = useState("pytorch");
  const [datasetId, setDatasetId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!name.trim()) {
      setError("Give this experiment a name.");
      return;
    }
    if (!objective.trim()) {
      setError("Describe the research objective before registering the experiment.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");

      const { error: insertError } = await supabase.from("ml_experiments").insert({
        owner_id: user.id,
        name: name.trim(),
        description: objective.trim(),
        task_type: taskType,
        framework,
        dataset_id: datasetId || null,
        status: "created",
        configuration: {
          objective: objective.trim(),
          registration_stage: "research_design",
        },
      });
      if (insertError) throw insertError;

      setName("");
      setObjective("");
      setTaskType("classification");
      setFramework("pytorch");
      setDatasetId("");
      setSuccess("Experiment design registered. No training job has been started.");
      router.refresh();
    } catch (cause) {
      const message = cause && typeof cause === "object" && "message" in cause
        ? String(cause.message)
        : cause instanceof Error ? cause.message : "The experiment could not be registered.";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="st-creation st-ml-creation">
      <div className="st-creation__intro">
        <span className="st-creation__icon"><FlaskConical size={17} strokeWidth={1.6} /></span>
        <div className="st-creation__copy">
          <span>MACHINE LEARNING / RESEARCH DESIGN</span>
          <h3>Register an experiment design</h3>
          <p>Record the task, objective, framework and intended dataset before a training pipeline is connected.</p>
        </div>
        <button type="button" className="st-creation__toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Close" : "New experiment"}
          {open ? <ChevronDown className="is-open" size={15} /> : <Plus size={15} />}
        </button>
      </div>

      {open && (
        <form onSubmit={submit} className="st-creation__body st-creation-form">
          <div className="st-creation-grid">
            <Field label="EXPERIMENT NAME">
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required placeholder="e.g. Galaxy morphology classification" />
            </Field>
            <Field label="TASK TYPE">
              <select value={taskType} onChange={(event) => setTaskType(event.target.value)}>
                <option value="classification">Classification</option>
                <option value="object_detection">Object detection</option>
                <option value="segmentation">Segmentation</option>
                <option value="regression">Regression</option>
                <option value="anomaly_detection">Anomaly detection</option>
                <option value="other">Other / exploratory</option>
              </select>
            </Field>
            <Field label="FRAMEWORK">
              <select value={framework} onChange={(event) => setFramework(event.target.value)}>
                <option value="pytorch">PyTorch</option>
                <option value="tensorflow">TensorFlow</option>
                <option value="scikit-learn">scikit-learn</option>
                <option value="other">Other / undecided</option>
              </select>
            </Field>
            <Field label="SOURCE DATASET">
              <select value={datasetId} onChange={(event) => setDatasetId(event.target.value)}>
                <option value="">Not selected yet</option>
                {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="RESEARCH OBJECTIVE" hint="State what the model should investigate and what evidence would support the result.">
            <textarea value={objective} onChange={(event) => setObjective(event.target.value)} maxLength={4000} rows={4} required placeholder="Describe the scientific question, target labels or measurements, intended evaluation and known limitations." />
          </Field>
          <p className="st-ml-creation-note">This creates a research-design record with status “created”. It does not start training, generate metrics, or register a model artifact.</p>
          <div className="st-creation-actions">
            <FormNotice error={error} success={success} />
            <SaveButton saving={saving} label="Register experiment design" />
          </div>
        </form>
      )}
    </section>
  );
}
