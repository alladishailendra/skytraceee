"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Activity, Database, Search, Telescope } from "lucide-react";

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
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }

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

    if (raValue < 0 || raValue > 360 || decValue < -90 || decValue > 90) {
      setError("RA must be 0–360° and Dec must be −90–90°.");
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

      const response = await fetch(
        `/api/catalogue/gaia/search?${params.toString()}`,
        { method: "GET" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "The Gaia Archive request could not be completed."
        );
      }

      setResult(data as SearchResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while searching Gaia."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      id="gaia-catalogue"
      className="space-y-5 rounded-2xl border border-cyan-200/[0.12] bg-[#080f1e] p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[9px] tracking-[0.22em] text-cyan-300/80">
            <Activity size={13} />
            LIVE SCIENTIFIC DATA
          </p>
          <h2 className="mt-2 text-xl font-medium text-white sm:text-2xl">
            Gaia DR3 star catalogue
          </h2>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
            Search the European Space Agency&apos;s Gaia Data Release 3 using
            celestial coordinates. Retrieve measured astrometric and
            photometric parameters for stars in a selected region.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/15 bg-cyan-200/[0.05] px-3 py-2 text-[9px] tracking-wider text-cyan-200">
          <Database size={12} />
          ESA / GAIA DR3
        </span>
      </div>

      <form
        onSubmit={handleSearch}
        className="grid gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <label className="space-y-2">
          <span className="text-[9px] tracking-wider text-slate-400">
            RIGHT ASCENSION (DEGREES)
          </span>
          <input
            type="number"
            min="0"
            max="360"
            step="any"
            value={ra}
            onChange={(event) => setRa(event.target.value)}
            required
            className="w-full rounded-lg border border-white/10 bg-[#080e1b] px-3 py-3 text-xs text-white outline-none focus:border-cyan-200/40"
          />
        </label>

        <label className="space-y-2">
          <span className="text-[9px] tracking-wider text-slate-400">
            DECLINATION (DEGREES)
          </span>
          <input
            type="number"
            min="-90"
            max="90"
            step="any"
            value={dec}
            onChange={(event) => setDec(event.target.value)}
            required
            className="w-full rounded-lg border border-white/10 bg-[#080e1b] px-3 py-3 text-xs text-white outline-none focus:border-cyan-200/40"
          />
        </label>

        <label className="space-y-2">
          <span className="text-[9px] tracking-wider text-slate-400">
            RADIUS (DEGREES)
          </span>
          <input
            type="number"
            min="0.001"
            max="1"
            step="any"
            value={radius}
            onChange={(event) => setRadius(event.target.value)}
            required
            className="w-full rounded-lg border border-white/10 bg-[#080e1b] px-3 py-3 text-xs text-white outline-none focus:border-cyan-200/40"
          />
        </label>

        <label className="space-y-2">
          <span className="text-[9px] tracking-wider text-slate-400">
            MAXIMUM STARS
          </span>
          <select
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#080e1b] px-3 py-3 text-xs text-white outline-none focus:border-cyan-200/40"
          >
            <option value="10">10 stars</option>
            <option value="25">25 stars</option>
            <option value="50">50 stars</option>
            <option value="100">100 stars</option>
          </select>
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-200/20 bg-cyan-200/[0.12] px-4 py-3 text-xs font-medium text-cyan-100 transition hover:bg-cyan-200/[0.2] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-cyan-200/30 border-t-cyan-200" />
            ) : (
              <Search size={14} />
            )}
            {loading ? "Querying Gaia..." : "Search stars"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">
          Initial target: Andromeda region · ICRS coordinates
        </p>
        <button
          type="button"
          onClick={() => {
            setRa("10.6847");
            setDec("41.2692");
            setRadius("0.1");
            setLimit("50");
            setResult(null);
            setError("");
          }}
          className="text-[10px] text-cyan-200/70 transition hover:text-cyan-100"
        >
          Reset coordinates
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/15 bg-rose-300/[0.05] p-4 text-xs leading-6 text-rose-200"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-cyan-200/10 bg-cyan-200/[0.03] p-5">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-200/30 border-t-cyan-200" />
          <div>
            <p className="text-xs text-cyan-100">
              Contacting the Gaia Archive
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              Retrieving catalogue records for the selected sky region.
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-[9px] tracking-wider text-slate-500">
                RECORDS RETURNED
              </p>
              <p className="mt-2 text-2xl font-light text-white">
                {result.count}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-[9px] tracking-wider text-slate-500">
                SEARCH RADIUS
              </p>
              <p className="mt-2 text-2xl font-light text-white">
                {result.query.radiusDegrees}°
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-[9px] tracking-wider text-slate-500">
                DATA SOURCE
              </p>
              <p className="mt-2 text-sm font-medium text-cyan-200">
                {result.provenance.catalogue}
              </p>
            </div>
          </div>

          {result.count === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center">
              <Telescope size={22} className="mx-auto text-slate-500" />
              <p className="mt-3 text-sm text-slate-300">
                No matching stars were returned.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Try a larger search radius or another coordinate.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.025] px-4 py-3">
                <p className="text-[10px] font-medium tracking-wider text-slate-300">
                  GAIA SOURCE RECORDS
                </p>
                <p className="text-[9px] text-slate-500">
                  Ordered by G-band magnitude
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="bg-[#0b1424]">
                    <tr className="text-[9px] tracking-wider text-slate-500">
                      <th className="px-4 py-3 font-medium">SOURCE ID</th>
                      <th className="px-4 py-3 font-medium">RA (°)</th>
                      <th className="px-4 py-3 font-medium">DEC (°)</th>
                      <th className="px-4 py-3 font-medium">PARALLAX (mas)</th>
                      <th className="px-4 py-3 font-medium">PMRA (mas/yr)</th>
                      <th className="px-4 py-3 font-medium">PMDEC (mas/yr)</th>
                      <th className="px-4 py-3 font-medium">G MAG</th>
                      <th className="px-4 py-3 font-medium">BP−RP</th>
                      <th className="px-4 py-3 font-medium">RUWE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {result.stars.map((star) => (
                      <tr
                        key={String(star.sourceId)}
                        className="text-[10px] text-slate-300 transition hover:bg-white/[0.025]"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono">
                          <Link
                            href={`/catalogue/gaia/${star.sourceId}`}
                            className="text-cyan-200 transition hover:text-white hover:underline"
                          >
                            {star.sourceId}
                          </Link>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.ra, 6)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.dec, 6)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.parallax, 3)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.properMotionRa, 3)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.properMotionDec, 3)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.gMagnitude, 3)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.bpRp, 3)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatValue(star.ruwe, 3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
            <p className="text-[9px] font-medium tracking-wider text-cyan-200/80">
              DATA PROVENANCE
            </p>
            <div className="mt-3 grid gap-3 text-[10px] sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Catalogue / provider</p>
                <p className="mt-1 text-slate-300">
                  {result.provenance.catalogue} · {result.provenance.provider}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Service</p>
                <p className="mt-1 text-slate-300">
                  {result.provenance.service}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Coordinate system</p>
                <p className="mt-1 text-slate-300">
                  {result.provenance.coordinateSystem}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Retrieved at (UTC)</p>
                <p className="mt-1 break-all text-slate-300">
                  {new Date(result.provenance.retrievedAt).toISOString()}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {!result && !loading && !error && (
        <div className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
          <Database size={16} className="mt-0.5 shrink-0 text-cyan-200/70" />
          <div>
            <p className="text-xs text-slate-300">
              Ready to query the Gaia Archive
            </p>
            <p className="mt-1 text-[10px] leading-5 text-slate-500">
              Enter a sky position and select Search stars. Results will appear
              here only after the archive returns actual catalogue records.
            </p>
          </div>
        </div>
      )}

      <p className="text-[9px] leading-5 text-slate-600">
        Scientific note: Gaia DR3 is an astrometric and photometric stellar
        catalogue. Parallax, proper motion and magnitude values are catalogue
        measurements; missing values are shown as unavailable. RUWE is a
        goodness-of-fit indicator and should be interpreted with appropriate
        scientific caution.
      </p>
    </section>
  );
}
