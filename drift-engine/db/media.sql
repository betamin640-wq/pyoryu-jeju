-- =====================================================================
-- 편지에 사진·동영상 붙이기 (Storage 보관함 + 권한)   ※ SQL Editor에서 한 번 실행
--  - 비공개 보관함 'letter-media' (사진은 앱이 줄여서 올림, 동영상은 20MB까지)
--  - 올리기: 로그인한 사람이 자기 폴더(<내 id>/…)에만
--  - 보기:   그 편지를 읽을 수 있는 사람(쓴 사람, 주운 사람)만. 앱은 1시간짜리 임시 주소로 보여 줌
--  - letters.photo_path 는 자기 폴더 파일만 가리킬 수 있게 막음 (남의 파일 주소를 끼워 넣는 것 방지)
-- 되돌리기: drop trigger letters_photo_guard on letters; drop policy ... (아래 이름들)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('letter-media', 'letter-media', false, 20971520,
        array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update
  set public = false, file_size_limit = 20971520,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'];

drop policy if exists letter_media_insert on storage.objects;
create policy letter_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'letter-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists letter_media_select on storage.objects;
create policy letter_media_select on storage.objects for select to authenticated
  using (bucket_id = 'letter-media' and exists (
    select 1 from public.letters l where l.photo_path = storage.objects.name and public.can_read_letter(l.id)));

-- 편지에 붙이는 경로는 쓴 사람 자신의 폴더만
create or replace function letters_photo_guard() returns trigger language plpgsql as $$
begin
  if new.photo_path is not null and new.photo_path not like new.author_id::text || '/%' then
    raise exception '첨부 경로가 올바르지 않습니다';
  end if;
  return new;
end;
$$;
drop trigger if exists letters_photo_guard on letters;
create trigger letters_photo_guard before insert on letters for each row execute function letters_photo_guard();
