# CRYPTERA 2K26 — PHASE 3
# PARTICIPANT STOREFRONT, COMPLETE FUNCTIONAL INTEGRATION AND PRODUCTION PREPARATION

Act as a senior full-stack engineer, UI developer, Cloudflare engineer and software architect.

You are continuing the existing Cryptera 2K26 project.

Phase 1 established:
- Cloudflare Workers + Hono backend.
- D1 database.
- Drizzle ORM.
- Better Auth.
- Admin and Superuser dashboards.
- Dynamic registration settings.
- Event and package management.
- QR account management.
- Audit logging.

Phase 2 established:
- Participant registration.
- Cryptera ID generation.
- Event selection.
- Package selection.
- Orders and checkout.
- Manual UPI QR payment submission.
- Payment verification.
- Capacity management.
- CSV/XLSX exports.
- Manual email-response tracking.

Your task is to complete Phase 3 independently.

IMPORTANT:
The other developer's Next.js participant frontend is NOT READY.

DO NOT WAIT FOR IT.

DO NOT REQUIRE IT.

Build a simple, functional participant-facing storefront inside the existing project so that the entire registration and payment workflow can be manually tested locally.

Later, the temporary participant interface will be replaced with the other developer's frontend. The backend APIs, database, business logic, authentication, Admin and Superuser dashboards must remain reusable.

This phase must not become a redesign of the complete product.

# 1. FIRST: INSPECT THE EXISTING PROJECT

Before changing anything:

- Inspect the repository.
- Inspect the existing Next.js application.
- Inspect the Hono backend.
- Inspect every existing database migration.
- Inspect all existing APIs.
- Inspect authentication.
- Inspect Admin and Superuser dashboards.
- Inspect event and package management.
- Inspect QR management.
- Inspect participant registration.
- Inspect order creation.
- Inspect payment submission and verification.
- Inspect CSV/XLSX exports.
- Inspect audit logging.
- Inspect local development configuration.

Create:

docs/PHASE_3_AUDIT.md

Identify:
- Working features.
- Incomplete features.
- Existing bugs.
- Missing APIs.
- Database inconsistencies.
- Authentication problems.
- UI integration requirements.

Preserve all working functionality.

Do not rebuild existing modules unnecessarily.

Do not reset the database.

# 2. TECHNOLOGY STACK

Retain the existing stack:

Frontend:
- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Lucide icons.
- React Hook Form.
- Zod.

Backend:
- Hono.
- Cloudflare Workers.
- TypeScript.

Database:
- Cloudflare D1.
- Drizzle ORM.

Authentication:
- Better Auth.

Storage:
- Cloudflare R2.

Development:
- Wrangler.
- Local D1.
- Local R2 simulation.

Do not introduce:
- Supabase.
- Firebase.
- PostgreSQL.
- MySQL.
- Redis.
- Docker.
- Payment gateway services.

# 3. TEMPORARY PARTICIPANT STOREFRONT

Create a complete but simple participant website.

This is a functional testing interface, not the final marketing website.

Use an e-commerce layout.

Design priorities:

1. Simplicity.
2. Fast loading.
3. Mobile-first layout.
4. Good usability.
5. Clear navigation.
6. Complete functionality.

Avoid:
- Excessive animations.
- Heavy video backgrounds.
- 3D effects.
- Complex Harry Potter decorations.
- Unnecessary visual components.
- Large dependencies.

Use a clean, minimal visual style with subtle Harry Potter-inspired academic elements.

Use a restrained palette:
- Dark navy.
- Cream or parchment.
- Muted gold.
- Neutral backgrounds.

The interface must work properly on:
- Android phones.
- iPhones.
- Tablets.
- Desktop browsers.

Do not spend time making the participant UI visually extravagant.

The Admin and Superuser dashboards already have higher visual priority and must be preserved.

# 4. REQUIRED PARTICIPANT PAGES

Create the following routes, adapting to the existing routing structure if necessary.

## A. Homepage

Route: /

Display:
- Cryptera 2K26 title.
- Registration opening/closing status.
- Simple introduction.
- Browse events button.
- Browse packages button.
- Participant registration/login button.
- Participant registration lookup/access.
- Registration deadline.
- Basic announcements.

All event and deadline information must load dynamically from the backend.

Do not hardcode registration dates.

If registration is closed, clearly show the closure message configured by Superuser.

## B. Registration

Route: /register

