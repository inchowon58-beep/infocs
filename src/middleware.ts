import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { enrichSession } from "@/lib/auth/enrich-session";
import { COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";

const erpPrefixes = [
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
  "/transfers",
];

function erpDestination(role: string): string {
  return role === "master" || role === "manager" ? "/dashboard" : "/my";
}

async function resolveUser(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const raw = await verifySessionToken(token);
  if (!raw) return null;
  try {
    return await enrichSession(raw);
  } catch {
    return raw;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const user = await resolveUser(request);
    if (user) {
      if (user.isPlatformMaster && !user.tenantId) {
        return NextResponse.redirect(new URL("/select-tenant", request.url));
      }
      if (user.tenantId) {
        return NextResponse.redirect(new URL(erpDestination(user.role), request.url));
      }
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/platform")) {
    const user = await resolveUser(request);
    if (!user) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (!user.isPlatformMaster) {
      return NextResponse.redirect(new URL("/select-tenant", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/select-tenant") {
    const user = await resolveUser(request);
    if (!user) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (user.tenantId && !user.isPlatformMaster) {
      return NextResponse.redirect(new URL(erpDestination(user.role), request.url));
    }
    return NextResponse.next();
  }

  const isErp = erpPrefixes.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (!isErp) return NextResponse.next();

  const user = await resolveUser(request);
  if (!user) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (!user.tenantId) {
    return NextResponse.redirect(new URL("/select-tenant", request.url));
  }

  const masterOnly = ["/admin", "/employees", "/reports", "/audit", "/transfers"];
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
    "/select-tenant",
    "/platform/:path*",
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
    "/transfers/:path*",
  ],
};