PRAGMA foreign_keys = ON;

-- Align the Drizzle definition with the existing non-unique migration index.
DROP INDEX IF EXISTS `capacity_reservations_status_expiry_idx`;
CREATE INDEX IF NOT EXISTS `capacity_reservations_expiry_idx`
  ON `capacity_reservations` (`status`, `expires_at`);
