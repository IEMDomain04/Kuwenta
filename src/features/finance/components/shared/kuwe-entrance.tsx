import type { ReactNode } from 'react';
import { View } from 'react-native';

export function KuweEntrance({ children }: { children: ReactNode }) {
  return <View style={{ width: '100%', alignItems: 'center' }}>{children}</View>;
}
