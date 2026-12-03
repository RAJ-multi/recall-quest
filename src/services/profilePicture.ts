import { AVATAR_DATA_LIMIT } from '../types/profile.ts';

export const PICTURE_MAX_MIB = 8;
export const PICTURE_FILE_TYPES = 'image/jpeg,image/png,image/webp';
export type PictureError = 'pictureFormat' | 'pictureSize' | 'pictureDimensions' | 'pictureInvalid';

const MAX_EDGE = 8192;
const MAX_PIXELS = 24_000_000;
const CROP_EDGE = 320;

function dimensionsAllowed(width: number, height: number) {
  return width > 0 && height > 0 && width <= MAX_EDGE && height <= MAX_EDGE && width * height <= MAX_PIXELS;
}

function jpegSize(bytes: Uint8Array, view: DataView): [number, number] | undefined {
  // JPEG frame markers contain the dimensions before the compressed scan.
  for (let offset = 2; offset + 8 < bytes.length;) {
    if (bytes[offset++] !== 0xff) return;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (offset + 7 >= bytes.length || marker === 0xda || marker === 0xd9) return;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) return;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (length < 8) return;
      return [view.getUint16(offset + 5), view.getUint16(offset + 3)];
    }
    offset += length;
  }
}

function readHeader(buffer: ArrayBuffer) {
  if (buffer.byteLength < 30) return;
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a &&
      view.getUint32(12) === 0x49484452) {
    return { type: 'image/png', size: [view.getUint32(16), view.getUint32(20)] };
  }
  if (view.getUint16(0) === 0xffd8) {
    return { type: 'image/jpeg', size: jpegSize(bytes, view) };
  }
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57454250) return;

  const read24 = (index: number) => bytes[index] | bytes[index + 1] << 8 | bytes[index + 2] << 16;
  switch (view.getUint32(12)) {
    case 0x56503858: // VP8X
      return { type: 'image/webp', size: [1 + read24(24), 1 + read24(27)] };
    case 0x5650384c: { // VP8L
      const bits = view.getUint32(21, true);
      if (bytes[20] !== 0x2f) return;
      return { type: 'image/webp', size: [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)] };
    }
    case 0x56503820: // VP8
      if (read24(23) !== 0x2a019d) return;
      return { type: 'image/webp', size: [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff] };
  }
}

export async function decodeProfilePicture(file: File): Promise<{ bitmap: ImageBitmap } | { error: PictureError }> {
  if (file.size > PICTURE_MAX_MIB * 1024 * 1024) return { error: 'pictureSize' };
  if (file.type && !PICTURE_FILE_TYPES.split(',').includes(file.type)) return { error: 'pictureFormat' };
  try {
    const header = readHeader(await file.arrayBuffer());
    if (!header || (file.type && header.type !== file.type)) return { error: 'pictureFormat' };
    if (!header.size) return { error: 'pictureInvalid' };
    if (!dimensionsAllowed(header.size[0], header.size[1])) return { error: 'pictureDimensions' };

    const bitmap = await createImageBitmap(file);
    if (!dimensionsAllowed(bitmap.width, bitmap.height)) {
      bitmap.close();
      return { error: 'pictureDimensions' };
    }
    return { bitmap };
  } catch {
    return { error: 'pictureInvalid' };
  }
}

export interface PictureCrop {
  zoom: number;
  x: number;
  y: number;
}

export const DEFAULT_CROP: PictureCrop = { zoom: 1, x: 0, y: 0 };

export function drawPictureCrop(canvas: HTMLCanvasElement, bitmap: ImageBitmap, crop: PictureCrop) {
  const edge = Math.min(bitmap.width, bitmap.height) / crop.zoom;
  const x = (bitmap.width - edge) * (crop.x + 100) / 200;
  const y = (bitmap.height - edge) * (crop.y + 100) / 200;
  const context = canvas.getContext('2d');
  if (!context) return false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, x, y, edge, edge, 0, 0, canvas.width, canvas.height);
  return true;
}

export function encodeProfilePicture(bitmap: ImageBitmap, crop: PictureCrop): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CROP_EDGE;
    if (!drawPictureCrop(canvas, bitmap, crop)) return null;
    const webp = canvas.toDataURL('image/webp', 0.85);
    if (webp.startsWith('data:image/webp;base64,') && webp.length <= AVATAR_DATA_LIMIT) return webp;

    const context = canvas.getContext('2d')!;
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#334155';
    context.fillRect(0, 0, CROP_EDGE, CROP_EDGE);
    const jpeg = canvas.toDataURL('image/jpeg', 0.8);
    return jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= AVATAR_DATA_LIMIT ? jpeg : null;
  } catch {
    return null;
  }
}
