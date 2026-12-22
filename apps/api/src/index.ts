import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import * as XLSX from "xlsx";
import {
  participantCreateSchema,
  eventCreateSchema,
  packageCreateSchema,
  qrAccountSchema,
  qrReplacementSchema,
  registrationControlSchema,
  normalizeTransactionReference,
  transactionReferenceSchema,
} from "@cryptera/contracts";
import { createAuth, type Bindings } from "./auth";
import { getStaffContext, hasPermission, type StaffContext } from "./rbac";
import { validateEnv } from "./env";
import { writeAudit } from "./services/audit";
import { neutralizeCsvFormula } from "./services/csv";

type Variables = {
  env: Bindings;
  staff?: StaffContext;
};

type AppEnv = { Bindings: Bindings; Variables: Variables };

const app = new Hono<AppEnv>();
const participantRateLimits = new Map<string, { count: number; resetAt: number }>();

function ok<T>(data: T, status = 200) {
  return Response.json({ ok: true, data }, { status });
}

function fail(message: string, status = 400, code = "BAD_REQUEST") {
  return Response.json({ ok: false, error: { code, message } }, { status });
}

function uuid(): string {
  return crypto.randomUUID();
}

async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<T | null> {
  try {
    return schema.parse(await request.json());
  } catch {
    return null;
  }
}

app.use("*", async (c, next) => {
  let env: Bindings;
  try {
    const parsed = validateEnv(c.env as unknown as Record<string, string | undefined>);
    env = { ...c.env, ...parsed } as Bindings;
  } catch {
    return fail("Invalid server configuration", 500, "CONFIG_ERROR");
  }
  c.set("env", env);
  const origins = env.CORS_ORIGINS
    ? env.CORS_ORIGINS.split(",").map((value) => value.trim()).filter(Boolean)
    : ["http://localhost:3000"];
  if (["POST", "PATCH", "DELETE"].includes(c.req.method)) {
    const origin = c.req.header("Origin");
    if (origin && !origins.includes(origin)) {
      return fail("Cross-origin request rejected", 403, "CORS_REJECTED");
    }
  }
  return cors({
    origin: origins,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })(c, next);
});

app.all("/api/auth/*", async (c) => {
  const auth = createAuth(c.get("env"));
  return auth.handler(c.req.raw);
});

app.get("/", (c) => ok({
  service: "Cryptera 2K26 API",
  status: "running",
  health: "/api/health",
}));

async function requireStaff(
  c: Context<AppEnv>,
  permission?: string,
  role?: "SUPERUSER" | "ADMIN",
): Promise<StaffContext | Response> {
  const auth = createAuth(c.env);
  const result = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!result?.user?.id) return fail("Authentication required", 401, "UNAUTHENTICATED");
  const staff = await getStaffContext(c.env.DB, result.user.id);
  if (!staff) return fail("Active staff account required", 403, "STAFF_INACTIVE");
  if (role === "SUPERUSER" && staff.role !== "SUPERUSER") {
    return fail("Superuser access required", 403, "FORBIDDEN");
  }
  if (role === "ADMIN" && staff.role !== "ADMIN" && staff.role !== "SUPERUSER") {
    return fail("Admin access required", 403, "FORBIDDEN");
  }
  if (permission && !(await hasPermission(c.env.DB, staff, permission))) {
    return fail("Permission denied", 403, "FORBIDDEN");
  }
  c.set("staff", staff);
  return staff;
}

async function requireActivePaymentClaim(c: Context<AppEnv>, staff: StaffContext, submissionId: string): Promise<Response | null> {
  const claim = await c.env.DB.prepare(
    "SELECT claimed_by, expires_at, status FROM payment_review_claims WHERE payment_submission_id = ? LIMIT 1",
  ).bind(submissionId).first<{ claimed_by: string; expires_at: number; status: string }>();
  if (!claim || claim.status !== "ACTIVE" || claim.expires_at <= Date.now()) {
    return fail("An active payment review claim is required", 409, "CLAIM_REQUIRED");
  }
  if (staff.role !== "SUPERUSER" && claim.claimed_by !== staff.userId) {
    return fail("Only the claiming admin or Superuser may review this payment", 403, "FORBIDDEN");
  }
  return null;
}

app.get("/api/health", (c) => ok({ status: "ok", timestamp: new Date().toISOString() }));

app.get("/api/public/registration-settings", async (c) => {
  const row = await c.env.DB
    .prepare(
      `SELECT registration_enabled, opens_at, closes_at, emergency_closed,
              maintenance_mode, timezone, closed_message, active_form_version_id
       FROM registration_control WHERE id = 'registration-control-main' LIMIT 1`,
    )
    .first();
  if (!row) return ok({ registrationEnabled: false, timezone: "Asia/Kolkata" });
  return ok({
    registrationEnabled: Boolean((row as { registration_enabled: number }).registration_enabled),
    opensAt: (row as { opens_at: number | null }).opens_at
      ? new Date((row as { opens_at: number }).opens_at).toISOString()
      : null,
    closesAt: (row as { closes_at: number | null }).closes_at
      ? new Date((row as { closes_at: number }).closes_at).toISOString()
      : null,
    emergencyClosed: Boolean((row as { emergency_closed: number }).emergency_closed),
    maintenanceMode: Boolean((row as { maintenance_mode: number }).maintenance_mode),
    timezone: (row as { timezone: string }).timezone,
    closedMessage: (row as { closed_message: string | null }).closed_message,
    activeFormVersionId: (row as { active_form_version_id: string | null }).active_form_version_id,
  });
});

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function pbkdf2Verify(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = Number(parts[1]);
  const saltBytes = new Uint8Array((parts[2].match(/.{2}/g) ?? []).map((byte) => parseInt(byte, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
    key,
    256,
  );
  const actual = Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return actual === parts[3];
}

async function releaseExpiredReservations(db: D1Database, now: number) {
  await db.prepare(
    `UPDATE capacity_reservations
     SET status = 'EXPIRED', released_at = ?, release_reason = 'RESERVATION_EXPIRED', updated_at = ?
     WHERE status = 'RESERVED' AND expires_at <= ?`,
  ).bind(now, now, now).run();
}

async function getParticipantByAccessToken(db: D1Database, token: string) {
  const tokenHash = await sha256Hex(token);
  const row = await db.prepare(
    `SELECT p.* FROM participant_access_tokens t
     JOIN participants p ON p.id = t.participant_id
     WHERE t.token_hash = ? AND t.expires_at > ? LIMIT 1`,
  ).bind(tokenHash, Date.now()).first<Record<string, unknown>>();
  return row;
}

function getBearerOrCookieToken(c: Context<AppEnv>): string | null {
  const bearer = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) return bearer;
  const cookie = c.req.header("Cookie") ?? "";
  const match = cookie.split(";").map((value) => value.trim()).find((value) => value.startsWith("cryptera_participant="));
  return match ? decodeURIComponent(match.slice("cryptera_participant=".length)) : null;
}

async function requireParticipant(c: Context<AppEnv>): Promise<Record<string, unknown> | Response> {
  const token = getBearerOrCookieToken(c);
  if (!token) return fail("Participant access token required", 401, "UNAUTHENTICATED");
  const participant = await getParticipantByAccessToken(c.env.DB, token);
  if (!participant) return fail("Participant session is invalid or expired", 401, "UNAUTHENTICATED");
  return participant;
}

function setParticipantCookie(c: Context<AppEnv>, token: string) {
  const secure = c.env.ENVIRONMENT === "production" ? "; Secure" : "";
  c.header("Set-Cookie", `cryptera_participant=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secure}`, { append: false });
}

app.get("/api/public/events", async (c) => {
  const category = c.req.query("category")?.trim();
  const search = c.req.query("search")?.trim();
  let sql = `SELECT e.id, e.name, e.slug, c.name AS category, c.slug AS category_slug,
                    e.description, e.rules, e.venue, e.event_date, e.start_time, e.end_time,
                    e.registration_status, e.archived, e.capacity_limit, e.capacity_unlimited,
                    pv.price_paise,
                    (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'CONFIRMED') AS confirmed_seats,
                    (SELECT COUNT(*) FROM capacity_reservations cr WHERE cr.event_id = e.id AND cr.status = 'RESERVED' AND cr.expires_at > ? ) AS reserved_seats
             FROM events e
             JOIN event_categories c ON c.id = e.category_id
             LEFT JOIN event_price_versions pv ON pv.id =
               (SELECT pv2.id FROM event_price_versions pv2 WHERE pv2.event_id = e.id ORDER BY pv2.version_number DESC LIMIT 1)
             WHERE e.archived = 0`;
  const now = Date.now();
  const values: unknown[] = [now];
  if (category) {
    sql += " AND (c.slug = ? OR c.name = ?)";
    values.push(category, category);
  }
  if (search) {
    sql += " AND (e.name LIKE ? OR e.description LIKE ?)";
    values.push(`%${search}%`, `%${search}%`);
  }
  sql += " ORDER BY e.display_order ASC, e.name ASC";
  const result = await c.env.DB.prepare(sql).bind(...values).all();
  return ok({ events: result.results });
});

app.get("/api/public/events/:id", async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT e.id, e.name, e.slug, c.name AS category, c.slug AS category_slug,
            e.description, e.rules, e.venue, e.event_date, e.start_time, e.end_time,
            e.registration_status, e.archived, e.capacity_limit, e.capacity_unlimited,
            pv.price_paise,
            (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'CONFIRMED') AS confirmed_seats,
            (SELECT COUNT(*) FROM capacity_reservations cr WHERE cr.event_id = e.id AND cr.status = 'RESERVED' AND cr.expires_at > ?) AS reserved_seats
     FROM events e
     JOIN event_categories c ON c.id = e.category_id
     LEFT JOIN event_price_versions pv ON pv.id =
       (SELECT pv2.id FROM event_price_versions pv2 WHERE pv2.event_id = e.id ORDER BY pv2.version_number DESC LIMIT 1)
     WHERE e.id = ? AND e.archived = 0 LIMIT 1`,
  ).bind(Date.now(), c.req.param("id")).first();
  if (!result) return fail("Event not found", 404, "NOT_FOUND");
  return ok(result);
});

app.get("/api/public/packages", async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.slug, p.description, p.active,
            pv.id AS version_id, pv.version_number, pv.price_paise
     FROM packages p
     LEFT JOIN package_versions pv ON pv.id =
       (SELECT pv2.id FROM package_versions pv2 WHERE pv2.package_id = p.id ORDER BY pv2.version_number DESC LIMIT 1)
     WHERE p.active = 1
     ORDER BY p.created_at DESC`,
  ).all();
  const packages = [];
  for (const row of result.results as Array<Record<string, unknown>>) {
    const items = await c.env.DB.prepare(
      `SELECT e.id, e.name, e.slug
       FROM package_versions pv
       JOIN package_version_items pvi ON pvi.package_version_id = pv.id
       JOIN events e ON e.id = pvi.event_id
       WHERE pv.id = ?`,
    ).bind(row.version_id).all();
    packages.push({ ...row, eventIds: items.results.map((item) => (item as { id: string }).id), events: items.results });
  }
  return ok({ packages });
});

