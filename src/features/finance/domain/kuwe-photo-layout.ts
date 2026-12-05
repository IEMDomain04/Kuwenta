export const KUWE_POCKET_RATIO = 1.4;
export type PhotoCrop = { zoom: number; x: number; y: number };
export const DEFAULT_PHOTO_CROP: PhotoCrop = { zoom: 1, x: 0, y: 0 };
export function readPhotoCrop(value: unknown): PhotoCrop {
  const crop = value as Partial<PhotoCrop> | null;
  return crop && typeof crop.zoom === 'number' && Number.isFinite(crop.zoom) && crop.zoom >= 1 && crop.zoom <= 4 &&
    typeof crop.x === 'number' && Number.isFinite(crop.x) && Math.abs(crop.x) <= 1 &&
    typeof crop.y === 'number' && Number.isFinite(crop.y) && Math.abs(crop.y) <= 1
    ? { zoom: crop.zoom, x: crop.x, y: crop.y } : { ...DEFAULT_PHOTO_CROP };
}
/** The same cover geometry is used in the crop editor and the wallet preview. */
export function photoPlacement(width: number, height: number, frameWidth: number, frameHeight: number, crop: PhotoCrop) {
  if (![width, height, frameWidth, frameHeight].every(value => Number.isFinite(value) && value > 0)) throw new Error('Invalid photo size.');
  const scale = Math.max(frameWidth / width, frameHeight / height) * crop.zoom;
  const drawnWidth = width * scale, drawnHeight = height * scale;
  const maxX = Math.max(0, (drawnWidth - frameWidth) / 2), maxY = Math.max(0, (drawnHeight - frameHeight) / 2);
  return { width: drawnWidth, height: drawnHeight, left: -maxX + crop.x * maxX, top: -maxY + crop.y * maxY, maxX, maxY };
}
export function boundZoom(scale: number, x: number, y: number, limits: { x: number; y: number }) {
  return { scale: Math.max(1, Math.min(4, scale)), x: Math.max(-limits.x, Math.min(limits.x, x)), y: Math.max(-limits.y, Math.min(limits.y, y)) };
}
