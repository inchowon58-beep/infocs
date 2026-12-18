import type { MicrochipKind } from "@/lib/types";

export const MICROCHIP_OPTIONS: { value: MicrochipKind; label: string }[] = [
  { value: "", label: "미선택" },
  { value: "external", label: "외장칩" },
  { value: "internal", label: "내장칩" },
];

export function microchipKindLabel(kind: MicrochipKind | undefined): string {
  return MICROCHIP_OPTIONS.find((o) => o.value === (kind ?? ""))?.label ?? "—";
}

export function normalizeMicrochipKind(value: unknown): MicrochipKind {
  if (value === "external" || value === "internal") return value;
  return "";
}