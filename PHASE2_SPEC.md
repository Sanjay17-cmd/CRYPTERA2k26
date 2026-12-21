# CRYPTERA 2K26 — PHASE 2
# PARTICIPANT REGISTRATION, EVENT PURCHASES AND MANUAL PAYMENT MANAGEMENT

Act as a senior full-stack engineer working on the existing Cryptera 2K26 application.

Phase 1 has established the project architecture, local Cloudflare D1 database, authentication, Admin and Superuser dashboards, event management, package management, QR management and registration configuration.

Your task is to extend the EXISTING application into a functional event registration and manual payment management platform.

This is a real production-intended product.

Do not rebuild Phase 1. Inspect the existing repository and implement Phase 2 on top of it.

IMPORTANT: The final event list, package combinations, college questions and team participation requirements are not yet finalized. Design the system to accommodate these changes later without requiring a complete rewrite.

---

# 1. TECHNOLOGY AND ARCHITECTURE

Preserve the existing Phase 1 stack.

- Frontend: Next.js + TypeScript
- Styling: Tailwind CSS + shadcn/ui
- Backend: Hono + Cloudflare Workers
- Database: Cloudflare D1
- ORM: Drizzle ORM
- Authentication: Better Auth
- File storage: Cloudflare R2
- Local development: Wrangler
- Validation: Zod
- API communication: REST

Do not introduce:
- Supabase
- Firebase
- PostgreSQL
- MySQL
- Docker
- Redis
- Payment gateway integrations

Use the existing project structure and dependencies wherever possible.

Do not install alternative libraries unnecessarily.

# 2. IMPORTANT DATABASE CHANGE POLICY

The final event requirements and team participation structure are not yet available.

Therefore:

1. Inspect the actual Phase 1 database schema.
2. Reuse existing tables wherever possible.
3. Create new Drizzle migrations for schema changes.
4. Never delete and recreate the database.
5. Never drop existing participant records.
6. Never modify old payment or order history destructively.
7. Add versioning where pricing and package composition can change.
8. Use dynamic event and package data instead of hardcoded frontend arrays.
9. Keep participant profile fields configurable.
10. Document all schema changes.

If the existing Phase 1 schema is insufficient, change it through safe migrations.

Data preservation is more important than avoiding additional tables or database operations.

Do not prematurely implement team registrations. Team participation will be added in a future phase once its exact rules are known.

# 3. PARTICIPANT REGISTRATION

Implement a working participant registration process.

Create a minimal but professional participant interface.

Routes:

- /register
- /register-test
- /my-registration
- /events
- /checkout
- /payment
- /registration-success

The participant interface must be:
- Mobile-first.
- Fast on low-end Android devices.
- Responsive on iPhones.
- Minimal in design.
- Easy to operate.
- Free of unnecessary animation.

The main event homepage design is not part of this phase.

The purpose is to test the actual registration and payment workflow.

## Participant registration fields

Use the existing participant and dynamic form tables from Phase 1.

Standard fields:

- Full name
- Email
- Mobile number
- College/institution name
- College city
- State
- Degree level
- Degree/course
- Department/branch
- Current academic year
- Expected graduation year (optional)
- Privacy consent

Use reasonable validation.

Tamil Nadu should be the default state, but participants from other states must be supported.

Do not force unnecessary information.

Do not collect government ID, date of birth or complete home address.

Allow Superuser-configured custom questions.

Do not hardcode the previous year's Google Form fields.

## Registration flow

1. Participant opens registration.
2. Participant provides email.
3. Email verification is performed where enabled.
4. Participant completes their profile.
5. Backend creates a unique Cryptera ID.
6. Participant receives the Cryptera ID on screen.
7. Participant can access the registration process and browse events.

For local development, implement a safe development-only email verification adapter.

Do not expose real OTP secrets in public API responses.

Production email verification must use an actual configured delivery provider.

Do not automatically send registration-success or payment-confirmation response emails in this phase.

Provide a secure way for returning participants to access their records through email verification. Do not expose participant information through unauthenticated Cryptera ID lookups.

# 4. PARTICIPANT EVENT CATALOGUE

Implement a completely database-driven event catalogue.

Events must be fetched from the Worker API.

Do not hardcode event lists.

Support these initial categories:

- Technical
- Non-Technical
- Workshops
- Sports

Allow future categories.

Each event should display:

- Event name
- Category
- Description
- Registration fee
- Event date
- Event location
- Registration availability
- Available seats, if applicable
- Event status

Participants should be able to:
- Browse events.
- Search events.
- Filter by category.
- View event details.
- Select events.
- Add selections to their order.

