import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmationRow, DarkCard, GattiLogo, PrimaryButton } from '@/components';
import { colors, spacing } from '@/constants/theme';
import { getSelectedTimeCandidate, sendAppointmentProposal, useAppointmentDraftStore } from '@/stores/appointmentDraftStore';

export default function ConfirmAppointmentScreen() {
  const { mode, threadId } = useLocalSearchParams<{ mode?: string; threadId?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const { draft, invitee } = useAppointmentDraftStore();
  const selectedTime = getSelectedTimeCandidate();
  const isResuggestMode = mode === 'resuggest';
  const targetThreadId = Array.isArray(threadId) ? threadId[0] : threadId;

  const handleSendPress = () => {
    const sentThread = sendAppointmentProposal({ mode, threadId: targetThreadId });

    router.push({
      pathname: '/create/sent',
      params: {
        mode: isResuggestMode ? 'resuggest' : undefined,
        threadId: sentThread.id,
      },
    } as never);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(30, insets.bottom + 24) }]} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={32} color={colors.text} />
          </Pressable>
          <GattiLogo centered />
          <View style={{ width: 32 }} />
        </View>

        <Text style={[styles.title, compact && styles.titleCompact]}>{isResuggestMode ? '다시 제안 확인' : '약속 제안 확인'}</Text>
        <Text style={styles.subtitle}>{isResuggestMode ? '새 후보 시간으로 다시 제안할게요' : '보내기 전에 내용을 확인해주세요'}</Text>

        <DarkCard style={styles.confirmCard}>
          <View style={styles.heroIcon}>
            <Ionicons name="cafe-outline" size={46} color={colors.yellow} />
          </View>
          <ConfirmationRow label="약속 제목" value={draft.title} />
          <ConfirmationRow label="시간" value={`${selectedTime.day} ${selectedTime.time}`} highlight />
          <ConfirmationRow label="장소" value="아직 정하지 않았어요" />
          <ConfirmationRow label="대상" value={invitee.name} />
          <ConfirmationRow label="소요시간" value={draft.duration} />
        </DarkCard>

        <DarkCard style={styles.messageCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>한 줄 메시지</Text>
            <Pressable onPress={() => Alert.alert('수정', '메시지 수정은 mock입니다.')} style={styles.editButton}>
              <Text style={styles.editText}>수정</Text>
            </Pressable>
          </View>
          <Text style={styles.message}>{draft.message}</Text>
        </DarkCard>

        <DarkCard style={styles.infoCard}>
          <Text style={styles.cardTitle}>선택한 시간 정보</Text>
          {['서로 가능한 시간', '일정 충돌 없음', '확정 전까지 캘린더에 추가되지 않음'].map((item) => (
            <View key={item} style={styles.infoRow}>
              <Ionicons name="checkmark-circle" size={19} color={colors.yellow} />
              <Text style={styles.infoText}>{item}</Text>
            </View>
          ))}
        </DarkCard>

        <View style={styles.buttonStack}>
          <PrimaryButton
            title="시간 다시 고르기"
            variant="secondary"
            onPress={() => {
              if (isResuggestMode) {
                router.push({
                  pathname: '/create/time-results',
                  params: { mode: 'resuggest', threadId: targetThreadId },
                } as never);
                return;
              }

              router.push('/create/time-results' as never);
            }}
          />
          <PrimaryButton title={isResuggestMode ? '다시 제안 보내기' : '약속 제안 보내기'} onPress={handleSendPress} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.screenX, paddingTop: 8, paddingBottom: 28 },
  topBar: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 32, fontWeight: '900', textAlign: 'center', marginTop: 26 },
  titleCompact: { fontSize: 29, marginTop: 18 },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'center', marginTop: 8, marginBottom: 22 },
  confirmCard: { padding: 18, borderRadius: 22, marginBottom: 14 },
  heroIcon: { width: 74, height: 74, borderRadius: 37, borderWidth: 1, borderColor: colors.border, backgroundColor: 'rgba(255,212,0,0.08)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  messageCard: { padding: 18, borderRadius: 22, marginBottom: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  editButton: { height: 36, borderRadius: 14, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  editText: { color: colors.text, fontWeight: '900' },
  message: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 12 },
  infoCard: { padding: 18, borderRadius: 22 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  infoText: { color: colors.text, fontSize: 15, fontWeight: '800' },
  buttonStack: { gap: 12, marginTop: 18 },
});
