import { Ionicons } from '@expo/vector-icons';
import { Alert, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, radii } from '@/constants/theme';
import type { Person } from '@/data/types';
import { Avatar } from './Avatar';
import { AvatarGroup } from './AvatarGroup';
import { DarkCard } from './DarkCard';

type Props = {
  sender: string;
  title: string;
  status: string;
  time: string;
  place: string;
  message: string;
  unread: number;
  expanded?: boolean;
  avatar?: string;
  icon: keyof typeof Ionicons.glyphMap;
  participants: Person[];
  waiting?: boolean;
  alternateTime?: string;
  alternateMessage?: string;
  proposalCycle?: number;
  lastAction?: string;
  onPress?: () => void;
  onChatPress?: () => void;
  onAcceptResuggest?: () => void;
  onDeclineResuggest?: () => void;
  onSuggestAnotherTime?: () => void;
};

export function AppointmentCard({
  sender,
  title,
  status,
  time,
  place,
  message,
  unread,
  expanded,
  avatar,
  icon,
  participants,
  waiting,
  alternateTime,
  alternateMessage,
  proposalCycle = 0,
  lastAction,
  onPress,
  onChatPress,
  onAcceptResuggest,
  onDeclineResuggest,
  onSuggestAnotherTime,
}: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const shownParticipants = participants.slice(0, 4);
  const responseState = waiting ? (status === '확정됨' ? 'accepted' : status === '거절됨' ? 'declined' : status === '재제안 받음' ? 'resuggested' : 'pending') : undefined;
  const isManagedProposal = waiting || status === '응답 대기' || status === '확정됨' || status === '거절됨' || status === '재제안 받음';
  const isResuggestPending = responseState === 'pending' && (proposalCycle > 0 || lastAction === 'resuggest_sent');
  const statusColor =
    responseState === 'accepted'
      ? colors.green
      : responseState === 'declined'
        ? colors.red
        : responseState === 'resuggested'
          ? colors.blue
          : colors.yellow;

  const handleChatPress = () => {
    if (onChatPress) {
      onChatPress();
      return;
    }

    Alert.alert('채팅방', '채팅방 이동은 mock입니다.');
  };

  const handleSuggestAnotherTime = onSuggestAnotherTime ?? (() => Alert.alert('다른 시간 제안', '다른 시간 제안 플로우는 mock입니다.'));
  const handleAcceptResuggest = onAcceptResuggest ?? (() => Alert.alert('재제안 수락', '재제안 시간을 수락했어요.'));
  const handleDeclineResuggest = onDeclineResuggest ?? (() => Alert.alert('재제안 거절', '재제안을 거절했어요.'));
  const getWebClickProps = (handler: () => void) =>
    Platform.OS === 'web'
      ? ({
          onClick: handler,
        } as object)
      : {};

  const renderManagedAction = () => {
    if (responseState === 'accepted') {
      return (
        <View style={styles.singleActionRow}>
          <Pressable accessibilityRole="button" onPress={handleChatPress} style={[styles.chatButton, styles.acceptedAction]}>
            <Ionicons name="calendar-outline" size={18} color={colors.green} />
            <Text style={[styles.chatText, { color: colors.green }]}>확정 상세</Text>
          </Pressable>
        </View>
      );
    }

    if (responseState === 'declined') {
      return (
        <View style={[styles.buttonRow, compact && styles.buttonRowCompact]}>
          <Pressable accessibilityRole="button" accessibilityLabel="다른 시간 제안" onPress={handleSuggestAnotherTime} {...getWebClickProps(handleSuggestAnotherTime)} style={[styles.acceptButton, styles.redButton, compact && styles.compactButton]}>
            <Text onPress={handleSuggestAnotherTime} style={styles.lightActionText}>다시 제안</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={handleChatPress} style={[styles.actionButton, compact && styles.compactButton]}>
            <Text style={styles.actionText}>채팅방</Text>
          </Pressable>
        </View>
      );
    }

    if (responseState === 'resuggested') {
      return (
        <View style={[styles.buttonRow, compact && styles.buttonRowCompact]}>
          <Pressable accessibilityRole="button" accessibilityLabel="제안 수락" onPress={handleAcceptResuggest} {...getWebClickProps(handleAcceptResuggest)} style={[styles.acceptButton, compact && styles.compactButton]}>
            <Text onPress={handleAcceptResuggest} style={styles.acceptText}>이 시간 수락</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="어려워요" onPress={handleDeclineResuggest} {...getWebClickProps(handleDeclineResuggest)} style={[styles.actionButton, compact && styles.compactButton]}>
            <Text onPress={handleDeclineResuggest} style={styles.actionText}>어려워요</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={handleChatPress} style={[styles.actionButton, compact && styles.compactButton]}>
            <Text style={styles.actionText}>채팅방</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <Pressable accessibilityRole="button" onPress={handleChatPress} style={styles.chatButton}>
        <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.text} />
        <Text onPress={handleChatPress} style={styles.chatText}>채팅방</Text>
      </Pressable>
    );
  };

  return (
    <DarkCard style={[styles.card, isManagedProposal && styles.managedCard, { borderColor: isManagedProposal ? statusColor : colors.border }]}>
      <Pressable onPress={onPress} disabled={!onPress}>
        <View style={styles.headerRow}>
          {avatar && avatar.startsWith('http') ? (
            <Avatar name={sender} uri={avatar} size={compact ? 48 : 54} />
          ) : (
            <View style={[styles.iconAvatar, compact && styles.iconAvatarCompact]}>
              <Ionicons name={icon} size={compact ? 25 : 28} color={colors.yellow} />
            </View>
          )}
          <View style={styles.headerText}>
            <View style={styles.nameRow}>
              <Text style={[styles.sender, compact && styles.senderCompact]} numberOfLines={1}>{sender}</Text>
              <Text style={[styles.status, isManagedProposal && styles.managedStatus, { color: statusColor, borderColor: `${statusColor}88`, backgroundColor: `${statusColor}1A` }]}>{status}</Text>
            </View>
            <Text style={styles.preview} numberOfLines={2}>
              {expanded ? (isManagedProposal ? message : `${sender}님이 약속 응답을 기다리고 있어요`) : message}
            </Text>
            {isResuggestPending ? <Text style={styles.resuggestHint}>다시 제안 보냄</Text> : null}
          </View>
          <View style={styles.timeBox}>
            <Text style={styles.cardTime}>{expanded && !isManagedProposal ? '오후 3:25' : time}</Text>
            {unread > 0 ? <Text style={styles.unread}>{unread}</Text> : null}
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.textMuted} />
        </View>

        {expanded ? (
          <View style={[styles.detail, isManagedProposal && styles.managedDetail, { borderColor: isManagedProposal ? `${statusColor}66` : colors.border }]}>
            <View style={styles.detailTop}>
              <View style={styles.roundIcon}>
                <Ionicons name={icon} size={26} color={colors.yellow} />
              </View>
              <View style={styles.detailText}>
                <Text style={styles.detailTitle} numberOfLines={1}>{title}</Text>
                <Text style={styles.detailTime}>{time}</Text>
                <Text style={styles.detailPlace} numberOfLines={1}>{place}</Text>
              </View>
              {!compact && !isManagedProposal ? (
                <View style={styles.participants}>
                  <AvatarGroup people={shownParticipants} total={participants.length} size={30} />
                  <Text style={styles.participantText}>{participants.length}명</Text>
                </View>
              ) : null}
            </View>

            {compact && !isManagedProposal ? (
              <View style={styles.compactAvatars}>
                <AvatarGroup people={shownParticipants} total={participants.length} size={28} />
                <Text style={styles.participantText}>{participants.length}명</Text>
              </View>
            ) : null}

            <View style={styles.divider} />
            {responseState === 'resuggested' ? (
              <View style={styles.compareBox}>
                <View style={styles.compareColumn}>
                  <Text style={styles.compareLabel}>내 제안</Text>
                  <Text style={styles.compareValue} numberOfLines={1}>{time}</Text>
                </View>
                <Ionicons name="arrow-forward" size={18} color={colors.textMuted} />
                <View style={styles.compareColumn}>
                  <Text style={styles.compareLabel}>상대 제안</Text>
                  <Text style={[styles.compareValue, styles.compareValueActive]} numberOfLines={1}>{alternateTime ?? '내일 14:00 - 16:00'}</Text>
                </View>
              </View>
            ) : null}
            <Text style={styles.message}>{getManagedMessage(responseState, message)}</Text>
            {responseState === 'resuggested' && alternateMessage ? <Text style={styles.altInlineMessage}>{alternateMessage}</Text> : null}
          </View>
        ) : null}
      </Pressable>

      {expanded ? (
        <View style={styles.actionSlot}>
          {isManagedProposal ? (
            renderManagedAction()
          ) : (
            <View style={[styles.buttonRow, compact && styles.buttonRowCompact]}>
              <Pressable onPress={() => Alert.alert('수락', '약속을 수락했어요.')} style={[styles.acceptButton, compact && styles.compactButton]}>
                <Text style={styles.acceptText}>✓ 수락</Text>
              </Pressable>
              <Pressable onPress={() => Alert.alert('거절', '약속을 거절했어요.')} style={[styles.actionButton, compact && styles.compactButton]}>
                <Text style={styles.actionText}>× 거절</Text>
              </Pressable>
              <Pressable onPress={() => Alert.alert('재제안', '재제안 플로우는 mock입니다.')} style={[styles.actionButton, compact && styles.compactButton]}>
                <Text style={styles.actionText}>↔ 재제안</Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : null}
    </DarkCard>
  );
}

function getManagedMessage(responseState: 'pending' | 'accepted' | 'declined' | 'resuggested' | undefined, fallback: string) {
  if (responseState === 'accepted') return '약속이 확정됐어요. 채팅방에서 캘린더 추가 상태를 확인할 수 있어요.';
  if (responseState === 'declined') return '상대가 이번 시간은 어렵다고 답했어요. 같은 채팅방에서 다시 제안할 수 있어요.';
  if (responseState === 'resuggested') return '상대가 새 시간을 제안했어요. 여기서 바로 수락하거나 어려워요로 답할 수 있어요.';
  return fallback;
}

const styles = StyleSheet.create({
  card: { padding: 16, marginBottom: 10, borderRadius: radii.lg },
  managedCard: { borderColor: colors.yellow },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  iconAvatar: { width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  iconAvatarCompact: { width: 48, height: 48, borderRadius: 24 },
  headerText: { flex: 1, marginLeft: 12, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  sender: { color: colors.text, fontSize: 20, fontWeight: '900', marginRight: 9, maxWidth: 120 },
  senderCompact: { fontSize: 18, maxWidth: 84 },
  status: { color: colors.yellow, borderColor: 'rgba(255,212,0,0.45)', borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden', fontSize: 12, fontWeight: '900' },
  managedStatus: { backgroundColor: 'rgba(255,212,0,0.10)' },
  preview: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
  resuggestHint: { alignSelf: 'flex-start', color: colors.yellow, fontSize: 11, fontWeight: '900', marginTop: 6, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 2, backgroundColor: 'rgba(255,212,0,0.10)', overflow: 'hidden' },
  timeBox: { alignItems: 'flex-end', marginRight: 8 },
  cardTime: { color: colors.textMuted, fontSize: 12, marginBottom: 8 },
  unread: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.yellow, color: '#050505', textAlign: 'center', lineHeight: 24, fontWeight: '900' },
  detail: { marginTop: 14, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, padding: 14, backgroundColor: 'rgba(255,255,255,0.035)' },
  managedDetail: { borderColor: 'rgba(255,212,0,0.34)' },
  detailTop: { flexDirection: 'row', alignItems: 'center' },
  roundIcon: { width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: 'rgba(255,212,0,0.35)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  detailText: { flex: 1, minWidth: 0 },
  detailTitle: { color: colors.text, fontSize: 19, fontWeight: '900' },
  detailTime: { color: colors.yellow, fontSize: 15, fontWeight: '800', marginTop: 4 },
  detailPlace: { color: colors.textMuted, fontSize: 14, marginTop: 3 },
  participants: { alignItems: 'center' },
  compactAvatars: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 12 },
  participantText: { color: colors.textMuted, fontSize: 13, marginTop: 5, marginLeft: 8 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 13 },
  compareBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(76,158,255,0.28)', backgroundColor: 'rgba(76,158,255,0.06)', padding: 10, marginBottom: 12 },
  compareColumn: { flex: 1, minWidth: 0 },
  compareLabel: { color: colors.textSubtle, fontSize: 11, fontWeight: '900', marginBottom: 4 },
  compareValue: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  compareValueActive: { color: colors.blue },
  message: { color: colors.textMuted, fontSize: 15, marginBottom: 10 },
  altInlineMessage: { color: colors.text, fontSize: 13, fontWeight: '800', lineHeight: 19, borderRadius: 13, backgroundColor: colors.surfaceSoft, paddingHorizontal: 11, paddingVertical: 9, marginBottom: 12, overflow: 'hidden' },
  actionSlot: { marginTop: 12 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  buttonRowCompact: { flexWrap: 'wrap', gap: 8 },
  singleActionRow: { flexDirection: 'row' },
  acceptButton: { flex: 1, height: 44, borderRadius: radii.sm, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  redButton: { backgroundColor: colors.red },
  compactButton: { minWidth: 96, flexGrow: 1 },
  acceptText: { color: '#050505', fontSize: 15, fontWeight: '900' },
  lightActionText: { color: colors.text, fontSize: 15, fontWeight: '900' },
  actionButton: { flex: 1, height: 44, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: colors.text, fontSize: 15, fontWeight: '800' },
  chatButton: { height: 42, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.borderStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  acceptedAction: { borderColor: 'rgba(94,214,111,0.42)', backgroundColor: 'rgba(94,214,111,0.08)' },
  declinedAction: { borderColor: 'rgba(255,91,85,0.42)', backgroundColor: 'rgba(255,91,85,0.08)' },
  chatText: { color: colors.text, fontSize: 15, fontWeight: '900' },
});
