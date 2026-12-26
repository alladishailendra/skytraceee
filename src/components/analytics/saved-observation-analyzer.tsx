"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, AlertCircle, ArrowDownToLine, CheckCircle2, ChevronDown,
  FileImage, LoaderCircle, ScanSearch, Telescope,
} from "lucide-react";
import { parseFitsPrimaryImage } from "@/lib/astronomy/fits";

const ALGORITHM_VERSION = "skytrace-source-inspection-1.0.0";
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_DIMENSION = 1600;

type Observation = {
  id: string;
  title: string;
  description: string | null;
  imagePath: string;
  imageUrl: string | null;
  uploadedAt: string;
  capturedAt: string | null;
  cameraModel: string | null;
  exposureSeconds: number | null;
  isoValue: number | null;
};

type Candidate = {
  x: number;
  y: number;
  area: number;
  peak: number;
  integratedSignal: number;
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
};

type AnalysisResult = {
  width: number;
  height: number;
  analysedWidth: number;
  analysedHeight: number;
  mean: number;
  backgroundMedian: number;
  robustNoise: number;
  contrast: number;
  threshold: number;
  histogram: number[];
  histogramMin: number;
  histogramMax: number;
  clippedPercent: number | null;
  sampledPixels: number;
  candidateCount: number;
  candidates: Candidate[];
  sourceMetadata: {
    fileName: string;
    format: "FITS" | "Raster";
    bytes: number;
    width: number;
    height: number;
    unit: string | null;
    bitpix: number | null;
    bscale: number | null;
    bzero: number | null;
  };
  sigmaLevel: number;
};

function median(values: number[]) {
  if (!values.length) return 0;
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return values.length % 2
    ? values[middle]
    : (values[middle - 1] + values[middle]) / 2;
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? (bytes / 1024).toFixed(1) + " KB"
    : (bytes / 1024 / 1024).toFixed(2) + " MB";
}

function formatNumber(value: number, digits = 2) {
  return value.toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
}

