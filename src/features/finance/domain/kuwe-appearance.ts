export const KUWE_COLORS = [
  { id: 'blue', label: 'Green', hex: '#A9C77C' },
  { id: 'emerald', label: 'Emerald', hex: '#179C71' },
  { id: 'teal', label: 'Teal', hex: '#0F9DAD' },
  { id: 'navy', label: 'Navy', hex: '#426A9C' },
  { id: 'purple', label: 'Purple', hex: '#9564D8' },
] as const;
export type KuweColor = typeof KUWE_COLORS[number]['id'];
export function isKuweColor(value: unknown): value is KuweColor {
  return KUWE_COLORS.some(color => color.id === value);
}
export function readKuweColor(value: unknown): KuweColor { return isKuweColor(value) ? value : 'blue'; }

// Keep the legacy 'blue' preference key for the original appearance so saved settings remain valid.
// Select the green wallet body, excluding cream hands, gold details, and dark outlines.
export const KUWE_COLOR_MASK = [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, -12,12,0,0,-0.08];
export const KUWE_LIGHT_MASK = [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 1.5,3,1.5,0,-1.5];
export function kuweTintMatrix(color: KuweColor): number[] {
  const hex = KUWE_COLORS.find(option => option.id === color)!.hex;
  const channels = [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255/0.6);
  return [...channels.flatMap(channel => [0.2126*channel,0.7152*channel,0.0722*channel,0,0]),0,0,0,1,0];
}


/** Store private photo filenames, not device-specific absolute paths. */
export function isKuwePhoto(value: unknown): value is string {
  return typeof value === 'string' && (/^kuwe-photo-[a-zA-Z0-9-]+\.(?:jpg|png|webp)$/.test(value) ||
    value.length <= 2_000_000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value));
}

/** Only selectable poses are persisted; privacy and financial reactions stay temporary. */
export const KUWE_POSES = ['friendly', 'celebrating', 'coin-wink', 'waving', 'thinking', 'holding-coin'] as const;
export type KuwePose = typeof KUWE_POSES[number];
export function isKuwePose(value: unknown): value is KuwePose {
  return KUWE_POSES.some(pose => pose === value);
}
export function readKuwePose(value: unknown): KuwePose { return isKuwePose(value) ? value : 'friendly'; }

/** Keep dark linework and make the wallet fill transparent for pose thumbnails. */
export function kuweOutlineMatrix(hex: string): number[] {
  const [red, green, blue] = [1,3,5].map(start => parseInt(hex.slice(start,start+2),16) / 255);
  return [0,0,0,0,red, 0,0,0,0,green, 0,0,0,0,blue, -4,-4,-4,3,0];
}
