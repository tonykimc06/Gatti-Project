# gatti_2

새 Gatti 앱 프로토타입입니다. 첨부 UI 레퍼런스를 React Native 컴포넌트로 재현했으며, 현재는 Supabase 연결 전 mock fallback 기반 service/hook 구조로 동작합니다.

## 실행 방법

```bash
cd ~/startup/gatti_2
npm install
npm run start
```

Supabase를 실제로 연결하려면 프로젝트 루트에 `.env.local`을 만들고 Expo public env를 설정합니다.

```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_USE_SUPABASE_READS=true
EXPO_PUBLIC_USE_SUPABASE_HOME_READS=true
```

`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` 두 값 중 하나라도 없으면 `lib/supabase.ts`의 client는 `null`로 유지됩니다. 두 값이 있어도 `EXPO_PUBLIC_USE_SUPABASE_READS=true`를 명시하지 않으면 service는 기존 mock fallback 데이터를 반환합니다. master switch가 켜져 있어도 화면별 read flag를 켜지 않으면 해당 화면은 mock을 유지합니다.

웹 실행:

```bash
npm run web
```

검증:

```bash
npm run typecheck
npm run lint
```

## 구현 화면

- 홈: 오늘의 일정 카드, 원형 서클/모임 버블, 스터디 서클 이동
- 검색: 친구/클럽 검색, 내 클럽 친구 카드, 추천 클럽, 최근 검색
- 약속: 응답 필요 약속 카드, 수락/거절/재제안 mock 액션
- 프로필: 프로필 카드, 캘린더 동기화 카드, 기본 시간표, 월간 캘린더
- 스터디 서클 상세: 원형 멤버 배치, 약속 제안/프로필 bottom sheet, 서클 설정 popover
- 친구 선택: 탭 기반 친구 선택과 새 약속 그룹 구성
- 약속 만들기: 참여자, 제목, 기간, 소요시간 입력 mock 플로우
- 번개 올리기: 시간, 모집 인원, 메시지, 공개 범위 mock 플로우
- 지난 약속 상세: 참여자, 장소, 메모, 활동 요약, 재약속/채팅 mock 액션

## 데이터 구조

```text
data/
  types.ts          # 공통 도메인 타입
  users.ts          # 사용자/친구 mock
  circles.ts        # 개인 서클 mock
  clubs.ts          # 추천 클럽 mock
  appointments.ts   # 약속/최근 약속 mock
  calendar.ts       # 홈 일정/월간 캘린더 mock
  mock.ts           # 이전 import 호환용 re-export
services/
  users.ts
  circles.ts
  clubs.ts
  appointments.ts
  calendar.ts
  types.ts          # 화면 hooks가 받는 service 반환 계약
hooks/
  useHomeData.ts
  useSearchData.ts
  useAppointments.ts
  useProfileData.ts
  useCircleDetail.ts
  useCreateFlowData.ts
  useHistoryData.ts
lib/
  supabase.ts       # Supabase 설정/클라이언트 예정 위치
  featureFlags.ts   # Supabase reads 등 점진적 연결 flag
  database.types.ts # SQL schema 기준 DB Row/Insert/Update 타입
supabase/
  migrations/
    0001_gatti_2_schema.sql
```

## mock fallback 방식

화면은 `data/mock.ts`를 직접 import하지 않습니다. 화면은 hooks를 호출하고, hooks는 async services를 통해 데이터를 가져옵니다. 현재 services는 `EXPO_PUBLIC_USE_SUPABASE_READS=true`, Supabase client 설정, 화면별 read flag가 모두 충족될 때만 query skeleton을 실행합니다. feature flag가 꺼져 있거나, client 미설정/쿼리 실패/데이터 없음 상황에서는 domain mock data를 반환합니다. 네트워크 연결 또는 실제 Supabase 구현 중 오류가 생겨도 hook fallback이 mock data를 유지하도록 구성했습니다.

## Supabase read feature flag

기본값은 mock입니다. 실제 Supabase 읽기를 화면 단위로 점진 적용하려면 `.env.local`에 master switch와 원하는 화면 flag를 함께 추가합니다.

```bash
EXPO_PUBLIC_USE_SUPABASE_READS=true
EXPO_PUBLIC_USE_SUPABASE_HOME_READS=true
EXPO_PUBLIC_USE_SUPABASE_SEARCH_READS=false
EXPO_PUBLIC_USE_SUPABASE_APPOINTMENT_READS=false
EXPO_PUBLIC_USE_SUPABASE_PROFILE_READS=false
EXPO_PUBLIC_USE_SUPABASE_CIRCLE_READS=false
```

서비스 레이어는 `lib/featureFlags.ts`의 `canUseSupabaseReadsFor(scope)`를 확인합니다. 이 값은 Supabase client가 생성되어 있고 `EXPO_PUBLIC_USE_SUPABASE_READS`와 해당 화면 flag가 정확히 `true`일 때만 true가 됩니다. 따라서 Supabase URL/anon key를 넣어둔 개발 환경에서도 master 또는 화면 flag를 끄면 앱 UI는 안정적으로 mock 데이터를 유지합니다.

화면별 flag 매핑:

- 홈: `EXPO_PUBLIC_USE_SUPABASE_HOME_READS`
- 검색: `EXPO_PUBLIC_USE_SUPABASE_SEARCH_READS`
- 약속: `EXPO_PUBLIC_USE_SUPABASE_APPOINTMENT_READS`
- 프로필: `EXPO_PUBLIC_USE_SUPABASE_PROFILE_READS`
- 서클 상세: `EXPO_PUBLIC_USE_SUPABASE_CIRCLE_READS`

