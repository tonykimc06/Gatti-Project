import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';
import { AvatarGroup } from './AvatarGroup';
type Person = { id: string; name: string; avatar?: string };
type Props = { title: string; count: number; icon: keyof typeof Ionicons.glyphMap; highlighted?: boolean; people: Person[]; size?: number; onPress?: () => void };
export function CircleBubble({ title, count, icon, highlighted, people, size = 172, onPress }: Props) {
  return <Pressable onPress={onPress} style={[styles.bubble, { width: size, height: size, borderRadius: size / 2 }, highlighted && styles.highlighted]}>{highlighted ? <View style={[styles.orbit, { width: size + 18, height: size + 18, borderRadius: (size + 18) / 2 }]} /> : null}<Ionicons name={icon} size={30} color={highlighted ? colors.yellow : colors.text} /><Text style={styles.title}>{title}</Text><Text style={[styles.count, highlighted && styles.countHighlighted]}>{count}명</Text><AvatarGroup people={people} total={count} size={30} /></Pressable>;
}
const styles = StyleSheet.create({ bubble: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.92)', backgroundColor: 'rgba(0,0,0,0.36)', marginBottom: 16, position: 'relative' }, highlighted: { borderColor: colors.yellow, borderWidth: 4, shadowColor: colors.yellow, shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 0 } }, orbit: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,212,0,0.45)' }, title: { color: colors.text, fontSize: 26, fontWeight: '900', marginTop: 10, marginBottom: 4, textAlign: 'center' }, count: { color: colors.textMuted, fontSize: 17, marginBottom: 12, fontWeight: '700' }, countHighlighted: { color: colors.yellow } });
