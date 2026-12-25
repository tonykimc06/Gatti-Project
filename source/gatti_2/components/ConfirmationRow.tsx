import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';

type Props = {
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  highlight?: boolean;
};

export function ConfirmationRow({ icon, label, value, highlight }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        {icon ? <Ionicons name={icon} size={18} color={highlight ? colors.yellow : colors.textMuted} /> : null}
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={[styles.value, highlight && styles.highlight]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  left: {
    minWidth: 92,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  value: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'right',
  },
  highlight: {
    color: colors.yellow,
  },
});
