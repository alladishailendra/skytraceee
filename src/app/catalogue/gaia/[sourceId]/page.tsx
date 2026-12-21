"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Activity,
  Database,
  Info,
  Orbit,
  Ruler,
  Star,
  Telescope,
} from "lucide-react";

type GaiaSource = {
  source_id?: string | number | null;
  ra?: number | string | null;
  dec?: number | string | null;
  parallax?: number | string | null;
  parallax_error?: number | string | null;
  pmra?: number | string | null;
  pmdec?: number | string | null;
  phot_g_mean_mag?: number | string | null;
  phot_bp_mean_mag?: number | string | null;
  phot_rp_mean_mag?: number | string | null;
  bp_rp?: number | string | null;
  ruwe?: number | string | null;
  astrometric_excess_noise?: number | string | null;
  visibility_periods_used?: number | string | null;
  phot_bp_rp_excess_factor?: number | string | null;
  ipd_frac_multi_peak?: number | string | null;
  teff_gspphot?: number | string | null;
  teff_gspphot_lower?: number | string | null;
  teff_gspphot_upper?: number | string | null;
  logg_gspphot?: number | string | null;
  logg_gspphot_lower?: number | string | null;
  logg_gspphot_upper?: number | string | null;
  mh_gspphot?: number | string | null;
  mh_gspphot_lower?: number | string | null;
  mh_gspphot_upper?: number | string | null;
  distance_gspphot?: number | string | null;
  distance_gspphot_lower?: number | string | null;
  distance_gspphot_upper?: number | string | null;
  radius_gspphot?: number | string | null;
  radius_gspphot_lower?: number | string | null;
  radius_gspphot_upper?: number | string | null;
  ag_gspphot?: number | string | null;
  ebpminrp_gspphot?: number | string | null;
  mg_gspphot?: number | string | null;
  lum_flame?: number | string | null;
  mass_flame?: number | string | null;
  age_flame?: number | string | null;
  teff_gspspec?: number | string | null;
  logg_gspspec?: number | string | null;
  mh_gspspec?: number | string | null;
  alphafe_gspspec?: number | string | null;
};

type ApiResponse = {
  success: boolean;
  found: boolean;
  source: GaiaSource | null;
  provenance?: {
    catalogue: string;
    provider: string;
    archive: string;
    retrievedAt: string;
    endpoint: string;
    queryType: string;
  };
  error?: string;
};

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function format(value: unknown, digits = 4): string {
  const number = numeric(value);
  return number === null ? "Unavailable" : number.toFixed(digits);
}

function distanceFromParallax(parallax: unknown): number | null {
  const value = numeric(parallax);

  if (value === null || value <= 0) return null;

  return 1000 / value;
}

function Metric({
  label,
  value,
  unit,
  explanation,
}: {
  label: string;
  value: string;
  unit?: string;
  explanation: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-5">
      <p className="text-[9px] tracking-[0.16em] text-slate-500">
        {label.toUpperCase()}
      </p>
      <p className="mt-3 break-words text-2xl font-light text-white">
        {value}
        {unit && <span className="ml-1 text-xs text-slate-500">{unit}</span>}
      </p>
      <p className="mt-3 text-[11px] leading-5 text-slate-500">
        {explanation}
      </p>
    </div>
  );
}

