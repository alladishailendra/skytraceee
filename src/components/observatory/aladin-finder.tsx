"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, Minus, Plus, Search, Target } from "lucide-react";

type AladinInstance = {
  gotoObject: (target: string, callbacks?: { success?: () => void; error?: (error: unknown) => void }) => void;
  gotoRaDec: (ra: number, dec: number) => void;
  getRaDec: () => [number, number];
  getFoV: () => [number, number];
  setFoV: (fov: number) => void;
  showReticle: (visible: boolean) => void;
  on: (event: string, callback: (payload: { ra?: number; dec?: number }) => void) => void;
};

type AladinGlobal = {
  init: Promise<void>;
  aladin: (element: HTMLElement, options: Record<string, unknown>) => AladinInstance;
};

declare global {
  interface Window {
    A?: AladinGlobal;
    __skytraceAladinPromise?: Promise<void>;
  }
}

function fixed(value: number, places = 4) {
  return Number.isFinite(value) ? value.toFixed(places) : "—";
}

export function AladinFinder() {
  const containerRef = useRef<HTMLDivElement>(null);
  const aladinRef = useRef<AladinInstance | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [statusMessage, setStatusMessage] = useState("Loading the real sky survey…");
  const [target, setTarget] = useState("M51");
  const [raInput, setRaInput] = useState("202.4696");
  const [decInput, setDecInput] = useState("47.1952");
  const [center, setCenter] = useState<[number, number]>([202.4696, 47.1952]);
  const [fov, setFov] = useState(0.7);
  const [finderError, setFinderError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadAladin() {
      if (!window.__skytraceAladinPromise) {
        window.__skytraceAladinPromise = new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js";
          script.async = true;
          script.dataset.skytraceAladin = "true";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("The Aladin Lite sky-survey service could not be loaded."));
          document.head.appendChild(script);
        });
      }

      await window.__skytraceAladinPromise;
      const aladinApi = window.A;
      if (!aladinApi) throw new Error("The sky-survey viewer did not initialise.");
      await aladinApi.init;
      if (cancelled || !containerRef.current || aladinRef.current) return;

      const aladin = aladinApi.aladin(containerRef.current, {
        survey: "P/DSS2/color",
        target: "M51",
        fov: 0.7,
        cooFrame: "equatorial",
        showCooGridControl: true,
        showSimbadPointerControl: true,
        showCooGrid: true,
      });
      aladin.showReticle(true);
      aladinRef.current = aladin;
      aladin.on("positionChanged", (position) => {
        if (typeof position.ra === "number" && typeof position.dec === "number") {
          setCenter([position.ra, position.dec]);
          setRaInput(position.ra.toFixed(4));
          setDecInput(position.dec.toFixed(4));
        }
      });
      aladin.on("zoomChanged", () => {
        const currentFov = aladin.getFoV()[0];
        if (Number.isFinite(currentFov)) setFov(currentFov);
      });
      setStatus("ready");
      setStatusMessage("Survey loaded · drag to pan · scroll to zoom");
    }

    loadAladin().catch((error: unknown) => {
      if (cancelled) return;
      setStatus("error");
      setStatusMessage(error instanceof Error ? error.message : "Could not load the sky survey.");
    });

    return () => {
      cancelled = true;
    };
  }, []);

  function searchTarget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = target.trim();
    if (!trimmed || !aladinRef.current) return;
    setFinderError("");
    aladinRef.current.gotoObject(trimmed, {
      success: () => setFinderError(""),
      error: () => setFinderError("Target not resolved. Try a common name such as M31, M42, M51 or NGC 869."),
    });
  }

  function goToCoordinates(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ra = Number(raInput);
    const dec = Number(decInput);
    if (!Number.isFinite(ra) || ra < 0 || ra >= 360 || !Number.isFinite(dec) || dec < -90 || dec > 90) {
      setFinderError("Enter RA from 0 to less than 360 degrees and Dec from −90 to +90 degrees.");
      return;
    }
    aladinRef.current?.gotoRaDec(ra, dec);
    setFinderError("");
  }

  function changeZoom(direction: 1 | -1) {
    const aladin = aladinRef.current;
    if (!aladin) return;
    const currentFov = aladin.getFoV()[0];
    const nextFov = Math.max(0.003, Math.min(120, currentFov * (direction === 1 ? 0.65 : 1.55)));
    aladin.setFoV(nextFov);
    setFov(nextFov);
  }

  function centerOnCurrent() {
    const aladin = aladinRef.current;
    if (!aladin) return;
    const [ra, dec] = aladin.getRaDec();
    setCenter([ra, dec]);
    setRaInput(ra.toFixed(4));
    setDecInput(dec.toFixed(4));
  }

  return (
    <div className="st-aladin-finder">
      <div className="st-aladin-finder__topline">
        <div className="st-aladin-finder__source">
          <span className="st-aladin-finder__source-dot" />
          <span>REAL SKY SURVEY</span>
          <b>DSS2 COLOUR</b>
        </div>
        <span className={"st-aladin-finder__load-state is-" + status}>{statusMessage}</span>
      </div>

      <div className="st-aladin-finder__viewport">
        <div className="st-aladin-finder__map" ref={containerRef} />
        {status === "loading" && (
          <div className="st-aladin-finder__overlay">
            <Target size={24} />
            <strong>CONNECTING TO SKY SURVEY</strong>
            <span>Retrieving genuine astronomical survey tiles…</span>
          </div>
        )}
        {status === "error" && (
          <div className="st-aladin-finder__overlay is-error">
            <Target size={24} />
            <strong>SKY SURVEY UNAVAILABLE</strong>
            <span>{statusMessage}</span>
            <a href="https://aladin.cds.unistra.fr/AladinLite/" target="_blank" rel="noreferrer">OPEN ALADIN LITE</a>
          </div>
        )}
        <div className="st-aladin-finder__reticle" aria-hidden="true"><i /><span /></div>
        {status === "ready" && (
          <div className="st-aladin-finder__zoom">
            <button type="button" aria-label="Zoom in on finder chart" onClick={() => changeZoom(1)}><Plus size={15} /></button>
            <button type="button" aria-label="Zoom out on finder chart" onClick={() => changeZoom(-1)}><Minus size={15} /></button>
            <button type="button" aria-label="Read current finder chart coordinates" onClick={centerOnCurrent}><Crosshair size={14} /></button>
          </div>
        )}
        <div className="st-aladin-finder__fov">FIELD {fixed(fov, 3)}°</div>
      </div>

      <div className="st-aladin-finder__controls">
        <form onSubmit={searchTarget} className="st-aladin-finder__target-search">
          <label htmlFor="skytrace-finder-target">FIND CELESTIAL TARGET</label>
          <div>
            <input id="skytrace-finder-target" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Object name, e.g. M31" />
            <button type="submit" disabled={status !== "ready"}><Search size={14} /> FIND</button>
          </div>
        </form>
        <form onSubmit={goToCoordinates} className="st-aladin-finder__coordinates">
          <label>FINDER CENTRE · ICRS / J2000 DEGREES</label>
          <div>
            <input aria-label="Right ascension in degrees" value={raInput} onChange={(event) => setRaInput(event.target.value)} inputMode="decimal" />
            <input aria-label="Declination in degrees" value={decInput} onChange={(event) => setDecInput(event.target.value)} inputMode="decimal" />
            <button type="submit" disabled={status !== "ready"}>GO</button>
          </div>
        </form>
      </div>

      {finderError && <p className="st-aladin-finder__error" role="alert">{finderError}</p>}
      <div className="st-aladin-finder__readout">
        <span>RA <strong>{fixed(center[0])}°</strong></span>
        <span>DEC <strong>{fixed(center[1])}°</strong></span>
        <span>FOV <strong>{fixed(fov, 3)}°</strong></span>
      </div>
      <p className="st-aladin-finder__disclaimer">
        <strong>Finder chart, not a live telescope exposure.</strong> This is genuine archival DSS2 survey data from the CDS Aladin service.
        It lets you pan, zoom and locate celestial targets. A real-time optical camera image and physical mount movement require an authorised telescope session or a connected instrument.
      </p>
    </div>
  );
}
