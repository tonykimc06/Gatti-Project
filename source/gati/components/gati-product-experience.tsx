import React, { useEffect, useState, type ReactNode } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type ProductTabKey = "home" | "friend" | "message" | "promise" | "profile";

type ProductPromiseRoom = {
  id: string;
  title: string;
  participantsText: string;
  status?: "needsResponse" | "coordinating" | "changeRequested" | "confirmed" | "cancelled";
  statusText: string;
  responseText?: string;
  dateTimeText: string;
  placeText: string;
  latestPreview: string;
  messages?: {
    id: string;
    eventCard?: {
      nextValue?: string;
      proposalOptions?: ProductPromiseCandidate[];
    };
  }[];
};

type ProductPromiseCandidate = {
  id: string;
  startAt: string;
  endAt: string;
  placeText: string;
};

export type ProductLightningCard = {
  id: string;
  title: string;
  meta: string;
  status: string;
  category: string;
  placeText: string;
  timeText: string;
  visibility: string;
  confirmMode: string;
  message: string;
  statusValue: "open" | "confirmed" | "cancelled" | "closed";
  acceptedCount: number;
  capacity: number;
  participants: ProductLightningParticipant[];
  calendarEvent?: ProductLightningCalendarEvent | null;
  isJoined: boolean;
  isRequested: boolean;
  isInterested: boolean;
  isFull: boolean;
  isMine: boolean;
};

export type ProductLightningCalendarEvent = {
  id: string;
  title: string;
  timeText: string;
  appleSynced: boolean;
  appleStatusText: string;
};

export type ProductLightningParticipant = {
  id: string;
  name: string;
  status: string;
  isCreator: boolean;
};

export type ProductFriendOption = {
  id: string;
  name: string;
  subText: string;
};

export type ProductAiCandidate = {
  id: string;
  time: string;
  reason: string;
  startAt: string;
  endAt: string;
  placeText: string;
};

export type ProductHomeEvent = {
  id: string;
  time: string;
  title: string;
  source: string;
  dateKey?: string;
  day?: number;
};

export type ProductCommunityCard = {
  id: string;
  name: string;
  type: "클럽" | "서클";
  members: string;
  memberCount: number;
  description: string;
  tags: string[];
  cells: string[];
  accent: string;
  memberOptions: ProductFriendOption[];
};

type ProductLightningTargetType = "club" | "cell" | "circle";

type ProductRecommendationRequest = {
  participantIds: string[];
  duration: string;
  customDurationMinutes?: number;
  timeWindow: string;
  customWindowStart?: string;
  customWindowEnd?: string;
  place: string;
};

type GatiProductExperienceProps = {
  activeTab: ProductTabKey;
  profileName: string;
  profileUserId: string;
  profileImageUri: string | null;
  unreadPromiseCount: number;
  promiseRooms: ProductPromiseRoom[];
  lightningCards: ProductLightningCard[];
  communityCards: ProductCommunityCard[];
  promiseFriends: ProductFriendOption[];
  homeEvents: ProductHomeEvent[];
  profileCalendarEvents: ProductHomeEvent[];
  calendarSyncStatus: {
    apple: string;
    google: string;
  };
  onTabChange: (tab: ProductTabKey) => void;
  onUpdateProfile: (payload: {
    name: string;
    userId: string;
  }) => Promise<void>;
  onSyncAppleCalendar: () => Promise<void>;
  onSyncGoogleCalendar: () => Promise<void>;
  onLoadPromiseRecommendations: (
    payload: ProductRecommendationRequest,
  ) => Promise<ProductAiCandidate[]>;
  onCreateLightning: (payload: ProductLightningFormPayload) => Promise<void>;
  onCreateCommunity: (payload: ProductCommunityFormPayload) => Promise<void>;
  onCreatePromise: (payload: ProductPromiseAiPayload) => Promise<void>;
  onRespondPromise: (
    roomId: string,
    response: "accepted" | "declined",
  ) => Promise<void>;
  onJoinLightning: (lightningId: string) => Promise<void>;
  onToggleLightningInterest: (lightningId: string) => Promise<void>;
  onApproveLightningParticipant: (
    lightningId: string,
    participantId: string,
  ) => Promise<void>;
  onDeclineLightningParticipant: (
    lightningId: string,
    participantId: string,
  ) => Promise<void>;
  onOpenPromiseRoom: (roomId: string) => void;
};

const accent = "#6C4DFF";

function dedupeProductPeople(people: ProductFriendOption[]) {
  const seen = new Set<string>();

  return people.filter((person) => {
    if (seen.has(person.id)) return false;
    seen.add(person.id);
    return true;
  });
}

export type ProductLightningFormPayload = {
  title: string;
  time: string;
  place: string;
  capacity: string;
  targetId?: string;
  targetType?: ProductLightningTargetType;
  targetLabel?: string;
  visibility: string;
  confirmMode: string;
  message: string;
};

export type ProductCommunityFormPayload = {
  kind: "club" | "circle";
  name: string;
  description: string;
  tags?: string;
  memberIds?: string[];
};

export type ProductPromiseAiPayload = {
  title: string;
  participantIds: string[];
  duration: string;
  customDurationMinutes?: number;
  timeWindow: string;
  customWindowStart?: string;
  customWindowEnd?: string;
  place: string;
  selectedCandidateIds: string[];
  candidates: ProductAiCandidate[];
};

type ProductPromiseFilter = "전체" | "응답 필요" | "조율 중" | "확정됨" | "취소됨";

type ProductWorkspace =
  | { type: "main" }
  | { type: "lightning-detail"; id: string }
  | { type: "club"; index: number }
  | { type: "lightning-form" }
  | { type: "community-form"; kind: "club" | "circle" }
  | { type: "promise-ai" };

const todayEvents: ProductHomeEvent[] = [
  { id: "sample-dental", time: "12:00~13:00", title: "교정치과", source: "Apple Calendar" },
  { id: "sample-dinner", time: "18:00~19:00", title: "조원준 형 저녁식사", source: "Gatti 약속" },
  { id: "sample-workout", time: "22:00~24:00", title: "현성이형 운동", source: "번개 확정" },
];

const fallbackLightningCards = [
  {
    id: "sample-lightning-health",
    title: "1시간 뒤 헬스 갈 사람?",
    meta: "OO헬스장 · 오늘 6:30",
    status: "모집 1/2명 · 24분 남음",
    category: "운동",
    placeText: "OO헬스장",
    timeText: "오늘 6:30",
    visibility: "친구 전체",
    confirmMode: "full_capacity",
    message: "가볍게 같이 할 사람?",
    statusValue: "open" as const,
    acceptedCount: 1,
    capacity: 2,
    participants: [
      { id: "sample-owner", name: "김지후", status: "accepted", isCreator: true },
      { id: "sample-join", name: "김민준", status: "accepted", isCreator: false },
    ],
    calendarEvent: null,
    isJoined: false,
    isRequested: false,
    isInterested: false,
    isFull: false,
    isMine: false,
  },
  {
    id: "sample-lightning-lol",
    title: "지금 롤 할 사람 구함",
    meta: "온라인 · 지금",
    status: "모집 3/5명 · 12분 남음",
    category: "게임",
    placeText: "온라인",
    timeText: "지금",
    visibility: "관심사 태그",
    confirmMode: "first_come",
    message: "랭크 듀오 구해요.",
    statusValue: "open" as const,
    acceptedCount: 3,
    capacity: 5,
    participants: [
      { id: "sample-owner-2", name: "박서연", status: "accepted", isCreator: true },
      { id: "sample-join-2", name: "이지후", status: "accepted", isCreator: false },
      { id: "sample-request-2", name: "최현우", status: "requested", isCreator: false },
    ],
    calendarEvent: null,
    isJoined: false,
    isRequested: false,
    isInterested: false,
    isFull: false,
    isMine: false,
  },
];

const fallbackAiCandidateOptions: ProductAiCandidate[] = [
  {
    id: "candidate-1",
    time: "5.21 (수) 오후 3:00",
    reason: "4명 모두 가능 · 회의 집중도 높음",
    startAt: new Date(2026, 4, 21, 15, 0).toISOString(),
    endAt: new Date(2026, 4, 21, 16, 0).toISOString(),
    placeText: "온라인",
  },
  {
    id: "candidate-2",
    time: "5.22 (목) 오후 6:30",
    reason: "저녁 이후 여유 · 이동 부담 낮음",
    startAt: new Date(2026, 4, 22, 18, 30).toISOString(),
    endAt: new Date(2026, 4, 22, 19, 30).toISOString(),
    placeText: "온라인",
  },
  {
    id: "candidate-3",
    time: "5.24 (토) 오후 2:00",
    reason: "가장 긴 여유 시간 · 오프라인 적합",
    startAt: new Date(2026, 4, 24, 14, 0).toISOString(),
    endAt: new Date(2026, 4, 24, 15, 0).toISOString(),
    placeText: "온라인",
  },
];

const fallbackPromiseRooms: ProductPromiseRoom[] = [
  {
    id: "sample-ai-promise",
    title: "프방 팀 회의",
    participantsText: "김민준, 박서연 외 2명",
    status: "needsResponse",
    statusText: "응답 필요",
    responseText: "1/4명 응답 완료",
    dateTimeText: "5.21 (수) 오후 3:00",
    placeText: "온라인",
    latestPreview: "AI가 모두 가능한 후보 3개를 찾았어요.",
    messages: [
      {
        id: "sample-message-proposal",
        eventCard: {
          proposalOptions: [
            {
              id: "sample-candidate-1",
              startAt: new Date(2026, 4, 21, 15, 0).toISOString(),
              endAt: new Date(2026, 4, 21, 16, 0).toISOString(),
              placeText: "온라인",
            },
            {
              id: "sample-candidate-2",
              startAt: new Date(2026, 4, 22, 18, 30).toISOString(),
              endAt: new Date(2026, 4, 22, 19, 30).toISOString(),
              placeText: "온라인",
            },
            {
              id: "sample-candidate-3",
              startAt: new Date(2026, 4, 24, 14, 0).toISOString(),
              endAt: new Date(2026, 4, 24, 15, 0).toISOString(),
              placeText: "온라인",
            },
          ],
        },
      },
    ],
  },
];

