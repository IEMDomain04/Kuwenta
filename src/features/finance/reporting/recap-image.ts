/** Image export uses only the dedicated share preview, never the private recap screen. */
export async function shareRecapImage(base64: string, month: string): Promise<void> {
  const Sharing = await import('expo-sharing');
  if (!await Sharing.isAvailableAsync()) throw new Error('Image sharing is unavailable on this device.');
  const FS = await import('expo-file-system/legacy');
  const { randomUUID } = await import('expo-crypto');
  if (!FS.cacheDirectory) throw new Error('Image storage is unavailable.');
  const uri = FS.cacheDirectory + 'kuwenta-recap-' + month + '-' + randomUUID() + '.png';
  try {
    await FS.writeAsStringAsync(uri, base64, { encoding: FS.EncodingType.Base64 });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share monthly recap' });
  } finally {
    await FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
}
/** Android's folder picker gives explicit access without requesting photo-library permission. */
export async function saveRecapImage(base64: string, month: string): Promise<boolean> {
  const FS = await import('expo-file-system/legacy');
  const permission = await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permission.granted) return false;
  const uri = await FS.StorageAccessFramework.createFileAsync(permission.directoryUri, 'kuwenta-recap-' + month, 'image/png');
  try {
    await FS.writeAsStringAsync(uri, base64, { encoding: FS.EncodingType.Base64 });
    return true;
  } catch (error) {
    await FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
    throw error;
  }
}
