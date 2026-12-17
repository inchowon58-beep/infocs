import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";

const protectedPrefixes = [
  "/admin",
  "/dashboard",
  "/my",
  "/adoptions",
  "/hotel",
  "/inventory",
  "/surrender",
  "/expenses",
  "/employees",
  "/reports",
  "/audit",
  "/phone-calls",
  "/contracts",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (token) {
      const user = await verifySessionToken(token);
      if (user) {
        const dest =
          user.role === "master" || user.role === "manager"
            ? "/dashboard"
            : "/my";
        return NextResponse.redirect(new URL(dest, request.url));
      }
    }
    return NextResponse.next();
  }

  const isProtected = protectedPrefixes.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (!isProtected) return NextResponse.next();

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const user = await verifySessionToken(token);
  if (!user) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const masterOnly = ["/admin", "/employees", "/reports", "/audit"];
  if (
    masterOnly.some((p) => pathname === p || pathname.startsWith(`${p}/`)) &&
    user.role !== "master"
  ) {
    return NextResponse.redirect(
      new URL(user.role === "manager" ? "/dashboard" : "/my", request.url),
    );
  }

  const managerUp = ["/dashboard", "/expenses"];
  if (
    managerUp.some((p) => pathname === p || pathname.startsWith(`${p}/`)) &&
    user.role === "employee"
  ) {
    return NextResponse.redirect(new URL("/my", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/admin",
    "/admin/:path*",
    "/dashboard/:path*",
    "/my/:path*",
    "/adoptions/:path*",
    "/hotel/:path*",
    "/inventory/:path*",
    "/surrender/:path*",
    "/expenses/:path*",
    "/employees/:path*",
    "/reports/:path*",
    "/audit/:path*",
    "/phone-calls/:path*",
    "/contracts/:path*",
  ],
};