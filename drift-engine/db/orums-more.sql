-- 표류: 오름 22곳 더하기 (2026-12)
-- plane.sql을 먼저 실행한 뒤, Supabase SQL Editor에서 이 파일을 한 번 실행하세요.
-- 서버(drift-hour)는 places 표에서 오름을 읽으므로 함수는 다시 배포하지 않아도 됩니다.
-- 좌표는 대략값입니다.
insert into places (id, name, kind, lat, lon, zone_id) values
('jeoji', '저지오름', 'orum', 33.3410, 126.2730, 'midland'),
('jeongmul', '정물오름', 'orum', 33.3320, 126.3080, 'midland'),
('wangime', '왕이메오름', 'orum', 33.3420, 126.3540, 'midland'),
('barime', '바리메오름', 'orum', 33.4040, 126.3800, 'midland'),
('eodo', '어도오름', 'orum', 33.4390, 126.3610, 'midland'),
('handae', '한대오름', 'orum', 33.3640, 126.4560, 'midland'),
('gunsan', '군산오름', 'orum', 33.2510, 126.3680, 'midland'),
('gogeunsan', '고근산', 'orum', 33.2640, 126.5050, 'midland'),
('miak', '미악산(쌀오름)', 'orum', 33.2850, 126.5470, 'midland'),
('sara', '사라오름', 'orum', 33.3710, 126.5560, 'midland'),
('yeolanji', '열안지오름', 'orum', 33.4420, 126.5350, 'midland'),
('gyeonwol', '견월악', 'orum', 33.4110, 126.5760, 'midland'),
('muljangori', '물장오리', 'orum', 33.4190, 126.6020, 'midland'),
('jeolmul', '절물오름', 'orum', 33.4380, 126.6280, 'midland'),
('sangumburi', '산굼부리', 'orum', 33.4330, 126.6920, 'midland'),
('igseungi', '이승이오름', 'orum', 33.3230, 126.6100, 'midland'),
('geoseunsemi', '거슨세미오름', 'orum', 33.4570, 126.7380, 'midland'),
('nopeun', '높은오름', 'orum', 33.4590, 126.7880, 'midland'),
('sonji', '손지오름', 'orum', 33.4440, 126.8110, 'midland'),
('daerok', '큰사슴이오름', 'orum', 33.3900, 126.7520, 'midland'),
('yeongjusan', '영주산', 'orum', 33.4000, 126.8070, 'midland'),
('ujinjebi', '우진제비오름', 'orum', 33.4880, 126.7330, 'midland')
on conflict (id) do nothing;