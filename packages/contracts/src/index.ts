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
  capacityLimit: z.number().int().positive().nullable().optional(),
  capacityUnlimited: z.boolean().default(false),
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

export const phase2OrderStatusSchema = z.enum([
  "PENDING",
  "PAYMENT_SUBMITTED",
  "UNDER_REVIEW",
  "CONFIRMED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
]);
export type Phase2OrderStatus = z.infer<typeof phase2OrderStatusSchema>;

export const orderItemEntitlementStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "REVOKED",
  "EXPIRED",
]);
export type OrderItemEntitlementStatus = z.infer<typeof orderItemEntitlementStatusSchema>;

export const orderItemEntitlementSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  orderItemId: z.string().uuid(),
  participantId: z.string().uuid(),
  eventId: z.string().uuid(),
  status: orderItemEntitlementStatusSchema,
  confirmedAt: z.string().datetime({ offset: true }).nullable().optional(),
  revokedAt: z.string().datetime({ offset: true }).nullable().optional(),
  snapshot: z.record(z.string(), z.unknown()).default({}),
});
export type OrderItemEntitlement = z.infer<typeof orderItemEntitlementSchema>;

export const capacityReservationStatusSchema = z.enum([
  "RESERVED",
  "CONFIRMED",
  "RELEASED",
  "EXPIRED",
]);
export type CapacityReservationStatus = z.infer<typeof capacityReservationStatusSchema>;

export const capacityReservationSchema = z.object({
  id: z.string().uuid(),
  eventId: z.string().uuid(),
  participantId: z.string().uuid(),
  orderId: z.string().uuid(),
  seats: z.number().int().positive().default(1),
  status: capacityReservationStatusSchema,
  reservedAt: z.string().datetime({ offset: true }),
  expiresAt: z.string().datetime({ offset: true }),
  releasedAt: z.string().datetime({ offset: true }).nullable().optional(),
  releaseReason: z.string().trim().max(500).nullable().optional(),
  paymentSubmissionId: z.string().uuid().nullable().optional(),
});
export type CapacityReservation = z.infer<typeof capacityReservationSchema>;

export const orderCreateItemSchema = z.union([
  z.object({
    itemType: z.literal("EVENT"),
    eventId: z.string().uuid(),
  }),
  z.object({
    itemType: z.literal("PACKAGE"),
    packageId: z.string().uuid(),
  }),
]);
export type OrderCreateItem = z.infer<typeof orderCreateItemSchema>;

export const orderCreateSchema = z.object({
  participantId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(200),
  items: z.array(orderCreateItemSchema).min(1).max(100),
});
export type OrderCreate = z.infer<typeof orderCreateSchema>;

export const orderSummarySchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string().trim().min(1),
  participantId: z.string().uuid(),
  status: phase2OrderStatusSchema,
  subtotalPaise: z.number().int().nonnegative(),
  discountPaise: z.number().int().nonnegative().default(0),
  totalPaise: z.number().int().nonnegative(),
  currency: z.literal("INR").default("INR"),
  priceSnapshot: z.record(z.string(), z.unknown()).default({}),
  items: z.array(z.object({
    id: z.string().uuid(),
    itemType: orderItemTypeSchema,
    eventId: z.string().uuid().nullable().optional(),
    packageId: z.string().uuid().nullable().optional(),
    packageVersionId: z.string().uuid().nullable().optional(),
    eventPriceVersionId: z.string().uuid().nullable().optional(),
    quantity: z.number().int().positive(),
    unitPricePaise: z.number().int().nonnegative(),
    lineTotalPaise: z.number().int().nonnegative(),
  })),
  createdAt: z.string().datetime({ offset: true }),
});
export type OrderSummary = z.infer<typeof orderSummarySchema>;

export const paymentSubmissionStatusSchema = z.enum([
  "NOT_SUBMITTED",
  "PENDING",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
  "DUPLICATE",
]);
export type PaymentSubmissionStatus = z.infer<typeof paymentSubmissionStatusSchema>;

export const paymentReviewStatusSchema = z.enum([
  "PENDING",
  "CLAIMED",
  "AMOUNT_MISMATCH",
  "VERIFIED",
  "REJECTED",
  "SUPERUSER_RESOLVED",
]);
export type PaymentReviewStatus = z.infer<typeof paymentReviewStatusSchema>;

export const paymentSubmissionCreateSchema = z.object({
  orderId: z.string().uuid(),
  transactionReference: transactionReferenceSchema,
  amountReportedPaise: z.number().int().nonnegative(),
  paymentDateTime: z.string().datetime({ offset: true }),
  proofObjectKey: z.string().trim().max(500).optional(),
  qrAccountId: z.string().uuid(),
  qrVersionId: z.string().uuid(),
});
export type PaymentSubmissionCreate = z.infer<typeof paymentSubmissionCreateSchema>;

