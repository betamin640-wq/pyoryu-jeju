# 기상청 초단기실황 연결 확인
# 제주 7개 날씨 지역의 지금 풍향·풍속·1시간 강수량을 불러와 표로 보여 줍니다.
#
# 실행: powershell -ExecutionPolicy Bypass -File .\drift-engine\test-kma.ps1
# 인증키는 실행할 때 붙여 넣습니다. 화면에 보이지 않고 어디에도 저장하지 않습니다.
# (환경 변수 KMA_SERVICE_KEY가 있으면 그것을 씁니다.)
#
# 키는 두 종류 모두 됩니다.
#  - 기상청 API허브(apihub.kma.go.kr) 인증키: 22자 정도의 짧은 키
#  - 공공데이터포털(data.go.kr) 인증키: 긴 키 (Encoding/Decoding 어느 쪽이든)
# 키 모양을 보고 먼저 시도할 곳을 고르고, 안 되면 다른 곳도 시도합니다.

param([string]$Key = $env:KMA_SERVICE_KEY)

[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

if (-not $Key) {
    $secure = Read-Host '기상청 인증키를 붙여 넣고 Enter' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $Key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
$Key = $Key.Trim()
if (-not $Key) { Write-Host '인증키가 비어 있습니다.' -ForegroundColor Red; exit 1 }
Write-Host ("붙여 넣은 키 길이: {0}자" -f $Key.Length)

# 날씨 지역 (db/seed.sql과 같은 격자)
$zones = @(
    @{ id = 'jeju';     name = '제주시';    nx = 53; ny = 38 },
    @{ id = 'seongsan'; name = '성산';      nx = 60; ny = 37 },
    @{ id = 'pyoseon';  name = '표선';      nx = 58; ny = 34 },
    @{ id = 'seogwipo'; name = '서귀포';    nx = 53; ny = 32 },
    @{ id = 'daejeong'; name = '대정';      nx = 48; ny = 32 },
    @{ id = 'hallim';   name = '한림·협재'; nx = 48; ny = 36 },
    @{ id = 'midland';  name = '중산간';    nx = 53; ny = 35 }
)

# 초단기실황은 정각 기준, 보통 40분 이후에 조회됨. 그 전이면 한 시간 전 자료.
$kst = [DateTime]::UtcNow.AddHours(9)
if ($kst.Minute -lt 40) { $kst = $kst.AddHours(-1) }
$baseDate = $kst.ToString('yyyyMMdd')
$baseTime = $kst.ToString('HH') + '00'
Write-Host ("기준 시각: {0} {1}:00 (한국 시간)" -f $baseDate, $kst.ToString('HH'))
Write-Host ''

$providerName = @{ apihub = '기상청 API허브'; datagokr = '공공데이터포털' }

function Get-KmaUrl([string]$provider, $z) {
    $q = "pageNo=1&numOfRows=20&dataType=JSON&base_date=$baseDate&base_time=$baseTime&nx=$($z.nx)&ny=$($z.ny)"
    if ($provider -eq 'apihub') {
        return "https://apihub.kma.go.kr/api/typ02/openApi/VilageFcstInfoService_2.0/getUltraSrtNcst?$q&authKey=$([Uri]::EscapeDataString($Key))"
    }
    # 공공데이터포털: Encoding 키(%2B 등이 섞인 키)는 그대로, Decoding 키는 주소용으로 바꿔서 씀
    if ($Key -match '%[0-9A-Fa-f]{2}') { $k = $Key } else { $k = [Uri]::EscapeDataString($Key) }
    return "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst?serviceKey=$k&$q"
}

# 결과: @{ ok; vals; msg }
function Invoke-Kma([string]$provider, $z) {
    try {
        $res = Invoke-WebRequest -Uri (Get-KmaUrl $provider $z) -UseBasicParsing -TimeoutSec 20
        $text = [Text.Encoding]::UTF8.GetString($res.RawContentStream.ToArray())
    } catch {
        $status = 0
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        return @{ ok = $false; msg = "HTTP $status - $($_.Exception.Message)"; auth = ($status -eq 401 -or $status -eq 403) }
    }
    if ($text.TrimStart().StartsWith('<')) {
        $m = [regex]::Match($text, '<returnAuthMsg>(.*?)</returnAuthMsg>')
        if (-not $m.Success) { $m = [regex]::Match($text, '<resultMsg>(.*?)</resultMsg>') }
        $msg = if ($m.Success) { $m.Groups[1].Value } else { $text.Substring(0, [Math]::Min(200, $text.Length)) }
        return @{ ok = $false; msg = $msg; auth = ($msg -match 'KEY|AUTH') }
    }
    try { $json = $text | ConvertFrom-Json } catch {
        return @{ ok = $false; msg = '응답을 읽지 못함: ' + $text.Substring(0, [Math]::Min(200, $text.Length)); auth = $false }
    }
    $code = $json.response.header.resultCode
    if ($code -ne '00') {
        return @{ ok = $false; msg = "$code $($json.response.header.resultMsg)"; auth = ($json.response.header.resultMsg -match 'KEY|AUTH') }
    }
    $vals = @{}
    foreach ($it in $json.response.body.items.item) { $vals[$it.category] = $it.obsrValue }
    return @{ ok = $true; vals = $vals }
}

function Get-DirName([double]$deg) {
    $names = '북', '북동', '동', '남동', '남', '남서', '서', '북서'
    return $names[[int][Math]::Round($deg / 45) % 8] + '풍'
}

# 1) 어느 쪽 키인지 첫 지역으로 확인
if ($Key.Length -le 40 -and $Key -notmatch '[%+/=]') { $order = 'apihub', 'datagokr' } else { $order = 'datagokr', 'apihub' }
$provider = $null
$first = $null
foreach ($p in $order) {
    Write-Host "$($providerName[$p])에 연결해 보는 중..."
    $r = Invoke-Kma $p $zones[0]
    if ($r.ok) { $provider = $p; $first = $r; break }
    Write-Host "  실패: $($r.msg)" -ForegroundColor DarkYellow
}

if (-not $provider) {
    Write-Host ''
    Write-Host '두 곳 모두 인증키를 받아 주지 않았습니다. 확인할 것:' -ForegroundColor Red
    Write-Host '  1) 기상청 API허브: 로그인 > 해당 API(단기예보 > 초단기실황) "활용신청"을 했는지' -ForegroundColor Yellow
    Write-Host '     API허브는 키 발급과 별도로, 쓰려는 API마다 활용신청이 필요합니다.' -ForegroundColor Yellow
    Write-Host '  2) 공공데이터포털: 마이페이지에서 "기상청_단기예보 조회서비스"가 승인 상태인지' -ForegroundColor Yellow
    Write-Host '  3) 신청 직후라면 1~2시간 뒤 다시 해 보기' -ForegroundColor Yellow
    Write-Host '  4) 키를 복사할 때 앞뒤 글자가 빠지지 않았는지' -ForegroundColor Yellow
    exit 1
}
Write-Host ("연결됨: {0}" -f $providerName[$provider]) -ForegroundColor Green
Write-Host ''

# 2) 7개 지역 모두 불러오기
$rows = @()
$ok = 0
for ($i = 0; $i -lt $zones.Count; $i++) {
    $z = $zones[$i]
    if ($i -eq 0) { $r = $first } else { $r = Invoke-Kma $provider $z }
    if (-not $r.ok) { Write-Host "$($z.name): 오류 - $($r.msg)" -ForegroundColor Red; continue }
    $v = $r.vals
    $rows += [PSCustomObject]@{
        '지역'         = $z.name
        '격자'         = "$($z.nx),$($z.ny)"
        '풍향'         = "{0} ({1}°)" -f (Get-DirName ([double]$v['VEC'])), $v['VEC']
        '풍속(m/s)'    = $v['WSD']
        '1시간 비(mm)' = $v['RN1']
        '기온(°C)'     = $v['T1H']
    }
    $ok++
}

if ($rows.Count -gt 0) { $rows | Format-Table -AutoSize }
if ($ok -eq $zones.Count) {
    Write-Host "연결 성공: 7개 지역 모두 받았습니다. (키 종류: $($providerName[$provider]))" -ForegroundColor Green
} else {
    Write-Host "일부만 성공: $ok / $($zones.Count) 지역" -ForegroundColor Yellow
}
