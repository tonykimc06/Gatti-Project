import { useState } from 'react';
import { Image, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '@/constants/theme';
type Props = { name: string; uri?: string; size?: number; selected?: boolean; style?: StyleProp<ViewStyle> };
export function Avatar({ name, uri, size = 48, selected = false, style }: Props) {
  const [failed, setFailed] = useState(false);
  return <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }, selected && styles.selected, style]}>{uri && !failed ? <Image source={{ uri }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size / 2 }} /> : <Text style={[styles.initial, { fontSize: Math.max(12, size * 0.38) }]}>{name.slice(0,1)}</Text>}</View>;
}
const styles = StyleSheet.create({ wrap: { backgroundColor: '#242424', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, selected: { borderColor: colors.yellow, borderWidth: 3, shadowColor: colors.yellow, shadowOpacity: 0.75, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }, initial: { color: colors.text, fontWeight: '900' } });
