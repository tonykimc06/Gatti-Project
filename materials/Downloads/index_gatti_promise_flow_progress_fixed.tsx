import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Alert,
  Animated,
  FlatList,
  Image,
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
  View,
} from "react-native";

import * as DeviceCalendar from "expo-calendar";

import type {
  LayoutChangeEvent,
  ListRenderItemInfo,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";

const days = ["일", "월", "화", "수", "목", "금", "토"];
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
const visibilityBackgroundMap: Record<EventVisibility, string> = {
  전체공개: "rgba(255,255,255,0.10)",
  팔로워: "rgba(255,255,255,0.16)",
  맞팔로워: "rgba(255,255,255,0.22)",
  "친한 친구": "rgba(255,255,255,0.30)",
};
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

type BottomTab = "home" | "promise" | "message" | "profile";

const bottomTabLabels: Record<BottomTab, string> = {
  home: "홈창",
  promise: "약속창",
  message: "메세지창",
  profile: "프로필창",
};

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

function getWeekDates(offset: number): DateItem[] {
  const baseSunday = getBaseSunday();

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      baseSunday.getFullYear(),
      baseSunday.getMonth(),
      baseSunday.getDate() + offset * 7 + i,
    );

    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      date: d.getDate(),
    };
  });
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

function formatDateLabel(item: DateItem) {
  return `${item.year}.${String(item.month + 1).padStart(2, "0")}.${String(
    item.date,
  ).padStart(2, "0")}`;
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

function getEventRange(time: string) {
  const [start, end] = time.split("~");

  return {
    start,
    end,
    startMin: timeToMinutes(start),
    endMin: timeToMinutes(end),
  };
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
    return {
      time: `00:00~${end}`,
      startMin: 0,
      endMin: timeToMinutes(end),
    };
  }

  return {
    time: "하루종일",
    startMin: 0,
    endMin: 24 * 60,
  };
}

