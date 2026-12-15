# 엑셀 양식(template/survey_template.xlsx)을 만드는 스크립트. 양식 내용을 바꿀 때만 다시 실행합니다.
# 한글이 깨지지 않도록 UTF-8로 읽어서 실행하세요:
#   powershell -NoProfile -Command "& ([scriptblock]::Create([IO.File]::ReadAllText('<이 파일 경로>',[Text.Encoding]::UTF8))) -Out '<저장할 xlsx 경로>'"
# -SurveyJson 을 주면 그 파일의 설문(제목·설명·문항)으로 엑셀을 만들고, 생략하면 기본 양식(제주 예시 10문항)을 만듭니다.
param([Parameter(Mandatory)][string]$Out, [string]$SurveyJson = '')

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Esc([string]$s) { [Security.SecurityElement]::Escape($s) }
function ColName([int]$i) { $n = ''; $i++; while ($i -gt 0) { $m = ($i - 1) % 26; $n = [char](65 + $m) + $n; $i = [math]::Floor(($i - 1) / 26) }; $n }

# 셀 값은 모두 문자열(inlineStr)로 저장. $style: 0=기본, 1=머리글, 2=줄바꿈
function Cell([int]$c, [int]$r, $v, [int]$style = 2) {
  if ($null -eq $v -or "$v" -eq '') { return '' }
  $ref = (ColName $c) + $r
  "<c r=`"$ref`" s=`"$style`" t=`"inlineStr`"><is><t xml:space=`"preserve`">$(Esc "$v")</t></is></c>"
}
function Row([int]$r, $cells, [int]$style = 2, $ht = $null) {
  $x = ''
  for ($i = 0; $i -lt $cells.Count; $i++) { $x += Cell $i $r $cells[$i] $style }
  $h = if ($ht) { " ht=`"$ht`" customHeight=`"1`"" } else { '' }
  "<row r=`"$r`"$h>$x</row>"
}

# ───────── 문항 데이터 (docs/설문지.md 와 동일) ─────────
$Q = @(
  @(1, '연령대를 선택해 주세요.', '객관식', 'O', '', '10대 이하', '20대', '30대', '40대', '50대', '60대 이상'),
  @(2, '제주 여행은 어떻게 오셨나요?', '객관식', 'O', '', '혼자', '연인·배우자와 둘이', '친구와', '아이를 동반한 가족', '부모님·친척 등 가족 여럿', '기타'),
  @(3, '제주 여행에서 가장 불편했던 점은 무엇인가요? (최대 2개 선택)', '체크박스', 'O', '', '대중교통 이용 (배차 간격, 노선 정보)', '렌터카·운전 (주차, 낯선 도로, 사고 걱정)', '맛집·카페 정보 (광고성 후기, 대기 시간)', '관광지 정보 (혼잡도, 운영 시간, 휴무)', '숙소 (정보 부족, 위치, 가격)', '날씨 변화 (비·바람으로 일정 변경)', '언어·소통 문제', '기타'),
  @(4, '여행 일정은 주로 어떻게 짜셨나요?', '객관식', 'O', '', '출발 전에 시간대별로 꼼꼼히 계획', '큰 틀만 정하고 현지에서 정함', '계획 없이 그때그때 이동', '여행사·패키지 일정을 따름'),
  @(5, '여행 중 정보를 주로 어디에서 찾으셨나요? (복수 선택 가능)', '체크박스', 'O', '', '네이버·카카오 등 지도 앱', '인스타그램·유튜브 등 SNS', '블로그·커뮤니티 후기', '지인 추천', '제주 공식 관광 사이트·앱', '현지 주민·숙소 사장님께 직접 물어봄'),
  @(6, '현지에서 다음 상황이 얼마나 자주 있었나요?', '그리드', 'O', '전혀 없음, 가끔, 자주', '날씨 때문에 계획을 바꿔야 했다', '사람이 너무 많아 보지 못하고 돌아섰다', '가려던 곳이 휴무이거나 영업이 끝났다', '길을 잃거나 이동 시간을 잘못 계산했다'),
  @(7, '가장 큰 아쉬움은 무엇이었나요?', '객관식', 'O', '', '유명한 곳만 가서 비슷비슷한 여행이 되었다', '현지인만 아는 숨은 장소를 알지 못했다', '이동에 시간을 너무 많이 썼다', '비용이 예상보다 많이 들었다', '특별한 아쉬움은 없었다'),
  @(8, '아래 기능 중 앱에 있다면 가장 쓸 것 같은 것은 무엇인가요? (최대 2개 선택)', '체크박스', 'O', '', '실시간 날씨에 맞춘 장소·일정 추천', '관광지 실시간 혼잡도·운영 정보', '현지인이 남긴 숨은 장소·이야기', '이동 경로·소요 시간 자동 계산', '여행 기록 자동 정리(사진·위치·메모)', '기타'),
  @(9, '여행 중 여행 앱을 사용하는 방식으로 가장 가까운 것은?', '객관식', 'O', '', '필요할 때만 잠깐 확인한다', '이동할 때마다 수시로 확인한다', '앱을 따로 설치하지 않고 웹으로 확인한다', '앱 없이 여행하는 편이다'),
  @(10, '제주 여행 중 겪은 불편이나, 앱이 있었다면 좋았겠다고 생각한 순간을 자유롭게 적어 주세요.', '장문형', 'X', '')
)
$FormTitle = '제주 여행 불편 사항 설문지'
$FormDesc = '안녕하세요. 제주 여행자를 위한 앱을 준비하고 있습니다. 여행 중 겪은 불편을 알려주시면 앱을 만드는 데 큰 도움이 됩니다. 소요 시간은 약 3분이며, 응답은 통계 목적으로만 사용됩니다.'
if ($SurveyJson) {
  $j = [IO.File]::ReadAllText($SurveyJson, [Text.Encoding]::UTF8) | ConvertFrom-Json
  $FormTitle = $j.title; $FormDesc = $j.description
  $Q = @(); $n = 0
  foreach ($item in $j.questions) {   # 주의: PowerShell은 대소문자를 구분하지 않아 $q 를 쓰면 $Q 를 덮어쓴다
    $n++
    $colsText = if ($item.cols) { $item.cols -join ', ' } else { '' }
    $line = New-Object System.Collections.ArrayList
    [void]$line.AddRange(@($n, [string]$item.text, [string]$item.type, [string]$item.required, $colsText))
    foreach ($o in @($item.options)) { if ($o) { [void]$line.Add([string]$o) } }
    $Q += , $line.ToArray()
  }
}
$MaxOpt = [math]::Max(12, ($Q | ForEach-Object { $_.Count - 5 } | Measure-Object -Maximum).Maximum)
$head = @('번호', '질문', '유형', '필수', '그리드 열 (쉼표로 구분)') + (1..$MaxOpt | ForEach-Object { "보기·행 $_" })

$ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
$lastCol = ColName ($head.Count - 1)

# 시트1: 문항
$rows = Row 1 $head 1 30
for ($i = 0; $i -lt $Q.Count; $i++) { $rows += Row ($i + 2) $Q[$i] 2 }
$cols = '<cols><col min="1" max="1" width="7" customWidth="1"/><col min="2" max="2" width="48" customWidth="1"/><col min="3" max="4" width="10" customWidth="1"/><col min="5" max="5" width="24" customWidth="1"/><col min="6" max="' + ($head.Count) + '" width="30" customWidth="1"/></cols>'
$dv = '<dataValidations count="2">' +
  '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="C2:C200"><formula1>"객관식,체크박스,장문형,그리드"</formula1></dataValidation>' +
  '<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="D2:D200"><formula1>"O,X"</formula1></dataValidation></dataValidations>'
$sheet1 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + "<worksheet $ns><sheetViews><sheetView workbookViewId=`"0`" tabSelected=`"1`"><pane xSplit=`"2`" ySplit=`"1`" topLeftCell=`"C2`" activePane=`"bottomRight`" state=`"frozen`"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight=`"18`"/>$cols<sheetData>$rows</sheetData>$dv</worksheet>"