Respect registration opening and closing times.

Respect individual event registration availability.

If an event is archived or closed, prevent new purchases.

# 5. PACKAGE AND E-COMMERCE SYSTEM

Implement complete event-package purchasing.

Participants can purchase:

- Individual events.
- Technical packages.
- Non-technical packages.
- Elite passes.
- Future custom packages.

Package content must come from D1.

Example:

Hackathon: ₹300
Debugging: ₹150
Quiz: ₹100

Tech Pack: ₹350

The example is illustrative only.

The backend must calculate all prices.

Never trust amounts sent from the browser.

Implement:
- Package selection.
- Individual event selection.
- Package discounts.
- Order summaries.
- Price snapshots.
- Package-content snapshots.
- Duplicate event entitlement detection.

If a participant selects a package and an individual event already included in that package, prevent duplicate purchases and clearly explain the issue.

Do not silently charge for the same event twice.

Changing the future package price or included events must never modify an already-created order.

# 6. ORDER MANAGEMENT

Implement:

- orders
- order_items
- order_item_entitlements
- registrations
- payment_submissions
- payment_reviews

Reuse existing tables and alter them through migrations if necessary.

Each order must contain:

- Unique order ID.
- Participant ID.
- Order number.
- Order creation time.
- Purchased items.
- Individual event prices.
- Package prices.
- Discount amount.
- Final payable amount.
- Order status.
- Price snapshot.
- Creation timestamp.

All monetary values must be stored as integer paise.

Example:
₹350 = 35000 paise.

Never use floating-point arithmetic for payments.

Order status should support:

- PENDING
- PAYMENT_SUBMITTED
- UNDER_REVIEW
- CONFIRMED
- REJECTED
- EXPIRED
- CANCELLED

Make transitions controlled by backend logic.

Implement idempotency so repeated button clicks or network retries cannot accidentally create duplicate orders.

# 7. EVENT CAPACITY MANAGEMENT

Implement capacity control.

Event capacity must be configurable by Admin and Superuser.

Requirements:

- Never oversell available seats.
- Count confirmed and valid reserved seats.
- Reserve seats safely for pending purchases.
- Support configurable reservation expiry.
- Keep seats reserved while a valid payment review is pending.
- Release expired unpaid reservations.
- Recheck capacity before confirming payment.
- Handle simultaneous purchases safely.

The default reservation duration should be configurable in Superuser settings.

If payment arrives after a reservation has expired, place the case into manual review instead of automatically confirming it.

Do not assume that the final seat limits are already known.

Support unlimited capacity when an event has no specified seat limit.

Create a useful capacity status in the Admin dashboard.

# 8. MANUAL UPI PAYMENT SYSTEM

Implement the actual manual UPI QR payment process.

Do not integrate Razorpay, Cashfree, Stripe or another payment gateway.

Use the existing QR management system from Phase 1.

## Payment process

1. Participant selects events/packages.
2. Backend calculates the final payable amount.
3. Backend creates an order.
4. Participant sees the currently active payment QR.
5. Participant pays through their UPI application.
6. Participant enters transaction reference/UTR.
7. Participant enters the amount paid.
8. Participant enters payment date/time.
9. Optional payment screenshot can be uploaded to R2.
10. Backend stores the payment submission.
11. Payment status becomes PENDING.
12. Admin reviews the submission.
13. Admin checks the actual bank transaction.
14. Admin enters the shared payment-verification password.
15. Admin confirms payment.
16. Registration status changes to CONFIRMED.

Never consider a participant's uploaded screenshot or entered transaction ID as proof of successful payment by itself.

Actual bank/merchant transaction checking is mandatory.

## QR version handling

Every payment submission must remember:

- QR account ID.
- QR version displayed.
- Order ID.
- Participant ID.
- Amount expected.
- Payment submission time.

When QR changes, existing orders must retain their historical QR references.

Do not break existing pending payments when Superuser/Admin replaces the active QR.

Support multiple authorised QR accounts.

Allow participant checkout to display the selected active QR account and account label.

Only Superuser can create new QR accounts.

Admin and Superuser can replace existing QR versions.

# 9. DUPLICATE PAYMENT TRANSACTION DETECTION

This is critical.

Create a reliable duplicate UPI reference detection system.

Requirements:

- Trim whitespace.
- Normalize the transaction reference consistently.
- Enforce database-level uniqueness.
- Prevent the same UPI transaction reference from being accepted across different orders.
- Handle simultaneous duplicate submissions.
- Display a meaningful message if the reference already exists.
- Preserve the rejected duplicate attempt in the audit history where appropriate.