Display:
- Participant registration form.
- Full name.
- Email.
- Mobile number.
- College name.
- College city.
- State.
- Degree level.
- Degree/course.
- Department.
- Academic year.
- Expected graduation year, if configured.
- Dynamic additional questions.
- Privacy consent.

Use the existing Phase 1 dynamic form builder.

Do not create a separate hardcoded form system.

Validate fields.

Prevent duplicate email registration.

Use the existing Cryptera ID generation service.

Display the generated Cryptera ID after successful registration.

Do not reveal any participant information to unauthorized users.

## C. Event catalogue

Route: /events

Create a basic e-commerce product listing.

Display events as cards.

Each card should contain:
- Event name.
- Category.
- Small image or placeholder.
- Short description.
- Price.
- Event date.
- Registration status.
- View details button.
- Add to selection button.

Categories:
- Technical.
- Non-Technical.
- Workshops.
- Sports.

All data must come from D1 APIs.

Implement:
- Search.
- Category filtering.
- Sorting.
- Active/closed status.
- Availability display.
- Pagination if needed.

Do not hardcode actual event records.

Support future categories automatically.

## D. Event details

Route: /events/[slug]

Display:
- Event name.
- Full description.
- Rules.
- Date/time.
- Venue.
- Price.
- Category.
- Availability.
- Registration status.

Allow participants to add an event to their selection.

Closed or archived events must not be purchasable.

## E. Packages

Route: /packages

Display available packages such as:
- Tech Pack.
- Non-Tech Pack.
- Elite Pass.
- Future packages created by Admin.

Each package card should show:
- Package name.
- Included events.
- Original combined event price.
- Discount.
- Actual package price.
- Savings.
- Availability.
- Purchase/select button.

Use live package data from the backend.

If Admin changes a package, the latest configuration should appear automatically.

Never calculate final payment values exclusively in the browser.

## F. Cart/selection

Route: /cart

Allow participants to select individual events and packages.

Display:
- Selected items.
- Item prices.
- Package discounts.
- Final payable amount.
- Remove item.
- Continue shopping.
- Proceed to checkout.

Prevent purchasing the same event twice through individual selection and package selection.

For example:

If a participant selects:
- Tech Pack containing Hackathon.
- Individual Hackathon.

The system must prevent duplicate entitlement.

Show a clear explanation.

Store selections safely enough to survive refreshes, but revalidate all items and prices with the backend during checkout.

## G. Checkout

Route: /checkout

Display:
- Cryptera ID.
- Participant name.
- Email.
- Selected events/packages.
- Individual prices.
- Discounts.
- Final total.
- Applicable registration information.

The backend must independently calculate the price.

Never accept the final amount calculated by the frontend as authoritative.

Prevent duplicate order creation due to repeated clicks or network retries.

Display order number after successful creation.

## H. Payment

Route: /payment/[orderId]

Display:
- Order number.
- Payable amount.
- Current payment QR image.
- QR account label.
- Payment instructions.
- Transaction ID/UTR input.
- Amount paid input.
- Payment date/time.
- Optional screenshot upload.

Use the active QR version provided by the backend.

Display the correct QR associated with the participant's order.

Show QR version history only to authorized staff, not participants.

Explain that payment is manually verified.

Use no real payment gateway.

In local testing, show a clear TEST MODE label.

Never mistake a successful form submission for successful payment.

After submission, display:
PAYMENT PENDING VERIFICATION.

## I. Registration status

Route: /my-registration

Allow the authenticated participant to view:

- Cryptera ID.
- Participant details.
- Orders.
- Purchased packages.
- Event registrations.
- Payment submissions.
- Verification status.
- Registration confirmation status.

A participant must only access their own records.

Do not support public lookup that exposes personal information using only Cryptera ID.

## J. Registration success

Route: /registration-success

Display:
- Cryptera ID.
- Order number, if applicable.
- Purchased events.
- Payment status.
- Registration status.
- Next instructions.

Do not label an unverified payment as successful.

Show different messages for:
- Registration created.
- Payment submitted.
- Payment under review.
- Payment verified.
- Payment rejected.

# 5. COMPLETE WORKING FLOW

The temporary participant UI must use the actual existing backend.

Implement and verify this complete journey:

