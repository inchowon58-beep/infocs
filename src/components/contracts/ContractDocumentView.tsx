"use client";

import { clsx } from "clsx";
import { articlesForDocument } from "@/lib/parse-contract-body";
import { counterpartyRoleLabel } from "@/lib/contract-party";
import { contractStatusLabel } from "@/lib/contracts";
import { formatDate } from "@/lib/format";
import type { ContractDocument, ContractVendorInfo } from "@/lib/types";

type Props = {
  document: Pick<
    ContractDocument,
    | "title"
    | "kind"
    | "bodyRendered"
    | "customerName"
    | "customerPhone"
    | "customerAddress"
    | "amountSummary"
    | "createdAt"
    | "status"
    | "signatureDataUrl"
  >;
  documentNo?: string;
  vendor: ContractVendorInfo;
  className?: string;
  /** 모달·인쇄용 큰 용지 */
  variant?: "default" | "compact";
};

export function ContractDocumentView({
  document: doc,
  documentNo,
  vendor,
  className,
  variant = "default",
}: Props) {
  const partyAName = vendor.tradeName || "지니펫";
  const partyARep = vendor.representative.trim();
  const partyADisplay = partyARep
    ? `${partyAName} (대표 ${partyARep})`
    : partyAName;
  const articles = articlesForDocument(doc.bodyRendered, doc.title);
  const writtenDate =
    doc.createdAt.length >= 10
      ? formatDate(doc.createdAt.slice(0, 10))
      : formatDate(new Date().toISOString().slice(0, 10));

  const partyB = counterpartyRoleLabel(doc.kind);

  return (
    <div
      data-contract-print-source
      className={clsx(
        "contract-print-root contract-paper-scroll overflow-y-auto rounded-xl bg-slate-200/80 p-3 sm:p-6",
        variant === "compact" && "p-2 sm:p-3",
        className,
      )}
    >
      <article
        className={clsx(
          "contract-print-sheet contract-paper mx-auto bg-white text-slate-900 shadow-lg ring-1 ring-slate-200/80",
          "font-[family-name:var(--font-geist-sans)]",
          variant === "default"
            ? "max-w-[210mm] px-8 py-10 sm:px-12 sm:py-12"
            : "max-w-3xl px-6 py-8 text-[12px]",
        )}
      >
        <header className="border-b-2 border-slate-800 pb-6 text-center">
          <p className="text-[10px] font-semibold tracking-[0.35em] text-slate-500 uppercase">
            Electronic Contract
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.65rem]">
            {doc.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600">
            {documentNo ? <span>문서번호 {documentNo}</span> : null}
            <span>작성일 {writtenDate}</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              {contractStatusLabel(doc.status)}
            </span>
          </div>
        </header>

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-bold text-slate-800">계약 당사자</h2>
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="w-[22%] border border-slate-300 px-3 py-2 text-left font-semibold text-slate-700">
                  구분
                </th>
                <th className="w-[39%] border border-slate-300 px-3 py-2 text-left font-semibold text-slate-700">
                  갑 (사업자)
                </th>
                <th className="w-[39%] border border-slate-300 px-3 py-2 text-left font-semibold text-slate-700">
                  {partyB}
                </th>
              </tr>
            </thead>
            <tbody>
              <PartyRow
                label="상호·성명"
                a={partyADisplay}
                b={doc.customerName || "—"}
              />
              <PartyRow
                label="사업자등록번호"
                a={vendor.registrationNo || "—"}
                b="—"
              />
              <PartyRow
                label="연락처"
                a={vendor.phone || "—"}
                b={doc.customerPhone || "—"}
              />
              <PartyRow
                label="주소"
                a={vendor.address || "—"}
                b={doc.customerAddress || "—"}
              />
              {doc.amountSummary ? (
                <PartyRow
                  label="계약 금액"
                  a="—"
                  b={doc.amountSummary}
                  boldB
                />
              ) : null}
            </tbody>
          </table>
        </section>

        <section className="mt-10 space-y-8">
          {articles.length === 0 ? (
            <BodyFallback body={doc.bodyRendered} title={doc.title} />
          ) : (
            articles.map((art, i) => (
              <div key={i} className="contract-article">
                {art.heading ? (
                  <h3 className="mb-3 text-[15px] font-bold text-slate-900">
                    {formatArticleHeading(art.heading)}
                  </h3>
                ) : null}
                <div className="space-y-3 text-[13px] leading-[1.85] text-slate-800">
                  {art.paragraphs.map((p, j) =>
                    p === "" ? (
                      <div key={j} className="h-1" />
                    ) : (
                      <p key={j} className="pl-0 indent-0">
                        {p}
                      </p>
                    ),
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        <footer className="contract-signature-footer mt-12 overflow-visible border-t border-slate-200 pt-10 pb-4">
          <p className="text-center text-sm text-slate-700">
            위 계약 내용을 확인하였으며 이에 동의합니다.
          </p>
          <p className="mt-2 text-center text-xs text-slate-500">{writtenDate}</p>

          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <SignatureColumn
              role="갑 (사업자)"
              name={partyADisplay}
              sealLabel="(인)"
              signatureSrc={vendor.sealDataUrl}
              vendorSeal
            />
            <SignatureColumn
              role={partyB}
              name={doc.customerName || "—"}
              sealLabel="(서명)"
              signatureSrc={doc.signatureDataUrl}
              customerSignature
            />
          </div>
        </footer>
      </article>
    </div>
  );
}

function PartyRow({
  label,
  a,
  b,
  boldB,
}: {
  label: string;
  a: string;
  b: string;
  boldB?: boolean;
}) {
  return (
    <tr>
      <th className="border border-slate-300 bg-slate-50 px-3 py-2.5 text-left font-medium text-slate-600">
        {label}
      </th>
      <td className="border border-slate-300 px-3 py-2.5 text-slate-800">{a}</td>
      <td
        className={clsx(
          "border border-slate-300 px-3 py-2.5 text-slate-800",
          boldB && "font-semibold",
        )}
      >
        {b}
      </td>
    </tr>
  );
}

function SignatureColumn({
  role,
  name,
  sealLabel,
  signatureSrc,
  customerSignature,
  vendorSeal,
}: {
  role: string;
  name: string;
  sealLabel: string;
  signatureSrc?: string | null;
  customerSignature?: boolean;
  vendorSeal?: boolean;
}) {
  const showOverlay = signatureSrc && (customerSignature || vendorSeal);
  const largeSignatureSlot =
    "h-[15rem] w-[15rem] sm:h-[16.5rem] sm:w-[16.5rem]";
  const slotClass =
    vendorSeal || customerSignature ? largeSignatureSlot : "h-24 w-24";

  return (
    <div className="text-center text-[13px]">
      <p className="font-semibold text-slate-800">{role}</p>
      <p className="mt-4 text-slate-700">{name}</p>
      <div
        className={clsx(
          "contract-signature-slot relative mx-auto mt-6 grid place-items-center",
          slotClass,
          showOverlay && "mb-2",
        )}
      >
        <div
          className={clsx(
            "contract-signature-guide pointer-events-none col-start-1 row-start-1 z-0 flex items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50/80",
            vendorSeal || customerSignature ? "h-40 w-40" : "h-24 w-24",
          )}
        >
          {!signatureSrc ? (
            <span className="text-xs text-slate-400">{sealLabel}</span>
          ) : null}
        </div>
        {vendorSeal && signatureSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={signatureSrc}
            alt="사업자 도장"
            className="contract-signature-image contract-vendor-seal-img col-start-1 row-start-1 z-10 h-full w-full object-contain"
          />
        ) : null}
        {customerSignature && signatureSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={signatureSrc}
            alt="고객 서명"
            className="contract-signature-image contract-signature-customer-img col-start-1 row-start-1 z-10 h-full w-full object-contain"
          />
        ) : null}
      </div>
    </div>
  );
}

function BodyFallback({ body, title }: { body: string; title: string }) {
  const text = body
    .split(/\r?\n/)
    .filter((l, i) => !(i === 0 && l.trim() === title.trim()))
    .join("\n")
    .trim();
  return (
    <pre className="whitespace-pre-wrap font-sans text-[13px] leading-[1.85] text-slate-800">
      {text}
    </pre>
  );
}

/** `1. 제목` → `제 1 조 (제목)` 스타일로 보이게 (이미 조 형식이면 유지) */
function formatArticleHeading(raw: string): string {
  if (/^제\s*\d+\s*조/.test(raw)) return raw;
  const m = raw.match(/^(\d+)\.\s+(.+)$/);
  if (m) return `제 ${m[1]} 조 (${m[2]})`;
  return raw;
}
