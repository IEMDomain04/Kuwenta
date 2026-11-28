import { useId } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, Filter, FeColorMatrix, FeComposite, Image as SvgImage } from 'react-native-svg';
import { useKuweAppearance } from '@/hooks/kuwe-appearance';
import { KUWE_CYAN_MASK, KUWE_BLUE_MASK, kuweTintMatrix, type KuweColor } from '../../domain/kuwe-appearance';

const poses = {
  friendly: require('../../../../../assets/images/mascot/friendly.png'),
  thinking: require('../../../../../assets/images/mascot/thinking.png'),
  celebrating: require('../../../../../assets/images/mascot/celebrating.png'),
  encouraging: require('../../../../../assets/images/mascot/encouraging.png'),
  concerned: require('../../../../../assets/images/mascot/concerned.png'),
  'covering-eyes': require('../../../../../assets/images/mascot/covering-eyes.png'),
};
export type KuweExpression = keyof typeof poses;
export function KuweImage({ expression = 'friendly', color: previewColor, style }: { expression?: KuweExpression; color?: KuweColor; style?: StyleProp<ViewStyle> }) {
  const appearance = useKuweAppearance();
  const color = previewColor ?? appearance.color;
  const filterId = 'kuwe-' + useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const source = poses[expression];
  if(color === 'blue') return <View accessible={false} pointerEvents="none" style={style}><Image source={source} contentFit="contain" accessible={false} style={{width:'100%',height:'100%'}} /></View>;
  return <View accessible={false} pointerEvents="none" style={style}>
    <Svg accessible={false} width="100%" height="100%" viewBox="0 0 256 256">
      <Defs><Filter id={filterId} x="0%" y="0%" width="100%" height="100%">
        <FeColorMatrix in="SourceGraphic" values={KUWE_CYAN_MASK} result="cyan" />
        <FeColorMatrix in="SourceGraphic" values={KUWE_BLUE_MASK} result="blue" />
        <FeComposite in="cyan" in2="blue" operator="in" result="mask" />
        <FeColorMatrix in="SourceGraphic" values={kuweTintMatrix(color)} result="paint" />
        <FeComposite in="paint" in2="mask" operator="in" result="colored" />
        <FeComposite in="colored" in2="SourceGraphic" operator="over" />
      </Filter></Defs>
      <SvgImage href={source} x="0" y="0" width="256" height="256" preserveAspectRatio="xMidYMid meet" filter={'url(#'+filterId+')'} />
    </Svg>
  </View>;
}
