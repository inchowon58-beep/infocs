# 지니펫 내부 ERP

반려동물 매장 매출·원가·지출·급여·세무 통합 관리 (Next.js App Router + Supabase + LocalStorage 폴백).

## 로컬 실행

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 접속.

### 데모 계정

| 구분 | 아이디 | 비밀번호 |
|------|--------|----------|
| 마스터 | `infocs` | `infocs070207` |
| 직원 | `in1` ~ `in3` | 동일 |

DB 미연결 시 모든 데이터는 브라우저 `localStorage`에 저장됩니다.

초기 데이터는 `2026-12` 엑셀(매출·호텔·파양)에서 변환된 `src/data/imported-dec2026.json` 입니다.  
재변환: `python scripts/import_excel_dec2026.py` (엑셀 비밀번호는 스크립트 내 `PWD` 참고).

## Supabase 연동

1. `supabase/schema.sql`을 Supabase SQL Editor에서 실행
2. `.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `AUTH_SECRET` 설정
3. 재배포 / 재시작

## Vercel 배포

- Root Directory: 프로젝트 루트 (`package.json` 위치)
- Environment Variables: `.env.local.example` 참고

## 빌드

```bash
npm run build
```