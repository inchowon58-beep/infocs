"use client";

import { useCallback, useSyncExternalStore } from "react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getServerSeed,
  invalidateAppDataCache,
  loadAppData,
  saveAppData,
  STORAGE_KEY,
} from "@/lib/store/storage";
import type { AppData } from "@/lib/types";

let listeners: Array<() => void> = [];

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.push(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      invalidateAppDataCache();
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners = listeners.filter((l) => l !== listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot(): AppData {
  return loadAppData();
}

function getServerSnapshot(): AppData {
  return getServerSeed();
}

export function useAppData() {
  const data = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const persist = useCallback((next: AppData) => {
    saveAppData(next);
    emit();
    const supabase = getSupabaseBrowserClient();
    if (supabase && isSupabaseConfigured()) {
      void supabase
        .from("app_settings")
        .upsert({
          id: "default",
          vat_rate: next.settings.vatRate,
          purchase_vat_deductible: next.settings.purchaseVatDeductible,
          corporate_tax_rate: next.settings.corporateTaxRate,
        })
        .then(() => undefined);
    }
  }, []);

  const update = useCallback((recipe: (prev: AppData) => AppData) => {
    const next = recipe(getSnapshot());
    saveAppData(next);
    emit();
  }, []);

  const commit = useCallback(
    (next: AppData) => {
      persist(next);
    },
    [persist],
  );

  return { data, ready: true, update, commit, setData: persist };
}