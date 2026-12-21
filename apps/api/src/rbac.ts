import type { Context } from "hono";
import type { Bindings } from "./auth";

export type StaffRole = "SUPERUSER" | "ADMIN" | "VIEWER";

export interface StaffContext {
  userId: string;
  role: StaffRole;
  staffProfileId: string;
  email: string;
}

export async function getStaffContext(
  db: D1Database,
  userId: string,
): Promise<StaffContext | null> {
  const row = await db
    .prepare(
      `SELECT sp.id AS staff_profile_id, sp.role, sp.active,
              u.email, u.banned
       FROM staff_profiles sp
       JOIN user u ON u.id = sp.user_id
       WHERE sp.user_id = ? LIMIT 1`,
    )
    .bind(userId)
    .first<{ staff_profile_id: string; role: StaffRole; active: number; email: string; banned: number }>();
  if (!row || row.active !== 1 || row.banned === 1) return null;
  return {
    userId,
    role: row.role,
    staffProfileId: row.staff_profile_id,
    email: row.email,
  };
}

export async function hasPermission(
  db: D1Database,
  staff: StaffContext,
  permission: string,
): Promise<boolean> {
  if (staff.role === "SUPERUSER") return true;
  const override = await db
    .prepare(
      `SELECT enabled FROM staff_permission_overrides
       WHERE staff_profile_id = ? AND permission_key = ? LIMIT 1`,
    )
    .bind(staff.staffProfileId, permission)
    .first<{ enabled: number }>();
  if (override) return override.enabled === 1;
  const rolePermission = await db
    .prepare(
      `SELECT enabled FROM role_permissions
       WHERE role = ? AND permission_key = ? LIMIT 1`,
    )
    .bind(staff.role, permission)
    .first<{ enabled: number }>();
  return rolePermission?.enabled === 1;
}
