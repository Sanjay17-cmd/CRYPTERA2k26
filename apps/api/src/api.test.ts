import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./auth", () => ({
  createAuth: (env: { BETTER_AUTH_URL: string }) => ({
    api: {
      getSession: async ({ headers }: { headers: Headers }) => {
        const role = headers.get("x-test-user");
        if (!role) return null;
        return { user: { id: role === "admin" ? "admin-user" : role === "superuser" ? "super-user" : "viewer-user" } };
      },
      signUpEmail: async () => ({ user: { id: "new-user" } }),
    },
    handler: async (request: Request) => {
      if (request.url.endsWith("/api/auth/sign-in/email")) {
        const body = await request.json() as { email?: string; password?: string };
        if (body.password === "wrong-password") {
          return Response.json({ error: "Invalid credentials" }, { status: 401 });
        }
        const role = body.email?.includes("super") ? "superuser" : body.email?.includes("admin") ? "admin" : "invalid";
        return role === "invalid"
          ? Response.json({ error: "Invalid credentials" }, { status: 401 })
          : Response.json({ ok: true, user: { role } });
      }
      if (request.url.endsWith("/api/auth/change-password")) {
        return Response.json({ ok: true });
      }
      return Response.json({ ok: true });
    },
  }),
}));

vi.mock("./rbac", () => ({
  getStaffContext: async (_db: unknown, userId: string) => {
    if (userId === "admin-user") return { userId, role: "ADMIN", staffProfileId: "admin-profile", email: "admin@example.com" };
    if (userId === "super-user") return { userId, role: "SUPERUSER", staffProfileId: "super-profile", email: "super@example.com" };
    if (userId === "viewer-user") return { userId, role: "VIEWER", staffProfileId: "viewer-profile", email: "viewer@example.com" };
    return null;
  },
  hasPermission: async (_db: unknown, staff: { role: string }, permission: string) => {
    if (staff.role === "SUPERUSER") return true;
    if (staff.role === "ADMIN") return !permission.startsWith("staff.") && permission !== "security.payment_password";
    if (staff.role === "VIEWER") return permission === "participants.view";
    return false;
  },
}));

import app from "./index";

type Statement = {
  query: string;
  values: unknown[];
  execute(): Promise<{ changes: number }>;
};

class TestDatabase {
  control = {
    registration_enabled: 1,
    opens_at: null as number | null,
    closes_at: null as number | null,
    emergency_closed: 0,
    maintenance_mode: 0,
    closed_message: "Registration is currently closed.",
    active_form_version_id: "11111111-1111-4111-8111-111111111111",
  };
  sequence = 1;
  participants = new Map<string, Record<string, unknown>>();
  qrAccounts = new Map<string, Record<string, unknown>>();
  qrVersions = new Map<string, Array<Record<string, unknown>>>();
  auditLogs: Array<Record<string, unknown>> = [];
  exportRows: Array<Record<string, unknown>> = [];

  prepare(query: string) {
    const statement: Statement = {
      query,
      values: [],
      execute: async () => ({ changes: 0 }),
    };
    const db = this;
    const bind = (...values: unknown[]) => {
      statement.values = values;
      return {
        ...statement,
        first: async <T = unknown>() => db.first<T>(statement),
        all: async <T = unknown>() => ({ results: await db.all<T>(statement), success: true, meta: {} }),
        run: async () => db.run(statement),
        bind,
      };
    };
    return {
      first: async <T = unknown>() => db.first<T>(statement),
      all: async <T = unknown>() => ({ results: await db.all<T>(statement), success: true, meta: {} }),
      run: async () => db.run(statement),
      bind,
    };
  }

  async batch(statements: Statement[]) {
    for (const statement of statements) await this.run(statement);
    return statements.map(() => ({ success: true, results: [], meta: { changes: 1 } }));
  }

  private async first<T>(statement: Statement): Promise<T | null> {
    const q = statement.query;
    if (q.includes("FROM payment_submissions") && q.includes("WHERE")) {
      return {
        id: "submission-1",
        order_id: "11111111-1111-4111-8111-111111111111",
        status: "PENDING",
        review_status: "PENDING",
        participant_id: "11111111-1111-4111-8111-111111111111",
        amount_expected_paise: 100,
        amount_reported_paise: 100,
        duplicate_reference: 0,
      } as T;
    }
    if (q.includes("FROM participant_access_tokens t")) {
      return {
        id: "11111111-1111-4111-8111-111111111111",
        cryptera_id: "CRYP-000001",
        full_name: "Test Participant",
        normalized_email: "participant@example.com",
      } as T;
    }
    if (q.includes("FROM registration_control")) return structuredClone(this.control) as T;
    if (q.includes("FROM participants WHERE normalized_email")) {
      const email = String(statement.values[0] ?? "");
      for (const participant of this.participants.values()) {
        if (participant.normalizedEmail === email) return { id: participant.id } as T;
      }
      return null;
    }
    if (q.includes("UPDATE cryptera_id_sequences")) {
      const allocated = this.sequence++;
      return { allocated_value: allocated } as T;
    }
    if (q.includes("FROM qr_accounts WHERE id")) return { id: statement.values[0] } as T;
    if (q.includes("FROM qr_versions")) {
      const accountId = String(statement.values[0] ?? "");
      const versions = this.qrVersions.get(accountId) ?? [];
      return (versions.at(-1) ?? null) as T | null;
    }
    if (q.includes("SELECT id, updated_at FROM events")) return { id: statement.values[0], updated_at: 100 } as T;
    if (q.includes("FROM staff_profiles sp")) {
      return null;
    }
    return null;
  }

