# MarinaControl roadmap

## Completed tasks

Two final Chrome runs passed. Sami confirmed deployment and push.

Reuse the TaskScreen Overdue line, TaskDetailSheet status and shared success colour. Keep priority and strikethrough. Show green Completed with the local completion date if available, including tasks without due dates. Never show overdue on completed tasks or completion on reopened tasks. Compare both views and missing dates in seven languages at both widths.

## Task priority and sorting

Both final Chrome runs passed. Sami confirmed deployment and push. See TESTING.md.

Use Safety's four priority colours for task badges, strips and detail labels. Use the existing task filter row and Reports native select pattern. Offer Urgency (default), Due date, Priority, Newest first and Oldest first. Urgency groups overdue open tasks first, then Critical, High, Medium, Low and completed last, earliest due dates first within groups. Count only open tasks due before today as overdue. Retain legacy stored values when editing. Allow High in manual tasks and remove Overdue as a new priority. Preserve search, filters, nested scrolling, localised dates and seven languages. Compare against Safety and the task editor in Chrome at both widths.

## Phase 8A.2 — Workshop work items and scheduling

Crew correction — reuse Assign document work (DocumentWorkSheet.js) for Add work item. Show the marina roster with the same link labels and disabled unlinked options. Use the same title, instructions, crew, priority, assign action and existing-work list. Keep mandatory ordered Workshop dates, safe retry, scoped server validation and task alerts. Compare both sheets with five crew, one linked, in all seven languages and both widths. Test empty and all-unlinked lists. No new crew lifecycle or role filter.

Sami confirmed deployment and push. WS-0001 scheduled for Jane Doe, listed under Shark at High priority and notified to her linked Staff Test account. My Work list visibility verified in the emulator only. See TESTING.md.

Keep existing requests usable. On a job, show its work items, assigned crew, current Staff Work stage and planned start and due dates. A manager or admin can add multiple titled items with instructions and a linked technician. Require valid calendar dates in order. Show scheduled jobs on the dashboard. Use the normal boat Tasks, My Work, event and notification records. Never imply financial approval, reserve equipment, invoice or mark the job completed.

Acceptance includes the existing job link and filtered return, header and help, empty and unlinked crew, pending and retry states, seven languages at both widths, marina isolation, disabled settings, active member and boat checks, concurrent additions and idempotent retries. Planning uses dates only, without time slots or technician capacity enforcement. Local only until explicit release.

## Phase 8A.1 — Workshop dashboard and manual intake

Job detail navigation — replace the right-hand Back text button with the Checklists chevron immediately before the Workshop pill. Retain the translated accessible name and return to filtered results.

Workshop header and help — match Booking Requests with a count pill and adjacent information icon. Use the same scrolling help sheet, numbered sections, tips, support and Got it footer. Cover current features only in seven languages. Preserve form input, job selection and search on close. Verify reference styles and empty, populated and disabled states at both widths.

Workshop callable deployed to firstapp-1bcf1005 (us-central1). WebApp remains local. User screenshots show the enabled dashboard and requested job WS-0001 at Bandar Al Rowdha. Sami subsequently reported WebApp deployment.

Operations → Workshop below Yard Storage. Admins and managers in active marina workspaces can view and search requested jobs, open a job card and create a request for an active member and linked vessel afloat or ashore without a yard reservation. Admins control enablement per marina, initially off. Save a reference, category, location, description, member, boat, creator and server time. Only Requested is available in this phase.

Acceptance requires seven-language desktop and narrow checks, shared styles, empty, loading, populated, disabled and error states, safe retries, concurrent submissions, stale selection checks and server-enforced authentication, permissions and marina isolation. No automatic maintenance, yard, invoice, booking, email or WhatsApp changes. Preserve existing workflows.

## 8A.3 — Workshop estimates, costs and written approval

Workshop approval header — use the Member Portal boat-service.html memberLogo and memberMarina header, shared displayBrand renderer, and portalBrand for the validated client. Check custom logo, marina name, fallback, tenant isolation and unchanged approval controls at both widths in seven languages. No live decision or outgoing message.

