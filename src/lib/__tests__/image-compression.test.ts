import { describe, expect, it, vi } from "vitest";
import { ALLOWED_IMAGE_MIMES, MAX_SCREENSHOTS } from "@/consts";
import {
  DEFAULT_JPEG_QUALITY,
  DEFAULT_MAX_IMAGE_DIMENSION,
  calculateScaledDimensions,
  compressImageFile,
  compressImageFiles,
  isSupportedImageMime,
  stripDataUrlPrefix,
} from "@/lib/image-compression";
import type { ScreenshotPayload } from "@/types";

function makeFile(name: string, type: string, content = "fake-bytes"): File {
  return new File([content], name, { type });
}

describe("image-compression constants", () => {
  it("exports expected default compression constants", () => {
    expect(DEFAULT_MAX_IMAGE_DIMENSION).toBe(1024);
    expect(DEFAULT_JPEG_QUALITY).toBe(0.8);
  });
});

describe("calculateScaledDimensions", () => {
  it("returns original integer dimensions when both width and height are <= maxDimension", () => {
    expect(calculateScaledDimensions(800, 600)).toEqual({
      width: 800,
      height: 600,
    });
    expect(calculateScaledDimensions(1024, 1024)).toEqual({
      width: 1024,
      height: 1024,
    });
    expect(calculateScaledDimensions(400, 300, 512)).toEqual({
      width: 400,
      height: 300,
    });
  });

  it("scales landscape images proportionally so width equals maxDimension", () => {
    expect(calculateScaledDimensions(2048, 1024)).toEqual({
      width: 1024,
      height: 512,
    });
    expect(calculateScaledDimensions(2000, 1001, 1024)).toEqual({
      width: 1024,
      height: 513,
    });
  });

  it("scales portrait images proportionally so height equals maxDimension", () => {
    expect(calculateScaledDimensions(1024, 2048)).toEqual({
      width: 512,
      height: 1024,
    });
    expect(calculateScaledDimensions(1001, 2000, 1024)).toEqual({
      width: 513,
      height: 1024,
    });
  });

  it("scales square images larger than maxDimension to maxDimension x maxDimension", () => {
    expect(calculateScaledDimensions(2048, 2048)).toEqual({
      width: 1024,
      height: 1024,
    });
  });

  it("clamps scaled minor dimension to at least 1 for extreme aspect ratios", () => {
    expect(calculateScaledDimensions(10000, 1, 100)).toEqual({
      width: 100,
      height: 1,
    });
    expect(calculateScaledDimensions(1, 10000, 100)).toEqual({
      width: 1,
      height: 100,
    });
  });

  it("throws on non-positive or non-finite dimensions", () => {
    expect(() => calculateScaledDimensions(0, 100)).toThrow();
    expect(() => calculateScaledDimensions(100, 0)).toThrow();
    expect(() => calculateScaledDimensions(-10, 100)).toThrow();
    expect(() => calculateScaledDimensions(100, -10)).toThrow();
    expect(() => calculateScaledDimensions(Number.NaN, 100)).toThrow();
    expect(() => calculateScaledDimensions(100, Number.NaN)).toThrow();
    expect(() => calculateScaledDimensions(Number.POSITIVE_INFINITY, 100)).toThrow();
    expect(() => calculateScaledDimensions(100, Number.NEGATIVE_INFINITY)).toThrow();
    expect(() => calculateScaledDimensions(100, 100, 0)).toThrow();
    expect(() => calculateScaledDimensions(100, 100, Number.NaN)).toThrow();
  });
});

describe("stripDataUrlPrefix", () => {
  it("extracts base64 payload from valid image data URLs", () => {
    expect(stripDataUrlPrefix("data:image/jpeg;base64,/9j/4AAQSkZJRg==")).toBe(
      "/9j/4AAQSkZJRg=="
    );
    expect(stripDataUrlPrefix("data:image/png;base64,iVBORw0KGgo=")).toBe(
      "iVBORw0KGgo="
    );
    expect(stripDataUrlPrefix("data:image/webp;base64,UklGRg==")).toBe(
      "UklGRg=="
    );
  });

  it("throws when data URL is empty, malformed, non-image, or has empty payload", () => {
    expect(() => stripDataUrlPrefix("")).toThrow();
    expect(() => stripDataUrlPrefix("not-a-data-url")).toThrow();
    expect(() => stripDataUrlPrefix("data:text/plain;base64,SGVsbG8=")).toThrow();
    expect(() => stripDataUrlPrefix("data:image/jpeg,rawdata")).toThrow();
    expect(() => stripDataUrlPrefix("data:image/jpeg;base64,")).toThrow();
  });
});

