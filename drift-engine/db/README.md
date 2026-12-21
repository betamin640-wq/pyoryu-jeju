# 표류 DB 구조

Supabase(PostgreSQL) 기준입니다. 파일은 두 개입니다.

| 파일 | 내용 |
|---|---|
| `schema.sql` | 테이블 14개, 지도용 view 1개, 앱이 부르는 함수 3개, 보안 규칙 |
| `server.sql` | 서버 함수가 쓰는 부분: 장소별 방문 수 `place_visits`, 엔진 결과 저장 `engine_apply` (seed.sql 다음에 실행) |
| `gifts.sql` | 선물 보관함(서버 판): 테이블 5개, 줍기 선물·답장에 선물 붙이기·모음 상 함수. **2026-12-21 운영 DB에 적용함** (다시 적용할 때는 `begin;`…`rollback;`으로 먼저 시험) |
| `safety.sql` | 신고·차단: `user_blocks`, `report_letter`, `blocked_letters`, 검토 중·차단 편지를 막는 새 `pick_up`, 운영자용 `report_queue`·`moderate_letter`. **2026-12-21 운영 DB에 적용함** (다시 적용할 때는 `begin;`…`rollback;`으로 먼저 시험) |
| `limits.sql` | 요청 제한: 신고 하루 10건(`report_limit` 트리거), 편지 줍기 하루 30통(`pickup_limit` 트리거), 사진·동영상 올리기 하루 10개(업로드 정책 + `my_upload_count`). **2026-12-21 운영 DB에 적용함**. 편지 띄우기 하루 5통은 `launch_letter`에 이미 있음 |
| `cron.sql` | 매시 45분 서버 함수 자동 실행 (함수 배포·시험 뒤에 실행) |
| `seed.sql` | 날씨 지역 7곳, 해안 장소 36곳, 부속섬 4곳, 주요 하천 15곳과 하천 지점 88개 (`data.js`에서 자동으로 만듦) |

Supabase 대시보드 > SQL Editor에서 `schema.sql` → `seed.sql` 순서로 실행합니다.
**익명 로그인(Anonymous sign-in)** 을 켜 두면 회원가입 없이 바로 쓸 수 있습니다.

> 아직 실제 Supabase에서 실행해 보지 않았습니다. 처음 실행할 때 오류가 나면 메시지를 그대로 알려 주세요.

## 지켜야 할 원칙 세 가지

1. **떠다니는 편지 내용은 비밀.** 내용은 쓴 사람과 주운 사람만 볼 수 있고, 지도에는 위치만 보입니다.
2. **실제 GPS는 저장하지 않음.** 띄운 장소, 주운 장소처럼 정해진 장소 id만 남깁니다. 여행자의 동선이 쌓이지 않습니다.
3. **편지를 옮기는 건 서버만.** 앱은 띄우기, 줍기, 고르기 함수만 부릅니다. 앱에서 위치를 바꿔 치기할 수 없습니다.

## 테이블 한눈에 보기

```mermaid
erDiagram
  weather_zones ||--o{ places : "날씨 지역"
  weather_zones ||--o{ weather_obs : "1시간 관측"
  weather_zones ||--o{ weather_alerts : "특보"
  places ||--o{ rivers : "하구"
  rivers ||--o{ river_points : "상류→하구"
  profiles ||--o{ letters : "씀"
  letters ||--|| drift_states : "지금 상태"
  letters ||--o{ drift_events : "표류 기록"
  letters ||--o{ pickups : "주움"
  profiles ||--o{ pickups : "주운 사람"
  letters ||--o{ logbooks : "AI 표해록"
  letters ||--o{ letter_reports : "신고"
  letters |o--o{ letters : "답장"
```

| 묶음 | 테이블 | 하는 일 |
|---|---|---|
| 지도 | `weather_zones`, `places`, `rivers`, `river_points` | 엔진의 `data.js`와 같은 내용. 누구나 읽기 |
| 날씨 | `weather_obs`, `weather_alerts` | 서버가 1시간마다 기상청에서 받아 저장 |
| 사람 | `profiles` | 익명 사용자. 닉네임만 선택 |
| 편지 | `letters` | 내용, 사진, 띄운 곳, 답장 관계 |
| 표류 | `drift_states` | 편지가 지금 어디서 어떤 상태인지. 엔진의 item과 1:1 |
| | `drift_events` | 이동 하나하나와 **그때 날씨**. 경로와 표해록의 재료 |
| 줍기 | `pickups` | 누가 어디서 주웠고 무엇을 골랐는지 |
| AI | `logbooks` | AI 표해록 |
| 관리 | `letter_reports`, `engine_runs` | 신고, 엔진 실행 기록 |

