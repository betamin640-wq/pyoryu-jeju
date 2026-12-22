# 표류 (제주) — 프로젝트 안내

제주 실제 날씨를 타고 편지가 떠다니는 서비스. 해안·하천에서는 유리병, 내륙 오름 사이에서는 종이비행기.
말은 한국어로 합니다.

## 이 프로젝트는
제주 AI 부트캠프 프로젝트. 제주 여행자가 편지를 띄우면 기상청 실제 날씨(바람·비·하늘)로 1시간마다 위치가 바뀌고, 다른 여행자가 근처에서 주워 읽고 답장합니다. 주운 편지는 표해록(여정 기록)으로 남고, 줍기 선물·가 볼 만한 곳 추천·말동무 챗봇·신고/차단이 붙어 있습니다.

## 참고할 문서 (필요할 때 열어 볼 것)
- [개발일지.md](개발일지.md) — 날짜별 요약과 "남은 일". **새 대화에서는 이것부터.**
- [continue.md](continue.md) — 새 대화창에 붙여 넣는 이어하기 프롬프트
- [docs/DEVLOG.md](docs/DEVLOG.md) — 파일·상수·함수 이름까지 적은 기술 기록
- [docs/기획서.md](docs/기획서.md) · [docs/기능목록.md](docs/기능목록.md) · [docs/화면목록.md](docs/화면목록.md) — 기획과 화면 정의
- [docs/커밋목록.md](docs/커밋목록.md) — 커밋을 주제별로 묶은 표
- `drift-engine/db/README.md` — SQL 파일(safety·limits·gifts 등)과 운영 DB 적용 여부
- `drift-engine/server/README.md`, `drift-engine/server/supabase/functions/` — 서버 함수(`drift-hour`, `ai-assist`). `drift-hour/index.ts`는 생성 파일이고 원본은 `server/drift-hour.src.js` + `engine.js`(빌드: `build-function.ps1`)
- `docs/video/pyoryu-demo.mp4` — 시연 영상, `docs/video-player/` — 영상 재생기, `docs/demo-shots/` — 시연 캡처
- 부록(앱과 별개): `game/`(생존 게임), `novel/`(비주얼 노벨), `survey.html`·`report.html`(설문)

## 구조
- `drift-engine/app/` — 웹 앱(정적). `index.html`(메인), `data.js` `engine.js` `mapzoom.js` `nearby.js` `places-info.js` `scene.js` `tale-art.js` `tales.js`, `admin.html`, `admin-config.js`(관리자 비밀번호 해시만 있음)
- `drift-engine/local-server/` — 로그인 시험용 PowerShell 서버(포트 8768). `data/`는 gitignore
- `android-app/` — WebView APK(배포 주소를 보여 줌). 빌드는 `.github/workflows/android-apk.yml`(GitHub Actions)
- 백엔드: Supabase 프로젝트 `ugsfovmnisslqfzthnsj` (Edge Function `ai-assist`, RPC `pick_up` 등)
- 배포: Vercel `pyoryu-jeju-app` (root `drift-engine/app`, main에 푸시하면 자동 배포) → https://pyoryu-jeju-app.vercel.app/ , 관리자 `/admin.html`
- GitHub: betamin640-wq/pyoryu-jeju (branch main), Pages: https://betamin640-wq.github.io/pyoryu-jeju/drift-engine/app/

## 작업 규칙
- `index.html`은 줄바꿈이 CRLF/LF 섞여 있음. 줄 번호 기준 편집 금지, 정확한 문자열 치환으로만 수정.
- 비밀값(관리자 비밀번호, 서명 키, 서비스 롤 키)은 저장소에 넣지 않음. 아래 "저장소에 없는 것" 참고.
- Supabase `drift-hour` 함수 새 버전은 사용자 승인 없이 배포하지 않음.
- 작업이 끝나면 커밋(끝에 Co-Authored-By 줄). 푸시는 사용자가 요청할 때.
- **작업이 끝날 때마다 [개발일지.md](개발일지.md) 맨 아래(남은 일 목록 위)에 그날 날짜 항목을 이어서 쌓는다.** 오늘 날짜 제목(`## YYYY-MM-DD — 한 줄 요약`)이 이미 있으면 그 밑에 불릿만 추가. 무엇을 왜 바꿨는지, 운영 DB·배포에 적용했는지, 아직 못 확인한 것을 적고, "남은 일" 목록도 함께 갱신한다. 파일·상수 이름까지 적는 기술 기록은 `docs/DEVLOG.md`에 따로 둔다. 일지 수정도 같은 커밋에 넣는다.
- 테스트: 로컬 서버(`server.ps1`) 또는 Vercel 주소. 위치는 `navigator.geolocation.watchPosition`을 가짜로 바꿔 시험. 맨 위 `let/const`는 콘솔에서 안 보이므로 DOM 클릭(`[data-act=me]` 등)으로 조작.

## 저장소에 없는 것 (보안상 일부러 푸시 안 함)
- `android-app/keystore/`, `android-app/keystore.properties` — APK 서명 키·비밀번호 (GitHub Secrets 4개에 등록됨: ANDROID_KEYSTORE_BASE64 / _PASSWORD / ANDROID_KEY_ALIAS / ANDROID_KEY_PASSWORD). 분실 시 같은 서명으로 업데이트 불가 → 따로 백업 필요
- `drift-engine/local-server/data/` — 시험 계정·기록
- 관리자 평문 비밀번호 (`local-server/data/admin-password.txt`, 해시만 `admin-config.js`에 있음)
- `.claude/launch.json`, `android-app/dist/`(APK 산출물), `.env*`, `*secret*`, `*.key`
- Supabase service_role 키, CRON_SECRET 등 서버 비밀값

클라우드 세션에서는 위 파일이 없으므로: APK 서명은 GitHub Actions가 Secrets로 처리, 웹 변경은 푸시만 하면 Vercel이 배포.
