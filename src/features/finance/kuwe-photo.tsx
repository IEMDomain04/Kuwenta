import { Image, Platform } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import { isKuwePhoto } from './domain/kuwe-appearance';

const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
const MAX_SAVED_BYTES = 10 * 1024 * 1024;
const MAX_SAVED_EDGE = 2048;

export function kuwePhotoUri(photo: string | null | undefined): string | undefined {
  if (!isKuwePhoto(photo)) return undefined;
  if (photo.startsWith('data:')) return photo;
  return FS.documentDirectory ? FS.documentDirectory + 'kuwe-photos/' + photo : undefined;
}

function checkPhotoDimensions(width: number, height: number) {
  if (width <= 0 || height <= 0 || !Number.isFinite(width * height) || Math.max(width, height) > 12000 || width * height > 64_000_000) {
    throw new Error('Choose a smaller photo, up to 12000 pixels per side and 64 megapixels.');
  }
}

async function checkDimensions(uri: string) {
  const size = await Image.getSize(uri).catch(() => { throw new Error('Choose another photo. This image could not be opened.'); });
  checkPhotoDimensions(size.width, size.height);
  return size;
}

/** Save an optimized private copy; never modify the gallery original or an existing saved photo. */
export async function chooseKuwePhoto(): Promise<string | null> {
  if (Platform.OS === 'web') {
    const photo = await chooseBrowserPhoto();
    if (photo) await checkDimensions(photo);
    return photo;
  }
  const { launchImageLibraryAsync } = await import('expo-image-picker');
  const selected = await launchImageLibraryAsync({
    mediaTypes: ['images'], allowsEditing: false, allowsMultipleSelection: false,
    quality: 1, exif: false, base64: false,
  });
  if (selected.canceled) return null;
  const asset = selected.assets[0];
  if (!asset?.uri) throw new Error('Choose another photo. This image could not be opened.');
  const { File, Directory, Paths } = await import('expo-file-system');
  let sourceSize = asset.fileSize;
  if (sourceSize == null) { try { sourceSize = new File(asset.uri).size; } catch { /* Some gallery providers omit size metadata. */ } }
  if (sourceSize != null && (!Number.isFinite(sourceSize) || sourceSize <= 0 || sourceSize > MAX_SOURCE_BYTES)) {
    throw new Error('Choose a photo up to 30 MB.');
  }
  const { width, height } = asset.width > 0 && asset.height > 0 ? asset : await checkDimensions(asset.uri);
  checkPhotoDimensions(width, height);
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  // PNG keeps transparency for PNG/WebP and unknown formats; ordinary photos become JPEG.
  const opaque = asset.mimeType
    ? /^image\/(?:jpeg|jpg|heic|heif)$/i.test(asset.mimeType)
    : /\.(?:jpe?g|heic|heif)$/i.test(asset.fileName ?? asset.uri);
  const format = opaque ? SaveFormat.JPEG : SaveFormat.PNG;
  const context = ImageManipulator.manipulate(asset.uri);
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | undefined;
  let optimizedUri: string | undefined;
  let file: InstanceType<typeof File> | undefined;
  try {
    if (Math.max(width, height) > MAX_SAVED_EDGE) context.resize(width >= height ? { width: MAX_SAVED_EDGE } : { height: MAX_SAVED_EDGE });
    rendered = await context.renderAsync();
    const result = await rendered.saveAsync({ format, compress: opaque ? 0.82 : 1 });
    optimizedUri = result.uri;
    const optimized = new File(result.uri);
    if (!optimized.size || optimized.size > MAX_SAVED_BYTES) throw new Error('Choose a simpler or smaller photo. This image is still too large after resizing.');
    const folder = new Directory(Paths.document, 'kuwe-photos');
    folder.create({ intermediates: true, idempotent: true });
    const { randomUUID } = await import('expo-crypto');
    const filename = 'kuwe-photo-' + randomUUID() + (opaque ? '.jpg' : '.png');
    file = new File(folder, filename);
    await optimized.copy(file);
    if (!file.size || file.size > MAX_SAVED_BYTES) throw new Error('Choose another photo. This image could not be saved.');
    return filename;
  } catch (error) {
    try { if (file?.exists) file.delete(); } catch { /* Keep the source and previous saved photo intact. */ }
    if (error instanceof Error && error.message.startsWith('Choose ')) throw error;
    throw new Error('Choose another photo. This image could not be prepared.');
  } finally {
    rendered?.release();
    context.release();
    if (optimizedUri) await FS.deleteAsync(optimizedUri, { idempotent: true }).catch(() => {});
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
