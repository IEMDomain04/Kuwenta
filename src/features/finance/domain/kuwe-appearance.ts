export const KUWE_COLORS = [
  { id: 'blue', label: 'Original blue', hex: '#05BCE7' },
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

// Select blue/cyan color areas, leaving white gloves, red mouths and dark outlines alone.
export const KUWE_CYAN_MASK = [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, -3,3,0,0,-0.45];
export const KUWE_BLUE_MASK = [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, -2.1,-3.9,6,0,-0.7];
export function kuweTintMatrix(color: KuweColor): number[] {
  const hex = KUWE_COLORS.find(option => option.id === color)!.hex;
  const channels = [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255/0.6);
  return [...channels.flatMap(channel => [0.2126*channel,0.7152*channel,0.0722*channel,0,0]),0,0,0,1,0];
}
