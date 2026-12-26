"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, LoaderCircle, Minus, Orbit, Plus, Search, Tags, Target } from "lucide-react";

type SolarPlanet = {
  name: string;
  ra: number;
  dec: number;
  retrievedAt: string;
  referenceFrame: string;
  origin: string;
};

type Exoplanet = {
  planetName: string;
  hostName: string;
  ra: number;
  dec: number;
  radiusEarth: number | null;
  massEarth: number | null;
  discoveryMethod: string;
  discoveryYear: number | null;
  distanceParsecs: number | null;
};

type SolarPayload = {
  planets?: SolarPlanet[];
  errors?: Array<{ name: string; error: string }>;
  fetchedAt?: string;
  error?: string;
};

type ExoplanetPayload = {
  planets?: Exoplanet[];
  count?: number;
  error?: string;
};

type CatalogLayer = {
  addSources: (sources: unknown | unknown[]) => void;
  removeAll?: () => void;
  hide?: () => void;
  show?: () => void;
};

type AladinInstance = {
  gotoObject: (target: string, callbacks?: { success?: () => void; error?: (error: unknown) => void }) => void;
  gotoRaDec: (ra: number, dec: number) => void;
  getRaDec: () => [number, number];
  getFoV: () => [number, number];
  setFoV: (fov: number) => void;
  showReticle: (visible: boolean) => void;
  addCatalog: (catalog: CatalogLayer) => void;
  on: (event: string, callback: (payload: { ra?: number; dec?: number }) => void) => void;
};

type AladinGlobal = {
  init: Promise<void>;
  aladin: (element: HTMLElement, options: Record<string, unknown>) => AladinInstance;
  catalog: (options: Record<string, unknown>) => CatalogLayer;
  marker: (ra: number, dec: number, options?: Record<string, unknown>, data?: Record<string, unknown>) => unknown;
  catalogFromSimbad: (
    target: { ra: number; dec: number },
    radius: number,
    options: Record<string, unknown>,
    success?: (catalog: CatalogLayer) => void,
    error?: (reason: unknown) => void
  ) => CatalogLayer;
};

declare global {
  interface Window {
    A?: AladinGlobal;
    __skytraceAladinPromise?: Promise<void>;
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] || character);
}

function fixed(value: number, places = 4) {
  return Number.isFinite(value) ? value.toFixed(places) : "—";
}

