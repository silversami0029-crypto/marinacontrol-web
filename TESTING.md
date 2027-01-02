# MarinaControl verification history

### 8A.4 — Workshop billing

- Direct Workshop invoice popup, local only. Corrected a test variable collision. Previous screen in isolation failed the stay-on-Workshop assertion at both English widths. Two final npm test runs each passed 23,009 general, 2,114 portal and 140 Staff Work checks across seven languages at 390 and 1366. Mocked invoice lookup, verified unchanged URL and job after closing, compared shared Finance fields, dates and close button styles and checked payment control availability and legacy routing. Live reads, payment, provider integration and offline failures untested.

- User screenshot shows WS-0001 Completed and Invoiced. Local compact layout pending release. Isolated original screen failed the new containment check at 390 and 1366 in English. Two npm test runs passed with 22,967 general, 2,114 member and 140 Staff Work checks each. Mock browser tests across seven languages and two widths compare View invoice with Estimate (font, colour, padding, alignment and wrapping), verify compact desktop height, invoice number, no overflow and Finance navigation. No live performance or availability measurement.

- WS-0001 read-only check showed a completed task and Staff Work with matching reciprocal links but no workshopJobId on the work copy. Logging API returned 429. npm run build, node test/staffWorkList.cjs and demo-mc-workshop Firestore emulator test/workshop.cjs passed. Missing work ID with intact task links enabled billing. Conflicting job and mismatched task pointer were rejected. Reassignment preservation inspected in source, not exercised live. Backend only, pending release.

- Two final npm test runs passed in Chrome (seven languages at 390 and 1366 px), each 22,715 general, 2,114 portal and 140 Staff Work checks. Mock Job → pending completion → reviewed lines → confirmation → issue → View invoice → Finance displayed the matching WS-0001 invoice and excluded the unrelated invoice. Tested pending and paid report summaries. An isolated previous Workshop screen failed the pending completion check at both English widths. Reused the service invoice form directly. Independent pixel comparison of all billing fields remains open.
- npm run build initially failed on estimate typing, corrected. Updated the empty PLAN fixture to expect pending completion. Firebase demo-mc-workshop Firestore emulator and functions/test/workshop.cjs passed including no early billing, denied staff access, changed currency/revision/total, concurrent retry, single invoice, paid status, member isolation and retained completed history. Completed work and paid state were seeded in the emulator. node test/memberPortal.cjs passed for service billing.
- No live data or payments, external accounting, offline recovery or delivery tested. No release. Changed quantities and extra tax are outside this local matching-scope path. Confirm the billing policy before using it on differing work.

### Phase 6A — branded private link replacement

The transaction mock now rejects reads after writes. After correcting a duplicate test variable, the previous admin replacement failed in initialisePortalBrand. Moved branding before old token deletion. Firebase npm run build passed and node test/memberPortal.cjs passed twice for missing and existing branding, old token invalidation and stale expiry rejection. Local mocks only. No live replacement or deployment.

### Phase 6A — email-only private records, local

- In an isolated pre-change WebApp, the new checks detected the duplicate directory actions, the manual input without email and missing reception guidance. Initial integration failed to load the inline facts until the panel was attached before mounting. The direct End private access comparison caught Roboto instead of Tahoma in Arabic at both widths. Reused the RTL rule.
- Two final npm test passes in Chrome, seven languages at 390 and 1366 px. Each passed 22,603 button and accessibility checks, 2,114 portal checks and 140 Staff Work checks. Directory Manage opens scoped boat records and link controls. Staff screens expose only session revocation in private actions. Checked font, colour, alignment, wrapping, padding and clipping against the boat dialog. Guest mocks cover unavailable email, email request, unlock, current and prior cleaning records and lock.
- Firebase functions npm run build and node test/memberPortal.cjs passed locally with mocked storage and mail. Covered missing registered email, refusal of staff issuance and pending legacy codes, recipient binding, expiry, replay, throttling, lock and isolation. No live mail, production session or release verified. Live link changes and concurrent/offline recovery remain untested.

### 8A.5 Workshop history — local checks

- Old isolated UI failed in both staff and member views at all seven languages and both widths. Two final npm test passes each recorded 22,729 general, 2,114 portal and 140 Staff Work checks. Mocked WS-0001, AED 1,400, one card per view, existing title styles, expandable details, privacy on lock and seven recurring visits. Header branding fix included.
- Functions build and demo Workshop and rules emulator passed. Offline memberPortal.cjs passed both handlers, current status on reread, no public history, correct member key and no internal costs. The test initially deleted an existing fixture name and broke a cleaning assertion. Restoring the original fixture fixed it without changing the assertion. No production read, write, deployment or live portal test.

### 8A.3 Workshop estimates — local verification

- User screenshots confirm WS-0001 email receipt, PDF, member confirmation prompt and staff Approved status with job Scheduled. Missing marina branding reproduced in the isolated previous review in 14/14 cases. Sharing displayBrand and returning portalBrand passed both local npm test runs (22,729 general, 2,100 portal and 140 Staff Work checks each). Browser fixtures compare the member header image, name, placement and fallback. Build, memberPortal.cjs and demo Workshop emulator and rules passed including cross-marina branding and invalid logo fallback. Live header unverified. Source inspection of GuestBoatService.js, OwnerRecords.js, boatServiceRequests.ts and serviceQuotes.ts confirms the email review is separate from service lists.

- Release stopped on Italian 390 Workshop Yard reference [name=title]. With a 180 ms stylesheet delay the isolated previous build failed the new first-draft stylesheet readiness assertion in 14/14 cases. This reproduces early rendering, not the exact original computed property difference. The fix loads yard-storage.css in index.html. Both local npm test runs retained the delay and original comparisons and passed all 42 cases (22,729 general, 2,072 portal, 140 Staff Work checks each). No deployment performed.

- Send for approval (local). The isolated old issue branch failed on missing data-send in all 14 language/width cases. Both final npm test runs passed 22,715 general, 2,072 member portal and 140 Staff Work checks. Mock browser tests cover one dispatch on double click, missing email, expired retry recovery, legacy manual sharing, direct private-card style comparison with Services, read-only opening, approve and decline. The member fixture mounts the component, not a real emailed URL.
- Functions npm run build and offline memberPortal.cjs passed. The demo Firestore emulator ran workshop.cjs and workshop-rules.cjs against both rule sets. Simulated provider failure and retry produced identical mail bodies and idempotency keys, a PDF signature, recipient checks, single decision under concurrency, rejection after email or revision change and expiry, history writes, decline and recovery after retry timeout. Permission denials in negative rule tests were expected. Provider acceptance is distinct from delivery. No live sender, real member, hosted routing, PDF visual inspection, or production writes tested. Release pending.

- Workshop Unit — isolated earlier editor failed the selector comparison in all 14 cases. Both local npm test passes recorded 22,617 general, 1,764 portal and 140 Staff Work checks each. Mocked Chrome checks across seven languages at 390 and 1366 compare Unit directly with Category, check blank required, custom kg, invalid 100, Hours submission, existing each/hours/lot, Job correction with AED 935 costs and unchanged Yard input. No live edits or deployment.

- Follow-up supersedes the Equipment and Inventory comparison gap below. Two npm test runs each passed 22,505 general, 1,764 portal and 140 Staff Work checks. At 390 and 1366 in seven languages, .ui/workshop.js compares the Tasks menu close control with Equipment, Inventory, Document and Workshop assignments and Yard and Workshop estimates. The pre-fix isolated copy failed at Equipment in all 14 cases before reaching the other added assertions. A simulated four-line AED draft verified field labels, values, horizontal fit and display of supplied totals (935 cost, 1,650 selling). This did not test server arithmetic or inspect the live draft.

- Visual correction, local Chrome with mocked data. After correcting an incomplete fixture copy, duplicate variable and missing Firestore mock exports, the isolated prior screen failed all 14 comparisons. The revised screens passed npm test twice (22,337 general, 1,764 portal and 140 Staff Work checks each). Compared actual Task menu, Add work item and Estimate close button dimensions, styling and alignment. Checked five labelled fields, localised OMR unit cost and horizontal overflow at 390 and 1366 in seven languages. No live draft, signed-in deployment or production changes. Equipment and Inventory use the same control but were not individually compared.

- Both final npm test runs passed with 22,323 button and accessibility checks, 1,764 Member Portal checks and 140 Staff Work checks per run. Workshop fixtures cover seven languages at 390 and 1366 pixels, Yard control comparisons, member copy filename and content, private cost exclusion and clearing the editor on marina switch.

