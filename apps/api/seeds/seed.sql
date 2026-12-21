INSERT OR IGNORE INTO event_categories
  (id, name, slug, display_order, active, created_at, updated_at)
VALUES
  ('category-technical', 'Technical', 'technical', 10, 1, unixepoch() * 1000, unixepoch() * 1000),
  ('category-non-technical', 'Non-Technical', 'non-technical', 20, 1, unixepoch() * 1000, unixepoch() * 1000),
  ('category-workshop', 'Workshop', 'workshop', 30, 1, unixepoch() * 1000, unixepoch() * 1000),
  ('category-sports', 'Sports', 'sports', 40, 1, unixepoch() * 1000, unixepoch() * 1000);

INSERT OR IGNORE INTO registration_control
  (id, registration_enabled, emergency_closed, maintenance_mode, timezone, closed_message,
   created_at, updated_at)
VALUES
  ('registration-control-main', 0, 0, 0, 'Asia/Kolkata',
   'Registration is currently closed.', unixepoch() * 1000, unixepoch() * 1000);

INSERT OR IGNORE INTO cryptera_id_sequences (prefix, next_value)
VALUES ('CRYP', 1);

INSERT OR IGNORE INTO registration_form_versions
  (id, version_number, status, published_at, created_at, updated_at)
VALUES
  ('00000000-0000-4000-8000-000000000001', 1, 'PUBLISHED', unixepoch() * 1000,
   unixepoch() * 1000, unixepoch() * 1000);

UPDATE registration_control
SET active_form_version_id = '00000000-0000-4000-8000-000000000001',
    registration_enabled = 1,
    opens_at = NULL,
    closes_at = NULL,
    emergency_closed = 0,
    maintenance_mode = 0,
    timezone = 'Asia/Kolkata',
    closed_message = 'Registration is currently closed.',
    updated_at = unixepoch() * 1000
WHERE id = 'registration-control-main';

INSERT OR IGNORE INTO role_permissions
  (id, role, permission_key, enabled, created_at, updated_at)
VALUES
  ('perm-admin-dashboard', 'ADMIN', 'admin.dashboard', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-participants-view', 'ADMIN', 'participants.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-participants-export', 'ADMIN', 'participants.export', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-events-view', 'ADMIN', 'events.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-events-manage', 'ADMIN', 'events.manage', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-packages-view', 'ADMIN', 'packages.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-packages-manage', 'ADMIN', 'packages.manage', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-qr-view', 'ADMIN', 'qr.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-qr-manage', 'ADMIN', 'qr.manage', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-qr-history', 'ADMIN', 'qr.history', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-audit-view', 'ADMIN', 'audit.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-registration-settings', 'ADMIN', 'registration.settings', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-payments-view', 'ADMIN', 'payments.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-payments-review', 'ADMIN', 'payments.review', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-payments-verify', 'ADMIN', 'payments.verify', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-email-view', 'ADMIN', 'email.responses.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-admin-email-manage', 'ADMIN', 'email.responses.manage', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-viewer-participants-view', 'VIEWER', 'participants.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-viewer-events-view', 'VIEWER', 'events.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-viewer-packages-view', 'VIEWER', 'packages.view', 1, unixepoch() * 1000, unixepoch() * 1000),
  ('perm-viewer-qr-view', 'VIEWER', 'qr.view', 1, unixepoch() * 1000, unixepoch() * 1000);
