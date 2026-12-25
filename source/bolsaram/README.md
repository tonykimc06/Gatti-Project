# 볼사람

"같이 볼 사람을 가볍게 찾는 앱" MVP입니다. 카카오톡 친구목록을 가져오거나 자동 메시지를 보내지 않고, 사용자가 직접 공유창에서 초대 링크를 보낸다는 전제로 설계했습니다.

## 실행 방법

```bash
cd ~/startup/bolsaram
npm install
npm run start
```

웹에서 확인하려면:

```bash
npm run web
```

검증 명령:

```bash
npm run typecheck
npm run lint
```

## 만든 화면

- 로그인 화면: `app/index.tsx`
  - "볼사람", "같이 볼 사람, 가볍게 모아요.", "카카오로 시작하기"
  - `loginWithKakaoMock()`으로 mock 카카오 로그인
- 첫 클럽 만들기 화면: `app/onboarding/create-club.tsx`
  - "클럽은 멤버가 함께 들어가는 공간이에요." 문구 포함
  - 클럽 이름 입력, 카카오톡 공유 mock, 링크 복사 mock
- 초대 완료/대기 화면: `app/onboarding/invite-complete.tsx`
  - 초대 링크 생성 완료 안내
  - 다른 친구 더 초대하기, 클럽으로 이동
- 메인 화면: `app/(tabs)/home.tsx`
  - 내 서클, 내 클럽, 오늘 뭐 볼 사람 섹션
  - 서클/클럽 차이를 짧게 표시
- 서클 관리 화면: `app/circles/index.tsx`
  - "서클은 나만 보는 사람 묶음이에요.", "상대에게 보이지 않아요." 문구 포함
  - 서클 만들기, 사람 추가하기 mock UI
  - 서클에는 초대/가입/멤버 표현을 쓰지 않음
- 클럽 화면: `app/clubs/[clubId].tsx`
  - "클럽은 멤버가 함께 들어가는 공간이에요." 문구 포함
  - 멤버 목록, 초대하기, 볼 사람 모집 카드, 나도 볼래/참여 중 동작
- 초대 링크 진입 화면: `app/invite/[clubId].tsx`
  - `/invite/[clubId]` mock deep link route
  - 카카오로 참여하기 후 `joinClubFromInvite(clubId, userId)` 실행

## 핵심 함수 구조

- `loginWithKakaoMock()` - `src/services/kakaoMock.ts`
- `createClub(name)` - `src/store/bolsaramStore.tsx`
- `createInviteLink(clubId)` - `src/services/shareMock.ts`
- `shareClubInviteLink(clubId)` - `src/services/shareMock.ts`
- `joinClubFromInvite(clubId, userId)` - `src/store/bolsaramStore.tsx`
- `createCircle(name)` - `src/store/bolsaramStore.tsx`
- `addPersonToCircle(circleId, personId)` - `src/store/bolsaramStore.tsx`
- `createPostInClub(clubId, title)` - `src/store/bolsaramStore.tsx`
- `joinPost(postId, userId)` - `src/store/bolsaramStore.tsx`

## Mock 데이터

`src/mock/data.ts`에 다음 mock 데이터를 분리했습니다.

- `mockUser`: 지후
- `mockCircles`: 자주 보는 사람, 영화 볼 사람들, 헬스장 사람들
- `mockClubs`: 서울대 영화 클럽, 프방 롤 클럽
- `mockPeople`: 민수, 서연, 도윤, 하준
- `mockPosts`: 오늘 저녁 영화 볼 사람

## 지금 mock인 부분

- 카카오 로그인은 실제 SDK가 아니라 `loginWithKakaoMock()`으로 동작합니다.
- 카카오 공유는 실제 Kakao Share SDK가 아니라 React Native `Share.share` 기반 mock입니다.
- 초대 링크는 `bolsaram://invite/{clubId}` 문자열만 만듭니다.
- 딥링크 수신은 Expo Router의 `/invite/[clubId]` 화면으로 구조만 준비했습니다.
- 클럽/서클/모집글 데이터는 서버 없이 React Context 로컬 상태로 관리합니다.
- 사람 추가는 연락처 연동 없이 mock 사람 목록에서만 동작합니다.

## 나중에 실제 구현할 부분

- Kakao Login SDK 연결
- Kakao Share SDK 또는 OS share sheet 정식 연결
- Universal Link / App Link / custom scheme 딥링크 처리
- 서버 API와 DB 연동
- 클럽 초대 링크 권한 및 만료 처리
- 모집글 실시간 업데이트
- 사용자 프로필/클럽 멤버 영속화

## 정책 메모

- 카카오톡 친구목록을 직접 가져오지 않습니다.
- 여러 명에게 자동으로 카톡 메시지를 보내지 않습니다.
- 앱은 초대 링크를 만들고 공유창을 여는 역할만 합니다.
- 사용자가 카카오톡 UI에서 직접 친구나 채팅방을 선택합니다.
- 서클은 나만 보는 개인 목록이고, 클럽은 멤버가 함께 들어가는 공동 공간입니다.