- Functions build initially rejected BigInt literal syntax. Using the existing BigInt constructor resolved it. npm run build, node test/staffWorkList.cjs and the demo Firestore emulator passed. functions/test/workshop.cjs exercises real callable handlers with simulated identities, scope and role checks, AE/ES/OM currency resolution, wrong currency, precision, OMR rounding, expiry, duplicate draft requests, stale versions, price locking, private costs, written evidence, sharing dates, verbal rejection, decline, approval, revision, blocked and authorised starts and absence of invoices.
- firestore-tests/test/workshop-rules.cjs loaded both firestore.rules.resilience and firestore.rules.next. Direct completion and unlinking failed before approval as expected. Approved completion and ordinary task completion succeeded. Rules were tested locally, not deployed. Production uses the resilience file in firebase.json.
- The first isolated UI run had a duplicate fixture variable. After correction, the previous screen failed the missing estimate entry check at all 14 language/width combinations. The new UI passed the initial Yard comparison. A subsequent test using fetch on the download URL failed, so the fixture now reads the generated Blob. The harness uses mocked Firebase responses. Live sign-in, native downloads, live delivery, Android sync and production rules were not tested. No billing, messaging or stock writes in the estimate handler.

### Workshop 8A.3 design review only

Currency source review — ownerCatalogue.ts and serviceQuotes.ts resolve the marina country code. BillingCurrency.js supplies countryCurrency and currencyDigits. MemberRevenue.js groups currency totals. Workshop switching and rounding tests remain pending implementation.

Read-only inspection of YardEstimates.js, YardJobCosts.js, yardEstimateCore.ts, yardCostCore.ts and yardEstimates.ts found package-specific entry points, locked revisions and recorded decisions. Yard permits phone and in-person decisions and uses a limited currency list with two decimal places. Workshop needs written evidence and currency-aware calculation. ServiceQuotes.js, serviceQuotes.ts and ownerCatalogue.ts provide member decision and country currency references, including AE/AED and OM/OMR. Service acceptance is tied to its own service records.

For 8A.4, YardPackageInvoice.js and yardInvoiceCore.ts check package and approved revision. Inspect serviceInvoice.ts allocation before reuse. MemberRevenue.js currently selects service quote or boat service request identifiers. A Workshop invoice needs explicit reporting support. Client360Screen.js loads invoices by marina and customer. No runtime checks, production changes or 8A.3 implementation. Acceptance checks in ROADMAP.md remain open.

### Workshop release follow-up

Sami reported deployment and Git push. Local main matched origin/main at a6ef1e5 before this documentation update. Screenshots confirm WS-0001 assigned to Jane Doe, listed as High under Shark, and a Workshop task assigned notification for Inspect engine mounts on the linked Staff Test account at Bandar Al Rowdha. The notification screenshot is from localhost. The hosted build and the signed-in My Work list were not independently verified.

### Completed tasks — local WebApp

Both final npm test runs passed at 390 and 1366 px in all seven languages. Each reported 21,959 general checks, 1,764 portal checks and 140 Staff Work checks.

The isolated previous UI failed the missing completion label check. A first comparison against Safety's fixed Low colour failed. The reference for success messages is the theme-aware Workshop success status. Browser fixtures compare both task views with that reference in Dark, Light and Ocean, check the list against Overdue text styling, preserve strikethrough and cover missing dates, localised completion date and reopened tasks. Mock data only. No permission, persistence or Firebase changes. Live account and device sync untested.

### Task priorities and sorting — local WebApp

Both final npm test runs passed in seven languages at 390 and 1366 px. Each reported 21,735 general checks, 1,764 portal checks and 140 Staff Work checks.

Isolated pre-change npm test failed the new urgency case at both widths across seven languages. Intermediate runs caught a due-date tie and desktop height differences including Arabic. Permanent Chrome fixtures in .ui/run.js mount Tasks and Safety, compare all four badge and strip colours, check High detail text, manual priorities, legacy edit selection, sort control styles against the task editor, all five orders, date boundaries, search, completed filtering, localised dates, scrolling and empty lists. The harness uses mock data. No new backend reads, writes or access controls. Live sign-in, Android, production saves and cross-marina behaviour were not exercised for this change.

### Phase 8A.2 — Workshop scheduling (function deployed, WebApp local)

Crew picker correction, local only. An isolated pre-change WebApp failed the new check for the Documents crew select in all 14 language and width cases. Chrome fixtures open the actual DocumentWorkSheet and Workshop job, compare the options and disabled states plus computed styles on title, instructions, crew, due date, priority and submit. Covers empty roster, all unlinked, five names with one linked, date order, submission lock, retry and return to job. The first npm test run passed. After adding compatibility coverage for the deployed linked-only response and additional crew style comparisons, both final npm test runs passed 21,469 general, 1,764 portal and 140 Staff Work checks each. The final Functions rebuild and emulator rerun also passed. The Functions build, Staff Work list checks and demo Firestore test passed. The emulator returned all five same-marina names, excluded foreign crew, refused unlinked assignments, and verified High and default Medium task priorities. No live roster read or assignment.

- An isolated copy of the prior screen failed the new .ui/workshop.js check for missing work items in all 14 language/width combinations. Two subsequent npm test runs in Chrome passed 21,273 general, 1,764 portal and 140 Staff Work checks each. Mock callable fixtures covered locked, empty and populated states, header/help and chevron references, filtered return, unlinked crew, technician combobox styling against the existing member picker, required fields, reversed dates, pending lock, lost response retry, localised start date, instructions styling and scheduled dashboard. Seven languages at 390 and 1366 px.
- Functions npm run build and node test/staffWorkList.cjs passed. Two firebase emulators:exec runs with demo-mc-workshop and functions/test/workshop.cjs passed using simulated identities. Direct callable tests verified role and marina boundaries, disabled settings, crew links, member and boat linkage, date validation, two concurrent items and a duplicate retry yielding just two boat tasks and two targeted alerts, My Work visibility and completion reflected on the job. Final run also asserted one assignment event for the retried item and rejection of inactive crew.
- Firebase deploy --only functions:workshop succeeded on firstapp-1bcf1005. Firebase functions:list confirmed ACTIVE in us-central1 on Node.js 24. No Hosting release or production data writes. Real sign-in, live bell delivery and Android sync remain untested. Retry identity lasts for the open form only. Reopen the job after an interrupted session to check for an existing item before submitting again.

### Phase 8A.1 — Workshop intake

29 Dec follow-up. User screenshots showed the enabled dashboard and WS-0001 listed as requested. Subsequent local UI changes have not been deployed. Separate isolated runs caught the missing pill and the old text Back control at both widths in all seven languages. Two final npm test runs passed 20,839 general, 1,764 portal and 140 Staff Work checks each. Chrome fixtures compared the Workshop pill, icon and numbered help sheet with Booking Requests and the job chevron artwork, size and styles with Checklists. Checked disabled, empty, populated, draft and detail views, fixed footer, draft preservation and return to filtered results.

Firebase confirmed successful creation of workshop (us-central1, Node.js 24) on firstapp-1bcf1005 after the predeploy build. A live signed-out LIST returned HTTP 401 UNAUTHENTICATED. No signed-in test, activation, job write or Hosting release performed. CLI reported an outdated firebase-functions dependency.

- Two WebApp npm test runs passed in Chrome with 19,411 general checks, 1,764 member portal checks and 140 Staff Work checks each. The Workshop fixture mounts the actual screen with mocked callables at 390 and 1366 in seven languages. Checked restricted staff, disabled and empty states, loading, failed load, unlinked member, searchable linked boat, mandatory fields, duplicate submit protection, same-request retry after uncertain save, job detail, local timestamp, escaped text, search and marina switch during load. Compared combobox computed styles with WhatsApp filing and buttons with shared theme references.
- Firebase Functions npm run build passed twice. With demo-mc-workshop and firebase.emulator.json, functions/test/workshop.cjs passed twice using the callable handler and Firestore emulator. Checked signed-out and staff rejection, manager settings rejection, foreign marina/member, default off, admin activation, invalid inputs, afloat and ashore creation, unique sequential job references, concurrent duplicate and distinct requests, stale ownership, archived boat, shutdown and stale settings. Existing functions/test/whatsappEmulator.cjs also passed including attachment filing, access and notification checks.
- No production data or configuration changes. Browser and backend ran separately. Real sign-in, drawer navigation, deployed callable transport, live permissions, cross-device/offline recovery and large marina load remain unverified. No claim of an end-to-end live pass. No new Firestore rules.

### Local review before the 360° and Tasks release

Sami confirmed remembered member selection, direct document access and the corrected Tasks bottom alignment on localhost. He also reported that the expandable cards, Communication History and Recent Activity looked good. These observations supplement the fixture checks below. Deployment was in progress at handoff. Production verification remains open.

