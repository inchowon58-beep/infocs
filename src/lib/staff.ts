import type { AppData, AdoptionRecord, Employee } from "./types";

export function findEmployee(
  data: AppData,
  username: string | null | undefined,
): Employee | undefined {
  if (!username) return undefined;
  return data.employees.find((e) => e.username === username);
}

export function employeeDisplayName(
  data: AppData,
  username: string | null | undefined,
): string {
  if (!username) return "-";
  const emp = findEmployee(data, username);
  return emp?.name ?? username;
}

export function consultantFromNotes(notes: string | undefined): string | null {
  if (!notes) return null;
  const m = notes.match(/상담자:\s*([^\s]+)/);
  return m?.[1] ?? null;
}

export function resolveAdoptionSeller(
  data: AppData,
  record: AdoptionRecord,
): Employee | undefined {
  if (record.sellerUsername) {
    return findEmployee(data, record.sellerUsername);
  }
  const consultant =
    record.consultantName?.trim() || consultantFromNotes(record.notes);
  if (!consultant) return undefined;
  return data.employees.find(
    (e) =>
      e.name === consultant ||
      e.name.includes(consultant) ||
      consultant.includes(e.name),
  );
}

export function adoptionBelongsToEmployee(
  data: AppData,
  record: AdoptionRecord,
  username: string,
): boolean {
  const emp = resolveAdoptionSeller(data, record);
  return emp?.username === username;
}

export function adoptionSellerLabel(
  data: AppData,
  record: AdoptionRecord,
): string {
  const emp = resolveAdoptionSeller(data, record);
  if (emp) return emp.name;
  const consultant =
    record.consultantName?.trim() || consultantFromNotes(record.notes);
  return consultant ?? "-";
}