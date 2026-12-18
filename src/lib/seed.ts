import { createDemoAppData } from "./demo-app-data";
import type { AppData, Employee } from "./types";

export const MASTER_USERNAME = "infocs";
export const MASTER_PASSWORD = "infocs070207";

/** 신규 업체·로컬 기본: 메뉴별 샘플 1건 (개인정보 없음) */
export function createSeedData(): AppData {
  return createDemoAppData();
}

export function defaultEmployees(): Employee[] {
  return createSeedData().employees;
}