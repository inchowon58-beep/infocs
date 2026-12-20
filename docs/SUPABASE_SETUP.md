# Supabase 연동 가이드 (INFOCS ERP)

## 멀티 업체(테넌트)

- **플랫폼 마스터** (`erp_platform_settings`, 기본 `infocs` / `infocs070207`): 모든 업체 관리 → `/platform`
- **업체 마스터**: `erp_tenants` 에 등록된 계정 — 해당 업체 ERP만 마스터 권한
- **직원**: 각 업체 DB(`payload.employees`)에만 존재 — 다른 업체 데이터 접근 불가
- **데이터 테이블**: 업체마다 `tm_업체id_app_data` (기존 단일 설치는 `app_data` + 업체 id `default`)

SQL Editor에서 [`supabase/schema.sql`](../supabase/schema.sql) 다음 [**`schema-tenants.sql`**](../supabase/schema-tenants.sql) **전체 실행**이 필요합니다.

기존 `app_data` 데이터는 업체 **`default` (지니펫)** 에 연결됩니다. 업체 ERP 마스터 기본 계정은 `store_master` / `store070207` (플랫폼 `infocs` 와 분리).

---

ERP 데이터는 **두 층**으로 저장됩니다 (Supabase 사용 시).

| 구분 | 저장 위치 | 내용 |
|------|-----------|------|
| **업무 건** | `erp_adoptions`, `erp_hotels`, `erp_surrenders`, `erp_contract_documents`, `erp_expenses` | 건마다 **row 1개** (`tenant_id` + `payload`). 저장 시 **변경분만** 동기화 |
| **설정·마스터** | 업체별 `app_data` (JSON) | 직원, 설정, 프로모션, 전화량, 이력 메타 등 (가벼운 필드) |

브라우저 `localStorage` 는 **캐시**이고, `NEXT_PUBLIC_USE_SUPABASE_DATA=true` 이면 **Supabase가 기준**입니다.  
기존 `app_data` 안에만 있던 분양·재고는 **첫 로드 시 자동으로 row 테이블로 이전**됩니다.

---

## 1. 당신이 Supabase에서 할 일

### 1-1. 프로젝트 만들기

