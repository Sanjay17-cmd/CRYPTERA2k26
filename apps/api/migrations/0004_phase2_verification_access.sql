PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS `participant_email_verifications` (
  `id` text PRIMARY KEY NOT NULL,
  `email_normalized` text NOT NULL,
  `code_hash` text NOT NULL,
  `purpose` text NOT NULL,
  `participant_id` text,
  `attempt_count` integer DEFAULT 0 NOT NULL,
  `verified_at` integer,
  `expires_at` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE INDEX IF NOT EXISTS `participant_email_verifications_email_idx`
  ON `participant_email_verifications` (`email_normalized`, `expires_at`);

CREATE TABLE IF NOT EXISTS `participant_access_tokens` (
  `token_hash` text PRIMARY KEY NOT NULL,
  `participant_id` text NOT NULL,
  `expires_at` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE INDEX IF NOT EXISTS `participant_access_tokens_participant_idx`
  ON `participant_access_tokens` (`participant_id`);

CREATE TABLE IF NOT EXISTS `payment_verification_attempts` (
  `id` text PRIMARY KEY NOT NULL,
  `staff_id` text NOT NULL,
  `payment_submission_id` text,
  `success` integer DEFAULT 0 NOT NULL,
  `attempted_at` integer NOT NULL,
  FOREIGN KEY (`staff_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`payment_submission_id`) REFERENCES `payment_submissions`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE INDEX IF NOT EXISTS `payment_verification_attempts_staff_idx`
  ON `payment_verification_attempts` (`staff_id`, `attempted_at`);

CREATE UNIQUE INDEX IF NOT EXISTS `payment_submissions_normalized_reference_uq`
  ON `payment_submissions` (`transaction_reference_normalized`)
  WHERE `transaction_reference_normalized` IS NOT NULL;

