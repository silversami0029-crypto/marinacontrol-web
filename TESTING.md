# MarinaControl verification history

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
