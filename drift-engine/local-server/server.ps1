# 표류 로컬 서버: 앱 화면(drift-engine\app)과 가입·로그인·기록 API를 함께 보여 줍니다.
# - 이 컴퓨터(127.0.0.1)에서만 열립니다. 바깥에서는 접속할 수 없어요.
# - 가입자 정보와 기록은 이 폴더의 data\*.json 에만 저장되고, GitHub에는 올라가지 않아요(.gitignore).
# - 비밀번호는 저장하지 않고, 소금(salt)을 섞어 PBKDF2-SHA256으로 해시한 값만 저장해요(되돌릴 수 없음).
# 실행:  powershell -NoProfile -ExecutionPolicy Bypass -File server.ps1 [-Port 8768]
param([int]$Port = 8768)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = 16MB
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = (Resolve-Path (Join-Path $here '..\app')).Path.TrimEnd('\') + '\'
$dataDir = Join-Path $here 'data'
New-Item -ItemType Directory -Force $dataDir | Out-Null
$usersF = Join-Path $dataDir 'users.json'
$recF = Join-Path $dataDir 'records.json'
$sessF = Join-Path $dataDir 'sessions.json'
$ITER = 150000
$MAX_USERS = 500
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$utf8 = New-Object Text.UTF8Encoding($false)
$mime = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'; '.webp' = 'image/webp' }
$fails = @{}   # 아이디별 로그인 실패 시각 (메모리)

function New-Map { return ,(New-Object 'System.Collections.Generic.Dictionary[string,object]') }   # 앞의 쉼표: 빈 사전이 풀려서 사라지는 것을 막음
function Json-Str([string]$s) {
  $sb = New-Object Text.StringBuilder
  [void]$sb.Append('"')
  foreach ($ch in $s.ToCharArray()) {
    switch ($ch) {
      '"' { [void]$sb.Append('\"') }
      '\' { [void]$sb.Append('\\') }
      "`n" { [void]$sb.Append('\n') }
      "`r" { [void]$sb.Append('\r') }
      "`t" { [void]$sb.Append('\t') }
      default { if ([int]$ch -lt 32) { [void]$sb.Append(('\u{0:x4}' -f [int]$ch)) } else { [void]$sb.Append($ch) } }
    }
  }
  [void]$sb.Append('"')
  return $sb.ToString()
}
function To-Json($v) {   # 직접 만든 JSON 변환기 (파워셸이 감싼 값 때문에 생기는 오류를 피함)
  if ($null -eq $v) { return 'null' }
  $v = $v.PSObject.BaseObject
  if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
  if ($v -is [string]) { return (Json-Str $v) }
  if ($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal]) { return [string]::Format([Globalization.CultureInfo]::InvariantCulture, '{0}', $v) }
  if ($v -is [System.Collections.IDictionary]) {
    $parts = @(); foreach ($k in @($v.Keys)) { $parts += ((Json-Str ([string]$k)) + ':' + (To-Json $v[$k])) }
    return '{' + ($parts -join ',') + '}'
  }
  if ($v -is [System.Collections.IEnumerable]) {
    $parts = @(); foreach ($x in $v) { $parts += (To-Json $x) }
    return '[' + ($parts -join ',') + ']'
  }
  return (Json-Str ([string]$v))
}
function Load-Map($f) {
  if (Test-Path $f) { $t = [IO.File]::ReadAllText($f, $utf8); if ($t.Trim()) { return ,$ser.DeserializeObject($t) } }
  return ,(New-Map)
}
function Save-Map($f, $o) {
  $tmp = $f + '.tmp'
  [IO.File]::WriteAllText($tmp, (To-Json $o), $utf8)
  Move-Item $tmp $f -Force
}
function Rand-Bytes($n) { $b = New-Object byte[] $n; $rng.GetBytes($b); return ,$b }
function Hash-Pw([string]$pw, [byte[]]$salt, [int]$iter) {
  $k = New-Object Security.Cryptography.Rfc2898DeriveBytes($pw, $salt, $iter, [Security.Cryptography.HashAlgorithmName]::SHA256)
  try { return [Convert]::ToBase64String($k.GetBytes(32)) } finally { $k.Dispose() }
}
function Same-Text([string]$a, [string]$b) {   # 시간차 공격을 막으려고 끝까지 비교
  $x = $utf8.GetBytes($a); $y = $utf8.GetBytes($b)
  $d = $x.Length -bxor $y.Length
  for ($i = 0; $i -lt [Math]::Min($x.Length, $y.Length); $i++) { $d = $d -bor ($x[$i] -bxor $y[$i]) }
  return $d -eq 0
}
function Token-Hash([string]$t) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return [Convert]::ToBase64String($sha.ComputeHash($utf8.GetBytes($t))) } finally { $sha.Dispose() }
}
function Now-Iso { [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ') }

function Send($c, [int]$code, $obj) {
  $b = $utf8.GetBytes((To-Json $obj))
  $c.Response.StatusCode = $code
  $c.Response.ContentType = 'application/json; charset=utf-8'
  $c.Response.Headers.Add('Cache-Control', 'no-store')
  $c.Response.OutputStream.Write($b, 0, $b.Length)
}
function Fail($c, [int]$code, [string]$err) { $m = New-Map; $m['error'] = $err; Send $c $code $m }
function Read-Body($req) {
  if ($req.ContentLength64 -gt 8192) { throw 'TOO_BIG' }
  $sr = New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
  $t = $sr.ReadToEnd()
  if ($t.Length -gt 8192) { throw 'TOO_BIG' }
  if (-not $t.Trim()) { return ,(New-Map) }
  $o = $ser.DeserializeObject($t)
  if ($o -isnot [System.Collections.IDictionary]) { throw 'BAD_BODY' }
  return ,$o
}
function Get-Val($o, $k) { if ($o -is [System.Collections.Generic.IDictionary[string,object]] -and $o.ContainsKey($k)) { return $o[$k] }; return $null }
function Str($o, $k, [int]$max) {
  $v = Get-Val $o $k; if ($null -eq $v) { return '' }
  $s = [string]$v; if ($s.Length -gt $max) { $s = $s.Substring(0, $max) }; return $s
}
function Auth-User($req) {
  $h = $req.Headers['Authorization']
  if (-not $h -or -not $h.StartsWith('Bearer ')) { return $null }
  $tok = $h.Substring(7).Trim()
  if ($tok.Length -lt 20 -or $tok.Length -gt 200) { return $null }
  $sess = Load-Map $sessF
  $th = Token-Hash $tok
  if (-not $sess.ContainsKey($th)) { return $null }
  $s = $sess[$th]
  if ([DateTime]::Parse($s['exp']).ToUniversalTime() -lt [DateTime]::UtcNow) { return $null }
  return [string]$s['id']
}
function New-Session([string]$id) {
  $tok = ([BitConverter]::ToString((Rand-Bytes 32))).Replace('-', '').ToLower()
  $sess = Load-Map $sessF
  $now = [DateTime]::UtcNow
  foreach ($k in @($sess.Keys)) { if ([DateTime]::Parse($sess[$k]['exp']).ToUniversalTime() -lt $now) { [void]$sess.Remove($k) } }   # 지난 로그인 정리
  $e = New-Map; $e['id'] = $id; $e['exp'] = $now.AddDays(30).ToString('yyyy-MM-ddTHH:mm:ssZ')
  $sess[(Token-Hash $tok)] = $e
  Save-Map $sessF $sess
  return $tok
}
function Get-Rec($recs, [string]$id) {
  if (-not $recs.ContainsKey($id)) { $r = New-Map; $r['prefs'] = (New-Map); $r['events'] = (New-Object Collections.ArrayList); $recs[$id] = $r }
  $r = $recs[$id]
  if ($r['events'] -isnot [Collections.ArrayList]) { $l = New-Object Collections.ArrayList; if ($r['events']) { $l.AddRange(@($r['events'])) }; $r['events'] = $l }
  return ,$r
}

function Handle-Api($c, [string]$method, [string]$path) {
  $req = $c.Request
  $origin = $req.Headers['Origin']
  if ($origin -and $origin -notmatch '^http://(localhost|127\.0\.0\.1)(:\d+)?$') { Fail $c 403 'ORIGIN'; return }
  switch ("$method $path") {
    'POST /api/signup' {
      $b = Read-Body $req
      $id = (Str $b 'id' 40).Trim().ToLower(); $pw = Str $b 'pw' 100
      if ($id -notmatch '^[a-z0-9_]{3,20}$') { Fail $c 400 'ID_BAD'; return }
      if ($pw.Length -lt 6 -or $pw.Length -gt 64) { Fail $c 400 'PW_BAD'; return }
      $users = Load-Map $usersF
      if ($users.ContainsKey($id)) { Fail $c 409 'ID_TAKEN'; return }
      if ($users.Count -ge $MAX_USERS) { Fail $c 503 'FULL'; return }
      $salt = Rand-Bytes 16
      $u = New-Map
      $u['algo'] = 'PBKDF2-SHA256'; $u['iter'] = $ITER; $u['salt'] = [Convert]::ToBase64String($salt)
      $u['hash'] = Hash-Pw $pw $salt $ITER; $u['created'] = Now-Iso
      $users[$id] = $u; Save-Map $usersF $users
      $o = New-Map; $o['id'] = $id; $o['token'] = (New-Session $id); $o['prefs'] = (New-Map)
      Send $c 200 $o; return
    }
    'POST /api/login' {
      $b = Read-Body $req
      $id = (Str $b 'id' 40).Trim().ToLower(); $pw = Str $b 'pw' 100
      $now = [DateTime]::UtcNow
      $recent = @(); if ($fails.ContainsKey($id)) { $recent = @($fails[$id] | Where-Object { ($now - $_).TotalMinutes -lt 10 }) }
      if ($recent.Count -ge 5) { Fail $c 429 'LOCKED'; return }
      $users = Load-Map $usersF
      $ok = $false
      if ($users.ContainsKey($id)) {
        $u = $users[$id]
        $h = Hash-Pw $pw ([Convert]::FromBase64String([string]$u['salt'])) ([int]$u['iter'])
        $ok = Same-Text $h ([string]$u['hash'])
      } else {
        [void](Hash-Pw $pw (Rand-Bytes 16) $ITER)   # 없는 아이디도 같은 시간이 걸리게
      }
      if (-not $ok) { $fails[$id] = @($recent) + @($now); Start-Sleep -Milliseconds 400; Fail $c 401 'BAD_LOGIN'; return }
      $fails.Remove($id)
      $recs = Load-Map $recF
      $o = New-Map; $o['id'] = $id; $o['token'] = New-Session $id
      $pf = New-Map; if ($recs.ContainsKey($id)) { $pf = $recs[$id]['prefs'] }; $o['prefs'] = $pf
      Send $c 200 $o; return
    }
    'GET /api/me' {
      $id = Auth-User $req; if (-not $id) { Fail $c 401 'NO_AUTH'; return }
      $recs = Load-Map $recF
      $o = New-Map; $o['id'] = $id
      $pf = New-Map; if ($recs.ContainsKey($id)) { $pf = $recs[$id]['prefs'] }; $o['prefs'] = $pf
      $o['count'] = $(if ($recs.ContainsKey($id)) { @($recs[$id]['events']).Count } else { 0 })
      Send $c 200 $o; return
    }
    'POST /api/logout' {
      $tok = ([string]$req.Headers['Authorization']).Replace('Bearer ', '').Trim()
      if ($tok) { $sess = Load-Map $sessF; $th = Token-Hash $tok; if ($sess.ContainsKey($th)) { [void]$sess.Remove($th); Save-Map $sessF $sess } }
      $o = New-Map; $o['ok'] = $true; Send $c 200 $o; return
    }
    'POST /api/prefs' {
      $id = Auth-User $req; if (-not $id) { Fail $c 401 'NO_AUTH'; return }
      $b = Read-Body $req
      $p = New-Map
      $p['here'] = Str $b 'here' 40; $p['tab'] = Str $b 'tab' 8; $p['useGps'] = ((Get-Val $b 'useGps') -eq $true)
      if ((Get-Val $b 'at') -is [System.Collections.Generic.IDictionary[string,object]]) {
        $a = Get-Val $b 'at'; $at = New-Map
        $at['id'] = Str $a 'id' 40; $at['name'] = Str $a 'name' 40
        $at['lat'] = [double](Get-Val $a 'lat'); $at['lon'] = [double](Get-Val $a 'lon')
        $p['at'] = $at
      }
      $recs = Load-Map $recF; $r = Get-Rec $recs $id; $r['prefs'] = $p; Save-Map $recF $recs
      $o = New-Map; $o['ok'] = $true; Send $c 200 $o; return
    }
    'POST /api/records' {
      $id = Auth-User $req; if (-not $id) { Fail $c 401 'NO_AUTH'; return }
      $b = Read-Body $req
      $type = Str $b 'type' 12
      if (@('launch', 'pick', 'keep', 'release', 'reply') -notcontains $type) { Fail $c 400 'TYPE_BAD'; return }
      $e = New-Map
      $e['t'] = Now-Iso; $e['type'] = $type; $e['letter'] = Str $b 'letter' 60; $e['kind'] = Str $b 'kind' 10; $e['place'] = Str $b 'place' 40
      $recs = Load-Map $recF; $r = Get-Rec $recs $id
      [void]$r['events'].Add($e)
      while ($r['events'].Count -gt 500) { $r['events'].RemoveAt(0) }
      Save-Map $recF $recs
      $o = New-Map; $o['count'] = $r['events'].Count; Send $c 200 $o; return
    }
    'GET /api/records' {
      $id = Auth-User $req; if (-not $id) { Fail $c 401 'NO_AUTH'; return }
      $recs = Load-Map $recF; $r = Get-Rec $recs $id
      $ev = @($r['events']); if ($ev.Count -gt 20) { $ev = $ev[($ev.Count - 20)..($ev.Count - 1)] }
      $o = New-Map; $o['count'] = $r['events'].Count; $o['events'] = $ev; Send $c 200 $o; return
    }
    default { Fail $c 404 'NOT_FOUND'; return }
  }
}

function Handle-Static($c, [string]$path) {
  $rel = [Uri]::UnescapeDataString($path.TrimStart('/'))
  if (-not $rel) { $rel = 'index.html' }
  if ($rel -match '(^|[\\/])\.' -or $rel.Contains('..')) { $c.Response.StatusCode = 404; return }
  $f = [IO.Path]::GetFullPath((Join-Path $root $rel))
  if ($f.StartsWith($root) -and (Test-Path $f -PathType Leaf)) {
    $b = [IO.File]::ReadAllBytes($f)
    $ext = [IO.Path]::GetExtension($f).ToLower()
    $c.Response.ContentType = $(if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' })
    $c.Response.Headers.Add('Cache-Control', 'no-store')
    $c.Response.Headers.Add('X-Content-Type-Options', 'nosniff')
    $c.Response.OutputStream.Write($b, 0, $b.Length)
  } else { $c.Response.StatusCode = 404 }
}

$l = New-Object Net.HttpListener
$l.Prefixes.Add("http://127.0.0.1:$Port/")
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "표류 로컬 서버: http://localhost:$Port/  (끄려면 Ctrl+C)"
while ($l.IsListening) {
  $c = $l.GetContext()
  try {
    $path = $c.Request.Url.AbsolutePath
    $method = $c.Request.HttpMethod
    if ($path.StartsWith('/api/')) { Handle-Api $c $method $path }
    elseif ($method -eq 'GET' -or $method -eq 'HEAD') { Handle-Static $c $path }
    else { $c.Response.StatusCode = 405 }
  } catch {
    $code = 500; $err = 'SERVER'
    if ("$($_.Exception.Message)" -in @('TOO_BIG', 'BAD_BODY')) { $code = 400; $err = "$($_.Exception.Message)" }
    try { [IO.File]::AppendAllText((Join-Path $dataDir 'server.log'), ((Now-Iso) + ' ' + $_.Exception.Message + [Environment]::NewLine), $utf8) } catch {}
    try { Fail $c $code $err } catch {}
  }
  try { $c.Response.Close() } catch {}
}
