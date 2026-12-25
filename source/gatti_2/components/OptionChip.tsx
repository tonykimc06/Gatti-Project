import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radii } from '@/constants/theme';
type Props = { label: string; selected?: boolean; onPress?: () => void; icon?: keyof typeof Ionicons.glyphMap };
export function OptionChip({ label, selected = false, onPress, icon }: Props) {
  return <Pressable onPress={onPress} style={[styles.chip, selected && styles.selected]}>{icon ? <Ionicons name={icon} size={18} color={selected ? colors.yellow : colors.textSubtle} style={styles.icon} /> : null}<Text style={[styles.text, selected && styles.selectedText]}>{label}</Text></Pressable>;
}
const styles = StyleSheet.create({ chip: { minHeight: 48, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginRight: 10, marginBottom: 10 }, selected: { borderColor: colors.yellow, backgroundColor: 'rgba(255,212,0,0.08)' }, text: { color: colors.textMuted, fontSize: 15, fontWeight: '800' }, selectedText: { color: colors.yellow }, icon: { marginRight: 7 } });
