import { addDays } from "@/lib/phone-calls";

/** 입실일 + 숙박일수 → 퇴실일 (퇴실일은 숙박 마지막 날) */
export function checkOutFromStayNights(checkIn: string, nights: number): string {
  if (!checkIn) return "";
  const n = Math.max(1, Math.floor(nights));
  return addDays(checkIn, n);
}