### Boat Tasks nested scrolling

Bottom alignment follow-up. Original Chrome fixture showed an 82px gap at 1366 (81px Arabic). The first adjustment overshot Arabic by 1px. After correction two final npm test runs passed 18,725 general, 1,764 portal and 140 Staff Work checks each. Compared actual list bottoms and height difference against header offset on desktop and kept the 390px height checks. Local mock data only, default fonts and zoom.

Corrected a missing Safety help import in the test harness. The isolated original failed to scroll to the last task at 1366 pixels in all seven languages and passed at 390. Two final npm test runs passed with 18,718 general, 1,764 portal and 140 Staff Work checks each.

Mounted TaskScreen and SafetyScreen with mock records. Compared list height, overflow, containment, spacing and typography. Checked empty state, scrolling through 12 tasks, stationary header and filters, local due dates and switching to one completed task. No live session, subscriptions, permissions, task writes or offline changes exercised. CSS-only application change.

### 360° Recent Activity expansion

Local Chrome, seven languages at 390 and 1366 pixels. After correcting a duplicate variable in the test, the isolated previous implementation failed the activity preview check in all 14 cases. Two npm test runs passed with 18,452 general, 1,764 member portal and 140 Staff Work checks each.

- Checked no matches, five entries, 11 expanded entries, collapse, existing date order and eight filtered matches (+3). Compared title and toggle styles with Documents.
- Verified maintenance, safety and document details with overlapping sample IDs, focus on the assigned berth card, and blocked stale and cross-marina clicks. Mock data only. Live access, offline behaviour and concurrent changes were not tested.
- A separate task-list CSS edit appeared after the test runs. It was left untouched and is outside this verification.

### 360° Communication History expansion

Local Chrome fixtures across seven languages at 390 and 1366 pixels. The isolated prior version and initial implementation failed the five-visible check. Moved inline display to CSS and hid collapsed rows explicitly. Two corrected npm test runs each passed 17,052 general, 1,764 portal and 140 Staff Work checks.

Verified 20 mixed entries (+15), nine WhatsApp (+4), five calls, empty filter and six emails (+1). Checked collapse, filter reset, newest-first ties, local dates, nested email controls and computed summary styles against Documents. Existing latest-50 query and session guards unchanged. No live access, email writes, offline or concurrent changes tested.

### 360° expandable records — 28 Dec 2026

The isolated previous screen failed Safety expansion in all 14 Chrome cases. An initial run encountered duplicate mock IDs for open and closed tasks. Corrected the fixture and retained title matching. Two subsequent npm test runs each passed 16,786 general, 1,764 portal and 140 Staff Work checks across seven languages at 390 and 1366 pixels.

- Checked empty, threshold, expanded and collapsed counts for Safety (13), Tasks (11 open plus a closed task), Equipment, Inventory and Alerts. Verified first and last record titles open the matching shared sheets, blocked stale-context clicks and compared record styles with Documents.
- Local fixtures only. Live permissions, cross-marina switching, offline/concurrent changes and follow-on actions inside detail sheets were not exercised. No deployment.

### 360° member selection and document access — 28 Dec 2026

Local Chrome with mock data, seven languages at 390 and 1366. Isolated prior copy failed both remember member and open document assertions in all 14 cases. Two final npm test runs each passed 11,774 general, 1,764 portal and 140 Staff Work checks.

- Selection — mounted the real picker with mock customer and boat reads, selected Sarah from Tom, removed direct route and remounted. Sarah returned. Preference checks covered other users, marina, absent UID, unavailable choice and explicit link.
- Documents — empty, five and nine rows, first and expanded title clicks, stale view blocked, matching title and metadata styling, existing detail sheet and WhatsApp preview/download controls. Existing restricted-role check retained.
- Live authentication, real file retrieval via this route, blocked storage, offline and concurrent tabs untested. No release.

## 28 December 2026 — WhatsApp filing and 360° Client View

Two final npm test runs each passed 11,662 general checks, 1,764 portal checks and 140 Staff Work checks across seven languages at 390 and 1366 px. git diff --check passed.

User screenshots show Saved in Documents, the corresponding Communication History entry and the filed image in Shark’s document detail sheet with attachment controls. Both the dismissal and filing entries showed the original 15:11 receipt time. The 360° Documents preview stopped at five with a static count.

Local Chrome regression coverage in .ui/run.js uses mocked data. Separate isolated copies failed the saving feedback, history tie order and four-more disclosure tests in all 14 staff cases. An initial test clicked before the confirmation sheet opened. The corrected fixture waits for its open state, checks one save request and waits for its closing animation. The first expansion implementation failed the collapsed row count. Explicit closed-state styling corrected it.

- Filing checks exercise a delayed rejection, re-enabled retry, duplicate submission guard, translated pending button and status, shared primary button styling and success.
- History checks compare receipt dates and row styles, WhatsApp filtering, dismissal before a later filing in input, newest action first in output and restricted staff access.
- Documents checks use the actual card renderer with synthetic lists of zero, five and nine documents. Verify native disclosure focusability, expansion, collapse, expiry priority, ninth file visibility and matching title and metadata styles. Keyboard activation and signed-in live behaviour of these new UI changes remain untested. No database, permission or backend changes.

## Public website checks

Prior local Chrome checks covered eight languages at 320, 390, 683 and 1366 px. External traffic was blocked. Screenshots are in the local evidence folder `~/.codex/visualizations/2026/12/22/01a29e35-d2cb-7991-b243-1d31fff49b14/`.

- **Why choose MarinaControl?** Checked six cards, overflow, local destinations, keyboard menus, language switching and Arabic direction. The user subsequently confirmed deployment. Screenshots use the prefix `why-`.
- **Homepage and sidebar** The initial mobile keyboard check failed in every locale. The fallback theme hid navigation links. After excluding the sidebar, both links opened the localised page by keyboard at all four widths. Language switching passed at 390 px. Screenshots use `home` and `nav`. Deployment unconfirmed.
- **Compare marina software** Checked 14 cells per language against prepared copy, both review dates, disclaimer, supplier links against the source list, local paths and page overflow. Exercised table focus, keyboard menus and mobile language switching. Screenshots use `cmp`. The review date comes from page 3 of the 27 December 2026 Partner Edition. External supplier claims and links were not independently verified. Deployment unconfirmed.
- **Known limitation** Floating cookie and accessibility controls can obscure text at some scroll positions.

## Phase 7B.2d — dismissal and recovery

Released 27 December 2026. Firebase confirmed ACTIVE managewhatsappattachment-00003-hec and listwhatsappattachments-00003-hiw. deploy.ps1 repeated the passing UI counts and published Hosting b56eb1466728849a. Verified all seven changed runtime files by SHA-256 from marinacontrol.co.uk. Firebase warned about the installed firebase-functions version. No dependency changes.

- Functions build, whatsappInbound.cjs, whatsappAcknowledgement.cjs and whatsappEmulator.cjs passed twice. Firestore emulator with synthetic users and mocked storage verified access restrictions, invalid reasons, original expiry, retained download, dismissed and stale filing refusal, matched Communication History, duplicate concurrent actions, private audit and two unread alerts for two reviewers with exact target. No change in booking count. No outbound sender in the review path.
- Early browser tests selected an animating confirmation and a stale card. Updated waits to observe closure and pending state. Isolated missing action failed all 14 cases. Two final npm test runs each passed 10,514 general, 1,764 portal and 140 Staff Work checks. Mocked Chrome at 390 and 1366 px in all seven languages covered chips and empty queue, cancellation, reason, escaped staff name and localised time, preview availability, restore, preserved booking and notification click. Compared Dismiss against Download and reason against the booking selector across three themes.
- Pre-release revisions managewhatsappattachment-00002-mew and listwhatsappattachments-00002-tiz. Hosting c9790887678389a7. No production message mutation in tests. Signed-in live dismissal, restoration and bell delivery remain unverified.

**Post-release user verification.** The user reported that dismissal, finding the item under Dismissed and restoring it to the actionable list worked. This supersedes the pre-release status for that workflow. On 28 December 2026, the 15:11 photo appeared under Dismissed with reason Other at 15:18. The user confirmed that Restore returned the message and the bell count increased by one. This verifies live delivery for the test account.

## Phase 7B.2b–c — released with the WebApp

The combobox results below describe the earlier local test stage. The later release included the picker and filing changes. The user confirmed the approved repair for the existing 16:19 PDF at client 5. Automatic bell delivery for a newly received supported PDF remains unverified.

