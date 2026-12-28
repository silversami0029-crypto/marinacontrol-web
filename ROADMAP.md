# MarinaControl roadmap

### Boat Tasks nested scrolling

Follow-up — align the desktop Tasks scrolling area's bottom edge with Safety despite the shorter filter header. Keep mobile height, scrolling and filter behaviour intact.

Bottom alignment implemented and checked locally. See TESTING.md.

Implemented locally. Both final Chrome runs passed with fixtures. Live verification and deployment pending.

Match Safety list height, padding and contained scrolling. Keep the Tasks header and filters stationary while scrolling to the last task. Verify empty, populated and filtered states in seven languages at both widths. Preserve other lists and task actions.

### 360° Recent Activity expansion

Implemented locally. Both browser runs passed with fixtures. Deployment and signed-in live verification pending.

Show five matches initially and reveal all remaining matching events beyond the old eight-row limit. Preserve search, dates, order and status. Open the corresponding maintenance, document and safety windows. Focus Berth & Booking for current assignments. Guard stale and cross-marina clicks. Verify boundaries, filtered counts and direct access in seven languages at both widths.

### 360° Communication History expansion

Implemented locally. Two browser runs passed with fixtures. Deployment and live verification pending.

Show the five newest matching entries within the latest 50. Use the Documents expansion control for remaining entries, hide it at five or fewer and collapse on filter changes. Preserve channel filters, chronological tie ordering, local dates and nested email controls.

### 360° expandable records

Implemented locally. Two browser runs passed with fixtures. Deployment and live verification pending.

Expand and collapse Safety (+8 of 13), Tasks (+6 of 11 open), Equipment, Inventory and Alerts using Documents controls. Preserve five initial records or six alerts, ordering and status. Open existing details from original and expanded record titles, with current profile and marina checks. No new alert actions. Verify empty and boundary counts and both widths in seven languages.

### 360° member selection and document access

Implemented locally. Browser checks passed with fixtures (TESTING.md). Deployment and live verification pending.

Restore the last successful dropdown selection per signed-in user and marina on this browser. Honour explicit member links first and use the existing fallback when storage or the member is unavailable. Open the existing document sheet from both visible and expanded rows, preserving expiry order, permissions and file controls. Verify in browser before release.

Start with [existing features](FEATURES.md) and [verification history](TESTING.md).

## Public website — commercial pages

