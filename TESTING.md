# MarinaControl verification history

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
