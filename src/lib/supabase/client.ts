import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeSupabaseKey,
  normalizeSupabaseUrl,
  validateSupabaseUrl,
} from "@/lib/supabase/env";

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  return !validateSupabaseUrl(url);
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = normalizeSupabaseKey(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (validateSupabaseUrl(url) || !key) return null;
  if (client) return client;
  client = createClient(url, key);
  return client;
}