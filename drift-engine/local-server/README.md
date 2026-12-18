# 표류 로컬 서버 (가입·로그인·기록)

앱 화면과 가입·로그인·기록 API를 이 컴퓨터에서 함께 열어 주는 작은 서버예요. (PowerShell만 있으면 돼요)

## 켜기
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File drift-engine\local-server\server.ps1
```
그다음 브라우저에서 http://localhost:8768/ 을 열어요. 처음 화면에서 "로그인 없이 쓰기" 또는 "로그인하고 쓰기"를 고를 수 있어요.
(Claude 데스크톱 앱에서는 `.claude/launch.json`의 `pyoryu-login` 설정으로 켜요.)

## 저장되는 것
- `data/users.json` — 가입자: 아이디, 소금(salt), **PBKDF2-SHA256 해시**, 가입 시각. 이름·전화번호·이메일은 받지 않고, 비밀번호 원문은 어디에도 저장하지 않아요.
- `data/records.json` — 로그인한 사람의 화면 위치와 활동 기록(띄움·주움·간직·놓아줌·답장, 편지 내용은 저장하지 않음, 최근 500건)
- `data/sessions.json` — 로그인 표(토큰)의 해시와 만료 시각(30일)
- `data/` 폴더는 `.gitignore`에 들어 있어서 GitHub에 올라가지 않아요.

## 로그인 없이 쓰기
기록을 남기지 않아요. 화면 위치도 저장하지 않고, 이 브라우저에 로그인 정보도 남기지 않아요.

## 보안 메모
- 127.0.0.1(이 컴퓨터)에서만 열려요.
- 로그인 5번 틀리면 10분간 잠겨요.
- 이 서버는 연습·시연용이에요. 인터넷에 공개해서 쓰려면 HTTPS와 제대로 된 계정 서비스가 필요해요.