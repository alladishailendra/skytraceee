"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle, ArrowUpRight, Check, ChevronDown, Database,
  FlaskConical, Plus, RadioTower, Save, Telescope,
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
        description: description.trim() || null,
        owner_id: user.id,
      });
      if (insertError) throw insertError;
      setName("");
      setLocation("");
      setLatitude("");
      setLongitude("");
      setElevation("");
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
  const [connection, setConnection] = useState("wifi");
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
