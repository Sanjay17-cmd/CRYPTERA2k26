import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
};

// Better Auth managed tables
export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  role: text("role").notNull().default("VIEWER"),
  banned: integer("banned", { mode: "boolean" }).notNull().default(false),
  banReason: text("ban_reason"),
  banExpires: integer("ban_expires", { mode: "timestamp_ms" }),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
});

export const staffProfiles = sqliteTable("staff_profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  displayName: text("display_name").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdBy: text("created_by").references(() => user.id),
  ...timestamps,
});

export const rolePermissions = sqliteTable("role_permissions", {
  id: text("id").primaryKey(),
  role: text("role").notNull(),
  permissionKey: text("permission_key").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
}, (table) => [
  uniqueIndex("role_permissions_role_key_uq").on(table.role, table.permissionKey),
]);

export const staffPermissionOverrides = sqliteTable("staff_permission_overrides", {
  id: text("id").primaryKey(),
  staffProfileId: text("staff_profile_id").notNull().references(() => staffProfiles.id, { onDelete: "cascade" }),
  permissionKey: text("permission_key").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull(),
  grantedBy: text("granted_by").notNull().references(() => user.id),
  ...timestamps,
}, (table) => [
  uniqueIndex("staff_permission_overrides_profile_key_uq").on(table.staffProfileId, table.permissionKey),
]);

export const crypteraIdSequences = sqliteTable("cryptera_id_sequences", {
  prefix: text("prefix").primaryKey(),
  nextValue: integer("next_value").notNull(),
});

export const registrationFormVersions = sqliteTable("registration_form_versions", {
  id: text("id").primaryKey(),
  versionNumber: integer("version_number").notNull(),
  status: text("status").notNull().default("DRAFT"),
  publishedAt: integer("published_at", { mode: "timestamp_ms" }),
  publishedBy: text("published_by").references(() => user.id),
  ...timestamps,
}, (table) => [
  uniqueIndex("registration_form_versions_number_uq").on(table.versionNumber),
]);

export const registrationFormFields = sqliteTable("registration_form_fields", {
  id: text("id").primaryKey(),
  formVersionId: text("form_version_id").notNull().references(() => registrationFormVersions.id, { onDelete: "cascade" }),
  fieldKey: text("field_key").notNull(),
  label: text("label").notNull(),
  fieldType: text("field_type").notNull(),
  required: integer("required", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  optionsJson: text("options_json"),
  placeholder: text("placeholder"),
  displayOrder: integer("display_order").notNull().default(0),
  validationRulesJson: text("validation_rules_json"),
  ...timestamps,
}, (table) => [
  uniqueIndex("registration_form_fields_version_key_uq").on(table.formVersionId, table.fieldKey),
]);

export const participants = sqliteTable("participants", {
  id: text("id").primaryKey(),
  crypteraId: text("cryptera_id").notNull().unique(),
  fullName: text("full_name").notNull(),
  normalizedEmail: text("normalized_email").notNull().unique(),
  mobileNumber: text("mobile_number").notNull(),
  institutionName: text("institution_name").notNull(),
  institutionCity: text("institution_city").notNull(),
  institutionState: text("institution_state").notNull(),
  degreeLevel: text("degree_level").notNull(),
  degreeName: text("degree_name").notNull(),
  department: text("department").notNull(),
  studyYear: text("study_year").notNull(),
  graduationYear: integer("graduation_year").notNull(),
  customAnswersJson: text("custom_answers_json").notNull().default("{}"),
  formVersionId: text("form_version_id").notNull().references(() => registrationFormVersions.id),
  privacyConsent: integer("privacy_consent", { mode: "boolean" }).notNull(),
  consentedAt: integer("consented_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("ACTIVE"),
  ...timestamps,
});

export const eventCategories = sqliteTable("event_categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  displayOrder: integer("display_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  categoryId: text("category_id").notNull().references(() => eventCategories.id),
  description: text("description"),
  rules: text("rules"),
  venue: text("venue"),
  eventDate: text("event_date"),
  startTime: text("start_time"),
  endTime: text("end_time"),
  capacity: integer("capacity").notNull(),
  capacityLimit: integer("capacity_limit"),
  capacityUnlimited: integer("capacity_unlimited", { mode: "boolean" }).notNull().default(false),
  registrationStatus: text("registration_status").notNull().default("CLOSED"),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  createdBy: text("created_by").notNull().references(() => user.id),
  updatedBy: text("updated_by").notNull().references(() => user.id),
  ...timestamps,
});

export const eventPriceVersions = sqliteTable("event_price_versions", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull().references(() => events.id),
  versionNumber: integer("version_number").notNull(),
  pricePaise: integer("price_paise").notNull(),
  effectiveAt: integer("effective_at", { mode: "timestamp_ms" }).notNull(),
  changedBy: text("changed_by").notNull().references(() => user.id),
  reason: text("reason"),
  ...timestamps,
}, (table) => [
  uniqueIndex("event_price_versions_event_number_uq").on(table.eventId, table.versionNumber),
]);

