import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Card, PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function InviteCompleteScreen() {
  const { onboardingClubId, shareClubInviteLink } = useBolsaram();

  const inviteMore = async () => { if (onboardingClubId) await shareClubInviteLink(onboardingClubId); };
  const goClub = () => {
    if (onboardingClubId) {
      router.replace(("/clubs/" + onboardingClubId) as never);
      return;
    }

    router.replace("/(tabs)/home");
  };

  return (
    <Screen>
      <View style={styles.center}>
        <Card style={styles.card}>
          <Text style={styles.badge}>완료</Text>
          <Text style={styles.title}>초대 링크를 만들었어요</Text>
          <Text style={styles.body}>친구들이 링크를 누르면 이 클럽에 들어올 수 있어요.</Text>
        </Card>
      </View>
      <View style={styles.actions}>
        <PrimaryButton label="다른 친구 더 초대하기" tone="kakao" onPress={inviteMore} />
        <PrimaryButton label="클럽으로 이동" onPress={goClub} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center" },
  card: { alignItems: "center" },
  badge: { color: colors.secondary, fontSize: 13, fontWeight: "900", marginBottom: 14 },
  title: { color: colors.text, fontSize: 29, fontWeight: "900", textAlign: "center", marginBottom: 12 },
  body: { color: colors.secondary, fontSize: 16, lineHeight: 24, textAlign: "center" },
  actions: { gap: 12 },
});