describe("isSupportedImageMime", () => {
  it("returns true for all ALLOWED_IMAGE_MIMES", () => {
    for (const mime of ALLOWED_IMAGE_MIMES) {
      expect(isSupportedImageMime(mime)).toBe(true);
    }
  });

  it("returns false for unsupported MIME types", () => {
    expect(isSupportedImageMime("image/gif")).toBe(false);
    expect(isSupportedImageMime("image/svg+xml")).toBe(false);
    expect(isSupportedImageMime("application/pdf")).toBe(false);
    expect(isSupportedImageMime("")).toBe(false);
  });
});

describe("compressImageFile", () => {
  it("rejects unsupported MIME types before loading image", async () => {
    const loadImage = vi.fn();
    const createCanvas = vi.fn();

    await expect(
      compressImageFile(makeFile("anim.gif", "image/gif"), {
        loadImage,
        createCanvas,
      })
    ).rejects.toThrow();

    await expect(
      compressImageFile(makeFile("doc.pdf", "application/pdf"), {
        loadImage,
        createCanvas,
      })
    ).rejects.toThrow();

    expect(loadImage).not.toHaveBeenCalled();
    expect(createCanvas).not.toHaveBeenCalled();
  });

  it("scales, draws, encodes to JPEG with default quality, strips prefix, calls cleanup, and returns payload", async () => {
    const source = { mockSource: true } as unknown as CanvasImageSource;
    const cleanup = vi.fn();
    const drawImage = vi.fn();
    const toDataURL = vi
      .fn()
      .mockReturnValue("data:image/jpeg;base64,compressedBase64Data==");
    const getContext = vi.fn().mockReturnValue({ drawImage });
    const createCanvas = vi.fn().mockReturnValue({ getContext, toDataURL });
    const loadImage = vi.fn().mockResolvedValue({
      width: 2048,
      height: 1024,
      source,
      cleanup,
    });

    const result = await compressImageFile(
      makeFile("screenshot.png", "image/png"),
      { loadImage, createCanvas }
    );

    expect(loadImage).toHaveBeenCalledTimes(1);
    expect(createCanvas).toHaveBeenCalledWith(1024, 512);
    expect(getContext).toHaveBeenCalledWith("2d");
    expect(drawImage).toHaveBeenCalledWith(source, 0, 0, 1024, 512);
    expect(toDataURL).toHaveBeenCalledWith("image/jpeg", DEFAULT_JPEG_QUALITY);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      data: "compressedBase64Data==",
      mimeType: "image/jpeg",
    });
  });

  it("respects custom maxDimension and quality options", async () => {
    const source = { mockSource: true } as unknown as CanvasImageSource;
    const cleanup = vi.fn();
    const drawImage = vi.fn();
    const toDataURL = vi
      .fn()
      .mockReturnValue("data:image/jpeg;base64,customPayload");
    const createCanvas = vi.fn().mockReturnValue({
      getContext: () => ({ drawImage }),
      toDataURL,
    });
    const loadImage = vi.fn().mockResolvedValue({
      width: 800,
      height: 1600,
      source,
      cleanup,
    });

    const result = await compressImageFile(
      makeFile("photo.webp", "image/webp"),
      {
        loadImage,
        createCanvas,
        maxDimension: 600,
        quality: 0.65,
      }
    );

    expect(createCanvas).toHaveBeenCalledWith(300, 600);
    expect(drawImage).toHaveBeenCalledWith(source, 0, 0, 300, 600);
    expect(toDataURL).toHaveBeenCalledWith("image/jpeg", 0.65);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      data: "customPayload",
      mimeType: "image/jpeg",
    });
  });

  it("throws and still calls cleanup when canvas 2D context is null", async () => {
    const source = { mockSource: true } as unknown as CanvasImageSource;
    const cleanup = vi.fn();
    const loadImage = vi.fn().mockResolvedValue({
      width: 500,
      height: 500,
      source,
      cleanup,
    });
    const createCanvas = vi.fn().mockReturnValue({
      getContext: () => null,
      toDataURL: vi.fn(),
    });

    await expect(
      compressImageFile(makeFile("photo.jpg", "image/jpeg"), {
        loadImage,
        createCanvas,
      })
    ).rejects.toThrow();

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("throws and still calls cleanup when toDataURL produces invalid data", async () => {
    const source = { mockSource: true } as unknown as CanvasImageSource;
    const cleanup = vi.fn();
    const loadImage = vi.fn().mockResolvedValue({
      width: 500,
      height: 500,
      source,
      cleanup,
    });
    const createCanvas = vi.fn().mockReturnValue({
      getContext: () => ({ drawImage: vi.fn() }),
      toDataURL: () => "data:,",
    });

    await expect(
      compressImageFile(makeFile("photo.jpg", "image/jpeg"), {
        loadImage,
        createCanvas,
      })
    ).rejects.toThrow();

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("calls cleanup even when drawImage throws", async () => {
    const source = { mockSource: true } as unknown as CanvasImageSource;
    const cleanup = vi.fn();
    const loadImage = vi.fn().mockResolvedValue({
      width: 500,
      height: 500,
      source,
      cleanup,
    });
    const createCanvas = vi.fn().mockReturnValue({
      getContext: () => ({
        drawImage: () => {
          throw new Error("draw failed");
        },
      }),
      toDataURL: vi.fn(),
    });

    await expect(
      compressImageFile(makeFile("photo.jpg", "image/jpeg"), {
        loadImage,
        createCanvas,
      })
    ).rejects.toThrow("draw failed");

    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});

describe("compressImageFiles", () => {
  it("returns an empty array when given no files", async () => {
    const compressOne = vi.fn();
    await expect(compressImageFiles([], undefined, compressOne)).resolves.toEqual([]);
    expect(compressOne).not.toHaveBeenCalled();
  });

  it("caps files to MAX_SCREENSHOTS by default and preserves order", async () => {
    const files = [
      makeFile("1.jpg", "image/jpeg"),
      makeFile("2.png", "image/png"),
      makeFile("3.webp", "image/webp"),
      makeFile("4.jpg", "image/jpeg"),
      makeFile("5.jpg", "image/jpeg"),
    ];
    const compressOne = vi.fn(
      async (file: File): Promise<ScreenshotPayload> => ({
        data: `encoded-${file.name}`,
        mimeType: "image/jpeg",
      })
    );

    const results = await compressImageFiles(files, undefined, compressOne);

    expect(compressOne).toHaveBeenCalledTimes(MAX_SCREENSHOTS);
    expect(results).toEqual([
      { data: "encoded-1.jpg", mimeType: "image/jpeg" },
      { data: "encoded-2.png", mimeType: "image/jpeg" },
      { data: "encoded-3.webp", mimeType: "image/jpeg" },
    ]);
  });

  it("caps files to a custom maxFiles limit and preserves order", async () => {
    const files = [
      makeFile("a.jpg", "image/jpeg"),
      makeFile("b.jpg", "image/jpeg"),
      makeFile("c.jpg", "image/jpeg"),
    ];
    const compressOne = vi.fn(
      async (file: File): Promise<ScreenshotPayload> => ({
        data: `encoded-${file.name}`,
        mimeType: "image/jpeg",
      })
    );

    const results = await compressImageFiles(files, 2, compressOne);

    expect(compressOne).toHaveBeenCalledTimes(2);
    expect(results).toEqual([
      { data: "encoded-a.jpg", mimeType: "image/jpeg" },
      { data: "encoded-b.jpg", mimeType: "image/jpeg" },
    ]);
  });

  it("returns empty array when maxFiles is 0", async () => {
    const files = [makeFile("a.jpg", "image/jpeg")];
    const compressOne = vi.fn();

    await expect(compressImageFiles(files, 0, compressOne)).resolves.toEqual([]);
    expect(compressOne).not.toHaveBeenCalled();
  });
});