Combobox update. Chrome detected white-space normal versus pre against Decline reason. Corrected the inputs and retained the comparison in dark, light and ocean. Isolated hidden-results copy failed all 14 staff cases. Two final npm test runs each passed 9,506 general, 1,764 portal and 140 Staff Work checks. Mocked seven languages at 390 and 1366 px covered visible matches during typing, empty results, Escape, arrow and Enter, click selection, boat reset and submission. No live test or release.

Picker follow-up. Two npm test runs each passed 8,442 general, 1,764 portal and 140 Staff Work checks. Mocked browser data across seven languages at 390 and 1366 pixels covered alphabetical order, both filters, no-boat guidance, clearing stale boat choices and submit gating. An isolated copy restoring the prior exclusion failed all 14 staff cases. Functions npm run build, whatsappInbound.cjs, whatsappAcknowledgement.cjs and whatsappEmulator.cjs passed. Firestore emulator returned the member with an empty boat list and rejected filing against archived and unrelated boats. No live member lookup or deployment.

- Functions npm run build, node test/whatsappInbound.cjs, node test/whatsappAcknowledgement.cjs and node test/whatsappEmulator.cjs with the local Firestore emulator passed. Injected storage bytes, real PDF rasterisation, image preview, download, role and tenant rejection, invalid selections, concurrent filing, document and communication linkage, expiry and rollback checks. No production writes.
- First npm test caught a font weight discrepancy against Decline reason. Moved label styling onto the text. A temporary status-only copy failed all 14 new staff cases on missing Preview. Two final npm test runs each passed 8,344 general, 1,764 portal and 140 Staff Work checks. Chrome with mocked callables, seven languages, 390 and 1366 px. Compared all three selectors with Decline reason across dark, light and ocean. Exercised filename, size, offline retry, pagination, download link interception, confirmation payload, restricted role and reopening a saved fixture in Document Details.
- No signed-in production test, real Storage download, OS file save, automatic open-screen refresh or live success alert verified. Browser and backend tested separately. Prior live evidence below applies to intake and routing only.

## Phase 7B.2a — deployed for client 5 only

Follow-up to the 15:11 photo test on 28 December 2026. The user confirmed the original was PNG and the alert opened the matching WhatsApp message in Booking Requests. The caption and time matched. The screen showed attachment.jpg (14.1 KB), Preview, Download, Save to documents and Dismiss. The user confirmed Preview worked and showed the original marina logo inline. The user saved the download and confirmed the image opened intact. The actual stored image format remains unverified.

28 December 2026, 15:11. User sent a photo with a caption and showed a fresh unread WhatsApp attachment received alert. File format, click destination, preview and download were not shown. The older text alert displayed BOOKING WHATSAPP MESSAGE above the correct title. The separate booking alert predates the photo.

- 16:19 live PDF stored, user saw it in Booking Requests, no notification created. Local worker correction only. Functions build, signed mocks, classification and emulator passed. Two successful attachments and two failure cases produced four unread success alerts and four failure alerts across two recipients. Successful alert IDs matched the lookup. No live success notification verified. Mixed booking and attachment duplication and open-screen refresh remain unverified.

- Alert correction before release. User reported live Fleet Maintenance redirect and confirmed localhost opens Booking Requests. Unfixed isolated copy routed to maintenance in all 14 staff cases. Two npm test runs passed (6,734 general, 1,764 portal, 140 Staff Work). Mocked alert click and target selection, escaped caption, unsupported status, pending attachment and booking deduplication. Functions build, webhook and acknowledgement tests passed. Firestore emulator verified recipient-specific mapping, caption, metadata limits, manager/admin access and staff, anonymous and other marina denial. Initial checks were local only.
- After approval Firebase confirmed listWhatsAppAttachments (us-central1) and the deploy.ps1 Hosting release. Release checks passed (6,734 general, 1,764 portal, 140 staff). Three hosted scripts matched local hashes. Live unsigned request returned 401 and allowed the site origin. Read-only metadata confirmed the original caption, three matching alerts and zero bookings. Signed-in production click not verified.

- Approved deployment. Firebase confirmed both europe-west2 workers and us-central1 whatsappWebhook active, cleanup enabled hourly. Live rules matched local, no public bucket bindings or public default ACL. Confirmed receiving route, worker bucket and access token binding. No flags before, only 5 enabled after readback. Firebase required explicit retry acknowledgement and granted runtime access to the token. Live supported media transfer, alert display and expiry pending evidence.
- 27 December 2026 15:13 UTC, client 5 signed text/plain attachment recorded as unsupported with zero transfer attempts, zero matching staging objects, zero matching booking requests and three matching staff notification records. No file contents accessed.

- Final repeat passed with added checks for concurrent workers, recovery after a simulated expired URL, a file without a caption and preservation of saved records during expiry.

- Functions build, test/whatsappInbound.cjs, test/whatsappAcknowledgement.cjs and test/whatsappEmulator.cjs with test/whatsappAttachments.cjs. Initial attachment fixture failed to resolve the Firebase test library. Corrected to use firestore-tests, then passed with the deployment-selected firestore.rules.resilience in an isolated demo project. firebase.emulator.json normally selects firestore.rules.next. No rules changed.
- Verified signed fixtures, concurrent duplicate intake, existing text and proposal paths, booking caption deduplication, insurance suppression, unsupported media, decoded JPEG/PNG, parsed PDF, invalid content, size and checksum failures, URL origin rejection, three transfer attempts, manager/admin failure alerts, inaccessible staging records for direct clients, disabled queue and expiry. Real Firestore emulator, simulated Meta HTTP and in-memory file writes/removals. Storage rules reviewed for default denial outside inspection paths. No live token, bucket, notification UI, scheduled invocation or production tests. Content checks do not establish malware safety.
- Rollback with approval via whatsapp_attachment_modes/5. Set enabled false to stop new capture. In-flight transfers may finish privately. Existing staged data remains subject to expiry. Saved documents are excluded. No automatic replay of missed media.

## Phase 7B.1 — function and WebApp deployed

- User confirmed picker appearance locally. Approved deploy.ps1 passed 6,706 general, 1,764 portal and 140 Staff Work checks. Firebase Hosting confirmed website and WebApp release. All six changed runtime files matched local SHA-256 hashes on marinacontrol.co.uk. No signed-in production writes tested.

- Picker correction, local. Isolated unfixed copy failed all 14 staff cases with white versus #17212c. After sharing booking-editor-select, npm test passed twice (6,706 general, 1,764 portal, 140 Staff Work each). Chrome compared the populated picker and option with the actual Decline reason select tag in a reference sheet across dark, light and ocean, seven languages, 390 and 1366 px. Checked computed colours, font, border, radius, padding, alignment, wrapping rules and fit. Mock data, no live writes or OS popup pixel capture.

- Localhost regression reported after the first checks. A failed LIST call hid Fethiye_2 booking controls. The new mixed fixture failed on the prior code in all 14 staff cases in an isolated copy. After the fallback fix npm test passed twice with 5,740 general, 1,764 portal and 140 Staff Work checks each. Verified dated booking title and controls alongside two insurance messages with and without an earlier acknowledgement. Simulated failures only. No deployment.

- Final npm test passed twice in Chrome, each with 5,698 general checks, 1,764 portal checks and 140 Staff Work checks. Mocked Booking Requests at 390 and 1366 across seven languages covered local time, escaped content, shared card typography, fit, single presentation, assignment, booking recovery, retained list size on conversion, dismissal, ordinary controls and connection failure. No separate visual review of every theme or live end-to-end test.

- Functions npm run build, node test/whatsappInbound.cjs and node test/whatsappAcknowledgement.cjs passed. Signed mock fixtures preserve booking intake and proposal replies. No live sends.
- node test/whatsappEmulator.cjs passed with isolated Firestore and firestore.rules.resilience. Callable tests used simulated identities. Verified manager/admin, rejection for staff, foreign marina and anonymous callers, inactive and foreign member rejection, one history write under concurrent assignment, existing automatic capture protected, booking recovery without an extra request, retained dismissal and Legacy rejection. Decision notification source requires approval or decline, neither of which is written by these actions.
- Initial browser fixture failures included a duplicate variable and missing Firestore imports. Corrected the fixture and isolated unrelated booking tools. In a temporary copy bypassing message routing, all 14 staff cases failed the single presentation assertion as expected.
- Firebase confirmed creation of reviewWhatsAppMessage in us-central1. Localhost preflight returned 204 and anonymous LIST returned 401 UNAUTHENTICATED. WebApp released after approval. Mode changes require reopening Booking Requests to clear its view cache. The server rechecks mode on every action. Legacy leaves saved resolutions intact. A previous WebApp build would show retained NEW records again. Live routing, automatic member match, production permissions and multi-device recovery remain unverified.

