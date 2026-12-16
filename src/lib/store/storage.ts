import { createSeedData } from "../seed";
// createSeedData used for version migration and empty store
import type { AppData } from "../types";
import { normalizeAll } from "./normalize-records";

export const STORAGE_KEY = "genipet_erp_data";
/** localStorage 데이터가 이 버전과 다르면 시드(엑셀 import)로 자동 갱신 */
export const DATA_VERSION = "dec2026-promo-v4";
const VERSION_KEY = "genipet_erp_data_version";

let serverSeed: AppData | null = null;
let snapshotCache: { raw: string | null; data: AppData } | null = null;

export function getServerSeed(): AppData {
  if (!serverSeed) {
    serverSeed = createSeedData();
  }
  return serverSeed;
}

export function invalidateAppDataCache(): void {
  snapshotCache = null;
}

function asArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? value : fallback;
}

/** localStorage 일부 손상·구버전 데이터 보정 */
export function normalizeAppData(input: unknown): AppData {
  const defaults = getServerSeed();
  const parsed =
    input && typeof input === "object" ? (input as Partial<AppData>) : {};
  return normalizeAll(parsed, defaults);
}

export function loadAppData(): AppData {
  if (typeof window === "undefined") {
    return getServerSeed();
  }
  try {
    const storedVer = localStorage.getItem(VERSION_KEY);
    if (storedVer !== DATA_VERSION) {
      const data = createSeedData();
      const serialized = JSON.stringify(data);
      localStorage.setItem(STORAGE_KEY, serialized);
      localStorage.setItem(VERSION_KEY, DATA_VERSION);
      snapshotCache = { raw: serialized, data };
      return data;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (snapshotCache && snapshotCache.raw === raw) {
      return snapshotCache.data;
    }
    if (!raw) {
      const data = createSeedData();
      const serialized = JSON.stringify(data);
      localStorage.setItem(STORAGE_KEY, serialized);
      snapshotCache = { raw: serialized, data };
      return data;
    }
    const parsed: unknown = JSON.parse(raw);
    const data = normalizeAppData(parsed);
    const serialized = JSON.stringify(data);
    if (serialized !== raw) {
      localStorage.setItem(STORAGE_KEY, serialized);
      snapshotCache = { raw: serialized, data };
      return data;
    }
    snapshotCache = { raw, data };
    return data;
  } catch {
    const data = createSeedData();
    const serialized = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, serialized);
    snapshotCache = { raw: serialized, data };
    return data;
  }
}

export function saveAppData(data: AppData): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeAppData(data);
  const serialized = JSON.stringify(normalized);
  localStorage.setItem(STORAGE_KEY, serialized);
  localStorage.setItem(VERSION_KEY, DATA_VERSION);
  snapshotCache = { raw: serialized, data: normalized };
}

export function newId(): string {
  return crypto.randomUUID();
}

/** 브라우저 콘솔 또는 지원 시: 데모 데이터로 초기화 */
export function resetAppDataToSeed(): AppData {
  const data = createSeedData();
  saveAppData(data);
  invalidateAppDataCache();
  return data;
}