Do not rely only on frontend validation.

Use database unique constraints.

Accept reasonable transaction-reference formats rather than assuming every bank uses the exact same format.

Allow a participant to submit a fresh payment attempt after an earlier submission is rejected.

Never overwrite historical payment submissions.

Do not allow a Superuser override to silently reuse an already verified transaction reference.

# 10. ADMIN PAYMENT VERIFICATION DASHBOARD

Extend the existing Admin dashboard.

Create:

/admin/payments

Display:

- Cryptera ID.
- Participant name.
- Email.
- Order number.
- Events/packages purchased.
- Amount expected.
- Amount reported.
- UPI transaction reference.
- Payment submission date.
- QR account.
- QR version.
- Payment status.
- Verified by.
- Verification time.

Add filters:

- Pending
- Under review
- Verified
- Rejected
- Duplicate reference
- Amount mismatch
- Event
- Package
- Date
- Admin reviewer
- College

Provide transaction-reference search.

## Payment review claiming

Prevent two admins from checking the same submission simultaneously.

Implement a review claim/lock system.

Fields:
- Claimed by.
- Claim timestamp.
- Claim expiry.
- Review status.

An admin can claim a pending payment before reviewing it.

Other admins should see who is checking it.

Allow an expired review claim to be reclaimed.

Use atomic database operations.

## Shared verification password

Use the separate shared payment-verification password configured in Phase 1.

Both Admin and Superuser must enter this password before marking a payment as received.

The shared password is different from their personal login passwords.

Only Superuser can change it.

Never store it in plaintext.

Never expose the password or its hash to the browser.

Rate-limit incorrect attempts.

Record:
- Staff ID.
- Payment ID.
- Verification timestamp.
- Verification result.
- Amount actually received.
- Notes.

Admin must not be able to modify the payment-verification password.

If a payment amount differs from the expected amount, flag it for review.

Do not automatically confirm mismatched amounts.

Allow Superuser to resolve exceptional payment cases with a mandatory reason and an audit record.

## Verified payments

All Admin and Superuser accounts can view verified payments.

Every payment must display the staff member who confirmed it.

Historical payment reviews must be retained.

Never overwrite the reviewer information.

# 11. REGISTRATION ACTIVATION

Only after payment verification:

- Mark the order confirmed.
- Activate the associated event registrations.
- Update capacity counters.
- Record registration confirmation time.
- Make the participant's purchased events visible in their registration record.

Ensure this process is idempotent.

Retrying an operation must never create duplicate registrations or add seats twice.

Free events should have a safe zero-payment confirmation flow.

# 12. ADMIN PARTICIPANT AND REGISTRATION MANAGEMENT

Extend the participant pages.

Provide:

- Search by Cryptera ID.
- Search by name.
- Search by email.
- Search by mobile.
- Filter by college.
- Filter by degree.
- Filter by department.
- Filter by year.
- Filter by event.
- Filter by package.
- Filter by payment status.
- Filter by registration status.
- Filter by registration date.

Participant details should show:

- Complete profile.
- Cryptera ID.
- Purchased orders.
- Individual events.
- Package entitlements.
- Payment submission history.
- Payment review history.
- Manual email-response status.
- Registration status.

Provide a safe manual correction mechanism for Superuser with mandatory reasons and audit history.

Do not allow ordinary Admin accounts to bypass payment verification.

# 13. MANUAL EMAIL RESPONSE TRACKING

Email response remains MANUAL.

Do not integrate automated registration-success or payment-confirmation emails.

Implement email-response tracking in the Admin dashboard.

Status:
- NOT_SENT
- SENT

Requirements:

1. Filter payment-verified registrations.
2. Filter participants whose response is not sent.
3. Select 50, 100 or custom numbers of participants.
4. Export selected email addresses.
5. Allow custom CSV columns.
6. Allow event-wise and package-wise filtering.
7. After actually sending emails manually, Admin selects the same participants and marks their response as SENT.
8. Store who marked the email sent and the timestamp.

Downloading a CSV must never automatically change email status.

Create:
- email_response_logs
- response_batches, where appropriate
- export_logs

Keep a full history of manual response actions.

Support CSV export with formula-injection protection.

# 14. ADMIN AND SUPERUSER DASHBOARD EXTENSIONS

Admin dashboard:

/admin

Add cards:
- Total participants.
- Confirmed registrations.
- Pending payment submissions.
- Verified payments.
- Rejected payments.
- Total order value.
- Event-wise registration counts.
- Package-wise registration counts.
- Email responses remaining.
- Recent payment activity.

Superuser dashboard:

/su

