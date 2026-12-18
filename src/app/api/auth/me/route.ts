import { NextResponse } from "next/server";
import { connection } from "next/server";
import {
  enrichSession,
  sessionNeedsCookieRefresh,
} from "@/lib/auth/enrich-session";
import { COOKIE_NAME, createSessionToken } from "@/lib/auth/jwt";
import { getRawSession } from "@/lib/auth/session";

export async function GET() {
  await connection();
  const raw = await getRawSession();
  if (!raw) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const user = await enrichSession(raw);
  const response = NextResponse.json({ user });

  if (sessionNeedsCookieRefresh(raw, user)) {
    const token = await createSessionToken(user);
    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return response;
}