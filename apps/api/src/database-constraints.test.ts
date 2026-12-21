import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = (name: string) =>
  readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8");

describe("Phase 2 database constraints", () => {
  it("defines unique UTR constraints in both payment tables", () => {
    const initial = migration("0001_initial.sql");
    const verification = migration("0004_phase2_verification_access.sql");

    expect(initial).toContain("CREATE UNIQUE INDEX `orders_transaction_reference_uq`");
    expect(initial).toContain("CREATE UNIQUE INDEX `payment_submissions_transaction_reference_uq`");
    expect(verification).toContain("CREATE UNIQUE INDEX IF NOT EXISTS `payment_submissions_normalized_reference_uq`");
  });

  it("defines capacity reservation and confirmed registration uniqueness", () => {
    const entitlements = migration("0003_phase2_entitlements_capacity_claims_email.sql");
    const initial = migration("0001_initial.sql");
    const atomicCapacity = migration("0006_phase2_atomic_capacity.sql");

    expect(entitlements).toContain("capacity_reservations_order_event_uq");
    expect(initial).toContain("registrations_participant_event_uq");
    expect(atomicCapacity).toContain("BEFORE INSERT ON `capacity_reservations`");
    expect(atomicCapacity).toContain("RAISE(ABORT, 'CAPACITY_UNAVAILABLE')");
  });

  it("defines idempotent order and duplicate verified-payment constraints", () => {
    const entitlements = migration("0003_phase2_entitlements_capacity_claims_email.sql");
    const integrity = migration("0005_phase2_integrity_corrections.sql");

    expect(entitlements).toContain("orders_idempotency_key_uq");
    expect(integrity).toContain("payment_reviews_verified_submission_uq");
  });
});