Local regression coverage — Workshop estimate title must match Yard on first open, including slow CSS delivery at 390 and 1366 in seven languages. Keep YardDialog header, close, controls, totals, footer and all existing comparisons. Require the stylesheet to be applied before sampling the first draft.

Approval correction before invoicing — Workshop draft shows member email and one Send for approval button in YardEstimates, using the existing action row, primary button, YardDialog and Tasks close control. Reuse memberPortal sender, boat-service member shell and ServiceQuotes private card/actions. Preview: member sees job, vessel, revision, charges, terms and total, then Approve or Decline. Email a customer-only PDF and revision-specific private link. Lock prices, record successful handoff in Communication History and expose delivery errors without claiming success. Verify retries, tenant and recipient binding, expiry, superseded and duplicate decisions, restricted internal costs, no accidental sends, legacy manual records and unchanged Yard flow. Test only with local mocks and emulator.

Workshop Unit correction — use the AddInventorySheet unit selector pattern with YardEstimates Category control styling. Explain Job, Each, Hours and Lot in options, preserve custom units via Other and flag numeric entries without changing saved records. Verify blank, selected, custom and existing draft states, amounts and unchanged Yard input. Keep YardDialog header, Tasks sheetCloseButton, totals and footer unchanged.

Verification follow-up — use the Tasks menu sheetCloseButton as the browser reference for Equipment, Inventory, Document, Workshop work assignment and Yard/Workshop estimate sheets. Verify populated WS-0001 example rows against labelled values, AED 935 costs and AED 1,650 selling total in a simulated draft. Leave production data unchanged.

Visual correction — match the Task menu close button in work assignments and Yard/Workshop estimates. Separate description, quantity, unit, internal cost, rate and amount without overlap at both widths. Preserve drafts and financial logic.

Confirmed decision — one written approval covers the full job, including diagnostic work. No separate inspection authorisation. Scheduling remains possible before approval. Gate Staff Work start and completion and direct task completion on the current approved revision. Estimates use the existing YardEstimates editor, Yard Storage dialog and revision transitions. Include private estimated unit costs separately from sell rates. Actuals and invoice creation remain in 8A.4.

Agreed currency rule for 8A.3 and 8A.4 — reuse catalogue and service request billing. Derive currency and decimal precision from the active marina's country code for new estimates, costs and invoices. Validate on the server. Switch context without carrying over another marina’s draft, rates or currency. Test AE → AED, ES → EUR, OM → OMR and switching back. Preserve issued currencies and amounts. Flag missing or inconsistent settings before billing. Extend existing invoice and payment flows with a Workshop job reference.

8A.3 email, PDF, approval link and staff Approved status observed for WS-0001. Header correction pending release. Live history entries and technician start remain unverified. In 8A.4 the marina will invoice the member and record the revenue.

Open Operations → Workshop → job → Estimate. Reuse the Yard estimate sheet, revision history and labour/material entry patterns. Populate the member, boat and job from the existing record. Keep internal costs separate from member prices. Show currency, quantities, units, rates, line amounts, total, validity and terms. Confirm the billing currency and rounding before issuing. Never inherit the Yard GBP default.

1. Send for approval replaces manual issue on Workshop drafts. Preserve the manual workflow for previously issued estimates. Record the recipient, date and method on provider acceptance. Inbox receipt remains unverified.
2. Staff record approval or decline against the exact issued revision. Capture the decision maker, date, channel, written evidence reference, staff identity and recording time. A verbal discussion cannot authorise repairs. Retain previous decisions. Revisions restart in draft. Expired, declined or superseded estimates cannot authorise new work.
3. Require written approval for the scope before work starts. Assignment, scheduling and Staff Work completion are not authorisation. Preserve existing job and task history.
4. Verify pricing, correct currency precision, cross-marina and role isolation, stale or duplicate decisions, revisions, expiry, concurrent updates, blocked starts and no accidental invoice, stock movement or outbound message. Compare the shared Yard controls and decision sheet at both widths in all languages.

## 8A.4–8B — Later Workshop phases

