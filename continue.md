이 프로젝트는 "표류 (제주)"야. 제주의 실제 날씨를 타고 편지가 떠다니는 서비스고, 해안·하천에서는 유리병, 내륙 오름 사이에서는 종이비행기로 떠다녀. 이전 대화에서 이어서 작업할 거야. 말은 한국어로 해 줘.

먼저 아래 순서로 읽고 현재 상태를 파악해 줘. 아직 코드는 고치지 말고, 다 읽은 뒤 이해한 내용을 5줄 이내로 요약해서 알려 줘.
1. `CLAUDE.md` — 프로젝트 구조, 작업 규칙, 저장소에 없는 비밀값
2. `개발일지.md` — 날짜별로 지금까지 한 일과 맨 아래 "아직 남은 일 / 다음 후보"
3. 필요할 때만: `docs/DEVLOG.md`(파일·함수 이름까지 적은 기술 기록), `drift-engine/db/README.md`(SQL 파일과 운영 DB 적용 여부), `docs/기획서.md`

현재 상태 요약
- 웹 앱은 `drift-engine/app/`(정적 파일, `index.html`이 메인)에 있고, Vercel에 자동 배포돼: https://pyoryu-jeju-app.vercel.app/ (main에 푸시하면 배포)
- 백엔드는 Supabase 프로젝트 `ugsfovmnisslqfzthnsj`(운영 DB). 신고·차단(safety.sql), 요청 제한(limits.sql), 선물(gifts.sql)은 이미 적용했어.
- GitHub: https://github.com/betamin640-wq/pyoryu-jeju (branch main)
- 최근에 한 일: 신고·차단, 개인정보 처리방침·이용약관, 요청 제한, 새 소식(알림), drift-hour 새 버전 배포, 발표 영상 제작
- 남은 일(자세한 건 개발일지.md 맨 아래): Supabase 인증 속도 제한·CAPTCHA 설정, drift-hour 배포 후 실행 확인, 두 계정 실제 시험, 진짜 푸시 알림

꼭 지켜 줘
- `index.html`은 줄바꿈이 CRLF/LF 섞여 있어. 줄 번호로 편집하지 말고 정확한 문자열 치환으로만 고쳐.
- 비밀값(관리자 비밀번호, 서명 키, service_role 키, CRON_SECRET)은 저장소에 넣지 마.
- Supabase `drift-hour` 함수 새 버전은 내 승인 없이 배포하지 마. 운영 DB에 SQL을 적용하기 전에도 먼저 알려 줘.
- 작업이 끝나면 `개발일지.md` 맨 아래에 오늘 날짜 항목을 이어서 적고 커밋해(끝에 Co-Authored-By 줄). 푸시는 내가 요청할 때만 해.

요약을 마치면, 내가 다음에 하고 싶은 작업을 말할 테니 기다려 줘.
