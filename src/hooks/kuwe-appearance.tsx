import 'expo-sqlite/localStorage/install';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { isKuweColor, readKuweColor, type KuweColor } from '@/features/finance/domain/kuwe-appearance';

const key = 'kuwenta.kuweColor';
const Context = createContext({ color: 'blue' as KuweColor, setColor: (_color: KuweColor) => {} });
export function KuweAppearanceProvider({ children }: { children: ReactNode }) {
  const [color, setColorState] = useState<KuweColor>(() => {
    try { return readKuweColor(localStorage.getItem(key)); } catch { return 'blue'; }
  });
  function setColor(next: KuweColor) {
    if (!isKuweColor(next)) throw new Error('Choose a Kuwe color.');
    localStorage.setItem(key,next);
    setColorState(next);
  }
  return <Context.Provider value={{ color, setColor }}>{children}</Context.Provider>;
}
export function useKuweAppearance() { return useContext(Context); }
