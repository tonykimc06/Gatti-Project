import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { Card, PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function CreateFirstClubScreen() {
  const { createClub, shareClubInviteLink } = useBolsaram();
  const [clubName, setClubName] = useState("");
  const [createdClubId, setCreatedClubId] = useState<string | null>(null);

  const ensureClub = () => {
    if (createdClubId) return createdClubId;
    const club = createClub(clubName);
    setCreatedClubId(club.id);
    return club.id;
  };

  const handleInvite = async () => {
    const clubId = ensureClub();
    await shareClubInviteLink(clubId);
    router.replace("/onboarding/invite-complete");
  };

  return (
    <Screen>
      <Text style={styles.eyebrow}>처음 설정</Text>
      <Text style={styles.title}>첫 클럽 만들기</Text>
      <Text style={styles.description}>클럽은 멤버가 함께 들어가는 공간이에요.</Text>
      <Text style={styles.helper}>친구들을 초대해서 같이 볼 사람을 찾아보세요.</Text>
      <Card style={styles.formCard}>
        <Text style={styles.label}>클럽 이름</Text>
        <TextInput value={clubName} onChangeText={setClubName} placeholder="예: 서울대 영화 클럽" placeholderTextColor="#A5A5A5" style={styles.input} />
        <View style={styles.buttonGap}><PrimaryButton label="카카오톡으로 친구 초대하기" tone="kakao" onPress={handleInvite} /></View>
        <PrimaryButton label="링크 복사" tone="light" onPress={handleInvite} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { color: colors.secondary, fontSize: 14, fontWeight: "800", marginBottom: 12 },
  title: { color: colors.text, fontSize: 34, fontWeight: "900", marginBottom: 14 },
  description: { color: colors.text, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  helper: { color: colors.secondary, fontSize: 15, lineHeight: 22, marginBottom: 26 },
  formCard: { gap: 12 },
  label: { color: colors.text, fontSize: 14, fontWeight: "800" },
  input: { height: 56, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, fontSize: 16, fontWeight: "700", color: colors.text, backgroundColor: "#FBFBFB" },
  buttonGap: { marginTop: 10 },
});
