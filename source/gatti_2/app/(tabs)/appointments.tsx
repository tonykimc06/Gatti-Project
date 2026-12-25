import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppointmentCard, GattiLogo, OptionChip } from '@/components';
import { colors, spacing } from '@/constants/theme';
import type { AppointmentThread } from '@/data/types';
import { useAppointments } from '@/hooks/useAppointments';
import { updateAppointmentResponseState } from '@/stores/appointmentDraftStore';

type AppointmentFilter = '전체' | '응답 필요' | '응답 대기' | '재제안' | '확정됨' | '거절됨';

const appointmentFilters: AppointmentFilter[] = ['전체', '응답 필요', '응답 대기', '재제안', '확정됨', '거절됨'];
const APPOINTMENT_FILTER_KEY = 'gatti_2:appointment-filter:v1';

function isAppointmentFilter(value: unknown): value is AppointmentFilter {
  return typeof value === 'string' && appointmentFilters.includes(value as AppointmentFilter);
}

function readRememberedAppointmentFilter(): AppointmentFilter {
  try {
    const storedFilter = (globalThis as { localStorage?: { getItem: (key: string) => string | null } }).localStorage?.getItem(APPOINTMENT_FILTER_KEY);

    return isAppointmentFilter(storedFilter) ? storedFilter : '전체';
  } catch {
    return '전체';
  }
}

function writeRememberedAppointmentFilter(filter: AppointmentFilter) {
  try {
    (globalThis as { localStorage?: { setItem: (key: string, value: string) => void } }).localStorage?.setItem(APPOINTMENT_FILTER_KEY, filter);
  } catch {
    // Filter persistence is a UI convenience only.
  }
}

function matchesAppointmentFilter(thread: AppointmentThread, filter: AppointmentFilter) {
  if (filter === '전체') return true;
  if (filter === '재제안') return thread.status === '재제안 받음';

  return thread.status === filter;
}

function getFilterLabel(filter: AppointmentFilter, threads: AppointmentThread[]) {
  const count = threads.filter((thread) => matchesAppointmentFilter(thread, filter)).length;

  return `${filter} ${count}`;
}

export default function AppointmentsScreen() {
  const [activeFilter, setActiveFilter] = useState<AppointmentFilter>(readRememberedAppointmentFilter);
  const { data } = useAppointments();
  const { threads, people } = data;
  const filteredThreads = useMemo(
    () => threads.filter((thread) => matchesAppointmentFilter(thread, activeFilter)),
    [activeFilter, threads],
  );

  const openAppointment = (id: string) => {
    router.push(`/appointments/${encodeURIComponent(id)}` as never);
  };

  const suggestAnotherTime = (id: string) => {
    router.push({
      pathname: '/create/time-results',
      params: { threadId: id, mode: 'resuggest' },
    } as never);
  };

  const selectFilter = (filter: AppointmentFilter) => {
    writeRememberedAppointmentFilter(filter);
    setActiveFilter(filter);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={{ width: 70 }} />
          <GattiLogo centered />
          <View style={styles.topActions}>
            <Ionicons name="search-outline" size={30} color={colors.text} />
            <Ionicons name="create-outline" size={30} color={colors.text} />
          </View>
        </View>
        <Text style={styles.title}>약속</Text>
        <Text style={styles.subtitle}>응답이 필요한 약속을 여기서 바로 답할 수 있어요</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={25} color={colors.textSubtle} />
          <TextInput placeholder="사람, 클럽, 약속 검색" placeholderTextColor={colors.textSubtle} style={styles.searchInput} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {appointmentFilters.map((filter) => (
            <OptionChip
              key={filter}
              label={getFilterLabel(filter, threads)}
              selected={activeFilter === filter}
              onPress={() => selectFilter(filter)}
            />
          ))}
        </ScrollView>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{activeFilter === '전체' ? '오늘의 약속' : activeFilter}</Text>
          <Text style={styles.sectionLink}>{filteredThreads.length}건</Text>
        </View>
        {filteredThreads.length > 0 ? (
          filteredThreads.map((thread) => (
            <AppointmentCard
              key={thread.id}
              {...thread}
              icon={thread.icon as keyof typeof Ionicons.glyphMap}
              participants={people.slice(0, 4)}
              onPress={thread.waiting ? () => openAppointment(thread.id) : undefined}
              onChatPress={thread.waiting ? () => openAppointment(thread.id) : undefined}
              onAcceptResuggest={thread.waiting ? () => updateAppointmentResponseState(thread.id, 'accepted') : undefined}
              onDeclineResuggest={thread.waiting ? () => updateAppointmentResponseState(thread.id, 'declined') : undefined}
              onSuggestAnotherTime={thread.waiting ? () => suggestAnotherTime(thread.id) : undefined}
            />
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="file-tray-outline" size={28} color={colors.textSubtle} />
            <Text style={styles.emptyTitle}>표시할 약속이 없어요</Text>
            <Text style={styles.emptyText}>다른 상태 필터를 선택해보세요.</Text>
          </View>
        )}
        <View style={{ height: 110 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.screenX, paddingTop: 8 },
  topBar: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topActions: { width: 70, flexDirection: 'row', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 42, fontWeight: '900', marginTop: 28 },
  subtitle: { color: colors.textMuted, fontSize: 17, marginTop: 10, marginBottom: 22 },
  searchBox: { height: 62, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginBottom: 16 },
  searchInput: { color: colors.text, flex: 1, marginLeft: 10, fontSize: 17 },
  filterRow: { flexDirection: 'row', paddingRight: spacing.screenX, paddingBottom: 6, marginBottom: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  sectionLink: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  emptyState: { minHeight: 190, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', padding: 20 },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '900', marginTop: 10 },
  emptyText: { color: colors.textMuted, fontSize: 13, fontWeight: '700', marginTop: 6 },
});
