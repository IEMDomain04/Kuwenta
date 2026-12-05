import { DEFAULT_PHOTO_CROP, readPhotoCrop, type PhotoCrop } from '@/features/finance/domain/kuwe-photo-layout';
import 'expo-sqlite/localStorage/install';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { isKuweColor, isKuwePhoto, isKuwePose, readKuwePose, readKuweColor, type KuweColor, type KuwePose } from '@/features/finance/domain/kuwe-appearance';

const key = 'kuwenta.kuweAppearance';
type Appearance = { pose: KuwePose; color: KuweColor; photo: string | null; crop: PhotoCrop };
const Context = createContext({ pose: 'friendly' as KuwePose, color: 'blue' as KuweColor, photo: null as string | null, crop: DEFAULT_PHOTO_CROP, setColor: (_color: KuweColor) => {}, saveAppearance: (_color: KuweColor, _photo: string | null, _crop?: PhotoCrop, _pose?: KuwePose) => {} });
export function KuweAppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState<Appearance>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (saved && isKuweColor(saved.color)) return { pose: readKuwePose(saved.pose), color: saved.color, photo: isKuwePhoto(saved.photo) ? saved.photo : null, crop: readPhotoCrop(saved.crop) };
    } catch { /* Try the existing color preference below. */ }
    try { return { pose: 'friendly', color: readKuweColor(localStorage.getItem('kuwenta.kuweColor')), photo: null, crop: DEFAULT_PHOTO_CROP }; }
    catch { return { pose: 'friendly', color: 'blue', photo: null, crop: DEFAULT_PHOTO_CROP }; }
  });
  function saveAppearance(color: KuweColor, photo: string | null, crop: PhotoCrop = photo === appearance.photo ? appearance.crop : DEFAULT_PHOTO_CROP, pose: KuwePose = appearance.pose) {
    if (!isKuweColor(color)) throw new Error('Choose a Kuwe color.');
    if (photo !== null && !isKuwePhoto(photo)) throw new Error('Choose a valid photo.');
    if (!isKuwePose(pose)) throw new Error('Choose a Kuwe pose.');
    const next = { pose, color, photo, crop: photo ? readPhotoCrop(crop) : DEFAULT_PHOTO_CROP };
    localStorage.setItem(key, JSON.stringify(next));
    setAppearance(next);
  }
  function setColor(color: KuweColor) { saveAppearance(color, appearance.photo); }
  return <Context.Provider value={{ ...appearance, setColor, saveAppearance }}>{children}</Context.Provider>;
}
export function useKuweAppearance() { return useContext(Context); }
