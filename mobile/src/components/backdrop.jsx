import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

// The page behind the cards: plum fading to a deeper plum, with the two soft pink glows the web
// page had in its corners. Everything is placed in percentages, so it needs no screen size.
export function Backdrop() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.untouchable]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="pageWash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.pageTop} />
            <Stop offset="1" stopColor={colors.pageBottom} />
          </LinearGradient>
          <RadialGradient id="glowTop" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#ff59b4" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#ff59b4" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowBottom" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#ff76cb" stopOpacity={0.2} />
            <Stop offset="1" stopColor="#ff76cb" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#pageWash)" />
        <Circle cx="96%" cy="8%" r={250} fill="url(#glowTop)" />
        <Circle cx="6%" cy="94%" r={280} fill="url(#glowBottom)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ untouchable: { pointerEvents: 'none' } });