app.get("/api/public/packages/:id", async (c) => {
  const id = c.req.param("id");
  const packageRow = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.slug, p.description, p.active,
            pv.id AS version_id, pv.version_number, pv.price_paise
     FROM packages p
     LEFT JOIN package_versions pv ON pv.id =
       (SELECT pv2.id FROM package_versions pv2 WHERE pv2.package_id = p.id ORDER BY pv2.version_number DESC LIMIT 1)
     WHERE p.id = ? AND p.active = 1 LIMIT 1`,
  ).bind(id).first();
  if (!packageRow) return fail("Package not found", 404, "NOT_FOUND");
  const items = await c.env.DB.prepare(
    `SELECT e.id, e.name, e.slug
     FROM package_versions pv
     JOIN package_version_items pvi ON pvi.package_version_id = pv.id
     JOIN events e ON e.id = pvi.event_id
     WHERE pv.id = ?`,
  ).bind((packageRow as { version_id: string }).version_id).all();
  return ok({ ...(packageRow as object), events: items.results });
});

app.post("/api/public/email-verification/request", async (c) => {
  const body = await readJson(c.req.raw, z.object({
    email: z.email().transform((value) => value.trim().toLowerCase()),
    purpose: z.enum(["REGISTRATION", "ACCESS"]).default("REGISTRATION"),
  }));
  if (!body) return fail("Invalid email verification request", 422, "VALIDATION_ERROR");
  const participant = await c.env.DB.prepare(
    "SELECT id FROM participants WHERE normalized_email = ? LIMIT 1",
  ).bind(body.email).first<{ id: string }>();
  if (body.purpose === "REGISTRATION" && participant) {
    return fail("A participant is already registered with this email", 409, "DUPLICATE_EMAIL");
  }
  if (body.purpose === "ACCESS" && !participant) {
    return fail("No participant is registered with this email", 404, "PARTICIPANT_NOT_FOUND");
  }
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  const id = uuid();
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO participant_email_verifications
     (id, email_normalized, code_hash, purpose, participant_id, attempt_count, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
  ).bind(id, body.email, await sha256Hex(code), body.purpose, participant?.id ?? null, now + 10 * 60 * 1000, now).run();
  await writeAudit(c.env.DB, {
    action: "EMAIL_VERIFICATION_REQUESTED",
    entityType: "participant_email_verification",
    entityId: id,
    changes: { email: body.email, purpose: body.purpose },
    request: c.req.raw,
  });
  return ok({
    verificationId: id,
    expiresInSeconds: 600,
    ...(c.get("env").ENVIRONMENT === "development" ? { devCode: code } : {}),
  });
});

app.post("/api/public/email-verification/verify", async (c) => {
  const body = await readJson(c.req.raw, z.object({
    verificationId: z.string().uuid(),
    code: z.string().trim().regex(/^\d{6}$/),
  }));
  if (!body) return fail("Invalid verification payload", 422, "VALIDATION_ERROR");
  const row = await c.env.DB.prepare(
    `SELECT id, email_normalized, code_hash, purpose, participant_id, attempt_count, expires_at, verified_at
     FROM participant_email_verifications WHERE id = ? LIMIT 1`,
  ).bind(body.verificationId).first<{ id: string; email_normalized: string; code_hash: string; purpose: string; participant_id: string | null; attempt_count: number; expires_at: number; verified_at: number | null }>();
  if (!row) return fail("Verification request not found", 404, "NOT_FOUND");
  if (row.verified_at) return fail("Verification code was already used", 409, "ALREADY_VERIFIED");
  if (row.expires_at < Date.now()) return fail("Verification code has expired", 410, "VERIFICATION_EXPIRED");
  if (row.attempt_count >= 5) return fail("Too many verification attempts", 429, "TOO_MANY_ATTEMPTS");
  if (await sha256Hex(body.code) !== row.code_hash) {
    await c.env.DB.prepare(
      "UPDATE participant_email_verifications SET attempt_count = attempt_count + 1 WHERE id = ?",
    ).bind(row.id).run();
    return fail("Invalid verification code", 401, "INVALID_VERIFICATION_CODE");
  }
  const now = Date.now();
  await c.env.DB.prepare(
    "UPDATE participant_email_verifications SET verified_at = ? WHERE id = ?",
  ).bind(now, row.id).run();
  let participantId = row.participant_id;
  let accessToken: string | undefined;
  if (row.purpose === "ACCESS" && participantId) {
    accessToken = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    await c.env.DB.prepare(
      `INSERT INTO participant_access_tokens (token_hash, participant_id, expires_at, created_at)
       VALUES (?, ?, ?, ?)`,
    ).bind(await sha256Hex(accessToken), participantId, now + 24 * 60 * 60 * 1000, now).run();
    setParticipantCookie(c, accessToken);
  }
  return ok({ verified: true, participantId, ...(accessToken ? { accessToken } : {}) });
});

app.post("/api/public/participant-access", async (c) => {
  const body = await readJson(c.req.raw, z.object({
    email: z.email().transform((value) => value.trim().toLowerCase()),
  }));
  if (!body) return fail("A valid email address is required", 422, "VALIDATION_ERROR");
  const now = Date.now();
  const key = `access:${body.email}`;
  const limit = participantRateLimits.get(key);
  if (limit && limit.resetAt > now && limit.count >= 5) {
    return fail("Too many access requests; try again later", 429, "RATE_LIMITED");
  }
  participantRateLimits.set(key, limit && limit.resetAt > now
    ? { count: limit.count + 1, resetAt: limit.resetAt }
    : { count: 1, resetAt: now + 15 * 60 * 1000 });
  const participant = await c.env.DB.prepare(
    "SELECT id, cryptera_id, full_name, normalized_email FROM participants WHERE normalized_email = ? LIMIT 1",
  ).bind(body.email).first<{ id: string; cryptera_id: string; full_name: string; normalized_email: string }>();
  if (!participant) return fail("No participant is registered with this email", 404, "PARTICIPANT_NOT_FOUND");

  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  const verificationId = uuid();
  await c.env.DB.prepare(
    `INSERT INTO participant_email_verifications
     (id, email_normalized, code_hash, purpose, participant_id, attempt_count, expires_at, created_at)
     VALUES (?, ?, ?, 'ACCESS', ?, 0, ?, ?)`,
  ).bind(verificationId, body.email, await sha256Hex(code), participant.id, now + 10 * 60 * 1000, now).run();
  return ok({
    verificationId,
    expiresInSeconds: 600,
    ...(c.env.ENVIRONMENT === "development" ? { devCode: code } : {}),
  }, 202);
});

app.get("/api/public/participant/me", async (c) => {
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  return ok({
    id: participant.id,
    crypteraId: participant.cryptera_id,
    fullName: participant.full_name,
    email: participant.normalized_email,
  });
});

app.get("/api/public/participant/history", async (c) => {
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  const participantId = String(participant.id);
  const orders = await c.env.DB.prepare(
    `SELECT id, order_number, status, subtotal_paise, discount_paise, total_paise,
            currency, created_at, updated_at
     FROM orders WHERE participant_id = ? ORDER BY created_at DESC LIMIT 100`,
  ).bind(participantId).all();
  const registrations = await c.env.DB.prepare(
    `SELECT r.id, r.status, r.confirmed_at, r.created_at,
            e.id AS event_id, e.name AS event_name, e.slug AS event_slug
     FROM registrations r JOIN events e ON e.id = r.event_id
     WHERE r.participant_id = ? ORDER BY r.created_at DESC LIMIT 100`,
  ).bind(participantId).all();
  const payments = await c.env.DB.prepare(
    `SELECT ps.id, ps.order_id, ps.review_status, ps.status, ps.amount_expected_paise,
            ps.amount_reported_paise, ps.submitted_at, ps.updated_at
     FROM payment_submissions ps WHERE ps.participant_id = ? ORDER BY ps.submitted_at DESC LIMIT 100`,
  ).bind(participantId).all();
  return ok({
    participant: {
      id: participant.id,
      crypteraId: participant.cryptera_id,
      fullName: participant.full_name,
      email: participant.normalized_email,
    },
    orders: orders.results,
    registrations: registrations.results,
    payments: payments.results,
  });
});

app.get("/api/public/registration-form", async (c) => {
  const control = await c.env.DB
    .prepare(
      `SELECT active_form_version_id FROM registration_control
       WHERE id = 'registration-control-main' LIMIT 1`,
    )
    .first<{ active_form_version_id: string | null }>();
  if (!control?.active_form_version_id) return ok({ fields: [] });
  const fields = await c.env.DB
    .prepare(
      `SELECT id, field_key, label, field_type, required, active, options_json,
              placeholder, display_order, validation_rules_json
       FROM registration_form_fields
       WHERE form_version_id = ? AND active = 1
       ORDER BY display_order ASC`,
    )
    .bind(control.active_form_version_id)
    .all();
  return ok({
    formVersionId: control.active_form_version_id,
    fields: fields.results.map((field) => {
      const f = field as Record<string, unknown>;
      return {
        id: f.id,
        fieldKey: f.field_key,
        label: f.label,
        fieldType: f.field_type,
        required: Boolean(f.required),
        active: Boolean(f.active),
        options: f.options_json ? JSON.parse(String(f.options_json)) : undefined,
        placeholder: f.placeholder,
        displayOrder: f.display_order,
        validationRules: f.validation_rules_json ? JSON.parse(String(f.validation_rules_json)) : {},
      };
    }),
  });
});

const orderSelectionSchema = z.object({
  participantId: z.string().uuid(),
  eventIds: z.array(z.string().uuid()).optional(),
  packageIds: z.array(z.string().uuid()).optional(),
  items: z.array(z.discriminatedUnion("itemType", [
    z.object({ itemType: z.literal("EVENT"), eventId: z.string().uuid() }),
    z.object({ itemType: z.literal("PACKAGE"), packageId: z.string().uuid() }),
  ])).min(1).max(100).optional(),
  idempotencyKey: z.string().trim().min(1).max(200).optional(),
}).transform((body) => ({
  participantId: body.participantId,
  idempotencyKey: body.idempotencyKey,
  eventIds: body.items
    ? body.items.filter((item) => item.itemType === "EVENT").map((item) => item.eventId)
    : body.eventIds ?? [],
  packageIds: body.items
    ? body.items.filter((item) => item.itemType === "PACKAGE").map((item) => item.packageId)
    : body.packageIds ?? [],
}));

async function calculateOrderSelection(db: D1Database, body: z.infer<typeof orderSelectionSchema>) {
  if (body.eventIds.length + body.packageIds.length === 0) {
    throw { status: 422, code: "EMPTY_SELECTION", message: "Select at least one event or package" };
  }
  const participant = await db.prepare(
    "SELECT id FROM participants WHERE id = ? LIMIT 1",
  ).bind(body.participantId).first<{ id: string }>();
  if (!participant) throw { status: 404, code: "PARTICIPANT_NOT_FOUND", message: "Participant not found" };

  let subtotal = 0;
  const entitlements = new Map<string, { source: "EVENT" | "PACKAGE"; sourceId: string }>();
  const items: Array<Record<string, unknown>> = [];

  for (const eventId of [...new Set(body.eventIds)]) {
    const event = await db.prepare(
      `SELECT e.id, e.name, e.archived, e.registration_status,
              pv.id AS price_version_id, pv.price_paise
       FROM events e
       LEFT JOIN event_price_versions pv ON pv.id =
         (SELECT pv2.id FROM event_price_versions pv2 WHERE pv2.event_id = e.id ORDER BY pv2.version_number DESC LIMIT 1)
       WHERE e.id = ? LIMIT 1`,
    ).bind(eventId).first<{ id: string; name: string; archived: number; registration_status: string; price_version_id: string | null; price_paise: number }>();
    if (!event) throw { status: 404, code: "EVENT_NOT_FOUND", message: "Selected event not found" };
    if (event.archived === 1 || event.registration_status !== "OPEN") {
      throw { status: 409, code: "EVENT_NOT_AVAILABLE", message: `${event.name} is not available for registration` };
    }
    const price = Number(event.price_paise ?? 0);
    subtotal += price;
    if (entitlements.has(eventId)) {
      throw { status: 409, code: "DUPLICATE_EVENT_ENTITLEMENT", message: `Duplicate entitlement: ${event.name} was selected more than once` };
    }
    entitlements.set(eventId, { source: "EVENT", sourceId: eventId });
    items.push({ itemType: "EVENT", eventId, eventPriceVersionId: event.price_version_id, name: event.name, unitPricePaise: price, lineTotalPaise: price });
  }

  for (const packageId of [...new Set(body.packageIds)]) {
    const packageRow = await db.prepare(
      `SELECT p.id, p.name, p.active, pv.id AS version_id, pv.price_paise
       FROM packages p
       LEFT JOIN package_versions pv ON pv.id =
         (SELECT pv2.id FROM package_versions pv2 WHERE pv2.package_id = p.id ORDER BY pv2.version_number DESC LIMIT 1)
       WHERE p.id = ? LIMIT 1`,
    ).bind(packageId).first<{ id: string; name: string; active: number; version_id: string; price_paise: number }>();
    if (!packageRow) throw { status: 404, code: "PACKAGE_NOT_FOUND", message: "Selected package not found" };
    if (!packageRow.active) throw { status: 409, code: "PACKAGE_NOT_AVAILABLE", message: `${packageRow.name} is not available` };
    const packageEvents = await db.prepare(
      "SELECT event_id FROM package_version_items WHERE package_version_id = ?",
    ).bind(packageRow.version_id).all<{ event_id: string }>();
    for (const packageEvent of packageEvents.results) {
      const eventId = packageEvent.event_id;
      const existing = entitlements.get(eventId);
      if (existing) {
        throw { status: 409, code: "DUPLICATE_EVENT_ENTITLEMENT", message: `Duplicate entitlement: this event is included in ${packageRow.name} and is already selected` };
      }
      entitlements.set(eventId, { source: "PACKAGE", sourceId: packageId });
    }
    const price = Number(packageRow.price_paise ?? 0);
    subtotal += price;
    items.push({ itemType: "PACKAGE", packageId, packageVersionId: packageRow.version_id, name: packageRow.name, unitPricePaise: price, lineTotalPaise: price });
  }

  const discount = 0;
  return { subtotalPaise: subtotal, discountPaise: discount, totalPaise: subtotal - discount, items, entitlements: [...entitlements.entries()] };
}

async function publicOrderHandler(c: Context<AppEnv>) {
  const body = await readJson(c.req.raw, orderSelectionSchema);
  if (!body) return fail("Invalid order payload", 422, "VALIDATION_ERROR");
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  if (String(participant.id) !== body.participantId) {
    return fail("Participant does not own this order request", 403, "FORBIDDEN");
  }
  const control = await c.env.DB.prepare(
    "SELECT registration_enabled, opens_at, closes_at, emergency_closed, maintenance_mode FROM registration_control WHERE id = 'registration-control-main' LIMIT 1",
  ).first<{ registration_enabled: number; opens_at: number | null; closes_at: number | null; emergency_closed: number; maintenance_mode: number }>();
  const now = Date.now();
  if (!control?.registration_enabled || control.emergency_closed || control.maintenance_mode) return fail("Registration is currently closed", 403, "REGISTRATION_CLOSED");
  if (control.opens_at && now < control.opens_at) return fail("Registration is not open yet", 403, "REGISTRATION_NOT_OPEN");
  if (control.closes_at && now > control.closes_at) return fail("Registration has closed", 403, "REGISTRATION_CLOSED");

  let calculated;
  try {
    calculated = await calculateOrderSelection(c.env.DB, body);
  } catch (error) {
    const issue = error as { status?: number; code?: string; message?: string };
    if (issue.status) return fail(issue.message ?? "Invalid selection", issue.status, issue.code);
    throw error;
  }

  if (body.idempotencyKey) {
    const existing = await c.env.DB.prepare(
      "SELECT id, order_number, status, subtotal_paise, discount_paise, total_paise, price_snapshot_json, created_at FROM orders WHERE idempotency_key = ? LIMIT 1",
    ).bind(body.idempotencyKey).first();
    if (existing) return ok(existing);
  }

  for (const [eventId] of calculated.entitlements) {
    const event = await c.env.DB.prepare(
      "SELECT id, capacity_limit, capacity_unlimited FROM events WHERE id = ? LIMIT 1",
    ).bind(eventId).first<{ id: string; capacity_limit: number | null; capacity_unlimited: number }>();
    if (!event) continue;
    if (!event.capacity_unlimited && event.capacity_limit !== null) {
      await releaseExpiredReservations(c.env.DB, now);
      const capacity = await c.env.DB.prepare(
        `SELECT
           (SELECT COUNT(*) FROM registrations r WHERE r.event_id = ? AND r.status = 'CONFIRMED') +
           (SELECT COUNT(*) FROM capacity_reservations cr WHERE cr.event_id = ? AND cr.status = 'RESERVED' AND cr.expires_at > ?) AS used`,
      ).bind(eventId, eventId, now).first<{ used: number }>();
      if (Number(capacity?.used ?? 0) >= event.capacity_limit) {
        return fail("No seats available for one of the selected events", 409, "CAPACITY_UNAVAILABLE");
      }
    }
  }

  const orderId = uuid();
  const orderNumber = `CRY-${new Date(now).toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const priceSnapshot = JSON.stringify({
    calculatedAt: now,
    subtotalPaise: calculated.subtotalPaise,
    discountPaise: calculated.discountPaise,
    totalPaise: calculated.totalPaise,
    items: calculated.items,
  });
  const statements = [c.env.DB.prepare(
    `INSERT INTO orders
     (id, participant_id, order_number, idempotency_key, status, subtotal_paise, discount_paise, total_paise, currency, price_snapshot_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'PENDING', ?, ?, ?, 'INR', ?, ?, ?)`,
  ).bind(orderId, body.participantId, orderNumber, body.idempotencyKey ?? null,
    calculated.subtotalPaise, calculated.discountPaise, calculated.totalPaise, priceSnapshot, now, now)];

  const reservationSecondsSetting = await c.env.DB.prepare(
    "SELECT value_json FROM system_settings WHERE key = 'reservationExpirySeconds' LIMIT 1",
  ).first<{ value_json: string }>();
  let reservationSeconds = 30 * 60;
  if (reservationSecondsSetting) {
    try { reservationSeconds = Math.max(60, Number(JSON.parse(reservationSecondsSetting.value_json))); } catch { /* use default */ }
  }
  const expiresAt = now + reservationSeconds * 1000;

  for (const item of calculated.items) {
    const itemId = uuid();
    item.id = itemId;
    statements.push(c.env.DB.prepare(
      `INSERT INTO order_items
       (id, order_id, item_type, event_id, package_id, package_version_id, event_price_version_id,
        quantity, unit_price_paise, line_total_paise, snapshot_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`,
    ).bind(itemId, orderId, String(item.itemType), item.eventId ?? null, item.packageId ?? null,
      item.packageVersionId ?? null, item.eventPriceVersionId ?? null,
      Number(item.unitPricePaise), Number(item.lineTotalPaise), JSON.stringify(item), now, now));
  }

  for (const [eventId, entitlement] of calculated.entitlements) {
    const entitlementId = uuid();
    const sourceItem = calculated.items.find((item) =>
      entitlement.source === "EVENT"
        ? item.itemType === "EVENT" && item.eventId === eventId
        : item.itemType === "PACKAGE" && item.packageId === entitlement.sourceId,
    );
    if (!sourceItem?.id) {
      return fail("Could not snapshot selected entitlements", 500, "ORDER_SNAPSHOT_ERROR");
    }
    statements.push(c.env.DB.prepare(
      `INSERT INTO order_item_entitlements
       (id, order_id, order_item_id, participant_id, event_id, status, snapshot_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)`,
    ).bind(entitlementId, orderId, String(sourceItem.id), body.participantId, eventId,
      JSON.stringify(entitlement), now, now));
    statements.push(c.env.DB.prepare(
      `INSERT INTO capacity_reservations
       (id, event_id, participant_id, order_id, seats, status, reserved_at, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 'RESERVED', ?, ?, ?, ?)`,
    ).bind(uuid(), eventId, body.participantId, orderId, now, expiresAt, now, now));
  }
  if (calculated.totalPaise === 0) {
    statements.push(c.env.DB.prepare(
      "UPDATE orders SET status = 'CONFIRMED', updated_at = ? WHERE id = ?",
    ).bind(now, orderId));
    statements.push(c.env.DB.prepare(
      "UPDATE order_item_entitlements SET status = 'CONFIRMED', confirmed_at = ?, updated_at = ? WHERE order_id = ?",
    ).bind(now, now, orderId));
    statements.push(c.env.DB.prepare(
      "UPDATE capacity_reservations SET status = 'CONFIRMED', updated_at = ? WHERE order_id = ?",
    ).bind(now, orderId));
    for (const [eventId] of calculated.entitlements) {
      statements.push(c.env.DB.prepare(
        `INSERT INTO registrations
         (id, participant_id, order_id, event_id, status, entitlement_id, confirmed_at,
          registration_snapshot_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'CONFIRMED', NULL, ?, '{}', ?, ?)
         ON CONFLICT(participant_id, event_id) DO UPDATE SET status = 'CONFIRMED',
         confirmed_at = COALESCE(confirmed_at, excluded.confirmed_at),
         updated_at = excluded.updated_at`,
      ).bind(uuid(), body.participantId, orderId, eventId, now, now, now));
    }
  }
  await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    action: "ORDER_CREATED",
    entityType: "order",
    entityId: orderId,
    changes: { participantId: body.participantId, orderNumber, totalPaise: calculated.totalPaise },
    request: c.req.raw,
  });
  return ok({
    id: orderId,
    orderNumber,
    status: calculated.totalPaise === 0 ? "CONFIRMED" : "PENDING",
    ...calculated,
    priceSnapshot: JSON.parse(priceSnapshot),
  }, 201);
}

app.post("/api/public/orders/preview", async (c) => publicOrderHandlerPreview(c));
app.post("/api/public/checkout/preview", async (c) => publicOrderHandlerPreview(c));

async function publicOrderHandlerPreview(c: Context<AppEnv>) {
  const body = await readJson(c.req.raw, orderSelectionSchema);
  if (!body) return fail("Invalid order payload", 422, "VALIDATION_ERROR");
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  if (String(participant.id) !== body.participantId) {
    return fail("Participant does not own this order request", 403, "FORBIDDEN");
  }
  try {
    const calculated = await calculateOrderSelection(c.env.DB, body);
    return ok({ subtotalPaise: calculated.subtotalPaise, discountPaise: calculated.discountPaise, totalPaise: calculated.totalPaise, items: calculated.items });
  } catch (error) {
    const issue = error as { status?: number; code?: string; message?: string };
    if (issue.status) return fail(issue.message ?? "Invalid selection", issue.status, issue.code);
    throw error;
  }
}

