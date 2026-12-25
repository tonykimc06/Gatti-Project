import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, DarkCard, GattiLogo, PrimaryButton, StatusBadge } from '@/components';
import { colors, radii, spacing } from '@/constants/theme';
import {
  getPendingAppointmentThread,
  resetAppointmentMockState,
  updateAppointmentResponseState,
  useAppointmentDraftStore,
  type AppointmentResponseState,
} from '@/stores/appointmentDraftStore';

export default function AppointmentChatScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const { pendingThreads } = useAppointmentDraftStore();
  const [draft, setDraft] = useState('');
  const [isTestPanelOpen, setIsTestPanelOpen] = useState(false);
  const targetId = Array.isArray(id) ? id[0] : id;
  const appointment = pendingThreads.find((thread) => thread.id === targetId) ?? getPendingAppointmentThread(id);
  const responseState: AppointmentResponseState =
    appointment.responseState ??
    (appointment.status === '확정됨'
      ? 'accepted'
      : appointment.status === '거절됨'
        ? 'declined'
        : appointment.status === '재제안 받음'
          ? 'resuggested'
          : 'pending');
  const responseUi = getResponseUi(responseState, appointment);
  const activeThreadId = targetId ?? appointment.id;
  const isResuggestPending = responseState === 'pending' && ((appointment.proposalCycle ?? 0) > 0 || appointment.lastAction === 'resuggest_sent');

  const setMockResponse = (nextState: AppointmentResponseState) => {
    updateAppointmentResponseState(activeThreadId, nextState);
  };

  const openResuggestFlow = () => {
    router.push({
      pathname: '/create/time-results',
      params: { threadId: activeThreadId, mode: 'resuggest' },
    } as never);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 118 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="chevron-back" size={34} color={colors.text} />
            </Pressable>
            <GattiLogo centered />
            <Pressable onPress={() => router.replace('/(tabs)/appointments')} style={styles.closeButton}>
              <Ionicons name="list-outline" size={28} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.header}>
            <Avatar name={appointment.sender} uri={appointment.avatar} size={64} selected />
            <View style={styles.headerText}>
              <Text style={styles.sender}>{appointment.sender}</Text>
              <Text style={styles.relation}>약속 제안 채팅방</Text>
            </View>
            <StatusBadge label={appointment.status} />
          </View>

          <DarkCard style={styles.testToggleCard}>
            <Pressable onPress={() => setIsTestPanelOpen((prev) => !prev)} style={styles.testToggleRow}>
              <View>
                <Text style={styles.testToggleTitle}>응답 시뮬레이션</Text>
                <Text style={styles.testToggleSubText}>테스트할 때만 열어 상태를 바꿔요</Text>
              </View>
              <Ionicons name={isTestPanelOpen ? 'chevron-up' : 'chevron-down'} size={22} color={colors.textMuted} />
            </Pressable>
            {isTestPanelOpen ? (
              <>
                <View style={styles.devButtonRow}>
                  <MockStateButton label="수락" active={responseState === 'accepted'} color={colors.green} onPress={() => setMockResponse('accepted')} />
                  <MockStateButton label="거절" active={responseState === 'declined'} color={colors.red} onPress={() => setMockResponse('declined')} />
                  <MockStateButton label="재제안" active={responseState === 'resuggested'} color={colors.blue} onPress={() => setMockResponse('resuggested')} />
                </View>
                <Pressable
                  onPress={resetAppointmentMockState}
                  style={styles.resetMockButton}
                >
                  <Ionicons name="refresh" size={15} color={colors.textSubtle} />
                  <Text style={styles.resetMockText}>mock 약속 상태 초기화</Text>
                </Pressable>
              </>
            ) : null}
          </DarkCard>

          <DarkCard style={[styles.systemCard, { borderColor: responseUi.colorBorder }]}>
            <View style={styles.systemTop}>
              <View style={[styles.systemIcon, { borderColor: responseUi.colorBorder, backgroundColor: responseUi.tint }]}>
                <Ionicons name={responseUi.icon} size={30} color={responseUi.color} />
              </View>
              <View style={styles.systemTitleBox}>
                <Text style={[styles.systemEyebrow, { color: responseUi.color }]}>{responseUi.eyebrow}</Text>
                <Text style={styles.systemTitle}>{appointment.title}</Text>
              </View>
            </View>
            <View style={styles.infoGrid}>
              <InfoRow icon="time-outline" label={responseState === 'resuggested' ? '내가 제안한 시간' : isResuggestPending ? '다시 제안한 시간' : '후보 시간'} value={appointment.time} highlight color={responseUi.color} />
              <InfoRow icon="location-outline" label="장소" value={appointment.place} />
              <InfoRow icon="person-outline" label="대상" value={appointment.sender} />
              <InfoRow icon={responseUi.statusIcon} label="상태" value={responseUi.statusText} highlight color={responseUi.color} />
            </View>
            <View style={styles.noticeBox}>
              <Ionicons name="information-circle-outline" size={19} color={colors.textMuted} />
              <Text style={styles.noticeText}>{responseUi.notice}</Text>
            </View>
          </DarkCard>

          {responseState === 'accepted' ? (
            <DarkCard style={[styles.responseCard, styles.calendarCard]}>
              <View style={styles.responseTop}>
                <Ionicons name="calendar" size={24} color={colors.green} />
                <Text style={styles.responseTitle}>캘린더에 추가됨</Text>
              </View>
              <Text style={styles.responseDescription}>{appointment.time} 일정이 Gatti 캘린더에 mock으로 추가됐어요.</Text>
            </DarkCard>
          ) : null}

          {responseState === 'declined' ? (
            <DarkCard style={[styles.responseCard, styles.declinedCard]}>
              <View style={styles.responseTop}>
                <Ionicons name="close-circle" size={24} color={colors.red} />
                <Text style={styles.responseTitle}>이번 후보는 거절됐어요</Text>
              </View>
              <Text style={styles.responseDescription}>다른 시간으로 다시 제안하면 같은 채팅방에서 이어서 조율할 수 있어요.</Text>
              <PrimaryButton title="다른 시간 제안하기" onPress={openResuggestFlow} style={styles.singleActionButton} />
            </DarkCard>
          ) : null}

          {responseState === 'resuggested' ? (
            <DarkCard style={[styles.responseCard, styles.resuggestCard]}>
              <View style={styles.responseTop}>
                <Ionicons name="swap-horizontal" size={24} color={colors.blue} />
                <Text style={styles.responseTitle}>새 후보 시간이 도착했어요</Text>
              </View>
              <View style={styles.altTimeBox}>
                <View style={styles.compareRow}>
                  <View style={styles.compareItem}>
                    <Text style={styles.altTimeLabel}>내 제안</Text>
                    <Text style={styles.originalTime} numberOfLines={1}>{appointment.time}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={18} color={colors.textMuted} />
                  <View style={styles.compareItem}>
                    <Text style={styles.altTimeLabel}>{appointment.sender}의 재제안</Text>
                    <Text style={styles.altTime} numberOfLines={1}>{appointment.alternateTime ?? '내일 14:00 - 16:00'}</Text>
                  </View>
                </View>
                <Text style={styles.altMessage}>{appointment.alternateMessage ?? '내일 오후는 가능해요. 이 시간은 어때요?'}</Text>
              </View>
              <View style={styles.actionRow}>
                <PrimaryButton title="이 시간 수락" onPress={() => setMockResponse('accepted')} style={styles.actionButton} />
                <PrimaryButton title="어려워요" variant="secondary" onPress={() => setMockResponse('declined')} style={styles.actionButton} />
              </View>
            </DarkCard>
          ) : null}

          <View style={styles.dateChip}>
            <Text style={styles.dateChipText}>오늘</Text>
          </View>

          <View style={styles.messageRowSystem}>
            <Text style={styles.systemBubble}>{responseUi.systemMessage}</Text>
          </View>

          <View style={styles.messageRowMe}>
            <View style={styles.myBubble}>
              <Text style={styles.myBubbleText}>시간 괜찮으시면 같이 {appointment.title} 가요</Text>
            </View>
          </View>

          <DarkCard style={styles.statusCard}>
            <View style={styles.statusRow}>
              <Ionicons name={responseUi.statusIcon} size={22} color={responseUi.color} />
              <Text style={styles.statusTitle}>현재 상태</Text>
            </View>
            <Text style={styles.statusDescription}>{appointment.message}</Text>
            <View style={styles.actionRow}>
              <PrimaryButton title="약속 탭으로 돌아가기" variant="secondary" onPress={() => router.replace('/(tabs)/appointments')} style={styles.actionButton} />
              <PrimaryButton title={responseUi.quickAction} onPress={() => setDraft(responseUi.quickDraft)} style={styles.actionButton} />
            </View>
          </DarkCard>
        </ScrollView>

        <View style={[styles.inputBar, { paddingBottom: Math.max(12, insets.bottom + 8) }]}>
          <Pressable style={styles.plusButton}>
            <Ionicons name="add" size={26} color={colors.text} />
          </Pressable>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="메시지 입력"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Pressable style={styles.sendButton}>
            <Ionicons name="arrow-up" size={22} color="#050505" />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function InfoRow({ icon, label, value, highlight, color = colors.yellow }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; highlight?: boolean; color?: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={21} color={highlight ? color : colors.textMuted} />
      <View style={styles.infoTextBox}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={[styles.infoValue, highlight && { color }]} numberOfLines={2}>{value}</Text>
      </View>
    </View>
  );
}

