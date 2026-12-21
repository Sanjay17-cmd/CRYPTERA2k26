# CRYPTERA 2K26 — PHASE 1: PRODUCTION-READY FOUNDATION

Act as a senior full-stack engineer and software architect. Build Phase 1 of the Cryptera 2K26 event management and registration platform.

This is a real production-intended product, not a demo or disposable prototype. Develop locally first, but ensure the same codebase can be deployed to Cloudflare later without rewriting the application.

Do not merely provide instructions or sample code. Create the actual working project, database, APIs, frontend pages, migrations, tests and documentation.

## 1. TECHNOLOGY STACK

Use the following architecture:

**Frontend**
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide icons
- React Hook Form + Zod

**Backend**
- Cloudflare Workers
- Hono
- TypeScript
- Zod validation

**Database**
- Cloudflare D1 (SQLite)
- Drizzle ORM
- Versioned SQL migrations

**Authentication**
- Better Auth with its official Cloudflare D1 integration.
- Role-based access control.

**File storage**
- Cloudflare R2 for QR images and future payment proof files.

**Development**
- Node.js
- npm workspaces
- Wrangler
- Git

Do not use Supabase, Firebase, PostgreSQL, MySQL, Docker or Redis.

Use compatible stable package versions and verify them against current official documentation. Do not introduce experimental packages unnecessarily.

## 2. PROJECT STRUCTURE

Create a clean monorepo:

cryptera-2026/
- apps/
  - api/                Hono + Cloudflare Workers
  - web/                Next.js frontend
- packages/
  - contracts/          Shared TypeScript and Zod schemas
- docs/
  - DATABASE.md
  - API.md
  - ARCHITECTURE.md
  - LOCAL_SETUP.md
  - SECURITY.md
- .github/
  - copilot-instructions.md
- package.json
- README.md
- .gitignore

Keep the frontend and backend independent.

The frontend must communicate with the backend through APIs. Never place database credentials or backend secrets inside Next.js client-side code.

## 3. LOCAL ENVIRONMENT

The application must run completely locally.

Frontend:
http://localhost:3000

Backend:
http://localhost:8787

Use Wrangler local D1 and local R2 emulation.

Create:
- Local database configuration.
- Database migrations.
- Development seed scripts.
- Example environment files.
- Secure .gitignore.
- Environment validation.

Never deploy or modify a remote Cloudflare database during initial development.

Create separate development, staging and production configurations for future deployment.

Do not hardcode passwords, API keys or account credentials.

## 4. DATABASE DESIGN

Design a normalized, extensible relational database.

Use migrations rather than direct schema modifications.

Create the following tables.

### Authentication and staff

- Better Auth managed authentication tables.
- staff_profiles
- role_permissions
- staff_permission_overrides

Roles:
- SUPERUSER
- ADMIN
- VIEWER

A Superuser can create, deactivate, reactivate and manage staff accounts.

Admins can change their own login passwords.

No public staff registration is allowed.

The first Superuser must be created using a secure local bootstrap procedure, not a hardcoded public account.

### Participants

Create participants with:

- id
- cryptera_id
- full_name
- normalized_email
- mobile_number
- institution_name
- institution_city
- institution_state
- degree_level
- degree_name
- department
- study_year
- graduation_year
- custom_answers_json
- form_version_id
- privacy_consent
- consented_at
- created_at
- updated_at
- status

Requirements:
- Email must be unique after normalization.
- Generate unique Cryptera IDs safely using an atomic sequence.
- Never use MAX(id)+1.
- Do not impose unnecessary uniqueness on mobile numbers or college names.
- Validate all fields on the server.
- Store money as integer paise whenever monetary fields are introduced.

### Dynamic registration form

Create:
- registration_form_versions
- registration_form_fields

Superuser must be able to add additional questions without requiring a database schema change.

Support:
- Text
- Textarea
- Number
- Select
- Checkbox

