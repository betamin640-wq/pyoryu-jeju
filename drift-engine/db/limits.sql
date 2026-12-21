-- =====================================================================
-- 요청 제한: 한 사람이 하루에 할 수 있는 일에 상한을 둡니다.   ※ SQL Editor에서 실행
--  이미 있던 것: 편지 띄우기 하루 5통(launch_letter), 선물 보내기·받기 하루 한도(gifts.sql)
--  이 파일이 더하는 것 (모두 최근 24시간 기준):
--    · 신고       하루 10건   (letter_reports 에 직접 넣어도 막힘: 트리거)
--    · 편지 줍기  하루 30통   (pickups 트리거)
--    · 사진·동영상 올리기 하루 10개 (Storage 업로드 정책)
--  한도는 아래 상수(10 / 30 / 10)만 바꾸면 됩니다.
-- 시험: 맨 앞에 begin; 맨 뒤에 rollback; 을 붙여 먼저 돌려 보세요.
-- 되돌리기: drop trigger report_limit on letter_reports; drop trigger pickup_limit on pickups;
--           (업로드 정책은 media.sql 의 letter_media_insert 를 다시 실행)
-- 알아 둘 것: 익명 로그인은 계정을 계속 만들 수 있어서, 이 제한은 '한 계정'의 도배를 막습니다.
--   계정 대량 생성은 Supabase 대시보드 Authentication > Rate Limits(익명 로그인 시간당 횟수)와
--   Attack Protection(CAPTCHA)에서 따로 막습니다.
-- =====================================================================

create or replace function report_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from letter_reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 10 then
    raise exception '오늘 할 수 있는 신고를 다 썼어요. 내일 다시 해 주세요';
  end if;
  return new;
end;
$$;
drop trigger if exists report_limit on letter_reports;
create trigger report_limit before insert on letter_reports for each row execute function report_limit();

create or replace function pickup_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from pickups where picker_id = new.picker_id and picked_at > now() - interval '1 day') >= 30 then
    raise exception '오늘 주울 수 있는 편지를 다 주웠어요. 내일 다시 와 주세요';
  end if;
  return new;
end;
$$;
drop trigger if exists pickup_limit on pickups;
create trigger pickup_limit before insert on pickups for each row execute function pickup_limit();

-- 업로드: 내가 올린 파일 수를 세어 한도 안일 때만 허용 (정책 안에서 직접 세면 읽기 권한 때문에 0으로 보여서 함수로 셈)
create or replace function my_upload_count() returns int
language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects
   where bucket_id = 'letter-media' and name like auth.uid()::text || '/%' and created_at > now() - interval '1 day';
$$;
revoke execute on function my_upload_count() from public, anon;
grant execute on function my_upload_count() to authenticated;

drop policy if exists letter_media_insert on storage.objects;
create policy letter_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'letter-media' and (storage.foldername(name))[1] = auth.uid()::text and public.my_upload_count() < 10);