app.post("/api/public/orders", async (c) => publicOrderHandler(c));
app.post("/api/public/checkout", async (c) => publicOrderHandler(c));

app.get("/api/public/orders/:id", async (c) => {
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  const order = await c.env.DB.prepare(
    "SELECT * FROM orders WHERE id = ? LIMIT 1",
  ).bind(c.req.param("id")).first();
  if (!order) return fail("Order not found", 404, "NOT_FOUND");
  if (String((order as { participant_id: string }).participant_id) !== String(participant.id)) {
    return fail("Participant does not own this order", 403, "FORBIDDEN");
  }
  const items = await c.env.DB.prepare(
    "SELECT * FROM order_items WHERE order_id = ?",
  ).bind(c.req.param("id")).all();
  return ok({ order, items: items.results });
});

app.get("/api/public/active-qr", async (c) => {
  const account = await c.env.DB.prepare(
    `SELECT qa.id, qa.account_id, qa.display_label, qa.upi_id, qa.account_holder_label,
            qv.id AS version_id, qv.version_number, qv.r2_object_key
     FROM qr_accounts qa
     JOIN qr_versions qv ON qv.id =
       (SELECT qv2.id FROM qr_versions qv2 WHERE qv2.qr_account_id = qa.id AND qv2.active = 1 ORDER BY qv2.version_number DESC LIMIT 1)
     WHERE qa.active = 1
     ORDER BY qa.created_at ASC LIMIT 1`,
  ).first();
  if (!account) return ok({ qr: null });
  const qr = account as Record<string, unknown>;
  return ok({
    qr,
    qrAccount: { id: qr.id, accountId: qr.account_id, displayLabel: qr.display_label, upiId: qr.upi_id, accountHolderLabel: qr.account_holder_label },
    activeVersion: { id: qr.version_id, versionNumber: qr.version_number, imageUrl: `/api/public/qr/${String(qr.version_id)}` },
  });
});

app.get("/api/public/qr/:versionId", async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT qv.r2_object_key
     FROM qr_versions qv
     JOIN qr_accounts qa ON qa.id = qv.qr_account_id
     WHERE qv.id = ? AND qv.active = 1 AND qa.active = 1 LIMIT 1`,
  ).bind(c.req.param("versionId")).first<{ r2_object_key: string }>();
  if (!row) return fail("QR image not found", 404, "NOT_FOUND");
  const object = await c.env.QR_BUCKET.get(row.r2_object_key);
  if (!object) return fail("QR image is unavailable", 404, "NOT_FOUND");
  return new Response(object.body, {
    status: 200,
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/png",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

app.post("/api/public/payment-proof", async (c) => {
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  const contentType = c.req.header("Content-Type") ?? "";
  if (!contentType.startsWith("multipart/form-data")) {
    return fail("multipart/form-data is required", 415, "INVALID_CONTENT_TYPE");
  }
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail("A payment proof image is required", 422, "VALIDATION_ERROR");
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return fail("Only PNG, JPEG, and WebP proof images are allowed", 415, "INVALID_IMAGE_TYPE");
  }
  if (file.size > 5 * 1024 * 1024) return fail("Payment proof exceeds 5 MB", 413, "FILE_TOO_LARGE");
  const key = `payment-proof/${String(participant.id)}/${uuid()}.${file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"}`;
  await c.env.QR_BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  return ok({ objectKey: key }, 201);
});

const paymentSubmissionBodySchema = z.object({
  orderId: z.string().uuid(),
  participantId: z.string().uuid().optional(),
  transactionReference: transactionReferenceSchema,
  amountReportedPaise: z.number().int().nonnegative(),
  paymentDateTime: z.union([z.string().datetime({ offset: true }), z.string().datetime()]),
  proofObjectKey: z.string().trim().max(500).optional(),
  qrAccountId: z.string().uuid().optional(),
  qrVersionId: z.string().uuid().optional(),
});

async function paymentSubmissionHandler(c: Context<AppEnv>) {
  const body = await readJson(c.req.raw, paymentSubmissionBodySchema);
  if (!body) return fail("Invalid payment submission", 422, "VALIDATION_ERROR");
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  const order = await c.env.DB.prepare(
    "SELECT id, participant_id, total_paise, status FROM orders WHERE id = ? LIMIT 1",
  ).bind(body.orderId).first<{ id: string; participant_id: string; total_paise: number; status: string }>();
  if (!order) return fail("Order not found", 404, "NOT_FOUND");
  if (String(participant.id) !== order.participant_id) {
    return fail("Participant does not own this order", 403, "FORBIDDEN");
  }
  if (body.participantId && body.participantId !== order.participant_id) {
    return fail("Participant does not own this order", 403, "FORBIDDEN");
  }
  if (order.status === "CONFIRMED" || order.status === "CANCELLED") {
    return fail(`Payment cannot be submitted for a ${order.status} order`, 409, "INVALID_ORDER_STATUS");
  }

  const normalized = normalizeTransactionReference(body.transactionReference);
  const duplicateOrder = await c.env.DB.prepare(
    "SELECT id FROM orders WHERE transaction_reference_normalized = ? LIMIT 1",
  ).bind(normalized).first<{ id: string }>();
  const duplicateSubmission = await c.env.DB.prepare(
    "SELECT id FROM payment_submissions WHERE transaction_reference_normalized = ? LIMIT 1",
  ).bind(normalized).first<{ id: string }>();
  if (duplicateOrder || duplicateSubmission) {
    await writeAudit(c.env.DB, {
      action: "DUPLICATE_UTR_REJECTED",
      entityType: "payment_submission",
      entityId: body.orderId,
      changes: { transactionReferenceNormalized: normalized, orderId: body.orderId },
      request: c.req.raw,
    });
    return fail("This UPI transaction reference has already been submitted", 409, "DUPLICATE_UTR");
  }

  const activeQr = await c.env.DB.prepare(
    `SELECT qa.id AS account_id, qv.id AS version_id
     FROM qr_accounts qa
     JOIN qr_versions qv ON qv.id =
       (SELECT qv2.id FROM qr_versions qv2 WHERE qv2.qr_account_id = qa.id AND qv2.active = 1 ORDER BY qv2.version_number DESC LIMIT 1)
     WHERE qa.active = 1 ORDER BY qa.created_at ASC LIMIT 1`,
  ).first<{ account_id: string; version_id: string }>();
  if (!activeQr) return fail("No active payment QR is configured", 409, "QR_NOT_AVAILABLE");
  if (body.qrAccountId && body.qrAccountId !== activeQr.account_id) return fail("Submitted QR account is not active", 409, "QR_CHANGED");
  if (body.qrVersionId && body.qrVersionId !== activeQr.version_id) return fail("Submitted QR version is not active", 409, "QR_CHANGED");

  const now = Date.now();
  await releaseExpiredReservations(c.env.DB, now);
  const reservationExpired = await c.env.DB.prepare(
    `SELECT COUNT(*) AS count FROM capacity_reservations
     WHERE order_id = ? AND status = 'EXPIRED'`,
  ).bind(order.id).first<{ count: number }>();
  const expired = Number(reservationExpired?.count ?? 0) > 0;
  const id = uuid();
  const mismatch = body.amountReportedPaise !== order.total_paise;
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO payment_submissions
         (id, order_id, participant_id, transaction_reference_raw, transaction_reference_normalized,
          amount_expected_paise, amount_reported_paise, payment_date_time, proof_object_key,
          qr_account_id, qr_version_id, duplicate_reference, review_status, submitted_at,
          status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'PENDING', ?, ?)`,
      ).bind(id, order.id, order.participant_id, body.transactionReference, normalized,
        order.total_paise, body.amountReportedPaise, Date.parse(body.paymentDateTime),
        body.proofObjectKey ?? null, activeQr.account_id, activeQr.version_id,
        expired ? "UNDER_REVIEW" : mismatch ? "AMOUNT_MISMATCH" : "PENDING",
        now, now, now),
      c.env.DB.prepare(
        "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
      ).bind(expired ? "UNDER_REVIEW" : "PAYMENT_SUBMITTED", now, order.id),
      c.env.DB.prepare(
        `UPDATE capacity_reservations SET payment_submission_id = ?, updated_at = ?
         WHERE order_id = ? AND status = 'RESERVED'`,
      ).bind(id, now, order.id),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) {
      await writeAudit(c.env.DB, {
        action: "DUPLICATE_UTR_REJECTED",
        entityType: "payment_submission",
        entityId: body.orderId,
        changes: { transactionReferenceNormalized: normalized },
        request: c.req.raw,
      });
      return fail("This UPI transaction reference has already been submitted", 409, "DUPLICATE_UTR");
    }
    throw error;
  }
  await writeAudit(c.env.DB, {
    action: "PAYMENT_SUBMITTED",
    entityType: "payment_submission",
    entityId: id,
    changes: { orderId: order.id, amountReportedPaise: body.amountReportedPaise, duplicateReference: false },
    request: c.req.raw,
  });
  return ok({ id, orderId: order.id, status: "PENDING", reviewStatus: expired ? "UNDER_REVIEW" : mismatch ? "AMOUNT_MISMATCH" : "PENDING", amountExpectedPaise: order.total_paise }, 201);
}

app.post("/api/public/payment-submissions", paymentSubmissionHandler);
app.post("/api/public/payments", paymentSubmissionHandler);

app.post("/api/public/orders/:id/free-confirm", async (c) => {
  const body = await readJson(c.req.raw, z.object({ participantId: z.string().uuid().optional() }));
  if (!body) return fail("Invalid free confirmation payload", 422, "VALIDATION_ERROR");
  const participant = await requireParticipant(c);
  if (participant instanceof Response) return participant;
  const order = await c.env.DB.prepare(
    "SELECT id, participant_id, total_paise, status FROM orders WHERE id = ? LIMIT 1",
  ).bind(c.req.param("id")).first<{ id: string; participant_id: string; total_paise: number; status: string }>();
  if (!order) return fail("Order not found", 404, "NOT_FOUND");
  if (String(participant.id) !== order.participant_id) {
    return fail("Participant does not own this order", 403, "FORBIDDEN");
  }
  if (body.participantId && body.participantId !== order.participant_id) {
    return fail("Participant does not own this order", 403, "FORBIDDEN");
  }
  if (order.total_paise !== 0) return fail("This order requires payment", 409, "PAYMENT_REQUIRED");
  if (order.status === "CONFIRMED") return ok({ confirmed: true, idempotent: true, orderId: order.id });

  const now = Date.now();
  const entitlements = await c.env.DB.prepare(
    "SELECT id, event_id FROM order_item_entitlements WHERE order_id = ?",
  ).bind(order.id).all<{ id: string; event_id: string }>();
  const statements: Array<D1PreparedStatement> = [
    c.env.DB.prepare("UPDATE orders SET status = 'CONFIRMED', updated_at = ? WHERE id = ?").bind(now, order.id),
    c.env.DB.prepare(
      "UPDATE order_item_entitlements SET status = 'CONFIRMED', confirmed_at = ?, updated_at = ? WHERE order_id = ?",
    ).bind(now, now, order.id),
    c.env.DB.prepare(
      "UPDATE capacity_reservations SET status = 'CONFIRMED', updated_at = ? WHERE order_id = ?",
    ).bind(now, order.id),
  ];
  for (const entitlement of entitlements.results) {
    statements.push(c.env.DB.prepare(
      `INSERT INTO registrations
       (id, participant_id, order_id, event_id, status, entitlement_id, confirmed_at,
        registration_snapshot_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'CONFIRMED', ?, ?, '{}', ?, ?)
       ON CONFLICT(participant_id, event_id) DO UPDATE SET status = 'CONFIRMED',
       confirmed_at = COALESCE(confirmed_at, excluded.confirmed_at),
       updated_at = excluded.updated_at`,
    ).bind(uuid(), order.participant_id, order.id, entitlement.event_id, entitlement.id, now, now, now));
  }
  await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    action: "FREE_ORDER_CONFIRMED",
    entityType: "order",
    entityId: order.id,
    changes: { participantId: order.participant_id },
    request: c.req.raw,
  });
  return ok({ confirmed: true, orderId: order.id, registrationActivated: true });
});

async function participantRegistrationHandler(c: Context<AppEnv>) {
  let payload: unknown;
  try {
    payload = await c.req.json();
  } catch {
    return fail("Request body must be valid JSON", 422, "VALIDATION_ERROR");
  }
  const parsed = participantCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please correct the highlighted registration details.",
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    }, { status: 422 });
  }
  const body = parsed.data;

  const control = await c.env.DB
    .prepare(
      `SELECT registration_enabled, opens_at, closes_at, emergency_closed, maintenance_mode,
              closed_message, active_form_version_id
       FROM registration_control WHERE id = 'registration-control-main' LIMIT 1`,
    )
    .first<{
      registration_enabled: number;
      opens_at: number | null;
      closes_at: number | null;
      emergency_closed: number;
      maintenance_mode: number;
      closed_message: string | null;
      active_form_version_id: string | null;
    }>();
  const now = Date.now();
  if (!control?.registration_enabled) return fail(control?.closed_message ?? "Registration is closed", 403, "REGISTRATION_CLOSED");
  if (control.emergency_closed || control.maintenance_mode) {
    return fail(control.closed_message ?? "Registration is currently unavailable", 403, "REGISTRATION_CLOSED");
  }
  if (control.opens_at && now < control.opens_at) return fail("Registration is not open yet", 403, "REGISTRATION_NOT_OPEN");
  if (control.closes_at && now > control.closes_at) return fail("Registration has closed", 403, "REGISTRATION_CLOSED");
  if (!control.active_form_version_id || control.active_form_version_id !== body.formVersionId) {
    return fail("Registration form is not active", 409, "FORM_NOT_ACTIVE");
  }

  const existing = await c.env.DB
    .prepare("SELECT id FROM participants WHERE normalized_email = ? LIMIT 1")
    .bind(body.email)
    .first();
  if (existing) return fail("A participant is already registered with this email", 409, "DUPLICATE_EMAIL");

  const sequence = await c.env.DB
    .prepare(
      `UPDATE cryptera_id_sequences SET next_value = next_value + 1
       WHERE prefix = 'CRYP' RETURNING next_value - 1 AS allocated_value`,
    )
    .first<{ allocated_value: number }>();
  if (!sequence) return fail("Participant ID sequence is unavailable", 500, "SEQUENCE_ERROR");
  const crypteraId = `CRYP-${String(sequence.allocated_value).padStart(6, "0")}`;
  const id = uuid();
  const nowIso = now;
  try {
    await c.env.DB
      .prepare(
        `INSERT INTO participants
         (id, cryptera_id, full_name, normalized_email, mobile_number, institution_name,
          institution_city, institution_state, degree_level, degree_name, department, study_year,
          graduation_year, custom_answers_json, form_version_id, privacy_consent, consented_at,
          status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'ACTIVE', ?, ?)`,
      )
      .bind(
        id, crypteraId, body.fullName, body.email, body.mobileNumber, body.institutionName,
        body.institutionCity, body.institutionState, body.degreeLevel, body.degreeName,
        body.department, body.studyYear, body.graduationYear,
        JSON.stringify(body.customAnswers), body.formVersionId, nowIso, nowIso, nowIso,
      )
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) {
      return fail("Duplicate participant identity", 409, "DUPLICATE_PARTICIPANT");
    }
    throw error;
  }
  await writeAudit(c.env.DB, {
    action: "PARTICIPANT_REGISTERED",
    entityType: "participant",
    entityId: id,
    changes: { crypteraId, email: body.email },
    request: c.req.raw,
  });
  const accessToken = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  await c.env.DB.prepare(
    `INSERT INTO participant_access_tokens (token_hash, participant_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`,
  ).bind(await sha256Hex(accessToken), id, now + 24 * 60 * 60 * 1000, now).run();
  setParticipantCookie(c, accessToken);
  return ok({ id, crypteraId, accessToken }, 201);
}

app.post("/api/public/test-registration", participantRegistrationHandler);
app.post("/api/public/register", participantRegistrationHandler);
app.post("/api/public/registration", participantRegistrationHandler);

async function staffMiddleware(c: Context<AppEnv>, permission?: string, role?: "SUPERUSER" | "ADMIN") {
  return requireStaff(c, permission, role);
}

app.get("/api/admin/payments", async (c) => {
  const authorized = await staffMiddleware(c, "payments.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const status = c.req.query("status");
  const reviewStatus = c.req.query("reviewStatus") ?? c.req.query("review_status");
  const duplicate = c.req.query("duplicate");
  const mismatch = c.req.query("mismatch");
  const reviewer = c.req.query("reviewer")?.trim();
  const college = c.req.query("college")?.trim();
  const date = c.req.query("date")?.trim();
  const eventId = c.req.query("event")?.trim();
  const packageId = c.req.query("package")?.trim();
  const search = c.req.query("search")?.trim();
  const limit = Math.min(Number(c.req.query("limit") ?? 50), 100);
  const offset = Math.max(Number(c.req.query("offset") ?? 0), 0);
  let sql = `SELECT ps.id, ps.order_id, ps.participant_id, ps.transaction_reference_raw,
                    ps.transaction_reference_normalized, ps.amount_expected_paise,
                    ps.amount_reported_paise, ps.payment_date_time, ps.qr_account_id,
                    ps.qr_version_id, ps.duplicate_reference, ps.review_status, ps.status,
                    ps.submitted_at, o.order_number, o.total_paise, p.cryptera_id,
                    p.full_name, p.normalized_email
             FROM payment_submissions ps
             JOIN orders o ON o.id = ps.order_id
             JOIN participants p ON p.id = ps.participant_id
             WHERE 1 = 1`;
  const values: unknown[] = [];
  if (status) {
    sql += " AND ps.status = ?";
    values.push(status);
  }
  if (reviewStatus) { sql += " AND ps.review_status = ?"; values.push(reviewStatus); }
  if (duplicate === "true") { sql += " AND ps.duplicate_reference = 1"; }
  if (mismatch === "true") { sql += " AND ps.review_status = 'AMOUNT_MISMATCH'"; }
  if (college) { sql += " AND p.institution_name = ?"; values.push(college); }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const start = Date.parse(`${date}T00:00:00Z`);
    sql += " AND ps.submitted_at >= ? AND ps.submitted_at < ?";
    values.push(start, start + 24 * 60 * 60 * 1000);
  }
  if (reviewer) {
    sql += ` AND EXISTS (
      SELECT 1 FROM payment_reviews pr
      WHERE pr.payment_submission_id = ps.id
      AND (pr.reviewer_id = ? OR pr.reviewer_id IN (SELECT id FROM user WHERE email = ?)))`;
    values.push(reviewer, reviewer);
  }
  if (eventId) {
    sql += " AND EXISTS (SELECT 1 FROM order_item_entitlements oe WHERE oe.order_id = ps.order_id AND oe.event_id = ?)";
    values.push(eventId);
  }
  if (packageId) {
    sql += ` AND EXISTS (
      SELECT 1 FROM order_items oi
      JOIN package_versions pv ON pv.id = oi.package_version_id
      WHERE oi.order_id = ps.order_id AND pv.package_id = ?)`;
    values.push(packageId);
  }
  if (search) {
    sql += " AND (ps.transaction_reference_normalized LIKE ? OR p.cryptera_id LIKE ? OR p.normalized_email LIKE ?)";
    values.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  sql += " ORDER BY ps.submitted_at DESC LIMIT ? OFFSET ?";
  values.push(limit, offset);
  const result = await c.env.DB.prepare(sql).bind(...values).all();
  return ok({ payments: result.results, limit, offset });
});

app.post("/api/admin/payments/:id/claim", async (c) => {
  const authorized = await staffMiddleware(c, "payments.review", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const id = c.req.param("id");
  const submission = await c.env.DB.prepare(
    "SELECT id, status FROM payment_submissions WHERE id = ? LIMIT 1",
  ).bind(id).first<{ id: string; status: string }>();
  if (!submission) return fail("Payment submission not found", 404, "NOT_FOUND");
  const now = Date.now();
  const existing = await c.env.DB.prepare(
    "SELECT claimed_by, expires_at, status FROM payment_review_claims WHERE payment_submission_id = ? LIMIT 1",
  ).bind(id).first<{ claimed_by: string; expires_at: number; status: string }>();
  if (existing && existing.status === "ACTIVE" && existing.expires_at > now && existing.claimed_by !== authorized.userId) {
    return fail("This payment is currently being reviewed by another admin", 409, "CLAIM_CONFLICT");
  }
  const claimId = uuid();
  const expiresAt = now + 15 * 60 * 1000;
  const claimResult = await c.env.DB.prepare(
    `INSERT INTO payment_review_claims
     (id, payment_submission_id, claimed_by, claimed_at, expires_at, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)
     ON CONFLICT(payment_submission_id) DO UPDATE SET
       claimed_by = excluded.claimed_by,
       claimed_at = excluded.claimed_at,
       expires_at = excluded.expires_at,
       status = 'ACTIVE',
       released_at = NULL,
       updated_at = excluded.updated_at
     WHERE payment_review_claims.claimed_by = excluded.claimed_by
        OR payment_review_claims.status != 'ACTIVE'
        OR payment_review_claims.expires_at <= ?`,
  ).bind(claimId, id, authorized.userId, now, expiresAt, now, now, now).run();
  if (Number(claimResult.meta?.changes ?? 0) === 0) {
    return fail("This payment is currently being reviewed by another admin", 409, "CLAIM_CONFLICT");
  }
  await c.env.DB.prepare(
    "UPDATE payment_submissions SET review_status = 'CLAIMED', updated_at = ? WHERE id = ?",
  ).bind(now, id).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "PAYMENT_REVIEW_CLAIMED",
    entityType: "payment_submission",
    entityId: id,
    request: c.req.raw,
  });
  return ok({ claimedBy: authorized.userId, expiresAt: new Date(now + 15 * 60 * 1000).toISOString() });
});

app.post("/api/admin/payments/:id/release", async (c) => {
  const authorized = await staffMiddleware(c, "payments.review", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const id = c.req.param("id");
  const now = Date.now();
  const claim = await c.env.DB.prepare(
    "SELECT claimed_by FROM payment_review_claims WHERE payment_submission_id = ? LIMIT 1",
  ).bind(id).first<{ claimed_by: string }>();
  if (!claim) return fail("No active review claim", 404, "CLAIM_NOT_FOUND");
  if (authorized.role !== "SUPERUSER" && claim.claimed_by !== authorized.userId) {
    return fail("Only the claiming admin or Superuser can release this claim", 403, "FORBIDDEN");
  }
  await c.env.DB.prepare(
    "UPDATE payment_review_claims SET status = 'RELEASED', released_at = ?, updated_at = ? WHERE payment_submission_id = ?",
  ).bind(now, now, id).run();
  await c.env.DB.prepare(
    "UPDATE payment_submissions SET review_status = 'PENDING', updated_at = ? WHERE id = ?",
  ).bind(now, id).run();
  return ok({ released: true });
});

app.post("/api/admin/payments/:id/reject", async (c) => {
  const authorized = await staffMiddleware(c, "payments.review", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({ note: z.string().trim().min(1).max(2000) }));
  if (!body) return fail("A rejection reason is required", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const submission = await c.env.DB.prepare(
    "SELECT id, order_id, status, review_status FROM payment_submissions WHERE id = ? LIMIT 1",
  ).bind(id).first<{ id: string; order_id: string; status: string; review_status: string }>();
  if (!submission) return fail("Payment submission not found", 404, "NOT_FOUND");
  const claimError = await requireActivePaymentClaim(c, authorized, id);
  if (claimError) return claimError;
  if (submission.status === "VERIFIED") return fail("A verified payment cannot be rejected", 409, "ALREADY_VERIFIED");
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO payment_reviews
       (id, payment_submission_id, reviewer_id, decision, note, amount_received_paise,
        verification_result, verification_password_verified, reviewed_at, created_at, updated_at)
       VALUES (?, ?, ?, 'REJECTED', ?, NULL, 'REJECTED', 0, ?, ?, ?)`,
    ).bind(uuid(), id, authorized.userId, body.note, now, now, now),
    c.env.DB.prepare(
      "UPDATE payment_submissions SET status = 'REJECTED', review_status = 'REJECTED', updated_at = ? WHERE id = ?",
    ).bind(now, id),
    c.env.DB.prepare(
      "UPDATE orders SET status = 'REJECTED', updated_at = ? WHERE id = ?",
    ).bind(now, submission.order_id),
  ]);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "PAYMENT_REJECTED",
    entityType: "payment_submission",
    entityId: id,
    changes: { note: body.note },
    request: c.req.raw,
  });
  return ok({ rejected: true });
});

