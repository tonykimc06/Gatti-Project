import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, radii } from '@/constants/theme';
type Props = { title: string; onPress?: () => void; variant?: 'primary' | 'secondary'; icon?: keyof typeof Ionicons.glyphMap; style?: StyleProp<ViewStyle>; disabled?: boolean };
export function PrimaryButton({ title, onPress, variant = 'primary', icon, style, disabled }: Props) {
  const primary = variant === 'primary';
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, primary ? styles.primary : styles.secondary, disabled && styles.disabled, style]}>{icon ? <Ionicons name={icon} size={22} color={primary ? '#050505' : colors.text} style={styles.icon} /> : null}<Text style={[styles.text, primary ? styles.primaryText : styles.secondaryText]}>{title}</Text></Pressable>;
}
const styles = StyleSheet.create({ button: { minHeight: 54, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', paddingHorizontal: 18 }, primary: { backgroundColor: colors.yellow }, secondary: { backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.borderStrong }, disabled: { opacity: 0.42 }, text: { fontSize: 16, fontWeight: '900' }, primaryText: { color: '#050505' }, secondaryText: { color: colors.text }, icon: { marginRight: 8 } });
