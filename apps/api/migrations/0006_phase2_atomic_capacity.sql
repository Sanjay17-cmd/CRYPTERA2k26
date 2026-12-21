PRAGMA foreign_keys = ON;

CREATE TRIGGER IF NOT EXISTS `capacity_reservations_limit`
BEFORE INSERT ON `capacity_reservations`
FOR EACH ROW
WHEN NEW.status = 'RESERVED'
AND EXISTS (
  SELECT 1
  FROM `events`
  WHERE id = NEW.event_id
    AND capacity_unlimited = 0
    AND capacity_limit IS NOT NULL
)
AND (
  (SELECT COUNT(*) FROM `registrations`
   WHERE event_id = NEW.event_id AND status = 'CONFIRMED')
  +
  (SELECT COUNT(*) FROM `capacity_reservations`
   WHERE event_id = NEW.event_id
     AND status = 'RESERVED'
     AND expires_at > NEW.reserved_at)
  >=
  (SELECT capacity_limit FROM `events` WHERE id = NEW.event_id)
)
BEGIN
  SELECT RAISE(ABORT, 'CAPACITY_UNAVAILABLE');
END;
