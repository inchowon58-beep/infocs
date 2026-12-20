import {
  isContractImageDataUrl,
  uploadContractSignature,
} from "@/lib/contract-assets";
import { normalizeContractDocument } from "@/lib/store/normalize-records";
import type { EntitySyncChange } from "@/lib/store/entity-collections";
import type { ContractDocument } from "@/lib/types";

/** records/sync upsert 전 — 서명 data URL 을 Storage URL 로 치환 */
export async function migrateContractDocumentSyncChanges(
  tenantId: string,
  changes: EntitySyncChange[],
): Promise<EntitySyncChange[]> {
  const out: EntitySyncChange[] = [];

  for (const change of changes) {
    if (change.entity !== "contractDocuments") {
      out.push(change);
      continue;
    }

    const upserts: ContractDocument[] = [];
    for (const raw of change.upserts) {
      let doc = normalizeContractDocument(raw as ContractDocument);
      if (isContractImageDataUrl(doc.signatureDataUrl)) {
        const url = await uploadContractSignature(
          tenantId,
          doc.id,
          doc.signatureDataUrl!,
        );
        doc = { ...doc, signatureDataUrl: url };
      }
      upserts.push(doc);
    }

    out.push({ ...change, upserts });
  }

  return out;
}