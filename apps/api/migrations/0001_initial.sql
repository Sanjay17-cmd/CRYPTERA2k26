PRAGMA foreign_keys = ON;

CREATE TABLE `user` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `email` text NOT NULL,
  `email_verified` integer DEFAULT false NOT NULL,
  `image` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  `role` text DEFAULT 'VIEWER' NOT NULL,
  `banned` integer DEFAULT false NOT NULL,
  `ban_reason` text,
  `ban_expires` integer
);
CREATE UNIQUE INDEX `user_email_uq` ON `user` (`email`);

CREATE TABLE `session` (
  `id` text PRIMARY KEY NOT NULL,
  `expires_at` integer NOT NULL,
  `token` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  `ip_address` text,
  `user_agent` text,
  `user_id` text NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX `session_token_uq` ON `session` (`token`);

CREATE TABLE `account` (
  `id` text PRIMARY KEY NOT NULL,
  `account_id` text NOT NULL,
  `provider_id` text NOT NULL,
  `user_id` text NOT NULL,
  `access_token` text,
  `refresh_token` text,
  `id_token` text,
  `access_token_expires_at` integer,
  `refresh_token_expires_at` integer,
  `scope` text,
  `password` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX `account_provider_account_uq` ON `account` (`provider_id`, `account_id`);

CREATE TABLE `verification` (
  `id` text PRIMARY KEY NOT NULL,
  `identifier` text NOT NULL,
  `value` text NOT NULL,
  `expires_at` integer NOT NULL,
  `created_at` integer,
  `updated_at` integer
);

CREATE TABLE `staff_profiles` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL UNIQUE,
  `role` text NOT NULL,
  `display_name` text NOT NULL,
  `active` integer DEFAULT true NOT NULL,
  `created_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `role_permissions` (
  `id` text PRIMARY KEY NOT NULL,
  `role` text NOT NULL,
  `permission_key` text NOT NULL,
  `enabled` integer DEFAULT true NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
CREATE UNIQUE INDEX `role_permissions_role_key_uq` ON `role_permissions` (`role`, `permission_key`);

CREATE TABLE `staff_permission_overrides` (
  `id` text PRIMARY KEY NOT NULL,
  `staff_profile_id` text NOT NULL,
  `permission_key` text NOT NULL,
  `enabled` integer NOT NULL,
  `granted_by` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`staff_profile_id`) REFERENCES `staff_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`granted_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `staff_permission_overrides_profile_key_uq` ON `staff_permission_overrides` (`staff_profile_id`, `permission_key`);

CREATE TABLE `cryptera_id_sequences` (
  `prefix` text PRIMARY KEY NOT NULL,
  `next_value` integer NOT NULL
);

CREATE TABLE `registration_form_versions` (
  `id` text PRIMARY KEY NOT NULL,
  `version_number` integer NOT NULL,
  `status` text DEFAULT 'DRAFT' NOT NULL,
  `published_at` integer,
  `published_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`published_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `registration_form_versions_number_uq` ON `registration_form_versions` (`version_number`);

CREATE TABLE `registration_form_fields` (
  `id` text PRIMARY KEY NOT NULL,
  `form_version_id` text NOT NULL,
  `field_key` text NOT NULL,
  `label` text NOT NULL,
  `field_type` text NOT NULL,
  `required` integer DEFAULT false NOT NULL,
  `active` integer DEFAULT true NOT NULL,
  `options_json` text,
  `placeholder` text,
  `display_order` integer DEFAULT 0 NOT NULL,
  `validation_rules_json` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`form_version_id`) REFERENCES `registration_form_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX `registration_form_fields_version_key_uq` ON `registration_form_fields` (`form_version_id`, `field_key`);

CREATE TABLE `participants` (
  `id` text PRIMARY KEY NOT NULL,
  `cryptera_id` text NOT NULL,
  `full_name` text NOT NULL,
  `normalized_email` text NOT NULL,
  `mobile_number` text NOT NULL,
  `institution_name` text NOT NULL,
  `institution_city` text NOT NULL,
  `institution_state` text NOT NULL,
  `degree_level` text NOT NULL,
  `degree_name` text NOT NULL,
  `department` text NOT NULL,
  `study_year` text NOT NULL,
  `graduation_year` integer NOT NULL,
  `custom_answers_json` text DEFAULT '{}' NOT NULL,
  `form_version_id` text NOT NULL,
  `privacy_consent` integer NOT NULL,
  `consented_at` integer NOT NULL,
  `status` text DEFAULT 'ACTIVE' NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`form_version_id`) REFERENCES `registration_form_versions`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `participants_cryptera_id_uq` ON `participants` (`cryptera_id`);
CREATE UNIQUE INDEX `participants_normalized_email_uq` ON `participants` (`normalized_email`);

CREATE TABLE `event_categories` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `display_order` integer DEFAULT 0 NOT NULL,
  `active` integer DEFAULT true NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);
CREATE UNIQUE INDEX `event_categories_name_uq` ON `event_categories` (`name`);
CREATE UNIQUE INDEX `event_categories_slug_uq` ON `event_categories` (`slug`);

CREATE TABLE `events` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `category_id` text NOT NULL,
  `description` text,
  `rules` text,
  `venue` text,
  `event_date` text,
  `start_time` text,
  `end_time` text,
  `capacity` integer NOT NULL,
  `registration_status` text DEFAULT 'CLOSED' NOT NULL,
  `archived` integer DEFAULT false NOT NULL,
  `display_order` integer DEFAULT 0 NOT NULL,
  `created_by` text NOT NULL,
  `updated_by` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`category_id`) REFERENCES `event_categories`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `events_slug_uq` ON `events` (`slug`);