export const packages = sqliteTable("packages", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdBy: text("created_by").notNull().references(() => user.id),
  updatedBy: text("updated_by").notNull().references(() => user.id),
  ...timestamps,
});

export const packageVersions = sqliteTable("package_versions", {
  id: text("id").primaryKey(),
  packageId: text("package_id").notNull().references(() => packages.id),
  versionNumber: integer("version_number").notNull(),
  pricePaise: integer("price_paise").notNull(),
  effectiveAt: integer("effective_at", { mode: "timestamp_ms" }).notNull(),
  changedBy: text("changed_by").notNull().references(() => user.id),
  ...timestamps,
}, (table) => [
  uniqueIndex("package_versions_package_number_uq").on(table.packageId, table.versionNumber),
]);

export const packageVersionItems = sqliteTable("package_version_items", {
  id: text("id").primaryKey(),
  packageVersionId: text("package_version_id").notNull().references(() => packageVersions.id, { onDelete: "cascade" }),
  eventId: text("event_id").notNull().references(() => events.id),
  ...timestamps,
}, (table) => [
  uniqueIndex("package_version_items_uq").on(table.packageVersionId, table.eventId),
]);

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  participantId: text("participant_id").notNull().references(() => participants.id),
  orderNumber: text("order_number").unique(),
  idempotencyKey: text("idempotency_key").unique(),
  status: text("status").notNull().default("DRAFT"),
  subtotalPaise: integer("subtotal_paise").notNull(),
  discountPaise: integer("discount_paise").notNull().default(0),
  totalPaise: integer("total_paise").notNull(),
  currency: text("currency").notNull().default("INR"),
  priceSnapshotJson: text("price_snapshot_json"),
  transactionReferenceNormalized: text("transaction_reference_normalized"),
  ...timestamps,
});

export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  itemType: text("item_type").notNull(),
  eventId: text("event_id").references(() => events.id),
  packageId: text("package_id").references(() => packages.id),
  packageVersionId: text("package_version_id").references(() => packageVersions.id),
  eventPriceVersionId: text("event_price_version_id").references(() => eventPriceVersions.id),
  quantity: integer("quantity").notNull().default(1),
  unitPricePaise: integer("unit_price_paise").notNull(),
  lineTotalPaise: integer("line_total_paise"),
  snapshotJson: text("snapshot_json"),
  ...timestamps,
});

export const orderItemEntitlements = sqliteTable("order_item_entitlements", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  orderItemId: text("order_item_id").notNull().references(() => orderItems.id, { onDelete: "cascade" }),
  participantId: text("participant_id").notNull().references(() => participants.id),
  eventId: text("event_id").notNull().references(() => events.id),
  status: text("status").notNull().default("PENDING"),
  confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }),
  revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
  snapshotJson: text("snapshot_json").notNull().default("{}"),
  ...timestamps,
}, (table) => [
  uniqueIndex("order_item_entitlements_item_event_uq").on(table.orderItemId, table.eventId),
]);

export const capacityReservations = sqliteTable("capacity_reservations", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull().references(() => events.id),
  participantId: text("participant_id").notNull().references(() => participants.id),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  seats: integer("seats").notNull().default(1),
  status: text("status").notNull().default("RESERVED"),
  reservedAt: integer("reserved_at", { mode: "timestamp_ms" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  releasedAt: integer("released_at", { mode: "timestamp_ms" }),
  releaseReason: text("release_reason"),
  paymentSubmissionId: text("payment_submission_id"),
  ...timestamps,
}, (table) => [
  uniqueIndex("capacity_reservations_order_event_uq").on(table.orderId, table.eventId),
  index("capacity_reservations_status_expiry_idx").on(table.status, table.expiresAt),
]);

export const registrations = sqliteTable("registrations", {
  id: text("id").primaryKey(),
  participantId: text("participant_id").notNull().references(() => participants.id),
  orderId: text("order_id").references(() => orders.id),
  eventId: text("event_id").notNull().references(() => events.id),
  status: text("status").notNull().default("PENDING"),
  entitlementId: text("entitlement_id").references(() => orderItemEntitlements.id),
  confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }),
  registrationSnapshotJson: text("registration_snapshot_json"),
  ...timestamps,
}, (table) => [
  uniqueIndex("registrations_participant_event_uq").on(table.participantId, table.eventId),
]);