### 편지 상태 (`drift_states.state`)

```
             비 10mm↑ (하구 도착)
  river ───────────────────────▶ coast ◀──────── released (다시 바다로)
 (종이배)                        │  ▲ │
                       바다 쪽 강풍│  │ │ 300m 안에서 줍기
                                 ▼  │ ▼
                         offshore ─┘ picked ──▶ kept (간직하기 / 답장 띄우기)
                            │       ▲
                            ▼       │
                          island ───┘ (2일 뒤 가까운 해안)
```

## 화면별로 쓰는 데이터

| 화면 | 읽기 | 쓰기 |
|---|---|---|
| **홈 지도** | `sea_items`(병 위치만), 최신 `weather_obs`, 발효 중인 `weather_alerts` | 없음 |
| **편지 쓰기** | 없음 | `launch_letter(종류, 내용, 위도, 경도, 사진)` → 가까운 해안 장소(1km 안) 또는 하천 지점을 찾아 띄움. 하루 5통 |
| **띄운 직후** | `drift_states`, 해당 지역 `weather_obs` (표류 예보는 앱에서 엔진으로 계산) | 없음 |
| **내 표류** | 내 `letters` + `drift_events`(경로와 구간별 날씨) | 없음 |
| **주운 병** | `pick_up(편지, 위도, 경도)` 결과로 내용을 받음 | `decide_pickup(편지, 'kept' / 'replied' / 'released', 답장)` |
| **AI 표해록** | `logbooks`, 없으면 `drift_events`로 서버가 생성 | 서버가 `logbooks`에 저장 |

## 1시간마다 도는 서버 작업

Supabase Edge Function과 예약 실행(cron)으로 매시 45분쯤 돌린다고 가정합니다.

1. `kma.js`로 7개 지역 날씨를 받아 `weather_obs`에 저장합니다.
2. 이 시각이 `engine_runs`에 있으면 멈춥니다(두 번 돌지 않게).
3. `drift_states` 중 `coast / offshore / island / river`를 불러 엔진의 item으로 바꿉니다.
   - 엔진의 `visits`(쏠림 보정용)는 `drift_events`에서 최근 30일 장소별 개수로 계산합니다.
   - 24시간 강수량은 `weather_obs` 최근 24개로 계산합니다.
4. `engine.step()`을 한 번 돌리고, 바뀐 상태는 `drift_states`에, 새 기록은 `drift_events`에 저장합니다.
5. 주운 지 24시간이 지났는데 아무것도 안 고른 병은 자동으로 `released`(다시 바다로) 처리합니다.
6. `engine_runs`에 기록합니다.

이 작업 코드는 다음 단계(서버 연결)에서 만듭니다.

## 정해 둔 숫자 (바꿀 수 있음)

| 항목 | 값 | 위치 |
|---|---|---|
| 띄울 수 있는 거리 | 장소에서 1km 안 | `launch_letter` |
| 주울 수 있는 거리 | 병이 있는 장소에서 300m 안 | `pick_up` |
| 하루에 띄우는 편지 | 5통 | `launch_letter` |
| 편지 길이 | 1,000자 | `letters.body` |
| 주운 뒤 고르는 시간 | 24시간 (넘으면 다시 바다로) | 서버 작업 |

## 정한 것

- **답장 띄우기 (확정):** 원래 편지는 주운 사람이 간직하고, 답장은 그 자리에서 새 유리병으로 떠다닙니다. 원래 편지를 쓴 사람은 답장이 떠났다는 것과 답장 병의 위치만 알 수 있고, 내용은 그 병을 누군가 주워야 보입니다. 쓴 사람에게 바로 전달하지 않는 이유는 표류 컨셉을 지키기 위해서입니다(바로 전달하면 메시지 앱에 가까워짐).
