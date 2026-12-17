import type { SessionUser } from "./types";

let actor: SessionUser | null = null;

export function setAuditActor(user: SessionUser | null): void {
  actor = user;
}

export function getAuditActor(): SessionUser | null {
  return actor;
}