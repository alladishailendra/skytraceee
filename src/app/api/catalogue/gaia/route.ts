import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const GAIA_TAP_URL =
  "https://gea.esac.esa.int/tap-server/tap/sync";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;

      row.push(field);

      if (row.some((value) => value.trim() !== "")) {
        rows.push(row);
      }

      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);

  if (row.some((value) => value.trim() !== "")) {
    rows.push(row);
  }

  return rows;
}

function numericValue(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const sourceId = requestUrl.searchParams.get("source_id");

    if (!sourceId || !/^\d{1,20}$/.test(sourceId)) {
      return NextResponse.json(
        { error: "Provide a valid numeric Gaia source_id." },
        { status: 400 }
      );
    }

    const query = `
      SELECT TOP 1
        g.source_id,
        g.ra,
        g.dec,
        g.parallax,
        g.parallax_error,
        g.pmra,
        g.pmdec,
        g.phot_g_mean_mag,
        g.phot_bp_mean_mag,
        g.phot_rp_mean_mag,
        g.bp_rp,
        g.ruwe,
        g.astrometric_excess_noise,
        g.visibility_periods_used,
        g.phot_bp_rp_excess_factor,
        g.ipd_frac_multi_peak,
        ap.teff_gspphot,
        ap.teff_gspphot_lower,
        ap.teff_gspphot_upper,
        ap.logg_gspphot,
        ap.logg_gspphot_lower,
        ap.logg_gspphot_upper,
        ap.mh_gspphot,
        ap.mh_gspphot_lower,
        ap.mh_gspphot_upper,
        ap.distance_gspphot,
        ap.distance_gspphot_lower,
        ap.distance_gspphot_upper,
        ap.radius_gspphot,
        ap.radius_gspphot_lower,
        ap.radius_gspphot_upper,
        ap.ag_gspphot,
        ap.ebpminrp_gspphot,
        ap.mg_gspphot,
        ap.lum_flame,
        ap.mass_flame,
        ap.age_flame,
        ap.teff_gspspec,
        ap.logg_gspspec,
        ap.mh_gspspec,
        ap.alphafe_gspspec
      FROM gaiadr3.gaia_source AS g
      LEFT OUTER JOIN gaiadr3.astrophysical_parameters AS ap
        ON g.source_id = ap.source_id
      WHERE g.source_id = ${sourceId}
    `

    const params = new URLSearchParams({
      REQUEST: "doQuery",
      LANG: "ADQL",
      FORMAT: "csv",
      QUERY: query,
    });

    const response = await fetch(GAIA_TAP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "text/csv",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    const responseText = await response.text();

    if (!response.ok) {
      console.error(
        "Gaia exact lookup HTTP error:",
        response.status,
        responseText.slice(0, 1000)
      );

      return NextResponse.json(
        {
          error: "The Gaia Archive is temporarily unavailable.",
          sourceStatus: response.status,
          details: responseText.slice(0, 500),
        },
        { status: 502 }
      );
    }

    if (responseText.trimStart().startsWith("<")) {
      console.error(
        "Gaia exact lookup returned unexpected content:",
        responseText.slice(0, 1000)
      );

      return NextResponse.json(
        { error: "Gaia Archive returned an unexpected response." },
        { status: 502 }
      );
    }

    const csvRows = parseCsv(responseText);

    if (csvRows.length < 2) {
      return NextResponse.json({
        success: true,
        found: false,
        source: null,
        provenance: {
          catalogue: "Gaia DR3",
          provider: "European Space Agency",
          archive: "ESA Gaia Archive",
          retrievedAt: new Date().toISOString(),
          endpoint: GAIA_TAP_URL,
          queryType: "Exact source identifier lookup",
        },
      });
    }

    const headers = csvRows[0].map((header) =>
      header.trim().toLowerCase()
    );
    const values = csvRows[1];

    const get = (name: string) =>
      values[headers.indexOf(name)] ?? "";

    const returnedSourceId = get("source_id").trim();

    // Keep the source identifier as a string. Never convert it to Number.
    const source = {
      source_id: returnedSourceId,
      ra: numericValue(get("ra")),
      dec: numericValue(get("dec")),
      parallax: numericValue(get("parallax")),
      parallax_error: numericValue(get("parallax_error")),
      pmra: numericValue(get("pmra")),
      pmdec: numericValue(get("pmdec")),
      phot_g_mean_mag: numericValue(get("phot_g_mean_mag")),
      phot_bp_mean_mag: numericValue(get("phot_bp_mean_mag")),
      phot_rp_mean_mag: numericValue(get("phot_rp_mean_mag")),
      bp_rp: numericValue(get("bp_rp")),
      ruwe: numericValue(get("ruwe")),
      astrometric_excess_noise: numericValue(get("astrometric_excess_noise")),
      visibility_periods_used: numericValue(get("visibility_periods_used")),
      phot_bp_rp_excess_factor: numericValue(get("phot_bp_rp_excess_factor")),
      ipd_frac_multi_peak: numericValue(get("ipd_frac_multi_peak")),
      teff_gspphot: numericValue(get("teff_gspphot")),
      teff_gspphot_lower: numericValue(get("teff_gspphot_lower")),
      teff_gspphot_upper: numericValue(get("teff_gspphot_upper")),
      logg_gspphot: numericValue(get("logg_gspphot")),
      logg_gspphot_lower: numericValue(get("logg_gspphot_lower")),
      logg_gspphot_upper: numericValue(get("logg_gspphot_upper")),
      mh_gspphot: numericValue(get("mh_gspphot")),
      mh_gspphot_lower: numericValue(get("mh_gspphot_lower")),
      mh_gspphot_upper: numericValue(get("mh_gspphot_upper")),
      distance_gspphot: numericValue(get("distance_gspphot")),
      distance_gspphot_lower: numericValue(get("distance_gspphot_lower")),
      distance_gspphot_upper: numericValue(get("distance_gspphot_upper")),
      radius_gspphot: numericValue(get("radius_gspphot")),
      radius_gspphot_lower: numericValue(get("radius_gspphot_lower")),
      radius_gspphot_upper: numericValue(get("radius_gspphot_upper")),
      ag_gspphot: numericValue(get("ag_gspphot")),
      ebpminrp_gspphot: numericValue(get("ebpminrp_gspphot")),
      mg_gspphot: numericValue(get("mg_gspphot")),
      lum_flame: numericValue(get("lum_flame")),
      mass_flame: numericValue(get("mass_flame")),
      age_flame: numericValue(get("age_flame")),
      teff_gspspec: numericValue(get("teff_gspspec")),
      logg_gspspec: numericValue(get("logg_gspspec")),
      mh_gspspec: numericValue(get("mh_gspspec")),
      alphafe_gspspec: numericValue(get("alphafe_gspspec")),
    };

    return NextResponse.json({
      success: true,
      found: returnedSourceId === sourceId,
      source: returnedSourceId === sourceId ? source : null,
      provenance: {
        catalogue: "Gaia DR3",
        provider: "European Space Agency",
        archive: "ESA Gaia Archive",
        retrievedAt: new Date().toISOString(),
        endpoint: GAIA_TAP_URL,
        queryType: "Exact source identifier lookup",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return NextResponse.json(
        { error: "Gaia took too long to respond. Please try again." },
        { status: 504 }
      );
    }

    console.error("Gaia catalogue API error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve Gaia catalogue data." },
      { status: 500 }
    );
  }
}
