-- 업체명이 「기본 업체 (기존 데이터)」 등으로 남아 있을 때 한 번 실행
update public.erp_tenants
set name = '지니펫'
where id = 'default'
   or name like '%기본 업체%'
   or name like '%기존 데이터%';