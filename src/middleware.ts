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
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (token) {
      const user = await verifySessionToken(token);
      if (user) {
        const dest =
          user.role === "master" ? "/dashboard" : "/my";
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

  const masterOnly = ["/admin", "/dashboard", "/employees", "/reports"];
  if (
    masterOnly.some((p) => pathname === p || pathname.startsWith(`${p}/`)) &&
    user.role !== "master"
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
  ],
};