For each field, support:
- Label
- Unique key
- Required/optional
- Active/inactive
- Options
- Placeholder
- Display order
- Validation rules

Publish new form versions instead of modifying old versions in place.

Keep historical participant responses understandable even after the form changes.

The basic registration form must remain simple. Do not force participants to fill unnecessary information.

Do not collect date of birth, government ID, full residential address or other unnecessary personal information.

### Events

Create:
- event_categories
- events
- event_price_versions

Initial categories:
- Technical
- Non-Technical
- Workshop
- Sports

Categories must be editable and additional categories must be supported.

Event properties:
- Name
- Slug
- Category
- Description
- Rules
- Venue
- Event date
- Start and end time
- Capacity
- Price
- Registration status
- Display order
- Created by
- Updated by
- Created and updated timestamps

Admins and Superuser can:
- Create events.
- Edit events.
- Change prices.
- Change capacity.
- Open or close individual events.
- Archive events.
- Restore archived events.

Never permanently delete an event that is linked to historical registrations or purchases.

Preserve previous prices through price versions.

### Packages

Create:
- packages
- package_versions
- package_version_items

An administrator must be able to create any number of packages.

Examples:
- Tech Pack
- Non-Tech Pack
- Elite Pass
- Custom combinations

Allow combinations of technical, non-technical, workshop and sports events.

Support:
- Package name.
- Description.
- Package price.
- Included events.
- Active/inactive status.
- Version history.
- Created and updated timestamps.

A package must support adding and removing events.

Every new package composition or price must create a new version.

Never allow future price changes to alter old purchases.

Team participation is intentionally excluded from this phase.

### Orders and payment foundation

Create forward-compatible tables:
- orders
- order_items
- registrations
- payment_submissions
- payment_reviews

Implement database-level protection against duplicate transaction references.

Normalize transaction references before saving them and enforce uniqueness with an appropriate unique index. Null references must remain possible for unsubmitted payments.

Create a reusable duplicate-reference detection service and tests.

Do not implement the complete payment submission or verification workflow yet. That belongs to Phase 2.

### QR management

Create:
- qr_accounts
- qr_versions

QR account fields:
- Account ID
- Display label
- UPI ID, where applicable
- Account holder label
- Active status
- Created by
- Created timestamp

QR version fields:
- Version number
- R2 object key
- Previous version reference
- Changed by
- Change reason
- Timestamp
- Active status

Store QR image files in R2, not directly in D1.

Validate uploaded image types and sizes. Do not expose the storage bucket publicly.

Permissions:
- Superuser can create new QR accounts.
- Admin cannot create new QR accounts.
- Both Admin and Superuser can replace QR images belonging to existing accounts.
- Both can view QR change history.
- Superuser can disable or manage QR accounts.

Implement version checking to prevent concurrent administrators from silently overwriting each other's QR changes.

Before saving a replacement, show the previous QR version, last changed time and administrator.

### System settings

Create:
- system_settings
- registration_control
- audit_logs
- export_logs

Settings must be database-driven rather than hardcoded.

Support dynamic configuration for:
- Registration enabled/disabled.
- Registration opening date and time.
- Registration closing date and time.
- Emergency registration closure.
- Maintenance mode.
- Registration timezone.
- Registration closed message.
- Form configuration.
- Configurable permissions.

Use Asia/Kolkata as the default timezone.

Store timestamps consistently in UTC and convert them for display.

The closing time must be enforced by the backend, not only by the frontend.

A change made in Superuser settings must immediately affect new registration requests.

Superuser always has permission to change the registration schedule. Admin may receive that permission through role configuration.

### Payment verification security

Create a separate security setting for the shared payment-verification password.

Requirements:
- Different from Admin login passwords.
- Only Superuser can set or change it.
- Never store plain-text passwords.
- Use a vetted, Cloudflare Workers-compatible password-hashing implementation.
- Never return the hash to the frontend.
- Rate-limit incorrect attempts.
- Record password changes in audit_logs.
- Admin must not be able to retrieve or change this password.

