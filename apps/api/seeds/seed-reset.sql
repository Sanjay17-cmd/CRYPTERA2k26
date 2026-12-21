PRAGMA foreign_keys = ON;

-- Development reset only: removes records created by seeds and test-prefixed records.
-- This script never drops tables or the database.
BEGIN TRANSACTION;

DELETE FROM payment_review_claims
 WHERE payment_submission_id IN (
   SELECT id FROM payment_submissions WHERE id LIKE 'local-test-%'
 );
DELETE FROM payment_submissions WHERE id LIKE 'local-test-%';
DELETE FROM capacity_reservations WHERE id LIKE 'local-test-%';
DELETE FROM registrations WHERE id LIKE 'local-test-%';
DELETE FROM order_item_entitlements WHERE id LIKE 'local-test-%';
DELETE FROM order_items WHERE id LIKE 'local-test-%';
DELETE FROM orders WHERE id LIKE 'local-test-%';
DELETE FROM participant_access_tokens
 WHERE participant_id LIKE 'local-test-%';
DELETE FROM participant_email_verifications
 WHERE participant_id LIKE 'local-test-%';
DELETE FROM participants WHERE id LIKE 'local-test-%';

DELETE FROM package_version_items
 WHERE package_version_id IN (
   SELECT id FROM package_versions WHERE package_id LIKE 'local-test-%'
 );
DELETE FROM package_versions WHERE package_id LIKE 'local-test-%';
DELETE FROM packages WHERE id LIKE 'local-test-%';
DELETE FROM event_price_versions WHERE event_id LIKE 'local-test-%';
DELETE FROM events WHERE id LIKE 'local-test-%';

DELETE FROM qr_versions WHERE qr_account_id LIKE 'local-test-%';
DELETE FROM qr_accounts WHERE id LIKE 'local-test-%';

UPDATE cryptera_id_sequences SET next_value = 1 WHERE prefix = 'CRYP';

COMMIT;