export default function GaiaStarDetailPage() {
  const params = useParams<{ sourceId: string }>();
  const sourceId = params.sourceId;

  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [survey, setSurvey] = useState("CDS/P/DSS2/color");

  useEffect(() => {
    if (!sourceId) return;

    const controller = new AbortController();

    async function loadSource() {
      setLoading(true);
      setError("");
      setData(null);

      try {
        const response = await fetch(
          `/api/catalogue/gaia?source_id=${encodeURIComponent(sourceId)}`,
          {
            method: "GET",
            signal: controller.signal,
            cache: "no-store",
          }
        );

        const result = (await response.json()) as ApiResponse;

        if (!response.ok) {
          throw new Error(result.error || "Unable to retrieve this Gaia record.");
        }

        if (!result.found || !result.source) {
          setData(result);
          return;
        }

        setData(result);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred."
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadSource();

    return () => controller.abort();
  }, [sourceId]);

  const source = data?.source;

  // Build a real CDS HiPS2FITS cutout URL only when Gaia coordinates exist.
  const raForImage = numeric(source?.ra);
  const decForImage = numeric(source?.dec);
  const surveyImageUrl =
    raForImage !== null && decForImage !== null
      ? `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?${new URLSearchParams({
          hips: survey,
          ra: String(raForImage),
          dec: String(decForImage),
          fov: "0.08",
          width: "900",
          height: "900",
          format: "jpg",
        }).toString()}`
      : null;

  const parallax = numeric(source?.parallax);
  const parallaxError = numeric(source?.parallax_error);
  const distancePc = distanceFromParallax(source?.parallax);
  const distanceLightYears =
    distancePc === null ? null : distancePc * 3.26156;

  const bpRp = numeric(source?.bp_rp);
  const ruwe = numeric(source?.ruwe);

  let parallaxExplanation =
    "Parallax is the apparent positional shift used to estimate a star's distance.";

  if (parallax !== null) {
    if (parallax > 0 && parallaxError !== null && parallax / parallaxError >= 5) {
      parallaxExplanation =
        "The measured parallax is positive and at least five times its quoted uncertainty. The inverse-parallax distance is a useful approximate estimate, but it is not a full probabilistic distance solution.";
    } else if (parallax > 0) {
      parallaxExplanation =
        "The parallax is positive, but its uncertainty should be considered before interpreting the inverse-parallax distance.";
    } else {
      parallaxExplanation =
        "This parallax is not positive, so a simple inverse-parallax distance is not meaningful.";
    }
  }

  return (
    <main className="mx-auto max-w-[1250px] space-y-7">
      <Link
        href="/catalogue"
        className="inline-flex items-center gap-2 text-xs text-slate-400 transition hover:text-cyan-200"
      >
        <ArrowLeft size={15} />
        Back to Object Catalogue
      </Link>

      <section className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#080e1c] p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-cyan-400/[0.08] blur-3xl" />

        <div className="relative">
          <div className="flex items-center gap-2 text-[9px] tracking-[0.2em] text-cyan-200/80">
            <Star size={13} />
            GAIA DR3 / INDIVIDUAL SOURCE RECORD
          </div>

          <h1 className="mt-5 text-3xl font-light tracking-tight text-white sm:text-5xl">
            Stellar profile
          </h1>

          <p className="mt-3 break-all font-mono text-sm text-cyan-200">
            {sourceId}
          </p>

          <p className="mt-4 max-w-2xl text-xs leading-6 text-slate-400">
            An individual stellar record retrieved from the European Space
            Agency&apos;s Gaia Data Release 3. Measurements below are catalogue
            data, not live telescope observations.
          </p>
        </div>
      </section>

      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-cyan-200/10 bg-cyan-200/[0.03] p-6">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-200/30 border-t-cyan-200" />
          <div>
            <p className="text-sm text-cyan-100">Retrieving stellar record</p>
            <p className="mt-1 text-xs text-slate-500">
              Contacting the Gaia Archive.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300/15 bg-rose-300/[0.05] p-5"
        >
          <p className="text-sm text-rose-200">Unable to load this record</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">{error}</p>
        </div>
      )}

      {!loading && !error && data && !data.found && (
        <div className="rounded-xl border border-dashed border-white/10 p-10 text-center">
          <Telescope size={25} className="mx-auto text-slate-500" />
          <h2 className="mt-4 text-lg text-white">Record not found</h2>
          <p className="mt-2 text-xs text-slate-500">
            Gaia did not return a record for this source identifier.
          </p>
          <Link
            href="/catalogue"
            className="mt-5 inline-block text-xs text-cyan-200 hover:text-white"
          >
            Return to catalogue
          </Link>
        </div>
      )}

      {!loading && !error && source && (
        <>
          <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#080f1e]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] p-5 sm:px-7">
              <div>
                <p className="text-[9px] tracking-[0.18em] text-cyan-200/80">SKY SURVEY CUTOUT</p>
                <h2 className="mt-2 text-lg text-white">Observed field around this source</h2>
                <p className="mt-1 text-xs text-slate-500">Survey imagery centred on Gaia coordinates; this is not a resolved photograph of the individual star.</p>
              </div>
              <select
                value={survey}
                onChange={(event) => setSurvey(event.target.value)}
                className="rounded-lg border border-white/10 bg-[#0b1424] px-3 py-2 text-xs text-slate-200 outline-none"
                aria-label="Select sky survey"
              >
                <option value="CDS/P/DSS2/color">DSS2 colour</option>
                <option value="CDS/P/DSS2/red">DSS2 red</option>
                <option value="CDS/P/PanSTARRS/DR1/color">Pan-STARRS DR1 colour (where covered)</option>
              </select>
            </div>
            {surveyImageUrl ? (
              <div className="bg-black/30">
                <img
                  src={surveyImageUrl}
                  alt={`Sky survey cutout centred at RA ${raForImage} degrees, Dec ${decForImage} degrees`}
                  className="block max-h-[560px] w-full object-contain"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500">Sky coordinates are unavailable, so a survey cutout cannot be requested.</div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] px-5 py-3 text-[10px] text-slate-500">
              <span>Image service: CDS HiPS2FITS · {survey}</span>
              {surveyImageUrl && <a href={surveyImageUrl} target="_blank" rel="noreferrer" className="text-cyan-200 hover:text-white">Open full cutout ↗</a>}
            </div>
          </section>

          <section>
            <div className="mb-4 flex items-center gap-2">
              <Orbit size={16} className="text-cyan-200" />
              <h2 className="text-lg text-white">Understand this star</h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Metric
                label="Sky position"
                value={`${format(source.ra, 5)}°, ${format(source.dec, 5)}°`}
                explanation="Right ascension and declination describe where the star appears in the ICRS celestial reference system."
              />

              <Metric
                label="Approximate distance"
                value={
                  distanceLightYears === null
                    ? "Unavailable"
                    : distanceLightYears.toLocaleString("en-US", {
                        maximumFractionDigits: 1,
                      })
                }
                unit={distanceLightYears === null ? undefined : "light-years"}
                explanation={
                  distanceLightYears === null
                    ? "A simple distance estimate cannot be calculated from this parallax measurement."
                    : "Calculated from 1 divided by parallax, converted from parsecs to light-years. Review the parallax uncertainty before scientific use."
                }
              />

              <Metric
                label="Apparent brightness"
                value={format(source.phot_g_mean_mag, 3)}
                explanation="Gaia G-band apparent magnitude describes how bright the star appears in Gaia's broad optical passband. Lower magnitude means brighter appearance."
              />

              <Metric
                label="Colour index"
                value={format(source.bp_rp, 3)}
                explanation={
                  bpRp === null
                    ? "BP minus RP is unavailable for this source."
                    : "BP−RP compares Gaia blue and red photometric measurements. It provides information about a star's observed colour, but is not by itself a complete temperature determination."
                }
              />

              <Metric
                label="Proper motion in RA"
                value={format(source.pmra, 3)}
                unit="mas/year"
                explanation="The star's measured angular motion along the right-ascension direction, using Gaia's proper-motion convention."
              />

              <Metric
                label="Proper motion in Dec"
                value={format(source.pmdec, 3)}
                unit="mas/year"
                explanation="The star's measured angular motion along the declination direction across the sky."
              />
            </div>
          </section>

          <section className="rounded-2xl border border-violet-200/[0.12] bg-[#0a1120]/80 p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-violet-200" />
              <h2 className="text-lg text-white">Gaia astrophysical parameters</h2>
            </div>
            <p className="mt-2 text-xs leading-6 text-slate-500">
              These are Gaia pipeline-inferred parameters, not direct measurements. They are available only for sources with a valid astrophysical solution; uncertainty bounds are the catalogue&apos;s reported 16th and 84th percentiles.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Metric label="Effective temperature" value={format(source.teff_gspphot, 0)} unit="K" explanation={`GSP-Phot estimate. 16–84% interval: ${format(source.teff_gspphot_lower, 0)}–${format(source.teff_gspphot_upper, 0)} K.`} />
              <Metric label="Surface gravity" value={format(source.logg_gspphot, 3)} unit="log(cgs)" explanation={`GSP-Phot estimate. 16–84% interval: ${format(source.logg_gspphot_lower, 3)}–${format(source.logg_gspphot_upper, 3)}.`} />
              <Metric label="Metallicity [M/H]" value={format(source.mh_gspphot, 3)} unit="dex" explanation={`GSP-Phot estimate. 16–84% interval: ${format(source.mh_gspphot_lower, 3)}–${format(source.mh_gspphot_upper, 3)} dex.`} />
              <Metric label="GSP-Phot distance" value={format(source.distance_gspphot, 1)} unit="pc" explanation={`Model-inferred distance. 16–84% interval: ${format(source.distance_gspphot_lower, 1)}–${format(source.distance_gspphot_upper, 1)} pc.`} />
              <Metric label="Stellar radius" value={format(source.radius_gspphot, 3)} unit="solar radii" explanation={`GSP-Phot estimate. 16–84% interval: ${format(source.radius_gspphot_lower, 3)}–${format(source.radius_gspphot_upper, 3)} solar radii.`} />
              <Metric label="G-band extinction" value={format(source.ag_gspphot, 3)} unit="mag" explanation="GSP-Phot estimate of extinction in the Gaia G band." />
              <Metric label="Reddening E(BP−RP)" value={format(source.ebpminrp_gspphot, 3)} unit="mag" explanation="GSP-Phot estimate of colour excess in Gaia BP−RP." />
              <Metric label="Absolute G magnitude" value={format(source.mg_gspphot, 3)} unit="mag" explanation="GSP-Phot inferred absolute magnitude, assuming the model's single-star assumptions." />
              <Metric label="Luminosity" value={format(source.lum_flame, 3)} unit="L☉" explanation="FLAME-derived luminosity, when available." />
              <Metric label="Mass" value={format(source.mass_flame, 3)} unit="M☉" explanation="FLAME-derived stellar mass, when available." />
              <Metric label="Age" value={format(source.age_flame, 2)} unit="Gyr" explanation="FLAME-derived age, when available; interpret model assumptions and uncertainties." />
            </div>
            <p className="mt-4 text-[10px] leading-5 text-slate-500">Unavailable means Gaia did not publish a value for this source in the queried table. No values are filled or estimated by SKYTRACE.</p>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#0a1120]/80 p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-violet-200" />
              <h2 className="text-lg text-white">Scientific measurements</h2>
            </div>

            <p className="mt-2 text-xs leading-6 text-slate-500">
              The following values are returned directly from the Gaia DR3
              source record. Units and measurement uncertainty matter when
              interpreting these parameters.
            </p>

            <div className="mt-5 divide-y divide-white/[0.07]">
              {[
                ["Source identifier", String(source.source_id ?? sourceId)],
                ["Right ascension", `${format(source.ra, 8)} degrees`],
                ["Declination", `${format(source.dec, 8)} degrees`],
                ["Parallax", `${format(source.parallax, 5)} mas`],
                ["Parallax uncertainty", `${format(source.parallax_error, 5)} mas`],
                ["Proper motion RA", `${format(source.pmra, 5)} mas/year`],
                ["Proper motion Dec", `${format(source.pmdec, 5)} mas/year`],
                ["G-band magnitude", format(source.phot_g_mean_mag, 5)],
                ["BP-band magnitude", format(source.phot_bp_mean_mag, 5)],
                ["RP-band magnitude", format(source.phot_rp_mean_mag, 5)],
                ["BP-RP colour index", format(source.bp_rp, 5)],
                ["RUWE", format(source.ruwe, 4)],
                ["Astrometric excess noise", `${format(source.astrometric_excess_noise, 5)} mas`],
                ["Visibility periods used", format(source.visibility_periods_used, 0)],
                ["BP/RP excess factor", format(source.phot_bp_rp_excess_factor, 4)],
                ["IPD multi-peak fraction", format(source.ipd_frac_multi_peak, 2)],
                ["GSP-Spec effective temperature", `${format(source.teff_gspspec, 0)} K`],
                ["GSP-Spec surface gravity", format(source.logg_gspspec, 3)],
                ["GSP-Spec metallicity", `${format(source.mh_gspspec, 3)} dex`],
                ["GSP-Spec alpha/iron abundance", `${format(source.alphafe_gspspec, 3)} dex`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-xs text-slate-500">{label}</span>
                  <span className="break-all font-mono text-xs text-slate-200">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-[#0a1120] p-5">
              <div className="flex items-center gap-2">
                <Ruler size={16} className="text-cyan-200" />
                <h2 className="text-sm text-white">Distance interpretation</h2>
              </div>

              <p className="mt-4 text-xs leading-6 text-slate-400">
                {parallaxExplanation}
              </p>

              <div className="mt-4 rounded-lg border border-white/[0.07] bg-white/[0.025] p-4">
                <p className="text-[9px] tracking-wider text-slate-500">
                  INVERSE PARALLAX RELATION
                </p>
                <p className="mt-2 font-mono text-sm text-cyan-200">
                  d (parsecs) = 1000 / parallax (mas)
                </p>
                <p className="mt-2 text-[10px] leading-5 text-slate-500">
                  This is a simple approximation, not a substitute for a
                  distance inference that accounts for measurement uncertainty
                  and prior information.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0a1120] p-5">
              <div className="flex items-center gap-2">
                <Info size={16} className="text-amber-200" />
                <h2 className="text-sm text-white">Astrometric quality</h2>
              </div>

              <p className="mt-4 text-xs leading-6 text-slate-400">
                RUWE is a renormalised unit weight error used to assess the
                astrometric solution. It can help identify records that need
                closer inspection, but it is not a standalone confirmation
                that a source is good or bad.
              </p>

              <div className="mt-4 rounded-lg border border-white/[0.07] bg-white/[0.025] p-4">
                <p className="text-[9px] tracking-wider text-slate-500">
                  MEASURED RUWE
                </p>
                <p className="mt-2 text-2xl font-light text-white">
                  {format(source.ruwe, 4)}
                </p>
                <p className="mt-2 text-[10px] leading-5 text-slate-500">
                  Interpret alongside other Gaia quality indicators and the
                  scientific requirements of the analysis.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-cyan-200/[0.12] bg-[#080f1e] p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <Database size={16} className="text-cyan-200" />
              <h2 className="text-lg text-white">Data provenance</h2>
            </div>

            <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Catalogue</p>
                <p className="mt-1 text-slate-200">
                  {data.provenance?.catalogue ?? "Gaia DR3"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Provider</p>
                <p className="mt-1 text-slate-200">
                  {data.provenance?.provider ?? "European Space Agency"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Archive</p>
                <p className="mt-1 text-slate-200">
                  {data.provenance?.archive ?? "ESA Gaia Archive"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Query type</p>
                <p className="mt-1 text-slate-200">
                  {data.provenance?.queryType ?? "Exact source identifier lookup"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Retrieved at (UTC)</p>
                <p className="mt-1 break-all text-slate-200">
                  {data.provenance?.retrievedAt
                    ? new Date(data.provenance.retrievedAt).toISOString()
                    : "Unavailable"}
                </p>
              </div>
            </div>

            <a
              href="https://gea.esac.esa.int/archive/"
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-xs text-cyan-200 transition hover:text-white"
            >
              Open official Gaia Archive
              <ArrowLeft size={13} className="rotate-[135deg]" />
            </a>
          </section>
        </>
      )}
    </main>
  );
}
