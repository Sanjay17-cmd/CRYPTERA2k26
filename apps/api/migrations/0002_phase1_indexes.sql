CREATE INDEX IF NOT EXISTS `participants_institution_name_idx`
  ON `participants` (`institution_name`);
CREATE INDEX IF NOT EXISTS `participants_department_idx`
  ON `participants` (`department`);
CREATE INDEX IF NOT EXISTS `participants_created_at_idx`
  ON `participants` (`created_at`);
CREATE INDEX IF NOT EXISTS `events_category_status_idx`
  ON `events` (`category_id`, `registration_status`);
CREATE INDEX IF NOT EXISTS `events_archived_idx`
  ON `events` (`archived`);
CREATE INDEX IF NOT EXISTS `packages_active_idx`
  ON `packages` (`active`);
CREATE INDEX IF NOT EXISTS `audit_logs_created_at_idx`
  ON `audit_logs` (`created_at`);
CREATE INDEX IF NOT EXISTS `audit_logs_actor_idx`
  ON `audit_logs` (`actor_id`);
