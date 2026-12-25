import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';

type Props = {
  label: string;
  tone?: 'yellow' | 'muted';
};

export function StatusBadge({ label, tone = 'yellow' }: Props) {
  const active = tone === 'yellow';

  return (
    <View style={[styles.badge, active ? styles.yellowBadge : styles.mutedBadge]}>
      <Text style={[styles.text, active ? styles.yellowText : styles.mutedText]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  yellowBadge: {
    borderColor: 'rgba(255,212,0,0.45)',
    backgroundColor: 'rgba(255,212,0,0.10)',
  },
  mutedBadge: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
  },
  text: {
    fontSize: 12,
    fontWeight: '900',
  },
  yellowText: {
    color: colors.yellow,
  },
  mutedText: {
    color: colors.textMuted,
  },
});
