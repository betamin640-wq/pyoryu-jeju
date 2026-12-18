# 표류 (제주) — 프로젝트 안내

제주 실제 날씨를 타고 편지가 떠다니는 서비스. 해안·하천에서는 유리병, 내륙 오름 사이에서는 종이비행기.
말은 한국어로 합니다. 개발 기록은 [docs/DEVLOG.md](docs/DEVLOG.md).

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
- 테스트: 로컬 서버(`server.ps1`) 또는 Vercel 주소. 위치는 `navigator.geolocation.watchPosition`을 가짜로 바꿔 시험. 맨 위 `let/const`는 콘솔에서 안 보이므로 DOM 클릭(`[data-act=me]` 등)으로 조작.

## 저장소에 없는 것 (보안상 일부러 푸시 안 함)
- `android-app/keystore/`, `android-app/keystore.properties` — APK 서명 키·비밀번호 (GitHub Secrets 4개에 등록됨: ANDROID_KEYSTORE_BASE64 / _PASSWORD / ANDROID_KEY_ALIAS / ANDROID_KEY_PASSWORD). 분실 시 같은 서명으로 업데이트 불가 → 따로 백업 필요
- `drift-engine/local-server/data/` — 시험 계정·기록
- 관리자 평문 비밀번호 (`local-server/data/admin-password.txt`, 해시만 `admin-config.js`에 있음)
- `.claude/launch.json`, `android-app/dist/`(APK 산출물), `.env*`, `*secret*`, `*.key`
- Supabase service_role 키, CRON_SECRET 등 서버 비밀값

클라우드 세션에서는 위 파일이 없으므로: APK 서명은 GitHub Actions가 Secrets로 처리, 웹 변경은 푸시만 하면 Vercel이 배포.
