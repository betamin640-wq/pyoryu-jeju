# 배포한 서버 함수 drift-hour를 한 번 불러 봅니다.
#   기본은 시험 모드(dryRun): 기상청 날씨를 받고 엔진을 돌려 보기만 하고 저장하지 않습니다.
#   실제로 저장하며 한 시간 진행하려면 -Real 을 붙이세요.
# 실행:
#   powershell -ExecutionPolicy Bypass -File ".\drift-engine\server\test-function.ps1"
param([string]$ProjectId, [switch]$Real)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

if (-not $ProjectId) { $ProjectId = Read-Host 'Supabase 프로젝트 ID (https://여기.supabase.co 의 "여기")' }
$ProjectId = $ProjectId.Trim() -replace '^https?://', '' -replace '\.supabase\.co.*$', ''
$secretFile = Join-Path $HOME 'pyoryu-cron-secret.txt'
if (Test-Path $secretFile) {
  $secret = (Get-Content $secretFile -Raw).Trim()
  Write-Host "CRON_SECRET: $secretFile 에서 읽었습니다 ($($secret.Length)자)"
} else {
  $sec = Read-Host 'CRON_SECRET 값을 붙여 넣고 Enter (화면에 보이지 않습니다)' -AsSecureString
  $secret = ([Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))).Trim()
  Write-Host "붙여 넣은 값 길이: $($secret.Length)자"
}

$url = "https://$ProjectId.supabase.co/functions/v1/drift-hour"
$body = if ($Real) { '{}' } else { '{"dryRun":true}' }
Write-Host ''
Write-Host ("부르는 중: $url " + $(if ($Real) { '(실제 저장)' } else { '(시험 모드, 저장 안 함)' }))
try {
  $raw = Invoke-WebRequest -Method Post -Uri $url -Headers @{ 'x-cron-secret' = $secret } `
    -ContentType 'application/json' -Body $body -UseBasicParsing -TimeoutSec 90
  $r = [Text.Encoding]::UTF8.GetString($raw.RawContentStream.ToArray()) | ConvertFrom-Json
} catch {
  $msg = $_.Exception.Message
  $resp = $_.Exception.Response
  if ($resp) {
    $reader = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
    $msg = "HTTP $([int]$resp.StatusCode) " + $reader.ReadToEnd()
  }
  Write-Host "실패: $msg" -ForegroundColor Red
  Write-Host ''
  Write-Host '확인할 것:'
  Write-Host '  401 → CRON_SECRET 이 Secrets 값과 다르거나, 함수 설정에서 "Verify JWT"가 켜져 있음'
  Write-Host '  404 → 함수 이름이 drift-hour 가 아니거나 프로젝트 ID가 다름'
  Write-Host '  500 → 아래 오류 문구 확인 (KMA_SERVICE_KEY 없음, server.sql 미실행 등)'
  exit 1
}

Write-Host ''
Write-Host "기준 시각: $($r.kst) (한국 시간)"
if ($r.skipped) { Write-Host $r.skipped -ForegroundColor Yellow; exit 0 }
$rows = foreach ($p in $r.weather.PSObject.Properties) {
  [pscustomobject]@{ 지역 = $p.Name; '풍향(도)' = [math]::Round($p.Value.vec); '풍속(m/s)' = $p.Value.wsd; '1시간 비(mm)' = $p.Value.rn1; 대체값 = $(if ($p.Value.fallback) { '예' } else { '' }) }
}
$rows | Format-Table -AutoSize
Write-Host "떠 있는 병: $($r.items)개, 이번 시간에 움직인 병: $($r.moved)개, 새 기록: $($r.events)개"
if ($r.saved) { Write-Host "저장됨: $($r.saved | ConvertTo-Json -Compress)" -ForegroundColor Green }
elseif (-not $Real) { Write-Host '시험 모드라 저장하지 않았습니다. 문제없으면 db/cron.sql 로 자동 실행을 켜세요.' -ForegroundColor Green }