# 시트2: 폼 정보
$rows2 = (Row 1 @('폼 제목', $FormTitle) 2) + (Row 2 @('폼 설명', $FormDesc) 2 75)
$rows2 = $rows2 -replace 's="2"><is><t xml:space="preserve">폼 (제목|설명)', 's="1"><is><t xml:space="preserve">폼 $1'
$sheet2 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + "<worksheet $ns><sheetFormatPr defaultRowHeight=`"18`"/><cols><col min=`"1`" max=`"1`" width=`"12`" customWidth=`"1`"/><col min=`"2`" max=`"2`" width=`"90`" customWidth=`"1`"/></cols><sheetData>$rows2</sheetData></worksheet>"

# 시트3: 작성 방법
$help = @(
  '■ 작성 방법',
  '',
  '1. "문항" 시트에 질문을 한 줄에 하나씩 적습니다. 예시 10문항은 지우고 새로 적어도 됩니다.',
  '2. 번호: 1, 2, 3 …  입력하면 폼에 "Q1. 질문" 형태로 들어갑니다. 비워 두면 질문 글자만 들어갑니다.',
  '3. 유형: 객관식 / 체크박스 / 장문형 / 그리드 중 하나를 목록에서 고릅니다.',
  '    - 객관식: 하나만 선택     - 체크박스: 여러 개 선택     - 장문형: 서술형(보기 없음)',
  '    - 그리드: 표 형태(행마다 열 중 하나 선택)',
  '4. 필수: O(꼭 답해야 함) 또는 X. 비워 두면 장문형은 X, 나머지는 O로 처리합니다.',
  '5. 보기·행 1 ~ 12: 보기를 왼쪽부터 차례로 적습니다. 빈 칸은 건너뜁니다. 그리드 유형이면 여기에 "행"을 적습니다.',
  '6. 그리드 열: 그리드 유형일 때만 적습니다. 쉼표로 구분합니다. 예) 전혀 없음, 가끔, 자주',
  '7. "폼 정보" 시트에는 폼 제목과 설명을 적습니다.',
  '8. 저장(.xlsx)한 뒤, 구글 폼 화면의 확장프로그램 패널에서 이 파일을 올리세요.',
  '',
  '※ "최대 2개 선택" 같은 응답 개수 제한은 자동으로 설정되지 않습니다. 필요하면 폼에서 직접 설정하세요.',
  '※ 보기는 한 문항에 최대 12개까지 적을 수 있습니다.'
)
$rows3 = ''
for ($i = 0; $i -lt $help.Count; $i++) { $rows3 += Row ($i + 1) @($help[$i]) $(if ($i -eq 0) { 1 } else { 0 }) }
$sheet3 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + "<worksheet $ns><sheetFormatPr defaultRowHeight=`"20`"/><cols><col min=`"1`" max=`"1`" width=`"110`" customWidth=`"1`"/></cols><sheetData>$rows3</sheetData></worksheet>"

$styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + "<styleSheet $ns>" +
  '<fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F6F8B"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D7DE"/></left><right style="thin"><color rgb="FFD0D7DE"/></right><top style="thin"><color rgb="FFD0D7DE"/></top><bottom style="thin"><color rgb="FFD0D7DE"/></bottom><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

$workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + "<workbook $ns xmlns:r=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships`"><bookViews><workbookView activeTab=`"0`"/></bookViews><sheets><sheet name=`"문항`" sheetId=`"1`" r:id=`"rId1`"/><sheet name=`"폼 정보`" sheetId=`"2`" r:id=`"rId2`"/><sheet name=`"작성 방법`" sheetId=`"3`" r:id=`"rId3`"/></sheets></workbook>"
$wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
$rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
$ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'

$parts = [ordered]@{
  '[Content_Types].xml'        = $ct
  '_rels/.rels'                = $rootRels
  'xl/workbook.xml'            = $workbook
  'xl/_rels/workbook.xml.rels' = $wbRels
  'xl/styles.xml'              = $styles
  'xl/worksheets/sheet1.xml'   = $sheet1
  'xl/worksheets/sheet2.xml'   = $sheet2
  'xl/worksheets/sheet3.xml'   = $sheet3
}

if (Test-Path -LiteralPath $Out) { Remove-Item -LiteralPath $Out -Force }
$utf8 = New-Object Text.UTF8Encoding($false)
$fs = [IO.File]::Open($Out, 'Create')
$zip = New-Object IO.Compression.ZipArchive($fs, [IO.Compression.ZipArchiveMode]::Create)
foreach ($k in $parts.Keys) {
  $e = $zip.CreateEntry($k, [IO.Compression.CompressionLevel]::Optimal)
  $s = $e.Open(); $b = $utf8.GetBytes($parts[$k]); $s.Write($b, 0, $b.Length); $s.Close()
}
$zip.Dispose(); $fs.Dispose()
Write-Host "만들었습니다: $Out ($((Get-Item -LiteralPath $Out).Length) bytes)"