1. [supabase.com](https://supabase.com) 로그인 → **New project**
2. 리전·비밀번호 설정 후 프로젝트 생성 (1~2분 대기)

### 1-2. SQL 실행

1. 왼쪽 **SQL Editor** → **New query**
2. 저장소의 [`supabase/schema.sql`](../supabase/schema.sql) 내용 **전체 복사** → 붙여넣기 → **Run**
3. 이어서 [`supabase/schema-tenants.sql`](../supabase/schema-tenants.sql) **전체 실행** (`erp_tenants`, `erp_platform_settings`)
4. [`supabase/schema-entity-rows.sql`](../supabase/schema-entity-rows.sql) **전체 실행** (`erp_adoptions` 등 — **대용량·재고 확장용, 필수 권장**)
5. (업체별 메뉴 on/off) [`supabase/schema-tenant-modules.sql`](../supabase/schema-tenant-modules.sql) **실행** — `erp_tenants.enabled_modules`
5. [`supabase/schema-storage-contract-assets.sql`](../supabase/schema-storage-contract-assets.sql) **전체 실행** (전자계약 **도장·서명** → Storage, JSON 용량 절감)
6. [`supabase/schema-inter-tenant-transfers.sql`](../supabase/schema-inter-tenant-transfers.sql) **전체 실행** (**업체 간 이관** · 이관 매출 정산)
7. **Table Editor** 에 `app_data` 테이블이 보이면 OK. **Storage**에 `erp-contract-assets` 버킷이 보이면 OK

### 1-3. API URL·키 복사

**Project Settings → API** (또는 **API Keys** 탭)

#### Project URL

| Supabase 화면 | Vercel / `.env.local` 변수 |
|---------------|----------------------------|
| **Project URL** | `NEXT_PUBLIC_SUPABASE_URL` |

값 예: `https://abcdefghijklmnop.supabase.co`  
**주의:** 끝에 `/` 없음, `/rest/v1` 없음, `supabase.com/dashboard/...` 주소 아님.

#### 키 종류 (2025~ 새 이름 ↔ 우리 ERP 변수명)

Supabase는 **Publishable / Secret** 키를 쓰고, 예전 **`anon` / `service_role`(JWT, `eyJ`로 시작)** 도 당분간 같이 씁니다.  
**ERP 코드 변수 이름은 그대로**이고, **값만** 새 키 또는 레거시 키 중 하나를 넣으면 됩니다.

| Supabase 대시보드 | 형식 예 | 넣을 Vercel 변수 | 노출 |
|-------------------|---------|------------------|------|
| **Publishable key** | `sb_publishable_...` | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 브라우저에 노출 가능(이름에 NEXT_PUBLIC) |
| **Secret key** | `sb_secret_...` | `SUPABASE_SERVICE_ROLE_KEY` | **서버만** — `NEXT_PUBLIC_` 금지 |
| Legacy **anon** `public` | `eyJhbGci...` (긴 JWT) | 위와 동일 → `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable 과 동일 역할 |
| Legacy **service_role** `secret` | `eyJhbGci...` (긴 JWT) | 위와 동일 → `SUPABASE_SERVICE_ROLE_KEY` | Secret 과 동일 역할 |

지금 ERP는 데이터 저장을 **Next.js API + Secret(또는 service_role)** 로 하므로, **`SUPABASE_SERVICE_ROLE_KEY`가 반드시 맞아야** 합니다.  
Publishable/anon 은 URL·원격 저장 스위치용으로 같이 두는 것을 권장합니다.

### 1-4. Vercel 환경 변수 등록 (복사용)

**Vercel → 프로젝트 → Settings → Environment Variables**

한 줄씩 **Add** (Value 에 실제 키 붙여넣기, 따옴표 없음):

| Name (이름) | Value (값) 예시 |
|-------------|-----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_xxxxxxxx` **또는** `eyJhbGciOiJI...` |
| `SUPABASE_SERVICE_ROLE_KEY` | `sb_secret_xxxxxxxx` **또는** `eyJhbGciOiJI...` |
| `NEXT_PUBLIC_USE_SUPABASE_DATA` | `true` |

- **Environment:** Production (Preview 도 쓰면 같이 체크)  
- 저장 후 **Deployments → … → Redeploy**

로컬 개발 시: 프로젝트 루트 `.env.local` 에 **위와 동일한 4줄** (git 커밋 금지).  
샘플 형식은 저장소 루트 [`.env.example`](../.env.example) 참고.

### 1-5. (선택) 지금 PC localStorage 데이터 옮기기

1. ERP 로그인 후 브라우저 개발자도구 → **Application → Local Storage** → `genipet_erp_data` 값 복사
2. Supabase **SQL Editor**:

```sql
insert into public.app_data (id, data_version, payload)
values (
  'default',
  'dec2026-phone-v1',
  '여기에_JSON_붙여넣기'::jsonb
)
on conflict (id) do update set
  payload = excluded.payload,
  data_version = excluded.data_version,
  updated_at = now();
```

JSON 안의 작은따옴표 `'` 가 많으면 [Supabase Table Editor](https://supabase.com/dashboard) → `app_data` → Insert row → `payload` 에 JSON 붙여넣기가 더 쉽습니다.

첫 로그인 시 DB가 비어 있으면 **앱이 시드 데이터를 자동 생성**합니다.

---

## 2. 코드 쪽에서 이미 해 둔 것

| 항목 | 설명 |
|------|------|
| `app_data` 스키마 | `supabase/schema.sql` |
| 서버 클라이언트 | `src/lib/supabase/admin.ts` (service role) |
| 로드/저장 | `src/lib/store/remote-app-data.ts` |
| API | `GET/PUT /api/app-data` (로그인 세션 필요) |
| 로그인 | Supabase 에 저장된 직원·마스터 비밀번호로 검증 |
| `useAppData` | 로그인 후 원격 로드 → 수정 시 Supabase 에 저장 |

`NEXT_PUBLIC_USE_SUPABASE_DATA=false` 이거나 URL 이 없으면 **예전처럼 localStorage만** 사용합니다.

---

## 3. Supabase에서 데이터가 어디에 있나

입고처·분양·계약 등 **메뉴별 테이블은 없습니다.** 전부 한 줄입니다.

| Table Editor | 설명 |
|--------------|------|
| `app_data` | **여기만 보면 됨** — `id` = `default` 행 1개 |
| `payload` 열 | JSON 클릭 → `intakeSuppliers`, `adoptions`, `contractDocuments` … |

예: 입고처 **봄봄** → `payload` → `intakeSuppliers` 배열 안 `{ "name": "봄봄", ... }`

`app_settings` 는 예전 샘플용이라 **비어 있어도 정상**입니다.

수정 후 **`updated_at`** 이 갱신되는지 확인하세요.

---

## 4. 동작 확인

1. `.env.local` 설정 후 `npm run dev` 재시작
2. 로그인 → 분양/계약 등 **한 건 수정**
3. Supabase **Table Editor → app_data → payload** 가 바뀌었는지 확인
4. 다른 브라우저(또는 시크릿)에서 로그인 → 같은 데이터가 보이면 성공

---

## 5. 오류: `permission denied for table app_data`

**원인 (둘 중 하나 또는 둘 다)**

1. **Vercel `SUPABASE_SERVICE_ROLE_KEY`에 Publishable/anon 키를 넣음**  
   → **Secret** `sb_secret_...` 또는 legacy **service_role** `eyJ...` 만 넣으세요.  
   Publishable → `NEXT_PUBLIC_SUPABASE_ANON_KEY` / Secret → `SUPABASE_SERVICE_ROLE_KEY` (서로 바꾸지 않기)

2. **예전 `schema.sql`로 RLS만 켜진 상태**  
   → Supabase **SQL Editor**에서 [`supabase/fix-app-data-grants.sql`](../supabase/fix-app-data-grants.sql) 실행 후 ERP에서 다시 저장.

Vercel 키를 고쳤다면 **Redeploy** 필수.

---

## 6. 보안 참고

- Secret / `service_role` 키는 **Next.js 서버(API)에만** 둡니다.
- `app_data`는 **RLS 끔** + 브라우저는 Supabase에 직접 안 붙음 (API 경유).
- 직원 비밀번호는 현재 JSON 안에 **평문**으로 있습니다. 나중에 해시·Supabase Auth 로 옮기는 것을 권장합니다.

---

## 7. 고객 서명 링크

1. 전자계약 → 계약 열기 → **서명 링크 만들기** → URL 복사 → 고객에게 전송  
2. 고객: `/sign/토큰` 에서 서명 → **Supabase `app_data`에 즉시 저장**  
3. 매장: **서명 상태 새로고침** 으로 반영 확인  

(자동 문자 발송은 없음 — 카톡/문자는 직원이 링크 붙여넣기)

## 8. 다음 단계 (원할 때)
- 도장/서명 **이미지**: Supabase Storage 로 분리 (JSON 용량 감소)
- 테이블 **정규화**: JSON 대신 분양/호텔별 테이블 (대규모·리포트용)

질문이나 이관 중 오류 메시지가 있으면 그대로 알려 주세요.