export const paymentSubmissions = sqliteTable("payment_submissions", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull().references(() => orders.id),
  participantId: text("participant_id").references(() => participants.id),
  transactionReferenceRaw: text("transaction_reference_raw"),
  transactionReferenceNormalized: text("transaction_reference_normalized"),
  amountExpectedPaise: integer("amount_expected_paise"),
  amountReportedPaise: integer("amount_reported_paise"),
  paymentDateTime: integer("payment_date_time", { mode: "timestamp_ms" }),
  proofObjectKey: text("proof_object_key"),
  qrAccountId: text("qr_account_id").references(() => qrAccounts.id),
  qrVersionId: text("qr_version_id").references(() => qrVersions.id),
  duplicateReference: integer("duplicate_reference", { mode: "boolean" }).notNull().default(false),
  reviewStatus: text("review_status").notNull().default("PENDING"),
  submittedBy: text("submitted_by").references(() => user.id),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  status: text("status").notNull().default("NOT_SUBMITTED"),
  ...timestamps,
});

export const paymentReviews = sqliteTable("payment_reviews", {
  id: text("id").primaryKey(),
  paymentSubmissionId: text("payment_submission_id").notNull().references(() => paymentSubmissions.id),
  reviewerId: text("reviewer_id").notNull().references(() => user.id),
  decision: text("decision").notNull(),
  note: text("note"),
  amountReceivedPaise: integer("amount_received_paise"),
  verificationResult: text("verification_result").notNull().default("PENDING"),
  verificationPasswordVerified: integer("verification_password_verified", { mode: "boolean" }).notNull().default(false),
  exceptionReason: text("exception_reason"),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }).notNull(),
  ...timestamps,
});

