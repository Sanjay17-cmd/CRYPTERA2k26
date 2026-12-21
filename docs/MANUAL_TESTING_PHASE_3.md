# Phase 3 manual functional testing

This is the user-run functional test plan required by the Phase 3 specification. It is not a report of tests already performed. Record each result, date, environment, test account, and any issue in your release evidence. Do not use real participant data.

## Before testing

1. Follow [LOCAL_SETUP.md](./LOCAL_SETUP.md) and use only local Wrangler/D1.
2. Confirm `GET http://localhost:8787/api/health` responds successfully and the web app opens at `http://localhost:3000`.
3. Use synthetic participant addresses and clearly fake UPI references. Never make a real payment.
4. Ensure registration is open, the active form version/fields are configured, and at least two active events, two packages, and an active QR account/version exist. Use synthetic prices/data.
5. Create or use test staff accounts for ADMIN, VIEWER (where applicable), and SUPERUSER. Verify role permissions before testing protected actions.
6. Keep browser devtools/network available. For failures, record the URL, request/response status and safe error message; redact tokens, passwords, personal information, and secrets.
7. Test only a disposable local database. Do not reset a database with data to preserve.

Several scenarios may be blocked by current integration gaps in [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md). A blocked scenario is not a pass; do not work around it by editing production data or disabling checks.

## Scenarios

### 1. Participant registration
1. Open `/register`.
2. Confirm the registration state and active form fields load.
3. Enter a new synthetic participant's valid name, email, 10-digit mobile, institution, location, course, study/graduation years, and any required custom answers.
4. Accept the consent checkbox and submit once.
5. Check the response and local participant record.

**Expected:** One participant is created, receives a unique Cryptera ID, and the page confirms success. The form version submitted must equal the active version. **Known blocker:** the current page hard-codes a non-UUID seed form ID while the request schema requires a UUID; capture this as blocked/fail if encountered.

### 2. Duplicate registration
1. Complete Scenario 1 with a test email if possible.
2. Submit the same email again using the registration form.
3. Check that participant count and ID sequence are unchanged by the duplicate request.

**Expected:** A clear duplicate-email error (conflict), no second participant, and no success message. If Scenario 1 is blocked, use a separate isolated API test fixture rather than changing the schema/database manually.

### 3. Event browsing
1. Open `/events`.
2. Confirm active events load from the API.
3. Open an event detail/card and compare displayed name, description, date, registration status, and price with its synthetic admin configuration.

**Expected:** Active event data is dynamic, not hard-coded; closed/archived events cannot be purchased.

### 4. Category filters
1. Open the event catalogue with at least two categories configured.
2. Select each category filter, then clear/reset the filter.
3. Compare visible event cards with the event category values returned by the API.

**Expected:** Each filter shows only matching events; clearing returns the full active catalogue.

### 5. Event selection
1. Select one active event from the catalogue.
2. Confirm the selected event appears in the cart.
3. Remove it, then select it again and continue to checkout.

**Expected:** Cart identity and displayed selection match the event selected; removing it removes only that selection.

### 6. Package selection
1. Open `/packages` with an active package containing configured events.
2. Review its server-provided description, price, and included events.
3. Add it to the cart and verify the cart identifies it as a package.

**Expected:** Package data and price come from the API, and the package's included-event rules are clear before checkout.

### 7. Duplicate entitlement prevention
1. Add an event and a package that includes the same event, if available.
2. Attempt to preview and create that selection.
3. Check the API response and database registrations/entitlements.

**Expected:** The server rejects a duplicate entitlement or otherwise guarantees one entitlement/registration for the participant/event; it must not double-charge or create duplicate registrations.

### 8. Cart calculations
1. Add at least two different priced items.
2. Compare the cart display with `POST /api/public/orders/preview` totals.
3. Remove one item and repeat; alter a displayed browser value only in devtools if verifying tamper resistance.

**Expected:** The server total updates to the selected items, uses integer paise, and ignores client-tampered prices.

### 9. Order creation
1. With an authenticated test participant and a valid non-empty cart, submit checkout once.
2. Record the returned order ID/number and status.
3. Refresh/retry with the same idempotency key in an isolated test request.
4. Inspect order items, price snapshot, reservations, and entitlement rows.

**Expected:** One server-priced order is created for the selected items; retries do not duplicate it. The browser opens `/payment/<orderId>` and loads that owned order. If registration cannot establish participant access, mark the scenario blocked and record the auth failure.

### 10. QR display
1. Configure a test QR image in local R2 and activate its account/version.
2. Open the payment page for a valid order.
3. Confirm account label/UPI details and image render; verify the image URL returns the expected image.

**Expected:** The actual QR image is displayed with its associated active account/version, not merely an object-key string. No real payment is made.

### 11. Payment submission
1. For a test order, submit a unique fake UTR, correct reported amount, timestamp, and the selected QR version.
2. Submit and record the response/status.
3. Confirm the payment appears in the staff review queue, without automatic registration activation.

