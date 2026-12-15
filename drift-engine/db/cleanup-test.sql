-- 시험 편지 지우기: 본문이 '[시험]'으로 시작하는 편지와 그 기록(상태·이동 기록·주운 기록)을 모두 지웁니다.
-- 실제 사용자가 쓴 편지는 건드리지 않습니다. 실행 전에 첫 줄로 무엇이 지워질지 먼저 보세요.

select id, kind, left(body, 30) as body, created_at from letters where body like '[시험]%';

delete from letters where body like '[시험]%';
