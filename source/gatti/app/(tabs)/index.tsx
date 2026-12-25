import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  Animated,
} from 'react-native';

import type {
  NativeSyntheticEvent,
  NativeScrollEvent,
  LayoutChangeEvent,
  ListRenderItemInfo,
} from 'react-native';

const days = ['일', '월', '화', '수', '목', '금', '토'];
const RANGE = 5200;
const CENTER_INDEX = Math.floor(RANGE / 2);
const INITIAL_INDEX = CENTER_INDEX - 3;

const PICKER_ITEM_HEIGHT = 44;
const YEAR_RANGE = 101;
const CENTER_YEAR_INDEX = Math.floor(YEAR_RANGE / 2);

const TIME_SEGMENT_HEIGHT = 46;
const EVENT_ROW_HEIGHT = 72;
const WEEK_HEIGHT = 100;



type DateItem = {
  year: number;
  month: number;
  date: number;
};

function getBaseSunday() {
  const today = new Date();

  return new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - today.getDay()
  );
}

function getWeekDates(offset: number): DateItem[] {
  const baseSunday = getBaseSunday();

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      baseSunday.getFullYear(),
      baseSunday.getMonth(),
      baseSunday.getDate() + offset * 7 + i
    );

    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      date: d.getDate(),
    };
  });
}

function makeDateKey(year: number, month: number, date: number) {
  return `${year}-${month}-${date}`;
}

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function getEventRange(time: string) {
  const [start, end] = time.split('~');

  return {
    start,
    end,
    startMin: timeToMinutes(start),
    endMin: timeToMinutes(end),
  };
}

function getTimelinePoints(events: { time: string; title: string }[]) {
  return Array.from(
    new Set(
      events.flatMap((event) => {
        const range = getEventRange(event.time);
        return [range.startMin, range.endMin];
      })
    )
  ).sort((a, b) => a - b);
}

function minutesToTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function HomeScreen() {
  useEffect(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({
        index: INITIAL_INDEX,
        animated: true,
      });
    }, 0);
  }, []);
  const today = new Date();
  const flatListRef = useRef<FlatList<number>>(null);
  const isInitialMount = useRef(true);
  const weekOffsets = useMemo(
    () => Array.from({ length: RANGE }, (_, i) => i - CENTER_INDEX),
    []
  );

  const [listHeight, setListHeight] = useState(0);

  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);

const pickerYears = useMemo(
  () =>
    Array.from(
      { length: YEAR_RANGE },
      (_, i) => today.getFullYear() - CENTER_YEAR_INDEX + i
    ),
  []
);