**Expected:** A pending submission is stored and associated with the order and participant. Payment submission alone does not imply payment approval.

### 12. Duplicate transaction handling
1. Submit a test UTR once for one test order.
2. Submit the same UTR again (including a case/space/hyphen variant) for a second isolated test order.
3. Inspect the response and payment records.

**Expected:** Normalized duplicate reference is detected; it is not silently treated as a second independent valid payment. No duplicate should be auto-approved.

### 13. Admin payment review
1. Sign in as an ADMIN and open the payment-review area.
2. Locate a pending synthetic payment and inspect the order amount/reference/proof metadata.
3. Claim the review if offered; verify claim ownership/expiry and release behavior.

**Expected:** Only authorized staff can view/review; decisions and claim/release actions are reflected and audited. Verify claim enforcement with concurrent reviewers before production.

### 14. Shared verification password
1. As SUPERUSER, set a test shared payment-verification password.
2. As an ADMIN, attempt a valid payment decision with a wrong password, then with the correct password.
3. Confirm failed attempts do not change payment status and are handled/rate-limited as designed.

**Expected:** The wrong password is rejected and the correct password is required for allowed payment decisions. Do not use an actual production password in local testing.

### 15. Payment approval
1. Use a pending synthetic payment with a matching test amount/reference.
2. As authorized ADMIN, submit a verify/approve decision and the correct verification password.
3. Re-read the payment, order, entitlement, registration, and audit history.

**Expected:** Review state becomes verified and the associated eligible registration is activated exactly once, with an audit event.

### 16. Payment rejection
1. Use a separate pending synthetic payment.
2. As authorized ADMIN, reject it with a meaningful test reason and correct verification password.
3. Re-read payment/order/registration state and audit history.

**Expected:** Payment is rejected, the reason is retained, and the registration is not shown as confirmed/active. No success-shaped UI should imply approval.

### 17. Registration activation
1. Before review, note the participant's registration/entitlement status.
2. Complete an approved payment decision (or the documented free-order confirmation for a zero-priced item).
3. Refresh participant history and staff participant detail.

**Expected:** Confirmation activates the intended registrations once; pending/rejected payment does not activate them.

### 18. Participant registration history
1. As the participant, open `/my-registration`.
2. Request an access code for the registered test email.
3. In local development only, use the displayed development code; verify it and open history.
4. Compare orders, registrations, and payment states with staff records.

**Expected:** Only the authenticated participant's records are returned. Production email delivery is not configured, so test only local development code and mark production delivery blocked.

### 19. CSV export
1. Sign in as an authorized staff account and open participant export.
2. Export a small synthetic dataset and open the CSV in a text editor/spreadsheet.
3. Include a synthetic field beginning with a spreadsheet formula character in an isolated test record if safe.

**Expected:** Export includes only authorized/selected fields, values are escaped against formula injection, and the export action is logged. Do not include real personal data in test exports.

### 20. Manual email response tracking
1. As authorized ADMIN, open the email-response queue/report.
2. Select a synthetic participant response and mark it as sent with the appropriate recorded details.
3. Refresh the list and export the response data.

**Expected:** Status and actor/time are persisted and auditable. This feature records manual work; it must not send email automatically.

### 21. Superuser configuration changes
1. Sign in as SUPERUSER and record the current local test settings.
2. Change a reversible non-production setting and save.
3. Refresh the dashboard and verify the saved value; attempt the same route as an ADMIN/VIEWER.
4. Restore the original local value.

**Expected:** SUPERUSER change persists and is audited; unauthorized roles are denied server-side.

### 22. Registration deadline changes
1. As authorized staff, set a local opening/closing time in the near future.
2. Attempt registration before opening, during the open period, and after closing (adjust local test times between attempts).
3. Change the deadline while the test app is running and retry.

**Expected:** API enforcement uses the updated server-side time window immediately; the UI's displayed state agrees. Restore local settings after the test.

### 23. Mobile layouts
1. Open the participant pages at a narrow viewport (for example 375 px wide).
2. Check registration, events, packages, cart, checkout, payment, and history.
3. Exercise navigation, form controls, error messages, and long labels without horizontal overflow.

**Expected:** Content remains legible and usable; no primary action or required information is clipped. Record browser/device and screenshots for failures.

### 24. Unauthorized access
1. Sign out or use a clean browser session and request protected Admin, Superuser, and participant endpoints.
2. Attempt admin actions as VIEWER and Superuser-only actions as ADMIN.
3. Attempt to read another participant's order/history using its ID but without that participant's credential.

**Expected:** Requests are rejected with appropriate 401/403 responses, no protected data is returned, and no state changes occur. Confirm API enforcement directly; hiding a page link is not sufficient.

## Completion record

For each numbered case record `PASS`, `FAIL`, `NOT TESTED`, or `BLOCKED`, the tester/date, evidence reference, and issue link. Re-run failed cases after fixes. Do not perform load/traffic testing as part of this plan.