## Phase 7B.0 — automatic berth acknowledgement

- Firebase confirmed successful update of notifyNewBerthBookingRequest (europe-west2) only. Verified active client 5, created its previously absent mode document and read back protected. No other marina settings changed. User screenshots on 26 December show no immediate acknowledgement for the 23:26 insurance question and a correct acknowledgement for the 23:28 berth request.

- Before the change the user demonstrated a live insurance enquiry in Booking Requests, its berth acknowledgement and the same unmatched message in staff review. This confirms Phase 7A unmatched capture. Unique-member live capture is still unverified.
- Functions build, test/whatsappInbound.cjs and test/whatsappAcknowledgement.cjs passed twice. Signed webhook fixtures preserved enquiry and proposal paths. Eleven positive and seventeen negative examples covered seven languages, including the original insurance question and an electricity complaint. Pattern matching is conservative and cannot guarantee intent for arbitrary text.
- test/whatsappEmulator.cjs with isolated Firestore and deployment-selected rules passed. Verified Legacy default, Observation, Protected, invalid mode suppression, independent second marina, concurrent claim, blocked client configuration writes and rollback. A withheld event stayed withheld after rollback. No external message was sent by the tests.
- Rollback for client 5 only, with production approval: in project firstapp-1bcf1005 → Firestore (default) → whatsapp_ack_modes → document 5, change the string field mode to legacy. Read back the field. No redeployment required. New decisions resume Phase 7A acknowledgements including ordinary messages. Existing decisions and in-flight sends are unaffected. Use observation to keep sending while recording decisions, protected to suppress unclear requests. Do not delete decisions or replay triggers. A code-level rollback would require separately approved redeployment.

## Phase 7A

**28 December 2026, 15:06 — repeat history check.** The user screenshot shows two distinct incoming WhatsApp entries, the second insurance question marked #2 above the 14:51 original. Each appears once. The screenshot does not show the navigation path from the bell.

**28 December 2026 — user screenshot after deployment instructions.** Bandar Al Rowdha shows one unread alert with WhatsApp, New WhatsApp message and Open Booking Requests to review the message. Wording passed. The screenshot does not establish the clicked destination or deployment version.

**28 December 2026 — text bell correction, local tests.** The prior notification screen failed the new .ui/run.js test in an isolated copy for all 14 staff cases. Two npm test runs passed with 10,514 general checks, 1,764 portal and 140 Staff Work checks each. Mocked Chrome compared the rendered message and booking cards, including styling, overflow and time, at 390 and 1366 px in seven languages. The new test verified local labels, read action and requestId route. The destination selection was reviewed in source, not tested end to end on production.

Functions npm run build and node test/whatsappInbound.cjs passed. Local Firestore emulator run of node test/whatsappEmulator.cjs verified insurance text, clear berth request, web and legacy classifications, concurrent retries, eligible recipients and marina isolation. Existing history, reply, acknowledgement and attachment tests passed. No production sends or data changes. At this stage release and a fresh alert remained open.

**User live check, 28 December 2026 at 14:51, client 5.** After the test sender number was linked to one member, the insurance question appeared once as incoming WhatsApp in the previously empty Communication History for that member. Booking Requests showed Saved to history. The bell increased from 1 to 2 and opened the correct message, but incorrectly labelled it New berth booking request. The user confirmed that the sender received no automatic berth booking acknowledgement. This was a text message, not a PDF or restore test.

### Parallel capture — deployment evidence

Firebase confirmed Hosting (624 files) via deploy.ps1 after 5,446 general, 1,764 portal and 140 Staff Work checks. Hosted WhatsAppReplyReview.js matched local source. Route and outbound phone ID matched the approved marina 5 configuration. Firebase required explicit acknowledgement of billable retries on the new trigger. The trigger and review function were deployed before the webhook. All three listed ACTIVE. A credential-free GET returned 403. No live message, confirmation or end-to-end booking tested.

### Parallel capture — local verification

- npm run build and node test/whatsappInbound.cjs passed. Mocked signed delivery covered an explicit berth request, a yacht asking for space without booking keywords, insurance and electricity queries, acceptance, rejection, UUID, quoted proposal and unmatched context. Reply recording left booking approval and pending proposal state unchanged. Capture failure after booking commit followed by retry and duplicate delivery kept one enquiry and one history entry. Cross-marina numbers, shared and inactive members, dismiss permissions and blocked booking linkage passed.
- node test/whatsappEmulator.cjs passed twice against an isolated Java 21 Firestore emulator with firestore.rules.resilience. Concurrent webhook deliveries with two distinct texts produced two enquiries, one history row and one unassigned review after concurrent manual trigger invocations. Receipt payloads cleared. Client receipt writes and unauthorised reads were denied. Final run also verified delayed capture after reassignment goes to review.
- Existing booking fallback remains intentional. Ordinary text can create a booking enquiry and trigger its existing outbound acknowledgement. The history trigger sends nothing. All inbound text requires a marina-scoped customer projection scan. Changed member records since intake are conservatively routed to review. No historical backfill or live refresh.
- Untested here: live Meta signatures and routing, Firebase event delivery and retry scheduling, outbound confirmations, staff decisions in production and load. No UI changes in the parallel revision. Prior WebApp coverage below remains applicable.

### Earlier local version — superseded routing tests

The prior webhook read the first message, used a fixed marina and treated non-reply text as a booking. The revised handler checks signatures on the raw body, processes batches and uses a server-controlled channel mapping.

- Functions — npm run build and node test/whatsappInbound.cjs passed with mock Firestore. Covered verification challenge, missing signature, inactive and unmapped channels, separate marinas sharing a sender, duplicate delivery, failure then retry, timestamps, reception and insurance queries, berth booking, pending reply, ambiguous context, shared numbers, removed and inactive members, role and review action checks. Existing staffWorkList.cjs and memberPortal.cjs suites passed.
- Local Firestore emulator — node test/whatsappEmulator.cjs with FIRESTORE_EMULATOR_HOST pointing to an isolated loopback instance on Java 21 passed. Uses a unique demo project and deployment-selected firestore.rules.resilience, separate from firebase.emulator.json's firestore.rules.next. Concurrent signed retries produced one history entry and one unmatched review for two different senders, no booking. Admin and manager reads passed. Staff, anonymous and foreign marina reads and direct review writes were denied as expected.
- WebApp — npm test passed 5,446 general, 1,764 portal and 140 Staff Work checks. Mocked history and review views across seven languages at 390 and 1366 pixels included local dates, escaped text, empty and populated queues, no booking link for unmatched messages, access and marina checks. Restoring the prior review panel in an isolated copy failed all 14 new review routing cases as expected.
- Limits — separate simulated webhook and browser tests. No live Meta delivery, live role checks, production data changes, load testing or deployment. Matching scans a projection of marina customers per general text. Free text routing is heuristic. References, quoted replies and reply-like prefixes follow legacy reply handling first. Explicit berth phrases use booking intake. Unusual wording or languages may be misclassified. No historical backfill, live push into an open history, general outbound replies or attachment capture.

### Release prerequisites for parallel capture

Before releasing, configure WHATSAPP_APP_SECRET (Meta app secret), WHATSAPP_VERIFY_TOKEN (matching the callback verification value) and WHATSAPP_INBOUND_ROUTES in Firebase Secret Manager. Routes are a JSON object keyed by WhatsApp Business account ID and receiving phone number ID joined with a colon, with positive numeric marina IDs as values. Example with fictitious IDs only: {"100:200":5}. Include the existing booking channel. Unmapped channels are ignored. Confirm existing outbound booking number compatibility before enabling other channels. Do not put secret values in source or chat.

Future releases require approval for reviewWhatsAppReply, captureWhatsAppHistory, whatsappWebhook and WebApp Hosting. Deploy the review support and history trigger before enabling the updated webhook. Verify channel binding first. Unmapped numbers are ignored even for bookings. Verify on an authorised test number with a known member, a non-member and an existing booking reply before calling it live.

## Daily Operations translations (local)

Chrome regression checks in `npm test` verified the sidebar, Export Data entry, active report tab and four daily row labels in English, Italian, Spanish, French, Turkish, Greek and Arabic at 390 and 1366 pixels with fixture data. Restoring the old sidebar key in an isolated copy failed all 14 staff cases. Hosted behaviour and rendered Daily Operations PDFs were not tested.

## Phase 6C.2 — Member Services revenue (local)

