# 작업이 끝날 때마다 바뀐 파일을 자동으로 커밋합니다 (Claude Code Stop 훅).
# 바뀐 것이 없으면 아무것도 하지 않습니다. 비밀 파일은 .gitignore가 막습니다.
$ErrorActionPreference = 'Continue'
$git = Join-Path $env:ProgramFiles 'Git\cmd\git.exe'
$repo = Split-Path (Split-Path $PSScriptRoot)
try {
  Set-Location -LiteralPath $repo
  if (-not (Test-Path (Join-Path $repo '.git'))) { exit 0 }
  & $git -c core.safecrlf=false add -A *>$null
  $changed = @(& $git -c core.quotepath=false diff --cached --name-only)
  if ($changed.Count -eq 0) { exit 0 }
  $first = Split-Path $changed[0] -Leaf
  $what = if ($changed.Count -eq 1) { $first } else { "$first 외 $($changed.Count - 1)개" }
  $msg = "자동 저장: $(Get-Date -Format 'yyyy-MM-dd HH:mm') · $what"
  & $git commit -q -m $msg *>$null
  if ($LASTEXITCODE -eq 0) { Write-Output ('{"systemMessage":"' + ($msg -replace '"', "'") + '"}') }
} catch { exit 0 }