export function AladinFinder() {
  const containerRef = useRef<HTMLDivElement>(null);
  const aladinRef = useRef<AladinInstance | null>(null);
  const aladinApiRef = useRef<AladinGlobal | null>(null);
  const solarLayerRef = useRef<CatalogLayer | null>(null);
  const exoplanetLayerRef = useRef<CatalogLayer | null>(null);
  const simbadLayerRef = useRef<CatalogLayer | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [statusMessage, setStatusMessage] = useState("Loading the real sky survey…");
  const [target, setTarget] = useState("TRAPPIST-1");
  const [raInput, setRaInput] = useState("346.6220");
  const [decInput, setDecInput] = useState("-5.0414");
  const [center, setCenter] = useState<[number, number]>([346.6220, -5.0414]);
  const [fov, setFov] = useState(0.7);
  const [finderError, setFinderError] = useState("");
  const [solarPlanets, setSolarPlanets] = useState<SolarPlanet[]>([]);
  const [solarStatus, setSolarStatus] = useState<"loading" | "ready" | "error">("loading");
  const [solarMessage, setSolarMessage] = useState("Retrieving current JPL planet positions…");
  const [solarFetchedAt, setSolarFetchedAt] = useState("");
  const [exoplanets, setExoplanets] = useState<Exoplanet[]>([]);
  const [exoplanetStatus, setExoplanetStatus] = useState("");
  const [exoplanetLoading, setExoplanetLoading] = useState(false);
  const [exoplanetQuery, setExoplanetQuery] = useState("");
  const [simbadStatus, setSimbadStatus] = useState("");

  const refreshSolarPlanets = useCallback(async () => {
    if (!aladinRef.current || !aladinApiRef.current) return;
    setSolarStatus("loading");
    setSolarMessage("Retrieving current geocentric positions from JPL Horizons…");
    try {
      const response = await fetch("/api/sky/solar-system", { cache: "no-store" });
      const payload = await response.json() as SolarPayload;
      if (!response.ok || !Array.isArray(payload.planets) || payload.planets.length === 0) {
        throw new Error(payload.error || "JPL Horizons did not return planet coordinates.");
      }
      const api = aladinApiRef.current;
      const aladin = aladinRef.current;
      setSolarPlanets(payload.planets);
      setSolarFetchedAt(payload.fetchedAt || new Date().toISOString());
      if (!solarLayerRef.current) {
        solarLayerRef.current = api.catalog({
          name: "Solar System · JPL Horizons",
          color: "#f1bd65",
          shape: "circle",
          sourceSize: 11,
          displayLabel: true,
          labelColumn: "name",
          labelColor: "#ffe1a6",
          labelFont: "bold 12px sans-serif",
          onClick: "showPopup",
        });
        aladin.addCatalog(solarLayerRef.current);
      } else {
        solarLayerRef.current.removeAll?.();
        solarLayerRef.current.show?.();
      }
      const sources = payload.planets.map((planet) => api.marker(
        planet.ra,
        planet.dec,
        {
          popupTitle: planet.name,
          popupDesc: [
            "<strong>Live geocentric ephemeris</strong>",
            "RA: " + fixed(planet.ra, 6) + "°",
            "Dec: " + fixed(planet.dec, 6) + "°",
            "Reference frame: " + escapeHtml(planet.referenceFrame),
            "Origin: " + escapeHtml(planet.origin),
            "Retrieved: " + escapeHtml(planet.retrievedAt),
            "<em>Position marker, not a telescope camera image.</em>",
          ].join("<br/>"),
        },
        {
          name: planet.name,
          rightAscension: planet.ra,
          declination: planet.dec,
          source: "NASA/JPL Horizons",
          retrievedAt: planet.retrievedAt,
        }
      ));
      solarLayerRef.current.addSources(sources);
      const partialErrors = payload.errors?.length ? " · " + payload.errors.length + " lookup(s) unavailable" : "";
      setSolarStatus("ready");
      setSolarMessage(payload.planets.length + " current planet positions loaded" + partialErrors);
    } catch (error) {
      setSolarStatus("error");
      setSolarMessage(error instanceof Error ? error.message : "Planet ephemeris unavailable.");
    }
  }, []);

  const findExoplanetsInField = useCallback(async () => {
    const aladin = aladinRef.current;
    const api = aladinApiRef.current;
    if (!aladin || !api) return;
    const [ra, dec] = aladin.getRaDec();
    const currentFov = aladin.getFoV();
    const radius = Math.min(15, Math.max(0.02, Math.hypot(currentFov[0], currentFov[1]) / 2));
    setExoplanetLoading(true);
    setExoplanetStatus("Querying NASA confirmed-planet records for this field…");
    try {
      const params = new URLSearchParams({ ra: String(ra), dec: String(dec), radius: String(radius) });
      const response = await fetch("/api/sky/exoplanets?" + params.toString(), { cache: "no-store" });
      const payload = await response.json() as ExoplanetPayload;
      if (!response.ok) throw new Error(payload.error || "NASA Exoplanet Archive query failed.");
      const results = Array.isArray(payload.planets) ? payload.planets : [];
      setExoplanets(results);
      const hosts = new Map<string, { ra: number; dec: number; planets: Exoplanet[] }>();
      for (const planet of results) {
        const existing = hosts.get(planet.hostName);
        if (existing) existing.planets.push(planet);
        else hosts.set(planet.hostName, { ra: planet.ra, dec: planet.dec, planets: [planet] });
      }
      if (!exoplanetLayerRef.current) {
        exoplanetLayerRef.current = api.catalog({
          name: "Confirmed exoplanet host stars · NASA Exoplanet Archive",
          color: "#82d6e4",
          shape: "diamond",
          sourceSize: 12,
          displayLabel: true,
          labelColumn: "hostName",
          labelColor: "#a9f0f6",
          labelFont: "bold 11px sans-serif",
          onClick: "showPopup",
        });
        aladin.addCatalog(exoplanetLayerRef.current);
      } else {
        exoplanetLayerRef.current.removeAll?.();
        exoplanetLayerRef.current.show?.();
      }
      const sources = Array.from(hosts.entries()).map(([hostName, host]) => api.marker(
        host.ra,
        host.dec,
        {
          popupTitle: hostName + " · confirmed exoplanet host",
          popupDesc: [
            "<strong>Confirmed planets in the NASA Exoplanet Archive</strong>",
            ...host.planets.map((planet) => {
              const facts = [
                planet.radiusEarth === null ? "" : "Radius " + fixed(planet.radiusEarth, 2) + " Earth radii",
                planet.massEarth === null ? "" : "Mass " + fixed(planet.massEarth, 2) + " Earth masses",
                planet.discoveryYear === null ? "" : "Discovered " + planet.discoveryYear,
                planet.discoveryMethod || "",
              ].filter(Boolean).join(" · ");
              return escapeHtml(planet.planetName) + (facts ? " — " + escapeHtml(facts) : "");
            }),
            "<em>Marker identifies the host star, not a resolved image of the planet.</em>",
          ].join("<br/>"),
        },
        {
          hostName,
          planetNames: host.planets.map((planet) => planet.planetName).join(", "),
          ra: host.ra,
          dec: host.dec,
          source: "NASA Exoplanet Archive · PS",
        }
      ));
      exoplanetLayerRef.current.addSources(sources);
      setExoplanetStatus(results.length
        ? results.length + " confirmed planet(s) around " + hosts.size + " host star(s) in this field. Click a marker for details."
        : "No confirmed exoplanet host stars were found inside this field. Try a wider field or another target.");
    } catch (error) {
      setExoplanetStatus(error instanceof Error ? error.message : "Could not load exoplanet catalogue.");
      setExoplanets([]);
    } finally {
      setExoplanetLoading(false);
    }
  }, []);

  const searchConfirmedExoplanets = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = exoplanetQuery.trim();
    if (term.length < 2) {
      setExoplanetStatus("Enter at least two characters, for example TRAPPIST-1 or Kepler-22 b.");
      return;
    }
    const aladin = aladinRef.current;
    const api = aladinApiRef.current;
    if (!aladin || !api) return;

    setExoplanetLoading(true);
    setExoplanetStatus("Searching the full NASA confirmed-planet catalogue…");
    try {
      const response = await fetch("/api/sky/exoplanets?q=" + encodeURIComponent(term), { cache: "no-store" });
      const payload = await response.json() as ExoplanetPayload;
      if (!response.ok) throw new Error(payload.error || "NASA Exoplanet Archive search failed.");
      const results = Array.isArray(payload.planets) ? payload.planets : [];
      setExoplanets(results);

      const hosts = new Map<string, { ra: number; dec: number; planets: Exoplanet[] }>();
      for (const planet of results) {
        const existing = hosts.get(planet.hostName);
        if (existing) existing.planets.push(planet);
        else hosts.set(planet.hostName, { ra: planet.ra, dec: planet.dec, planets: [planet] });
      }
      if (!exoplanetLayerRef.current) {
        exoplanetLayerRef.current = api.catalog({
          name: "Confirmed exoplanet host stars · NASA Exoplanet Archive",
          color: "#82d6e4",
          shape: "diamond",
          sourceSize: 12,
          displayLabel: true,
          labelColumn: "hostName",
          labelColor: "#a9f0f6",
          labelFont: "bold 11px sans-serif",
          onClick: "showPopup",
        });
        aladin.addCatalog(exoplanetLayerRef.current);
      } else {
        exoplanetLayerRef.current.removeAll?.();
        exoplanetLayerRef.current.show?.();
      }
      const sources = Array.from(hosts.entries()).map(([hostName, host]) => api.marker(
        host.ra,
        host.dec,
        {
          popupTitle: hostName + " · confirmed exoplanet host",
          popupDesc: [
            "<strong>Confirmed planets in the NASA Exoplanet Archive</strong>",
            ...host.planets.map((planet) => {
              const facts = [
                planet.radiusEarth === null ? "" : "Radius " + fixed(planet.radiusEarth, 2) + " Earth radii",
                planet.massEarth === null ? "" : "Mass " + fixed(planet.massEarth, 2) + " Earth masses",
                planet.discoveryYear === null ? "" : "Discovered " + planet.discoveryYear,
                planet.discoveryMethod || "",
              ].filter(Boolean).join(" · ");
              return escapeHtml(planet.planetName) + (facts ? " — " + escapeHtml(facts) : "");
            }),
            "<em>Marker identifies the host star, not a resolved image of the planet.</em>",
          ].join("<br/>"),
        },
        {
          hostName,
          planetNames: host.planets.map((planet) => planet.planetName).join(", "),
          ra: host.ra,
          dec: host.dec,
          source: "NASA Exoplanet Archive · PS",
        }
      ));
      exoplanetLayerRef.current.addSources(sources);
      setExoplanetStatus(results.length
        ? results.length + " confirmed catalogue match(es) across " + hosts.size + " host star(s). Select a name below to centre the sky map."
        : "No confirmed planets or host stars matched that search. Try a host such as TRAPPIST-1 or a name such as Kepler-22 b.");
    } catch (error) {
      setExoplanetStatus(error instanceof Error ? error.message : "Could not search the confirmed-planet catalogue.");
      setExoplanets([]);
    } finally {
      setExoplanetLoading(false);
    }
  }, [exoplanetQuery]);

  const labelObjectsInField = useCallback(() => {
    const aladin = aladinRef.current;
    const api = aladinApiRef.current;
    if (!aladin || !api) return;
    const [ra, dec] = aladin.getRaDec();
    const currentFov = aladin.getFoV();
    const radius = Math.min(5, Math.max(0.03, Math.hypot(currentFov[0], currentFov[1]) / 2));
    setSimbadStatus("Loading named astronomical objects around this field…");
    simbadLayerRef.current?.hide?.();
    api.catalogFromSimbad(
      { ra, dec },
      radius,
      {
        name: "SIMBAD named astronomical objects",
        shape: "plus",
        color: "#f0a0ea",
        sourceSize: 7,
        displayLabel: true,
        labelColumn: "main_id",
        labelColor: "#f7c5ef",
        labelFont: "11px sans-serif",
        onClick: "showPopup",
        limit: 250,
      },
      (catalog) => {
        simbadLayerRef.current = catalog;
        aladin.addCatalog(catalog);
        setSimbadStatus("SIMBAD object labels loaded. Click a marker to inspect its catalogue entry.");
      },
      () => setSimbadStatus("SIMBAD could not return labels for this field. The sky survey remains available.")
    );
  }, []);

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
        target: "TRAPPIST-1",
        fov: 0.7,
        cooFrame: "equatorial",
        showCooGridControl: true,
        showSimbadPointerControl: true,
        showCooGrid: true,
      });
      aladinApiRef.current = aladinApi;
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

  useEffect(() => {
    if (status !== "ready") return;
    const initialLoad = window.setTimeout(() => { void refreshSolarPlanets(); }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshSolarPlanets();
    }, 5 * 60 * 1000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [status, refreshSolarPlanets]);

  useEffect(() => {
    if (status !== "ready") return;
    const initialLookup = window.setTimeout(() => { void findExoplanetsInField(); }, 1200);
    return () => window.clearTimeout(initialLookup);
  }, [status, findExoplanetsInField]);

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
      <div className="st-aladin-finder__object-tools">
        <div className="st-aladin-finder__tools-heading">
          <div>
            <strong>IDENTIFY WHAT IS IN THE SKY</strong>
            <small>Load names and planet positions from real astronomical catalogues.</small>
          </div>
          <Tags size={17} />
        </div>
        <div className="st-aladin-finder__tool-buttons">
          <button type="button" onClick={labelObjectsInField} disabled={status !== "ready"}>
            <Tags size={14} /> LABEL OBJECTS IN THIS FIELD
          </button>
          <button type="button" onClick={() => void findExoplanetsInField()} disabled={status !== "ready" || exoplanetLoading}>
            {exoplanetLoading ? <LoaderCircle size={14} className="is-spinning" /> : <Orbit size={14} />}
            FIND CONFIRMED EXOPLANETS HERE
          </button>
          <button type="button" onClick={() => void refreshSolarPlanets()} disabled={status !== "ready" || solarStatus === "loading"}>
            {solarStatus === "loading" ? <LoaderCircle size={14} className="is-spinning" /> : <Orbit size={14} />}
            REFRESH SOLAR-SYSTEM POSITIONS
          </button>
        </div>
        {simbadStatus && <p className="st-aladin-finder__layer-status">{simbadStatus}</p>}

        <div className="st-aladin-finder__planet-panel">
          <div className="st-aladin-finder__panel-head">
            <span><Orbit size={13} /> SOLAR SYSTEM · LIVE EPHEMERIS</span>
            <small>{solarStatus === "ready" ? "JPL HORIZONS" : solarStatus === "loading" ? "UPDATING" : "UNAVAILABLE"}</small>
          </div>
          <p className="st-aladin-finder__panel-note">
            Current geocentric positions. Select a planet to centre the finder on its real sky coordinates.
          </p>
          {solarStatus === "error" && <p className="st-aladin-finder__layer-status is-error">{solarMessage}</p>}
          {solarPlanets.length > 0 ? (
            <div className="st-aladin-finder__planet-list">
              {solarPlanets.map((planet) => (
                <button type="button" key={planet.name} onClick={() => {
                  aladinRef.current?.gotoRaDec(planet.ra, planet.dec);
                  setCenter([planet.ra, planet.dec]);
                  setRaInput(planet.ra.toFixed(4));
                  setDecInput(planet.dec.toFixed(4));
                  setFinderError("");
                }}>
                  <strong>{planet.name}</strong>
                  <span>RA {fixed(planet.ra, 3)}° · Dec {fixed(planet.dec, 3)}°</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="st-aladin-finder__panel-note">{solarMessage}</p>
          )}
          {solarFetchedAt && <small className="st-aladin-finder__updated">Updated {new Date(solarFetchedAt).toLocaleTimeString()} · UTC ephemeris</small>}
        </div>

        <div className="st-aladin-finder__exoplanet-panel">
          <div className="st-aladin-finder__panel-head">
            <span><Target size={13} /> CONFIRMED EXOPLANETS IN CURRENT FIELD</span>
            <small>NASA EXOPLANET ARCHIVE</small>
          </div>
          <form className="st-aladin-finder__exoplanet-search" onSubmit={searchConfirmedExoplanets}>
            <label htmlFor="skytrace-exoplanet-search">SEARCH ALL CONFIRMED EXOPLANETS</label>
            <div>
              <input
                id="skytrace-exoplanet-search"
                value={exoplanetQuery}
                onChange={(event) => setExoplanetQuery(event.target.value)}
                placeholder="Planet or host · e.g. TRAPPIST-1"
              />
              <button type="submit" disabled={status !== "ready" || exoplanetLoading}>
                {exoplanetLoading ? <LoaderCircle size={13} className="is-spinning" /> : <Search size={13} />}
                SEARCH
              </button>
            </div>
          </form>
          {exoplanetStatus ? (
            <>
              <p className="st-aladin-finder__layer-status">{exoplanetStatus}</p>
              {exoplanets.length > 0 && (
                <div className="st-aladin-finder__exoplanet-list">
                  {exoplanets.slice(0, 24).map((planet) => (
                    <button type="button" key={planet.planetName} onClick={() => {
                      aladinRef.current?.gotoRaDec(planet.ra, planet.dec);
                      setCenter([planet.ra, planet.dec]);
                      setRaInput(planet.ra.toFixed(4));
                      setDecInput(planet.dec.toFixed(4));
                    }}>
                      <strong>{planet.planetName}</strong>
                      <span>{planet.hostName}{planet.discoveryYear ? " · " + planet.discoveryYear : ""}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="st-aladin-finder__panel-note">
              Search the visible sky area to list confirmed exoplanets and mark their host stars.
            </p>
          )}
          <p className="st-aladin-finder__panel-note">
            Exoplanets are too distant to appear as separate dots in this optical survey. Their markers identify the stars they orbit; select a marker to see the confirmed planet names.
          </p>
        </div>
      </div>
      <p className="st-aladin-finder__disclaimer">
        <strong>Finder chart, not a live telescope exposure.</strong> This is genuine archival DSS2 survey data from the CDS Aladin service.
        It lets you pan, zoom and locate celestial targets. A real-time optical camera image and physical mount movement require an authorised telescope session or a connected instrument.
      </p>
    </div>
  );
}
