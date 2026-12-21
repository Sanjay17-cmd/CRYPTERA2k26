PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS `participant_corrections` (
  `id` text PRIMARY KEY NOT NULL,
  `participant_id` text NOT NULL,
  `actor_id` text NOT NULL,
  `reason` text NOT NULL,
  `changes_json` text NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX IF NOT EXISTS `participant_corrections_participant_idx`
  ON `participant_corrections` (`participant_id`, `created_at`);

CREATE TABLE IF NOT EXISTS `superuser_payment_resolutions` (
  `id` text PRIMARY KEY NOT NULL,
  `payment_submission_id` text NOT NULL,
  `actor_id` text NOT NULL,
  `decision` text NOT NULL,
  `amount_received_paise` integer,
  `reason` text NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`payment_submission_id`) REFERENCES `payment_submissions`(`id`) ON UPDATE no action ON DELETE no action,
  FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX IF NOT EXISTS `superuser_payment_resolutions_payment_idx`
  ON `superuser_payment_resolutions` (`payment_submission_id`, `created_at`);

CREATE UNIQUE INDEX IF NOT EXISTS `payment_reviews_verified_submission_uq`
  ON `payment_reviews` (`payment_submission_id`)
  WHERE `decision` = 'VERIFIED';

CREATE INDEX IF NOT EXISTS `participants_college_degree_idx`
  ON `participants` (`institution_name`, `degree_name`);
CREATE INDEX IF NOT EXISTS `participants_department_year_idx`
  ON `participants` (`department`, `study_year`);
CREATE INDEX IF NOT EXISTS `participants_created_at_idx`
  ON `participants` (`created_at`);
