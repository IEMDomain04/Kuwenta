import { Image, Platform } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import { isKuwePhoto } from './domain/kuwe-appearance';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export function kuwePhotoUri(photo: string | null | undefined): string | undefined {
  if (!isKuwePhoto(photo)) return undefined;
  if (photo.startsWith('data:')) return photo;
  return FS.documentDirectory ? FS.documentDirectory + 'kuwe-photos/' + photo : undefined;
}

async function checkDimensions(uri: string) {
  const { width, height } = await Image.getSize(uri).catch(() => { throw new Error('Choose another photo. This image could not be opened.'); });
  if (width <= 0 || height <= 0 || !Number.isFinite(width * height) || Math.max(width, height) > 8192 || width * height > 32_000_000) {
    throw new Error('Choose a smaller photo, up to 8192 pixels per side and 32 megapixels.');
  }
}

/** Uses only native modules already present in the existing APK. */
export async function chooseKuwePhoto(): Promise<string | null> {
  if (Platform.OS === 'web') {
    const photo = await chooseBrowserPhoto();
    if (photo) await checkDimensions(photo);
    return photo;
  }
  const { File, Directory, Paths, FileMode } = await import('expo-file-system');
  const selected = await File.pickFileAsync({ mimeTypes: ['image/jpeg', 'image/png', 'image/webp'], multipleFiles: false });
  if (selected.canceled) return null;
  const source = selected.result;
  let reportedSize: number | null = null;
  try { reportedSize = source.size; } catch { /* Verify the private copy if the provider omits metadata. */ }
  if (reportedSize !== null && reportedSize > MAX_PHOTO_BYTES) throw new Error('Choose a JPG, PNG or WebP photo up to 10 MB.');
  const folder = new Directory(Paths.document, 'kuwe-photos');
  folder.create({ intermediates: true, idempotent: true });
  const { randomUUID } = await import('expo-crypto');
  const id = randomUUID();
  const file = new File(folder, 'kuwe-photo-' + id + '.tmp');
  try {
    await source.copy(file);
    if (!file.size || file.size > MAX_PHOTO_BYTES) throw new Error('Choose a JPG, PNG or WebP photo up to 10 MB.');
    const handle = file.open(FileMode.ReadOnly);
    let header: Uint8Array;
    try { header = handle.readBytes(12); } finally { handle.close(); }
    const jpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => header[index] === value);
    const webp = header[0] === 82 && header[1] === 73 && header[2] === 70 && header[3] === 70 && header[8] === 87 && header[9] === 69 && header[10] === 66 && header[11] === 80;
    if (!jpeg && !png && !webp) throw new Error('Choose a JPG, PNG or WebP photo.');
    await checkDimensions(file.uri);
    const filename = 'kuwe-photo-' + id + (png ? '.png' : webp ? '.webp' : '.jpg');
    await file.move(new File(folder, filename));
    return filename;
  } catch (error) {
    try { if (file.exists) file.delete(); } catch { /* Do not replace the original selection or saved photo. */ }
    throw error;
  }
}

/** Browser file input keeps web support without adding a native dependency. */
function chooseBrowserPhoto(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; input.style.display = 'none';
    function finish(photo: string | null, error?: Error) { input.remove(); if (error) reject(error); else resolve(photo); }
    input.oncancel = () => finish(null);
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) { finish(null); return; }
      if (file.size > 1_490_000) { finish(null, new Error('Choose a smaller JPG, PNG or WebP photo for your browser.')); return; }
      const reader = new FileReader();
      reader.onerror = () => finish(null, new Error('Could not read this photo.'));
      reader.onload = () => {
        if (isKuwePhoto(reader.result)) finish(reader.result);
        else finish(null, new Error('Choose a smaller JPG, PNG or WebP photo for your browser.'));
      };
      reader.readAsDataURL(file);
    };
    document.body.appendChild(input);
    input.click();
  });
}

export async function removeKuwePhoto(photo: string | null | undefined) {
  const uri = kuwePhotoUri(photo);
  if (uri?.startsWith('file://')) await FS.deleteAsync(uri, { idempotent: true });
}
