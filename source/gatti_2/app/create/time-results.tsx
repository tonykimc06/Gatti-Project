import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkCard, GattiLogo, PrimaryButton, TimeCandidateCard } from '@/components';
import { colors, spacing } from '@/constants/theme';
import { selectTimeCandidate, useAppointmentDraftStore } from '@/stores/appointmentDraftStore';

export default function TimeResultsScreen() {
  const insets = useSafeAreaInsets();
  const { mode, threadId } = useLocalSearchParams<{ mode?: string; threadId?: string }>();
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const { draft, invitee, candidates, selectedCandidateId } = useAppointmentDraftStore();
  const [selectedId, setSelectedId] = useState<string | null>(selectedCandidateId);
  const isResuggestMode = mode === 'resuggest';
  const targetThreadId = Array.isArray(threadId) ? threadId[0] : threadId;

  const handleCandidatePress = (candidateId: string) => {
    setSelectedId(candidateId);
    selectTimeCandidate(candidateId);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <Pressable onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={32} color={colors.text} />
            </Pressable>
            <GattiLogo centered />
            <View style={{ width: 32 }} />
          </View>

          <Text style={[styles.title, compact && styles.titleCompact]}>{isResuggestMode ? '다른 시간 고르기' : '가능한 시간'}</Text>
          <Text style={styles.subtitle}>{isResuggestMode ? '거절된 약속에 다시 제안할 시간을 골라요' : '함께 가능한 시간 4개를 찾았어요'}</Text>

          <DarkCard style={styles.summaryCard}>
            <View style={styles.summaryGrid}>
              <SummaryItem icon="cafe-outline" label="약속 주제" value={draft.title} />
              <SummaryItem icon="person-outline" label="대상" value={invitee.name} />
              <SummaryItem icon="time-outline" label="소요시간" value={draft.duration} />
              <SummaryItem icon="flash-outline" label="원하는 기간" value={draft.range} />
            </View>
          </DarkCard>

          {candidates.map((candidate) => (
            <TimeCandidateCard
              key={candidate.id}
              candidate={candidate}
              selected={selectedId === candidate.id}
              onPress={() => handleCandidatePress(candidate.id)}
            />
          ))}
          <View style={{ height: 116 + insets.bottom }} />
        </ScrollView>

        <View style={[styles.sticky, { paddingBottom: Math.max(18, insets.bottom + 12) }]}>
          <Text style={[styles.stickyHint, selectedId && styles.stickyHintSelected]}>
            {selectedId ? `선택한 시간으로 ${invitee.name}님에게 제안해요` : '후보 시간을 하나 선택하면 다음으로 이동할 수 있어요'}
          </Text>
          <PrimaryButton
            title={selectedId ? '이 시간으로 제안하기' : '시간을 선택해주세요'}
            onPress={() => {
              if (!selectedId) return;

              if (isResuggestMode) {
                router.push({
                  pathname: '/create/confirm',
                  params: { mode: 'resuggest', threadId: targetThreadId },
                } as never);
                return;
              }

              router.push('/create/confirm' as never);
            }}
            disabled={!selectedId}
            style={styles.cta}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

function SummaryItem({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.summaryItem}>
      <Ionicons name={icon} size={24} color={colors.yellow} />
      <View>
        <Text style={styles.summaryLabel}>{label}</Text>
        <Text style={styles.summaryValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  page: { flex: 1 },
  content: { paddingHorizontal: spacing.screenX, paddingTop: 8 },
  topBar: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 34, fontWeight: '900', textAlign: 'center', marginTop: 26 },
  titleCompact: { fontSize: 31 },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'center', marginTop: 8, marginBottom: 22 },
  summaryCard: { padding: 18, marginBottom: 16, borderRadius: 20 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  summaryItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  summaryValue: { color: colors.text, fontSize: 15, fontWeight: '900', marginTop: 3 },
  sticky: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.screenX, paddingTop: 12, backgroundColor: 'rgba(0,0,0,0.94)', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  stickyHint: { color: colors.textSubtle, fontSize: 12, fontWeight: '800', textAlign: 'center', marginBottom: 9 },
  stickyHintSelected: { color: colors.textMuted },
  cta: { minHeight: 58, borderRadius: 18 },
});
