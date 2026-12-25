import { StyleSheet, View } from 'react-native';
import { colors } from '@/constants/theme';

type Props = {
  activeIndex: number;
  count?: number;
};

export function ProgressDots({ activeIndex, count = 3 }: Props) {
  return (
    <View style={styles.row}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.dot, index === activeIndex ? styles.active : styles.inactive]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  active: {
    backgroundColor: colors.yellow,
  },
  inactive: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
});
