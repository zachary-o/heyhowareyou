import { ALLOWED_IMAGE_MIMES, MAX_SCREENSHOTS } from "@/consts";
import type { AllowedImageMime, ScreenshotPayload } from "@/types";

export const DEFAULT_MAX_IMAGE_DIMENSION = 1024;
export const DEFAULT_JPEG_QUALITY = 0.8;

export interface ScaledDimensions {
  width: number;
  height: number;
}

export interface LoadedImage {
  width: number;
  height: number;
  source: CanvasImageSource;
  cleanup: () => void;
}

export interface Canvas2DContextLike {
  drawImage: (
    image: CanvasImageSource,
    dx: number,
    dy: number,
    dw: number,
    dh: number
  ) => void;
}

export interface CanvasLike {
  getContext: (contextId: "2d") => Canvas2DContextLike | null;
  toDataURL: (type?: string, quality?: number) => string;
}

export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
  loadImage?: (file: File) => Promise<LoadedImage>;
  createCanvas?: (width: number, height: number) => CanvasLike;
}

const IMAGE_DATA_URL_REGEX = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/;

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/**
 * Computes proportional integer dimensions bounded by maxDimension.
 */
export function calculateScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = DEFAULT_MAX_IMAGE_DIMENSION
): ScaledDimensions {
  if (
    !isPositiveFinite(width) ||
    !isPositiveFinite(height) ||
    !isPositiveFinite(maxDimension)
  ) {
    throw new Error("Image dimensions and maxDimension must be positive finite numbers.");
  }

  if (width <= maxDimension && height <= maxDimension) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  if (width >= height) {
    const scale = maxDimension / width;
    return {
      width: Math.max(1, Math.round(maxDimension)),
      height: Math.max(1, Math.round(height * scale)),
    };
  }

  const scale = maxDimension / height;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(maxDimension)),
  };
}

/**
 * Strips the `data:image/...;base64,` prefix and returns the raw base64 payload.
 */
export function stripDataUrlPrefix(dataUrl: string): string {
  const match = IMAGE_DATA_URL_REGEX.exec(dataUrl);
  if (!match || !match[1]) {
    throw new Error("Invalid image data URL.");
  }
  return match[1];
}

/**
 * Type guard checking whether a MIME type is in ALLOWED_IMAGE_MIMES.
 */
export function isSupportedImageMime(
  mimeType: string
): mimeType is AllowedImageMime {
  return (ALLOWED_IMAGE_MIMES as readonly string[]).includes(mimeType);
}

function defaultLoadImage(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        source: img,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to load image "${file.name}".`));
    };

    img.src = objectUrl;
  });
}

function defaultCreateCanvas(width: number, height: number): CanvasLike {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  return {
    getContext: (contextId: "2d") => canvas.getContext(contextId),
    toDataURL: (type?: string, quality?: number) =>
      canvas.toDataURL(type, quality),
  };
}

/**
 * Compresses and scales a single image File to JPEG base64 on the client.
 */
export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<ScreenshotPayload> {
  if (!isSupportedImageMime(file.type)) {
    throw new Error(
      `Unsupported image format "${file.type || "unknown"}". Use JPEG, PNG, or WebP.`
    );
  }

  const maxDimension = options.maxDimension ?? DEFAULT_MAX_IMAGE_DIMENSION;
  const quality = options.quality ?? DEFAULT_JPEG_QUALITY;
  const loadImage = options.loadImage ?? defaultLoadImage;
  const createCanvas = options.createCanvas ?? defaultCreateCanvas;

  const loaded = await loadImage(file);

  try {
    const { width, height } = calculateScaledDimensions(
      loaded.width,
      loaded.height,
      maxDimension
    );
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }

    ctx.drawImage(loaded.source, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const data = stripDataUrlPrefix(dataUrl);

    return {
      data,
      mimeType: "image/jpeg",
    };
  } finally {
    loaded.cleanup();
  }
}

/**
 * Compresses up to maxFiles image files in parallel while preserving order.
 */
export async function compressImageFiles(
  files: File[],
  maxFiles: number = MAX_SCREENSHOTS,
  compressOne: (file: File) => Promise<ScreenshotPayload> = (file) =>
    compressImageFile(file)
): Promise<ScreenshotPayload[]> {
  if (files.length === 0 || maxFiles <= 0) {
    return [];
  }

  const selected = files.slice(0, maxFiles);
  return Promise.all(selected.map((file) => compressOne(file)));
}
