import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';
type Props = { size?: 'sm' | 'md' | 'lg'; centered?: boolean };
export function GattiLogo({ size = 'md', centered = false }: Props) {
  const fontSize = size === 'lg' ? 44 : size === 'sm' ? 28 : 36;
  return <View style={[styles.wrap, centered && styles.centered]}><Text style={[styles.logo, { fontSize }]}>gatti</Text><View style={styles.ear} /><View style={styles.paw} /></View>;
}
const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', position: 'relative' }, centered: { alignSelf: 'center' },
  logo: { color: colors.yellow, fontWeight: '900', letterSpacing: -2, lineHeight: 48 },
  ear: { position: 'absolute', left: 6, top: 6, width: 9, height: 9, borderRadius: 2, backgroundColor: colors.yellow, transform: [{ rotate: '45deg' }] },
  paw: { position: 'absolute', right: -6, top: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.yellow },
});
