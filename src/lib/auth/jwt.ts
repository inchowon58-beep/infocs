import { SignJWT, jwtVerify } from "jose";
import type { SessionUser } from "../types";

export const COOKIE_NAME = "genipet_session";

function getSecret(): Uint8Array {
  const secret = (
    process.env.AUTH_SECRET ?? "dev-only-secret-change-in-production"
  ).trim();
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const username = payload.username;
    const role = payload.role;
    const name = payload.name;
    if (
      typeof username !== "string" ||
      (role !== "master" && role !== "manager" && role !== "employee") ||
      typeof name !== "string"
    ) {
      return null;
    }
    const user: SessionUser = { username, role, name };
    if (typeof payload.tenantId === "string") user.tenantId = payload.tenantId;
    if (typeof payload.tenantName === "string") {
      user.tenantName = payload.tenantName;
    }
    if (payload.isPlatformMaster === true) user.isPlatformMaster = true;
    return user;
  } catch {
    return null;
  }
}