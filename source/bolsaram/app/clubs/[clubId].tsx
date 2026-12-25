import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { Card, PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function ClubScreen() {
  const { clubId } = useLocalSearchParams<{ clubId: string }>();
  const { user, clubs, posts, shareClubInviteLink, createPostInClub, joinPost } = useBolsaram();
  const [postTitle, setPostTitle] = useState("오늘 저녁 영화 볼 사람");
  const club = clubs.find((item) => item.id === clubId) ?? clubs[0];
  const clubPosts = posts.filter((post) => post.clubId === club?.id);

  if (!club) {
    return <Screen><Text style={styles.title}>클럽을 찾을 수 없어요</Text></Screen>;
  }

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{club.name}</Text>
        <Text style={styles.description}>클럽은 멤버가 함께 들어가는 공간이에요.</Text>

        <Card>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.cardTitle}>멤버 목록</Text>
              <Text style={styles.help}>현재 {club.memberIds.length}명이 함께 있어요.</Text>
            </View>
            <TouchableOpacity style={styles.inviteButton} onPress={() => shareClubInviteLink(club.id)}>
              <Text style={styles.inviteText}>초대하기</Text>
            </TouchableOpacity>
          </View>
          {club.memberIds.map((memberId) => (
            <View key={memberId} style={styles.memberRow}>
              <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{memberId === user?.id ? user.name.slice(0, 1) : "멤"}</Text></View>
              <Text style={styles.memberName}>{memberId === user?.id ? user.name : "클럽 멤버"}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <Text style={styles.cardTitle}>볼 사람 올리기</Text>
          <TextInput value={postTitle} onChangeText={setPostTitle} placeholder="예: 오늘 저녁 영화 볼 사람" placeholderTextColor="#A5A5A5" style={styles.input} />
          <PrimaryButton label="+ 볼 사람 올리기" onPress={() => createPostInClub(club.id, postTitle)} />
        </Card>

        <View style={styles.listHeader}><Text style={styles.cardTitle}>모집 카드</Text></View>
        {clubPosts.map((post) => {
          const joined = !!user && post.participantIds.includes(user.id);
          return (
            <Card key={post.id}>
              <Text style={styles.postTitle}>{post.title}</Text>
              <Text style={styles.postMeta}>지후가 올림</Text>
              <Text style={styles.postMeta}>참여 중 {post.participantIds.length}명</Text>
              <View style={styles.postAction}>
                <PrimaryButton label={joined ? "참여 중" : "나도 볼래"} tone={joined ? "light" : "dark"} onPress={() => user && joinPost(post.id, user.id)} />
              </View>
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 32 },
  title: { color: colors.text, fontSize: 34, fontWeight: "900" },
  description: { color: colors.secondary, fontSize: 16, lineHeight: 23, fontWeight: "700" },
  cardTitle: { color: colors.text, fontSize: 19, fontWeight: "900" },
  help: { color: colors.secondary, fontSize: 13, marginTop: 5 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  inviteButton: { minHeight: 38, borderRadius: 14, backgroundColor: colors.kakao, justifyContent: "center", paddingHorizontal: 14 },
  inviteText: { color: colors.text, fontSize: 13, fontWeight: "900" },
  memberRow: { minHeight: 48, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", alignItems: "center" },
  memberAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#F2F2F2", alignItems: "center", justifyContent: "center", marginRight: 10 },
  memberAvatarText: { color: colors.text, fontSize: 12, fontWeight: "900" },
  memberName: { color: colors.text, fontSize: 15, fontWeight: "800" },
  input: { height: 54, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, fontSize: 16, color: colors.text, marginTop: 14, marginBottom: 12 },
  listHeader: { marginTop: 4 },
  postTitle: { color: colors.text, fontSize: 20, fontWeight: "900", marginBottom: 8 },
  postMeta: { color: colors.secondary, fontSize: 14, fontWeight: "700", marginBottom: 4 },
  postAction: { marginTop: 14 },
});
