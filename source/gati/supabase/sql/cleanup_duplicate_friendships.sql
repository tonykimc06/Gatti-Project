-- 1) 삭제 전 확인용 SELECT
-- 같은 두 사용자 사이에 생긴 양방향/중복 친구 요청과 친구 관계를 한 쌍으로 묶어 보여줍니다.
with normalized as (
  select
    id,
    requester_id,
    addressee_id,
    status,
    created_at,
    updated_at,
    least(requester_id, addressee_id) as user_a,
    greatest(requester_id, addressee_id) as user_b
  from public.friendships
  where requester_id <> addressee_id
),
ranked as (
  select
    *,
    count(*) over (partition by user_a, user_b) as duplicate_count,
    row_number() over (
      partition by user_a, user_b
      order by
        case status when 'accepted' then 0 when 'pending' then 1 else 2 end,
        updated_at desc,
        created_at desc,
        id
    ) as keep_rank
  from normalized
)
select
  user_a,
  user_b,
  duplicate_count,
  id,
  requester_id,
  addressee_id,
  status,
  created_at,
  updated_at,
  case when keep_rank = 1 then 'KEEP' else 'DELETE' end as cleanup_action
from ranked
where duplicate_count > 1
order by user_a, user_b, keep_rank;

-- 2) 실제 정리용 DELETE
-- 정책:
-- - accepted가 하나라도 있으면 가장 최근 accepted 1개만 남김
-- - accepted가 없으면 가장 최근 pending 1개만 남김
-- - 나머지 양방향/중복 행 삭제
-- 실행 전 위 SELECT 결과를 먼저 확인하세요.
with normalized as (
  select
    id,
    requester_id,
    addressee_id,
    status,
    created_at,
    updated_at,
    least(requester_id, addressee_id) as user_a,
    greatest(requester_id, addressee_id) as user_b
  from public.friendships
  where requester_id <> addressee_id
),
ranked as (
  select
    *,
    count(*) over (partition by user_a, user_b) as duplicate_count,
    row_number() over (
      partition by user_a, user_b
      order by
        case status when 'accepted' then 0 when 'pending' then 1 else 2 end,
        updated_at desc,
        created_at desc,
        id
    ) as keep_rank
  from normalized
),
to_delete as (
  select id
  from ranked
  where duplicate_count > 1
    and keep_rank > 1
)
delete from public.friendships f
using to_delete d
where f.id = d.id
returning f.*;
