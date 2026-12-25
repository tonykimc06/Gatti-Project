import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";

export const colors = {
  background: "#FAFAFA",
  text: "#111111",
  secondary: "#6B6B6B",
  card: "#FFFFFF",
  kakao: "#FEE500",
  border: "rgba(0,0,0,0.08)",
};

export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PrimaryButton({ label, onPress, tone = "dark" }: { label: string; onPress: () => void; tone?: "dark" | "kakao" | "light" }) {
  return (
    <Pressable onPress={onPress} style={[styles.button, tone === "kakao" && styles.kakaoButton, tone === "light" && styles.lightButton]}>
      <Text style={[styles.buttonText, tone === "kakao" && styles.kakaoButtonText, tone === "light" && styles.lightButtonText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 22, paddingTop: 72, paddingBottom: 28 },
  card: { backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.06, shadowRadius: 24, elevation: 2 },
  button: { minHeight: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.text, paddingHorizontal: 18 },
  kakaoButton: { backgroundColor: colors.kakao },
  lightButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  kakaoButtonText: { color: "#111111" },
  lightButtonText: { color: colors.text },
});