Portal history correction ahead of billing — staff Member Portal → Manage and unlocked My requests and quotes must read the same issued Workshop records for the selected marina, current member and boat. Reuse ServiceQuotes requestCard, bs-header, bs-stage, private card headings and native details, preserving enclosing portal controls, refresh and lock. Show job reference, boat, scheduling state, estimate decision, revision, selling total and expandable member-facing breakdown. No internal costs, draft pricing, duplicate catalogue entries or new sign-in. Verify WS-0001, empty, reassigned, disabled, locked and refreshed states plus existing cleaning and catalogue flows.

- 8A.4 local implementation covers matching quantities only. Staff confirm the approved scope and review actual unit costs. Issue closes the job. Outstanding decision on changed quantities, tax handling beyond the approved net amount, live verification and release.
- WS-0001 compatibility — allow missing Staff Work job ID only with verified two-way Workshop task, vessel and marina links. Reject conflicting links and retain the ID on reassignment. Verify PLAN and billing in the emulator.
- Workshop layout (implemented locally, release pending) — integrate billing inside the job summary. Align View invoice with Estimate, keep the status and full number on a compact row at desktop width and wrap on narrow screens. Preserve invoice preparation and Finance navigation.
- 8A.4 acceptance — Workshop → completed and reviewed work → Prepare invoice → Issue invoice → View invoice opens the existing Finance detail sheet directly over the same Workshop job, with number, balance and payment controls. Closing retains the job. Guard missing, ambiguous and mismatched records. Preserve Finance list and legacy links. Use the existing marina invoice records for payment, revenue and My Invoices. No invoice on approval alone. Verify stale revisions, scope, currency, duplicates and localised controls before release.
- 8A.4 — Reconcile actual labour and materials against authorised scope. Obtain written approval for extras before doing them. Prepare a member invoice linked to job, approved revision, member and vessel. Prevent duplicate billing. Track payment and outstanding balances. Include Workshop revenue once.
- 8A.5 — Member Portal requests and signed-in estimate history. Read-only Workshop history implemented locally in staff Manage and private member services. Release and signed-in verification pending. Member-initiated Workshop intake remains open. Private email decision links are covered by 8A.3.
- 8A.6 — Link Workshop history from 360° Client View.
- 8B — Before designing external operator support, decide who issues invoices, collects payment and receives revenue. Determine whether the marina pays the operator, the operator bills directly, or a commission or referral arrangement applies. Do not assume a commercial agreement for Khimji Rhamdas at Bandar Al Rowdha.

## WebApp release — deployment in progress

Sami started deployment after reviewing the 360° Client View improvements and the Boat Tasks layout locally. Release completion and signed-in production checks remain unconfirmed. On resuming, check the deployment result before considering another release.

### Boat Tasks nested scrolling

Follow-up — align the desktop Tasks scrolling area's bottom edge with Safety despite the shorter filter header. Keep mobile height, scrolling and filter behaviour intact.

Sami confirmed the corrected bottom alignment locally. Both final Chrome runs passed with fixtures. See TESTING.md.

Match Safety list height, padding and contained scrolling. Keep the Tasks header and filters stationary while scrolling to the last task. Verify empty, populated and filtered states in seven languages at both widths. Preserve other lists and task actions.

### 360° Recent Activity expansion

Sami reviewed Recent Activity locally. Both browser runs passed with fixtures.

Show five matches initially and reveal all remaining matching events beyond the old eight-row limit. Preserve search, dates, order and status. Open the corresponding maintenance, document and safety windows. Focus Berth & Booking for current assignments. Guard stale and cross-marina clicks. Verify boundaries, filtered counts and direct access in seven languages at both widths.

### 360° Communication History expansion

Sami reviewed Communication History locally. Two browser runs passed with fixtures.

Show the five newest matching entries within the latest 50. Use the Documents expansion control for remaining entries, hide it at five or fewer and collapse on filter changes. Preserve channel filters, chronological tie ordering, local dates and nested email controls.

### 360° expandable records

Sami reviewed the expandable cards locally. Two browser runs passed with fixtures.

