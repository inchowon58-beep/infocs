import { newId } from "@/lib/store/storage";
import type { ContractTemplate } from "@/lib/types";

const now = () => new Date().toISOString();

function hotelContractTemplate(): ContractTemplate {
  return {
    id: newId(),
    kind: "hotel",
    title: "호텔 위탁·숙박 이용 계약서",
    isActive: true,
    updatedAt: now(),
    body: `제 1 조 (목적)
본 계약은 갑이 운영하는 반려동물 호텔 서비스와 관련하여, 을이 반려동물의 위탁 숙박을 의뢰하고 갑이 이를 수용함에 있어 필요한 사항을 정함을 목적으로 한다.

제 2 조 (위탁 동물)
위탁 동물의 이름은 {{반려동물명}}, 품종은 {{품종}}으로 한다.

제 3 조 (숙박 기간 및 요금)
① 입실일: {{입실일}}, 퇴실일: {{퇴실일}}
② 숙박 요금: {{숙박요약}}
③ 합계: {{금액요약}}

제 4 조 (갑의 의무)
갑은 위탁 동물에 대하여 선량한 관리자의 주의로 feeding, 산책(해당 시), 위생 관리 등 계약된 서비스를 제공한다.

제 5 조 (을의 의무)
을은 입실 전 건강 상태·특이사항을 성실히 고지하고, 이용 요금을 약정한 방법으로 결제한다.

제 6 조 (동의)
을은 본 계약 내용 및 현장 안내 사항을 확인하였으며 이에 동의한다.

부칙
본 계약은 {{작성일}} 체결되었다.`,
  };
}

/** 기존 저장 데이터에 빠진 기본 양식(호텔 등)만 추가 */
export function mergeDefaultContractTemplates(
  templates: ContractTemplate[],
): ContractTemplate[] {
  const kinds = new Set(templates.map((t) => t.kind));
  const extra: ContractTemplate[] = [];
  if (!kinds.has("hotel")) extra.push(hotelContractTemplate());
  return extra.length ? [...templates, ...extra] : templates;
}

export function defaultContractTemplates(): ContractTemplate[] {
  return [
    {
      id: newId(),
      kind: "adoption",
      title: "반려동물 분양 계약서",
      isActive: true,
      updatedAt: now(),
      body: `제 1 조 (목적)
본 계약은 갑이 운영하는 반려동물 분양 사업과 관련하여, 분양 대상 동물을 을에게 인도하고 을이 이를 인수함에 있어 당사자 간 권리·의무를 정함을 목적으로 한다.

제 2 조 (분양 대상)
관리번호 {{관리번호}}, 품종 {{품종}}, 성별 {{성별}} 인 동물을 본 계약의 분양 대상으로 한다.

제 3 조 (분양 조건)
① 분양일: {{분양일}}
② 분양 형태: {{분양형태}}
③ 금액 및 내역: {{금액요약}}
④ 결제: {{결제요약}}

제 4 조 (인도·인수)
갑은 약정한 날짜·방법에 따라 분양 대상 동물을 을에게 인도하고, 을은 이를 인수·보호할 책임을 진다.

제 5 조 (동의)
을은 현장 설명·분양 조건 및 본 계약 내용을 충분히 확인하였으며 이에 동의한다.

부칙
본 계약서는 {{작성일}} 작성되었으며, 갑·을 각 1부를 보관한다.`,
    },
    {
      id: newId(),
      kind: "surrender",
      title: "파양 접수·위탁 동의서",
      isActive: true,
      updatedAt: now(),
      body: `제 1 조 (목적)
본 동의서는 반려동물 파양(위탁) 접수와 관련하여 갑과 을 간의 권리·의무 및 비용 부담에 관한 사항을 정함을 목적으로 한다.

제 2 조 (파양 대상)
이름 {{반려동물명}}, 품종 {{품종}}, 접수일 {{접수일}} 로 접수된 동물을 파양(위탁) 대상으로 한다.

제 3 조 (비용)
파양 접수·관리 등에 소요되는 비용은 {{금액요약}} 으로 하며, 을은 갑이 안내한 방법에 따라 부담한다.

제 4 조 (동의)
을은 파양 사실 및 본 동의서 내용을 확인하였으며, 갑에게 위탁·보호를 의뢰함에 동의한다.

부칙
본 동의서는 {{작성일}} 작성되었다.`,
    },
    hotelContractTemplate(),
  ];
}

export function ensureContractTemplates(
  templates: ContractTemplate[] | undefined,
): ContractTemplate[] {
  if (templates && templates.length > 0) return templates;
  return defaultContractTemplates();
}