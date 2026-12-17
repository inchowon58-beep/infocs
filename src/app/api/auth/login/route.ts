import { NextResponse } from "next/server";
import { validateCredentials } from "@/lib/auth/credentials";
import { COOKIE_NAME, createSessionToken } from "@/lib/auth/jwt";
import { createSeedData } from "@/lib/seed";
import { loadAppDataRemote } from "@/lib/store/remote-app-data";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";
import type { AppData, Employee } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    username?: string;
    password?: string;
    employees?: Employee[];
  };

  const username = body.username?.trim() ?? "";
  const password = body.password ?? "";

  let data: AppData | undefined;
  if (isSupabaseServerConfigured()) {
    data = (await loadAppDataRemote()) ?? undefined;
  } else if (body.employees && body.employees.length > 0) {
    data = { ...createSeedData(), employees: body.employees };
  }

  const user = validateCredentials(username, password, data);
  if (!user) {
    return NextResponse.json(
      { error: "아이디 또는 비밀번호가 올바르지 않습니다." },
      { status: 401 },
    );
  }

  const token = await createSessionToken(user);
  const response = NextResponse.json({ user });
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}