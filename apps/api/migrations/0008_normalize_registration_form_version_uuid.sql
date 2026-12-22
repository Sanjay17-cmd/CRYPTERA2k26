PRAGMA foreign_keys = OFF;

UPDATE registration_control
SET active_form_version_id = NULL,
    updated_at = unixepoch() * 1000
WHERE id = 'registration-control-main'
  AND active_form_version_id = 'form-version-1';

UPDATE registration_form_fields
SET form_version_id = '00000000-0000-4000-8000-000000000001',
    updated_at = unixepoch() * 1000
WHERE form_version_id = 'form-version-1';

UPDATE participants
SET form_version_id = '00000000-0000-4000-8000-000000000001',
    updated_at = unixepoch() * 1000
WHERE form_version_id = 'form-version-1';

UPDATE registration_form_versions
SET id = '00000000-0000-4000-8000-000000000001',
    updated_at = unixepoch() * 1000
WHERE id = 'form-version-1'
  AND NOT EXISTS (
    SELECT 1
    FROM registration_form_versions existing
    WHERE existing.id = '00000000-0000-4000-8000-000000000001'
  );

UPDATE registration_control
SET active_form_version_id = '00000000-0000-4000-8000-000000000001',
    updated_at = unixepoch() * 1000
WHERE id = 'registration-control-main'
  AND (
    active_form_version_id IS NULL
    OR active_form_version_id = 'form-version-1'
  );

DELETE FROM registration_form_versions
WHERE id = 'form-version-1'
  AND EXISTS (
    SELECT 1
    FROM registration_form_versions existing
    WHERE existing.id = '00000000-0000-4000-8000-000000000001'
  );

PRAGMA foreign_keys = ON;
