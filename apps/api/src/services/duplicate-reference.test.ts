import { describe, expect, it } from "vitest";
import {
  findDuplicateTransactionReference,
  normalizeTransactionReference,
  type DuplicateReferenceDatabase,
} from "./duplicate-reference";

describe("transaction reference normalization", () => {
  it("removes whitespace and hyphens and uppercases the value", () => {
    expect(normalizeTransactionReference("  upi-12 ab-34  ")).toBe("UPI12AB34");
  });

  it("returns no match for a unique normalized reference", async () => {
    const db: DuplicateReferenceDatabase = {
      prepare: () => ({
        bind: () => ({
          first: async <T = unknown>() => null as T | null,
        }),
      }),
    };
    await expect(findDuplicateTransactionReference(db, "unique-123")).resolves.toBeNull();
  });

  it("detects an existing order reference", async () => {
    const db: DuplicateReferenceDatabase = {
      prepare: (query) => ({
        bind: (value) => ({
          first: async <T = unknown>() => {
            if (query.includes("FROM orders") && value === "UPI123") {
              return { id: "order-1" } as T;
            }
            return null as T | null;
          },
        }),
      }),
    };
    await expect(findDuplicateTransactionReference(db, "upi 123")).resolves.toEqual({
      source: "orders",
      id: "order-1",
    });
  });
});
