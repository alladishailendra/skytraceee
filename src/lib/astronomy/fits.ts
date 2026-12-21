export type FitsPrimaryImage = {
  width: number;
  height: number;
  bitpix: number;
  bscale: number;
  bzero: number;
  bunit: string | null;
  objectName: string | null;
  dateObserved: string | null;
  data: Float64Array;
};

function readHeaderValue(card: string): string | number | boolean | null {
  const raw = card.slice(10).split("/")[0].trim();
  if (!raw) return null;

  if (raw.startsWith("'")) {
    const end = raw.lastIndexOf("'");
    return (end > 0 ? raw.slice(1, end) : raw.slice(1))
      .replace(/''/g, "'")
      .trim();
  }

  if (raw === "T") return true;
  if (raw === "F") return false;

  const numeric = Number(raw.replace(/[dD]/g, "E"));
  return Number.isFinite(numeric) ? numeric : null;
}

export function parseFitsPrimaryImage(buffer: ArrayBuffer): FitsPrimaryImage {
  const bytes = new Uint8Array(buffer);
  const header: Record<string, string | number | boolean | null> = {};
  let offset = 0;
  let endFound = false;

  while (offset + 80 <= bytes.length) {
    const card = new TextDecoder("ascii").decode(bytes.subarray(offset, offset + 80));
    offset += 80;
    const keyword = card.slice(0, 8).trim();

    if (keyword === "END") {
      endFound = true;
      break;
    }

    if (!keyword || card[8] !== "=") continue;
    header[keyword] = readHeaderValue(card);
  }

  if (!endFound) {
    throw new Error("This file does not contain a complete FITS header with an END card.");
  }

  const dataOffset = Math.ceil(offset / 2880) * 2880;
  const bitpix = Number(header.BITPIX);
  const naxis = Number(header.NAXIS);
  const width = Number(header.NAXIS1);
  const height = Number(header.NAXIS2);

  if (!Number.isInteger(naxis) || naxis < 2) {
    throw new Error("The FITS primary HDU is not a two-dimensional image.");
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error("The FITS image dimensions are missing or invalid.");
  }
  if (width * height > 12_000_000) {
    throw new Error("This FITS image exceeds the 12-megapixel processing limit for the browser workbench.");
  }
  if (![8, 16, 32, 64, -32, -64].includes(bitpix)) {
    throw new Error("Unsupported FITS BITPIX value: " + bitpix + ". Supported formats are 8, 16, 32, 64, -32 and -64.");
  }

  const bytesPerPixel = Math.abs(bitpix) / 8;
  const pixelCount = width * height;
  const requiredBytes = pixelCount * bytesPerPixel;

  if (dataOffset + requiredBytes > buffer.byteLength) {
    throw new Error("The FITS image data is truncated or incomplete.");
  }

  const view = new DataView(buffer);
  const scale = typeof header.BSCALE === "number" ? header.BSCALE : 1;
  const zero = typeof header.BZERO === "number" ? header.BZERO : 0;
  const blank = typeof header.BLANK === "number" ? header.BLANK : null;
  const data = new Float64Array(pixelCount);
  let finitePixels = 0;

  for (let index = 0; index < pixelCount; index++) {
    const position = dataOffset + index * bytesPerPixel;
    let raw: number;

    switch (bitpix) {
      case 8:
        raw = view.getUint8(position);
        break;
      case 16:
        raw = view.getInt16(position, false);
        break;
      case 32:
        raw = view.getInt32(position, false);
        break;
      case 64: {
        const integer = view.getBigInt64(position, false);
        const limit = BigInt(Number.MAX_SAFE_INTEGER);
        if (integer > limit || integer < -limit) {
          throw new Error("This FITS file uses 64-bit integer pixel values outside JavaScript's exact integer range. It cannot be processed without losing precision.");
        }
        raw = Number(integer);
        break;
      }
      case -32:
        raw = view.getFloat32(position, false);
        break;
      case -64:
        raw = view.getFloat64(position, false);
        break;
      default:
        throw new Error("Unsupported FITS pixel format.");
    }

    if (blank !== null && bitpix > 0 && raw === blank) {
      data[index] = Number.NaN;
      continue;
    }

    const value = raw * scale + zero;
    data[index] = Number.isFinite(value) ? value : Number.NaN;
    if (Number.isFinite(data[index])) finitePixels++;
  }

  if (finitePixels === 0) {
    throw new Error("The FITS primary image contains no finite pixel values.");
  }

  return {
    width,
    height,
    bitpix,
    bscale: scale,
    bzero: zero,
    bunit: typeof header.BUNIT === "string" ? header.BUNIT : null,
    objectName: typeof header.OBJECT === "string" ? header.OBJECT : null,
    dateObserved: typeof header.DATE_OBS === "string" ? header.DATE_OBS : null,
    data,
  };
}

export function createFitsPreview(
  frame: FitsPrimaryImage,
  maximumDimension = 1800
): string {
  const scale = Math.min(1, maximumDimension / Math.max(frame.width, frame.height));
  const width = Math.max(1, Math.round(frame.width * scale));
  const height = Math.max(1, Math.round(frame.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Your browser could not create a FITS preview canvas.");

  const sampleStep = Math.max(1, Math.floor(frame.data.length / 50000));
  const sample: number[] = [];
  for (let index = 0; index < frame.data.length; index += sampleStep) {
    const value = frame.data[index];
    if (Number.isFinite(value)) sample.push(value);
  }
  sample.sort((a, b) => a - b);

  if (!sample.length) {
    throw new Error("The FITS image has no valid pixels to display.");
  }

  const lower = sample[Math.floor((sample.length - 1) * 0.01)];
  const upper = sample[Math.floor((sample.length - 1) * 0.995)];
  const range = Math.max(Number.EPSILON, upper - lower);
  const stretchScale = Math.asinh(12);

  const output = context.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const sourceY = Math.min(frame.height - 1, Math.floor(y / scale));
    for (let x = 0; x < width; x++) {
      const sourceX = Math.min(frame.width - 1, Math.floor(x / scale));
      const value = frame.data[sourceY * frame.width + sourceX];
      const normalized = Number.isFinite(value)
        ? Math.max(0, Math.min(1, (value - lower) / range))
        : 0;
      const stretched = Math.asinh(normalized * 12) / stretchScale;
      const gray = Math.round(stretched * 255);
      const offset = (y * width + x) * 4;
      output.data[offset] = gray;
      output.data[offset + 1] = gray;
      output.data[offset + 2] = gray;
      output.data[offset + 3] = 255;
    }
  }

  context.putImageData(output, 0, 0);
  return canvas.toDataURL("image/png");
}