app.post("/api/admin/payments/:id/verify", async (c) => {
  const authorized = await staffMiddleware(c, "payments.verify", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    verificationPassword: z.string().min(12).max(200),
    amountReceivedPaise: z.number().int().nonnegative(),
    notes: z.string().trim().max(2000).optional(),
  }));
  if (!body) return fail("Invalid payment verification payload", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const submission = await c.env.DB.prepare(
    `SELECT ps.id, ps.order_id, ps.participant_id, ps.status, ps.review_status,
            ps.amount_expected_paise, ps.amount_reported_paise, ps.duplicate_reference
     FROM payment_submissions ps WHERE ps.id = ? LIMIT 1`,
  ).bind(id).first<{ id: string; order_id: string; participant_id: string; status: string; review_status: string; amount_expected_paise: number; amount_reported_paise: number; duplicate_reference: number }>();
  if (!submission) return fail("Payment submission not found", 404, "NOT_FOUND");
  const claimError = await requireActivePaymentClaim(c, authorized, id);
  if (claimError) return claimError;
  if (submission.status === "VERIFIED") return ok({ verified: true, idempotent: true });
  if (submission.status === "REJECTED" || submission.status === "DUPLICATE" || submission.duplicate_reference === 1) {
    return fail("Duplicate or rejected submissions cannot be verified", 409, "PAYMENT_NOT_VERIFIABLE");
  }

  const security = await c.env.DB.prepare(
    "SELECT password_hash, max_incorrect_attempts, lockout_seconds FROM payment_verification_security_settings WHERE id = 'payment-verification-main' LIMIT 1",
  ).first<{ password_hash: string; max_incorrect_attempts: number; lockout_seconds: number }>();
  if (!security) return fail("Payment verification password is not configured", 503, "PASSWORD_NOT_CONFIGURED");
  const now = Date.now();
  const failedAttempts = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM payment_verification_attempts WHERE staff_id = ? AND success = 0 AND attempted_at > ?",
  ).bind(authorized.userId, now - security.lockout_seconds * 1000).first<{ count: number }>();
  if (Number(failedAttempts?.count ?? 0) >= security.max_incorrect_attempts) {
    return fail("Too many incorrect verification attempts; try again later", 429, "VERIFICATION_LOCKED");
  }
  const passwordMatches = await pbkdf2Verify(body.verificationPassword, security.password_hash);
  await c.env.DB.prepare(
    `INSERT INTO payment_verification_attempts
     (id, staff_id, payment_submission_id, success, attempted_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).bind(uuid(), authorized.userId, id, passwordMatches ? 1 : 0, now).run();
  if (!passwordMatches) {
    await writeAudit(c.env.DB, {
      actorId: authorized.userId,
      action: "PAYMENT_VERIFICATION_PASSWORD_FAILED",
      entityType: "payment_submission",
      entityId: id,
      request: c.req.raw,
    });
    return fail("Verification password is incorrect", 401, "INVALID_VERIFICATION_PASSWORD");
  }

  if (body.amountReceivedPaise !== submission.amount_expected_paise) {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "UPDATE payment_submissions SET review_status = 'AMOUNT_MISMATCH', status = 'PENDING', updated_at = ? WHERE id = ?",
      ).bind(now, id),
      c.env.DB.prepare(
        `INSERT INTO payment_reviews
         (id, payment_submission_id, reviewer_id, decision, note, amount_received_paise,
          verification_result, verification_password_verified, reviewed_at, created_at, updated_at)
         VALUES (?, ?, ?, 'AMOUNT_MISMATCH', ?, ?, 'AMOUNT_MISMATCH', 1, ?, ?, ?)`,
      ).bind(uuid(), id, authorized.userId, body.notes ?? "Amount differs from order total",
        body.amountReceivedPaise, now, now, now),
    ]);
    await writeAudit(c.env.DB, {
      actorId: authorized.userId,
      action: "PAYMENT_AMOUNT_MISMATCH",
      entityType: "payment_submission",
      entityId: id,
      changes: { amountExpectedPaise: submission.amount_expected_paise, amountReceivedPaise: body.amountReceivedPaise },
      request: c.req.raw,
    });
    return ok({ verified: false, status: "AMOUNT_MISMATCH" }, 409);
  }

  await releaseExpiredReservations(c.env.DB, now);
  const expiredReservation = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM capacity_reservations WHERE order_id = ? AND status = 'EXPIRED'",
  ).bind(submission.order_id).first<{ count: number }>();
  if (Number(expiredReservation?.count ?? 0) > 0) {
    await c.env.DB.prepare(
      "UPDATE payment_submissions SET review_status = 'UNDER_REVIEW', status = 'UNDER_REVIEW', updated_at = ? WHERE id = ?",
    ).bind(now, id).run();
    await c.env.DB.prepare(
      "UPDATE orders SET status = 'UNDER_REVIEW', updated_at = ? WHERE id = ?",
    ).bind(now, submission.order_id).run();
    return fail("The reservation expired; this payment requires manual review", 409, "RESERVATION_EXPIRED");
  }

  const entitlements = await c.env.DB.prepare(
    "SELECT event_id FROM order_item_entitlements WHERE order_id = ?",
  ).bind(submission.order_id).all<{ event_id: string }>();
  for (const entitlement of entitlements.results) {
    const event = await c.env.DB.prepare(
      "SELECT capacity_limit, capacity_unlimited FROM events WHERE id = ? LIMIT 1",
    ).bind(entitlement.event_id).first<{ capacity_limit: number | null; capacity_unlimited: number }>();
    if (event && !event.capacity_unlimited && event.capacity_limit !== null) {
      const used = await c.env.DB.prepare(
        `SELECT
           (SELECT COUNT(*) FROM registrations WHERE event_id = ? AND status = 'CONFIRMED') +
           (SELECT COUNT(*) FROM capacity_reservations WHERE event_id = ? AND status = 'RESERVED' AND expires_at > ?) AS count`,
      ).bind(entitlement.event_id, entitlement.event_id, now).first<{ count: number }>();
      if (Number(used?.count ?? 0) >= event.capacity_limit) {
        await c.env.DB.prepare(
          "UPDATE payment_submissions SET review_status = 'UNDER_REVIEW', status = 'UNDER_REVIEW', updated_at = ? WHERE id = ?",
        ).bind(now, id).run();
        await c.env.DB.prepare(
          "UPDATE orders SET status = 'UNDER_REVIEW', updated_at = ? WHERE id = ?",
        ).bind(now, submission.order_id).run();
        return fail("Event capacity is no longer available; this payment requires manual review", 409, "CAPACITY_UNAVAILABLE");
      }
    }
  }

  const statements: Array<D1PreparedStatement> = [
    c.env.DB.prepare(
      `INSERT INTO payment_reviews
       (id, payment_submission_id, reviewer_id, decision, note, amount_received_paise,
        verification_result, verification_password_verified, exception_reason, reviewed_at, created_at, updated_at)
       VALUES (?, ?, ?, 'VERIFIED', ?, ?, 'VERIFIED', 1, ?, ?, ?, ?)`,
    ).bind(uuid(), id, authorized.userId, body.notes ?? null, body.amountReceivedPaise,
      authorized.role === "SUPERUSER" ? null : null, now, now, now),
    c.env.DB.prepare(
      "UPDATE payment_submissions SET status = 'VERIFIED', review_status = 'VERIFIED', updated_at = ? WHERE id = ?",
    ).bind(now, id),
    c.env.DB.prepare(
      "UPDATE orders SET status = 'CONFIRMED', updated_at = ? WHERE id = ?",
    ).bind(now, submission.order_id),
    c.env.DB.prepare(
      "UPDATE order_item_entitlements SET status = 'CONFIRMED', confirmed_at = ?, updated_at = ? WHERE order_id = ?",
    ).bind(now, now, submission.order_id),
    c.env.DB.prepare(
      "UPDATE capacity_reservations SET status = 'CONFIRMED', updated_at = ? WHERE order_id = ? AND status = 'RESERVED'",
    ).bind(now, submission.order_id),
  ];
  for (const entitlement of entitlements.results) {
    statements.push(c.env.DB.prepare(
      `INSERT INTO registrations
       (id, participant_id, order_id, event_id, status, entitlement_id, confirmed_at,
        registration_snapshot_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'CONFIRMED', NULL, ?, '{}', ?, ?)
       ON CONFLICT(participant_id, event_id) DO UPDATE SET status = 'CONFIRMED',
       confirmed_at = COALESCE(confirmed_at, excluded.confirmed_at),
       updated_at = excluded.updated_at`,
    ).bind(uuid(), submission.participant_id, submission.order_id, entitlement.event_id, now, now, now));
  }
  await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "PAYMENT_VERIFIED",
    entityType: "payment_submission",
    entityId: id,
    changes: { amountReceivedPaise: body.amountReceivedPaise, orderId: submission.order_id },
    request: c.req.raw,
  });
  return ok({ verified: true, orderId: submission.order_id, registrationActivated: true });
});

app.post("/api/su/payments/:id/resolve", async (c) => {
  const authorized = await staffMiddleware(c, "payments.verify", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    verificationPassword: z.string().min(12).max(200),
    decision: z.enum(["VERIFIED", "REJECTED"]),
    amountReceivedPaise: z.number().int().nonnegative().optional(),
    reason: z.string().trim().min(10).max(2000),
  }));
  if (!body) return fail("A verification password and mandatory resolution reason are required", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const submission = await c.env.DB.prepare(
    `SELECT ps.id, ps.order_id, ps.participant_id, ps.status, ps.amount_expected_paise
     FROM payment_submissions ps WHERE ps.id = ? LIMIT 1`,
  ).bind(id).first<{ id: string; order_id: string; participant_id: string; status: string; amount_expected_paise: number }>();
  if (!submission) return fail("Payment submission not found", 404, "NOT_FOUND");
  const claimError = await requireActivePaymentClaim(c, authorized, id);
  if (claimError) return claimError;
  if (submission.status === "VERIFIED" && body.decision === "VERIFIED") {
    return ok({ verified: true, idempotent: true });
  }

  const security = await c.env.DB.prepare(
    "SELECT password_hash, max_incorrect_attempts, lockout_seconds FROM payment_verification_security_settings WHERE id = 'payment-verification-main' LIMIT 1",
  ).first<{ password_hash: string; max_incorrect_attempts: number; lockout_seconds: number }>();
  if (!security) return fail("Payment verification password is not configured", 503, "PASSWORD_NOT_CONFIGURED");
  const now = Date.now();
  const failedAttempts = await c.env.DB.prepare(
    "SELECT COUNT(*) AS count FROM payment_verification_attempts WHERE staff_id = ? AND success = 0 AND attempted_at > ?",
  ).bind(authorized.userId, now - security.lockout_seconds * 1000).first<{ count: number }>();
  if (Number(failedAttempts?.count ?? 0) >= security.max_incorrect_attempts) {
    return fail("Too many incorrect verification attempts; try again later", 429, "VERIFICATION_LOCKED");
  }
  const passwordMatches = await pbkdf2Verify(body.verificationPassword, security.password_hash);
  await c.env.DB.prepare(
    "INSERT INTO payment_verification_attempts (id, staff_id, payment_submission_id, success, attempted_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(uuid(), authorized.userId, id, passwordMatches ? 1 : 0, now).run();
  if (!passwordMatches) return fail("Verification password is incorrect", 401, "INVALID_VERIFICATION_PASSWORD");

  if (body.decision === "REJECTED") {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO payment_reviews
         (id, payment_submission_id, reviewer_id, decision, note, amount_received_paise,
          verification_result, verification_password_verified, exception_reason, reviewed_at, created_at, updated_at)
         VALUES (?, ?, ?, 'REJECTED', ?, ?, 'REJECTED', 1, ?, ?, ?, ?)`,
      ).bind(uuid(), id, authorized.userId, body.reason, body.amountReceivedPaise ?? null, body.reason, now, now, now),
      c.env.DB.prepare("UPDATE payment_submissions SET status = 'REJECTED', review_status = 'REJECTED', updated_at = ? WHERE id = ?").bind(now, id),
      c.env.DB.prepare("UPDATE orders SET status = 'REJECTED', updated_at = ? WHERE id = ?").bind(now, submission.order_id),
    ]);
  } else {
    if (body.amountReceivedPaise === undefined) {
      return fail("Amount actually received is required for Superuser verification", 422, "VALIDATION_ERROR");
    }
    const entitlements = await c.env.DB.prepare(
      "SELECT id, event_id FROM order_item_entitlements WHERE order_id = ?",
    ).bind(submission.order_id).all<{ id: string; event_id: string }>();
    const statements: Array<D1PreparedStatement> = [
      c.env.DB.prepare(
        `INSERT INTO payment_reviews
         (id, payment_submission_id, reviewer_id, decision, note, amount_received_paise,
          verification_result, verification_password_verified, exception_reason, reviewed_at, created_at, updated_at)
         VALUES (?, ?, ?, 'VERIFIED', ?, ?, 'VERIFIED', 1, ?, ?, ?, ?)`,
      ).bind(uuid(), id, authorized.userId, body.reason, body.amountReceivedPaise, body.reason, now, now, now),
      c.env.DB.prepare("UPDATE payment_submissions SET status = 'VERIFIED', review_status = 'VERIFIED', updated_at = ? WHERE id = ?").bind(now, id),
      c.env.DB.prepare("UPDATE orders SET status = 'CONFIRMED', updated_at = ? WHERE id = ?").bind(now, submission.order_id),
      c.env.DB.prepare(
        "UPDATE order_item_entitlements SET status = 'CONFIRMED', confirmed_at = ?, updated_at = ? WHERE order_id = ?",
      ).bind(now, now, submission.order_id),
      c.env.DB.prepare(
        "UPDATE capacity_reservations SET status = 'CONFIRMED', updated_at = ? WHERE order_id = ? AND status = 'RESERVED'",
      ).bind(now, submission.order_id),
    ];
    for (const entitlement of entitlements.results) {
      statements.push(c.env.DB.prepare(
        `INSERT INTO registrations
         (id, participant_id, order_id, event_id, status, entitlement_id, confirmed_at,
          registration_snapshot_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'CONFIRMED', ?, ?, '{}', ?, ?)
         ON CONFLICT(participant_id, event_id) DO UPDATE SET status = 'CONFIRMED',
         confirmed_at = COALESCE(confirmed_at, excluded.confirmed_at),
         updated_at = excluded.updated_at`,
      ).bind(uuid(), submission.participant_id, submission.order_id, entitlement.event_id, entitlement.id, now, now, now));
    }
    await c.env.DB.batch(statements);
  }
  await c.env.DB.prepare(
    `INSERT INTO superuser_payment_resolutions
     (id, payment_submission_id, actor_id, decision, amount_received_paise, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(uuid(), id, authorized.userId, body.decision, body.amountReceivedPaise ?? null, body.reason, now).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "SUPERUSER_PAYMENT_RESOLVED",
    entityType: "payment_submission",
    entityId: id,
    changes: { decision: body.decision, amountReceivedPaise: body.amountReceivedPaise, reason: body.reason },
    request: c.req.raw,
  });
  return ok({ resolved: true, decision: body.decision, orderId: submission.order_id });
});

app.get("/api/admin/email-responses", async (c) => {
  const authorized = await staffMiddleware(c, "email.responses.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const status = c.req.query("status");
  const limit = Math.min(Number(c.req.query("limit") ?? 50), 100);
  const offset = Math.max(Number(c.req.query("offset") ?? 0), 0);
  const eventId = c.req.query("event")?.trim();
  const packageId = c.req.query("package")?.trim();
  let sql = `SELECT DISTINCT p.id, p.cryptera_id, p.full_name, p.normalized_email,
                    COALESCE(er.status, 'NOT_SENT') AS response_status,
                    er.sent_at, er.sent_by, er.last_export_at
             FROM participants p
             LEFT JOIN email_response_states er ON er.participant_id = p.id
             WHERE EXISTS (
               SELECT 1 FROM payment_submissions ps
               JOIN orders o ON o.id = ps.order_id
               WHERE ps.participant_id = p.id AND ps.status = 'VERIFIED'
             )`;
  const values: unknown[] = [];
  if (status) { sql += " AND COALESCE(er.status, 'NOT_SENT') = ?"; values.push(status); }
  if (eventId) {
    sql += " AND EXISTS (SELECT 1 FROM registrations r WHERE r.participant_id = p.id AND r.event_id = ?)";
    values.push(eventId);
  }
  if (packageId) {
    sql += ` AND EXISTS (
      SELECT 1 FROM order_items oi
      JOIN package_versions pv ON pv.id = oi.package_version_id
      JOIN orders o ON o.id = oi.order_id
      WHERE o.participant_id = p.id AND pv.package_id = ?)`;
    values.push(packageId);
  }
  sql += " ORDER BY p.created_at DESC LIMIT ? OFFSET ?";
  values.push(limit, offset);
  const result = await c.env.DB.prepare(sql).bind(...values).all();
  return ok({ participants: result.results });
});

app.get("/api/admin/email-responses/export", async (c) => {
  const authorized = await staffMiddleware(c, "email.responses.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const status = c.req.query("status") ?? "NOT_SENT";
  const limit = Math.min(Number(c.req.query("limit") ?? 1000), 10000);
  const eventId = c.req.query("event")?.trim();
  const packageId = c.req.query("package")?.trim();
  const allowedFields: Record<string, string> = {
    crypteraId: "cryptera_id",
    fullName: "full_name",
    email: "normalized_email",
  };
  const fields = (c.req.query("fields") ?? "crypteraId,fullName,email")
    .split(",")
    .map((field) => field.trim())
    .filter((field) => allowedFields[field]);
  const selectedFields = fields.length ? fields : ["crypteraId", "fullName", "email"];
  let sql = `SELECT DISTINCT ${selectedFields.map((field) => `p.${allowedFields[field]}`).join(",")}
     FROM participants p
     LEFT JOIN email_response_states er ON er.participant_id = p.id
     WHERE EXISTS (
       SELECT 1 FROM payment_submissions ps
       WHERE ps.participant_id = p.id AND ps.status = 'VERIFIED'
     )
     AND COALESCE(er.status, 'NOT_SENT') = ?`;
  const values: unknown[] = [status];
  if (eventId) {
    sql += " AND EXISTS (SELECT 1 FROM registrations r WHERE r.participant_id = p.id AND r.event_id = ?)";
    values.push(eventId);
  }
  if (packageId) {
    sql += ` AND EXISTS (
      SELECT 1 FROM order_items oi
      JOIN package_versions pv ON pv.id = oi.package_version_id
      JOIN orders o ON o.id = oi.order_id
      WHERE o.participant_id = p.id AND pv.package_id = ?)`;
    values.push(packageId);
  }
  sql += " ORDER BY p.created_at DESC LIMIT ?";
  values.push(limit);
  const result = await c.env.DB.prepare(
    sql,
  ).bind(...values).all();
  const rows = result.results as Array<Record<string, unknown>>;
  const csv = [
    selectedFields.map((field) => `"${field}"`).join(","),
    ...rows.map((row) =>
      selectedFields
        .map((field) => neutralizeCsvFormula(row[allowedFields[field]]))
        .join(","),
    ),
  ].join("\n");
  await c.env.DB.prepare(
    `INSERT INTO export_logs
     (id, requested_by, export_type, filters_json, row_count, object_key, created_at)
     VALUES (?, ?, 'EMAIL_RESPONSE_CSV', ?, ?, NULL, ?)`,
  ).bind(uuid(), authorized.userId, JSON.stringify({ status }), rows.length, Date.now()).run();
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cryptera-email-responses.csv"',
    },
  });
});

app.post("/api/admin/email-responses/mark-sent", async (c) => {
  const authorized = await staffMiddleware(c, "email.responses.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    participantIds: z.array(z.string().uuid()).min(1).max(100),
    batchId: z.string().uuid().optional(),
    note: z.string().trim().max(2000).optional(),
  }));
  if (!body) return fail("Invalid participant selection", 422, "VALIDATION_ERROR");
  const now = Date.now();
  const statements: Array<D1PreparedStatement> = [];
  let markedCount = 0;
  for (const participantId of [...new Set(body.participantIds)]) {
    const participant = await c.env.DB.prepare(
      "SELECT id FROM participants WHERE id = ? LIMIT 1",
    ).bind(participantId).first<{ id: string }>();
    if (!participant) continue;
    markedCount++;
    const current = await c.env.DB.prepare(
      "SELECT status FROM email_response_states WHERE participant_id = ? LIMIT 1",
    ).bind(participantId).first<{ status: string }>();
    const previousStatus = current?.status ?? "NOT_SENT";
    statements.push(c.env.DB.prepare(
      `INSERT INTO email_response_states
       (id, participant_id, status, sent_at, sent_by, created_at, updated_at)
       VALUES (?, ?, 'SENT', ?, ?, ?, ?)
       ON CONFLICT(participant_id) DO UPDATE SET status = 'SENT', sent_at = excluded.sent_at,
       sent_by = excluded.sent_by, updated_at = excluded.updated_at`,
    ).bind(uuid(), participantId, now, authorized.userId, now, now));
    statements.push(c.env.DB.prepare(
      `INSERT INTO email_response_logs
       (id, participant_id, batch_id, action, previous_status, next_status, actor_id, note, created_at)
       VALUES (?, ?, ?, 'MARK_SENT', ?, 'SENT', ?, ?, ?)`,
    ).bind(uuid(), participantId, body.batchId ?? null, previousStatus, authorized.userId, body.note ?? null, now));
    if (body.batchId) {
      statements.push(c.env.DB.prepare(
        `UPDATE response_batch_items
         SET marked_sent_at = ?, marked_sent_by = ?, updated_at = ?
         WHERE batch_id = ? AND participant_id = ?`,
      ).bind(now, authorized.userId, now, body.batchId, participantId));
    }
  }
  await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "EMAIL_RESPONSES_MARKED_SENT",
    entityType: "participant",
    changes: { participantIds: body.participantIds },
    request: c.req.raw,
  });
  return ok({ markedSentCount: markedCount });
});

async function adminReportExportHandler(c: Context<AppEnv>) {
  const authorized = await staffMiddleware(c, "participants.export", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const report = c.req.query("report")?.trim() ?? c.req.query("type")?.trim() ?? "participants";
  const format = c.req.query("format")?.trim().toLowerCase() ?? "csv";
  if (format !== "csv" && format !== "xlsx") {
    return fail("Output format must be csv or xlsx", 422, "VALIDATION_ERROR");
  }
  const allowedFields: Record<string, string> = {
    crypteraId: "p.cryptera_id",
    fullName: "p.full_name",
    email: "p.normalized_email",
    mobileNumber: "p.mobile_number",
    college: "p.institution_name",
    city: "p.institution_city",
    state: "p.institution_state",
    degree: "p.degree_name",
    department: "p.department",
    year: "p.study_year",
    graduationYear: "p.graduation_year",
    registrationDate: "p.created_at",
  };
  const fields = (c.req.query("fields") ?? "crypteraId,fullName,email,mobileNumber,college,degree,department,year")
    .split(",")
    .map((field) => field.trim())
    .filter((field) => allowedFields[field]);
  const selectedFields = fields.length ? fields : ["crypteraId", "fullName", "email"];
  let sql = `SELECT DISTINCT ${selectedFields.map((field) => `${allowedFields[field]} AS ${field}`).join(",")}
             FROM participants p`;
  let orderBy = " ORDER BY p.created_at DESC";
  const values: unknown[] = [];
  if (report === "event" || report === "event-wise-participants") {
    sql += " JOIN registrations r ON r.participant_id = p.id";
    const eventId = c.req.query("eventId")?.trim();
    if (eventId) { sql += " WHERE r.event_id = ?"; values.push(eventId); }
  }
  if (report === "package" || report === "package-wise-participants") {
    sql += ` JOIN order_items oi ON oi.package_id IS NOT NULL
             JOIN package_versions pv ON pv.id = oi.package_version_id
             JOIN orders o ON o.id = oi.order_id AND o.participant_id = p.id`;
    const packageId = c.req.query("packageId")?.trim();
    if (packageId) { sql += " AND pv.package_id = ?"; values.push(packageId); }
  }
  if (report === "payment-verified") {
    sql += " WHERE EXISTS (SELECT 1 FROM payment_submissions ps WHERE ps.participant_id = p.id AND ps.status = 'VERIFIED')";
  } else if (report === "pending-payments") {
    sql = `SELECT DISTINCT ps.id AS crypteraId, p.full_name AS fullName, p.normalized_email AS email,
                  ps.amount_expected_paise AS amountExpected, ps.amount_reported_paise AS amountReported,
                  ps.transaction_reference_normalized AS transactionReference
           FROM payment_submissions ps JOIN participants p ON p.id = ps.participant_id
           WHERE ps.status = 'PENDING'`;
    orderBy = " ORDER BY ps.submitted_at DESC";
  } else if (report === "rejected-payments") {
    sql = `SELECT DISTINCT ps.id AS crypteraId, p.full_name AS fullName, p.normalized_email AS email,
                  ps.amount_expected_paise AS amountExpected, ps.amount_reported_paise AS amountReported,
                  ps.transaction_reference_normalized AS transactionReference
           FROM payment_submissions ps JOIN participants p ON p.id = ps.participant_id
           WHERE ps.status = 'REJECTED'`;
    orderBy = " ORDER BY ps.submitted_at DESC";
  } else if (report === "email-pending") {
    sql += " LEFT JOIN email_response_states er ON er.participant_id = p.id WHERE COALESCE(er.status, 'NOT_SENT') = 'NOT_SENT'";
  } else if (report === "email-sent") {
    sql += " JOIN email_response_states er ON er.participant_id = p.id WHERE er.status = 'SENT'";
  } else if (report === "college-wise" || report === "department-wise" || report === "degree-wise" || report === "year-wise") {
    const filters: Record<string, [string, string]> = {
      "college-wise": ["college", "p.institution_name"],
      "department-wise": ["department", "p.department"],
      "degree-wise": ["degree", "p.degree_name"],
      "year-wise": ["year", "p.study_year"],
    };
    const [, column] = filters[report];
    const value = c.req.query(report === "year-wise" ? "year" : report.split("-")[0])?.trim();
    if (value) { sql += ` WHERE ${column} = ?`; values.push(value); }
  }
  sql += orderBy;
  const result = await c.env.DB.prepare(sql).bind(...values).all();
  const rows = result.results as Array<Record<string, unknown>>;
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO export_logs
     (id, requested_by, export_type, filters_json, row_count, object_key, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`,
  ).bind(uuid(), authorized.userId, `REPORT_${format.toUpperCase()}`, JSON.stringify({ report, fields: selectedFields }), rows.length, now).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "REPORT_EXPORTED",
    entityType: "report",
    changes: { report, format, rowCount: rows.length, fields: selectedFields },
    request: c.req.raw,
  });

  if (format === "xlsx") {
    const worksheet = XLSX.utils.json_to_sheet(rows.map((row) => Object.fromEntries(
      Object.entries(row).map(([key, value]) => [key, value === null || value === undefined ? "" : String(value).replace(/^[=+\-@\t\r]/, "'$&")]),
    )));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
    const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="cryptera-${report}.xlsx"`,
      },
    });
  }
  const header = selectedFields.map((field) => `"${field}"`).join(",");
  const csvRows = rows.map((row) =>
    selectedFields
      .map((field) => neutralizeCsvFormula(row[field]))
      .join(","),
  );
  return new Response([header, ...csvRows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cryptera-${report}.csv"`,
    },
  });
}

