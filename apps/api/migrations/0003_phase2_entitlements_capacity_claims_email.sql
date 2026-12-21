PRAGMA foreign_keys = ON;

ALTER TABLE `events` ADD COLUMN `capacity_limit` integer;
ALTER TABLE `events` ADD COLUMN `capacity_unlimited` integer DEFAULT false NOT NULL;

ALTER TABLE `orders` ADD COLUMN `order_number` text;
ALTER TABLE `orders` ADD COLUMN `idempotency_key` text;
ALTER TABLE `orders` ADD COLUMN `discount_paise` integer DEFAULT 0 NOT NULL;
ALTER TABLE `orders` ADD COLUMN `price_snapshot_json` text;
CREATE UNIQUE INDEX IF NOT EXISTS `orders_order_number_uq` ON `orders` (`order_number`);
CREATE UNIQUE INDEX IF NOT EXISTS `orders_idempotency_key_uq` ON `orders` (`idempotency_key`);
CREATE INDEX IF NOT EXISTS `orders_participant_status_idx` ON `orders` (`participant_id`, `status`);
CREATE INDEX IF NOT EXISTS `orders_created_at_idx` ON `orders` (`created_at`);

ALTER TABLE `order_items` ADD COLUMN `line_total_paise` integer;
ALTER TABLE `order_items` ADD COLUMN `snapshot_json` text;

