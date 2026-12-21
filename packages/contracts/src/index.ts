import { z } from "zod";

export const staffRoleSchema = z.enum(["SUPERUSER", "ADMIN", "VIEWER"]);
export type StaffRole = z.infer<typeof staffRoleSchema>;

export const participantStatusSchema = z.enum(["ACTIVE", "INACTIVE", "CANCELLED"]);
export type ParticipantStatus = z.infer<typeof participantStatusSchema>;

export const participantCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.email().transform((value) => value.trim().toLowerCase()),
  mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/),
  institutionName: z.string().trim().min(2).max(180),
  institutionCity: z.string().trim().min(2).max(100),
  institutionState: z.string().trim().min(2).max(100),
  degreeLevel: z.string().trim().min(1).max(100),
  degreeName: z.string().trim().min(1).max(100),
  department: z.string().trim().min(1).max(100),
  studyYear: z.string().trim().min(1).max(50),
  graduationYear: z.number().int().min(2020).max(2100),
  customAnswers: z.record(z.string(), z.unknown()).default({}),
  formVersionId: z.string().uuid(),
  privacyConsent: z.literal(true),
});
export type ParticipantCreate = z.infer<typeof participantCreateSchema>;

export const formFieldTypeSchema = z.enum(["TEXT", "TEXTAREA", "NUMBER", "SELECT", "CHECKBOX"]);
export type FormFieldType = z.infer<typeof formFieldTypeSchema>;

export const registrationFormFieldSchema = z.object({
  id: z.string().uuid().optional(),
  fieldKey: z.string().trim().regex(/^[a-z][a-z0-9_]*$/).max(100),
  label: z.string().trim().min(1).max(200),
  fieldType: formFieldTypeSchema,
  required: z.boolean().default(false),
  active: z.boolean().default(true),
  options: z.array(z.string().min(1)).optional(),
  placeholder: z.string().trim().max(200).optional(),
  displayOrder: z.number().int().nonnegative(),
  validationRules: z.record(z.string(), z.unknown()).default({}),
});
export type RegistrationFormField = z.infer<typeof registrationFormFieldSchema>;

export const eventCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  displayOrder: z.number().int().nonnegative().default(0),
  active: z.boolean().default(true),
});
export type EventCategory = z.infer<typeof eventCategorySchema>;

export const eventRegistrationStatusSchema = z.enum(["OPEN", "CLOSED"]);
export type EventRegistrationStatus = z.infer<typeof eventRegistrationStatusSchema>;

export const eventCreateSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  categoryId: z.string().uuid(),
  description: z.string().trim().max(5000).optional(),
  rules: z.string().trim().max(10000).optional(),
  venue: z.string().trim().max(200).optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  capacity: z.number().int().nonnegative(),
  pricePaise: z.number().int().nonnegative(),
  registrationStatus: eventRegistrationStatusSchema.default("CLOSED"),
  displayOrder: z.number().int().nonnegative().default(0),
});
export type EventCreate = z.infer<typeof eventCreateSchema>;

export const packageCreateSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(5000).optional(),
  pricePaise: z.number().int().nonnegative(),
  eventIds: z.array(z.string().uuid()).min(1),
  active: z.boolean().default(true),
});
export type PackageCreate = z.infer<typeof packageCreateSchema>;

export const normalizeTransactionReference = (value: string): string =>
  value.trim().replace(/[\s-]/g, "").toUpperCase();

export const transactionReferenceSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .transform(normalizeTransactionReference);

export const orderItemTypeSchema = z.enum(["EVENT", "PACKAGE"]);
export const orderStatusSchema = z.enum(["DRAFT", "PENDING_PAYMENT", "PAID", "CANCELLED", "EXPIRED"]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const qrAccountSchema = z.object({
  accountId: z.string().trim().min(1).max(100),
  displayLabel: z.string().trim().min(1).max(200),
  upiId: z.string().trim().max(200).optional(),
  accountHolderLabel: z.string().trim().min(1).max(200),
  active: z.boolean().default(true),
});
export type QrAccount = z.infer<typeof qrAccountSchema>;

export const qrReplacementSchema = z.object({
  qrAccountId: z.string().uuid(),
  expectedVersionNumber: z.number().int().positive(),
  r2ObjectKey: z.string().trim().min(1).max(500),
  changeReason: z.string().trim().min(1).max(500),
});
export type QrReplacement = z.infer<typeof qrReplacementSchema>;

export const registrationControlSchema = z.object({
  registrationEnabled: z.boolean(),
  opensAt: z.string().datetime({ offset: true }).nullable(),
  closesAt: z.string().datetime({ offset: true }).nullable(),
  emergencyClosed: z.boolean(),
  maintenanceMode: z.boolean(),
  timezone: z.literal("Asia/Kolkata").default("Asia/Kolkata"),
  closedMessage: z.string().trim().max(1000).nullable(),
  activeFormVersionId: z.string().uuid().nullable(),
});
export type RegistrationControl = z.infer<typeof registrationControlSchema>;

export const auditActionSchema = z.object({
  action: z.string().trim().min(1).max(100),
  entityType: z.string().trim().min(1).max(100),
  entityId: z.string().max(100).optional(),
  changes: z.record(z.string(), z.unknown()).optional(),
});
export type AuditAction = z.infer<typeof auditActionSchema>;