export default function HomeScreen() {
  const today = useMemo(() => new Date(), []);
  const { width: screenWidth } = useWindowDimensions();
  const [activeBottomTab, setActiveBottomTab] = useState<BottomTab>("home");
  const bottomTabs = useMemo(
    () => ["home", "promise", "message", "profile"] as const,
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
  }, [weeksByIndex]);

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
  const monthPickerYearMomentumRef = useRef(false);
  const monthPickerMonthMomentumRef = useRef(false);
  const monthPickerYearSettleTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const monthPickerMonthSettleTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const monthPickerYearIgnoreNextScrollRef = useRef(false);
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
  const hasAskedAppleCalendarSyncRef = useRef(false);

  const calendarExtraData = useMemo(
    () => ({ selected, openDateKey, events }),
    [selected, openDateKey, events],
  );

  const [isAddEventOpen, setIsAddEventOpen] = useState(false);

  const mainSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) => {
          if (isAddEventOpen || isMonthPickerOpen) return false;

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
  const [activePromiseScreen, setActivePromiseScreen] = useState<
    "list" | "progress" | "respond" | "change" | "resuggest" | "confirmed" | "cancelled"
  >("list");
  const [activeProgressPromise, setActiveProgressPromise] = useState<
    "dinner" | "team"
  >("dinner");
  const [promiseResponseStatus, setPromiseResponseStatus] = useState<
    "pending" | "accepted" | "declined"
  >("pending");
  const [changeResponseStatus, setChangeResponseStatus] = useState<
    "pending" | "accepted" | "declined"
  >("pending");
  const [teamMeetingFlowStatus, setTeamMeetingFlowStatus] = useState<
    "needsResponse" | "coordinating" | "confirmed" | "declined"
  >("needsResponse");
  const [workoutPromiseStatus, setWorkoutPromiseStatus] = useState<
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
  const [isResuggestMonthPickerOpen, setIsResuggestMonthPickerOpen] = useState(false);
  const [addEventPickerMonth, setAddEventPickerMonth] = useState<DateItem>({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: 1,
  });

  const addPromiseEventToHomeCalendar = useCallback(
    (event: CalendarEvent) => {
      const startDate = dateKeyToDateItem(event.startDateKey);
      const endDate = dateKeyToDateItem(event.endDateKey);
      const dateKeys = getDateKeysBetween(startDate, endDate);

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
  }, []);

  const confirmChangePromise = useCallback(() => {
    const year = today.getFullYear();
    const dateKey = makeDateKey(year, 4, 18);

    setChangeResponseStatus("accepted");
    setWorkoutPromiseStatus("confirmed");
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
  }, [addPromiseEventToHomeCalendar, today]);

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
          time: allDay
            ? undefined
            : `${formatTimeLabel(rawStart.getHours(), rawStart.getMinutes())}~${formatTimeLabel(rawEnd.getHours(), rawEnd.getMinutes())}`,
          visibility: "전체공개",
        };

        getDateKeysBetween(startDate, endDate).forEach((dateKey) => {
          next[dateKey] = [...(next[dateKey] ?? []), event].sort(
            sortCalendarEventsForDate(dateKey),
          );
        });
      });

      return next;
    },
    [],
  );

  const loadAppleCalendarEvents = useCallback(async () => {
    try {
      const isAvailable = await DeviceCalendar.isAvailableAsync();

      if (!isAvailable) {
        Alert.alert(
          "캘린더 연동 불가",
          "이 기기에서는 Apple 캘린더를 불러올 수 없어요.",
        );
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
        Alert.alert(
          "권한 필요",
          "Apple 캘린더를 불러오려면 캘린더 접근 권한이 필요해요.",
        );
        return;
      }

      const calendars = await DeviceCalendar.getCalendarsAsync(
        DeviceCalendar.EntityTypes.EVENT,
      );
      const calendarIds = calendars
        .map((calendar) => calendar.id)
        .filter((id): id is string => Boolean(id));

      if (calendarIds.length === 0) {
        setEvents({});
        Alert.alert("연동 완료", "불러올 수 있는 Apple 캘린더가 없어요.");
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

      setEvents(convertedEvents);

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

      if (firstUpcomingEvent) {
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

      Alert.alert(
        "연동 완료",
        appleEvents.length > 0
          ? `Apple 캘린더 일정 ${appleEvents.length}개를 불러왔어요.`
          : "Apple 캘린더에서 불러온 일정이 없어요. iPhone 기본 캘린더 앱에 일정이 있는지 확인해줘요.",
      );
    } catch (error) {
      Alert.alert(
        "캘린더 연동 실패",
        "Apple 캘린더를 불러오는 중 문제가 생겼어요.",
      );
    }
  }, [convertAppleEventsToCalendarEvents, today, weeksByIndex]);

  useEffect(() => {
    if (hasAskedAppleCalendarSyncRef.current) return;
    if (Object.keys(events).length > 0) return;

    hasAskedAppleCalendarSyncRef.current = true;

    requestAnimationFrame(() => {
      Alert.alert(
        "Apple 캘린더 연동",
        "캘린더가 비어 있어요. Apple 캘린더와 연동할까요?",
        [
          { text: "아니요", style: "cancel" },
          { text: "예", onPress: loadAppleCalendarEvents },
        ],
      );
    });
  }, [events, loadAppleCalendarEvents]);

  const addEventHours = useMemo(
    () => Array.from({ length: 24 }, (_, i) => i),
    [],
  );
  const addEventMinutes = useMemo(
    () => Array.from({ length: 12 }, (_, i) => i * 5),
    [],
  );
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

      let centerY = offsetY + listHeight * 0.5;

      if (openWeekIndex !== -1) {
        const openWeekStart = openWeekIndex * WEEK_HEIGHT;
        const openWeekEnd = openWeekStart + WEEK_HEIGHT + openWeekExtraHeight;

        if (centerY > openWeekEnd) {
          centerY -= openWeekExtraHeight;
        } else if (centerY >= openWeekStart) {
          centerY = openWeekStart + WEEK_HEIGHT / 2;
        }
      }

      const index = Math.max(
        0,
        Math.min(weeksByIndex.length - 1, Math.floor(centerY / WEEK_HEIGHT)),
      );

      const week = weeksByIndex[index];
      const centerDay = week[3];
      const nextKey = `${centerDay.year}-${centerDay.month}`;

      if (nextKey !== visibleMonthKeyRef.current) {
        visibleMonthKeyRef.current = nextKey;

        setVisibleMonth({
          year: centerDay.year,
          month: centerDay.month,
        });
      }
    },
    [listHeight, openWeekIndex, openWeekExtraHeight, weeksByIndex],
  );

  const updateVisibleMonthFromVisibleWeeks = useCallback(
    (viewableItems: Array<{ index?: number | null }>) => {
      const visibleIndexes = viewableItems
        .map((item) => item.index)
        .filter(
          (index): index is number =>
            typeof index === "number" &&
            index >= 0 &&
            index < weeksByIndex.length,
        )
        .sort((a, b) => a - b);

      if (visibleIndexes.length === 0) return;

      const monthScores = new Map<
        string,
        { year: number; month: number; score: number }
      >();

      visibleIndexes.forEach((weekIndex) => {
        weeksByIndex[weekIndex].forEach((day) => {
          const key = `${day.year}-${day.month}`;
          const current = monthScores.get(key);

          if (current) current.score += 1;
          else
            monthScores.set(key, {
              year: day.year,
              month: day.month,
              score: 1,
            });
        });
      });

      const centerWeekIndex =
        visibleIndexes[Math.floor(visibleIndexes.length / 2)];
      const centerDay = weeksByIndex[centerWeekIndex]?.[3];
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
      if (nextKey === visibleMonthKeyRef.current) return;

      visibleMonthKeyRef.current = nextKey;
      setVisibleMonth({ year: bestMonth.year, month: bestMonth.month });
    },
    [weeksByIndex],
  );

  const onViewableWeeksChanged = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: Array<{ index?: number | null }>;
    }) => {
      updateVisibleMonthFromVisibleWeeks(viewableItems);
    },
  ).current;

  const weekViewabilityConfig = useRef({
    itemVisiblePercentThreshold: 10,
    minimumViewTime: 30,
  }).current;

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

  const addNewEvent = useCallback(() => {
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

    const newEvent: CalendarEvent = {
      id: `${Date.now()}`,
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
        const instanceStartDate = dateKeyToDateItem(eventInstance.startDateKey);
        const instanceEndDate = dateKeyToDateItem(eventInstance.endDateKey);
        const dateKeys = getDateKeysBetween(instanceStartDate, instanceEndDate);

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
    openDateKey,
    eventAnim,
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

  const deleteEditingEvent = useCallback(() => {
    if (editingEventId === null) return;

    const selectedKey = makeDateKeyFromItem(newEventStartDate);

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
  }, [editingEventId, eventAnim, newEventStartDate]);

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
    const selectedTime = parseTimeText(
      mode === "startTime" ? newEventStart : newEventEnd,
    );
    const selectedMinuteIndex = Math.max(
      0,
      addEventMinutes.indexOf(selectedTime.minute),
    );

    const updateHourFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(
          addEventHours.length - 1,
          Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT),
        ),
      );
      const nextHour = addEventHours[index];

      if (nextHour !== undefined && nextHour !== selectedTime.hour) {
        updateAddEventTime(mode, nextHour, undefined);
      }
    };

    const updateMinuteFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(
          addEventMinutes.length - 1,
          Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT),
        ),
      );
      const nextMinute = addEventMinutes[index];

      if (nextMinute !== undefined && nextMinute !== selectedTime.minute) {
        updateAddEventTime(mode, undefined, nextMinute);
      }
    };

    return (
      <View style={styles.addTimePickerBox}>
        <View pointerEvents="none" style={styles.addTimePickerCenterBar} />

        <ScrollView
          style={styles.addTimePickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{
            x: 0,
            y: selectedTime.hour * ADD_PICKER_ITEM_HEIGHT,
          }}
          contentContainerStyle={styles.addTimePickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateHourFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateHourFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventHours.map((item) => (
            <View key={`hour-${item}`} style={styles.addTimePickerItem}>
              <Text
                style={[
                  styles.addTimePickerText,
                  item === selectedTime.hour &&
                    styles.addTimePickerSelectedText,
                ]}
              >
                {String(item).padStart(2, "0")}
              </Text>
            </View>
          ))}
        </ScrollView>

        <ScrollView
          style={styles.addTimePickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{
            x: 0,
            y: selectedMinuteIndex * ADD_PICKER_ITEM_HEIGHT,
          }}
          contentContainerStyle={styles.addTimePickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateMinuteFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateMinuteFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventMinutes.map((item) => (
            <View key={`minute-${item}`} style={styles.addTimePickerItem}>
              <Text
                style={[
                  styles.addTimePickerText,
                  item === selectedTime.minute &&
                    styles.addTimePickerSelectedText,
                ]}
              >
                {String(item).padStart(2, "0")}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderAddEventMonthYearPicker = () => {
    const selectedYearIndex = Math.max(
      0,
      addEventPickerYears.indexOf(addEventPickerMonth.year),
    );

    const updatePickerYearFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(
          addEventPickerYears.length - 1,
          Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT),
        ),
      );
      const nextYear = addEventPickerYears[index];

      if (nextYear !== undefined && nextYear !== addEventPickerMonth.year) {
        setAddEventPickerMonth((prev) => ({ ...prev, year: nextYear }));
      }
    };

    const updatePickerMonthFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(
          addEventPickerMonths.length - 1,
          Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT),
        ),
      );
      const nextMonth = addEventPickerMonths[index];

      if (nextMonth !== undefined && nextMonth !== addEventPickerMonth.month) {
        setAddEventPickerMonth((prev) => ({ ...prev, month: nextMonth }));
      }
    };

    return (
      <View style={styles.addMonthYearPickerBox}>
        <View pointerEvents="none" style={styles.addMonthYearPickerCenterBar} />

        <ScrollView
          style={styles.addMonthYearPickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{
            x: 0,
            y: selectedYearIndex * ADD_PICKER_ITEM_HEIGHT,
          }}
          contentContainerStyle={styles.addMonthYearPickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updatePickerYearFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updatePickerYearFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventPickerYears.map((item) => (
            <View
              key={`add-year-${item}`}
              style={styles.addMonthYearPickerItem}
            >
              <Text
                style={[
                  styles.addMonthYearPickerText,
                  item === addEventPickerMonth.year &&
                    styles.addMonthYearPickerSelectedText,
                ]}
              >
                {item}년
              </Text>
            </View>
          ))}
        </ScrollView>

        <ScrollView
          style={styles.addMonthYearPickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{
            x: 0,
            y: addEventPickerMonth.month * ADD_PICKER_ITEM_HEIGHT,
          }}
          contentContainerStyle={styles.addMonthYearPickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updatePickerMonthFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updatePickerMonthFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventPickerMonths.map((item) => (
            <View
              key={`add-month-${item}`}
              style={styles.addMonthYearPickerItem}
            >
              <Text
                style={[
                  styles.addMonthYearPickerText,
                  item === addEventPickerMonth.month &&
                    styles.addMonthYearPickerSelectedText,
                ]}
              >
                {item + 1}월
              </Text>
            </View>
          ))}
        </ScrollView>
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
    const selectedIndex = Math.max(
      0,
      addEventRepeatIntervalOptions.indexOf(newEventRepeatInterval),
    );

    const updateIntervalFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(
          addEventRepeatIntervalOptions.length - 1,
          Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT),
        ),
      );
      const nextInterval = addEventRepeatIntervalOptions[index];

      if (
        nextInterval !== undefined &&
        nextInterval !== newEventRepeatInterval
      ) {
        setNewEventRepeatInterval(nextInterval);
      }
    };

    return (
      <View style={styles.addRepeatIntervalPickerBox}>
        <View
          pointerEvents="none"
          style={styles.addRepeatIntervalPickerCenterBar}
        />

        <ScrollView
          style={styles.addRepeatIntervalPickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{ x: 0, y: selectedIndex * ADD_PICKER_ITEM_HEIGHT }}
          contentContainerStyle={styles.addRepeatIntervalPickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateIntervalFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateIntervalFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventRepeatIntervalOptions.map((item) => (
            <View
              key={`repeat-interval-${newEventRepeatUnit}-${item}`}
              style={styles.addRepeatIntervalPickerItem}
            >
              <Text
                style={[
                  styles.addRepeatIntervalPickerText,
                  item === newEventRepeatInterval &&
                    styles.addRepeatIntervalPickerSelectedText,
                ]}
              >
                {formatRepeatIntervalLabel(item, newEventRepeatUnit)}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderRepeatMonthDayPicker = () => {
    const selectedIndex = Math.max(
      0,
      monthRepeatDayOptions.indexOf(newEventRepeatMonthDay),
    );

    const updateMonthDayFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(
          monthRepeatDayOptions.length - 1,
          Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT),
        ),
      );
      const nextMonthDay = monthRepeatDayOptions[index];

      if (
        nextMonthDay !== undefined &&
        nextMonthDay !== newEventRepeatMonthDay
      ) {
        setNewEventRepeatMonthDay(nextMonthDay);
      }
    };

    return (
      <View style={styles.addRepeatIntervalPickerBox}>
        <View
          pointerEvents="none"
          style={styles.addRepeatIntervalPickerCenterBar}
        />

        <ScrollView
          style={styles.addRepeatIntervalPickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{ x: 0, y: selectedIndex * ADD_PICKER_ITEM_HEIGHT }}
          contentContainerStyle={styles.addRepeatIntervalPickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateMonthDayFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateMonthDayFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {monthRepeatDayOptions.map((item) => (
            <View
              key={`repeat-month-day-${item}`}
              style={styles.addRepeatIntervalPickerItem}
            >
              <Text
                style={[
                  styles.addRepeatIntervalPickerText,
                  item === newEventRepeatMonthDay &&
                    styles.addRepeatIntervalPickerSelectedText,
                ]}
              >
                {item}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>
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

  const updateResuggestTime = (nextHour?: number, nextMinute?: number) => {
    const current = parseTimeText(resuggestTimeText);
    const hour = nextHour ?? current.hour;
    const minute = nextMinute ?? current.minute;
    setResuggestTimeText(formatTimeLabel(hour, minute));
  };

  const renderResuggestTimePicker = () => {
    const selectedTime = parseTimeText(resuggestTimeText);
    const selectedMinuteIndex = Math.max(0, addEventMinutes.indexOf(selectedTime.minute));

    const updateHourFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(addEventHours.length - 1, Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT)),
      );
      const nextHour = addEventHours[index];

      if (nextHour !== undefined && nextHour !== selectedTime.hour) {
        updateResuggestTime(nextHour, undefined);
      }
    };

    const updateMinuteFromOffset = (offsetY: number) => {
      const index = Math.max(
        0,
        Math.min(addEventMinutes.length - 1, Math.round(offsetY / ADD_PICKER_ITEM_HEIGHT)),
      );
      const nextMinute = addEventMinutes[index];

      if (nextMinute !== undefined && nextMinute !== selectedTime.minute) {
        updateResuggestTime(undefined, nextMinute);
      }
    };

    return (
      <View style={styles.addTimePickerBox}>
        <View pointerEvents="none" style={styles.addTimePickerCenterBar} />

        <ScrollView
          style={styles.addTimePickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{ x: 0, y: selectedTime.hour * ADD_PICKER_ITEM_HEIGHT }}
          contentContainerStyle={styles.addTimePickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateHourFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateHourFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventHours.map((item) => (
            <View key={`resuggest-hour-${item}`} style={styles.addTimePickerItem}>
              <Text
                style={[
                  styles.addTimePickerText,
                  item === selectedTime.hour && styles.addTimePickerSelectedText,
                ]}
              >
                {String(item).padStart(2, "0")}
              </Text>
            </View>
          ))}
        </ScrollView>

        <ScrollView
          style={styles.addTimePickerList}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={true}
          snapToInterval={ADD_PICKER_ITEM_HEIGHT}
          decelerationRate="normal"
          contentOffset={{ x: 0, y: selectedMinuteIndex * ADD_PICKER_ITEM_HEIGHT }}
          contentContainerStyle={styles.addTimePickerContent}
          onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateMinuteFromOffset(e.nativeEvent.contentOffset.y);
          }}
          onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            updateMinuteFromOffset(e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={16}
        >
          {addEventMinutes.map((item) => (
            <View key={`resuggest-minute-${item}`} style={styles.addTimePickerItem}>
              <Text
                style={[
                  styles.addTimePickerText,
                  item === selectedTime.minute && styles.addTimePickerSelectedText,
                ]}
              >
                {String(item).padStart(2, "0")}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>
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

  const pickerYearIndex = Math.max(0, pickerYears.indexOf(pickerYear));
  const pickerMonthIndex = Math.max(0, pickerMonths.indexOf(pickerMonth));

  const getSnappedPickerIndex = (offsetY: number, itemCount: number) => {
    if (itemCount <= 0) return 0;

    return Math.max(
      0,
      Math.min(itemCount - 1, Math.round(offsetY / PICKER_ITEM_HEIGHT)),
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

  const settleBasicMonthPickerYear = (offsetY: number, animated = true) => {
    const index = getSnappedPickerIndex(offsetY, pickerYears.length);

    updateBasicMonthPickerYear(index);
    monthPickerYearIgnoreNextScrollRef.current = true;

    requestAnimationFrame(() => {
      scrollBasicPickerToIndex(monthPickerYearListRef, index, animated);
      setTimeout(() => {
        monthPickerYearIgnoreNextScrollRef.current = false;
      }, 100);
    });
  };

  const settleBasicMonthPickerMonth = (offsetY: number, animated = true) => {
    const index = getSnappedPickerIndex(offsetY, pickerMonths.length);

    updateBasicMonthPickerMonth(index);
    monthPickerMonthIgnoreNextScrollRef.current = true;

    requestAnimationFrame(() => {
      scrollBasicPickerToIndex(monthPickerMonthListRef, index, animated);
      setTimeout(() => {
        monthPickerMonthIgnoreNextScrollRef.current = false;
      }, 100);
    });
  };

  const scheduleBasicMonthPickerYearSettle = (offsetY: number) => {
    if (monthPickerYearSettleTimerRef.current) {
      clearTimeout(monthPickerYearSettleTimerRef.current);
    }

    monthPickerYearSettleTimerRef.current = setTimeout(() => {
      if (
        !monthPickerYearMomentumRef.current &&
        !monthPickerYearIgnoreNextScrollRef.current
      ) {
        settleBasicMonthPickerYear(offsetY);
      }
    }, 260);
  };

  const scheduleBasicMonthPickerMonthSettle = (offsetY: number) => {
    if (monthPickerMonthSettleTimerRef.current) {
      clearTimeout(monthPickerMonthSettleTimerRef.current);
    }

    monthPickerMonthSettleTimerRef.current = setTimeout(() => {
      if (
        !monthPickerMonthMomentumRef.current &&
        !monthPickerMonthIgnoreNextScrollRef.current
      ) {
        settleBasicMonthPickerMonth(offsetY);
      }
    }, 260);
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

  const progressPromiseDetail =
    activeProgressPromise === "team"
      ? {
          title: "프방 팀 회의",
          subtitle: "민준님이 제안한 약속이에요.",
          date: "5.21 (수) 오후 3:00",
          place: "온라인",
          acceptedNames: ["김민준", "박서연", "김지후 (나)"],
          waitingName: "최예은",
        }
      : {
          title: "저녁 약속",
          subtitle: "김민준, 박서연 외 2명",
          date: "5.17 (토) 오후 6:00",
          place: "여의도 한강공원",
          acceptedNames: ["김민준", "박서연", "김지후 (나)"],
          waitingName: "최예은",
        };

  return (
    <View style={styles.container} {...mainSwipeResponder.panHandlers}>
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
            windowSize={7}
            removeClippedSubviews={true}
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
            <Text style={styles.promiseLogoText}>gatti</Text>
            <Text style={styles.promiseTopTitle}>약속</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.promiseBellButton}
            >
              <Text style={styles.promiseBellText}>♧</Text>
            </TouchableOpacity>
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
                onPress={openAddEventModal}
              >
                <Text style={styles.promiseCreateButtonText}>
                  ＋ 새 약속 잡기
                </Text>
              </TouchableOpacity>

              <View style={styles.promiseSimpleSummaryCard}>
                <View style={styles.promiseSimpleSummaryTopRow}>
                  <Text style={styles.promiseSimpleSummaryTitle}>
                    지금 처리할 약속
                  </Text>
                  <Text style={styles.promiseSimpleSummaryBadge}>
                    {(teamMeetingFlowStatus === "needsResponse" ? 1 : 0) +
                      (workoutPromiseStatus === "changeRequested" ? 1 : 0)}개
                  </Text>
                </View>
                <View style={styles.promiseSimpleSummaryChipRow}>
                  {teamMeetingFlowStatus === "needsResponse" && (
                    <Text style={styles.promiseSimpleChipYellow}>
                      응답 필요 1
                    </Text>
                  )}
                  {workoutPromiseStatus === "changeRequested" && (
                    <Text style={styles.promiseSimpleChipOrange}>
                      변경 요청 1
                    </Text>
                  )}
                </View>
              </View>

              <View
                style={[styles.promiseFeedCard, styles.promiseCoordinationCard]}
              >
                <View style={styles.promiseCardBodyRow}>
                  <View style={styles.promiseAvatarGroupLarge}>
                    <Text style={styles.promiseAvatarEmoji}>👥</Text>
                    <View style={styles.promiseAvatarBadge}>
                      <Text style={styles.promiseAvatarBadgeText}>+2</Text>
                    </View>
                  </View>

                  <View style={styles.promiseCardMainContent}>
                    <Text style={styles.promiseStateSectionTitleBlue}>
                      조율 중
                    </Text>
                    <Text style={styles.promiseCardTitle}>
                      저녁 약속
                    </Text>
                    <Text style={styles.promiseCardSubtitle}>
                      김민준, 박서연 외 2명
                    </Text>
                    <Text style={styles.promiseCardMetaBlue}>
                      3/4명 응답 완료
                    </Text>
                  </View>

                  <View style={styles.promiseProgressArea}>
                    <View style={[styles.promiseProgressCircle, styles.promiseProgressCircle75]}>
                      <Text style={styles.promiseProgressText}>75%</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.promiseNextStepRow}>
                  <Text style={styles.promiseNextStepIcon}>➜</Text>
                  <Text style={styles.promiseNextStepText}>
                    1명만 더 응답하면 확정 가능
                  </Text>
                </View>

                <View style={styles.promiseActionRow}>
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.promiseSecondaryButton}
                    onPress={() => switchBottomTab("message", true)}
                  >
                    <Text style={styles.promiseSecondaryButtonText}>
                      ◯ 메세지
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.promisePrimaryButtonBlue}
                    onPress={() => {
                      setActiveProgressPromise("dinner");
                      setActivePromiseScreen("progress");
                    }}
                  >
                    <Text style={styles.promisePrimaryButtonText}>
                      진행 상황 보기
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {teamMeetingFlowStatus === "needsResponse" ? (
                <View style={styles.promiseFeedCard}>
                  <View style={styles.promiseCardBodyRow}>
                    <View style={styles.promiseAvatarGroup}>
                      <Text style={styles.promiseAvatarEmoji}>팀</Text>
                    </View>

                    <View style={styles.promiseCardMainContent}>
                      <Text style={styles.promiseStateSectionTitleYellow}>
                        내 응답 필요
                      </Text>
                      <Text style={styles.promiseCardTitle}>프방 팀 회의</Text>
                      <Text style={styles.promiseCardSubtitle}>
                        민준님이 약속을 제안했어요
                      </Text>
                      <Text style={styles.promiseCardMetaYellow}>
                        5.21 (수) 오후 3:00 · 온라인
                      </Text>
                    </View>

                    <View style={styles.promiseRightStack}>
                      <Text style={styles.promiseStatusChipYellow}>
                        내 응답 필요
                      </Text>
                    </View>
                  </View>

                  <View style={styles.promiseActionRow}>
                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promiseSecondaryButton}
                      onPress={() => switchBottomTab("message", true)}
                    >
                      <Text style={styles.promiseSecondaryButtonText}>
                        ◯ 메세지
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promisePrimaryButtonYellow}
                      onPress={() => {
                        setPromiseResponseStatus("pending");
                        setActivePromiseScreen("respond");
                      }}
                    >
                      <Text style={styles.promisePrimaryButtonText}>
                        응답하기
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : teamMeetingFlowStatus === "coordinating" ? (
                <View style={[styles.promiseFeedCard, styles.promiseCoordinationCard]}>
                  <View style={styles.promiseCardBodyRow}>
                    <View style={styles.promiseAvatarGroup}>
                      <Text style={styles.promiseAvatarEmoji}>팀</Text>
                    </View>

                    <View style={styles.promiseCardMainContent}>
                      <Text style={styles.promiseStateSectionTitleBlue}>
                        조율 중
                      </Text>
                      <Text style={styles.promiseCardTitle}>프방 팀 회의</Text>
                      <Text style={styles.promiseCardSubtitle}>
                        내 응답 완료 · 남은 참여자 응답 대기
                      </Text>
                      <Text style={styles.promiseCardMetaBlue}>
                        3/4명 응답 완료
                      </Text>
                    </View>

                    <View style={styles.promiseProgressArea}>
                      <View style={[styles.promiseProgressCircle, styles.promiseProgressCircle75]}>
                        <Text style={styles.promiseProgressText}>75%</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.promiseNextStepRow}>
                    <Text style={styles.promiseNextStepIcon}>➜</Text>
                    <Text style={styles.promiseNextStepText}>
                      1명만 더 응답하면 확정 가능
                    </Text>
                  </View>

                  <View style={styles.promiseActionRow}>
                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promiseSecondaryButton}
                      onPress={() => switchBottomTab("message", true)}
                    >
                      <Text style={styles.promiseSecondaryButtonText}>
                        ◯ 메세지
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promisePrimaryButtonBlue}
                      onPress={() => {
                        setActiveProgressPromise("team");
                        setActivePromiseScreen("progress");
                      }}
                    >
                      <Text style={styles.promisePrimaryButtonText}>
                        진행 상황 보기
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              {workoutPromiseStatus === "changeRequested" ? (
                <View style={styles.promiseFeedCard}>
                  <View style={styles.promiseCardBodyRow}>
                    <View style={styles.promiseAvatarSingle}>
                      <Text style={styles.promiseAvatarEmoji}>동</Text>
                    </View>

                    <View style={styles.promiseCardMainContent}>
                      <Text style={styles.promiseStateSectionTitleOrange}>
                        변경 요청
                      </Text>
                      <Text style={styles.promiseCardTitle}>운동 약속</Text>
                      <Text style={styles.promiseCardSubtitle}>
                        서연님이 시간을 변경 요청했어요
                      </Text>
                      <Text style={styles.promiseCardMetaOrange}>
                        5.18 (일) 오후 1:00 · 한강공원
                      </Text>
                    </View>

                    <Text style={styles.promiseStatusChipOrange}>변경 요청</Text>
                  </View>

                  <View style={styles.promiseActionRow}>
                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promiseSecondaryButton}
                      onPress={() => switchBottomTab("message", true)}
                    >
                      <Text style={styles.promiseSecondaryButtonText}>
                        ◯ 메세지
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promisePrimaryButtonOrange}
                      onPress={() => {
                        setChangeResponseStatus("pending");
                        setActivePromiseScreen("change");
                      }}
                    >
                      <Text style={styles.promisePrimaryButtonText}>
                        변경 요청 보기
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              {workoutPromiseStatus === "confirmed" && (
                <View
                  style={[
                    styles.promiseFeedCard,
                    styles.promiseConfirmedCompactCard,
                  ]}
                >
                  <View style={styles.promiseCompactLeft}>
                    <View style={styles.promiseAvatarGroupSmall}>
                      <Text style={styles.promiseAvatarEmojiSmall}>✓</Text>
                    </View>
                    <View style={styles.promiseCompactTextBlock}>
                      <Text style={styles.promiseStateSectionTitleGreen}>
                        확정된 약속
                      </Text>
                      <Text style={styles.promiseCompactTitle}>운동 약속</Text>
                      <Text style={styles.promiseCardSubtitle}>
                        5.18 (일) 오후 1:00 · 한강공원
                      </Text>
                    </View>
                  </View>

                  <View style={styles.promiseCompactRight}>
                    <Text style={styles.promiseStatusChipGreen}>확정</Text>
                    <View style={styles.promiseCompactButtonRow}>
                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.promiseCompactSecondaryButton}
                        onPress={() => switchBottomTab("message", true)}
                      >
                        <Text style={styles.promiseCompactSecondaryButtonText}>
                          메세지
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.promiseCompactPrimaryButton}
                        onPress={() => {
                          setConfirmedPromiseKind("change");
                          setActivePromiseScreen("confirmed");
                        }}
                      >
                        <Text style={styles.promiseCompactPrimaryButtonText}>
                          상세 보기
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}

              <View
                style={[
                  styles.promiseFeedCard,
                  styles.promiseConfirmedCompactCard,
                ]}
              >
                <View style={styles.promiseCompactLeft}>
                  <View style={styles.promiseAvatarGroupSmall}>
                    <Text style={styles.promiseAvatarEmojiSmall}>✓</Text>
                  </View>
                  <View style={styles.promiseCompactTextBlock}>
                    <Text style={styles.promiseStateSectionTitleGreen}>
                      확정된 약속
                    </Text>
                    <Text style={styles.promiseCompactTitle}>
                      카페 공부 약속
                    </Text>
                    <Text style={styles.promiseCardSubtitle}>
                      5.16 (금) 오후 4:00 · 샤로수길
                    </Text>
                  </View>
                </View>

                <View style={styles.promiseCompactRight}>
                  <Text style={styles.promiseStatusChipGreen}>확정</Text>
                  <View style={styles.promiseCompactButtonRow}>
                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promiseCompactSecondaryButton}
                      onPress={() => switchBottomTab("message", true)}
                    >
                      <Text style={styles.promiseCompactSecondaryButtonText}>
                        메세지
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.86}
                      style={styles.promiseCompactPrimaryButton}
                      onPress={() => {
                        setConfirmedPromiseKind("cafe");
                        setActivePromiseScreen("confirmed");
                      }}
                    >
                      <Text style={styles.promiseCompactPrimaryButtonText}>
                        상세 보기
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={styles.promiseCancelledSection}>
                <View style={styles.promiseCancelledHeader}>
                  <Text style={styles.promiseCancelledHeaderText}>
                    취소된 약속
                  </Text>
                  <Text style={styles.promiseCancelledChevron}>⌄</Text>
                </View>

                <View style={styles.promiseCancelledRow}>
                  <View style={styles.promiseCancelledAvatar}>
                    <Text style={styles.promiseCancelledAvatarText}>술</Text>
                  </View>
                  <Text style={styles.promiseCancelledTitle}>술약속</Text>
                  <Text style={styles.promiseCancelledBadge}>취소</Text>
                  <Text style={styles.promiseCancelledPlace}>
                    5.10 (토) 오후 8:00 · 강남
                  </Text>

                </View>
              </View>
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
                <View style={[styles.promiseBigProgressCircle, styles.promiseBigProgressCircle75]}>
                  <Text style={styles.promiseBigProgressText}>75%</Text>
                  <Text style={styles.promiseBigProgressSubText}>3/4명</Text>
                </View>
                <Text style={styles.promiseDetailMainText}>
                  1명만 더 응답하면 확정 가능해요.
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
                  onPress={() => setPromiseResponseStatus("declined")}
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
                  onPress={() => setChangeResponseStatus("declined")}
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
                onPress={() => setActivePromiseScreen("list")}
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
          <View style={styles.simpleTopBar}>
            <Text style={styles.simpleTopBarTitle}>메세지</Text>
          </View>

          <ScrollView
            style={styles.subTabScroll}
            contentContainerStyle={styles.subTabScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.messageAssistantCard}>
              <Text style={styles.messageAssistantTitle}>
                약속 대화는 Gatti가 정리해요
              </Text>
              <Text style={styles.messageAssistantSubtitle}>
                대화 속 제안 시간, 응답 필요 여부, 확정된 약속을 자동으로 모아
                보여주는 구조예요.
              </Text>
            </View>

            <View style={styles.messageSearchBox}>
              <Text style={styles.messageSearchPlaceholder}>
                이름, 약속, 장소 검색
              </Text>
            </View>

            <View style={styles.messageFilterRow}>
              {["전체", "내 응답 필요", "조율 중", "확정"].map(
                (filter, index) => (
                  <TouchableOpacity
                    key={filter}
                    activeOpacity={0.85}
                    style={[
                      styles.messageFilterChip,
                      index === 0 && styles.messageFilterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.messageFilterText,
                        index === 0 && styles.messageFilterTextActive,
                      ]}
                    >
                      {filter}
                    </Text>
                  </TouchableOpacity>
                ),
              )}
            </View>

            <View style={styles.messageListCard}>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.messageThreadRow}
              >
                <View style={styles.messageThreadAvatar}>
                  <Text style={styles.messageThreadAvatarText}>민</Text>
                </View>
                <View style={styles.messageThreadContent}>
                  <View style={styles.messageThreadTopRow}>
                    <Text style={styles.messageThreadName}>김민준</Text>
                    <Text style={styles.messageThreadTime}>방금</Text>
                  </View>
                  <Text style={styles.messageThreadStatus}>
                    밥 약속 조율 중 · 내 선택 필요
                  </Text>
                  <Text style={styles.messageThreadPreview}>
                    Gatti가 가능한 시간 3개를 찾았어요.
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.messageThreadDivider} />

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.messageThreadRow}
              >
                <View style={styles.messageThreadAvatar}>
                  <Text style={styles.messageThreadAvatarText}>프</Text>
                </View>
                <View style={styles.messageThreadContent}>
                  <View style={styles.messageThreadTopRow}>
                    <Text style={styles.messageThreadName}>프방 팀</Text>
                    <Text style={styles.messageThreadTime}>12:40</Text>
                  </View>
                  <Text style={styles.messageThreadStatus}>
                    회의 확정 · 오늘 18:00
                  </Text>
                  <Text style={styles.messageThreadPreview}>
                    장소만 정하면 홈 캘린더에 바로 반영돼요.
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.messageThreadDivider} />

              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.messageThreadRow}
              >
                <View style={styles.messageThreadAvatar}>
                  <Text style={styles.messageThreadAvatarText}>서</Text>
                </View>
                <View style={styles.messageThreadContent}>
                  <View style={styles.messageThreadTopRow}>
                    <Text style={styles.messageThreadName}>박서연</Text>
                    <Text style={styles.messageThreadTime}>어제</Text>
                  </View>
                  <Text style={styles.messageThreadStatus}>
                    상대 응답 대기 중
                  </Text>
                  <Text style={styles.messageThreadPreview}>
                    이번 주 카페 약속을 제안했어요.
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.aiReplyCard}>
              <Text style={styles.aiReplyTitle}>AI 추천 답장</Text>
              <View style={styles.aiReplyBubble}>
                <Text style={styles.aiReplyText}>
                  “나 목요일 6시랑 금요일 7시 가능해!”
                </Text>
              </View>
              <View style={styles.aiReplyActionRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.aiReplyActionButton}
                >
                  <Text style={styles.aiReplyActionText}>복사</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.aiReplyActionButtonActive}
                >
                  <Text style={styles.aiReplyActionTextActive}>보내기</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>

        <View style={[styles.tabPage, { width: screenWidth }]}>
          <View style={styles.simpleTopBar}>
            <Text style={styles.simpleTopBarTitle}>프로필</Text>
          </View>

          <ScrollView
            style={styles.subTabScroll}
            contentContainerStyle={styles.subTabScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.profileCard}>
              <View style={styles.profileImageRing}>
                <Image
                  source={require("../../assets/images/Sample_User_Icon.png")}
                  style={styles.profileImageLarge}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.profileName}>gatti 사용자</Text>
              <Text style={styles.profileSubtitle}>
                이번 주 저녁 약속 가능성이 높아요.
              </Text>

              <View style={styles.profilePublicPreview}>
                <Text style={styles.profilePublicPreviewText}>
                  친구에게 보이는 내 페이지 미리보기
                </Text>
              </View>
            </View>

            <View style={styles.profileStatsRow}>
              <View style={styles.profileStatCard}>
                <Text style={styles.profileStatNumber}>8</Text>
                <Text style={styles.profileStatLabel}>이번 주 약속</Text>
              </View>

              <View style={styles.profileStatCard}>
                <Text style={styles.profileStatNumber}>72%</Text>
                <Text style={styles.profileStatLabel}>응답률</Text>
              </View>

              <View style={styles.profileStatCard}>
                <Text style={styles.profileStatNumber}>4</Text>
                <Text style={styles.profileStatLabel}>친한 친구</Text>
              </View>
            </View>

            <View style={styles.subSectionCard}>
              <View style={styles.subSectionHeader}>
                <Text style={styles.subSectionTitle}>내 기본 가능 시간</Text>
                <Text style={styles.subSectionCount}>편집</Text>
              </View>

              <View style={styles.availableTimeRow}>
                <Text style={styles.availableTimeDay}>평일</Text>
                <Text style={styles.availableTimeValue}>18:00 이후</Text>
              </View>

              <View style={styles.availableTimeRow}>
                <Text style={styles.availableTimeDay}>토요일</Text>
                <Text style={styles.availableTimeValue}>오후 가능</Text>
              </View>

              <View style={styles.availableTimeRow}>
                <Text style={styles.availableTimeDay}>일요일</Text>
                <Text style={styles.availableTimeValue}>저녁 가능</Text>
              </View>
            </View>

            <View style={styles.subSectionCard}>
              <Text style={styles.subSectionTitle}>약속 선호</Text>

              <View style={styles.preferenceChipRow}>
                {["밥", "카페", "운동", "회의", "서울대입구", "강남"].map(
                  (preference) => (
                    <View key={preference} style={styles.preferenceChip}>
                      <Text style={styles.preferenceChipText}>
                        {preference}
                      </Text>
                    </View>
                  ),
                )}
              </View>
            </View>

            <View style={styles.subSectionCard}>
              <Text style={styles.subSectionTitle}>공개 범위 색상</Text>
              {visibilityOptions.map((option) => (
                <View key={option} style={styles.visibilityLegendRow}>
                  <View
                    style={[
                      styles.visibilityLegendDot,
                      { backgroundColor: visibilityBackgroundMap[option] },
                    ]}
                  />
                  <View style={styles.visibilityLegendContent}>
                    <Text style={styles.visibilityLegendText}>{option}</Text>
                    <Text style={styles.visibilityLegendSubText}>
                      {option === "전체공개"
                        ? "바쁨/한가함만 보여줘요"
                        : option === "팔로워"
                          ? "가능한 시간대를 보여줘요"
                          : option === "맞팔로워"
                            ? "일정 제목 일부를 보여줘요"
                            : "상세 일정을 보여줘요"}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.profileSyncButton}
              activeOpacity={0.85}
              onPress={loadAppleCalendarEvents}
            >
              <Text style={styles.profileSyncButtonText}>
                Apple 캘린더 다시 불러오기
              </Text>
            </TouchableOpacity>
          </ScrollView>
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
            scrollEnabled={true}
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
              <FlatList
                ref={monthPickerYearListRef}
                data={pickerYears}
                keyExtractor={(item) => item.toString()}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled={true}
                snapToInterval={PICKER_ITEM_HEIGHT}
                decelerationRate="fast"
                disableIntervalMomentum={false}
                initialScrollIndex={pickerYearIndex}
                getItemLayout={(
                  _data: ArrayLike<number> | null | undefined,
                  index: number,
                ) => ({
                  length: PICKER_ITEM_HEIGHT,
                  offset: PICKER_ITEM_HEIGHT * index,
                  index,
                })}
                contentContainerStyle={styles.pickerListContent}
                onMomentumScrollBegin={() => {
                  monthPickerYearMomentumRef.current = true;
                  if (monthPickerYearSettleTimerRef.current) {
                    clearTimeout(monthPickerYearSettleTimerRef.current);
                  }
                }}
                onMomentumScrollEnd={(
                  e: NativeSyntheticEvent<NativeScrollEvent>,
                ) => {
                  monthPickerYearMomentumRef.current = false;
                  if (!monthPickerYearIgnoreNextScrollRef.current) {
                    settleBasicMonthPickerYear(e.nativeEvent.contentOffset.y);
                  }
                }}
                onScrollEndDrag={(
                  e: NativeSyntheticEvent<NativeScrollEvent>,
                ) => {
                  scheduleBasicMonthPickerYearSettle(
                    e.nativeEvent.contentOffset.y,
                  );
                }}
                scrollEventThrottle={16}
                renderItem={({ item }: ListRenderItemInfo<number>) => (
                  <View style={styles.pickerItem}>
                    <Text
                      style={[
                        styles.pickerItemText,
                        item === pickerYear && styles.pickerSelectedText,
                      ]}
                    >
                      {item}년
                    </Text>
                  </View>
                )}
              />

              <FlatList
                ref={monthPickerMonthListRef}
                data={pickerMonths}
                keyExtractor={(item) => item.toString()}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled={true}
                snapToInterval={PICKER_ITEM_HEIGHT}
                decelerationRate="fast"
                disableIntervalMomentum={false}
                initialScrollIndex={pickerMonthIndex}
                getItemLayout={(
                  _data: ArrayLike<number> | null | undefined,
                  index: number,
                ) => ({
                  length: PICKER_ITEM_HEIGHT,
                  offset: PICKER_ITEM_HEIGHT * index,
                  index,
                })}
                contentContainerStyle={styles.pickerListContent}
                onMomentumScrollBegin={() => {
                  monthPickerMonthMomentumRef.current = true;
                  if (monthPickerMonthSettleTimerRef.current) {
                    clearTimeout(monthPickerMonthSettleTimerRef.current);
                  }
                }}
                onMomentumScrollEnd={(
                  e: NativeSyntheticEvent<NativeScrollEvent>,
                ) => {
                  monthPickerMonthMomentumRef.current = false;
                  if (!monthPickerMonthIgnoreNextScrollRef.current) {
                    settleBasicMonthPickerMonth(e.nativeEvent.contentOffset.y);
                  }
                }}
                onScrollEndDrag={(
                  e: NativeSyntheticEvent<NativeScrollEvent>,
                ) => {
                  scheduleBasicMonthPickerMonthSettle(
                    e.nativeEvent.contentOffset.y,
                  );
                }}
                scrollEventThrottle={16}
                renderItem={({ item }: ListRenderItemInfo<number>) => (
                  <View style={styles.pickerItem}>
                    <Text
                      style={[
                        styles.pickerItemText,
                        item === pickerMonth && styles.pickerSelectedText,
                      ]}
                    >
                      {item + 1}월
                    </Text>
                  </View>
                )}
              />

              <View pointerEvents="none" style={styles.pickerCenterLine} />
            </View>
          </Animated.View>
        </View>
      )}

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 1,
    backgroundColor: "#050505",
    paddingTop: 60,
    paddingBottom: 92,
    overflow: "hidden",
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
  },
  bottomTabIcon: {
    width: 50,
    height: 50,
    opacity: 0.35,
  },
  bottomTabIconActive: {
    opacity: 1,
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
    zIndex: -1,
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
    zIndex: -1,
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
    zIndex: -1,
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
    fontWeight: "850",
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
    backgroundColor: "#fff",
    borderColor: "#fff",
  },
  messageFilterText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 12,
    fontWeight: "800",
  },
  messageFilterTextActive: {
    color: "#050505",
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
    fontWeight: "850",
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
  promiseTopHeader: {
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginBottom: 8,
  },
  promiseLogoText: {
    position: "absolute",
    left: 18,
    color: "#fff",
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: -1.2,
  },
  promiseTopTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900",
  },
  promiseBellButton: {
    position: "absolute",
    right: 18,
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  promiseBellText: {
    color: "#fff",
    fontSize: 25,
    fontWeight: "600",
    transform: [{ rotate: "180deg" }],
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
  promiseFeedCard: {
    borderRadius: 22,
    backgroundColor: "#111214",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
    padding: 14,
    marginBottom: 10,
    overflow: "hidden",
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
  promiseProgressCircle75: {
    borderTopColor: "#5f65ff",
    borderRightColor: "#5f65ff",
    borderBottomColor: "#5f65ff",
    borderLeftColor: "rgba(95,101,255,0.22)",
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
  promiseBigProgressCircle75: {
    borderTopColor: "#6b58ff",
    borderRightColor: "#6b58ff",
    borderBottomColor: "#6b58ff",
    borderLeftColor: "rgba(107,88,255,0.22)",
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

});