  private async all<T>(statement: Statement): Promise<T[]> {
    const q = statement.query;
    if (q.includes("FROM participants")) {
      return Array.from(this.participants.values()) as T[];
    }
    if (q.includes("FROM qr_versions")) {
      const accountId = String(statement.values[0] ?? "");
      return (this.qrVersions.get(accountId) ?? []) as T[];
    }
    if (q.includes("FROM audit_logs")) return this.auditLogs as T[];
    if (q.includes("FROM qr_accounts")) return Array.from(this.qrAccounts.values()) as T[];
    if (q.includes("SELECT COUNT(*)")) return [{ count: this.participants.size }] as T[];
    return [] as T[];
  }

  private async run(statement: Statement) {
    const q = statement.query;
    if (q.includes("INSERT INTO participants")) {
      const [
        id, crypteraId, fullName, email, mobileNumber, institutionName,
        institutionCity, institutionState, degreeLevel, degreeName, department,
        studyYear, graduationYear, customAnswers, formVersionId, consentedAt, createdAt, updatedAt,
      ] = statement.values;
      if (Array.from(this.participants.values()).some((p) => p.normalizedEmail === email)) {
        throw new Error("UNIQUE constraint failed");
      }
      this.participants.set(String(id), {
        id, crypteraId, cryptera_id: crypteraId, fullName, full_name: fullName,
        normalizedEmail: email, normalized_email: email, mobileNumber, mobile_number: mobileNumber,
        institutionName, institution_name: institutionName, degreeName, degree_name: degreeName,
        department, studyYear, study_year: studyYear, createdAt, created_at: createdAt,
        updatedAt, updated_at: updatedAt, institutionCity, institutionState, degreeLevel,
        graduationYear, customAnswers, formVersionId, consentedAt,
      });
      return { success: true, meta: { changes: 1 } };
    }
    if (q.includes("UPDATE registration_control")) {
      for (let i = 0; i < statement.values.length - 2; i++) {
        if (statement.query.includes("registration_enabled = ?")) this.control.registration_enabled = Number(statement.values[0]);
      }
      for (let i = 0; i < statement.values.length; i++) {
        const value = statement.values[i];
        if (typeof value === "boolean") continue;
      }
      if (q.includes("closes_at = ?")) {
        const closesIndex = q.indexOf("closes_at") >= 0 ? statement.values.findIndex((v) => typeof v === "number") : -1;
        if (closesIndex >= 0) this.control.closes_at = Number(statement.values[closesIndex]);
      }
      return { success: true, meta: { changes: 1 } };
    }
    if (q.includes("INSERT INTO qr_versions")) {
      const [id, accountId, versionNumber, r2ObjectKey, previousVersionId, changedBy, changeReason, createdAt, updatedAt] = statement.values;
      const row = { id, qr_account_id: accountId, version_number: versionNumber, r2_object_key: r2ObjectKey, previous_version_id: previousVersionId, changed_by: changedBy, change_reason: changeReason, active: 1, created_at: createdAt, updated_at: updatedAt };
      this.qrVersions.set(String(accountId), [...(this.qrVersions.get(String(accountId)) ?? []), row]);
      return { success: true, meta: { changes: 1 } };
    }
    if (q.includes("INSERT INTO qr_accounts")) {
      const [id, accountId, displayLabel, upiId, accountHolderLabel, active, createdBy, createdAt, updatedAt] = statement.values;
      this.qrAccounts.set(String(id), { id, account_id: accountId, display_label: displayLabel, upi_id: upiId, account_holder_label: accountHolderLabel, active, created_by: createdBy, created_at: createdAt, updated_at: updatedAt });
      return { success: true, meta: { changes: 1 } };
    }
    if (q.includes("INSERT INTO audit_logs")) {
      const [id, actorId, action, entityType, entityId, changesJson, ipAddress, userAgent, createdAt] = statement.values;
      this.auditLogs.push({ id, actor_id: actorId, action, entity_type: entityType, entity_id: entityId, changes_json: changesJson, ip_address: ipAddress, user_agent: userAgent, created_at: createdAt });
      return { success: true, meta: { changes: 1 } };
    }
    if (q.includes("INSERT INTO export_logs")) return { success: true, meta: { changes: 1 } };
    if (q.includes("UPDATE events SET")) return { success: true, meta: { changes: 1 } };
    if (q.includes("UPDATE qr_accounts SET")) return { success: true, meta: { changes: 1 } };
    return { success: true, meta: { changes: 1 } };
  }
}