1. Open homepage.
2. Register participant.
3. Generate Cryptera ID.
4. Authenticate/access participant account.
5. Browse events.
6. Browse packages.
7. Select individual event.
8. Select package.
9. Calculate order summary.
10. Proceed to checkout.
11. Create order.
12. Display appropriate QR.
13. Submit transaction details.
14. Store payment submission.
15. Display pending status.
16. Admin opens payment dashboard.
17. Admin claims payment.
18. Admin checks payment details.
19. Admin authenticates using shared payment-verification password.
20. Admin confirms payment.
21. Backend confirms the order.
22. Backend activates registrations.
23. Participant sees confirmed registration status.

Also test rejection and correction scenarios.

# 6. ADMIN AND SUPERUSER INTEGRATION

Preserve all existing Admin and Superuser designs.

Do not replace their dashboards.

Ensure that every new participant API works with existing administration features.

Verify:

Admin:
- Participant management.
- Event management.
- Package management.
- QR replacement.
- Payment verification.
- Duplicate reference detection.
- Review claiming.
- Registration reports.
- CSV/XLSX download.
- Manual email-response tracking.
- Activity tracking.

Superuser:
- Staff management.
- Permission configuration.
- Dynamic registration settings.
- Registration form builder.
- QR account creation.
- QR version management.
- Payment verification password changes.
- Audit history.
- Complete participant visibility.

Never expose administrative permissions to participants.

# 7. API INTEGRATION

The frontend must communicate through the existing Hono API.

Create a clean, typed API client.

Use shared TypeScript/Zod contracts.

Support:
- Central API configuration.
- Secure authentication.
- Proper session handling.
- Form validation.
- Loading states.
- Error handling.
- Retry handling where safe.
- Consistent API responses.

Do not duplicate business logic in React components.

All important logic belongs in the backend.

Keep the API independent from the temporary participant interface.

Later the other developer's frontend should be able to use the same APIs without backend modifications.

Create/update:
docs/API.md
docs/PARTICIPANT_FRONTEND.md

Document all participant APIs, request formats, response formats and authentication requirements.

# 8. LOCAL TEST MODE

This is particularly important.

Create a safe local testing environment.

Requirements:

- Local D1 database.
- Local R2 storage.
- Dummy participant records.
- Dummy events.
- Dummy packages.
- Dummy QR images.
- Dummy transaction references.
- Test accounts for Admin and Superuser.

Display a visible LOCAL TEST MODE indicator when running locally.

Do not expose real bank QR details or real merchant information in the test environment.

Do not permit test-only payment shortcuts in production.

Never hardcode production credentials.

Provide commands to reset only the development seed data when needed.

Do not delete actual development database records unless explicitly requested.

# 9. DATABASE AND MIGRATION SAFETY

Inspect all existing migrations.

Make the smallest required changes.

Requirements:
- Preserve all existing data.
- Do not drop and recreate the database.
- Do not overwrite previous payment records.
- Maintain historical package and price snapshots.
- Maintain QR history.
- Maintain audit logs.
- Preserve Cryptera IDs.
- Preserve manual email-response history.

If new fields or tables are needed, implement versioned Drizzle migrations.

Test migrations against a database copy before applying them.

Team registration is still excluded.

Do not invent team size, team leader or team member requirements.

# 10. SECURITY

Review the full system.

Verify:
- Authentication.
- Authorization.
- Session handling.
- CSRF.
- CORS.
- XSS protection.
- SQL injection prevention.
- Rate limiting.
- Input validation.
- File upload validation.
- R2 privacy.
- Duplicate transaction constraints.
- Order idempotency.
- Payment status integrity.
- Event capacity protection.
- Admin and Superuser permissions.
- Participant data ownership.

Never trust browser-supplied prices, payment status, participant ID or permissions.

Never expose database secrets in the frontend.

# 11. MOBILE PERFORMANCE

Optimize the participant website for low-end mobile devices.

Requirements:
- Lightweight images.
- Proper image dimensions.
- Responsive layouts.
- Minimal JavaScript.
- Lazy loading.
- No unnecessary animations.
- Avoid excessive API calls.
- Avoid repeatedly fetching unchanged catalogue data.
- Friendly form controls.
- Large touch targets.
- Clear error messages.

Use pagination for catalogue and participant results where applicable.

Do not load the entire participant database into the browser.

# 12. PRODUCTION PREPARATION

Even though this phase initially runs locally, prepare the same code for later deployment.

Retain:
- Cloudflare Workers.
- Cloudflare D1.
- Cloudflare R2.
- Wrangler configuration.
- Drizzle migrations.
- Better Auth.
- Separate development, staging and production settings.