app.get("/api/admin/reports/export", adminReportExportHandler);
app.get("/api/admin/exports", adminReportExportHandler);

app.get("/api/admin/dashboard", async (c) => {
  const authorized = await staffMiddleware(c, "admin.dashboard", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const [
    participantCount,
    confirmedRegistrations,
    pendingPayments,
    verifiedPayments,
    rejectedPayments,
    orderValue,
    emailRemaining,
    openEvents,
    recentExports,
  ] = await Promise.all([
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM participants").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM registrations WHERE status = 'CONFIRMED'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM payment_submissions WHERE status = 'PENDING' OR status = 'NOT_SUBMITTED'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM payment_submissions WHERE status = 'VERIFIED'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM payment_submissions WHERE status = 'REJECTED'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COALESCE(SUM(total_paise), 0) AS value FROM orders WHERE status = 'CONFIRMED'").first<{ value: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM participants p LEFT JOIN email_response_states er ON er.participant_id = p.id WHERE COALESCE(er.status, 'NOT_SENT') = 'NOT_SENT'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM events WHERE archived = 0 AND registration_status = 'OPEN'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM export_logs").first<{ count: number }>(),
  ]);
  const [eventCounts, packageCounts, recentPayments] = await Promise.all([
    c.env.DB.prepare(
      `SELECT e.id, e.name, COUNT(r.id) AS count
       FROM events e LEFT JOIN registrations r ON r.event_id = e.id AND r.status = 'CONFIRMED'
       WHERE e.archived = 0 GROUP BY e.id, e.name ORDER BY count DESC`,
    ).all(),
    c.env.DB.prepare(
      `SELECT p.id, p.name, COUNT(DISTINCT oi.order_id) AS count
       FROM packages p
       JOIN package_versions pv ON pv.package_id = p.id
       JOIN order_items oi ON oi.package_version_id = pv.id
       JOIN orders o ON o.id = oi.order_id AND o.status = 'CONFIRMED'
       GROUP BY p.id, p.name ORDER BY count DESC`,
    ).all(),
    c.env.DB.prepare(
      `SELECT ps.id, ps.status, ps.review_status, ps.submitted_at, ps.amount_expected_paise,
              p.cryptera_id, p.full_name
       FROM payment_submissions ps
       JOIN participants p ON p.id = ps.participant_id
       ORDER BY ps.submitted_at DESC LIMIT 10`,
    ).all(),
  ]);
  return ok({
    participantCount: participantCount?.count ?? 0,
    confirmedRegistrations: confirmedRegistrations?.count ?? 0,
    pendingPaymentSubmissions: pendingPayments?.count ?? 0,
    verifiedPayments: verifiedPayments?.count ?? 0,
    rejectedPayments: rejectedPayments?.count ?? 0,
    totalOrderValuePaise: orderValue?.value ?? 0,
    emailResponsesRemaining: emailRemaining?.count ?? 0,
    eventWiseRegistrationCounts: eventCounts.results,
    packageWiseRegistrationCounts: packageCounts.results,
    recentPaymentActivity: recentPayments.results,
    openEventCount: openEvents?.count ?? 0,
    exportCount: recentExports?.count ?? 0,
  });
});

app.get("/api/admin/participants", async (c) => {
  const authorized = await staffMiddleware(c, "participants.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const limit = Math.min(Number(c.req.query("limit") ?? 50), 100);
  const offset = Math.max(Number(c.req.query("offset") ?? 0), 0);
  const search = c.req.query("search")?.trim();
  let sql = `SELECT DISTINCT p.id, p.cryptera_id, p.full_name, p.normalized_email, p.mobile_number,
                    p.institution_name, p.degree_name, p.department, p.study_year, p.status, p.created_at
             FROM participants p`;
  const values: unknown[] = [];
  if (search) {
    sql += ` WHERE p.cryptera_id LIKE ? OR p.full_name LIKE ? OR p.normalized_email LIKE ? OR p.mobile_number LIKE ?`;
    const term = `%${search}%`;
    values.push(term, term, term, term);
  }
  const appendWhere = () => sql.includes(" WHERE ") ? " AND" : " WHERE";
  const filters: Array<[string, string]> = [
    ["college", "p.institution_name"],
    ["degree", "p.degree_name"],
    ["department", "p.department"],
    ["year", "p.study_year"],
  ];
  for (const [queryKey, column] of filters) {
    const value = c.req.query(queryKey)?.trim();
    if (value) {
      sql += `${appendWhere()} ${column} = ?`;
      values.push(value);
    }
  }
  const eventId = c.req.query("event")?.trim();
  if (eventId) {
    sql += `${appendWhere()} EXISTS (SELECT 1 FROM registrations r WHERE r.participant_id = p.id AND r.event_id = ?)`;
    values.push(eventId);
  }
  const packageId = c.req.query("package")?.trim();
  if (packageId) {
    sql += `${appendWhere()} EXISTS (
      SELECT 1 FROM order_items oi
      JOIN package_versions pv ON pv.id = oi.package_version_id
      JOIN orders o ON o.id = oi.order_id
      WHERE oi.order_id IS NOT NULL AND o.participant_id = p.id AND pv.package_id = ?)`;
    values.push(packageId);
  }
  const registrationStatus = c.req.query("registrationStatus")?.trim();
  if (registrationStatus) {
    sql += `${appendWhere()} EXISTS (SELECT 1 FROM registrations r WHERE r.participant_id = p.id AND r.status = ?)`;
    values.push(registrationStatus);
  }
  const paymentStatus = c.req.query("paymentStatus")?.trim();
  if (paymentStatus) {
    sql += `${appendWhere()} EXISTS (SELECT 1 FROM payment_submissions ps WHERE ps.participant_id = p.id AND ps.status = ?)`;
    values.push(paymentStatus);
  }
  const registrationDate = c.req.query("registrationDate")?.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(registrationDate ?? "")) {
    const start = Date.parse(`${registrationDate}T00:00:00Z`);
    sql += `${appendWhere()} p.created_at >= ? AND p.created_at < ?`;
    values.push(start, start + 24 * 60 * 60 * 1000);
  }
  sql += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
  values.push(limit, offset);
  const result = await c.env.DB.prepare(sql).bind(...values).all();
  return ok({ participants: result.results, limit, offset });
});

app.get("/api/admin/participants/export", async (c) => {
  const authorized = await staffMiddleware(c, "participants.export", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const allowedFields: Record<string, string> = {
    crypteraId: "cryptera_id",
    fullName: "full_name",
    email: "normalized_email",
    mobileNumber: "mobile_number",
    institution: "institution_name",
    degree: "degree_name",
    department: "department",
    studyYear: "study_year",
    registrationDate: "created_at",
  };
  const requested = (c.req.query("fields") ?? "crypteraId,fullName,email,mobileNumber,institution,degree,department,studyYear,registrationDate")
    .split(",")
    .map((field) => field.trim())
    .filter((field) => allowedFields[field]);
  const fields = requested.length ? requested : Object.keys(allowedFields);
  const result = await c.env.DB
    .prepare(`SELECT ${fields.map((field) => allowedFields[field]).join(",")} FROM participants ORDER BY created_at DESC LIMIT 1000`)
    .all();
  const header = fields.map((field) => `"${field}"`).join(",");
  const rows = result.results.map((row) => fields
    .map((field) => neutralizeCsvFormula((row as Record<string, unknown>)[allowedFields[field]]))
    .join(","));
  const csv = [header, ...rows].join("\n");
  await c.env.DB
    .prepare(
      `INSERT INTO export_logs
       (id, requested_by, export_type, filters_json, row_count, object_key, created_at)
       VALUES (?, ?, 'PARTICIPANT_CSV', ?, ?, NULL, ?)`,
    )
    .bind(uuid(), authorized.userId, JSON.stringify({ fields }), result.results.length, Date.now())
    .run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "CSV_EXPORTED",
    entityType: "participant",
    changes: { fields, rowCount: result.results.length },
    request: c.req.raw,
  });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cryptera-participants.csv"',
    },
  });
});

