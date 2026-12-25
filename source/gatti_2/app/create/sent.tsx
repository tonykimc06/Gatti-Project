import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmationRow, DarkCard, GattiLogo, PrimaryButton, StatusBadge } from '@/components';
import { colors, spacing } from '@/constants/theme';
import { getPendingAppointmentThread, getSelectedTimeCandidate, useAppointmentDraftStore } from '@/stores/appointmentDraftStore';

export default function SentAppointmentScreen() {
  const { mode, threadId } = useLocalSearchParams<{ mode?: string; threadId?: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = width < 390 || height < 760;
  const { draft, invitee, pendingThreads } = useAppointmentDraftStore();
  const selectedTime = getSelectedTimeCandidate();
  const isResuggestMode = mode === 'resuggest';
  const targetThreadId = Array.isArray(threadId) ? threadId[0] : threadId;
  const pendingThread = targetThreadId
    ? pendingThreads.find((thread) => thread.id === targetThreadId) ?? getPendingAppointmentThread(targetThreadId)
    : pendingThreads[0];
  const chatTargetId = pendingThread?.id ?? targetThreadId ?? 'pending-cafe-minjun';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, compact && styles.contentCompact, { paddingBottom: Math.max(28, insets.bottom + 22) }]} showsVerticalScrollIndicator={false}>
        <GattiLogo centered />

        <View style={[styles.checkCircle, compact && styles.checkCircleCompact]}>
          <Ionicons name="checkmark" size={compact ? 56 : 68} color="#050505" />
        </View>

        <Text style={[styles.title, compact && styles.titleCompact]}>
          {isResuggestMode ? '다른 시간을 다시 제안했어요' : '약속 제안을 보냈어요'}
        </Text>
        <Text style={styles.subtitle}>
          {isResuggestMode ? `${invitee.name}님의 새 응답을 기다릴게요` : `${invitee.name}님이 응답하면 알려드릴게요`}
        </Text>

        <DarkCard style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <Ionicons name="cafe-outline" size={32} color={colors.yellow} />
            <Text style={styles.summaryTitle}>{draft.title}</Text>
            <StatusBadge label="응답 대기 중" />
          </View>
          <ConfirmationRow label="시간" value={pendingThread?.time ?? `${selectedTime.day} ${selectedTime.time}`} highlight />
          <ConfirmationRow label="대상" value={invitee.name} />
        </DarkCard>

        <DarkCard style={styles.noticeCard}>
          <Notice text={isResuggestMode ? '기존 약속 카드가 새 응답 대기 상태로 돌아갔어요' : '상대가 수락하면 자동으로 확정 약속에 추가돼요'} />
          <Notice text="거절하거나 재제안하면 약속 탭에서 바로 확인할 수 있어요" />
        </DarkCard>

        <View style={styles.buttonStack}>
          <PrimaryButton title="약속 탭으로 가기" onPress={() => router.replace('/(tabs)/appointments')} />
          <PrimaryButton title="채팅방으로 가기" variant="secondary" onPress={() => router.push(`/appointments/${encodeURIComponent(chatTargetId)}` as never)} />
          <Text onPress={() => router.replace('/(tabs)')} style={styles.homeLink}>
            홈으로 가기
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <View style={styles.noticeRow}>
      <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.screenX, paddingTop: 32, paddingBottom: 28, alignItems: 'center', justifyContent: 'center' },
  contentCompact: { paddingTop: 18, justifyContent: 'flex-start' },
  checkCircle: { width: 126, height: 126, borderRadius: 63, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', marginTop: 52, shadowColor: colors.yellow, shadowOpacity: 0.55, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } },
  checkCircleCompact: { width: 104, height: 104, borderRadius: 52, marginTop: 34 },
  title: { color: colors.text, fontSize: 30, fontWeight: '900', textAlign: 'center', marginTop: 34 },
  titleCompact: { fontSize: 27, marginTop: 24 },
  subtitle: { color: colors.textMuted, fontSize: 16, textAlign: 'center', marginTop: 10, marginBottom: 26 },
  summaryCard: { alignSelf: 'stretch', padding: 18, borderRadius: 22, marginBottom: 14 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  summaryTitle: { color: colors.text, fontSize: 22, fontWeight: '900', flex: 1 },
  noticeCard: { alignSelf: 'stretch', padding: 18, borderRadius: 22 },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  noticeText: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 21, fontWeight: '700' },
  buttonStack: { alignSelf: 'stretch', gap: 12, marginTop: 22 },
  homeLink: { color: colors.textMuted, fontSize: 15, fontWeight: '900', textAlign: 'center', paddingVertical: 10 },
});