CREATE TABLE `event_price_versions` (
  `id` text PRIMARY KEY NOT NULL,
  `event_id` text NOT NULL,
  `version_number` integer NOT NULL,
  `price_paise` integer NOT NULL,
  `effective_at` integer NOT NULL,
  `changed_by` text NOT NULL,
  `reason` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`changed_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `event_price_versions_event_number_uq` ON `event_price_versions` (`event_id`, `version_number`);

CREATE TABLE `packages` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `description` text,
  `active` integer DEFAULT true NOT NULL,
  `created_by` text NOT NULL,
  `updated_by` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `packages_slug_uq` ON `packages` (`slug`);

CREATE TABLE `package_versions` (
  `id` text PRIMARY KEY NOT NULL,
  `package_id` text NOT NULL,
  `version_number` integer NOT NULL,
  `price_paise` integer NOT NULL,
  `effective_at` integer NOT NULL,
  `changed_by` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`changed_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `package_versions_package_number_uq` ON `package_versions` (`package_id`, `version_number`);

CREATE TABLE `package_version_items` (
  `id` text PRIMARY KEY NOT NULL,
  `package_version_id` text NOT NULL,
  `event_id` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`package_version_id`) REFERENCES `package_versions`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `package_version_items_uq` ON `package_version_items` (`package_version_id`, `event_id`);

CREATE TABLE `orders` (
  `id` text PRIMARY KEY NOT NULL,
  `participant_id` text NOT NULL,
  `status` text DEFAULT 'DRAFT' NOT NULL,
  `subtotal_paise` integer NOT NULL,
  `total_paise` integer NOT NULL,
  `currency` text DEFAULT 'INR' NOT NULL,
  `transaction_reference_normalized` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `orders_transaction_reference_uq`
  ON `orders` (`transaction_reference_normalized`)
  WHERE `transaction_reference_normalized` IS NOT NULL;

CREATE TABLE `order_items` (
  `id` text PRIMARY KEY NOT NULL,
  `order_id` text NOT NULL,
  `item_type` text NOT NULL,
  `event_id` text,
  `package_id` text,
  `package_version_id` text,
  `event_price_version_id` text,
  `quantity` integer DEFAULT 1 NOT NULL,
  `unit_price_paise` integer NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`package_version_id`) REFERENCES `package_versions`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`event_price_version_id`) REFERENCES `event_price_versions`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `registrations` (
  `id` text PRIMARY KEY NOT NULL,
  `participant_id` text NOT NULL,
  `order_id` text,
  `event_id` text NOT NULL,
  `status` text DEFAULT 'PENDING' NOT NULL,
  `registration_snapshot_json` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `registrations_participant_event_uq` ON `registrations` (`participant_id`, `event_id`);

CREATE TABLE `payment_submissions` (
  `id` text PRIMARY KEY NOT NULL,
  `order_id` text NOT NULL,
  `transaction_reference_raw` text,
  `transaction_reference_normalized` text,
  `proof_object_key` text,
  `submitted_by` text,
  `submitted_at` integer,
  `status` text DEFAULT 'NOT_SUBMITTED' NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`submitted_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `payment_submissions_transaction_reference_uq`
  ON `payment_submissions` (`transaction_reference_normalized`)
  WHERE `transaction_reference_normalized` IS NOT NULL;

CREATE TABLE `payment_reviews` (
  `id` text PRIMARY KEY NOT NULL,
  `payment_submission_id` text NOT NULL,
  `reviewer_id` text NOT NULL,
  `decision` text NOT NULL,
  `note` text,
  `reviewed_at` integer NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`payment_submission_id`) REFERENCES `payment_submissions`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`reviewer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `qr_accounts` (
  `id` text PRIMARY KEY NOT NULL,
  `account_id` text NOT NULL,
  `display_label` text NOT NULL,
  `upi_id` text,
  `account_holder_label` text NOT NULL,
  `active` integer DEFAULT true NOT NULL,
  `created_by` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `qr_accounts_account_id_uq` ON `qr_accounts` (`account_id`);

CREATE TABLE `qr_versions` (
  `id` text PRIMARY KEY NOT NULL,
  `qr_account_id` text NOT NULL,
  `version_number` integer NOT NULL,
  `r2_object_key` text NOT NULL,
  `previous_version_id` text,
  `changed_by` text NOT NULL,
  `change_reason` text,
  `active` integer DEFAULT true NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`qr_account_id`) REFERENCES `qr_accounts`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`previous_version_id`) REFERENCES `qr_versions`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`changed_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `qr_versions_account_number_uq` ON `qr_versions` (`qr_account_id`, `version_number`);

CREATE TABLE `system_settings` (
  `id` text PRIMARY KEY NOT NULL,
  `key` text NOT NULL,
  `value_json` text NOT NULL,
  `updated_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE UNIQUE INDEX `system_settings_key_uq` ON `system_settings` (`key`);

CREATE TABLE `registration_control` (
  `id` text PRIMARY KEY NOT NULL,
  `registration_enabled` integer DEFAULT false NOT NULL,
  `opens_at` integer,
  `closes_at` integer,
  `emergency_closed` integer DEFAULT false NOT NULL,
  `maintenance_mode` integer DEFAULT false NOT NULL,
  `timezone` text DEFAULT 'Asia/Kolkata' NOT NULL,
  `closed_message` text,
  `active_form_version_id` text,
  `updated_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`active_form_version_id`) REFERENCES `registration_form_versions`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `payment_verification_security_settings` (
  `id` text PRIMARY KEY NOT NULL,
  `password_hash` text NOT NULL,
  `password_updated_at` integer NOT NULL,
  `password_updated_by` text NOT NULL,
  `max_incorrect_attempts` integer DEFAULT 5 NOT NULL,
  `lockout_seconds` integer DEFAULT 900 NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`password_updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `audit_logs` (
  `id` text PRIMARY KEY NOT NULL,
  `actor_id` text,
  `action` text NOT NULL,
  `entity_type` text NOT NULL,
  `entity_id` text,
  `changes_json` text,
  `ip_address` text,
  `user_agent` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `export_logs` (
  `id` text PRIMARY KEY NOT NULL,
  `requested_by` text NOT NULL,
  `export_type` text NOT NULL,
  `filters_json` text,
  `row_count` integer,
  `object_key` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`requested_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
