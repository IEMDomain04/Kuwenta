import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useKuweAppearance } from '@/hooks/kuwe-appearance';
import { KUWE_COLORS, type KuweColor } from '../../domain/kuwe-appearance';
import { KuweImage } from './kuwe-image';
import { ActionButton } from './ui';
import { FieldError } from './field-error';

export function KuweCustomizer({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const { color, setColor } = useKuweAppearance();
  const [draft,setDraft] = useState<KuweColor>(color);
  const [error,setError] = useState('');
  useEffect(() => { if(visible) { setDraft(color); setError(''); } },[visible,color]);
  function save() {
    try { setColor(draft); onSaved(); onClose(); }
    catch { setError("Could not save Kuwe's color. Please try again."); }
  }
  if(!visible) return null;
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={{flex:1,justifyContent:'flex-end',backgroundColor:theme.overlay}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel Kuwe customization" onPress={onClose} style={{flex:1}}/>
      <SafeAreaView edges={['bottom','left','right']} style={{maxHeight:height*0.9,borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:theme.backgroundElement}}>
        <View accessibilityViewIsModal style={{padding:16,gap:8}}>
          <View style={{flexDirection:'row',alignItems:'center'}}><ThemedText type="smallBold" accessibilityRole="header" style={{flex:1}}>Customize Kuwe</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="Cancel Kuwe customization" onPress={onClose} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Ionicons name="close" size={20} color={theme.text}/></Pressable></View>
          <ScrollView style={{maxHeight:height*0.65}} contentContainerStyle={{gap:12,paddingBottom:12}}>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12}}>
              <KuweImage color={draft} style={{width:150,height:160}}/>
              <View style={{gap:8}}><KuweImage expression="thinking" color={draft} style={{width:64,height:70}}/><KuweImage expression="covering-eyes" color={draft} style={{width:64,height:70}}/></View>
            </View>
            <ThemedText type="small" themeColor="textSecondary">Choose a wallet color for Kuwe, your money companion.</ThemedText>
            <View style={{gap:4}}>{KUWE_COLORS.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{checked:draft===option.id}} onPress={()=>{setDraft(option.id);setError('');}} style={{minHeight:44,paddingHorizontal:12,borderRadius:12,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:draft===option.id?theme.backgroundSelected:theme.background}}>
              <View accessible={false} style={{width:22,height:22,borderRadius:11,backgroundColor:option.hex}}/><ThemedText type="small" style={{flex:1}}>{option.label}</ThemedText>{draft===option.id?<Ionicons name="checkmark" size={18} color={theme.accent}/>:null}
            </Pressable>)}</View>
            <FieldError message={error}/>
            <ActionButton primary label="Save" onPress={save}/>
            <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><ActionButton compact bordered label="Restore original" onPress={()=>{setDraft('blue');setError('');}}/></View><View style={{flex:1}}><ActionButton compact secondary label="Cancel" onPress={onClose}/></View></View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </View>
  </Modal>;
}
