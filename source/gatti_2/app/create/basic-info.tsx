import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvatarGroup, DarkCard, GattiLogo, OptionChip, PrimaryButton } from '@/components';
import { colors, spacing } from '@/constants/theme';
import { selectedAppointmentDraft } from '@/data/appointments';
import { useCreateFlowData } from '@/hooks/useCreateFlowData';
import { updateAppointmentDraft } from '@/stores/appointmentDraftStore';

export default function BasicInfoScreen() {
  const { data } = useCreateFlowData();
  const [title, setTitle] = useState(selectedAppointmentDraft.title);
  const [period, setPeriod] = useState(selectedAppointmentDraft.range);
  const [duration, setDuration] = useState(selectedAppointmentDraft.duration);
  const participants = data.people.slice(0, 4);

  const handleFindTimePress = () => {
    updateAppointmentDraft({
      title: title.trim() || selectedAppointmentDraft.title,
      range: period,
      duration,
      message: selectedAppointmentDraft.message,
    });
    router.push('/create/finding-time' as never);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={34} color={colors.text} />
          </Pressable>
          <GattiLogo centered />
          <View style={{ width: 34 }} />
        </View>
        <Text style={styles.title}>약속 만들기</Text>
        <Text style={styles.subtitle}>함께할 약속을 제안해보세요</Text>
        <DarkCard style={styles.participantCard}>
          <AvatarGroup people={participants} total={7} size={58} />
          <View style={styles.participantText}>
            <Text style={styles.participantTitle}>김민준 외 3명</Text>
            <Text style={styles.participantSub}>총 4명</Text>
          </View>
        </DarkCard>
        <DarkCard style={styles.formCard}>
          <Text style={styles.label}>약속 제목</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="직접 입력"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
        </DarkCard>
        <DarkCard style={styles.formCard}>
          <Text style={styles.label}>원하는 기간</Text>
          <View style={styles.chipWrap}>
            {['최대한 빨리', '1주 안에', '2주 안에', '직접 입력'].map((item) => (
              <OptionChip key={item} label={item} selected={period === item} onPress={() => setPeriod(item)} />
            ))}
          </View>
        </DarkCard>
        <DarkCard style={styles.formCard}>
          <Text style={styles.label}>소요시간</Text>
          <View style={styles.chipWrap}>
            {['1시간', '2시간', '3시간', '직접 입력'].map((item) => (
              <OptionChip key={item} label={item} selected={duration === item} onPress={() => setDuration(item)} />
            ))}
          </View>
        </DarkCard>
        <PrimaryButton title="가능 시간 찾기" onPress={handleFindTimePress} style={styles.submit} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.screenX, paddingTop: 8, paddingBottom: 40 },
  topBar: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 38, fontWeight: '900', textAlign: 'center', marginTop: 22 },
  subtitle: { color: colors.textMuted, fontSize: 17, textAlign: 'center', marginTop: 10, marginBottom: 34 },
  participantCard: { minHeight: 100, padding: 22, flexDirection: 'row', alignItems: 'center', marginBottom: 22, borderRadius: 28 },
  participantText: { marginLeft: 24, flex: 1 },
  participantTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  participantSub: { color: colors.textMuted, fontSize: 16, marginTop: 6 },
  formCard: { padding: 22, marginBottom: 22, borderRadius: 28 },
  label: { color: colors.text, fontSize: 22, fontWeight: '900', marginBottom: 20 },
  input: { height: 62, borderRadius: 18, borderWidth: 1, borderColor: colors.borderStrong, color: colors.text, paddingHorizontal: 18, fontSize: 19 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  submit: { marginTop: 18, minHeight: 66, borderRadius: 22 },
});