Inspect actual Next.js capabilities before selecting a Cloudflare deployment adapter.

Do not migrate the Next.js application to a different framework unnecessarily.

Prepare documentation for:

- Production configuration.
- Required environment variables.
- Cloudflare resource creation.
- D1 migration execution.
- R2 configuration.
- Secret configuration.
- Deployment commands.
- Backup and restore.
- DNS and domain connection.

Do not deploy anything remotely.

Do not activate paid services.

Do not modify GoDaddy DNS.

Production deployment will be performed after user approval.

# 13. TESTING

The user will perform complete manual functional testing.

Therefore, focus on making every feature accessible and testable.

Ensure:
- TypeScript checks.
- Lint.
- Production build.
- Critical backend tests.
- API integration tests.
- Database constraint tests.
- Authentication tests.

Create:
docs/MANUAL_TESTING_PHASE_3.md

Include step-by-step tests for:

1. Participant registration.
2. Duplicate registration.
3. Event browsing.
4. Category filters.
5. Event selection.
6. Package selection.
7. Duplicate entitlement prevention.
8. Cart calculations.
9. Order creation.
10. QR display.
11. Payment submission.
12. Duplicate transaction handling.
13. Admin payment review.
14. Shared verification password.
15. Payment approval.
16. Payment rejection.
17. Registration activation.
18. Participant registration history.
19. CSV export.
20. Manual email response tracking.
21. Superuser configuration changes.
22. Registration deadline changes.
23. Mobile layouts.
24. Unauthorized access.

Do not conduct traffic or load testing.

# 14. FUTURE FRONTEND REPLACEMENT

This temporary participant frontend must be isolated from the backend.

Important:

The other developer may later provide a different Next.js participant UI.

When that happens, the following must remain unchanged wherever possible:

- Backend APIs.
- Database schema.
- Authentication rules.
- Payment logic.
- Order logic.
- Event/package business logic.
- Admin dashboard.
- Superuser dashboard.

Do not tightly couple backend business logic to the temporary participant UI.

Create clear frontend/API contracts.

The temporary UI should be replaceable by implementing those same contracts.

Do not wait for the other developer's work.

Do not invent replacement UI components from their unfinished project.

# 15. DOCUMENTATION

Create/update:

docs/PHASE_3_AUDIT.md
docs/PARTICIPANT_FRONTEND.md
docs/API.md
docs/ARCHITECTURE.md
docs/LOCAL_SETUP.md
docs/SECURITY.md
docs/MANUAL_TESTING_PHASE_3.md
docs/DEPLOYMENT.md
docs/BACKUP_AND_RESTORE.md
docs/PRODUCTION_CHECKLIST.md
docs/KNOWN_LIMITATIONS.md

Update README.md with beginner-friendly instructions.

# 16. STRICT RULES

1. Inspect before modifying.
2. Preserve Phase 1 and Phase 2.
3. Do not rebuild working dashboards.
4. Do not reset the database.
5. Do not delete existing data.
6. Do not hardcode events or prices.
7. Do not invent team registration rules.
8. Do not integrate payment gateways.
9. Do not automate response emails.
10. Do not wait for the friend's frontend.
11. Do not deploy remotely.
12. Do not modify production settings.
13. Do not hide errors by disabling TypeScript or lint checks.
14. Do not claim functionality works without testing it.
15. Build incrementally and fix errors as they appear.

# 17. FINAL DELIVERY

At the end, report:

- Features implemented.
- Participant pages created.
- API integrations.
- Database migrations.
- Admin/Superuser changes.
- Local test mode.
- Security verification.
- Build results.
- Test results.
- Manual testing instructions.
- Deployment readiness.
- Known limitations.

Use:
PASS
FAIL
NOT TESTED
BLOCKED

FINAL OBJECTIVE:

Deliver a complete local Cryptera 2K26 system with:

1. Working Admin dashboard.
2. Working Superuser dashboard.
3. Simple participant e-commerce storefront.
4. Complete participant registration.
5. Dynamic events and packages.
6. Cart and checkout.
7. Manual UPI QR payment submission.
8. Admin payment verification.
9. Registration activation.
10. Reports and manual email-response tracking.
11. Secure and migration-ready D1 database.
12. Cloudflare deployment preparation.

The temporary participant frontend must be easy to replace later with the other developer's frontend without rebuilding the backend.