import { useRevealDuration } from './image-reveal';
import { KuweImage } from './kuwe-image';
import { KuwePhotoViewer } from './kuwe-photo-viewer';
import { DEFAULT_PHOTO_CROP, type PhotoCrop } from '../../domain/kuwe-photo-layout';
import { KuwePhotoWallet } from './kuwe-photo-wallet';
import { chooseKuwePhoto, removeKuwePhoto } from '../../kuwe-photo';
import { KuweTransform } from './kuwe-transform';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useKuweAppearance } from '@/hooks/kuwe-appearance';
import { KUWE_COLORS, type KuweColor, type KuwePose } from '../../domain/kuwe-appearance';
import { ActionButton } from './ui';
import { FieldError } from './field-error';

const previewPoses: { id: KuwePose; label: string }[] = [
  { id: 'friendly', label: 'Smile' }, { id: 'celebrating', label: 'Celebrate' },
  { id: 'coin-wink', label: 'Wink' }, { id: 'waving', label: 'Wave' },
  { id: 'thinking', label: 'Think' }, { id: 'holding-coin', label: 'Sitting' },
];

export function KuweCustomizer({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const theme = useTheme();
  const duration = useRevealDuration();
  const { height, width } = useWindowDimensions();
  const previewSize = Math.min(260, Math.max(140, height * 0.28), Math.max(100, width - 108));
  const poseListHeight = Math.min(previewSize * 0.88, 190);
  const { color, photo, crop, pose: savedPose = 'friendly', saveAppearance } = useKuweAppearance();
  const [pose, setPose] = useState<KuwePose>(savedPose);
  const [draft,setDraft] = useState<KuweColor>(color);
  const [draftPhoto,setDraftPhoto] = useState<string | null>(photo);
  const [draftCrop,setDraftCrop] = useState<PhotoCrop>(crop ?? DEFAULT_PHOTO_CROP);
  const [photoOpen,setPhotoOpen] = useState(false);
  const [viewerBusy, setViewerBusy] = useState(false);
  const [picking,setPicking] = useState(false);
  const pending = useRef(false);
  const active = useRef(true);
  const isVisible = useRef(visible);
  isVisible.current = visible;
  const temporaryPhotos = useRef<string[]>([]);
  const savedPhoto = useRef(photo);
  savedPhoto.current = photo;
  const [error,setError] = useState('');
  useEffect(() => { if(visible) { setPose(savedPose); setDraft(color); setDraftPhoto(photo); setDraftCrop(crop ?? DEFAULT_PHOTO_CROP); setPhotoOpen(false); setError(''); } },[visible,color,photo,crop,savedPose]);
  function cleanDrafts(keep: string | null) {
    for (const item of temporaryPhotos.current) if (item !== keep) void removeKuwePhoto(item).catch(() => {});
    temporaryPhotos.current = [];
  }
  useEffect(() => { if (!visible && !pending.current) cleanDrafts(savedPhoto.current); }, [visible]);
  useEffect(() => { active.current = true; return () => { active.current = false; cleanDrafts(savedPhoto.current); }; }, []);
  async function pickPhoto() {
    if (pending.current) return;
    pending.current = true; setPicking(true); setError('');
    try {
      const next = await chooseKuwePhoto();
      if (next && (!active.current || !isVisible.current)) { await removeKuwePhoto(next).catch(() => {}); return; }
      if (next) { temporaryPhotos.current.push(next); setDraftPhoto(next); setDraftCrop(DEFAULT_PHOTO_CROP); }
    } catch (cause) { if (active.current) setError(cause instanceof Error && cause.message.startsWith('Choose ') ? cause.message : 'Could not open this photo. Try choosing a JPG, PNG or WebP from your phone.'); }
    finally { pending.current = false; if (active.current) setPicking(false); }
  }
  function cancel() { if (pending.current) return; cleanDrafts(photo); onClose(); }
  function save() {
    if (pending.current) return;
    try {
      saveAppearance(draft, draftPhoto, draftCrop, pose);
      savedPhoto.current = draftPhoto;
      cleanDrafts(draftPhoto);
      if (photo !== draftPhoto) void removeKuwePhoto(photo).catch(() => {});
      onSaved(); onClose();
    } catch { setError("Could not save Kuwe's appearance. Please try again."); }
  }
  if(!visible) return null;
  return <Modal visible transparent animationType={duration ? 'slide' : 'none'} onRequestClose={() => {
    if (photoOpen && draftPhoto) { if (!viewerBusy) setPhotoOpen(false); }
    else cancel();
  }}>
    {photoOpen && draftPhoto ? <KuwePhotoViewer color={draft} embedded onBusyChange={setViewerBusy} photo={draftPhoto} onClose={() => setPhotoOpen(false)} onReplace={(next, nextCrop) => { temporaryPhotos.current.push(next); setDraftPhoto(next); setDraftCrop(nextCrop); }} onRemove={() => { setDraftPhoto(null); setDraftCrop(DEFAULT_PHOTO_CROP); }} /> : (
    <View style={{flex:1,justifyContent:'flex-end',backgroundColor:theme.overlay}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel Kuwe customization" disabled={picking} onPress={cancel} style={{flex:1}}/>
      <SafeAreaView edges={['bottom','left','right']} style={{maxHeight:height*0.9,borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:theme.backgroundElement}}>
        <View accessibilityViewIsModal style={{padding:16,gap:8}}>
          <View style={{flexDirection:'row',alignItems:'center'}}><ThemedText type="smallBold" accessibilityRole="header" style={{flex:1}}>Customize Kuwe</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="Cancel Kuwe customization" disabled={picking} onPress={cancel} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Ionicons name="close" size={20} color={theme.text}/></Pressable></View>
          <ScrollView nestedScrollEnabled style={{maxHeight:height*0.65}} contentContainerStyle={{gap:8,paddingBottom:8}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:12,width:'100%'}}>
              <View style={{width:64,gap:4}}>
                <ThemedText type="smallBold" style={{fontSize:11,textAlign:'center'}}>Pose</ThemedText>
                <ScrollView testID="kuwe-pose-picker" nestedScrollEnabled showsVerticalScrollIndicator style={{height:poseListHeight}} contentContainerStyle={{gap:8}}
                  contentOffset={{x:0,y:Math.min(previewPoses.findIndex(item=>item.id===savedPose)*76,Math.max(0,previewPoses.length*76-8-poseListHeight))}}>
                  {previewPoses.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={'Choose pose: ' + option.label} accessibilityState={{checked:pose===option.id}} disabled={picking}
                    onPress={()=>{setPose(option.id);setError('');}}
                    style={({pressed})=>({width:64,height:68,alignItems:'center',justifyContent:'center',gap:2,borderRadius:12,borderWidth:2,borderColor:pose===option.id?theme.textSecondary:'transparent',opacity:pressed?0.65:1})}>
                    <KuweImage outline expression={option.id} style={{width:44,height:44}} />
                    <ThemedText type={pose===option.id?'smallBold':'small'} themeColor="textSecondary" numberOfLines={1} style={{fontSize:9,lineHeight:12}}>{option.label}</ThemedText>
                  </Pressable>)}
                </ScrollView>
              </View>
              <View style={{flex:1,minWidth:0,alignItems:'center'}}>
                <KuweTransform appearance={draft + ':' + draftPhoto + ':' + pose}>
                  <KuwePhotoWallet photo={draftPhoto} color={draft} expression={pose} crop={draftCrop} compact size={previewSize} onPhotoPress={() => setPhotoOpen(true)} />
                </KuweTransform>
              </View>
            </View>
            {!draftPhoto ? <ActionButton primary label={picking ? 'Opening photos...' : 'Add image'} icon="image-outline" disabled={picking} onPress={() => { void pickPhoto(); }} /> : null}
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
              <ThemedText type="smallBold">Color</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{fontSize:10}}>Swipe colors</ThemedText>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingBottom:4}}>
              {KUWE_COLORS.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{checked:draft===option.id}} disabled={picking} onPress={()=>{
                setDraft(option.id); setError('');
              }} style={{width:64,minHeight:64,alignItems:'center',justifyContent:'center',gap:4,borderRadius:12,backgroundColor:draft===option.id?theme.backgroundSelected:theme.background}}>
                <View accessible={false} style={{width:32,height:32,borderRadius:16,backgroundColor:option.hex,alignItems:'center',justifyContent:'center'}}>{draft===option.id?<View style={{width:18,height:18,borderRadius:9,backgroundColor:theme.backgroundElement,alignItems:'center',justifyContent:'center'}}><Ionicons name="checkmark" size={12} color={theme.accent}/></View>:null}</View>
                <ThemedText type="small" numberOfLines={1} style={{fontSize:11}}>{option.label}</ThemedText>
              </Pressable>)}
            </ScrollView>
            <FieldError message={error}/>
            {picking ? <View accessibilityRole="progressbar" accessibilityLabel="Opening photo" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><ActivityIndicator size="small" color={theme.accent} /><ThemedText type="small" themeColor="textSecondary">Opening photo...</ThemedText></View> : null}
          </ScrollView>
          <View style={{flexDirection:'row',gap:8}}>
            <View style={{flex:1}}><ActionButton compact secondary label="Cancel" disabled={picking} onPress={cancel}/></View>
            <View style={{flex:1}}><ActionButton compact primary label="Save" disabled={picking} onPress={save}/></View>
          </View>
        </View>
      </SafeAreaView>
    </View>
    )}
  </Modal>;
}
