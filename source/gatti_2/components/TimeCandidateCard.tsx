import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, radii } from '@/constants/theme';
import type { TimeCandidate } from '@/data/types';
import { StatusBadge } from './StatusBadge';

type Props = {
  candidate: TimeCandidate;
  selected: boolean;
  onPress: () => void;
};

export function TimeCandidateCard({ candidate, selected, onPress }: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 390;

  return (
    <Pressable onPress={onPress} style={[styles.card, selected && styles.selectedCard]}>
      <View style={styles.mainRow}>
        <View style={styles.content}>
          <Text style={styles.day}>{candidate.day}</Text>
          <Text style={[styles.time, compact && styles.timeCompact]}>{candidate.time}</Text>
          <Text style={styles.title}>{candidate.title}</Text>
          <Text style={styles.description}>{candidate.description}</Text>
          <View style={styles.tagRow}>
            {candidate.tags.map((tag) => (
              <StatusBadge key={tag} label={tag} tone={tag === '추천' || tag === '빠름' ? 'yellow' : 'muted'} />
            ))}
          </View>
        </View>
        <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
          {selected ? <Ionicons name="checkmark" size={18} color="#050505" /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    padding: 18,
    marginBottom: 12,
  },
  selectedCard: {
    borderColor: colors.yellow,
    backgroundColor: 'rgba(255,212,0,0.08)',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  day: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  time: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '900',
    marginTop: 5,
  },
  timeCompact: {
    fontSize: 21,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 8,
  },
  description: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 4,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  checkCircleSelected: {
    borderColor: colors.yellow,
    backgroundColor: colors.yellow,
  },
});
