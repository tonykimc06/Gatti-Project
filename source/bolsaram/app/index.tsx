import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function LoginScreen() {
  const { user, loginWithKakao } = useBolsaram();

  const handleLogin = async () => {
    await loginWithKakao();
    router.replace(user ? "/(tabs)/home" : "/onboarding/create-club");
  };

  return (
    <Screen>
      <View style={styles.center}>
        <View style={styles.logoCircle}><Text style={styles.logoText}>볼</Text></View>
        <Text style={styles.title}>볼사람</Text>
        <Text style={styles.subtitle}>같이 볼 사람, 가볍게 모아요.</Text>
      </View>
      <PrimaryButton label="카카오로 시작하기" tone="kakao" onPress={handleLogin} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  logoCircle: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.text, alignItems: "center", justifyContent: "center", marginBottom: 22 },
  logoText: { color: "#FFFFFF", fontSize: 36, fontWeight: "900" },
  title: { color: colors.text, fontSize: 42, fontWeight: "900", marginBottom: 10 },
  subtitle: { color: colors.secondary, fontSize: 17, fontWeight: "600" },
});
