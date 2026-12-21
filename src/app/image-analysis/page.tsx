"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import {
  Activity, AlertCircle, Aperture, Check, FileImage, Info,
  LoaderCircle, RotateCcw, ScanSearch, SlidersHorizontal, Upload,
} from "lucide-react";
import {
  createFitsPreview,
  parseFitsPrimaryImage,
  type FitsPrimaryImage,
} from "@/lib/astronomy/fits";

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
  clipped: number | null;
  histogram: number[];
  histogramMin: number;
  histogramMax: number;
  bytes: number;
  type: string;
  unit: string | null;
  fits: boolean;
  bitpix: number | null;
  bscale: number | null;
  bzero: number | null;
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

function isFitsFile(fileName: string) {
  return /\.(fits|fit|fts)$/i.test(fileName);
}

export default function ImageAnalysisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [error, setError] = useState("");
  const [analysing, setAnalysing] = useState(false);
  const [fileLoading, setFileLoading] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const [sigmaLevel, setSigmaLevel] = useState(4.5);
  const imageRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const fitsFrameRef = useRef<FitsPrimaryImage | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview("");
      setImageReady(false);
      fitsFrameRef.current = null;
      return;
    }

    if (isFitsFile(file.name)) {
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);
    setImageReady(false);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const sizeLabel = useMemo(() => file ? formatBytes(file.size) : "—", [file]);
  const activeFitsFrame = fitsFrameRef.current;

  async function acceptFile(selected: File | undefined) {
    setInspection(null);
    setError("");
    setPreview("");
    setImageReady(false);
    setFile(null);
    fitsFrameRef.current = null;

    const overlay = overlayRef.current;
    if (overlay) {
      overlay.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);
    }
    if (!selected) return;

    const fits = isFitsFile(selected.name);
    const rasterTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!fits && !rasterTypes.includes(selected.type)) {
      setError("Choose a FITS, JPEG, PNG or WebP image. This workbench reads the primary FITS image HDU.");
      return;
    }
    if (selected.size > 50 * 1024 * 1024) {
      setError("The browser workbench currently supports files up to 50 MB.");
      return;
    }

    if (!fits) {
      setFile(selected);
      return;
    }

    setFileLoading(true);
    try {
      const buffer = await selected.arrayBuffer();
      const frame = parseFitsPrimaryImage(buffer);
      const imagePreview = createFitsPreview(frame);
      fitsFrameRef.current = frame;
      setFile(selected);
      setPreview(imagePreview);
      setImageReady(true);
    } catch (cause) {
      fitsFrameRef.current = null;
      setError(cause instanceof Error ? cause.message : "The FITS image could not be read.");
    } finally {
      setFileLoading(false);
    }
  }

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    void acceptFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function dropFile(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    void acceptFile(event.dataTransfer.files?.[0]);
  }

  function inspectImage() {
    const image = imageRef.current;
    const overlay = overlayRef.current;
    const fitsFrame = fitsFrameRef.current;

    if (!file || !overlay || (!fitsFrame && (!image || !image.naturalWidth || !image.naturalHeight))) {
      setError("The selected image is not ready to inspect.");
      return;
    }

    setAnalysing(true);
    setError("");
    setInspection(null);

    try {
      const originalWidth = fitsFrame?.width ?? image!.naturalWidth;
      const originalHeight = fitsFrame?.height ?? image!.naturalHeight;
      const scale = Math.min(1, 1600 / Math.max(originalWidth, originalHeight));
      const width = Math.max(1, Math.round(originalWidth * scale));
      const height = Math.max(1, Math.round(originalHeight * scale));
      const pixelCount = width * height;
      const luminance = new Float64Array(pixelCount);
      let sum = 0;
      let sumSquares = 0;
      let minValue = Number.POSITIVE_INFINITY;
      let maxValue = Number.NEGATIVE_INFINITY;
      let finiteCount = 0;
      let clipped = 0;

      if (fitsFrame) {
        for (let y = 0; y < height; y++) {
          const sourceY = Math.min(originalHeight - 1, Math.floor(y / scale));
          for (let x = 0; x < width; x++) {
            const sourceX = Math.min(originalWidth - 1, Math.floor(x / scale));
            const value = fitsFrame.data[sourceY * originalWidth + sourceX];
            const index = y * width + x;
            luminance[index] = value;
            if (!Number.isFinite(value)) continue;
            finiteCount++;
            sum += value;
            sumSquares += value * value;
            minValue = Math.min(minValue, value);
            maxValue = Math.max(maxValue, value);
          }
        }
      } else {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Your browser could not create an image-analysis canvas.");

        context.drawImage(image!, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;

        for (let pixel = 0, offset = 0; pixel < pixelCount; pixel++, offset += 4) {
          const value = 0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2];
          luminance[pixel] = value;
          finiteCount++;
          sum += value;
          sumSquares += value * value;
          minValue = Math.min(minValue, value);
          maxValue = Math.max(maxValue, value);
          if (value >= 250) clipped++;
        }
      }

      if (finiteCount === 0 || !Number.isFinite(minValue) || !Number.isFinite(maxValue)) {
        throw new Error("No finite pixel values were available for analysis.");
      }

      const mean = sum / finiteCount;
      const contrast = Math.sqrt(Math.max(0, sumSquares / finiteCount - mean * mean));
      const sampleStep = Math.max(1, Math.floor(pixelCount / 30000));
      const sample: number[] = [];
      for (let index = 0; index < pixelCount; index += sampleStep) {
        const value = luminance[index];
        if (Number.isFinite(value)) sample.push(value);
      }

      const background = median(sample);
      const deviations = sample.map((value) => Math.abs(value - background));
      const noiseFloor = Math.max(Number.EPSILON, Math.abs(background) * 1e-12);
      const noise = Math.max(noiseFloor, 1.4826 * median(deviations));
      const threshold = background + sigmaLevel * noise;
      const range = Math.max(Number.EPSILON, maxValue - minValue);
      const histogram = Array(32).fill(0) as number[];

      for (let index = 0; index < pixelCount; index++) {
        const value = luminance[index];
        if (!Number.isFinite(value)) continue;
        const bin = Math.max(0, Math.min(31, Math.floor(((value - minValue) / range) * 32)));
        histogram[bin]++;
      }

      const visited = new Uint8Array(pixelCount);
      const queue = new Int32Array(pixelCount);
      const candidates: CandidateSource[] = [];
      const maxComponentArea = Math.max(80, Math.floor(pixelCount * 0.0015));
      const neighbours = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];

      for (let start = 0; start < pixelCount; start++) {
        if (visited[start] || !Number.isFinite(luminance[start]) || luminance[start] <= threshold) continue;

        let head = 0;
        let tail = 0;
        queue[tail++] = start;
        visited[start] = 1;

        let area = 0;
        let weightedX = 0;
        let weightedY = 0;
        let integratedSignal = 0;
        let peak = Number.NEGATIVE_INFINITY;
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

          area++;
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
            const nextX = next % width;
            if (Math.abs(nextX - x) > 1) continue;
            if (Number.isFinite(luminance[next]) && luminance[next] > threshold) {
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
        width: originalWidth,
        height: originalHeight,
        mean,
        median: background,
        contrast,
        noise,
        threshold,
        clipped: fitsFrame ? null : (clipped / finiteCount) * 100,
        histogram,
        histogramMin: minValue,
        histogramMax: maxValue,
        bytes: file.size,
        type: fitsFrame ? "FITS primary image" : file.type,
        unit: fitsFrame?.bunit ?? null,
        fits: Boolean(fitsFrame),
        bitpix: fitsFrame?.bitpix ?? null,
        bscale: fitsFrame?.bscale ?? null,
        bzero: fitsFrame?.bzero ?? null,
        sources,
        sourceCount: candidates.length,
        sampledPixels: finiteCount,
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
    fitsFrameRef.current = null;
    if (overlayRef.current) {
      const context = overlayRef.current.getContext("2d");
      context?.clearRect(0, 0, overlayRef.current.width, overlayRef.current.height);
    }
  }

  const largestSignal = Math.max(1, ...(inspection?.histogram ?? []));
  const unitLabel = inspection?.unit ? " " + inspection.unit : "";

  return (
    <div className="st-image-workbench">
      <header className="st-image-heading">
        <div>
          <span className="st-image-eyebrow">SKYTRACE / COMPUTATIONAL ASTRONOMY / 01</span>
          <h1>Image <em>workbench.</em></h1>
          <p>
            Inspect astronomical images locally. Read FITS primary image data,
            estimate the background and robust noise level, and identify
            connected bright-region candidates for further examination.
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
          <input type="file" accept=".fits,.fit,.fts,image/fits,application/fits,image/jpeg,image/png,image/webp" onChange={selectFile} />
          <span className="st-image-dropzone__icon"><Upload size={21} /></span>
          <strong>{fileLoading ? "Reading astronomical image…" : file ? file.name : "Bring an image into the workbench"}</strong>
          <span>{fileLoading ? "Parsing FITS header and preparing a display stretch." : file ? sizeLabel + " · " + (isFitsFile(file.name) ? "FITS" : file.type) : "Drop a FITS, JPEG, PNG or WebP image here, or browse your files."}</span>
          <small>Maximum file size 50 MB · FITS primary 2D image support · No server upload</small>
        </label>
        {file && (
          <div className="st-image-controls">
            <div className="st-image-controls__title"><SlidersHorizontal size={15} /> DETECTION PARAMETERS</div>
            <label htmlFor="source-threshold">Threshold above estimated background <strong>{sigmaLevel.toFixed(1)}σ</strong></label>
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
            <p>Connected pixels above the median background plus the selected multiple of robust noise are grouped into candidate regions.</p>
            <div className="st-image-controls__actions">
              <button type="button" disabled={!imageReady || analysing || fileLoading} onClick={inspectImage}>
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
          {activeFitsFrame && (
            <div className="st-fits-header">
              <span>FITS PRIMARY HDU</span>
              <span>BITPIX {activeFitsFrame.bitpix}</span>
              <span>{activeFitsFrame.width.toLocaleString()} × {activeFitsFrame.height.toLocaleString()}</span>
              <span>{activeFitsFrame.bunit || "BUNIT NOT SPECIFIED"}</span>
              {activeFitsFrame.objectName && <span>OBJECT: {activeFitsFrame.objectName}</span>}
              {activeFitsFrame.dateObserved && <span>DATE-OBS: {activeFitsFrame.dateObserved}</span>}
            </div>
          )}
          <div className="st-image-preview">
            <img
              ref={imageRef}
              src={preview}
              alt="Selected astronomical image preview"
              onLoad={() => setImageReady(true)}
              onError={() => { setError("The browser could not decode this image preview."); setImageReady(false); }}
            />
            <canvas ref={overlayRef} aria-hidden="true" />
            {!inspection && <div className="st-image-preview__hint">{activeFitsFrame ? "DISPLAY STRETCH ONLY · ANALYSIS USES SCALED FITS PIXELS" : "SOURCE OVERLAY WILL APPEAR AFTER INSPECTION"}</div>}
          </div>
          {activeFitsFrame && (
            <p className="st-fits-display-note">
              Preview display uses an asinh stretch between sampled low and high percentiles. It is only a viewing transform; numerical analysis uses the FITS pixel values after BSCALE and BZERO are applied.
            </p>
          )}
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
            <div><span>BACKGROUND ESTIMATE</span><strong>{inspection.median.toPrecision(5)}</strong><small>Median{unitLabel || (inspection.fits ? " · native pixel units" : " grayscale level")}</small></div>
            <div><span>ROBUST NOISE ESTIMATE</span><strong>{inspection.noise.toPrecision(5)}</strong><small>1.4826 × median absolute deviation</small></div>
            <div><span>BRIGHT REGIONS FOUND</span><strong>{inspection.sourceCount.toLocaleString()}</strong><small>Up to 100 shown below</small></div>
          </div>

          {inspection.fits && (
            <div className="st-fits-processing">
              <Info size={14} />
              FITS primary HDU · BITPIX {inspection.bitpix} · BSCALE {inspection.bscale} · BZERO {inspection.bzero} · {inspection.unit || "BUNIT not supplied"}
            </div>
          )}

          <div className="st-image-analysis-grid">
            <section className="st-image-analysis-block">
              <div className="st-image-block-heading"><Activity size={15} /><span>INTENSITY DISTRIBUTION</span></div>
              <div className="st-image-histogram" aria-label="32-bin image intensity histogram">
                {inspection.histogram.map((value, index) => (
                  <span key={index} style={{ height: Math.max(2, (value / largestSignal) * 100) + "%" }} title={"Intensity bin " + index} />
                ))}
              </div>
              <div className="st-image-histogram-axis">
                <span>{inspection.histogramMin.toPrecision(4)} / LOW</span>
                <span>{inspection.histogramMax.toPrecision(4)} / HIGH</span>
              </div>
              <dl className="st-image-facts">
                <div><dt>Mean signal</dt><dd>{inspection.mean.toPrecision(5)}{unitLabel}</dd></div>
                <div><dt>Global contrast (σ)</dt><dd>{inspection.contrast.toPrecision(5)}{unitLabel}</dd></div>
                <div><dt>Clipped highlights</dt><dd>{inspection.clipped === null ? "Not inferred for FITS" : inspection.clipped.toFixed(3) + "%"}</dd></div>
                <div><dt>Detection threshold</dt><dd>{inspection.threshold.toPrecision(5)}{unitLabel}</dd></div>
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
                  <p className="st-source-table-note">Coordinates and region sizes are measured in the resized analysis frame (maximum dimension 1,600 px). These are thresholded image regions, not confirmed astronomical sources.</p>
                </div>
              ) : (
                <div className="st-image-no-sources">No regions met the current threshold and minimum-area criteria. Try lowering the threshold.</div>
              )}
            </section>
          </div>

          <div className="st-image-method-note">
            <strong>Method and limitations</strong>
            <p>
              SKYTRACE estimates background with the median and robust noise
              with 1.4826 × median absolute deviation, then labels connected
              pixels above the selected threshold. FITS values are analysed
              after BSCALE and BZERO are applied; BLANK integer pixels are
              excluded. Only the primary 2D image plane is read: data cubes,
              image extensions, compressed FITS, WCS coordinate transforms,
              variance planes and instrument-specific calibration are not
              implemented yet. Relative region signal is not calibrated flux.
              Candidate regions are not confirmed stars or galaxies and are
              not a substitute for calibrated photometry or source extraction.
              Raster-image values are display-intensity values and may already
              have non-linear tone mapping.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