예시:

```bash
# 홈만 실제 Supabase read 사용
EXPO_PUBLIC_USE_SUPABASE_READS=true
EXPO_PUBLIC_USE_SUPABASE_HOME_READS=true

# 검색과 서클 상세만 실제 Supabase read 사용
EXPO_PUBLIC_USE_SUPABASE_READS=true
EXPO_PUBLIC_USE_SUPABASE_SEARCH_READS=true
EXPO_PUBLIC_USE_SUPABASE_CIRCLE_READS=true

# master switch를 끄면 화면별 flag가 켜져 있어도 전부 mock 유지
EXPO_PUBLIC_USE_SUPABASE_READS=false
EXPO_PUBLIC_USE_SUPABASE_HOME_READS=true
```

## 타입 구조와 service 계약

- `data/types.ts`: 현재 React Native 화면에서 쓰는 UI 도메인 타입입니다. `Person`, `CircleItem`, `AppointmentThread`, `CalendarTag`처럼 화면 mock 구조에 맞춘 타입만 둡니다.
- `lib/database.types.ts`: `supabase/migrations/0001_gatti_2_schema.sql`을 기준으로 작성한 DB 타입입니다. 각 테이블마다 `Row`, `Insert`, `Update` 타입을 분리했고, enum 타입도 SQL enum과 같은 이름/값으로 맞췄습니다.
- `services/types.ts`: hooks가 받는 service 반환 계약입니다. 화면은 이 타입을 기준으로 데이터를 받고, services 내부 구현은 mock fallback에서 Supabase query로 교체할 수 있습니다.
- `lib/supabase.ts`: 아직 실제 client를 만들지 않지만, 다음 단계에서 `createClient<Database>()`로 교체할 수 있도록 `Database` 타입을 연결해두었습니다.
- `services/mappers.ts`: Supabase DB row를 현재 UI 도메인 타입으로 변환합니다. 실제 API 연결 단계에서는 query 결과를 이 mapper 또는 후속 mapper로 통과시켜 화면 계약을 유지합니다.

현재 service 함수는 모두 async 반환 타입을 명시합니다. 예를 들어 `getCircles(): Promise<CircleItem[]>`, `getCircleDetail(circleId): Promise<CircleDetail>`, `getAppointmentThreads(): Promise<AppointmentThread[]>` 형태입니다. Supabase 연결 시에는 함수 시그니처를 유지하고 내부 mock 반환부만 query + mapper로 교체하면 됩니다.

## Supabase 연결 예정 위치

- `lib/supabase.ts`: `createClient<Database>()` client 생성. env가 없으면 `null`
- `services/users.ts`: `profiles` 조회 skeleton
- `services/circles.ts`: `circles`, `circle_people`, `profiles` 조회 skeleton
- `services/clubs.ts`: `clubs` 추천 목록 조회 skeleton
- `services/appointments.ts`: `appointments` 목록/지난 약속 조회 skeleton
- `services/calendar.ts`: `calendar_events` 오늘 일정/월간 태그 조회 skeleton

## Supabase 마이그레이션 적용 방법

현재 실제 Supabase 호출은 연결하지 않았고, 앱은 그대로 mock fallback으로 동작합니다. DB 스키마 초안은 아래 파일에 있습니다.

```text
supabase/migrations/0001_gatti_2_schema.sql
```

Supabase Dashboard SQL Editor에서 파일 내용을 실행하거나, Supabase CLI를 사용하는 경우 프로젝트를 연결한 뒤 아래 명령을 실행하면 됩니다.

```bash
supabase link --project-ref <project-ref>
supabase db push
```

마이그레이션에는 `profiles`, 개인 서클, 클럽, 약속 후보/참여자, 캘린더 이벤트, 캘린더 동기화 계정 테이블과 RLS 정책이 포함되어 있습니다. 새 Auth 유저의 프로필 자동 생성, 클럽 owner 멤버 자동 등록, 클럽 멤버 수 동기화 트리거도 포함했습니다. RLS 정책에서 멤버십 확인이 재귀적으로 걸리지 않도록 `is_club_member`, `is_club_admin`, `is_appointment_participant` 헬퍼 함수를 사용합니다.

## DB 테이블 설계

- profiles
- circles
- circle_people
- clubs
- club_members
- appointments
- appointment_participants
- appointment_candidates
- calendar_events
- calendar_sync_accounts

## 다음 실제 DB 테이블 설계 TODO

- friendships: 검색/친구 관계가 실제 제품 요구로 확정되면 추가
- appointment_candidate_responses: 후보별 가능/애매함/불가능 투표가 필요해지면 추가
- lightning_posts: 번개 기능을 gatti_2에 다시 넣는 단계에서 추가
- notifications: 앱 내 알림/푸시 알림 연결 단계에서 추가
- external_calendar_event_mappings: Apple/Google 양방향 sync conflict 처리가 필요해지면 확장

## 현재 mock으로 남겨둔 기능

- 로그인/계정 정보
- 친구, 서클, 클럽, 약속, 캘린더 데이터
- 약속 수락/거절/재제안 처리
- 프로필 수정, 일정 추가/편집/삭제
- 번개 올리기와 약속 가능 시간 찾기
