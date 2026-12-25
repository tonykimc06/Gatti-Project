import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import {
  Alert,
  Animated,
  FlatList,
  Image,
  KeyboardAvoidingView,
  LayoutAnimation,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  useWindowDimensions,
  View
} from "react-native";

import * as DeviceCalendar from "expo-calendar";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import * as WebBrowser from "expo-web-browser";

import { useGattiSession } from "@/hooks/use-gatti-session";
import { supabase } from "@/lib/supabase";
import {
  GatiProductExperience,
  type ProductLightningFormPayload,
  type ProductAiCandidate,
  type ProductLightningCard,
  type ProductCommunityFormPayload,
  type ProductCommunityCard,
  type ProductHomeEvent,
  type ProductPromiseAiPayload,
  type ProductFriendOption,
} from "@/components/gati-product-experience";
import {
  createEvent,
  createCircle,
  createClub,
  createLightningGroup,
  createLightningPromise as createRemoteLightningPromise,
  createPromise,
  deleteEvent,
  approveLightningParticipant,
  declineLightningParticipant,
  expressLightningInterest,
  getMyProfile,
  getProfileById,
  joinLightningPromise as joinRemoteLightningPromise,
  listMyLightningGroups,
  listLightningPromises,
  listMyFriends,
  listMyEvents,
  listMyCommunities,
  listMyPromiseRooms,
  recommendPromiseTimes,
  registerDevicePushToken,
  requestFriend,
  respondToPromise,
  searchProfiles,
  sendPromiseAction,
  sendPromiseMessage,
  updateEvent,
  updateFriendshipStatus,
  upsertProfile,
} from "@/services/gattiApi";

import type { EventVisibility as RemoteEventVisibility } from "@/lib/supabaseTypes";
import type {
  FriendProfile,
  LightningGroupSummary,
  LightningPromiseSummary,
  PromiseRoomSummary,
  PublicProfile,
} from "@/services/gattiApi";


import type {
  LayoutChangeEvent,
  ListRenderItemInfo,
  NativeScrollEvent,
  NativeSyntheticEvent
} from "react-native";
import type { Provider } from "@supabase/supabase-js";

WebBrowser.maybeCompleteAuthSession();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const days = ["일", "월", "화", "수", "목", "금", "토"];
const profileWeekDayLabels = ["월", "화", "수", "목", "금", "토", "일"];
const profileAvailabilityStartTimes = Array.from(
  { length: 15 },
  (_, index) => `${String(index + 9).padStart(2, "0")}:00`,
);
const PROFILE_AVAILABILITY_ROW_HEIGHT = 28;
const profilePreferenceOptions = [
  "밥",
  "카페",
  "운동",
  "회의",
  "서울대입구",
  "샤로수길",
  "강남",
  "한강공원",
];

function makeProfileAvailabilityKey(time: string, day: string) {
  return `${time}-${day}`;
}

type ProfileAvailabilityRange = {
  startIndex: number;
  length: number;
};

function getProfileAvailabilityRangesForDay(
  day: string,
  selectedSlots: string[],
): ProfileAvailabilityRange[] {
  const ranges: ProfileAvailabilityRange[] = [];
  let rangeStart: number | null = null;

  profileAvailabilityStartTimes.forEach((time, index) => {
    const isAvailable = selectedSlots.includes(makeProfileAvailabilityKey(time, day));

    if (isAvailable && rangeStart === null) {
      rangeStart = index;
    }

    if ((!isAvailable || index === profileAvailabilityStartTimes.length - 1) && rangeStart !== null) {
      const rangeEnd = isAvailable && index === profileAvailabilityStartTimes.length - 1 ? index : index - 1;
      ranges.push({
        startIndex: rangeStart,
        length: rangeEnd - rangeStart + 1,
      });
      rangeStart = null;
    }
  });

  return ranges;
}

function getDefaultProfileAvailabilitySlots() {
  return [
    ...["월", "화", "수", "목", "금"].flatMap((day) =>
      ["18:00", "19:00", "20:00", "21:00", "22:00", "23:00"].map((time) =>
        makeProfileAvailabilityKey(time, day),
      ),
    ),
    ...["15:00", "16:00", "17:00"].map((time) =>
      makeProfileAvailabilityKey(time, "토"),
    ),
    ...["18:00", "19:00", "20:00", "21:00", "22:00", "23:00"].map((time) =>
      makeProfileAvailabilityKey(time, "일"),
    ),
  ];
}

const repeatPresetOptions: RepeatPreset[] = [
  "X",
  "매일",
  "매주",
  "매월",
  "매년",
  "사용자화",
];
const repeatUnitOptions: CustomRepeatUnit[] = ["일", "주", "월", "년"];
const visibilityOptions: EventVisibility[] = [
  "전체공개",
  "팔로워",
  "맞팔로워",
  "친한 친구",
];
const remoteVisibilityByEventVisibility: Record<EventVisibility, RemoteEventVisibility> = {
  전체공개: "public",
  팔로워: "followers",
  맞팔로워: "mutuals",
  "친한 친구": "close_friends",
};
const eventVisibilityByRemoteVisibility: Record<RemoteEventVisibility, EventVisibility> = {
  public: "전체공개",
  followers: "팔로워",
  mutuals: "맞팔로워",
  close_friends: "친한 친구",
};
const GATI_EVENT_SOURCE = "gati-db";
const monthRepeatDayOptions = [
  "초일",
  ...Array.from({ length: 31 }, (_, index) => `${index + 1}일`),
  "말일",
];
const RANGE = 1000;
const CENTER_INDEX = Math.floor(RANGE / 2);
const INITIAL_INDEX = CENTER_INDEX - 3;

const PICKER_ITEM_HEIGHT = 44;
const ADD_PICKER_ITEM_HEIGHT = 36;
const YEAR_RANGE = 101;
const CENTER_YEAR_INDEX = Math.floor(YEAR_RANGE / 2);

const TIME_SEGMENT_HEIGHT = 46;
const EVENT_ROW_HEIGHT = 72;
const WEEK_HEIGHT = 115;
const DAY_MS = 24 * 60 * 60 * 1000;

const ALL_DAY_EVENT_HEIGHT = 28;
const ALL_DAY_HEADER_HEIGHT = 30;

type BottomTab = "home" | "promise" | "friend" | "message" | "profile";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function runSmoothLayoutAnimation() {
  LayoutAnimation.configureNext({
    duration: 230,
    create: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
    update: {
      type: LayoutAnimation.Types.easeInEaseOut,
    },
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  });
}

type ExpandableSectionProps = {
  visible: boolean;
  children: ReactNode;
  style?: object;
};

function ExpandableSection({
  visible,
  children,
  style,
}: ExpandableSectionProps) {
  const maxHeightAnim = useRef(new Animated.Value(visible ? 900 : 0)).current;
  const opacityAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [shouldRender, setShouldRender] = useState(visible);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
    }

    Animated.parallel([
      Animated.timing(maxHeightAnim, {
        toValue: visible ? 900 : 0,
        duration: 230,
        useNativeDriver: false,
      }),
      Animated.timing(opacityAnim, {
        toValue: visible ? 1 : 0,
        duration: 180,
        useNativeDriver: false,
      }),
    ]).start(({ finished }) => {
      if (finished && !visible) {
        setShouldRender(false);
      }
    });
  }, [maxHeightAnim, opacityAnim, visible]);

  if (!shouldRender) return null;

  return (
    <Animated.View
      style={[
        {
          maxHeight: maxHeightAnim,
          opacity: opacityAnim,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}



type WheelPickerProps<T extends string | number> = {
  values: T[];
  selectedValue: T;
  onChange: (value: T) => void;
  keyPrefix: string;
  itemHeight: number;
  visibleItemCount?: number;
  renderLabel: (value: T) => string;
  containerStyle?: object;
  listStyle?: object;
  contentContainerStyle?: object;
  itemStyle?: object;
  textStyle?: object;
  selectedTextStyle?: object;
  centerBarStyle?: object;
};

function WheelPicker<T extends string | number>({
  values,
  selectedValue,
  onChange,
  keyPrefix,
  itemHeight,
  visibleItemCount = 7,
  renderLabel,
  containerStyle,
  listStyle,
  contentContainerStyle,
  itemStyle,
  textStyle,
  selectedTextStyle,
  centerBarStyle,
}: WheelPickerProps<T>) {
  const scrollRef = useRef<ScrollView>(null);
  const selectedValueRef = useRef(selectedValue);
  const isInteractingRef = useRef(false);
  const ignoreNextSelectedSyncRef = useRef(false);
  const lastAppliedIndexRef = useRef(Math.max(0, values.indexOf(selectedValue)));
  const visualSelectedIndexRef = useRef(lastAppliedIndexRef.current);
  const [visualSelectedIndex, setVisualSelectedIndex] = useState(
    lastAppliedIndexRef.current,
  );
  const lastOffsetRef = useRef(lastAppliedIndexRef.current * itemHeight);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedIndex = Math.max(0, values.indexOf(selectedValue));
  const containerHeight = itemHeight * visibleItemCount;
  const centerPadding = (containerHeight - itemHeight) / 2;

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const getIndexFromOffset = useCallback(
    (offsetY: number) => {
      if (values.length === 0) return 0;

      return Math.max(
        0,
        Math.min(values.length - 1, Math.round(offsetY / itemHeight)),
      );
    },
    [itemHeight, values.length],
  );

  const applyVisualIndex = useCallback((index: number) => {
    const safeIndex = Math.max(0, Math.min(values.length - 1, index));

    if (safeIndex === visualSelectedIndexRef.current) return;

    visualSelectedIndexRef.current = safeIndex;
    setVisualSelectedIndex(safeIndex);
  }, [values.length]);

  const applyIndex = useCallback(
    (index: number) => {
      const safeIndex = Math.max(0, Math.min(values.length - 1, index));
      const nextValue = values[safeIndex];

      if (nextValue === undefined) return;

      applyVisualIndex(safeIndex);
      lastAppliedIndexRef.current = safeIndex;
      selectedValueRef.current = nextValue;

      if (nextValue !== selectedValue) {
        ignoreNextSelectedSyncRef.current = true;
        onChange(nextValue);
      }
    },
    [applyVisualIndex, onChange, selectedValue, values],
  );

  const settleAtOffset = useCallback(
    (offsetY: number) => {
      const nextIndex = getIndexFromOffset(offsetY);
      applyIndex(nextIndex);
      isInteractingRef.current = false;
    },
    [applyIndex, getIndexFromOffset],
  );

  const scheduleSettle = useCallback(
    (offsetY: number) => {
      clearSettleTimer();
      settleTimerRef.current = setTimeout(() => {
        settleAtOffset(lastOffsetRef.current || offsetY);
        settleTimerRef.current = null;
      }, 40);
    },
    [clearSettleTimer, settleAtOffset],
  );

  useEffect(() => {
    selectedValueRef.current = selectedValue;
    lastAppliedIndexRef.current = selectedIndex;

    if (!isInteractingRef.current) {
      visualSelectedIndexRef.current = selectedIndex;
      setVisualSelectedIndex(selectedIndex);
    }
  }, [selectedIndex, selectedValue]);

  useEffect(() => {
    if (isInteractingRef.current) return;

    if (ignoreNextSelectedSyncRef.current) {
      ignoreNextSelectedSyncRef.current = false;
      return;
    }

    const targetOffset = selectedIndex * itemHeight;
    lastOffsetRef.current = targetOffset;

    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        y: targetOffset,
        animated: false,
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [itemHeight, selectedIndex]);

  useEffect(() => {
    return () => clearSettleTimer();
  }, [clearSettleTimer]);

  return (
    <View
      style={[
        { height: containerHeight, position: "relative", overflow: "hidden" },
        containerStyle,
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            top: centerPadding,
            height: itemHeight,
            borderRadius: itemHeight / 2,
            backgroundColor: "rgba(255,255,255,0.08)",
            zIndex: 0,
          },
          centerBarStyle,
        ]}
      />

      <ScrollView
        ref={scrollRef}
        style={[{ flex: 1 }, listStyle]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
        snapToInterval={itemHeight}
        snapToAlignment="start"
        decelerationRate="normal"
        disableIntervalMomentum={false}
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={16}
        contentOffset={{ x: 0, y: selectedIndex * itemHeight }}
        contentContainerStyle={[
          { paddingTop: centerPadding, paddingBottom: centerPadding },
          contentContainerStyle,
        ]}
        onScrollBeginDrag={() => {
          isInteractingRef.current = true;
          clearSettleTimer();
        }}
        onMomentumScrollBegin={() => {
          isInteractingRef.current = true;
          clearSettleTimer();
        }}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const offsetY = e.nativeEvent.contentOffset.y;
          const nextIndex = getIndexFromOffset(offsetY);

          lastOffsetRef.current = offsetY;
          applyVisualIndex(nextIndex);

          if (nextIndex !== lastAppliedIndexRef.current) {
            applyIndex(nextIndex);
          }
        }}
        onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          lastOffsetRef.current = e.nativeEvent.contentOffset.y;
          scheduleSettle(e.nativeEvent.contentOffset.y);
        }}
        onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          clearSettleTimer();
          lastOffsetRef.current = e.nativeEvent.contentOffset.y;
          settleAtOffset(e.nativeEvent.contentOffset.y);
        }}
      >
        {values.map((value, index) => {
          const isSelected = index === visualSelectedIndex;

          return (
            <View
              key={`${keyPrefix}-${String(value)}-${index}`}
              style={[
                {
                  height: itemHeight,
                  alignItems: "center",
                  justifyContent: "center",
                },
                itemStyle,
              ]}
            >
              <Text
                style={[
                  textStyle,
                  {
                    height: itemHeight,
                    lineHeight: itemHeight,
                    includeFontPadding: false,
                    textAlignVertical: "center",
                  },
                  isSelected && selectedTextStyle,
                ]}
              >
                {renderLabel(value)}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

type TimeWheelPickerProps = {
  selectedTimeText: string;
  onChange: (nextHour?: number, nextMinute?: number) => void;
  hourKeyPrefix: string;
  minuteKeyPrefix: string;
};

function TimeWheelPicker({
  selectedTimeText,
  onChange,
  hourKeyPrefix,
  minuteKeyPrefix,
}: TimeWheelPickerProps) {
  const hours = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minutes = useMemo(() => Array.from({ length: 12 }, (_, i) => i * 5), []);
  const selectedTime = parseTimeText(selectedTimeText);
  const safeMinute = minutes.includes(selectedTime.minute)
    ? selectedTime.minute
    : minutes.reduce((closest, minute) =>
        Math.abs(minute - selectedTime.minute) < Math.abs(closest - selectedTime.minute)
          ? minute
          : closest,
      0);

  return (
    <View style={styles.addTimePickerBox}>
      <WheelPicker
        values={hours}
        selectedValue={selectedTime.hour}
        onChange={(nextHour) => onChange(nextHour, undefined)}
        keyPrefix={hourKeyPrefix}
        itemHeight={ADD_PICKER_ITEM_HEIGHT}
        visibleItemCount={7}
        renderLabel={(item) => String(item).padStart(2, "0")}
        containerStyle={styles.addTimePickerWheelColumn}
        textStyle={styles.addTimePickerText}
        selectedTextStyle={styles.addTimePickerSelectedText}
        centerBarStyle={styles.addTimePickerCenterBar}
      />

      <WheelPicker
        values={minutes}
        selectedValue={safeMinute}
        onChange={(nextMinute) => onChange(undefined, nextMinute)}
        keyPrefix={minuteKeyPrefix}
        itemHeight={ADD_PICKER_ITEM_HEIGHT}
        visibleItemCount={7}
        renderLabel={(item) => String(item).padStart(2, "0")}
        containerStyle={styles.addTimePickerWheelColumn}
        textStyle={styles.addTimePickerText}
        selectedTextStyle={styles.addTimePickerSelectedText}
        centerBarStyle={styles.addTimePickerCenterBar}
      />
    </View>
  );
}

type DateItem = {
  year: number;
  month: number;
  date: number;
};
type CalendarEvent = {
  id: string;
  title: string;
  startDateKey: string;
  endDateKey: string;
  allDay: boolean;
  time?: string;
  repeat?: {
    preset: RepeatPreset;
    unit?: CustomRepeatUnit;
    interval?: number;
    weekdays?: number[];
    monthDay?: string;
  };
  visibility?: EventVisibility;
  externalCalendarId?: string;
  externalEventId?: string | null;
  appleCalendarId?: string | null;
  appleEventId?: string | null;
  lightningId?: string | null;
  googleCalendarId?: string | null;
  googleEventId?: string | null;
};

type AddEventPickerMode =
  | "startTime"
  | "endTime"
  | "startDate"
  | "endDate"
  | "repeatPreset"
  | "repeatUnit"
  | "repeatInterval"
  | "repeatMonthDay"
  | "visibility"
  | null;

type PromiseScreen =
  | "list"
  | "create"
  | "lightning"
  | "progress"
  | "respond"
  | "change"
  | "resuggest"
  | "confirmed"
  | "cancelled";

type PromiseCreateStep =
  | "people"
  | "type"
  | "when"
  | "place"
  | "finding"
  | "candidates"
  | "message"
  | "sent";

type PromiseCandidateTime = {
  id: string;
  date: string;
  time: string;
  meta: string;
  reason: string;
  startAt: Date;
  endAt: Date;
};

type LightningPromise = {
  id: string;
  creatorId: string;
  title: string;
  category: string;
  startAt: string;
  endAt: string;
  timeText: string;
  placeText: string;
  capacity: number;
  participants: { id: string; name: string; status: string; isCreator: boolean }[];
  interested: string[];
  visibility: string;
  confirmMode: string;
  status: "open" | "confirmed" | "cancelled" | "closed";
  message: string;
  createdAt: number;
};

type PromiseInlinePickerMode =
  | "customStartDate"
  | "customEndDate"
  | "customStartTime"
  | "customEndTime"
  | "deadlineDate"
  | "deadlineTime"
  | null;

type MessageRoomStatus =
  | "needsResponse"
  | "coordinating"
  | "changeRequested"
  | "confirmed"
  | "cancelled";

type MessageEventKind =
  | "proposal"
  | "resuggest"
  | "accepted"
  | "declined"
  | "changeRequest";

type MessageEventCard = {
  id: string;
  kind: MessageEventKind;
  tag: string;
  title: string;
  description?: string;
  currentLabel?: string;
  currentValue?: string;
  nextLabel?: string;
  nextValue?: string;
  primaryActionText?: string;
  secondaryActionText?: string;
  tertiaryActionText?: string;
  proposalOptions?: {
    id: string;
    startAt: string;
    endAt: string;
    placeText: string;
  }[];
};

type MessageItem = {
  id: string;
  sender: "me" | "other" | "system";
  senderName: string;
  avatarText: string;
  text?: string;
  time: string;
  eventCard?: MessageEventCard;
};

type MessageRoom = {
  id: string;
  roomKey: string;
  title: string;
  participantsText: string;
  avatarText: string;
  status: MessageRoomStatus;
  statusText: string;
  responseText?: string;
  dateTimeText: string;
  placeText: string;
  latestPreview: string;
  latestTime: string;
  messages: MessageItem[];
};

type ProfileFriendItem = {
  id: string;
  name: string;
  subText: string;
  avatar: string;
  friendshipId?: string;
  status?: "pending" | "accepted" | "blocked";
  isIncoming?: boolean;
};

type PromisePersonOption = {
  id: string;
  name: string;
  subText: string;
  avatar: string;
  isRemote?: boolean;
};

type RepeatPreset = "X" | "매일" | "매주" | "매월" | "매년" | "사용자화";
type CustomRepeatUnit = "일" | "주" | "월" | "년";
type EventVisibility = "전체공개" | "팔로워" | "맞팔로워" | "친한 친구";

function getBaseSunday() {
  const today = new Date();

  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - today.getDay(),
  );
}

function shouldShowAsAllDayOnDate(event: CalendarEvent, dateKey: string) {
  if (event.allDay) return true;

  if (event.startDateKey === event.endDateKey) return false;

  return dateKey !== event.startDateKey && dateKey !== event.endDateKey;
}

function makeDateKey(year: number, month: number, date: number) {
  return `${year}-${month}-${date}`;
}
function makeDateKeyFromItem(item: DateItem) {
  return makeDateKey(item.year, item.month, item.date);
}

function dateItemToDate(item: DateItem) {
  return new Date(item.year, item.month, item.date);
}

function dateKeyToDateItem(dateKey: string): DateItem {
  const [year, month, date] = dateKey.split("-").map(Number);

  return {
    year,
    month,
    date,
  };
}

function addDaysToDateItem(item: DateItem, amount: number): DateItem {
  const d = new Date(item.year, item.month, item.date + amount);

  return {
    year: d.getFullYear(),
    month: d.getMonth(),
    date: d.getDate(),
  };
}

function formatAddEventDateLabel(item: DateItem) {
  return `${item.year}. ${item.month + 1}. ${item.date}.`;
}

function formatTimeLabel(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function parseTimeText(time: string) {
  if (!isValidTimeText(time)) {
    return { hour: 0, minute: 0 };
  }

  const [hour, minute] = time.split(":").map(Number);

  return { hour, minute };
}

function getDateTimeValue(date: DateItem, time: string) {
  const { hour, minute } = parseTimeText(time);
  return new Date(date.year, date.month, date.date, hour, minute).getTime();
}

function getSafeDurationMinutes(
  startDate: DateItem,
  startTime: string,
  endDate: DateItem,
  endTime: string,
) {
  const duration = Math.round(
    (getDateTimeValue(endDate, endTime) -
      getDateTimeValue(startDate, startTime)) /
      (60 * 1000),
  );

  return duration > 0 ? duration : 60;
}

function addMinutesToDateTime(
  date: DateItem,
  time: string,
  minutesToAdd: number,
) {
  const { hour, minute } = parseTimeText(time);
  const next = new Date(
    date.year,
    date.month,
    date.date,
    hour,
    minute + minutesToAdd,
  );

  return {
    date: {
      year: next.getFullYear(),
      month: next.getMonth(),
      date: next.getDate(),
    },
    time: formatTimeLabel(next.getHours(), next.getMinutes()),
  };
}

function getCalendarEventStartDateTime(event: CalendarEvent) {
  const startDate = dateKeyToDateItem(event.startDateKey);
  const startTime = event.allDay || !event.time ? "00:00" : event.time.split("~")[0];

  return new Date(getDateTimeValue(startDate, startTime));
}

function getCalendarEventEndDateTime(event: CalendarEvent) {
  const endDate = dateKeyToDateItem(event.endDateKey);
  const endTime = event.allDay || !event.time ? "23:59" : event.time.split("~")[1];

  return new Date(getDateTimeValue(endDate, endTime));
}

function getRepeatIntervalMax(unit: CustomRepeatUnit) {
  if (unit === "일") return 1000;
  if (unit === "주") return 500;
  return 100;
}

function formatRepeatIntervalLabel(interval: number, unit: CustomRepeatUnit) {
  const unitLabel = unit === "월" ? "개월" : unit;
  return `${interval}${unitLabel}마다`;
}

function getEventSeriesKey(eventId: string) {
  return eventId.replace(/-repeat-\d+$/, "");
}

function isSameEventSeries(eventId: string, targetEventId: string) {
  const targetSeriesKey = getEventSeriesKey(targetEventId);

  return (
    eventId === targetSeriesKey ||
    eventId.startsWith(targetSeriesKey + "-repeat-")
  );
}

function getEventBarBackground(
  event: CalendarEvent,
  area: "preview" | "table" = "table",
) {
  const visibility = event.visibility ?? "전체공개";

  if (area === "preview") {
    if (visibility === "친한 친구") return "rgba(255,255,255,0.34)";
    if (visibility === "맞팔로워") return "rgba(255,255,255,0.26)";
    if (visibility === "팔로워") return "rgba(255,255,255,0.20)";
    return "rgba(255,255,255,0.15)";
  }

  if (visibility === "친한 친구") return "rgba(255,255,255,0.30)";
  if (visibility === "맞팔로워") return "rgba(255,255,255,0.22)";
  if (visibility === "팔로워") return "rgba(255,255,255,0.16)";
  return "rgba(255,255,255,0.10)";
}

function addMonthsToDateItem(item: DateItem, amount: number): DateItem {
  const d = new Date(item.year, item.month + amount, 1);

  return {
    year: d.getFullYear(),
    month: d.getMonth(),
    date: 1,
  };
}

function getMonthCalendarDays(year: number, month: number): DateItem[] {
  const firstDay = new Date(year, month, 1);
  const start = new Date(year, month, 1 - firstDay.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const d = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + index,
    );

    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      date: d.getDate(),
    };
  });
}

function getDateKeysBetween(start: DateItem, end: DateItem) {
  const result: string[] = [];

  const startDate = dateItemToDate(start);
  const endDate = dateItemToDate(end);

  for (
    let current = new Date(startDate);
    current.getTime() <= endDate.getTime();
    current.setDate(current.getDate() + 1)
  ) {
    result.push(
      makeDateKey(current.getFullYear(), current.getMonth(), current.getDate()),
    );
  }

  return result;
}

function getDateKeysForCalendarEvent(event: CalendarEvent) {
  const startDate = dateKeyToDateItem(event.startDateKey);
  let endDate = dateKeyToDateItem(event.endDateKey);

  if (!event.allDay && event.time) {
    const [, endTime = ""] = event.time.split("~");

    if (endTime === "00:00" && event.startDateKey !== event.endDateKey) {
      endDate = addDaysToDateItem(endDate, -1);
    }
  }

  return getDateKeysBetween(startDate, endDate);
}

function getDayDiff(start: DateItem, end: DateItem) {
  const startTime = new Date(start.year, start.month, start.date).getTime();
  const endTime = new Date(end.year, end.month, end.date).getTime();

  return Math.round((endTime - startTime) / DAY_MS);
}

function getLastDateOfMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function addYearsToDateItem(item: DateItem, amount: number): DateItem {
  const lastDate = getLastDateOfMonth(item.year + amount, item.month);

  return {
    year: item.year + amount,
    month: item.month,
    date: Math.min(item.date, lastDate),
  };
}

function getMonthRepeatDate(year: number, month: number, option: string) {
  const lastDate = getLastDateOfMonth(year, month);

  if (option === "초일") return 1;
  if (option === "말일") return lastDate;

  const parsed = Number(option.replace("일", ""));
  return Math.min(Math.max(parsed || 1, 1), lastDate);
}

function getRepeatRuleFromPreset(event: CalendarEvent) {
  const repeat = event.repeat;

  if (!repeat || repeat.preset === "X") return null;

  if (repeat.preset === "매일") {
    return {
      unit: "일" as CustomRepeatUnit,
      interval: 1,
      weekdays: undefined,
      monthDay: undefined,
    };
  }

  if (repeat.preset === "매주") {
    return {
      unit: "주" as CustomRepeatUnit,
      interval: 1,
      weekdays: undefined,
      monthDay: undefined,
    };
  }

  if (repeat.preset === "매월") {
    return {
      unit: "월" as CustomRepeatUnit,
      interval: 1,
      weekdays: undefined,
      monthDay: `${dateKeyToDateItem(event.startDateKey).date}일`,
    };
  }

  if (repeat.preset === "매년") {
    return {
      unit: "년" as CustomRepeatUnit,
      interval: 1,
      weekdays: undefined,
      monthDay: undefined,
    };
  }

  return {
    unit: repeat.unit ?? "일",
    interval: Math.max(1, repeat.interval ?? 1),
    weekdays: repeat.weekdays,
    monthDay: repeat.monthDay,
  };
}

function getRecurringEventInstances(
  baseEvent: CalendarEvent,
  rangeEnd: DateItem,
) {
  const repeatRule = getRepeatRuleFromPreset(baseEvent);

  if (repeatRule === null) return [baseEvent];

  const startDate = dateKeyToDateItem(baseEvent.startDateKey);
  const endDate = dateKeyToDateItem(baseEvent.endDateKey);
  const daySpan = Math.max(0, getDayDiff(startDate, endDate));
  const rangeEndTime = dateItemToDate(rangeEnd).getTime();
  const instances: CalendarEvent[] = [];
  const addInstance = (occurrenceStartDate: DateItem) => {
    if (dateItemToDate(occurrenceStartDate).getTime() > rangeEndTime) return;

    const occurrenceEndDate = addDaysToDateItem(occurrenceStartDate, daySpan);
    instances.push({
      ...baseEvent,
      id: `${baseEvent.id}-repeat-${instances.length}`,
      startDateKey: makeDateKeyFromItem(occurrenceStartDate),
      endDateKey: makeDateKeyFromItem(occurrenceEndDate),
    });
  };

  if (repeatRule.unit === "일") {
    for (
      let current = startDate;
      dateItemToDate(current).getTime() <= rangeEndTime;
      current = addDaysToDateItem(current, repeatRule.interval)
    ) {
      addInstance(current);
    }

    return instances;
  }

  if (repeatRule.unit === "주") {
    const selectedWeekdays =
      repeatRule.weekdays && repeatRule.weekdays.length > 0
        ? repeatRule.weekdays
        : [dateItemToDate(startDate).getDay()];
    const startWeekSunday = addDaysToDateItem(
      startDate,
      -dateItemToDate(startDate).getDay(),
    );

    for (
      let weekStart = startWeekSunday, weekIndex = 0;
      dateItemToDate(weekStart).getTime() <= rangeEndTime;
      weekStart = addDaysToDateItem(weekStart, 7), weekIndex += 1
    ) {
      if (weekIndex % repeatRule.interval !== 0) continue;

      selectedWeekdays.forEach((weekday) => {
        const occurrenceStartDate = addDaysToDateItem(weekStart, weekday);

        if (
          dateItemToDate(occurrenceStartDate).getTime() <
          dateItemToDate(startDate).getTime()
        )
          return;
        addInstance(occurrenceStartDate);
      });
    }

    return instances;
  }

  if (repeatRule.unit === "월") {
    const monthDay = repeatRule.monthDay ?? `${startDate.date}일`;

    for (let index = 0; ; index += repeatRule.interval) {
      const monthStart = addMonthsToDateItem(startDate, index);
      const occurrenceStartDate = {
        year: monthStart.year,
        month: monthStart.month,
        date: getMonthRepeatDate(monthStart.year, monthStart.month, monthDay),
      };

      if (dateItemToDate(occurrenceStartDate).getTime() > rangeEndTime) break;
      if (
        dateItemToDate(occurrenceStartDate).getTime() >=
        dateItemToDate(startDate).getTime()
      ) {
        addInstance(occurrenceStartDate);
      }
    }

    return instances;
  }

  for (let index = 0; ; index += repeatRule.interval) {
    const occurrenceStartDate = addYearsToDateItem(startDate, index);

    if (dateItemToDate(occurrenceStartDate).getTime() > rangeEndTime) break;
    addInstance(occurrenceStartDate);
  }

  return instances;
}

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function getTimelinePoints(events: CalendarEvent[], dateKey: string) {
  return Array.from(
    new Set(
      events.flatMap((event) => {
        const range = getEventRangeForDate(event, dateKey);

        if (range === null) return [];

        return [range.startMin, range.endMin];
      }),
    ),
  ).sort((a, b) => a - b);
}

function minutesToTime(minutes: number) {
  if (minutes === 24 * 60) {
    return "24:00";
  }

  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function sortCalendarEventsForDate(dateKey: string) {
  return (a: CalendarEvent, b: CalendarEvent) => {
    if (a.allDay !== b.allDay) {
      return a.allDay ? -1 : 1;
    }

    const aRange = getEventRangeForDate(a, dateKey);
    const bRange = getEventRangeForDate(b, dateKey);

    if (aRange === null && bRange === null) {
      return a.title.localeCompare(b.title);
    }

    if (aRange === null) return -1;
    if (bRange === null) return 1;

    return aRange.startMin - bRange.startMin;
  };
}

function isValidTimeText(time: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);
}

function isSameDateKey(a: string, b: string) {
  return a === b;
}

function isDateKeyBetween(targetKey: string, startKey: string, endKey: string) {
  const target = dateItemToDate(dateKeyToDateItem(targetKey)).getTime();
  const start = dateItemToDate(dateKeyToDateItem(startKey)).getTime();
  const end = dateItemToDate(dateKeyToDateItem(endKey)).getTime();

  return target >= start && target <= end;
}

function getEventRangeForDate(event: CalendarEvent, dateKey: string) {
  if (event.allDay || event.time === undefined) return null;

  const [start, end] = event.time.split("~");
  const endMin = timeToMinutes(end);

  const isStartDate = isSameDateKey(dateKey, event.startDateKey);
  const isEndDate = isSameDateKey(dateKey, event.endDateKey);
  const isSingleDay = event.startDateKey === event.endDateKey;

  if (isSingleDay) {
    return {
      time: event.time,
      startMin: timeToMinutes(start),
      endMin: timeToMinutes(end),
    };
  }

  if (isStartDate) {
    return {
      time: `${start}~24:00`,
      startMin: timeToMinutes(start),
      endMin: 24 * 60,
    };
  }

  if (isEndDate) {
    if (endMin === 0) return null;

    return {
      time: `00:00~${end}`,
      startMin: 0,
      endMin,
    };
  }

  return {
    time: "하루종일",
    startMin: 0,
    endMin: 24 * 60,
  };
}

function getMessageStatusColor(status: MessageRoomStatus) {
  if (status === "needsResponse") return "#ffc533";
  if (status === "coordinating") return "#6f84ff";
  if (status === "changeRequested") return "#ff8a1f";
  if (status === "cancelled") return "#ff5b52";
  return "#58d968";
}

function getMessageEventColor(kind: MessageEventKind) {
  if (kind === "proposal") return "#ffc533";
  if (kind === "resuggest") return "#6f84ff";
  if (kind === "accepted") return "#58d968";
  if (kind === "declined") return "#ff6f6f";
  return "#ff8a1f";
}

function getMessageParticipantCount(participantsText: string) {
  const extraCount = participantsText.match(/외\s*(\d+)명/);

  if (extraCount) {
    const visibleNames = participantsText
      .replace(/외\s*\d+명/g, "")
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean).length;

    return Math.max(1, visibleNames + (Number(extraCount[1]) || 0));
  }

  const explicitCount = participantsText.match(/^(\d+)명$/);

  if (explicitCount) {
    return Math.max(1, Number(explicitCount[1]) || 1);
  }

  return Math.max(
    1,
    participantsText
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean).length,
  );
}

function getResetResponseTextForChange(room: MessageRoom) {
  return `1/${getMessageParticipantCount(room.participantsText)}명 응답 완료`;
}

function splitScheduleValue(value: string) {
  const [dateTimeText = "일시 미정", ...placeParts] = value.split(" · ");

  return {
    dateTimeText,
    placeText: placeParts.join(" · ") || "장소 미정",
  };
}

function makeMessageRoomKey(title: string, participantIds: string[]) {
  return `${title.trim()}__${[...participantIds].sort().join("_")}`;
}

function getPlaceText(placeOption: string, customPlaceText: string) {
  if (placeOption === "비대면(온라인)") return "온라인";
  if (placeOption === "아직 미정") return "장소 미정";
  return customPlaceText.trim() || "장소 미정";
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function getAvatarText(name: string) {
  return name.trim().slice(0, 1) || "?";
}

function formatRemoteDateTimeText(startAt: string) {
  const date = new Date(startAt);

  if (Number.isNaN(date.getTime())) return "일시 미정";

  const weekday = days[date.getDay()];
  const hour = date.getHours();
  const minute = date.getMinutes();
  const meridiem = hour < 12 ? "오전" : "오후";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;

  return `${date.getMonth() + 1}.${date.getDate()} (${weekday}) ${meridiem} ${displayHour}:${String(minute).padStart(2, "0")}`;
}

function formatLightningTimeRange(startAt: string, endAt: string) {
  const start = new Date(startAt);
  const end = new Date(endAt);

  if (Number.isNaN(start.getTime())) return "시간 미정";

  const startLabel = formatRemoteDateTimeText(startAt);
  const endHour = end.getHours();
  const endMinute = end.getMinutes();

  return `${startLabel} - ${String(endHour).padStart(2, "0")}:${String(
    endMinute,
  ).padStart(2, "0")}`;
}

function getLightningDateTimeFromOption(option: string) {
  const now = new Date();
  const start =
    option === "지금"
      ? new Date(now.getTime())
      : option === "30분 뒤"
        ? new Date(now.getTime() + 30 * 60 * 1000)
        : option === "오늘 저녁"
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 30)
          : new Date(now.getTime() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 90 * 60 * 1000);

  return { startAt: start, endAt: end };
}

function getLightningVisibilityValue(label: string) {
  if (label === "선택한 그룹") return "selected_group" as const;
  if (label === "관심사 태그") return "interest_tag" as const;
  return "friends" as const;
}

function getLightningConfirmModeValue(label: string) {
  if (label === "내가 승인") return "creator_approval" as const;
  if (label === "인원 차면 확정") return "full_capacity" as const;
  return "first_come" as const;
}

function getLightningVisibilityLabel(value: string) {
  if (value === "selected_group") return "선택한 그룹";
  if (value === "interest_tag") return "관심사 태그";
  return "친구 전체";
}

function formatPromiseCandidateDate(date: Date) {
  const weekday = days[date.getDay()];

  return `${date.getMonth() + 1}.${date.getDate()} (${weekday})`;
}

function formatPromiseCandidateTimeRange(startAt: Date, endAt: Date) {
  const formatPart = (date: Date) => {
    const hour = date.getHours();
    const minute = date.getMinutes();
    const meridiem = hour < 12 ? "오전" : "오후";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;

    return `${meridiem} ${displayHour}:${String(minute).padStart(2, "0")}`;
  };

  return `${formatPart(startAt)} - ${formatPart(endAt)}`;
}

function parsePromiseDurationMinutes(option: string, customText: string) {
  if (option === "30분") return 30;
  if (option === "1시간") return 60;
  if (option === "2시간") return 120;
  if (option === "직접 입력") {
    const customMinutes = Number(customText.replace(/\D/g, ""));
    return Math.max(15, customMinutes || 60);
  }
  if (option === "3시간 이상") return 180;

  const hourMatch = customText.match(/(\d+(?:\.\d+)?)\s*시간/);
  if (hourMatch) return Math.max(30, Math.round(Number(hourMatch[1]) * 60));

  const minuteMatch = customText.match(/(\d+)\s*분/);
  if (minuteMatch) return Math.max(30, Number(minuteMatch[1]));

  return 60;
}

function parseClockTextToMinutes(text: string, fallback: number) {
  const match = text.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);

  if (!match) return fallback;

  return Number(match[1]) * 60 + Number(match[2]);
}

function getPromiseTimeWindowMinutes({
  timeWindow,
  customWindowStart,
  customWindowEnd,
}: {
  timeWindow: string;
  customWindowStart?: string;
  customWindowEnd?: string;
}) {
  if (timeWindow === "오전") {
    return { start: 9 * 60, end: 12 * 60 };
  }

  if (timeWindow === "오후") {
    return { start: 12 * 60, end: 18 * 60 };
  }

  if (timeWindow === "저녁") {
    return { start: 18 * 60, end: 22 * 60 };
  }

  if (timeWindow === "직접 선택") {
    const start = parseClockTextToMinutes(customWindowStart ?? "", 9 * 60);
    const end = parseClockTextToMinutes(customWindowEnd ?? "", 22 * 60);

    return end > start
      ? { start, end }
      : { start: 9 * 60, end: 22 * 60 };
  }

  return { start: 9 * 60, end: 22 * 60 };
}

function getPromiseDateWindow(
  today: Date,
  option: string,
  customStartDate: DateItem,
  customEndDate: DateItem,
) {
  const todayItem = {
    year: today.getFullYear(),
    month: today.getMonth(),
    date: today.getDate(),
  };
  const startOfToday = dateItemToDate(todayItem);

  if (option === "오늘") {
    return { start: startOfToday, end: startOfToday };
  }

  if (option === "이번 주") {
    return {
      start: startOfToday,
      end: dateItemToDate(addDaysToDateItem(todayItem, 6 - today.getDay())),
    };
  }

  if (option === "주말") {
    const daysUntilSaturday = (6 - today.getDay() + 7) % 7;
    const saturday = dateItemToDate(addDaysToDateItem(todayItem, daysUntilSaturday));

    return {
      start: saturday,
      end: dateItemToDate(addDaysToDateItem(
        {
          year: saturday.getFullYear(),
          month: saturday.getMonth(),
          date: saturday.getDate(),
        },
        1,
      )),
    };
  }

  if (option === "다음 주") {
    const daysUntilNextMonday = ((8 - today.getDay()) % 7) || 7;
    const mondayItem = addDaysToDateItem(todayItem, daysUntilNextMonday);

    return {
      start: dateItemToDate(mondayItem),
      end: dateItemToDate(addDaysToDateItem(mondayItem, 6)),
    };
  }

  if (option === "직접 선택") {
    return {
      start: dateItemToDate(customStartDate),
      end: dateItemToDate(customEndDate),
    };
  }

  return {
    start: startOfToday,
    end: dateItemToDate(addDaysToDateItem(todayItem, 7)),
  };
}

function getPromiseTimeWindow(
  option: string,
  customStartTime: string,
  customEndTime: string,
) {
  if (option === "점심") return { startMin: 11 * 60, endMin: 14 * 60 };
  if (option === "오후") return { startMin: 13 * 60, endMin: 18 * 60 };
  if (option === "저녁") return { startMin: 18 * 60, endMin: 22 * 60 };

  if (option === "직접 선택") {
    const startMin = timeToMinutes(customStartTime);
    const endMin = timeToMinutes(customEndTime);

    return endMin > startMin
      ? { startMin, endMin }
      : { startMin, endMin: startMin + 60 };
  }

  return { startMin: 9 * 60, endMin: 21 * 60 };
}

function buildPromiseCandidateTimes({
  today,
  dateRange,
  timeRange,
  duration,
  customStartDate,
  customEndDate,
  customStartTime,
  customEndTime,
  customDurationText,
}: {
  today: Date;
  dateRange: string;
  timeRange: string;
  duration: string;
  customStartDate: DateItem;
  customEndDate: DateItem;
  customStartTime: string;
  customEndTime: string;
  customDurationText: string;
}): PromiseCandidateTime[] {
  const { start, end } = getPromiseDateWindow(
    today,
    dateRange,
    customStartDate,
    customEndDate,
  );
  const { startMin, endMin } = getPromiseTimeWindow(
    timeRange,
    customStartTime,
    customEndTime,
  );
  const durationMinutes = parsePromiseDurationMinutes(duration, customDurationText);
  const safeEndMin = Math.max(startMin + durationMinutes, endMin);
  const totalDays = Math.max(
    0,
    Math.round((end.getTime() - start.getTime()) / DAY_MS),
  );
  const offsets =
    totalDays === 0
      ? [0, 0, 0]
      : [0, Math.ceil(totalDays / 2), totalDays];

  return offsets.map((dayOffset, index) => {
    const baseDate = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + dayOffset,
    );
    const availableSpan = Math.max(0, safeEndMin - startMin - durationMinutes);
    const startOffset = Math.min(availableSpan, index * 90);
    const candidateStartMin = startMin + startOffset;
    const startAt = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      Math.floor(candidateStartMin / 60),
      candidateStartMin % 60,
    );
    const endAt = new Date(startAt.getTime() + durationMinutes * 60 * 1000);

    return {
      id: `candidate-${index + 1}`,
      date: formatPromiseCandidateDate(startAt),
      time: formatPromiseCandidateTimeRange(startAt, endAt),
      meta: "선택 조건 기반",
      reason:
        index === 0
          ? "가장 빠른 후보"
          : index === 1
            ? "중간 여유 후보"
            : "마지막 가능 후보",
      startAt,
      endAt,
    };
  });
}

function getPromiseCandidateDateTime(candidate: PromiseCandidateTime, fallbackYear: number) {
  if (candidate.startAt && candidate.endAt) {
    return { startAt: candidate.startAt, endAt: candidate.endAt };
  }

  const dateMatch = candidate.date.match(/(\d+)\.(\d+)/);
  const timeMatch = candidate.time.match(/(오전|오후)\s*(\d+):(\d+)/);
  const endTimeMatch = candidate.time.match(/-\s*(오전|오후)\s*(\d+):(\d+)/);

  const month = dateMatch ? Number(dateMatch[1]) - 1 : 0;
  const date = dateMatch ? Number(dateMatch[2]) : 1;
  const rawHour = timeMatch ? Number(timeMatch[2]) : 9;
  const minute = timeMatch ? Number(timeMatch[3]) : 0;
  const hour =
    timeMatch?.[1] === "오후" && rawHour !== 12
      ? rawHour + 12
      : timeMatch?.[1] === "오전" && rawHour === 12
        ? 0
        : rawHour;
  const startAt = new Date(fallbackYear, month, date, hour, minute);
  const endRawHour = endTimeMatch ? Number(endTimeMatch[2]) : rawHour + 1;
  const endMinute = endTimeMatch ? Number(endTimeMatch[3]) : minute;
  const endHour =
    endTimeMatch?.[1] === "오후" && endRawHour !== 12
      ? endRawHour + 12
      : endTimeMatch?.[1] === "오전" && endRawHour === 12
        ? 0
        : endRawHour;
  let endAt = new Date(fallbackYear, month, date, endHour, endMinute);

  if (endAt.getTime() <= startAt.getTime()) {
    endAt = new Date(startAt.getTime() + 60 * 60 * 1000);
  }

  return { startAt, endAt };
}

function getMessageEventKind(value: unknown): MessageEventKind {
  return value === "resuggest" ||
    value === "accepted" ||
    value === "declined" ||
    value === "changeRequest"
    ? value
    : "proposal";
}

function getMessageEventTag(kind: MessageEventKind) {
  if (kind === "resuggest") return "재제안";
  if (kind === "accepted") return "수락";
  if (kind === "declined") return "거절";
  if (kind === "changeRequest") return "일정 변경";
  return "제안";
}

function getFallbackEventTitle(kind: MessageEventKind) {
  if (kind === "resuggest") return "일정 재제안";
  if (kind === "accepted") return "약속 수락";
  if (kind === "declined") return "제안 거절";
  if (kind === "changeRequest") return "변경 요청";
  return "약속 제안";
}

function getActionDateTimeFromValue(value: string, fallbackYear: number) {
  const [dateTimeText = "", placeText = "장소 미정"] = value.split(" · ");
  const dateMatch = dateTimeText.match(/(\d+)\.(\d+)/);
  const timeMatch = dateTimeText.match(/(오전|오후)\s*(\d+):(\d+)/);

  if (!dateMatch || !timeMatch) return null;

  const rawHour = Number(timeMatch[2]);
  const hour =
    timeMatch[1] === "오후" && rawHour !== 12
      ? rawHour + 12
      : timeMatch[1] === "오전" && rawHour === 12
        ? 0
        : rawHour;
  const startAt = new Date(
    fallbackYear,
    Number(dateMatch[1]) - 1,
    Number(dateMatch[2]),
    hour,
    Number(timeMatch[3]),
  );

  if (Number.isNaN(startAt.getTime())) return null;

  return {
    startAt,
    endAt: new Date(startAt.getTime() + 60 * 60 * 1000),
    placeText: placeText.trim() || "장소 미정",
  };
}

export default function HomeScreen() {
  const today = useMemo(() => new Date(), []);
  const { width: screenWidth } = useWindowDimensions();
  const {
    session,
    isLoading: isSessionLoading,
    isSignedIn,
    requestLoginCode,
    verifyLoginCode,
    signInWithEmailPassword,
    createOAuthUrl,
    completeOAuthSignIn,
    signOut: signOutOfGatti,
  } = useGattiSession();
  const [activeBottomTab, setActiveBottomTab] = useState<BottomTab>("home");
  const bottomTabs = useMemo(
    () => ["home", "promise", "friend", "message", "profile"] as const,
    [],
  );
  const activeBottomTabRef = useRef<BottomTab>("home");
  const tabContentAnim = useRef(new Animated.Value(0)).current;
  const tabSwipeStartXRef = useRef(0);

  const getTabTranslateX = useCallback(
    (tab: BottomTab) => -bottomTabs.indexOf(tab) * screenWidth,
    [bottomTabs, screenWidth],
  );

  useEffect(() => {
    tabContentAnim.stopAnimation();
    tabContentAnim.setValue(getTabTranslateX(activeBottomTabRef.current));
  }, [getTabTranslateX, tabContentAnim]);

  const switchBottomTab = useCallback(
    (nextTab: BottomTab, animated = false) => {
      const currentTab = activeBottomTabRef.current;
      const nextIndex = bottomTabs.indexOf(nextTab);
      if (nextIndex < 0) return;

      tabContentAnim.stopAnimation();
      activeBottomTabRef.current = nextTab;
      setActiveBottomTab(nextTab);

      const nextTranslateX = -nextIndex * screenWidth;

      if (!animated || nextTab === currentTab) {
        tabContentAnim.setValue(nextTranslateX);
        return;
      }

      Animated.timing(tabContentAnim, {
        toValue: nextTranslateX,
        duration: 240,
        useNativeDriver: true,
      }).start();
    },
    [bottomTabs, screenWidth, tabContentAnim],
  );

  const settleBottomTabSwipe = useCallback(
    (gestureDx: number, gestureVx: number) => {
      const currentIndex = bottomTabs.indexOf(activeBottomTabRef.current);
      const shouldMoveLeft =
        gestureDx < -screenWidth * 0.18 || gestureVx < -0.45;
      const shouldMoveRight =
        gestureDx > screenWidth * 0.18 || gestureVx > 0.45;

      let nextIndex = currentIndex;
      if (shouldMoveLeft)
        nextIndex = Math.min(bottomTabs.length - 1, currentIndex + 1);
      if (shouldMoveRight) nextIndex = Math.max(0, currentIndex - 1);

      const nextTab = bottomTabs[nextIndex];
      activeBottomTabRef.current = nextTab;
      setActiveBottomTab(nextTab);

      Animated.timing(tabContentAnim, {
        toValue: -nextIndex * screenWidth,
        duration: 220,
        useNativeDriver: true,
      }).start();
    },
    [bottomTabs, screenWidth, tabContentAnim],
  );

  const flatListRef = useRef<FlatList<number>>(null);
  const isInitialMount = useRef(true);
  const weekOffsets = useMemo(
    () => Array.from({ length: RANGE }, (_, i) => i - CENTER_INDEX),
    [],
  );
  const baseSundayTime = useMemo(() => getBaseSunday().getTime(), []);

  const weeksByIndex = useMemo(() => {
    return Array.from({ length: RANGE }, (_, index) => {
      const offset = index - CENTER_INDEX;

      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(baseSundayTime + (offset * 7 + i) * DAY_MS);

        return {
          year: d.getFullYear(),
          month: d.getMonth(),
          date: d.getDate(),
        };
      });
    });
  }, [baseSundayTime]);

  const [listHeight, setListHeight] = useState(0);

  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const monthPickerSheetAnim = useRef(new Animated.Value(0)).current;

  const validMonthPickerRange = useMemo(() => {
    const firstWeek = weeksByIndex[0];
    const lastWeek = weeksByIndex[weeksByIndex.length - 1];
    const firstDate = firstWeek?.[0];
    const lastDate = lastWeek?.[lastWeek.length - 1];

    return {
      firstYear: firstDate?.year ?? today.getFullYear(),
      firstMonth: firstDate?.month ?? 0,
      lastYear: lastDate?.year ?? today.getFullYear(),
      lastMonth: lastDate?.month ?? 11,
    };
  }, [today, weeksByIndex]);

  const pickerYears = useMemo(() => {
    const { firstYear, lastYear } = validMonthPickerRange;

    return Array.from(
      { length: lastYear - firstYear + 1 },
      (_, i) => firstYear + i,
    );
  }, [validMonthPickerRange]);

  const getValidPickerMonthsForYear = useCallback(
    (year: number) => {
      const { firstYear, firstMonth, lastYear, lastMonth } =
        validMonthPickerRange;
      const startMonth = year === firstYear ? firstMonth : 0;
      const endMonth = year === lastYear ? lastMonth : 11;

      if (startMonth > endMonth) return [];

      return Array.from(
        { length: endMonth - startMonth + 1 },
        (_, index) => startMonth + index,
      );
    },
    [validMonthPickerRange],
  );

  const monthPickerYearListRef = useRef<FlatList<number>>(null);
  const monthPickerMonthListRef = useRef<FlatList<number>>(null);
  const monthPickerMonthIgnoreNextScrollRef = useRef(false);

  const [visibleMonth, setVisibleMonth] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });

  const [pickerYear, setPickerYear] = useState(visibleMonth.year);
  const [pickerMonth, setPickerMonth] = useState(visibleMonth.month);

  const pickerMonths = useMemo(
    () => getValidPickerMonthsForYear(pickerYear),
    [getValidPickerMonthsForYear, pickerYear],
  );

  const pickerYearRef = useRef(pickerYear);
  const pickerMonthRef = useRef(pickerMonth);
  const visibleMonthKeyRef = useRef(
    `${today.getFullYear()}-${today.getMonth()}`,
  );

  const scrollOffsetRef = useRef(0);

  const [selected, setSelected] = useState<DateItem | null>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: today.getDate(),
  });

  const [openDateKey, setOpenDateKey] = useState<string | null>(null);
  const eventAnim = useRef(new Animated.Value(0)).current;

  const [events, setEvents] = useState<Record<string, CalendarEvent[]>>({});
  const serverEventAppleSyncingIdsRef = useRef<Set<string>>(new Set());
  const serverEventGoogleSyncingIdsRef = useRef<Set<string>>(new Set());
  const [calendarSyncStatus, setCalendarSyncStatus] = useState({
    apple: "Apple Calendar 자동 동기화 준비됨",
    google: "Google로 로그인하면 Calendar 동기화 가능",
  });
  const calendarExtraData = useMemo(
    () => ({ selected, openDateKey, events }),
    [selected, openDateKey, events],
  );

  const [isAddEventOpen, setIsAddEventOpen] = useState(false);

  const mainSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) => {
          // 메세지 탭에서는 내부 버튼/입력창 터치를 루트 스와이프가 가로채지 않게 막아요.
          // 특히 메세지방 안의 응답하기/상세/이벤트 카드 버튼이 먹지 않는 문제를 방지합니다.
          if (isAddEventOpen || isMonthPickerOpen) {
            return false;
          }

          const absDx = Math.abs(gestureState.dx);
          const absDy = Math.abs(gestureState.dy);

          return absDx > 14 && absDx > absDy * 1.25;
        },
        onPanResponderGrant: () => {
          tabContentAnim.stopAnimation((value) => {
            tabSwipeStartXRef.current =
              typeof value === "number"
                ? value
                : getTabTranslateX(activeBottomTabRef.current);
          });
        },
        onPanResponderMove: (_event, gestureState) => {
          const minTranslateX = -(bottomTabs.length - 1) * screenWidth;
          const maxTranslateX = 0;
          const nextTranslateX = Math.max(
            minTranslateX,
            Math.min(
              maxTranslateX,
              tabSwipeStartXRef.current + gestureState.dx,
            ),
          );

          tabContentAnim.setValue(nextTranslateX);
        },
        onPanResponderRelease: (_event, gestureState) => {
          settleBottomTabSwipe(gestureState.dx, gestureState.vx);
        },
        onPanResponderTerminate: (_event, gestureState) => {
          settleBottomTabSwipe(gestureState.dx, gestureState.vx);
        },
      }),
    [
      bottomTabs.length,
      getTabTranslateX,
      isAddEventOpen,
      isMonthPickerOpen,
      screenWidth,
      settleBottomTabSwipe,
      tabContentAnim,
    ],
  );
  const addEventScreenAnim = useRef(new Animated.Value(0)).current;
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventStartDate, setNewEventStartDate] = useState<DateItem>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: today.getDate(),
  });
  const [newEventEndDate, setNewEventEndDate] = useState<DateItem>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: today.getDate(),
  });
  const [newEventAllDay, setNewEventAllDay] = useState(false);
  const [newEventStart, setNewEventStart] = useState("01:00");
  const [newEventEnd, setNewEventEnd] = useState("02:00");
  const [newEventRepeatPreset, setNewEventRepeatPreset] =
    useState<RepeatPreset>("X");
  const [newEventRepeatUnit, setNewEventRepeatUnit] =
    useState<CustomRepeatUnit>("일");
  const [newEventRepeatInterval, setNewEventRepeatInterval] = useState(1);
  const [newEventRepeatWeekdays, setNewEventRepeatWeekdays] = useState<
    number[]
  >([today.getDay()]);
  const [newEventRepeatMonthDay, setNewEventRepeatMonthDay] = useState(
    `${today.getDate()}일`,
  );
  const [newEventVisibility, setNewEventVisibility] =
    useState<EventVisibility>("전체공개");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [addEventError, setAddEventError] = useState("");
  const [activeAddEventPicker, setActiveAddEventPicker] =
    useState<AddEventPickerMode>(null);
  const [activePromiseScreen, setActivePromiseScreen] =
    useState<PromiseScreen>("list");
  const [activeProgressPromise, setActiveProgressPromise] = useState<
    "dinner" | "team" | "cafe" | "workout"
  >("dinner");
  const [promiseResponseStatus, setPromiseResponseStatus] = useState<
    "pending" | "accepted" | "declined"
  >("pending");
  const [changeResponseStatus, setChangeResponseStatus] = useState<
    "pending" | "accepted" | "declined"
  >("pending");
  const [, setTeamMeetingFlowStatus] = useState<
    "needsResponse" | "coordinating" | "confirmed" | "declined"
  >("needsResponse");
  const [, setWorkoutPromiseStatus] = useState<
    "changeRequested" | "confirmed" | "declined"
  >("changeRequested");
  const [activeResuggestPicker, setActiveResuggestPicker] = useState<
    "date" | "time" | null
  >(null);
  const [resuggestSource, setResuggestSource] = useState<"respond" | "change">(
    "respond",
  );
  const [confirmedPromiseKind, setConfirmedPromiseKind] = useState<
    "cafe" | "respond" | "change"
  >("cafe");
  const [resuggestDate, setResuggestDate] = useState<DateItem>({
    year: today.getFullYear(),
    month: 4,
    date: 21,
  });
  const [resuggestTimeText, setResuggestTimeText] = useState("17:00");
  const [resuggestPlaceText, setResuggestPlaceText] = useState("온라인");
  const [resuggestMessageText, setResuggestMessageText] = useState(
    "오후 3시는 어렵고, 오후 5시는 가능합니다.",
  );
  const [resuggestPickerMonth, setResuggestPickerMonth] = useState<DateItem>({
    year: today.getFullYear(),
    month: 4,
    date: 1,
  });
  const [, setIsResuggestMonthPickerOpen] = useState(false);
  const [addEventPickerMonth, setAddEventPickerMonth] = useState<DateItem>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: 1,
  });

  const promisePeopleOptions = useMemo<PromisePersonOption[]>(
    () => [],
    [],
  );

  const promiseTypeOptions = useMemo(
    () => [
      { id: "meal", label: "밥", icon: "🍴" },
      { id: "cafe", label: "카페", icon: "☕" },
      { id: "workout", label: "운동", icon: "🏃" },
      { id: "meeting", label: "회의", icon: "📅" },
      { id: "study", label: "공부", icon: "📖" },
      { id: "drink", label: "술", icon: "🍻" },
    ],
    [],
  );

  const promiseDateRangeOptions = useMemo(
    () => ["최대한 빨리", "오늘", "이번 주", "주말", "다음 주", "직접 선택"],
    [],
  );
  const promiseTimeRangeOptions = useMemo(
    () => ["아무 때나", "점심", "오후", "저녁", "직접 선택"],
    [],
  );
  const promiseDurationOptions = useMemo(
    () => ["30분", "1시간", "2시간", "3시간 이상", "직접 입력"],
    [],
  );
  const promisePlaceOptions = useMemo(
    () => ["아직 미정", "비대면(온라인)", "직접 입력"],
    [],
  );
  const lightningCategoryOptions = useMemo(
    () => ["운동", "게임", "밥", "카페", "공부", "산책", "직접 입력"],
    [],
  );
  const lightningTimeOptions = useMemo(
    () => ["지금", "30분 뒤", "1시간 뒤", "오늘 저녁", "직접 선택"],
    [],
  );
  const lightningCapacityOptions = useMemo(() => [1, 2, 3, 5], []);
  const lightningVisibilityOptions = useMemo(
    () => ["친구 전체", "선택한 그룹", "관심사 태그"],
    [],
  );
  const lightningConfirmModeOptions = useMemo(
    () => ["선착순 자동 확정", "내가 승인", "인원 차면 확정"],
    [],
  );

  const [promiseCreateStep, setPromiseCreateStep] =
    useState<PromiseCreateStep>("people");
  const [lightningPromises, setLightningPromises] = useState<LightningPromise[]>([]);
  const [lightningTitle, setLightningTitle] =
    useState("1시간 뒤 헬스 갈 사람?");
  const [lightningCategory, setLightningCategory] = useState("운동");
  const [lightningCustomCategory, setLightningCustomCategory] = useState("");
  const [lightningTimeText, setLightningTimeText] = useState("1시간 뒤");
  const [lightningPlaceText, setLightningPlaceText] = useState("OO헬스장");
  const [lightningCapacity, setLightningCapacity] = useState(2);
  const [lightningVisibility, setLightningVisibility] = useState("친구 전체");
  const [lightningConfirmMode, setLightningConfirmMode] =
    useState("선착순 자동 확정");
  const [lightningMessage, setLightningMessage] =
    useState("가볍게 같이 할 사람?");
  const [lightningGroups, setLightningGroups] = useState<LightningGroupSummary[]>([]);
  const [productCommunityCards, setProductCommunityCards] = useState<
    ProductCommunityCard[]
  >([]);
  const [selectedLightningGroupIds, setSelectedLightningGroupIds] = useState<string[]>([]);
  const [selectedLightningTags, setSelectedLightningTags] = useState<string[]>([
    "운동",
  ]);
  const mapLightningSummary = useCallback(
    (summary: LightningPromiseSummary): LightningPromise => {
      const currentUserId = session?.user.id ?? "me";
      const visibleParticipants = summary.participants.filter(
        (participant) => !participant.is_creator,
      );
      const interestedParticipants = summary.participants.filter(
        (participant) => participant.status === "interested",
      );

      return {
        id: summary.lightning.id,
        creatorId: summary.lightning.creator_id,
        title: summary.lightning.title,
        category: summary.lightning.category,
        startAt: summary.lightning.start_at,
        endAt: summary.lightning.end_at,
        timeText: formatLightningTimeRange(
          summary.lightning.start_at,
          summary.lightning.end_at,
        ),
        placeText: summary.lightning.place_text,
        capacity: summary.lightning.capacity,
        participants: visibleParticipants.map((participant) => ({
          id: participant.user_id,
          name:
            participant.user_id === currentUserId
              ? "나"
              : participant.profile?.display_name ?? "사용자",
          status: participant.status,
          isCreator: participant.is_creator,
        })),
        interested: interestedParticipants.map((participant) => participant.user_id),
        visibility: getLightningVisibilityLabel(summary.lightning.visibility),
        confirmMode: summary.lightning.confirm_mode,
        status: summary.lightning.status,
        message: summary.lightning.message ?? "",
        createdAt: new Date(summary.lightning.created_at).getTime(),
      };
    },
    [session?.user.id],
  );
  const [selectedPromisePeople, setSelectedPromisePeople] = useState<string[]>([]);
  const [promisePeopleSearchText, setPromisePeopleSearchText] = useState("");
  const [selectedPromiseType, setSelectedPromiseType] = useState("meeting");
  const [promiseTitle, setPromiseTitle] = useState("");
  const [selectedPromiseDateRange, setSelectedPromiseDateRange] =
    useState("이번 주");
  const [selectedPromiseTimeRange, setSelectedPromiseTimeRange] =
    useState("아무 때나");
  const [selectedPromiseDuration, setSelectedPromiseDuration] =
    useState("1시간");
  const [selectedPromisePlaceOption, setSelectedPromisePlaceOption] =
    useState("아직 미정");
  const [customPromisePlaceText, setCustomPromisePlaceText] =
    useState("서울대입구 근처");
  const [customPromiseStartDate, setCustomPromiseStartDate] = useState<DateItem>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: today.getDate(),
  });
  const [customPromiseEndDate, setCustomPromiseEndDate] = useState<DateItem>(
    addDaysToDateItem(
      {
        year: today.getFullYear(),
        month: today.getMonth(),
        date: today.getDate(),
      },
      7,
    ),
  );
  const [customPromiseStartTime, setCustomPromiseStartTime] = useState("09:00");
  const [customPromiseEndTime, setCustomPromiseEndTime] = useState("21:00");
  const [customPromiseDurationText, setCustomPromiseDurationText] =
    useState("4시간");
  const [promiseInlinePicker, setPromiseInlinePicker] =
    useState<PromiseInlinePickerMode>(null);
  const [promisePickerMonth, setPromisePickerMonth] = useState<DateItem>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: 1,
  });
  const [selectedPromiseCandidateId, setSelectedPromiseCandidateId] =
    useState("candidate-1");
  const [selectedPromiseCandidateIds, setSelectedPromiseCandidateIds] =
    useState<string[]>(["candidate-1"]);
  const [serverRecommendedPromiseCandidates, setServerRecommendedPromiseCandidates] =
    useState<PromiseCandidateTime[] | null>(null);
  const [promiseInviteMessage, setPromiseInviteMessage] =
    useState("이 시간 다들 가능해 보여서 제안합니다!");
  const [promiseDeadlineDate, setPromiseDeadlineDate] = useState<DateItem>(
    addDaysToDateItem(
      {
        year: today.getFullYear(),
        month: today.getMonth(),
        date: today.getDate(),
      },
      2,
    ),
  );
  const [promiseDeadlineTime, setPromiseDeadlineTime] = useState("18:00");
  const [, setHasCreatedAIPromise] = useState(false);
  const [profileName, setProfileName] = useState("김지후");
  const [profileUserId, setProfileUserId] = useState("@gatti_jihu");
  const [profileEditName, setProfileEditName] = useState("김지후");
  const [profileEditUserId, setProfileEditUserId] = useState("@gatti_jihu");
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);
  const [profileAuthEmail, setProfileAuthEmail] = useState("");
  const [profileAuthCode, setProfileAuthCode] = useState("");
  const [profileAuthPassword, setProfileAuthPassword] = useState("");
  const [hasRequestedProfileAuthCode, setHasRequestedProfileAuthCode] = useState(false);
  const [isProfileAuthBusy, setIsProfileAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [profileFriendSearchText, setProfileFriendSearchText] = useState("");
  const [profileFriendSearchResults, setProfileFriendSearchResults] = useState<
    PromisePersonOption[]
  >([]);
  const [isProfileFriendSearchBusy, setIsProfileFriendSearchBusy] =
    useState(false);
  const [profileCustomPreferenceText, setProfileCustomPreferenceText] = useState("");
  const [profileAvailabilityStatus, setProfileAvailabilityStatus] = useState<
    "free" | "busy"
  >("free");
  const [profileAvailabilitySlots, setProfileAvailabilitySlots] = useState<string[]>(
    getDefaultProfileAvailabilitySlots,
  );
  const [selectedProfilePreferences, setSelectedProfilePreferences] = useState<string[]>([
    "밥",
    "카페",
    "운동",
    "회의",
    "서울대입구",
    "샤로수길",
  ]);
  const [activeProfileSheet, setActiveProfileSheet] = useState<
    "editProfile" | "availability" | "preferences" | "friends" | null
  >(null);
  const [viewedProfile, setViewedProfile] = useState<PublicProfile | null>(null);
  const hasHydratedProfileRef = useRef(false);
  const isSavingProfileRef = useRef(false);
  const [serverProfileFriends, setServerProfileFriends] = useState<
    ProfileFriendItem[]
  >([]);
  const profileFriends = useMemo(
    () => serverProfileFriends,
    [serverProfileFriends],
  );
  const profileAcceptedFriendCount = useMemo(
    () => profileFriends.filter((friend) => friend.status === "accepted").length,
    [profileFriends],
  );

  const [activeMessageRoomId, setActiveMessageRoomId] = useState<string | null>(
    null,
  );
  const [messageDraft, setMessageDraft] = useState("");
  const [messageSearchText, setMessageSearchText] = useState("");
  const [activeMessageFilter, setActiveMessageFilter] = useState("전체");
  const [isMessageActionPanelOpen, setIsMessageActionPanelOpen] = useState(false);
  const [activeMessageChangeDraftRoomId, setActiveMessageChangeDraftRoomId] =
    useState<string | null>(null);
  const [messageChangeDateTimeText, setMessageChangeDateTimeText] = useState("");
  const [messageChangePlaceText, setMessageChangePlaceText] = useState("");
  const [messageChangeRequestText, setMessageChangeRequestText] = useState(
    "이 일정으로 변경 가능할까요?",
  );
  const [unreadMessageRoomIds, setUnreadMessageRoomIds] = useState<string[]>([]);
  const [unreadPromiseRoomIds, setUnreadPromiseRoomIds] = useState<string[]>([]);
  const latestMessageIdByRoomRef = useRef<Record<string, string>>({});
  const latestPromiseStateByRoomRef = useRef<Record<string, string>>({});
  const recentLocalPromiseNotificationIdsRef = useRef<Record<string, number>>({});
  const hasHydratedMessageNotificationsRef = useRef(false);
  const hasHydratedPromiseNotificationsRef = useRef(false);

  const [serverMessageRooms, setServerMessageRooms] = useState<MessageRoom[]>(
    [],
  );
  const [, setMessageRooms] = useState<MessageRoom[]>([
    {
      id: "room-dinner",
      roomKey: "저녁 약속__hyewon_minjun_seoyeon_team",
      title: "저녁 약속",
      participantsText: "김민준, 박서연 외 2명",
      avatarText: "저",
      status: "coordinating",
      statusText: "조율 중",
      responseText: "3/4명 응답 완료",
      dateTimeText: "금요일 저녁",
      placeText: "장소 미정",
      latestPreview: "민준: 저는 금요일 저녁 가능해요.",
      latestTime: "방금",
      messages: [
        {
          id: "dinner-message-1",
          sender: "other",
          senderName: "민준",
          avatarText: "민",
          text: "저는 금요일 저녁 가능해요.",
          time: "오후 6:32",
        },
        {
          id: "dinner-message-2",
          sender: "other",
          senderName: "박서연",
          avatarText: "서",
          text: "저는 토요일은 어려워요.",
          time: "오후 6:35",
        },
        {
          id: "dinner-message-3",
          sender: "me",
          senderName: "나",
          avatarText: "나",
          text: "나도 금요일 저녁 괜찮아.",
          time: "오후 6:36",
        },
      ],
    },
    {
      id: "room-team",
      roomKey: "프방 팀 회의__jihwoo_minjun_seoyeon",
      title: "프방 팀 회의",
      participantsText: "민준 외 3명",
      avatarText: "팀",
      status: "needsResponse",
      statusText: "내 응답 필요",
      dateTimeText: "5.21 (수) 오후 3:00",
      placeText: "온라인",
      latestPreview: "민준: 수요일 오후 3시에 어때요?",
      latestTime: "12:40",
      messages: [
        {
          id: "team-message-1",
          sender: "other",
          senderName: "민준",
          avatarText: "민",
          text: "수요일 오후 3시에 어때요?",
          time: "오후 2:10",
        },
        {
          id: "team-event-1",
          sender: "other",
          senderName: "민준",
          avatarText: "민",
          time: "오후 2:10",
          eventCard: {
            id: "team-proposal-card",
            kind: "proposal",
            tag: "제안",
            title: "약속 제안",
            description: "민준님이 약속을 제안했어요",
            nextLabel: "제안 일정",
            nextValue: "5.21 (수) 오후 3:00 · 온라인",
            primaryActionText: "수락",
            secondaryActionText: "거절",
            tertiaryActionText: "재제안",
          },
        },
      ],
    },
    {
      id: "room-workout",
      roomKey: "운동 약속__me_seoyeon",
      title: "운동 약속",
      participantsText: "박서연, 나",
      avatarText: "동",
      status: "changeRequested",
      statusText: "변경 요청",
      dateTimeText: "5.18 (일) 오전 11:00",
      placeText: "한강공원",
      latestPreview: "서연: 오후 1시로 바꿀 수 있을까?",
      latestTime: "어제",
      messages: [
        {
          id: "workout-message-1",
          sender: "other",
          senderName: "서연",
          avatarText: "서",
          text: "오후 1시로 바꿀 수 있을까?",
          time: "오전 10:21",
        },
        {
          id: "workout-event-1",
          sender: "other",
          senderName: "서연",
          avatarText: "서",
          time: "오전 10:22",
          eventCard: {
            id: "workout-change-card",
            kind: "changeRequest",
            tag: "일정 변경",
            title: "변경 요청",
            currentLabel: "기존 일정",
            currentValue: "5.18 (일) 오전 11:00 · 한강공원",
            nextLabel: "변경 일정",
            nextValue: "5.18 (일) 오후 1:00 · 한강공원",
            primaryActionText: "수락",
            secondaryActionText: "거절",
            tertiaryActionText: "재제안",
          },
        },
      ],
    },
    {
      id: "room-cafe",
      roomKey: "카페 공부 약속__me_seoyeon",
      title: "카페 공부 약속",
      participantsText: "박서연, 나",
      avatarText: "공",
      status: "confirmed",
      statusText: "확정",
      dateTimeText: "5.16 (금) 오후 4:00",
      placeText: "샤로수길",
      latestPreview: "서연: 그럼 금요일 4시에 보자!",
      latestTime: "어제",
      messages: [
        {
          id: "cafe-message-1",
          sender: "other",
          senderName: "서연",
          avatarText: "서",
          text: "좋아, 그럼 금요일 4시에 보자!",
          time: "오후 6:45",
        },
        {
          id: "cafe-event-1",
          sender: "other",
          senderName: "서연",
          avatarText: "서",
          time: "오후 6:45",
          eventCard: {
            id: "cafe-accepted-card",
            kind: "accepted",
            tag: "수락",
            title: "약속 수락",
            description: "서연님이 약속을 수락했어요",
            nextValue: "5.16 (금) 오후 4:00 · 샤로수길",
          },
        },
      ],
    },
  ]);

  const remotePromisePeopleOptions = useMemo<PromisePersonOption[]>(
    () =>
      serverProfileFriends
        .filter((friend) => friend.status === "accepted")
        .map((friend) => ({
          id: friend.id,
          name: friend.name,
          subText: friend.subText,
          avatar: friend.avatar,
          isRemote: true,
        })),
    [serverProfileFriends],
  );
  const allPromisePeopleOptions = useMemo(
    () => [
      ...remotePromisePeopleOptions,
      ...promisePeopleOptions.filter(
        (person) =>
          !remotePromisePeopleOptions.some(
            (remotePerson) => remotePerson.id === person.id,
          ),
      ),
    ],
    [promisePeopleOptions, remotePromisePeopleOptions],
  );
  const messageRooms = useMemo(
    () => serverMessageRooms,
    [serverMessageRooms],
  );
  const fallbackPromiseCandidateTimes = useMemo<PromiseCandidateTime[]>(
    () =>
      buildPromiseCandidateTimes({
        today,
        dateRange: selectedPromiseDateRange,
        timeRange: selectedPromiseTimeRange,
        duration: selectedPromiseDuration,
        customStartDate: customPromiseStartDate,
        customEndDate: customPromiseEndDate,
        customStartTime: customPromiseStartTime,
        customEndTime: customPromiseEndTime,
        customDurationText: customPromiseDurationText,
      }),
    [
      customPromiseDurationText,
      customPromiseEndDate,
      customPromiseEndTime,
      customPromiseStartDate,
      customPromiseStartTime,
      selectedPromiseDateRange,
      selectedPromiseDuration,
      selectedPromiseTimeRange,
      today,
    ],
  );
  const promiseCandidateTimes =
    serverRecommendedPromiseCandidates ?? fallbackPromiseCandidateTimes;

  const selectedPromisePeopleObjects = useMemo(
    () =>
      allPromisePeopleOptions.filter((person) =>
        selectedPromisePeople.includes(person.id),
      ),
    [allPromisePeopleOptions, selectedPromisePeople],
  );

  const selectedPromiseCandidate = useMemo(
    () =>
      promiseCandidateTimes.find(
        (candidate) => candidate.id === selectedPromiseCandidateId,
      ) ?? promiseCandidateTimes[0],
    [promiseCandidateTimes, selectedPromiseCandidateId],
  );
  const selectedPromiseCandidates = useMemo(() => {
    const selected = promiseCandidateTimes.filter((candidate) =>
      selectedPromiseCandidateIds.includes(candidate.id),
    );

    return selected.length > 0 ? selected : [selectedPromiseCandidate];
  }, [
    promiseCandidateTimes,
    selectedPromiseCandidate,
    selectedPromiseCandidateIds,
  ]);

  const buildRemotePromiseRecommendations = useCallback(async () => {
    const remoteParticipantIds = selectedPromisePeople.filter(isUuid);

    if (!session?.user || remoteParticipantIds.length === 0) {
      return fallbackPromiseCandidateTimes;
    }

    const dateWindow = getPromiseDateWindow(
      today,
      selectedPromiseDateRange,
      customPromiseStartDate,
      customPromiseEndDate,
    );
    const timeWindow = getPromiseTimeWindow(
      selectedPromiseTimeRange,
      customPromiseStartTime,
      customPromiseEndTime,
    );
    const durationMinutes = parsePromiseDurationMinutes(
      selectedPromiseDuration,
      customPromiseDurationText,
    );
    const recommendations = await recommendPromiseTimes({
      participantIds: remoteParticipantIds,
      rangeStart: dateWindow.start,
      rangeEnd: dateWindow.end,
      windowStartMinutes: timeWindow.startMin,
      windowEndMinutes: timeWindow.endMin,
      durationMinutes,
      limit: 3,
    });

    if (recommendations.length === 0) return fallbackPromiseCandidateTimes;

    return recommendations.map((recommendation, index) => ({
      id: `candidate-${index + 1}`,
      date: formatPromiseCandidateDate(recommendation.startAt),
      time: formatPromiseCandidateTimeRange(
        recommendation.startAt,
        recommendation.endAt,
      ),
      meta: `${recommendation.availableCount}/${recommendation.totalCount}명 가능`,
      reason: recommendation.reason,
      startAt: recommendation.startAt,
      endAt: recommendation.endAt,
    }));
  }, [
    customPromiseDurationText,
    customPromiseEndDate,
    customPromiseEndTime,
    customPromiseStartDate,
    customPromiseStartTime,
    fallbackPromiseCandidateTimes,
    selectedPromiseDateRange,
    selectedPromiseDuration,
    selectedPromisePeople,
    selectedPromiseTimeRange,
    session?.user,
    today,
  ]);

  useEffect(() => {
    setServerRecommendedPromiseCandidates(null);
    setSelectedPromiseCandidateId("candidate-1");
    setSelectedPromiseCandidateIds(["candidate-1"]);
  }, [
    customPromiseDurationText,
    customPromiseEndDate,
    customPromiseEndTime,
    customPromiseStartDate,
    customPromiseStartTime,
    selectedPromiseDateRange,
    selectedPromiseDuration,
    selectedPromisePeople,
    selectedPromiseTimeRange,
  ]);

  useEffect(() => {
    if (messageRooms.length === 0) return;

    if (!hasHydratedMessageNotificationsRef.current) {
      latestMessageIdByRoomRef.current = Object.fromEntries(
        messageRooms.map((room) => [
          room.id,
          room.messages[room.messages.length - 1]?.id ?? "",
        ]),
      );
      hasHydratedMessageNotificationsRef.current = true;
      return;
    }

    messageRooms.forEach((room) => {
      const latestMessage = room.messages[room.messages.length - 1];
      if (!latestMessage) return;

      const previousMessageId = latestMessageIdByRoomRef.current[room.id];
      latestMessageIdByRoomRef.current[room.id] = latestMessage.id;

      if (
        previousMessageId &&
        previousMessageId !== latestMessage.id &&
        latestMessage.sender !== "me" &&
        activeMessageRoomId !== room.id
      ) {
        setUnreadMessageRoomIds((prev) =>
          prev.includes(room.id) ? prev : [...prev, room.id],
        );
        Alert.alert(
          "새 메세지",
          `${room.title}: ${latestMessage.text ?? latestMessage.eventCard?.title ?? "새 약속 알림"}`,
        );
      }
    });
  }, [activeMessageRoomId, messageRooms]);

  useEffect(() => {
    if (messageRooms.length === 0) return;

    const nextPromiseStateByRoom = Object.fromEntries(
      messageRooms.map((room) => {
        const latestMessageId = room.messages[room.messages.length - 1]?.id ?? "";
        return [
          room.id,
          `${room.status}:${room.responseText ?? ""}:${latestMessageId}`,
        ];
      }),
    );

    if (!hasHydratedPromiseNotificationsRef.current) {
      latestPromiseStateByRoomRef.current = nextPromiseStateByRoom;
      hasHydratedPromiseNotificationsRef.current = true;
      return;
    }

    const changedRooms = messageRooms.filter((room) => {
      const previousState = latestPromiseStateByRoomRef.current[room.id];
      return previousState !== undefined && previousState !== nextPromiseStateByRoom[room.id];
    });
    const newRooms = messageRooms.filter(
      (room) => latestPromiseStateByRoomRef.current[room.id] === undefined,
    );
    const notifyRooms = [...newRooms, ...changedRooms];

    if (notifyRooms.length > 0) {
      setUnreadPromiseRoomIds((prev) => {
        const next = [...prev];

        notifyRooms.forEach((room) => {
          if (!next.includes(room.id)) next.push(room.id);
        });

        return next;
      });

      const firstRoom = notifyRooms.find((room) => {
        const notifiedAt = recentLocalPromiseNotificationIdsRef.current[room.id];
        return !notifiedAt || Date.now() - notifiedAt > 5000;
      });

      if (firstRoom) {
        Alert.alert(
          newRooms.some((room) => room.id === firstRoom.id)
            ? "새 약속 알림"
            : "약속 업데이트",
          `${firstRoom.title}: ${firstRoom.statusText}`,
        );
      }
    }

    latestPromiseStateByRoomRef.current = nextPromiseStateByRoom;
  }, [messageRooms]);

  useEffect(() => {
    if (!session?.user || Platform.OS === "web") return;

    let isMounted = true;

    const registerPushToken = async () => {
      const permission = await Notifications.getPermissionsAsync();
      const finalPermission =
        permission.status === "granted"
          ? permission
          : await Notifications.requestPermissionsAsync();

      if (finalPermission.status !== "granted" || !isMounted) return;

      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId;
      const tokenResult = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );

      await registerDevicePushToken({
        token: tokenResult.data,
        platform: Platform.OS,
      });
    };

    registerPushToken().catch(() => undefined);

    return () => {
      isMounted = false;
    };
  }, [session?.user]);

  const filteredPromisePeopleOptions = useMemo(() => {
    const keyword = promisePeopleSearchText.trim();

    if (keyword.length === 0) return allPromisePeopleOptions;

    return allPromisePeopleOptions.filter(
      (person) =>
        person.name.includes(keyword) ||
        person.subText.includes(keyword) ||
        person.id.includes(keyword.toLowerCase()),
    );
  }, [allPromisePeopleOptions, promisePeopleSearchText]);

  const convertServerPromiseRoom = useCallback(
    (summary: PromiseRoomSummary): MessageRoom => {
      const currentUserId = session?.user.id;
      const latestProposal = summary.proposals[0];
      const ownParticipant = summary.participants.find(
        (participant) => participant.user_id === currentUserId,
      );
      const participantNames = summary.participants.map(
        (participant) => participant.profile?.display_name ?? "사용자",
      );
      const visibleParticipants = participantNames
        .filter((name) => name !== profileName)
        .slice(0, 2);
      const extraCount = Math.max(0, participantNames.length - visibleParticipants.length);
      const participantsText =
        visibleParticipants.length === 0
          ? `${participantNames.length}명`
          : extraCount > 0
            ? `${visibleParticipants.join(", ")} 외 ${extraCount}명`
            : visibleParticipants.join(", ");
      const responseCount = summary.participants.filter(
        (participant) => participant.response !== "pending",
      ).length;
      const totalCount = Math.max(1, summary.participants.length);
      const hasDeclinedParticipant = summary.participants.some(
        (participant) => participant.response === "declined",
      );
      const hasEveryoneResponded = responseCount >= totalCount;
      const status: MessageRoomStatus =
        summary.promise.status === "confirmed"
          ? "confirmed"
          : summary.promise.status === "cancelled"
            ? "cancelled"
          : hasEveryoneResponded && hasDeclinedParticipant
            ? "cancelled"
          : hasEveryoneResponded
            ? "confirmed"
          : summary.promise.status === "change_requested"
            ? "changeRequested"
          : ownParticipant?.response === "pending"
            ? "needsResponse"
            : "coordinating";
      const latestMessage = summary.messages[summary.messages.length - 1];
      const messages: MessageItem[] = summary.messages.map((message) => {
        const participant = summary.participants.find(
          (item) => item.user_id === message.sender_id,
        );
        const senderName =
          message.sender_id === currentUserId
            ? "나"
            : participant?.profile?.display_name ?? "시스템";
        const rawEventCard =
          message.event_card &&
          typeof message.event_card === "object" &&
          !Array.isArray(message.event_card)
            ? message.event_card
            : null;
        const eventKind = getMessageEventKind(rawEventCard?.kind);
        const proposalOptions = Array.isArray(rawEventCard?.proposalOptions)
          ? rawEventCard.proposalOptions
              .map((option) => {
                if (
                  !option ||
                  typeof option !== "object" ||
                  Array.isArray(option)
                )
                  return null;

                return {
                  id: typeof option.id === "string" ? option.id : "",
                  startAt:
                    typeof option.startAt === "string" ? option.startAt : "",
                  endAt: typeof option.endAt === "string" ? option.endAt : "",
                  placeText:
                    typeof option.placeText === "string"
                      ? option.placeText
                      : "장소 미정",
                };
              })
              .filter(
                (
                  option,
                ): option is {
                  id: string;
                  startAt: string;
                  endAt: string;
                  placeText: string;
                } => Boolean(option?.id && option.startAt),
              )
          : undefined;

        return {
          id: message.id,
          sender:
            message.sender_type === "system"
              ? "system"
              : message.sender_id === currentUserId
                ? "me"
                : "other",
          senderName,
          avatarText: getAvatarText(senderName),
          text: message.body ?? undefined,
          time: "방금",
          eventCard: rawEventCard
              ? ({
                  id: message.id,
                  kind: eventKind,
                  tag:
                    typeof rawEventCard.tag === "string"
                      ? rawEventCard.tag
                      : getMessageEventTag(eventKind),
                  title:
                    typeof rawEventCard.title === "string"
                      ? rawEventCard.title
                      : getFallbackEventTitle(eventKind),
                  description:
                    typeof rawEventCard.description === "string"
                      ? rawEventCard.description
                      : undefined,
                  currentLabel:
                    typeof rawEventCard.currentLabel === "string"
                      ? rawEventCard.currentLabel
                      : undefined,
                  currentValue:
                    typeof rawEventCard.currentValue === "string"
                      ? rawEventCard.currentValue
                      : undefined,
                  nextLabel:
                    typeof rawEventCard.nextLabel === "string"
                      ? rawEventCard.nextLabel
                      : undefined,
                  nextValue:
                    typeof rawEventCard.nextValue === "string"
                      ? rawEventCard.nextValue
                      : undefined,
                  primaryActionText:
                    status === "needsResponse" && eventKind !== "accepted" && eventKind !== "declined"
                      ? "수락"
                      : undefined,
                  secondaryActionText:
                    status === "needsResponse" && eventKind !== "accepted" && eventKind !== "declined"
                      ? "거절"
                      : undefined,
                  tertiaryActionText:
                    status === "needsResponse" && eventKind !== "accepted" && eventKind !== "declined"
                      ? "재제안"
                      : undefined,
                  proposalOptions,
                } as MessageEventCard)
              : undefined,
        };
      });

      return {
        id: summary.promise.id,
        roomKey: summary.promise.id,
        title: summary.promise.title,
        participantsText,
        avatarText: getAvatarText(summary.promise.title),
        status,
        statusText:
          status === "confirmed"
            ? "확정"
            : status === "cancelled"
              ? "취소"
            : status === "changeRequested"
              ? "변경 요청"
            : status === "needsResponse"
              ? "내 응답 필요"
              : "조율 중",
        responseText:
          status === "confirmed" || status === "cancelled"
            ? undefined
            : `${responseCount}/${totalCount}명 응답 완료`,
        dateTimeText: latestProposal
          ? formatRemoteDateTimeText(latestProposal.start_at)
          : "일시 미정",
        placeText: latestProposal?.place_text ?? summary.promise.place_text,
        latestPreview:
          latestMessage?.body ??
          (latestProposal ? "새 약속 제안이 있어요." : "약속방이 생성되었어요."),
        latestTime: "방금",
        messages,
      };
    },
    [profileName, session?.user.id],
  );

  const loadServerPromiseRooms = useCallback(async () => {
    if (!session?.user) {
      setServerMessageRooms([]);
      return;
    }

    try {
      const rooms = await listMyPromiseRooms();
      setServerMessageRooms(rooms.map(convertServerPromiseRoom));
    } catch {
      Alert.alert("약속 동기화 실패", "서버 약속방을 불러오지 못했어요.");
    }
  }, [convertServerPromiseRoom, session?.user]);

  useEffect(() => {
    loadServerPromiseRooms();
  }, [loadServerPromiseRooms]);

  useEffect(() => {
    if (!session?.user) return;

    const channel = supabase
      .channel(`gati-main-sync:${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        loadServerPromiseRooms,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "promises" },
        loadServerPromiseRooms,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "promise_participants" },
        loadServerPromiseRooms,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "promise_proposals" },
        loadServerPromiseRooms,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadServerPromiseRooms, session?.user]);

  const loadServerLightningPromises = useCallback(async () => {
    if (!session?.user) {
      setLightningPromises([]);
      return;
    }

    try {
      const summaries = await listLightningPromises();
      setLightningPromises(summaries.map(mapLightningSummary));
    } catch {
      Alert.alert("번개 동기화 실패", "번개 약속을 불러오지 못했어요.");
    }
  }, [mapLightningSummary, session?.user]);

  useEffect(() => {
    loadServerLightningPromises();
  }, [loadServerLightningPromises]);

  const loadLightningGroups = useCallback(async () => {
    if (!session?.user) {
      setLightningGroups([]);
      return;
    }

    try {
      const groups = await listMyLightningGroups();
      setLightningGroups(groups);
    } catch {
      Alert.alert("그룹 동기화 실패", "번개 그룹을 불러오지 못했어요.");
    }
  }, [session?.user]);

  useEffect(() => {
    loadLightningGroups();
  }, [loadLightningGroups]);

  const loadProductCommunities = useCallback(async () => {
    if (!session?.user) {
      setProductCommunityCards([]);
      return;
    }

    try {
      const communities = await listMyCommunities();
      const clubCards: ProductCommunityCard[] = communities.clubs.map((club) => ({
        id: club.id,
        name: club.name,
        type: "클럽",
        members: `${Math.max(1, club.members.length)}명`,
        memberCount: Math.max(1, club.members.length),
        description: club.description,
        tags: club.tags.length > 0 ? club.tags : ["클럽"],
        cells: ["기본 셀", "번개 활동"],
        accent: "#6C4DFF",
        memberOptions: club.members.map((member) => ({
          id: member.user_id,
          name: member.profile?.display_name?.trim() || "Gati 사용자",
          subText: member.role === "owner" ? "클럽 운영진" : "클럽 멤버",
        })),
      }));
      const circleCards: ProductCommunityCard[] = communities.circles.map((circle) => ({
        id: circle.id,
        name: circle.name,
        type: "서클",
        members: `${circle.members.length}명`,
        memberCount: circle.members.length,
        description: circle.description,
        tags: circle.tags.length > 0 ? circle.tags : ["서클"],
        cells: ["번개 대상", "약속 대상"],
        accent: "#FF8A34",
        memberOptions: circle.members.map((member) => ({
          id: member.user_id,
          name: member.profile?.display_name?.trim() || "Gati 사용자",
          subText: "서클 멤버",
        })),
      }));

      setProductCommunityCards([...clubCards, ...circleCards]);
    } catch {
      Alert.alert("커뮤니티 동기화 실패", "클럽과 서클을 불러오지 못했어요.");
    }
  }, [session?.user]);

  useEffect(() => {
    loadProductCommunities();
  }, [loadProductCommunities]);

  useEffect(() => {
    if (!session?.user) return;

    const channel = supabase
      .channel(`gati-lightning-sync:${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lightning_promises" },
        () => {
          loadServerLightningPromises().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lightning_participants" },
        () => {
          loadServerLightningPromises().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lightning_groups" },
        () => {
          loadLightningGroups().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lightning_group_members" },
        () => {
          loadLightningGroups().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "clubs" },
        () => {
          loadProductCommunities().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "club_members" },
        () => {
          loadProductCommunities().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "circles" },
        () => {
          loadProductCommunities().catch(() => undefined);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "circle_members" },
        () => {
          loadProductCommunities().catch(() => undefined);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    loadLightningGroups,
    loadProductCommunities,
    loadServerLightningPromises,
    session?.user,
  ]);

  const openMessageRoom = useCallback(
    (roomId: string, animated = true) => {
      setActiveMessageRoomId(roomId);
      setUnreadMessageRoomIds((prev) => prev.filter((id) => id !== roomId));
      switchBottomTab("message", animated);
    },
    [switchBottomTab],
  );

  const upsertMessageRoom = useCallback(
    (nextRoom: MessageRoom, nextMessages: MessageItem[]) => {
      const existingRoom = messageRooms.find(
        (room) => room.roomKey === nextRoom.roomKey,
      );
      const targetRoomId = existingRoom?.id ?? nextRoom.id;

      setMessageRooms((prev) => {
        const prevExistingRoom = prev.find(
          (room) => room.roomKey === nextRoom.roomKey,
        );

        if (!prevExistingRoom) {
          return [{ ...nextRoom, messages: nextMessages }, ...prev];
        }

        return [
          {
            ...prevExistingRoom,
            ...nextRoom,
            id: prevExistingRoom.id,
            messages: [...prevExistingRoom.messages, ...nextMessages],
          },
          ...prev.filter((room) => room.id !== prevExistingRoom.id),
        ];
      });

      requestAnimationFrame(() => {
        openMessageRoom(targetRoomId, true);
      });
    },
    [messageRooms, openMessageRoom],
  );

  const appendMessageRoomEvent = useCallback(
    ({
      room,
      sender,
      senderName,
      avatarText,
      text,
      eventCard,
      latestTime = "방금",
    }: {
      room: MessageRoom;
      sender: "me" | "other";
      senderName: string;
      avatarText: string;
      text?: string;
      eventCard?: MessageEventCard;
      latestTime?: string;
    }) => {
      const nowId = `${Date.now()}`;
      const rawMessages: (MessageItem | null)[] = [
        text
          ? {
              id: `message-text-${nowId}`,
              sender,
              senderName,
              avatarText,
              text,
              time: latestTime,
            }
          : null,
        eventCard
          ? {
              id: `message-event-${nowId}`,
              sender,
              senderName,
              avatarText,
              time: latestTime,
              eventCard,
            }
          : null,
      ];
      const nextMessages = rawMessages.filter(
        (item): item is MessageItem => item !== null,
      );

      upsertMessageRoom(
        {
          ...room,
          latestPreview: text ? `${senderName}: ${text}` : room.latestPreview,
          latestTime,
        },
        nextMessages,
      );
    },
    [upsertMessageRoom],
  );

  useEffect(() => {
    setIsMessageActionPanelOpen(false);
    setActiveMessageChangeDraftRoomId(null);
    setMessageDraft("");
    if (activeMessageRoomId) {
      setUnreadMessageRoomIds((prev) =>
        prev.filter((id) => id !== activeMessageRoomId),
      );
    }
  }, [activeMessageRoomId]);

  const getRoomActionTarget = useCallback((room: MessageRoom) => {
    if (room.title.includes("프방")) {
      return { progress: "team" as const, confirmed: "respond" as const };
    }

    if (room.title.includes("운동")) {
      return { progress: "workout" as const, confirmed: "change" as const };
    }

    if (room.title.includes("저녁")) {
      return { progress: "dinner" as const, confirmed: "respond" as const };
    }

    return { progress: "cafe" as const, confirmed: "cafe" as const };
  }, []);

  const updateMessageRoomById = useCallback(
    (roomId: string, updater: (room: MessageRoom) => MessageRoom) => {
      setMessageRooms((prev) => {
        const target = prev.find((room) => room.id === roomId);

        if (!target) return prev;

        const nextTarget = updater(target);

        return [nextTarget, ...prev.filter((room) => room.id !== roomId)];
      });
    },
    [],
  );

  const clearMessageEventActions = useCallback(
    (roomId: string, messageId: string) => {
      updateMessageRoomById(roomId, (room) => ({
        ...room,
        messages: room.messages.map((message) => {
          if (message.id !== messageId || !message.eventCard) return message;

          return {
            ...message,
            eventCard: {
              ...message.eventCard,
              primaryActionText: undefined,
              secondaryActionText: undefined,
              tertiaryActionText: undefined,
            },
          };
        }),
      }));
    },
    [updateMessageRoomById],
  );

  const openPromiseScreenFromRoom = useCallback(
    (room: MessageRoom) => {
      const target = getRoomActionTarget(room);

      setUnreadPromiseRoomIds((prev) => prev.filter((id) => id !== room.id));

      if (room.status === "coordinating") {
        setActiveProgressPromise(target.progress);
        setActivePromiseScreen("progress");
      } else if (room.status === "confirmed") {
        setConfirmedPromiseKind(target.confirmed);
        setActivePromiseScreen("confirmed");
      } else if (room.status === "cancelled") {
        setActivePromiseScreen("cancelled");
      } else if (room.status === "changeRequested") {
        setChangeResponseStatus("pending");
        setActivePromiseScreen("change");
      } else {
        setPromiseResponseStatus("pending");
        setActivePromiseScreen("respond");
      }

      setActiveMessageRoomId(null);
      switchBottomTab("promise", true);
    },
    [getRoomActionTarget, switchBottomTab],
  );

  const buildDefaultResuggestValue = useCallback((room: MessageRoom) => {
    if (room.title.includes("운동")) {
      return "5.18 (일) 오후 3:00 · 한강공원";
    }

    if (room.title.includes("프방")) {
      return "5.21 (수) 오후 5:00 · 온라인";
    }

    if (room.title.includes("카페")) {
      return "5.17 (토) 오후 2:00 · 샤로수길";
    }

    return "토요일 저녁 · 장소 미정";
  }, []);

  const sendMessageRoomText = useCallback(
    (room: MessageRoom, text: string) => {
      const trimmed = text.trim();

      if (trimmed.length === 0) return;

      appendMessageRoomEvent({
        room,
        sender: "me",
        senderName: "나",
        avatarText: "나",
        text: trimmed,
      });
    },
    [appendMessageRoomEvent],
  );

  const sendQuickMessageRoomEvent = useCallback(
    (
      room: MessageRoom,
      kind: MessageEventKind,
      messageText: string,
      eventCard: MessageEventCard,
      roomPatch?: Partial<MessageRoom>,
    ) => {
      const nextRoom: MessageRoom = {
        ...room,
        ...roomPatch,
        latestPreview: `나: ${messageText}`,
        latestTime: "방금",
      };

      appendMessageRoomEvent({
        room: nextRoom,
        sender: "me",
        senderName: "나",
        avatarText: "나",
        text: messageText,
        eventCard: {
          ...eventCard,
          kind,
        },
      });
    },
    [appendMessageRoomEvent],
  );

  const acceptMessageRoomEvent = useCallback(
    (room: MessageRoom, eventCard: MessageEventCard) => {
      const targetValue = eventCard.nextValue ?? `${room.dateTimeText} · ${room.placeText}`;
      const participantCount = getMessageParticipantCount(room.participantsText);
      const nextStatus: MessageRoomStatus =
        participantCount <= 2 || room.status === "changeRequested"
          ? "confirmed"
          : "coordinating";
      const nextStatusText = nextStatus === "confirmed" ? "확정" : "조율 중";
      const nextResponseText =
        nextStatus === "confirmed" ? undefined : `2/${participantCount}명 응답 완료`;
      const nextSchedule = splitScheduleValue(targetValue);

      sendQuickMessageRoomEvent(
        room,
        "accepted",
        "좋아요, 이 일정으로 할게요!",
        {
          id: `accepted-${Date.now()}`,
          kind: "accepted",
          tag: "수락",
          title: eventCard.kind === "changeRequest" ? "변경 요청 수락" : "약속 수락",
          description:
            eventCard.kind === "changeRequest"
              ? "내가 변경 요청을 수락했어요"
              : "내가 약속을 수락했어요",
          nextValue: targetValue,
        },
        {
          status: nextStatus,
          statusText: nextStatusText,
          responseText: nextResponseText,
          dateTimeText: nextSchedule.dateTimeText,
          placeText: nextSchedule.placeText,
        },
      );

      if (room.title.includes("프방")) {
        setPromiseResponseStatus("accepted");
        setTeamMeetingFlowStatus("coordinating");
      }

      if (room.title.includes("운동")) {
        setChangeResponseStatus("accepted");
        setWorkoutPromiseStatus("confirmed");
      }
    },
    [sendQuickMessageRoomEvent],
  );

  const declineMessageRoomEvent = useCallback(
    (room: MessageRoom, eventCard: MessageEventCard) => {
      const declinedValue = eventCard.nextValue ?? eventCard.currentValue ?? `${room.dateTimeText} · ${room.placeText}`;
      const participantCount = getMessageParticipantCount(room.participantsText);
      const shouldCancel =
        room.status !== "changeRequested" && participantCount <= 2;
      const nextStatus: MessageRoomStatus =
        room.status === "changeRequested"
          ? "confirmed"
          : shouldCancel
            ? "cancelled"
            : "coordinating";

      sendQuickMessageRoomEvent(
        room,
        "declined",
        eventCard.kind === "changeRequest"
          ? "이번 변경은 어려울 것 같아요."
          : "이번 시간은 어려울 것 같아요.",
        {
          id: `declined-${Date.now()}`,
          kind: "declined",
          tag: "거절",
          title: eventCard.kind === "changeRequest" ? "변경 요청 거절" : "제안 거절",
          description:
            eventCard.kind === "changeRequest"
              ? "내가 변경 요청을 거절했어요"
              : "내가 현재 제안을 거절했어요",
          currentLabel: eventCard.kind === "changeRequest" ? "거절한 변경 일정" : "거절한 제안",
          currentValue: declinedValue,
        },
        {
          status: nextStatus,
          statusText:
            nextStatus === "confirmed"
              ? "확정"
              : nextStatus === "cancelled"
                ? "취소"
                : "조율 중",
          responseText:
            nextStatus === "coordinating" ? room.responseText : undefined,
        },
      );

      if (room.title.includes("프방")) setPromiseResponseStatus("declined");
      if (room.title.includes("운동")) setChangeResponseStatus("declined");
    },
    [sendQuickMessageRoomEvent],
  );

  const resuggestMessageRoomEvent = useCallback(
    async (room: MessageRoom, eventCard?: MessageEventCard) => {
      const currentValue =
        eventCard?.nextValue ?? eventCard?.currentValue ?? `${room.dateTimeText} · ${room.placeText}`;
      const nextValue = buildDefaultResuggestValue(room);
      const messageText = "저는 다른 시간이 더 좋을 것 같아요.";
      const nextSchedule = splitScheduleValue(nextValue);
      const proposalDateTime = getActionDateTimeFromValue(
        nextValue,
        today.getFullYear(),
      );
      const nextEventCard: MessageEventCard = {
        id: `resuggest-${Date.now()}`,
        kind: "resuggest",
        tag: "재제안",
        title: "일정 재제안",
        currentLabel: "기존 일정",
        currentValue,
        nextLabel: "새 제안",
        nextValue,
        primaryActionText: "응답 대기 중",
      };

      if (isUuid(room.id) && session?.user) {
        try {
          await sendPromiseAction({
            promiseId: room.id,
            body: messageText,
            eventCard: nextEventCard,
            nextStatus: "coordinating",
            proposal: proposalDateTime
              ? {
                  ...proposalDateTime,
                  note: messageText,
                }
              : undefined,
          });
          setIsMessageActionPanelOpen(false);
          await loadServerPromiseRooms();
          return;
        } catch {
          Alert.alert("재제안 실패", "서버에 재제안을 저장하지 못했어요.");
          return;
        }
      }

      sendQuickMessageRoomEvent(
        room,
        "resuggest",
        messageText,
        nextEventCard,
        {
          status: "coordinating",
          statusText: "조율 중",
          responseText: getResetResponseTextForChange(room),
          dateTimeText: nextSchedule.dateTimeText,
          placeText: nextSchedule.placeText,
        },
      );
    },
    [
      buildDefaultResuggestValue,
      loadServerPromiseRooms,
      sendQuickMessageRoomEvent,
      session?.user,
      today,
    ],
  );

  const openMessageRoomChangeRequestForm = useCallback(
    (room: MessageRoom) => {
      const defaultValue = room.title.includes("운동")
        ? "5.18 (일) 오후 1:00 · 한강공원"
        : buildDefaultResuggestValue(room);
      const defaultSchedule = splitScheduleValue(defaultValue);

      setMessageChangeDateTimeText(defaultSchedule.dateTimeText);
      setMessageChangePlaceText(defaultSchedule.placeText);
      setMessageChangeRequestText("이 일정으로 변경 가능할까요?");
      setIsMessageActionPanelOpen(false);
      setActiveMessageChangeDraftRoomId(room.id);
    },
    [buildDefaultResuggestValue],
  );

  const submitMessageRoomChangeRequest = useCallback(
    async (room: MessageRoom) => {
      const trimmedDateTime = messageChangeDateTimeText.trim() || room.dateTimeText;
      const trimmedPlace = messageChangePlaceText.trim() || room.placeText;
      const messageText =
        messageChangeRequestText.trim() || "이 일정으로 변경 가능할까요?";
      const currentValue = `${room.dateTimeText} · ${room.placeText}`;
      const nextValue = `${trimmedDateTime} · ${trimmedPlace}`;
      const resetResponseText = getResetResponseTextForChange(room);
      const eventCard: MessageEventCard = {
        id: `change-request-${Date.now()}`,
        kind: "changeRequest",
        tag: "일정 변경",
        title: "변경 요청",
        currentLabel: "기존 일정",
        currentValue,
        nextLabel: "변경 일정",
        nextValue,
        primaryActionText: "응답 대기 중",
      };
      const proposalDateTime = getActionDateTimeFromValue(
        nextValue,
        today.getFullYear(),
      );

      if (isUuid(room.id) && session?.user) {
        try {
          await sendPromiseAction({
            promiseId: room.id,
            body: messageText,
            eventCard,
            nextStatus: "change_requested",
            proposal: proposalDateTime
              ? {
                  ...proposalDateTime,
                  note: messageText,
                }
              : undefined,
          });
          setActiveMessageChangeDraftRoomId(null);
          await loadServerPromiseRooms();
          return;
        } catch {
          Alert.alert("변경 요청 실패", "서버에 변경 요청을 저장하지 못했어요.");
          return;
        }
      }

      sendQuickMessageRoomEvent(
        room,
        "changeRequest",
        messageText,
        eventCard,
        {
          status: "coordinating",
          statusText: "조율 중",
          responseText: resetResponseText,
          dateTimeText: trimmedDateTime,
          placeText: trimmedPlace,
        },
      );

      if (room.title.includes("프방")) {
        setTeamMeetingFlowStatus("coordinating");
      }

      if (room.title.includes("운동")) {
        setWorkoutPromiseStatus("changeRequested");
      }

      setActiveMessageChangeDraftRoomId(null);
    },
    [
      messageChangeDateTimeText,
      messageChangePlaceText,
      messageChangeRequestText,
      loadServerPromiseRooms,
      sendQuickMessageRoomEvent,
      session?.user,
      today,
    ],
  );

  const requestChangeFromMessageRoom = openMessageRoomChangeRequestForm;

  const handleMessageEventAction = useCallback(
    async (
      room: MessageRoom,
      message: MessageItem,
      actionText: string,
      selectedProposal?: NonNullable<MessageEventCard["proposalOptions"]>[number],
    ) => {
      if (!message.eventCard || actionText === "응답 대기 중") return;
      const selectedProposalValue = selectedProposal
        ? `${formatRemoteDateTimeText(selectedProposal.startAt)} · ${selectedProposal.placeText}`
        : undefined;

      if (isUuid(room.id) && session?.user) {
        try {
          if (actionText === "수락") {
            await respondToPromise({
              promiseId: room.id,
              response: "accepted",
              proposalId: selectedProposal?.id,
              message: "좋아요, 이 일정으로 할게요!",
              eventCard: {
                kind: "accepted",
                tag: "수락",
                title:
                  message.eventCard.kind === "changeRequest"
                    ? "변경 요청 수락"
                    : "약속 수락",
                description: "내가 이 일정을 수락했어요",
                nextValue:
                  selectedProposalValue ??
                  message.eventCard.nextValue ??
                  `${room.dateTimeText} · ${room.placeText}`,
              },
            });
          }

          if (actionText === "거절") {
            await respondToPromise({
              promiseId: room.id,
              response: "declined",
              message: "이번 시간은 어려울 것 같아요.",
              eventCard: {
                kind: "declined",
                tag: "거절",
                title:
                  message.eventCard.kind === "changeRequest"
                    ? "변경 요청 거절"
                    : "제안 거절",
                description: "내가 이 일정을 거절했어요",
                currentValue:
                  selectedProposalValue ??
                  message.eventCard.nextValue ??
                  message.eventCard.currentValue ??
                  `${room.dateTimeText} · ${room.placeText}`,
              },
            });
          }

          if (actionText === "재제안" || actionText === "다시 제안") {
            await resuggestMessageRoomEvent(room, message.eventCard);
            return;
          }

          setIsMessageActionPanelOpen(false);
          await loadServerPromiseRooms();
          return;
        } catch {
          Alert.alert("응답 실패", "서버에 응답을 저장하지 못했어요.");
          return;
        }
      }

      clearMessageEventActions(room.id, message.id);

      if (actionText === "수락") {
        acceptMessageRoomEvent(room, message.eventCard);
        setIsMessageActionPanelOpen(false);
        return;
      }

      if (actionText === "거절") {
        declineMessageRoomEvent(room, message.eventCard);
        setIsMessageActionPanelOpen(false);
        return;
      }

      if (actionText === "재제안" || actionText === "다시 제안") {
        resuggestMessageRoomEvent(room, message.eventCard);
        setIsMessageActionPanelOpen(false);
      }
    },
    [
      acceptMessageRoomEvent,
      clearMessageEventActions,
      declineMessageRoomEvent,
      loadServerPromiseRooms,
      resuggestMessageRoomEvent,
      session?.user,
    ],
  );

  const sendKakaoPlusAction = useCallback(
    (room: MessageRoom, actionLabel: string) => {
      const actionMessageMap: Record<string, string> = {
        앨범: "앨범에서 사진을 보냈어요.",
        카메라: "사진을 촬영해 보냈어요.",
        일정: `${room.title} 일정을 공유했어요.`,
        위치: `${room.placeText} 위치를 공유했어요.`,
        투표: "투표를 만들었어요.",
        파일: "파일을 보냈어요.",
      };

      sendMessageRoomText(room, actionMessageMap[actionLabel] ?? `${actionLabel}을 보냈어요.`);
      setIsMessageActionPanelOpen(false);
    },
    [sendMessageRoomText],
  );

  const handleMessageRoomPlusPress = useCallback(() => {
    setIsMessageActionPanelOpen((prev) => !prev);
  }, []);

  const handleMessageRoomSendPress = useCallback(
    async (room: MessageRoom) => {
      const trimmed = messageDraft.trim();

      if (trimmed.length === 0) return;

      if (isUuid(room.id) && session?.user) {
        try {
          await sendPromiseMessage({
            promiseId: room.id,
            body: trimmed,
          });
          setMessageDraft("");
          await loadServerPromiseRooms();
          return;
        } catch {
          Alert.alert("메세지 전송 실패", "서버에 메세지를 보내지 못했어요.");
          return;
        }
      }

      sendMessageRoomText(room, trimmed);
      setMessageDraft("");
    },
    [loadServerPromiseRooms, messageDraft, sendMessageRoomText, session?.user],
  );

  const declineRespondPromise = useCallback(() => {
    setPromiseResponseStatus("declined");
    setTeamMeetingFlowStatus("coordinating");
    setMessageRooms((prev) =>
      prev.map((room) =>
        room.title === "프방 팀 회의"
          ? {
              ...room,
              status: "coordinating",
              statusText: "조율 중",
              responseText: room.responseText ?? "2/4명 응답 완료",
              latestPreview: "나: 이번 시간은 어려울 것 같아요.",
              latestTime: "방금",
            }
          : room,
      ),
    );
  }, []);

  const declineChangePromise = useCallback(() => {
    setChangeResponseStatus("declined");
    setWorkoutPromiseStatus("confirmed");
    setMessageRooms((prev) =>
      prev.map((room) =>
        room.title === "운동 약속"
          ? {
              ...room,
              status: "confirmed",
              statusText: "확정",
              responseText: undefined,
              latestPreview: "나: 변경 요청을 거절했어요.",
              latestTime: "방금",
            }
          : room,
      ),
    );
  }, []);

  const submitPromiseResuggest = useCallback(() => {
    const targetTitle = resuggestSource === "change" ? "운동 약속" : "프방 팀 회의";
    const dateTimeText = `${formatPromisePickerDateLabel(resuggestDate)} ${formatPromisePickerTimeLabel(resuggestTimeText)}`;
    const placeText = resuggestPlaceText.trim() || "장소 미정";
    const messageText = resuggestMessageText.trim() || "저는 다른 시간이 더 좋을 것 같아요.";
    const nowId = `${Date.now()}`;

    setMessageRooms((prev) =>
      prev.map((room) => {
        if (room.title !== targetTitle) return room;

        const currentValue = `${room.dateTimeText} · ${room.placeText}`;
        const nextValue = `${dateTimeText} · ${placeText}`;
        const nextMessages: MessageItem[] = [
          {
            id: `promise-resuggest-text-${nowId}`,
            sender: "me",
            senderName: "나",
            avatarText: "나",
            text: messageText,
            time: "방금",
          },
          {
            id: `promise-resuggest-event-${nowId}`,
            sender: "me",
            senderName: "나",
            avatarText: "나",
            time: "방금",
            eventCard: {
              id: `promise-resuggest-card-${nowId}`,
              kind: "resuggest",
              tag: "재제안",
              title: "일정 재제안",
              currentLabel: "기존 일정",
              currentValue,
              nextLabel: "새 제안",
              nextValue,
              primaryActionText: "응답 대기 중",
            },
          },
        ];

        return {
          ...room,
          status: "coordinating",
          statusText: "조율 중",
          responseText: getResetResponseTextForChange(room),
          dateTimeText,
          placeText,
          latestPreview: `나: ${messageText}`,
          latestTime: "방금",
          messages: [...room.messages, ...nextMessages],
        };
      }),
    );

    if (resuggestSource === "change") {
      setWorkoutPromiseStatus("changeRequested");
    } else {
      setTeamMeetingFlowStatus("coordinating");
    }

    setActivePromiseScreen("list");
  }, [resuggestSource, resuggestDate, resuggestTimeText, resuggestPlaceText, resuggestMessageText]);

  const addPromiseEventToHomeCalendar = useCallback(
    (event: CalendarEvent) => {
      const startDate = dateKeyToDateItem(event.startDateKey);
      const dateKeys = getDateKeysForCalendarEvent(event);

      setEvents((prev) => {
        const next = { ...prev };

        dateKeys.forEach((dateKey) => {
          const withoutDuplicate = (next[dateKey] ?? []).filter(
            (item) => item.id !== event.id,
          );

          next[dateKey] = [...withoutDuplicate, event].sort(
            sortCalendarEventsForDate(dateKey),
          );
        });

        return next;
      });

      setSelected(startDate);
      setOpenDateKey(event.startDateKey);
      eventAnim.stopAnimation();
      eventAnim.setValue(1);
    },
    [eventAnim],
  );

  const confirmRespondPromise = useCallback(() => {
    // 여러 명 약속은 내가 수락해도 남은 응답자가 있으면 아직 확정하지 않아요.
    // 확정 전에는 홈 캘린더에도 추가하지 않고, 약속 탭에서는 조율 중 카드로 이동시켜요.
    setPromiseResponseStatus("accepted");
    setTeamMeetingFlowStatus("coordinating");
    setActivePromiseScreen("list");

    appendMessageRoomEvent({
      room: {
        id: "room-team",
        roomKey: "프방 팀 회의__jihwoo_minjun_seoyeon",
        title: "프방 팀 회의",
        participantsText: "민준 외 3명",
        avatarText: "팀",
        status: "coordinating",
        statusText: "조율 중",
        responseText: "3/4명 응답 완료",
        dateTimeText: "5.21 (수) 오후 3:00",
        placeText: "온라인",
        latestPreview: "나: 가능합니다!",
        latestTime: "방금",
        messages: [],
      },
      sender: "me",
      senderName: "나",
      avatarText: "나",
      text: "가능합니다!",
      eventCard: {
        id: `team-accept-${Date.now()}`,
        kind: "accepted",
        tag: "수락",
        title: "약속 수락",
        description: "내가 약속을 수락했어요",
        nextValue: "5.21 (수) 오후 3:00 · 온라인",
      },
    });
  }, [appendMessageRoomEvent]);

  const confirmChangePromise = useCallback(() => {
    const year = today.getFullYear();
    const dateKey = makeDateKey(year, 4, 18);

    setChangeResponseStatus("accepted");
    setWorkoutPromiseStatus("confirmed");
    setMessageRooms((prev) =>
      prev.map((room) =>
        room.title === "운동 약속"
          ? {
              ...room,
              status: "confirmed",
              statusText: "확정",
              responseText: undefined,
              dateTimeText: "5.18 (일) 오후 1:00",
              placeText: "한강공원",
              latestPreview: "나: 변경 요청을 수락했어요.",
              latestTime: "방금",
            }
          : room,
      ),
    );
    setConfirmedPromiseKind("change");
    addPromiseEventToHomeCalendar({
      id: "promise-confirmed-workout",
      title: "운동 약속",
      startDateKey: dateKey,
      endDateKey: dateKey,
      allDay: false,
      time: "13:00~14:00",
      visibility: "맞팔로워",
    });
    setActivePromiseScreen("confirmed");

    appendMessageRoomEvent({
      room: {
        id: "room-workout",
        roomKey: "운동 약속__me_seoyeon",
        title: "운동 약속",
        participantsText: "박서연, 나",
        avatarText: "동",
        status: "confirmed",
        statusText: "확정",
        dateTimeText: "5.18 (일) 오후 1:00",
        placeText: "한강공원",
        latestPreview: "나: 좋아, 오후 1시로 하자!",
        latestTime: "방금",
        messages: [],
      },
      sender: "me",
      senderName: "나",
      avatarText: "나",
      text: "좋아, 오후 1시로 하자!",
      eventCard: {
        id: `workout-change-accept-${Date.now()}`,
        kind: "accepted",
        tag: "수락",
        title: "변경 요청 수락",
        description: "내가 일정 변경을 수락했어요",
        nextValue: "5.18 (일) 오후 1:00 · 한강공원",
      },
    });
  }, [addPromiseEventToHomeCalendar, appendMessageRoomEvent, today]);

  const openResuggestScreen = useCallback((source: "respond" | "change") => {
    setResuggestSource(source);
    setActiveResuggestPicker(null);
    setIsResuggestMonthPickerOpen(false);

    if (source === "change") {
      const nextDate = { year: today.getFullYear(), month: 4, date: 18 };
      setResuggestDate(nextDate);
      setResuggestPickerMonth({ ...nextDate, date: 1 });
      setResuggestTimeText("15:00");
      setResuggestPlaceText("한강공원");
      setResuggestMessageText("오후 1시는 어렵고, 오후 3시는 가능합니다.");
    } else {
      const nextDate = { year: today.getFullYear(), month: 4, date: 21 };
      setResuggestDate(nextDate);
      setResuggestPickerMonth({ ...nextDate, date: 1 });
      setResuggestTimeText("17:00");
      setResuggestPlaceText("온라인");
      setResuggestMessageText("오후 3시는 어렵고, 오후 5시는 가능합니다.");
    }

    setActivePromiseScreen("resuggest");
  }, [today]);

  const openCreatePromiseFlow = useCallback(() => {
    setPromiseCreateStep("people");
    setSelectedPromisePeople([]);
    setPromisePeopleSearchText("");
    setSelectedPromiseType("meeting");
    setPromiseTitle("");
    setSelectedPromiseDateRange("최대한 빨리");
    setSelectedPromiseTimeRange("아무 때나");
    setSelectedPromiseDuration("1시간");
    setSelectedPromisePlaceOption("아직 미정");
    setCustomPromisePlaceText("서울대입구 근처");
    setPromiseInlinePicker(null);
    setSelectedPromiseCandidateId("candidate-1");
    setSelectedPromiseCandidateIds(["candidate-1"]);
    setPromiseInviteMessage("이 시간 다들 가능해 보여서 제안합니다!");
    setPromiseDeadlineDate(addDaysToDateItem({ year: today.getFullYear(), month: today.getMonth(), date: today.getDate() }, 2));
    setPromiseDeadlineTime("18:00");
    setActivePromiseScreen("create");
  }, [today]);

  const openLightningPromiseFlow = useCallback(() => {
    setLightningTitle("1시간 뒤 헬스 갈 사람?");
    setLightningCategory("운동");
    setLightningCustomCategory("");
    setLightningTimeText("1시간 뒤");
    setLightningPlaceText("OO헬스장");
    setLightningCapacity(2);
    setLightningVisibility("친구 전체");
    setLightningConfirmMode("선착순 자동 확정");
    setLightningMessage("가볍게 같이 할 사람?");
    setSelectedLightningGroupIds(
      lightningGroups[0]?.id ? [lightningGroups[0].id] : [],
    );
    setSelectedLightningTags(["운동"]);
    setActivePromiseScreen("lightning");
  }, [lightningGroups]);

  const closeCreatePromiseFlow = useCallback(() => {
    setPromiseCreateStep("people");
    setActivePromiseScreen("list");
  }, []);

  const goNextPromiseCreateStep = useCallback(async () => {
    const stepOrder: PromiseCreateStep[] = [
      "people",
      "type",
      "when",
      "place",
      "finding",
      "candidates",
      "message",
      "sent",
    ];

    const currentIndex = stepOrder.indexOf(promiseCreateStep);
    const nextStep = stepOrder[Math.min(stepOrder.length - 1, currentIndex + 1)];

    if (promiseCreateStep === "people" && selectedPromisePeople.length === 0) {
      Alert.alert("친구 선택 필요", "약속을 제안할 친구를 한 명 이상 선택해주세요.");
      return;
    }

    if (promiseCreateStep === "type" && promiseTitle.trim().length === 0) {
      setPromiseTitle("새 약속");
    }

    if (promiseCreateStep === "place") {
      setPromiseCreateStep("finding");

      try {
        const candidates = await buildRemotePromiseRecommendations();
        setServerRecommendedPromiseCandidates(candidates);
        setSelectedPromiseCandidateId(candidates[0]?.id ?? "candidate-1");
        setSelectedPromiseCandidateIds([candidates[0]?.id ?? "candidate-1"]);
      } catch {
        setServerRecommendedPromiseCandidates(fallbackPromiseCandidateTimes);
        setSelectedPromiseCandidateIds(["candidate-1"]);
        Alert.alert(
          "추천 실패",
          "친구들의 일정을 비교하지 못해 기본 후보를 보여드릴게요.",
        );
      }

      setTimeout(() => {
        setPromiseCreateStep("candidates");
      }, 500);

      return;
    }

    setPromiseCreateStep(nextStep);
  }, [
    buildRemotePromiseRecommendations,
    fallbackPromiseCandidateTimes,
    promiseCreateStep,
    promiseTitle,
    selectedPromisePeople.length,
  ]);

  const goPrevPromiseCreateStep = useCallback(() => {
    const stepOrder: PromiseCreateStep[] = [
      "people",
      "type",
      "when",
      "place",
      "finding",
      "candidates",
      "message",
      "sent",
    ];

    const currentIndex = stepOrder.indexOf(promiseCreateStep);

    if (currentIndex <= 0 || promiseCreateStep === "finding") {
      closeCreatePromiseFlow();
      return;
    }

    setPromiseCreateStep(stepOrder[currentIndex - 1]);
  }, [closeCreatePromiseFlow, promiseCreateStep]);

  const togglePromisePerson = useCallback((personId: string) => {
    setSelectedPromisePeople((prev) => {
      if (prev.includes(personId)) {
        return prev.filter((id) => id !== personId);
      }

      return [...prev, personId];
    });
  }, []);

  const togglePromiseCandidate = useCallback((candidateId: string) => {
    setSelectedPromiseCandidateId(candidateId);
    setSelectedPromiseCandidateIds((prev) =>
      prev.includes(candidateId)
        ? prev.length <= 1
          ? prev
          : prev.filter((id) => id !== candidateId)
        : [...prev, candidateId],
    );
  }, []);

  const createLightningPromise = useCallback(() => {
    if (!session?.user) {
      Alert.alert("로그인 필요", "번개를 만들려면 먼저 로그인해주세요.");
      return;
    }

    const title = lightningTitle.trim();

    if (title.length === 0) {
      Alert.alert("제목 필요", "번개 제목을 입력해주세요.");
      return;
    }

    const category =
      lightningCategory === "직접 입력"
        ? lightningCustomCategory.trim() || "번개"
        : lightningCategory;
    const { startAt, endAt } = getLightningDateTimeFromOption(lightningTimeText);

    if (lightningVisibility === "관심사 태그" && selectedLightningTags.length === 0) {
      Alert.alert("태그 필요", "관심사 태그를 하나 이상 선택해주세요.");
      return;
    }

    const createRemote = async () => {
      let groupIds = selectedLightningGroupIds;
      let visibility = getLightningVisibilityValue(lightningVisibility);

      if (lightningVisibility === "선택한 그룹" && groupIds.length === 0) {
        const friendIds = profileFriends
          .filter((friend) => friend.status === "accepted" && isUuid(friend.id))
          .map((friend) => friend.id);

        if (friendIds.length > 0) {
          const group = await createLightningGroup({
            name: "친구 전체",
            memberIds: friendIds,
          });
          groupIds = [group.id];
          await loadLightningGroups();
        } else {
          visibility = "friends";
        }
      }

      return createRemoteLightningPromise({
        title,
        category,
        startAt,
        endAt,
        placeText: lightningPlaceText.trim() || "장소 미정",
        capacity: lightningCapacity,
        visibility,
        confirmMode: getLightningConfirmModeValue(lightningConfirmMode),
        message: lightningMessage.trim(),
        groupIds,
        tagNames:
          lightningVisibility === "관심사 태그" ? selectedLightningTags : [],
      });
    };

    createRemote()
      .then(() => {
        setActivePromiseScreen("list");
        return loadServerLightningPromises();
      })
      .catch((error) => {
        Alert.alert(
          "번개 생성 실패",
          error instanceof Error ? error.message : "번개를 만들지 못했어요.",
        );
      });
  }, [
    loadLightningGroups,
    loadServerLightningPromises,
    lightningCapacity,
    lightningCategory,
    lightningConfirmMode,
    lightningCustomCategory,
    lightningMessage,
    lightningPlaceText,
    lightningTimeText,
    lightningTitle,
    lightningVisibility,
    profileFriends,
    selectedLightningGroupIds,
    selectedLightningTags,
    session?.user,
  ]);

  const toggleLightningGroup = useCallback((groupId: string) => {
    setSelectedLightningGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId],
    );
  }, []);

  const toggleLightningTag = useCallback((tag: string) => {
    setSelectedLightningTags((prev) =>
      prev.includes(tag)
        ? prev.filter((item) => item !== tag)
        : [...prev, tag],
    );
  }, []);

  const joinLightningPromise = useCallback((lightningId: string) => {
    joinRemoteLightningPromise(lightningId)
      .then(() => loadServerLightningPromises())
      .catch((error) => {
        Alert.alert(
          "참여 실패",
          error instanceof Error ? error.message : "번개에 참여하지 못했어요.",
        );
      });
  }, [loadServerLightningPromises]);

  const toggleLightningInterest = useCallback((lightningId: string) => {
    expressLightningInterest(lightningId)
      .then(() => loadServerLightningPromises())
      .catch(() => {
        Alert.alert("관심 표시 실패", "관심 표시를 저장하지 못했어요.");
      });
  }, [loadServerLightningPromises]);

  const approveLightningRequest = useCallback(
    (lightningId: string, participantUserId: string) => {
      approveLightningParticipant(lightningId, participantUserId)
        .then(() => loadServerLightningPromises())
        .catch(() => {
          Alert.alert("승인 실패", "번개 참여 요청을 승인하지 못했어요.");
        });
    },
    [loadServerLightningPromises],
  );

  const declineLightningRequest = useCallback(
    (lightningId: string, participantUserId: string) => {
      declineLightningParticipant(lightningId, participantUserId)
        .then(() => loadServerLightningPromises())
        .catch(() => {
          Alert.alert("거절 실패", "번개 참여 요청을 거절하지 못했어요.");
        });
    },
    [loadServerLightningPromises],
  );

  const sendCreatedPromise = useCallback(async () => {
    const nowId = `${Date.now()}`;
    const participantNames = selectedPromisePeopleObjects.map(
      (person) => person.name,
    );
    const roomKey = makeMessageRoomKey(promiseTitle, selectedPromisePeople);
    const selectedCandidate = selectedPromiseCandidate;
    const placeText = getPlaceText(
      selectedPromisePlaceOption,
      customPromisePlaceText,
    );
    const dateTimeText = `${selectedCandidate.date} ${selectedCandidate.time}`;
    const messageText =
      promiseInviteMessage.trim() || "이 시간으로 약속 제안합니다!";
    const participantsText =
      participantNames.length > 0
        ? `${participantNames.join(", ")} 외 1명`
        : "나 외 1명";

    const remoteParticipantIds = selectedPromisePeople.filter(isUuid);

    if (!session?.user) {
      Alert.alert("로그인 필요", "약속을 만들려면 먼저 소셜 로그인으로 Gati에 들어와 주세요.");
      return;
    }

    if (remoteParticipantIds.length === 0) {
      Alert.alert("친구 선택 필요", "약속을 제안할 친구를 한 명 이상 선택해주세요.");
      return;
    }

    if (session?.user && remoteParticipantIds.length > 0) {
      try {
        const primaryCandidate = selectedPromiseCandidates[0] ?? selectedCandidate;
        const { startAt, endAt } = getPromiseCandidateDateTime(
          primaryCandidate,
          today.getFullYear(),
        );

        const createdPromise = await createPromise({
          title: promiseTitle.trim() || "새 약속",
          participantIds: remoteParticipantIds,
          startAt,
          endAt,
          proposals: selectedPromiseCandidates.map((candidate) => ({
            ...getPromiseCandidateDateTime(candidate, today.getFullYear()),
            placeText,
            note: candidate.reason,
          })),
          placeText,
          note: messageText,
          responseDeadlineAt: getDateTimeValue(
            promiseDeadlineDate,
            promiseDeadlineTime,
          )
            ? new Date(getDateTimeValue(promiseDeadlineDate, promiseDeadlineTime))
            : null,
        });
        setHasCreatedAIPromise(true);
        setTeamMeetingFlowStatus("coordinating");
        setActiveProgressPromise("team");
        setPromiseCreateStep("sent");
        setUnreadPromiseRoomIds((prev) =>
          prev.includes(createdPromise.promise.id)
            ? prev
            : [...prev, createdPromise.promise.id],
        );
        recentLocalPromiseNotificationIdsRef.current[createdPromise.promise.id] =
          Date.now();
        Alert.alert("새 약속 알림", "약속 제안을 보냈어요.");
        await loadServerPromiseRooms();
        return;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "서버에 약속 제안을 보내지 못했어요.";
        Alert.alert("약속 전송 실패", message);
        return;
      }
    }

    const nextRoom: MessageRoom = {
      id: `room-created-${nowId}`,
      roomKey,
      title: promiseTitle,
      participantsText,
      avatarText: promiseTitle.slice(0, 1),
      status: "coordinating",
      statusText: "조율 중",
      responseText: `1/${selectedPromisePeopleObjects.length + 1}명 응답 완료`,
      dateTimeText,
      placeText,
      latestPreview: `나: ${messageText}`,
      latestTime: "방금",
      messages: [],
    };

    const nextMessages: MessageItem[] = [
      {
        id: `message-created-text-${nowId}`,
        sender: "me",
        senderName: "나",
        avatarText: "나",
        text: messageText,
        time: "방금",
      },
      {
        id: `message-created-event-${nowId}`,
        sender: "me",
        senderName: "나",
        avatarText: "나",
        time: "방금",
        eventCard: {
          id: `proposal-card-${nowId}`,
          kind: "proposal",
          tag: "제안",
          title: "약속 제안",
          description: "새 약속을 제안했어요",
          nextLabel: "제안 일정",
          nextValue: `${dateTimeText} · ${placeText}`,
          primaryActionText: "응답 대기 중",
        },
      },
    ];

    setHasCreatedAIPromise(true);
    setTeamMeetingFlowStatus("coordinating");
    setActiveProgressPromise("team");
    setPromiseCreateStep("sent");

    upsertMessageRoom(nextRoom, nextMessages);
  }, [
    customPromisePlaceText,
    loadServerPromiseRooms,
    promiseDeadlineDate,
    promiseDeadlineTime,
    promiseInviteMessage,
    promiseTitle,
    session?.user,
    selectedPromiseCandidate,
    selectedPromiseCandidates,
    selectedPromisePeople,
    selectedPromisePeopleObjects,
    selectedPromisePlaceOption,
    today,
    upsertMessageRoom,
  ]);

  useEffect(() => {
    if (!isAddEventOpen) return;

    addEventScreenAnim.setValue(0);
    Animated.timing(addEventScreenAnim, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [addEventScreenAnim, isAddEventOpen]);

  const convertAppleEventsToCalendarEvents = useCallback(
    (appleEvents: DeviceCalendar.Event[]) => {
      const next: Record<string, CalendarEvent[]> = {};

      appleEvents.forEach((appleEvent) => {
        const rawStart = new Date(
          appleEvent.startDate as Date | string | number,
        );
        const rawEnd = new Date(appleEvent.endDate as Date | string | number);

        if (Number.isNaN(rawStart.getTime()) || Number.isNaN(rawEnd.getTime()))
          return;

        const allDay = Boolean(appleEvent.allDay);
        const adjustedEnd =
          allDay && rawEnd.getTime() > rawStart.getTime()
            ? new Date(rawEnd.getTime() - DAY_MS)
            : rawEnd;

        const startDate: DateItem = {
          year: rawStart.getFullYear(),
          month: rawStart.getMonth(),
          date: rawStart.getDate(),
        };
        const endDate: DateItem = {
          year: adjustedEnd.getFullYear(),
          month: adjustedEnd.getMonth(),
          date: adjustedEnd.getDate(),
        };

        const event: CalendarEvent = {
          id: `apple-${appleEvent.id}`,
          externalCalendarId: appleEvent.calendarId,
          title: appleEvent.title?.trim() || "제목 없음",
          startDateKey: makeDateKeyFromItem(startDate),
          endDateKey: makeDateKeyFromItem(endDate),
          allDay,
          externalEventId: appleEvent.id,
          time: allDay
            ? undefined
            : `${formatTimeLabel(rawStart.getHours(), rawStart.getMinutes())}~${formatTimeLabel(rawEnd.getHours(), rawEnd.getMinutes())}`,
          visibility: "전체공개",
        };

        getDateKeysForCalendarEvent(event).forEach((dateKey) => {
          next[dateKey] = [...(next[dateKey] ?? []), event].sort(
            sortCalendarEventsForDate(dateKey),
          );
        });
      });

      return next;
    },
    [],
  );

  const convertRemoteEventsToCalendarEvents = useCallback(
    (remoteEvents: Awaited<ReturnType<typeof listMyEvents>>) => {
      const next: Record<string, CalendarEvent[]> = {};

      remoteEvents.forEach((remoteEvent) => {
        const rawStart = new Date(remoteEvent.start_at);
        const rawEnd = new Date(remoteEvent.end_at);

        if (Number.isNaN(rawStart.getTime()) || Number.isNaN(rawEnd.getTime()))
          return;

        const startDate: DateItem = {
          year: rawStart.getFullYear(),
          month: rawStart.getMonth(),
          date: rawStart.getDate(),
        };
        const endDate: DateItem = {
          year: rawEnd.getFullYear(),
          month: rawEnd.getMonth(),
          date: rawEnd.getDate(),
        };

        const event: CalendarEvent = {
          id: remoteEvent.id,
          externalCalendarId: GATI_EVENT_SOURCE,
          title: remoteEvent.title,
          startDateKey: makeDateKeyFromItem(startDate),
          endDateKey: makeDateKeyFromItem(endDate),
          allDay: remoteEvent.all_day,
          time: remoteEvent.all_day
            ? undefined
            : `${formatTimeLabel(rawStart.getHours(), rawStart.getMinutes())}~${formatTimeLabel(rawEnd.getHours(), rawEnd.getMinutes())}`,
          visibility: eventVisibilityByRemoteVisibility[remoteEvent.visibility],
          externalEventId: remoteEvent.external_event_id,
          appleCalendarId: remoteEvent.external_calendar_id,
          appleEventId: remoteEvent.external_event_id,
          lightningId: remoteEvent.lightning_id,
          googleCalendarId: remoteEvent.google_calendar_id,
          googleEventId: remoteEvent.google_event_id,
        };

        getDateKeysForCalendarEvent(event).forEach((dateKey) => {
          next[dateKey] = [...(next[dateKey] ?? []), event].sort(
            sortCalendarEventsForDate(dateKey),
          );
        });
      });

      return next;
    },
    [],
  );

  const loadServerEvents = useCallback(async () => {
    if (!session?.user) return;

    const rangeStart = new Date(
      today.getFullYear() - 1,
      today.getMonth(),
      1,
      0,
      0,
      0,
    );
    const rangeEnd = new Date(
      today.getFullYear() + 1,
      today.getMonth() + 1,
      0,
      23,
      59,
      59,
    );

    const remoteEvents = await listMyEvents(rangeStart, rangeEnd);
    const convertedEvents = convertRemoteEventsToCalendarEvents(remoteEvents);

    setEvents((prev) => {
      const next: Record<string, CalendarEvent[]> = {};

      Object.entries(prev).forEach(([dateKey, dateEvents]) => {
        const nonRemoteEvents = dateEvents.filter(
          (event) => event.externalCalendarId !== GATI_EVENT_SOURCE,
        );

        if (nonRemoteEvents.length > 0) {
          next[dateKey] = nonRemoteEvents;
        }
      });

      Object.entries(convertedEvents).forEach(([dateKey, dateEvents]) => {
        next[dateKey] = [...(next[dateKey] ?? []), ...dateEvents].sort(
          sortCalendarEventsForDate(dateKey),
        );
      });

      return next;
    });
  }, [convertRemoteEventsToCalendarEvents, session?.user, today]);

  useEffect(() => {
    loadServerEvents().catch(() => {
      if (session?.user) {
        Alert.alert("일정 동기화 실패", "서버 일정을 불러오지 못했어요.");
      }
    });
  }, [loadServerEvents, session?.user]);

  useEffect(() => {
    if (!session?.user) return;

    const channel = supabase
      .channel(`gati-events-sync:${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        () => {
          loadServerEvents().catch(() => undefined);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadServerEvents, session?.user]);

  const loadAppleCalendarEvents = useCallback(async ({
    focusFirstEvent = false,
    silent = false,
  }: {
    focusFirstEvent?: boolean;
    silent?: boolean;
  } = {}) => {
    try {
      const isAvailable = await DeviceCalendar.isAvailableAsync();

      if (!isAvailable) {
        if (!silent) {
          Alert.alert(
            "캘린더 연동 불가",
            "이 기기에서는 Apple 캘린더를 불러올 수 없어요.",
          );
        }
        return;
      }

      const fullAccessRequester = (
        DeviceCalendar as unknown as {
          requestFullAccessToEventsAsync?: () => Promise<{ status: string }>;
        }
      ).requestFullAccessToEventsAsync;

      const permission =
        typeof fullAccessRequester === "function"
          ? await fullAccessRequester()
          : await DeviceCalendar.requestCalendarPermissionsAsync();

      if (permission.status !== "granted") {
        if (!silent) {
          Alert.alert(
            "권한 필요",
            "Apple 캘린더를 불러오려면 캘린더 접근 권한이 필요해요.",
          );
        }
        return;
      }

      const calendars = await DeviceCalendar.getCalendarsAsync(
        DeviceCalendar.EntityTypes.EVENT,
      );
      const calendarIds = calendars
        .map((calendar) => calendar.id)
        .filter((id): id is string => Boolean(id));

      if (calendarIds.length === 0) {
        if (!silent) {
          Alert.alert("연동 완료", "불러올 수 있는 Apple 캘린더가 없어요.");
        }
        return;
      }

      // iOS 캘린더는 너무 긴 기간을 한 번에 요청하면 일정이 누락되는 경우가 있어서
      // 우선 현재 화면 기준 앞뒤 1년씩만 안정적으로 불러와요.
      const rangeStart = new Date(
        today.getFullYear() - 1,
        today.getMonth(),
        1,
        0,
        0,
        0,
      );
      const rangeEnd = new Date(
        today.getFullYear() + 1,
        today.getMonth() + 1,
        0,
        23,
        59,
        59,
      );

      const appleEvents = await DeviceCalendar.getEventsAsync(
        calendarIds,
        rangeStart,
        rangeEnd,
      );
      const convertedEvents = convertAppleEventsToCalendarEvents(appleEvents);

      setEvents((prev) => {
        const next: Record<string, CalendarEvent[]> = {};

        Object.entries(prev).forEach(([dateKey, dateEvents]) => {
          const nonAppleEvents = dateEvents.filter(
            (event) => !event.id.startsWith("apple-"),
          );

          if (nonAppleEvents.length > 0) {
            next[dateKey] = nonAppleEvents;
          }
        });

        Object.entries(convertedEvents).forEach(([dateKey, dateEvents]) => {
          next[dateKey] = [...(next[dateKey] ?? []), ...dateEvents].sort(
            sortCalendarEventsForDate(dateKey),
          );
        });

        return next;
      });

      const sortedAppleEvents = [...appleEvents].sort((a, b) => {
        const aTime = new Date(a.startDate as Date | string | number).getTime();
        const bTime = new Date(b.startDate as Date | string | number).getTime();
        return aTime - bTime;
      });

      const firstUpcomingEvent =
        sortedAppleEvents.find((event) => {
          const eventTime = new Date(
            event.startDate as Date | string | number,
          ).getTime();
          return (
            eventTime >=
            new Date(
              today.getFullYear(),
              today.getMonth(),
              today.getDate(),
            ).getTime()
          );
        }) ?? sortedAppleEvents[0];

      if (focusFirstEvent && firstUpcomingEvent) {
        const firstDate = new Date(
          firstUpcomingEvent.startDate as Date | string | number,
        );
        const firstDateItem = {
          year: firstDate.getFullYear(),
          month: firstDate.getMonth(),
          date: firstDate.getDate(),
        };
        const firstDateKey = makeDateKeyFromItem(firstDateItem);

        setSelected(firstDateItem);
        setOpenDateKey(firstDateKey);
        setVisibleMonth({
          year: firstDateItem.year,
          month: firstDateItem.month,
        });

        requestAnimationFrame(() => {
          const targetIndex = weeksByIndex.findIndex((week) =>
            week.some(
              (day) =>
                day.year === firstDateItem.year &&
                day.month === firstDateItem.month &&
                day.date === firstDateItem.date,
            ),
          );

          if (targetIndex >= 0) {
            flatListRef.current?.scrollToIndex({
              index: targetIndex,
              animated: false,
              viewPosition: 0,
            });
          }
        });
      }

      if (!silent) {
        Alert.alert(
          "연동 완료",
          appleEvents.length > 0
            ? `Apple 캘린더 일정 ${appleEvents.length}개를 불러왔어요.`
            : "Apple 캘린더에서 불러온 일정이 없어요. iPhone 기본 캘린더 앱에 일정이 있는지 확인해줘요.",
        );
      }
    } catch {
      if (!silent) {
        Alert.alert(
          "캘린더 연동 실패",
          "Apple 캘린더를 불러오는 중 문제가 생겼어요.",
        );
      }
    }
  }, [convertAppleEventsToCalendarEvents, today, weeksByIndex]);

  useEffect(() => {
    loadAppleCalendarEvents({ silent: true }).catch(() => undefined);
  }, [loadAppleCalendarEvents]);

  const addEventPickerYears = useMemo(
    () =>
      Array.from(
        { length: YEAR_RANGE },
        (_, i) => today.getFullYear() - CENTER_YEAR_INDEX + i,
      ),
    [today],
  );
  const addEventPickerMonths = useMemo(
    () => Array.from({ length: 12 }, (_, i) => i),
    [],
  );
  const addEventRepeatIntervalOptions = useMemo(
    () =>
      Array.from(
        { length: getRepeatIntervalMax(newEventRepeatUnit) },
        (_, index) => index + 1,
      ),
    [newEventRepeatUnit],
  );
  const [isAddEventMonthPickerOpen, setIsAddEventMonthPickerOpen] =
    useState(false);

  const openWeekExtraHeight = useMemo(() => {
    if (openDateKey === null) return 0;

    const selectedEvents = [...(events[openDateKey] ?? [])].sort(
      sortCalendarEventsForDate(openDateKey),
    );

    if (selectedEvents.length === 0) {
      return EVENT_ROW_HEIGHT + 24;
    }

    const allDayEvents =
      openDateKey !== null
        ? selectedEvents.filter((event) =>
            shouldShowAsAllDayOnDate(event, openDateKey),
          )
        : [];

    const timedEvents =
      openDateKey !== null
        ? selectedEvents.filter(
            (event) => !shouldShowAsAllDayOnDate(event, openDateKey),
          )
        : [];

    const allDayHeight =
      allDayEvents.length > 0
        ? ALL_DAY_HEADER_HEIGHT + allDayEvents.length * ALL_DAY_EVENT_HEIGHT
        : 0;

    const timelinePoints = getTimelinePoints(timedEvents, openDateKey);

    const timedHeight =
      timedEvents.length > 0
        ? timelinePoints.length * TIME_SEGMENT_HEIGHT + TIME_SEGMENT_HEIGHT / 2
        : 0;

    return allDayHeight + timedHeight + 24;
  }, [openDateKey, events]);

  const openWeekIndex = useMemo(() => {
    if (openDateKey === null) return -1;

    for (let i = 0; i < weeksByIndex.length; i++) {
      const week = weeksByIndex[i];

      if (
        week.some(
          (day) => makeDateKey(day.year, day.month, day.date) === openDateKey,
        )
      ) {
        return i;
      }
    }

    return -1;
  }, [openDateKey, weeksByIndex]);

  const updateVisibleMonth = useCallback(
    (offsetY: number) => {
      if (listHeight === 0) return;

      const getLogicalY = (rawY: number) => {
        if (openWeekIndex === -1) return rawY;

        const openWeekStart = openWeekIndex * WEEK_HEIGHT;
        const openWeekEnd = openWeekStart + WEEK_HEIGHT + openWeekExtraHeight;

        if (rawY > openWeekEnd) {
          return rawY - openWeekExtraHeight;
        }

        if (rawY >= openWeekStart) {
          return openWeekStart + WEEK_HEIGHT / 2;
        }

        return rawY;
      };
      const startIndex = Math.max(
        0,
        Math.min(
          weeksByIndex.length - 1,
          Math.floor(getLogicalY(offsetY) / WEEK_HEIGHT),
        ),
      );
      const endIndex = Math.max(
        startIndex,
        Math.min(
          weeksByIndex.length - 1,
          Math.floor(getLogicalY(offsetY + listHeight) / WEEK_HEIGHT),
        ),
      );
      const centerIndex = Math.max(
        startIndex,
        Math.min(
          endIndex,
          Math.floor(getLogicalY(offsetY + listHeight * 0.5) / WEEK_HEIGHT),
        ),
      );
      const monthScores = new Map<
        string,
        { year: number; month: number; score: number }
      >();

      for (let index = startIndex; index <= endIndex; index += 1) {
        weeksByIndex[index].forEach((day) => {
          const key = `${day.year}-${day.month}`;
          const current = monthScores.get(key);

          if (current) current.score += 1;
          else {
            monthScores.set(key, {
              year: day.year,
              month: day.month,
              score: 1,
            });
          }
        });
      }

      const centerDay = weeksByIndex[centerIndex]?.[3];
      const centerKey = centerDay ? `${centerDay.year}-${centerDay.month}` : "";
      const bestMonth = Array.from(monthScores.values()).sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;

        const aIsCenter = `${a.year}-${a.month}` === centerKey ? 1 : 0;
        const bIsCenter = `${b.year}-${b.month}` === centerKey ? 1 : 0;
        if (bIsCenter !== aIsCenter) return bIsCenter - aIsCenter;

        return a.year === b.year ? a.month - b.month : a.year - b.year;
      })[0];

      if (!bestMonth) return;

      const nextKey = `${bestMonth.year}-${bestMonth.month}`;

      if (nextKey !== visibleMonthKeyRef.current) {
        visibleMonthKeyRef.current = nextKey;

        setVisibleMonth({
          year: bestMonth.year,
          month: bestMonth.month,
        });
      }
    },
    [listHeight, openWeekIndex, openWeekExtraHeight, weeksByIndex],
  );

  const scrollToMonth = useCallback(
    (year: number, month: number) => {
      const targetIndex = weeksByIndex.findIndex((week) =>
        week.some((day) => day.year === year && day.month === month),
      );

      if (targetIndex === -1) return;

      flatListRef.current?.scrollToIndex({
        index: targetIndex,
        animated: true,
        viewPosition: 0,
      });

      visibleMonthKeyRef.current = `${year}-${month}`;

      setVisibleMonth({
        year,
        month,
      });

      if (isInitialMount.current) {
        isInitialMount.current = false;
      }
    },
    [weeksByIndex],
  );

  const openAddEventModal = useCallback(() => {
    const targetDate = selected ?? {
      year: today.getFullYear(),
      month: today.getMonth(),
      date: today.getDate(),
    };

    setSelected(targetDate);
    setNewEventStartDate(targetDate);
    setNewEventEndDate(targetDate);
    setAddEventPickerMonth({
      year: targetDate.year,
      month: targetDate.month,
      date: 1,
    });
    setNewEventAllDay(false);
    setAddEventError("");
    setNewEventTitle("");
    setNewEventStart("01:00");
    setNewEventEnd("02:00");
    setNewEventRepeatPreset("X");
    setNewEventRepeatUnit("일");
    setNewEventRepeatInterval(1);
    setNewEventRepeatWeekdays([
      new Date(targetDate.year, targetDate.month, targetDate.date).getDay(),
    ]);
    setNewEventRepeatMonthDay(`${targetDate.date}일`);
    setNewEventVisibility("전체공개");
    setEditingEventId(null);
    setActiveAddEventPicker(null);
    setIsAddEventMonthPickerOpen(false);
    runSmoothLayoutAnimation();
    setIsAddEventOpen(true);
  }, [selected, today]);

  const ensureGatiAppleCalendar = useCallback(async () => {
    if (Platform.OS === "web") return null;

    const permission = await DeviceCalendar.requestCalendarPermissionsAsync();
    if (permission.status !== "granted") return null;

    const calendars = await DeviceCalendar.getCalendarsAsync(
      DeviceCalendar.EntityTypes.EVENT,
    );
    const existingCalendar = calendars.find(
      (calendar) => calendar.title === "Gati" && calendar.allowsModifications,
    );

    if (existingCalendar?.id) return existingCalendar.id;

    const defaultCalendar = await DeviceCalendar.getDefaultCalendarAsync();
    const source =
      Platform.OS === "ios"
        ? defaultCalendar.source
        : {
            isLocalAccount: true,
            name: "Gati",
            type: DeviceCalendar.SourceType.LOCAL,
          };

    return DeviceCalendar.createCalendarAsync({
      title: "Gati",
      color: "#8b5cff",
      entityType: DeviceCalendar.EntityTypes.EVENT,
      source,
      sourceId: defaultCalendar.source?.id,
      name: "Gati",
      ownerAccount: "Gati",
      accessLevel: DeviceCalendar.CalendarAccessLevel.OWNER,
    });
  }, []);

  const writeEventToAppleCalendar = useCallback(
    async (
      event: CalendarEvent,
      previous?: CalendarEvent,
    ): Promise<{ calendarId: string | null; eventId: string | null }> => {
      if (event.repeat || event.id.startsWith("apple-")) {
        return {
          calendarId: previous?.appleCalendarId ?? null,
          eventId: previous?.appleEventId ?? null,
        };
      }

      const calendarId = previous?.appleCalendarId ?? (await ensureGatiAppleCalendar());
      if (!calendarId) return { calendarId: null, eventId: null };

      const eventDetails = {
        title: event.title,
        startDate: getCalendarEventStartDateTime(event),
        endDate: getCalendarEventEndDateTime(event),
        allDay: event.allDay,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };

      if (previous?.appleEventId) {
        await DeviceCalendar.updateEventAsync(previous.appleEventId, eventDetails);
        return { calendarId, eventId: previous.appleEventId };
      }

      const eventId = await DeviceCalendar.createEventAsync(calendarId, eventDetails);
      return { calendarId, eventId };
    },
    [ensureGatiAppleCalendar],
  );

  const getGoogleCalendarAccessToken = useCallback(() => {
    const token = (session as { provider_token?: string | null } | null)
      ?.provider_token;

    return token ?? null;
  }, [session]);

  const writeEventToGoogleCalendar = useCallback(
    async (
      event: CalendarEvent,
      previous?: CalendarEvent,
    ): Promise<{ calendarId: string | null; eventId: string | null }> => {
      if (event.repeat || event.id.startsWith("google-")) {
        return {
          calendarId: previous?.googleCalendarId ?? null,
          eventId: previous?.googleEventId ?? null,
        };
      }

      const accessToken = getGoogleCalendarAccessToken();
      if (!accessToken) {
        return {
          calendarId: previous?.googleCalendarId ?? null,
          eventId: previous?.googleEventId ?? null,
        };
      }

      const calendarId = previous?.googleCalendarId ?? "primary";
      const eventDetails = event.allDay
        ? {
            summary: event.title,
            start: {
              date: getCalendarEventStartDateTime(event)
                .toISOString()
                .slice(0, 10),
            },
            end: {
              date: getCalendarEventEndDateTime(event)
                .toISOString()
                .slice(0, 10),
            },
          }
        : {
            summary: event.title,
            start: {
              dateTime: getCalendarEventStartDateTime(event).toISOString(),
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            },
            end: {
              dateTime: getCalendarEventEndDateTime(event).toISOString(),
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            },
          };
      const endpoint = previous?.googleEventId
        ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
            calendarId,
          )}/events/${encodeURIComponent(previous.googleEventId)}`
        : `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
            calendarId,
          )}/events`;
      const response = await fetch(endpoint, {
        method: previous?.googleEventId ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventDetails),
      });

      if (!response.ok) {
        throw new Error("Google Calendar에 일정을 쓰지 못했어요.");
      }

      const data = (await response.json()) as { id?: string };
      return { calendarId, eventId: data.id ?? previous?.googleEventId ?? null };
    },
    [getGoogleCalendarAccessToken],
  );

  const loadGoogleCalendarEvents = useCallback(async () => {
    const accessToken = getGoogleCalendarAccessToken();
    if (!accessToken) {
      throw new Error("Google Calendar 권한이 필요해요. Google로 다시 로그인해주세요.");
    }

    const rangeStart = new Date(
      today.getFullYear() - 1,
      today.getMonth(),
      1,
      0,
      0,
      0,
    );
    const rangeEnd = new Date(
      today.getFullYear() + 1,
      today.getMonth() + 1,
      0,
      23,
      59,
      59,
    );
    const url = new URL(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    );
    url.searchParams.set("timeMin", rangeStart.toISOString());
    url.searchParams.set("timeMax", rangeEnd.toISOString());
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("orderBy", "startTime");
    url.searchParams.set("maxResults", "2500");

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      throw new Error("Google Calendar 일정을 불러오지 못했어요.");
    }

    const data = (await response.json()) as {
      items?: {
        id?: string;
        summary?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
      }[];
    };
    const convertedEvents: Record<string, CalendarEvent[]> = {};

    (data.items ?? []).forEach((googleEvent) => {
      const rawStart = new Date(
        googleEvent.start?.dateTime ?? `${googleEvent.start?.date ?? ""}T00:00:00`,
      );
      const rawEnd = new Date(
        googleEvent.end?.dateTime ?? `${googleEvent.end?.date ?? ""}T00:00:00`,
      );

      if (
        !googleEvent.id ||
        Number.isNaN(rawStart.getTime()) ||
        Number.isNaN(rawEnd.getTime())
      )
        return;

      const allDay = Boolean(googleEvent.start?.date);
      const adjustedEnd =
        allDay && rawEnd.getTime() > rawStart.getTime()
          ? new Date(rawEnd.getTime() - DAY_MS)
          : rawEnd;
      const startDate = {
        year: rawStart.getFullYear(),
        month: rawStart.getMonth(),
        date: rawStart.getDate(),
      };
      const endDate = {
        year: adjustedEnd.getFullYear(),
        month: adjustedEnd.getMonth(),
        date: adjustedEnd.getDate(),
      };
      const event: CalendarEvent = {
        id: `google-${googleEvent.id}`,
        externalCalendarId: "google",
        externalEventId: googleEvent.id,
        googleCalendarId: "primary",
        googleEventId: googleEvent.id,
        title: googleEvent.summary?.trim() || "제목 없음",
        startDateKey: makeDateKeyFromItem(startDate),
        endDateKey: makeDateKeyFromItem(endDate),
        allDay,
        time: allDay
          ? undefined
          : `${formatTimeLabel(rawStart.getHours(), rawStart.getMinutes())}~${formatTimeLabel(rawEnd.getHours(), rawEnd.getMinutes())}`,
        visibility: "전체공개",
      };

      getDateKeysForCalendarEvent(event).forEach((dateKey) => {
        convertedEvents[dateKey] = [
          ...(convertedEvents[dateKey] ?? []),
          event,
        ].sort(sortCalendarEventsForDate(dateKey));
      });
    });

    setEvents((prev) => {
      const next: Record<string, CalendarEvent[]> = {};

      Object.entries(prev).forEach(([dateKey, dateEvents]) => {
        const nonGoogleEvents = dateEvents.filter(
          (event) => event.externalCalendarId !== "google",
        );

        if (nonGoogleEvents.length > 0) next[dateKey] = nonGoogleEvents;
      });

      Object.entries(convertedEvents).forEach(([dateKey, dateEvents]) => {
        next[dateKey] = [...(next[dateKey] ?? []), ...dateEvents].sort(
          sortCalendarEventsForDate(dateKey),
        );
      });

      return next;
    });
    setCalendarSyncStatus((prev) => ({
      ...prev,
      google: `Google Calendar 일정 ${data.items?.length ?? 0}개 동기화됨`,
    }));
  }, [getGoogleCalendarAccessToken, today]);

  useEffect(() => {
    if (!session?.user || !getGoogleCalendarAccessToken()) return;

    loadGoogleCalendarEvents().catch(() => {
      setCalendarSyncStatus((prev) => ({
        ...prev,
        google: "Google Calendar 자동 동기화 실패",
      }));
    });
  }, [getGoogleCalendarAccessToken, loadGoogleCalendarEvents, session?.user]);

  const deleteEventFromAppleCalendar = useCallback(async (event?: CalendarEvent) => {
    if (!event?.appleEventId) return;

    try {
      await DeviceCalendar.deleteEventAsync(event.appleEventId);
    } catch {
      // Apple 캘린더 이벤트가 이미 삭제된 경우 앱 일정 삭제 흐름은 계속 진행해요.
    }
  }, []);

  useEffect(() => {
    if (!session?.user || Platform.OS === "web") return;

    const remoteEvents = Array.from(
      new Map(
        Object.values(events)
          .flat()
          .filter(
            (event) =>
              event.externalCalendarId === GATI_EVENT_SOURCE &&
              !event.appleEventId &&
              !event.repeat &&
              isUuid(event.id),
          )
          .map((event) => [event.id, event]),
      ).values(),
    );

    remoteEvents.forEach((event) => {
      if (serverEventAppleSyncingIdsRef.current.has(event.id)) return;

      serverEventAppleSyncingIdsRef.current.add(event.id);
      writeEventToAppleCalendar(event)
        .then((appleSync) => {
          if (!appleSync.eventId) return null;

          return updateEvent({
            id: event.id,
            title: event.title,
            startAt: getCalendarEventStartDateTime(event),
            endAt: getCalendarEventEndDateTime(event),
            allDay: event.allDay,
            visibility:
              remoteVisibilityByEventVisibility[
                event.visibility ?? "전체공개"
              ],
            externalCalendarId: appleSync.calendarId,
            externalEventId: appleSync.eventId,
            googleCalendarId: event.googleCalendarId ?? null,
            googleEventId: event.googleEventId ?? null,
          });
        })
        .then(() => loadServerEvents())
        .catch(() => undefined)
        .finally(() => {
          serverEventAppleSyncingIdsRef.current.delete(event.id);
        });
    });
  }, [events, loadServerEvents, session?.user, writeEventToAppleCalendar]);

  useEffect(() => {
    if (!session?.user) return;

    const accessToken = getGoogleCalendarAccessToken();
    if (!accessToken) {
      setCalendarSyncStatus((prev) => ({
        ...prev,
        google: "Google로 다시 로그인하면 Calendar 쓰기 동기화 가능",
      }));
      return;
    }

    const remoteEvents = Array.from(
      new Map(
        Object.values(events)
          .flat()
          .filter(
            (event) =>
              event.externalCalendarId === GATI_EVENT_SOURCE &&
              !event.googleEventId &&
              !event.repeat &&
              isUuid(event.id),
          )
          .map((event) => [event.id, event]),
      ).values(),
    );

    remoteEvents.forEach((event) => {
      if (serverEventGoogleSyncingIdsRef.current.has(event.id)) return;

      serverEventGoogleSyncingIdsRef.current.add(event.id);
      writeEventToGoogleCalendar(event)
        .then((googleSync) => {
          if (!googleSync.eventId) return null;

          return updateEvent({
            id: event.id,
            title: event.title,
            startAt: getCalendarEventStartDateTime(event),
            endAt: getCalendarEventEndDateTime(event),
            allDay: event.allDay,
            visibility:
              remoteVisibilityByEventVisibility[
                event.visibility ?? "전체공개"
              ],
            externalCalendarId: event.appleCalendarId ?? null,
            externalEventId: event.appleEventId ?? null,
            googleCalendarId: googleSync.calendarId,
            googleEventId: googleSync.eventId,
          });
        })
        .then(() => {
          setCalendarSyncStatus((prev) => ({
            ...prev,
            google: "Gati 일정이 Google Calendar에 자동 동기화됨",
          }));
          return loadServerEvents();
        })
        .catch(() => {
          setCalendarSyncStatus((prev) => ({
            ...prev,
            google: "Google Calendar 자동 동기화 실패",
          }));
        })
        .finally(() => {
          serverEventGoogleSyncingIdsRef.current.delete(event.id);
        });
    });
  }, [
    events,
    getGoogleCalendarAccessToken,
    loadServerEvents,
    session?.user,
    writeEventToGoogleCalendar,
  ]);

  const addNewEvent = useCallback(async () => {
    const title = newEventTitle.trim();
    const startDate = newEventStartDate;
    const endDate = newEventEndDate;

    if (title.length === 0) {
      setAddEventError("일정명을 입력해주세요.");
      return;
    }

    if (
      dateItemToDate(startDate).getTime() > dateItemToDate(endDate).getTime()
    ) {
      setAddEventError("끝 날짜가 시작 날짜보다 빠르면 안 돼요.");
      return;
    }

    const start = newEventStart.trim();
    const end = newEventEnd.trim();

    if (!newEventAllDay) {
      if (!isValidTimeText(start) || !isValidTimeText(end)) {
        setAddEventError("시간은 16:30처럼 HH:MM 형식으로 입력해줘요.");
        return;
      }

      const isSingleDay =
        makeDateKeyFromItem(startDate) === makeDateKeyFromItem(endDate);

      if (isSingleDay && timeToMinutes(start) >= timeToMinutes(end)) {
        setAddEventError(
          "같은 날 일정은 종료 시간이 시작 시간보다 늦어야 해요.",
        );
        return;
      }
    }

    const startDateKey = makeDateKeyFromItem(startDate);
    const endDateKey = makeDateKeyFromItem(endDate);

    const existingEditingEvent =
      editingEventId === null
        ? undefined
        : Object.values(events)
            .flat()
            .find((event) => event.id === editingEventId);

    let newEvent: CalendarEvent = {
      id: editingEventId ?? `${Date.now()}`,
      title,
      startDateKey,
      endDateKey,
      allDay: newEventAllDay,
      time: newEventAllDay ? undefined : `${start}~${end}`,
      visibility: newEventVisibility,
      repeat:
        newEventRepeatPreset === "X"
          ? undefined
          : {
              preset: newEventRepeatPreset,
              unit:
                newEventRepeatPreset === "사용자화"
                  ? newEventRepeatUnit
                  : undefined,
              interval:
                newEventRepeatPreset === "사용자화"
                  ? newEventRepeatInterval
                  : undefined,
              weekdays:
                newEventRepeatPreset === "사용자화" &&
                newEventRepeatUnit === "주"
                  ? newEventRepeatWeekdays
                  : undefined,
              monthDay:
                newEventRepeatPreset === "사용자화" &&
                newEventRepeatUnit === "월"
                  ? newEventRepeatMonthDay
                  : undefined,
            },
    };

    const shouldSyncRemoteEvent =
      Boolean(session?.user) &&
      !newEvent.id.startsWith("apple-") &&
      existingEditingEvent?.externalCalendarId !== "apple";

    if (shouldSyncRemoteEvent) {
      try {
        const appleSync = await writeEventToAppleCalendar(
          newEvent,
          existingEditingEvent,
        );
        const remotePayload = {
          title: newEvent.title,
          startAt: getCalendarEventStartDateTime(newEvent),
          endAt: getCalendarEventEndDateTime(newEvent),
          allDay: newEvent.allDay,
          visibility:
            remoteVisibilityByEventVisibility[
              newEvent.visibility ?? "전체공개"
            ],
          externalCalendarId: appleSync.calendarId,
          externalEventId: appleSync.eventId,
          googleCalendarId: existingEditingEvent?.googleCalendarId ?? null,
          googleEventId: existingEditingEvent?.googleEventId ?? null,
        };
        const savedRemoteEvent =
          existingEditingEvent?.externalCalendarId === GATI_EVENT_SOURCE
            ? await updateEvent({
                id: existingEditingEvent.id,
                ...remotePayload,
              })
            : await createEvent(remotePayload);

        newEvent = {
          ...newEvent,
          id: savedRemoteEvent.id,
          externalCalendarId: GATI_EVENT_SOURCE,
          externalEventId: savedRemoteEvent.external_event_id,
          appleCalendarId: savedRemoteEvent.external_calendar_id,
          appleEventId: savedRemoteEvent.external_event_id,
          googleCalendarId: savedRemoteEvent.google_calendar_id,
          googleEventId: savedRemoteEvent.google_event_id,
        };
      } catch {
        setAddEventError("일정 동기화 저장에 실패했어요. 다시 시도해주세요.");
        return;
      }
    }

    const lastWeek = weeksByIndex[weeksByIndex.length - 1];
    const repeatRangeEnd = lastWeek[lastWeek.length - 1];
    const eventInstances = getRecurringEventInstances(newEvent, repeatRangeEnd);

    setEvents((prev) => {
      const next: Record<string, CalendarEvent[]> = {};

      Object.entries(prev).forEach(([dateKey, dateEvents]) => {
        const filteredEvents =
          editingEventId === null
            ? dateEvents
            : dateEvents.filter(
                (event) => !isSameEventSeries(event.id, editingEventId),
              );

        if (filteredEvents.length > 0) {
          next[dateKey] = filteredEvents;
        }
      });

      eventInstances.forEach((eventInstance) => {
        const dateKeys = getDateKeysForCalendarEvent(eventInstance);

        dateKeys.forEach((dateKey) => {
          next[dateKey] = [...(next[dateKey] ?? []), eventInstance].sort(
            sortCalendarEventsForDate(dateKey),
          );
        });
      });

      return next;
    });

    const selectedKey = makeDateKeyFromItem(startDate);

    const resetAddEventForm = () => {
      setIsAddEventOpen(false);
      setNewEventTitle("");
      setNewEventStart("01:00");
      setNewEventEnd("02:00");
      setNewEventAllDay(false);
      setNewEventRepeatPreset("X");
      setNewEventRepeatUnit("일");
      setNewEventRepeatInterval(1);
      setNewEventRepeatWeekdays([today.getDay()]);
      setNewEventRepeatMonthDay(`${today.getDate()}일`);
      setNewEventVisibility("전체공개");
      setEditingEventId(null);
      setActiveAddEventPicker(null);
      setIsAddEventMonthPickerOpen(false);
      setAddEventError("");
    };

    const openAddedDate = () => {
      setSelected(startDate);
      setOpenDateKey(selectedKey);

      eventAnim.setValue(0);

      requestAnimationFrame(() => {
        Animated.timing(eventAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: false,
        }).start();
      });
    };

    resetAddEventForm();
    loadServerEvents().catch(() => undefined);

    if (openDateKey !== null && openDateKey !== selectedKey) {
      eventAnim.stopAnimation();

      Animated.timing(eventAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (!finished) return;

        openAddedDate();
      });

      return;
    }

    if (openDateKey === selectedKey) {
      setSelected(startDate);
      setOpenDateKey(selectedKey);

      eventAnim.stopAnimation();
      eventAnim.setValue(1);

      return;
    }

    openAddedDate();
  }, [
    newEventTitle,
    newEventStartDate,
    newEventEndDate,
    newEventAllDay,
    newEventStart,
    newEventEnd,
    newEventRepeatPreset,
    newEventRepeatUnit,
    newEventRepeatInterval,
    newEventRepeatWeekdays,
    newEventRepeatMonthDay,
    newEventVisibility,
    editingEventId,
    events,
    loadServerEvents,
    openDateKey,
    eventAnim,
    session?.user,
    today,
    writeEventToAppleCalendar,
    weeksByIndex,
  ]);

  const closeAddEventScreen = useCallback(() => {
    runSmoothLayoutAnimation();
    Animated.timing(addEventScreenAnim, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start(() => {
      setIsAddEventOpen(false);
      setEditingEventId(null);
      setActiveAddEventPicker(null);
      setIsAddEventMonthPickerOpen(false);
      setAddEventError("");
    });
  }, [addEventScreenAnim]);

  const openAddEventForEdit = useCallback((event: CalendarEvent) => {
    const startDate = dateKeyToDateItem(event.startDateKey);
    const endDate = dateKeyToDateItem(event.endDateKey);
    const [startTime = "01:00", endTime = "02:00"] =
      event.time?.split("~") ?? [];
    const repeat = event.repeat;

    setEditingEventId(event.id);
    setNewEventTitle(event.title);
    setNewEventStartDate(startDate);
    setNewEventEndDate(endDate);
    setNewEventAllDay(event.allDay);
    setNewEventStart(startTime);
    setNewEventEnd(endTime);
    setNewEventRepeatPreset(repeat?.preset ?? "X");
    setNewEventRepeatUnit(repeat?.unit ?? "일");
    setNewEventRepeatInterval(repeat?.interval ?? 1);
    setNewEventRepeatWeekdays(
      repeat?.weekdays && repeat.weekdays.length > 0
        ? repeat.weekdays
        : [dateItemToDate(startDate).getDay()],
    );
    setNewEventRepeatMonthDay(repeat?.monthDay ?? `${startDate.date}일`);
    setNewEventVisibility(event.visibility ?? "전체공개");
    setAddEventPickerMonth({
      year: startDate.year,
      month: startDate.month,
      date: 1,
    });
    setActiveAddEventPicker(null);
    setIsAddEventMonthPickerOpen(false);
    setAddEventError("");
    runSmoothLayoutAnimation();
    setIsAddEventOpen(true);
  }, []);

  const deleteEditingEvent = useCallback(async () => {
    if (editingEventId === null) return;

    const selectedKey = makeDateKeyFromItem(newEventStartDate);
    const existingEditingEvent = Object.values(events)
      .flat()
      .find((event) => event.id === editingEventId);

    if (existingEditingEvent?.externalCalendarId === GATI_EVENT_SOURCE) {
      try {
        await deleteEventFromAppleCalendar(existingEditingEvent);
        await deleteEvent(existingEditingEvent.id);
      } catch {
        setAddEventError("서버 일정 삭제에 실패했어요. 다시 시도해주세요.");
        return;
      }
    }

    setEvents((prev) => {
      const next: Record<string, CalendarEvent[]> = {};

      Object.entries(prev).forEach(([dateKey, dateEvents]) => {
        const filteredEvents = dateEvents.filter(
          (event) => !isSameEventSeries(event.id, editingEventId),
        );

        if (filteredEvents.length > 0) {
          next[dateKey] = filteredEvents;
        }
      });

      return next;
    });

    setIsAddEventOpen(false);
    setEditingEventId(null);
    setActiveAddEventPicker(null);
    setIsAddEventMonthPickerOpen(false);
    setAddEventError("");
    setOpenDateKey(selectedKey);
    setSelected(newEventStartDate);
    eventAnim.stopAnimation();
    eventAnim.setValue(1);
    loadServerEvents().catch(() => undefined);
  }, [
    deleteEventFromAppleCalendar,
    editingEventId,
    eventAnim,
    events,
    loadServerEvents,
    newEventStartDate,
  ]);

  const openDatePicker = useCallback(
    (mode: "startDate" | "endDate") => {
      runSmoothLayoutAnimation();
      const target = mode === "startDate" ? newEventStartDate : newEventEndDate;

      setAddEventPickerMonth({
        year: target.year,
        month: target.month,
        date: 1,
      });
      setIsAddEventMonthPickerOpen(false);
      setActiveAddEventPicker((prev) => (prev === mode ? null : mode));
    },
    [newEventEndDate, newEventStartDate],
  );

  const updateAddEventTime = useCallback(
    (mode: "startTime" | "endTime", nextHour?: number, nextMinute?: number) => {
      const current = parseTimeText(
        mode === "startTime" ? newEventStart : newEventEnd,
      );
      const hour = nextHour ?? current.hour;
      const minute = nextMinute ?? current.minute;
      const nextTime = formatTimeLabel(hour, minute);

      if (mode === "startTime") {
        const durationMinutes = getSafeDurationMinutes(
          newEventStartDate,
          newEventStart,
          newEventEndDate,
          newEventEnd,
        );
        const nextEnd = addMinutesToDateTime(
          newEventStartDate,
          nextTime,
          durationMinutes,
        );

        setNewEventStart(nextTime);
        setNewEventEndDate(nextEnd.date);
        setNewEventEnd(nextEnd.time);
        return;
      }

      setNewEventEnd(nextTime);
    },
    [newEventEnd, newEventEndDate, newEventStart, newEventStartDate],
  );

  const selectAddEventDate = useCallback(
    (mode: "startDate" | "endDate", date: DateItem) => {
      if (mode === "startDate") {
        const durationMinutes = getSafeDurationMinutes(
          newEventStartDate,
          newEventStart,
          newEventEndDate,
          newEventEnd,
        );
        const nextEnd = addMinutesToDateTime(
          date,
          newEventStart,
          durationMinutes,
        );

        setNewEventStartDate(date);
        setNewEventEndDate(nextEnd.date);
        setNewEventEnd(nextEnd.time);
        return;
      }

      if (
        dateItemToDate(date).getTime() <
        dateItemToDate(newEventStartDate).getTime()
      ) {
        setNewEventStartDate(date);
      }

      setNewEventEndDate(date);
    },
    [newEventEnd, newEventEndDate, newEventStart, newEventStartDate],
  );

  const renderAddEventTimePicker = (mode: "startTime" | "endTime") => {
    const selectedTimeText = mode === "startTime" ? newEventStart : newEventEnd;

    return (
      <TimeWheelPicker
        selectedTimeText={selectedTimeText}
        onChange={(nextHour, nextMinute) =>
          updateAddEventTime(mode, nextHour, nextMinute)
        }
        hourKeyPrefix={`add-event-${mode}-hour`}
        minuteKeyPrefix={`add-event-${mode}-minute`}
      />
    );
  };

  const renderAddEventMonthYearPicker = () => {
    return (
      <View style={styles.addMonthYearPickerBox}>
        <WheelPicker
          values={addEventPickerYears}
          selectedValue={addEventPickerMonth.year}
          onChange={(nextYear) => {
            setAddEventPickerMonth((prev) => ({ ...prev, year: nextYear }));
          }}
          keyPrefix="add-event-year"
          itemHeight={ADD_PICKER_ITEM_HEIGHT}
          visibleItemCount={7}
          renderLabel={(item) => `${item}년`}
          containerStyle={styles.addMonthYearPickerWheelColumn}
          textStyle={styles.addMonthYearPickerText}
          selectedTextStyle={styles.addMonthYearPickerSelectedText}
          centerBarStyle={styles.addMonthYearPickerCenterBar}
        />

        <WheelPicker
          values={addEventPickerMonths}
          selectedValue={addEventPickerMonth.month}
          onChange={(nextMonth) => {
            setAddEventPickerMonth((prev) => ({ ...prev, month: nextMonth }));
          }}
          keyPrefix="add-event-month"
          itemHeight={ADD_PICKER_ITEM_HEIGHT}
          visibleItemCount={7}
          renderLabel={(item) => `${item + 1}월`}
          containerStyle={styles.addMonthYearPickerWheelColumn}
          textStyle={styles.addMonthYearPickerText}
          selectedTextStyle={styles.addMonthYearPickerSelectedText}
          centerBarStyle={styles.addMonthYearPickerCenterBar}
        />
      </View>
    );
  };

  const getRepeatLabel = () => {
    if (newEventRepeatPreset !== "사용자화") return newEventRepeatPreset;

    return `사용자화 · ${formatRepeatIntervalLabel(
      newEventRepeatInterval,
      newEventRepeatUnit,
    )}`;
  };

  const toggleRepeatWeekday = (weekdayIndex: number) => {
    setNewEventRepeatWeekdays((prev) => {
      if (prev.includes(weekdayIndex)) {
        const next = prev.filter((item) => item !== weekdayIndex);
        return next.length > 0 ? next : prev;
      }

      return [...prev, weekdayIndex].sort((a, b) => a - b);
    });
  };

  const setRepeatUnitSafely = (unit: CustomRepeatUnit) => {
    runSmoothLayoutAnimation();
    setNewEventRepeatUnit(unit);
    setNewEventRepeatInterval((prev) =>
      Math.min(prev, getRepeatIntervalMax(unit)),
    );

    if (unit === "주" && newEventRepeatWeekdays.length === 0) {
      setNewEventRepeatWeekdays([
        new Date(
          newEventStartDate.year,
          newEventStartDate.month,
          newEventStartDate.date,
        ).getDay(),
      ]);
    }

    if (unit === "월") {
      const nextMonthDay = `${Math.min(newEventStartDate.date, 31)}일`;
      setNewEventRepeatMonthDay((prev) => prev || nextMonthDay);
    }
  };

  const renderRepeatOptionList = <T extends string>(
    options: T[],
    selectedValue: T,
    onSelect: (value: T) => void,
  ) => (
    <View style={styles.addRepeatOptionBox}>
      {options.map((option, index) => (
        <TouchableOpacity
          key={option}
          activeOpacity={0.85}
          style={[
            styles.addRepeatOptionRow,
            index > 0 && styles.addRepeatOptionDivider,
          ]}
          onPress={() => {
            runSmoothLayoutAnimation();
            onSelect(option);
            setActiveAddEventPicker(null);
          }}
        >
          <Text style={styles.addRepeatOptionText}>{option}</Text>
          {selectedValue === option && (
            <Text style={styles.addRepeatCheckText}>✓</Text>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderRepeatIntervalPicker = () => {
    return (
      <WheelPicker
        values={addEventRepeatIntervalOptions}
        selectedValue={newEventRepeatInterval}
        onChange={setNewEventRepeatInterval}
        keyPrefix={`repeat-interval-${newEventRepeatUnit}`}
        itemHeight={ADD_PICKER_ITEM_HEIGHT}
        visibleItemCount={7}
        renderLabel={(item) => formatRepeatIntervalLabel(item, newEventRepeatUnit)}
        containerStyle={styles.addRepeatIntervalPickerBox}
        textStyle={styles.addRepeatIntervalPickerText}
        selectedTextStyle={styles.addRepeatIntervalPickerSelectedText}
        centerBarStyle={styles.addRepeatIntervalPickerCenterBar}
      />
    );
  };

  const renderRepeatMonthDayPicker = () => {
    return (
      <WheelPicker
        values={monthRepeatDayOptions}
        selectedValue={newEventRepeatMonthDay}
        onChange={setNewEventRepeatMonthDay}
        keyPrefix="repeat-month-day"
        itemHeight={ADD_PICKER_ITEM_HEIGHT}
        visibleItemCount={7}
        renderLabel={(item) => item}
        containerStyle={styles.addRepeatIntervalPickerBox}
        textStyle={styles.addRepeatIntervalPickerText}
        selectedTextStyle={styles.addRepeatIntervalPickerSelectedText}
        centerBarStyle={styles.addRepeatIntervalPickerCenterBar}
      />
    );
  };

  const renderAddEventDatePicker = (mode: "startDate" | "endDate") => {
    const selectedDate =
      mode === "startDate" ? newEventStartDate : newEventEndDate;
    const monthDays = getMonthCalendarDays(
      addEventPickerMonth.year,
      addEventPickerMonth.month,
    );

    return (
      <View style={styles.addDatePickerBox}>
        <View style={styles.addDatePickerHeader}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.addDatePickerMonthTitleRow}
            onPress={() => {
              runSmoothLayoutAnimation();
              setIsAddEventMonthPickerOpen((prev) => !prev);
            }}
          >
            <Text style={styles.addDatePickerMonthTitle}>
              {addEventPickerMonth.year}년 {addEventPickerMonth.month + 1}월
            </Text>
            <Text style={styles.addDatePickerTitleChevron}>
              {isAddEventMonthPickerOpen ? "⌃" : "›"}
            </Text>
          </TouchableOpacity>

          <View style={styles.addDatePickerArrowRow}>
            <TouchableOpacity
              style={styles.addDatePickerArrowButton}
              onPress={() => {
                runSmoothLayoutAnimation();
                setIsAddEventMonthPickerOpen(false);
                setAddEventPickerMonth((prev) => addMonthsToDateItem(prev, -1));
              }}
            >
              <Text style={styles.addDatePickerArrowText}>‹</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addDatePickerArrowButton}
              onPress={() => {
                runSmoothLayoutAnimation();
                setIsAddEventMonthPickerOpen(false);
                setAddEventPickerMonth((prev) => addMonthsToDateItem(prev, 1));
              }}
            >
              <Text style={styles.addDatePickerArrowText}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        {isAddEventMonthPickerOpen ? (
          renderAddEventMonthYearPicker()
        ) : (
          <>
            <View style={styles.addDateWeekRow}>
              {days.map((day) => (
                <Text key={day} style={styles.addDateWeekText}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.addDateGrid}>
              {monthDays.map((day) => {
                const dateKey = makeDateKeyFromItem(day);
                const selectedDateKey = makeDateKeyFromItem(selectedDate);
                const isSelectedDate = dateKey === selectedDateKey;
                const isCurrentMonth = day.month === addEventPickerMonth.month;

                return (
                  <TouchableOpacity
                    key={dateKey}
                    style={styles.addDateCell}
                    onPress={() => {
                      selectAddEventDate(mode, day);
                      setIsAddEventMonthPickerOpen(false);
                    }}
                  >
                    <View
                      style={[
                        styles.addDateCircle,
                        isSelectedDate && styles.addDateSelectedCircle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.addDateText,
                          !isCurrentMonth && styles.addDateOtherMonthText,
                          isSelectedDate && styles.addDateSelectedText,
                        ]}
                      >
                        {day.date}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </View>
    );
  };

  const formatPromisePickerDateLabel = (item: DateItem) => {
    const weekday = days[new Date(item.year, item.month, item.date).getDay()];
    return `${item.month + 1}.${item.date} (${weekday})`;
  };

  const formatPromisePickerTimeLabel = (time: string) => {
    const { hour, minute } = parseTimeText(time);
    const meridiem = hour < 12 ? "오전" : "오후";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${meridiem} ${displayHour}:${String(minute).padStart(2, "0")}`;
  };

  const getPromisePlaceLabel = useCallback(() => {
    if (selectedPromisePlaceOption === "비대면(온라인)") return "비대면(온라인)";
    if (selectedPromisePlaceOption === "아직 미정") return "장소 미정";
    return customPromisePlaceText.trim() || "직접 입력";
  }, [customPromisePlaceText, selectedPromisePlaceOption]);

  const updateResuggestTime = (nextHour?: number, nextMinute?: number) => {
    const current = parseTimeText(resuggestTimeText);
    const hour = nextHour ?? current.hour;
    const minute = nextMinute ?? current.minute;
    setResuggestTimeText(formatTimeLabel(hour, minute));
  };

  const renderResuggestTimePicker = () => {
    return (
      <TimeWheelPicker
        selectedTimeText={resuggestTimeText}
        onChange={(nextHour, nextMinute) =>
          updateResuggestTime(nextHour, nextMinute)
        }
        hourKeyPrefix="resuggest-hour"
        minuteKeyPrefix="resuggest-minute"
      />
    );
  };

  const renderResuggestDatePicker = () => {
    const monthDays = getMonthCalendarDays(
      resuggestPickerMonth.year,
      resuggestPickerMonth.month,
    );

    return (
      <View style={styles.addDatePickerBox}>
        <View style={styles.addDatePickerHeader}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.addDatePickerMonthTitleRow}
            onPress={() => {
              runSmoothLayoutAnimation();
            }}
          >
            <Text style={styles.addDatePickerMonthTitle}>
              {resuggestPickerMonth.year}년 {resuggestPickerMonth.month + 1}월
            </Text>
            <Text style={styles.addDatePickerTitleChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.addDatePickerArrowRow}>
            <TouchableOpacity
              style={styles.addDatePickerArrowButton}
              onPress={() => {
                runSmoothLayoutAnimation();
                setIsResuggestMonthPickerOpen(false);
                setResuggestPickerMonth((prev) => addMonthsToDateItem(prev, -1));
              }}
            >
              <Text style={styles.addDatePickerArrowText}>‹</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addDatePickerArrowButton}
              onPress={() => {
                runSmoothLayoutAnimation();
                setIsResuggestMonthPickerOpen(false);
                setResuggestPickerMonth((prev) => addMonthsToDateItem(prev, 1));
              }}
            >
              <Text style={styles.addDatePickerArrowText}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        <>
            <View style={styles.addDateWeekRow}>
              {days.map((day) => (
                <Text key={`resuggest-week-${day}`} style={styles.addDateWeekText}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.addDateGrid}>
              {monthDays.map((day) => {
                const dateKey = makeDateKeyFromItem(day);
                const selectedDateKey = makeDateKeyFromItem(resuggestDate);
                const isSelectedDate = dateKey === selectedDateKey;
                const isCurrentMonth = day.month === resuggestPickerMonth.month;

                return (
                  <TouchableOpacity
                    key={`resuggest-date-${dateKey}`}
                    style={styles.addDateCell}
                    onPress={() => {
                      setResuggestDate(day);
                      setIsResuggestMonthPickerOpen(false);
                    }}
                  >
                    <View
                      style={[
                        styles.addDateCircle,
                        isSelectedDate && styles.addDateSelectedCircle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.addDateText,
                          !isCurrentMonth && styles.addDateOtherMonthText,
                          isSelectedDate && styles.addDateSelectedText,
                        ]}
                      >
                        {day.date}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
      </View>
    );
  };


  const openPromiseDatePicker = (
    picker: "customStartDate" | "customEndDate" | "deadlineDate",
    targetDate: DateItem,
  ) => {
    runSmoothLayoutAnimation();
    setPromisePickerMonth({
      year: targetDate.year,
      month: targetDate.month,
      date: 1,
    });
    setPromiseInlinePicker((prev) => (prev === picker ? null : picker));
  };

  const selectPromiseInlineDate = (
    picker: "customStartDate" | "customEndDate" | "deadlineDate",
    date: DateItem,
  ) => {
    if (picker === "customStartDate") {
      setCustomPromiseStartDate(date);
      if (dateItemToDate(date).getTime() > dateItemToDate(customPromiseEndDate).getTime()) {
        setCustomPromiseEndDate(date);
      }
    }

    if (picker === "customEndDate") {
      setCustomPromiseEndDate(date);
      if (dateItemToDate(date).getTime() < dateItemToDate(customPromiseStartDate).getTime()) {
        setCustomPromiseStartDate(date);
      }
    }

    if (picker === "deadlineDate") {
      setPromiseDeadlineDate(date);
    }
  };

  const renderPromiseInlineDatePicker = (
    picker: "customStartDate" | "customEndDate" | "deadlineDate",
    selectedDate: DateItem,
  ) => {
    const monthDays = getMonthCalendarDays(
      promisePickerMonth.year,
      promisePickerMonth.month,
    );

    return (
      <View style={styles.addDatePickerBox}>
        <View style={styles.addDatePickerHeader}>
          <Text style={styles.addDatePickerMonthTitle}>
            {promisePickerMonth.year}년 {promisePickerMonth.month + 1}월
          </Text>

          <View style={styles.addDatePickerArrowRow}>
            <TouchableOpacity
              style={styles.addDatePickerArrowButton}
              onPress={() => {
                runSmoothLayoutAnimation();
                setPromisePickerMonth((prev) => addMonthsToDateItem(prev, -1));
              }}
            >
              <Text style={styles.addDatePickerArrowText}>‹</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addDatePickerArrowButton}
              onPress={() => {
                runSmoothLayoutAnimation();
                setPromisePickerMonth((prev) => addMonthsToDateItem(prev, 1));
              }}
            >
              <Text style={styles.addDatePickerArrowText}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.addDateWeekRow}>
          {days.map((day) => (
            <Text key={`promise-picker-week-${picker}-${day}`} style={styles.addDateWeekText}>
              {day}
            </Text>
          ))}
        </View>

        <View style={styles.addDateGrid}>
          {monthDays.map((day) => {
            const dateKey = makeDateKeyFromItem(day);
            const selectedDateKey = makeDateKeyFromItem(selectedDate);
            const isSelectedDate = dateKey === selectedDateKey;
            const isCurrentMonth = day.month === promisePickerMonth.month;

            return (
              <TouchableOpacity
                key={`promise-picker-date-${picker}-${dateKey}`}
                style={styles.addDateCell}
                onPress={() => selectPromiseInlineDate(picker, day)}
              >
                <View
                  style={[
                    styles.addDateCircle,
                    isSelectedDate && styles.addDateSelectedCircle,
                  ]}
                >
                  <Text
                    style={[
                      styles.addDateText,
                      !isCurrentMonth && styles.addDateOtherMonthText,
                      isSelectedDate && styles.addDateSelectedText,
                    ]}
                  >
                    {day.date}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const updatePromiseInlineTime = (
    picker: "customStartTime" | "customEndTime" | "deadlineTime",
    nextHour?: number,
    nextMinute?: number,
  ) => {
    const currentTime =
      picker === "customStartTime"
        ? customPromiseStartTime
        : picker === "customEndTime"
          ? customPromiseEndTime
          : promiseDeadlineTime;
    const current = parseTimeText(currentTime);
    const hour = nextHour ?? current.hour;
    const minute = nextMinute ?? current.minute;
    const nextTime = formatTimeLabel(hour, minute);

    if (picker === "customStartTime") setCustomPromiseStartTime(nextTime);
    if (picker === "customEndTime") setCustomPromiseEndTime(nextTime);
    if (picker === "deadlineTime") setPromiseDeadlineTime(nextTime);
  };

  const renderPromiseInlineTimePicker = (
    picker: "customStartTime" | "customEndTime" | "deadlineTime",
    selectedTimeText: string,
  ) => {
    return (
      <TimeWheelPicker
        selectedTimeText={selectedTimeText}
        onChange={(nextHour, nextMinute) =>
          updatePromiseInlineTime(picker, nextHour, nextMinute)
        }
        hourKeyPrefix={`promise-picker-hour-${picker}`}
        minuteKeyPrefix={`promise-picker-minute-${picker}`}
      />
    );
  };

  const scrollBasicPickerToIndex = (
    ref: { current: FlatList<number> | null },
    index: number,
    animated: boolean,
  ) => {
    ref.current?.scrollToOffset({
      offset: index * PICKER_ITEM_HEIGHT,
      animated,
    });
  };

  const updateBasicMonthPickerYear = (index: number) => {
    const nextYear = pickerYears[index];

    if (nextYear === undefined) return;

    pickerYearRef.current = nextYear;
    setPickerYear(nextYear);

    const validMonths = getValidPickerMonthsForYear(nextYear);
    const currentMonth = pickerMonthRef.current;

    if (validMonths.length === 0) return;

    let fixedMonth = currentMonth;

    if (!validMonths.includes(currentMonth)) {
      fixedMonth = validMonths.reduce((closest, month) => {
        return Math.abs(month - currentMonth) < Math.abs(closest - currentMonth)
          ? month
          : closest;
      }, validMonths[0]);
    }

    pickerMonthRef.current = fixedMonth;
    setPickerMonth(fixedMonth);

    const fixedMonthIndex = Math.max(0, validMonths.indexOf(fixedMonth));

    monthPickerMonthIgnoreNextScrollRef.current = true;
    requestAnimationFrame(() => {
      scrollBasicPickerToIndex(monthPickerMonthListRef, fixedMonthIndex, false);
      setTimeout(() => {
        monthPickerMonthIgnoreNextScrollRef.current = false;
      }, 80);
    });
  };

  const updateBasicMonthPickerMonth = (index: number) => {
    const nextMonth = pickerMonths[index];

    if (nextMonth === undefined) return;

    pickerMonthRef.current = nextMonth;
    setPickerMonth(nextMonth);
  };

  const openMonthPickerSheet = useCallback(() => {
    const validMonths = getValidPickerMonthsForYear(visibleMonth.year);
    const safeMonth = validMonths.includes(visibleMonth.month)
      ? visibleMonth.month
      : (validMonths[0] ?? visibleMonth.month);

    pickerYearRef.current = visibleMonth.year;
    pickerMonthRef.current = safeMonth;
    setPickerYear(visibleMonth.year);
    setPickerMonth(safeMonth);
    monthPickerSheetAnim.setValue(0);
    setIsMonthPickerOpen(true);

    requestAnimationFrame(() => {
      Animated.timing(monthPickerSheetAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    });
  }, [getValidPickerMonthsForYear, monthPickerSheetAnim, visibleMonth]);

  const closeMonthPickerSheet = useCallback(
    (afterClose?: () => void) => {
      Animated.timing(monthPickerSheetAnim, {
        toValue: 0,
        duration: 230,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setIsMonthPickerOpen(false);
        afterClose?.();
      });
    },
    [monthPickerSheetAnim],
  );

  useEffect(() => {
    if (!isMonthPickerOpen) return;

    const validMonths = getValidPickerMonthsForYear(pickerYearRef.current);
    const safeMonth = validMonths.includes(pickerMonthRef.current)
      ? pickerMonthRef.current
      : (validMonths[0] ?? pickerMonthRef.current);

    const yearIndex = Math.max(0, pickerYears.indexOf(pickerYearRef.current));
    const monthIndex = Math.max(0, validMonths.indexOf(safeMonth));

    pickerMonthRef.current = safeMonth;
    setPickerMonth(safeMonth);

    const timer = setTimeout(() => {
      scrollBasicPickerToIndex(monthPickerYearListRef, yearIndex, false);
      scrollBasicPickerToIndex(monthPickerMonthListRef, monthIndex, false);
    }, 40);

    return () => clearTimeout(timer);
  }, [isMonthPickerOpen, getValidPickerMonthsForYear, pickerYears]);

  const renderMessageEventCard = (
    room: MessageRoom,
    message: MessageItem,
    eventCard: MessageEventCard,
  ) => {
    const color = getMessageEventColor(eventCard.kind);

    return (
      <View style={[styles.messageEventCard, { borderColor: `${color}55` }]}>
        <View style={styles.messageEventTopRow}>
          <Text
            style={[
              styles.messageEventTag,
              {
                color,
                backgroundColor: `${color}22`,
              },
            ]}
          >
            {eventCard.tag}
          </Text>
          <Text style={styles.messageEventTitle}>{eventCard.title}</Text>
        </View>

        {eventCard.description && (
          <Text style={styles.messageEventDescription}>
            {eventCard.description}
          </Text>
        )}

        {eventCard.currentValue && (
          <View style={styles.messageEventSection}>
            <Text style={styles.messageEventLabel}>
              {eventCard.currentLabel ?? "기존 일정"}
            </Text>
            <Text style={styles.messageEventValue}>{eventCard.currentValue}</Text>
          </View>
        )}

        {eventCard.nextValue && (
          <View style={styles.messageEventSection}>
            <Text style={[styles.messageEventLabel, { color }]}> 
              {eventCard.nextLabel ?? "일정"}
            </Text>
            <Text style={[styles.messageEventValue, { color }]}> 
              {eventCard.nextValue}
            </Text>
          </View>
        )}

        {eventCard.proposalOptions && eventCard.proposalOptions.length > 1 && (
          <View style={styles.messageEventSection}>
            <Text style={[styles.messageEventLabel, { color }]}>
              후보 선택
            </Text>
            {eventCard.proposalOptions.map((option, index) => (
              <TouchableOpacity
                key={`proposal-option-${option.id}`}
                activeOpacity={0.86}
                style={styles.messageProposalOptionRow}
                onPress={() =>
                  handleMessageEventAction(room, message, "수락", option)
                }
              >
                <Text style={styles.messageProposalOptionIndex}>
                  {index + 1}
                </Text>
                <View style={styles.messageProposalOptionTextBox}>
                  <Text style={styles.messageProposalOptionTime}>
                    {formatRemoteDateTimeText(option.startAt)}
                  </Text>
                  <Text style={styles.messageProposalOptionPlace}>
                    {option.placeText}
                  </Text>
                </View>
                <Text style={[styles.messageProposalOptionAction, { color }]}>
                  선택
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {(eventCard.primaryActionText || eventCard.secondaryActionText || eventCard.tertiaryActionText) && (
          <View style={styles.messageEventButtonRow}>
            {eventCard.primaryActionText && (
              <TouchableOpacity
                activeOpacity={0.86}
                disabled={eventCard.primaryActionText === "응답 대기 중"}
                style={[
                  styles.messageEventButton,
                  eventCard.primaryActionText === "응답 대기 중" &&
                    styles.messageEventButtonDisabled,
                ]}
                onPress={() =>
                  handleMessageEventAction(
                    room,
                    message,
                    eventCard.primaryActionText ?? "",
                  )
                }
              >
                <Text style={styles.messageEventButtonText}>
                  {eventCard.primaryActionText}
                </Text>
              </TouchableOpacity>
            )}

            {eventCard.secondaryActionText && (
              <TouchableOpacity
                activeOpacity={0.86}
                style={[styles.messageEventButton, { borderColor: color }]}
                onPress={() =>
                  handleMessageEventAction(
                    room,
                    message,
                    eventCard.secondaryActionText ?? "",
                  )
                }
              >
                <Text style={[styles.messageEventButtonText, { color }]}> 
                  {eventCard.secondaryActionText}
                </Text>
              </TouchableOpacity>
            )}

            {eventCard.tertiaryActionText && (
              <TouchableOpacity
                activeOpacity={0.86}
                style={[styles.messageEventButton, { borderColor: color }]}
                onPress={() =>
                  handleMessageEventAction(
                    room,
                    message,
                    eventCard.tertiaryActionText ?? "",
                  )
                }
              >
                <Text style={[styles.messageEventButtonText, { color }]}> 
                  {eventCard.tertiaryActionText}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderMessageBubble = (roomForMessage: MessageRoom, message: MessageItem) => {
    const isMe = message.sender === "me";

    if (message.eventCard) {
      return (
        <View
          key={message.id}
          style={[
            styles.messageRoomEventRow,
            isMe && styles.messageRoomEventRowMe,
          ]}
        >
          {!isMe && (
            <View style={styles.messageRoomAvatar}>
              <Text style={styles.messageRoomAvatarText}>
                {message.avatarText}
              </Text>
            </View>
          )}

          <View style={styles.messageRoomEventContent}>
            {!isMe && (
              <Text style={styles.messageRoomSenderName}>
                {message.senderName}
              </Text>
            )}
            {roomForMessage && renderMessageEventCard(roomForMessage, message, message.eventCard)}
            <Text
              style={[
                styles.messageRoomTime,
                isMe && styles.messageRoomTimeMe,
              ]}
            >
              {message.time}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View
        key={message.id}
        style={[
          styles.messageRoomBubbleRow,
          isMe && styles.messageRoomBubbleRowMe,
        ]}
      >
        {!isMe && (
          <View style={styles.messageRoomAvatar}>
            <Text style={styles.messageRoomAvatarText}>{message.avatarText}</Text>
          </View>
        )}

        <View style={styles.messageRoomBubbleStack}>
          {!isMe && (
            <Text style={styles.messageRoomSenderName}>{message.senderName}</Text>
          )}

          {isMe && <Text style={styles.messageRoomMyName}>나</Text>}

          <View style={styles.messageRoomBubbleLine}>
            {!isMe && (
              <View style={styles.messageRoomBubble}>
                <Text style={styles.messageRoomBubbleText}>{message.text}</Text>
              </View>
            )}

            <Text style={styles.messageRoomTime}>{message.time}</Text>

            {isMe && (
              <View style={styles.messageRoomBubbleMe}>
                <Text style={styles.messageRoomBubbleTextMe}>
                  {message.text}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  const getLatestActionableEventCard = useCallback((room: MessageRoom) => {
    return [...room.messages]
      .reverse()
      .find((message) =>
        Boolean(
          message.eventCard?.primaryActionText ||
            message.eventCard?.secondaryActionText ||
            message.eventCard?.tertiaryActionText,
        ),
      )?.eventCard;
  }, []);

  const getFallbackActionEventCard = useCallback((room: MessageRoom): MessageEventCard => {
    const currentValue = `${room.dateTimeText} · ${room.placeText}`;

    if (room.status === "changeRequested") {
      const latest = getLatestActionableEventCard(room);

      return {
        id: `fallback-change-${room.id}`,
        kind: "changeRequest",
        tag: "일정 변경",
        title: "변경 요청",
        currentLabel: "기존 일정",
        currentValue: latest?.currentValue ?? currentValue,
        nextLabel: "변경 일정",
        nextValue: latest?.nextValue ?? currentValue,
      };
    }

    return {
      id: `fallback-proposal-${room.id}`,
      kind: "proposal",
      tag: "제안",
      title: "약속 제안",
      nextLabel: "제안 일정",
      nextValue: currentValue,
    };
  }, [getLatestActionableEventCard]);

  const pickProfileImage = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "사진 접근 권한 필요",
          "프로필 사진을 선택하려면 사진첩 접근 권한이 필요해요.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets.length > 0) {
        setProfileImageUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert("사진 선택 실패", "프로필 사진을 불러오는 중 문제가 생겼어요.");
    }
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    hasHydratedProfileRef.current = false;

    getMyProfile()
      .then((profile) => {
        if (!profile) {
          hasHydratedProfileRef.current = true;
          return;
        }

        setProfileName(profile.display_name);
        setProfileUserId(profile.username);
        setProfileEditName(profile.display_name);
        setProfileEditUserId(profile.username);
        setProfileImageUri(profile.avatar_url);
        setSelectedProfilePreferences(profile.preferences);
        setProfileAvailabilityStatus(
          profile.availability_status === "busy" ? "busy" : "free",
        );
        hasHydratedProfileRef.current = true;
      })
      .catch(() => {
        hasHydratedProfileRef.current = true;
        Alert.alert("프로필 불러오기 실패", "서버 프로필을 불러오지 못했어요.");
      });
  }, [session?.user]);

  const loadServerFriends = useCallback(async () => {
    const currentUserId = session?.user.id;

    if (!currentUserId) {
      setServerProfileFriends([]);
      return;
    }

    try {
      const friends = await listMyFriends();
      const friendItems = friends.map(({ friendship, profile }: FriendProfile) => ({
        id: profile.id,
        name: profile.display_name,
        subText:
          friendship.status === "accepted"
            ? profile.username
            : friendship.addressee_id === currentUserId
              ? "받은 친구 요청"
              : "친구 요청 대기",
        avatar: getAvatarText(profile.display_name),
        friendshipId: friendship.id,
        status: friendship.status,
        isIncoming:
          friendship.status === "pending" &&
          friendship.addressee_id === currentUserId,
      }));
      const dedupedFriendItems = Array.from(
        friendItems
          .reduce((byProfileId, friend) => {
            const current = byProfileId.get(friend.id);

            if (!current) {
              byProfileId.set(friend.id, friend);
              return byProfileId;
            }

            if (current.status !== "accepted" && friend.status === "accepted") {
              byProfileId.set(friend.id, friend);
              return byProfileId;
            }

            if (!current.isIncoming && friend.isIncoming) {
              byProfileId.set(friend.id, friend);
            }

            return byProfileId;
          }, new Map<string, ProfileFriendItem>())
          .values(),
      );

      setServerProfileFriends(dedupedFriendItems);
    } catch {
      Alert.alert("친구 동기화 실패", "서버 친구 목록을 불러오지 못했어요.");
    }
  }, [session?.user.id]);

  useEffect(() => {
    loadServerFriends();
  }, [loadServerFriends]);

  const runProfileFriendSearch = useCallback(async () => {
    if (!session?.user) {
      Alert.alert("로그인 필요", "친구를 찾으려면 먼저 Gati 계정에 연결해주세요.");
      return;
    }

    setIsProfileFriendSearchBusy(true);

    try {
      const profiles = await searchProfiles(profileFriendSearchText);
      const relatedProfileIds = new Set(profileFriends.map((friend) => friend.id));

      setProfileFriendSearchResults(
        profiles
          .filter((profile) => !relatedProfileIds.has(profile.id))
          .map((profile) => ({
            id: profile.id,
            name: profile.display_name,
            subText: profile.username,
            avatar: getAvatarText(profile.display_name),
            isRemote: true,
          })),
      );
    } catch {
      Alert.alert("친구 검색 실패", "친구를 검색하지 못했어요.");
    } finally {
      setIsProfileFriendSearchBusy(false);
    }
  }, [profileFriendSearchText, profileFriends, session?.user]);

  const sendFriendRequest = useCallback(
    async (profileId: string) => {
      try {
        await requestFriend(profileId);
        await loadServerFriends();
        setProfileFriendSearchResults((prev) =>
          prev.filter((profile) => profile.id !== profileId),
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "친구 요청을 보내지 못했어요.";
        Alert.alert("친구 요청 실패", message);
      }
    },
    [loadServerFriends],
  );

  const acceptFriendRequest = useCallback(
    async (friendshipId: string) => {
      try {
        await updateFriendshipStatus(friendshipId, "accepted");
        await loadServerFriends();
      } catch {
        Alert.alert("친구 수락 실패", "친구 요청을 수락하지 못했어요.");
      }
    },
    [loadServerFriends],
  );

  const openPublicProfile = useCallback(async (profileId: string) => {
    try {
      const profile = await getProfileById(profileId);

      if (!profile) {
        Alert.alert("프로필 없음", "프로필을 찾지 못했어요.");
        return;
      }

      setViewedProfile(profile);
    } catch {
      Alert.alert("프로필 불러오기 실패", "상대 프로필을 불러오지 못했어요.");
    }
  }, []);

  const saveProfileToServer = useCallback(
    async ({
      nextName = profileName,
      nextId = profileUserId,
      nextPreferences = selectedProfilePreferences,
      nextAvailabilityStatus = profileAvailabilityStatus,
    }: {
      nextName?: string;
      nextId?: string;
      nextPreferences?: string[];
      nextAvailabilityStatus?: "free" | "busy";
    } = {}) => {
      const userId = session?.user.id;

      if (!userId) return null;

      return upsertProfile({
        id: userId,
        displayName: nextName,
        username: nextId,
        authIdentifier: session?.user.email ?? session?.user.phone ?? null,
        avatarUrl: profileImageUri,
        availabilityStatus: nextAvailabilityStatus,
        preferences: nextPreferences,
      });
    },
    [
      profileAvailabilityStatus,
      profileImageUri,
      profileName,
      profileUserId,
      selectedProfilePreferences,
      session?.user.email,
      session?.user.id,
      session?.user.phone,
    ],
  );

  useEffect(() => {
    if (!session?.user || !hasHydratedProfileRef.current) return;

    const timer = setTimeout(() => {
      if (isSavingProfileRef.current) return;

      isSavingProfileRef.current = true;
      saveProfileToServer()
        .catch(() => undefined)
        .finally(() => {
          isSavingProfileRef.current = false;
        });
    }, 500);

    return () => clearTimeout(timer);
  }, [
    profileAvailabilityStatus,
    profileImageUri,
    profileName,
    profileUserId,
    saveProfileToServer,
    selectedProfilePreferences,
    session?.user,
  ]);

  const requestProfileLoginCode = useCallback(async () => {
    const email = profileAuthEmail.trim();

    if (email.length === 0) {
      Alert.alert("이메일 필요", "로그인 코드를 받을 이메일을 입력해주세요.");
      return;
    }

    setIsProfileAuthBusy(true);

    try {
      await requestLoginCode(email);
      setHasRequestedProfileAuthCode(true);
      Alert.alert("코드 전송", "이메일로 로그인 코드를 보냈어요.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "로그인 코드를 보내지 못했어요.";
      Alert.alert("코드 전송 실패", message);
    } finally {
      setIsProfileAuthBusy(false);
    }
  }, [profileAuthEmail, requestLoginCode]);

  const verifyProfileLoginCode = useCallback(async () => {
    const email = profileAuthEmail.trim();
    const code = profileAuthCode.trim();

    if (email.length === 0 || code.length === 0) {
      Alert.alert("코드 필요", "이메일과 로그인 코드를 모두 입력해주세요.");
      return;
    }

    setIsProfileAuthBusy(true);

    try {
      await verifyLoginCode(email, code, {
        displayName: profileName,
        username: profileUserId,
      });
      await saveProfileToServer();
      setProfileAuthCode("");
      Alert.alert("로그인 완료", "이제 이 프로필을 서버에 동기화할 수 있어요.");
    } catch {
      Alert.alert("로그인 실패", "코드를 확인하고 다시 시도해주세요.");
    } finally {
      setIsProfileAuthBusy(false);
    }
  }, [
    profileAuthCode,
    profileAuthEmail,
    profileName,
    profileUserId,
    saveProfileToServer,
    verifyLoginCode,
  ]);

  const signInProfileWithPassword = useCallback(async () => {
    const email = profileAuthEmail.trim();

    if (email.length === 0 || profileAuthPassword.length === 0) {
      Alert.alert("로그인 정보 필요", "이메일과 비밀번호를 모두 입력해주세요.");
      return;
    }

    setIsProfileAuthBusy(true);

    try {
      await signInWithEmailPassword(email, profileAuthPassword, {
        displayName: profileName,
        username: profileUserId,
      });
      await saveProfileToServer();
      setProfileAuthCode("");
      setProfileAuthPassword("");
      Alert.alert("로그인 완료", "Gati 계정에 연결했어요.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "비밀번호 로그인을 완료하지 못했어요.";
      Alert.alert("로그인 실패", message);
    } finally {
      setIsProfileAuthBusy(false);
    }
  }, [
    profileAuthEmail,
    profileAuthPassword,
    profileName,
    profileUserId,
    saveProfileToServer,
    signInWithEmailPassword,
  ]);

  const finishAuthProfile = useCallback(
    (profile: { displayName: string; username: string; authIdentifier?: string | null }) => {
      setProfileName(profile.displayName);
      setProfileUserId(profile.username);
      setProfileEditName(profile.displayName);
      setProfileEditUserId(profile.username);
      setProfileAuthEmail("");
      setProfileAuthCode("");
      setProfileAuthPassword("");
      setAuthError("");
    },
    [],
  );

  const signInWithOAuthProvider = useCallback(
    async (provider: Provider) => {
      const redirectTo =
        Platform.OS === "web"
          ? Linking.createURL("auth/callback")
          : "gati://auth/callback";

      setIsAuthBusy(true);
      setAuthError("");

      try {
        console.log("Gati OAuth redirectTo", redirectTo);
        const authUrl = await createOAuthUrl(provider, redirectTo);
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectTo);

        if (result.type !== "success") {
          setAuthError("로그인이 취소되었거나 앱으로 돌아오지 못했어요.");
          return;
        }

        const nextSession = await completeOAuthSignIn(result.url);
        const user = nextSession?.user;
        const metadata = user?.user_metadata ?? {};
        const displayName =
          String(metadata.full_name ?? metadata.name ?? metadata.nickname ?? "")
            .trim() ||
          user?.email?.split("@")[0] ||
          "Gati 사용자";
        const username = `@gatti_${user?.id.slice(0, 8) ?? Date.now().toString(36)}`;

        finishAuthProfile({
          displayName,
          username,
          authIdentifier: user?.email ?? user?.phone ?? null,
        });
      } catch (error) {
        setAuthError(
          error instanceof Error
            ? error.message
            : "소셜 로그인을 완료하지 못했어요.",
        );
      } finally {
        setIsAuthBusy(false);
      }
    },
    [
      completeOAuthSignIn,
      createOAuthUrl,
      finishAuthProfile,
    ],
  );

  const openProfileEditSheet = useCallback(() => {
    setProfileEditName(profileName);
    setProfileEditUserId(profileUserId);
    setActiveProfileSheet("editProfile");
  }, [profileName, profileUserId]);

  const saveProfileEdit = useCallback(async () => {
    const nextName = profileEditName.trim() || "김지후";
    const rawId = profileEditUserId.trim() || "@gatti_jihu";
    const nextId = rawId.startsWith("@") ? rawId : `@${rawId}`;

    setProfileName(nextName);
    setProfileUserId(nextId);
    setActiveProfileSheet(null);

    try {
      await saveProfileToServer({
        nextName,
        nextId,
      });
    } catch {
      Alert.alert("프로필 저장 실패", "서버 프로필 저장에 실패했어요.");
    }
  }, [profileEditName, profileEditUserId, saveProfileToServer]);

  const toggleProfileAvailabilitySlot = useCallback((time: string, day: string) => {
    const key = makeProfileAvailabilityKey(time, day);

    setProfileAvailabilitySlots((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }, []);

  const toggleProfilePreference = useCallback((preference: string) => {
    setSelectedProfilePreferences((prev) =>
      prev.includes(preference)
        ? prev.filter((item) => item !== preference)
        : [...prev, preference],
    );
  }, []);

  const addProfileCustomPreference = useCallback(() => {
    const nextPreference = profileCustomPreferenceText.trim();

    if (nextPreference.length === 0) return;

    setSelectedProfilePreferences((prev) =>
      prev.includes(nextPreference) ? prev : [...prev, nextPreference],
    );
    setProfileCustomPreferenceText("");
  }, [profileCustomPreferenceText]);

  const profilePreferenceEditOptions = useMemo(
    () => Array.from(new Set([...profilePreferenceOptions, ...selectedProfilePreferences])),
    [selectedProfilePreferences],
  );

  const renderProfileAvailabilityGrid = (editable = false) => {
    const renderGridRows = () => (
      <>
        {profileAvailabilityStartTimes.map((time, rowIndex) => (
          <View key={`profile-time-${time}`} style={styles.availabilityTimeRowGrid}>
            <Text style={styles.availabilityTimeText}>{time}</Text>
            <View style={styles.availabilityGridRow}>
              {profileWeekDayLabels.map((day) => {
                const slotKey = makeProfileAvailabilityKey(time, day);
                const isAvailable = profileAvailabilitySlots.includes(slotKey);

                return (
                  <TouchableOpacity
                    key={`profile-slot-${time}-${day}`}
                    activeOpacity={editable ? 0.82 : 1}
                    disabled={!editable}
                    style={styles.availabilityGridCellTouch}
                    onPress={() => toggleProfileAvailabilitySlot(time, day)}
                  >
                    <View
                      style={[
                        styles.availabilityGridCell,
                        rowIndex === 0 && styles.availabilityGridCellTop,
                        editable && styles.availabilityGridCellEditable,
                      ]}
                    >
                      {editable && isAvailable && (
                        <View style={styles.availabilitySlotBlock} />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        <View style={styles.availabilityBottomTimeRow}>
          <Text style={styles.availabilityBottomTimeText}>24:00</Text>
          <View style={styles.availabilityBottomGridLine} />
        </View>
      </>
    );

    return (
      <>
        <View style={styles.availabilityScheduleHeader}>
          <View style={styles.availabilityTimeSpacer} />
          {profileWeekDayLabels.map((day) => (
            <Text key={`profile-day-${day}`} style={styles.availabilityDayText}>
              {day}
            </Text>
          ))}
        </View>

        <View style={styles.availabilityScheduleBody}>
          {renderGridRows()}

          {!editable && (
            <View pointerEvents="none" style={styles.availabilityMergedLayer}>
              <View style={styles.availabilityMergedTimeSpacer} />
              {profileWeekDayLabels.map((day) => (
                <View key={`profile-merged-${day}`} style={styles.availabilityMergedDayColumn}>
                  {getProfileAvailabilityRangesForDay(day, profileAvailabilitySlots).map(
                    (range) => (
                      <View
                        key={`profile-merged-${day}-${range.startIndex}-${range.length}`}
                        style={[
                          styles.availabilityMergedBlock,
                          {
                            top: range.startIndex * PROFILE_AVAILABILITY_ROW_HEIGHT + 3,
                            height: range.length * PROFILE_AVAILABILITY_ROW_HEIGHT - 6,
                          },
                        ]}
                      />
                    ),
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      </>
    );
  };

  const renderLightningPromiseCard = (lightning: LightningPromise) => {
    const currentUserId = session?.user.id ?? "me";
    const acceptedParticipants = lightning.participants.filter(
      (participant) => participant.status === "accepted",
    );
    const requestedParticipants = lightning.participants.filter(
      (participant) => participant.status === "requested",
    );
    const myParticipant = lightning.participants.find(
      (participant) => participant.id === currentUserId,
    );
    const isCreator = lightning.creatorId === currentUserId;
    const isJoined = myParticipant?.status === "accepted";
    const isRequested = myParticipant?.status === "requested";
    const isInterested = lightning.interested.includes(currentUserId);
    const isFull = acceptedParticipants.length >= lightning.capacity;
    const isActionDisabled = isCreator || isJoined || isRequested || isFull;
    const minutesLeft = Math.max(
      0,
      30 - Math.floor((Date.now() - lightning.createdAt) / (60 * 1000)),
    );

    return (
      <View key={lightning.id} style={styles.lightningCard}>
        <View style={styles.lightningCardTopRow}>
          <Text style={styles.lightningIcon}>⚡</Text>
          <View style={styles.lightningCardTitleBox}>
            <Text style={styles.lightningCardTitle}>{lightning.title}</Text>
            <Text style={styles.lightningCardMeta}>
              {lightning.placeText} · {lightning.timeText}
            </Text>
          </View>
          <Text style={styles.lightningCategoryBadge}>{lightning.category}</Text>
        </View>

        {lightning.message.length > 0 && (
          <Text style={styles.lightningMessage}>{lightning.message}</Text>
        )}

        <View style={styles.lightningStatusRow}>
          <Text style={styles.lightningStatusText}>
            모집 {acceptedParticipants.length}/{lightning.capacity}명
          </Text>
          <Text style={styles.lightningStatusText}>
            {lightning.status === "confirmed"
              ? "확정"
              : isFull
                ? "모집 마감"
                : `${minutesLeft}분 남음`}
          </Text>
          <Text style={styles.lightningStatusText}>{lightning.visibility}</Text>
        </View>

        <View style={styles.lightningActionRow}>
          <TouchableOpacity
            activeOpacity={0.86}
            disabled={isActionDisabled}
            style={[
              styles.lightningJoinButton,
              isActionDisabled && styles.lightningButtonDisabled,
            ]}
            onPress={() => joinLightningPromise(lightning.id)}
          >
            <Text style={styles.lightningJoinButtonText}>
              {isCreator
                ? "내 번개"
                : isJoined
                ? "참여 완료"
                : isRequested
                  ? "승인 대기"
                  : isFull
                    ? "마감"
                    : "참여하기"}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.86}
            style={[
              styles.lightningInterestButton,
              isInterested && styles.lightningInterestButtonActive,
            ]}
            onPress={() => toggleLightningInterest(lightning.id)}
          >
            <Text
              style={[
                styles.lightningInterestButtonText,
                isInterested && styles.lightningInterestButtonTextActive,
              ]}
            >
              관심 있음
            </Text>
          </TouchableOpacity>
        </View>

        {isCreator && requestedParticipants.length > 0 && (
          <View style={styles.lightningRequestBox}>
            <Text style={styles.lightningRequestTitle}>참여 요청</Text>
            {requestedParticipants.map((participant) => (
              <View key={participant.id} style={styles.lightningRequestRow}>
                <Text style={styles.lightningRequestName}>{participant.name}</Text>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.lightningApproveButton}
                  onPress={() =>
                    approveLightningRequest(lightning.id, participant.id)
                  }
                >
                  <Text style={styles.lightningApproveButtonText}>승인</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.lightningDeclineButton}
                  onPress={() =>
                    declineLightningRequest(lightning.id, participant.id)
                  }
                >
                  <Text style={styles.lightningDeclineButtonText}>거절</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const renderProfileSheet = () => {
    if (activeProfileSheet === null) return null;

    return (
      <View style={styles.profileSheetOverlay}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.profileSheetBackdrop}
          onPress={() => setActiveProfileSheet(null)}
        />

        <View style={styles.profileSheetCard}>
          <View style={styles.profileSheetHeader}>
            <Text style={styles.profileSheetTitle}>
              {activeProfileSheet === "editProfile"
                ? "프로필 편집"
                : activeProfileSheet === "availability"
                  ? "기본 가능 시간 편집"
                  : activeProfileSheet === "friends"
                    ? "나의 친구"
                    : "약속 선호 편집"}
            </Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setActiveProfileSheet(null)}
              style={styles.profileSheetCloseButton}
            >
              <Text style={styles.profileSheetCloseText}>×</Text>
            </TouchableOpacity>
          </View>

          {activeProfileSheet === "editProfile" && (
            <View>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.profileSheetPhotoButton}
                onPress={pickProfileImage}
              >
                <View style={styles.profileSheetPhotoPreview}>
                  <Image
                    source={
                      profileImageUri
                        ? { uri: profileImageUri }
                        : require("../../assets/images/Sample_User_Icon.png")
                    }
                    style={styles.profileSheetPhotoImage}
                    resizeMode="cover"
                  />
                </View>
                <View style={styles.profileSheetPhotoTextBox}>
                  <Text style={styles.profileSheetPhotoTitle}>프로필 사진</Text>
                  <Text style={styles.profileSheetPhotoSubtitle}>사진첩에서 선택</Text>
                </View>
                <Text style={styles.profileSheetActionChevron}>›</Text>
              </TouchableOpacity>

              <Text style={styles.profileSheetLabel}>이름</Text>
              <TextInput
                style={styles.profileSheetInput}
                value={profileEditName}
                onChangeText={setProfileEditName}
                placeholder="이름"
                placeholderTextColor="rgba(255,255,255,0.35)"
              />

              <Text style={styles.profileSheetLabel}>gatti ID</Text>
              <TextInput
                style={styles.profileSheetInput}
                value={profileEditUserId}
                onChangeText={setProfileEditUserId}
                placeholder="@gatti_jihu"
                placeholderTextColor="rgba(255,255,255,0.35)"
                autoCapitalize="none"
              />

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.profileSheetPrimaryButton}
                onPress={saveProfileEdit}
              >
                <Text style={styles.profileSheetPrimaryButtonText}>저장</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeProfileSheet === "availability" && (
            <View>
              <Text style={styles.profileSheetHelpText}>
                1시간 단위로 가능한 칸을 눌러 켜고 끌 수 있어요.
              </Text>
              <ScrollView
                style={styles.profileSheetAvailabilityScroll}
                showsVerticalScrollIndicator={true}
              >
                <View style={styles.profileSheetAvailabilityBox}>
                  {renderProfileAvailabilityGrid(true)}
                </View>
              </ScrollView>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.profileSheetPrimaryButton}
                onPress={() => setActiveProfileSheet(null)}
              >
                <Text style={styles.profileSheetPrimaryButtonText}>완료</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeProfileSheet === "friends" && (
            <View>
              <View style={styles.profilePreferenceDirectRow}>
                <TextInput
                  style={styles.profilePreferenceDirectInput}
                  value={profileFriendSearchText}
                  onChangeText={setProfileFriendSearchText}
                  placeholder="이름 또는 @gatti ID"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  autoCapitalize="none"
                  onSubmitEditing={runProfileFriendSearch}
                  returnKeyType="search"
                />
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.profilePreferenceDirectButton}
                  onPress={runProfileFriendSearch}
                  disabled={isProfileFriendSearchBusy}
                >
                  <Text style={styles.profilePreferenceDirectButtonText}>
                    검색
                  </Text>
                </TouchableOpacity>
              </View>

              {profileFriendSearchResults.length > 0 && (
                <View style={styles.profileFriendSearchResultBox}>
                  {profileFriendSearchResults.map((profile) => (
                    <TouchableOpacity
                      key={`friend-search-${profile.id}`}
                      activeOpacity={0.86}
                      style={styles.profileFriendRow}
                      onPress={() => openPublicProfile(profile.id)}
                    >
                      <View style={styles.profileFriendAvatar}>
                        <Text style={styles.profileFriendAvatarText}>
                          {profile.avatar}
                        </Text>
                      </View>
                      <View style={styles.profileFriendTextBox}>
                        <Text style={styles.profileFriendName}>{profile.name}</Text>
                        <Text style={styles.profileFriendSubText}>
                          {profile.subText}
                        </Text>
                      </View>
                      <TouchableOpacity
                        activeOpacity={0.86}
                        onPress={() => sendFriendRequest(profile.id)}
                      >
                        <Text style={styles.profileFriendActionText}>요청</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <ScrollView
                style={styles.profileFriendsListScroll}
                showsVerticalScrollIndicator={false}
              >
                {profileFriends.length === 0 && (
                  <Text style={styles.profileFriendsEmptyText}>
                    아직 추가된 친구가 없어요.
                  </Text>
                )}
                {profileFriends.map((friend, index) => (
                  <TouchableOpacity
                    key={`profile-friend-${friend.friendshipId ?? friend.id}`}
                    activeOpacity={0.86}
                    style={[
                      styles.profileFriendRow,
                      index > 0 && styles.profileFriendRowDivider,
                    ]}
                    onPress={() => openPublicProfile(friend.id)}
                  >
                    <View style={styles.profileFriendAvatar}>
                      <Text style={styles.profileFriendAvatarText}>
                        {friend.avatar}
                      </Text>
                    </View>

                    <View style={styles.profileFriendTextBox}>
                      <Text style={styles.profileFriendName}>{friend.name}</Text>
                      <Text style={styles.profileFriendSubText}>
                        {friend.subText}
                      </Text>
                    </View>

                    {friend.isIncoming && friend.friendshipId ? (
                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.profileFriendAcceptButton}
                        onPress={() => acceptFriendRequest(friend.friendshipId ?? "")}
                      >
                        <Text style={styles.profileFriendAcceptButtonText}>
                          수락
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={styles.profileFriendChevron}>
                        {friend.status === "pending" ? "대기" : "›"}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.profileSheetPrimaryButton}
                onPress={() => setActiveProfileSheet(null)}
              >
                <Text style={styles.profileSheetPrimaryButtonText}>완료</Text>
              </TouchableOpacity>
            </View>
          )}

          {activeProfileSheet === "preferences" && (
            <View>
              <Text style={styles.profileSheetHelpText}>
                자주 잡는 약속 유형과 장소를 선택해요.
              </Text>
              <View style={styles.profileSheetPreferenceWrap}>
                {profilePreferenceEditOptions.map((preference) => {
                  const isSelected = selectedProfilePreferences.includes(preference);

                  return (
                    <TouchableOpacity
                      key={`profile-preference-edit-${preference}`}
                      activeOpacity={0.86}
                      style={[
                        styles.profileSheetPreferenceChip,
                        isSelected && styles.profileSheetPreferenceChipSelected,
                      ]}
                      onPress={() => toggleProfilePreference(preference)}
                    >
                      <Text
                        style={[
                          styles.profileSheetPreferenceText,
                          isSelected && styles.profileSheetPreferenceTextSelected,
                        ]}
                      >
                        {preference}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.profilePreferenceDirectRow}>
                <TextInput
                  style={styles.profilePreferenceDirectInput}
                  value={profileCustomPreferenceText}
                  onChangeText={setProfileCustomPreferenceText}
                  placeholder="직접 입력"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  onSubmitEditing={addProfileCustomPreference}
                  returnKeyType="done"
                />
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.profilePreferenceDirectButton}
                  onPress={addProfileCustomPreference}
                >
                  <Text style={styles.profilePreferenceDirectButtonText}>추가</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.profileSheetPrimaryButton}
                onPress={() => setActiveProfileSheet(null)}
              >
                <Text style={styles.profileSheetPrimaryButtonText}>완료</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderPublicProfileSheet = () => {
    if (!viewedProfile) return null;

    const isFriend = profileFriends.some(
      (friend) => friend.id === viewedProfile.id && friend.status === "accepted",
    );
    const hasPendingRequest = profileFriends.some(
      (friend) => friend.id === viewedProfile.id && friend.status === "pending",
    );

    return (
      <View style={styles.profileSheetOverlay}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.profileSheetBackdrop}
          onPress={() => setViewedProfile(null)}
        />

        <View style={styles.profileSheetCard}>
          <View style={styles.profileSheetHeader}>
            <Text style={styles.profileSheetTitle}>프로필</Text>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.profileSheetCloseButton}
              onPress={() => setViewedProfile(null)}
            >
              <Text style={styles.profileSheetCloseText}>×</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.publicProfileHeader}>
            <View style={styles.publicProfileAvatar}>
              {viewedProfile.avatar_url ? (
                <Image
                  source={{ uri: viewedProfile.avatar_url }}
                  style={styles.publicProfileAvatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.publicProfileAvatarText}>
                  {getAvatarText(viewedProfile.display_name)}
                </Text>
              )}
            </View>
            <View style={styles.publicProfileInfo}>
              <Text style={styles.publicProfileName}>
                {viewedProfile.display_name}
              </Text>
              <Text style={styles.publicProfileId}>{viewedProfile.username}</Text>
              <Text
                style={[
                  styles.publicProfileStatus,
                  viewedProfile.availability_status === "busy" &&
                    styles.publicProfileStatusBusy,
                ]}
              >
                {viewedProfile.availability_status === "busy"
                  ? "바쁨"
                  : "약속 가능"}
              </Text>
            </View>
          </View>

          <Text style={styles.profileSheetLabel}>관심 약속</Text>
          <View style={styles.profileSheetPreferenceWrap}>
            {(viewedProfile.preferences ?? []).length === 0 ? (
              <Text style={styles.profileSheetHelpText}>
                아직 공개된 관심 약속이 없어요.
              </Text>
            ) : (
              viewedProfile.preferences.map((preference) => (
                <View
                  key={`public-profile-preference-${preference}`}
                  style={[
                    styles.profileSheetPreferenceChip,
                    styles.profileSheetPreferenceChipSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.profileSheetPreferenceText,
                      styles.profileSheetPreferenceTextSelected,
                    ]}
                  >
                    {preference}
                  </Text>
                </View>
              ))
            )}
          </View>

          {!isFriend && (
            <TouchableOpacity
              activeOpacity={0.86}
              disabled={hasPendingRequest}
              style={[
                styles.profileSheetPrimaryButton,
                hasPendingRequest && styles.profileSheetPrimaryButtonDisabled,
              ]}
              onPress={() => {
                sendFriendRequest(viewedProfile.id);
                setViewedProfile(null);
              }}
            >
              <Text style={styles.profileSheetPrimaryButtonText}>
                {hasPendingRequest ? "친구 요청 대기 중" : "친구 요청"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderMessageRoomStatusActions = (room: MessageRoom, statusColor: string) => {
    if (room.status === "cancelled") {
      return (
        <Text style={[styles.messageRoomClosedStatusText, { color: statusColor }]}>
          취소됨
        </Text>
      );
    }

    if (room.status === "needsResponse" || room.status === "changeRequested") {
      const actionEventCard = getLatestActionableEventCard(room) ?? getFallbackActionEventCard(room);
      const respondOnServer = async (
        response: "accepted" | "declined",
        message: string,
        eventCard: MessageEventCard,
      ) => {
        if (!isUuid(room.id) || !session?.user) return false;

        try {
          await respondToPromise({
            promiseId: room.id,
            response,
            message,
            eventCard:
              response === "accepted"
                ? {
                    kind: "accepted",
                    tag: "수락",
                    title:
                      eventCard.kind === "changeRequest"
                        ? "변경 요청 수락"
                        : "약속 수락",
                    description: "내가 이 일정을 수락했어요",
                    nextValue:
                      eventCard.nextValue ??
                      `${room.dateTimeText} · ${room.placeText}`,
                  }
                : {
                    kind: "declined",
                    tag: "거절",
                    title:
                      eventCard.kind === "changeRequest"
                        ? "변경 요청 거절"
                        : "제안 거절",
                    description: "내가 이 일정을 거절했어요",
                    currentValue:
                      eventCard.nextValue ??
                      eventCard.currentValue ??
                      `${room.dateTimeText} · ${room.placeText}`,
                  },
          });
          await loadServerPromiseRooms();
          return true;
        } catch {
          Alert.alert("응답 실패", "서버에 응답을 저장하지 못했어요.");
          return true;
        }
      };

      return (
        <View style={styles.messageRoomStatusActionRow}>
          <TouchableOpacity
            activeOpacity={0.86}
            style={[styles.messageRoomStatusMiniButton, { backgroundColor: statusColor }]}
            onPress={async () => {
              if (
                await respondOnServer(
                  "accepted",
                  "좋아요, 이 일정으로 할게요!",
                  actionEventCard,
                )
              )
                return;
              acceptMessageRoomEvent(room, actionEventCard);
            }}
          >
            <Text style={styles.messageRoomStatusMiniButtonText}>수락</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.messageRoomStatusMiniButtonGhost}
            onPress={async () => {
              if (
                await respondOnServer(
                  "declined",
                  "이번 시간은 어려울 것 같아요.",
                  actionEventCard,
                )
              )
                return;
              declineMessageRoomEvent(room, actionEventCard);
            }}
          >
            <Text style={styles.messageRoomStatusMiniButtonGhostText}>거절</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.86}
            style={[styles.messageRoomStatusMiniButtonGhost, { borderColor: statusColor }]}
            onPress={() => resuggestMessageRoomEvent(room, actionEventCard)}
          >
            <Text style={[styles.messageRoomStatusMiniButtonGhostText, { color: statusColor }]}>재제안</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <TouchableOpacity
        activeOpacity={0.86}
        style={[styles.messageRoomStatusButton, { backgroundColor: statusColor }]}
        onPress={() => requestChangeFromMessageRoom(room)}
      >
        <Text style={styles.messageRoomStatusButtonText}>변경 요청</Text>
      </TouchableOpacity>
    );
  };

  const renderMessageChangeRequestComposer = (room: MessageRoom, statusColor: string) => {
    return (
      <KeyboardAvoidingView
        style={styles.messageRoomScreen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={styles.messageRoomHeader}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveMessageChangeDraftRoomId(null)}
            style={styles.messageRoomBackButton}
          >
            <Text style={styles.messageRoomBackText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.messageRoomHeaderTitleBox}>
            <Text style={styles.messageRoomHeaderTitle}>변경 요청</Text>
            <Text style={styles.messageRoomHeaderSubtitle}>{room.title}</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveMessageChangeDraftRoomId(null)}
          >
            <Text style={styles.messageRoomDetailText}>닫기</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.messageRoomScroll}
          contentContainerStyle={styles.messageRoomScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.messageChangeComposerCard}>
            <Text style={[styles.messageChangeComposerBadge, { color: statusColor }]}>
              일정 변경
            </Text>
            <Text style={styles.messageChangeComposerTitle}>
              어떤 일정으로 변경할까요?
            </Text>
            <Text style={styles.messageChangeComposerSubtitle}>
              변경 요청을 보내면 기존 응답 현황은 초기화되고, 단톡에서는 1명 응답 완료 상태로 다시 조율돼요.
            </Text>

            <View style={styles.messageChangeCurrentBox}>
              <Text style={styles.messageEventLabel}>기존 일정</Text>
              <Text style={styles.messageEventValue}>
                {room.dateTimeText} · {room.placeText}
              </Text>
            </View>

            <Text style={styles.promiseFormLabel}>변경 일시</Text>
            <TextInput
              style={styles.promiseFormInput}
              value={messageChangeDateTimeText}
              onChangeText={setMessageChangeDateTimeText}
              placeholder="예) 5.17 (토) 오후 2:00"
              placeholderTextColor="rgba(255,255,255,0.35)"
            />

            <Text style={styles.promiseFormLabel}>변경 장소</Text>
            <TextInput
              style={styles.promiseFormInput}
              value={messageChangePlaceText}
              onChangeText={setMessageChangePlaceText}
              placeholder="예) 온라인 / 한강공원"
              placeholderTextColor="rgba(255,255,255,0.35)"
            />

            <Text style={styles.promiseFormLabel}>함께 보낼 메세지</Text>
            <TextInput
              style={[styles.promiseFormInput, styles.promiseFormMessageInput]}
              value={messageChangeRequestText}
              onChangeText={setMessageChangeRequestText}
              multiline={true}
              textAlignVertical="top"
              placeholder="상대에게 보낼 메세지"
              placeholderTextColor="rgba(255,255,255,0.35)"
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.86}
            style={[styles.promiseResuggestSubmitButton, { backgroundColor: statusColor }]}
            onPress={() => submitMessageRoomChangeRequest(room)}
          >
            <Text style={styles.promisePrimaryButtonText}>변경 요청 보내기</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  };

  const renderMessageRoom = () => {
    const room = messageRooms.find((item) => item.id === activeMessageRoomId);

    if (!room) return null;

    const statusColor = getMessageStatusColor(room.status);

    if (activeMessageChangeDraftRoomId === room.id) {
      return renderMessageChangeRequestComposer(room, statusColor);
    }

    return (
      <KeyboardAvoidingView
        style={styles.messageRoomScreen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={styles.messageRoomHeader}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveMessageRoomId(null)}
            style={styles.messageRoomBackButton}
          >
            <Text style={styles.messageRoomBackText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.messageRoomHeaderTitleBox}>
            <Text style={styles.messageRoomHeaderTitle}>{room.title}</Text>
            <Text style={styles.messageRoomHeaderSubtitle}>
              {room.participantsText}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => openPromiseScreenFromRoom(room)}
          >
            <Text style={styles.messageRoomDetailText}>상세</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.messageRoomScroll}
          contentContainerStyle={styles.messageRoomScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.messageRoomStatusCard}>
            <View style={styles.messageRoomStatusLine}>
              <Text style={[styles.messageRoomStatusText, { color: statusColor }]}>
                {room.statusText}
              </Text>
              {room.responseText && (
                <Text
                  style={[
                    styles.messageRoomStatusText,
                    styles.messageRoomResponseText,
                    { color: statusColor },
                  ]}
                >
                  {room.responseText}
                </Text>
              )}
            </View>

            <Text style={styles.messageRoomStatusTitle}>{room.title}</Text>
            <Text style={styles.messageRoomStatusMeta}>
              {room.participantsText}
            </Text>
            <Text style={styles.messageRoomStatusMeta}>
              {room.dateTimeText} · {room.placeText}
            </Text>

            <Text style={styles.messageRoomStatusHelp}>
              {room.status === "coordinating"
                ? "1명만 더 응답하면 확정 가능"
                : room.status === "needsResponse"
                  ? "내 응답이 필요해요"
                  : room.status === "changeRequested"
                    ? "일정 변경 요청이 도착했어요"
                    : room.status === "cancelled"
                      ? "응답이 완료되어 취소된 약속이에요"
                      : "약속이 확정되었어요"}
            </Text>

            <View style={styles.messageRoomStatusBottomRow}>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.messageRoomStatusOutlineButton}
                onPress={() => openPromiseScreenFromRoom(room)}
              >
                <Text style={styles.messageRoomStatusOutlineButtonText}>
                  {room.status === "coordinating"
                    ? "진행 상황 보기"
                    : room.status === "confirmed"
                      ? "상세 보기"
                      : room.status === "cancelled"
                        ? "취소 내역"
                      : "상세"}
                </Text>
              </TouchableOpacity>

              {renderMessageRoomStatusActions(room, statusColor)}
            </View>
          </View>

          <View style={styles.messageDateChip}>
            <Text style={styles.messageDateChipText}>오늘</Text>
          </View>

          {room.messages.map((message) => renderMessageBubble(room, message))}
        </ScrollView>

        {isMessageActionPanelOpen && (
          <View style={styles.messageActionPanel}>
            {[
              { label: "앨범", icon: "▧" },
              { label: "카메라", icon: "◉" },
              { label: "일정", icon: "□" },
              { label: "위치", icon: "⌖" },
              { label: "투표", icon: "✓" },
              { label: "파일", icon: "⌁" },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                activeOpacity={0.86}
                style={styles.messageActionPanelGridButton}
                onPress={() => sendKakaoPlusAction(room, item.label)}
              >
                <View style={styles.messageActionPanelIconCircle}>
                  <Text style={styles.messageActionPanelIconText}>{item.icon}</Text>
                </View>
                <Text style={styles.messageActionPanelGridTitle}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.messageRoomInputArea}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.messageRoomPlusButton,
              isMessageActionPanelOpen && styles.messageRoomPlusButtonActive,
            ]}
            onPress={handleMessageRoomPlusPress}
          >
            <Text style={styles.messageRoomPlusText}>+</Text>
          </TouchableOpacity>

          <TextInput
            style={styles.messageRoomInputBox}
            value={messageDraft}
            onChangeText={setMessageDraft}
            placeholder="메세지 입력"
            placeholderTextColor="rgba(255,255,255,0.35)"
            returnKeyType="send"
            onSubmitEditing={() => handleMessageRoomSendPress(room)}
          />

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.messageRoomSendButton}
            onPress={() => handleMessageRoomSendPress(room)}
          >
            <Text style={styles.messageRoomSendText}>↗</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  };

  const renderMessageInbox = () => {
    return (
      <>
        <View style={styles.simpleTopBar}>
          <Text style={styles.simpleTopBarTitle}>메세지</Text>
        </View>

        <ScrollView
          style={styles.subTabScroll}
          contentContainerStyle={styles.subTabScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TextInput
            style={styles.messageSearchInput}
            value={messageSearchText}
            onChangeText={setMessageSearchText}
            placeholder="이름, 약속, 장소 검색"
            placeholderTextColor="rgba(255,255,255,0.38)"
            returnKeyType="search"
          />

          <View style={styles.messageFilterRow}>
            {["전체", "내 응답 필요", "조율 중", "변경 요청", "확정"].map(
              (filter) => {
                const isActive = activeMessageFilter === filter;

                return (
                  <TouchableOpacity
                    key={filter}
                    activeOpacity={0.85}
                    style={[
                      styles.messageFilterChip,
                      isActive && styles.messageFilterChipActive,
                    ]}
                    onPress={() => setActiveMessageFilter(filter)}
                  >
                    <Text
                      style={[
                        styles.messageFilterText,
                        isActive && styles.messageFilterTextActive,
                      ]}
                    >
                      {filter}
                    </Text>
                  </TouchableOpacity>
                );
              },
            )}
          </View>

          <View style={styles.messageListCard}>
            {messageRooms
              .filter((room) => {
                const keyword = messageSearchText.trim().toLowerCase();
                const matchesFilter =
                  activeMessageFilter === "전체" ||
                  room.statusText === activeMessageFilter;
                const matchesKeyword =
                  keyword.length === 0 ||
                  room.title.toLowerCase().includes(keyword) ||
                  room.participantsText.toLowerCase().includes(keyword) ||
                  room.dateTimeText.toLowerCase().includes(keyword) ||
                  room.placeText.toLowerCase().includes(keyword) ||
                  room.latestPreview.toLowerCase().includes(keyword);

                return matchesFilter && matchesKeyword;
              })
              .map((room, index) => {
              const color = getMessageStatusColor(room.status);
              const hasUnreadMessage = unreadMessageRoomIds.includes(room.id);

              return (
                <View key={room.id}>
                  {index > 0 && <View style={styles.messageThreadDivider} />}

                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.messageThreadRow}
                    onPress={() => openMessageRoom(room.id, true)}
                  >
                    <View style={styles.messageThreadAvatar}>
                      <Text style={styles.messageThreadAvatarText}>
                        {room.avatarText}
                      </Text>
                    </View>

                    <View style={styles.messageThreadContent}>
                      <View style={styles.messageThreadTopRow}>
                        <View style={styles.messageThreadStatusRow}>
                          {hasUnreadMessage && (
                            <View style={styles.inlineUnreadDot} />
                          )}
                          <Text style={[styles.messageThreadStatus, { color }]}> 
                            {room.statusText}
                          </Text>
                          {room.responseText && (
                            <Text
                              style={[
                                styles.messageThreadStatus,
                                styles.messageThreadStatusInline,
                                { color },
                              ]}
                            >
                              {room.responseText}
                            </Text>
                          )}
                        </View>

                        <Text style={styles.messageThreadTime}>
                          {room.latestTime}
                        </Text>
                      </View>

                      <Text style={styles.messageThreadName}>{room.title}</Text>

                      <Text style={styles.messageThreadMeta}>
                        {room.participantsText} · {room.dateTimeText} · {room.placeText}
                      </Text>

                      <Text style={styles.messageThreadPreview}>
                        {room.latestPreview}
                      </Text>
                    </View>

                    <Text style={styles.messageThreadChevron}>›</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </>
    );
  };

  const urgentMessageRooms = useMemo(
    () =>
      messageRooms.filter(
        (room) => room.status === "needsResponse" || room.status === "changeRequested",
      ),
    [messageRooms],
  );

  const getPromiseRoomVisual = useCallback((room: MessageRoom) => {
    if (room.status === "cancelled") {
      return {
        stateStyle: styles.promiseStateSectionTitleRed,
        metaStyle: styles.promiseCardMetaRed,
        primaryStyle: styles.promiseCompactPrimaryButton,
        buttonText: "상세 보기",
        helperText: "응답이 완료되어 취소된 약속이에요",
        statusChipStyle: styles.promiseStatusChipRed,
        statusLabel: "취소",
      };
    }

    if (room.status === "needsResponse") {
      return {
        stateStyle: styles.promiseStateSectionTitleYellow,
        metaStyle: styles.promiseCardMetaYellow,
        primaryStyle: styles.promisePrimaryButtonYellow,
        buttonText: "응답하기",
        helperText: "내 응답이 필요해요",
        statusChipStyle: styles.promiseStatusChipYellow,
        statusLabel: "내 응답 필요",
      };
    }

    if (room.status === "changeRequested") {
      return {
        stateStyle: styles.promiseStateSectionTitleOrange,
        metaStyle: styles.promiseCardMetaOrange,
        primaryStyle: styles.promisePrimaryButtonOrange,
        buttonText: "응답하기",
        helperText: "변경 요청에 응답해주세요",
        statusChipStyle: styles.promiseStatusChipOrange,
        statusLabel: "변경 요청",
      };
    }

    if (room.status === "confirmed") {
      return {
        stateStyle: styles.promiseStateSectionTitleGreen,
        metaStyle: styles.promiseCardMetaGreen,
        primaryStyle: styles.promiseCompactPrimaryButton,
        buttonText: "상세 보기",
        helperText: "확정된 약속이에요",
        statusChipStyle: styles.promiseStatusChipGreen,
        statusLabel: "확정",
      };
    }

    return {
      stateStyle: styles.promiseStateSectionTitleBlue,
      metaStyle: styles.promiseCardMetaBlue,
      primaryStyle: styles.promisePrimaryButtonBlue,
      buttonText: "진행 상황 보기",
      helperText: room.responseText?.startsWith("1/")
        ? "변경 요청 이후 다시 응답을 기다리고 있어요"
        : "남은 참여자 응답을 기다리고 있어요",
      statusChipStyle: styles.promiseStatusChipBlue,
      statusLabel: "조율 중",
    };
  }, []);

  const getRoomProgressFraction = useCallback((room: MessageRoom) => {
    const responseText = room.responseText ?? "0/1명 응답 완료";
    const match = responseText.match(/(\d+)\s*\/\s*(\d+)/);

    if (!match) {
      return {
        current: 0,
        total: Math.max(1, getMessageParticipantCount(room.participantsText)),
        percent: "0%",
        ratio: 0,
      };
    }

    const current = Number(match[1]);
    const total = Math.max(1, Number(match[2]));
    const ratio = Math.max(0, Math.min(1, current / total));

    return {
      current,
      total,
      percent: `${Math.round(ratio * 100)}%`,
      ratio,
    };
  }, []);

  const getProgressCircleStyle = useCallback((ratio: number, size: "small" | "big") => {
    if (size === "big") {
      if (ratio >= 1) return styles.promiseBigProgressCircle100;
      if (ratio >= 0.75) return styles.promiseBigProgressCircle75;
      if (ratio >= 0.5) return styles.promiseBigProgressCircle50;
      if (ratio > 0) return styles.promiseBigProgressCircle25;
      return null;
    }

    if (ratio >= 1) return styles.promiseProgressCircle100;
    if (ratio >= 0.75) return styles.promiseProgressCircle75;
    if (ratio >= 0.5) return styles.promiseProgressCircle50;
    if (ratio > 0) return styles.promiseProgressCircle25;

    return null;
  }, []);

  const renderSyncedPromiseRoomCard = useCallback(
    (room: MessageRoom) => {
      const visual = getPromiseRoomVisual(room);
      const scheduleText = `${room.dateTimeText} · ${room.placeText}`;
      const hasUnreadPromise = unreadPromiseRoomIds.includes(room.id);

      if (room.status === "confirmed" || room.status === "cancelled") {
        const isCancelled = room.status === "cancelled";

        return (
          <View
            key={room.id}
            style={[styles.promiseFeedCard, styles.promiseConfirmedCompactCard]}
          >
            {hasUnreadPromise && <View style={styles.cardUnreadDot} />}
            <View style={styles.promiseCompactLeft}>
              <View style={styles.promiseAvatarGroupSmall}>
                <Text style={styles.promiseAvatarEmojiSmall}>
                  {isCancelled ? "×" : "✓"}
                </Text>
              </View>
              <View style={styles.promiseCompactTextBlock}>
                <Text
                  style={
                    isCancelled
                      ? styles.promiseStateSectionTitleRed
                      : styles.promiseStateSectionTitleGreen
                  }
                >
                  {isCancelled ? "취소된 약속" : "확정된 약속"}
                </Text>
                <Text style={styles.promiseCompactTitle}>{room.title}</Text>
                <Text style={styles.promiseCardSubtitle}>{scheduleText}</Text>
              </View>
            </View>

            <View style={styles.promiseCompactRight}>
              <Text
                style={
                  isCancelled
                    ? styles.promiseStatusChipRed
                    : styles.promiseStatusChipGreen
                }
              >
                {isCancelled ? "취소" : "확정"}
              </Text>
              <View style={styles.promiseCompactButtonRow}>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.promiseCompactSecondaryButton}
                  onPress={() => openMessageRoom(room.id, true)}
                >
                  <Text style={styles.promiseCompactSecondaryButtonText}>
                    메세지
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.promiseCompactPrimaryButton}
                  onPress={() => openPromiseScreenFromRoom(room)}
                >
                  <Text style={styles.promiseCompactPrimaryButtonText}>
                    상세 보기
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        );
      }

      if (room.status !== "coordinating") {
        return (
          <View key={room.id} style={styles.promiseFeedCard}>
            {hasUnreadPromise && <View style={styles.cardUnreadDot} />}
            <View style={styles.promiseCardBodyRow}>
              <View
                style={
                  room.status === "changeRequested"
                    ? styles.promiseAvatarSingle
                    : styles.promiseAvatarGroup
                }
              >
                <Text style={styles.promiseAvatarEmoji}>{room.avatarText}</Text>
              </View>

              <View style={styles.promiseCardMainContent}>
                <Text style={visual.stateStyle}>{room.statusText}</Text>
                <Text style={styles.promiseCardTitle}>{room.title}</Text>
                <Text style={styles.promiseCardSubtitle}>{visual.helperText}</Text>
                <Text style={visual.metaStyle}>{scheduleText}</Text>
              </View>

              <Text style={visual.statusChipStyle}>{visual.statusLabel}</Text>
            </View>

            <View style={styles.promiseActionRow}>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseSecondaryButton}
                onPress={() => openMessageRoom(room.id, true)}
              >
                <Text style={styles.promiseSecondaryButtonText}>◯ 메세지</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.86}
                style={visual.primaryStyle}
                onPress={() => openPromiseScreenFromRoom(room)}
              >
                <Text style={styles.promisePrimaryButtonText}>{visual.buttonText}</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      }

      const progress = getRoomProgressFraction(room);
      const progressCircleStyle = getProgressCircleStyle(progress.ratio, "small");

      return (
        <View key={room.id} style={[styles.promiseFeedCard, styles.promiseCoordinationCard]}>
          {hasUnreadPromise && <View style={styles.cardUnreadDot} />}
          <View style={styles.promiseCardBodyRow}>
            <View style={styles.promiseAvatarGroupLarge}>
              <Text style={styles.promiseAvatarEmoji}>{room.avatarText}</Text>
              {getMessageParticipantCount(room.participantsText) > 2 && (
                <View style={styles.promiseAvatarBadge}>
                  <Text style={styles.promiseAvatarBadgeText}>
                    +{Math.max(1, getMessageParticipantCount(room.participantsText) - 2)}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.promiseCardMainContent}>
              <Text style={visual.stateStyle}>{room.statusText}</Text>
              <Text style={styles.promiseCardTitle}>{room.title}</Text>
              <Text style={styles.promiseCardSubtitle}>{room.participantsText}</Text>
              <Text style={visual.metaStyle}>{room.responseText ?? scheduleText}</Text>
            </View>

            <View style={styles.promiseProgressArea}>
              <View style={[styles.promiseProgressCircle, progressCircleStyle]}>
                <Text style={styles.promiseProgressText}>{progress.percent}</Text>
              </View>
            </View>
          </View>

          <View style={styles.promiseNextStepRow}>
            <Text style={styles.promiseNextStepIcon}>➜</Text>
            <Text style={styles.promiseNextStepText}>{visual.helperText}</Text>
          </View>

          <View style={styles.promiseActionRow}>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.promiseSecondaryButton}
              onPress={() => openMessageRoom(room.id, true)}
            >
              <Text style={styles.promiseSecondaryButtonText}>◯ 메세지</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.86}
              style={visual.primaryStyle}
              onPress={() => openPromiseScreenFromRoom(room)}
            >
              <Text style={styles.promisePrimaryButtonText}>{visual.buttonText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    },
    [
      getProgressCircleStyle,
      getPromiseRoomVisual,
      getRoomProgressFraction,
      openMessageRoom,
      openPromiseScreenFromRoom,
      unreadPromiseRoomIds,
    ],
  );

  const activeProgressRoom = useMemo(() => {
    if (activeProgressPromise === "team") {
      return messageRooms.find((room) => room.title === "프방 팀 회의");
    }

    if (activeProgressPromise === "cafe") {
      return messageRooms.find((room) => room.title === "카페 공부 약속");
    }

    if (activeProgressPromise === "workout") {
      return messageRooms.find((room) => room.title === "운동 약속");
    }

    return messageRooms.find((room) => room.title === "저녁 약속");
  }, [activeProgressPromise, messageRooms]);

  const activeProgressFraction = useMemo(() => {
    const responseText = activeProgressRoom?.responseText ?? "3/4명 응답 완료";
    const match = responseText.match(/(\d+)\s*\/\s*(\d+)/);

    if (!match) return { current: 3, total: 4, percent: "75%" };

    const current = Number(match[1]);
    const total = Number(match[2]);
    const percent = total > 0 ? `${Math.round((current / total) * 100)}%` : "0%";

    return { current, total, percent };
  }, [activeProgressRoom]);

  const progressPromiseDetail = activeProgressRoom
    ? {
        title: activeProgressRoom.title,
        subtitle: activeProgressRoom.participantsText,
        date: activeProgressRoom.dateTimeText,
        place: activeProgressRoom.placeText,
        acceptedNames:
          activeProgressFraction.current <= 1
            ? ["김지후 (나)"]
            : ["김민준", "박서연", "김지후 (나)"].slice(
                0,
                Math.min(3, activeProgressFraction.current),
              ),
        waitingName:
          activeProgressFraction.total - activeProgressFraction.current > 1
            ? `${activeProgressFraction.total - activeProgressFraction.current}명 응답 대기`
            : "최예은",
      }
    : {
        title: "저녁 약속",
        subtitle: "김민준, 박서연 외 2명",
        date: "금요일 저녁",
        place: "장소 미정",
        acceptedNames: ["김지후 (나)"],
        waitingName: "응답 대기",
      };

  const productLightningCards = useMemo<ProductLightningCard[]>(() => {
    const currentUserId = session?.user.id ?? "";
    const remoteEvents = Array.from(
      new Map(
        Object.values(events)
          .flat()
          .filter(
            (event) =>
              event.externalCalendarId === GATI_EVENT_SOURCE &&
              isUuid(event.id),
          )
          .map((event) => [event.id, event]),
      ).values(),
    );

    return lightningPromises.map((lightning) => {
      const acceptedParticipants = lightning.participants.filter(
        (participant) => participant.status === "accepted",
      );
      const myParticipant = lightning.participants.find(
        (participant) => participant.id === currentUserId,
      );
      const isMine = lightning.creatorId === currentUserId;
      const isJoined = myParticipant?.status === "accepted";
      const isRequested = myParticipant?.status === "requested";
      const isFull = acceptedParticipants.length >= lightning.capacity;
      const minutesLeft = Math.max(
        0,
        30 - Math.floor((Date.now() - lightning.createdAt) / (60 * 1000)),
      );
      const matchedCalendarEvent =
        remoteEvents.find(
          (event) =>
            event.lightningId === lightning.id,
        ) ?? null;

      return {
        id: lightning.id,
        title: lightning.title,
        meta: `${lightning.placeText} · ${lightning.timeText}`,
        status: `모집 ${acceptedParticipants.length}/${lightning.capacity}명 · ${
          lightning.status === "confirmed"
            ? "확정"
            : isFull
              ? "모집 마감"
              : `${minutesLeft}분 남음`
        }`,
        category: lightning.category,
        placeText: lightning.placeText,
        timeText: lightning.timeText,
        visibility: lightning.visibility,
        confirmMode: lightning.confirmMode,
        message: lightning.message,
        statusValue: lightning.status,
        acceptedCount: acceptedParticipants.length,
        capacity: lightning.capacity,
        participants: lightning.participants,
        calendarEvent: matchedCalendarEvent
          ? {
              id: matchedCalendarEvent.id,
              title: matchedCalendarEvent.title,
              timeText: `${formatAddEventDateLabel(
                dateKeyToDateItem(matchedCalendarEvent.startDateKey),
              )} ${matchedCalendarEvent.time ?? "하루종일"}`,
              appleSynced: Boolean(matchedCalendarEvent.appleEventId),
              appleStatusText: matchedCalendarEvent.appleEventId
                ? "Apple Calendar에 동기화됐어요."
                : Platform.OS === "web"
                  ? "웹에서는 Apple Calendar 동기화가 지원되지 않아요."
                  : "Apple Calendar 동기화를 기다리는 중이에요.",
            }
          : null,
        isJoined,
        isRequested,
        isInterested: lightning.interested.includes(currentUserId),
        isFull,
        isMine,
      };
    });
  }, [events, lightningPromises, session?.user.id]);

  const productPromiseFriends = useMemo<ProductFriendOption[]>(
    () =>
      profileFriends
        .filter((friend) => friend.status === "accepted" && isUuid(friend.id))
        .map((friend) => ({
          id: friend.id,
          name: friend.name,
          subText: friend.subText,
        })),
    [profileFriends],
  );

  const loadProductPromiseRecommendations = useCallback(
    async ({
      participantIds,
      duration,
      customDurationMinutes,
      timeWindow,
      customWindowStart,
      customWindowEnd,
      place,
    }: {
      participantIds: string[];
      duration: string;
      customDurationMinutes?: number;
      timeWindow: string;
      customWindowStart?: string;
      customWindowEnd?: string;
      place: string;
    }): Promise<ProductAiCandidate[]> => {
      const remoteParticipantIds = participantIds.filter(isUuid);

      if (remoteParticipantIds.length === 0) {
        throw new Error("추천하려면 서버에 연결된 친구를 한 명 이상 선택해주세요.");
      }

      const durationMinutes =
        duration === "직접 입력"
          ? Math.max(15, customDurationMinutes ?? 60)
          : parsePromiseDurationMinutes(duration, "");
      const windowMinutes = getPromiseTimeWindowMinutes({
        timeWindow,
        customWindowStart,
        customWindowEnd,
      });
      const rangeStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );
      const rangeEnd = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + 14,
      );
      const recommendations = await recommendPromiseTimes({
        participantIds: remoteParticipantIds,
        rangeStart,
        rangeEnd,
        windowStartMinutes: windowMinutes.start,
        windowEndMinutes: windowMinutes.end,
        durationMinutes,
        limit: 3,
      });

      if (recommendations.length === 0) {
        throw new Error("겹치는 빈 시간을 찾지 못했어요. 기간이나 참가자를 바꿔보세요.");
      }

      return recommendations.map((recommendation, index) => ({
        id: `remote-candidate-${index + 1}`,
        time: formatPromiseCandidateTimeRange(
          recommendation.startAt,
          recommendation.endAt,
        ),
        reason: `${recommendation.availableCount}/${recommendation.totalCount}명 가능 · ${recommendation.reason}`,
        startAt: recommendation.startAt.toISOString(),
        endAt: recommendation.endAt.toISOString(),
        placeText: place || "장소 미정",
      }));
    },
    [today],
  );

  const createProductLightning = useCallback(
    async (payload: ProductLightningFormPayload) => {
      const title = payload.title.trim();

      if (title.length === 0) {
        throw new Error("번개 제목을 입력해주세요.");
      }

      const { startAt, endAt } = getLightningDateTimeFromOption(payload.time);
      const capacity = Math.max(1, Number(payload.capacity.replace(/\D/g, "")) || 1);
      let visibility = getLightningVisibilityValue(payload.visibility);
      let groupIds: string[] = [];
      const acceptedFriendIds = profileFriends
        .filter((friend) => friend.status === "accepted" && isUuid(friend.id))
        .map((friend) => friend.id);
      const targetCommunity = productCommunityCards.find(
        (community) => community.id === payload.targetId,
      );
      const targetMemberIds =
        targetCommunity?.memberOptions
          .map((member) => member.id)
          .filter(isUuid) ?? [];

      if (
        payload.targetType === "club" ||
        payload.targetType === "cell" ||
        payload.targetType === "circle"
      ) {
        visibility = "selected_group";

        const memberIdsForTarget =
          targetMemberIds.length > 0 ? targetMemberIds : acceptedFriendIds;

        if (memberIdsForTarget.length > 0) {
          const group = await createLightningGroup({
            name: payload.targetLabel || "번개 대상",
            memberIds: memberIdsForTarget,
          });
          groupIds = [group.id];
          await loadLightningGroups();
        } else {
          visibility = "friends";
        }
      }

      await createRemoteLightningPromise({
        title,
        category: "번개",
        startAt,
        endAt,
        placeText: payload.place.trim() || "장소 미정",
        capacity,
        visibility,
        confirmMode: getLightningConfirmModeValue(payload.confirmMode),
        message: payload.message.trim() || "가볍게 같이 할 사람?",
        groupIds,
        tagNames: [],
      });

      await loadServerLightningPromises();
      Alert.alert("번개 생성 완료", "새 번개가 서버에 저장됐어요.");
    },
    [
      loadLightningGroups,
      loadServerLightningPromises,
      profileFriends,
      productCommunityCards,
    ],
  );

  const createProductCommunity = useCallback(
    async (payload: ProductCommunityFormPayload) => {
      const name = payload.name.trim();

      if (name.length === 0) {
        throw new Error(
          `${payload.kind === "club" ? "클럽" : "서클"} 이름을 입력해주세요.`,
        );
      }

      if (payload.kind === "club") {
        await createClub({
          name,
          description: payload.description,
          tags: payload.tags ?? "",
        });
      } else {
        const selectedMemberIds = (payload.memberIds ?? []).filter(isUuid);

        await createCircle({
          name,
          description: payload.description,
          tags: "",
          memberIds: selectedMemberIds,
        });
      }

      await loadProductCommunities();

      Alert.alert(
        payload.kind === "club" ? "클럽 생성 완료" : "서클 생성 완료",
        payload.kind === "club"
          ? "클럽이 별도 커뮤니티 테이블에 저장됐어요."
          : "서클이 별도 개인 그룹 테이블에 저장됐어요.",
      );
    },
    [loadProductCommunities],
  );

  const createProductPromise = useCallback(
    async (payload: ProductPromiseAiPayload) => {
      const participantIds = payload.participantIds.filter(isUuid);

      if (participantIds.length === 0) {
        throw new Error("서버에 연결된 친구가 있어야 약속을 보낼 수 있어요.");
      }

      const selectedCandidateIds =
        payload.selectedCandidateIds.length > 0
          ? payload.selectedCandidateIds
          : payload.candidates.map((candidate) => candidate.id);
      const selectedCandidates = payload.candidates.filter((candidate) =>
        selectedCandidateIds.includes(candidate.id),
      );

      if (selectedCandidates.length === 0) {
        throw new Error("보낼 후보 시간을 하나 이상 선택해주세요.");
      }

      const proposals = selectedCandidates.map((candidate) => {
        return {
          startAt: new Date(candidate.startAt),
          endAt: new Date(candidate.endAt),
          placeText: candidate.placeText || payload.place || "장소 미정",
          note: candidate.reason,
        };
      });
      const primaryProposal = proposals[0];
      const created = await createPromise({
        title: payload.title.trim() || "새 약속",
        participantIds,
        startAt: primaryProposal.startAt,
        endAt: primaryProposal.endAt,
        placeText: payload.place || "장소 미정",
        note:
          proposals.length > 1
            ? `AI가 추천한 후보 ${proposals.length}개를 보냈어요.`
            : "AI 추천 후보를 보냈어요.",
        proposals,
      });

      setUnreadPromiseRoomIds((prev) =>
        prev.includes(created.promise.id) ? prev : [...prev, created.promise.id],
      );
      recentLocalPromiseNotificationIdsRef.current[created.promise.id] = Date.now();
      await loadServerPromiseRooms();
      Alert.alert("약속 전송 완료", "AI 추천 후보를 서버에 보냈어요.");
    },
    [loadServerPromiseRooms],
  );

  const respondProductPromise = useCallback(
    async (roomId: string, response: "accepted" | "declined") => {
      if (!isUuid(roomId)) {
        throw new Error("서버 약속방에서만 응답할 수 있어요.");
      }

      await respondToPromise({
        promiseId: roomId,
        response,
        message:
          response === "accepted"
            ? "가능해요. 이 후보로 진행할게요."
            : "이번 후보는 어려울 것 같아요.",
        eventCard: {
          kind: response === "accepted" ? "accepted" : "declined",
          tag: response === "accepted" ? "수락" : "거절",
          title: response === "accepted" ? "약속 수락" : "약속 거절",
          description:
            response === "accepted"
              ? "새 UI에서 약속 후보를 수락했어요"
              : "새 UI에서 약속 후보를 거절했어요",
        },
      });

      await loadServerPromiseRooms();
      Alert.alert(
        response === "accepted" ? "응답 완료" : "거절 완료",
        response === "accepted"
          ? "모두 응답하면 약속이 자동으로 확정돼요."
          : "모두 응답하면 약속 상태가 자동으로 정리돼요.",
      );
    },
    [loadServerPromiseRooms],
  );

  const syncProductAppleCalendar = useCallback(async () => {
    await loadAppleCalendarEvents({ silent: true });
    await loadServerEvents();
    setCalendarSyncStatus((prev) => ({
      ...prev,
      apple:
        Platform.OS === "web"
          ? "웹에서는 Apple Calendar 동기화가 지원되지 않아요."
          : "Apple Calendar 동기화됨",
    }));
  }, [loadAppleCalendarEvents, loadServerEvents]);

  const syncProductGoogleCalendar = useCallback(async () => {
    await loadGoogleCalendarEvents();
    setCalendarSyncStatus((prev) => ({
      ...prev,
      google: prev.google.includes("동기화됨")
        ? prev.google
        : "Google Calendar 동기화됨",
    }));
  }, [loadGoogleCalendarEvents]);

  const updateProductProfile = useCallback(
    async ({
      name,
      userId,
    }: {
      name: string;
      userId: string;
    }) => {
      const nextName = name.trim() || "김지후";
      const rawId = userId.trim() || "@gatti_jihu";
      const nextId = rawId.startsWith("@") ? rawId : `@${rawId}`;

      setProfileName(nextName);
      setProfileUserId(nextId);
      setProfileEditName(nextName);
      setProfileEditUserId(nextId);

      await saveProfileToServer({
        nextName,
        nextId,
      });
    },
    [saveProfileToServer],
  );

  const getProductEventSourceLabel = useCallback((event: CalendarEvent) => {
    if (event.externalCalendarId === GATI_EVENT_SOURCE) return "Gati";
    if (event.id.startsWith("apple-")) return "Apple Calendar";
    if (event.externalCalendarId === "google" || event.googleEventId) {
      return "Google Calendar";
    }

    return "캘린더";
  }, []);

  const productTodayEvents = useMemo<ProductHomeEvent[]>(() => {
    const todayKey = makeDateKey(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );

    return [...(events[todayKey] ?? [])]
      .sort(sortCalendarEventsForDate(todayKey))
      .slice(0, 5)
      .map((event) => {
        const range = getEventRangeForDate(event, todayKey);

        return {
          id: `${todayKey}-${event.id}`,
          time: event.allDay ? "하루종일" : range?.time ?? event.time ?? "시간 미정",
          title: event.title,
          source: getProductEventSourceLabel(event),
          dateKey: todayKey,
          day: today.getDate(),
        };
      });
  }, [events, getProductEventSourceLabel, today]);

  const productProfileCalendarEvents = useMemo<ProductHomeEvent[]>(() => {
    const seen = new Set<string>();

    return Object.entries(events)
      .flatMap(([dateKey, dateEvents]) =>
        dateEvents.map((event) => ({ dateKey, event })),
      )
      .filter(({ dateKey, event }) => {
        const dedupeKey = `${dateKey}-${event.id}`;

        if (seen.has(dedupeKey)) return false;

        seen.add(dedupeKey);
        return true;
      })
      .sort((a, b) => {
        const aDate = dateKeyToDateItem(a.dateKey);
        const bDate = dateKeyToDateItem(b.dateKey);
        const dateDiff = dateItemToDate(aDate).getTime() - dateItemToDate(bDate).getTime();

        if (dateDiff !== 0) return dateDiff;

        const aRange = getEventRangeForDate(a.event, a.dateKey);
        const bRange = getEventRangeForDate(b.event, b.dateKey);

        return (aRange?.startMin ?? 0) - (bRange?.startMin ?? 0);
      })
      .map(({ dateKey, event }) => {
        const dateItem = dateKeyToDateItem(dateKey);
        const range = getEventRangeForDate(event, dateKey);

        return {
          id: `${dateKey}-${event.id}`,
          time: event.allDay ? "하루종일" : range?.time ?? event.time ?? "시간 미정",
          title: event.title,
          source: getProductEventSourceLabel(event),
          dateKey,
          day: dateItem.date,
        };
      });
  }, [events, getProductEventSourceLabel]);

  if (isSessionLoading) {
    return (
      <View style={[styles.authScreen, styles.authLoading]}>
        <Text style={styles.authBrand}>gati</Text>
      </View>
    );
  }

  if (!isSignedIn) {
    return (
      <ScrollView
        style={styles.authScreen}
        contentContainerStyle={styles.authContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.authLogoRow}>
          <Image
            source={require("../../assets/images/gatti_small_logo_black.png")}
            style={styles.authLogo}
            resizeMode="contain"
          />
          <Text style={styles.authBrand}>gati</Text>
          <Text style={styles.authSubtitle}>원하는 계정으로 바로 시작하세요</Text>
        </View>

        {authError.length > 0 && <Text style={styles.authError}>{authError}</Text>}

        <View style={styles.authSocialRow}>
          <TouchableOpacity
            activeOpacity={0.86}
            disabled={isAuthBusy}
            style={[styles.authSocialIconButton, isAuthBusy && styles.authButtonDisabled]}
            onPress={() => signInWithOAuthProvider("kakao")}
          >
            <Image
              source={require("../../assets/images/auth_kakao.png")}
              style={styles.authSocialImage}
              resizeMode="cover"
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.86}
            disabled={isAuthBusy}
            style={[styles.authSocialIconButton, isAuthBusy && styles.authButtonDisabled]}
            onPress={() => signInWithOAuthProvider("apple")}
          >
            <Image
              source={require("../../assets/images/auth_apple.png")}
              style={styles.authSocialImage}
              resizeMode="cover"
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.86}
            disabled={isAuthBusy}
            style={[styles.authSocialIconButton, isAuthBusy && styles.authButtonDisabled]}
            onPress={() => signInWithOAuthProvider("google")}
          >
            <Image
              source={require("../../assets/images/auth_google.png")}
              style={styles.authSocialImage}
              resizeMode="cover"
            />
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  if (activeMessageRoomId !== null) {
    return (
      <View style={[styles.container, styles.containerMessageRoomOpen]}>
        {renderMessageRoom()}
      </View>
    );
  }

  if (activeBottomTab) {
    return (
      <GatiProductExperience
        activeTab={activeBottomTab}
        profileName={profileName}
        profileUserId={profileUserId}
        profileImageUri={profileImageUri}
        unreadPromiseCount={unreadPromiseRoomIds.length}
        promiseRooms={messageRooms}
        lightningCards={productLightningCards}
        communityCards={productCommunityCards}
        promiseFriends={productPromiseFriends}
        homeEvents={productTodayEvents}
        profileCalendarEvents={productProfileCalendarEvents}
        calendarSyncStatus={calendarSyncStatus}
        onTabChange={(tab) => switchBottomTab(tab, true)}
        onUpdateProfile={updateProductProfile}
        onSyncAppleCalendar={syncProductAppleCalendar}
        onSyncGoogleCalendar={syncProductGoogleCalendar}
        onLoadPromiseRecommendations={loadProductPromiseRecommendations}
        onCreateLightning={createProductLightning}
        onCreateCommunity={createProductCommunity}
        onCreatePromise={createProductPromise}
        onRespondPromise={respondProductPromise}
        onJoinLightning={async (lightningId) => {
          await joinRemoteLightningPromise(lightningId);
          await loadServerLightningPromises();
        }}
        onToggleLightningInterest={async (lightningId) => {
          await expressLightningInterest(lightningId);
          await loadServerLightningPromises();
        }}
        onApproveLightningParticipant={async (lightningId, participantId) => {
          await approveLightningParticipant(lightningId, participantId);
          await loadServerLightningPromises();
        }}
        onDeclineLightningParticipant={async (lightningId, participantId) => {
          await declineLightningParticipant(lightningId, participantId);
          await loadServerLightningPromises();
        }}
        onOpenPromiseRoom={(roomId) => openMessageRoom(roomId, true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.container,
        activeMessageRoomId !== null && styles.containerMessageRoomOpen,
      ]}
      {...mainSwipeResponder.panHandlers}
    >
      <Animated.View
        style={[
          styles.mainTabContent,
          {
            width: screenWidth * bottomTabs.length,
            transform: [{ translateX: tabContentAnim }],
          },
        ]}
      >
        <View style={[styles.tabPage, { width: screenWidth }]}>
          <View style={styles.topBar}>
            <View style={styles.topRow}>
              <Image
                source={require("../../assets/images/gatti_small_logo_black.png")}
                style={styles.logo}
                resizeMode="contain"
              />

              <TouchableOpacity onPress={openMonthPickerSheet}>
                <Text style={styles.topMonth}>
                  {visibleMonth.year}년 {visibleMonth.month + 1}월
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.topAddButton}
                onPress={openAddEventModal}
              >
                <Text style={styles.topAddButtonText}>+</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.weekRow}>
              {days.map((day) => (
                <Text key={day} style={styles.dayText}>
                  {day}
                </Text>
              ))}
            </View>
          </View>

          <FlatList
            ref={flatListRef}
            data={weekOffsets}
            initialScrollIndex={INITIAL_INDEX}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={11}
            removeClippedSubviews={false}
            extraData={calendarExtraData}
            keyExtractor={(item) => item.toString()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.homeListContent}
            onLayout={(e: LayoutChangeEvent) => {
              setListHeight(e.nativeEvent.layout.height);
            }}
            getItemLayout={(
              _data: ArrayLike<number> | null | undefined,
              index: number,
            ) => {
              const isOpenWeek =
                openWeekIndex !== -1 && index === openWeekIndex;
              const hasOpenWeekBefore =
                openWeekIndex !== -1 && index > openWeekIndex;
              const length =
                WEEK_HEIGHT + (isOpenWeek ? openWeekExtraHeight : 0);
              const offset =
                WEEK_HEIGHT * index +
                (hasOpenWeekBefore ? openWeekExtraHeight : 0);

              return { length, offset, index };
            }}
            onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
              const offsetY = e.nativeEvent.contentOffset.y;
              scrollOffsetRef.current = offsetY;
              updateVisibleMonth(offsetY);
            }}
            onScrollToIndexFailed={({ index }) => {
              requestAnimationFrame(() => {
                flatListRef.current?.scrollToOffset({
                  offset: Math.max(0, index * WEEK_HEIGHT),
                  animated: false,
                });
              });
            }}
            scrollEventThrottle={16}
            renderItem={({ item, index }: ListRenderItemInfo<number>) => {
              const week = weeksByIndex[index];

              const weekHasOpenDate =
                openDateKey !== null &&
                week.some(
                  (day) =>
                    makeDateKey(day.year, day.month, day.date) === openDateKey,
                );

              const selectedEvents = openDateKey
                ? [...(events[openDateKey] ?? [])].sort(
                    sortCalendarEventsForDate(openDateKey),
                  )
                : [];

              const allDayEvents =
                openDateKey !== null
                  ? selectedEvents.filter((event) =>
                      shouldShowAsAllDayOnDate(event, openDateKey),
                    )
                  : [];

              const timedEvents =
                openDateKey !== null
                  ? selectedEvents.filter(
                      (event) => !shouldShowAsAllDayOnDate(event, openDateKey),
                    )
                  : [];
              const timelinePoints =
                openDateKey !== null
                  ? getTimelinePoints(timedEvents, openDateKey)
                  : [];
              const eventTableHeight =
                timelinePoints.length * TIME_SEGMENT_HEIGHT;
              const timedEventLayouts =
                openDateKey !== null
                  ? timedEvents
                      .map((event) => {
                        const range = getEventRangeForDate(event, openDateKey);

                        if (range === null) return null;

                        const sameStartEvents = timedEvents.filter(
                          (targetEvent) => {
                            const targetRange = getEventRangeForDate(
                              targetEvent,
                              openDateKey,
                            );

                            return (
                              targetRange !== null &&
                              targetRange.startMin === range.startMin
                            );
                          },
                        );

                        const laneIndex = sameStartEvents.findIndex(
                          (targetEvent) => targetEvent.id === event.id,
                        );

                        return {
                          event,
                          range,
                          laneIndex,
                          laneCount: sameStartEvents.length,
                        };
                      })
                      .filter(
                        (
                          item,
                        ): item is {
                          event: CalendarEvent;
                          range: {
                            time: string;
                            startMin: number;
                            endMin: number;
                          };
                          laneIndex: number;
                          laneCount: number;
                        } => item !== null,
                      )
                  : [];
              const allDayHeight =
                allDayEvents.length > 0
                  ? ALL_DAY_HEADER_HEIGHT +
                    allDayEvents.length * ALL_DAY_EVENT_HEIGHT
                  : 0;

              const expandedEventTableHeight =
                selectedEvents.length === 0
                  ? EVENT_ROW_HEIGHT
                  : allDayHeight +
                    (timedEvents.length > 0
                      ? timelinePoints.length * TIME_SEGMENT_HEIGHT +
                        TIME_SEGMENT_HEIGHT / 2
                      : 0);
              const weekDateKeys = week.map((day) =>
                makeDateKey(day.year, day.month, day.date),
              );

              const getPreviewPriority = (event: CalendarEvent) => {
                const isMultiDay = event.startDateKey !== event.endDateKey;

                // 1. 복일연속
                if (isMultiDay) return 0;

                // 2. 하루종일
                if (event.allDay) return 1;

                // 3. 일반
                return 2;
              };

              const previewEventsMap = new Map<string, CalendarEvent>();

              weekDateKeys.forEach((dateKey) => {
                (events[dateKey] ?? []).forEach((event) => {
                  previewEventsMap.set(event.id, event);
                });
              });

              const sortedPreviewEvents = Array.from(
                previewEventsMap.values(),
              ).sort((a, b) => {
                const aPriority = getPreviewPriority(a);
                const bPriority = getPreviewPriority(b);

                if (aPriority !== bPriority) {
                  return aPriority - bPriority;
                }

                if (a.startDateKey !== b.startDateKey) {
                  return a.startDateKey.localeCompare(b.startDateKey);
                }

                if (a.endDateKey !== b.endDateKey) {
                  return b.endDateKey.localeCompare(a.endDateKey);
                }

                return a.title.localeCompare(b.title);
              });

              const previewEventsByDay = weekDateKeys.map((dateKey) =>
                sortedPreviewEvents.filter((event) =>
                  isDateKeyBetween(
                    dateKey,
                    event.startDateKey,
                    event.endDateKey,
                  ),
                ),
              );

              const visiblePreviewEventsByDay = previewEventsByDay.map(
                (dayEvents) => {
                  const visibleLimit = dayEvents.length > 4 ? 3 : 4;

                  return dayEvents.slice(0, visibleLimit);
                },
              );

              const weekPreviewBars: {
                event: CalendarEvent;
                startIndex: number;
                endIndex: number;
                laneIndex: number;
                continuesFromPrevWeek: boolean;
                continuesToNextWeek: boolean;
                segmentKey: string;
              }[] = [];

              for (let laneIndex = 0; laneIndex < 4; laneIndex++) {
                let currentEvent: CalendarEvent | null = null;
                let segmentStart = -1;

                for (let dayIndex = 0; dayIndex <= 7; dayIndex++) {
                  const nextEvent =
                    dayIndex < 7
                      ? (visiblePreviewEventsByDay[dayIndex][laneIndex] ?? null)
                      : null;

                  const isSameEvent =
                    currentEvent !== null &&
                    nextEvent !== null &&
                    currentEvent.id === nextEvent.id;

                  if (isSameEvent) {
                    continue;
                  }

                  if (currentEvent !== null) {
                    const segmentEnd = dayIndex - 1;

                    weekPreviewBars.push({
                      event: currentEvent,
                      startIndex: segmentStart,
                      endIndex: segmentEnd,
                      laneIndex,
                      continuesFromPrevWeek:
                        segmentStart === 0 &&
                        currentEvent.startDateKey < weekDateKeys[0],
                      continuesToNextWeek:
                        segmentEnd === 6 &&
                        currentEvent.endDateKey > weekDateKeys[6],
                      segmentKey: `${currentEvent.id}-${segmentStart}-${segmentEnd}-${laneIndex}`,
                    });
                  }

                  currentEvent = nextEvent;
                  segmentStart = nextEvent === null ? -1 : dayIndex;
                }
              }

              const morePreviewItems = previewEventsByDay
                .map((dayEvents, dayIndex) => {
                  if (dayEvents.length <= 4) return null;

                  return {
                    id: `more-${weekDateKeys[dayIndex]}`,
                    dayIndex,
                    count: dayEvents.length - 3,
                  };
                })
                .filter(
                  (
                    item,
                  ): item is {
                    id: string;
                    dayIndex: number;
                    count: number;
                  } => item !== null,
                );

              return (
                <View>
                  <View style={styles.dateGrid}>
                    {week.map((day) => {
                      const dateKey = makeDateKey(
                        day.year,
                        day.month,
                        day.date,
                      );
                      const isVisibleMonth =
                        day.year === visibleMonth.year &&
                        day.month === visibleMonth.month;

                      const isToday =
                        day.year === today.getFullYear() &&
                        day.month === today.getMonth() &&
                        day.date === today.getDate();

                      const isSelected =
                        selected !== null &&
                        day.year === selected.year &&
                        day.month === selected.month &&
                        day.date === selected.date;

                      return (
                        <TouchableOpacity
                          key={dateKey}
                          style={styles.dateBox}
                          onPress={() => {
                            const nextSelected = {
                              year: day.year,
                              month: day.month,
                              date: day.date,
                            };

                            const isOpen = openDateKey === dateKey;

                            const openNextDate = () => {
                              setSelected(nextSelected);
                              setOpenDateKey(dateKey);

                              eventAnim.setValue(0);

                              requestAnimationFrame(() => {
                                Animated.timing(eventAnim, {
                                  toValue: 1,
                                  duration: 220,
                                  useNativeDriver: false,
                                }).start();
                              });
                            };

                            if (isOpen) {
                              eventAnim.stopAnimation();

                              Animated.timing(eventAnim, {
                                toValue: 0,
                                duration: 180,
                                useNativeDriver: false,
                              }).start(({ finished }) => {
                                if (!finished) return;

                                setOpenDateKey(null);
                                setSelected(null);
                              });

                              return;
                            }

                            if (openDateKey !== null) {
                              eventAnim.stopAnimation();

                              Animated.timing(eventAnim, {
                                toValue: 0,
                                duration: 180,
                                useNativeDriver: false,
                              }).start(({ finished }) => {
                                if (!finished) return;

                                openNextDate();
                              });

                              return;
                            }

                            openNextDate();
                          }}
                        >
                          <View style={styles.dateNumberArea}>
                            <View
                              style={[
                                styles.dateCircle,
                                isToday && styles.todayBox,
                                isSelected && styles.selectedBox,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.dateText,
                                  !isVisibleMonth && styles.otherMonthText,
                                  isToday && styles.todayText,
                                  isSelected && styles.selectedText,
                                ]}
                              >
                                {day.date}
                              </Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}

                    <View
                      pointerEvents="none"
                      style={styles.weekEventPreviewLayer}
                    >
                      {weekPreviewBars.map((bar) => (
                        <View
                          key={bar.segmentKey}
                          style={[
                            styles.weekEventPreviewBar,
                            {
                              top: bar.laneIndex * 18,
                              left: `${(bar.startIndex / 7) * 100 + 0.5}%`,
                              width: `${((bar.endIndex - bar.startIndex + 1) / 7) * 100 - 1}%`,

                              backgroundColor: getEventBarBackground(
                                bar.event,
                                "preview",
                              ),
                              borderTopLeftRadius: bar.continuesFromPrevWeek
                                ? 0
                                : 5,
                              borderBottomLeftRadius: bar.continuesFromPrevWeek
                                ? 0
                                : 5,
                              borderTopRightRadius: bar.continuesToNextWeek
                                ? 0
                                : 5,
                              borderBottomRightRadius: bar.continuesToNextWeek
                                ? 0
                                : 5,
                            },
                          ]}
                        >
                          <Text
                            style={styles.dayEventPreviewText}
                            numberOfLines={1}
                            ellipsizeMode="clip"
                          >
                            {bar.event.title}
                          </Text>
                        </View>
                      ))}

                      {morePreviewItems.map((item) => (
                        <View
                          key={item.id}
                          style={[
                            styles.morePreviewTextBox,
                            {
                              top: 3 * 18,
                              left: `${(item.dayIndex / 7) * 100}%`,
                              width: `${100 / 7}%`,
                            },
                          ]}
                        >
                          <Text style={styles.morePreviewText}>
                            +{item.count}개
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {weekHasOpenDate && (
                    <Animated.View
                      style={[
                        styles.eventTable,
                        {
                          maxHeight: eventAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, expandedEventTableHeight],
                          }),
                          marginTop: eventAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 8],
                          }),
                          marginBottom: eventAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 16],
                          }),
                          opacity: eventAnim,
                        },
                      ]}
                    >
                      {selectedEvents.length === 0 ? (
                        <View style={styles.emptyEventRow}>
                          <Text style={styles.emptyEventText}>
                            일정이 비어있습니다.
                          </Text>
                        </View>
                      ) : (
                        <View>
                          {allDayEvents.length > 0 && (
                            <View style={styles.allDaySection}>
                              <View style={styles.allDayLabelColumn}>
                                <Text style={styles.allDayLabelText}>
                                  하루종일
                                </Text>
                              </View>

                              <View style={styles.allDayEventColumn}>
                                {allDayEvents.map((event) => (
                                  <TouchableOpacity
                                    key={event.id}
                                    activeOpacity={0.85}
                                    style={[
                                      styles.allDayEventBox,
                                      {
                                        backgroundColor:
                                          getEventBarBackground(event),
                                      },
                                    ]}
                                    onPress={() => openAddEventForEdit(event)}
                                  >
                                    <Text
                                      style={styles.allDayEventText}
                                      numberOfLines={1}
                                    >
                                      {event.title}
                                    </Text>
                                  </TouchableOpacity>
                                ))}
                              </View>
                            </View>
                          )}

                          {timedEvents.length > 0 && (
                            <View
                              style={[
                                styles.timelineWrapper,
                                { height: eventTableHeight },
                              ]}
                            >
                              <View style={styles.timelineColumn}>
                                {timelinePoints.map((point) => (
                                  <View key={point} style={styles.timeRow}>
                                    <Text style={styles.timelineTimeText}>
                                      {minutesToTime(point)}
                                    </Text>
                                  </View>
                                ))}
                              </View>

                              <View style={styles.eventColumn}>
                                {timedEventLayouts.map(
                                  ({ event, range, laneIndex, laneCount }) => {
                                    const startIndex = timelinePoints.indexOf(
                                      range.startMin,
                                    );
                                    const endIndex = timelinePoints.indexOf(
                                      range.endMin,
                                    );

                                    const top =
                                      startIndex * TIME_SEGMENT_HEIGHT +
                                      TIME_SEGMENT_HEIGHT / 2;

                                    const height =
                                      Math.max(1, endIndex - startIndex) *
                                        TIME_SEGMENT_HEIGHT -
                                      4;

                                    const laneWidthPercent = 100 / laneCount;
                                    const laneGap = laneCount >= 3 ? 1 : 2;

                                    return (
                                      <TouchableOpacity
                                        key={event.id}
                                        activeOpacity={0.85}
                                        style={[
                                          styles.timeRangeBox,
                                          {
                                            top,
                                            height,
                                            left: `${laneWidthPercent * laneIndex}%`,
                                            right: `${100 - laneWidthPercent * (laneIndex + 1)}%`,
                                            paddingLeft:
                                              laneIndex === 0 ? 0 : laneGap,
                                            paddingRight:
                                              laneIndex === laneCount - 1
                                                ? 0
                                                : laneGap,
                                          },
                                        ]}
                                        onPress={() =>
                                          openAddEventForEdit(event)
                                        }
                                      >
                                        <View
                                          style={[
                                            styles.timeRangeBoxInner,
                                            {
                                              backgroundColor:
                                                getEventBarBackground(event),
                                            },
                                          ]}
                                        >
                                          <Text style={styles.timeRangeText}>
                                            {range.time}
                                          </Text>

                                          <Text
                                            style={styles.eventBlockText}
                                            numberOfLines={1}
                                          >
                                            {event.title}
                                          </Text>
                                        </View>
                                      </TouchableOpacity>
                                    );
                                  },
                                )}
                              </View>
                            </View>
                          )}
                        </View>
                      )}

                      <View style={styles.eventTableBorder} />
                    </Animated.View>
                  )}
                </View>
              );
            }}
          />
        </View>
        <View style={[styles.tabPage, { width: screenWidth }]}>
          <View style={styles.promiseTopHeader}>
            <Text style={styles.promiseTopTitle}>약속</Text>
          </View>

          {activePromiseScreen === "list" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseFeedContent}
              showsVerticalScrollIndicator={false}
            >
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.promiseCreateButton}
                onPress={openCreatePromiseFlow}
              >
                <Text style={styles.promiseCreateButtonText}>
                  ＋ 새 약속 잡기
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.lightningCreateEntryButton}
                onPress={openLightningPromiseFlow}
              >
                <Text style={styles.lightningCreateEntryText}>
                  ⚡ 번개 만들기
                </Text>
              </TouchableOpacity>

              <View style={styles.promiseSimpleSummaryCard}>
                <View style={styles.promiseSimpleSummaryTopRow}>
                  <Text style={styles.promiseSimpleSummaryTitle}>
                    지금 처리할 약속
                  </Text>
                  <Text style={styles.promiseSimpleSummaryBadge}>
                    {urgentMessageRooms.length}개
                  </Text>
                </View>
                <View style={styles.promiseSimpleSummaryChipRow}>
                  {urgentMessageRooms.filter((room) => room.status === "needsResponse").length > 0 && (
                    <Text style={styles.promiseSimpleChipYellow}>
                      응답 필요 {urgentMessageRooms.filter((room) => room.status === "needsResponse").length}
                    </Text>
                  )}
                  {urgentMessageRooms.filter((room) => room.status === "changeRequested").length > 0 && (
                    <Text style={styles.promiseSimpleChipOrange}>
                      변경 요청 {urgentMessageRooms.filter((room) => room.status === "changeRequested").length}
                    </Text>
                  )}
                </View>
              </View>

              {lightningPromises.length > 0 && (
                <View style={styles.lightningFeedSection}>
                  <Text style={styles.lightningFeedTitle}>열린 번개</Text>
                  {lightningPromises.map(renderLightningPromiseCard)}
                </View>
              )}

              {messageRooms.map(renderSyncedPromiseRoomCard)}

            </ScrollView>
          )}

          {activePromiseScreen === "lightning" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.promiseCreateHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <View style={styles.promiseCreateHeaderCenter}>
                  <Text style={styles.promiseCreateHeaderTitle}>번개 만들기</Text>
                  <Text style={styles.promiseCreateHeaderSubTitle}>
                    조건에 맞는 친구들에게 열린 약속을 뿌려요
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setActivePromiseScreen("list")}>
                  <Text style={styles.promiseCreateCloseText}>닫기</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.promiseCreateCard}>
                <Text style={styles.promiseCreateSectionLabel}>번개 제목</Text>
                <TextInput
                  style={styles.promiseCreateLargeInput}
                  value={lightningTitle}
                  onChangeText={setLightningTitle}
                  placeholder="예) 1시간 뒤 헬스 갈 사람?"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                />

                <Text style={styles.promiseCreateSectionLabel}>카테고리</Text>
                <View style={styles.promiseOptionWrap}>
                  {lightningCategoryOptions.map((option) => (
                    <TouchableOpacity
                      key={`lightning-category-${option}`}
                      activeOpacity={0.86}
                      style={[
                        styles.promiseOptionChip,
                        lightningCategory === option &&
                          styles.promiseOptionChipSelected,
                      ]}
                      onPress={() => setLightningCategory(option)}
                    >
                      <Text
                        style={[
                          styles.promiseOptionChipText,
                          lightningCategory === option &&
                            styles.promiseOptionChipTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <ExpandableSection visible={lightningCategory === "직접 입력"}>
                  <TextInput
                    style={styles.promiseCreateLargeInput}
                    value={lightningCustomCategory}
                    onChangeText={setLightningCustomCategory}
                    placeholder="직접 입력"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                  />
                </ExpandableSection>

                <Text style={styles.promiseCreateSectionLabel}>시간</Text>
                <View style={styles.promiseOptionWrap}>
                  {lightningTimeOptions.map((option) => (
                    <TouchableOpacity
                      key={`lightning-time-${option}`}
                      activeOpacity={0.86}
                      style={[
                        styles.promiseOptionChip,
                        lightningTimeText === option &&
                          styles.promiseOptionChipSelected,
                      ]}
                      onPress={() => setLightningTimeText(option)}
                    >
                      <Text
                        style={[
                          styles.promiseOptionChipText,
                          lightningTimeText === option &&
                            styles.promiseOptionChipTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.promiseCreateSectionLabel}>장소</Text>
                <TextInput
                  style={styles.promiseCreateLargeInput}
                  value={lightningPlaceText}
                  onChangeText={setLightningPlaceText}
                  placeholder="예) OO헬스장 / 온라인"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                />

                <Text style={styles.promiseCreateSectionLabel}>모집 인원</Text>
                <View style={styles.promiseOptionWrap}>
                  {lightningCapacityOptions.map((option) => (
                    <TouchableOpacity
                      key={`lightning-capacity-${option}`}
                      activeOpacity={0.86}
                      style={[
                        styles.promiseOptionChip,
                        lightningCapacity === option &&
                          styles.promiseOptionChipSelected,
                      ]}
                      onPress={() => setLightningCapacity(option)}
                    >
                      <Text
                        style={[
                          styles.promiseOptionChipText,
                          lightningCapacity === option &&
                            styles.promiseOptionChipTextSelected,
                        ]}
                      >
                        {option}명
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.promiseCreateSectionLabel}>공개 범위</Text>
                <View style={styles.promiseOptionWrap}>
                  {lightningVisibilityOptions.map((option) => (
                    <TouchableOpacity
                      key={`lightning-visibility-${option}`}
                      activeOpacity={0.86}
                      style={[
                        styles.promiseOptionChip,
                        lightningVisibility === option &&
                          styles.promiseOptionChipSelected,
                      ]}
                      onPress={() => setLightningVisibility(option)}
                    >
                      <Text
                        style={[
                          styles.promiseOptionChipText,
                          lightningVisibility === option &&
                            styles.promiseOptionChipTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <ExpandableSection visible={lightningVisibility === "선택한 그룹"}>
                  <View style={styles.lightningAudienceBox}>
                    {lightningGroups.length === 0 ? (
                      <Text style={styles.lightningAudienceHelpText}>
                        저장된 그룹이 없으면 생성 시 현재 친구들로 친구 전체 그룹을 자동 생성해요.
                      </Text>
                    ) : (
                      lightningGroups.map((group) => {
                        const isSelected = selectedLightningGroupIds.includes(
                          group.id,
                        );

                        return (
                          <TouchableOpacity
                            key={`lightning-group-${group.id}`}
                            activeOpacity={0.86}
                            style={[
                              styles.lightningAudienceChip,
                              isSelected && styles.lightningAudienceChipSelected,
                            ]}
                            onPress={() => toggleLightningGroup(group.id)}
                          >
                            <Text
                              style={[
                                styles.lightningAudienceChipText,
                                isSelected &&
                                  styles.lightningAudienceChipTextSelected,
                              ]}
                            >
                              {group.name} · {group.members.length}명
                            </Text>
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                </ExpandableSection>

                <ExpandableSection visible={lightningVisibility === "관심사 태그"}>
                  <View style={styles.lightningAudienceBox}>
                    {[
                      ...new Set([
                        ...profilePreferenceOptions,
                        ...selectedProfilePreferences,
                      ]),
                    ].map((tag) => {
                      const isSelected = selectedLightningTags.includes(tag);

                      return (
                        <TouchableOpacity
                          key={`lightning-tag-${tag}`}
                          activeOpacity={0.86}
                          style={[
                            styles.lightningAudienceChip,
                            isSelected && styles.lightningAudienceChipSelected,
                          ]}
                          onPress={() => toggleLightningTag(tag)}
                        >
                          <Text
                            style={[
                              styles.lightningAudienceChipText,
                              isSelected &&
                                styles.lightningAudienceChipTextSelected,
                            ]}
                          >
                            #{tag}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ExpandableSection>

                <Text style={styles.promiseCreateSectionLabel}>확정 방식</Text>
                <View style={styles.promisePlaceOptionColumn}>
                  {lightningConfirmModeOptions.map((option) => (
                    <TouchableOpacity
                      key={`lightning-confirm-${option}`}
                      activeOpacity={0.86}
                      style={[
                        styles.promisePlaceOptionRow,
                        lightningConfirmMode === option &&
                          styles.promisePlaceOptionRowSelected,
                      ]}
                      onPress={() => setLightningConfirmMode(option)}
                    >
                      <Text
                        style={[
                          styles.promisePlaceOptionText,
                          lightningConfirmMode === option &&
                            styles.promisePlaceOptionTextSelected,
                        ]}
                      >
                        {option}
                      </Text>
                      <Text style={styles.promisePlaceOptionChevron}>
                        {lightningConfirmMode === option ? "✓" : "›"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.promiseCreateSectionLabel}>선택 메시지</Text>
                <TextInput
                  style={styles.promiseCreateMessageInput}
                  value={lightningMessage}
                  onChangeText={setLightningMessage}
                  multiline={true}
                  textAlignVertical="top"
                  placeholder="예) 가볍게 같이 할 사람?"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                />
              </View>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.lightningSubmitButton}
                onPress={createLightningPromise}
              >
                <Text style={styles.promiseCreatePrimaryButtonText}>
                  번개 열기
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {activePromiseScreen === "create" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              scrollEnabled={
                promiseInlinePicker !== "customStartTime" &&
                promiseInlinePicker !== "customEndTime" &&
                promiseInlinePicker !== "deadlineTime"
              }
            >
              <View style={styles.promiseCreateHeaderRow}>
                <TouchableOpacity
                  onPress={goPrevPromiseCreateStep}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>

                <View style={styles.promiseCreateHeaderCenter}>
                  <Text style={styles.promiseCreateHeaderTitle}>새 약속 잡기</Text>
                  <Text style={styles.promiseCreateHeaderSubTitle}>
                    AI가 공통 가능한 시간을 찾아드려요
                  </Text>
                </View>

                <TouchableOpacity onPress={closeCreatePromiseFlow}>
                  <Text style={styles.promiseCreateCloseText}>닫기</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.promiseCreateProgressRow}>
                {[
                  "people",
                  "type",
                  "when",
                  "place",
                  "candidates",
                  "message",
                ].map((step, index) => {
                  const stepOrder: PromiseCreateStep[] = [
                    "people",
                    "type",
                    "when",
                    "place",
                    "finding",
                    "candidates",
                    "message",
                    "sent",
                  ];
                  const isActive =
                    stepOrder.indexOf(promiseCreateStep) >=
                    stepOrder.indexOf(step as PromiseCreateStep);

                  return (
                    <View
                      key={step}
                      style={[
                        styles.promiseCreateProgressDot,
                        isActive && styles.promiseCreateProgressDotActive,
                        index > 0 && styles.promiseCreateProgressDotMargin,
                      ]}
                    />
                  );
                })}
              </View>

              {promiseCreateStep === "people" && (
                <View style={styles.promiseCreateCard}>
                  <Text style={styles.promiseCreateStepBadge}>1</Text>
                  <Text style={styles.promiseCreateTitle}>
                    누구랑 약속 잡을까요?
                  </Text>
                  <Text style={styles.promiseCreateSubtitle}>
                    친구를 선택하면 Gati가 조건에 맞는 시간을 찾아볼게요.
                  </Text>

                  <TextInput
                    style={styles.promiseCreateSearchInput}
                    value={promisePeopleSearchText}
                    onChangeText={setPromisePeopleSearchText}
                    placeholder="이름 또는 gatti ID 검색"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                  />

                  <Text style={styles.promiseCreateSectionLabel}>
                    선택된 사람 {selectedPromisePeopleObjects.length}명
                  </Text>

                  <View style={styles.promiseSelectedPeopleRow}>
                    {selectedPromisePeopleObjects.map((person) => (
                      <TouchableOpacity
                        key={person.id}
                        activeOpacity={0.86}
                        style={styles.promiseSelectedPersonChip}
                        onPress={() => togglePromisePerson(person.id)}
                      >
                        <View style={styles.promiseSelectedPersonAvatar}>
                          <Text style={styles.promiseSelectedPersonAvatarText}>
                            {person.avatar}
                          </Text>
                        </View>
                        <Text style={styles.promiseSelectedPersonName}>
                          {person.name}
                        </Text>
                        <Text style={styles.promiseSelectedPersonRemove}>×</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.promiseCreateSectionLabel}>친구 목록</Text>

                  <View style={styles.promisePeopleListBox}>
                    {filteredPromisePeopleOptions.length === 0 && (
                      <View style={styles.promisePeopleEmptyBox}>
                        <Text style={styles.promisePeopleSubText}>
                          아직 선택할 수 있는 친구가 없어요. 친구 창에서 먼저 친구를 추가해주세요.
                        </Text>
                      </View>
                    )}

                    {filteredPromisePeopleOptions.map((person, index) => {
                      const isSelected = selectedPromisePeople.includes(person.id);

                      return (
                        <TouchableOpacity
                          key={person.id}
                          activeOpacity={0.86}
                          style={[
                            styles.promisePeopleRow,
                            index > 0 && styles.promisePeopleRowDivider,
                          ]}
                          onPress={() => togglePromisePerson(person.id)}
                        >
                          <View style={styles.promisePeopleAvatar}>
                            <Text style={styles.promisePeopleAvatarText}>
                              {person.avatar}
                            </Text>
                          </View>

                          <View style={styles.promisePeopleTextBlock}>
                            <Text style={styles.promisePeopleName}>{person.name}</Text>
                            <Text style={styles.promisePeopleSubText}>
                              {person.subText}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.promisePeopleAddButton,
                              isSelected && styles.promisePeopleAddButtonSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.promisePeopleAddText,
                                isSelected && styles.promisePeopleAddTextSelected,
                              ]}
                            >
                              {isSelected ? "✓" : "+"}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {promiseCreateStep === "type" && (
                <View style={styles.promiseCreateCard}>
                  <Text style={styles.promiseCreateStepBadge}>2</Text>
                  <Text style={styles.promiseCreateTitle}>어떤 약속인가요?</Text>
                  <Text style={styles.promiseCreateSubtitle}>
                    약속 종류를 고르면 AI가 적절한 시간대를 더 잘 추천해요.
                  </Text>

                  <View style={styles.promiseTypeGrid}>
                    {promiseTypeOptions.map((option) => {
                      const isSelected = selectedPromiseType === option.id;

                      return (
                        <TouchableOpacity
                          key={option.id}
                          activeOpacity={0.86}
                          style={[
                            styles.promiseTypeChip,
                            isSelected && styles.promiseTypeChipSelected,
                          ]}
                          onPress={() => setSelectedPromiseType(option.id)}
                        >
                          <Text style={styles.promiseTypeIcon}>{option.icon}</Text>
                          <Text
                            style={[
                              styles.promiseTypeLabel,
                              isSelected && styles.promiseTypeLabelSelected,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.promiseCreateSectionLabel}>약속 이름</Text>
                  <TextInput
                    style={styles.promiseCreateLargeInput}
                    value={promiseTitle}
                    onChangeText={setPromiseTitle}
                    placeholder="예) 프방 팀 회의"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                  />
                </View>
              )}

              {promiseCreateStep === "when" && (
                <View style={styles.promiseCreateCard}>
                  <Text style={styles.promiseCreateStepBadge}>3</Text>
                  <Text style={styles.promiseCreateTitle}>언제쯤 찾을까요?</Text>
                  <Text style={styles.promiseCreateSubtitle}>
                    정확한 시간을 고르지 않아도 돼요. AI가 이 범위 안에서 찾아드려요.
                  </Text>

                  <Text style={styles.promiseCreateSectionLabel}>날짜 범위</Text>
                  <View style={styles.promiseOptionWrap}>
                    {promiseDateRangeOptions.map((option) => (
                      <TouchableOpacity
                        key={option}
                        activeOpacity={0.86}
                        style={[
                          styles.promiseOptionChip,
                          selectedPromiseDateRange === option &&
                            styles.promiseOptionChipSelected,
                        ]}
                        onPress={() => {
                          setSelectedPromiseDateRange(option);
                          if (option === "직접 선택") {
                            openPromiseDatePicker("customStartDate", customPromiseStartDate);
                          } else if (
                            promiseInlinePicker === "customStartDate" ||
                            promiseInlinePicker === "customEndDate"
                          ) {
                            setPromiseInlinePicker(null);
                          }
                        }}
                      >
                        <Text
                          style={[
                            styles.promiseOptionChipText,
                            selectedPromiseDateRange === option &&
                              styles.promiseOptionChipTextSelected,
                          ]}
                        >
                          {option}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <ExpandableSection visible={selectedPromiseDateRange === "직접 선택"}>
                    <View style={styles.promiseCustomPickerBox}>
                      <View style={styles.promiseCustomTwoColumnRow}>
                        <TouchableOpacity
                          activeOpacity={0.86}
                          style={styles.promiseCustomPickerPill}
                          onPress={() => openPromiseDatePicker("customStartDate", customPromiseStartDate)}
                        >
                          <Text style={styles.promiseCustomPickerLabel}>시작 날짜</Text>
                          <Text style={styles.promiseCustomPickerValue}>
                            {formatPromisePickerDateLabel(customPromiseStartDate)}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.86}
                          style={styles.promiseCustomPickerPill}
                          onPress={() => openPromiseDatePicker("customEndDate", customPromiseEndDate)}
                        >
                          <Text style={styles.promiseCustomPickerLabel}>끝 날짜</Text>
                          <Text style={styles.promiseCustomPickerValue}>
                            {formatPromisePickerDateLabel(customPromiseEndDate)}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <ExpandableSection visible={promiseInlinePicker === "customStartDate"}>
                        {renderPromiseInlineDatePicker("customStartDate", customPromiseStartDate)}
                      </ExpandableSection>

                      <ExpandableSection visible={promiseInlinePicker === "customEndDate"}>
                        {renderPromiseInlineDatePicker("customEndDate", customPromiseEndDate)}
                      </ExpandableSection>
                    </View>
                  </ExpandableSection>

                  <Text style={styles.promiseCreateSectionLabel}>시간대</Text>
                  <View style={styles.promiseOptionWrap}>
                    {promiseTimeRangeOptions.map((option) => (
                      <TouchableOpacity
                        key={option}
                        activeOpacity={0.86}
                        style={[
                          styles.promiseOptionChip,
                          selectedPromiseTimeRange === option &&
                            styles.promiseOptionChipSelected,
                        ]}
                        onPress={() => {
                          setSelectedPromiseTimeRange(option);
                          if (option === "직접 선택") {
                            runSmoothLayoutAnimation();
                            setPromiseInlinePicker((prev) =>
                              prev === "customStartTime" ? null : "customStartTime",
                            );
                          } else if (
                            promiseInlinePicker === "customStartTime" ||
                            promiseInlinePicker === "customEndTime"
                          ) {
                            setPromiseInlinePicker(null);
                          }
                        }}
                      >
                        <Text
                          style={[
                            styles.promiseOptionChipText,
                            selectedPromiseTimeRange === option &&
                              styles.promiseOptionChipTextSelected,
                          ]}
                        >
                          {option}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <ExpandableSection visible={selectedPromiseTimeRange === "직접 선택"}>
                    <View style={styles.promiseCustomPickerBox}>
                      <View style={styles.promiseCustomTwoColumnRow}>
                        <TouchableOpacity
                          activeOpacity={0.86}
                          style={styles.promiseCustomPickerPill}
                          onPress={() => {
                            runSmoothLayoutAnimation();
                            setPromiseInlinePicker((prev) =>
                              prev === "customStartTime" ? null : "customStartTime",
                            );
                          }}
                        >
                          <Text style={styles.promiseCustomPickerLabel}>시작 시간</Text>
                          <Text style={styles.promiseCustomPickerValue}>
                            {formatPromisePickerTimeLabel(customPromiseStartTime)}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.86}
                          style={styles.promiseCustomPickerPill}
                          onPress={() => {
                            runSmoothLayoutAnimation();
                            setPromiseInlinePicker((prev) =>
                              prev === "customEndTime" ? null : "customEndTime",
                            );
                          }}
                        >
                          <Text style={styles.promiseCustomPickerLabel}>끝 시간</Text>
                          <Text style={styles.promiseCustomPickerValue}>
                            {formatPromisePickerTimeLabel(customPromiseEndTime)}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <ExpandableSection visible={promiseInlinePicker === "customStartTime"}>
                        {renderPromiseInlineTimePicker("customStartTime", customPromiseStartTime)}
                      </ExpandableSection>

                      <ExpandableSection visible={promiseInlinePicker === "customEndTime"}>
                        {renderPromiseInlineTimePicker("customEndTime", customPromiseEndTime)}
                      </ExpandableSection>
                    </View>
                  </ExpandableSection>

                  <Text style={styles.promiseCreateSectionLabel}>소요 시간</Text>
                  <View style={styles.promiseOptionWrap}>
                    {promiseDurationOptions.map((option) => (
                      <TouchableOpacity
                        key={option}
                        activeOpacity={0.86}
                        style={[
                          styles.promiseOptionChip,
                          selectedPromiseDuration === option &&
                            styles.promiseOptionChipSelected,
                        ]}
                        onPress={() => {
                          setSelectedPromiseDuration(option);
                        }}
                      >
                        <Text
                          style={[
                            styles.promiseOptionChipText,
                            selectedPromiseDuration === option &&
                              styles.promiseOptionChipTextSelected,
                          ]}
                        >
                          {option}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <ExpandableSection visible={selectedPromiseDuration === "직접 입력"}>
                    <TextInput
                      style={styles.promiseCreateLargeInput}
                      value={customPromiseDurationText}
                      onChangeText={setCustomPromiseDurationText}
                      placeholder="예) 4시간 / 반나절"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                    />
                  </ExpandableSection>
                </View>
              )}

              {promiseCreateStep === "place" && (
                <View style={styles.promiseCreateCard}>
                  <Text style={styles.promiseCreateStepBadge}>4</Text>
                  <Text style={styles.promiseCreateTitle}>장소는 정했나요?</Text>
                  <Text style={styles.promiseCreateSubtitle}>
                    장소가 아직 없어도 괜찮아요. 시간부터 잡고 나중에 정할 수 있어요.
                  </Text>

                  <View style={styles.promisePlaceOptionColumn}>
                    {promisePlaceOptions.map((option) => {
                      const isSelected = selectedPromisePlaceOption === option;

                      return (
                        <TouchableOpacity
                          key={option}
                          activeOpacity={0.86}
                          style={[
                            styles.promisePlaceOptionRow,
                            isSelected && styles.promisePlaceOptionRowSelected,
                          ]}
                          onPress={() => setSelectedPromisePlaceOption(option)}
                        >
                          <Text
                            style={[
                              styles.promisePlaceOptionText,
                              isSelected && styles.promisePlaceOptionTextSelected,
                            ]}
                          >
                            {option}
                          </Text>
                          <Text style={styles.promisePlaceOptionChevron}>
                            {isSelected ? "✓" : "›"}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <ExpandableSection visible={selectedPromisePlaceOption === "직접 입력"}>
                    <TextInput
                      style={styles.promiseCreateLargeInput}
                      value={customPromisePlaceText}
                      onChangeText={setCustomPromisePlaceText}
                      placeholder="예) 서울대입구 근처"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                    />
                  </ExpandableSection>
                </View>
              )}

              {promiseCreateStep === "finding" && (
                <View style={styles.promiseFindingCard}>
                  <Text style={styles.promiseFindingCat}>🐱</Text>
                  <Text style={styles.promiseFindingTitle}>
                    공통 가능한 시간을 찾는 중...
                  </Text>
                  <Text style={styles.promiseFindingSubtitle}>
                    겹치는 빈 시간대를 계산하고 있어요
                  </Text>

                  <View style={styles.promiseFindingList}>
                    {selectedPromisePeopleObjects.map((person, index) => (
                      <View key={person.id} style={styles.promiseFindingRow}>
                        <View style={styles.promiseFindingAvatar}>
                          <Text style={styles.promiseFindingAvatarText}>
                            {person.avatar}
                          </Text>
                        </View>
                        <Text style={styles.promiseFindingName}>{person.name}</Text>
                        <Text style={styles.promiseFindingStatus}>
                          {index < 3 ? "일정 확인 중" : "대기 중"}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {promiseCreateStep === "candidates" && (
                <View style={styles.promiseCreateCard}>
                  <Text style={styles.promiseCreateStepBadge}>5</Text>
                  <Text style={styles.promiseCreateTitle}>
                    제안할 시간을 골라주세요
                  </Text>
                  <Text style={styles.promiseCreateSubtitle}>
                    하나만 골라도 되고, 모두 골라 여러 후보를 보낼 수도 있어요.
                  </Text>

                  <View style={styles.promiseCandidateTopActionRow}>
                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promiseCandidateSmallButton}
                      onPress={() => {
                        const allIds = promiseCandidateTimes.map(
                          (candidate) => candidate.id,
                        );
                        setSelectedPromiseCandidateIds(allIds);
                        setSelectedPromiseCandidateId(allIds[0] ?? "candidate-1");
                      }}
                    >
                      <Text style={styles.promiseCandidateSmallButtonText}>
                        모두 고르기
                      </Text>
                    </TouchableOpacity>
                    <Text style={styles.promiseCandidateSelectedCount}>
                      {selectedPromiseCandidateIds.length}개 선택
                    </Text>
                  </View>

                  <View style={styles.promiseCandidateList}>
                    {promiseCandidateTimes.map((candidate, index) => {
                      const isSelected = selectedPromiseCandidateIds.includes(
                        candidate.id,
                      );

                      return (
                        <TouchableOpacity
                          key={candidate.id}
                          activeOpacity={0.86}
                          style={[
                            styles.promiseCandidateCard,
                            isSelected && styles.promiseCandidateCardSelected,
                          ]}
                          onPress={() => togglePromiseCandidate(candidate.id)}
                        >
                          <View style={styles.promiseCandidateIndexCircle}>
                            <Text style={styles.promiseCandidateIndexText}>
                              {index + 1}
                            </Text>
                          </View>

                          <View style={styles.promiseCandidateMain}>
                            <Text style={styles.promiseCandidateTime}>
                              {candidate.date}
                            </Text>
                            <Text style={styles.promiseCandidateTimeLarge}>
                              {candidate.time}
                            </Text>
                            <Text style={styles.promiseCandidateMeta}>
                              {candidate.meta} · {candidate.reason}
                            </Text>
                          </View>

                          <Text style={styles.promiseCandidateCheck}>
                            {isSelected ? "✓" : ""}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.promiseFindAgainButton}
                    onPress={() => {
                      setPromiseCreateStep("finding");
                      buildRemotePromiseRecommendations()
                        .then((candidates) => {
                          setServerRecommendedPromiseCandidates(candidates);
                          setSelectedPromiseCandidateId(
                            candidates[0]?.id ?? "candidate-1",
                          );
                          setSelectedPromiseCandidateIds([
                            candidates[0]?.id ?? "candidate-1",
                          ]);
                        })
                        .catch(() => {
                          setServerRecommendedPromiseCandidates(
                            fallbackPromiseCandidateTimes,
                          );
                          setSelectedPromiseCandidateIds(["candidate-1"]);
                        })
                        .finally(() => {
                          setTimeout(() => setPromiseCreateStep("candidates"), 500);
                        });
                    }}
                  >
                    <Text style={styles.promiseFindAgainButtonText}>↻ 다시 찾기</Text>
                  </TouchableOpacity>
                </View>
              )}

              {promiseCreateStep === "message" && selectedPromiseCandidate && (
                <View style={styles.promiseCreateCard}>
                  <Text style={styles.promiseCreateStepBadge}>6</Text>
                  <Text style={styles.promiseCreateTitle}>
                    이 시간으로 제안할까요?
                  </Text>
                  <Text style={styles.promiseCreateSubtitle}>
                    상대에게 보낼 메세지와 응답 마감 시간을 정해요.
                  </Text>

                  <View style={styles.promiseFinalPreviewCard}>
                    <Text style={styles.promiseFinalTitle}>{promiseTitle}</Text>
                    <Text style={styles.promiseFinalDate}>
                      {selectedPromiseCandidate.date} {selectedPromiseCandidate.time}
                    </Text>
                    <Text style={styles.promiseFinalPlace}>
                      {getPromisePlaceLabel()}
                    </Text>
                    <Text style={styles.promiseFinalPeople}>
                      참여자 {selectedPromisePeopleObjects.length + 1}명
                    </Text>
                  </View>

                  <Text style={styles.promiseCreateSectionLabel}>메세지</Text>
                  <TextInput
                    style={styles.promiseCreateMessageInput}
                    value={promiseInviteMessage}
                    onChangeText={setPromiseInviteMessage}
                    multiline={true}
                    textAlignVertical="top"
                    placeholder="상대에게 보낼 메세지"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                  />

                  <Text style={styles.promiseCreateSectionLabel}>응답 마감 시간</Text>
                  <View style={styles.promiseCustomPickerBox}>
                    <View style={styles.promiseCustomTwoColumnRow}>
                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.promiseCustomPickerPill}
                        onPress={() => openPromiseDatePicker("deadlineDate", promiseDeadlineDate)}
                      >
                        <Text style={styles.promiseCustomPickerLabel}>마감 날짜</Text>
                        <Text style={styles.promiseCustomPickerValue}>
                          {formatPromisePickerDateLabel(promiseDeadlineDate)}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.promiseCustomPickerPill}
                        onPress={() => {
                          runSmoothLayoutAnimation();
                          setPromiseInlinePicker((prev) =>
                            prev === "deadlineTime" ? null : "deadlineTime",
                          );
                        }}
                      >
                        <Text style={styles.promiseCustomPickerLabel}>마감 시간</Text>
                        <Text style={styles.promiseCustomPickerValue}>
                          {formatPromisePickerTimeLabel(promiseDeadlineTime)}
                        </Text>
                      </TouchableOpacity>
                    </View>


                    <ExpandableSection visible={promiseInlinePicker === "deadlineDate"}>
                      {renderPromiseInlineDatePicker("deadlineDate", promiseDeadlineDate)}
                    </ExpandableSection>

                    <ExpandableSection visible={promiseInlinePicker === "deadlineTime"}>
                      {renderPromiseInlineTimePicker("deadlineTime", promiseDeadlineTime)}
                    </ExpandableSection>
                  </View>
                </View>
              )}

              {promiseCreateStep === "sent" && selectedPromiseCandidate && (
                <View style={styles.promiseSentCard}>
                  <Text style={styles.promiseSentIcon}>✈️</Text>
                  <Text style={styles.promiseSentTitle}>제안을 보냈어요!</Text>
                  <Text style={styles.promiseSentSubtitle}>
                    참여자들의 응답을 기다리고 있어요.
                  </Text>

                  <View style={styles.promiseSentSummaryBox}>
                    <Text style={styles.promiseSentSummaryTitle}>{promiseTitle}</Text>
                    <Text style={styles.promiseSentSummaryText}>
                      {selectedPromiseCandidate.date} {selectedPromiseCandidate.time}
                    </Text>
                    <Text style={styles.promiseSentSummaryText}>
                      {getPromisePlaceLabel()}
                    </Text>
                    <Text style={styles.promiseSentSummaryText}>
                      {selectedPromisePeopleObjects
                        .map((person) => person.name)
                        .join(", ")} 외 1명
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.promiseCreatePrimaryButton}
                    onPress={() => setActivePromiseScreen("list")}
                  >
                    <Text style={styles.promiseCreatePrimaryButtonText}>
                      약속 목록으로 돌아가기
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {promiseCreateStep !== "finding" && promiseCreateStep !== "sent" && (
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={[
                    styles.promiseCreatePrimaryButton,
                    promiseCreateStep === "people" &&
                      selectedPromisePeople.length === 0 &&
                      styles.promiseCreatePrimaryButtonDisabled,
                  ]}
                  disabled={
                    promiseCreateStep === "people" && selectedPromisePeople.length === 0
                  }
                  onPress={
                    promiseCreateStep === "message"
                      ? sendCreatedPromise
                      : goNextPromiseCreateStep
                  }
                >
                  <Text style={styles.promiseCreatePrimaryButtonText}>
                    {promiseCreateStep === "message"
                      ? "제안 보내기"
                      : promiseCreateStep === "place"
                        ? "AI로 가능한 시간 찾기"
                        : "다음"}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          )}

          {activePromiseScreen === "progress" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.promiseDetailHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.promiseDetailHeaderTitle}>
                  {progressPromiseDetail.title}
                </Text>
                <Text style={styles.promiseStatusChipBlue}>조율 중</Text>
              </View>

              <View style={styles.promiseBigProgressCard}>
                <View
                  style={[
                    styles.promiseBigProgressCircle,
                    getProgressCircleStyle(activeProgressFraction.current / Math.max(1, activeProgressFraction.total), "big"),
                  ]}
                >
                  <Text style={styles.promiseBigProgressText}>{activeProgressFraction.percent}</Text>
                  <Text style={styles.promiseBigProgressSubText}>
                    {activeProgressFraction.current}/{activeProgressFraction.total}명
                  </Text>
                </View>
                <Text style={styles.promiseDetailMainText}>
                  {Math.max(1, activeProgressFraction.total - activeProgressFraction.current)}명만 더 응답하면 확정 가능해요.
                </Text>
              </View>

              <View style={styles.promiseDetailCard}>
                <Text style={styles.promiseDetailSectionTitle}>
                  참여자 응답 현황
                </Text>
                {progressPromiseDetail.acceptedNames.map((name) => (
                  <View key={name} style={styles.promisePersonRow}>
                    <View style={styles.promisePersonAvatar}>
                      <Text style={styles.promisePersonAvatarText}>
                        {name[0]}
                      </Text>
                    </View>
                    <Text style={styles.promisePersonName}>{name}</Text>
                    <Text style={styles.promiseAvailableBadge}>참여</Text>
                  </View>
                ))}
                <View style={styles.promisePersonRow}>
                  <View style={styles.promisePersonAvatar}>
                    <Text style={styles.promisePersonAvatarText}>최</Text>
                  </View>
                  <Text style={styles.promisePersonName}>{progressPromiseDetail.waitingName}</Text>
                  <Text style={styles.promiseWaitingBadge}>응답 대기</Text>
                </View>
              </View>

              <View style={styles.promiseDetailCard}>
                <Text style={styles.promiseDetailSectionTitle}>
                  제안된 약속
                </Text>
                <View style={styles.promiseSingleTimeBox}>
                  <Text style={styles.promiseSingleTimeDate}>
                    {progressPromiseDetail.date}
                  </Text>
                  <Text style={styles.promiseSingleTimePlace}>
                    {progressPromiseDetail.place}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.promiseMessageFullButton}
                onPress={() => switchBottomTab("message", true)}
              >
                <Text style={styles.promiseMessageFullButtonText}>
                  ◯ 메세지 보내기
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {activePromiseScreen === "respond" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.promiseDetailHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.promiseDetailHeaderTitle}>
                  프방 팀 회의
                </Text>
                <Text style={styles.promiseStatusChipYellow}>내 응답 필요</Text>
              </View>

              <View style={styles.promiseDetailHeroCard}>
                <Text style={styles.promiseDetailHeroTitle}>
                  민준님이 약속을 제안했어요.
                </Text>
                <View style={styles.promiseSingleTimeBoxLarge}>
                  <Text style={styles.promiseSingleTimeDateLarge}>
                    5.21 (수) 오후 3:00
                  </Text>
                  <Text style={styles.promiseSingleTimePlace}>
                    온라인 · 참여자 4명
                  </Text>
                </View>
                <Text style={styles.promiseDetailMessageBox}>
                  다음 주 과제 회의 일정 확정하려고 합니다! 시간 괜찮으시면 확인
                  부탁드려요 🙂
                </Text>
              </View>

              {promiseResponseStatus !== "pending" && (
                <View style={styles.promiseResultBanner}>
                  <Text style={styles.promiseResultBannerText}>
                    {promiseResponseStatus === "accepted"
                      ? "수락했어요. 약속이 확정되면 알려드릴게요."
                      : "거절했어요. 필요한 경우 메세지로 이유를 남겨주세요."}
                  </Text>
                </View>
              )}

              <View style={styles.promiseDecisionRow}>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.promiseDeclineSideButton}
                  onPress={declineRespondPromise}
                >
                  <Text style={styles.promiseDeclineButtonText}>× 거절</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.promiseAcceptSideButton}
                  onPress={confirmRespondPromise}
                >
                  <Text style={styles.promiseAcceptButtonText}>✓ 수락</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseResuggestButton}
                onPress={() => openResuggestScreen("respond")}
              >
                <Text style={styles.promiseResuggestButtonText}>↻ 재제안하기</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseMessageFullButton}
                onPress={() => switchBottomTab("message", true)}
              >
                <Text style={styles.promiseMessageFullButtonText}>
                  ◯ 메세지 보내기
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {activePromiseScreen === "change" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.promiseDetailHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.promiseDetailHeaderTitle}>운동 약속</Text>
                <Text style={styles.promiseStatusChipOrange}>변경 요청</Text>
              </View>

              <View style={styles.promiseDetailCard}>
                <Text style={styles.promiseDetailSectionTitle}>기존 약속</Text>
                <View style={styles.promisePlainInfoBox}>
                  <Text style={styles.promisePlainInfoText}>
                    5.18 (일) 오전 11:00
                  </Text>
                  <Text style={styles.promisePlainInfoSubText}>한강공원</Text>
                </View>
              </View>

              <View
                style={[
                  styles.promiseDetailCard,
                  styles.promiseChangeCardAccent,
                ]}
              >
                <Text style={styles.promiseDetailSectionTitle}>
                  제안된 변경 시간
                </Text>
                <View style={styles.promiseSingleTimeBoxOrange}>
                  <Text style={styles.promiseSingleTimeDateLarge}>
                    5.18 (일) 오후 1:00
                  </Text>
                  <Text style={styles.promiseSingleTimePlace}>한강공원</Text>
                </View>
                <Text style={styles.promiseDetailMessageBoxOrange}>
                  오전엔 다른 일정이 생겨서요! 1시로 변경 가능할까요?
                </Text>
              </View>

              {changeResponseStatus !== "pending" && (
                <View style={styles.promiseResultBanner}>
                  <Text style={styles.promiseResultBannerText}>
                    {changeResponseStatus === "accepted"
                      ? "변경 요청을 수락했어요."
                      : "변경 요청을 거절했어요."}
                  </Text>
                </View>
              )}

              <View style={styles.promiseDecisionRow}>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.promiseDeclineSideButton}
                  onPress={declineChangePromise}
                >
                  <Text style={styles.promiseDeclineButtonText}>× 거절</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.promiseAcceptSideButtonOrange}
                  onPress={confirmChangePromise}
                >
                  <Text style={styles.promiseAcceptButtonText}>✓ 수락</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseResuggestButton}
                onPress={() => openResuggestScreen("change")}
              >
                <Text style={styles.promiseResuggestButtonText}>↻ 재제안하기</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseMessageFullButton}
                onPress={() => switchBottomTab("message", true)}
              >
                <Text style={styles.promiseMessageFullButtonText}>
                  ◯ 메세지 보내기
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {activePromiseScreen === "resuggest" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              scrollEnabled={activeResuggestPicker !== "time"}
            >
              <View style={styles.promiseDetailHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.promiseDetailHeaderTitle}>재제안하기</Text>
                <Text style={styles.promiseStatusChipOrange}>재제안</Text>
              </View>

              <View style={styles.promiseDetailHeroCard}>
                <Text style={styles.promiseDetailHeroTitle}>
                  다른 시간으로 다시 제안해요.
                </Text>
                <Text style={styles.promiseDetailHelpText}>
                  상대가 보낸 약속을 거절하지 않고, 새로운 시간 하나를 골라 다시 제안하는 흐름이에요.
                </Text>

                <View style={styles.promisePlainInfoBox}>
                  <Text style={styles.promiseDetailSectionTitle}>현재 제안된 약속</Text>
                  <Text style={styles.promisePlainInfoText}>
                    {resuggestSource === "change"
                      ? "5.18 (일) 오후 1:00"
                      : "5.21 (수) 오후 3:00"}
                  </Text>
                  <Text style={styles.promisePlainInfoSubText}>
                    {resuggestSource === "change" ? "한강공원" : "온라인"}
                  </Text>
                </View>

                <View style={styles.promiseResuggestFormCard}>
                  <Text style={styles.promiseDetailSectionTitle}>내가 재제안할 약속</Text>

                  <Text style={styles.promiseFormLabel}>날짜</Text>
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.promisePickerPill}
                    onPress={() => {
                      runSmoothLayoutAnimation();
                      setActiveResuggestPicker((prev) =>
                        prev === "date" ? null : "date",
                      );
                    }}
                  >
                    <Text style={styles.promisePickerPillText}>
                      {formatPromisePickerDateLabel(resuggestDate)}
                    </Text>
                  </TouchableOpacity>

                  <ExpandableSection visible={activeResuggestPicker === "date"}>
                    {renderResuggestDatePicker()}
                  </ExpandableSection>

                  <Text style={styles.promiseFormLabel}>시간</Text>
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.promisePickerPill}
                    onPress={() => {
                      runSmoothLayoutAnimation();
                      setActiveResuggestPicker((prev) =>
                        prev === "time" ? null : "time",
                      );
                    }}
                  >
                    <Text style={styles.promisePickerPillText}>
                      {formatPromisePickerTimeLabel(resuggestTimeText)}
                    </Text>
                  </TouchableOpacity>

                  <ExpandableSection visible={activeResuggestPicker === "time"}>
                    {renderResuggestTimePicker()}
                  </ExpandableSection>

                  <Text style={styles.promiseFormLabel}>장소</Text>
                  <TextInput
                    style={styles.promiseFormInput}
                    value={resuggestPlaceText}
                    onChangeText={setResuggestPlaceText}
                    placeholder="예) 온라인 / 한강공원"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                  />

                  <Text style={styles.promiseFormLabel}>메세지</Text>
                  <TextInput
                    style={[styles.promiseFormInput, styles.promiseFormMessageInput]}
                    value={resuggestMessageText}
                    onChangeText={setResuggestMessageText}
                    multiline={true}
                    textAlignVertical="top"
                    placeholder="상대에게 보낼 메세지"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                  />
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseResuggestSubmitButton}
                onPress={submitPromiseResuggest}
              >
                <Text style={styles.promisePrimaryButtonText}>재제안 보내기</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.promiseMessageFullButton}
                onPress={() => switchBottomTab("message", true)}
              >
                <Text style={styles.promiseMessageFullButtonText}>◯ 메세지 보내기</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {activePromiseScreen === "confirmed" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.promiseDetailHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.promiseDetailHeaderTitle}>
                  {confirmedPromiseKind === "respond"
                    ? "프방 팀 회의"
                    : confirmedPromiseKind === "change"
                      ? "운동 약속"
                      : "카페 공부 약속"}
                </Text>
                <Text style={styles.promiseStatusChipGreen}>확정</Text>
              </View>

              <View style={styles.promiseSuccessCard}>
                <Text style={styles.promiseSuccessIcon}>✓</Text>
                <Text style={styles.promiseSuccessTitle}>
                  약속이 확정되었어요!
                </Text>
                <View style={styles.promiseConfirmedInfoBox}>
                  <Text style={styles.promiseConfirmedInfoText}>
                    날짜 {confirmedPromiseKind === "respond"
                      ? "5.21 (수) 오후 3:00"
                      : confirmedPromiseKind === "change"
                        ? "5.18 (일) 오후 1:00"
                        : "5.16 (금) 오후 4:00"}
                  </Text>
                  <Text style={styles.promiseConfirmedInfoText}>
                    장소 {confirmedPromiseKind === "respond"
                      ? "온라인"
                      : confirmedPromiseKind === "change"
                        ? "한강공원"
                        : "샤로수길, 커피빈"}
                  </Text>
                  <Text style={styles.promiseConfirmedInfoText}>
                    참여자 4명
                  </Text>
                  <Text style={styles.promiseConfirmedInfoText}>
                    캘린더에 자동 추가됨
                  </Text>
                </View>

              </View>

              <TouchableOpacity
                style={styles.promiseMessageFullButton}
                onPress={() => switchBottomTab("message", true)}
              >
                <Text style={styles.promiseMessageFullButtonText}>
                  ◯ 메세지 보내기
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {activePromiseScreen === "cancelled" && (
            <ScrollView
              style={styles.subTabScroll}
              contentContainerStyle={styles.promiseDetailScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.promiseDetailHeaderRow}>
                <TouchableOpacity
                  onPress={() => setActivePromiseScreen("list")}
                  style={styles.promiseDetailBackButton}
                >
                  <Text style={styles.promiseDetailBackText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.promiseDetailHeaderTitle}>술약속</Text>
                <Text style={styles.promiseStatusChipRed}>취소됨</Text>
              </View>

              <View style={styles.promiseCancelCard}>
                <Text style={styles.promiseCancelIcon}>×</Text>
                <Text style={styles.promiseCancelTitle}>
                  약속이 취소되었어요
                </Text>
                <View style={styles.promiseConfirmedInfoBox}>
                  <Text style={styles.promiseConfirmedInfoText}>
                    날짜 5.10 (토) 오후 8:00
                  </Text>
                  <Text style={styles.promiseConfirmedInfoText}>장소 강남</Text>
                  <Text style={styles.promiseConfirmedInfoText}>
                    참여자 4명
                  </Text>
                  <Text style={styles.promiseConfirmedInfoText}>
                    취소된 날짜 5.9 (금) 오후 7:20
                  </Text>
                  <Text style={styles.promiseConfirmedInfoText}>
                    취소 사유 개인 사정으로 취소
                  </Text>
                </View>
              </View>

            </ScrollView>
          )}
        </View>
        <View style={[styles.tabPage, { width: screenWidth }]}>
          <View style={styles.friendTopBar}>
            <Text style={styles.friendTopTitle}>친구</Text>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.friendTopAddButton}
              onPress={runProfileFriendSearch}
            >
              <Text style={styles.friendTopAddText}>＋</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.subTabScroll}
            contentContainerStyle={styles.friendSearchContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.friendSearchBox}>
              <Text style={styles.friendSearchIcon}>⌕</Text>
              <TextInput
                style={styles.friendSearchInput}
                value={profileFriendSearchText}
                onChangeText={setProfileFriendSearchText}
                placeholder="이름, 아이디 검색"
                placeholderTextColor="rgba(255,255,255,0.36)"
                autoCapitalize="none"
                returnKeyType="search"
                onSubmitEditing={runProfileFriendSearch}
              />
            </View>

            <View style={styles.friendSection}>
              <Text style={styles.friendSectionTitle}>최근 검색</Text>
              <Text style={styles.friendEmptyText}>
                검색한 친구가 여기에 표시돼요.
              </Text>
            </View>

            <View style={styles.friendSection}>
              <Text style={styles.friendSectionTitle}>추천 친구</Text>
              {profileFriendSearchResults.length === 0 ? (
                <Text style={styles.friendEmptyText}>
                  이름이나 @gatti ID를 검색해 친구를 추가해보세요.
                </Text>
              ) : (
                profileFriendSearchResults.map((profile) => (
                  <TouchableOpacity
                    key={`friend-tab-search-${profile.id}`}
                    activeOpacity={0.88}
                    style={styles.friendRecommendCard}
                    onPress={() => openPublicProfile(profile.id)}
                  >
                    <View style={styles.friendRecommendAvatar}>
                      <Text style={styles.friendRecommendAvatarText}>
                        {profile.avatar}
                      </Text>
                    </View>
                    <View style={styles.friendRecommendInfo}>
                      <Text style={styles.friendRecommendName}>{profile.name}</Text>
                      <Text style={styles.friendRecommendId}>{profile.subText}</Text>
                    </View>
                    <TouchableOpacity
                      activeOpacity={0.86}
                      onPress={() => sendFriendRequest(profile.id)}
                    >
                      <Text style={styles.friendRecommendAction}>추가</Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))
              )}
            </View>

            <View style={styles.friendSection}>
              <Text style={styles.friendSectionTitle}>내 친구</Text>
              {profileFriends.length === 0 ? (
                <Text style={styles.friendEmptyText}>
                  아직 추가된 친구가 없어요.
                </Text>
              ) : (
                profileFriends.map((friend) => (
                  <TouchableOpacity
                    key={`friend-tab-${friend.friendshipId ?? friend.id}`}
                    activeOpacity={0.88}
                    style={styles.friendRecommendCard}
                    onPress={() => openPublicProfile(friend.id)}
                  >
                    <View style={styles.friendRecommendAvatar}>
                      <Text style={styles.friendRecommendAvatarText}>
                        {friend.avatar}
                      </Text>
                    </View>
                    <View style={styles.friendRecommendInfo}>
                      <Text style={styles.friendRecommendName}>{friend.name}</Text>
                      <Text style={styles.friendRecommendId}>{friend.subText}</Text>
                    </View>
                    {friend.isIncoming && friend.friendshipId ? (
                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.friendRecommendButton}
                        onPress={() => acceptFriendRequest(friend.friendshipId ?? "")}
                      >
                        <Text style={styles.friendRecommendButtonText}>수락</Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={styles.friendRecommendAction}>
                        {friend.status === "pending" ? "대기" : "프로필 보기"}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))
              )}
            </View>
          </ScrollView>
        </View>
        <View style={[styles.tabPage, { width: screenWidth }]}>
          {activeMessageRoomId ? renderMessageRoom() : renderMessageInbox()}
        </View>

        <View style={[styles.tabPage, { width: screenWidth }]}>
          <View style={styles.profileTopBar}>
            <Text style={styles.simpleTopBarTitle}>프로필</Text>

          </View>

          <ScrollView
            style={styles.subTabScroll}
            contentContainerStyle={styles.subTabScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.profileAuthCard}>
              <View style={styles.profileAuthHeaderRow}>
                <View>
                  <Text style={styles.profileAuthTitle}>
                    {isSignedIn ? "Gati 계정 연결됨" : "Gati 계정 연결"}
                  </Text>
                  <Text style={styles.profileAuthSubtitle}>
                    {isSignedIn
                      ? session?.user.email ?? "로그인된 사용자"
                      : "이메일 코드로 로그인하고 프로필을 서버에 저장해요."}
                  </Text>
                </View>

                {isSignedIn && (
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.profileAuthSmallButton}
                    onPress={signOutOfGatti}
                  >
                    <Text style={styles.profileAuthSmallButtonText}>로그아웃</Text>
                  </TouchableOpacity>
                )}
              </View>

              {!isSessionLoading && !isSignedIn && (
                <View style={styles.profileAuthForm}>
                  <TextInput
                    style={styles.profileAuthInput}
                    value={profileAuthEmail}
                    onChangeText={setProfileAuthEmail}
                    placeholder="email@example.com"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />

                  {hasRequestedProfileAuthCode && (
                    <TextInput
                      style={styles.profileAuthInput}
                      value={profileAuthCode}
                      onChangeText={setProfileAuthCode}
                      placeholder="로그인 코드"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                      autoCapitalize="none"
                      keyboardType="number-pad"
                    />
                  )}

                  <TextInput
                    style={styles.profileAuthInput}
                    value={profileAuthPassword}
                    onChangeText={setProfileAuthPassword}
                    placeholder="테스트 비밀번호"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                    autoCapitalize="none"
                    secureTextEntry={true}
                  />

                  <TouchableOpacity
                    activeOpacity={0.86}
                    disabled={isProfileAuthBusy}
                    style={[
                      styles.profileAuthPrimaryButton,
                      isProfileAuthBusy && styles.profileAuthPrimaryButtonDisabled,
                    ]}
                    onPress={
                      hasRequestedProfileAuthCode
                        ? verifyProfileLoginCode
                        : requestProfileLoginCode
                    }
                  >
                    <Text style={styles.profileAuthPrimaryButtonText}>
                      {hasRequestedProfileAuthCode ? "코드 확인" : "로그인 코드 받기"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.86}
                    disabled={isProfileAuthBusy}
                    style={[
                      styles.profileAuthSecondaryButton,
                      isProfileAuthBusy && styles.profileAuthPrimaryButtonDisabled,
                    ]}
                    onPress={signInProfileWithPassword}
                  >
                    <Text style={styles.profileAuthSecondaryButtonText}>
                      비밀번호로 로그인
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

            </View>

            <View style={styles.profileHeroCard}>
              <View style={styles.profileHeroTopRow}>
                <TouchableOpacity
                  activeOpacity={0.86}
                  style={styles.profileImageRingLarge}
                  onPress={pickProfileImage}
                >
                  <View style={styles.profileImageCircleClip}>
                    <Image
                      source={
                        profileImageUri
                          ? { uri: profileImageUri }
                          : require("../../assets/images/Sample_User_Icon.png")
                      }
                      style={styles.profileImageLargeHero}
                      resizeMode="cover"
                    />
                  </View>
                  <View style={styles.profileImageCameraBadge}>
                    <Text style={styles.profileImageCameraText}>＋</Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.profileHeroTextBox}>
                  <View style={styles.profileHeroInfoRow}>
                    <View style={styles.profileHeroIdentityBlock}>
                      <Text style={styles.profileHeroName}>{profileName}</Text>
                      <Text style={styles.profileHeroId}>{profileUserId}</Text>

                      <View style={styles.profileStatusSelector}>
                        {[
                          { key: "free" as const, label: "한가함" },
                          { key: "busy" as const, label: "바쁨" },
                        ].map((option) => {
                          const isSelected = profileAvailabilityStatus === option.key;

                          return (
                            <TouchableOpacity
                              key={option.key}
                              activeOpacity={0.86}
                              style={[
                                styles.profileStatusOption,
                                isSelected &&
                                  option.key === "free" &&
                                  styles.profileStatusOptionFree,
                                isSelected &&
                                  option.key === "busy" &&
                                  styles.profileStatusOptionBusy,
                              ]}
                              onPress={() =>
                                setProfileAvailabilityStatus(option.key)
                              }
                            >
                              <View
                                style={[
                                  styles.profileStatusOptionDot,
                                  option.key === "busy" &&
                                    styles.profileStatusOptionDotBusy,
                                ]}
                              />
                              <Text
                                style={[
                                  styles.profileStatusOptionText,
                                  isSelected &&
                                    styles.profileStatusOptionTextActive,
                                ]}
                              >
                                {option.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.profileFriendBigStatButton}
                      onPress={() => setActiveProfileSheet("friends")}
                    >
                      <Text style={styles.profileFriendBigStatNumber}>
                        {profileAcceptedFriendCount}
                      </Text>
                      <Text style={styles.profileFriendBigStatLabel}>친구</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={styles.profileHeroButtonRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.profileHeroButton}
                  onPress={openProfileEditSheet}
                >
                  <Text style={styles.profileHeroButtonIcon}>✎</Text>
                  <Text style={styles.profileHeroButtonText}>프로필 편집</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.profileAvailabilityCard}>
              <View style={styles.subSectionHeader}>
                <Text style={styles.profileSectionTitle}>기본 가능 시간</Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.profileEditPill}
                  onPress={() => setActiveProfileSheet("availability")}
                >
                  <Text style={styles.profileEditPillIcon}>✎</Text>
                  <Text style={styles.profileEditPillText}>편집</Text>
                </TouchableOpacity>
              </View>

              {renderProfileAvailabilityGrid(false)}
            </View>

            <View style={styles.subSectionCard}>
              <View style={styles.subSectionHeader}>
                <Text style={styles.profileSectionTitle}>약속 선호</Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.profileEditPill}
                  onPress={() => setActiveProfileSheet("preferences")}
                >
                  <Text style={styles.profileEditPillIcon}>✎</Text>
                  <Text style={styles.profileEditPillText}>편집</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.preferenceChipRow}>
                {selectedProfilePreferences.map((preference) => (
                  <View key={preference} style={styles.preferenceChip}>
                    <Text style={styles.preferenceChipText}>
                      {preference}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.profileCalendarCard}>
              <View style={styles.profileCalendarIconBox}>
                <Text style={styles.profileCalendarIconText}>📅</Text>
              </View>

              <View style={styles.profileCalendarTextBox}>
                <Text style={styles.profileCalendarTitle}>Apple 캘린더 연동됨</Text>
                <Text style={styles.profileCalendarSubtitle}>
                  마지막 동기화: 오늘 03:12
                </Text>
              </View>

              <TouchableOpacity
                style={styles.profileCalendarButton}
                activeOpacity={0.85}
                onPress={() =>
                  loadAppleCalendarEvents({
                    focusFirstEvent: true,
                    silent: false,
                  })
                }
              >
                <Text style={styles.profileCalendarButtonText}>다시 불러오기</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
          {renderProfileSheet()}
          {renderPublicProfileSheet()}
        </View>
      </Animated.View>

      {isAddEventOpen && (
        <Animated.View
          style={[
            styles.addEventScreen,
            {
              opacity: addEventScreenAnim,
              transform: [
                {
                  translateY: addEventScreenAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [900, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.addEventScreenHeader}>
            <TouchableOpacity onPress={closeAddEventScreen}>
              <Text style={styles.addEventHeaderSideText}>취소</Text>
            </TouchableOpacity>

            <Text style={styles.addEventHeaderTitle}>
              {editingEventId === null ? "새 일정" : "일정 수정"}
            </Text>

            <TouchableOpacity onPress={addNewEvent}>
              <Text
                style={[
                  styles.addEventHeaderSideText,
                  styles.addEventHeaderSaveActive,
                ]}
              >
                저장
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
            scrollEnabled={
              activeAddEventPicker !== "startTime" &&
              activeAddEventPicker !== "endTime" &&
              activeAddEventPicker !== "repeatInterval" &&
              activeAddEventPicker !== "repeatMonthDay" &&
              !isAddEventMonthPickerOpen
            }
            contentContainerStyle={styles.addEventScrollContent}
          >
            <View style={styles.addEventTitleCard}>
              <TextInput
                style={styles.addEventTitleInput}
                placeholder="제목"
                placeholderTextColor="#777"
                value={newEventTitle}
                onChangeText={setNewEventTitle}
              />
            </View>

            <View style={styles.addEventMainCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.addEventAllDayRow}
                onPress={() => {
                  runSmoothLayoutAnimation();
                  setNewEventAllDay((prev) => !prev);
                  setActiveAddEventPicker(null);
                  setIsAddEventMonthPickerOpen(false);
                }}
              >
                <Text style={styles.addEventRowLabel}>하루 종일</Text>
                <View
                  style={[
                    styles.addEventCheckbox,
                    newEventAllDay && styles.addEventCheckboxChecked,
                  ]}
                >
                  {newEventAllDay && (
                    <Text style={styles.addEventCheckboxMark}>✓</Text>
                  )}
                </View>
              </TouchableOpacity>

              <View style={styles.addEventDivider} />

              <View style={styles.addEventDateTimeRow}>
                <Text style={styles.addEventRowLabel}>시작</Text>

                <View style={styles.addEventPillRow}>
                  <TouchableOpacity
                    style={styles.addEventDatePill}
                    onPress={() => openDatePicker("startDate")}
                  >
                    <Text
                      style={[
                        styles.addEventPillText,
                        activeAddEventPicker === "startDate" &&
                          styles.addEventActivePillText,
                      ]}
                    >
                      {formatAddEventDateLabel(newEventStartDate)}
                    </Text>
                  </TouchableOpacity>

                  {!newEventAllDay && (
                    <TouchableOpacity
                      style={styles.addEventTimePill}
                      onPress={() => {
                        runSmoothLayoutAnimation();
                        setIsAddEventMonthPickerOpen(false);
                        setActiveAddEventPicker((prev) =>
                          prev === "startTime" ? null : "startTime",
                        );
                      }}
                    >
                      <Text
                        style={[
                          styles.addEventPillText,
                          activeAddEventPicker === "startTime" &&
                            styles.addEventActivePillText,
                        ]}
                      >
                        {newEventStart}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <ExpandableSection visible={activeAddEventPicker === "startTime"}>
                {renderAddEventTimePicker("startTime")}
              </ExpandableSection>

              <ExpandableSection visible={activeAddEventPicker === "startDate"}>
                {renderAddEventDatePicker("startDate")}
              </ExpandableSection>

              <View style={styles.addEventDivider} />

              <View style={styles.addEventDateTimeRow}>
                <Text style={styles.addEventRowLabel}>종료</Text>

                <View style={styles.addEventPillRow}>
                  <TouchableOpacity
                    style={styles.addEventDatePill}
                    onPress={() => openDatePicker("endDate")}
                  >
                    <Text
                      style={[
                        styles.addEventPillText,
                        activeAddEventPicker === "endDate" &&
                          styles.addEventActivePillText,
                      ]}
                    >
                      {formatAddEventDateLabel(newEventEndDate)}
                    </Text>
                  </TouchableOpacity>

                  {!newEventAllDay && (
                    <TouchableOpacity
                      style={styles.addEventTimePill}
                      onPress={() => {
                        runSmoothLayoutAnimation();
                        setIsAddEventMonthPickerOpen(false);
                        setActiveAddEventPicker((prev) =>
                          prev === "endTime" ? null : "endTime",
                        );
                      }}
                    >
                      <Text
                        style={[
                          styles.addEventPillText,
                          activeAddEventPicker === "endTime" &&
                            styles.addEventActivePillText,
                        ]}
                      >
                        {newEventEnd}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <ExpandableSection visible={activeAddEventPicker === "endTime"}>
                {renderAddEventTimePicker("endTime")}
              </ExpandableSection>

              <ExpandableSection visible={activeAddEventPicker === "endDate"}>
                {renderAddEventDatePicker("endDate")}
              </ExpandableSection>
            </View>

            <View style={styles.addEventSeparateCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.addEventDateTimeRow}
                onPress={() => {
                  runSmoothLayoutAnimation();
                  setIsAddEventMonthPickerOpen(false);
                  setActiveAddEventPicker((prev) =>
                    prev === "repeatPreset" ? null : "repeatPreset",
                  );
                }}
              >
                <Text style={styles.addEventRowLabel}>반복</Text>
                <View style={styles.addEventRepeatValueBox}>
                  <Text style={styles.addEventPillText}>
                    {getRepeatLabel()}
                  </Text>
                  <Text style={styles.addEventRepeatChevron}>›</Text>
                </View>
              </TouchableOpacity>

              <ExpandableSection
                visible={activeAddEventPicker === "repeatPreset"}
              >
                {renderRepeatOptionList<RepeatPreset>(
                  repeatPresetOptions,
                  newEventRepeatPreset,
                  (option) => {
                    runSmoothLayoutAnimation();
                    setNewEventRepeatPreset(option);
                    setActiveAddEventPicker(null);
                  },
                )}
              </ExpandableSection>

              <ExpandableSection visible={newEventRepeatPreset === "사용자화"}>
                <View style={styles.addRepeatCustomBox}>
                  <View style={styles.addEventDivider} />

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.addRepeatCustomRow}
                    onPress={() => {
                      runSmoothLayoutAnimation();
                      setIsAddEventMonthPickerOpen(false);
                      setActiveAddEventPicker((prev) =>
                        prev === "repeatUnit" ? null : "repeatUnit",
                      );
                    }}
                  >
                    <Text style={styles.addRepeatCustomLabel}>반복 단위</Text>
                    <View style={styles.addEventRepeatValueBox}>
                      <Text style={styles.addEventPillText}>
                        {newEventRepeatUnit}
                      </Text>
                      <Text style={styles.addEventRepeatChevron}>›</Text>
                    </View>
                  </TouchableOpacity>

                  <ExpandableSection
                    visible={activeAddEventPicker === "repeatUnit"}
                  >
                    {renderRepeatOptionList<CustomRepeatUnit>(
                      repeatUnitOptions,
                      newEventRepeatUnit,
                      setRepeatUnitSafely,
                    )}
                  </ExpandableSection>

                  <View style={styles.addEventDivider} />

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.addRepeatCustomRow}
                    onPress={() => {
                      runSmoothLayoutAnimation();
                      setIsAddEventMonthPickerOpen(false);
                      setActiveAddEventPicker((prev) =>
                        prev === "repeatInterval" ? null : "repeatInterval",
                      );
                    }}
                  >
                    <Text style={styles.addRepeatCustomLabel}>반복 주기</Text>
                    <View style={styles.addEventRepeatValueBox}>
                      <Text style={styles.addEventPillText}>
                        {formatRepeatIntervalLabel(
                          newEventRepeatInterval,
                          newEventRepeatUnit,
                        )}
                      </Text>
                      <Text style={styles.addEventRepeatChevron}>›</Text>
                    </View>
                  </TouchableOpacity>

                  <ExpandableSection
                    visible={activeAddEventPicker === "repeatInterval"}
                  >
                    {renderRepeatIntervalPicker()}
                  </ExpandableSection>

                  <ExpandableSection visible={newEventRepeatUnit === "주"}>
                    <View style={styles.addRepeatWeekdayBox}>
                      <Text style={styles.addRepeatSubLabel}>반복 요일</Text>
                      <View style={styles.addRepeatWeekdayRow}>
                        {days.map((day, index) => {
                          const isSelected =
                            newEventRepeatWeekdays.includes(index);

                          return (
                            <TouchableOpacity
                              key={day}
                              activeOpacity={0.85}
                              style={[
                                styles.addRepeatWeekdayChip,
                                isSelected &&
                                  styles.addRepeatWeekdayChipSelected,
                              ]}
                              onPress={() => toggleRepeatWeekday(index)}
                            >
                              <Text
                                style={[
                                  styles.addRepeatWeekdayText,
                                  isSelected &&
                                    styles.addRepeatWeekdaySelectedText,
                                ]}
                              >
                                {day}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  </ExpandableSection>

                  <ExpandableSection visible={newEventRepeatUnit === "월"}>
                    <View>
                      <View style={styles.addEventDivider} />

                      <TouchableOpacity
                        activeOpacity={0.85}
                        style={styles.addRepeatCustomRow}
                        onPress={() => {
                          runSmoothLayoutAnimation();
                          setIsAddEventMonthPickerOpen(false);
                          setActiveAddEventPicker((prev) =>
                            prev === "repeatMonthDay" ? null : "repeatMonthDay",
                          );
                        }}
                      >
                        <Text style={styles.addRepeatCustomLabel}>
                          반복 날짜
                        </Text>
                        <View style={styles.addEventRepeatValueBox}>
                          <Text style={styles.addEventPillText}>
                            {newEventRepeatMonthDay}
                          </Text>
                          <Text style={styles.addEventRepeatChevron}>›</Text>
                        </View>
                      </TouchableOpacity>

                      <ExpandableSection
                        visible={activeAddEventPicker === "repeatMonthDay"}
                      >
                        {renderRepeatMonthDayPicker()}
                      </ExpandableSection>
                    </View>
                  </ExpandableSection>
                </View>
              </ExpandableSection>
            </View>

            <View style={styles.addEventSeparateCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.addEventDateTimeRow}
                onPress={() => {
                  runSmoothLayoutAnimation();
                  setIsAddEventMonthPickerOpen(false);
                  setActiveAddEventPicker((prev) =>
                    prev === "visibility" ? null : "visibility",
                  );
                }}
              >
                <Text style={styles.addEventRowLabel}>공개 범위</Text>
                <View style={styles.addEventRepeatValueBox}>
                  <Text style={styles.addEventPillText}>
                    {newEventVisibility}
                  </Text>
                  <Text style={styles.addEventRepeatChevron}>›</Text>
                </View>
              </TouchableOpacity>

              <ExpandableSection
                visible={activeAddEventPicker === "visibility"}
              >
                {renderRepeatOptionList<EventVisibility>(
                  visibilityOptions,
                  newEventVisibility,
                  (option) => {
                    runSmoothLayoutAnimation();
                    setNewEventVisibility(option);
                    setActiveAddEventPicker(null);
                  },
                )}
              </ExpandableSection>
            </View>

            {editingEventId !== null && (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.addEventDeleteButton}
                onPress={deleteEditingEvent}
              >
                <Text style={styles.addEventDeleteButtonText}>일정 삭제</Text>
              </TouchableOpacity>
            )}

            {addEventError.length > 0 && (
              <Text style={styles.addEventScreenError}>{addEventError}</Text>
            )}
          </ScrollView>
        </Animated.View>
      )}
      {isMonthPickerOpen && (
        <View style={styles.pickerOverlay}>
          <Animated.View
            pointerEvents="none"
            style={[styles.pickerBackdrop, { opacity: monthPickerSheetAnim }]}
          />
          <TouchableOpacity
            style={styles.pickerBackdropTouchable}
            activeOpacity={1}
            onPress={() => closeMonthPickerSheet()}
          />

          <Animated.View
            style={[
              styles.iosPickerBox,
              {
                transform: [
                  {
                    translateY: monthPickerSheetAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [360, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.pickerHeader}>
              <TouchableOpacity onPress={() => closeMonthPickerSheet()}>
                <Text style={styles.pickerCancel}>취소</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  scrollToMonth(pickerYearRef.current, pickerMonthRef.current);
                  setPickerYear(pickerYearRef.current);
                  setPickerMonth(pickerMonthRef.current);
                  closeMonthPickerSheet();
                }}
              >
                <Text style={styles.pickerDone}>완료</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.pickerBody}>
              <WheelPicker
                values={pickerYears}
                selectedValue={pickerYear}
                onChange={(nextYear) => {
                  const nextIndex = Math.max(0, pickerYears.indexOf(nextYear));
                  updateBasicMonthPickerYear(nextIndex);
                }}
                keyPrefix="home-month-picker-year"
                itemHeight={PICKER_ITEM_HEIGHT}
                visibleItemCount={5}
                renderLabel={(item) => `${item}년`}
                containerStyle={styles.pickerWheelColumn}
                textStyle={styles.pickerItemText}
                selectedTextStyle={styles.pickerSelectedText}
                centerBarStyle={styles.pickerWheelHiddenCenterBar}
              />

              <WheelPicker
                values={pickerMonths}
                selectedValue={pickerMonth}
                onChange={(nextMonth) => {
                  const nextIndex = Math.max(0, pickerMonths.indexOf(nextMonth));
                  updateBasicMonthPickerMonth(nextIndex);
                }}
                keyPrefix="home-month-picker-month"
                itemHeight={PICKER_ITEM_HEIGHT}
                visibleItemCount={5}
                renderLabel={(item) => `${item + 1}월`}
                containerStyle={styles.pickerWheelColumn}
                textStyle={styles.pickerItemText}
                selectedTextStyle={styles.pickerSelectedText}
                centerBarStyle={styles.pickerWheelHiddenCenterBar}
              />

              <View pointerEvents="none" style={styles.pickerCenterLine} />
            </View>
          </Animated.View>
        </View>
      )}

      {activeMessageRoomId === null && (
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.bottomTabButton}
          onPress={() => switchBottomTab("home")}
        >
          <Image
            source={require("../../assets/images/Home_Icon.png")}
            style={[
              styles.bottomTabIcon,
              activeBottomTab === "home" && styles.bottomTabIconActive,
            ]}
            resizeMode="contain"
          />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.bottomTabButton}
          onPress={() => switchBottomTab("promise")}
        >
          <Image
            source={require("../../assets/images/Commit_Icon.png")}
            style={[
              styles.bottomTabIcon,
              activeBottomTab === "promise" && styles.bottomTabIconActive,
            ]}
            resizeMode="contain"
          />
          {unreadPromiseRoomIds.length > 0 && (
            <View style={styles.bottomTabBadge}>
              <Text style={styles.bottomTabBadgeText}>
                {unreadPromiseRoomIds.length > 9 ? "9+" : unreadPromiseRoomIds.length}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.bottomTabButton}
          onPress={() => switchBottomTab("friend")}
        >
          <View
            style={[
              styles.friendTabIconCircle,
              activeBottomTab === "friend" && styles.friendTabIconCircleActive,
            ]}
          >
            <Text
              style={[
                styles.friendTabIconText,
                activeBottomTab === "friend" && styles.friendTabIconTextActive,
              ]}
            >
              ⌕
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.bottomTabButton}
          onPress={() => switchBottomTab("message")}
        >
          <Image
            source={require("../../assets/images/Message_Icon.png")}
            style={[
              styles.bottomTabIcon,
              activeBottomTab === "message" && styles.bottomTabIconActive,
            ]}
            resizeMode="contain"
          />
          {unreadMessageRoomIds.length > 0 && (
            <View style={styles.bottomTabBadge}>
              <Text style={styles.bottomTabBadgeText}>
                {unreadMessageRoomIds.length > 9 ? "9+" : unreadMessageRoomIds.length}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.bottomTabButton}
          onPress={() => switchBottomTab("profile")}
        >
          <View
            style={[
              styles.profileTabIconCircle,
              activeBottomTab === "profile" &&
                styles.profileTabIconCircleActive,
            ]}
          >
            <Image
              source={require("../../assets/images/Sample_User_Icon.png")}
              style={styles.profileTabIconImage}
              resizeMode="cover"
            />
          </View>
        </TouchableOpacity>
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  authScreen: {
    flex: 1,
    backgroundColor: "#050505",
  },
  authLoading: {
    alignItems: "center",
    justifyContent: "center",
  },
  authContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 44,
  },
  authLogoRow: {
    alignItems: "center",
    marginBottom: 30,
  },
  authLogo: {
    width: 116,
    height: 38,
    marginBottom: 6,
  },
  authBrand: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "900",
    textAlign: "center",
  },
  authSubtitle: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
  },
  authModeRow: {
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    flexDirection: "row",
    padding: 4,
    marginBottom: 14,
  },
  authModeButton: {
    flex: 1,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  authModeButtonActive: {
    backgroundColor: "#fff",
  },
  authModeButtonText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 14,
    fontWeight: "900",
  },
  authModeButtonTextActive: {
    color: "#050505",
  },
  authInput: {
    height: 50,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    paddingHorizontal: 15,
    marginBottom: 10,
  },
  authInlineActionRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  authInlineInput: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    paddingHorizontal: 15,
  },
  authInlineButton: {
    width: 58,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  authInlineWideButton: {
    width: 104,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  authInlineButtonActive: {
    backgroundColor: "#5865ff",
    borderColor: "#5865ff",
  },
  authInlineButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  authError: {
    color: "#ff8a8a",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 2,
    marginBottom: 10,
  },
  authPrimaryButton: {
    height: 52,
    borderRadius: 17,
    backgroundColor: "#5865ff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  authButtonDisabled: {
    opacity: 0.55,
  },
  authPrimaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  authCodeActionRow: {
    flexDirection: "row",
    marginHorizontal: -5,
    marginBottom: 4,
  },
  authCodeHalfButton: {
    flex: 1,
    height: 46,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 5,
  },
  authCodeHalfButtonActive: {
    backgroundColor: "#5865ff",
    borderColor: "#5865ff",
  },
  authCodeFullButton: {
    height: 46,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  authCodeButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  authDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 18,
  },
  authDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  authDividerText: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: "800",
    marginHorizontal: 12,
  },
  authDividerRowCompact: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 13,
    marginBottom: 13,
  },
  authSocialRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  authSocialIconButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 7,
    overflow: "hidden",
  },
  authSocialImage: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  container: {
    flex: 1,
    padding: 1,
    backgroundColor: "#050505",
    paddingTop: 60,
    paddingBottom: 92,
    overflow: "hidden",
  },
  containerMessageRoomOpen: {
    paddingBottom: 0,
  },
  mainTabContent: {
    flex: 1,
    flexDirection: "row",
  },
  tabPage: {
    flex: 1,
  },
  homeListContent: {
    paddingBottom: 128,
  },
  emptyTabScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 110,
  },
  emptyTabTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 8,
  },
  emptyTabSubtitle: {
    color: "#888",
    fontSize: 13,
    fontWeight: "500",
  },
  subTabScroll: {
    flex: 1,
  },
  subTabScrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 120,
  },
  subHeroCard: {
    backgroundColor: "#111",
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  subHeroTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
  },
  subHeroSubtitle: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },
  subPrimaryButton: {
    height: 42,
    borderRadius: 14,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  subPrimaryButtonText: {
    color: "#050505",
    fontSize: 14,
    fontWeight: "700",
  },
  subSectionCard: {
    backgroundColor: "#101010",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  subSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  subSectionTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  subSectionCount: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 13,
    fontWeight: "700",
  },
  subEmptyText: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },
  messageSearchBox: {
    height: 42,
    borderRadius: 15,
    backgroundColor: "#111",
    justifyContent: "center",
    paddingHorizontal: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  messageSearchPlaceholder: {
    color: "rgba(255,255,255,0.38)",
    fontSize: 14,
    fontWeight: "500",
  },
  profileCard: {
    backgroundColor: "#111",
    borderRadius: 22,
    padding: 20,
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  profileImageRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1.5,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginBottom: 12,
  },
  profileImageLarge: {
    width: 78,
    height: 78,
    borderRadius: 39,
  },
  profileName: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  profileSubtitle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
  },
  visibilityLegendRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 30,
  },
  visibilityLegendDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 10,
  },
  visibilityLegendText: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    fontWeight: "600",
  },
  profileSyncButton: {
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    marginTop: 2,
  },
  profileSyncButtonText: {
    color: "#050505",
    fontSize: 14,
    fontWeight: "700",
  },
  bottomTabBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 70,
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 7,
    backgroundColor: "#050505",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 999,
    elevation: 999,
  },
  bottomTabButton: {
    flex: 1,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    position: "relative",
  },
  bottomTabBadge: {
    position: "absolute",
    top: 7,
    right: 24,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#ff453a",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  bottomTabBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    lineHeight: 13,
  },
  bottomTabIcon: {
    width: 50,
    height: 50,
    opacity: 0.35,
  },
  bottomTabIconActive: {
    opacity: 1,
  },
  friendTabIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.45,
  },
  friendTabIconCircleActive: {
    backgroundColor: "#fff",
    borderColor: "#fff",
    opacity: 1,
  },
  friendTabIconText: {
    color: "#fff",
    fontSize: 25,
    fontWeight: "800",
    lineHeight: 28,
  },
  friendTabIconTextActive: {
    color: "#050505",
  },
  profileTabIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    opacity: 0.35,
  },
  profileTabIconCircleActive: {
    borderColor: "#fff",
    opacity: 1,
  },
  profileTabIconImage: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  bottomTabText: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 11,
    fontWeight: "600",
  },
  bottomTabTextActive: {
    color: "#fff",
  },
  topBar: {
    marginBottom: 14,
  },
  simpleTopBar: {
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 0.5,
    borderBottomColor: "#333",
    marginBottom: 14,
  },
  simpleTopBarTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "600",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 16,
  },
  logo: {
    width: 90,
    height: 30,
    position: "absolute",
    left: 10,
  },
  topMonth: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 4,
  },
  topAddButton: {
    position: "absolute",
    right: 22,
    top: -1.5,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  topAddButtonText: {
    color: "#fff",
    fontSize: 35,
    fontWeight: "300",
    lineHeight: 30,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  monthPicker: {
    position: "absolute",
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: "#111",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    flexWrap: "wrap",
  },

  monthItem: {
    width: "25%",
    paddingVertical: 10,
    alignItems: "center",
  },

  monthItemText: {
    color: "#fff",
    fontSize: 14,
  },
  weekRow: {
    flexDirection: "row",
    marginBottom: 0.5,
    borderBottomWidth: 0.5,
    borderBottomColor: "#333",
    paddingBottom: 6,
  },
  dayText: {
    flex: 1,
    textAlign: "center",
    fontWeight: "600",
    color: "#999",
  },
  dateGrid: {
    height: WEEK_HEIGHT,
    flexDirection: "row",
  },
  dateBox: {
    width: `${100 / 7}%`,
    height: 86,
    alignItems: "center",
    position: "relative",
  },
  dateCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  dateText: {
    fontSize: 16,
    color: "#fff",
  },
  otherMonthText: {
    color: "#555",
  },
  todayBox: {
    borderWidth: 1,
    borderColor: "#fff",
  },
  todayText: {
    color: "#fff",
    fontWeight: "800",
  },
  selectedBox: {
    backgroundColor: "#fff",
  },
  selectedText: {
    color: "#000",
    fontWeight: "700",
  },
  eventTable: {
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
  },
  eventTableBorder: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.2)",
    borderRadius: 16,
    zIndex: 10,
    pointerEvents: "none",
  },
  emptyEventRow: {
    height: EVENT_ROW_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyEventText: {
    color: "#777",
    fontSize: 14,
  },
  timelineWrapper: {
    flexDirection: "row",
    position: "relative",
  },
  timelineColumn: {
    width: 70,
  },
  timeRow: {
    height: TIME_SEGMENT_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  timelineTimeText: {
    color: "#aaa",
    fontSize: 12,
  },
  eventColumn: {
    flex: 1,
    position: "relative",
    paddingLeft: 0,
    paddingRight: 0,
    marginLeft: 8,
    marginRight: 12,
  },

  allDayEventColumn: {
    flex: 1,
    paddingLeft: 0,
    paddingRight: 0,
    marginLeft: 8,
    marginRight: 12,
  },
  timeRangeBox: {
    position: "absolute",
    zIndex: 2,
  },

  timeRangeBoxInner: {
    flex: 1,
    borderRadius: 12,
    padding: 6,
    overflow: "hidden",
  },

  timeRangeText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 10,
    fontWeight: "500",
  },

  eventBlockText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 12,
    fontWeight: "500",
  },

  allDayEventBox: {
    height: ALL_DAY_EVENT_HEIGHT - 2,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    paddingHorizontal: 8,
    marginBottom: 4,
  },

  allDayEventText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 14,
    fontWeight: "500",
  },
  pickerOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: "flex-end",
    zIndex: 100,
  },

  pickerBackdrop: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },

  pickerBackdropTouchable: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },

  iosPickerBox: {
    backgroundColor: "#111",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 30,
    overflow: "hidden",
  },

  pickerHeader: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },

  pickerCancel: {
    color: "#aaa",
    fontSize: 16,
  },

  pickerDone: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  pickerBody: {
    height: PICKER_ITEM_HEIGHT * 5,
    flexDirection: "row",
    position: "relative",
  },

  pickerWheelColumn: {
    flex: 1,
  },

  pickerWheelHiddenCenterBar: {
    opacity: 0,
  },

  pickerListContent: {
    paddingVertical: PICKER_ITEM_HEIGHT * 2,
  },

  pickerItem: {
    height: PICKER_ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },

  pickerItemText: {
    color: "#777",
    fontSize: 18,
  },

  pickerSelectedText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },

  pickerCenterLine: {
    position: "absolute",
    left: 18,
    right: 18,
    top: PICKER_ITEM_HEIGHT * 2,
    height: PICKER_ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },

  dateNumberArea: {
    height: 42,
    justifyContent: "center",
    alignItems: "center",
  },
  addEventOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    paddingHorizontal: 24,
    zIndex: 90,
  },

  addEventBackdrop: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
  },

  addEventBox: {
    backgroundColor: "#111",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },

  addEventTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 14,
  },

  addEventInput: {
    height: 42,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
    color: "#fff",
    paddingHorizontal: 12,
    fontSize: 14,
    marginBottom: 10,
  },

  addEventTimeRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  addEventTimeInput: {
    flex: 1,
  },

  addEventWave: {
    color: "#777",
    fontSize: 18,
    marginHorizontal: 8,
    marginBottom: 10,
  },

  addEventError: {
    color: "#fff",
    fontSize: 12,
    marginBottom: 10,
  },

  addEventSubmitButton: {
    height: 44,
    borderRadius: 14,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },

  addEventSubmitText: {
    color: "#000",
    fontSize: 15,
    fontWeight: "700",
  },
  addEventLabel: {
    color: "#aaa",
    fontSize: 12,
    marginBottom: 6,
  },

  dateSelectRow: {
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingHorizontal: 8,
  },

  dateAdjustButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  dateAdjustText: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "300",
    lineHeight: 24,
  },

  dateSelectText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },

  allDayToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
    marginBottom: 12,
  },

  allDayCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  allDayCheckboxChecked: {
    backgroundColor: "#fff",
    borderColor: "#fff",
  },

  allDayCheckText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 16,
  },

  allDayToggleText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
  },

  allDaySection: {
    flexDirection: "row",
    paddingTop: 8,
    paddingBottom: 6,
    alignItems: "center",
  },

  allDayLabelColumn: {
    width: 70,
    left: 2,
    top: -1,
    alignItems: "center",
    justifyContent: "center",
  },

  allDayLabelText: {
    color: "#aaa",
    fontSize: 11,
  },
  weekEventPreviewLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 44,
    height: 72,
  },

  weekEventPreviewBar: {
    position: "absolute",
    height: 17,
    borderRadius: 5,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    paddingHorizontal: 5,
  },

  dayEventPreviewText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 9.8,
    lineHeight: 14,
    fontWeight: "500",
  },
  morePreviewTextBox: {
    position: "absolute",
    height: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  morePreviewText: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "500",
  },
  addEventScreen: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 200,
    backgroundColor: "#050505",
    paddingTop: 48,
    paddingHorizontal: 12,
  },

  addEventScrollContent: {
    paddingBottom: 70,
  },

  addEventScreenHeader: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  addEventHeaderTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },

  addEventHeaderSideText: {
    color: "#555",
    fontSize: 16,
    fontWeight: "700",
  },

  addEventHeaderSaveActive: {
    color: "#fff",
  },

  addEventTitleCard: {
    height: 74,
    borderRadius: 18,
    backgroundColor: "#2b2b2d",
    paddingHorizontal: 16,
    justifyContent: "center",
    marginBottom: 14,
    overflow: "hidden",
  },

  addEventTitleInput: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "700",
    padding: 0,
    marginBottom: 0,
  },

  addEventTitleUnderline: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.16)",
  },

  addEventMainCard: {
    borderRadius: 18,
    backgroundColor: "#2b2b2d",
    overflow: "hidden",
  },

  addEventSeparateCard: {
    borderRadius: 18,
    backgroundColor: "#2b2b2d",
    overflow: "hidden",
    marginTop: 12,
  },

  addEventAllDayRow: {
    minHeight: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  addEventDateTimeRow: {
    minHeight: 58,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  addEventRowLabel: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },

  addEventDivider: {
    height: 1,
    marginHorizontal: 16,
    backgroundColor: "rgba(255,255,255,0.16)",
  },

  addEventCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },

  addEventCheckboxChecked: {
    backgroundColor: "#fff",
    borderColor: "#fff",
  },

  addEventCheckboxMark: {
    color: "#111",
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 20,
  },

  addEventPillRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  addEventDatePill: {
    minWidth: 102,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#3b3b3f",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },

  addEventTimePill: {
    minWidth: 72,
    marginLeft: 6,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#3b3b3f",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },

  addEventPillText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },

  addEventActivePillText: {
    color: "#fff",
  },

  addTimePickerBox: {
    height: ADD_PICKER_ITEM_HEIGHT * 7,
    flexDirection: "row",
    marginHorizontal: 16,
    position: "relative",
  },

  addTimePickerWheelColumn: {
    flex: 1,
  },

  addTimePickerContent: {
    paddingVertical: ADD_PICKER_ITEM_HEIGHT * 3,
  },

  addTimePickerItem: {
    height: ADD_PICKER_ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },

  addTimePickerText: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 19,
    fontWeight: "700",
  },

  addTimePickerSelectedText: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "800",
  },

  addTimePickerCenterBar: {
    position: "absolute",
    left: 0,
    right: 0,
    top: ADD_PICKER_ITEM_HEIGHT * 3,
    height: ADD_PICKER_ITEM_HEIGHT,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    zIndex: 0,
  },

  addTimePickerList: {
    flex: 1,
  },

  addMonthYearPickerBox: {
    height: ADD_PICKER_ITEM_HEIGHT * 7,
    flexDirection: "row",
    marginHorizontal: 16,
    position: "relative",
  },

  addMonthYearPickerWheelColumn: {
    flex: 1,
  },

  addMonthYearPickerList: {
    flex: 1,
  },

  addMonthYearPickerContent: {
    paddingVertical: ADD_PICKER_ITEM_HEIGHT * 3,
  },

  addMonthYearPickerItem: {
    height: ADD_PICKER_ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },

  addMonthYearPickerText: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 18,
    fontWeight: "700",
  },

  addMonthYearPickerSelectedText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
  },

  addMonthYearPickerCenterBar: {
    position: "absolute",
    left: 0,
    right: 0,
    top: ADD_PICKER_ITEM_HEIGHT * 3,
    height: ADD_PICKER_ITEM_HEIGHT,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    zIndex: 0,
  },

  addDatePickerBox: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
  },

  addDatePickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  addDatePickerMonthTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  addDatePickerMonthTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },

  addDatePickerTitleChevron: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "800",
    marginLeft: 6,
    marginTop: -2,
  },

  addDatePickerArrowRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  addDatePickerArrowButton: {
    width: 32,
    marginLeft: 10,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  addDatePickerArrowText: {
    color: "#fff",
    fontSize: 36,
    fontWeight: "500",
    lineHeight: 36,
  },

  addDateWeekRow: {
    flexDirection: "row",
    marginBottom: 14,
  },

  addDateWeekText: {
    width: `${100 / 7}%`,
    color: "#777",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },

  addDateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  addDateCell: {
    width: `${100 / 7}%`,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },

  addDateCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  addDateSelectedCircle: {
    backgroundColor: "rgba(255,255,255,0.14)",
  },

  addDateText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },

  addDateWeekendText: {
    color: "#fff",
  },

  addDateOtherMonthText: {
    color: "rgba(255,255,255,0.18)",
  },

  addDateSelectedText: {
    color: "#fff",
  },

  addEventRepeatValueBox: {
    flexDirection: "row",
    alignItems: "center",
  },

  addEventRepeatChevron: {
    color: "#777",
    fontSize: 22,
    fontWeight: "700",
    marginLeft: 6,
    lineHeight: 24,
  },

  addRepeatOptionBox: {
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    overflow: "hidden",
  },

  addRepeatOptionRow: {
    minHeight: 42,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  addRepeatOptionDivider: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },

  addRepeatOptionText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },

  addRepeatCheckText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
  },

  addRepeatCustomBox: {
    paddingBottom: 12,
  },

  addRepeatCustomRow: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  addRepeatCustomLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },

  addRepeatIntervalPickerBox: {
    height: ADD_PICKER_ITEM_HEIGHT * 7,
    marginHorizontal: 16,
    position: "relative",
  },

  addRepeatIntervalPickerList: {
    flex: 1,
  },

  addRepeatIntervalPickerContent: {
    paddingVertical: ADD_PICKER_ITEM_HEIGHT * 3,
  },

  addRepeatIntervalPickerItem: {
    height: ADD_PICKER_ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },

  addRepeatIntervalPickerText: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 18,
    fontWeight: "700",
  },

  addRepeatIntervalPickerSelectedText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
  },

  addRepeatIntervalPickerCenterBar: {
    position: "absolute",
    left: 0,
    right: 0,
    top: ADD_PICKER_ITEM_HEIGHT * 3,
    height: ADD_PICKER_ITEM_HEIGHT,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    zIndex: 0,
  },

  addRepeatWeekdayBox: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },

  addRepeatSubLabel: {
    color: "#aaa",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
  },

  addRepeatWeekdayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  addRepeatWeekdayChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },

  addRepeatWeekdayChipSelected: {
    backgroundColor: "#fff",
  },

  addRepeatWeekdayText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },

  addRepeatWeekdaySelectedText: {
    color: "#111",
  },

  addRepeatMonthDayBox: {
    paddingTop: 0,
  },

  addRepeatMonthDayGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
  },

  addRepeatMonthDayChip: {
    minWidth: 48,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    marginBottom: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
  },

  addRepeatMonthDayChipSelected: {
    backgroundColor: "#fff",
  },

  addRepeatMonthDayText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },

  addRepeatMonthDaySelectedText: {
    color: "#111",
  },

  addEventDeleteButton: {
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,59,48,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,59,48,0.36)",
    marginTop: 14,
    marginHorizontal: 2,
  },

  addEventDeleteButtonText: {
    color: "#ff453a",
    fontSize: 16,
    fontWeight: "800",
  },

  addEventScreenError: {
    color: "#fff",
    fontSize: 13,
    marginTop: 12,
    marginHorizontal: 18,
    fontWeight: "600",
  },

  aiPromiseHeroCard: {
    backgroundColor: "#f4f4f4",
    borderRadius: 26,
    padding: 18,
    marginBottom: 12,
  },
  aiHeroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  aiHeroEyebrow: {
    color: "rgba(0,0,0,0.45)",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 6,
  },
  aiHeroTitle: {
    color: "#050505",
    fontSize: 23,
    fontWeight: "900",
  },
  aiHeroBadge: {
    height: 26,
    borderRadius: 13,
    backgroundColor: "#050505",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  aiHeroBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "900",
  },
  aiPromptBox: {
    minHeight: 48,
    borderRadius: 17,
    backgroundColor: "#fff",
    justifyContent: "center",
    paddingHorizontal: 15,
    marginBottom: 12,
  },
  aiPromptPlaceholder: {
    color: "rgba(0,0,0,0.42)",
    fontSize: 14,
    fontWeight: "700",
  },
  aiQuickChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
    marginBottom: 14,
  },
  aiQuickChip: {
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  aiQuickChipText: {
    color: "#050505",
    fontSize: 13,
    fontWeight: "800",
  },
  aiPrimaryButton: {
    height: 48,
    borderRadius: 17,
    backgroundColor: "#050505",
    alignItems: "center",
    justifyContent: "center",
  },
  aiPrimaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  promiseStatusGrid: {
    flexDirection: "row",
    marginHorizontal: -4,
    marginBottom: 12,
  },
  promiseStatusCard: {
    flex: 1,
    minHeight: 82,
    borderRadius: 18,
    backgroundColor: "#101010",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    padding: 12,
    marginHorizontal: 4,
    justifyContent: "space-between",
  },
  promiseStatusNumber: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900",
  },
  promiseStatusLabel: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 11,
    fontWeight: "800",
  },
  recommendTimeCard: {
    minHeight: 62,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    marginTop: 10,
  },
  recommendTimeLeft: {
    flex: 1,
    paddingRight: 10,
  },
  recommendTimeTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 4,
  },
  recommendTimeSubtitle: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 12,
    fontWeight: "600",
  },
  recommendTimeValue: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseRequestCard: {
    minHeight: 66,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    marginTop: 10,
  },
  promiseRequestAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  promiseRequestAvatarText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseRequestContent: {
    flex: 1,
  },
  promiseRequestTitle: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 4,
  },
  promiseRequestSubtitle: {
    color: "rgba(255,255,255,0.44)",
    fontSize: 12,
    fontWeight: "600",
  },
  promiseRequestAction: {
    color: "#050505",
    backgroundColor: "#fff",
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: "900",
  },
  friendTopBar: {
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 8,
  },
  friendTopTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
  },
  friendTopAddButton: {
    position: "absolute",
    right: 18,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  friendTopAddText: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "300",
    lineHeight: 28,
  },
  friendSearchContent: {
    paddingHorizontal: 18,
    paddingBottom: 120,
  },
  friendSearchBox: {
    height: 50,
    borderRadius: 16,
    backgroundColor: "#101010",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    marginBottom: 22,
  },
  friendSearchIcon: {
    width: 25,
    color: "rgba(255,255,255,0.72)",
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 26,
    marginRight: 8,
  },
  friendSearchInput: {
    flex: 1,
    height: 48,
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    padding: 0,
  },
  friendSection: {
    marginBottom: 24,
  },
  friendSectionTitle: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 10,
  },
  friendEmptyText: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  friendRecommendCard: {
    minHeight: 78,
    borderRadius: 18,
    backgroundColor: "#101010",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    marginBottom: 10,
  },
  friendRecommendAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  friendRecommendAvatarText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  friendRecommendInfo: {
    flex: 1,
    minWidth: 0,
  },
  friendRecommendName: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 4,
  },
  friendRecommendId: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 12,
    fontWeight: "700",
  },
  friendRecommendAction: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    marginLeft: 12,
  },
  friendRecommendButton: {
    height: 34,
    borderRadius: 13,
    backgroundColor: "#5865ff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    marginLeft: 10,
  },
  friendRecommendButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
  },
  messageAssistantCard: {
    backgroundColor: "#151515",
    borderRadius: 22,
    padding: 17,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  messageAssistantTitle: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 8,
  },
  messageAssistantSubtitle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  messageFilterRow: {
    flexDirection: "row",
    marginHorizontal: -4,
    marginBottom: 12,
  },
  messageFilterChip: {
    height: 34,
    borderRadius: 17,
    backgroundColor: "#111",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginHorizontal: 4,
  },
  messageFilterChipActive: {
    backgroundColor: "transparent",
    borderColor: "#fff",
  },
  messageFilterText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "800",
  },
  messageFilterTextActive: {
    color: "#fff",
  },
  messageListCard: {
    backgroundColor: "#101010",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    overflow: "hidden",
    marginBottom: 12,
  },
  messageThreadRow: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  messageThreadAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  messageThreadAvatarText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  messageThreadContent: {
    flex: 1,
  },
  messageThreadTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  messageThreadName: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  messageThreadTime: {
    color: "rgba(255,255,255,0.32)",
    fontSize: 11,
    fontWeight: "700",
  },
  messageThreadStatus: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4,
  },
  messageThreadPreview: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 12,
    fontWeight: "600",
  },
  messageThreadDivider: {
    height: 1,
    marginLeft: 70,
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  aiReplyCard: {
    backgroundColor: "#101010",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    padding: 15,
    marginBottom: 12,
  },
  aiReplyTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 10,
  },
  aiReplyBubble: {
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.07)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  aiReplyText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  aiReplyActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  aiReplyActionButton: {
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
    marginLeft: 8,
  },
  aiReplyActionButtonActive: {
    height: 34,
    borderRadius: 17,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
    marginLeft: 8,
  },
  aiReplyActionText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  aiReplyActionTextActive: {
    color: "#050505",
    fontSize: 13,
    fontWeight: "900",
  },
  profilePublicPreview: {
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    marginTop: 14,
  },
  profilePublicPreviewText: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
    fontWeight: "800",
  },
  profileStatsRow: {
    flexDirection: "row",
    marginHorizontal: -4,
    marginBottom: 12,
  },
  profileStatCard: {
    flex: 1,
    minHeight: 74,
    borderRadius: 17,
    backgroundColor: "#101010",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
  },
  profileStatNumber: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 5,
  },
  profileStatLabel: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 11,
    fontWeight: "800",
  },
  availableTimeRow: {
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 13,
    marginTop: 9,
  },
  availableTimeDay: {
    color: "rgba(255,255,255,0.54)",
    fontSize: 13,
    fontWeight: "800",
  },
  availableTimeValue: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  preferenceChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
    marginTop: 12,
  },
  preferenceChip: {
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  preferenceChipText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },
  visibilityLegendContent: {
    flex: 1,
  },
  visibilityLegendSubText: {
    color: "rgba(255,255,255,0.36)",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  profileTopBar: {
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 14,
  },
  profileSettingButton: {
    position: "absolute",
    right: 18,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  profileSettingText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
  },
  profileHeroCard: {
    backgroundColor: "#111",
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  profileAuthCard: {
    backgroundColor: "#101116",
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(88,101,255,0.22)",
  },
  profileAuthHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  profileAuthTitle: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 5,
  },
  profileAuthSubtitle: {
    color: "rgba(255,255,255,0.56)",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
    maxWidth: 230,
  },
  profileAuthForm: {
    marginTop: 14,
  },
  profileAuthInput: {
    height: 46,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    paddingHorizontal: 14,
    marginBottom: 9,
  },
  profileAuthPrimaryButton: {
    height: 44,
    borderRadius: 15,
    backgroundColor: "#5865ff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    marginTop: 12,
  },
  profileAuthPrimaryButtonDisabled: {
    opacity: 0.55,
  },
  profileAuthPrimaryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  profileAuthSecondaryButton: {
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    marginTop: 9,
  },
  profileAuthSecondaryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  profileAuthSmallButton: {
    height: 34,
    borderRadius: 13,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAuthSmallButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
  },
  profileHeroTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  profileImageRingLarge: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
    marginRight: 18,
  },
  profileImageCircleClip: {
    width: 104,
    height: 104,
    borderRadius: 52,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  profileImageLargeHero: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  profileHeroTextBox: {
    flex: 1,
  },
  profileHeroInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  profileHeroIdentityBlock: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  profileFriendBigStatButton: {
    width: 52,
    minHeight: 88,
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 8,
    marginLeft: 4,
  },
  profileFriendBigStatNumber: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 32,
  },
  profileFriendBigStatLabel: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 1,
  },
  profileHeroName: {
    color: "#fff",
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 3,
  },
  profileHeroId: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 10,
  },
  profileStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  profileStatusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#35e66f",
    marginRight: 7,
  },
  profileStatusText: {
    color: "#35e66f",
    fontSize: 14,
    fontWeight: "900",
  },
  profileHeroSubtitle: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "700",
  },
  profileStatusSelector: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    flexWrap: "wrap",
  },
  profileStatusOption: {
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.04)",
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
  },
  profileStatusOptionFree: {
    borderColor: "rgba(72,222,119,0.65)",
    backgroundColor: "rgba(72,222,119,0.12)",
  },
  profileStatusOptionBusy: {
    borderColor: "rgba(255,138,31,0.65)",
    backgroundColor: "rgba(255,138,31,0.12)",
  },
  profileStatusOptionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#48de77",
    marginRight: 6,
  },
  profileStatusOptionDotBusy: {
    backgroundColor: "#ff8a1f",
  },
  profileStatusOptionText: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "800",
  },
  profileStatusOptionTextActive: {
    color: "#fff",
  },
  profileHeroButtonRow: {
    flexDirection: "row",
    marginTop: 18,
    marginHorizontal: -5,
  },
  profileHeroButton: {
    flex: 1,
    height: 42,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.03)",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    marginHorizontal: 5,
  },
  profileHeroButtonIcon: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
    marginRight: 8,
  },
  profileHeroButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  profileAvailabilityCard: {
    backgroundColor: "#101010",
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  profileSectionTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
  },
  profileEditPill: {
    height: 34,
    borderRadius: 13,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.04)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  profileEditPillIcon: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    marginRight: 6,
  },
  profileEditPillText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  availabilityScheduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 6,
  },
  availabilityTimeSpacer: {
    width: 52,
  },
  availabilityDayText: {
    flex: 1,
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  availabilityScheduleBody: {
    borderRadius: 15,
    overflow: "visible",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    position: "relative",
    marginTop: 8,
  },
  availabilityTimeRowGrid: {
    flexDirection: "row",
    height: PROFILE_AVAILABILITY_ROW_HEIGHT,
  },
  availabilityTimeText: {
    width: 52,
    color: "rgba(255,255,255,0.76)",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
    height: PROFILE_AVAILABILITY_ROW_HEIGHT,
    lineHeight: 12,
    paddingTop: 2,
    marginTop: 0,
    backgroundColor: "rgba(255,255,255,0.025)",
  },
  availabilityGridRow: {
    flex: 1,
    flexDirection: "row",
  },
  availabilityGridCell: {
    flex: 1,
    height: 28,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(255,255,255,0.025)",
    padding: 2,
    alignItems: "stretch",
    justifyContent: "center",
  },
  availabilityGridCellTop: {
    borderTopWidth: 0,
  },
  availabilitySlotBlock: {
    flex: 1,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "rgba(155,112,255,0.95)",
    backgroundColor: "rgba(125,82,255,0.45)",
    shadowColor: "#8b5cff",
    shadowOpacity: 0.75,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  availabilityGridCellTouch: {
    flex: 1,
  },
  availabilityGridCellEditable: {
    minWidth: 34,
  },
  availabilityBottomTimeRow: {
    flexDirection: "row",
    height: 20,
  },
  availabilityBottomTimeText: {
    width: 52,
    color: "rgba(255,255,255,0.76)",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 12,
    paddingTop: 2,
    marginTop: 0,
    backgroundColor: "rgba(255,255,255,0.025)",
  },
  availabilityBottomGridLine: {
    flex: 1,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(255,255,255,0.025)",
  },
  availabilityMergedLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: PROFILE_AVAILABILITY_ROW_HEIGHT * profileAvailabilityStartTimes.length,
    flexDirection: "row",
  },
  availabilityMergedTimeSpacer: {
    width: 52,
  },
  availabilityMergedDayColumn: {
    flex: 1,
    position: "relative",
  },
  availabilityMergedBlock: {
    position: "absolute",
    left: 3,
    right: 3,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "rgba(155,112,255,0.95)",
    backgroundColor: "rgba(125,82,255,0.52)",
    shadowColor: "#8b5cff",
    shadowOpacity: 0.75,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  profileFriendCountButton: {
    alignSelf: "flex-start",
    minHeight: 30,
    borderRadius: 12,
    paddingHorizontal: 11,
    marginTop: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    flexDirection: "row",
    alignItems: "center",
  },
  profileFriendCountNumber: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  profileFriendCountChevron: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 5,
    marginTop: -1,
  },
  profileFriendsListScroll: {
    maxHeight: 370,
    marginBottom: 14,
  },
  profileFriendRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  profileFriendRowDivider: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
  },
  profileFriendAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(125,82,255,0.28)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  profileFriendAvatarText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  profileFriendTextBox: {
    flex: 1,
  },
  profileFriendName: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  profileFriendSubText: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 12,
    fontWeight: "700",
  },
  profileFriendsEmptyText: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    paddingVertical: 18,
    textAlign: "center",
  },
  profileFriendChevron: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 25,
    fontWeight: "300",
    marginLeft: 10,
  },
  profileFriendSearchResultBox: {
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 10,
    marginTop: 10,
    marginBottom: 12,
  },
  profileFriendActionText: {
    color: "#8ea0ff",
    fontSize: 13,
    fontWeight: "900",
    marginLeft: 10,
  },
  profileFriendAcceptButton: {
    height: 34,
    borderRadius: 13,
    backgroundColor: "#5865ff",
    paddingHorizontal: 13,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  profileFriendAcceptButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },

  profileSheetOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: "flex-end",
    zIndex: 50,
  },
  profileSheetBackdrop: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.62)",
  },
  profileSheetCard: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: "#101010",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
  },
  profileSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  profileSheetTitle: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "900",
  },
  profileSheetCloseButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  profileSheetCloseText: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "300",
    lineHeight: 28,
  },
  profileSheetActionRow: {
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  profileSheetActionText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  profileSheetActionChevron: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 25,
    fontWeight: "300",
  },
  profileSheetLabel: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 7,
  },
  profileSheetInput: {
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    paddingHorizontal: 15,
    marginBottom: 14,
  },
  profileSheetPrimaryButton: {
    height: 48,
    borderRadius: 16,
    backgroundColor: "#5865ff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  profileSheetPrimaryButtonDisabled: {
    opacity: 0.45,
  },
  profileSheetPrimaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  publicProfileHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  publicProfileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(125,82,255,0.28)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginRight: 14,
  },
  publicProfileAvatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  publicProfileAvatarText: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "900",
  },
  publicProfileInfo: {
    flex: 1,
  },
  publicProfileName: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 4,
  },
  publicProfileId: {
    color: "rgba(255,255,255,0.56)",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  publicProfileStatus: {
    color: "#35e66f",
    fontSize: 13,
    fontWeight: "900",
  },
  publicProfileStatusBusy: {
    color: "#ff8a1f",
  },
  profileSheetHelpText: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginBottom: 12,
  },
  profileSheetAvailabilityBox: {
    marginHorizontal: -4,
    marginBottom: 10,
  },
  profileSheetPreferenceWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
  },
  profileSheetPreferenceChip: {
    minHeight: 38,
    borderRadius: 14,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.05)",
    margin: 4,
  },
  profileSheetPreferenceChipSelected: {
    borderColor: "rgba(155,112,255,0.75)",
    backgroundColor: "rgba(125,82,255,0.22)",
  },
  profileSheetPreferenceText: {
    color: "rgba(255,255,255,0.64)",
    fontSize: 14,
    fontWeight: "800",
  },
  profileSheetPreferenceTextSelected: {
    color: "#fff",
  },
  profileImageCameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#5865ff",
    borderWidth: 2,
    borderColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
    elevation: 3,
  },
  profileImageCameraText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 21,
  },
  profileSheetPhotoButton: {
    minHeight: 70,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    marginBottom: 16,
  },
  profileSheetPhotoPreview: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.08)",
    marginRight: 12,
  },
  profileSheetPhotoImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  profileSheetPhotoTextBox: {
    flex: 1,
  },
  profileSheetPhotoTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 4,
  },
  profileSheetPhotoSubtitle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 12,
    fontWeight: "700",
  },
  profileSheetAvailabilityScroll: {
    maxHeight: 470,
    marginBottom: 8,
  },
  profilePreferenceDirectRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
  },
  profilePreferenceDirectInput: {
    flex: 1,
    height: 44,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    paddingHorizontal: 14,
    marginRight: 8,
  },
  profilePreferenceDirectButton: {
    height: 44,
    borderRadius: 15,
    paddingHorizontal: 16,
    backgroundColor: "#5865ff",
    alignItems: "center",
    justifyContent: "center",
  },
  profilePreferenceDirectButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  profileCalendarCard: {
    minHeight: 86,
    borderRadius: 20,
    backgroundColor: "#101010",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  profileCalendarIconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    marginRight: 12,
  },
  profileCalendarIconText: {
    fontSize: 25,
  },
  profileCalendarTextBox: {
    flex: 1,
  },
  profileCalendarTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 4,
  },
  profileCalendarSubtitle: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 12,
    fontWeight: "700",
  },
  profileCalendarButton: {
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  profileCalendarButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseTopHeader: {
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 8,
  },
  promiseTopTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "600",
  },
  promiseFeedContent: {
    paddingHorizontal: 14,
    paddingBottom: 120,
  },
  promiseSummaryCardCompact: {
    borderRadius: 22,
    backgroundColor: "#111214",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.11)",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 13,
    marginBottom: 12,
  },
  promiseSummaryTitleCompact: {
    color: "rgba(255,255,255,0.86)",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 10,
  },
  promiseSummaryAccent: {
    color: "#5966ff",
    fontWeight: "900",
  },
  promiseSummaryChipRowCompact: {
    flexDirection: "row",
  },
  promiseSummaryChip: {
    height: 36,
    borderRadius: 14,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 10,
    borderWidth: 1,
  },
  promiseSummaryChipYellow: {
    backgroundColor: "rgba(255,183,25,0.12)",
    borderColor: "rgba(255,183,25,0.26)",
  },
  promiseSummaryChipOrange: {
    backgroundColor: "rgba(255,122,20,0.12)",
    borderColor: "rgba(255,122,20,0.26)",
  },
  promiseSummaryChipIcon: {
    color: "#ffc533",
    fontSize: 17,
    marginRight: 8,
  },
  promiseSummaryChipIconOrange: {
    color: "#ff811f",
    fontSize: 17,
    marginRight: 8,
    fontWeight: "900",
  },
  promiseSummaryChipTextYellow: {
    color: "#ffc533",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseSummaryChipTextOrange: {
    color: "#ff811f",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseCreateButton: {
    height: 58,
    borderRadius: 20,
    backgroundColor: "#4b55f4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  promiseCreateButtonText: {
    color: "#fff",
    fontSize: 21,
    fontWeight: "900",
  },
  lightningCreateEntryButton: {
    height: 52,
    borderRadius: 18,
    backgroundColor: "rgba(255,197,51,0.13)",
    borderWidth: 1,
    borderColor: "rgba(255,197,51,0.34)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  lightningCreateEntryText: {
    color: "#ffc533",
    fontSize: 18,
    fontWeight: "900",
  },
  lightningFeedSection: {
    marginBottom: 12,
  },
  lightningFeedTitle: {
    color: "#ffc533",
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 8,
  },
  lightningAudienceBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
    marginBottom: 12,
  },
  lightningAudienceHelpText: {
    color: "rgba(255,255,255,0.54)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  lightningAudienceChip: {
    minHeight: 36,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    margin: 4,
  },
  lightningAudienceChipSelected: {
    borderColor: "rgba(255,197,51,0.54)",
    backgroundColor: "rgba(255,197,51,0.14)",
  },
  lightningAudienceChipText: {
    color: "rgba(255,255,255,0.66)",
    fontSize: 13,
    fontWeight: "800",
  },
  lightningAudienceChipTextSelected: {
    color: "#ffc533",
  },
  lightningCard: {
    borderRadius: 20,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "rgba(255,197,51,0.24)",
    padding: 14,
    marginBottom: 10,
  },
  lightningCardTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  lightningIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,197,51,0.16)",
    color: "#ffc533",
    textAlign: "center",
    lineHeight: 36,
    fontSize: 20,
    overflow: "hidden",
    marginRight: 10,
  },
  lightningCardTitleBox: {
    flex: 1,
    minWidth: 0,
  },
  lightningCardTitle: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 4,
  },
  lightningCardMeta: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "700",
  },
  lightningCategoryBadge: {
    color: "#ffc533",
    backgroundColor: "rgba(255,197,51,0.13)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 11,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "900",
    marginLeft: 8,
  },
  lightningMessage: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginTop: 12,
  },
  lightningStatusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
  },
  lightningStatusText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "800",
    marginRight: 12,
    marginBottom: 4,
  },
  lightningActionRow: {
    flexDirection: "row",
    marginTop: 10,
  },
  lightningJoinButton: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#ffc533",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  lightningJoinButtonText: {
    color: "#171000",
    fontSize: 14,
    fontWeight: "900",
  },
  lightningInterestButton: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  lightningInterestButtonActive: {
    borderColor: "#ffc533",
    backgroundColor: "rgba(255,197,51,0.12)",
  },
  lightningInterestButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  lightningInterestButtonTextActive: {
    color: "#ffc533",
  },
  lightningButtonDisabled: {
    opacity: 0.45,
  },
  lightningSubmitButton: {
    width: "100%",
    height: 54,
    borderRadius: 18,
    backgroundColor: "#ffc533",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  lightningRequestBox: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    marginTop: 12,
    paddingTop: 12,
  },
  lightningRequestTitle: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 8,
  },
  lightningRequestRow: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
  },
  lightningRequestName: {
    flex: 1,
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  lightningApproveButton: {
    height: 32,
    borderRadius: 12,
    backgroundColor: "#ffc533",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 8,
  },
  lightningApproveButtonText: {
    color: "#171000",
    fontSize: 12,
    fontWeight: "900",
  },
  lightningDeclineButton: {
    height: 32,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 6,
  },
  lightningDeclineButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  promiseFeedCard: {
    borderRadius: 22,
    backgroundColor: "#111214",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    padding: 14,
    marginBottom: 10,
    overflow: "hidden",
    position: "relative",
  },
  promiseCoordinationCard: {
    paddingBottom: 13,
  },
  promiseCardBodyRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  promiseAvatarGroupLarge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(255,255,255,0.13)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  promiseAvatarGroup: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  promiseAvatarSingle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "rgba(255,140,35,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    borderWidth: 1,
    borderColor: "rgba(255,140,35,0.2)",
  },
  promiseAvatarEmoji: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "900",
  },
  promiseAvatarBadge: {
    position: "absolute",
    right: -3,
    bottom: 3,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#17181b",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseAvatarBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "900",
  },
  promiseCardMainContent: {
    flex: 1,
    minWidth: 0,
  },
  promiseCardTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  promiseCardSubtitle: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 7,
  },
  promiseCardMetaBlue: {
    color: "#8fa0ff",
    fontSize: 14,
    fontWeight: "800",
  },
  promiseCardMetaYellow: {
    color: "#ffc533",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseCardMetaOrange: {
    color: "#ff9b1f",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseCardMetaGreen: {
    color: "#6ddd68",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseCardMetaRed: {
    color: "#ff5b52",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseProgressArea: {
    width: 86,
    alignItems: "center",
    marginLeft: 8,
  },
  promiseStatusChipBlue: {
    color: "#8790ff",
    backgroundColor: "rgba(89,102,255,0.17)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 8,
    overflow: "hidden",
  },
  promiseProgressCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 4,
    borderColor: "rgba(95,101,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  promiseProgressCircle25: {
    borderTopColor: "#5f65ff",
    borderRightColor: "rgba(95,101,255,0.22)",
    borderBottomColor: "rgba(95,101,255,0.22)",
    borderLeftColor: "rgba(95,101,255,0.22)",
  },
  promiseProgressCircle50: {
    borderTopColor: "#5f65ff",
    borderRightColor: "#5f65ff",
    borderBottomColor: "rgba(95,101,255,0.22)",
    borderLeftColor: "rgba(95,101,255,0.22)",
  },
  promiseProgressCircle75: {
    borderTopColor: "#5f65ff",
    borderRightColor: "#5f65ff",
    borderBottomColor: "#5f65ff",
    borderLeftColor: "rgba(95,101,255,0.22)",
  },
  promiseProgressCircle100: {
    borderTopColor: "#5f65ff",
    borderRightColor: "#5f65ff",
    borderBottomColor: "#5f65ff",
    borderLeftColor: "#5f65ff",
  },
  promiseProgressText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  promiseProgressLabel: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 11,
    fontWeight: "700",
  },
  promiseNextStepRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
  },
  promiseNextStepIcon: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 15,
    marginRight: 8,
  },
  promiseNextStepText: {
    color: "rgba(255,255,255,0.73)",
    fontSize: 13,
    fontWeight: "700",
  },
  promiseActionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    marginTop: 12,
  },
  promiseSecondaryButton: {
    minWidth: 100,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.17)",
    backgroundColor: "rgba(255,255,255,0.04)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    paddingHorizontal: 12,
  },
  promiseSecondaryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  promisePrimaryButtonBlue: {
    minWidth: 148,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#5966ff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  promisePrimaryButtonYellow: {
    minWidth: 150,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#ffb51f",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  promisePrimaryButtonOrange: {
    minWidth: 150,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#ff781f",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  promisePrimaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  promiseRightStack: {
    alignItems: "flex-end",
    marginLeft: 8,
  },
  promiseStatusChipYellow: {
    color: "#ffc533",
    backgroundColor: "rgba(255,181,31,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
    marginBottom: 16,
  },
  promiseStatusChipOrange: {
    color: "#ff9b1f",
    backgroundColor: "rgba(255,124,31,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
  },
  promiseStatusChipGreen: {
    alignSelf: "flex-end",
    color: "#74df69",
    backgroundColor: "rgba(91,194,86,0.16)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
    marginBottom: 6,
  },
  promiseMiniAvatarRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  promiseMiniAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.15)",
    color: "#fff",
    textAlign: "center",
    lineHeight: 28,
    fontSize: 11,
    fontWeight: "900",
    marginLeft: -4,
    overflow: "hidden",
  },
  promiseMiniAvatarMore: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#17181b",
    color: "#fff",
    textAlign: "center",
    lineHeight: 28,
    fontSize: 11,
    fontWeight: "900",
    marginLeft: -4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  promiseHumanDateRow: {
    marginTop: 12,
  },
  promiseHumanDateText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "700",
  },
  promiseDetailMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
  },
  promiseDetailMetaText: {
    color: "rgba(255,255,255,0.64)",
    fontSize: 13,
    fontWeight: "700",
    marginRight: 18,
    marginBottom: 4,
  },
  promiseConfirmedCompactCard: {
    minHeight: 108,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  promiseCompactLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  promiseAvatarGroupSmall: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(91,194,86,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  promiseAvatarEmojiSmall: {
    color: "#74df69",
    fontSize: 18,
    fontWeight: "900",
  },
  promiseCompactTextBlock: {
    flex: 1,
  },
  promiseCompactTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseCompactRight: {
    width: 168,
    alignItems: "flex-end",
  },
  promiseCompactMeta: {
    color: "rgba(255,255,255,0.63)",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 3,
  },
  promiseCompactButtonRow: {
    flexDirection: "row",
    marginTop: 5,
  },
  promiseCompactSecondaryButton: {
    height: 32,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.17)",
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  promiseCompactSecondaryButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  promiseCompactPrimaryButton: {
    height: 32,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  promiseCompactPrimaryButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  promiseCancelledSection: {
    borderRadius: 18,
    backgroundColor: "#101113",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
  },
  promiseCancelledHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  promiseCancelledHeaderText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "800",
  },
  promiseCancelledChevron: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 18,
    fontWeight: "700",
  },
  promiseCancelledRow: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
  },
  promiseCancelledAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  promiseCancelledAvatarText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "900",
  },
  promiseCancelledTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    marginRight: 8,
  },
  promiseCancelledBadge: {
    color: "#ff5b52",
    backgroundColor: "rgba(255,82,73,0.15)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 11,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
    marginRight: 8,
  },
  promiseCancelledPlace: {
    flex: 1,
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
  },
  promiseCancelledMessageButton: {
    height: 32,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.17)",
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },
  promiseCancelledButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  promiseRecordButton: {
    height: 32,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.17)",
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },
  promiseRecordButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },

  promiseSimpleSummaryCard: {
    borderRadius: 16,
    backgroundColor: "#111216",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 14,
  },
  promiseSimpleSummaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  promiseSimpleSummaryTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
    marginRight: 8,
  },
  promiseSimpleSummaryBadge: {
    color: "#fff",
    backgroundColor: "#6b46ff",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
  },
  promiseSimpleSummaryChipRow: {
    flexDirection: "row",
    gap: 8,
  },
  promiseSimpleChipYellow: {
    color: "#ffbf27",
    backgroundColor: "rgba(255,191,39,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,191,39,0.22)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    fontSize: 13,
    fontWeight: "900",
    overflow: "hidden",
  },
  promiseSimpleChipOrange: {
    color: "#ff8427",
    backgroundColor: "rgba(255,132,39,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,132,39,0.22)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    fontSize: 13,
    fontWeight: "900",
    overflow: "hidden",
  },
  promiseStateSectionTitleBlue: {
    color: "#6f7cff",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseStateSectionTitleYellow: {
    color: "#ffbf27",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseStateSectionTitleOrange: {
    color: "#ff8427",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseStateSectionTitleGreen: {
    color: "#65d968",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseStateSectionTitleRed: {
    color: "#ff5b52",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseDetailScrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 128,
  },
  promiseDetailHeaderRow: {
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  promiseDetailBackButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  promiseDetailBackText: {
    color: "#fff",
    fontSize: 34,
    fontWeight: "300",
    lineHeight: 36,
  },
  promiseDetailHeaderTitle: {
    flex: 1,
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
  },
  promiseBigProgressCard: {
    borderRadius: 20,
    backgroundColor: "#101116",
    borderWidth: 1,
    borderColor: "rgba(111,124,255,0.28)",
    padding: 18,
    alignItems: "center",
    marginBottom: 12,
  },
  promiseBigProgressCircle: {
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 8,
    borderColor: "rgba(107,88,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  promiseBigProgressCircle25: {
    borderTopColor: "#6b58ff",
    borderRightColor: "rgba(107,88,255,0.22)",
    borderBottomColor: "rgba(107,88,255,0.22)",
    borderLeftColor: "rgba(107,88,255,0.22)",
  },
  promiseBigProgressCircle50: {
    borderTopColor: "#6b58ff",
    borderRightColor: "#6b58ff",
    borderBottomColor: "rgba(107,88,255,0.22)",
    borderLeftColor: "rgba(107,88,255,0.22)",
  },
  promiseBigProgressCircle75: {
    borderTopColor: "#6b58ff",
    borderRightColor: "#6b58ff",
    borderBottomColor: "#6b58ff",
    borderLeftColor: "rgba(107,88,255,0.22)",
  },
  promiseBigProgressCircle100: {
    borderTopColor: "#6b58ff",
    borderRightColor: "#6b58ff",
    borderBottomColor: "#6b58ff",
    borderLeftColor: "#6b58ff",
  },
  promiseBigProgressText: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "900",
  },
  promiseBigProgressSubText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 12,
    fontWeight: "800",
  },
  promiseDetailMainText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  promiseDetailCard: {
    borderRadius: 18,
    backgroundColor: "#101113",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 14,
    marginBottom: 12,
  },
  promiseDetailSectionTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 10,
  },
  promisePersonRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 42,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
  },
  promisePersonAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  promisePersonAvatarText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
  },
  promisePersonName: {
    flex: 1,
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  promiseAvailableBadge: {
    color: "#65d968",
    backgroundColor: "rgba(101,217,104,0.12)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "900",
  },
  promiseWaitingBadge: {
    color: "#aaa",
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "900",
  },
  promiseSingleTimeBox: {
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 14,
  },
  promiseSingleTimeDate: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 5,
  },
  promiseSingleTimePlace: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "700",
  },
  promiseDetailBottomButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
    marginBottom: 12,
  },
  promiseDetailSecondaryFullButton: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseDetailSecondaryFullText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseDetailPrimaryFullButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#6546ff",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseDetailPrimaryFullText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseDetailHeroCard: {
    borderRadius: 20,
    backgroundColor: "#101113",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 16,
    marginBottom: 12,
  },
  promiseDetailHeroTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 14,
  },
  promiseSingleTimeBoxLarge: {
    borderRadius: 16,
    backgroundColor: "rgba(255,191,39,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,191,39,0.18)",
    padding: 16,
    marginBottom: 12,
  },
  promiseSingleTimeDateLarge: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
    marginBottom: 6,
  },
  promiseDetailMessageBox: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(111,70,255,0.10)",
  },
  promiseResultBanner: {
    borderRadius: 14,
    backgroundColor: "rgba(101,217,104,0.10)",
    borderWidth: 1,
    borderColor: "rgba(101,217,104,0.18)",
    padding: 12,
    marginBottom: 12,
  },
  promiseResultBannerText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },
  promiseVerticalActionBox: {
    gap: 10,
  },
  promiseDecisionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
    marginBottom: 10,
  },
  promiseDeclineSideButton: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseAcceptSideButton: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#6b46ff",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseAcceptSideButtonOrange: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#ff781f",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseResuggestButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,132,39,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,132,39,0.25)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  promiseResuggestButtonText: {
    color: "#ff9a3d",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseMessageFullButton: {
    width: "100%",
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  promiseMessageFullButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseDetailHelpText: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    marginBottom: 14,
  },
  promiseResuggestSubmitButton: {
    width: "100%",
    height: 50,
    borderRadius: 15,
    backgroundColor: "#ff781f",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  promiseAcceptButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "#6b46ff",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseAcceptButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },
  promiseDeclineButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseDeclineButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseChangeSuggestButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,132,39,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,132,39,0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseChangeSuggestButtonText: {
    color: "#ff9a3d",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseChangeCardAccent: {
    borderColor: "rgba(255,132,39,0.23)",
  },
  promisePlainInfoBox: {
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 13,
  },
  promisePlainInfoText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 5,
  },
  promisePlainInfoSubText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "700",
  },
  promiseSingleTimeBoxOrange: {
    borderRadius: 14,
    backgroundColor: "rgba(255,132,39,0.10)",
    borderWidth: 1,
    borderColor: "rgba(255,132,39,0.24)",
    padding: 14,
    marginBottom: 10,
  },
  promiseDetailMessageBoxOrange: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255,132,39,0.09)",
  },
  promiseDeclineInlineButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseSuccessCard: {
    borderRadius: 20,
    backgroundColor: "#101113",
    borderWidth: 1,
    borderColor: "rgba(101,217,104,0.22)",
    padding: 18,
    alignItems: "center",
    marginBottom: 12,
  },
  promiseSuccessIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(101,217,104,0.20)",
    color: "#65d968",
    textAlign: "center",
    textAlignVertical: "center",
    lineHeight: 64,
    fontSize: 34,
    fontWeight: "900",
    marginBottom: 12,
    overflow: "hidden",
  },
  promiseSuccessTitle: {
    color: "#65d968",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 14,
  },
  promiseConfirmedInfoBox: {
    alignSelf: "stretch",
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: 14,
    marginBottom: 12,
  },
  promiseConfirmedInfoText: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  promiseCalendarAddButton: {
    alignSelf: "stretch",
    height: 44,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseCalendarAddButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseShareButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(101,217,104,0.22)",
    borderWidth: 1,
    borderColor: "rgba(101,217,104,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseShareButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseStatusChipRed: {
    color: "#ff5b52",
    backgroundColor: "rgba(255,82,73,0.15)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 11,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
  },
  promiseCancelCard: {
    borderRadius: 20,
    backgroundColor: "#101113",
    borderWidth: 1,
    borderColor: "rgba(255,82,73,0.22)",
    padding: 18,
    alignItems: "center",
    marginBottom: 12,
  },
  promiseCancelIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(255,82,73,0.16)",
    color: "#ff5b52",
    textAlign: "center",
    textAlignVertical: "center",
    lineHeight: 64,
    fontSize: 42,
    fontWeight: "700",
    marginBottom: 12,
    overflow: "hidden",
  },
  promiseCancelTitle: {
    color: "#ff5b52",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 14,
  },
  promiseResuggestFormCard: {
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 14,
    marginTop: 12,
  },
  promiseFormLabel: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 12,
    fontWeight: "900",
    marginTop: 10,
    marginBottom: 7,
  },
  promiseFormInput: {
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    color: "#fff",
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "700",
  },
  promiseFormMessageInput: {
    minHeight: 92,
    lineHeight: 20,
  },
  promisePickerPill: {
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  promisePickerPillText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },

  promiseCreateHeaderRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  promiseCreateHeaderCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  promiseCreateHeaderTitle: {
    color: "#fff",
    fontSize: 21,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseCreateHeaderSubTitle: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 12,
    fontWeight: "700",
  },
  promiseCreateCloseText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 13,
    fontWeight: "800",
  },
  promiseCreateProgressRow: {
    height: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  promiseCreateProgressDot: {
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.13)",
  },
  promiseCreateProgressDotActive: {
    backgroundColor: "#8b5cff",
  },
  promiseCreateProgressDotMargin: {
    marginLeft: 5,
  },
  promiseCreateCard: {
    borderRadius: 24,
    backgroundColor: "#111114",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    padding: 17,
    marginBottom: 14,
  },
  promiseCreateStepBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#8b5cff",
    color: "#fff",
    textAlign: "center",
    lineHeight: 30,
    fontSize: 14,
    fontWeight: "900",
    overflow: "hidden",
    marginBottom: 14,
  },
  promiseCreateTitle: {
    color: "#fff",
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  promiseCreateSubtitle: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
    marginBottom: 18,
  },
  promiseCreateSearchInput: {
    height: 46,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    color: "#fff",
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 18,
  },
  promiseCreateSectionLabel: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 10,
    marginTop: 2,
  },
  promiseSelectedPeopleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
    marginBottom: 16,
  },
  promiseSelectedPersonChip: {
    minHeight: 38,
    borderRadius: 19,
    backgroundColor: "rgba(139,92,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(139,92,255,0.36)",
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 5,
    paddingRight: 10,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  promiseSelectedPersonAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
  },
  promiseSelectedPersonAvatarText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "900",
  },
  promiseSelectedPersonName: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    marginRight: 7,
  },
  promiseSelectedPersonRemove: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    fontWeight: "900",
  },
  promisePeopleListBox: {
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)",
    overflow: "hidden",
  },
  promisePeopleEmptyBox: {
    minHeight: 62,
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promisePeopleRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  promisePeopleRowDivider: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.07)",
  },
  promisePeopleAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  promisePeopleAvatarText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  promisePeopleTextBlock: {
    flex: 1,
  },
  promisePeopleName: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 3,
  },
  promisePeopleSubText: {
    color: "rgba(255,255,255,0.36)",
    fontSize: 11,
    fontWeight: "700",
  },
  promisePeopleAddButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  promisePeopleAddButtonSelected: {
    backgroundColor: "#fff",
  },
  promisePeopleAddText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 22,
  },
  promisePeopleAddTextSelected: {
    color: "#050505",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseTypeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
    marginBottom: 18,
  },
  promiseTypeChip: {
    width: "30.8%",
    minHeight: 82,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 5,
    marginBottom: 10,
  },
  promiseTypeChipSelected: {
    backgroundColor: "#8b5cff",
    borderColor: "#8b5cff",
  },
  promiseTypeIcon: {
    fontSize: 24,
    marginBottom: 7,
  },
  promiseTypeLabel: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseTypeLabelSelected: {
    color: "#fff",
  },
  promiseCreateLargeInput: {
    minHeight: 54,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    color: "#fff",
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 12,
  },
  promiseOptionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
    marginBottom: 16,
  },
  promiseOptionChip: {
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  promiseOptionChipSelected: {
    backgroundColor: "#8b5cff",
    borderColor: "#8b5cff",
  },
  promiseOptionChipText: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseOptionChipTextSelected: {
    color: "#fff",
  },
  promisePlaceOptionColumn: {
    marginBottom: 16,
  },
  promisePlaceOptionRow: {
    minHeight: 56,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    marginBottom: 10,
  },
  promisePlaceOptionRowSelected: {
    borderColor: "#8b5cff",
    backgroundColor: "rgba(139,92,255,0.16)",
  },
  promisePlaceOptionText: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 15,
    fontWeight: "900",
  },
  promisePlaceOptionTextSelected: {
    color: "#fff",
  },
  promisePlaceOptionChevron: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 18,
    fontWeight: "900",
  },
  promiseCreateMessageInput: {
    minHeight: 106,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    color: "#fff",
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    marginBottom: 12,
  },
  promiseFindingCard: {
    minHeight: 520,
    borderRadius: 26,
    backgroundColor: "#111114",
    borderWidth: 1,
    borderColor: "rgba(139,92,255,0.26)",
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  promiseFindingCat: {
    fontSize: 58,
    marginBottom: 18,
  },
  promiseFindingTitle: {
    color: "#fff",
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 8,
  },
  promiseFindingSubtitle: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 24,
  },
  promiseFindingList: {
    alignSelf: "stretch",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingVertical: 5,
  },
  promiseFindingRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  promiseFindingAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  promiseFindingAvatarText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
  },
  promiseFindingName: {
    flex: 1,
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseFindingStatus: {
    color: "#a98cff",
    fontSize: 12,
    fontWeight: "900",
  },
  promiseCandidateList: {
    marginBottom: 14,
  },
  promiseCandidateTopActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  promiseCandidateSmallButton: {
    minHeight: 34,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "rgba(139,92,255,0.42)",
    backgroundColor: "rgba(139,92,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  promiseCandidateSmallButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseCandidateSelectedCount: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 13,
    fontWeight: "800",
  },
  promiseCandidateCard: {
    minHeight: 100,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    marginBottom: 10,
  },
  promiseCandidateCardSelected: {
    backgroundColor: "rgba(139,92,255,0.18)",
    borderColor: "#8b5cff",
  },
  promiseCandidateIndexCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#8b5cff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  promiseCandidateIndexText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseCandidateMain: {
    flex: 1,
  },
  promiseCandidateTime: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 4,
  },
  promiseCandidateTimeLarge: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 7,
  },
  promiseCandidateMeta: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: "700",
  },
  promiseCandidateCheck: {
    width: 22,
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    textAlign: "right",
  },
  promiseFindAgainButton: {
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(139,92,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  promiseFindAgainButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  promiseFinalPreviewCard: {
    borderRadius: 20,
    backgroundColor: "rgba(139,92,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(139,92,255,0.34)",
    padding: 16,
    marginBottom: 17,
  },
  promiseFinalTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 8,
  },
  promiseFinalDate: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 6,
  },
  promiseFinalPlace: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 5,
  },
  promiseFinalPeople: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "700",
  },
  promiseSentCard: {
    minHeight: 560,
    borderRadius: 26,
    backgroundColor: "#111114",
    borderWidth: 1,
    borderColor: "rgba(139,92,255,0.28)",
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  promiseSentIcon: {
    fontSize: 58,
    marginBottom: 18,
  },
  promiseSentTitle: {
    color: "#fff",
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 8,
  },
  promiseSentSubtitle: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 24,
  },
  promiseSentSummaryBox: {
    alignSelf: "stretch",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 16,
    marginBottom: 20,
  },
  promiseSentSummaryTitle: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 10,
  },
  promiseSentSummaryText: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  promiseCustomPickerBox: {
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.045)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 12,
    marginBottom: 16,
  },
  promiseCustomTwoColumnRow: {
    flexDirection: "row",
    marginHorizontal: -4,
    marginBottom: 8,
  },
  promiseCustomPickerPill: {
    flex: 1,
    minHeight: 58,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginHorizontal: 4,
  },
  promiseCustomPickerLabel: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 5,
  },
  promiseCustomPickerValue: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
  },
  promiseCreatePrimaryButton: {
    alignSelf: "stretch",
    width: "100%",
    height: 54,
    borderRadius: 18,
    backgroundColor: "#8b5cff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  promiseCreatePrimaryButtonDisabled: {
    opacity: 0.35,
  },
  promiseCreatePrimaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "900",
  },

  messageThreadStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  inlineUnreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ff453a",
    marginRight: 7,
  },
  cardUnreadDot: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#ff453a",
    zIndex: 5,
  },
  messageThreadStatusInline: {
    marginLeft: 10,
  },
  messageThreadMeta: {
    color: "rgba(255,255,255,0.48)",
    fontSize: 13,
    fontWeight: "500",
    marginTop: 4,
    marginBottom: 5,
  },
  messageThreadChevron: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 28,
    fontWeight: "300",
    marginLeft: 8,
  },
  messageRoomScreen: {
    flex: 1,
    backgroundColor: "#050505",
  },
  messageRoomHeader: {
    height: 72,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  messageRoomBackButton: {
    width: 34,
    height: 44,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  messageRoomBackText: {
    color: "#fff",
    fontSize: 42,
    fontWeight: "300",
    lineHeight: 42,
  },
  messageRoomHeaderTitleBox: {
    flex: 1,
    marginLeft: 6,
  },
  messageRoomHeaderTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "800",
  },
  messageRoomHeaderSubtitle: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 3,
  },
  messageRoomDetailText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  messageRoomScroll: {
    flex: 1,
  },
  messageRoomScrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 24,
  },
  messageRoomStatusCard: {
    borderRadius: 24,
    backgroundColor: "#111",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 18,
    marginBottom: 16,
  },
  messageRoomStatusLine: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  messageRoomStatusText: {
    fontSize: 15,
    fontWeight: "800",
  },
  messageRoomResponseText: {
    marginLeft: 10,
  },
  messageRoomStatusTitle: {
    color: "#fff",
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 8,
  },
  messageRoomStatusMeta: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  messageRoomStatusHelp: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  messageRoomStatusButton: {
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
    paddingHorizontal: 24,
    marginTop: 16,
  },
  messageRoomStatusButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  messageRoomClosedStatusText: {
    fontSize: 14,
    fontWeight: "900",
    paddingHorizontal: 12,
  },
  messageDateChip: {
    alignSelf: "center",
    minWidth: 58,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  messageDateChipText: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontWeight: "700",
  },
  messageRoomBubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 12,
  },
  messageRoomBubbleRowMe: {
    justifyContent: "flex-end",
  },
  messageRoomAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(111,132,255,0.42)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  messageRoomAvatarText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
  },
  messageRoomBubbleStack: {
    maxWidth: "82%",
  },
  messageRoomSenderName: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
  },
  messageRoomMyName: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
    textAlign: "right",
  },
  messageRoomBubbleLine: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  messageRoomBubble: {
    maxWidth: 290,
    borderRadius: 16,
    backgroundColor: "#181818",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  messageRoomBubbleMe: {
    maxWidth: 290,
    borderRadius: 16,
    backgroundColor: "#5865ff",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginLeft: 8,
  },
  messageRoomBubbleText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 21,
  },
  messageRoomBubbleTextMe: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
  },
  messageRoomTime: {
    color: "rgba(255,255,255,0.42)",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 8,
  },
  messageRoomTimeMe: {
    textAlign: "right",
    marginTop: 5,
  },
  messageRoomEventRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  messageRoomEventRowMe: {
    justifyContent: "flex-end",
  },
  messageRoomEventContent: {
    maxWidth: "82%",
  },
  messageEventCard: {
    borderRadius: 18,
    backgroundColor: "#121212",
    borderWidth: 1,
    padding: 16,
    minWidth: 270,
  },
  messageEventTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  messageEventTag: {
    overflow: "hidden",
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: "900",
    marginRight: 10,
  },
  messageEventTitle: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "900",
  },
  messageEventDescription: {
    color: "rgba(255,255,255,0.66)",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 12,
  },
  messageEventSection: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    paddingTop: 12,
    marginTop: 8,
  },
  messageEventLabel: {
    color: "rgba(255,255,255,0.46)",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 5,
  },
  messageEventValue: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  messageProposalOptionRow: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    marginTop: 8,
  },
  messageProposalOptionIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    lineHeight: 24,
    textAlign: "center",
    overflow: "hidden",
    marginRight: 10,
  },
  messageProposalOptionTextBox: {
    flex: 1,
  },
  messageProposalOptionTime: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 3,
  },
  messageProposalOptionPlace: {
    color: "rgba(255,255,255,0.52)",
    fontSize: 12,
    fontWeight: "700",
  },
  messageProposalOptionAction: {
    fontSize: 13,
    fontWeight: "900",
    marginLeft: 10,
  },
  messageEventButtonRow: {
    flexDirection: "row",
    marginTop: 14,
  },
  messageEventButton: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  messageEventButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  messageEventButtonDisabled: {
    opacity: 0.45,
  },
  messageActionPanel: {
    marginHorizontal: 14,
    marginBottom: 8,
    borderRadius: 18,
    backgroundColor: "#111",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 8,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  messageActionPanelButton: {
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "center",
    marginBottom: 8,
  },
  messageActionPanelTitle: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4,
  },
  messageActionPanelSubText: {
    color: "rgba(255,255,255,0.52)",
    fontSize: 12,
    fontWeight: "600",
  },
  messageRoomInputArea: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    zIndex: 50,
    elevation: 50,
  },
  messageRoomPlusButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  messageRoomPlusButtonActive: {
    backgroundColor: "#5865ff",
    borderColor: "#5865ff",
  },
  messageRoomPlusText: {
    color: "#fff",
    fontSize: 30,
    fontWeight: "300",
    lineHeight: 32,
  },
  messageRoomInputBox: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.13)",
    justifyContent: "center",
    paddingHorizontal: 18,
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  messageRoomInputPlaceholder: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 15,
    fontWeight: "600",
  },
  messageRoomSendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#5865ff",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  messageRoomSendText: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "800",
  },

  messageSearchInput: {
    height: 42,
    borderRadius: 15,
    backgroundColor: "#111",
    paddingHorizontal: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  messageRoomStatusBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
  },
  messageRoomStatusActionRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginLeft: 8,
  },
  messageRoomStatusMiniButton: {
    minWidth: 58,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 7,
  },
  messageRoomStatusMiniButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
  },
  messageRoomStatusMiniButtonGhost: {
    minWidth: 58,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 7,
  },
  messageRoomStatusMiniButtonGhostText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  messageRoomStatusOutlineButton: {
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  messageRoomStatusOutlineButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  messageActionPanelGridButton: {
    width: "33.333%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  messageActionPanelIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 7,
  },
  messageActionPanelIconText: {
    color: "#fff",
    fontSize: 21,
    fontWeight: "800",
  },
  messageActionPanelGridTitle: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
    fontWeight: "700",
  },

  messageChangeComposerCard: {
    borderRadius: 24,
    backgroundColor: "#111",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 18,
    marginBottom: 16,
  },
  messageChangeComposerBadge: {
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 8,
  },
  messageChangeComposerTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 8,
  },
  messageChangeComposerSubtitle: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginBottom: 16,
  },
  messageChangeCurrentBox: {
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 14,
    marginBottom: 14,
  },

});