The actual payment verification screen will be implemented in Phase 2.

## 5. AUTHENTICATION AND ACCESS CONTROL

Implement Better Auth with the official D1 integration.

Use secure sessions and password authentication.

Create separate protected routes:

/admin
/su

There must not be visible links to Superuser or Admin login pages from the participant homepage.

However, hiding routes is not security.

Every protected API must verify:
1. Valid authentication.
2. Active staff account.
3. Correct role.
4. Required permission.

Never rely only on frontend conditional rendering.

### Superuser permissions

Superuser can:
- Access everything.
- Create and deactivate Admin accounts.
- Manage roles and permissions.
- Manage all events and packages.
- Add new QR accounts.
- Replace existing QR images.
- Change the shared payment-verification password.
- Change registration dates and settings.
- Manage registration form fields.
- View all audit logs.
- View all participants and exports.

### Admin permissions

Admin can:
- View participant information.
- View reports.
- Download participant CSV.
- Create and manage events.
- Create and manage packages.
- Change event prices.
- Replace existing QR images.
- View QR history.
- View relevant admin activity.
- Change their own login password.

Admin cannot:
- Create QR accounts.
- Change shared verification password.
- Create or deactivate staff accounts.
- Change Superuser credentials.
- Access Superuser-only system settings.
- Override permission restrictions.

### Viewer permissions

Implement a read-only role.

Superuser controls which read-only sections are accessible to Viewer accounts.

## 6. ADMIN FRONTEND

Create a polished, responsive administration dashboard.

The Admin UI is important. The participant test form can remain simple.

Design direction:
- Professional and minimal.
- Subtle Harry Potter-inspired academic atmosphere.
- Deep navy, parchment/cream backgrounds and restrained gold accents.
- Avoid copying other college event websites.
- Use readable tables, cards and simple icons.
- Avoid excessive animation.
- Excellent desktop, tablet and mobile support.

### Admin pages

/admin/login

/admin
Dashboard:
- Total participants.
- Total events.
- Active packages.
- Registration status.
- Recent activity.

/admin/participants

Participant management:
- Search by Cryptera ID.
- Search by name.
- Search by email.
- Filter by institution.
- Filter by degree.
- Filter by department.
- Filter by year of study.
- Pagination.
- Participant details.
- CSV export.

/admin/events

Event management:
- Create.
- Edit.
- Archive.
- Restore.
- Change pricing.
- Change capacity.
- Activate/deactivate.
- Manage categories.

/admin/packages

Package management:
- Create.
- Edit.
- Select events.
- Set discounted prices.
- Show original total versus package price.
- Version history.

/admin/qr

QR management:
- View existing QR accounts.
- Replace QR image.
- View last changed time.
- View changer's identity.
- View previous versions.
- Display a warning before replacement.
- Do not provide an Add New QR Account button.

/admin/activity

Activity tracking:
- Staff member.
- Action.
- Target record.
- Timestamp.
- Relevant change details.

Allow useful filters.

/admin/profile

- Personal information.
- Change login password.
- Logout.

## 7. SUPERUSER FRONTEND

Create a separate, polished Superuser dashboard.

/su/login
/su
/su/staff
/su/settings
/su/registration
/su/form-builder
/su/qr-accounts
/su/security
/su/audit

Features:

### Staff management
- Create Admin users.
- Deactivate/reactivate users.
- Assign permissions.
- View last activity.
- Never reveal existing passwords.

### Registration controls
- Enable/disable registration.
- Set start date and time.
- Set closing date and time.
- Change closing time at any moment.
- Emergency registration closure.
- Display registration status.
- Preview registration form.

### Registration form builder
- Add custom fields.
- Edit labels and options.
- Set required/optional status.
- Reorder fields.
- Publish a new version.
- Preserve previous responses.

### QR account management
- Add new QR accounts.
- Edit account labels and UPI details.
- Replace QR images.
- Enable/disable accounts.
- View full QR version history.

