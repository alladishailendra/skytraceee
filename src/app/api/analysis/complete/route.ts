import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALGORITHM_VERSION = "skytrace-source-inspection-1.0.0";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, label: string, min = -Number.MAX_VALUE, max = Number.MAX_VALUE) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(label + " must be a finite number within the accepted range.");
  }
  return value;
}

function integer(value: unknown, label: string, min: number, max: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(label + " must be an integer between " + min + " and " + max + ".");
  }
  return value;
}

function safeCandidate(value: unknown, width: number, height: number) {
  if (!isRecord(value)) throw new Error("A candidate region has an invalid structure.");
  const x = finiteNumber(value.x, "Candidate x", 0, width);
  const y = finiteNumber(value.y, "Candidate y", 0, height);
  const area = integer(value.area, "Candidate area", 1, width * height);
  const peak = finiteNumber(value.peak, "Candidate peak");
  const integratedSignal = finiteNumber(value.integratedSignal, "Candidate integrated signal", 0);
  const xMin = integer(value.xMin, "Candidate xMin", 0, width - 1);
  const yMin = integer(value.yMin, "Candidate yMin", 0, height - 1);
  const xMax = integer(value.xMax, "Candidate xMax", xMin, width - 1);
  const yMax = integer(value.yMax, "Candidate yMax", yMin, height - 1);
  return { x, y, area, peak, integratedSignal, xMin, yMin, xMax, yMax };
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!isRecord(body) || JSON.stringify(body).length > 128 * 1024) {
    return NextResponse.json({ error: "Analysis result payload is invalid or exceeds 128 KB." }, { status: 413 });
  }

  try {
    const observationId = typeof body.observationId === "string" ? body.observationId : "";
    if (!UUID_PATTERN.test(observationId)) {
      return NextResponse.json({ error: "A valid observation identifier is required." }, { status: 400 });
    }
    if (body.algorithmVersion !== ALGORITHM_VERSION) {
      return NextResponse.json({ error: "Unsupported analysis algorithm version." }, { status: 400 });
    }
    if (!isRecord(body.metrics) || !isRecord(body.sourceMetadata) || !isRecord(body.parameters) || !Array.isArray(body.candidates)) {
      return NextResponse.json({ error: "Analysis metrics, source metadata, parameters and candidate regions are required." }, { status: 400 });
    }

    const { data: observation, error: observationError } = await supabase
      .from("observations")
      .select("id,title,image_path,camera_model,captured_at,owner_id")
      .eq("id", observationId)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (observationError || !observation || !observation.image_path) {
      return NextResponse.json({ error: "The original observation image was not found in your account." }, { status: 404 });
    }

    const source = body.sourceMetadata;
    const format = source.format === "FITS" ? "FITS" : source.format === "Raster" ? "Raster" : null;
    if (!format) throw new Error("The source format must be FITS or Raster.");
    const sourceWidth = integer(source.width, "Source width", 1, 12000);
    const sourceHeight = integer(source.height, "Source height", 1, 12000);
    const sourceBytes = integer(source.bytes, "Source file size", 1, 50 * 1024 * 1024);
    const sourceFileName = typeof source.fileName === "string" ? source.fileName.slice(0, 180) : "archived-image";
    const intensityUnit = typeof source.unit === "string" ? source.unit.slice(0, 80) : null;
    const bitpix = source.bitpix === null ? null : integer(source.bitpix, "FITS BITPIX", -64, 64);
    const bscale = source.bscale === null ? null : finiteNumber(source.bscale, "FITS BSCALE");
    const bzero = source.bzero === null ? null : finiteNumber(source.bzero, "FITS BZERO");

    const metrics = body.metrics;
    const analysedWidth = integer(metrics.analysedWidth, "Analysed width", 1, 1600);
    const analysedHeight = integer(metrics.analysedHeight, "Analysed height", 1, 1600);
    const sampledPixels = integer(metrics.sampledPixels, "Sampled pixels", 1, 2_560_000);
    const mean = finiteNumber(metrics.mean, "Mean pixel value");
    const backgroundMedian = finiteNumber(metrics.backgroundMedian, "Background median");
    const robustNoise = finiteNumber(metrics.robustNoise, "Robust noise", 0);
    const contrast = finiteNumber(metrics.contrast, "Pixel standard deviation", 0);
    const threshold = finiteNumber(metrics.threshold, "Detection threshold");
    const sigmaLevel = finiteNumber(body.parameters.sigmaLevel, "Sigma level", 2, 8);
    const candidateCount = integer(metrics.candidateCount, "Candidate count", 0, 1_000_000);
    const histogram = Array.isArray(metrics.histogram) && metrics.histogram.length === 32
      ? metrics.histogram.map((value, index) => integer(value, "Histogram bin " + index, 0, sampledPixels))
      : (() => { throw new Error("The analysis histogram must contain 32 integer bins."); })();
    const histogramMin = finiteNumber(metrics.histogramMin, "Histogram minimum");
    const histogramMax = finiteNumber(metrics.histogramMax, "Histogram maximum");
    const clippedPercent = metrics.clippedPercent === null
      ? null
      : finiteNumber(metrics.clippedPercent, "Clipped pixel percentage", 0, 100);

    if (candidateCount < body.candidates.length || body.candidates.length > 100) {
      throw new Error("Candidate region records do not match the validated candidate count or exceed the 100-record limit.");
    }
    const candidates = body.candidates.map((candidate) => safeCandidate(candidate, sourceWidth, sourceHeight));

    const measuredAt = new Date().toISOString();
    const summary = candidateCount === 0
      ? "No connected bright-region candidates met the selected threshold. This is not evidence that the image contains no astronomical sources."
      : candidateCount + " connected bright-region candidate(s) exceeded the estimated background by " + sigmaLevel.toFixed(1) + " sigma. Candidates require further scientific validation and are not confirmed stars or galaxies.";

    const parameters = {
      sigmaLevel,
      threshold,
      thresholdDefinition: "median background + sigmaLevel × (1.4826 × median absolute deviation)",
      maximumAnalysisDimension: 1600,
      sourceDetection: "8-connected bright pixel components",
      algorithmVersion: ALGORITHM_VERSION,
    };
    const resultData = {
      algorithmVersion: ALGORITHM_VERSION,
      processingLocation: "browser",
      source: {
        fileName: sourceFileName,
        format,
        bytes: sourceBytes,
        width: sourceWidth,
        height: sourceHeight,
        unit: intensityUnit,
        bitpix,
        bscale,
        bzero,
      },
      metrics: {
        analysedWidth,
        analysedHeight,
        sampledPixels,
        mean,
        backgroundMedian,
        robustNoise,
        contrast,
        threshold,
        histogram,
        histogramMin,
        histogramMax,
        clippedPercent,
        candidateCount,
        returnedCandidateRecords: candidates.length,
      },
      methodLimitations: [
        "The FITS primary 2D image is analysed; image extensions, data cubes, WCS transforms, variance planes and instrument calibration are not applied.",
        "Raster values are display-intensity values and may already be non-linearly tone mapped.",
        "Connected bright regions are candidates, not confirmed astronomical sources.",
        "The result is not calibrated photometry, astrometry or a scientific source catalogue.",
      ],
    };

    const admin = createAdminClient();
    const { data: job, error: jobError } = await admin
      .from("analysis_jobs")
      .insert({
        observation_id: observation.id,
        owner_id: user.id,
        analysis_type: "astronomical_image",
        status: "completed",
        processing_method: "skytrace_browser_source_inspection",
        parameters,
        started_at: measuredAt,
        completed_at: measuredAt,
      })
      .select("id")
      .single();

    if (jobError || !job) {
      console.error("SKYTRACE analysis job storage:", jobError);
      return NextResponse.json({ error: "The analysis job could not be registered. Check the server-side Supabase service-role configuration." }, { status: 503 });
    }

    const { data: result, error: resultError } = await admin
      .from("analysis_results")
      .insert({
        job_id: job.id,
        observation_id: observation.id,
        result_type: "source_inspection",
        summary,
        detected_objects: candidates,
        measurements: {
          mean,
          backgroundMedian,
          robustNoise,
          contrast,
          threshold,
          candidateCount,
          histogram,
          histogramMin,
          histogramMax,
          clippedPercent,
          unit: intensityUnit || (format === "FITS" ? "FITS pixel value" : "8-bit display intensity"),
        },
        result_data: resultData,
      })
      .select("id")
      .single();

    if (resultError || !result) {
      await admin.from("analysis_jobs").update({
        status: "failed",
        error_message: "The analysis completed in the browser, but its result record could not be saved.",
      }).eq("id", job.id);
      console.error("SKYTRACE analysis result storage:", resultError);
      return NextResponse.json({ error: "The analysis ran, but the result record could not be saved." }, { status: 503 });
    }

    const unit = intensityUnit || (format === "FITS" ? "FITS pixel value" : "8-bit display intensity");
    const method = "SKYTRACE browser source inspection " + ALGORITHM_VERSION;
    const measurements = [
      { measurement_type: "mean_pixel_value", numeric_value: mean, unit },
      { measurement_type: "background_median", numeric_value: backgroundMedian, unit },
      { measurement_type: "robust_background_noise", numeric_value: robustNoise, unit },
      { measurement_type: "pixel_standard_deviation", numeric_value: contrast, unit },
      { measurement_type: "candidate_region_count", numeric_value: candidateCount, unit: "regions" },
    ].map((measurement) => ({
      observation_id: observation.id,
      analysis_job_id: job.id,
      ...measurement,
      provenance: "calculated",
      method,
      instrument_name: observation.camera_model,
      measured_at: measuredAt,
      metadata: { result_id: result.id, algorithm_version: ALGORITHM_VERSION },
    }));

    const [measurementSave, processingSave] = await Promise.all([
      admin.from("scientific_measurements").insert(measurements),
      admin.from("processing_runs").insert({
        observation_id: observation.id,
        analysis_job_id: job.id,
        processing_method: "skytrace_connected_bright_region_inspection",
        software_name: "SKYTRACE Scientific Analysis",
        software_version: "1.0.0",
        input_storage_path: observation.image_path,
        status: "completed",
        parameters,
        started_at: measuredAt,
        completed_at: measuredAt,
      }),
    ]);

    if (measurementSave.error) {
      console.error("SKYTRACE scientific measurement storage:", measurementSave.error);
    }
    if (processingSave.error) {
      console.error("SKYTRACE processing-run storage:", processingSave.error);
    }

    const warnings = [
      measurementSave.error ? "The analysis result was saved, but the separate scientific-measurement register could not be updated. Confirm migration 003 is applied." : null,
      processingSave.error ? "The analysis result was saved, but the processing-provenance record could not be created. Confirm migration 003 is applied." : null,
    ].filter((value): value is string => Boolean(value));
    return NextResponse.json({
      success: true,
      jobId: job.id,
      resultId: result.id,
      candidateCount,
      measurementsSaved: !measurementSave.error,
      processingRunSaved: !processingSave.error,
      warning: warnings.length ? warnings.join(" ") : null,
      savedAt: measuredAt,
    });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Invalid scientific analysis result.";
    const status = message.includes("SUPABASE_SERVICE_ROLE_KEY") ? 503 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
