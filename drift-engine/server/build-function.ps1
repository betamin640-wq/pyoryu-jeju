# engine.js + drift-hour.src.js 를 합쳐 Supabase에 붙여 넣을 index.ts 하나로 만듭니다.
# engine.js 나 drift-hour.src.js 를 고친 뒤 다시 실행하세요:
#   powershell -ExecutionPolicy Bypass -File ".\drift-engine\server\build-function.ps1"
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$utf8 = New-Object Text.UTF8Encoding $false
$engine = [IO.File]::ReadAllText((Join-Path $root 'engine.js'), [Text.Encoding]::UTF8)
$src = [IO.File]::ReadAllText((Join-Path $here 'drift-hour.src.js'), [Text.Encoding]::UTF8)
$header = @'
// @ts-nocheck
// 자동으로 만든 파일입니다. 직접 고치지 말고 drift-engine/server/drift-hour.src.js 와 engine.js 를 고친 뒤
// build-function.ps1 을 다시 실행하세요.
import { createClient } from 'npm:@supabase/supabase-js@2';

'@
$out = Join-Path $here 'supabase\functions\drift-hour'
New-Item -ItemType Directory -Force $out | Out-Null
[IO.File]::WriteAllText((Join-Path $out 'index.ts'), $header + "// ===== engine.js =====`n" + $engine + "`n// ===== drift-hour =====`n" + $src, $utf8)
Write-Host "만들었습니다: $out\index.ts"
