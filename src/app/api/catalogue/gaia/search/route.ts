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

    const params = requestUrl.searchParams;

    const ra = Number(params.get("ra"));
    const dec = Number(params.get("dec"));
    const radius = Number(params.get("radius") ?? "0.1");
    const requestedLimit = Number(params.get("limit") ?? "50");

    if (
      !Number.isFinite(ra) ||
      !Number.isFinite(dec) ||
      !Number.isFinite(radius) ||
      !Number.isFinite(requestedLimit)
    ) {
      return NextResponse.json(
        { error: "Provide valid numerical search parameters." },
        { status: 400 }
      );
    }

    if (ra < 0 || ra > 360 || dec < -90 || dec > 90) {
      return NextResponse.json(
        {
          error:
            "RA must be 0–360 degrees and Dec must be -90–90 degrees.",
        },
        { status: 400 }
      );
    }

    if (radius <= 0 || radius > 1) {
      return NextResponse.json(
        {
          error:
            "Search radius must be greater than 0 and at most 1 degree.",
        },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(requestedLimit) ||
      requestedLimit < 1 ||
      requestedLimit > 100
    ) {
      return NextResponse.json(
        { error: "Limit must be a whole number between 1 and 100." },
        { status: 400 }
      );
    }

    const adql = `
      SELECT TOP ${requestedLimit}
        source_id,
        ra,
        dec,
        parallax,
        parallax_error,
        pmra,
        pmdec,
        phot_g_mean_mag,
        phot_bp_mean_mag,
        phot_rp_mean_mag,
        bp_rp,
        ruwe
      FROM gaiadr3.gaia_source
      WHERE 1 = CONTAINS(
        POINT('ICRS', ra, dec),
        CIRCLE('ICRS', ${ra}, ${dec}, ${radius})
      )
      AND phot_g_mean_mag IS NOT NULL
      ORDER BY phot_g_mean_mag ASC
    `;

    const formData = new URLSearchParams({
      REQUEST: "doQuery",
      LANG: "ADQL",
      FORMAT: "csv",
      QUERY: adql,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    let response: Response;

    try {
      response = await fetch(GAIA_TAP_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "text/csv",
        },
        body: formData.toString(),
        signal: controller.signal,
        cache: "no-store",
      });
    } finally {
      clearTimeout(timeout);
    }

    const responseText = await response.text();

    if (!response.ok) {
      console.error(
        "Gaia Archive HTTP error:",
        response.status,
        responseText.slice(0, 1000)
      );

      return NextResponse.json(
        {
          error: "Gaia Archive rejected the query.",
          details: responseText.slice(0, 500),
          httpStatus: response.status,
          source: "ESA Gaia DR3",
        },
        { status: 502 }
      );
    }

    if (responseText.trimStart().startsWith("<")) {
      console.error("Gaia CSV response error:", responseText.slice(0, 1000));

      return NextResponse.json(
        {
          error: "Gaia Archive returned an unexpected response.",
          details: responseText.slice(0, 500),
        },
        { status: 502 }
      );
    }

    const csvRows = parseCsv(responseText);

    if (csvRows.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        stars: [],
        query: {
          rightAscension: ra,
          declination: dec,
          radiusDegrees: radius,
          limit: requestedLimit,
        },
        provenance: {
          catalogue: "Gaia DR3",
          provider: "European Space Agency (ESA)",
          service: "Gaia Archive TAP",
          retrievedAt: new Date().toISOString(),
          coordinateSystem: "ICRS",
          magnitudeBand: "G",
        },
      });
    }

    const headers = csvRows[0].map((header) =>
      header.trim().toLowerCase()
    );

    const column = (row: string[], name: string) =>
      row[headers.indexOf(name)] ?? "";

    const stars = csvRows.slice(1).map((row) => ({
      // IMPORTANT: Keep Gaia's 64-bit identifier as a string.
      sourceId: column(row, "source_id").trim(),
      ra: numericValue(column(row, "ra")),
      dec: numericValue(column(row, "dec")),
      parallax: numericValue(column(row, "parallax")),
      parallaxError: numericValue(column(row, "parallax_error")),
      properMotionRa: numericValue(column(row, "pmra")),
      properMotionDec: numericValue(column(row, "pmdec")),
      gMagnitude: numericValue(column(row, "phot_g_mean_mag")),
      bpMagnitude: numericValue(column(row, "phot_bp_mean_mag")),
      rpMagnitude: numericValue(column(row, "phot_rp_mean_mag")),
      bpRp: numericValue(column(row, "bp_rp")),
      ruwe: numericValue(column(row, "ruwe")),
    }));

    return NextResponse.json({
      success: true,
      count: stars.length,
      stars,
      query: {
        rightAscension: ra,
        declination: dec,
        radiusDegrees: radius,
        limit: requestedLimit,
      },
      provenance: {
        catalogue: "Gaia DR3",
        provider: "European Space Agency (ESA)",
        service: "Gaia Archive TAP",
        retrievedAt: new Date().toISOString(),
        coordinateSystem: "ICRS",
        magnitudeBand: "G",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        {
          error: "Gaia Archive request timed out. Please try again.",
          source: "ESA Gaia DR3",
        },
        { status: 504 }
      );
    }

    console.error("Gaia spatial search error:", error);

    return NextResponse.json(
      {
        error: "Unable to retrieve Gaia catalogue data.",
        details:
          error instanceof Error
            ? error.message
            : "Unknown server error",
      },
      { status: 502 }
    );
  }
}