function formatProductPromiseCandidate(candidate: ProductPromiseCandidate) {
  const start = new Date(candidate.startAt);
  const end = new Date(candidate.endAt);

  if (Number.isNaN(start.getTime())) {
    return {
      timeText: "시간 미정",
      durationText: candidate.placeText,
    };
  }

  const dayLabels = ["일", "월", "화", "수", "목", "금", "토"];
  const dateText = `${start.getMonth() + 1}.${start.getDate()} (${dayLabels[start.getDay()]})`;
  const startTime = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`;
  const endTime = Number.isNaN(end.getTime())
    ? ""
    : `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`;

  return {
    timeText: endTime ? `${dateText} ${startTime}~${endTime}` : `${dateText} ${startTime}`,
    durationText: candidate.placeText,
  };
}

export function GatiProductExperience({
  activeTab,
  profileName,
  profileUserId,
  profileImageUri,
  unreadPromiseCount,
  promiseRooms,
  lightningCards,
  communityCards,
  promiseFriends,
  homeEvents,
  profileCalendarEvents,
  calendarSyncStatus,
  onTabChange,
  onUpdateProfile,
  onSyncAppleCalendar,
  onSyncGoogleCalendar,
  onLoadPromiseRecommendations,
  onCreateLightning,
  onCreateCommunity,
  onCreatePromise,
  onRespondPromise,
  onJoinLightning,
  onToggleLightningInterest,
  onApproveLightningParticipant,
  onDeclineLightningParticipant,
  onOpenPromiseRoom,
}: GatiProductExperienceProps) {
  const [workspace, setWorkspace] = useState<ProductWorkspace>({ type: "main" });
  const [clubDetailTab, setClubDetailTab] = useState("홈");
  const [submitMessage, setSubmitMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecommendationLoading, setIsRecommendationLoading] = useState(false);
  const [isProfileEditOpen, setIsProfileEditOpen] = useState(false);
  const [profileDraftName, setProfileDraftName] = useState(profileName);
  const [profileDraftUserId, setProfileDraftUserId] = useState(profileUserId);
  const [promiseFilter, setPromiseFilter] = useState<ProductPromiseFilter>("전체");
  const [selectedPromiseFriendIds, setSelectedPromiseFriendIds] = useState<string[]>([]);
  const [selectedCircleMemberIds, setSelectedCircleMemberIds] = useState<string[]>([]);
  const [aiCandidates, setAiCandidates] = useState<ProductAiCandidate[]>(
    fallbackAiCandidateOptions,
  );
  const [lightningDraft, setLightningDraft] = useState({
    title: "1시간 뒤 헬스 갈 사람?",
    time: "1시간 뒤",
    place: "OO헬스장",
    capacity: "2명",
    targetId: "",
    targetType: "club" as ProductLightningTargetType,
    targetLabel: "",
    visibility: "친구 전체",
    confirmMode: "선착순 자동 확정",
    message: "가볍게 같이 할 사람?",
  });
  const [promiseDraft, setPromiseDraft] = useState({
    title: "프방 팀 회의",
    duration: "1시간",
    customDuration: "90",
    timeWindow: "저녁",
    customWindowStart: "09:00",
    customWindowEnd: "22:00",
    place: "온라인",
    selected: "all",
  });
  const [communityDraft, setCommunityDraft] = useState({
    clubName: "새 클럽",
    clubDescription: "같은 활동을 반복해서 만드는 커뮤니티",
    clubTags: "학교, 운동, 스타트업",
    circleName: "자주 부르는 친구들",
    circleDescription: "내가 조용히 번개와 약속을 걸 개인 그룹",
  });
  const rooms = promiseRooms.length > 0 ? promiseRooms : fallbackPromiseRooms;
  const getPromiseStatusLabel = (room: ProductPromiseRoom): ProductPromiseFilter | "변경 요청" => {
    if (room.status === "needsResponse" || room.statusText.includes("응답")) {
      return "응답 필요";
    }

    if (room.status === "confirmed" || room.statusText.includes("확정")) {
      return "확정됨";
    }

    if (room.status === "changeRequested" || room.statusText.includes("변경")) {
      return "변경 요청";
    }

    if (room.status === "cancelled" || room.statusText.includes("취소")) {
      return "취소됨";
    }

    return "조율 중";
  };
  const getPromiseStatusPriority = (room: ProductPromiseRoom) => {
    const statusLabel = getPromiseStatusLabel(room);

    if (statusLabel === "응답 필요") return 0;
    if (statusLabel === "조율 중" || statusLabel === "변경 요청") return 1;
    if (statusLabel === "확정됨") return 2;
    if (statusLabel === "취소됨") return 3;
    return 4;
  };
  const getPromiseResponseCounts = (room: ProductPromiseRoom) => {
    const match = room.responseText?.match(/(\d+)\s*\/\s*(\d+)/);

    return {
      responded: match ? Number(match[1]) || 0 : 0,
      total: match ? Number(match[2]) || 1 : 1,
    };
  };
  const getPromiseCandidates = (room: ProductPromiseRoom) => {
    return (
      room.messages
        ?.flatMap((message) => message.eventCard?.proposalOptions ?? [])
        .filter((candidate, index, array) =>
          array.findIndex((item) => item.id === candidate.id) === index,
        ) ?? []
    );
  };
  const filteredPromiseRooms = [...rooms]
    .sort((a, b) => getPromiseStatusPriority(a) - getPromiseStatusPriority(b))
    .filter((room) => {
      if (promiseFilter === "전체") return true;

      return getPromiseStatusLabel(room) === promiseFilter;
    });
  const visibleLightningCards =
    lightningCards.length > 0 ? lightningCards : fallbackLightningCards;
  const visibleCommunities = communityCards;
  const visibleHomeEvents = homeEvents.length > 0 ? homeEvents : todayEvents;
  const profileCalendarToday = new Date();
  const profileCalendarTodayKey = `${profileCalendarToday.getFullYear()}-${profileCalendarToday.getMonth()}-${profileCalendarToday.getDate()}`;
  const visibleProfileCalendarEvents =
    profileCalendarEvents.length > 0
      ? profileCalendarEvents
      : visibleHomeEvents.map((event) => ({
          ...event,
          dateKey: event.dateKey ?? profileCalendarTodayKey,
          day: event.day ?? profileCalendarToday.getDate(),
        }));
  const [profileCalendarMonth, setProfileCalendarMonth] = useState(
    new Date(profileCalendarToday.getFullYear(), profileCalendarToday.getMonth(), 1),
  );
  const [selectedProfileDateKey, setSelectedProfileDateKey] = useState(profileCalendarTodayKey);
  const [hasFocusedProfileCalendarEvent, setHasFocusedProfileCalendarEvent] =
    useState(false);
  const profileCalendarMonthTitle = `${profileCalendarMonth.getFullYear()}년 ${
    profileCalendarMonth.getMonth() + 1
  }월`;
  const profileCalendarMonthFirstDay = new Date(
    profileCalendarMonth.getFullYear(),
    profileCalendarMonth.getMonth(),
    1,
  );
  const profileCalendarGridStart = new Date(
    profileCalendarMonth.getFullYear(),
    profileCalendarMonth.getMonth(),
    1 - profileCalendarMonthFirstDay.getDay(),
  );
  const profileCalendarDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      profileCalendarGridStart.getFullYear(),
      profileCalendarGridStart.getMonth(),
      profileCalendarGridStart.getDate() + index,
    );

    return {
      date,
      dateKey: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      isCurrentMonth: date.getMonth() === profileCalendarMonth.getMonth(),
      isToday:
        date.getFullYear() === profileCalendarToday.getFullYear() &&
        date.getMonth() === profileCalendarToday.getMonth() &&
        date.getDate() === profileCalendarToday.getDate(),
    };
  });
  const selectedProfileDateEvents = visibleProfileCalendarEvents.filter(
    (event) => event.dateKey === selectedProfileDateKey,
  );

  useEffect(() => {
    if (hasFocusedProfileCalendarEvent || profileCalendarEvents.length === 0) return;

    const currentMonthHasEvents = profileCalendarEvents.some((event) => {
      if (!event.dateKey) return false;

      const [year, month] = event.dateKey.split("-").map(Number);

      return (
        year === profileCalendarMonth.getFullYear() &&
        month === profileCalendarMonth.getMonth()
      );
    });

    if (currentMonthHasEvents) {
      setHasFocusedProfileCalendarEvent(true);
      return;
    }

    const firstEvent = profileCalendarEvents.find((event) => event.dateKey);

    if (!firstEvent?.dateKey) return;

    const [year, month] = firstEvent.dateKey.split("-").map(Number);

    setProfileCalendarMonth(new Date(year, month, 1));
    setSelectedProfileDateKey(firstEvent.dateKey);
    setHasFocusedProfileCalendarEvent(true);
  }, [
    hasFocusedProfileCalendarEvent,
    profileCalendarEvents,
    profileCalendarMonth,
  ]);
  const clubPeople = dedupeProductPeople(
    visibleCommunities
      .filter((community) => community.type === "클럽")
      .flatMap((community) =>
        community.memberOptions.map((member) => ({
          ...member,
          subText: `${community.name} · ${member.subText}`,
        })),
      ),
  );
  const selectablePeople = dedupeProductPeople([...promiseFriends, ...clubPeople]);
  const selectedPromisePeople =
    selectedPromiseFriendIds.length > 0
      ? selectedPromiseFriendIds
      : selectablePeople.slice(0, 3).map((person) => person.id);
  const lightningTargetOptions = visibleCommunities.flatMap((community) => {
    const baseTarget = {
      id: community.id,
      type: community.type === "서클" ? "circle" : "club",
      label: `${community.type} · ${community.name}`,
    } satisfies {
      id: string;
      type: ProductLightningTargetType;
      label: string;
    };
    const cellTargets =
      community.type === "클럽"
        ? community.cells.map((cell) => ({
            id: `${community.id}:${cell}`,
            type: "cell" as ProductLightningTargetType,
            label: `셀 · ${cell}`,
          }))
        : [];

    return [baseTarget, ...cellTargets];
  });
  const selectedLightningTarget =
    lightningTargetOptions.find((target) => target.id === lightningDraft.targetId) ??
    lightningTargetOptions[0];
  const tabItems: {
    key: ProductTabKey;
    label: string;
    icon: string;
    badge?: number;
  }[] = [
    { key: "home", label: "홈", icon: "⌂" },
    { key: "friend", label: "커뮤니티", icon: "◌" },
    { key: "message", label: "만들기", icon: "＋" },
    { key: "promise", label: "약속", icon: "✓", badge: unreadPromiseCount },
    { key: "profile", label: "프로필", icon: "•" },
  ];

  const renderHeader = (title: string, subtitle?: string, right?: ReactNode) => (
    <View style={styles.header}>
      <View style={styles.headerTextBox}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.headerTitle}>
          {title}
        </Text>
        {subtitle && (
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.headerSubtitle}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </View>
  );

  const renderPill = (label: string, selected = false) => (
    <View key={label} style={[styles.pill, selected && styles.pillActive]}>
      <Text style={[styles.pillText, selected && styles.pillTextActive]}>
        {label}
      </Text>
    </View>
  );

  const renderBackHeader = (title: string, subtitle?: string) => (
    <View style={styles.detailHeader}>
      <TouchableOpacity
        activeOpacity={0.86}
        style={styles.backButton}
        onPress={() => setWorkspace({ type: "main" })}
      >
        <Text style={styles.backButtonText}>‹</Text>
      </TouchableOpacity>
      <View style={styles.detailHeaderTextBox}>
        <Text style={styles.detailHeaderTitle}>{title}</Text>
        {subtitle && <Text style={styles.detailHeaderSubtitle}>{subtitle}</Text>}
      </View>
    </View>
  );

  const renderChoiceRow = (
    label: string,
    options: string[],
    selected: string,
    onSelect: (value: string) => void,
  ) => (
    <View style={styles.formBlock}>
      <Text style={styles.formLabel}>{label}</Text>
      <View style={styles.formChoiceWrap}>
        {options.map((option) => (
          <TouchableOpacity
            key={`${label}-${option}`}
            activeOpacity={0.86}
            style={[
              styles.formChoice,
              selected === option && styles.formChoiceActive,
            ]}
            onPress={() => onSelect(option)}
          >
            <Text
              style={[
                styles.formChoiceText,
                selected === option && styles.formChoiceTextActive,
              ]}
            >
              {option}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderPeoplePicker = (
    label: string,
    selectedIds: string[],
    onToggle: (personId: string) => void,
  ) => (
    <View style={styles.formBlock}>
      <View style={styles.sectionHeader}>
        <Text style={styles.formLabel}>{label}</Text>
        <Text style={styles.sectionAction}>{selectedIds.length}명 선택</Text>
      </View>
      {selectablePeople.length === 0 ? (
        <Text style={styles.formSubmitStatus}>
          친구를 추가하거나 같은 클럽 멤버가 생기면 여기서 선택할 수 있어요.
        </Text>
      ) : (
        <View style={styles.friendSelectWrap}>
          {selectablePeople.map((person) => {
            const selected = selectedIds.includes(person.id);

            return (
              <TouchableOpacity
                key={`${label}-${person.id}`}
                activeOpacity={0.86}
                style={[
                  styles.friendSelectChip,
                  selected && styles.friendSelectChipActive,
                ]}
                onPress={() => onToggle(person.id)}
              >
                <Text
                  style={[
                    styles.friendSelectName,
                    selected && styles.friendSelectNameActive,
                  ]}
                >
                  {person.name}
                </Text>
                <Text
                  style={[
                    styles.friendSelectMeta,
                    selected && styles.friendSelectMetaActive,
                  ]}
                >
                  {person.subText}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );

  const renderHome = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderHeader(
        `안녕하세요, ${profileName}님👋`,
        "지금 참여 가능한 활동과 오늘 일정을 한눈에 모았어요.",
        <View style={styles.headerActions}>
          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.iconButton}
            onPress={() => onTabChange("friend")}
          >
            <Text style={styles.iconButtonText}>⌕</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.iconButton}
            onPress={() => onTabChange("promise")}
          >
            <Text style={styles.iconButtonText}>◦</Text>
          </TouchableOpacity>
        </View>,
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>오늘 일정</Text>
          <TouchableOpacity activeOpacity={0.86} onPress={() => onTabChange("profile")}>
            <Text style={styles.sectionAction}>캘린더</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.timelineCard}>
          {visibleHomeEvents.map((event, index) => (
            <View key={event.id} style={styles.timelineRow}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.timelineTime}>
                {event.time}
              </Text>
              <View style={styles.timelineBar} />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineTitle}>{event.title}</Text>
                <Text style={styles.timelineSource}>{event.source}</Text>
              </View>
              {index < visibleHomeEvents.length - 1 && <View style={styles.timelineDivider} />}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>모집중 번개</Text>
          <TouchableOpacity activeOpacity={0.86} onPress={() => setWorkspace({ type: "lightning-form" })}>
            <Text style={styles.sectionAction}>새 번개</Text>
          </TouchableOpacity>
        </View>
        {visibleLightningCards.map((lightning) => (
          <TouchableOpacity
            key={lightning.id}
            activeOpacity={0.9}
            style={styles.lightningCard}
            onPress={() => setWorkspace({ type: "lightning-detail", id: lightning.id })}
          >
            <View style={styles.lightningIconBox}>
              <Text style={styles.lightningIcon}>⚡</Text>
            </View>
            <View style={styles.lightningBody}>
              <Text style={styles.lightningTitle}>{lightning.title}</Text>
              <Text style={styles.lightningMeta}>{lightning.meta}</Text>
              <Text style={styles.lightningStatus}>{lightning.status}</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.86}
              disabled={lightning.isMine || lightning.isJoined || lightning.isRequested || lightning.isFull}
              style={[
                styles.primaryMiniButton,
                (lightning.isMine ||
                  lightning.isJoined ||
                  lightning.isRequested ||
                  lightning.isFull) &&
                  styles.primaryMiniButtonDisabled,
              ]}
              onPress={() => onJoinLightning(lightning.id)}
            >
              <Text style={styles.primaryMiniText}>
                {lightning.isMine
                  ? "내 번개"
                  : lightning.isJoined
                    ? "참여중"
                    : lightning.isRequested
                      ? "대기"
                      : lightning.isFull
                        ? "마감"
                        : "참여"}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>내 커뮤니티</Text>
        {visibleCommunities.length === 0 && (
          <View style={styles.emptyCommunityCard}>
            <Text style={styles.emptyCommunityTitle}>아직 커뮤니티가 없어요.</Text>
            <Text style={styles.emptyCommunityText}>
              만들기 탭에서 클럽이나 서클을 만들면 여기에 표시돼요.
            </Text>
          </View>
        )}
        {visibleCommunities.map((community, index) => (
          <TouchableOpacity
            key={`home-community-${community.id}`}
            activeOpacity={0.88}
            style={styles.communityRow}
            onPress={() => setWorkspace({ type: "club", index })}
          >
            <View style={[styles.communityAccent, { backgroundColor: community.accent }]} />
            <View style={styles.communityTextBox}>
              <Text style={styles.communityName}>{community.name}</Text>
              <Text style={styles.communityMeta}>
                {community.type} · {community.members}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );

  const renderCommunity = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderHeader("커뮤니티", "클럽, 셀, 서클이 활동 네트워크를 만드는 방식이에요.")}
      <View style={styles.segmented}>
        {["전체", "클럽", "서클"].map((item, index) => renderPill(item, index === 0))}
      </View>

      <View style={styles.structureCard}>
        <Text style={styles.structureTitle}>네트워크 구조</Text>
        <View style={styles.treeRow}>
          <Text style={styles.treeNode}>커뮤니티</Text>
          <Text style={styles.treeArrow}>→</Text>
          <Text style={styles.treeNode}>클럽</Text>
          <Text style={styles.treeArrow}>→</Text>
          <Text style={styles.treeNode}>셀</Text>
        </View>
        <View style={styles.treeRow}>
          <Text style={styles.treeNodeMuted}>개인 관계</Text>
          <Text style={styles.treeArrow}>→</Text>
          <Text style={styles.treeNode}>서클</Text>
          <Text style={styles.treeArrow}>→</Text>
          <Text style={styles.treeNode}>번개</Text>
        </View>
        <Text style={styles.structureDescription}>
          서클은 내가 일방적으로 번개와 약속을 걸 수 있는 개인 그룹이며,
          상대는 자신이 어떤 서클에 속했는지 알 수 없어요.
        </Text>
      </View>

      {visibleCommunities.length === 0 && (
        <View style={styles.emptyCommunityCard}>
          <Text style={styles.emptyCommunityTitle}>서버 커뮤니티가 비어 있어요.</Text>
          <Text style={styles.emptyCommunityText}>
            클럽 만들기 또는 서클 만들기로 첫 활동 그룹을 시작해보세요.
          </Text>
        </View>
      )}
      {visibleCommunities.map((community, index) => (
        <TouchableOpacity
          key={`community-${community.id}`}
          activeOpacity={0.9}
          style={styles.clubCard}
          onPress={() => {
            setClubDetailTab("홈");
            setWorkspace({ type: "club", index });
          }}
        >
          <View style={[styles.clubCover, { backgroundColor: `${community.accent}18` }]}>
            <View style={[styles.clubMark, { backgroundColor: community.accent }]} />
          </View>
          <View style={styles.clubBody}>
            <View style={styles.clubTopRow}>
              <View style={styles.clubTextBox}>
                <Text style={styles.clubName}>{community.name}</Text>
                <Text style={styles.clubMeta}>
                  {community.members} · 운영진 {index + 2}명
                </Text>
              </View>
              <Text style={styles.clubBadge}>{community.type}</Text>
            </View>
            <View style={styles.tagRow}>
              {community.tags.map((tag) => renderPill(tag))}
            </View>
            <View style={styles.cellList}>
              {community.cells.map((cell) => (
                <View key={cell} style={styles.cellRow}>
                  <Text style={styles.cellTitle}>{cell}</Text>
                  <Text style={styles.cellMeta}>최근 활동 오늘</Text>
                </View>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      ))}

    </ScrollView>
  );

  const renderCommunityForm = (kind: "club" | "circle") => {
    const isClub = kind === "club";
    const title = isClub ? "클럽 만들기" : "서클 만들기";
    const nameKey = isClub ? "clubName" : "circleName";
    const descriptionKey = isClub ? "clubDescription" : "circleDescription";

    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderBackHeader(
          title,
          isClub
            ? "학교, 동아리, 지역 기반 활동 커뮤니티를 만들어요."
            : "상대에게 보이지 않는 개인 초대 그룹을 만들어요.",
        )}

        <View style={styles.formBlock}>
          <Text style={styles.formLabel}>{isClub ? "클럽 이름" : "서클 이름"}</Text>
          <TextInput
            value={communityDraft[nameKey]}
            onChangeText={(value) =>
              setCommunityDraft((prev) => ({ ...prev, [nameKey]: value }))
            }
            placeholder={isClub ? "예: 서울대 역도부" : "예: 발산 가양 롤 패밀리"}
            placeholderTextColor="#A7A1B4"
            style={styles.profileEditInput}
          />
          <Text style={styles.formLabel}>설명</Text>
          <TextInput
            value={communityDraft[descriptionKey]}
            onChangeText={(value) =>
              setCommunityDraft((prev) => ({
                ...prev,
                [descriptionKey]: value,
              }))
            }
            placeholder="어떤 활동을 함께 할지 적어주세요."
            placeholderTextColor="#A7A1B4"
            style={[styles.profileEditInput, styles.communityDescriptionInput]}
            multiline
          />
          {isClub && (
            <>
              <Text style={styles.formLabel}>태그</Text>
              <TextInput
                value={communityDraft.clubTags}
                onChangeText={(value) =>
                  setCommunityDraft((prev) => ({ ...prev, clubTags: value }))
                }
                placeholder="쉼표로 구분해 입력"
                placeholderTextColor="#A7A1B4"
                style={styles.profileEditInput}
              />
            </>
          )}
        </View>

        {!isClub &&
          renderPeoplePicker("서클에 넣을 사람", selectedCircleMemberIds, (personId) =>
            setSelectedCircleMemberIds((prev) =>
              prev.includes(personId)
                ? prev.filter((id) => id !== personId)
                : [...prev, personId],
            ),
          )}

        <View style={styles.formSummaryCard}>
          <Text style={styles.formSummaryTitle}>
            {isClub ? "클럽은 공개 커뮤니티의 시작점이에요." : "서클은 나만 보는 초대 묶음이에요."}
          </Text>
          <Text style={styles.formSummaryText}>
            {isClub
              ? "클럽 안에서 셀을 만들고, 피드와 번개를 통해 반복 활동을 쌓을 수 있어요."
              : "서클 멤버에게 번개와 약속을 빠르게 보낼 수 있지만, 상대는 서클 소속 여부를 알 수 없어요."}
          </Text>
        </View>

        {submitMessage.length > 0 && (
          <Text style={styles.formSubmitStatus}>{submitMessage}</Text>
        )}

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={isSubmitting}
          style={[styles.formSubmitButton, isSubmitting && styles.formSubmitButtonDisabled]}
          onPress={async () => {
            setIsSubmitting(true);
            setSubmitMessage("");

            try {
              await onCreateCommunity({
                kind,
                name: communityDraft[nameKey],
                description: communityDraft[descriptionKey],
                tags: isClub ? communityDraft.clubTags : undefined,
                memberIds: isClub ? undefined : selectedCircleMemberIds,
              });
              setSubmitMessage(`${isClub ? "클럽" : "서클"}이 생성됐어요.`);
              setWorkspace({ type: "main" });
              onTabChange("friend");
            } catch (error) {
              setSubmitMessage(
                error instanceof Error
                  ? error.message
                  : `${isClub ? "클럽" : "서클"} 생성에 실패했어요.`,
              );
            } finally {
              setIsSubmitting(false);
            }
          }}
        >
          <Text style={styles.formSubmitText}>
            {isSubmitting ? "생성 중..." : `${isClub ? "클럽" : "서클"} 만들기`}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  const renderCreate = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderHeader("만들기", "번개, 약속, 커뮤니티 구조를 빠르게 생성해요.")}
      {[
        {
          title: "번개 만들기",
          desc: "1시간 뒤 헬스, 지금 롤처럼 가벼운 활동을 모집해요.",
          example: "예: 지금 롤 할 사람?",
          icon: "⚡",
          action: () => setWorkspace({ type: "lightning-form" }),
        },
        {
          title: "약속 만들기",
          desc: "참가자 캘린더를 분석하고 AI가 후보 시간을 추천해요.",
          example: "예: 팀 회의 후보 3개 전송",
          icon: "✓",
          action: () => setWorkspace({ type: "promise-ai" }),
        },
        {
          title: "클럽 만들기",
          desc: "학교, 동아리, 지역 기반 커뮤니티를 시작해요.",
          example: "예: 서울대 역도부",
          icon: "◌",
          action: () => setWorkspace({ type: "community-form", kind: "club" }),
        },
        {
          title: "서클 만들기",
          desc: "내가 자주 부르는 사람들을 조용히 묶어둬요.",
          example: "예: 발산 가양 롤 패밀리",
          icon: "◎",
          action: () => setWorkspace({ type: "community-form", kind: "circle" }),
        },
      ].map((item) => (
        <TouchableOpacity
          key={item.title}
          activeOpacity={0.9}
          style={styles.createCard}
          onPress={item.action}
        >
          <View style={styles.createIconBox}>
            <Text style={styles.createIcon}>{item.icon}</Text>
          </View>
          <View style={styles.createContent}>
            <Text style={styles.createTitle}>{item.title}</Text>
            <Text style={styles.createDesc}>{item.desc}</Text>
            <Text style={styles.createExample}>{item.example}</Text>
          </View>
          <Text style={styles.createArrow}>›</Text>
        </TouchableOpacity>
      ))}

      <View style={styles.flowCard}>
        <Text style={styles.sectionTitle}>약속 만들기 흐름</Text>
        {[
          "참가자 일정 분석",
          "AI 추천 시간",
          "후보 시간 모두 고르기",
          "초대 전송",
          "응답 수집",
          "캘린더 추가",
        ].map((step, index) => (
          <View key={step} style={styles.flowStep}>
            <Text style={styles.flowIndex}>{index + 1}</Text>
            <Text style={styles.flowText}>{step}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderPromise = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderHeader("약속", "AI 조율, 응답 현황, 메세지방을 한 화면에서 관리해요.")}
      <View style={styles.segmented}>
        {(["전체", "응답 필요", "조율 중", "확정됨", "취소됨"] as ProductPromiseFilter[]).map((item) => (
          <TouchableOpacity
            key={`promise-filter-${item}`}
            activeOpacity={0.86}
            onPress={() => setPromiseFilter(item)}
          >
            {renderPill(item, promiseFilter === item)}
          </TouchableOpacity>
        ))}
      </View>
      {submitMessage.length > 0 && (
        <Text style={styles.formSubmitStatus}>{submitMessage}</Text>
      )}

      {filteredPromiseRooms.length === 0 && (
        <View style={styles.promiseEmptyCard}>
          <Text style={styles.promiseEmptyText}>해당 상태의 약속이 없어요.</Text>
        </View>
      )}

      {filteredPromiseRooms.map((room) => {
        const statusLabel = getPromiseStatusLabel(room);
        const responseCounts = getPromiseResponseCounts(room);
        const candidates = getPromiseCandidates(room);
        const willConfirmOnAccept =
          responseCounts.responded + 1 >= responseCounts.total;
        const acceptLabel = willConfirmOnAccept ? "확정" : "찬성";
        const shouldShowResponseActions = statusLabel === "응답 필요";
        const shouldShowCoordinatingActions = statusLabel === "조율 중";
        const shouldShowConfirmedActions = statusLabel === "확정됨";

        return (
        <TouchableOpacity
          key={room.id}
          activeOpacity={0.9}
          style={styles.promiseCard}
          onPress={() => onOpenPromiseRoom(room.id)}
        >
          <View style={styles.promiseTopRow}>
            <View style={styles.promiseTextBox}>
              <Text style={styles.promiseTitle}>{room.title}</Text>
              <Text style={styles.promiseMeta}>
                {room.dateTimeText} · {room.placeText}
              </Text>
            </View>
            <Text style={styles.promiseStatus}>{statusLabel}</Text>
          </View>
          <Text style={styles.promiseParticipants}>{room.participantsText}</Text>
          <Text style={styles.promisePreview}>{room.latestPreview}</Text>
          {room.responseText && (
            <Text style={styles.promiseResponseText}>{room.responseText}</Text>
          )}
          {candidates.length > 1 && (
            <View style={styles.votePreview}>
              <Text style={styles.voteTitle}>후보 날짜</Text>
              {candidates.map((candidate, index) => {
                const formattedCandidate =
                  formatProductPromiseCandidate(candidate);

                return (
                  <View key={`promise-candidate-${candidate.id}`} style={styles.voteOption}>
                    <Text style={styles.voteOptionIndex}>{index + 1}</Text>
                    <View style={styles.voteOptionContent}>
                      <Text style={styles.voteOptionText}>
                        {formattedCandidate.timeText}
                      </Text>
                      <Text style={styles.voteOptionPlace}>
                        {formattedCandidate.durationText}
                      </Text>
                    </View>
                    {shouldShowResponseActions && (
                      <Text style={styles.voteCount}>선택 가능</Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}
          {shouldShowResponseActions && (
            <View style={styles.promiseQuickActionRow}>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseQuickAcceptButton}
                onPress={async () => {
                  setSubmitMessage("");

                  try {
                    await onRespondPromise(room.id, "accepted");
                    setSubmitMessage(
                      willConfirmOnAccept
                        ? "약속이 확정됐어요."
                        : "찬성 응답이 서버에 저장됐어요.",
                    );
                  } catch (error) {
                    setSubmitMessage(
                      error instanceof Error
                        ? error.message
                        : "약속 응답 저장에 실패했어요.",
                    );
                  }
                }}
              >
                <Text style={styles.promiseQuickAcceptText}>{acceptLabel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseQuickDeclineButton}
                onPress={async () => {
                  setSubmitMessage("");

                  try {
                    await onRespondPromise(room.id, "declined");
                    setSubmitMessage("어려워요 응답이 서버에 저장됐어요.");
                  } catch (error) {
                    setSubmitMessage(
                      error instanceof Error
                        ? error.message
                        : "약속 응답 저장에 실패했어요.",
                    );
                  }
                }}
              >
                <Text style={styles.promiseQuickDeclineText}>어려워요</Text>
              </TouchableOpacity>
            </View>
          )}
          {shouldShowCoordinatingActions && (
            <View style={styles.promiseQuickActionRow}>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseQuickAcceptButton}
                onPress={() => onOpenPromiseRoom(room.id)}
              >
                <Text style={styles.promiseQuickAcceptText}>응답 현황</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseQuickDeclineButton}
                onPress={() => setWorkspace({ type: "promise-ai" })}
              >
                <Text style={styles.promiseQuickDeclineText}>다시 제안</Text>
              </TouchableOpacity>
            </View>
          )}
          {shouldShowConfirmedActions && (
            <View style={styles.promiseQuickActionRow}>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseQuickAcceptButton}
                onPress={() => onOpenPromiseRoom(room.id)}
              >
                <Text style={styles.promiseQuickAcceptText}>메세지</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseQuickDeclineButton}
                onPress={() => onTabChange("profile")}
              >
                <Text style={styles.promiseQuickDeclineText}>캘린더</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  const renderProfile = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderHeader("프로필", "활동 태그와 캘린더가 관계 추천의 기반이 돼요.")}
      <View style={styles.profileCard}>
        {profileImageUri ? (
          <Image
            source={{ uri: profileImageUri }}
            style={styles.profileImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.profileFallbackImage}>
            <Text style={styles.profileFallbackText}>
              {(profileName.trim() || "G").slice(0, 1)}
            </Text>
          </View>
        )}
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{profileName}</Text>
          <Text style={styles.profileMeta}>가티 멤버</Text>
          <Text style={styles.profileId}>{profileUserId}</Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.profileEditButton}
          onPress={() => {
            setProfileDraftName(profileName);
            setProfileDraftUserId(profileUserId);
            setIsProfileEditOpen(true);
            setSubmitMessage("");
          }}
        >
          <Text style={styles.profileEditButtonText}>수정</Text>
        </TouchableOpacity>
      </View>

      {isProfileEditOpen && (
        <View style={styles.profileEditPanel}>
          <Text style={styles.profileEditPanelTitle}>프로필 수정</Text>
          <Text style={styles.formLabel}>이름</Text>
          <TextInput
            value={profileDraftName}
            onChangeText={setProfileDraftName}
            placeholder="이름"
            placeholderTextColor="#AAA5B8"
            style={styles.profileEditInput}
          />
          <Text style={styles.formLabel}>Gati ID</Text>
          <TextInput
            value={profileDraftUserId}
            onChangeText={setProfileDraftUserId}
            placeholder="@gati_id"
            placeholderTextColor="#AAA5B8"
            autoCapitalize="none"
            style={styles.profileEditInput}
          />
          <View style={styles.profileEditActionRow}>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.profileEditCancelButton}
              onPress={() => setIsProfileEditOpen(false)}
            >
              <Text style={styles.profileEditCancelText}>취소</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.profileEditSaveButton}
              onPress={async () => {
                setSubmitMessage("");

                try {
                  await onUpdateProfile({
                    name: profileDraftName,
                    userId: profileDraftUserId,
                  });
                  setIsProfileEditOpen(false);
                  setSubmitMessage("프로필이 저장됐어요.");
                } catch (error) {
                  setSubmitMessage(
                    error instanceof Error
                      ? error.message
                      : "프로필 저장에 실패했어요.",
                  );
                }
              }}
            >
              <Text style={styles.profileEditSaveText}>저장</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>내 태그</Text>
        <View style={styles.tagRow}>
          {["서울대", "서울대 전기정보", "서울대 역도부", "5셀", "롤", "짐박스 프로"].map(
            (tag) => renderPill(tag, tag === "서울대 전기정보"),
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>내 캘린더</Text>
        <View style={styles.calendarSyncCard}>
          <Text style={styles.calendarSyncTitle}>Google Calendar</Text>
          <Text style={styles.calendarSyncMeta}>{calendarSyncStatus.google}</Text>
          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.calendarSyncButton}
            onPress={async () => {
              setSubmitMessage("");

              try {
                await onSyncGoogleCalendar();
                setSubmitMessage("Google Calendar 동기화를 실행했어요.");
              } catch (error) {
                setSubmitMessage(
                  error instanceof Error
                    ? error.message
                    : "Google Calendar 동기화에 실패했어요.",
                );
              }
            }}
          >
            <Text style={styles.calendarSyncButtonText}>동기화</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.calendarSyncCard}>
          <Text style={styles.calendarSyncTitle}>Apple Calendar</Text>
          <Text style={styles.calendarSyncMeta}>
            {calendarSyncStatus.apple}
          </Text>
          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.calendarSyncButton}
            onPress={async () => {
              setSubmitMessage("");

              try {
                await onSyncAppleCalendar();
                setSubmitMessage("Apple Calendar 동기화를 실행했어요.");
              } catch (error) {
                setSubmitMessage(
                  error instanceof Error
                    ? error.message
                    : "Apple Calendar 동기화에 실패했어요.",
                );
              }
            }}
          >
            <Text style={styles.calendarSyncButtonText}>동기화</Text>
          </TouchableOpacity>
        </View>
        {submitMessage.length > 0 && (
          <Text style={styles.formSubmitStatus}>{submitMessage}</Text>
        )}
        <View style={styles.profileWeekCalendarCard}>
          <View style={styles.profileCalendarMonthHeader}>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.profileCalendarMonthButton}
              onPress={() =>
                setProfileCalendarMonth(
                  new Date(
                    profileCalendarMonth.getFullYear(),
                    profileCalendarMonth.getMonth() - 1,
                    1,
                  ),
                )
              }
            >
              <Text style={styles.profileCalendarMonthButtonText}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.profileCalendarMonthTitle}>
              {profileCalendarMonthTitle}
            </Text>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.profileCalendarMonthButton}
              onPress={() =>
                setProfileCalendarMonth(
                  new Date(
                    profileCalendarMonth.getFullYear(),
                    profileCalendarMonth.getMonth() + 1,
                    1,
                  ),
                )
              }
            >
              <Text style={styles.profileCalendarMonthButtonText}>›</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.profileWeekHeaderRow}>
            {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
              <Text key={`profile-month-label-${day}`} style={styles.profileWeekDayLabel}>
                {day}
              </Text>
            ))}
          </View>
          <View style={styles.profileMonthGrid}>
            {profileCalendarDays.map((day) => {
              const dayEvents = visibleProfileCalendarEvents
                .filter((event) => event.dateKey === day.dateKey)
                .slice(0, 3);
              const isSelected = day.dateKey === selectedProfileDateKey;

              return (
              <TouchableOpacity
                key={`profile-month-date-${day.dateKey}`}
                activeOpacity={0.86}
                style={[
                  styles.profileMonthDateCell,
                  isSelected && styles.profileMonthDateCellSelected,
                ]}
                onPress={() => setSelectedProfileDateKey(day.dateKey)}
              >
                <View
                  style={[
                    styles.profileWeekDateCircle,
                    day.isToday && styles.profileWeekDateCircleToday,
                    isSelected && styles.profileWeekDateCircleSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.profileWeekDateText,
                      !day.isCurrentMonth && styles.profileWeekDateTextDimmed,
                      day.isToday && styles.profileWeekDateTextToday,
                      isSelected && styles.profileWeekDateTextToday,
                    ]}
                  >
                    {day.date.getDate()}
                  </Text>
                </View>
                <View style={styles.profileMonthEventStack}>
                  {dayEvents.map((event) => (
                    <View key={`profile-month-event-${event.id}`} style={styles.profileWeekEventBar}>
                      <Text style={styles.profileWeekEventText}>
                        {event.title}
                      </Text>
                    </View>
                  ))}
                </View>
              </TouchableOpacity>
              );
            })}
            {visibleProfileCalendarEvents.length === 0 && (
              <Text style={styles.profileWeekEmptyText}>
                동기화된 일정이 이 캘린더에 표시돼요.
              </Text>
            )}
          </View>
          <View style={styles.profileSelectedDayPanel}>
            <Text style={styles.profileSelectedDayTitle}>선택한 날짜 일정</Text>
            {selectedProfileDateEvents.length > 0 ? (
              selectedProfileDateEvents.map((event) => (
                <View key={`profile-selected-event-${event.id}`} style={styles.profileSelectedEventRow}>
                  <Text style={styles.profileSelectedEventTime}>{event.time}</Text>
                  <View style={styles.profileSelectedEventTextBox}>
                    <Text style={styles.profileSelectedEventTitle}>{event.title}</Text>
                    <Text style={styles.profileSelectedEventSource}>{event.source}</Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.profileSelectedDayEmpty}>일정이 없어요.</Text>
            )}
          </View>
        </View>
      </View>

    </ScrollView>
  );

  const renderClubDetail = (clubIndex: number) => {
    const community = visibleCommunities[clubIndex];

    if (!community) {
      return (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderBackHeader("커뮤니티", "커뮤니티를 찾을 수 없어요.")}
          <View style={styles.emptyCommunityCard}>
            <Text style={styles.emptyCommunityTitle}>표시할 커뮤니티가 없어요.</Text>
            <Text style={styles.emptyCommunityText}>
              만들기 탭에서 클럽이나 서클을 먼저 만들어주세요.
            </Text>
          </View>
        </ScrollView>
      );
    }

    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderBackHeader(community.name, "클럽 상세")}

        <View style={styles.clubDetailCover}>
          <View
            style={[
              styles.clubDetailGradient,
              { backgroundColor: `${community.accent}22` },
            ]}
          >
            <View
              style={[
                styles.clubDetailLogo,
                { backgroundColor: community.accent },
              ]}
            >
              <Text style={styles.clubDetailLogoText}>
                {community.name.slice(0, 1)}
              </Text>
            </View>
          </View>
          <Text style={styles.clubDetailName}>{community.name}</Text>
          <Text style={styles.clubDetailMeta}>
            멤버 {community.members} · 운영진 3명 · 최근 활동 오늘
          </Text>
          <View style={styles.tagRow}>
            {community.tags.map((tag) => renderPill(tag, tag === community.tags[0]))}
          </View>
        </View>

        <View style={styles.segmented}>
          {["홈", "셀", "피드", "멤버", "정보"].map((tab) => (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.86}
              onPress={() => setClubDetailTab(tab)}
            >
              {renderPill(tab, clubDetailTab === tab)}
            </TouchableOpacity>
          ))}
        </View>

        {clubDetailTab === "홈" && (
          <>
            <View style={styles.insightCard}>
              <Text style={styles.insightEyebrow}>이번 주 활동</Text>
              <Text style={styles.insightTitle}>
                번개 12개, 확정 약속 7개가 만들어졌어요.
              </Text>
              <Text style={styles.insightText}>
                Gatti는 클럽 안의 반복 활동을 셀과 관계로 쌓아 커뮤니티가
                자연스럽게 커지도록 설계돼요.
              </Text>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>주요 활동</Text>
              {["정기 세미나", "시험기간 밤샘", "운동 번개", "프로젝트 팀 매칭"].map(
                (item) => (
                  <View key={item} style={styles.cellRow}>
                    <Text style={styles.cellTitle}>{item}</Text>
                    <Text style={styles.cellMeta}>참여 가능</Text>
                  </View>
                ),
              )}
            </View>
          </>
        )}

        {clubDetailTab === "셀" && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>셀 리스트</Text>
              <Text style={styles.sectionAction}>셀 생성</Text>
            </View>
            {community.cells.map((cell, index) => (
              <View key={cell} style={styles.deepCellCard}>
                <View>
                  <Text style={styles.deepCellTitle}>{cell}</Text>
                  <Text style={styles.deepCellMeta}>
                    멤버 {index === 0 ? 18 : 12}명 · 최근 활동 {index === 0 ? "오늘" : "어제"}
                  </Text>
                </View>
                <Text style={styles.deepCellButton}>입장</Text>
              </View>
            ))}
          </View>
        )}

        {clubDetailTab === "피드" && (
          <View style={styles.section}>
            {[
              ["공지", "이번 주 금요일 전체 모임 장소가 변경됐어요."],
              ["자유글", "시험 끝나고 같이 밥 먹을 사람?"],
              ["번개 공유", "오늘 8시 헬스 번개 모집 중"],
              ["활동 사진", "지난 합동 운동 사진이 올라왔어요."],
            ].map(([kind, body]) => (
              <View key={body} style={styles.feedCard}>
                <Text style={styles.feedKind}>{kind}</Text>
                <Text style={styles.feedBody}>{body}</Text>
              </View>
            ))}
          </View>
        )}

        {clubDetailTab === "멤버" && (
          <View style={styles.section}>
            {["김지후", "김민준", "박서연", "이지후", "최현우"].map((name, index) => (
              <View key={name} style={styles.memberRow}>
                <View style={styles.memberAvatar}>
                  <Text style={styles.memberAvatarText}>{name.slice(0, 1)}</Text>
                </View>
                <View style={styles.memberTextBox}>
                  <Text style={styles.memberName}>{name}</Text>
                  <Text style={styles.memberMeta}>
                    {index === 0 ? "운영진 · 전기정보" : "멤버 · 공통 활동 3개"}
                  </Text>
                </View>
                <Text style={styles.memberMessage}>메시지</Text>
              </View>
            ))}
          </View>
        )}

        {clubDetailTab === "정보" && (
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>소개</Text>
            <Text style={styles.infoText}>
              {community.name}는 활동을 중심으로 사람들이 반복해서 만나는
              커뮤니티예요. 번개와 약속이 클럽 피드에 연결되고, 자주 움직이는
              사람들은 자연스럽게 셀로 분화돼요.
            </Text>
            <Text style={styles.infoTitle}>규칙</Text>
            <Text style={styles.infoText}>
              서로의 캘린더와 시간을 존중하고, 확정된 활동은 가능한 한 지켜요.
            </Text>
          </View>
        )}
      </ScrollView>
    );
  };

  const renderLightningForm = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderBackHeader("번개 만들기", "클럽, 셀, 서클 중 한 곳에 빠르게 올려요.")}

      <View style={styles.formHeroCard}>
        <Text style={styles.formHeroTitle}>{lightningDraft.title}</Text>
        <Text style={styles.formHeroMeta}>
          {lightningDraft.place} · {lightningDraft.time} · 모집 {lightningDraft.capacity}
        </Text>
      </View>

      <View style={styles.formBlock}>
        <Text style={styles.formLabel}>제목</Text>
        <TextInput
          value={lightningDraft.title}
          onChangeText={(title) => setLightningDraft((prev) => ({ ...prev, title }))}
          placeholder="예: 1시간 뒤 헬스 갈 사람?"
          placeholderTextColor="#A7A1B4"
          style={styles.profileEditInput}
        />
        <Text style={styles.formLabel}>장소</Text>
        <TextInput
          value={lightningDraft.place}
          onChangeText={(place) => setLightningDraft((prev) => ({ ...prev, place }))}
          placeholder="예: OO헬스장, 온라인"
          placeholderTextColor="#A7A1B4"
          style={styles.profileEditInput}
        />
        <Text style={styles.formLabel}>메시지</Text>
        <TextInput
          value={lightningDraft.message}
          onChangeText={(message) =>
            setLightningDraft((prev) => ({ ...prev, message }))
          }
          placeholder="예: 가볍게 같이 할 사람?"
          placeholderTextColor="#A7A1B4"
          style={[styles.profileEditInput, styles.communityDescriptionInput]}
          multiline
        />
      </View>

      {renderChoiceRow(
        "올릴 곳",
        lightningTargetOptions.length > 0
          ? lightningTargetOptions.map((target) => target.label)
          : ["친구 전체"],
        selectedLightningTarget?.label ?? "친구 전체",
        (targetLabel) => {
          const target = lightningTargetOptions.find(
            (item) => item.label === targetLabel,
          );

          setLightningDraft((prev) => ({
            ...prev,
            targetId: target?.id ?? "",
            targetType: target?.type ?? "club",
            targetLabel,
            visibility: target ? "선택한 그룹" : "친구 전체",
          }));
        },
      )}
      {renderChoiceRow(
        "시간",
        ["지금", "30분 뒤", "1시간 뒤", "오늘 저녁", "직접 선택"],
        lightningDraft.time,
        (time) => setLightningDraft((prev) => ({ ...prev, time })),
      )}
      {renderChoiceRow(
        "모집 인원",
        ["1명", "2명", "3명", "5명"],
        lightningDraft.capacity,
        (capacity) => setLightningDraft((prev) => ({ ...prev, capacity })),
      )}
      {renderChoiceRow(
        "확정 방식",
        ["선착순 자동 확정", "내가 승인"],
        lightningDraft.confirmMode,
        (confirmMode) => setLightningDraft((prev) => ({ ...prev, confirmMode })),
      )}

      <View style={styles.formSummaryCard}>
        <Text style={styles.formSummaryTitle}>전송 전 확인</Text>
        <Text style={styles.formSummaryText}>
          {selectedLightningTarget?.label ?? "친구 전체"}에 번개가 올라가고,
          {lightningDraft.confirmMode} 방식으로 참여를 처리해요.
        </Text>
      </View>
      {submitMessage.length > 0 && (
        <Text style={styles.formSubmitStatus}>{submitMessage}</Text>
      )}

      <TouchableOpacity
        activeOpacity={0.9}
        disabled={isSubmitting}
        style={[styles.formSubmitButton, isSubmitting && styles.formSubmitButtonDisabled]}
        onPress={async () => {
          setIsSubmitting(true);
          setSubmitMessage("");

          try {
            await onCreateLightning({
              ...lightningDraft,
              targetId: selectedLightningTarget?.id ?? lightningDraft.targetId,
              targetType:
                selectedLightningTarget?.type ?? lightningDraft.targetType,
              targetLabel:
                selectedLightningTarget?.label ?? lightningDraft.targetLabel,
            });
            setSubmitMessage("번개가 서버에 생성됐어요.");
            setWorkspace({ type: "main" });
            onTabChange("home");
          } catch (error) {
            setSubmitMessage(
              error instanceof Error
                ? error.message
                : "번개 생성에 실패했어요.",
            );
          } finally {
            setIsSubmitting(false);
          }
        }}
      >
        <Text style={styles.formSubmitText}>
          {isSubmitting ? "생성 중..." : "이 설정으로 번개 열기"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderLightningDetail = (lightningId: string) => {
    const lightning =
      visibleLightningCards.find((item) => item.id === lightningId) ??
      visibleLightningCards[0];

    if (!lightning) {
      return (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderBackHeader("번개 상세", "번개를 찾을 수 없어요.")}
        </ScrollView>
      );
    }

    const acceptedParticipants = lightning.participants.filter(
      (participant) => participant.status === "accepted",
    );
    const requestedParticipants = lightning.participants.filter(
      (participant) => participant.status === "requested",
    );
    const interestedParticipants = lightning.participants.filter(
      (participant) => participant.status === "interested",
    );
    const declinedParticipants = lightning.participants.filter(
      (participant) => participant.status === "declined",
    );
    const statusText =
      lightning.statusValue === "confirmed"
        ? "확정됨"
        : lightning.statusValue === "cancelled"
          ? "취소됨"
          : lightning.statusValue === "closed"
            ? "마감됨"
            : lightning.isFull
              ? "정원 마감"
              : "모집 중";

    const handleDetailAction = async (
      action: () => Promise<void>,
      successText: string,
    ) => {
      setSubmitMessage("");
      setIsSubmitting(true);

      try {
        await action();
        setSubmitMessage(successText);
      } catch (error) {
        setSubmitMessage(
          error instanceof Error ? error.message : "요청 처리에 실패했어요.",
        );
      } finally {
        setIsSubmitting(false);
      }
    };

    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderBackHeader("번개 상세", statusText)}

        <View style={styles.lightningDetailHero}>
          <View style={styles.lightningDetailTopRow}>
            <View style={styles.lightningDetailIconBox}>
              <Text style={styles.lightningDetailIcon}>⚡</Text>
            </View>
            <View style={styles.lightningDetailTitleBox}>
              <Text style={styles.lightningDetailCategory}>{lightning.category}</Text>
              <Text style={styles.lightningDetailTitle}>{lightning.title}</Text>
            </View>
            <Text style={styles.lightningDetailStatus}>{statusText}</Text>
          </View>
          <Text style={styles.lightningDetailMeta}>
            {lightning.placeText} · {lightning.timeText}
          </Text>
          {lightning.message.length > 0 && (
            <Text style={styles.lightningDetailMessage}>{lightning.message}</Text>
          )}

          <View style={styles.lightningDetailMetricRow}>
            <View style={styles.lightningDetailMetric}>
              <Text style={styles.lightningDetailMetricValue}>
                {lightning.acceptedCount}/{lightning.capacity}
              </Text>
              <Text style={styles.lightningDetailMetricLabel}>참여 현황</Text>
            </View>
            <View style={styles.lightningDetailMetric}>
              <Text style={styles.lightningDetailMetricValue}>
                {requestedParticipants.length}
              </Text>
              <Text style={styles.lightningDetailMetricLabel}>승인 대기</Text>
            </View>
            <View style={styles.lightningDetailMetric}>
              <Text style={styles.lightningDetailMetricValue}>{lightning.visibility}</Text>
              <Text style={styles.lightningDetailMetricLabel}>공개 범위</Text>
            </View>
          </View>

          <View style={styles.lightningDetailActionRow}>
            <TouchableOpacity
              activeOpacity={0.86}
              disabled={
                isSubmitting ||
                lightning.isMine ||
                lightning.isJoined ||
                lightning.isRequested ||
                lightning.isFull
              }
              style={[
                styles.lightningDetailPrimaryButton,
                (lightning.isMine ||
                  lightning.isJoined ||
                  lightning.isRequested ||
                  lightning.isFull ||
                  isSubmitting) &&
                  styles.formSubmitButtonDisabled,
              ]}
              onPress={() =>
                handleDetailAction(
                  () => onJoinLightning(lightning.id),
                  "참여 요청이 서버에 저장됐어요.",
                )
              }
            >
              <Text style={styles.lightningDetailPrimaryText}>
                {lightning.isMine
                  ? "내 번개"
                  : lightning.isJoined
                    ? "참여 완료"
                    : lightning.isRequested
                      ? "승인 대기"
                      : lightning.isFull
                        ? "정원 마감"
                        : "참여하기"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.86}
              disabled={isSubmitting}
              style={[
                styles.lightningDetailSecondaryButton,
                lightning.isInterested && styles.lightningDetailSecondaryButtonActive,
              ]}
              onPress={() =>
                handleDetailAction(
                  () => onToggleLightningInterest(lightning.id),
                  "관심 상태가 서버에 저장됐어요.",
                )
              }
            >
              <Text
                style={[
                  styles.lightningDetailSecondaryText,
                  lightning.isInterested && styles.lightningDetailSecondaryTextActive,
                ]}
              >
                {lightning.isInterested ? "관심중" : "관심 있음"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {submitMessage.length > 0 && (
          <Text style={styles.formSubmitStatus}>{submitMessage}</Text>
        )}

        {(lightning.statusValue === "confirmed" || lightning.calendarEvent) && (
          <View style={styles.lightningCalendarCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>캘린더 이벤트</Text>
              <Text
                style={[
                  styles.lightningCalendarStatus,
                  lightning.calendarEvent?.appleSynced &&
                    styles.lightningCalendarStatusSynced,
                ]}
              >
                {lightning.calendarEvent
                  ? "생성됨"
                  : "생성 대기"}
              </Text>
            </View>
            <Text style={styles.lightningCalendarTitle}>
              {lightning.calendarEvent?.title ?? lightning.title}
            </Text>
            <Text style={styles.lightningCalendarMeta}>
              {lightning.calendarEvent?.timeText ?? lightning.timeText}
            </Text>
            <View style={styles.lightningCalendarSyncRow}>
              <View
                style={[
                  styles.lightningCalendarSyncDot,
                  lightning.calendarEvent?.appleSynced &&
                    styles.lightningCalendarSyncDotActive,
                ]}
              />
              <Text style={styles.lightningCalendarSyncText}>
                {lightning.calendarEvent?.appleStatusText ??
                  "Gati 서버 이벤트 생성 후 Apple Calendar에 자동 동기화돼요."}
              </Text>
            </View>
          </View>
        )}

        {lightning.isMine && requestedParticipants.length > 0 && (
          <View style={styles.lightningDetailSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>참여 요청</Text>
              <Text style={styles.sectionAction}>{requestedParticipants.length}명</Text>
            </View>
            {requestedParticipants.map((participant) => (
              <View key={participant.id} style={styles.lightningParticipantRow}>
                <View style={styles.memberAvatar}>
                  <Text style={styles.memberAvatarText}>
                    {participant.name.slice(0, 1)}
                  </Text>
                </View>
                <View style={styles.memberTextBox}>
                  <Text style={styles.memberName}>{participant.name}</Text>
                  <Text style={styles.memberMeta}>참여 승인 대기 중</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.lightningApproveMiniButton}
                  onPress={() =>
                    handleDetailAction(
                      () =>
                        onApproveLightningParticipant(
                          lightning.id,
                          participant.id,
                        ),
                      `${participant.name}님을 승인했어요.`,
                    )
                  }
                >
                  <Text style={styles.lightningApproveMiniText}>승인</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.lightningDeclineMiniButton}
                  onPress={() =>
                    handleDetailAction(
                      () =>
                        onDeclineLightningParticipant(
                          lightning.id,
                          participant.id,
                        ),
                      `${participant.name}님 요청을 거절했어요.`,
                    )
                  }
                >
                  <Text style={styles.lightningDeclineMiniText}>거절</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={styles.lightningDetailSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>참여자</Text>
            <Text style={styles.sectionAction}>{acceptedParticipants.length}명</Text>
          </View>
          {acceptedParticipants.length === 0 ? (
            <Text style={styles.formSubmitStatus}>아직 확정 참여자가 없어요.</Text>
          ) : (
            acceptedParticipants.map((participant) => (
              <View key={participant.id} style={styles.lightningParticipantRow}>
                <View style={styles.memberAvatar}>
                  <Text style={styles.memberAvatarText}>
                    {participant.name.slice(0, 1)}
                  </Text>
                </View>
                <View style={styles.memberTextBox}>
                  <Text style={styles.memberName}>{participant.name}</Text>
                  <Text style={styles.memberMeta}>
                    {participant.isCreator ? "번개 만든 사람" : "참여 확정"}
                  </Text>
                </View>
                <Text style={styles.lightningParticipantBadge}>
                  {participant.isCreator ? "호스트" : "참여"}
                </Text>
              </View>
            ))
          )}
        </View>

        {(interestedParticipants.length > 0 || declinedParticipants.length > 0) && (
          <View style={styles.lightningDetailSection}>
            <Text style={styles.sectionTitle}>기타 상태</Text>
            {interestedParticipants.length > 0 && (
              <Text style={styles.lightningDetailSmallText}>
                관심 있음 {interestedParticipants.length}명
              </Text>
            )}
            {declinedParticipants.length > 0 && (
              <Text style={styles.lightningDetailSmallText}>
                거절됨 {declinedParticipants.length}명
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderPromiseAiFlow = () => (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {renderBackHeader("AI 약속 만들기", "캘린더를 비교하고 가장 덜 아픈 시간을 찾아요.")}

      <View style={styles.aiAnalysisCard}>
        <Text style={styles.aiAnalysisEyebrow}>AI 캘린더 분석</Text>
        <Text style={styles.aiAnalysisTitle}>
          선택한 참가자 {selectedPromisePeople.length}명의 빈 시간을 비교해 후보를 찾아요.
        </Text>
        <View style={styles.aiProgressTrack}>
          <View style={styles.aiProgressFill} />
        </View>
        <Text style={styles.aiAnalysisMeta}>
          Apple Calendar · Google Calendar · Gatti 활동 통합 분석
        </Text>
      </View>

      <View style={styles.formBlock}>
        <Text style={styles.formLabel}>약속 제목</Text>
        <TextInput
          value={promiseDraft.title}
          onChangeText={(title) => setPromiseDraft((prev) => ({ ...prev, title }))}
          placeholder="예: 역도부 운영 회의"
          placeholderTextColor="#A7A1B4"
          style={styles.profileEditInput}
        />
        <Text style={styles.formLabel}>장소</Text>
        <TextInput
          value={promiseDraft.place}
          onChangeText={(place) => setPromiseDraft((prev) => ({ ...prev, place }))}
          placeholder="예: 온라인, 서울대입구"
          placeholderTextColor="#A7A1B4"
          style={styles.profileEditInput}
        />
      </View>

      {renderPeoplePicker("참가자", selectedPromisePeople, (personId) =>
        setSelectedPromiseFriendIds((prev) => {
          const base =
            prev.length > 0
              ? prev
              : selectablePeople.slice(0, 3).map((person) => person.id);

          return base.includes(personId)
            ? base.filter((id) => id !== personId)
            : [...base, personId];
        }),
      )}

      {renderChoiceRow(
        "소요 시간",
        ["30분", "1시간", "2시간", "직접 입력"],
        promiseDraft.duration,
        (duration) => setPromiseDraft((prev) => ({ ...prev, duration })),
      )}
      {promiseDraft.duration === "직접 입력" && (
        <View style={styles.formBlock}>
          <Text style={styles.formLabel}>소요 시간(분)</Text>
          <TextInput
            value={promiseDraft.customDuration}
            onChangeText={(customDuration) =>
              setPromiseDraft((prev) => ({ ...prev, customDuration }))
            }
            keyboardType="number-pad"
            placeholder="예: 90"
            placeholderTextColor="#A7A1B4"
            style={styles.profileEditInput}
          />
        </View>
      )}
      {renderChoiceRow(
        "가능 시간대",
        ["오전", "오후", "저녁", "하루 종일", "직접 선택"],
        promiseDraft.timeWindow,
        (timeWindow) => setPromiseDraft((prev) => ({ ...prev, timeWindow })),
      )}
      {promiseDraft.timeWindow === "직접 선택" && (
        <View style={styles.formBlock}>
          <Text style={styles.formLabel}>시작 시간</Text>
          <TextInput
            value={promiseDraft.customWindowStart}
            onChangeText={(customWindowStart) =>
              setPromiseDraft((prev) => ({ ...prev, customWindowStart }))
            }
            placeholder="09:00"
            placeholderTextColor="#A7A1B4"
            style={styles.profileEditInput}
          />
          <Text style={styles.formLabel}>끝 시간</Text>
          <TextInput
            value={promiseDraft.customWindowEnd}
            onChangeText={(customWindowEnd) =>
              setPromiseDraft((prev) => ({ ...prev, customWindowEnd }))
            }
            placeholder="22:00"
            placeholderTextColor="#A7A1B4"
            style={styles.profileEditInput}
          />
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>AI 추천 후보</Text>
          <TouchableOpacity
            activeOpacity={0.86}
            disabled={isRecommendationLoading}
            onPress={async () => {
              if (promiseDraft.selected !== "all") {
                setPromiseDraft((prev) => ({ ...prev, selected: "all" }));
                return;
              }

              setIsRecommendationLoading(true);
              setSubmitMessage("");

              try {
                const recommendations = await onLoadPromiseRecommendations({
                  participantIds: selectedPromisePeople,
                  duration: promiseDraft.duration,
                  customDurationMinutes: Number(promiseDraft.customDuration) || undefined,
                  timeWindow: promiseDraft.timeWindow,
                  customWindowStart: promiseDraft.customWindowStart,
                  customWindowEnd: promiseDraft.customWindowEnd,
                  place: promiseDraft.place,
                });
                setAiCandidates(
                  recommendations.length > 0
                    ? recommendations
                    : fallbackAiCandidateOptions,
                );
                setPromiseDraft((prev) => ({ ...prev, selected: "all" }));
                setSubmitMessage("실제 친구 캘린더를 비교해 후보를 갱신했어요.");
              } catch (error) {
                setSubmitMessage(
                  error instanceof Error
                    ? error.message
                    : "추천 시간을 불러오지 못했어요.",
                );
              } finally {
                setIsRecommendationLoading(false);
              }
            }}
          >
            <Text style={styles.sectionAction}>
              {isRecommendationLoading
                ? "분석 중"
                : promiseDraft.selected === "all"
                  ? "추천 새로고침"
                  : "모두 고르기"}
            </Text>
          </TouchableOpacity>
        </View>
        {aiCandidates.map(({ id, time, reason }, index) => {
          const selected = promiseDraft.selected === "all" || promiseDraft.selected === id;

          return (
            <TouchableOpacity
              key={id}
              activeOpacity={0.86}
              style={[styles.aiCandidateCard, selected && styles.aiCandidateCardActive]}
              onPress={() => setPromiseDraft((prev) => ({ ...prev, selected: id }))}
            >
              <View style={styles.aiCandidateIndex}>
                <Text style={styles.aiCandidateIndexText}>{index + 1}</Text>
              </View>
              <View style={styles.aiCandidateBody}>
                <Text style={styles.aiCandidateTime}>{time}</Text>
                <Text style={styles.aiCandidateReason}>{reason}</Text>
              </View>
              <Text style={styles.aiCandidateCheck}>{selected ? "✓" : ""}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        activeOpacity={0.9}
        disabled={isSubmitting}
        style={[styles.formSubmitButton, isSubmitting && styles.formSubmitButtonDisabled]}
        onPress={async () => {
          setIsSubmitting(true);
          setSubmitMessage("");

          try {
            await onCreatePromise({
              title: promiseDraft.title,
              participantIds: selectedPromisePeople,
              duration: promiseDraft.duration,
              customDurationMinutes: Number(promiseDraft.customDuration) || undefined,
              timeWindow: promiseDraft.timeWindow,
              customWindowStart: promiseDraft.customWindowStart,
              customWindowEnd: promiseDraft.customWindowEnd,
              place: promiseDraft.place,
              selectedCandidateIds:
                promiseDraft.selected === "all"
                  ? aiCandidates.map((candidate) => candidate.id)
                  : [promiseDraft.selected],
              candidates: aiCandidates,
            });
            setSubmitMessage("약속 후보를 서버에 보냈어요.");
            setWorkspace({ type: "main" });
            onTabChange("promise");
          } catch (error) {
            setSubmitMessage(
              error instanceof Error
                ? error.message
                : "약속 생성에 실패했어요.",
            );
          } finally {
            setIsSubmitting(false);
          }
        }}
      >
        <Text style={styles.formSubmitText}>
          {isSubmitting ? "전송 중..." : "후보 보내기"}
        </Text>
      </TouchableOpacity>
      {submitMessage.length > 0 && (
        <Text style={styles.formSubmitStatus}>{submitMessage}</Text>
      )}
    </ScrollView>
  );

  const renderScreen = () => {
    if (workspace.type === "lightning-detail") return renderLightningDetail(workspace.id);
    if (workspace.type === "club") return renderClubDetail(workspace.index);
    if (workspace.type === "lightning-form") return renderLightningForm();
    if (workspace.type === "community-form") return renderCommunityForm(workspace.kind);
    if (workspace.type === "promise-ai") return renderPromiseAiFlow();
    if (activeTab === "friend") return renderCommunity();
    if (activeTab === "message") return renderCreate();
    if (activeTab === "promise") return renderPromise();
    if (activeTab === "profile") return renderProfile();
    return renderHome();
  };

  return (
    <View style={styles.appShell}>
      <View style={styles.screen}>{renderScreen()}</View>

      <View style={styles.bottomBar}>
        {tabItems.map((tabItem) => {
          const isActive = activeTab === tabItem.key;

          return (
            <TouchableOpacity
              key={tabItem.key}
              activeOpacity={0.86}
              style={styles.tabButton}
              onPress={() => {
                setWorkspace({ type: "main" });
                onTabChange(tabItem.key);
              }}
            >
              <View style={[styles.tabIconBox, isActive && styles.tabIconBoxActive]}>
                <Text style={[styles.tabIconText, isActive && styles.tabIconTextActive]}>
                  {tabItem.icon}
                </Text>
                {!!tabItem.badge && tabItem.badge > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {tabItem.badge > 9 ? "9+" : tabItem.badge}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {tabItem.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const cardShadow = {
  shadowColor: "#1D1733",
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.08,
  shadowRadius: 24,
  elevation: 4,
};

const styles = StyleSheet.create({
  appShell: {
    flex: 1,
    backgroundColor: "#F7F7FB",
  },
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 64,
    paddingHorizontal: 14,
    paddingBottom: 112,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  headerTextBox: {
    flex: 1,
    paddingRight: 8,
  },
  headerTitle: {
    color: "#17151F",
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: 0,
    minWidth: 0,
  },
  headerSubtitle: {
    color: "#777386",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginTop: 5,
    minWidth: 0,
  },
  headerActions: {
    flexDirection: "row",
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
    ...cardShadow,
  },
  iconButtonText: {
    color: "#17151F",
    fontSize: 18,
    fontWeight: "800",
  },
  heroCard: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderWidth: 1,
    borderColor: "#ECEAF4",
    marginBottom: 14,
    ...cardShadow,
  },
  heroEyebrow: {
    color: accent,
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 8,
  },
  heroTitle: {
    color: "#17151F",
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 28,
  },
  heroMetricRow: {
    flexDirection: "row",
    marginTop: 22,
  },
  metricBox: {
    flex: 1,
    minHeight: 64,
    borderRadius: 16,
    backgroundColor: "#F7F5FF",
    padding: 10,
    marginRight: 6,
  },
  metricValue: {
    color: accent,
    fontSize: 24,
    fontWeight: "900",
  },
  metricLabel: {
    color: "#716D7E",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -3,
    marginBottom: 8,
  },
  quickCard: {
    minHeight: 88,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 13,
    marginHorizontal: 3,
    marginBottom: 10,
    ...cardShadow,
  },
  quickIcon: {
    color: accent,
    fontSize: 21,
    fontWeight: "900",
    marginBottom: 7,
  },
  quickTitle: {
    color: "#17151F",
    fontSize: 14,
    fontWeight: "900",
  },
  quickSubtitle: {
    color: "#858091",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  section: {
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: {
    color: "#17151F",
    fontSize: 19,
    fontWeight: "900",
  },
  sectionAction: {
    color: accent,
    fontSize: 13,
    fontWeight: "900",
  },
  timelineCard: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    overflow: "hidden",
    ...cardShadow,
  },
  timelineRow: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    position: "relative",
  },
  timelineTime: {
    width: 100,
    color: "#6D687C",
    fontSize: 11,
    fontWeight: "800",
    minWidth: 0,
  },
  timelineBar: {
    width: 4,
    height: 42,
    borderRadius: 2,
    backgroundColor: accent,
    marginRight: 13,
  },
  timelineContent: {
    flex: 1,
  },
  timelineTitle: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "900",
  },
  timelineSource: {
    color: "#8B8797",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  timelineDivider: {
    position: "absolute",
    left: 124,
    right: 16,
    bottom: 0,
    height: 1,
    backgroundColor: "#F0EEF6",
  },
  lightningCard: {
    minHeight: 96,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    ...cardShadow,
  },
  lightningIconBox: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: "#F2EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  lightningIcon: {
    fontSize: 24,
  },
  lightningBody: {
    flex: 1,
    paddingRight: 10,
  },
  lightningTitle: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
  },
  lightningMeta: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  lightningStatus: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
    marginTop: 5,
  },
  primaryMiniButton: {
    height: 36,
    borderRadius: 14,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  primaryMiniButtonDisabled: {
    opacity: 0.46,
  },
  primaryMiniButtonGhost: {
    backgroundColor: "#F4F2FA",
  },
  primaryMiniText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  primaryMiniTextGhost: {
    color: accent,
  },
  communityRow: {
    minHeight: 64,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    marginTop: 9,
  },
  communityAccent: {
    width: 8,
    height: 38,
    borderRadius: 4,
    marginRight: 12,
  },
  communityTextBox: {
    flex: 1,
  },
  communityName: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "900",
  },
  communityMeta: {
    color: "#858091",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  emptyCommunityCard: {
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginTop: 10,
    marginBottom: 12,
    ...cardShadow,
  },
  emptyCommunityTitle: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 6,
  },
  emptyCommunityText: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  segmented: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 14,
  },
  pill: {
    minHeight: 34,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    paddingHorizontal: 13,
    justifyContent: "center",
    marginRight: 8,
    marginBottom: 8,
  },
  pillActive: {
    backgroundColor: accent,
    borderColor: accent,
  },
  pillText: {
    color: "#706B7D",
    fontSize: 13,
    fontWeight: "800",
  },
  pillTextActive: {
    color: "#FFFFFF",
  },
  structureCard: {
    borderRadius: 26,
    backgroundColor: "#17151F",
    padding: 20,
    marginBottom: 14,
  },
  structureTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 14,
  },
  treeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 8,
  },
  treeNode: {
    color: "#FFFFFF",
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: "900",
  },
  treeNodeMuted: {
    color: "#D8D3FF",
    backgroundColor: "rgba(108,77,255,0.32)",
    overflow: "hidden",
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: "900",
  },
  treeArrow: {
    color: "rgba(255,255,255,0.46)",
    fontSize: 15,
    fontWeight: "900",
    marginHorizontal: 7,
  },
  structureDescription: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 20,
    marginTop: 10,
  },
  clubCard: {
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    overflow: "hidden",
    marginBottom: 13,
    ...cardShadow,
  },
  clubCover: {
    height: 86,
    justifyContent: "flex-end",
    padding: 16,
  },
  clubMark: {
    width: 54,
    height: 54,
    borderRadius: 20,
  },
  clubBody: {
    padding: 16,
  },
  clubTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  clubTextBox: {
    flex: 1,
    paddingRight: 8,
  },
  clubName: {
    color: "#17151F",
    fontSize: 18,
    fontWeight: "900",
  },
  clubMeta: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 5,
  },
  clubBadge: {
    color: accent,
    backgroundColor: "#F2EEFF",
    overflow: "hidden",
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: "900",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
  },
  cellList: {
    marginTop: 6,
  },
  cellRow: {
    minHeight: 44,
    borderTopWidth: 1,
    borderTopColor: "#F1EFF7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cellTitle: {
    color: "#292532",
    fontSize: 14,
    fontWeight: "800",
  },
  cellMeta: {
    color: "#9691A0",
    fontSize: 12,
    fontWeight: "700",
  },
  recommendCard: {
    borderRadius: 24,
    backgroundColor: "#F2EEFF",
    borderWidth: 1,
    borderColor: "#DED6FF",
    padding: 18,
    marginTop: 4,
  },
  recommendTitle: {
    color: "#17151F",
    fontSize: 17,
    fontWeight: "900",
  },
  recommendMeta: {
    color: "#716B88",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    marginTop: 6,
  },
  createCard: {
    minHeight: 112,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    ...cardShadow,
  },
  createIconBox: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: "#F2EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  createIcon: {
    color: accent,
    fontSize: 25,
    fontWeight: "900",
  },
  createContent: {
    flex: 1,
  },
  createTitle: {
    color: "#17151F",
    fontSize: 17,
    fontWeight: "900",
  },
  createDesc: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 5,
  },
  createExample: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
    marginTop: 7,
  },
  createArrow: {
    color: "#C1BDCC",
    fontSize: 28,
    fontWeight: "600",
    marginLeft: 10,
  },
  flowCard: {
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 18,
    marginTop: 6,
    ...cardShadow,
  },
  flowStep: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1EFF7",
  },
  flowIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F2EEFF",
    color: accent,
    textAlign: "center",
    lineHeight: 24,
    fontSize: 12,
    fontWeight: "900",
    marginRight: 10,
    overflow: "hidden",
  },
  flowText: {
    color: "#292532",
    fontSize: 14,
    fontWeight: "800",
  },
  promiseCard: {
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginBottom: 12,
    ...cardShadow,
  },
  promiseEmptyCard: {
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 18,
    marginBottom: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  promiseEmptyText: {
    color: "#8A8495",
    fontSize: 14,
    fontWeight: "800",
  },
  promiseTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  promiseTextBox: {
    flex: 1,
    paddingRight: 8,
  },
  promiseTitle: {
    color: "#17151F",
    fontSize: 18,
    fontWeight: "900",
  },
  promiseMeta: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 5,
  },
  promiseStatus: {
    color: accent,
    backgroundColor: "#F2EEFF",
    overflow: "hidden",
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: "900",
  },
  promiseParticipants: {
    color: "#494455",
    fontSize: 13,
    fontWeight: "800",
    marginTop: 10,
  },
  promisePreview: {
    color: "#8A8495",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 5,
  },
  promiseResponseText: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
    marginTop: 8,
  },
  votePreview: {
    borderRadius: 18,
    backgroundColor: "#FAFAFD",
    borderWidth: 1,
    borderColor: "#F0EEF6",
    padding: 12,
    marginTop: 13,
  },
  voteTitle: {
    color: "#17151F",
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 8,
  },
  voteOption: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  voteOptionIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F2EEFF",
    color: accent,
    textAlign: "center",
    lineHeight: 24,
    fontSize: 12,
    fontWeight: "900",
    marginRight: 9,
    overflow: "hidden",
  },
  voteOptionContent: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  voteOptionText: {
    color: "#2D2935",
    fontSize: 13,
    fontWeight: "800",
  },
  voteOptionPlace: {
    color: "#8A8495",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
  },
  voteCount: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
  },
  promiseQuickActionRow: {
    flexDirection: "row",
    marginTop: 12,
  },
  promiseQuickAcceptButton: {
    flex: 1,
    height: 40,
    borderRadius: 15,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  promiseQuickAcceptText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseQuickDeclineButton: {
    flex: 1,
    height: 40,
    borderRadius: 15,
    backgroundColor: "#F4F2FA",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseQuickDeclineText: {
    color: "#5A5368",
    fontSize: 14,
    fontWeight: "900",
  },
  messageRoomCard: {
    borderRadius: 26,
    backgroundColor: "#17151F",
    padding: 18,
    marginTop: 4,
  },
  messageSystem: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 12,
  },
  chatBubbleOther: {
    alignSelf: "flex-start",
    maxWidth: "82%",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.11)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
  },
  chatBubbleMe: {
    alignSelf: "flex-end",
    maxWidth: "82%",
    borderRadius: 18,
    backgroundColor: accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chatText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  chatTextMe: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  profileCard: {
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    position: "relative",
    ...cardShadow,
  },
  profileImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
    marginRight: 16,
  },
  profileFallbackImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
    marginRight: 16,
    backgroundColor: "#F3F0FF",
    borderWidth: 1,
    borderColor: "#DCD4FF",
    alignItems: "center",
    justifyContent: "center",
  },
  profileFallbackText: {
    color: accent,
    fontSize: 32,
    fontWeight: "900",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: "#17151F",
    fontSize: 24,
    fontWeight: "900",
  },
  profileMeta: {
    color: "#777386",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 5,
  },
  profileId: {
    color: accent,
    fontSize: 13,
    fontWeight: "900",
    marginTop: 8,
  },
  profileEditButton: {
    position: "absolute",
    right: 14,
    top: 14,
    height: 32,
    borderRadius: 13,
    backgroundColor: "#F3F0FF",
    borderWidth: 1,
    borderColor: "#DCD4FF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  profileEditButtonText: {
    color: accent,
    fontSize: 13,
    fontWeight: "900",
  },
  profileEditPanel: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginBottom: 18,
    ...cardShadow,
  },
  profileEditPanelTitle: {
    color: "#17151F",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 14,
  },
  profileEditInput: {
    minHeight: 46,
    borderRadius: 15,
    backgroundColor: "#F7F5FF",
    borderWidth: 1,
    borderColor: "#E5DFFF",
    color: "#17151F",
    fontSize: 15,
    fontWeight: "800",
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  communityDescriptionInput: {
    minHeight: 92,
    paddingTop: 13,
    textAlignVertical: "top",
  },
  profileEditActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 4,
  },
  profileEditCancelButton: {
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E7E4EF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginRight: 8,
  },
  profileEditCancelText: {
    color: "#6D687C",
    fontSize: 14,
    fontWeight: "900",
  },
  profileEditSaveButton: {
    height: 42,
    borderRadius: 14,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  profileEditSaveText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
  calendarSyncCard: {
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginTop: 10,
    marginBottom: 10,
  },
  calendarSyncTitle: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
  },
  calendarSyncMeta: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 5,
  },
  calendarSyncButton: {
    alignSelf: "flex-start",
    height: 34,
    borderRadius: 13,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    marginTop: 10,
  },
  calendarSyncButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  monthPreview: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 10,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  profileWeekCalendarCard: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 14,
    marginTop: 10,
    ...cardShadow,
  },
  profileCalendarMonthHeader: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  profileCalendarMonthTitle: {
    color: "#17151F",
    fontSize: 18,
    fontWeight: "900",
  },
  profileCalendarMonthButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F7F5FF",
    borderWidth: 1,
    borderColor: "#E5DFFF",
  },
  profileCalendarMonthButtonText: {
    color: accent,
    fontSize: 28,
    fontWeight: "700",
    lineHeight: 30,
  },
  profileWeekHeaderRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  profileWeekDayLabel: {
    width: "14.285%",
    color: "#8B8797",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  profileWeekDateRow: {
    flexDirection: "row",
    marginBottom: 10,
  },
  profileWeekDateCell: {
    width: "14.285%",
    alignItems: "center",
  },
  profileWeekDateCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  profileWeekDateCircleToday: {
    backgroundColor: accent,
  },
  profileWeekDateText: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "800",
  },
  profileWeekDateTextToday: {
    color: "#FFFFFF",
  },
  profileWeekDateTextDimmed: {
    color: "#C4BECE",
  },
  profileMonthGrid: {
    minHeight: 486,
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: "#F0EEF6",
    position: "relative",
  },
  profileMonthDateCell: {
    width: "14.285%",
    minHeight: 81,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#F0EEF6",
    paddingVertical: 6,
    paddingHorizontal: 2,
    alignItems: "center",
  },
  profileMonthDateCellSelected: {
    backgroundColor: "#FAF9FF",
  },
  profileWeekDateCircleSelected: {
    backgroundColor: "#17151F",
  },
  profileMonthEventStack: {
    alignSelf: "stretch",
    marginTop: 5,
  },
  profileWeekEventGrid: {
    minHeight: 92,
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#F0EEF6",
    paddingTop: 8,
    position: "relative",
  },
  profileWeekEventColumn: {
    width: "14.285%",
    paddingHorizontal: 2,
  },
  profileWeekEventBar: {
    minHeight: 19,
    borderRadius: 6,
    backgroundColor: "#F3F0FF",
    borderWidth: 1,
    borderColor: "#DCD4FF",
    justifyContent: "center",
    paddingHorizontal: 5,
    marginBottom: 4,
  },
  profileWeekEventText: {
    color: accent,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "900",
  },
  profileWeekEmptyText: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 34,
    color: "#8B8797",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  profileSelectedDayPanel: {
    borderRadius: 18,
    backgroundColor: "#FAF9FF",
    borderWidth: 1,
    borderColor: "#E5DFFF",
    padding: 13,
    marginTop: 12,
  },
  profileSelectedDayTitle: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 8,
  },
  profileSelectedEventRow: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 7,
  },
  profileSelectedEventTime: {
    width: 92,
    color: accent,
    fontSize: 11,
    fontWeight: "900",
    marginRight: 10,
  },
  profileSelectedEventTextBox: {
    flex: 1,
    minWidth: 0,
  },
  profileSelectedEventTitle: {
    color: "#17151F",
    fontSize: 14,
    fontWeight: "900",
  },
  profileSelectedEventSource: {
    color: "#817B90",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
  },
  profileSelectedDayEmpty: {
    color: "#8B8797",
    fontSize: 13,
    fontWeight: "700",
  },
  calendarEventList: {
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 10,
  },
  calendarEventRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F2F0F7",
  },
  calendarEventTime: {
    width: 96,
    color: accent,
    fontSize: 11,
    fontWeight: "900",
    marginRight: 10,
  },
  calendarEventTextBox: {
    flex: 1,
    minWidth: 0,
  },
  calendarEventTitle: {
    color: "#17151F",
    fontSize: 14,
    fontWeight: "900",
  },
  calendarEventSource: {
    color: "#817B90",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 3,
  },
  calendarEmptyText: {
    color: "#817B90",
    fontSize: 13,
    fontWeight: "700",
    paddingVertical: 12,
  },
  monthDay: {
    width: "14.285%",
    height: 58,
    padding: 4,
  },
  monthDayText: {
    color: "#615B6E",
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 6,
  },
  monthEventBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: accent,
  },
  monthEventBarWide: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0A9B68",
    width: "145%",
  },
  strategyCard: {
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 18,
    marginTop: 14,
    ...cardShadow,
  },
  strategyChain: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
  },
  strategyNode: {
    color: "#312C3A",
    backgroundColor: "#F7F5FF",
    overflow: "hidden",
    borderRadius: 15,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: "900",
    marginRight: 7,
    marginBottom: 7,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    ...cardShadow,
  },
  backButtonText: {
    color: "#17151F",
    fontSize: 34,
    fontWeight: "500",
    lineHeight: 36,
  },
  detailHeaderTextBox: {
    flex: 1,
  },
  detailHeaderTitle: {
    color: "#17151F",
    fontSize: 24,
    fontWeight: "900",
  },
  detailHeaderSubtitle: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  formBlock: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginBottom: 12,
    ...cardShadow,
  },
  formLabel: {
    color: "#8A8495",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 9,
  },
  formChoiceWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
  },
  formChoice: {
    minHeight: 38,
    borderRadius: 15,
    backgroundColor: "#FAFAFD",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    margin: 4,
  },
  formChoiceActive: {
    backgroundColor: "#F2EEFF",
    borderColor: accent,
  },
  formChoiceText: {
    color: "#6F687D",
    fontSize: 13,
    fontWeight: "800",
  },
  formChoiceTextActive: {
    color: accent,
  },
  formInputRow: {
    minHeight: 72,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...cardShadow,
  },
  formInputValue: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
  },
  formInputChevron: {
    color: "#C1BDCC",
    fontSize: 28,
    fontWeight: "600",
  },
  friendSelectWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
  },
  friendSelectChip: {
    minWidth: "45%",
    flexGrow: 1,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    paddingHorizontal: 12,
    paddingVertical: 10,
    margin: 4,
  },
  friendSelectChipActive: {
    backgroundColor: "#F2EEFF",
    borderColor: "#D9D0FF",
  },
  friendSelectName: {
    color: "#17151F",
    fontSize: 14,
    fontWeight: "900",
  },
  friendSelectNameActive: {
    color: accent,
  },
  friendSelectMeta: {
    color: "#8A8495",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 3,
  },
  friendSelectMetaActive: {
    color: "#6D55DE",
  },
  lightningDetailHero: {
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 18,
    marginBottom: 14,
    ...cardShadow,
  },
  lightningDetailTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  lightningDetailIconBox: {
    width: 52,
    height: 52,
    borderRadius: 20,
    backgroundColor: "#F2EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  lightningDetailIcon: {
    color: accent,
    fontSize: 27,
    fontWeight: "900",
  },
  lightningDetailTitleBox: {
    flex: 1,
  },
  lightningDetailCategory: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 3,
  },
  lightningDetailTitle: {
    color: "#17151F",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 27,
  },
  lightningDetailStatus: {
    color: "#FFFFFF",
    backgroundColor: accent,
    overflow: "hidden",
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: "900",
  },
  lightningDetailMeta: {
    color: "#4B4658",
    fontSize: 15,
    fontWeight: "800",
    marginTop: 16,
  },
  lightningDetailMessage: {
    color: "#6D6682",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 21,
    marginTop: 8,
  },
  lightningDetailMetricRow: {
    flexDirection: "row",
    marginHorizontal: -4,
    marginTop: 16,
  },
  lightningDetailMetric: {
    flex: 1,
    minHeight: 68,
    borderRadius: 18,
    backgroundColor: "#FAFAFD",
    borderWidth: 1,
    borderColor: "#F0EEF6",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    paddingHorizontal: 6,
  },
  lightningDetailMetricValue: {
    color: "#17151F",
    fontSize: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  lightningDetailMetricLabel: {
    color: "#8A8495",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 4,
    textAlign: "center",
  },
  lightningDetailActionRow: {
    flexDirection: "row",
    marginTop: 16,
  },
  lightningDetailPrimaryButton: {
    flex: 1.25,
    height: 46,
    borderRadius: 16,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  lightningDetailPrimaryText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  lightningDetailSecondaryButton: {
    flex: 1,
    height: 46,
    borderRadius: 16,
    backgroundColor: "#F4F2FA",
    alignItems: "center",
    justifyContent: "center",
  },
  lightningDetailSecondaryButtonActive: {
    backgroundColor: "#F2EEFF",
    borderWidth: 1,
    borderColor: "#D9D0FF",
  },
  lightningDetailSecondaryText: {
    color: "#5A5368",
    fontSize: 15,
    fontWeight: "900",
  },
  lightningDetailSecondaryTextActive: {
    color: accent,
  },
  lightningDetailSection: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 14,
    marginBottom: 12,
    ...cardShadow,
  },
  lightningCalendarCard: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 14,
    marginBottom: 12,
    ...cardShadow,
  },
  lightningCalendarStatus: {
    color: "#8A8495",
    backgroundColor: "#F4F2FA",
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: "900",
  },
  lightningCalendarStatusSynced: {
    color: "#0A9B68",
    backgroundColor: "#EAF8F2",
  },
  lightningCalendarTitle: {
    color: "#17151F",
    fontSize: 17,
    fontWeight: "900",
    marginTop: 10,
  },
  lightningCalendarMeta: {
    color: "#6D6682",
    fontSize: 13,
    fontWeight: "800",
    marginTop: 5,
  },
  lightningCalendarSyncRow: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1EFF6",
    marginTop: 12,
    paddingTop: 12,
  },
  lightningCalendarSyncDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#C7C1D2",
    marginRight: 8,
  },
  lightningCalendarSyncDotActive: {
    backgroundColor: "#0A9B68",
  },
  lightningCalendarSyncText: {
    flex: 1,
    color: "#6D6682",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
  },
  lightningParticipantRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1EFF6",
    paddingVertical: 10,
  },
  lightningParticipantBadge: {
    color: accent,
    backgroundColor: "#F2EEFF",
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: "900",
  },
  lightningApproveMiniButton: {
    height: 34,
    borderRadius: 13,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
    marginLeft: 6,
  },
  lightningApproveMiniText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  lightningDeclineMiniButton: {
    height: 34,
    borderRadius: 13,
    backgroundColor: "#F4F2FA",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 11,
    marginLeft: 6,
  },
  lightningDeclineMiniText: {
    color: "#5A5368",
    fontSize: 12,
    fontWeight: "900",
  },
  lightningDetailSmallText: {
    color: "#6D6682",
    fontSize: 13,
    fontWeight: "800",
    marginTop: 8,
  },
  clubDetailCover: {
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    overflow: "hidden",
    marginBottom: 14,
    ...cardShadow,
  },
  clubDetailGradient: {
    height: 120,
    justifyContent: "flex-end",
    padding: 18,
  },
  clubDetailLogo: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  clubDetailLogoText: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
  },
  clubDetailName: {
    color: "#17151F",
    fontSize: 23,
    fontWeight: "900",
    marginTop: 16,
    marginHorizontal: 18,
  },
  clubDetailMeta: {
    color: "#777386",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 6,
    marginHorizontal: 18,
  },
  insightCard: {
    borderRadius: 26,
    backgroundColor: "#17151F",
    padding: 20,
    marginBottom: 14,
  },
  insightEyebrow: {
    color: "#D8D3FF",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 8,
  },
  insightTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 28,
  },
  insightText: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    marginTop: 10,
  },
  deepCellCard: {
    minHeight: 78,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...cardShadow,
  },
  deepCellTitle: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
  },
  deepCellMeta: {
    color: "#8A8495",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },
  deepCellButton: {
    color: accent,
    backgroundColor: "#F2EEFF",
    overflow: "hidden",
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 12,
    fontWeight: "900",
  },
  feedCard: {
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginBottom: 10,
  },
  feedKind: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 6,
  },
  feedBody: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 21,
  },
  memberRow: {
    minHeight: 70,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 9,
  },
  memberAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#F2EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  memberAvatarText: {
    color: accent,
    fontSize: 15,
    fontWeight: "900",
  },
  memberTextBox: {
    flex: 1,
  },
  memberName: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "900",
  },
  memberMeta: {
    color: "#8A8495",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  memberMessage: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
  },
  infoCard: {
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 18,
    ...cardShadow,
  },
  infoTitle: {
    color: "#17151F",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 8,
    marginTop: 8,
  },
  infoText: {
    color: "#6F687D",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 21,
  },
  formHeroCard: {
    borderRadius: 28,
    backgroundColor: "#17151F",
    padding: 20,
    marginBottom: 14,
  },
  formHeroTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 31,
  },
  formHeroMeta: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 8,
  },
  formSummaryCard: {
    borderRadius: 24,
    backgroundColor: "#F2EEFF",
    borderWidth: 1,
    borderColor: "#DED6FF",
    padding: 16,
    marginBottom: 12,
  },
  formSummaryTitle: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
  },
  formSummaryText: {
    color: "#6D6682",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 20,
    marginTop: 7,
  },
  formSubmitButton: {
    height: 56,
    borderRadius: 20,
    backgroundColor: accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    ...cardShadow,
  },
  formSubmitButtonDisabled: {
    opacity: 0.55,
  },
  formSubmitStatus: {
    color: "#6D6682",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
    marginTop: 10,
    marginBottom: 8,
  },
  formSubmitText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
  },
  aiAnalysisCard: {
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 20,
    marginBottom: 14,
    ...cardShadow,
  },
  aiAnalysisEyebrow: {
    color: accent,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 8,
  },
  aiAnalysisTitle: {
    color: "#17151F",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 29,
  },
  aiProgressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EEEAFB",
    marginTop: 18,
    overflow: "hidden",
  },
  aiProgressFill: {
    width: "82%",
    height: 8,
    borderRadius: 4,
    backgroundColor: accent,
  },
  aiAnalysisMeta: {
    color: "#8A8495",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 9,
  },
  aiCandidateCard: {
    minHeight: 82,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  aiCandidateCardActive: {
    borderColor: accent,
    backgroundColor: "#FBFAFF",
  },
  aiCandidateIndex: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F2EEFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  aiCandidateIndexText: {
    color: accent,
    fontSize: 13,
    fontWeight: "900",
  },
  aiCandidateBody: {
    flex: 1,
  },
  aiCandidateTime: {
    color: "#17151F",
    fontSize: 15,
    fontWeight: "900",
  },
  aiCandidateReason: {
    color: "#8A8495",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },
  aiCandidateCheck: {
    width: 24,
    color: accent,
    fontSize: 18,
    fontWeight: "900",
    textAlign: "right",
  },
  responseModelCard: {
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    padding: 16,
    marginTop: 2,
    marginBottom: 12,
  },
  responseModelTitle: {
    color: "#17151F",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 12,
  },
  responseModelGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
  },
  responseModelItem: {
    width: "47.5%",
    height: 42,
    borderRadius: 15,
    backgroundColor: "#FAFAFD",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    alignItems: "center",
    justifyContent: "center",
    margin: 4,
  },
  responseModelText: {
    color: "#494455",
    fontSize: 13,
    fontWeight: "900",
  },
  bottomBar: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 18,
    height: 74,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1,
    borderColor: "#ECEAF4",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    ...cardShadow,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  tabIconBoxActive: {
    backgroundColor: accent,
  },
  tabIconText: {
    color: "#8A8496",
    fontSize: 18,
    fontWeight: "900",
  },
  tabIconTextActive: {
    color: "#FFFFFF",
  },
  tabBadge: {
    position: "absolute",
    top: -5,
    right: -6,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  tabBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  tabLabel: {
    color: "#9A95A5",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 3,
  },
  tabLabelActive: {
    color: accent,
  },
});
