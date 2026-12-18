# 안드로이드 앱 서명 키를 만들어요. (Java가 없어도 Windows 기능만으로 PKCS12 키를 만들어요)
#  - 키 파일과 비밀번호는 android-app\keystore\ 와 android-app\keystore.properties 에만 저장돼요. 둘 다 git에서 제외돼요.
#  - -SetGithubSecrets 를 주면 GitHub 저장소 Secrets에도 등록해서, GitHub Actions가 정식 서명한 APK를 만들게 해요.
#  - 이 키를 잃어버리면 같은 앱을 업데이트할 수 없으니 android-app\keystore\ 폴더를 안전한 곳에 따로 백업해 두세요.
param([switch]$SetGithubSecrets, [string]$Repo = 'betamin640-wq/pyoryu-jeju')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'keystore'
$pfx = Join-Path $dir 'release.p12'
$props = Join-Path $root 'keystore.properties'
if (Test-Path $pfx) { throw "이미 키가 있어요: $pfx  (덮어쓰지 않아요. 새로 만들려면 먼저 백업 후 지워 주세요)" }
New-Item -ItemType Directory -Force $dir | Out-Null

$chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'.ToCharArray()
$rng = New-Object Security.Cryptography.RNGCryptoServiceProvider
$b = New-Object byte[] 24; $rng.GetBytes($b)
$pw = -join ($b | ForEach-Object { $chars[$_ % $chars.Length] })
$alias = 'pyoryu'

$cert = New-SelfSignedCertificate -Subject 'CN=Pyoryu, O=Pyoryu Jeju, C=KR' -Type CodeSigningCert -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 -KeyExportPolicy Exportable -NotAfter (Get-Date).AddYears(30) -FriendlyName $alias -CertStoreLocation Cert:\CurrentUser\My
try {
  $sec = ConvertTo-SecureString $pw -AsPlainText -Force
  Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $sec | Out-Null
} finally { Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -Force }

$lines = @("storeFile=$($pfx -replace '\\','/')", "storePassword=$pw", "keyAlias=$alias", "keyPassword=$pw")
[IO.File]::WriteAllLines($props, $lines, (New-Object Text.UTF8Encoding($false)))
"서명 키를 만들었어요: $pfx"
"비밀번호는 $props 에 있어요 (화면에는 표시하지 않아요)"

if ($SetGithubSecrets) {
  $gh = 'C:\Program Files\GitHub CLI\gh.exe'
  $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($pfx))
  $b64 | & $gh secret set ANDROID_KEYSTORE_BASE64 --repo $Repo
  $pw  | & $gh secret set ANDROID_KEYSTORE_PASSWORD --repo $Repo
  $alias | & $gh secret set ANDROID_KEY_ALIAS --repo $Repo
  $pw  | & $gh secret set ANDROID_KEY_PASSWORD --repo $Repo
  "GitHub Secrets 4개를 등록했어요 (값은 GitHub에서도 다시 볼 수 없어요)"
}