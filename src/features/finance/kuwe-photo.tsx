import { Platform } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import { isKuwePhoto } from './domain/kuwe-appearance';

export function kuwePhotoUri(photo: string | null | undefined): string | undefined {
  if (!isKuwePhoto(photo)) return undefined;
  if (photo.startsWith('data:')) return photo;
  return FS.documentDirectory ? FS.documentDirectory + 'kuwe-photos/' + photo : undefined;
}
export async function chooseKuwePhoto(): Promise<string | null> {
  const Picker = await import('expo-image-picker');
  const picked = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, allowsMultipleSelection: false, quality: 1, exif: false });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1600) context.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
  try {
    const image = await context.renderAsync();
    try {
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: Platform.OS === 'web' });
    if (Platform.OS === 'web') {
      const photo = 'data:image/jpeg;base64,' + result.base64;
      if (!isKuwePhoto(photo)) throw new Error('Choose a smaller photo.');
      return photo;
    }
    if (!FS.documentDirectory) throw new Error('Photo storage is unavailable.');
    const folder = FS.documentDirectory + 'kuwe-photos/';
    await FS.makeDirectoryAsync(folder, { intermediates: true });
    const { randomUUID } = await import('expo-crypto');
    const filename = 'kuwe-photo-' + randomUUID() + '.jpg';
    try { await FS.copyAsync({ from: result.uri, to: folder + filename }); }
    catch (error) { await FS.deleteAsync(folder + filename, { idempotent: true }).catch(() => {}); throw error; }
    return filename;
    } finally { image.release(); }
  } finally { context.release(); }
}
export async function removeKuwePhoto(photo: string | null | undefined) {
  const uri = kuwePhotoUri(photo);
  if (uri?.startsWith('file://')) await FS.deleteAsync(uri, { idempotent: true });
}
