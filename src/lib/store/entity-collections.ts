import type {
  AdoptionRecord,
  AppData,
  ContractDocument,
  ExpenseRecord,
  HotelRecord,
  SurrenderRecord,
} from "@/lib/types";

/** JSON blob(app_data)에 두지 않고 row 테이블에 저장 */
export const SPLIT_ENTITY_KEYS = [
  "adoptions",
  "hotels",
  "surrenders",
  "contractDocuments",
  "expenses",
] as const;

export type SplitEntityKey = (typeof SPLIT_ENTITY_KEYS)[number];

export const ENTITY_TABLE: Record<SplitEntityKey, string> = {
  adoptions: "erp_adoptions",
  hotels: "erp_hotels",
  surrenders: "erp_surrenders",
  contractDocuments: "erp_contract_documents",
  expenses: "erp_expenses",
};

type SplitCollections = Pick<AppData, SplitEntityKey>;

export type EntitySyncChange = {
  entity: SplitEntityKey;
  upserts: unknown[];
  deletes: string[];
};

export function isRelationalEntitiesEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_USE_RELATIONAL_ENTITIES === "false") {
    return false;
  }
  if (process.env.NEXT_PUBLIC_USE_SUPABASE_DATA === "false") {
    return false;
  }
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function stripSplitEntities(data: AppData): AppData {
  return {
    ...data,
    adoptions: [],
    hotels: [],
    surrenders: [],
    contractDocuments: [],
    expenses: [],
  };
}

export function pickSplitEntities(data: AppData): SplitCollections {
  return {
    adoptions: data.adoptions,
    hotels: data.hotels,
    surrenders: data.surrenders,
    contractDocuments: data.contractDocuments,
    expenses: data.expenses,
  };
}

function collectionItems(
  data: AppData,
  key: SplitEntityKey,
): { id: string }[] {
  const arr = data[key];
  return Array.isArray(arr) ? (arr as { id: string }[]) : [];
}

function itemSignature(item: unknown): string {
  try {
    return JSON.stringify(item);
  } catch {
    return String(item);
  }
}

export function computeEntitySyncChanges(
  before: AppData,
  after: AppData,
): EntitySyncChange[] {
  const changes: EntitySyncChange[] = [];

  for (const key of SPLIT_ENTITY_KEYS) {
    const prevItems = collectionItems(before, key);
    const nextItems = collectionItems(after, key);
    const prevMap = new Map(prevItems.map((i) => [i.id, i]));
    const nextMap = new Map(nextItems.map((i) => [i.id, i]));

    const upserts: unknown[] = [];
    for (const [id, item] of nextMap) {
      const prev = prevMap.get(id);
      if (!prev || itemSignature(prev) !== itemSignature(item)) {
        upserts.push(item);
      }
    }

    const deletes: string[] = [];
    for (const id of prevMap.keys()) {
      if (!nextMap.has(id)) deletes.push(id);
    }

    if (upserts.length > 0 || deletes.length > 0) {
      changes.push({ entity: key, upserts, deletes });
    }
  }

  return changes;
}

export function hasEntityChanges(changes: EntitySyncChange[]): boolean {
  return changes.some((c) => c.upserts.length > 0 || c.deletes.length > 0);
}