const pickerMonths = useMemo(
  () => Array.from({ length: 12 }, (_, i) => i),
  []
);


  const [visibleMonth, setVisibleMonth] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });

  const [pickerYear, setPickerYear] = useState(visibleMonth.year);
  const [pickerMonth, setPickerMonth] = useState(visibleMonth.month);
  
  const pickerYearRef = useRef(pickerYear);
  const pickerMonthRef = useRef(pickerMonth);
  const visibleMonthKeyRef = useRef(
    `${today.getFullYear()}-${today.getMonth()}`
  );

  const scrollOffsetRef = useRef(0);

  const [selected, setSelected] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
    date: today.getDate(),
  });

  const [openDateKey, setOpenDateKey] = useState<string | null>(null);
  const eventAnim = useRef(new Animated.Value(0)).current;
  const calendarExtraData = useMemo(
    () => ({ visibleMonth, selected, openDateKey }),
    [visibleMonth, selected, openDateKey]
  );
  const yesterday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1
  );

  const [events] = useState<Record<string, { time: string; title: string }[]>>({
    [makeDateKey(
      yesterday.getFullYear(),
      yesterday.getMonth(),
      yesterday.getDate()
    )]: [
      {
        time: '16:00~17:00',
        title: '기회실 과제',
      },
      {
        time: '16:00~18:10',
        title: '기회실 미팅',
      },
      {
        time: '16:30~17:30',
        title: '헬스장',
      },
      {
        time: '18:00~19:00',
        title: '프방 프젝 회의',
      },
    ],
  });
  const getOpenWeekExtraHeight = () => {
    if (openDateKey === null) return 0;
  
    const selectedEvents = [...(events[openDateKey] ?? [])].sort(
      (a, b) =>
        getEventRange(a.time).startMin - getEventRange(b.time).startMin
    );
  
    if (selectedEvents.length === 0) {
      return EVENT_ROW_HEIGHT + 24;
    }
  
    const timelinePoints = getTimelinePoints(selectedEvents);
  
    return timelinePoints.length * TIME_SEGMENT_HEIGHT + TIME_SEGMENT_HEIGHT / 2 + 24;
  };
  
  const openWeekIndex = useMemo(() => {
    if (openDateKey === null) return -1;
  
    return weekOffsets.findIndex((offset) =>
      getWeekDates(offset).some(
        (day) => makeDateKey(day.year, day.month, day.date) === openDateKey
      )
    );
  }, [openDateKey, weekOffsets]);
  const updateVisibleMonth = (offsetY: number) => {
    if (listHeight === 0) return;
  
    const currentOpenWeekIndex = openWeekIndex;
    const openExtraHeight = getOpenWeekExtraHeight();
  
    let centerY = offsetY + listHeight * 0.35;
  
    if (currentOpenWeekIndex !== -1) {
      const openWeekBottom =
        (currentOpenWeekIndex + 1) * WEEK_HEIGHT + openExtraHeight;
  
      if (centerY > openWeekBottom) {
        centerY -= openExtraHeight;
      }
    }
  
    const index = Math.max(
      0,
      Math.min(
        weekOffsets.length - 1,
        Math.round(centerY / WEEK_HEIGHT)
      )
    );
  
    const week = getWeekDates(weekOffsets[index]);
  
    const monthCount: Record<string, number> = {};
  
    week.forEach((day) => {
      const key = `${day.year}-${day.month}`;
      monthCount[key] = (monthCount[key] || 0) + 1;
    });
  
    let bestKey = visibleMonthKeyRef.current;
    let maxCount = 0;
  
    Object.entries(monthCount).forEach(([key, count]) => {
      if (count > maxCount) {
        bestKey = key;
        maxCount = count;
      }
    });
  
    if (bestKey !== visibleMonthKeyRef.current) {
      visibleMonthKeyRef.current = bestKey;
  
      const [year, month] = bestKey.split('-').map(Number);
  
      setVisibleMonth({
        year,
        month,
      });
    }
  };

  const scrollToMonth = (year: number, month: number) => {
    const targetIndex = weekOffsets.findIndex((offset) => {
      const week = getWeekDates(offset);
  
      return week.some((day) => day.year === year && day.month === month);
    });
  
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
  };


  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.topRow}>
          <Image
            source={require('../../assets/images/gatti_small_logo_black.png')}
            style={styles.logo}
            resizeMode="contain"
          />

<TouchableOpacity onPress={() => setIsMonthPickerOpen(true)}>
<TouchableOpacity
  onPress={() => {
    setPickerYear(visibleMonth.year);
    setPickerMonth(visibleMonth.month);
    setIsMonthPickerOpen(true);
  }}
>
  <Text style={styles.topMonth}>
    {visibleMonth.year}년 {visibleMonth.month + 1}월
  </Text>
