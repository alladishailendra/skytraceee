"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Database, LoaderCircle, Search, Telescope } from "lucide-react";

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

type SearchResult = {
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
};

function formatValue(value: number | null | undefined, digits = 4) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export default function GaiaStarSearch() {
  const [ra, setRa] = useState("10.6847");
  const [dec, setDec] = useState("41.2692");
  const [radius, setRadius] = useState("0.1");
  const [limit, setLimit] = useState("50");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(null);

    const raValue = Number(ra);
    const decValue = Number(dec);
    const radiusValue = Number(radius);
    const limitValue = Number(limit);

    if (
      !Number.isFinite(raValue) ||
      !Number.isFinite(decValue) ||
      !Number.isFinite(radiusValue) ||
      !Number.isInteger(limitValue)
    ) {
      setError("Enter valid numerical search parameters.");
      return;
    }
    if (raValue < 0 || raValue >= 360 || decValue < -90 || decValue > 90) {
      setError("Right ascension must be 0° to less than 360°. Declination must be −90° to +90°.");
      return;
    }
    if (radiusValue <= 0 || radiusValue > 1) {
      setError("Search radius must be greater than 0 and at most 1 degree.");
      return;
    }
    if (limitValue < 1 || limitValue > 100) {
      setError("Maximum result limit is 100 stars.");
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        ra: String(raValue),
        dec: String(decValue),
        radius: String(radiusValue),
        limit: String(limitValue),
      });
      const response = await fetch("/api/catalogue/gaia/search?" + params.toString(), {
        method: "GET",
        cache: "no-store",
      });
      const data = await response.json() as SearchResult & { error?: string };
      if (!response.ok) throw new Error(data.error || "The Gaia Archive request could not be completed.");
      setResult(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "An unexpected error occurred while searching Gaia.");
    } finally {
      setLoading(false);
    }
  }

  function resetCoordinates() {
    setRa("10.6847");
    setDec("41.2692");
    setRadius("0.1");
    setLimit("50");
    setResult(null);
    setError("");
  }

  return (
    <section className="st-gaia-search" id="gaia-catalogue" aria-busy={loading}>
      <div className="st-gaia-search__header">
        <div>
          <span className="st-catalogue-eyebrow"><i /> EUROPEAN SPACE AGENCY / GAIA DATA RELEASE 3</span>
          <h2>Search the <em>stellar catalogue.</em></h2>
          <p>
            Query Gaia DR3 by ICRS sky position. Retrieve catalogue source IDs,
            astrometry and photometry for individual stellar records.
          </p>
        </div>
        <div className="st-gaia-search__provider">
          <Database size={17} />
          <span>ESA / GAIA DR3</span>
        </div>
      </div>

      <form className="st-gaia-query" onSubmit={handleSearch}>
        <label>
          <span>RIGHT ASCENSION / DEGREES</span>
          <input type="number" min="0" max="359.999999" step="any" value={ra} onChange={(event) => setRa(event.target.value)} required />
        </label>
        <label>
          <span>DECLINATION / DEGREES</span>
          <input type="number" min="-90" max="90" step="any" value={dec} onChange={(event) => setDec(event.target.value)} required />
        </label>
        <label>
          <span>SEARCH RADIUS / DEGREES</span>
          <input type="number" min="0.001" max="1" step="any" value={radius} onChange={(event) => setRadius(event.target.value)} required />
        </label>
        <label>
          <span>RESULT LIMIT</span>
          <select value={limit} onChange={(event) => setLimit(event.target.value)}>
            <option value="10">10 sources</option>
            <option value="25">25 sources</option>
            <option value="50">50 sources</option>
            <option value="100">100 sources</option>
          </select>
        </label>
        <button type="submit" disabled={loading}>
          {loading ? <LoaderCircle size={15} /> : <Search size={15} />}
          {loading ? "Querying archive…" : "Search Gaia DR3"}
        </button>
      </form>

      <div className="st-gaia-query__subline">
        <span>REFERENCE TARGET / ANDROMEDA · M31</span>
        <button type="button" onClick={resetCoordinates}>Reset reference coordinates</button>
      </div>

      {error && <div className="st-gaia-search__error" role="alert">{error}</div>}

      {loading && (
        <div className="st-gaia-search__loading">
          <LoaderCircle size={17} />
          <span>Contacting the ESA Gaia Archive TAP service…</span>
        </div>
      )}

      {result && (
        <div className="st-gaia-results">
          <div className="st-gaia-results__summary">
            <div><span>CATALOGUE ROWS RETURNED</span><strong>{result.count.toLocaleString()}</strong></div>
            <div><span>SEARCH POSITION / ICRS</span><strong>{result.query.rightAscension.toFixed(4)}°, {result.query.declination.toFixed(4)}°</strong></div>
            <div><span>ANGULAR RADIUS</span><strong>{result.query.radiusDegrees}°</strong></div>
            <div><span>RESULT LIMIT</span><strong>{result.query.limit}</strong></div>
          </div>

          {result.count === 0 ? (
            <div className="st-gaia-search__empty">
              <Telescope size={22} />
              <strong>No matching sources were returned.</strong>
              <span>Try a larger radius or a different coordinate.</span>
            </div>
          ) : (
            <div className="st-gaia-table-wrap">
              <div className="st-gaia-table-heading">
                <span>GAIA SOURCE RECORDS</span>
                <span>ORDERED BY G-BAND MAGNITUDE</span>
              </div>
              <table className="st-gaia-table">
                <thead>
                  <tr>
                    <th>SOURCE ID</th><th>RA / °</th><th>DEC / °</th><th>PARALLAX / mas</th>
                    <th>PMRA / mas yr⁻¹</th><th>PMDEC / mas yr⁻¹</th><th>G / mag</th><th>BP−RP / mag</th><th>RUWE</th>
                  </tr>
                </thead>
                <tbody>
                  {result.stars.map((star) => (
                    <tr key={star.sourceId}>
                      <td><Link href={"/catalogue/gaia/" + encodeURIComponent(star.sourceId)}>{star.sourceId} <ArrowUpRight size={11} /></Link></td>
                      <td>{formatValue(star.ra, 6)}</td>
                      <td>{formatValue(star.dec, 6)}</td>
                      <td>{formatValue(star.parallax, 3)}</td>
                      <td>{formatValue(star.properMotionRa, 3)}</td>
                      <td>{formatValue(star.properMotionDec, 3)}</td>
                      <td>{formatValue(star.gMagnitude, 3)}</td>
                      <td>{formatValue(star.bpRp, 3)}</td>
                      <td>{formatValue(star.ruwe, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="st-gaia-provenance-panel">
            <span>DATA PROVENANCE</span>
            <div>
              <p><small>CATALOGUE / PROVIDER</small><strong>{result.provenance.catalogue} · {result.provenance.provider}</strong></p>
              <p><small>QUERY SERVICE</small><strong>{result.provenance.service}</strong></p>
              <p><small>COORDINATE SYSTEM</small><strong>{result.provenance.coordinateSystem}</strong></p>
              <p><small>RETRIEVED AT / UTC</small><strong>{new Date(result.provenance.retrievedAt).toISOString()}</strong></p>
            </div>
          </div>
        </div>
      )}

      {!result && !loading && !error && (
        <div className="st-gaia-search__ready">
          <Database size={16} />
          <span>Set a sky position and query ESA Gaia DR3. Catalogue values appear only after the provider returns records.</span>
        </div>
      )}

      <p className="st-gaia-search__science-note">
        Gaia DR3 is a stellar astrometry and photometry catalogue. RA and Dec
        are catalogue positions; parallax is measured in milliarcseconds;
        proper motions are measured in milliarcseconds per year. BP−RP is a
        photometric colour index, not a direct image colour. RUWE is a
        goodness-of-fit diagnostic and requires scientific context. Missing
        catalogue values remain missing.
      </p>
    </section>
  );
}
