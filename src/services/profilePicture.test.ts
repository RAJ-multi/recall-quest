import { afterEach, expect, it, vi } from 'vitest';
import { decodeProfilePicture, PICTURE_MAX_MIB } from './profilePicture.ts';

afterEach(() => vi.unstubAllGlobals());

function pngHeader(width: number, height: number) {
  const data = new DataView(new ArrayBuffer(33));
  data.setUint32(0, 0x89504e47);
  data.setUint32(4, 0x0d0a1a0a);
  data.setUint32(12, 0x49484452);
  data.setUint32(16, width);
  data.setUint32(20, height);
  return data.buffer;
}

it('rejects unsupported MIME types and content that only claims to be an image', async () => {
  const decode = vi.fn();
  vi.stubGlobal('createImageBitmap', decode);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><title>Unsupported file</title></svg>';
  await expect(decodeProfilePicture(new File([svg], 'photo.svg', { type: 'image/svg+xml' })))
    .resolves.toEqual({ error: 'pictureFormat' });
  await expect(decodeProfilePicture(new File([svg], 'photo.png', { type: 'image/png' })))
    .resolves.toEqual({ error: 'pictureFormat' });
  await expect(decodeProfilePicture(new File([pngHeader(320, 320)], 'photo.jpg', { type: 'image/jpeg' })))
    .resolves.toEqual({ error: 'pictureFormat' });
  expect(decode).not.toHaveBeenCalled();
});

it('rejects excessive file and pixel sizes before decoding', async () => {
  const decode = vi.fn();
  vi.stubGlobal('createImageBitmap', decode);
  const data = new Uint8Array(PICTURE_MAX_MIB * 1024 * 1024 + 1);
  await expect(decodeProfilePicture(new File([data], 'photo.png', { type: 'image/png' })))
    .resolves.toEqual({ error: 'pictureSize' });
  await expect(decodeProfilePicture(new File([pngHeader(6000, 6000)], 'photo.png', { type: 'image/png' })))
    .resolves.toEqual({ error: 'pictureDimensions' });
  expect(decode).not.toHaveBeenCalled();
});

it('handles decoder failures and leaves bounded bitmaps available for cropping', async () => {
  const bitmap = { width: 480, height: 320, close: vi.fn() };
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValueOnce(new Error('Corrupt image')).mockResolvedValueOnce(bitmap));
  const file = new File([pngHeader(480, 320)], 'photo.png', { type: 'image/png' });
  await expect(decodeProfilePicture(file)).resolves.toEqual({ error: 'pictureInvalid' });
  await expect(decodeProfilePicture(file)).resolves.toEqual({ bitmap });
});