Expand and collapse Safety (+8 of 13), Tasks (+6 of 11 open), Equipment, Inventory and Alerts using Documents controls. Preserve five initial records or six alerts, ordering and status. Open existing details from original and expanded record titles, with current profile and marina checks. No new alert actions. Verify empty and boundary counts and both widths in seven languages.

### 360° member selection and document access

Sami confirmed remembered selection and direct document access locally. Browser checks passed with fixtures (TESTING.md).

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
| Phase 6A | Member Portal signed off by the user. Link replacement must complete all reads before writes, retain marina branding and reject stale replacement attempts. Email-only access supersedes staff fallback. Keep optional marina-owned sender domains. Acceptance requires one Manage entry for private links and revocation, registered email verification only, reception guidance if unavailable, rejection of legacy codes and unchanged access isolation, expiry and lock. Local checks passed (TESTING.md Phase 6A). Deployment and live email verification pending. |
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

Document expansion, direct access to the existing document sheet, history ordering and filing feedback are implemented locally. See TESTING.md for browser evidence. Newest filing first remains a proposal. Documents still prioritise expiry.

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

### District departures and berth assignment feedback
Use Pacific time for both District locations in staff and member departures, including displayed timestamps and submitted local return times across daylight saving. Preserve other marina defaults. Announce assignment progress, prevent duplicate saves and restore controls on failure. Keep existing sheet styling and access checks.

### Multiline service quotation
Service Requests → Send quote → Quote details uses a multiline field with shared styling. Preserve the 500-character limit, line breaks, acceptance message and email branding.

### Catalogue request hints
Allow an optional marina-authored hint independently of the description. Preserve existing records and omitted fields, support clearing, show only as the member instructions placeholder and never submit it as instructions. Update the three Pillar Point drafts, use existing controls and localise labels. Verify imports, editor, portal and backend validation without live writes.

### Pillar Point catalogue pilot
Load a separate marina-bound JSON file into the existing staff Service Catalogue. Match marina ID and name, reject invalid files, skip duplicates and use the normal editor for each proposed enquiry. Default to inactive, hidden, quote only and one-off. No automatic writes. Keep public facilities separate, preserve existing permissions, seven languages, styling and member history.

### Mixed-role portfolio
Operations → Dashboard must show Oyster Point alone (10/28) for its admin with Pillar Point staff access. Exclude restricted memberships before filters, totals and Dock Walk reads. Preserve eligible multi-marina views, empty state and separate staff access. Check role changes on remount.

### Oyster Point Home banner
Use oyster_1 through oyster_3 for Oyster Point Marina and Oyster Point, cropping the first image's black borders. Keep San Mateo Harbor photos for Pillar Point Harbor. Verify separate Pacific clock preferences and correct photo sets after switching, preserving Bandar and default behaviour.

### Pacific banner clock
Replace New York with Los Angeles (US Pacific) on Home and My Yacht. Keep London primary, default San Mateo Harbor Home to Pacific and Bandar to Muscat, preserve other options and isolate saved choices. Check localised clocks at both browser widths.

### Workshop estimate help
Extend existing Workshop help in seven languages with job-to-draft instructions, internal cost versus selling rate, AED 150 × 2 plus AED 80 = AED 380 excluding tax, written approval, revisions, duplicate checks and billing distinction. Preserve job steps, fixed close action, permissions and business logic. Verify in empty and populated Workshop at both widths and retain staff lock checks.

### Dock Walk CCTV viewer
Show a distinct localised Open viewer action for a valid saved HTTPS link, with or without a camera name. Keep the saved name, existing edit controls, external viewer authentication, safe new tab and per-browser user/marina/berth isolation. No launch for missing or unsafe links. Check the actual sheet at 390 and 1366 in seven languages.

### Shared WebApp header logo
One successful administrator upload in Manage Marinas must supply the existing header on fresh authorised WebApp browsers and update open sessions. Reuse clients/{id}/branding/header and portal publishing. Allow only exact reads by active workspace members of open marinas. Keep client writes/listing denied. Honour explicit default, offline cache, legacy local logos when no record exists, safe switching, logout, late events and storage failures. Verify with real header markup, seven languages at both widths and Firebase rules emulator. No deployment or production mutation.

