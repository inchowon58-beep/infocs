/** 인쇄 시 모달·스크롤 제한을 피하기 위해 계약서 DOM을 body에 복제 후 인쇄 */
export function printContractFromPage(): void {
  const source = document.querySelector<HTMLElement>(
    "[data-contract-print-source]",
  );
  if (!source) {
    window.print();
    return;
  }

  document.querySelector(".contract-print-clone")?.remove();

  const clone = source.cloneNode(true) as HTMLElement;
  clone.classList.add("contract-print-clone");
  clone.removeAttribute("data-contract-print-source");
  document.body.appendChild(clone);

  const cleanup = () => {
    clone.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => window.print());
  });
}