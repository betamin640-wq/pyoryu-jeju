# 관리자 비밀번호를 정하고, 그 해시만 app/admin-config.js 에 저장합니다. (비밀번호 자체는 저장소에 올라가지 않아요)
# 사용법:
#   .\set-admin-password.ps1              ← 비밀번호를 무작위로 만들고 local-server\data\admin-password.txt 에만 적어 둠 (이 폴더는 git 제외)
#   .\set-admin-password.ps1 -Password "원하는비밀번호"   ← 직접 정함 (화면에 출력하지 않음)
#   .\set-admin-password.ps1 -Ask         ← 비밀번호를 화면에 보이지 않게 두 번 입력받음 (터미널 기록에도 남지 않아요, 추천)
param([string]$Password, [switch]$Ask)
$ErrorActionPreference = 'Stop'
function Read-Plain($prompt) { $s = Read-Host $prompt -AsSecureString; $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) } }
if ($Ask) {
  $p1 = Read-Plain '새 관리자 비밀번호 (12자 이상, 입력해도 화면에 안 보여요)'
  if ($p1.Length -lt 12) { throw '비밀번호는 12자 이상으로 해 주세요. 바뀐 것은 없어요.' }
  if ($p1 -ne (Read-Plain '한 번 더 입력')) { throw '두 번 입력한 비밀번호가 달라요. 바뀐 것은 없어요.' }
  $Password = $p1
}
$root = Split-Path -Parent $PSScriptRoot
$generated = $false
if (-not $Password) {
  $chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'.ToCharArray()
  $rng = New-Object Security.Cryptography.RNGCryptoServiceProvider
  $b = New-Object byte[] 18; $rng.GetBytes($b)
  $Password = -join ($b | ForEach-Object { $chars[$_ % $chars.Length] })
  $generated = $true
}
$iter = 200000
$salt = New-Object byte[] 16; (New-Object Security.Cryptography.RNGCryptoServiceProvider).GetBytes($salt)
$kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($Password, $salt, $iter, [Security.Cryptography.HashAlgorithmName]::SHA256)
$hash = $kdf.GetBytes(32)
$hex = { param($x) -join ($x | ForEach-Object { $_.ToString('x2') }) }
$cfg = "// 관리자 비밀번호 확인용 값 (해시만 들어 있어요. set-admin-password.ps1 로 만들어요)`r`nwindow.ADMIN_CFG = { iter: $iter, salt: '$(& $hex $salt)', hash: '$(& $hex $hash)' };`r`n"
[IO.File]::WriteAllText((Join-Path $root 'app\admin-config.js'), $cfg, (New-Object Text.UTF8Encoding($false)))
if ($generated) {
  $dir = Join-Path $root 'local-server\data'; New-Item -ItemType Directory -Force $dir | Out-Null
  [IO.File]::WriteAllText((Join-Path $dir 'admin-password.txt'), $Password, (New-Object Text.UTF8Encoding($false)))
  "관리자 비밀번호를 새로 만들었어요. local-server\data\admin-password.txt 에서 확인하세요. (git에는 올라가지 않아요)"
} else { "관리자 비밀번호를 바꿨어요." }
"app\admin-config.js 가 바뀌었으니 커밋·푸시해야 배포 주소에도 반영돼요."