async function readImagePixels(blob: Blob, fileName: string) {
  const fits = /\.(fits|fit|fts)$/i.test(fileName);

  if (fits) {
    const frame = parseFitsPrimaryImage(await blob.arrayBuffer());
    const scale = Math.min(1, MAX_DIMENSION / Math.max(frame.width, frame.height));
    const width = Math.max(1, Math.round(frame.width * scale));
    const height = Math.max(1, Math.round(frame.height * scale));
    const pixels = new Float64Array(width * height);

    for (let y = 0; y < height; y += 1) {
      const sourceY = Math.min(frame.height - 1, Math.floor(y / scale));
      for (let x = 0; x < width; x += 1) {
        const sourceX = Math.min(frame.width - 1, Math.floor(x / scale));
        pixels[y * width + x] = frame.data[sourceY * frame.width + sourceX];
      }
    }

    return {
      pixels,
      width: frame.width,
      height: frame.height,
      analysedWidth: width,
      analysedHeight: height,
      scale,
      format: "FITS" as const,
      unit: frame.bunit,
      bitpix: frame.bitpix,
      bscale: frame.bscale,
      bzero: frame.bzero,
      clippedCount: null,
    };
  }

  const accepted = ["image/jpeg", "image/png", "image/webp"];
  if (blob.type && !accepted.includes(blob.type)) {
    throw new Error("This archive file is not a supported FITS, JPEG, PNG or WebP image.");
  }

  const bitmap = await createImageBitmap(blob);
  try {
    const originalWidth = bitmap.width;
    const originalHeight = bitmap.height;
    const scale = Math.min(1, MAX_DIMENSION / Math.max(originalWidth, originalHeight));
    const width = Math.max(1, Math.round(originalWidth * scale));
    const height = Math.max(1, Math.round(originalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Your browser could not open an image-analysis canvas.");

    context.drawImage(bitmap, 0, 0, width, height);
    const rgba = context.getImageData(0, 0, width, height).data;
    const pixels = new Float64Array(width * height);
    let clippedCount = 0;

    for (let pixel = 0, offset = 0; pixel < pixels.length; pixel += 1, offset += 4) {
      const luminance = 0.2126 * rgba[offset] + 0.7152 * rgba[offset + 1] + 0.0722 * rgba[offset + 2];
      pixels[pixel] = luminance;
      if (luminance >= 250) clippedCount += 1;
    }

    return {
      pixels,
      width: originalWidth,
      height: originalHeight,
      analysedWidth: width,
      analysedHeight: height,
      scale,
      format: "Raster" as const,
      unit: null,
      bitpix: null,
      bscale: null,
      bzero: null,
      clippedCount,
    };
  } finally {
    bitmap.close();
  }
}

function inspectPixels(input: Awaited<ReturnType<typeof readImagePixels>>, sigmaLevel: number) {
  const { pixels, width, height, analysedWidth, analysedHeight, scale } = input;
  const pixelCount = pixels.length;
  let sum = 0;
  let sumSquares = 0;
  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  let finiteCount = 0;

  for (let index = 0; index < pixelCount; index += 1) {
    const value = pixels[index];
    if (!Number.isFinite(value)) continue;
    finiteCount += 1;
    sum += value;
    sumSquares += value * value;
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }

  if (!finiteCount || !Number.isFinite(minimum) || !Number.isFinite(maximum)) {
    throw new Error("The source image contains no finite pixel values to analyse.");
  }

  const mean = sum / finiteCount;
  const contrast = Math.sqrt(Math.max(0, sumSquares / finiteCount - mean * mean));
  const sampleStep = Math.max(1, Math.floor(pixelCount / 30000));
  const sample: number[] = [];
  for (let index = 0; index < pixelCount; index += sampleStep) {
    if (Number.isFinite(pixels[index])) sample.push(pixels[index]);
  }

  const backgroundMedian = median(sample);
  const deviations = sample.map((value) => Math.abs(value - backgroundMedian));
  const robustNoise = Math.max(
    Number.EPSILON,
    1.4826 * median(deviations)
  );
  const threshold = backgroundMedian + sigmaLevel * robustNoise;
  const range = Math.max(Number.EPSILON, maximum - minimum);
  const histogram = Array.from({ length: 32 }, () => 0);

  for (let index = 0; index < pixelCount; index += 1) {
    const value = pixels[index];
    if (!Number.isFinite(value)) continue;
    const bin = Math.max(0, Math.min(31, Math.floor(((value - minimum) / range) * 32)));
    histogram[bin] += 1;
  }

  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const candidates: Candidate[] = [];
  const neighbours = [
    -analysedWidth - 1, -analysedWidth, -analysedWidth + 1,
    -1, 1,
    analysedWidth - 1, analysedWidth, analysedWidth + 1,
  ];
  const maximumRegionArea = Math.max(80, Math.floor(pixelCount * 0.0015));
  let candidateCount = 0;

  for (let start = 0; start < pixelCount; start += 1) {
    if (visited[start] || !Number.isFinite(pixels[start]) || pixels[start] <= threshold) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;

    let area = 0;
    let weightedX = 0;
    let weightedY = 0;
    let integratedSignal = 0;
    let peak = Number.NEGATIVE_INFINITY;
    let xMin = analysedWidth;
    let yMin = analysedHeight;
    let xMax = 0;
    let yMax = 0;

    while (head < tail) {
      const index = queue[head++];
      const x = index % analysedWidth;
      const y = Math.floor(index / analysedWidth);
      const value = pixels[index];
      const weight = Math.max(0, value - backgroundMedian);

      area += 1;
      integratedSignal += weight;
      weightedX += x * weight;
      weightedY += y * weight;
      peak = Math.max(peak, value);
      xMin = Math.min(xMin, x);
      xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y);
      yMax = Math.max(yMax, y);

      for (const delta of neighbours) {
        const next = index + delta;
        if (next < 0 || next >= pixelCount || visited[next]) continue;
        const nextX = next % analysedWidth;
        if (Math.abs(nextX - x) > 1) continue;
        if (Number.isFinite(pixels[next]) && pixels[next] > threshold) {
          visited[next] = 1;
          queue[tail++] = next;
        }
      }
    }

    if (area >= 3 && area <= maximumRegionArea && integratedSignal > 0) {
      candidateCount += 1;
      candidates.push({
        x: weightedX / integratedSignal / scale,
        y: weightedY / integratedSignal / scale,
        area,
        peak,
        integratedSignal,
        xMin: Math.min(width - 1, Math.round(xMin / scale)),
        yMin: Math.min(height - 1, Math.round(yMin / scale)),
        xMax: Math.min(width - 1, Math.round(xMax / scale)),
        yMax: Math.min(height - 1, Math.round(yMax / scale)),
      });
    }
  }

  candidates.sort((a, b) => b.integratedSignal - a.integratedSignal);
  const clippedPercent = input.clippedCount === null
    ? null
    : (input.clippedCount / pixelCount) * 100;

  return {
    width,
    height,
    analysedWidth,
    analysedHeight,
    mean,
    backgroundMedian,
    robustNoise,
    contrast,
    threshold,
    histogram,
    histogramMin: minimum,
    histogramMax: maximum,
    clippedPercent,
    sampledPixels: finiteCount,
    candidateCount,
    candidates: candidates.slice(0, 100),
    sourceMetadata: {
      fileName: "",
      format: input.format,
      bytes: 0,
      width,
      height,
      unit: input.unit,
      bitpix: input.bitpix,
      bscale: input.bscale,
      bzero: input.bzero,
    },
    sigmaLevel,
  } satisfies AnalysisResult;
}

export function SavedObservationAnalyzer({
  observations,
}: {
  observations: Observation[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(observations[0]?.id ?? "");
  const [sigmaLevel, setSigmaLevel] = useState(4.5);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savedResultId, setSavedResultId] = useState("");
  const selected = observations.find((item) => item.id === selectedId) ?? null;
  const largestHistogramBin = Math.max(1, ...(result?.histogram ?? []));

  function selectObservation(nextId: string) {
    setSelectedId(nextId);
    setResult(null);
    setError("");
    setNotice("");
    setSavedResultId("");
  }

  async function analyseSelected() {
    if (!selected || !selected.imageUrl) {
      setError("The selected observation has no available private original-file link. Refresh the page and try again.");
      return;
    }
    setAnalysing(true);
    setError("");
    setNotice("");
    setResult(null);
    setSavedResultId("");

    try {
      const response = await fetch(selected.imageUrl, { cache: "no-store" });
      if (!response.ok) {
        throw new Error("The private original could not be downloaded. Its signed link may have expired; refresh the page and retry.");
      }
      const blob = await response.blob();
      if (!blob.size || blob.size > MAX_FILE_BYTES) {
        throw new Error("The original file is empty or exceeds the 50 MB browser-analysis limit.");
      }

      const fileName = selected.imagePath.split("/").pop() || "archived-observation";
      const source = await readImagePixels(blob, fileName);
      const inspection = inspectPixels(source, sigmaLevel);
      inspection.sourceMetadata = {
        ...inspection.sourceMetadata,
        fileName,
        bytes: blob.size,
      };
      setResult(inspection);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The archived image could not be analysed.");
    } finally {
      setAnalysing(false);
    }
  }

  async function saveAnalysis() {
    if (!selected || !result || saving || savedResultId) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/analysis/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          observationId: selected.id,
          algorithmVersion: ALGORITHM_VERSION,
          parameters: { sigmaLevel: result.sigmaLevel },
          metrics: {
            analysedWidth: result.analysedWidth,
            analysedHeight: result.analysedHeight,
            sampledPixels: result.sampledPixels,
            mean: result.mean,
            backgroundMedian: result.backgroundMedian,
            robustNoise: result.robustNoise,
            contrast: result.contrast,
            threshold: result.threshold,
            histogram: result.histogram,
            histogramMin: result.histogramMin,
            histogramMax: result.histogramMax,
            clippedPercent: result.clippedPercent,
            candidateCount: result.candidateCount,
          },
          sourceMetadata: result.sourceMetadata,
          candidates: result.candidates,
        }),
      });
      const payload = await response.json() as {
        success?: boolean;
        error?: string;
        resultId?: string;
        candidateCount?: number;
        measurementsSaved?: boolean;
        processingRunSaved?: boolean;
        warning?: string;
      };
      if (!response.ok || !payload.success || !payload.resultId) {
        throw new Error(payload.error || "The scientific analysis could not be saved.");
      }

      setSavedResultId(payload.resultId);
      setNotice(payload.warning || (
        payload.measurementsSaved && payload.processingRunSaved
          ? "Analysis result, calculated measurements and processing provenance saved to this observation's scientific record."
          : "Analysis result saved. One or more supporting scientific records could not be written."
      ));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The analysis record could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="st-science-analyzer">
      <div className="st-science-analyzer__heading">
        <div>
          <span className="st-analytics-eyebrow">01 / IMAGE MEASUREMENT WORKSPACE</span>
          <h2>Analyse an archived <em>observation.</em></h2>
          <p>Load a private original from your observation archive, estimate its background and robust noise, and record connected bright-region candidates for follow-up.</p>
        </div>
        <span className="st-science-analyzer__stamp"><Telescope size={16}/> LOCAL PIXEL PROCESSING</span>
      </div>

      {!observations.length ? (
        <div className="st-science-analyzer__empty">
          <FileImage size={23}/>
          <strong>No image or FITS observations are available yet.</strong>
          <p>Save an original astronomical image in the Observation Archive first. Manual notes cannot be passed through pixel analysis.</p>
          <a href="/archive">Open observation archive <span>↗</span></a>
        </div>
      ) : (
        <>
          <div className="st-science-analyzer__controls">
            <label>
              <span>SELECT AN ARCHIVED IMAGE / FITS RECORD</span>
              <select value={selectedId} onChange={(event) => selectObservation(event.target.value)}>
                {observations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} · {item.imageUrl ? "Original available" : "Original unavailable"}
                  </option>
                ))}
              </select>
            </label>
            <div className="st-science-analyzer__record">
              <span>OBSERVATION METADATA</span>
              <div>
                <strong>{selected?.cameraModel || "Instrument not recorded"}</strong>
                <small>
                  {selected?.capturedAt ? new Date(selected.capturedAt).toLocaleString() : "Capture time not supplied"}
                  {selected?.exposureSeconds !== null && selected?.exposureSeconds !== undefined ? " · " + selected.exposureSeconds + " s" : ""}
                  {selected?.isoValue ? " · ISO " + selected.isoValue : ""}
                </small>
              </div>
            </div>
          </div>

          <div className="st-science-analyzer__action-row">
            <label>
              <span>BRIGHT-REGION THRESHOLD</span>
              <strong>{sigmaLevel.toFixed(1)}σ</strong>
              <input type="range" min="2" max="8" step="0.5" value={sigmaLevel} onChange={(event) => setSigmaLevel(Number(event.target.value))} />
              <small>Estimated median background + selected multiple of robust noise.</small>
            </label>
            <button type="button" onClick={() => void analyseSelected()} disabled={analysing || !selected?.imageUrl}>
              {analysing ? <LoaderCircle size={15} className="st-science-spin"/> : <ScanSearch size={15}/>}
              {analysing ? "ANALYSING ORIGINAL…" : "RUN IMAGE ANALYSIS"}
            </button>
          </div>

          {error && <p className="st-science-message is-error" role="alert"><AlertCircle size={14}/>{error}</p>}
          {notice && <p className="st-science-message is-success" role="status"><CheckCircle2 size={14}/>{notice}</p>}

          {result && (
            <div className="st-science-results">
              <div className="st-science-results__topline">
                <div>
                  <span>ANALYSIS OUTPUT / {result.sourceMetadata.format}</span>
                  <strong>{result.sourceMetadata.fileName}</strong>
                  <small>{result.width.toLocaleString()} × {result.height.toLocaleString()} pixels · {formatBytes(result.sourceMetadata.bytes)} · {result.sampledPixels.toLocaleString()} valid pixels analysed</small>
                </div>
                <span className="st-science-results__version">{ALGORITHM_VERSION}</span>
              </div>

              <div className="st-science-results__metrics">
                <article><span>BACKGROUND MEDIAN</span><strong>{formatNumber(result.backgroundMedian, 3)}</strong><small>{result.sourceMetadata.unit || (result.sourceMetadata.format === "FITS" ? "FITS pixel value" : "display intensity")}</small></article>
                <article><span>ROBUST NOISE (1σ)</span><strong>{formatNumber(result.robustNoise, 3)}</strong><small>1.4826 × median absolute deviation</small></article>
                <article><span>MEAN PIXEL VALUE</span><strong>{formatNumber(result.mean, 3)}</strong><small>{result.sourceMetadata.unit || "pixel intensity"}</small></article>
                <article><span>BRIGHT-REGION CANDIDATES</span><strong>{result.candidateCount.toLocaleString()}</strong><small>Connected components above {result.sigmaLevel.toFixed(1)}σ</small></article>
              </div>

              <div className="st-science-results__plots">
                <div className="st-science-histogram">
                  <div className="st-science-subheading"><span>PIXEL-VALUE DISTRIBUTION</span><small>32 bins · sampled image grid</small></div>
                  <div className="st-science-histogram__bars" aria-label="Pixel value histogram">
                    {result.histogram.map((value, index) => (
                      <span key={index} title={"Bin " + (index + 1) + ": " + value.toLocaleString()} style={{ height: Math.max(2, (value / largestHistogramBin) * 100) + "%" }}/>
                    ))}
                  </div>
                  <div className="st-science-histogram__range"><span>{formatNumber(result.histogramMin, 2)}</span><span>{formatNumber(result.histogramMax, 2)}</span></div>
                </div>
                <div className="st-science-threshold">
                  <div className="st-science-subheading"><span>THRESHOLD INTERPRETATION</span><small>Calculated from this image</small></div>
                  <strong>{formatNumber(result.threshold, 3)}</strong>
                  <p>Pixels above this value are grouped using 8-connected neighbourhoods. The algorithm returns compact bright regions for review; it does not identify stars, galaxies or calibrated flux.</p>
                  {result.clippedPercent !== null && <small>{formatNumber(result.clippedPercent, 2)}% of analysed raster pixels are near white saturation (luminance ≥ 250/255).</small>}
                </div>
              </div>

              <div className="st-science-candidates">
                <div className="st-science-subheading"><span>BRIGHT-REGION CANDIDATES</span><small>{result.candidates.length} displayed · {result.candidateCount} total components</small></div>
                {result.candidates.length ? (
                  <div className="st-science-candidates__table-wrap">
                    <table>
                      <thead><tr><th>#</th><th>Centroid X</th><th>Centroid Y</th><th>Area (px)</th><th>Peak</th><th>Integrated signal</th></tr></thead>
                      <tbody>
                        {result.candidates.slice(0, 25).map((candidate, index) => (
                          <tr key={index}><td>{String(index + 1).padStart(2, "0")}</td><td>{formatNumber(candidate.x, 1)}</td><td>{formatNumber(candidate.y, 1)}</td><td>{candidate.area.toLocaleString()}</td><td>{formatNumber(candidate.peak, 2)}</td><td>{formatNumber(candidate.integratedSignal, 2)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                    {result.candidates.length > 25 && <p>Showing the 25 highest integrated-signal candidate regions. Up to 100 are retained in the saved result.</p>}
                  </div>
                ) : (
                  <p className="st-science-no-candidates">No connected regions passed this threshold. Try a lower sigma value only when that is scientifically appropriate.</p>
                )}
              </div>

              <div className="st-science-results__footer">
                <p>Results are calculated locally in this browser from the selected private original. FITS BSCALE/BZERO are applied by the FITS reader; only the primary 2D image plane is supported. Raster values are display intensities. This is not calibrated photometry, astrometry, or a validated source catalogue.</p>
                <button type="button" onClick={() => void saveAnalysis()} disabled={saving || Boolean(savedResultId)}>
                  {saving ? <LoaderCircle size={14} className="st-science-spin"/> : savedResultId ? <CheckCircle2 size={14}/> : <ArrowDownToLine size={14}/>}
                  {saving ? "SAVING RECORD…" : savedResultId ? "SAVED TO RESEARCH RECORD" : "SAVE SCIENTIFIC RESULT"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
