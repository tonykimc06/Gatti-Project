import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Card, PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function HomeScreen() {
  const { user, circles, clubs, createClub } = useBolsaram();

  const makeClub = () => {
    const club = createClub("새 클럽");
    router.push(("/clubs/" + club.id) as never);
  };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.appName}>볼사람</Text>
            <Text style={styles.userName}>{user?.name ?? "지후"}님</Text>
          </View>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(user?.name ?? "지후").slice(0, 1)}</Text></View>
        </View>

        <Card>
          <Text style={styles.sectionTitle}>내 서클</Text>
          <Text style={styles.sectionHelp}>서클은 나만 보는 사람 묶음이에요. 상대에게 보이지 않아요.</Text>
          <View style={styles.chipGrid}>
            {circles.slice(0, 3).map((circle) => <Text key={circle.id} style={styles.chip}>{circle.name}</Text>)}
          </View>
          <PrimaryButton label="+ 서클 만들기" tone="light" onPress={() => router.push('/circles')} />
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>내 클럽</Text>
          <Text style={styles.sectionHelp}>클럽은 멤버가 함께 들어가는 공간이에요.</Text>
          {clubs.map((club) => (
            <TouchableOpacity key={club.id} style={styles.clubRow} onPress={() => router.push(("/clubs/" + club.id) as never)}>
              <View><Text style={styles.clubName}>{club.name}</Text><Text style={styles.clubMeta}>멤버 {club.memberIds.length}명</Text></View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          ))}
          <PrimaryButton label="+ 클럽 만들기" tone="light" onPress={makeClub} />
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>오늘 뭐 볼 사람?</Text>
          <Text style={styles.sectionHelp}>내가 속한 클럽에 가볍게 모집글을 올려보세요.</Text>
          <PrimaryButton label="+ 볼 사람 올리기" onPress={() => clubs[0] && router.push(("/clubs/" + clubs[0].id) as never)} />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 32 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  appName: { color: colors.text, fontSize: 32, fontWeight: "900" },
  userName: { color: colors.secondary, fontSize: 15, fontWeight: "700", marginTop: 4 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FFFFFF", fontSize: 18, fontWeight: "900" },
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: "900", marginBottom: 8 },
  sectionHelp: { color: colors.secondary, fontSize: 14, lineHeight: 21, marginBottom: 16 },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { overflow: "hidden", color: colors.text, backgroundColor: "#F4F4F4", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, fontWeight: "800" },
  clubRow: { minHeight: 58, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  clubName: { color: colors.text, fontSize: 16, fontWeight: "900" },
  clubMeta: { color: colors.secondary, fontSize: 13, fontWeight: "600", marginTop: 3 },
  chevron: { color: colors.secondary, fontSize: 28, fontWeight: "300" },
});