- Browser regression suite `npm test` passed with 5,250 general checks including reporting, 1,764 member portal checks and 140 Staff Work checks. The real Reports screen was mounted with simulated Firebase data at 390 and 1366 pixels in seven languages. The Export Data link, default category, Member Services selection, return to General, Help, date filtering and empty state were exercised.
- Mixed AED and EUR fixtures covered one-off and recurring receipts, confirmed partial payment, unknown partial amount flagged for review, unpaid balances, priced and unpriced completed visits, category and boat rows, duplicate visit exclusion, voided invoices and unrelated General and visitor charges. The PDF test checked filtered table content using a simulated jsPDF writer. It did not inspect a rendered PDF.
- Staff access, wrong marina response, foreign invoices and cached invoice snapshots followed by recovery were exercised. Initial French and Greek filter overflow failed at 390 pixels. Stacking narrow filters fixed both. Counting unlinked invoices in an isolated copy failed all 14 staff cases as intended.
- No production calls, accounting writes or release. Live Firestore access, concurrent updates, external accounting, actual connectivity loss and hosted PDF rendering remain unverified. Reopening Member Services reloads completed work from Service Requests. Older manual invoices without a service reference cannot be attributed automatically.

## Phase 6C.1 — Member Service Revenue Tracking (local follow-up)

- Placement and visibility passed. Two local Chrome runs of `npm test` passed with 4,592 button and accessibility checks, 1,764 portal checks and 140 Staff Work checks. The staff fixture checks all seven scheduled lines under prices, completed states and review at 390 and 1366 pixels across seven languages. Removing the lines in an isolated copy blocked all 14 staff cases.
- Staff confirmation passed. The final browser run submitted both catalogue and manually priced cleaning fixtures, checked 5.125 OMR and verified the billing form disappears. A separate Chrome run with mocked Finance dependencies checked individual catalogue and cleaning links, mismatched or missing IDs and ordinary invoice listing.
- Payment state and integrity passed. Temporary TypeScript build, memberPortal.cjs and staffWorkList.cjs passed with in-memory Firestore. Cases included awaiting invoice, invoiced, partial, paid, explicit and date-based overdue, valid and mismatched live-balance fixtures, missing invoices, approval, ownership, roles, retries and marina isolation. Both the single cleaning request and all-boats desk were exercised.
- Open limits include production payments, real Firestore concurrency, offline recovery and hosted verification. Date-based overdue begins after the due date in UTC. Older unlinked manual invoices require human review. No release of this follow-up.

## Phase 6C.1 — backend release

Firebase predeploy TypeScript build and targeted update of `boatServiceStaff` succeeded on firstapp-1bcf1005. A separate `firebase functions:list` check returned ACTIVE in us-central1 on Node.js 24. No Hosting release or live invoice test performed.

## Phase 6C.1 — local member visit invoicing

- Final `npm test` passed with 4,004 button and accessibility checks, 1,764 member portal checks and 140 Staff Work checks. The Chrome fixture uses mocked calls in seven languages at 390 and 1366 pixels. It opens a completed one-off visit alongside scheduled visits, confirms the charge, checks the request and verifies replacement by the invoice reference and View invoice. Removing billing controls in an isolated copy blocked release in all 14 staff cases.
- An independent local Chrome check mounted InvoiceScreen with mock dependencies. A linked visit showed only its invoice, a missing visit showed no records or add prompt, and ordinary Finance showed both fixtures.
- Built Firebase Functions with `node node_modules/typescript/bin/tsc --outDir <temporary directory>`. Both `node test/memberPortal.cjs` and `node test/staffWorkList.cjs` passed against the temporary build using in-memory Firestore. The recurring test now issues a real handler request after approval and verifies member visibility, separate visits, retry safety, missing or altered links, conflicting numbers, changed ownership, permission checks, stale approval, marina isolation and price/date validation.
- Initial test setup failures (duplicate variable and missing payment mock) were fixed before rerunning. No open failures. Live Firestore contention, offline reconnection, actual payments, visitor billing end to end and hosted behaviour were not tested. Legacy manual invoices without a visit reference require staff review. No deployment.

## WebApp cookie settings icon (local)

Both runs of `npm test` passed with 3,248 button and accessibility checks, 1,764 portal checks and 140 Staff Work checks. The local Chrome staff fixture loads the WebApp consent script, rejects optional cookies and reopens settings. Seven languages at 390 and 1366 pixels cover the 54 px circle, white outline, colours, centred 32 px glyph, keyboard focusability, accessible label and three standard dialog buttons.

Adding `mc-button` back to the floating icon in an isolated copy failed all 14 cases on shape, outline, colour and centring. No live analytics or deployment tested.

Use this evidence with [FEATURES.md](FEATURES.md) and [ROADMAP.md](ROADMAP.md). Recheck changed behaviour locally. Record the environment, outcomes and remaining limits with each update. Never record private links, codes, customer details or credentials here.

## Prior evidence from the user

