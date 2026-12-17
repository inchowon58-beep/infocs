-- permission denied for table app_data 해결용
-- Supabase → SQL Editor 에 붙여넣고 Run (한 번만 실행)

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON TABLE public.app_data TO service_role;
GRANT ALL ON TABLE public.app_data TO postgres;

-- API(service_role/secret key)만 쓰므로 RLS 끔. (anon 직접 접근 차단은 키 미노출로)
ALTER TABLE public.app_data DISABLE ROW LEVEL SECURITY;