"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Crosshair, LoaderCircle, RefreshCw } from "lucide-react";

type GaiaStar = {
  sourceId: string;
  ra: number | null;
  dec: number | null;
  parallax: number | null;
  parallaxError: number | null;
  properMotionRa: number | null;
  properMotionDec: number | null;
  gMagnitude: number | null;
  bpMagnitude: number | null;
  rpMagnitude: number | null;
  bpRp: number | null;
  ruwe: number | null;
};

type GaiaResponse = {
  success: boolean;
  count: number;
  stars: GaiaStar[];
  query: {
    rightAscension: number;
    declination: number;
    radiusDegrees: number;
    limit: number;
  };
  provenance: {
    catalogue: string;
    provider: string;
    service: string;
    retrievedAt: string;
    coordinateSystem: string;
    magnitudeBand: string;
  };
  error?: string;
};

const center = { ra: 10.6847, dec: 41.2692, radius: 0.1 };

function starColor(bpRp: number | null) {
  if (bpRp === null) return "#a9cbd9";
  if (bpRp < 0.4) return "#8fc9ed";
  if (bpRp < 1) return "#d9e7e8";
  if (bpRp < 1.8) return "#e2c49a";
  return "#dc9c7c";
}

export function GaiaFieldPlot() {
  const [result, setResult] = useState<GaiaResponse | null>(null);
  const [selected, setSelected] = useState<GaiaStar | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        ra: String(center.ra),
        dec: String(center.dec),
        radius: String(center.radius),
        limit: "100",
      });
      const response = await fetch("/api/catalogue/gaia/search?" + params.toString(), {
        cache: "no-store",
      });
      const payload = await response.json() as GaiaResponse;
      if (!response.ok) throw new Error(payload.error || "Gaia DR3 query failed.");
      setResult(payload);
      setSelected(payload.stars[0] ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to retrieve Gaia DR3 data.");
      setResult(null);
      setSelected(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void load();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  const stars = useMemo(() => result?.stars ?? [], [result?.stars]);
  const magnitudes = stars.map((star) => star.gMagnitude).filter((value): value is number => value !== null);
  const minMagnitude = magnitudes.length ? Math.min(...magnitudes) : 0;
  const maxMagnitude = magnitudes.length ? Math.max(...magnitudes) : 1;

  const positions = useMemo(() => {
    const cosine = Math.cos(center.dec * Math.PI / 180);
    return stars.map((star) => {
      const ra = star.ra ?? center.ra;
      const dec = star.dec ?? center.dec;
      const tangentX = (ra - center.ra) * cosine;
      const tangentY = dec - center.dec;
      const x = 50 + (tangentX / center.radius) * 46;
      const y = 50 - (tangentY / center.radius) * 46;
      const mag = star.gMagnitude;
      const brightness = mag === null || maxMagnitude === minMagnitude
        ? 2.4
        : 4.8 - ((mag - minMagnitude) / (maxMagnitude - minMagnitude)) * 3.2;
      return {
        star,
        x: Math.max(3, Math.min(97, x)),
        y: Math.max(4, Math.min(96, y)),
        size: Math.max(1.4, brightness),
        color: starColor(star.bpRp),
      };
    });
  }, [stars, maxMagnitude, minMagnitude]);

  const selectedIsValid = selected && stars.some((star) => star.sourceId === selected.sourceId);
  const selectedStar = selectedIsValid ? selected : null;

  return (
    <section className="st-gaia-field">
      <div className="st-gaia-field__head">
        <div>
          <span className="st-gaia-label"><Crosshair size={13} /> CATALOGUE FIELD / ICRS</span>
          <h3>Andromeda direction <em>· M31</em></h3>
          <p>Foreground stellar sources in a 0.1° field, queried from ESA Gaia Data Release 3.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh Gaia star field">
          {loading ? <LoaderCircle size={14} className="st-gaia-spin" /> : <RefreshCw size={14} />}
          <span>{loading ? "QUERYING" : "REFRESH FIELD"}</span>
        </button>
      </div>

      <div className="st-gaia-field__body">
        <div className="st-gaia-map-wrap">
          <div className="st-gaia-map">
            <span className="st-gaia-map__axis st-gaia-map__axis--top">DECLINATION ↑</span>
            <span className="st-gaia-map__axis st-gaia-map__axis--bottom">RIGHT ASCENSION →</span>
            <span className="st-gaia-map__coordinate st-gaia-map__coordinate--tl">+41° 16′ 09″</span>
            <span className="st-gaia-map__coordinate st-gaia-map__coordinate--br">00h 42m 44s</span>
            <span className="st-gaia-map__reticle st-gaia-map__reticle--outer" />
            <span className="st-gaia-map__reticle st-gaia-map__reticle--inner" />
            <span className="st-gaia-map__cross st-gaia-map__cross--h" />
            <span className="st-gaia-map__cross st-gaia-map__cross--v" />
            {loading && (
              <div className="st-gaia-map__loading"><LoaderCircle size={18} className="st-gaia-spin" /> Querying Gaia DR3</div>
            )}
            {!loading && error && <div className="st-gaia-map__error">{error}</div>}
            {!loading && !error && positions.map(({ star, x, y, size, color }) => (
              <button
                type="button"
                key={star.sourceId}
                className={"st-gaia-point" + (selectedStar?.sourceId === star.sourceId ? " is-selected" : "")}
                style={{ left: x + "%", top: y + "%", width: size * 2 + "px", height: size * 2 + "px", background: color }}
                onClick={() => setSelected(star)}
                title={"Gaia source " + star.sourceId + " · G " + (star.gMagnitude?.toFixed(2) ?? "—")}
                aria-label={"Select Gaia source " + star.sourceId}
              />
            ))}
            {!loading && !error && stars.length === 0 && (
              <div className="st-gaia-map__error">No Gaia sources returned for this field.</div>
            )}
          </div>
          <div className="st-gaia-map-legend">
            <span><i className="st-gaia-legend-dot st-gaia-legend-dot--blue" /> LOW BP−RP</span>
            <span><i className="st-gaia-legend-dot st-gaia-legend-dot--white" /> INTERMEDIATE</span>
            <span><i className="st-gaia-legend-dot st-gaia-legend-dot--amber" /> REDDER BP−RP</span>
            <span>SYMBOL SIZE / G MAGNITUDE</span>
          </div>
        </div>

        <aside className="st-gaia-inspector">
          <div className="st-gaia-inspector__top">
            <span>SELECTED SOURCE</span>
            {selectedStar && <span className="st-gaia-inspector__index">DR3</span>}
          </div>
          {selectedStar ? (
            <>
              <p className="st-gaia-source-id">{selectedStar.sourceId}</p>
              <div className="st-gaia-source-mag">
                <strong>{selectedStar.gMagnitude?.toFixed(3) ?? "—"}</strong>
                <span>G MAGNITUDE</span>
              </div>
              <dl className="st-gaia-source-values">
                <div><dt>Right ascension</dt><dd>{selectedStar.ra?.toFixed(6) ?? "—"}°</dd></div>
                <div><dt>Declination</dt><dd>{selectedStar.dec?.toFixed(6) ?? "—"}°</dd></div>
                <div><dt>Parallax</dt><dd>{selectedStar.parallax?.toFixed(3) ?? "—"} mas</dd></div>
                <div><dt>BP − RP colour</dt><dd>{selectedStar.bpRp?.toFixed(3) ?? "—"}</dd></div>
                <div><dt>RUWE</dt><dd>{selectedStar.ruwe?.toFixed(3) ?? "—"}</dd></div>
              </dl>
              <Link href={"/catalogue/gaia/" + encodeURIComponent(selectedStar.sourceId)} className="st-gaia-record-link">
                Open Gaia source record <ArrowUpRight size={14} />
              </Link>
            </>
          ) : (
            <div className="st-gaia-inspector__empty">Select a star in the field to inspect its catalogue measurements.</div>
          )}
          <div className="st-gaia-provenance">
            <span>{result?.count ?? 0} SOURCES RETURNED</span>
            <span>{result?.provenance.retrievedAt ? new Date(result.provenance.retrievedAt).toLocaleTimeString() : "NOT RETRIEVED"}</span>
            <small>ESA · Gaia DR3 · TAP service</small>
          </div>
        </aside>
      </div>
      <p className="st-gaia-field__note">
        This is a catalogue-coordinate plot, not a live telescope image or a prediction of the visible sky. The query points toward M31, but Gaia sources plotted here are individual catalogue entries in that angular field; this view does not resolve Andromeda&apos;s external stars.
      </p>
    </section>
  );
}
