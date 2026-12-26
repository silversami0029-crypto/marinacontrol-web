# MarinaControl roadmap

Last reviewed 23 December 2026. See [existing features](FEATURES.md) and [verification history](TESTING.md).

| Workstream | Decision or status |
| --- | --- |
| Premier Marinas | Boat Departures & Returns implemented. Android testing deferred. |
| MDL Marinas | Visitor berthing, service requests, staff-managed renewals, documents, account updates and member invoicing already exist. Keep benefits on the public website. |
| Phase 6A | Member Portal signed off by the user. Retain staff code fallback and optional marina-owned sender domains. |
| Phase 6B | Fixed-price recurring services implemented. Staff retain control of scheduling and Finance retains control of invoicing. See TESTING.md for release evidence and limits. |
| MDL commercial review | Next priority. Resolve the three questions below before proposing development. |
| Phase 6C.1 | Member Service Revenue Tracking in Service Requests deployed. Hosted files verified. Live billing and payment flows remain untested. See TESTING.md for coverage. |
| Phase 6C.2 | Member Services implemented locally in the existing Revenue category dropdown. Hosting release and live verification pending. Packages and contractors remain open questions. |
| D-Marin customer experience | Review after MDL. Compare bookings, renewals, check-in and payments with existing features. |
| D-Marin smart utilities | Defer sensor readings, real-time monitoring and remote pedestal control until the relevant API documentation is available. Keep existing utility billing in place. |
| Deferred | Automatic berth renewals, recurring variable-price quotations and Android changes. |

## Daily Operations labels

Keep the existing route and four activity rows. Verify the translated sidebar entry, report tab, export menu and row labels across seven languages. Keep Occupancy separate.

## Phase 6C.2 acceptance criteria

- Both Revenue entry points use one category option. Keep All Categories as default and preserve General, accounting classifications and existing reporting.
- Report member service receipts, outstanding balances, completed visits awaiting invoice, recurring and one-off receipts, plus category and boat breakdowns. Separate currencies and count unpriced work without assigning an amount.
- Apply the selected period to invoice issue dates and unbilled scheduled dates. Explain the basis in Help and include it in the matching PDF. Support all seven languages and existing access boundaries.

## Phase 6C.1 acceptance criteria

- Keep the operational badge. Show financial status immediately below the price for each applicable visit independently, including all seven scheduled washes.
- Show Pending completion, Awaiting invoice, Invoiced, Partially paid, Paid and Overdue from verified service and Finance records. Refresh after changes. Flag broken links for review.
- Require staff approval and confirmation before invoicing. Preserve quoted totals and support reviewed manual pricing for completed General cleaning. Prevent duplicates and cross-owner or cross-marina billing.
- Keep View invoice linked to the corresponding Finance record. Preserve member privacy, themes and seven languages. Verify in automated tests and record release limits separately.

## MDL commercial questions

1. Would a fixed-price recurring catalogue entry cover packages such as Winter Care, or must members see multiple services grouped into one offer?
2. Which breakdowns does Revenue Summary already cover, and which does the operator need by category, recurring versus one-off work, or completed but unpaid services?
3. Are there external contractors ready to onboard who require commission tracking?

If the catalogue and reports meet current needs and no contractor requirement exists, close the MDL review and move to D-Marin customer experience.

## Sales Partner Portal — deferred

Revisit when enquiries through the public Careers page show enough demand to manage sales partnerships in MarinaControl. Keep the MDL commercial review as the next priority.

Consider partner registration and approval, recording who introduced each marina, tracking leads through demos and negotiations, calculating commission on closed deals and showing partners their payment history.

## Release record

- Firebase confirmed deployment of guestBoatService and boatServiceStaff for recurring services and notifications, then boatServiceStaff for the directory.
- On 23 December 2026 the user released the website and WebApp together using deploy.ps1. Firebase confirmed release. Eight hosted WebApp files matched local source, including the Member Portal shortcut, directory, labels and chronological visit ordering. See TESTING.md for coverage limits.
- Preserve uncommitted work in both repositories. Deployment, commits and pushes require explicit approval.
