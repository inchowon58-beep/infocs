import { cookies } from "next/headers";
import type { SessionUser } from "../types";
import { enrichSession } from "./enrich-session";
import { COOKIE_NAME, verifySessionToken } from "./jwt";

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const raw = await verifySessionToken(token);
  if (!raw) return null;
  try {
    return await enrichSession(raw);
  } catch {
    return raw;
  }
}

export async function getRawSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export { COOKIE_NAME, createSessionToken } from "./jwt";