Add:
- Overall registration statistics.
- Payment statistics.
- Event performance.
- Package performance.
- QR usage overview.
- Staff verification activity.
- Registration schedule.
- System alerts.

Never expose internal database secrets or security hashes.

Use indexed server-side queries and pagination.

# 15. FILTERS AND REPORTS

Implement downloadable reports for:

- All participants.
- Event-wise participants.
- Package-wise participants.
- Payment-verified participants.
- Pending payments.
- Rejected payments.
- College-wise registrations.
- Department-wise registrations.
- Degree-wise registrations.
- Year-wise registrations.
- Email responses pending.
- Email responses sent.

Allow administrators to choose output columns.

Support CSV and a suitable XLSX export implementation.

Do not load the entire participant database in the browser.

Use server-side filtering and export generation.

Log every export.

# 16. SECURITY AND DATA INTEGRITY

Implement:

- Backend role verification.
- Input validation.
- Rate limiting.
- Duplicate transaction detection.
- Unique Cryptera IDs.
- Unique participant emails.
- Secure session handling.
- Ownership checks.
- CSRF protection where applicable.
- CORS restrictions.
- Idempotent order creation.
- Idempotent payment confirmation.
- Atomic capacity reservation.
- Payment review locking.
- Audit logging.
- Safe file upload validation.

Never trust prices, discounts, event availability, QR versions or payment status sent by the client.

The backend must calculate and validate everything.

All sensitive actions must have server-side permission checks.

# 17. DATABASE EXTENSIBILITY

The actual event list and team participation structure are not yet finalized.

Do not hardcode these assumptions.

Use database-driven event categories, events, packages, pricing and registration questions.

When future requirements arrive:

- Add new migrations.
- Preserve all historical records.
- Preserve existing Cryptera IDs.
- Preserve old orders and payment references.
- Preserve existing package snapshots.
- Preserve historical registrations.
- Document migration impact.

Do not force a team registration structure now.

Future team functionality will be designed after the actual event rules are known.

Do not optimize prematurely by removing necessary historical data or audit fields.

# 18. LOCAL DEVELOPMENT

Everything must work locally using:

Frontend: http://localhost:3000

Backend: http://localhost:8787

Use:
- Local D1.
- Local R2 simulation.
- Dummy payment references.
- Seed participants.
- Sample events.
- Sample packages.
- Sample QR images.

Never connect local tests to a production bank account or production database.

Do not deploy remotely.

# 19. TESTING REQUIREMENTS

The developer will perform comprehensive manual functional testing after implementation.

Therefore:

- Ensure the application builds.
- Run TypeScript checks.
- Run lint checks.
- Test critical database constraints.
- Test the most important payment and registration invariants.
- Provide a complete manual acceptance-testing checklist.

Do not conduct traffic or load testing in this phase.

Include clear manual test scenarios for:

1. Participant registration.
2. Duplicate email.
3. Cryptera ID generation.
4. Email verification.
5. Event selection.
6. Package selection.
7. Duplicate event selection.
8. Price calculation.
9. Order creation.
10. QR display.
11. QR version preservation.
12. UPI transaction submission.
13. Duplicate UTR.
14. Admin payment review.
15. Payment verification password.
16. Wrong password.
17. Amount mismatch.
18. Duplicate payment approval.
19. Review claim conflicts.
20. Registration activation.
21. Capacity limits.
22. Reservation expiry.
23. Admin CSV export.
24. XLSX export.
25. Manual response tracking.
26. Participant history.
27. Admin permissions.
28. Superuser overrides.
29. Registration closing time.
30. Database migration preservation.

Provide sample test data and instructions for each scenario.

# 20. FINAL IMPLEMENTATION RULES

- Do not rebuild Phase 1.
- Do not modify unrelated UI or architecture unnecessarily.
- Do not invent final event names or actual event prices.
- Do not implement team registrations yet.
- Do not introduce automatic email responses.
- Do not integrate payment gateways.
- Do not deploy.
- Do not perform load testing.
- Do not delete or reset the existing database.
- Do not claim untested features work.

Work inside the existing codebase.

Implement in small working sections.

At completion provide:

1. Newly implemented features.
2. Database migrations and changed tables.
3. API endpoints.
4. Updated Admin features.
5. Updated Superuser features.
6. Participant registration and checkout flow.
7. Payment verification flow.
8. CSV/XLSX functionality.
9. Build and type-check results.
10. Manual testing checklist.
11. Remaining known limitations.

FINAL OBJECTIVE:

Deliver a completely functional local Cryptera 2K26 registration and manual payment management system, ready for future event/team schema changes, frontend integration and production deployment.