</TouchableOpacity>
</TouchableOpacity>

          <View style={styles.profileArea}>
            <Text style={styles.nickname}>행님</Text>

            <View style={styles.profileImage}>
              <Image
                source={require('../../assets/images/Sample_User_Icon.png')}
                style={styles.profileInnerImage}
              />
            </View>
          </View>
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
        extraData={calendarExtraData}
        keyExtractor={(item) => item.toString()}
        showsVerticalScrollIndicator={false}
        onLayout={(e: LayoutChangeEvent) => {
          setListHeight(e.nativeEvent.layout.height);
        }}
        getItemLayout={(_data: ArrayLike<number> | null | undefined, index: number) => ({
          length: WEEK_HEIGHT,
          offset: WEEK_HEIGHT * index,
          index,
        })}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const offsetY = e.nativeEvent.contentOffset.y;
          scrollOffsetRef.current = offsetY;
          updateVisibleMonth(offsetY);
        }}
        scrollEventThrottle={16}
        renderItem={({ item, index }: ListRenderItemInfo<number>) => {
          const week = getWeekDates(item);

          const weekHasOpenDate =
            openDateKey !== null &&
            week.some(
              (day) => makeDateKey(day.year, day.month, day.date) === openDateKey
            );

          const selectedEvents = openDateKey
            ? [...(events[openDateKey] ?? [])].sort(
                (a, b) =>
                  getEventRange(a.time).startMin -
                  getEventRange(b.time).startMin
              )
            : [];

          const timelinePoints = getTimelinePoints(selectedEvents);
          const eventTableHeight = timelinePoints.length * TIME_SEGMENT_HEIGHT;

          return (
            <View>
              <View style={styles.dateGrid}>
                {week.map((day) => {
                  const dateKey = makeDateKey(day.year, day.month, day.date);
                  const dayEvents = events[dateKey] ?? [];
                  const isVisibleMonth =
                    day.year === visibleMonth.year &&
                    day.month === visibleMonth.month;

                  const isToday =
                    day.year === today.getFullYear() &&
                    day.month === today.getMonth() &&
                    day.date === today.getDate();

                  const isSelected =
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

                        if (isOpen) {
                          Animated.timing(eventAnim, {
                            toValue: 0,
                            duration: 220,
                            useNativeDriver: false,
                          }).start(() => {
                            setOpenDateKey(null);
                          });

                          return;
                        }

                        if (openDateKey !== null) {
                          Animated.timing(eventAnim, {
                            toValue: 0,
                            duration: 180,
                            useNativeDriver: false,
                          }).start(() => {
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
                          });

                          return;
                        }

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

  {/* 🔥 일정 영역 */}
  <View style={styles.dayEventPreview}>
    {dayEvents.slice(0, 4).map((event, index) => (
  <View key={index} style={styles.dayEventRow}>
    <View style={styles.eventBar} />

    <Text
      style={styles.dayEventPreviewText}
      numberOfLines={1}
    >
      {event.title}
    </Text>
  </View>
))}
  </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {weekHasOpenDate && (
                <Animated.View
                  style={[
                    styles.eventTable,
                    {
                      maxHeight: eventAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [
                          0,
                          selectedEvents.length === 0
                            ? EVENT_ROW_HEIGHT
                            : timelinePoints.length * TIME_SEGMENT_HEIGHT +
                              TIME_SEGMENT_HEIGHT / 2,
                        ],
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
                      {selectedEvents.map((event, index) => {
  const range = getEventRange(event.time);

  const sameStartEvents = selectedEvents.filter((targetEvent) => {
    const targetRange = getEventRange(targetEvent.time);
    return targetRange.startMin === range.startMin;
  });

  const sameStartIndex = sameStartEvents.findIndex(
    (targetEvent) => targetEvent === event
  );

  const startIndex = timelinePoints.indexOf(range.startMin);
  const endIndex = timelinePoints.indexOf(range.endMin);

  const top =
    startIndex * TIME_SEGMENT_HEIGHT +
    TIME_SEGMENT_HEIGHT / 2;

  const height =
    Math.max(1, endIndex - startIndex) *
      TIME_SEGMENT_HEIGHT -
    4;

  const laneCount = sameStartEvents.length;
  const gap = 6;

  return (
    <View
  key={index}
  style={[
    styles.timeRangeBox,
    {
      top,
      height,
      left: `${(100 / laneCount) * sameStartIndex}%`,
      width: `${100 / laneCount}%`,
      marginLeft: sameStartIndex === 0 ? 0 : 3,
      marginRight: sameStartIndex === laneCount - 1 ? 0 : 3,
    },
  ]}
>
      <Text style={styles.timeRangeText}>
        {event.time}
      </Text>
      <Text style={styles.eventBlockText}>
        {event.title}
      </Text>
    </View>
  );
})}
                      </View>
                    </View>
                  )}

                  <View style={styles.eventTableBorder} />
                </Animated.View>
              )}
            </View>
          );
        }}
      />

      <View style={styles.selectedCard}>
        <Text style={styles.selectedTitle}>선택한 날짜</Text>

        <Text style={styles.selectedDate}>
          {`${selected.year}년 ${selected.month + 1}월 ${selected.date}일`}
        </Text>

        <Text style={styles.emptyText}>아직 등록된 약속이 없어요.</Text>
      </View>

      <TouchableOpacity style={styles.button}>
        <Text style={styles.buttonText}>+ 새 약속 만들기</Text>
      </TouchableOpacity>
      {isMonthPickerOpen && (
  <View style={styles.pickerOverlay}>
    <TouchableOpacity
      style={styles.pickerBackdrop}
      activeOpacity={1}
      onPress={() => setIsMonthPickerOpen(false)}
    />

    <View style={styles.iosPickerBox}>
      <View style={styles.pickerHeader}>
        <TouchableOpacity onPress={() => setIsMonthPickerOpen(false)}>
          <Text style={styles.pickerCancel}>취소</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            scrollToMonth(pickerYear, pickerMonth);
            setIsMonthPickerOpen(false);
          }}
        >
          <Text style={styles.pickerDone}>완료</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.pickerBody}>
        <FlatList
          data={pickerYears}
          keyExtractor={(item) => item.toString()}
          showsVerticalScrollIndicator={false}
          snapToInterval={PICKER_ITEM_HEIGHT}
          decelerationRate="fast"
          initialScrollIndex={CENTER_YEAR_INDEX}
          getItemLayout={(_data: ArrayLike<number> | null | undefined, index: number) => ({
            length: PICKER_ITEM_HEIGHT,
            offset: PICKER_ITEM_HEIGHT * index,
            index,
          })}
          contentContainerStyle={styles.pickerListContent}
          onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            const index = Math.round(
              e.nativeEvent.contentOffset.y / PICKER_ITEM_HEIGHT
            );

            const nextYear = pickerYears[index];
          
            if (nextYear !== undefined && nextYear !== pickerYearRef.current) {
              pickerYearRef.current = nextYear;
              setPickerYear(nextYear);
            }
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
          data={pickerMonths}
          keyExtractor={(item) => item.toString()}
          showsVerticalScrollIndicator={false}
          snapToInterval={PICKER_ITEM_HEIGHT}
          decelerationRate="fast"
          initialScrollIndex={visibleMonth.month}
          getItemLayout={(_data: ArrayLike<number> | null | undefined, index: number) => ({
            length: PICKER_ITEM_HEIGHT,
            offset: PICKER_ITEM_HEIGHT * index,
            index,
          })}
          contentContainerStyle={styles.pickerListContent}
          onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            const index = Math.round(
              e.nativeEvent.contentOffset.y / PICKER_ITEM_HEIGHT
            );

            const nextMonth = pickerMonths[index];
          
            if (nextMonth !== undefined && nextMonth !== pickerMonthRef.current) {
              pickerMonthRef.current = nextMonth;
              setPickerMonth(nextMonth);
            }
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
    </View>
  </View>
)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 1,
    backgroundColor: '#050505',
    paddingTop: 60,
  },
  topBar: {
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 16,
  },
  logo: {
    width: 90,
    height: 30,
    position: 'absolute',
    left: 10,
  },
  topMonth: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 4,
  },
  profileArea: {
    position: 'absolute',
    right: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },
  nickname: {
    color: '#fff',
    marginRight: 7,
    fontSize: 11,
  },
  profileImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fff',
    overflow: 'hidden',
  },
  profileInnerImage: {
    width: '140%',
    height: '140%',
    position: 'absolute',
    top: -4,
    left: -5.9,
  },
  monthPicker: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  
  monthItem: {
    width: '25%',
    paddingVertical: 10,
    alignItems: 'center',
  },
  
  monthItemText: {
    color: '#fff',
    fontSize: 14,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 0.5,
    borderBottomWidth: 0.5,
    borderBottomColor: '#333',
    paddingBottom: 6,
  },
  dayText: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '600',
    color: '#999',
  },
  dateGrid: {
    height: WEEK_HEIGHT,
    flexDirection: 'row',
  },
  dateBox: {
    width: `${100 / 7}%`,
    height: 72,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 6,
  },
  dateCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: {
    fontSize: 16,
    color: '#fff',
  },
  otherMonthText: {
    color: '#555',
  },
  todayBox: {
    borderWidth: 1,
    borderColor: '#fff',
  },
  todayText: {
    color: '#fff',
    fontWeight: '800',
  },
  selectedBox: {
    backgroundColor: '#fff',
  },
  selectedText: {
    color: '#000',
    fontWeight: '700',
  },
  eventTable: {
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  eventTableBorder: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    zIndex: 10,
    pointerEvents: 'none',
  },
  emptyEventRow: {
    height: EVENT_ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyEventText: {
    color: '#777',
    fontSize: 14,
  },
  timelineWrapper: {
    flexDirection: 'row',
    position: 'relative',
  },
  timelineColumn: {
    width: 70,
  },
  timeRow: {
    height: TIME_SEGMENT_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineTimeText: {
    color: '#aaa',
    fontSize: 12,
  },
  eventColumn: {
    flex: 1,
    position: 'relative',
    paddingLeft: 8,
    paddingRight: 12,
  },
  timeRangeBox: {
    position: 'absolute',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 6,
    zIndex: 2,
  },
  timeRangeText: {
    color: '#aaa',
    fontSize: 10,
    fontWeight: '500',
  },
  eventBlockText: {
    color: '#aaa',
    fontSize: 14,
    fontWeight: '500',
  },
  selectedCard: {
    marginTop: 12,
    backgroundColor: '#151515',
    borderRadius: 18,
    padding: 16,
  },
  selectedTitle: {
    fontSize: 14,
    color: '#888',
    marginBottom: 6,
  },
  selectedDate: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    color: '#fff',
  },
  emptyText: {
    color: '#888',
  },
  button: {
    marginTop: 12,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: '#000',
    fontWeight: '700',
    fontSize: 16,
  },
  pickerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  
  pickerBackdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  
  iosPickerBox: {
    backgroundColor: '#111',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 30,
    overflow: 'hidden',
  },
  
  pickerHeader: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  
  pickerCancel: {
    color: '#aaa',
    fontSize: 16,
  },
  
  pickerDone: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  
  pickerBody: {
    height: PICKER_ITEM_HEIGHT * 5,
    flexDirection: 'row',
    position: 'relative',
  },
  
  pickerListContent: {
    paddingVertical: PICKER_ITEM_HEIGHT * 2,
  },
  
  pickerItem: {
    height: PICKER_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  pickerItemText: {
    color: '#777',
    fontSize: 18,
  },
  
  pickerSelectedText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },
  
  pickerCenterLine: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: PICKER_ITEM_HEIGHT * 2,
    height: PICKER_ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  dayEventPreview: {
    marginTop: 2,
    width: '90%',
    alignItems: 'flex-start',
  },
  dayEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 1,
  },
  
  eventBar: {
    width: 2,
    height: 10,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.8)',
    marginRight: 4,
  },
  
  dayEventPreviewText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 8,
    lineHeight: 10,
    flexShrink: 1,
  },

  dateNumberArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});