- WhatsApp booking screenshot — a booking timeline shows an inbound enquiry, sent proposal, owner reply for review, date acceptance and separate booking approval. A deleted member label appears on the historic record. No inference about current member identity or automatic general message capture.
- User confirmed manual member communication logging and member email tools before Phase 7A. See the [local automation checks](#phase-7a) for subsequent evidence.

- Phase 6A signed off. Two marinas received codes and unlocked the portal. Manual locking, rejection of a previously used code, standard delivery, reply address and branding fallback were demonstrated.
- The user previously verified staff assignment and completion. The supplied staff and portal views showed matching invoice numbers and amounts and the portal PDF action. Reuse this evidence for existing functionality. Screenshots alone do not prove that a payment or download succeeded.
- Phase 6B live backend with local WebApp. A fortnightly wash from 4 January through 29 March 2027 produced seven visits at AED 150 each, AED 1,050 total. The user saw new request, cancellation and quote acceptance alerts, confirmed scheduling and saw individual crew assignment controls. The initial out-of-order display was corrected and the user reported it looked good.
- The user demonstrated the Members shortcut with live directory entries and active status on localhost.

## 23 December 2026 — Phase 6B

WebApp revision 2585b29. Firebase Functions revision 16ed785 plus local directory and regression changes. Tests use mock data unless stated otherwise.

| Check | Evidence |
| --- | --- |
| WebApp browser suite | npm test passed across 42 combinations, seven languages at 390 and 1366 pixels. 3,150 button and accessibility checks, 1,764 member portal checks and 140 Staff Work checks. Includes directory search, roles, notification routing, quote controls, chronological dates and lock behaviour. |
| Negative UI checks | Earlier isolated copies failed when sorting was removed, when the notification opened the wrong view, when the Members shortcut was removed and when the former label was restored. |
| Functions build | TypeScript compiled from functions/src into a temporary directory. Run node node_modules/typescript/bin/tsc --outDir followed by an isolated output path from FethiyeMarina/functions. Set NODE_PATH to that project's node_modules and MEMBER_TEST_LIB and STAFF_TEST_LIB to the compiled output. |
| node test/memberPortal.cjs | Passed. Exercises real handler code against in-memory Firestore. Seven fortnightly visits have distinct task links, agreed dates and price. Scheduling retries create no duplicates. Covers one-off requests, month ends, leap years, staff notifications, permissions, changed ownership, cancellation and marina isolation. |
| Staff Work integration | The portal test now calls Staff Work for assignment, start, submission and approval. It checks stale revisions, unauthorised approval, retry safety, completion in the portal, preservation of in-progress work and denial of a cancelled visit start. |
| Member invoices | The portal test checks that approval creates no automatic invoice. An issued invoice fixture is visible with the agreed outstanding amount. Other owners, other marinas and drafts are excluded. Cancellation preserves the invoice. This tests the invoice read path, not a new invoice issuance or payment. |
| node test/staffWorkList.cjs | Passed pagination, ordering, tenant isolation, revalidation, crew links and read budgets. |
| Public hosting before release | Read-only HTTP checks on marinacontrol.co.uk/webapp returned 200. ServiceQuotes.js contained repeatFields but lacked orderVisits. Drawer.js and BoatServiceRequests.js lacked the new directory entry and action. OwnerRecordLabels.js still used Owner documents. Release pending. |

No unresolved failures in these local suites. Real simultaneous Firestore transactions, network interruption and recovery on live devices, live payment processing and Android parity were outside this round. No production writes were made for this verification.

## 23 December 2026 — Phase 6B Hosting release

The user ran deploy.ps1. The UI suite passed 5,054 checks across 42 combinations. Firebase reported 605 files in public and confirmed release for firstapp-1bcf1005.

After release, eight public WebApp files returned HTTP 200 and matched local source after normalising line endings and trimming outer whitespace. Checked Drawer.js, BoatServiceRequests.js, ServiceQuotes.js, OwnerRecordLabels.js, work-panels.css, NotificationsScreen.js, OwnerCatalogue.js and OwnerCatalogueLabels.js. This supersedes the earlier pending status. The check did not exercise authenticated production workflows or audit unrelated website pages.

## Phase 6C.1 — Member Service Revenue Tracking release

The user supplied successful deployment output for boatServiceStaff and Hosting. A separate Firebase listing showed ACTIVE in us-central1. The five hosted WebApp files matched local source after normalising line endings and trimming outer whitespace (ServiceQuotes.js, BoatServiceRequests.js, InvoiceScreen.js, AddInvoiceSheet.js and owner-records.css). No authenticated production invoice or payment was exercised.

## Subsequent Hosting release and evidence boundaries

- The WebApp deploy.ps1 run passed 5,348 button and accessibility checks, 1,764 member portal checks and 140 Staff Work checks. Firebase confirmed Hosting release with 617 files. Live English and Arabic partner pages returned HTTP 200 and matched local HTML. The translated brochure files were added afterwards and tested locally only.
- The user showed a local Member Services report and matching PDF with one unpriced Shark cleaning awaiting invoice. This supplements the simulated PDF checks. Live authenticated reporting, payment and invoice creation were not exercised by this release check.
- Earlier MDL review findings in FEATURES.md are historical capability evidence, not new regression results.

### District departures and berth assignment feedback
Isolated prior code failed assignment progress and owner zone checks in seven languages at 390 and 1366 px. First edited run caught a fast close before the opening frame. Cancelling that frame fixed the race. Two subsequent npm test runs passed all 42 Chrome cases using mocked calls. Verified staff timestamps, owner winter input and summer submission, empty picker, progress title styling, disabled buttons, duplicate click, failure recovery and successful close. Separate Node checks with Europe/London covered fallback, monthly round trips, Pacific spring gap and autumn repeated hour. git diff --check passed. No live writes, deployment or live offline, concurrent user or authentication tests. Backend access controls unchanged.

### Multiline service quotation
Isolated prior code failed the new Quote details assertion in 14 staff cases. Both npm test runs passed 42 local Chrome cases with mock data. Seven languages at 390 and 1366 px checked the optional multiline control, 500-character limit, surrounding field styling, no horizontal overflow and line breaks in FormData. No live quote sent or deployed. Confirmation and saved card line breaks reviewed in source only. Authentication, offline recovery and concurrent server writes were outside this presentation change.

### Catalogue request hints
Release follow-up. Firebase predeploy build passed and both boatServiceStaff and guestBoatService updated successfully in firstapp-1bcf1005. Firebase functions:list confirmed both ACTIVE in us-central1 on Node.js 24. Hosting and rules were unchanged. No authenticated production writes or member request tests performed.

Prior isolated code failed the new staff editor and owner placeholder checks. Two npm test runs passed 42 local Chrome cases each (seven languages, 390 and 1366 px), including 2,170 portal checks. Verified separate imported hints, styling, mock saves, empty and typed FormData, no static hint text and existing portal locking. Node verified three Pillar Point drafts with blank descriptions. Local Functions tsc --noEmit passed twice. Mock Firestore transactions with actual TypeScript handlers verified all three saves, public menu hints, omission on legacy edits preserving hints, stale revision rejection, character limit, clearing, hidden services and cross-marina rejection. No live authentication, deployment, offline replay or live write tests.

### Pillar Point catalogue pilot
The isolated prior implementation failed checkCatalogueDrafts for the missing loader in 14/14 staff cases. Both npm test runs passed 42 Chrome cases each, including the final shared card implementation. Local mocked calls at 390 and 1366 across seven languages checked staff exclusion, admin access, matching Refresh button styles, name and ID mismatches, duplicate handling, inactive hidden one-off quote defaults, no automatic save and one explicit save. Member portal checks passed (2,114). Node checked the actual three-item file for ID 17 and rejected ID 11 and malformed input. No live writes, deployment or live authentication checks. Mid-load account changes, offline saves and concurrent edits were not simulated. Existing callable permission and revision checks remain in place.

### Mixed-role portfolio
The isolated prior DashboardScreen failed checkPortfolioRoles in all 14 staff cases. Two npm test runs passed 42 Chrome cases each. Seven languages at 390 and 1366 px with mocked memberships and reads showed Oyster Point alone (10/28), no Pillar Point staff queries, comparable row styles and combined totals after promotion, then empty state with no reads after both roles became staff. Separate Node checks passed 16 role/workspace combinations. git diff --check passed. No live login, Firebase permissions, offline or concurrent role change verification. Staff routing and rules unchanged.

### Oyster Point Home banner
Isolated previous code failed all 14 staff cases on the Oyster Point Dubai default. Two local npm test runs passed all 42 Chrome cases. checkHomeClocks used real PNGs and mock staff data in seven languages at 390 and 1366 px, checking image sets, first visible layer, first image crop geometry, clock styling, localised time and independent saved selections across marina switches. A separate Node mock timer verified 15-second rotation and wraparound for Oyster Point, Pillar Point, Bandar and default Barcelona. No live authentication, deployed site or network recovery checks. No permissions or backend changes.

### Pacific banner clock
Local Chrome with mock data. The new .ui/run.js checkHomeClocks test failed on the isolated prior implementation in all 14 staff cases (San Mateo opened on Dubai). After the change, npm test passed all 42 cases including Home at 390 and 1366 in seven languages. Checked the Pacific option, London and secondary localised date/time, style against Muscat, removal of New York, switching IDs and restoring a Türkiye override. First pass counts were 23009 button/accessibility, 2114 portal and 140 Staff Work checks.
Independent Node checks passed for WorkspaceClocks markup, legacy New York preference, Türkiye and Dubai fallback with mock DOM and storage, plus Pacific January and July offsets. git diff --check passed. No live authentication, permissions, backend isolation, offline or concurrent session verification. No changes to those paths. Full My Yacht page not exercised. No deployment.
Final independent npm test rerun passed all 42 cases with the same counts.

### Workshop estimate help
The permanent .ui/workshop.js checks failed on the isolated previous UI in all 14 staff cases (missing estimate and approval steps). Local npm test using Chrome and mock data passed 42 cases, with 24619 button and accessibility checks, 2114 portal checks and 140 Staff Work checks. Workshop checks cover locked staff, disabled, empty and populated states, seven languages at 390 and 1366 pixels, instructions for drafts, costs, written approval and revisions, AED 380 example, invoice distinction, shared step styling, horizontal fit, scroll and close. No new dates or statuses. Help only. Live authentication, cross-marina authorisation, offline/concurrent writes and outgoing email were not exercised or changed. No deployment.
Final npm test passed again with identical counts. Both edited modules passed node --check and git diff --check passed.

### Dock Walk CCTV viewer
The isolated pre-change npm test failed the named C3 launch-label assertion in all 14 staff cases. Local Chrome npm test passed 42 cases with mock services. The permanent checkDockCamera in .ui/run.js mounts Dock Walk at 390 and 1366 in seven languages, saves a named HTTPS URL, checks the Open viewer label, exact href including query, new tab and security attributes, compares appearance and wrapping with a shared primary button, checks blank and unnamed cameras, rejects HTTP, and verifies read-only form hiding and isolation across two mock marina IDs. Source review confirmed the key retains uid, clientId and berth ID, and saving still checks the active session and role. No changes to inspection time, offline sync or concurrency. No real camera opened. Provider playback, live authentication and cross-device behaviour untested. Local only.
Final npm test passed again with identical counts (24619 button/accessibility, 2114 portal, 140 Staff Work). node --check js/screens/DockWalkScreen.js and git diff --check passed.

### Shared WebApp header logo
Local only. Initial test fixture module path corrected. Isolated previous WebApp then failed with missing shared header subscription in all 14 staff cases. npm test passed the actual TopBar and index header markup with mocked subscriptions at 390 and 1366 in seven languages. Checked fresh browser, wide logo placement on both image elements, listener reuse, stale events, marina switching, offline browser fallback, explicit default and logout. Unchanged header styles. No date or status changes.
Local Firebase emulator with demo-header-brand, firestore-tests/test/header-brand.test.cjs. The test explicitly loads firebase.json’s firestore.rules.resilience instead of the emulator config’s firestore.rules.next. Previous rules failed 2 of 4 cases by blocking authorised reads. New rules passed 4 of 4 including named-document get for six workspace roles and missing header, no list, client writes, aliased IDs, inactive/revoked, anonymous, foreign or archived access. Existing admin callable and Android unchanged. No live uploads, remote permissions or production records checked. Offline changes are not queued. Simultaneous publications use existing server commit order.
Final npm test passed 42 cases including missing document, permission denial and simulated local storage quota failure (24619 button/accessibility, 2114 portal, 140 Staff Work checks). Final emulator repeat passed 4/4. node --check and both repository git diff --check checks passed.

### Android delete confirmation parity
Local Chrome npm test, .ui/run.js. The actual shared sheet rendered with Delete All Berths options in the staff fixture across seven languages and 390/1366 widths. The isolated prior version failed all 14 cases. Initial sandbox launch and missing fixture assets were resolved. The first CSS attempt failed on shared button specificity. Overlapping runs timed out at 36/42. Corrected build passed 42 cases including 24717 button/accessibility checks, 2170 portal and 140 Staff Work checks. Assertions cover action colour against the warning circle, white ink and bins, bold label, shared padding and font family, alignment, overflow and cancellation. No live deletion, end-to-end berth navigation, Android runtime, permissions or data changes tested. White on #ff4444 has about 3.4:1 contrast below AA for normal size text. No deployment.

### Account action spacing and eligibility errors
Local Chrome npm test. The isolated prior version failed in seven languages at 390 and 1366 px. Initial account layout failed at 390 px and that run timed out after 39 cases. Shared confirmation layout passed 42 cases (24773 button/accessibility checks, 2170 member portal checks and 140 staff checks). Browser fixtures run the actual logout handler and account sheet with mocked Firebase, checking centred bounds, icon, 12px gap, red action, wrapping, Cancel, failed preview fallback and blocked/eligible submit visibility with required confirmation and password. No live authentication, deletion, cross-marina access or backend diagnosis tested. No deployment.

### Delete Account first view
Local Chrome npm test. In the isolated old version the new UI check failed all 14 staff cases. Initial standards failure resolved by using mc-button on the new action. Full run passed all 42 cases, 24815 button/accessibility, 2170 portal and 140 Staff Work checks. Account sheet with mocked Firebase at 390 and 1366 px in seven languages verified name, equally sized visible actions, centring, spacing, red fill, no initial preview, preview on click, retry after failure, eligibility gating and required fields. No live Firebase, reauthentication or destructive calls tested. Server failure remains unverified. Local only.

### Pillar Point original drawing
Local Chrome npm test. Corrected missing map components in the browser fixture. With mocked layout and empty OCR, the isolated previous editor placed zero with all 369 unmatched. New editor rendered all 369 on the original JPG and Undo restored the grid across seven languages at 390 and 1366 px. Suite passed 42 cases with 24829 button/accessibility checks, 2170 portal and 140 staff checks. Separate Node check with the actual CSV verified bounds, no overlapping rectangles and rejection of another marina, changed file, missing and duplicate IDs. Source JPG and fixture hashes identical. No live authentication, Cloud Vision, offline recovery, concurrent saves or publication tested. Reference placement only, no verified slip positions.

### Bandar 220 wet berths
Isolated prior editor with empty mocked OCR returned 0 placed / 220 unmatched. Local Chrome npm test passed 42 cases with 24843 button/accessibility, 2170 member portal and 140 Staff Work checks. Real map editor with mocked layout calls tested 220 Bandar and 369 Pillar Point placements, label presence, preview enabled and Undo in seven languages at 390 and 1366 px. Node tested the real CSV parser, top-up plus prior 52 keys equals full 220, bounds and separation, rejection of another client, changed file, incomplete and duplicate records. No live database reads, writes, authentication, concurrency, offline recovery or deployment verified. Official wet capacity only, no surveyed berth positions.

### Dock Walk inspection details
Isolated original npm test reproduced stray false in 14/14 staff cases. Sandbox browser startup failed. Local Chrome npm test outside sandbox passed 42 cases with mock data, seven languages at 390 and 1366 px. C3 history checks adjacent photo and history actions, matching styles and no false for Dock Master, plus linked maintenance for admin. Diff confirms no record or permission changes. Live auth, tenant enforcement, sync and deployment untested.

### Dock Walk local deletion and assignment identity
Original isolated npm test caught both defects in all 14 staff cases. First patched run timed out at 39/42. Removing fixed waits caused a Staff Work polling assertion failure. Waiting for dialog removal restored all 42 Chrome cases (seven languages at 390/1366). Mock A22 cancel retains local copy, confirmation removes it, completed maintenance displays self name, unresolved dash and legacy name. Source review confirms scope checks after confirmation and no backend changes. Live identity, sync races and marina switching during confirmation untested. No deployment.

### Safety repair responsibility (local WebApp)
1. Browser fixtures in .ui/staff-work.js exercise Safety list, Fault / repair and Work details with the VHF assigned to Jane Doe. Compared list metadata font, spacing, alignment, colour and wrapping to adjacent Safety metadata. Source review confirmed stage from DETAIL and shared boat/fleet renderer. Dates unchanged.
2. Browser checks passed for reassignment on refresh, escaping, unassigned, unaffected equipment and foreign tenant rejection. Separate mocked Node checks passed for 31 repairs in two batches, viewer, signed out, late marina switch, offline and stale fault. Reviewed assignment callbacks and unchanged release gate. Live Firestore access, automatic refresh after real assignment and concurrent edits remain unverified.
3. Isolated original npm test failed at Safety repair owner in all 14 staff cases. Two updated npm test runs passed each with 24843 button/accessibility, 2170 portal and 322 Staff Work checks across seven languages at 390 and 1366. Mocked services only. No release.

### Browser release check timeout
User deployment halted at 39/42 before staging. Local .ui/check.cjs timing simulation passed 42 results over 126 seconds and stopped on 45 seconds idle or 240 seconds overall with pending case details. Two npm test runs passed all 42 cases each (24843 UI, 2170 portal and 322 Staff Work checks). No profile warning reproduced. Cleanup and deployment script unchanged. No deployment.

### Document insurance and responsibility
1. Local Chrome fixtures exercised Add, legacy Edit, required fields, reversed dates, Warranty toggle, create, reopen, currency normalization, escaped details and comparison with existing inputs. Reviewed renewal guard and attachment preservation in source. Renewal interaction, live storage and Android round trip untested.
2. Actual document list and details with mocked snapshots passed missing, assigned, foreign client, multiple and completed jobs plus placement/style checks. Separate Node mock confirmed no viewer or signed-out task subscription and one manager subscription. Live permissions, offline recovery, concurrent writes and live boat scope remain unverified.
3. Original isolated versions failed missing policy fields and separately document assignee across all 14 staff combinations. Expanded create test initially failed on the mock timestamp guard. Scoped the timestamp stub to the policy fixture. Final npm test passed twice across 42 cases, seven languages at 390 and 1366, each with 24843 UI, 2170 portal and 728 Staff Work checks. Local only.

### 360° filed attachments and Booking Requests retrieval
Isolated first fixture had a duplicate identifier, corrected before comparison. Original screens failed filed photo indicator and separately saved document filter across 14 staff cases. Mock Chrome checks cover undated file and ordinary policy, both 360° cards, shared authorised controls, cross-marina guard, Booking shortcut styling and destination, mounted Fleet filter and filename search. Existing queue and preview/download checks retained. Two combined npm test runs passed at 390 and 1366 in seven locales (25277 and 25291 UI checks, 2170 portal and 770 Staff Work each). Final run adds unsupported resend and absent controls assertion. git diff --check clean. No production reads, file recovery or deployment. Actual Shark record, live authentication, offline and concurrent behaviour remain unverified.

### WhatsApp text status and authorised restoration
Original mocked UI failed text history status in all 14 staff cases. Two npm test runs passed with 25389 UI, 2170 portal and 770 Staff Work checks each across seven languages and both widths. Local wording only. No role or workflow changes. Live create-only restoration verified by rereading the single document, its original communication reference and matching storage metadata. Text entries had no file link. Original loss cause, actual signed-in preview/download and long-term sync unverified.

### Central Dock Walk evidence
1. Read-only A1 production metadata confirmed reciprocal inspection and maintenance IDs, matching berth, work ID and photo path. Browser fixtures exercised Dock Walk History and Maintenance Details, assignee, approval note, repair image and both photo controls with sample images. Fleet mapping checked by source review.
2. Dock Master restrictions passed. Final run also checked mismatched marina, berth, maintenance link and offline status. Session guards reviewed. Live image display after deployment and concurrent changes untested. Requires online reciprocal links, with up to 100 Staff Work events.
3. Isolated prior screen failed missing repair photo in all 14 staff cases. Initial UI standards check rejected an unclassified button. Switched to shared secondary buttons. npm test passed twice with 25389 UI, 2170 portal and 770 Staff Work checks each across seven languages at 390 and 1366. No deployment.