export const paymentReviewClaims = sqliteTable("payment_review_claims", {
  id: text("id").primaryKey(),
  paymentSubmissionId: text("payment_submission_id").notNull().references(() => paymentSubmissions.id),
  claimedBy: text("claimed_by").notNull().references(() => user.id),
  claimedAt: integer("claimed_at", { mode: "timestamp_ms" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("ACTIVE"),
  releasedAt: integer("released_at", { mode: "timestamp_ms" }),
  ...timestamps,
}, (table) => [
  uniqueIndex("payment_review_claims_submission_uq").on(table.paymentSubmissionId),
]);

export const qrAccounts = sqliteTable("qr_accounts", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().unique(),
  displayLabel: text("display_label").notNull(),
  upiId: text("upi_id"),
  accountHolderLabel: text("account_holder_label").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdBy: text("created_by").notNull().references(() => user.id),
  ...timestamps,
});

export const qrVersions = sqliteTable("qr_versions", {
  id: text("id").primaryKey(),
  qrAccountId: text("qr_account_id").notNull().references(() => qrAccounts.id),
  versionNumber: integer("version_number").notNull(),
  r2ObjectKey: text("r2_object_key").notNull(),
  previousVersionId: text("previous_version_id"),
  changedBy: text("changed_by").notNull().references(() => user.id),
  changeReason: text("change_reason"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
}, (table) => [
  uniqueIndex("qr_versions_account_number_uq").on(table.qrAccountId, table.versionNumber),
]);

export const systemSettings = sqliteTable("system_settings", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  valueJson: text("value_json").notNull(),
  updatedBy: text("updated_by").references(() => user.id),
  ...timestamps,
});

export const registrationControl = sqliteTable("registration_control", {
  id: text("id").primaryKey(),
  registrationEnabled: integer("registration_enabled", { mode: "boolean" }).notNull().default(false),
  opensAt: integer("opens_at", { mode: "timestamp_ms" }),
  closesAt: integer("closes_at", { mode: "timestamp_ms" }),
  emergencyClosed: integer("emergency_closed", { mode: "boolean" }).notNull().default(false),
  maintenanceMode: integer("maintenance_mode", { mode: "boolean" }).notNull().default(false),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  closedMessage: text("closed_message"),
  activeFormVersionId: text("active_form_version_id").references(() => registrationFormVersions.id),
  updatedBy: text("updated_by").references(() => user.id),
  ...timestamps,
});

export const paymentVerificationSecuritySettings = sqliteTable("payment_verification_security_settings", {
  id: text("id").primaryKey(),
  passwordHash: text("password_hash").notNull(),
  passwordUpdatedAt: integer("password_updated_at", { mode: "timestamp_ms" }).notNull(),
  passwordUpdatedBy: text("password_updated_by").notNull().references(() => user.id),
  maxIncorrectAttempts: integer("max_incorrect_attempts").notNull().default(5),
  lockoutSeconds: integer("lockout_seconds").notNull().default(900),
  ...timestamps,
});

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").references(() => user.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  changesJson: text("changes_json"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const participantEmailVerifications = sqliteTable("participant_email_verifications", {
  id: text("id").primaryKey(),
  emailNormalized: text("email_normalized").notNull(),
  codeHash: text("code_hash").notNull(),
  purpose: text("purpose").notNull(),
  participantId: text("participant_id").references(() => participants.id),
  attemptCount: integer("attempt_count").notNull().default(0),
  verifiedAt: integer("verified_at", { mode: "timestamp_ms" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const participantAccessTokens = sqliteTable("participant_access_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  participantId: text("participant_id").notNull().references(() => participants.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const paymentVerificationAttempts = sqliteTable("payment_verification_attempts", {
  id: text("id").primaryKey(),
  staffId: text("staff_id").notNull().references(() => user.id),
  paymentSubmissionId: text("payment_submission_id").references(() => paymentSubmissions.id),
  success: integer("success", { mode: "boolean" }).notNull().default(false),
  attemptedAt: integer("attempted_at", { mode: "timestamp_ms" }).notNull(),
});

export const exportLogs = sqliteTable("export_logs", {
  id: text("id").primaryKey(),
  requestedBy: text("requested_by").notNull().references(() => user.id),
  exportType: text("export_type").notNull(),
  filtersJson: text("filters_json"),
  rowCount: integer("row_count"),
  objectKey: text("object_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const emailResponseStates = sqliteTable("email_response_states", {
  id: text("id").primaryKey(),
  participantId: text("participant_id").notNull().references(() => participants.id),
  status: text("status").notNull().default("NOT_SENT"),
  sentAt: integer("sent_at", { mode: "timestamp_ms" }),
  sentBy: text("sent_by").references(() => user.id),
  lastExportAt: integer("last_export_at", { mode: "timestamp_ms" }),
  lastExportBy: text("last_export_by").references(() => user.id),
  ...timestamps,
}, (table) => [
  uniqueIndex("email_response_states_participant_uq").on(table.participantId),
]);

export const responseBatches = sqliteTable("response_batches", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  selectionJson: text("selection_json").notNull().default("[]"),
  participantCount: integer("participant_count").notNull().default(0),
  createdBy: text("created_by").notNull().references(() => user.id),
  exportedAt: integer("exported_at", { mode: "timestamp_ms" }),
  sentAt: integer("sent_at", { mode: "timestamp_ms" }),
  ...timestamps,
});

export const responseBatchItems = sqliteTable("response_batch_items", {
  id: text("id").primaryKey(),
  batchId: text("batch_id").notNull().references(() => responseBatches.id, { onDelete: "cascade" }),
  participantId: text("participant_id").notNull().references(() => participants.id),
  exportedAt: integer("exported_at", { mode: "timestamp_ms" }),
  markedSentAt: integer("marked_sent_at", { mode: "timestamp_ms" }),
  markedSentBy: text("marked_sent_by").references(() => user.id),
  ...timestamps,
}, (table) => [
  uniqueIndex("response_batch_items_uq").on(table.batchId, table.participantId),
]);

export const emailResponseLogs = sqliteTable("email_response_logs", {
  id: text("id").primaryKey(),
  participantId: text("participant_id").notNull().references(() => participants.id),
  batchId: text("batch_id").references(() => responseBatches.id),
  action: text("action").notNull(),
  previousStatus: text("previous_status"),
  nextStatus: text("next_status").notNull(),
  actorId: text("actor_id").references(() => user.id),
  note: text("note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const participantCorrections = sqliteTable("participant_corrections", {
  id: text("id").primaryKey(),
  participantId: text("participant_id").notNull().references(() => participants.id),
  actorId: text("actor_id").notNull().references(() => user.id),
  reason: text("reason").notNull(),
  changesJson: text("changes_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const superuserPaymentResolutions = sqliteTable("superuser_payment_resolutions", {
  id: text("id").primaryKey(),
  paymentSubmissionId: text("payment_submission_id").notNull().references(() => paymentSubmissions.id),
  actorId: text("actor_id").notNull().references(() => user.id),
  decision: text("decision").notNull(),
  amountReceivedPaise: integer("amount_received_paise"),
  reason: text("reason").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});