app.get("/api/admin/participants/:id", async (c) => {
  const authorized = await staffMiddleware(c, "participants.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const participant = await c.env.DB
    .prepare(
      `SELECT id, cryptera_id, full_name, normalized_email, mobile_number, institution_name,
              institution_city, institution_state, degree_level, degree_name, department,
              study_year, graduation_year, custom_answers_json, status, created_at, updated_at
       FROM participants WHERE id = ? LIMIT 1`,
    )
    .bind(c.req.param("id"))
    .first();
  if (!participant) return fail("Participant not found", 404, "NOT_FOUND");
  const participantId = c.req.param("id");
  const [orders, entitlements, registrations, payments, paymentReviews, packageEntitlements, response, corrections] = await Promise.all([
    c.env.DB.prepare(
      "SELECT id, order_number, status, subtotal_paise, discount_paise, total_paise, price_snapshot_json, created_at FROM orders WHERE participant_id = ? ORDER BY created_at DESC",
    ).bind(participantId).all(),
    c.env.DB.prepare(
      `SELECT oe.id, oe.order_id, oe.event_id, oe.status, oe.confirmed_at, e.name AS event_name
       FROM order_item_entitlements oe JOIN events e ON e.id = oe.event_id
       WHERE oe.participant_id = ? ORDER BY oe.created_at DESC`,
    ).bind(participantId).all(),
    c.env.DB.prepare(
      `SELECT ps.id, ps.order_id, ps.transaction_reference_normalized, ps.amount_expected_paise,
              ps.amount_reported_paise, ps.status, ps.review_status, ps.submitted_at
       FROM payment_submissions ps WHERE ps.participant_id = ? ORDER BY ps.submitted_at DESC`,
    ).bind(participantId).all(),
    c.env.DB.prepare(
      `SELECT r.id, r.order_id, r.event_id, r.status, r.confirmed_at, r.created_at,
              e.name AS event_name
       FROM registrations r JOIN events e ON e.id = r.event_id
       WHERE r.participant_id = ? ORDER BY r.created_at DESC`,
    ).bind(participantId).all(),
    c.env.DB.prepare(
      `SELECT pr.id, pr.payment_submission_id, pr.reviewer_id, pr.decision, pr.note,
              pr.amount_received_paise, pr.verification_result,
              pr.verification_password_verified, pr.exception_reason, pr.reviewed_at,
              u.email AS reviewer_email
       FROM payment_reviews pr
       LEFT JOIN user u ON u.id = pr.reviewer_id
       WHERE pr.payment_submission_id IN (
         SELECT id FROM payment_submissions WHERE participant_id = ?
       ) ORDER BY pr.reviewed_at DESC`,
    ).bind(participantId).all(),
    c.env.DB.prepare(
      `SELECT oi.id, oi.order_id, oi.item_type, oi.unit_price_paise,
              oi.line_total_paise, pv.package_id, p.name AS package_name
       FROM order_items oi
       LEFT JOIN package_versions pv ON pv.id = oi.package_version_id
       LEFT JOIN packages p ON p.id = pv.package_id
       JOIN orders o ON o.id = oi.order_id
       WHERE o.participant_id = ? ORDER BY oi.created_at DESC`,
    ).bind(participantId).all(),
    c.env.DB.prepare(
      "SELECT status, sent_at, sent_by, last_export_at, last_export_by, updated_at FROM email_response_states WHERE participant_id = ? LIMIT 1",
    ).bind(participantId).first(),
    c.env.DB.prepare(
      "SELECT id, actor_id, reason, changes_json, created_at FROM participant_corrections WHERE participant_id = ? ORDER BY created_at DESC",
    ).bind(participantId).all(),
  ]);
  return ok({
    participant,
    orders: orders.results,
    entitlements: entitlements.results,
    registrations: registrations.results,
    paymentSubmissions: payments.results,
    paymentReviewHistory: paymentReviews.results,
    packageEntitlements: packageEntitlements.results,
    emailResponse: response ?? { status: "NOT_SENT" },
    correctionHistory: corrections.results,
  });
});

app.patch("/api/su/participants/:id/correct", async (c) => {
  const authorized = await staffMiddleware(c, "participants.manage", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    reason: z.string().trim().min(10).max(2000),
    changes: z.record(z.string(), z.unknown()).refine((value) => Object.keys(value).length > 0),
  }));
  if (!body) return fail("A reason and at least one correction are required", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const participant = await c.env.DB.prepare(
    "SELECT id FROM participants WHERE id = ? LIMIT 1",
  ).bind(id).first<{ id: string }>();
  if (!participant) return fail("Participant not found", 404, "NOT_FOUND");
  const allowed: Record<string, string> = {
    fullName: "full_name",
    email: "normalized_email",
    mobileNumber: "mobile_number",
    institutionName: "institution_name",
    institutionCity: "institution_city",
    institutionState: "institution_state",
    degreeLevel: "degree_level",
    degreeName: "degree_name",
    department: "department",
    studyYear: "study_year",
    graduationYear: "graduation_year",
    status: "status",
  };
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(body.changes)) {
    const column = allowed[key];
    if (!column) continue;
    fields.push(`${column} = ?`);
    if (key === "email" && typeof value === "string") values.push(value.trim().toLowerCase());
    else values.push(value);
  }
  if (!fields.length) return fail("No supported correction fields provided", 422, "VALIDATION_ERROR");
  const now = Date.now();
  fields.push("updated_at = ?");
  values.push(now, id);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE participants SET ${fields.join(", ")} WHERE id = ?`).bind(...values),
    c.env.DB.prepare(
      `INSERT INTO participant_corrections
       (id, participant_id, actor_id, reason, changes_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(uuid(), id, authorized.userId, body.reason, JSON.stringify(body.changes), now),
  ]);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "PARTICIPANT_SUPERUSER_CORRECTED",
    entityType: "participant",
    entityId: id,
    changes: { reason: body.reason, corrections: body.changes },
    request: c.req.raw,
  });
  return ok({ corrected: true, participantId: id });
});

