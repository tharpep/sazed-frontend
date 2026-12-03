export const MAX_EDGE = 2048;
export const MAX_IMAGES = 10;

export const UNREADABLE =
  "Couldn't read this image. iPhone photos (HEIC) open only in Safari; a screenshot or a JPEG works anywhere.";

export function fitWithin(width: number, height: number, max = MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Safari before 17 hands back a PNG when asked for WebP, which would be far larger than a JPEG. */
export function needsJpeg(blob: Blob | null): boolean {
  return blob?.type !== "image/webp";
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Firefox ignores createImageBitmap's resize options, so the canvas does the shrinking. */
export async function prepareImage(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(UNREADABLE);
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(UNREADABLE);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const webp = await toBlob(canvas, "image/webp", 0.8);
  const blob = needsJpeg(webp) ? await toBlob(canvas, "image/jpeg", 0.85) : webp;
  if (!blob) throw new Error(UNREADABLE);
  return blob;
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
