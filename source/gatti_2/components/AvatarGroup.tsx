import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';
import { Avatar } from './Avatar';
type Person = { id: string; name: string; avatar?: string };
type Props = { people: Person[]; max?: number; size?: number; total?: number };
export function AvatarGroup({ people, max = 3, size = 34, total }: Props) {
  const shown = people.slice(0, max); const extra = Math.max(0, (total ?? people.length) - shown.length);
  return <View style={styles.row}>{shown.map((person, index) => <Avatar key={person.id} name={person.name} uri={person.avatar} size={size} style={{ marginLeft: index === 0 ? 0 : -8 }} />)}{extra > 0 ? <View style={[styles.extra, { width: size, height: size, borderRadius: size / 2, marginLeft: -8 }]}><Text style={styles.extraText}>+{extra}</Text></View> : null}</View>;
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' }, extra: { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }, extraText: { color: colors.text, fontWeight: '900', fontSize: 13 } });
