import { PropsWithChildren } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radii } from '@/constants/theme';
type Props = PropsWithChildren<{ style?: StyleProp<ViewStyle> }>;
export function DarkCard({ children, style }: Props) { return <View style={[styles.card, style]}>{children}</View>; }
const styles = StyleSheet.create({ card: { backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, overflow: 'hidden' } });
