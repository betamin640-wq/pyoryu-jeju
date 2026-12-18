# 표류 안드로이드 앱 (APK)

배포된 사이트(`https://pyoryu-jeju-app.vercel.app/`)를 앱 화면으로 보여 주는 앱이에요.
서버와 DB는 사이트가 쓰는 것을 **그대로** 쓰고, 앱 안에는 키나 비밀번호가 없어요.
사이트를 고치고 Vercel에 배포하면 앱에도 바로 반영돼요 (APK를 다시 만들 필요가 없어요).

- 앱 이름: **표류** / 패키지: `app.pyoryu.jeju` / 안드로이드 8.0(API 26) 이상
- 아이콘: 바다 위에 종이비행기 편지를 담은 유리병
- 기능: 내 위치(GPS) 허용 요청, 사진 첨부, 뒤로 가기, 인터넷이 끊겼을 때 안내 화면, 바깥 링크는 브라우저로 열기

## APK 받는 방법 (GitHub에서 자동으로 만들기)

내 컴퓨터에 Java나 Android Studio가 없어도 돼요.

1. GitHub 저장소 → **Actions** 탭 → **Android APK** → **Run workflow** (또는 `android-app` 폴더를 고쳐 `main`에 올리면 자동 실행)
2. 끝나면(약 3~5분) 실행 결과 맨 아래 **Artifacts**의 `pyoryu-apk`를 내려받아 압축을 풀면 `app-release.apk`가 있어요.
3. 휴대폰으로 옮겨 설치해요. ("출처를 알 수 없는 앱" 설치 허용이 필요해요)

## 서명 키와 비밀번호 (GitHub에 올라가지 않아요)

APK는 서명 키로 서명해야 업데이트가 이어져요. 키는 **코드에 넣지 않고** 이렇게 다뤄요.

| 어디서 | 어디에 있나 | git |
|---|---|---|
| 내 컴퓨터 | `android-app/keystore/release.p12`, `android-app/keystore.properties` | **제외** (`.gitignore`) |
| GitHub Actions | 저장소 **Secrets**: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | 코드에 없음 |

- 키 만들기(+Secrets 등록): PowerShell에서 `android-app\tools\make-keystore.ps1 -SetGithubSecrets`
  (`-SetGithubSecrets`를 빼면 내 컴퓨터에만 만들어요)
- Secrets가 없으면 안드로이드 기본 디버그 키로 서명한 APK가 만들어져요. 시험용으로는 충분하지만, 나중에 정식 키로 바꾸면 **기존 앱을 지우고 다시 설치**해야 해요.
- **키 파일(`android-app/keystore/`)을 잃어버리면 같은 앱을 업데이트할 수 없어요.** 안전한 곳에 따로 백업해 두세요.

## 내 컴퓨터에서 직접 만들려면 (선택)

JDK 17과 Android SDK, Gradle 8.9가 있다면:

```
cd android-app
gradle assembleRelease
```

결과: `android-app/app/build/outputs/apk/release/app-release.apk`

## 주소를 바꾸려면

`app/src/main/res/values/strings.xml`의 `app_url` 한 줄만 고치면 돼요.