### Android delete confirmation parity
Shared destructive confirmation sheets including Delete All Berths must match the red warning circle with white solid bins and bold white action text. Preserve Cancel, other actions and deletion guards. Verify across UI matrix before release.

### Account action spacing and eligibility errors
Centre Logout and Delete Account controls with shared spacing and icons. Preserve eligibility, acknowledgement, reauthentication and cancellation. Show a translated failure on preview error. Test actual sheets in seven languages at both widths.

### Delete Account first view
Show the account name, warning, Cancel and Delete before eligibility checks. Delete starts preview only. Allow retry on failure and keep final submit hidden until eligible. Preserve existing safeguards and leave Logout untouched.

### Pillar Point original drawing
Upload and match must place the 369 demo IDs on the supplied 1128 × 475 JPG for Pillar Point only. Preserve the original artwork and both marinas' logos. Keep normal scanning elsewhere, preview, undo and explicit publication. Positions are illustrative.

### Bandar 220 wet berths
Reuse the clean original demo PNG and existing Upload and match control for Bandar ID 5. Match 220 unique wet berth IDs A–E, preserve the 52 demo keys, check non-overlap and Undo. Leave Pillar Point, other uploads, logos and stored data unchanged. Demo coordinates only.

### Dock Walk inspection details
Hide stray false and maintenance actions for Dock Masters. Preserve photo, history and admin linked maintenance. Leave permissions and records unchanged.

### Dock Walk local deletion and assignment identity
Use shared confirmation with berth, cancel and stale-context protection for browser copies only. Show verified self name or stored name in maintenance, dash for unresolved staff IDs. Preserve original data and permissions.

### Safety repair responsibility (local checks passed, live assignment refresh and release pending)
1. Show the current repair assignee below out-of-service status in fleet and boat Safety, in Fault / repair with repair stage, and below Work details status.
2. Refresh after assignment changes. Show confirmed unassigned repairs, omit healthy items and never infer ownership from history or failed reads. Preserve manager access boundaries and release checks.
3. Verify seven locales at both widths with isolated prior failure and two full local runs. Deployment separate.

### Browser release check timeout
Allow all 42 sequential cases to finish beyond 90 seconds while bounding stalls and total runtime. Identify unfinished cases and preserve all release assertions. Verify timing with simulated clocks and two full runs.

### Document insurance and responsibility
1. WebApp Add/Edit Insurance Policy requires provider, policy number, inception, expiry and coverage type. Optional currency, hull value, liability limit and broker. Show structured details and validate dates on renewal. Preserve existing notes, attachments and other types. No new file storage or claims module.
2. Show distinct active linked job assignees on fleet and boat lists and details for managers, retaining separate owners. Refresh on reassignment and completion. Respect marina/session changes.
3. Verify actual views with mocked browser regressions across seven locales and two widths. Check original failure and run npm test twice. Live Firebase and Android round trips pending.

### 360° filed attachments
Show linked WhatsApp files in Recent Activity even without expiry using last modification. Mark files in both Documents and Recent Activity, preserve ordinary expiry entries and open the exact document with existing authorised controls. Verify across all browser cases. No inferred links or storage changes.

### WhatsApp file retrieval from Booking Requests
Provide an admin/manager Saved files shortcut to filtered Fleet Documents, searchable by file or boat, with return to all documents. Explain unsupported file recovery. Preserve existing queue, dismissal, session boundaries and preview controls. Verify original failure and full suite twice.

### WhatsApp text status
Clarify text-only history status on Booking Requests cards and details in seven languages without changing attachment states or actions. Verify original failure and two browser runs. Restore only the approved Shark record and confirm original file linkage.

### Central Dock Walk evidence
1. Admins and managers can review the original inspection photo, linked repair photos, assignee, status and recorded approval from Dock Walk history and Maintenance Details. Preserve original inspection and existing controls. Use work photos without inferring which is final.
2. Use linked records and authorised reads only. Reject cross-marina or mismatched links and late results, preserve restricted roles and handle missing evidence. No file copies or changes to workflow.
3. Verify original defect and both paths with Chrome across seven locales and two widths, run full suite twice. Distinguish mock and live evidence.
