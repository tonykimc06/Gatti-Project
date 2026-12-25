import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { Card, PrimaryButton, Screen, colors } from "@/components/ui";
import { useBolsaram } from "@/store/bolsaramStore";

export default function CirclesScreen() {
  const { circles, people, createCircle, addPersonToCircle } = useBolsaram();
  const [circleName, setCircleName] = useState("");
  const [activeCircleId, setActiveCircleId] = useState(circles[0]?.id ?? "");

  const makeCircle = () => {
    const circle = createCircle(circleName);
    setCircleName("");
    setActiveCircleId(circle.id);
  };

  const activeCircle = circles.find((circle) => circle.id === activeCircleId) ?? circles[0];

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.title}>서클</Text>
        <Text style={styles.description}>서클은 나만 보는 사람 묶음이에요.</Text>
        <Text style={styles.description}>상대에게 보이지 않아요.</Text>

        <Card>
          <Text style={styles.cardTitle}>서클 만들기</Text>
          <TextInput value={circleName} onChangeText={setCircleName} placeholder="예: 영화 볼 사람들" placeholderTextColor="#A5A5A5" style={styles.input} />
          <PrimaryButton label="서클 만들기" onPress={makeCircle} />
        </Card>

        <Card>
          <Text style={styles.cardTitle}>서클 리스트</Text>
          <View style={styles.circleWrap}>
            {circles.map((circle) => (
              <TouchableOpacity key={circle.id} style={[styles.circleChip, activeCircle?.id === circle.id && styles.circleChipActive]} onPress={() => setActiveCircleId(circle.id)}>
                <Text style={[styles.circleChipText, activeCircle?.id === circle.id && styles.circleChipTextActive]}>{circle.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>사람 추가하기</Text>
          <Text style={styles.help}>연락처 연동 없이 mock 사람을 목록에 추가해요.</Text>
          {people.map((person) => {
            const added = activeCircle?.personIds.includes(person.id);
            return (
              <TouchableOpacity key={person.id} style={styles.personRow} onPress={() => activeCircle && addPersonToCircle(activeCircle.id, person.id)}>
                <Text style={styles.personName}>{person.name}</Text>
                <Text style={styles.personAction}>{added ? "추가됨" : "목록에 추가하기"}</Text>
              </TouchableOpacity>
            );
          })}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 32 },
  title: { color: colors.text, fontSize: 34, fontWeight: "900" },
  description: { color: colors.secondary, fontSize: 16, lineHeight: 23, fontWeight: "700" },
  cardTitle: { color: colors.text, fontSize: 19, fontWeight: "900", marginBottom: 14 },
  input: { height: 54, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, fontSize: 16, color: colors.text, marginBottom: 12 },
  circleWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  circleChip: { borderRadius: 16, backgroundColor: "#F3F3F3", paddingHorizontal: 12, paddingVertical: 9 },
  circleChipActive: { backgroundColor: colors.text },
  circleChipText: { color: colors.text, fontWeight: "800" },
  circleChipTextActive: { color: "#FFFFFF" },
  help: { color: colors.secondary, fontSize: 14, marginBottom: 8 },
  personRow: { minHeight: 54, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  personName: { color: colors.text, fontSize: 16, fontWeight: "900" },
  personAction: { color: colors.secondary, fontSize: 13, fontWeight: "800" },
});
