import { cookies } from "next/headers";
import type { SessionUser } from "../types";
import { COOKIE_NAME, verifySessionToken } from "./jwt";

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export { COOKIE_NAME, createSessionToken } from "./jwt";