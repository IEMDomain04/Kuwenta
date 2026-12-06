import { useTheme } from '@/hooks/use-theme';
import { KuweSkeleton } from './loading-skeleton';
import { useId, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, Filter, FeColorMatrix, FeComposite, Image as SvgImage } from 'react-native-svg';
import { useKuweAppearance } from '@/hooks/kuwe-appearance';
import { KUWE_COLOR_MASK, KUWE_LIGHT_MASK, kuweTintMatrix, kuweOutlineMatrix, type KuweColor } from '../../domain/kuwe-appearance';

const poses = {
  friendly: require('../../../../../assets/images/Kuwe/happy.png'),
  thinking: require('../../../../../assets/images/Kuwe/thinking.png'),
  celebrating: require('../../../../../assets/images/Kuwe/celebrating.png'),
  waving: require('../../../../../assets/images/Kuwe/waving.png'),
  'coin-wink': require('../../../../../assets/images/Kuwe/coin-wink.png'),
  'holding-coin': require('../../../../../assets/images/Kuwe/holding-coin.png'),
  encouraging: require('../../../../../assets/images/Kuwe/happy.png'),
  concerned: require('../../../../../assets/images/Kuwe/sad.png'),
  'covering-eyes': require('../../../../../assets/images/Kuwe/covering_eyes.png'),
};
const displayedAssets = new Set<string>();
export type KuweExpression = keyof typeof poses;
export function KuweImage({ expression = 'friendly', color: previewColor, style, asset, outline = false }: { outline?: boolean; asset?: number; expression?: KuweExpression; color?: KuweColor; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const appearance = useKuweAppearance();
  const color = previewColor ?? appearance.color;
  const filterId = 'kuwe-' + useId().replace(/[^a-zA-Z0-9_-]/g,'');

  const source = asset ?? poses[expression];
  const key = (!outline && color === 'blue' ? 'image:' : 'svg:') + source;
  const [displayed, setDisplayed] = useState<string | null>(null);
  const ready = displayed === key || displayedAssets.has(key);
  function loaded() { displayedAssets.add(key); setDisplayed(key); }
  if(!outline && color === 'blue') return <View accessible={false} pointerEvents="none" style={style}>
    {!ready ? <KuweSkeleton /> : null}
    <Image source={source} contentFit="contain" accessible={false} cachePolicy="memory-disk" recyclingKey={String(source)} transition={0} onDisplay={loaded} style={{position:'absolute',inset:0,width:'100%',height:'100%'}} />
  </View>;
  return <View accessible={false} pointerEvents="none" style={style}>
    {!ready && !outline ? <KuweSkeleton /> : null}
    <Svg style={{position:'absolute',inset:0}} accessible={false} width="100%" height="100%" viewBox="0 0 256 256">
      <Defs><Filter id={filterId} x="0%" y="0%" width="100%" height="100%">
        {outline ? <FeColorMatrix in="SourceGraphic" values={kuweOutlineMatrix(theme.textSecondary)} /> : <>
        <FeColorMatrix in="SourceGraphic" values={KUWE_COLOR_MASK} result="walletColor" />
        <FeColorMatrix in="SourceGraphic" values={KUWE_LIGHT_MASK} result="walletLight" />
        <FeComposite in="walletColor" in2="walletLight" operator="in" result="mask" />
        <FeColorMatrix in="SourceGraphic" values={kuweTintMatrix(color)} result="paint" />
        <FeComposite in="paint" in2="mask" operator="in" result="colored" />
        <FeComposite in="colored" in2="SourceGraphic" operator="over" />
        </>}
      </Filter></Defs>
      <SvgImage href={source} x="0" y="0" width="256" height="256" preserveAspectRatio="xMidYMid meet" onLoad={loaded} filter={'url(#'+filterId+')'} />
    </Svg>
  </View>;
}