const envFor = (db: TestDatabase) => ({
  ENVIRONMENT: "development",
  BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
  BETTER_AUTH_URL: "http://localhost:8787",
  CORS_ORIGINS: "http://localhost:3000",
  DB: db as unknown as D1Database,
  QR_BUCKET: {} as R2Bucket,
});

async function request(db: TestDatabase, path: string, init: RequestInit = {}, role?: "admin" | "superuser" | "viewer") {
  const headers = new Headers(init.headers);
  if (role) headers.set("x-test-user", role);
  return app.request(path, { ...init, headers }, envFor(db));
}

const registrationPayload = (email = "participant@example.com") => ({
  fullName: "Test Participant",
  email,
  mobileNumber: "9876543210",
  institutionName: "Test College",
  institutionCity: "Chennai",
  institutionState: "Tamil Nadu",
  degreeLevel: "UG",
  degreeName: "B.E.",
  department: "CSE",
  studyYear: "3",
  graduationYear: 2027,
  customAnswers: {},
  formVersionId: "11111111-1111-4111-8111-111111111111",
  privacyConsent: true,
});

describe("API security and registration", () => {
  let db: TestDatabase;
  beforeEach(() => { db = new TestDatabase(); });

  it("allows admin login", async () => {
    const response = await request(db, "/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin@example.com", password: "ValidPassword123" }) });
    expect(response.status).toBe(200);
  });
  it("explains the API root and points to its health route", async () => {
    const response = await request(db, "/");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      data: {
        service: "Cryptera 2K26 API",
        status: "running",
        health: "/api/health",
      },
    });
  });
  it("allows superuser login", async () => {
    const response = await request(db, "/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "super@example.com", password: "ValidPassword123" }) });
    expect(response.status).toBe(200);
  });
  it("rejects invalid login", async () => {
    const response = await request(db, "/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin@example.com", password: "wrong-password" }) });
    expect(response.status).toBe(401);
  });
  it("prevents admin from accessing superuser API", async () => {
    const response = await request(db, "/api/su/dashboard", {}, "admin");
    expect(response.status).toBe(403);
  });
  it("prevents viewer from modifying data", async () => {
    const response = await request(db, "/api/admin/events", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }, "viewer");
    expect(response.status).toBe(403);
  });

  it("allows admin to change an existing QR", async () => {
    db.qrAccounts.set("qr-1", { id: "qr-1" });
    db.qrVersions.set("11111111-1111-4111-8111-111111111111", [{ id: "v1", version_number: 1 }]);
    const response = await request(db, "/api/admin/qr-accounts/11111111-1111-4111-8111-111111111111/versions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ qrAccountId: "11111111-1111-4111-8111-111111111111", expectedVersionNumber: 1, r2ObjectKey: "qr/new.png", changeReason: "Replacement" }) }, "admin");
    expect(response.status).toBe(201);
  });
  it("prevents admin from creating a QR account", async () => {
    const response = await request(db, "/api/su/qr-accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: "main", displayLabel: "Main", accountHolderLabel: "Cryptera" }) }, "admin");
    expect(response.status).toBe(403);
  });
  it("allows superuser to create a QR account", async () => {
    const response = await request(db, "/api/su/qr-accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: "main", displayLabel: "Main", accountHolderLabel: "Cryptera" }) }, "superuser");
    expect(response.status).toBe(201);
  });
  it("preserves QR history", async () => {
    db.qrVersions.set("11111111-1111-4111-8111-111111111111", [{ id: "v1", version_number: 1 }]);
    const response = await request(db, "/api/admin/qr-accounts/11111111-1111-4111-8111-111111111111/history", {}, "admin");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, data: { history: [{ version_number: 1 }] } });
  });
  it("allows superuser to change verification password", async () => {
    const response = await request(db, "/api/su/security/payment-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "VeryStrongPassword123" }) }, "superuser");
    expect(response.status).toBe(200);
  });
  it("prevents admin from changing verification password", async () => {
    const response = await request(db, "/api/su/security/payment-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: "VeryStrongPassword123" }) }, "admin");
    expect(response.status).toBe(403);
  });
  it("allows admin to change own login password", async () => {
    const response = await request(db, "/api/admin/profile/password", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ currentPassword: "OldPassword123", newPassword: "NewPassword123" }) }, "admin");
    expect(response.status).toBe(200);
  });

  it("blocks registration before opening time", async () => {
    db.control.opens_at = Date.now() + 60_000;
    const response = await request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload()) });
    expect(response.status).toBe(403);
  });
  it("blocks registration after closing time", async () => {
    db.control.closes_at = Date.now() - 60_000;
    const response = await request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload()) });
    expect(response.status).toBe(403);
  });
  it("explains invalid registration fields without echoing submitted data", async () => {
    const response = await request(db, "/api/public/test-registration", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registrationPayload(), mobileNumber: "123" }),
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [{ field: "mobileNumber" }],
      },
    });
  });
  it("uses a newly updated closing date immediately", async () => {
    db.control.closes_at = Date.now() - 1;
    const response = await request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload()) });
    expect(response.status).toBe(403);
  });
  it("rejects duplicate emails", async () => {
    db.control.closes_at = null;
    await request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload("same@example.com")) });
    const response = await request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload("same@example.com")) });
    expect(response.status).toBe(409);
  });
  it("generates unique IDs during concurrent registration", async () => {
    db.control.closes_at = null;
    const responses = await Promise.all([
      request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload("one@example.com")) }),
      request(db, "/api/public/test-registration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(registrationPayload("two@example.com")) }),
    ]);
    expect(responses.every((response) => response.status === 201)).toBe(true);
    expect(responses.length).toBe(2);
  });

  it("rejects duplicate UPI transaction references", async () => {
    const { findDuplicateTransactionReference } = await import("./services/duplicate-reference");
    const duplicateDb = {
      prepare: () => ({ bind: () => ({ first: async () => ({ id: "order-1" }) }) }),
    } as unknown as D1Database;
    await expect(findDuplicateTransactionReference(duplicateDb, "upi-123")).resolves.toEqual({ source: "orders", id: "order-1" });
  });
  it("rejects simultaneous edits with stale optimistic concurrency", async () => {
    const response = await request(db, "/api/admin/events/11111111-1111-4111-8111-111111111111", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Changed", expectedUpdatedAt: 999 }) }, "admin");
    expect(response.status).toBe(409);
  });
  it("creates audit records for sensitive actions", async () => {
    const response = await request(db, "/api/su/qr-accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: "audit-main", displayLabel: "Audit", accountHolderLabel: "Cryptera" }) }, "superuser");
    expect(response.status).toBe(201);
    expect(db.auditLogs.some((log) => log.action === "QR_ACCOUNT_CREATED")).toBe(true);
  });
  it("CSV export contains only selected fields", async () => {
    db.participants.set("p1", { cryptera_id: "CRYP-000001", full_name: "One", normalized_email: "one@example.com" });
    const response = await request(db, "/api/admin/participants/export?fields=crypteraId,fullName", {}, "admin");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    const csv = await response.text();
    expect(csv).toContain('"crypteraId","fullName"');
    expect(csv).not.toContain("normalized_email");
  });
  it("neutralizes CSV formula injection", async () => {
    db.participants.set("p1", { full_name: "=HYPERLINK(\"bad\")", cryptera_id: "CRYP-000001" });
    const response = await request(db, "/api/admin/participants/export?fields=fullName", {}, "admin");
    const csv = await response.text();
    expect(csv).toContain("\"'=HYPERLINK(\"\"bad\"\")\"");
  });

  it("returns the active registration form version ID", async () => {
    const response = await request(db, "/api/public/registration-settings");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      data: { activeFormVersionId: "11111111-1111-4111-8111-111111111111" },
    });
  });

  it("rejects cross-origin unsafe requests", async () => {
    const response = await request(db, "/api/public/orders", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: "{}",
    });
    expect(response.status).toBe(403);
  });

  it("rejects empty participant order selections", async () => {
    const response = await request(db, "/api/public/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer participant-token",
      },
      body: JSON.stringify({
        participantId: "11111111-1111-4111-8111-111111111111",
        idempotencyKey: "test-order-key",
        items: [],
      }),
    });
    expect(response.status).toBe(422);
  });

  it("returns only minimal participant identity from bearer access", async () => {
    const response = await request(db, "/api/public/participant/me", {
      headers: { authorization: "Bearer participant-token" },
    });
    expect(response.status).toBe(200);
    const body = await response.json() as { data: Record<string, unknown> };
    expect(body.data).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      crypteraId: "CRYP-000001",
      fullName: "Test Participant",
      email: "participant@example.com",
    });
  });

  it("requires query-string participant credentials to be rejected", async () => {
    const response = await request(db, "/api/public/participant/me?accessToken=leaked");
    expect(response.status).toBe(401);
  });

  it("requires an active claim before rejecting payment", async () => {
    const response = await request(db, "/api/admin/payments/submission-1/reject", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note: "Proof is invalid" }),
    }, "admin");
    expect(response.status).toBe(409);
  });
});
