import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeSupabaseKey,
  normalizeSupabaseUrl,
  validateSupabaseUrl,
} from "@/lib/supabase/env";

let admin: SupabaseClient | null = null;
let lastConfigError: string | null = null;

export function getSupabaseConfigError(): string | null {
  return lastConfigError;
}

export function isSupabaseServerConfigured(): boolean {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = normalizeSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY);
  lastConfigError = validateSupabaseUrl(url);
  if (lastConfigError) return false;
  return Boolean(url && key);
}

/** API Route 전용 — service role (RLS 우회) */
export function getSupabaseAdmin(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = normalizeSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY);
  lastConfigError = validateSupabaseUrl(url);
  if (lastConfigError || !key) return null;
  if (admin) return admin;
  admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}