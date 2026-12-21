"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import {
  Activity, AlertCircle, Aperture, Check,
  LoaderCircle, RotateCcw, ScanSearch, SlidersHorizontal, Upload,
} from "lucide-react";

type CandidateSource = {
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

type Inspection = {
  width: number;
  height: number;
  mean: number;
  median: number;
  contrast: number;
  noise: number;
  threshold: number;
  clipped: number;
  histogram: number[];
  bytes: number;
  type: string;
  sources: CandidateSource[];
  sourceCount: number;
  sampledPixels: number;
};

function median(values: number[]) {
  if (!values.length) return 0;
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

export default function ImageAnalysisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [error, setError] = useState("");
  const [analysing, setAnalysing] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const [sigmaLevel, setSigmaLevel] = useState(4.5);
  const imageRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!file) {
      setPreview("");
      setImageReady(false);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    setImageReady(false);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const sizeLabel = useMemo(() => file ? formatBytes(file.size) : "—", [file]);

  function acceptFile(selected: File | undefined) {
    setInspection(null);
    setError("");
    const overlay = overlayRef.current;
    if (overlay) {
      overlay.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);
    }
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setFile(null);
      setError("Choose a JPEG, PNG or WebP image. FITS files are not supported in this workbench yet.");
      return;
    }
    if (selected.size > 25 * 1024 * 1024) {
      setFile(null);
      setError("Image must be 25 MB or smaller.");
      return;
    }
    setFile(selected);
  }

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    acceptFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function dropFile(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    acceptFile(event.dataTransfer.files?.[0]);
  }

  function inspectImage() {
    const image = imageRef.current;
    const overlay = overlayRef.current;
    if (!image || !file || !overlay || !image.naturalWidth || !image.naturalHeight) {
      setError("The selected image is not ready to inspect.");
      return;
    }

    setAnalysing(true);
    setError("");
    setInspection(null);

    try {
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Your browser could not create an image-analysis canvas.");

      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const pixelCount = width * height;
      const luminance = new Float32Array(pixelCount);
      const histogram = Array(32).fill(0) as number[];
      let sum = 0;
      let sumSquares = 0;
      let clipped = 0;

      for (let pixel = 0, offset = 0; pixel < pixelCount; pixel++, offset += 4) {
        const value = 0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2];
        luminance[pixel] = value;
        sum += value;
        sumSquares += value * value;
        histogram[Math.min(31, Math.floor(value / 8))] += 1;
        if (value >= 250) clipped += 1;
      }

      const mean = sum / pixelCount;
      const contrast = Math.sqrt(Math.max(0, sumSquares / pixelCount - mean * mean));
      const sampleStep = Math.max(1, Math.floor(pixelCount / 30000));
      const sample: number[] = [];
      for (let index = 0; index < pixelCount; index += sampleStep) {
        sample.push(luminance[index]);
      }
      const background = median([...sample]);
      const deviations = sample.map((value) => Math.abs(value - background));
      const noise = Math.max(0.75, 1.4826 * median(deviations));
      const threshold = Math.min(255, background + sigmaLevel * noise);

      const visited = new Uint8Array(pixelCount);
      const queue = new Int32Array(pixelCount);
      const candidates: CandidateSource[] = [];
      const maxComponentArea = Math.max(80, Math.floor(pixelCount * 0.0015));
      const neighbours = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];

      for (let start = 0; start < pixelCount; start++) {
        if (visited[start] || luminance[start] <= threshold) continue;

        let head = 0;
        let tail = 0;
        queue[tail++] = start;
        visited[start] = 1;

        let area = 0;
        let weightedX = 0;
        let weightedY = 0;
        let integratedSignal = 0;
        let peak = 0;
        let xMin = width;
        let yMin = height;
        let xMax = 0;
        let yMax = 0;

        while (head < tail) {
          const index = queue[head++];
          const x = index % width;
          const y = Math.floor(index / width);
          const value = luminance[index];
          const weight = Math.max(0, value - background);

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
            const nx = next % width;
            if (Math.abs(nx - x) > 1) continue;
            if (luminance[next] > threshold) {
              visited[next] = 1;
              queue[tail++] = next;
            }
          }
        }

        if (area >= 3 && area <= maxComponentArea && integratedSignal > 0) {
          candidates.push({
            x: weightedX / integratedSignal,
            y: weightedY / integratedSignal,
            area,
            peak,
            integratedSignal,
            xMin,
            yMin,
            xMax,
            yMax,
          });
        }
      }

      candidates.sort((a, b) => b.integratedSignal - a.integratedSignal);
      const sources = candidates.slice(0, 100);

      overlay.width = width;
      overlay.height = height;
      const overlayContext = overlay.getContext("2d");
      if (overlayContext) {
        overlayContext.clearRect(0, 0, width, height);
        overlayContext.lineWidth = Math.max(1, width / 1100);
        for (const source of sources) {
          const boxWidth = source.xMax - source.xMin + 1;
          const boxHeight = source.yMax - source.yMin + 1;
          overlayContext.strokeStyle = "rgba(143, 215, 235, 0.9)";
          overlayContext.strokeRect(source.xMin, source.yMin, boxWidth, boxHeight);
          overlayContext.beginPath();
          overlayContext.arc(source.x, source.y, Math.max(4, Math.sqrt(source.area) * 1.8), 0, Math.PI * 2);
          overlayContext.strokeStyle = "rgba(240, 190, 128, 0.95)";
          overlayContext.stroke();
        }
      }

      setInspection({
        width: image.naturalWidth,
        height: image.naturalHeight,
        mean,
        median: background,
        contrast,
        noise,
        threshold,
        clipped: (clipped / pixelCount) * 100,
        histogram,
        bytes: file.size,
        type: file.type,
        sources,
        sourceCount: candidates.length,
        sampledPixels: pixelCount,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image inspection failed.");
    } finally {
      setAnalysing(false);
    }
  }

  function reset() {
    setFile(null);
    setPreview("");
    setInspection(null);
    setError("");
    setImageReady(false);
    if (overlayRef.current) {
      const ctx = overlayRef.current.getContext("2d");
      ctx?.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height);
    }
  }

  const largestSignal = Math.max(1, ...(inspection?.histogram ?? []));

  return (
    <div className="st-image-workbench">
      <header className="st-image-heading">
        <div>
          <span className="st-image-eyebrow">SKYTRACE / COMPUTATIONAL ASTRONOMY / 01</span>
          <h1>Image <em>workbench.</em></h1>
          <p>
            Inspect astronomical images locally. Estimate the background,
            characterize intensity distribution and identify thresholded
            bright regions for further examination.
          </p>
        </div>
        <div className="st-image-heading__stamp">
          <Aperture size={24} strokeWidth={1.3} />
          <span>LOCAL PROCESSING<br />NO SERVER UPLOAD</span>
        </div>
      </header>

      <section className="st-image-input-row">
        <label
          className={"st-image-dropzone" + (file ? " has-file" : "")}
          onDragOver={(event) => event.preventDefault()}
          onDrop={dropFile}
        >
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectFile} />
          <span className="st-image-dropzone__icon"><Upload size={21} /></span>
          <strong>{file ? file.name : "Bring an image into the workbench"}</strong>
          <span>{file ? sizeLabel + " · " + file.type : "Drop a JPEG, PNG or WebP image here, or browse your files."}</span>
          <small>Maximum file size 25 MB · FITS support is not yet available</small>
        </label>
        {file && (
          <div className="st-image-controls">
            <div className="st-image-controls__title"><SlidersHorizontal size={15} /> DETECTION PARAMETERS</div>
            <label htmlFor="source-threshold">Brightness threshold <strong>{sigmaLevel.toFixed(1)}σ</strong></label>
            <input
              id="source-threshold"
              type="range"
              min="2"
              max="8"
              step="0.5"
              value={sigmaLevel}
              onChange={(event) => setSigmaLevel(Number(event.target.value))}
            />
            <div className="st-image-controls__range"><span>2σ · sensitive</span><span>8σ · conservative</span></div>
            <p>Candidate regions are connected pixels above the estimated background threshold.</p>
            <div className="st-image-controls__actions">
              <button type="button" disabled={!imageReady || analysing} onClick={inspectImage}>
                {analysing ? <LoaderCircle size={15} className="st-image-spinner" /> : <ScanSearch size={15} />}
                {analysing ? "Inspecting image" : inspection ? "Re-run inspection" : "Run inspection"}
              </button>
              <button type="button" onClick={reset} aria-label="Remove image"><RotateCcw size={15} /></button>
            </div>
          </div>
        )}
      </section>

      {error && <div className="st-image-error" role="alert"><AlertCircle size={15} /> {error}</div>}

      {preview && (
        <section className="st-image-preview-section">
          <div className="st-image-subheading">
            <div><span className="st-image-eyebrow">INPUT / VISUAL INSPECTION</span><h2>Image field</h2></div>
            <span>{imageReady ? "IMAGE READY" : "DECODING IMAGE"}</span>
          </div>
          <div className="st-image-preview">
            <img
              ref={imageRef}
              src={preview}
              alt="Selected astronomical image preview"
              onLoad={() => setImageReady(true)}
              onError={() => { setError("The browser could not decode this image."); setImageReady(false); }}
            />
            <canvas ref={overlayRef} aria-hidden="true" />
            {!inspection && <div className="st-image-preview__hint">SOURCE OVERLAY WILL APPEAR AFTER INSPECTION</div>}
          </div>
        </section>
      )}

      {inspection && (
        <section className="st-image-results">
          <div className="st-image-subheading">
            <div><span className="st-image-eyebrow">RESULTS / LOCAL PIXEL ANALYSIS</span><h2>Inspection report</h2></div>
            <span><Check size={13} /> ANALYSIS COMPLETE</span>
          </div>

          <div className="st-image-metrics">
            <div><span>IMAGE DIMENSIONS</span><strong>{inspection.width.toLocaleString()} × {inspection.height.toLocaleString()}</strong><small>Original image pixels</small></div>
            <div><span>BACKGROUND ESTIMATE</span><strong>{inspection.median.toFixed(2)}</strong><small>Median grayscale intensity</small></div>
            <div><span>ROBUST NOISE ESTIMATE</span><strong>{inspection.noise.toFixed(2)}</strong><small>1.4826 × median absolute deviation</small></div>
            <div><span>BRIGHT REGIONS FOUND</span><strong>{inspection.sourceCount.toLocaleString()}</strong><small>Up to 100 shown below</small></div>
          </div>

          <div className="st-image-analysis-grid">
            <section className="st-image-analysis-block">
              <div className="st-image-block-heading"><Activity size={15} /><span>INTENSITY DISTRIBUTION</span></div>
              <div className="st-image-histogram" aria-label="32-bin grayscale intensity histogram">
                {inspection.histogram.map((value, index) => (
                  <span key={index} style={{ height: Math.max(2, (value / largestSignal) * 100) + "%" }} title={"Intensity bin " + index} />
                ))}
              </div>
              <div className="st-image-histogram-axis"><span>0 / DARK</span><span>255 / BRIGHT</span></div>
              <dl className="st-image-facts">
                <div><dt>Mean intensity</dt><dd>{inspection.mean.toFixed(2)} / 255</dd></div>
                <div><dt>Global contrast (σ)</dt><dd>{inspection.contrast.toFixed(2)}</dd></div>
                <div><dt>Clipped highlights</dt><dd>{inspection.clipped.toFixed(3)}%</dd></div>
                <div><dt>Detection threshold</dt><dd>{inspection.threshold.toFixed(2)} / 255</dd></div>
              </dl>
            </section>

            <section className="st-image-analysis-block">
              <div className="st-image-block-heading"><ScanSearch size={15} /><span>BRIGHT REGION CANDIDATES</span></div>
              {inspection.sources.length ? (
                <div className="st-source-table-wrap">
                  <table className="st-source-table">
                    <thead><tr><th>Region</th><th>Centroid X / Y</th><th>Area</th><th>Peak / σ</th></tr></thead>
                    <tbody>
                      {inspection.sources.slice(0, 12).map((source, index) => (
                        <tr key={index}>
                          <td>#{String(index + 1).padStart(2, "0")}</td>
                          <td>{source.x.toFixed(1)} / {source.y.toFixed(1)}</td>
                          <td>{source.area} px</td>
                          <td>{((source.peak - inspection.median) / inspection.noise).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="st-source-table-note">Centroids and region sizes are measured in the resized analysis frame ({Math.min(1, 1600 / Math.max(inspection.width, inspection.height)) < 1 ? "maximum dimension 1,600 px" : "native image dimensions"}). These are image regions, not confirmed stars or galaxies.</p>
                </div>
              ) : (
                <div className="st-image-no-sources">No regions met the current threshold and minimum-area criteria. Try lowering the threshold.</div>
              )}
            </section>
          </div>

          <div className="st-image-method-note">
            <strong>Method and limitations</strong>
            <p>
              The workbench converts the image to grayscale luminance, estimates
              background with the median, estimates noise using 1.4826 × MAD,
              then labels connected pixels above the selected threshold.
              Integrated signal is relative pixel intensity, not calibrated flux.
              This analysis does not identify object classes, perform astrometric
              calibration, remove cosmic rays, or calculate scientific magnitudes.
              JPEG/PNG/WebP images may already have nonlinear tone mapping.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
