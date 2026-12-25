import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, GattiLogo, ProgressDots } from '@/components';
import { colors, spacing } from '@/constants/theme';
import { selectedInvitee } from '@/data/appointments';
import { mockPeople } from '@/data/users';

const progressMessages = [
  '김민준님의 기본 일정을 확인하고 있어요',
  '내 캘린더와 겹치는 시간을 찾고 있어요',
  '약속 가능한 후보를 정리하고 있어요',
];

export default function FindingTimeScreen() {
  const [step, setStep] = useState(0);
  const { width, height } = useWindowDimensions();
  const compact = width < 390 || height < 760;
  const analysisSize = Math.min(width - spacing.screenX * 2, compact ? 286 : 330);
  const ringSize = analysisSize - 28;
  const innerRingSize = analysisSize - 82;
  const avatarSize = compact ? 48 : 54;
  const heroAvatarSize = compact ? 56 : 62;
  const center = analysisSize / 2;
  const avatarRadius = ringSize / 2 - avatarSize / 2 + 6;
  const orbitPeople = [selectedInvitee, ...mockPeople.slice(1, 5)];

  useEffect(() => {
    const interval = setInterval(() => {
      setStep((prev) => (prev + 1) % progressMessages.length);
    }, 520);
    const timeout = setTimeout(() => {
      router.replace('/create/time-results' as never);
    }, 1850);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={32} color={colors.text} />
          </Pressable>
          <GattiLogo centered />
          <View style={{ width: 32 }} />
        </View>

        <Text style={[styles.title, compact && styles.titleCompact]}>가능한 시간 찾는 중</Text>
        <Text style={styles.subtitle}>서로의 일정을 비교하고 있어요</Text>

        <View style={[styles.analysisWrap, { width: analysisSize, height: analysisSize, marginTop: compact ? 34 : 48, marginBottom: compact ? 28 : 34 }]}>
          <View style={[styles.glow, { width: innerRingSize + 28, height: innerRingSize + 28, borderRadius: (innerRingSize + 28) / 2 }]} />
          <View style={[styles.halo, { width: ringSize + 34, height: ringSize + 34, borderRadius: (ringSize + 34) / 2 }]} />
          <View style={[styles.outerRing, { width: ringSize, height: ringSize, borderRadius: ringSize / 2 }]} />
          <View style={[styles.innerRing, { width: innerRingSize, height: innerRingSize, borderRadius: innerRingSize / 2 }]} />
          <View style={styles.sparkLayer}>
            {Array.from({ length: 28 }, (_, index) => (
              <View key={index} style={[styles.spark, { transform: [{ rotate: `${index * 19}deg` }], top: index % 3 === 0 ? 6 : 18 }]} />
            ))}
          </View>
          <View style={[styles.centerIcon, compact && styles.centerIconCompact]}>
            <Ionicons name="calendar-outline" size={compact ? 46 : 54} color={colors.yellow} />
            <Ionicons name="time-outline" size={compact ? 25 : 28} color={colors.yellow} style={styles.clockIcon} />
          </View>
          {orbitPeople.map((person, index) => {
            const angle = (-145 + index * 72) * (Math.PI / 180);
            const size = index === 0 ? heroAvatarSize : avatarSize;
            const left = center + Math.cos(angle) * avatarRadius - size / 2;
            const top = center + Math.sin(angle) * avatarRadius - size / 2;

            return (
              <Avatar
                key={person.id}
                name={person.name}
                uri={person.avatar}
                size={size}
                selected={index === 0}
                style={[styles.orbitAvatar, { left, top }]}
              />
            );
          })}
        </View>

        <ProgressDots activeIndex={step} />
        <Text style={styles.progressText}>{step + 1}. {progressMessages[step]}</Text>

        <View style={styles.noticeRow}>
          <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} />
          <Text style={styles.noticeText}>확정 전까지는 캘린더에 추가되지 않아요</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.screenX, paddingTop: 8, paddingBottom: 28 },
  topBar: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 31, fontWeight: '900', textAlign: 'center', marginTop: 28 },
  titleCompact: { fontSize: 27, marginTop: 18 },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'center', marginTop: 8 },
  analysisWrap: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', backgroundColor: 'rgba(255,212,0,0.11)', shadowColor: colors.yellow, shadowOpacity: 0.45, shadowRadius: 34, shadowOffset: { width: 0, height: 0 } },
  halo: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,212,0,0.16)' },
  outerRing: { position: 'absolute', borderWidth: 5, borderColor: colors.yellow },
  innerRing: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,212,0,0.25)' },
  sparkLayer: { position: 'absolute', width: '100%', height: '100%' },
  spark: { position: 'absolute', left: '50%', width: 2, height: 2, borderRadius: 1, backgroundColor: colors.yellow, opacity: 0.58 },
  centerIcon: { width: 108, height: 108, borderRadius: 54, borderWidth: 1, borderColor: 'rgba(255,212,0,0.36)', backgroundColor: '#080808', alignItems: 'center', justifyContent: 'center' },
  centerIconCompact: { width: 94, height: 94, borderRadius: 47 },
  clockIcon: { position: 'absolute', right: 20, bottom: 22 },
  orbitAvatar: { position: 'absolute' },
  progressText: { color: colors.textMuted, fontSize: 15, marginTop: 28 },
  noticeRow: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  noticeText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
});