- **Why choose MarinaControl?** User confirmed deployment of the revised page. Content is frozen.
- **Homepage and sidebar** Local checks passed for the new link beside Request a demo, the second menu position and the mobile navigation fix. Deployment unconfirmed.
- **Compare marina software** Local checks passed for the eight translations aligned with the 27 December 2026 Partner Edition. Deployment unconfirmed.
- **Open** Floating cookie and accessibility controls can cover text at some scroll positions. See [website checks](TESTING.md#public-website-checks).

| Workstream | Decision or status |
| --- | --- |
| Premier Marinas | Boat Departures & Returns implemented. Android testing deferred. |
| MDL Marinas | Visitor berthing, service requests, staff-managed renewals, documents, account updates and member invoicing already exist. Keep benefits on the public website. |
| Phase 6A | Member Portal signed off by the user. Retain staff code fallback and optional marina-owned sender domains. |
| Phase 6B | Fixed-price recurring services implemented. Staff retain control of scheduling and Finance retains control of invoicing. See TESTING.md for release evidence and limits. |
| MDL commercial review | Parked. See the commercial register in FEATURES.md. Revisit only for a specific operator requirement. |
| Phase 6C.1 | Member Service Revenue Tracking in Service Requests deployed. Hosted files verified. Live billing and payment flows remain untested. See TESTING.md for coverage. |
| Phase 6C.2 | Member Services implemented in Revenue. Subsequent Hosting release confirmed. Live report not independently checked. |
| D-Marin customer experience | Parked until requested. Compare bookings, renewals, check-in and payments with existing features. |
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

## Phase 7B.2d — attachment dismissal and recovery

Released 27 December 2026. Both attachment callables active and seven published runtime files verified. The user confirmed Dismiss, Dismissed and Restore worked after release. On 28 December the user confirmed the photo was restored and the bell count increased by one. See TESTING.md.

In Booking Requests provide All, Attachments and Dismissed filters. Confirm dismissal with optional reason, retain the original message and file until the existing expiry, show staff, time and reason and preserve the audit on restore. Record safely matched messages in Communication History and retain unassigned items without guessing. Restore to pending before expiry with one fresh internal alert per recipient. Preserve bookings and existing documents. No outbound reply. Verify roles, isolation, retries, competing saves, expiry, filters, translations and navigation before deploying affected functions and WebApp.

## Phase 7B.2b–c — included in the released WebApp

**Attachment filing feedback.** After confirmation, show localised “Saving…” on the disabled submit button and announce it in the status region while filing. Ignore repeated submissions. Preserve the existing success message, restore the button on failure and leave other actions unchanged. Verify delayed success and retry at both widths in all seven languages.

The picker and filing changes are in the deployed manager and WebApp. The 16:19 PDF received an approved one-file repair, verified by the user. Fresh automatic PDF alerts remain to be verified separately. The intake worker was unchanged by 7B.2d.

Display original safe filename and size, authenticated preview and download, active member and linked boat selection, existing Documents categories and optional expiry. After explicit confirmation create a new Documents record and linked incoming WhatsApp Communication History entry atomically. Keep filed files accessible from Documents, preserve older documents, protect against duplicate saves, role or ownership changes and cross-marina access. No automatic replacement, member sharing or deployment.

## Phase 7B.2a — deployed, enabled only for client 5

Mandatory requirement. Every incoming booking and message must notify eligible marina staff through the bell, including replies and attachments regardless of transfer outcome. Keep customer acknowledgements separate. Check duplicate delivery and mixed booking captions before sign-off. No retrospective live writes.

Alert correction deployed. Existing attachment alerts must open the matching message in Booking Requests. Show caption, sender, time and status even for unsupported files. Preserve actual bookings without duplicate cards or new acknowledgements. No file access or filing in this correction.

Only enabled active marinas accept signed inbound attachments. Deduplicate by marina and WhatsApp message ID. Validate PDF, JPEG and PNG content, safe names and a 10 MB default cap. Use private staging, bounded download retries, recorded failures and staff alerts. Never create a booking from a file alone. Preserve text intake and route qualifying captions through existing booking handling. Verify duplicate delivery, isolation, failures and rollback locally. Staging retention is 30 days. Preview and assignment (7B.2b), filing and history (7B.2c) remain separate.

## Phase 7B.1 — function and WebApp deployed

The member picker must match Decline reason in all themes, languages and both tested widths. Compare the controls and their options directly.

Failure recovery must preserve a structured berth request and its booking controls when message review is unavailable. Unclassified text must remain recoverable without enabling booking actions based on an acknowledgement alone.

Protected WhatsApp text in Booking Requests. Show general messages once with sender, local time and text, without booking controls. Managers and admins can assign the original to an active member's history once, treat the same request as a booking without sending a reply, or dismiss and retain it. Preserve bookings, proposal replies, tenant isolation and legacy rollback. Verify concurrency, errors and all seven languages at both widths. Attachments deferred to 7B.2.

## Phase 7B.0

Deployed for acknowledgement control. Protected enabled and read back for client 5. User demonstrated insurance suppression and a real booking acknowledgement on 26 December.

- Keep every Phase 7A booking destination, staff notification, member capture and proposal reply intact. Gate only the automatic berth enquiry acknowledgement. Operator assignment and changes to routing remain separate.
- Per marina, default to Legacy. Observation records a decision without suppressing messages. Protected sends only for clear new berth requests, with conservative checks for the seven WebApp languages. Preserve unknown messages for staff in Booking Requests.
- Prove independent mode switches, rollback without deployment, no resend of previously handled events and restricted configuration access. Document a recovery procedure. Keep live activation subject to explicit approval.

## Phase 7A

**Communication History order.** Show the latest 50 communications newest first by occurrence. For the same received timestamp, show the most recently recorded action first. Preserve localised receipt times, channel filtering and access restrictions. Verify filing above earlier dismissal for the same attachment.

**360° Client View → Documents.** Keep five expiry-prioritised rows visible. Let staff reveal and collapse all remaining documents by mouse or keyboard. Preserve the empty state, show no toggle for five or fewer and check that a ninth, undated image is reachable.

Local implementation of the expandable list, history ordering and filing feedback awaits release. See TESTING.md for browser evidence. Under discussion only — newest filing first in Documents and opening the existing document sheet from 360° Client View.

Text alert correction in notifyWebBookingRequest and NotificationsScreen passed local regression. The title is correct, but the category appeared as WhatsApp in one screenshot and BOOKING WHATSAPP MESSAGE in another. Consistent category display and opening the exact message remain to be verified.

Parallel capture deployed. Unmatched live text observed. User confirmed automatic capture against the matched member on 28 December 2026.

**Text-only WhatsApp alerts — acceptance criteria.** In Protected mode, general text such as the insurance question must generate one localised WhatsApp message alert per eligible recipient, including on retry. Open the exact message in Booking Requests. Preserve genuine berth alerts, other modes, attachment and reply handling, history and acknowledgement logic. See [evidence](TESTING.md#phase-7a).

Preserve the existing booking destination for every incoming text. After booking intake commits, independently log eligible messages in Members → 360° Client View → Communication History. No keyword gate on bookings. See [test and release notes](TESTING.md#phase-7a).

- Demo with a test member asking “What time does reception open?” Show one automatic history entry with the original message and timestamp. Ordinary text may still create a booking enquiry. This supersedes the earlier no-enquiry criterion.
- Capture failures must not block or replay bookings. Verify retry recovery, duplicate delivery, explicit and unusual enquiries, acceptance and rejection replies, and ambiguous replies requiring review.
- Resolve the marina from its authorised receiving channel first. Match the normalised sender number only within that marina. Require one unambiguous eligible member. Unknown, shared, ambiguous or deleted-member matches stay unassigned for authorised staff review. Never infer identity from a historic booking or grant access based on a message.
- Preserve booking enquiries, replies, staff review and approval. Prevent duplicate entries on redelivery. Test matching, retries, staff permissions, isolation between marinas and existing booking behaviour.
- Exclude automatic replies, general outbound chat, attachments, email and phone synchronisation, and historical imports. Distinguish simulated delivery from live WhatsApp verification.

## Commercial priorities

WebApp is primary. Preserve Android compatibility without pursuing feature parity. Prioritise actual customer needs. The original MDL proposal is historical. Use the current phase names above and the [commercial register](FEATURES.md#commercial-decisions-at-a-glance) for coverage and limits.

## Sales Partner Portal — deferred

Revisit when enquiries through the public Careers page show enough demand to manage sales partnerships in MarinaControl.

Consider partner registration and approval, recording who introduced each marina, tracking leads through demos and negotiations, calculating commission on closed deals and showing partners their payment history.

## Release record

- Firebase confirmed deployment of guestBoatService and boatServiceStaff for recurring services and notifications, then boatServiceStaff for the directory.
- On 23 December 2026 the user released the website and WebApp together using deploy.ps1. Firebase confirmed release. Eight hosted WebApp files matched local source, including the Member Portal shortcut, directory, labels and chronological visit ordering. See TESTING.md for coverage limits.
- Preserve uncommitted work in both repositories. Deployment, commits and pushes require explicit approval.
