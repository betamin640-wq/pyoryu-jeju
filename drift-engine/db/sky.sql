-- 하늘상태(기상청 SKY): 1 맑음, 3 구름 많음, 4 흐림. 값이 없으면 null (앱은 비 여부로 어림)
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run. 여러 번 돌려도 안전합니다.
alter table weather_obs add column if not exists sky smallint check (sky in (1, 3, 4));
