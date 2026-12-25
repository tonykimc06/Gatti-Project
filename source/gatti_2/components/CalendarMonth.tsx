import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors } from '@/constants/theme';
import type { CalendarTag } from '@/data/types';

const weekdays = ['월', '화', '수', '목', '금', '토', '일'];

type Props = {
  tags: CalendarTag[];
};

export function CalendarMonth({ tags }: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const cells = Array.from({ length: 35 }, (_, i) => i + 1);

  return <View><View style={styles.monthRow}><Text style={styles.nav}>‹</Text><Text style={[styles.month, compact && styles.monthCompact]}>2026년 6월</Text><Text style={styles.nav}>›</Text></View><View style={styles.weekRow}>{weekdays.map((day) => <Text key={day} style={styles.weekText}>{day}</Text>)}</View><View style={styles.grid}>{cells.map((day) => { const tag = tags.find((item) => item.day === day); const selected = day === 17; return <View key={day} style={[styles.cell, compact && styles.cellCompact]}><Text style={[styles.dayText, selected && styles.selectedDay]}>{day <= 30 ? day : ''}</Text>{tag ? <Text numberOfLines={1} style={[styles.tag, compact && styles.tagCompact, { backgroundColor: tag.color }]}>{tag.label}</Text> : null}</View>; })}</View><View style={[styles.summary, compact && styles.summaryCompact]}><Text style={styles.summaryDate}>6월 17일 (수)</Text><View style={styles.summaryItems}><Text style={styles.summaryItem}>● 19:00 스터디</Text><Text style={styles.summaryItemGreen}>● 15:00 운동</Text></View><Text style={styles.chevron}>›</Text></View></View>;
}

const styles = StyleSheet.create({ monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }, month: { color: colors.text, fontSize: 22, fontWeight: '900' }, monthCompact: { fontSize: 20 }, nav: { color: colors.textMuted, fontSize: 34, lineHeight: 36 }, weekRow: { flexDirection: 'row' }, weekText: { flex: 1, color: colors.textMuted, textAlign: 'center', fontSize: 12, marginBottom: 8 }, grid: { flexDirection: 'row', flexWrap: 'wrap', borderLeftWidth: 1, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }, cell: { width: '14.2857%', minHeight: 54, borderRightWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.1)', padding: 4 }, cellCompact: { minHeight: 48, padding: 3 }, dayText: { color: colors.text, fontSize: 12, marginBottom: 3 }, selectedDay: { color: colors.text, borderWidth: 2, borderColor: colors.yellow, borderRadius: 11, width: 22, height: 22, textAlign: 'center', lineHeight: 18, overflow: 'hidden' }, tag: { alignSelf: 'center', color: colors.text, fontSize: 10, fontWeight: '800', borderRadius: 5, paddingHorizontal: 4, paddingVertical: 2, overflow: 'hidden', maxWidth: '100%' }, tagCompact: { fontSize: 9, paddingHorizontal: 3 }, summary: { minHeight: 54, borderWidth: 1, borderColor: colors.border, borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }, summaryCompact: { alignItems: 'flex-start', paddingVertical: 10 }, summaryDate: { color: colors.text, fontSize: 15, fontWeight: '900', marginRight: 12 }, summaryItems: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, summaryItem: { color: colors.text, fontSize: 13 }, summaryItemGreen: { color: colors.text, fontSize: 13 }, chevron: { color: colors.textMuted, fontSize: 26, alignSelf: 'center' } });