export const paymentSubmissionSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  participantId: z.string().uuid().nullable().optional(),
  transactionReferenceRaw: z.string().trim().min(1).max(200).nullable().optional(),
  transactionReferenceNormalized: z.string().trim().min(1).max(200).nullable().optional(),
  amountExpectedPaise: z.number().int().nonnegative().nullable().optional(),
  amountReportedPaise: z.number().int().nonnegative().nullable().optional(),
  paymentDateTime: z.string().datetime({ offset: true }).nullable().optional(),
  proofObjectKey: z.string().trim().max(500).nullable().optional(),
  qrAccountId: z.string().uuid().nullable().optional(),
  qrVersionId: z.string().uuid().nullable().optional(),
  duplicateReference: z.boolean().default(false),
  reviewStatus: paymentReviewStatusSchema,
  status: paymentSubmissionStatusSchema,
  submittedAt: z.string().datetime({ offset: true }).nullable().optional(),
});
export type PaymentSubmission = z.infer<typeof paymentSubmissionSchema>;

export const paymentReviewClaimSchema = z.object({
  paymentSubmissionId: z.string().uuid(),
  staffId: z.string().uuid(),
  claimedAt: z.string().datetime({ offset: true }),
  expiresAt: z.string().datetime({ offset: true }),
  status: z.enum(["ACTIVE", "RELEASED", "EXPIRED"]),
});
export type PaymentReviewClaim = z.infer<typeof paymentReviewClaimSchema>;

export const paymentReviewClaimActionSchema = z.object({
  paymentSubmissionId: z.string().uuid(),
  claimDurationSeconds: z.number().int().min(60).max(86400).optional(),
});
export type PaymentReviewClaimAction = z.infer<typeof paymentReviewClaimActionSchema>;

export const paymentVerificationDecisionSchema = z.enum([
  "VERIFY",
  "REJECT",
  "AMOUNT_MISMATCH",
  "SUPERUSER_RESOLVE",
]);
export type PaymentVerificationDecision = z.infer<typeof paymentVerificationDecisionSchema>;

export const paymentVerificationSchema = z.object({
  paymentSubmissionId: z.string().uuid(),
  decision: paymentVerificationDecisionSchema,
  verificationPassword: z.string().trim().min(8).max(200),
  amountReceivedPaise: z.number().int().nonnegative().optional(),
  note: z.string().trim().max(2000).optional(),
  exceptionReason: z.string().trim().min(10).max(2000).optional(),
});
export type PaymentVerification = z.infer<typeof paymentVerificationSchema>;

export const paymentReviewSchema = z.object({
  id: z.string().uuid(),
  paymentSubmissionId: z.string().uuid(),
  reviewerId: z.string().uuid(),
  decision: z.string().trim().min(1).max(100),
  note: z.string().trim().max(2000).nullable().optional(),
  amountReceivedPaise: z.number().int().nonnegative().nullable().optional(),
  verificationResult: z.enum([
    "PENDING",
    "VERIFIED",
    "REJECTED",
    "AMOUNT_MISMATCH",
    "SUPERUSER_RESOLVED",
  ]),
  verificationPasswordVerified: z.boolean(),
  exceptionReason: z.string().trim().max(2000).nullable().optional(),
  reviewedAt: z.string().datetime({ offset: true }),
});
export type PaymentReview = z.infer<typeof paymentReviewSchema>;

export const capacityStatusSchema = z.object({
  eventId: z.string().uuid(),
  capacityLimit: z.number().int().positive().nullable(),
  capacityUnlimited: z.boolean(),
  confirmedSeats: z.number().int().nonnegative(),
  reservedSeats: z.number().int().nonnegative(),
  availableSeats: z.number().int().nonnegative().nullable(),
});
export type CapacityStatus = z.infer<typeof capacityStatusSchema>;

export const emailResponseStatusSchema = z.enum(["NOT_SENT", "SENT"]);
export type EmailResponseStatus = z.infer<typeof emailResponseStatusSchema>;

export const manualEmailResponseSchema = z.object({
  participantIds: z.array(z.string().uuid()).min(1).max(10000),
  batchId: z.string().uuid().optional(),
  status: z.literal("SENT"),
  note: z.string().trim().max(1000).optional(),
});
export type ManualEmailResponse = z.infer<typeof manualEmailResponseSchema>;

export const manualEmailExportSchema = z.object({
  participantIds: z.array(z.string().uuid()).max(10000).optional(),
  eventId: z.string().uuid().optional(),
  packageId: z.string().uuid().optional(),
  status: emailResponseStatusSchema.optional(),
  limit: z.number().int().min(1).max(10000).optional(),
  columns: z.array(z.enum([
    "crypteraId",
    "fullName",
    "email",
    "mobileNumber",
    "institutionName",
  ])).min(1).max(5),
  format: z.enum(["CSV", "XLSX"]).default("CSV"),
});
export type ManualEmailExport = z.infer<typeof manualEmailExportSchema>;

export const responseBatchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  selection: z.array(z.string().uuid()).default([]),
  participantCount: z.number().int().nonnegative(),
  createdBy: z.string().uuid(),
  exportedAt: z.string().datetime({ offset: true }).nullable().optional(),
  sentAt: z.string().datetime({ offset: true }).nullable().optional(),
});
export type ResponseBatch = z.infer<typeof responseBatchSchema>;

export const emailResponseLogSchema = z.object({
  id: z.string().uuid(),
  participantId: z.string().uuid(),
  batchId: z.string().uuid().nullable().optional(),
  action: z.string().trim().min(1).max(100),
  previousStatus: emailResponseStatusSchema.nullable().optional(),
  nextStatus: emailResponseStatusSchema,
  actorId: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  createdAt: z.string().datetime({ offset: true }),
});
export type EmailResponseLog = z.infer<typeof emailResponseLogSchema>;
