import { useRef, useState } from 'react';
import { View } from 'react-native';
import * as Updates from 'expo-updates';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { ActionButton } from '../shared/ui';

export function UpdateNotice({ busy }: { busy: boolean }) {
  const theme = useTheme();
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const [dismissed, setDismissed] = useState<string>();
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const updateKey = downloadedUpdate?.updateId ?? 'pending';

  // Observe Expo's existing startup download rather than adding another update check.
  if (!Updates.isEnabled || !isUpdatePending || dismissed === updateKey) return null;

  async function restart() {
    if (busy || pending.current) return;
    pending.current = true;
    setRestarting(true);
    setError('');
    try {
      await Updates.reloadAsync();
    } catch {
      pending.current = false;
      setRestarting(false);
      setError('Could not restart. Try again, or close and reopen the app.');
    }
  }

  return <View style={{ padding: 16, gap: 8, borderRadius: 16, backgroundColor: theme.infoSurface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons accessible={false} name="cloud-download-outline" size={20} color={theme.info} />
      <ThemedText type="smallBold" accessibilityRole="header" style={{ flex: 1 }}>An update is ready</ThemedText>
    </View>
    <ThemedText type="small" themeColor="textSecondary">Restart to apply it, or keep using the app and update next time you open it.</ThemedText>
    {error ? <ThemedText type="small" accessibilityLiveRegion="polite">{error}</ThemedText> : null}
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1 }}><ActionButton compact primary label={restarting ? 'Restarting...' : 'Restart now'} disabled={busy || restarting} onPress={()=>{void restart();}} /></View>
      <View style={{ flex: 1 }}><ActionButton compact label="Later" disabled={restarting} onPress={()=>{if(!pending.current)setDismissed(updateKey);}} /></View>
    </View>
  </View>;
}
