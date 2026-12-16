import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  await connection();
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}