app.get("/api/admin/events", async (c) => {
  const authorized = await staffMiddleware(c, "events.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT e.id, e.name, e.slug, e.category_id, c.name AS category_name, e.description,
              e.rules, e.venue, e.event_date, e.start_time, e.end_time, e.capacity,
              e.capacity_limit, e.capacity_unlimited, e.registration_status, e.archived,
              e.display_order, e.created_at, e.updated_at,
              pv.price_paise
       FROM events e
       JOIN event_categories c ON c.id = e.category_id
       LEFT JOIN event_price_versions pv ON pv.id =
         (SELECT pv2.id FROM event_price_versions pv2 WHERE pv2.event_id = e.id ORDER BY pv2.version_number DESC LIMIT 1)
       ORDER BY e.display_order ASC, e.created_at DESC`,
    )
    .all();
  return ok({ events: result.results });
});

app.post("/api/admin/events", async (c) => {
  const authorized = await staffMiddleware(c, "events.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, eventCreateSchema);
  if (!body) return fail("Invalid event payload", 422, "VALIDATION_ERROR");
  const id = uuid();
  const now = Date.now();
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO events
         (id, name, slug, category_id, description, rules, venue, event_date, start_time, end_time,
          capacity, capacity_limit, capacity_unlimited, registration_status, archived, display_order,
          created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      ).bind(id, body.name, body.slug, body.categoryId, body.description ?? null, body.rules ?? null,
        body.venue ?? null, body.eventDate ?? null, body.startTime ?? null, body.endTime ?? null,
        body.capacity, body.capacityLimit ?? null, body.capacityUnlimited ? 1 : 0,
        body.registrationStatus, body.displayOrder, authorized.userId,
        authorized.userId, now, now),
      c.env.DB.prepare(
        `INSERT INTO event_price_versions
         (id, event_id, version_number, price_paise, effective_at, changed_by, reason, created_at, updated_at)
         VALUES (?, ?, 1, ?, ?, ?, 'Initial price', ?, ?)`,
      ).bind(uuid(), id, body.pricePaise, now, authorized.userId, now, now),
    ]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) return fail("Event slug already exists", 409, "DUPLICATE_SLUG");
    throw error;
  }
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "EVENT_CREATED",
    entityType: "event",
    entityId: id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id }, 201);
});

const eventPatchSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  categoryId: z.string().uuid().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  rules: z.string().trim().max(10000).nullable().optional(),
  venue: z.string().trim().max(200).nullable().optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  capacity: z.number().int().nonnegative().optional(),
  capacityLimit: z.number().int().positive().nullable().optional(),
  capacityUnlimited: z.boolean().optional(),
  pricePaise: z.number().int().nonnegative().optional(),
  registrationStatus: z.enum(["OPEN", "CLOSED"]).optional(),
  displayOrder: z.number().int().nonnegative().optional(),
  expectedUpdatedAt: z.number().int().optional(),
});

app.patch("/api/admin/events/:id", async (c) => {
  const authorized = await staffMiddleware(c, "events.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, eventPatchSchema);
  if (!body) return fail("Invalid event payload", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const existing = await c.env.DB
    .prepare("SELECT id, updated_at FROM events WHERE id = ? LIMIT 1")
    .bind(id)
    .first<{ id: string; updated_at: number }>();
  if (!existing) return fail("Event not found", 404, "NOT_FOUND");
  if (body.expectedUpdatedAt !== undefined && body.expectedUpdatedAt !== existing.updated_at) {
    return fail("Event changed concurrently", 409, "CONCURRENT_MODIFICATION");
  }
  const fields: string[] = [];
  const values: unknown[] = [];
  const allowed: Record<string, string> = {
    name: "name", categoryId: "category_id", description: "description", rules: "rules",
    venue: "venue", eventDate: "event_date", startTime: "start_time", endTime: "end_time",
    capacity: "capacity", capacityLimit: "capacity_limit", registrationStatus: "registration_status",
    capacityUnlimited: "capacity_unlimited", displayOrder: "display_order",
  };
  for (const [key, column] of Object.entries(allowed)) {
    if ((body as Record<string, unknown>)[key] !== undefined) {
      fields.push(`${column} = ?`);
      const value = (body as Record<string, unknown>)[key];
      values.push(typeof value === "boolean" ? (value ? 1 : 0) : value);
    }
  }
  const now = Date.now();
  fields.push("updated_by = ?", "updated_at = ?");
  values.push(authorized.userId, now);
  values.push(id);
  const statements = [];
  if (fields.length > 2) {
    statements.push(c.env.DB.prepare(`UPDATE events SET ${fields.join(", ")} WHERE id = ?`).bind(...values));
  }
  if (body.pricePaise !== undefined) {
    const latest = await c.env.DB
      .prepare("SELECT COALESCE(MAX(version_number), 0) AS version FROM event_price_versions WHERE event_id = ?")
      .bind(id)
      .first<{ version: number }>();
    statements.push(c.env.DB.prepare(
      `INSERT INTO event_price_versions
       (id, event_id, version_number, price_paise, effective_at, changed_by, reason, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Admin price change', ?, ?)`,
    ).bind(uuid(), id, (latest?.version ?? 0) + 1, body.pricePaise, now, authorized.userId, now, now));
  }
  if (statements.length) await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "EVENT_UPDATED",
    entityType: "event",
    entityId: id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id, updatedAt: now });
});

app.post("/api/admin/events/:id/archive", async (c) => {
  const authorized = await staffMiddleware(c, "events.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await c.req.json().catch(() => ({})) as { restore?: boolean; expectedUpdatedAt?: number };
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare("SELECT id, archived, updated_at FROM events WHERE id = ? LIMIT 1").bind(id)
    .first<{ id: string; archived: number; updated_at: number }>();
  if (!existing) return fail("Event not found", 404, "NOT_FOUND");
  if (body.expectedUpdatedAt !== undefined && body.expectedUpdatedAt !== existing.updated_at) {
    return fail("Event changed concurrently", 409, "CONCURRENT_MODIFICATION");
  }
  const now = Date.now();
  await c.env.DB.prepare(
    "UPDATE events SET archived = ?, updated_by = ?, updated_at = ? WHERE id = ?",
  ).bind(body.restore ? 0 : 1, authorized.userId, now, id).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: body.restore ? "EVENT_RESTORED" : "EVENT_ARCHIVED",
    entityType: "event",
    entityId: id,
    request: c.req.raw,
  });
  return ok({ id, archived: !body.restore });
});

app.get("/api/admin/packages", async (c) => {
  const authorized = await staffMiddleware(c, "packages.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT p.id, p.name, p.slug, p.description, p.active, p.created_at, p.updated_at,
              pv.id AS version_id, pv.version_number, pv.price_paise
       FROM packages p
       LEFT JOIN package_versions pv ON pv.id =
         (SELECT pv2.id FROM package_versions pv2 WHERE pv2.package_id = p.id ORDER BY pv2.version_number DESC LIMIT 1)
       ORDER BY p.created_at DESC`,
    )
    .all();
  return ok({ packages: result.results });
});

app.post("/api/admin/packages", async (c) => {
  const authorized = await staffMiddleware(c, "packages.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, packageCreateSchema);
  if (!body) return fail("Invalid package payload", 422, "VALIDATION_ERROR");
  const id = uuid();
  const versionId = uuid();
  const now = Date.now();
  const statements = [
    c.env.DB.prepare(
      `INSERT INTO packages
       (id, name, slug, description, active, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, body.name, body.slug, body.description ?? null, body.active ? 1 : 0,
      authorized.userId, authorized.userId, now, now),
    c.env.DB.prepare(
      `INSERT INTO package_versions
       (id, package_id, version_number, price_paise, effective_at, changed_by, created_at, updated_at)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?)`,
    ).bind(versionId, id, body.pricePaise, now, authorized.userId, now, now),
  ];
  for (const eventId of body.eventIds) {
    statements.push(c.env.DB.prepare(
      `INSERT INTO package_version_items
       (id, package_version_id, event_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).bind(uuid(), versionId, eventId, now, now));
  }
  await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "PACKAGE_CREATED",
    entityType: "package",
    entityId: id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id, versionId }, 201);
});

app.patch("/api/admin/packages/:id", async (c) => {
  const authorized = await staffMiddleware(c, "packages.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    name: z.string().trim().min(2).max(180).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    pricePaise: z.number().int().nonnegative().optional(),
    eventIds: z.array(z.string().uuid()).optional(),
    active: z.boolean().optional(),
    expectedUpdatedAt: z.number().int().optional(),
  }));
  if (!body) return fail("Invalid package payload", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(
    "SELECT id, updated_at FROM packages WHERE id = ? LIMIT 1",
  ).bind(id).first<{ id: string; updated_at: number }>();
  if (!existing) return fail("Package not found", 404, "NOT_FOUND");
  if (body.expectedUpdatedAt !== undefined && body.expectedUpdatedAt !== existing.updated_at) {
    return fail("Package changed concurrently", 409, "CONCURRENT_MODIFICATION");
  }
  const now = Date.now();
  const fields: string[] = [];
  const values: unknown[] = [];
  if (body.name !== undefined) { fields.push("name = ?"); values.push(body.name); }
  if (body.description !== undefined) { fields.push("description = ?"); values.push(body.description); }
  if (body.active !== undefined) { fields.push("active = ?"); values.push(body.active ? 1 : 0); }
  fields.push("updated_by = ?", "updated_at = ?");
  values.push(authorized.userId, now);
  values.push(id);
  await c.env.DB.prepare(`UPDATE packages SET ${fields.join(", ")} WHERE id = ?`).bind(...values).run();

  if (body.pricePaise !== undefined || body.eventIds !== undefined) {
    const latest = await c.env.DB
      .prepare("SELECT COALESCE(MAX(version_number), 0) AS version FROM package_versions WHERE package_id = ?")
      .bind(id)
      .first<{ version: number }>();
    const previous = await c.env.DB
      .prepare("SELECT price_paise FROM package_versions WHERE package_id = ? ORDER BY version_number DESC LIMIT 1")
      .bind(id)
      .first<{ price_paise: number }>();
    const eventIds = body.eventIds;
    let items = eventIds;
    if (!items) {
      const result = await c.env.DB
        .prepare(
          `SELECT pvi.event_id FROM package_versions pv
           JOIN package_version_items pvi ON pvi.package_version_id = pv.id
           WHERE pv.package_id = ?
           ORDER BY pv.version_number DESC`,
        )
        .bind(id)
        .all<{ event_id: string }>();
      items = result.results.map((row) => row.event_id);
    }
    const versionId = uuid();
    const statements = [c.env.DB.prepare(
      `INSERT INTO package_versions
       (id, package_id, version_number, price_paise, effective_at, changed_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(versionId, id, (latest?.version ?? 0) + 1,
      body.pricePaise ?? previous?.price_paise ?? 0, now, authorized.userId, now, now)];
    for (const eventId of items ?? []) {
      statements.push(c.env.DB.prepare(
        `INSERT INTO package_version_items
         (id, package_version_id, event_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).bind(uuid(), versionId, eventId, now, now));
    }
    await c.env.DB.batch(statements);
  }
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "PACKAGE_UPDATED",
    entityType: "package",
    entityId: id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id, updatedAt: now });
});

app.get("/api/admin/qr-accounts", async (c) => {
  const authorized = await staffMiddleware(c, "qr.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT id, account_id, display_label, upi_id, account_holder_label, active, created_at
       FROM qr_accounts ORDER BY created_at DESC`,
    )
    .all();
  return ok({ qrAccounts: result.results });
});

app.post("/api/admin/qr-accounts/:id/versions/upload", async (c) => {
  const authorized = await staffMiddleware(c, "qr.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const accountId = c.req.param("id");
  const account = await c.env.DB.prepare("SELECT id FROM qr_accounts WHERE id = ? LIMIT 1").bind(accountId).first();
  if (!account) return fail("QR account not found", 404, "NOT_FOUND");
  if (!(c.req.header("Content-Type") ?? "").startsWith("multipart/form-data")) {
    return fail("multipart/form-data is required", 415, "INVALID_CONTENT_TYPE");
  }
  const form = await c.req.formData();
  const file = form.get("file");
  const reason = String(form.get("changeReason") ?? "QR replacement").trim();
  if (!(file instanceof File)) return fail("A QR image is required", 422, "VALIDATION_ERROR");
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return fail("Only PNG, JPEG, and WebP QR images are allowed", 415, "INVALID_IMAGE_TYPE");
  }
  if (file.size > 5 * 1024 * 1024) return fail("QR image exceeds 5 MB", 413, "FILE_TOO_LARGE");
  const latest = await c.env.DB.prepare(
    "SELECT version_number FROM qr_versions WHERE qr_account_id = ? ORDER BY version_number DESC LIMIT 1",
  ).bind(accountId).first<{ version_number: number }>();
  const versionNumber = (latest?.version_number ?? 0) + 1;
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const key = `qr/${accountId}/v${versionNumber}.${extension}`;
  await c.env.QR_BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  const now = Date.now();
  const previous = await c.env.DB.prepare(
    "SELECT id FROM qr_versions WHERE qr_account_id = ? ORDER BY version_number DESC LIMIT 1",
  ).bind(accountId).first<{ id: string }>();
  const versionId = uuid();
  await c.env.DB.prepare(
    `INSERT INTO qr_versions
     (id, qr_account_id, version_number, r2_object_key, previous_version_id, changed_by, change_reason, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).bind(versionId, accountId, versionNumber, key, previous?.id ?? null, authorized.userId, reason, now, now).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "QR_IMAGE_REPLACED",
    entityType: "qr_account",
    entityId: accountId,
    changes: { versionNumber, r2ObjectKey: key },
    request: c.req.raw,
  });
  return ok({ id: versionId, versionNumber, r2ObjectKey: key }, 201);
});

app.post("/api/admin/qr-accounts/:id/versions", async (c) => {
  const authorized = await staffMiddleware(c, "qr.manage", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, qrReplacementSchema);
  if (!body || body.qrAccountId !== c.req.param("id")) {
    return fail("Invalid QR replacement payload", 422, "VALIDATION_ERROR");
  }
  if (!/\.(png|jpe?g|webp)$/i.test(body.r2ObjectKey)) {
    return fail("QR image type is not allowed", 422, "INVALID_IMAGE_TYPE");
  }
  const account = await c.env.DB.prepare(
    "SELECT id FROM qr_accounts WHERE id = ? LIMIT 1",
  ).bind(body.qrAccountId).first();
  if (!account) return fail("QR account not found", 404, "NOT_FOUND");
  if (typeof c.env.QR_BUCKET.head === "function") {
    const object = await c.env.QR_BUCKET.head(body.r2ObjectKey);
    if (!object) return fail("QR image object does not exist", 404, "QR_OBJECT_NOT_FOUND");
  }
  const latest = await c.env.DB.prepare(
    `SELECT id, version_number FROM qr_versions
     WHERE qr_account_id = ? ORDER BY version_number DESC LIMIT 1`,
  ).bind(body.qrAccountId).first<{ id: string; version_number: number }>();
  if ((latest?.version_number ?? 0) !== body.expectedVersionNumber) {
    return fail("QR account changed concurrently", 409, "CONCURRENT_MODIFICATION");
  }
  const now = Date.now();
  const id = uuid();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO qr_versions
       (id, qr_account_id, version_number, r2_object_key, previous_version_id,
        changed_by, change_reason, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).bind(id, body.qrAccountId, body.expectedVersionNumber + 1, body.r2ObjectKey,
      latest?.id ?? null, authorized.userId, body.changeReason, now, now),
  ]);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "QR_IMAGE_REPLACED",
    entityType: "qr_account",
    entityId: body.qrAccountId,
    changes: { expectedVersionNumber: body.expectedVersionNumber, versionNumber: body.expectedVersionNumber + 1 },
    request: c.req.raw,
  });
  return ok({ id, versionNumber: body.expectedVersionNumber + 1 }, 201);
});

app.get("/api/admin/qr-accounts/:id/history", async (c) => {
  const authorized = await staffMiddleware(c, "qr.history", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT qv.id, qv.version_number, qv.r2_object_key, qv.previous_version_id,
              qv.changed_by, qv.change_reason, qv.active, qv.created_at, u.email AS changed_by_email
       FROM qr_versions qv
       LEFT JOIN user u ON u.id = qv.changed_by
       WHERE qv.qr_account_id = ?
       ORDER BY qv.version_number DESC`,
    )
    .bind(c.req.param("id"))
    .all();
  return ok({ history: result.results });
});

app.get("/api/admin/activity", async (c) => {
  const authorized = await staffMiddleware(c, "audit.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT id, actor_id, action, entity_type, entity_id, changes_json, created_at
       FROM audit_logs
       WHERE actor_id = ?
       ORDER BY created_at DESC LIMIT 100`,
    )
    .bind(authorized.userId)
    .all();
  return ok({ activity: result.results });
});

app.patch("/api/admin/registration-settings", async (c) => {
  const authorized = await staffMiddleware(c, "registration.settings", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    registrationEnabled: z.boolean().optional(),
    opensAt: z.string().datetime({ offset: true }).nullable().optional(),
    closesAt: z.string().datetime({ offset: true }).nullable().optional(),
    emergencyClosed: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    timezone: z.literal("Asia/Kolkata").optional(),
    closedMessage: z.string().trim().max(1000).nullable().optional(),
  }));
  if (!body) return fail("Invalid registration settings", 422, "VALIDATION_ERROR");
  const fields: string[] = [];
  const values: unknown[] = [];
  const mapping: Array<[string, string]> = [
    ["registrationEnabled", "registration_enabled"], ["opensAt", "opens_at"],
    ["closesAt", "closes_at"], ["emergencyClosed", "emergency_closed"],
    ["maintenanceMode", "maintenance_mode"], ["timezone", "timezone"],
    ["closedMessage", "closed_message"],
  ];
  for (const [key, column] of mapping) {
    const value = (body as Record<string, unknown>)[key];
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      if (typeof value === "string" && (key === "opensAt" || key === "closesAt")) {
        values.push(value === null ? null : Date.parse(value));
      } else if (typeof value === "boolean") {
        values.push(value ? 1 : 0);
      } else {
        values.push(value);
      }
    }
  }
  const now = Date.now();
  fields.push("updated_by = ?", "updated_at = ?");
  values.push(authorized.userId, now);
  await c.env.DB.prepare(
    `UPDATE registration_control SET ${fields.join(", ")}
     WHERE id = 'registration-control-main'`,
  ).bind(...values).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "REGISTRATION_DEADLINE_CHANGED",
    entityType: "registration_control",
    entityId: "registration-control-main",
    changes: body,
    request: c.req.raw,
  });
  return ok({ updatedAt: now });
});

app.patch("/api/admin/profile/password", async (c) => {
  const auth = createAuth(c.env);
  const result = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!result?.user?.id) return fail("Authentication required", 401, "UNAUTHENTICATED");
  const staff = await getStaffContext(c.env.DB, result.user.id);
  if (!staff) return fail("Active staff account required", 403, "STAFF_INACTIVE");
  const body = await readJson(c.req.raw, z.object({
    currentPassword: z.string().min(8).max(200),
    newPassword: z.string().min(8).max(200),
  }));
  if (!body) return fail("Invalid password payload", 422, "VALIDATION_ERROR");
  const proxyRequest = new Request(`${c.env.BETTER_AUTH_URL}/api/auth/change-password`, {
    method: "POST",
    headers: c.req.raw.headers,
    body: JSON.stringify(body),
  });
  const response = await auth.handler(proxyRequest);
  if (!response.ok) return fail("Password change failed", response.status, "PASSWORD_CHANGE_FAILED");
  await writeAudit(c.env.DB, {
    actorId: staff.userId,
    action: "LOGIN_PASSWORD_CHANGED",
    entityType: "staff",
    entityId: staff.staffProfileId,
    request: c.req.raw,
  });
  return ok({ changed: true });
});

async function pbkdf2Hash(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
    key,
    256,
  );
  const bytes = new Uint8Array(bits);
  const toHex = (value: Uint8Array) => Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `pbkdf2-sha256$210000$${toHex(salt)}$${toHex(bytes)}`;
}

app.get("/api/su/dashboard", async (c) => {
  const authorized = await staffMiddleware(c, undefined, "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const [
    staff,
    participants,
    audit,
    confirmedRegistrations,
    paymentStats,
    orderValue,
    qrAccounts,
    staffActivity,
  ] = await Promise.all([
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM staff_profiles").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM participants").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM audit_logs").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM registrations WHERE status = 'CONFIRMED'").first<{ count: number }>(),
    c.env.DB.prepare(
      `SELECT status, COUNT(*) AS count
       FROM payment_submissions GROUP BY status`,
    ).all(),
    c.env.DB.prepare("SELECT COALESCE(SUM(total_paise), 0) AS value FROM orders WHERE status = 'CONFIRMED'").first<{ value: number }>(),
    c.env.DB.prepare(
      `SELECT qa.id, qa.account_id, qa.display_label,
              COUNT(qv.id) AS version_count,
              SUM(CASE WHEN ps.qr_account_id = qa.id THEN 1 ELSE 0 END) AS payment_count
       FROM qr_accounts qa
       LEFT JOIN qr_versions qv ON qv.qr_account_id = qa.id
       LEFT JOIN payment_submissions ps ON ps.qr_account_id = qa.id
       GROUP BY qa.id, qa.account_id, qa.display_label
       ORDER BY payment_count DESC`,
    ).all(),
    c.env.DB.prepare(
      `SELECT reviewer_id, COUNT(*) AS review_count,
              SUM(CASE WHEN decision = 'VERIFIED' THEN 1 ELSE 0 END) AS verified_count,
              SUM(CASE WHEN decision = 'REJECTED' THEN 1 ELSE 0 END) AS rejected_count
       FROM payment_reviews GROUP BY reviewer_id ORDER BY review_count DESC`,
    ).all(),
  ]);
  const [eventPerformance, packagePerformance, schedule, alerts] = await Promise.all([
    c.env.DB.prepare(
      `SELECT e.id, e.name, COUNT(r.id) AS confirmed_registrations,
              (e.capacity_limit - COUNT(r.id)) AS remaining_seats
       FROM events e LEFT JOIN registrations r ON r.event_id = e.id AND r.status = 'CONFIRMED'
       WHERE e.archived = 0 GROUP BY e.id, e.name, e.capacity_limit`,
    ).all(),
    c.env.DB.prepare(
      `SELECT p.id, p.name, COUNT(DISTINCT oi.order_id) AS confirmed_orders
       FROM packages p
       JOIN package_versions pv ON pv.package_id = p.id
       JOIN order_items oi ON oi.package_version_id = pv.id
       JOIN orders o ON o.id = oi.order_id AND o.status = 'CONFIRMED'
       GROUP BY p.id, p.name`,
    ).all(),
    c.env.DB.prepare(
      `SELECT id, name, event_date, start_time, end_time, registration_status
       FROM events WHERE archived = 0 ORDER BY event_date ASC, start_time ASC`,
    ).all(),
    c.env.DB.prepare(
      `SELECT 'PAYMENT_AMOUNT_MISMATCH' AS alert_type, COUNT(*) AS count
       FROM payment_submissions WHERE review_status = 'AMOUNT_MISMATCH'
       UNION ALL
       SELECT 'EXPIRED_RESERVATIONS', COUNT(*) FROM capacity_reservations WHERE status = 'EXPIRED'
       UNION ALL
       SELECT 'PASSWORD_LOCKOUT_CANDIDATES', COUNT(DISTINCT staff_id)
       FROM payment_verification_attempts WHERE success = 0 AND attempted_at > ?`,
    ).bind(Date.now() - 15 * 60 * 1000).all(),
  ]);
  return ok({
    staffCount: staff?.count ?? 0,
    participantCount: participants?.count ?? 0,
    auditCount: audit?.count ?? 0,
    overallRegistrationStats: {
      participantCount: participants?.count ?? 0,
      confirmedRegistrations: confirmedRegistrations?.count ?? 0,
    },
    paymentStats: paymentStats.results,
    totalConfirmedOrderValuePaise: orderValue?.value ?? 0,
    eventPerformance: eventPerformance.results,
    packagePerformance: packagePerformance.results,
    qrUsageOverview: qrAccounts.results,
    staffVerificationActivity: staffActivity.results,
    registrationSchedule: schedule.results,
    systemAlerts: alerts.results,
  });
});

app.get("/api/su/staff", async (c) => {
  const authorized = await staffMiddleware(c, "staff.manage", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT sp.id, sp.user_id, sp.role, sp.display_name, sp.active, sp.created_at,
              u.email, u.email_verified, u.banned
       FROM staff_profiles sp JOIN user u ON u.id = sp.user_id
       ORDER BY sp.created_at DESC`,
    )
    .all();
  return ok({ staff: result.results });
});

app.post("/api/su/staff", async (c) => {
  const authorized = await staffMiddleware(c, "staff.manage", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    name: z.string().trim().min(2).max(120),
    email: z.email().transform((value) => value.trim().toLowerCase()),
    password: z.string().min(12).max(200),
    role: z.enum(["ADMIN", "VIEWER"]),
  }));
  if (!body) return fail("Invalid staff payload", 422, "VALIDATION_ERROR");
  const auth = createAuth(c.env);
  let signedUp: Awaited<ReturnType<typeof auth.api.signUpEmail>>;
  try {
    signedUp = await auth.api.signUpEmail({
      body: { name: body.name, email: body.email, password: body.password },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create staff";
    return fail(message, 409, "STAFF_CREATE_FAILED");
  }
  if (!signedUp?.user?.id) return fail("Could not create staff", 500, "STAFF_CREATE_FAILED");
  const now = Date.now();
  const profileId = uuid();
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE user SET role = ? WHERE id = ?",
    ).bind(body.role, signedUp.user.id),
    c.env.DB.prepare(
      `INSERT INTO staff_profiles
       (id, user_id, role, display_name, active, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
    ).bind(profileId, signedUp.user.id, body.role, body.name, authorized.userId, now, now),
  ]);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "STAFF_CREATED",
    entityType: "staff",
    entityId: profileId,
    changes: { role: body.role, email: body.email, active: true },
    request: c.req.raw,
  });
  return ok({ id: profileId, userId: signedUp.user.id }, 201);
});

app.patch("/api/su/staff/:id", async (c) => {
  const authorized = await staffMiddleware(c, "staff.manage", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    active: z.boolean().optional(),
    role: z.enum(["ADMIN", "VIEWER"]).optional(),
  }));
  if (!body) return fail("Invalid staff update", 422, "VALIDATION_ERROR");
  const profile = await c.env.DB.prepare(
    "SELECT id, user_id, role, active FROM staff_profiles WHERE id = ? LIMIT 1",
  ).bind(c.req.param("id")).first<{ id: string; user_id: string; role: string; active: number }>();
  if (!profile) return fail("Staff not found", 404, "NOT_FOUND");
  const now = Date.now();
  const fields: string[] = [];
  const values: unknown[] = [];
  if (body.active !== undefined) { fields.push("active = ?"); values.push(body.active ? 1 : 0); }
  if (body.role !== undefined) { fields.push("role = ?"); values.push(body.role); }
  fields.push("updated_at = ?");
  values.push(now);
  values.push(profile.id);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE staff_profiles SET ${fields.join(", ")} WHERE id = ?`).bind(...values),
    c.env.DB.prepare("UPDATE user SET role = ?, banned = ? WHERE id = ?")
      .bind(body.role ?? profile.role, body.active === false ? 1 : 0, profile.user_id),
  ]);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: body.active === false ? "STAFF_DEACTIVATED" : "STAFF_UPDATED",
    entityType: "staff",
    entityId: profile.id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id: profile.id, updatedAt: now });
});

