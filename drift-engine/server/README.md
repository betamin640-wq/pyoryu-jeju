# 서버 함수 drift-hour (1시간마다 표류)

매시 45분에 Supabase가 이 함수를 부르면:

1. 기상청 초단기실황으로 7개 지역의 풍향·풍속·1시간 강수량을 받아 `weather_obs`에 저장
2. 떠 있는 병(`drift_states`)을 표류 엔진(`engine.js`)에 넣고 1시간 진행
3. 바뀐 위치와 표류 기록(`drift_events`)을 `engine_apply` 함수로 한 번에 저장

| 파일 | 내용 |
|---|---|
| `drift-hour.src.js` | 함수 원본 (고칠 때는 이 파일) |
| `supabase/functions/drift-hour/index.ts` | **Supabase에 붙여 넣을 파일.** engine.js와 원본을 합친 것 |
| `build-function.ps1` | engine.js나 원본을 고친 뒤 index.ts를 다시 만드는 스크립트 |
| `test-function.ps1` | 배포한 함수를 한 번 불러 보는 스크립트 (기본은 저장 안 하는 시험 모드) |
| `../db/server.sql` | 함수가 쓰는 DB 부분 (`place_visits` 보기, `engine_apply` 함수) |
| `../db/cron.sql` | 매시 45분 자동 실행 설정 |

## 설치 순서

준비: Supabase 프로젝트를 만들고 SQL Editor에서 `schema.sql` → `seed.sql`을 실행한 상태.

1. **DB 부분 추가**: SQL Editor에서 [`db/server.sql`](../db/server.sql) 실행
2. **암호 문자열 만들기**: PowerShell에서 아래를 실행하면 긴 무작위 문자열이 나옵니다. 이것이 `CRON_SECRET`입니다.
   ```powershell
   [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
   ```
3. **비밀 값 넣기**: Edge Functions → Secrets
   - `KMA_SERVICE_KEY` = 기상청 API허브 키
   - `CRON_SECRET` = 2번 문자열
4. **함수 배포**: Edge Functions → Deploy a new function → Via Editor
   - 이름: `drift-hour`
   - 내용: `index.ts` 전체를 붙여 넣기. 아래 명령으로 클립보드에 복사할 수 있습니다.
     ```powershell
     Get-Content ".\drift-engine\server\supabase\functions\drift-hour\index.ts" -Raw -Encoding UTF8 | Set-Clipboard
     ```
   - Deploy 후 함수 설정(Details)에서 **Verify JWT(Enforce JWT verification)를 끄기**. 이 함수는 로그인 토큰 대신 `CRON_SECRET`으로 막습니다.
5. **시험**: 저장하지 않고 기상청 연결과 엔진만 확인
   ```powershell
   powershell -ExecutionPolicy Bypass -File ".\drift-engine\server\test-function.ps1"
   ```
   7개 지역 날씨 표가 나오면 성공입니다.
6. **자동 실행 켜기**: [`db/cron.sql`](../db/cron.sql)의 `<프로젝트ID>`, `<CRON_SECRET 값>`을 바꿔 SQL Editor에서 실행.
   다음 정각 45분이 지나면 `engine_runs`, `weather_obs`에 행이 생깁니다.

## 지키는 것

- **같은 시간은 한 번만**: `engine_runs`에 처리한 시각을 남기고, 이미 있으면 건너뜁니다.
- **주운 병은 건드리지 않음**: 엔진이 계산하는 사이에 누가 병을 주우면(`updated_at`이 바뀜) 그 병의 결과는 버립니다.
- **기상청이 일부 실패하면**: 그 지역은 3시간 안의 마지막 값으로 대신하고, 그것도 없으면 그 시간은 건너뜁니다(병이 멈춰 있을 뿐 잘못 움직이지 않음).
- **비 기록**: 종이배 출발 조건(24시간 강수량)은 `weather_obs`의 최근 23시간 + 이번 시간으로 계산합니다. 서버를 처음 켠 날은 기록이 짧아 종이배가 조금 늦게 출발할 수 있습니다.
- **쏠림 보정**: 장소별 최근 30일 방문 수(`place_visits`)를 씁니다.
- 기상청 키와 service_role 키는 코드에 없습니다. 모두 Supabase Secrets에서 읽습니다.

## 시험한 것 (브라우저에서 가짜 DB로)

- 병 20개·종이배 6개로 96시간: 매시간 DB에 저장 → 다시 읽어 이어 가기, 종이배 6척 모두 하구에서 유리병으로
- 태풍 240시간: 먼바다 표류 17번, 표착 17번이 저장·복원됨
- 같은 시간 두 번 → 건너뜀 / 계산 중 주운 병 → 저장 안 함 / 한 지역 기상청 오류 → 대체값, 대체값도 없으면 그 시간 건너뜀
- 실제 Supabase에서는 아직 돌려 보지 않았습니다. 5번 시험에서 오류가 나면 문구를 그대로 알려 주세요.

## 아직 안 한 것

- 기상특보(`weather_alerts`) 받기: 지금은 앱이 풍속·강수량으로 특보를 추정해 보여 줍니다.
- 프로토타입을 실제 DB에 연결하기 (다음 단계)
