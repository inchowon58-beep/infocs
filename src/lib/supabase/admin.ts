import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeSupabaseKey,
  normalizeSupabaseUrl,
  validateServiceRoleKey,
  validateSupabaseUrl,
} from "@/lib/supabase/env";

let admin: SupabaseClient | null = null;
let lastConfigError: string | null = null;

export function getSupabaseConfigError(): string | null {
  return lastConfigError;
}

function readServerKeys() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = normalizeSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const publishableKey = normalizeSupabaseKey(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  return { url, serviceKey, publishableKey };
}

export function isSupabaseServerConfigured(): boolean {
  const { url, serviceKey, publishableKey } = readServerKeys();
  lastConfigError =
    validateSupabaseUrl(url) ??
    validateServiceRoleKey(serviceKey, publishableKey);
  if (lastConfigError) return false;
  return Boolean(url && serviceKey);
}

/** API Route 전용 — service role (RLS 우회) */
export function getSupabaseAdmin(): SupabaseClient | null {
  const { url, serviceKey: key, publishableKey } = readServerKeys();
  lastConfigError =
    validateSupabaseUrl(url) ??
    validateServiceRoleKey(key, publishableKey);
  if (lastConfigError || !key) return null;
  if (admin) return admin;
  admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}