function MockStateButton({ label, active, color, onPress }: { label: string; active: boolean; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.devButton, active && { borderColor: color, backgroundColor: `${color}1A` }]}>
      <Text style={[styles.devButtonText, active && { color }]}>{label}</Text>
    </Pressable>
  );
}

function getResponseUi(responseState: AppointmentResponseState, appointment: ReturnType<typeof getPendingAppointmentThread>) {
  const { sender } = appointment;
  const isResuggestPending = responseState === 'pending' && ((appointment.proposalCycle ?? 0) > 0 || appointment.lastAction === 'resuggest_sent');

  if (responseState === 'accepted') {
    return {
      color: colors.green,
      colorBorder: 'rgba(94,214,111,0.42)',
      tint: 'rgba(94,214,111,0.10)',
      icon: 'checkmark-circle' as const,
      statusIcon: 'checkmark-circle' as const,
      eyebrow: '약속 확정',
      statusText: '상대가 수락했어요',
      notice: '확정된 약속은 캘린더 추가 단계로 이어져요.',
      systemMessage: `${sender}님이 약속을 수락했어요. 일정이 확정됐어요.`,
      quickAction: '확정 알림 작성',
      quickDraft: '좋아, 그 시간에 보자!',
    };
  }

  if (responseState === 'declined') {
    return {
      color: colors.red,
      colorBorder: 'rgba(255,91,85,0.42)',
      tint: 'rgba(255,91,85,0.10)',
      icon: 'close-circle' as const,
      statusIcon: 'close-circle' as const,
      eyebrow: '제안 거절',
      statusText: '상대가 거절했어요',
      notice: '다른 후보 시간을 골라 같은 상대에게 다시 제안할 수 있어요.',
      systemMessage: `${sender}님이 이번 시간은 어렵다고 답했어요.`,
      quickAction: '다시 제안 문구',
      quickDraft: '다른 시간으로 다시 제안해볼게.',
    };
  }

  if (responseState === 'resuggested') {
    return {
      color: colors.blue,
      colorBorder: 'rgba(76,158,255,0.42)',
      tint: 'rgba(76,158,255,0.10)',
      icon: 'swap-horizontal' as const,
      statusIcon: 'swap-horizontal' as const,
      eyebrow: '재제안 도착',
      statusText: '상대가 새 시간을 제안했어요',
      notice: '새 후보를 수락하면 약속이 확정되고, 거절하면 조율이 이어져요.',
      systemMessage: `${sender}님이 다른 시간을 제안했어요.`,
      quickAction: '재제안 답장',
      quickDraft: '새로 제안한 시간 확인해볼게.',
    };
  }

  return {
    color: colors.yellow,
    colorBorder: 'rgba(255,212,0,0.34)',
    tint: 'rgba(255,212,0,0.08)',
    icon: 'cafe-outline' as const,
    statusIcon: 'hourglass-outline' as const,
    eyebrow: isResuggestPending ? '다시 제안 완료' : '약속 제안',
    statusText: '상대 응답 대기 중',
    notice: isResuggestPending
      ? '같은 채팅방에서 새 후보 시간에 대한 응답을 기다리고 있어요.'
      : '상대가 수락하면 확정 약속으로 이동하고 캘린더 추가 단계로 이어져요.',
    systemMessage: isResuggestPending
      ? `다른 시간을 다시 제안했어요. ${sender}님의 새 응답을 기다리고 있어요.`
      : `약속 제안을 보냈어요. ${sender}님의 응답을 기다리고 있어요.`,
    quickAction: '알림 기다리기',
    quickDraft: '응답 오면 바로 알려줘',
  };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  page: { flex: 1 },
  content: { paddingHorizontal: spacing.screenX, paddingTop: 8 },
  topBar: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 42, height: 42, alignItems: 'flex-start', justifyContent: 'center' },
  closeButton: { width: 42, height: 42, alignItems: 'flex-end', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 18 },
  headerText: { flex: 1, marginLeft: 14 },
  sender: { color: colors.text, fontSize: 28, fontWeight: '900' },
  relation: { color: colors.textMuted, fontSize: 14, fontWeight: '700', marginTop: 5 },
  testToggleCard: { padding: 14, borderRadius: radii.md, marginBottom: 14, backgroundColor: 'rgba(255,255,255,0.035)' },
  testToggleRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  testToggleTitle: { color: colors.text, fontSize: 14, fontWeight: '900' },
  testToggleSubText: { color: colors.textSubtle, fontSize: 12, fontWeight: '700', marginTop: 3 },
  devButtonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  devButton: { flex: 1, minWidth: 82, minHeight: 38, borderRadius: 13, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft },
  devButtonText: { color: colors.textMuted, fontSize: 13, fontWeight: '900' },
  resetMockButton: { alignSelf: 'flex-start', minHeight: 32, borderRadius: 11, paddingHorizontal: 10, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.035)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  resetMockText: { color: colors.textSubtle, fontSize: 12, fontWeight: '800' },
  systemCard: { padding: 18, borderRadius: radii.lg, borderColor: 'rgba(255,212,0,0.34)' },
  systemTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  systemIcon: { width: 58, height: 58, borderRadius: 29, borderWidth: 1, borderColor: 'rgba(255,212,0,0.38)', backgroundColor: 'rgba(255,212,0,0.08)', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  systemTitleBox: { flex: 1 },
  systemEyebrow: { color: colors.yellow, fontSize: 12, fontWeight: '900', marginBottom: 5 },
  systemTitle: { color: colors.text, fontSize: 24, fontWeight: '900' },
  infoGrid: { gap: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start' },
  infoTextBox: { flex: 1, marginLeft: 10 },
  infoLabel: { color: colors.textSubtle, fontSize: 12, fontWeight: '800', marginBottom: 3 },
  infoValue: { color: colors.text, fontSize: 15, fontWeight: '800', lineHeight: 21 },
  noticeBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 16, paddingTop: 14 },
  noticeText: { flex: 1, color: colors.textMuted, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  responseCard: { padding: 16, borderRadius: radii.lg, marginTop: 12 },
  calendarCard: { borderColor: 'rgba(94,214,111,0.34)', backgroundColor: 'rgba(94,214,111,0.06)' },
  declinedCard: { borderColor: 'rgba(255,91,85,0.34)', backgroundColor: 'rgba(255,91,85,0.06)' },
  resuggestCard: { borderColor: 'rgba(76,158,255,0.34)', backgroundColor: 'rgba(76,158,255,0.06)' },
  responseTop: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 8 },
  responseTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  responseDescription: { color: colors.textMuted, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  singleActionButton: { marginTop: 14, minHeight: 46, borderRadius: 15 },
  altTimeBox: { borderRadius: 16, borderWidth: 1, borderColor: 'rgba(76,158,255,0.32)', backgroundColor: 'rgba(255,255,255,0.04)', padding: 13, marginTop: 10 },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  compareItem: { flex: 1, minWidth: 0 },
  altTimeLabel: { color: colors.textSubtle, fontSize: 12, fontWeight: '900', marginBottom: 5 },
  originalTime: { color: colors.textMuted, fontSize: 15, fontWeight: '900' },
  altTime: { color: colors.blue, fontSize: 18, fontWeight: '900', marginBottom: 6 },
  altMessage: { color: colors.textMuted, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  dateChip: { alignSelf: 'center', height: 30, borderRadius: 15, paddingHorizontal: 14, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', marginVertical: 18 },
  dateChipText: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  messageRowSystem: { alignItems: 'center', marginBottom: 14 },
  systemBubble: { color: colors.textMuted, fontSize: 13, fontWeight: '700', lineHeight: 19, textAlign: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: colors.surfaceSoft, overflow: 'hidden' },
  messageRowMe: { alignItems: 'flex-end', marginBottom: 16 },
  myBubble: { maxWidth: '78%', borderRadius: 18, backgroundColor: colors.yellow, paddingHorizontal: 14, paddingVertical: 11 },
  myBubbleText: { color: '#050505', fontSize: 15, fontWeight: '800', lineHeight: 21 },
  statusCard: { padding: 16, borderRadius: radii.lg },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  statusTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  statusDescription: { color: colors.textMuted, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionButton: { flex: 1, minHeight: 48, borderRadius: 16 },
  inputBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.screenX, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(0,0,0,0.94)', flexDirection: 'row', alignItems: 'center' },
  plusButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  input: { flex: 1, height: 42, borderRadius: 21, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, color: colors.text, paddingHorizontal: 16, fontSize: 15 },
  sendButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
});
