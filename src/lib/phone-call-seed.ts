import { newId } from "@/lib/store/storage";
import type {
  PhoneCallDailyEntry,
  PhoneInquiryCategory,
  SalesPhone,
} from "@/lib/types";
import { addDays, listDatesInclusive } from "@/lib/phone-calls";

function stableCount(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return 1 + (h % 6);
}

export function defaultSalesPhones(): SalesPhone[] {
  return [
    {
      id: "phone-sales-1",
      number: "010-2870-0001",
      label: "분양 상담 1번",
      ownerUsername: "in1",
      isActive: true,
    },
    {
      id: "phone-sales-2",
      number: "010-2870-0002",
      label: "호텔·파양 2번",
      ownerUsername: "in2",
      isActive: true,
    },
    {
      id: "phone-sales-3",
      number: "010-2870-0003",
      label: "입양·상담 3번",
      ownerUsername: "in3",
      isActive: true,
    },
  ];
}

const CATEGORIES: PhoneInquiryCategory[] = [
  "sales",
  "surrender",
  "rescue_adoption",
];

/** 최근 30일(어제까지), 번호·구분별 1~6통 */
export function seedPhoneCallLogs(
  phones: SalesPhone[],
  today = new Date(),
): PhoneCallDailyEntry[] {
  const end = addDays(today.toISOString().slice(0, 10), -1);
  const start = addDays(end, -29);
  const dates = listDatesInclusive(start, end);
  const logs: PhoneCallDailyEntry[] = [];
  for (const date of dates) {
    for (const phone of phones) {
      if (!phone.isActive) continue;
      for (const category of CATEGORIES) {
        const count = stableCount(`${date}:${phone.id}:${category}`);
        logs.push({
          id: newId(),
          date,
          phoneId: phone.id,
          category,
          callCount: count,
          registeredByUsername: phone.ownerUsername,
          updatedAt: `${date}T18:00:00.000Z`,
        });
      }
    }
  }
  return logs;
}

export function ensurePhoneCallData(
  phones: SalesPhone[] | undefined,
  logs: PhoneCallDailyEntry[] | undefined,
): { salesPhones: SalesPhone[]; phoneCallLogs: PhoneCallDailyEntry[] } {
  const salesPhones =
    phones && phones.length > 0 ? phones : defaultSalesPhones();
  const phoneCallLogs =
    logs && logs.length > 0 ? logs : seedPhoneCallLogs(salesPhones);
  return { salesPhones, phoneCallLogs };
}