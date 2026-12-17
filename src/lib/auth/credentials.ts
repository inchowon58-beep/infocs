import {
  MASTER_PASSWORD,
  MASTER_USERNAME,
  createSeedData,
} from "../seed";
import type { AppData, Employee, SessionUser } from "../types";

export function validateCredentials(
  username: string,
  password: string,
  data?: AppData,
): SessionUser | null {
  if (username === MASTER_USERNAME && password === MASTER_PASSWORD) {
    return {
      username: MASTER_USERNAME,
      role: "master",
      name: "마스터 관리자",
    };
  }

  const employees =
    data?.employees ?? createSeedData().employees;
  const found = employees.find(
    (e) =>
      e.username === username &&
      e.password === password &&
      e.isActive,
  );
  if (found) {
    return {
      username: found.username,
      role: found.role === "manager" ? "manager" : "employee",
      name: found.name,
    };
  }
  return null;
}

export function findEmployee(
  data: AppData,
  username: string,
): Employee | undefined {
  return data.employees.find((e) => e.username === username);
}