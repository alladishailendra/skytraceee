"use client";

import { useRef, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  AlertCircle, ArrowUpRight, Check, FileImage, LoaderCircle,
  NotebookPen, Plus, Upload, X,
} from "lucide-react";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  tif: "image/tiff",
  tiff: "image/tiff",
  fits: "application/fits",
  fit: "application/fits",
  fts: "application/fits",
};

function fileContentType(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const allowed = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/tiff",
    "image/fits",
    "application/fits",
  ]);
  if (allowed.has(file.type)) return file.type;
  return MIME_BY_EXTENSION[extension] ?? "";
}

function sanitizeFileName(name: string) {
  return name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-100) || "observation-file";
}

export function ObservationCapture() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"image" | "manual">("image");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [capturedAt, setCapturedAt] = useState("");
  const [cameraModel, setCameraModel] = useState("");
  const [exposure, setExposure] = useState("");
  const [iso, setIso] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    event.target.value = "";
    setError("");
    if (!selected) return;
    if (!fileContentType(selected)) {
      setError("Supported original formats are JPEG, PNG, WebP, TIFF and FITS.");
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError("The private original-image bucket accepts files up to 50 MB.");
      return;
    }
    setFile(selected);
  }

  function validateNumber(raw: string, label: string, min: number, max: number) {
    if (!raw.trim()) return null;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new Error(label + " must be between " + min + " and " + max + ".");
    }
    return value;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!title.trim()) {
      setError("Give this observation a clear title.");
      return;
    }
    if (kind === "image" && !file) {
      setError("Choose an original image or FITS file for this observation.");
      return;
    }

    let lat: number | null;
    let lon: number | null;
    let exposureSeconds: number | null;
    let isoValue: number | null;

    try {
      lat = validateNumber(latitude, "Latitude", -90, 90);
      lon = validateNumber(longitude, "Longitude", -180, 180);
      exposureSeconds = validateNumber(exposure, "Exposure seconds", 0, 86400);
      isoValue = validateNumber(iso, "ISO value", 1, 1048576);
      if ((lat === null) !== (lon === null)) {
        throw new Error("Enter both latitude and longitude, or leave both blank.");
      }
      if (isoValue !== null && !Number.isInteger(isoValue)) {
        throw new Error("ISO value must be a whole number.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the observation metadata.");
      return;
    }

    setSaving(true);
    let uploadedPath: string | null = null;

    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Sign in again.");

      if (kind === "image" && file) {
        const safeName = sanitizeFileName(file.name);
        const dateFolder = new Date().toISOString().slice(0, 10);
        uploadedPath = user.id + "/" + dateFolder + "/" + crypto.randomUUID() + "-" + safeName;
        const { error: uploadError } = await supabase.storage
          .from("skytrace-originals")
          .upload(uploadedPath, file, {
            contentType: fileContentType(file),
            cacheControl: "3600",
            upsert: false,
          });
        if (uploadError) throw uploadError;
      }

      const { error: insertError } = await supabase.from("observations").insert({
        owner_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        observation_type: kind,
        image_path: uploadedPath,
        captured_at: capturedAt ? new Date(capturedAt).toISOString() : null,
        camera_model: cameraModel.trim() || null,
        exposure_seconds: exposureSeconds,
        iso_value: isoValue,
        latitude: lat,
        longitude: lon,
        visibility: "private",
      });

      if (insertError) {
        if (uploadedPath) {
          await supabase.storage.from("skytrace-originals").remove([uploadedPath]);
          uploadedPath = null;
        }
        throw insertError;
      }

      setTitle("");
      setDescription("");
      setFile(null);
      setCapturedAt("");
      setCameraModel("");
      setExposure("");
      setIso("");
      setLatitude("");
      setLongitude("");
      uploadedPath = null;
      setSuccess(kind === "image"
        ? "Observation saved. The original file is stored privately in your SKYTRACE account."
        : "Manual observation note saved privately to your SKYTRACE archive.");
      router.refresh();
    } catch (cause) {
      if (uploadedPath) {
        try {
          const cleanup = createClient();
          await cleanup.storage.from("skytrace-originals").remove([uploadedPath]);
        } catch {
          // Keep the original error visible; a private orphan can be removed later by account cleanup.
        }
      }
      const message = cause && typeof cause === "object" && "message" in cause
        ? String(cause.message)
        : cause instanceof Error ? cause.message : "The observation could not be saved.";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="st-observation-capture">
      <div className="st-observation-capture__intro">
        <span className="st-observation-capture__icon"><NotebookPen size={18} strokeWidth={1.5} /></span>
        <div>
          <span>OBSERVATION / NEW RECORD</span>
          <h2>Keep a record of what you observe.</h2>
          <p>Save an original image with capture metadata or write a manual observation note.</p>
        </div>
        <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          {open ? <X size={15} /> : <Plus size={15} />}
          {open ? "Close" : "New observation"}
        </button>
      </div>

      {open && (
        <form className="st-observation-capture__form" onSubmit={submit}>
          <div className="st-observation-capture__type">
            <button type="button" className={kind === "image" ? "is-active" : ""} onClick={() => { setKind("image"); setError(""); }}>
              <FileImage size={14} /> Image / FITS record
            </button>
            <button type="button" className={kind === "manual" ? "is-active" : ""} onClick={() => { setKind("manual"); setFile(null); setError(""); }}>
              <NotebookPen size={14} /> Manual field note
            </button>
          </div>

          <label className="st-observation-field">
            <span>OBSERVATION TITLE</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required placeholder="e.g. M31 wide-field imaging session" />
          </label>

          {kind === "image" && (
            <div className="st-observation-file">
              <input ref={fileInputRef} type="file" accept=".jpg,.jpeg,.png,.webp,.tif,.tiff,.fits,.fit,.fts,image/jpeg,image/png,image/webp,image/tiff,application/fits" onChange={selectFile} />
              <button type="button" onClick={() => fileInputRef.current?.click()}>
                <Upload size={16} />
                <span>{file ? file.name : "Select original astronomical image"}</span>
                <small>{file ? (file.size / 1024 / 1024).toFixed(2) + " MB · " + (fileContentType(file) || "Unknown format") : "JPEG · PNG · WebP · TIFF · FITS · 50 MB maximum"}</small>
              </button>
              {file && <button type="button" className="st-observation-file__remove" onClick={() => setFile(null)} aria-label="Remove selected file"><X size={14} /></button>}
            </div>
          )}

          <label className="st-observation-field">
            <span>OBSERVATION DESCRIPTION / FIELD NOTES</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={4} placeholder="Describe the target, method, conditions, result or anything that should remain with this record." />
          </label>

          <div className="st-observation-grid">
            <label className="st-observation-field">
              <span>CAPTURE DATE & TIME</span>
              <input type="datetime-local" value={capturedAt} onChange={(event) => setCapturedAt(event.target.value)} />
            </label>
            {kind === "image" && (
              <label className="st-observation-field">
                <span>CAMERA / INSTRUMENT MODEL</span>
                <input value={cameraModel} onChange={(event) => setCameraModel(event.target.value)} maxLength={120} placeholder="Optional" />
              </label>
            )}
            {kind === "image" && (
              <label className="st-observation-field">
                <span>EXPOSURE (SECONDS)</span>
                <input inputMode="decimal" value={exposure} onChange={(event) => setExposure(event.target.value)} placeholder="Optional" />
              </label>
            )}
            {kind === "image" && (
              <label className="st-observation-field">
                <span>ISO</span>
                <input inputMode="numeric" value={iso} onChange={(event) => setIso(event.target.value)} placeholder="Optional" />
              </label>
            )}
            <label className="st-observation-field">
              <span>LATITUDE (DEGREES)</span>
              <input inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="Optional" />
            </label>
            <label className="st-observation-field">
              <span>LONGITUDE (DEGREES)</span>
              <input inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="Optional" />
            </label>
          </div>

          <div className="st-observation-capture__footer">
            <div>
              <strong>PRIVATE BY DEFAULT</strong>
              <small>Originals are uploaded to a private, owner-scoped storage bucket. No public URL is created.</small>
            </div>
            <button type="submit" disabled={saving || (kind === "image" && !file)}>
              {saving ? <LoaderCircle size={14} className="st-observation-saving" /> : <ArrowUpRight size={14} />}
              {saving ? "Saving observation…" : "Save observation"}
            </button>
          </div>

          {error && <p className="st-observation-form-message is-error" role="alert"><AlertCircle size={14} />{error}</p>}
          {success && <p className="st-observation-form-message is-success" role="status"><Check size={14} />{success}</p>}
        </form>
      )}
    </section>
  );
}