### Security
- Set shared payment-verification password.
- Change it whenever required.
- Show last password change timestamp.
- Never display the actual password or hash.

### Audit history
- View all staff activities.
- Filter by staff, action, target and date.

## 8. SIMPLE PARTICIPANT REGISTRATION TEST PAGE

Create:

/register-test

This is a temporary, minimal frontend used to test the actual registration backend.

It must:
- Load the current registration form configuration from the API.
- Display standard participant fields.
- Display enabled custom fields.
- Validate required fields.
- Show useful error messages.
- Submit to the backend.
- Check registration opening and closing times.
- Prevent duplicate email registrations.
- Display the generated Cryptera ID on success.

Keep it extremely simple and mobile-friendly.

Do not build the full participant homepage yet.

This test registration page must use the same API and database that will later support the final participant website.

Keep test-only bypasses strictly restricted to local development. They must not work in production.

Do not send emails or request payment in Phase 1.

## 9. API ENDPOINTS

Create REST APIs with consistent responses and error handling.

### Public APIs
- GET /api/health
- GET /api/public/registration-settings
- GET /api/public/registration-form
- POST /api/public/test-registration

### Authentication
- /api/auth/*

### Admin APIs
- GET /api/admin/dashboard
- GET /api/admin/participants
- GET /api/admin/participants/:id
- GET /api/admin/participants/export
- GET /api/admin/events
- POST /api/admin/events
- PATCH /api/admin/events/:id
- POST /api/admin/events/:id/archive
- GET /api/admin/packages
- POST /api/admin/packages
- PATCH /api/admin/packages/:id
- GET /api/admin/qr-accounts
- POST /api/admin/qr-accounts/:id/versions
- GET /api/admin/qr-accounts/:id/history
- GET /api/admin/activity
- PATCH /api/admin/registration-settings
- PATCH /api/admin/profile/password

### Superuser APIs
- GET /api/su/dashboard
- GET /api/su/staff
- POST /api/su/staff
- PATCH /api/su/staff/:id
- GET /api/su/settings
- PATCH /api/su/settings
- GET /api/su/registration
- PATCH /api/su/registration
- POST /api/su/qr-accounts
- PATCH /api/su/qr-accounts/:id
- POST /api/su/security/payment-password
- GET /api/su/audit

You may add necessary endpoints, but document all of them.

Do not expose Superuser APIs to Admin accounts.

## 10. DATABASE PERFORMANCE AND MULTI-ADMIN SAFETY

D1 queries must be optimized from the beginning.

Create indexes for:
- Cryptera ID.
- Normalized email.
- Institution name.
- Department.
- Event category and status.
- Package status.
- Participant ID.
- Event ID.
- Transaction reference.
- Payment status.
- Audit actor and timestamp.

Rules:
- Never load all participants by default.
- Pagination: default 50, maximum 100.
- Avoid SELECT * when unnecessary.
- Do not create N+1 queries.
- Use indexes for searches and filters.
- Use D1 batch operations for atomic multi-statement work.
- Use database constraints for unique fields.
- Use optimistic concurrency/version checks for simultaneous edits.
- Never trust cached payment or registration status.
- Redis is not needed in Phase 1.

For the registration ID sequence, use an atomic database operation rather than MAX(id)+1.

Generate a fresh migration for each future schema change. Never destroy existing participant records during updates.

## 11. ACTIVITY LOGGING

Record important actions automatically.

Examples:
- Staff login and failed login attempts.
- Participant registration.
- Event created/edited/archived.
- Package created/edited.
- Price changed.
- QR image replaced.
- QR account created.
- Registration deadline changed.
- Shared password changed.
- Staff activated/deactivated.
- CSV exported.

Each record should contain:
- Actor/staff ID.
- Action.
- Target type.
- Target ID.
- Timestamp.
- Relevant before/after values.
- Request/correlation ID.

Never include passwords, password hashes, tokens or private secrets.

Audit records must be append-only from the application's perspective. No normal Admin or Superuser UI may modify or delete historical audit records.

## 12. CSV EXPORT

Implement working participant CSV export.

Support selected fields and filters.

Example columns:
- Cryptera ID.
- Name.
- Email.
- Mobile.
- Institution.
- Degree.
- Department.
- Study year.
- Registration date.

Protect against CSV formula injection.

Record export activity.

Do not download the entire database to the browser. Database backup and participant CSV reports are separate operations.

## 13. TESTING

Write actual automated tests.

At minimum test:

1. Admin login.
2. Superuser login.
3. Invalid login.
4. Admin cannot access Superuser API.
5. Viewer cannot modify data.
6. Admin can change an existing QR.
7. Admin cannot create a QR account.
8. Superuser can create a QR account.
9. QR history is preserved.
10. Superuser can change verification password.
11. Admin cannot change verification password.
12. Admin can change own login password.
13. Registration is blocked before opening time.
14. Registration is blocked after closing time.
15. New closing date takes effect immediately.
16. Duplicate emails are rejected.
17. Cryptera IDs remain unique during concurrent registration.
18. Duplicate UPI transaction references are rejected.
19. Simultaneous edits do not silently overwrite data.
20. Audit records are created correctly.
21. CSV export contains the selected fields.
22. CSV formula injection is neutralized.

Use local D1 integration tests where possible, not only mocked database tests.

## 14. SECURITY REQUIREMENTS

- Validate all input on the server.
- Use secure session cookies.
- Configure CORS for explicit frontend origins.
- Protect against CSRF where applicable.
- Rate-limit authentication and public registration endpoints.
- Never expose secrets in frontend source code.
- Restrict file uploads.
- Enforce backend permissions on every protected endpoint.
- Use password hashing from a vetted compatible library.
- Keep development credentials in ignored environment files.
- Record sensitive actions.
- Do not allow staff account self-registration.

Provide an optional Turnstile integration point for public registration, but local testing must work without production credentials.

## 15. DOCUMENTATION AND HANDOVER

Create:
- Complete README.
- Beginner-friendly installation guide.
- Local development commands.
- Database schema explanation.
- API endpoint documentation.
- Role/permission matrix.
- Migration instructions.
- Backup and restore instructions.
- Environment variable guide.
- Test execution instructions.
- Deployment preparation guide.

Create a sample local database with dummy participants, events and packages.

Do not put real participant data into development seeds.

## 16. STRICT PHASE 1 BOUNDARIES

Implement everything specified above, but do not start Phase 2 or Phase 3.

Not included yet:
- Real payment submission workflow.
- Actual payment verification and activation.
- Automatic email sending.
- Participant login/dashboard.
- Team registration.
- Full public homepage.
- Production domain deployment.

The payment tables, duplicate-reference protection, QR management and verification-password settings must be ready for Phase 2.

## 17. IMPLEMENTATION METHOD

Work systematically.

1. Inspect the repository.
2. Create the architecture and instruction files.
3. Set up the monorepo.
4. Configure local Cloudflare development.
5. Build the database and migrations.
6. Implement authentication and permissions.
7. Build the public registration test.
8. Build event and package management.
9. Build QR and security settings.
10. Build Admin UI.
11. Build Superuser UI.
12. Implement audit tracking and CSV.
13. Write and run tests.
14. Fix all issues.
15. Update documentation.

Do not produce hundreds of disconnected files without testing.

Build in small working sections, run the relevant checks after each section, and preserve previously working features.

Do not deploy to Cloudflare or execute remote database commands.

Do not claim a feature works unless you have tested it.

At completion, provide:
- Actual project structure.
- Implemented features.
- Database tables and relationships.
- API endpoints.
- Test results.
- Local run commands.
- Remaining Phase 1 limitations.

**Final objective:** Deliver a secure, polished, fully working local Cryptera 2K26 Phase 1 system that can later connect to the participant frontend and be deployed to Cloudflare with minimal changes.