import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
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

app.post("/api/public/test-registration", async (c) => {
  const body = await readJson(c.req.raw, participantCreateSchema);
  if (!body) return fail("Invalid registration payload", 422, "VALIDATION_ERROR");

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
  return ok({ id, crypteraId }, 201);
});

async function staffMiddleware(c: Context<AppEnv>, permission?: string, role?: "SUPERUSER" | "ADMIN") {
  return requireStaff(c, permission, role);
}

app.get("/api/admin/dashboard", async (c) => {
  const authorized = await staffMiddleware(c, "admin.dashboard", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const participantCount = await c.env.DB.prepare("SELECT COUNT(*) AS count FROM participants").first<{ count: number }>();
  const openEvents = await c.env.DB.prepare("SELECT COUNT(*) AS count FROM events WHERE archived = 0 AND registration_status = 'OPEN'").first<{ count: number }>();
  const recentExports = await c.env.DB.prepare("SELECT COUNT(*) AS count FROM export_logs").first<{ count: number }>();
  return ok({
    participantCount: participantCount?.count ?? 0,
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
  let sql = `SELECT id, cryptera_id, full_name, normalized_email, mobile_number,
                    institution_name, department, study_year, status, created_at
             FROM participants`;
  const values: unknown[] = [];
  if (search) {
    sql += ` WHERE cryptera_id LIKE ? OR normalized_email LIKE ? OR institution_name LIKE ? OR department LIKE ?`;
    const term = `%${search}%`;
    values.push(term, term, term, term);
  }
  sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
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
  return ok(participant);
});

app.get("/api/admin/events", async (c) => {
  const authorized = await staffMiddleware(c, "events.view", "ADMIN");
  if (authorized instanceof Response) return authorized;
  const result = await c.env.DB
    .prepare(
      `SELECT e.id, e.name, e.slug, e.category_id, c.name AS category_name, e.description,
              e.rules, e.venue, e.event_date, e.start_time, e.end_time, e.capacity,
              e.registration_status, e.archived, e.display_order, e.created_at, e.updated_at,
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
          capacity, registration_status, archived, display_order, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      ).bind(id, body.name, body.slug, body.categoryId, body.description ?? null, body.rules ?? null,
        body.venue ?? null, body.eventDate ?? null, body.startTime ?? null, body.endTime ?? null,
        body.capacity, body.registrationStatus, body.displayOrder, authorized.userId,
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
    capacity: "capacity", registrationStatus: "registration_status", displayOrder: "display_order",
  };
  for (const [key, column] of Object.entries(allowed)) {
    if ((body as Record<string, unknown>)[key] !== undefined) {
      fields.push(`${column} = ?`);
      values.push((body as Record<string, unknown>)[key]);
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
  const [staff, participants, audit] = await Promise.all([
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM staff_profiles").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM participants").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM audit_logs").first<{ count: number }>(),
  ]);
  return ok({
    staffCount: staff?.count ?? 0,
    participantCount: participants?.count ?? 0,
    auditCount: audit?.count ?? 0,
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
