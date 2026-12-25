import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Card, PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function InviteScreen() {
  const { clubId } = useLocalSearchParams<{ clubId: string }>();
  const { user, clubs, loginWithKakao, joinClubFromInvite } = useBolsaram();
  const club = clubs.find((item) => item.id === clubId) ?? clubs[0];

  const join = async () => {
    const nextUser = user ?? await loginWithKakao();
    if (club) joinClubFromInvite(club.id, nextUser.id);
    if (club) router.replace(("/clubs/" + club.id) as never);
  };

  return (
    <Screen>
      <View style={styles.center}>
        <Card style={styles.card}>
          <Text style={styles.title}>{club?.name ?? "클럽"}에 초대받았어요</Text>
          <Text style={styles.body}>클럽은 멤버가 함께 들어가는 공간이에요.</Text>
          <View style={styles.action}>
            <PrimaryButton label="카카오로 참여하기" tone="kakao" onPress={join} />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center" },
  card: { alignItems: "center" },
  title: { color: colors.text, fontSize: 28, fontWeight: "900", textAlign: "center", marginBottom: 12 },
  body: { color: colors.secondary, fontSize: 16, lineHeight: 24, textAlign: "center" },
  action: { alignSelf: "stretch", marginTop: 24 },
});
