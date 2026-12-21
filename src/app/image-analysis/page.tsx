"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Activity, FileImage, ImagePlus, LoaderCircle, RotateCcw, UploadCloud } from "lucide-react";

type Inspection = { width: number; height: number; mean: number; contrast: number; clipped: number; histogram: number[]; bytes: number; type: string };

export default function ImageAnalysisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [error, setError] = useState("");
  const [analysing, setAnalysing] = useState(false);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const sizeLabel = useMemo(() => file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "—", [file]);

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    setInspection(null); setError("");
    if (!selected) return;
    if (!selected.type.startsWith("image/")) { setError("Choose a supported image file."); return; }
    if (selected.size > 25 * 1024 * 1024) { setError("Image must be 25 MB or smaller."); return; }
    setFile(selected);
  }

  function inspectImage(image: HTMLImageElement) {
    setAnalysing(true); setError("");
    try {
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Your browser could not create an image-analysis canvas.");
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const histogram = Array(16).fill(0) as number[];
      let sum = 0; let sumSquares = 0; let clipped = 0; let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const luminance = 0.2126 * pixels[i] + 0.7152 * pixels[i+1] + 0.0722 * pixels[i+2];
        sum += luminance; sumSquares += luminance * luminance;
        histogram[Math.min(15, Math.floor(luminance / 16))]++;
        if (luminance >= 250) clipped++;
        count++;
      }
      const mean = sum / count;
      const contrast = Math.sqrt(Math.max(0, sumSquares / count - mean * mean));
      setInspection({ width: image.naturalWidth, height: image.naturalHeight, mean, contrast, clipped: (clipped / count) * 100, histogram, bytes: file?.size || 0, type: file?.type || "image" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image inspection failed.");
    } finally { setAnalysing(false); }
  }

  function reset() { setFile(null); setInspection(null); setError(""); }

  return <div className="mx-auto max-w-[1450px] space-y-7">
    <header><p className="text-[10px] tracking-[0.2em] text-cyan-200">SKYTRACE / SCIENTIFIC IMAGE WORKBENCH</p><h1 className="mt-3 text-3xl font-light text-white sm:text-4xl">Astronomical Image Analysis</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">Upload a sky image to inspect its dimensions, brightness distribution, contrast and clipped highlights. This first analysis runs locally in your browser; the original image is not uploaded to a server.</p></header>

    <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <div className="space-y-4">
        <label className="flex min-h-[250px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-cyan-200/30 bg-cyan-200/[0.025] p-8 text-center transition hover:border-cyan-200/60 hover:bg-cyan-200/[0.05]">
          <input type="file" accept="image/*" className="sr-only" onChange={selectFile}/>
          <div className="rounded-2xl border border-cyan-200/20 bg-cyan-200/10 p-4 text-cyan-200"><UploadCloud size={28}/></div>
          <h2 className="mt-5 text-lg text-white">Upload astronomical image</h2>
          <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">Click to choose a JPG, PNG, WebP or other browser-supported image · Maximum 25 MB</p>
          <span className="mt-5 rounded-lg bg-cyan-200 px-4 py-2.5 text-xs font-semibold text-slate-950">Choose image</span>
        </label>
        {error && <div role="alert" className="rounded-lg border border-rose-300/20 bg-rose-300/5 p-3 text-xs text-rose-200">{error}</div>}
        {file && <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4"><div className="flex min-w-0 items-center gap-3"><FileImage className="shrink-0 text-cyan-200"/><div className="min-w-0"><p className="truncate text-sm text-white">{file.name}</p><p className="mt-1 text-[10px] text-slate-500">{sizeLabel} · {file.type || "Image"}</p></div></div><button onClick={reset} className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-white" aria-label="Remove image"><RotateCcw size={15}/></button></div>}
      </div>
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#070d18]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><span className="text-[10px] tracking-wider text-slate-400">IMAGE PREVIEW</span>{file && <span className="text-[10px] text-emerald-300">LOCAL FILE</span>}</div>
        <div className="flex min-h-[280px] items-center justify-center p-4">
          {preview ? <img src={preview} alt="Selected astronomical image preview" onLoad={(event)=>inspectImage(event.currentTarget)} className="max-h-[470px] max-w-full rounded-lg object-contain"/> : <div className="text-center text-slate-600"><ImagePlus size={34} className="mx-auto"/><p className="mt-3 text-xs">Your selected image will appear here</p></div>}
        </div>
      </div>
    </section>

    {analysing && <div className="flex items-center gap-2 text-xs text-cyan-200"><LoaderCircle size={14} className="animate-spin"/> Inspecting image pixels…</div>}
    {inspection && <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] tracking-[0.18em] text-cyan-200">COMPUTED IMAGE METRICS</p><h2 className="mt-2 text-xl text-white">Image inspection results</h2></div><span className="rounded-full border border-emerald-200/15 bg-emerald-200/5 px-3 py-1.5 text-[10px] text-emerald-200">Calculated in browser</span></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Resolution",`${inspection.width.toLocaleString()} × ${inspection.height.toLocaleString()}`],["Mean brightness",`${inspection.mean.toFixed(1)} / 255`],["Pixel contrast (σ)",inspection.contrast.toFixed(1)],["Clipped highlights",`${inspection.clipped.toFixed(2)}%`]].map(([label,value])=><div key={label} className="rounded-xl border border-white/10 bg-white/[0.025] p-4"><p className="text-[9px] tracking-wider text-slate-500">{label.toUpperCase()}</p><p className="mt-3 text-2xl font-light text-white">{value}</p></div>)}
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#0a1221] p-5"><div className="flex items-center gap-2 text-sm text-white"><Activity size={15} className="text-cyan-200"/> Luminance histogram</div><p className="mt-1 text-[10px] text-slate-500">Pixel counts grouped into 16 brightness ranges from dark to bright.</p><div className="mt-6 flex h-36 items-end gap-1">{inspection.histogram.map((value,index)=><div key={index} title={`${index*16}–${index*16+15}: ${value} pixels`} className="flex-1 rounded-t-sm bg-cyan-300/70" style={{height:`${Math.max(2,(value/Math.max(...inspection.histogram))*100)}%`}}/>)}</div><div className="mt-2 flex justify-between text-[9px] text-slate-600"><span>0 · Dark</span><span>255 · Bright</span></div></div>
      <div className="rounded-xl border border-amber-200/15 bg-amber-200/[0.035] p-4"><p className="text-xs font-medium text-amber-100">Scientific limitation</p><p className="mt-2 text-xs leading-5 text-slate-400">These measurements describe image pixels only. They do not identify stars, galaxies or transients, and they are not calibrated photometry. Astronomical source detection and plate solving will be added as a separate validated processing pipeline.</p></div>
    </section>}
  </div>;
}