CREATE TABLE IF NOT EXISTS `order_item_entitlements` (
  `id` text PRIMARY KEY NOT NULL,
  `order_id` text NOT NULL,
  `order_item_id` text NOT NULL,
  `participant_id` text NOT NULL,
  `event_id` text NOT NULL,
  `status` text DEFAULT 'PENDING' NOT NULL,
  `confirmed_at` integer,
  `revoked_at` integer,
  `snapshot_json` text DEFAULT '{}' NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX IF NOT EXISTS `order_item_entitlements_item_event_uq`
  ON `order_item_entitlements` (`order_item_id`, `event_id`);
CREATE INDEX IF NOT EXISTS `order_item_entitlements_order_idx`
  ON `order_item_entitlements` (`order_id`);
CREATE INDEX IF NOT EXISTS `order_item_entitlements_participant_event_idx`
  ON `order_item_entitlements` (`participant_id`, `event_id`);

ALTER TABLE `registrations` ADD COLUMN `entitlement_id` text REFERENCES `order_item_entitlements`(`id`);
ALTER TABLE `registrations` ADD COLUMN `confirmed_at` integer;
CREATE INDEX IF NOT EXISTS `registrations_status_idx` ON `registrations` (`status`);
CREATE INDEX IF NOT EXISTS `registrations_confirmed_at_idx` ON `registrations` (`confirmed_at`);

CREATE TABLE IF NOT EXISTS `capacity_reservations` (
  `id` text PRIMARY KEY NOT NULL,
  `event_id` text NOT NULL,
  `participant_id` text NOT NULL,
  `order_id` text NOT NULL,
  `seats` integer DEFAULT 1 NOT NULL,
  `status` text DEFAULT 'RESERVED' NOT NULL,
  `reserved_at` integer NOT NULL,
  `expires_at` integer NOT NULL,
  `released_at` integer,
  `release_reason` text,
  `payment_submission_id` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS `capacity_reservations_order_event_uq`
  ON `capacity_reservations` (`order_id`, `event_id`);
CREATE INDEX IF NOT EXISTS `capacity_reservations_event_status_idx`
  ON `capacity_reservations` (`event_id`, `status`);
CREATE INDEX IF NOT EXISTS `capacity_reservations_expiry_idx`
  ON `capacity_reservations` (`status`, `expires_at`);

ALTER TABLE `payment_submissions` ADD COLUMN `participant_id` text REFERENCES `participants`(`id`);
ALTER TABLE `payment_submissions` ADD COLUMN `amount_expected_paise` integer;
ALTER TABLE `payment_submissions` ADD COLUMN `amount_reported_paise` integer;
ALTER TABLE `payment_submissions` ADD COLUMN `payment_date_time` integer;
ALTER TABLE `payment_submissions` ADD COLUMN `qr_account_id` text REFERENCES `qr_accounts`(`id`);
ALTER TABLE `payment_submissions` ADD COLUMN `qr_version_id` text REFERENCES `qr_versions`(`id`);
ALTER TABLE `payment_submissions` ADD COLUMN `duplicate_reference` integer DEFAULT false NOT NULL;
ALTER TABLE `payment_submissions` ADD COLUMN `review_status` text DEFAULT 'PENDING' NOT NULL;
CREATE INDEX IF NOT EXISTS `payment_submissions_order_idx` ON `payment_submissions` (`order_id`);
CREATE INDEX IF NOT EXISTS `payment_submissions_status_idx` ON `payment_submissions` (`status`);
CREATE INDEX IF NOT EXISTS `payment_submissions_review_status_idx` ON `payment_submissions` (`review_status`);
CREATE INDEX IF NOT EXISTS `payment_submissions_submitted_at_idx` ON `payment_submissions` (`submitted_at`);

ALTER TABLE `payment_reviews` ADD COLUMN `amount_received_paise` integer;
ALTER TABLE `payment_reviews` ADD COLUMN `verification_result` text DEFAULT 'PENDING' NOT NULL;
ALTER TABLE `payment_reviews` ADD COLUMN `verification_password_verified` integer DEFAULT false NOT NULL;
ALTER TABLE `payment_reviews` ADD COLUMN `exception_reason` text;
CREATE INDEX IF NOT EXISTS `payment_reviews_submission_idx`
  ON `payment_reviews` (`payment_submission_id`);
CREATE INDEX IF NOT EXISTS `payment_reviews_reviewed_at_idx`
  ON `payment_reviews` (`reviewed_at`);

CREATE TABLE IF NOT EXISTS `payment_review_claims` (
  `id` text PRIMARY KEY NOT NULL,
  `payment_submission_id` text NOT NULL,
  `claimed_by` text NOT NULL,
  `claimed_at` integer NOT NULL,
  `expires_at` integer NOT NULL,
  `status` text DEFAULT 'ACTIVE' NOT NULL,
  `released_at` integer,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`payment_submission_id`) REFERENCES `payment_submissions`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`claimed_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX IF NOT EXISTS `payment_review_claims_submission_uq`
  ON `payment_review_claims` (`payment_submission_id`);
CREATE INDEX IF NOT EXISTS `payment_review_claims_claimed_by_idx`
  ON `payment_review_claims` (`claimed_by`);
CREATE INDEX IF NOT EXISTS `payment_review_claims_expiry_idx`
  ON `payment_review_claims` (`status`, `expires_at`);

CREATE TABLE IF NOT EXISTS `email_response_states` (
  `id` text PRIMARY KEY NOT NULL,
  `participant_id` text NOT NULL,
  `status` text DEFAULT 'NOT_SENT' NOT NULL,
  `sent_at` integer,
  `sent_by` text,
  `last_export_at` integer,
  `last_export_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`sent_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`last_export_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX IF NOT EXISTS `email_response_states_participant_uq`
  ON `email_response_states` (`participant_id`);
CREATE INDEX IF NOT EXISTS `email_response_states_status_idx`
  ON `email_response_states` (`status`);

CREATE TABLE IF NOT EXISTS `response_batches` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `selection_json` text DEFAULT '[]' NOT NULL,
  `participant_count` integer DEFAULT 0 NOT NULL,
  `created_by` text NOT NULL,
  `exported_at` integer,
  `sent_at` integer,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE INDEX IF NOT EXISTS `response_batches_created_at_idx`
  ON `response_batches` (`created_at`);

CREATE TABLE IF NOT EXISTS `response_batch_items` (
  `id` text PRIMARY KEY NOT NULL,
  `batch_id` text NOT NULL,
  `participant_id` text NOT NULL,
  `exported_at` integer,
  `marked_sent_at` integer,
  `marked_sent_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`batch_id`) REFERENCES `response_batches`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`marked_sent_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX IF NOT EXISTS `response_batch_items_uq`
  ON `response_batch_items` (`batch_id`, `participant_id`);
CREATE INDEX IF NOT EXISTS `response_batch_items_participant_idx`
  ON `response_batch_items` (`participant_id`);

CREATE TABLE IF NOT EXISTS `email_response_logs` (
  `id` text PRIMARY KEY NOT NULL,
  `participant_id` text NOT NULL,
  `batch_id` text,
  `action` text NOT NULL,
  `previous_status` text,
  `next_status` text NOT NULL,
  `actor_id` text,
  `note` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`batch_id`) REFERENCES `response_batches`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE INDEX IF NOT EXISTS `email_response_logs_participant_idx`
  ON `email_response_logs` (`participant_id`);
CREATE INDEX IF NOT EXISTS `email_response_logs_created_at_idx`
  ON `email_response_logs` (`created_at`);
