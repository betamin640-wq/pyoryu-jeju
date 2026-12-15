-- =====================================================================
-- 매시 45분에 서버 함수 drift-hour 자동 실행
-- 서버 함수를 배포하고 dryRun 시험이 성공한 뒤에 실행하세요.
--
-- 아래 두 군데 <...> 를 바꾼 뒤 SQL Editor에서 Run:
--   <프로젝트ID>     : Project URL https://abcd1234.supabase.co 의 abcd1234
--   <CRON_SECRET 값> : Edge Functions > Secrets 에 넣은 CRON_SECRET 과 같은 값
-- 이 값들은 Vault(암호화 저장소)에 들어가고, 이 SQL 기록에는 남기지 않는 것이 좋습니다.
-- 실행 뒤 SQL Editor 탭의 내용은 지워 주세요.
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://<프로젝트ID>.supabase.co/functions/v1/drift-hour', 'drift_hour_url');
select vault.create_secret('<CRON_SECRET 값>', 'drift_cron_secret');

-- 기상청 초단기실황은 정각 40분쯤 나오므로 45분에 부름 (pg_cron 시각은 UTC지만 "매시 45분"이라 상관없음)
select cron.schedule('drift-hour', '45 * * * *', $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'drift_hour_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'drift_cron_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000);
$$);

-- 확인용
--   select * from cron.job;                                         -- 등록된 작업
--   select * from cron.job_run_details order by start_time desc limit 5;
--   select * from net._http_response order by created desc limit 5; -- 함수 응답
--   select * from engine_runs order by hour_at desc limit 5;        -- 엔진이 돈 기록
-- 멈추기
--   select cron.unschedule('drift-hour');
