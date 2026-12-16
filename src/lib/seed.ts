import importedDec2026 from "@/data/imported-dec2026.json";
import { normalizeAll } from "./store/normalize-records";
import type { AppData, Employee } from "./types";

export const MASTER_USERNAME = "infocs";
export const MASTER_PASSWORD = "infocs070207";

/** 2026년 12월 엑셀(매출·호텔·파양)에서 변환한 초기 데이터 */
export function createSeedData(): AppData {
  const partial = importedDec2026 as unknown as Partial<AppData>;
  return normalizeAll(partial, importedDec2026 as unknown as AppData);
}

export function defaultEmployees(): Employee[] {
  return createSeedData().employees;
}