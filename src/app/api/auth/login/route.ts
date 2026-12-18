import { NextResponse } from "next/server";
import { resolveLogin } from "@/lib/auth/resolve-login";
import { COOKIE_NAME, createSessionToken } from "@/lib/auth/jwt";
import type { Employee } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    username?: string;
    password?: string;
    employees?: Employee[];
  };

  const username = body.username?.trim() ?? "";
  const password = body.password ?? "";

  const outcome = await resolveLogin(
    username,
    password,
    body.employees,
  );

  if (!outcome) {
    return NextResponse.json(
      { error: "아이디 또는 비밀번호가 올바르지 않습니다." },
      { status: 401 },
    );
  }

  let user = outcome.user;
  let redirect: string;

  if (outcome.kind === "platform_master") {
    redirect = "/select-tenant";
  } else {
    user = outcome.user;
    redirect =
      user.role === "master" || user.role === "manager" ? "/dashboard" : "/my";
  }

  const token = await createSessionToken(user);
  const response = NextResponse.json({
    user,
    redirect,
    needsTenantSelect: outcome.kind === "platform_master",
  });
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}