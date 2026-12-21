import { normalizeTransactionReference } from "@cryptera/contracts";

export { normalizeTransactionReference };

export interface DuplicateReferenceDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = unknown>(column?: string): Promise<T | null>;
    };
  };
}

export async function findDuplicateTransactionReference(
  db: DuplicateReferenceDatabase,
  rawReference: string,
): Promise<{ source: "orders" | "payment_submissions"; id: string } | null> {
  const normalized = normalizeTransactionReference(rawReference);
  if (!normalized) return null;

  const order = await db
    .prepare(
      "SELECT id FROM orders WHERE transaction_reference_normalized = ? LIMIT 1",
    )
    .bind(normalized)
    .first<{ id: string }>();
  if (order) return { source: "orders", id: order.id };

  const submission = await db
    .prepare(
      "SELECT id FROM payment_submissions WHERE transaction_reference_normalized = ? LIMIT 1",
    )
    .bind(normalized)
    .first<{ id: string }>();
  if (submission) return { source: "payment_submissions", id: submission.id };

  return null;
}