app.get("/api/su/settings", async (c) => {
  const authorized = await staffMiddleware(c, "system.settings", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare("SELECT key, value_json, updated_by, created_at, updated_at FROM system_settings ORDER BY key ASC")
    .all();
  return ok({ settings: result.results });
});

app.patch("/api/su/settings", async (c) => {
  const authorized = await staffMiddleware(c, "system.settings", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.record(z.string(), z.unknown()));
  if (!body) return fail("Invalid settings payload", 422, "VALIDATION_ERROR");
  const now = Date.now();
  const statements = [];
  for (const [key, value] of Object.entries(body)) {
    statements.push(c.env.DB.prepare(
      `INSERT INTO system_settings
       (id, key, value_json, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json,
       updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    ).bind(uuid(), key, JSON.stringify(value), authorized.userId, now, now));
  }
  if (statements.length) await c.env.DB.batch(statements);
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "SYSTEM_SETTINGS_CHANGED",
    entityType: "system_settings",
    changes: body,
    request: c.req.raw,
  });
  return ok({ updatedAt: now });
});

app.get("/api/su/registration", async (c) => {
  const authorized = await staffMiddleware(c, "registration.settings", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const row = await c.env.DB
    .prepare("SELECT * FROM registration_control WHERE id = 'registration-control-main' LIMIT 1")
    .first();
  if (!row) return ok(null);
  return ok(row);
});

app.patch("/api/su/registration", async (c) => {
  const authorized = await staffMiddleware(c, "registration.settings", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, registrationControlSchema.partial());
  if (!body) return fail("Invalid registration control", 422, "VALIDATION_ERROR");
  const fields: string[] = [];
  const values: unknown[] = [];
  const mapping: Record<string, string> = {
    registrationEnabled: "registration_enabled",
    opensAt: "opens_at",
    closesAt: "closes_at",
    emergencyClosed: "emergency_closed",
    maintenanceMode: "maintenance_mode",
    timezone: "timezone",
    closedMessage: "closed_message",
    activeFormVersionId: "active_form_version_id",
  };
  for (const [key, column] of Object.entries(mapping)) {
    const value = (body as Record<string, unknown>)[key];
    if (value !== undefined) {
      fields.push(`${column} = ?`);
      if (key === "opensAt" || key === "closesAt") {
        values.push(value === null ? null : Date.parse(String(value)));
      } else if (typeof value === "boolean") {
        values.push(value ? 1 : 0);
      } else {
        values.push(value);
      }
    }
  }
  const now = Date.now();
  fields.push("updated_by = ?", "updated_at = ?");
  values.push(authorized.userId, now);
  await c.env.DB.prepare(
    `UPDATE registration_control SET ${fields.join(", ")}
     WHERE id = 'registration-control-main'`,
  ).bind(...values).run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "REGISTRATION_CONTROL_CHANGED",
    entityType: "registration_control",
    entityId: "registration-control-main",
    changes: body,
    request: c.req.raw,
  });
  return ok({ updatedAt: now });
});

app.post("/api/su/qr-accounts", async (c) => {
  const authorized = await staffMiddleware(c, "qr.manage", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, qrAccountSchema);
  if (!body) return fail("Invalid QR account", 422, "VALIDATION_ERROR");
  const id = uuid();
  const now = Date.now();
  try {
    await c.env.DB
      .prepare(
        `INSERT INTO qr_accounts
         (id, account_id, display_label, upi_id, account_holder_label, active,
          created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, body.accountId, body.displayLabel, body.upiId ?? null,
        body.accountHolderLabel, body.active ? 1 : 0, authorized.userId, now, now)
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|duplicate/i.test(message)) return fail("QR account already exists", 409, "DUPLICATE_ACCOUNT");
    throw error;
  }
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "QR_ACCOUNT_CREATED",
    entityType: "qr_account",
    entityId: id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id }, 201);
});

app.patch("/api/su/qr-accounts/:id", async (c) => {
  const authorized = await staffMiddleware(c, "qr.manage", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({
    displayLabel: z.string().trim().min(1).max(200).optional(),
    upiId: z.string().trim().max(200).nullable().optional(),
    accountHolderLabel: z.string().trim().min(1).max(200).optional(),
    active: z.boolean().optional(),
  }));
  if (!body) return fail("Invalid QR account update", 422, "VALIDATION_ERROR");
  const id = c.req.param("id");
  const fields: string[] = [];
  const values: unknown[] = [];
  if (body.displayLabel !== undefined) { fields.push("display_label = ?"); values.push(body.displayLabel); }
  if (body.upiId !== undefined) { fields.push("upi_id = ?"); values.push(body.upiId); }
  if (body.accountHolderLabel !== undefined) { fields.push("account_holder_label = ?"); values.push(body.accountHolderLabel); }
  if (body.active !== undefined) { fields.push("active = ?"); values.push(body.active ? 1 : 0); }
  if (!fields.length) return fail("No changes supplied", 400);
  const now = Date.now();
  fields.push("updated_at = ?");
  values.push(now, id);
  const result = await c.env.DB.prepare(
    `UPDATE qr_accounts SET ${fields.join(", ")} WHERE id = ?`,
  ).bind(...values).run();
  if (result.meta.changes === 0) return fail("QR account not found", 404, "NOT_FOUND");
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "QR_ACCOUNT_UPDATED",
    entityType: "qr_account",
    entityId: id,
    changes: body,
    request: c.req.raw,
  });
  return ok({ id, updatedAt: now });
});

app.post("/api/su/security/payment-password", async (c) => {
  const authorized = await staffMiddleware(c, "security.payment_password", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const body = await readJson(c.req.raw, z.object({ password: z.string().min(12).max(200) }));
  if (!body) return fail("Invalid verification password", 422, "VALIDATION_ERROR");
  const now = Date.now();
  const hash = await pbkdf2Hash(body.password);
  await c.env.DB
    .prepare(
      `INSERT INTO payment_verification_security_settings
       (id, password_hash, password_updated_at, password_updated_by,
        max_incorrect_attempts, lockout_seconds, created_at, updated_at)
       VALUES (?, ?, ?, ?, 5, 900, ?, ?)
       ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash,
       password_updated_at = excluded.password_updated_at,
       password_updated_by = excluded.password_updated_by,
       updated_at = excluded.updated_at`,
    )
    .bind("payment-verification-main", hash, now, authorized.userId, now, now)
    .run();
  await writeAudit(c.env.DB, {
    actorId: authorized.userId,
    action: "VERIFICATION_PASSWORD_CHANGED",
    entityType: "payment_verification_security",
    entityId: "payment-verification-main",
    request: c.req.raw,
  });
  return ok({ changed: true, updatedAt: now });
});

app.get("/api/su/audit", async (c) => {
  const authorized = await staffMiddleware(c, "audit.view", "SUPERUSER");
  if (authorized instanceof Response) return authorized;
  const limit = Math.min(Number(c.req.query("limit") ?? 50), 100);
  const offset = Math.max(Number(c.req.query("offset") ?? 0), 0);
  const result = await c.env.DB
    .prepare(
      `SELECT id, actor_id, action, entity_type, entity_id, changes_json, ip_address,
              user_agent, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(limit, offset)
    .all();
  return ok({ auditLogs: result.results, limit, offset });
});

app.notFound((c) => fail("API route not found", 404, "NOT_FOUND"));
app.onError((error, c) => {
  console.error(error);
  return fail("Internal server error", 500, "INTERNAL_ERROR");
});

export default app;
