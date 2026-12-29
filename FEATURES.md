# MarinaControl feature register

Workshop estimate editor (local only) — index.html loads the shared Yard stylesheet before opening Workshop estimates, including the first draft. Operations → Workshop → job → Estimate → Edit draft. Unit uses the Category selector style with Job, Each, Hours, Lot and Other. Custom units must contain a letter. Existing values remain on file until staff edit and save. No changes to Yard units, amounts, issued copies or backend validation. See TESTING.md for browser evidence.

Workshop visual correction (local only) — work assignment and Yard estimate sheets reuse Task menu close controls. Workshop estimate details label quantity, unit, internal unit cost, selling rate and amount individually. All six close controls and a simulated four-line AED draft passed local browser comparisons. Existing draft data is unchanged. See TESTING.md.

**8A.3 Workshop estimates (local, release pending)**. Operations → Workshop → job → Estimate. Admins and managers use the Yard editor with the marina currency, labour and materials, staff-only estimated costs, prices excluding tax and version history. Send for approval locks the draft during delivery and uses the configured portal email sender. A PDF and private link go to the displayed member address. Provider acceptance records sharing and an outgoing Communication History entry. Anyone holding the link can decide once before expiry (up to 30 days, limited by validity). A decision records the outcome and an incoming history entry. No second sign-in. Text downloads, previously issued manual sharing and staff-recorded written evidence remain available. No evidence upload, invoice or WhatsApp delivery. One approval covers the entire job, including inspection. Scheduling remains available. Starting, submitting and approving work and directly completing tasks require approval under the local Functions and rules. Revising removes approval until a new decision. Actuals and invoices belong to 8A.4. See TESTING.md.

**8A.2 Workshop scheduling (deployment reported by Sami)**. Operations → Workshop → job → Add work item. Managers and admins use the shared Documents assignment sheet (DocumentWorkSheet.js) with mandatory start and due dates. The revised Workshop function lists the marina’s crew with Staff link labels. Only linked entries are selectable. Priority defaults to Medium. Each assignment creates a boat task, My Work entry, event and staff alert. The dashboard counts Scheduled jobs separately. Reopen a job to see current task stages. Scheduled indicates assignment only. No capacity checks, time slots, quote approval, yard reservation or billing. See WorkshopScreen.js, workshop.ts, staffWork.ts and TESTING.md.

Workshop navigation (local WebApp). The dashboard title pill shows the total request count. The adjacent information icon opens numbered instructions. The job card uses a leading Back chevron and retains the last search. See Phase 8A.1 in TESTING.md.

**8A.1 Workshop — Firebase callable deployed, WebApp local**. Operations → Workshop under Yard Storage. Admins enable or disable the module for one marina. Managers and admins can search requests, open cards and manually record work for linked boats afloat or ashore. Categories use Engineering, Electrical, Maintenance, Boatyard, Cleaning and Other. Requests keep the member and vessel names at intake. Disabling retains requests. No public or member intake, editing, assignment, estimates, status transitions or invoicing in this phase. The dashboard loads all jobs on demand. No live updates or offline queue. See WorkshopScreen.js, functions/src/workshop.ts and TESTING.md.

**Boat dashboard → Tasks** (local WebApp, pending release). The task list scrolls independently like Safety, keeping the title, search and filters above it. Its desktop bottom edge aligns with Safety. See TESTING.md under Boat Tasks nested scrolling.

**360° Client View → Recent Activity** (local WebApp, pending release). Five matching entries appear initially. Expand or collapse the rest, including matches beyond the former eight-entry cutoff. Titles open the corresponding Maintenance, Documents or Safety details. The current assignment focuses Berth & Booking in the same profile. Ordering still uses maintenance dates, expiry dates and the current berth assignment date. See TESTING.md under Recent Activity expansion.

**360° Client View → Communication History** (local WebApp, pending release). The latest 50 communications are filtered by channel, with the five newest matches visible initially. Expand or collapse older matches using the shared count control. Changing the filter collapses the list. Individual emails retain their own controls. See TESTING.md under Communication History expansion.

**360° Client View → Safety, Tasks, Inventory, Equipment and Alerts** (local WebApp, pending release). Select the remaining count to expand or collapse each list. The first five records or six alerts stay visible. Select a record title to open its existing detail window. Tasks include open records only. Alerts remain informational. See TESTING.md under 360° expandable records.

**360° Client View, local WebApp pending release.** The last successful member choice is remembered on this browser by user and marina. Direct member links take priority. If the choice is unavailable the active boat fallback remains. Under Documents, select a title in the first five or expanded rows to open the shared document details, including Preview and Download for permitted WhatsApp files. Expiry order is unchanged. See TESTING.md under 360° member selection.

## Public website — separate website repository

All eight website languages cover English, Turkish, Arabic, Italian, Spanish, French, Greek and Simplified Chinese. See [release status](ROADMAP.md#public-website--commercial-pages) and [website checks](TESTING.md#public-website-checks).

- `/why-choose-marinacontrol/` explains WhatsApp document filing, shift handover, member services through invoicing, multi-marina oversight and a measurable pilot.
- The local homepage pairs Request a demo with Why MarinaControl? The sidebar places it between Overview and Platform. The full destination title remains Why choose MarinaControl?
- `/compare-marina-software/` covers MarinaControl and six alternatives with supplier links, demonstration questions and limits on the comparison. The local copy follows the December 2026 Partner Edition.

## WhatsApp attachment review and filing (7B.2b–d, deployed)

Local WebApp follow-up, pending release. Confirming a save displays Saving… on the disabled button and in the live status until the request finishes. Communication History orders entries with equal receipt times by recorded time, newest first. In 360° Client View, Documents retains expiry priority and expands after five rows. Opening document details directly from this card and changing document sort order remain proposals.

The user confirmed dismissal and recovery after release and verified that a fresh photo alert opened the correct message on 28 December. The PNG source appeared as attachment.jpg and previewed successfully. The stored format is unverified. The earlier PDF alert repair covered one existing file. The user confirmed one new bell alert after restoring the photo. Automatic alerts for new PDFs still need live confirmation.

Booking Requests → All / Attachments / Dismissed. Admins and managers can dismiss pending or unavailable files after confirmation, optionally indicating why. The Dismissed card shows reason, action time and operator. A private review event records every transition. Dismissed files remain available until the original 30-day expiry. A unique eligible unchanged phone match records the first dismissal in Communication History. Otherwise the message remains in the marina queue without assigning it. Restoring returns a valid file to pending or an unavailable file to its previous failure state. Each restore creates a fresh unread alert for eligible reviewers. No outbound message or booking change. See TESTING.md for release evidence.

The member and boat comboboxes display matches directly below the field while typing. Click a result or select with arrows and Enter. Escape closes the results. Unconfirmed text cannot be filed.

Search members and boats by name or ID. Both lists follow the interface locale. Active members with a valid unique ID and name remain visible even without an eligible boat. Filing requires an active linked boat at the same marina. A translated explanation appears when none is available. Changing member clears the previous boat.

Admins and managers can open a pending file in Booking Requests, see its safe filename and size, preview images or PDF pages and download the original. Save to documents requires selecting an active member and one of their boats, confirming a name and existing document type, with optional expiry. A transaction creates a new boat document and incoming WhatsApp entry in the member's Communication History. Filed files can be opened from Documents and leave the pending list on reload. Earlier certificates stay intact. No automatic portal sharing.

The WebApp uses WhatsAppFile.js in BookingRequestsScreen.js and DocumentDetailSheet.js. DocumentScreen.js reads saved sizes. DocumentTypes.js supplies both filing forms. The Functions endpoints are listWhatsAppAttachments and manageWhatsAppAttachment. Only the server reads private objects. Saved records retain the original object without staging expiry. Deleting a document prevents access through this endpoint but does not erase the object.

Use this register first. Search by capability rather than historical phase number. The earlier MDL proposal used different numbering. Its suggested phases were not commitments. [Testing evidence](TESTING.md) and [roadmap](ROADMAP.md) distinguish delivery, verification and priorities.

## Commercial decisions at a glance

| Capability | Available now | Limit or open point |
| --- | --- | --- |
| Member invoicing | Service Requests → financial status and approved visit billing. Finance → Invoices. Member Portal → My Invoices. | The old MDL billing gap is superseded by 6C.1. Finance retains control. Live payment not verified. |
| Member service reporting | Finance → Revenue Summary → Member Services or Reports → Export Data → Revenue. Includes unbilled, outstanding, paid, recurring, one-off, boat and category breakdowns. | 6C.2 covers the earlier breakdown question. Quote conversion, customer profitability and gross margin reporting remain unconfirmed. |
| Packages | Winter and spring yard work packages, estimates, labour and material costing and package invoices were identified in the earlier MDL review. Fixed-price repeat visits are also available. | A member-facing offer bundling different services is unconfirmed. Repeat visits alone do not establish this. |
| Storage and launch | Earlier MDL review identified yard storage reservations and hoist, crane and trailer scheduling. | Member launch self-booking, parking permits, locker rental, trailer rental charges and paid slipway access are unconfirmed. |
| Pricing | Catalogue fixed, from-price and quote options. Visitor service invoicing and yard costing were recorded in the MDL review. | Variable-price repeat quotes are deferred. Length, duration and seasonal pricing for additional services are unconfirmed. |
| Partners | Public Careers and Industry Partners enquiries exist. | Sales Partner Portal deferred. External contractor onboarding and commission tracking unconfirmed. |
| Renewals and utilities | Staff-managed renewals, owner responses, meter readings, tariffs and utility invoicing. | Automatic renewal deferred. Sensor integration and remote control parked pending API documentation. |
| Platform scope | WebApp is primary. Android remains an operational companion with Firebase compatibility. | User reports Android lacks Service Requests and Service Catalogue. Parity is not planned. |

Unconfirmed means the available evidence does not settle the question. It is neither a confirmed gap nor a task. Deferred describes a decision. Prior MDL findings come from the user's saved commercial review, without a new source audit.

## Other existing areas

Use these shortcuts for previously identified areas. Screen filenames locate modules and do not prove individual workflows or live availability.

| Area | Starting points under js/screens |
| --- | --- |
| Berths, boats, fleet and bookings | BerthsScreen.js, BoatsScreen.js, FleetScreen.js, BookingRequestsScreen.js |
| Dock Walks, inspections, checklists and procedures | DockWalkScreen.js, DockWalkReviewScreen.js, InspectionWorkScreen.js, ChecklistScreen.js, ProceduresScreen.js |
| Maintenance, safety, equipment and stock | MaintenanceScreen.js, SafetyScreen.js, EquipmentScreen.js, InventoryScreen.js |
| Staff, crew, shifts and tasks | StaffWorkScreen.js, CrewManagementScreen.js, ShiftScheduleScreen.js, TaskScreen.js. WebApp update under Boats → Tasks adds Urgency, Due date, Priority, Newest first and Oldest first. High is available in AddTaskSheet.js. Overdue is calculated from the local day. Completed tasks show green status in the list and detail sheet, with a local date when completedAt is available. Legacy OVERDUE priorities use the Medium display fallback and retain their stored value when edited. See TESTING.md. |
| Accounts, permissions and user management | AccountScreen.js, PermissionsScreen.js, UserManagementScreen.js |
| Yard, pedestals, accounting and trends | YardStorageScreen.js, PedestalFoundationScreen.js, AccountingIntegrationsScreen.js, OperationsTrendsScreen.js |
| Documents, customers and notifications | DocumentScreen.js, CustomerDirectoryScreen.js, Client360Screen.js, NotificationsScreen.js |

## Member communications

WhatsApp text alerts (corrected wording confirmed by user screenshot). In Protected mode the bell uses the existing berth intent test. General text shows WhatsApp and a localised message title, without disclosing message content. Clicking opens Booking Requests by request ID. Earlier stored alerts retain their old label. See [tests](TESTING.md#phase-7a).

- Booking Requests uses the same themed booking-editor-select control for Assign to member and Decline reason.
- If WhatsApp review is unavailable, the WebApp retains booking controls for a dated stay or requested/assigned berth. Other unresolved WhatsApp texts require Retry, including incomplete enquiries. An earlier automatic reply alone cannot establish intent.
- Alert correction deployed. WhatsApp attachment alerts link to Booking Requests via the recipient-specific alert ID. The new listWhatsAppAttachments callable provides read-only caption and status for managers/admins. Hosting and the callable are deployed.
- Phase 7B.2a deployed for client 5 only — signed WhatsApp media intake and private staging. Disabled unless whatsapp_attachment_modes/{clientId}.enabled is boolean true. Existing active non-demo route required. Up to 10,000,000 bytes per PDF, JPEG or PNG. No file-only booking. Clear booking captions use existing intake. Server-only whatsapp_attachments uses opaque per-marina message keys, original sender and time, safe names, status, retries and nullable filing references. Failure alerts use the existing notification store. No preview, filing or replacement yet.
- Phase 7B.1 function and WebApp deployed — Booking Requests shows protected general WhatsApp texts to managers and admins. Assign to member files an unmatched text in Members → 360° Client View → Communication History. Automatic matches show saved status. Treat as booking opens the original request. Dismiss retains the record. A matching unassigned review is hidden while the request is presented. Proposal reviews remain separate. Uses the deployed reviewWhatsAppMessage callable. No attachment filing or change to intake, notifications, other counters or Android.
- Phase 7B.0 deployed — Protected enabled for Bandar Al Rowdha (5). Only the automatic berth template is gated. Ordinary messages can still create booking enquiries and alerts. Other marinas default to Legacy. See functions/src/whatsappAcknowledgement.ts and TESTING.md for rollback.

- Existing WhatsApp booking flow — Booking Requests records berth enquiries and owner replies against a booking. Staff review proposed date acceptance separately from booking approval.
- Existing member tools — the user confirmed manual phone, WhatsApp and email entries in 360° Client View → Communication History. Member Directory supports filtered email selection, saved groups, BCC and outgoing email logs.
- Phase 7A (deployed, matched text confirmed live on 28 December 2026, see [evidence](TESTING.md#phase-7a)) — signed inbound text keeps its booking destination. After intake, captureWhatsAppHistory independently records the message under the unique active member's 360° Client View → Communication History. Open or reload the history to see the latest 50 entries. Only international numbers match, ignoring common separators, + or 00. There is no inferred country code. Admins and managers review unmatched messages in Booking Requests → Replies needing review. They can dismiss them without attaching them to bookings. See [scope](ROADMAP.md#phase-7a). Source files include functions/src/whatsappWebhook.ts, functions/src/captureWhatsAppHistory.ts, functions/src/reviewWhatsAppReply.ts, js/screens/WhatsAppReplyReview.js and js/screens/ClientCommunicationHistory.js.

## Detailed feature records

| Area | Existing behaviour | Starting points |
| --- | --- | --- |
| Daily Operations | Reports tab 5 shows arrivals, departures, inspected today and remaining. Occupancy retains berth totals. The sidebar and Export Data use the same translated title. | js/screens/ReportsScreen.js, js/components/Drawer.js |
| Member service revenue (6C.2) | Administrators and managers select Member Services in Revenue Summary or Export Data → Revenue. Shows current receipts, outstanding and unbilled totals by currency, service category and boat, plus recurring and one-off receipts. Periods use invoice issue dates and unbilled scheduled dates. General accounting categories remain unchanged. The PDF uses the displayed breakdown. | js/screens/ReportsScreen.js, js/screens/MemberRevenue.js, js/screens/ReportsHelp.js |
| Member Service Revenue Tracking (6C.1, deployed) | Staff see financial status under the visit price in Service Requests. Administrators and managers can confirm an approved catalogue visit at its agreed total or enter a reviewed amount for approved General cleaning with charge confirmation. Check for older manual billing before confirming. View invoice opens the linked Finance record. | js/ServiceQuotes.js, js/screens/BoatServiceRequests.js, js/screens/InvoiceScreen.js, functions/src/visitInvoice.ts, functions/src/serviceInvoice.ts |
| Members | Member Directory, 360° Client View and Member Portal. Administrators and managers can search member boats by owner, boat or berth and open Manage or Private link. The original boat route remains available. | js/components/Drawer.js, js/screens/BoatServiceRequests.js |
| Portal access | Marina branding with fallback, private links valid for 30 days, single-use emailed or staff-issued codes valid for up to 10 minutes, manual lock and 30-minute inactivity lock. Standard sender with marina reply address or optional authorised domain. | js/OwnerRecords.js, js/PortalEmailStatus.js, functions/src/ownerRecords.ts, functions/src/memberPortal.ts |
| Owner self-service | My Boat, shared documents, invoices, account corrections, service requests, renewal responses and departures and returns. | js/OwnerRecords.js, js/OwnerAccount.js, js/OwnerInvoices.js, js/RenewalView.js |
| Boat operations | Visitor booking services, departures and returns, staff-managed renewals and member responses. Automatic berth renewal remains deferred. | js/screens/BookingServices.js, js/screens/Departures.js, js/RenewalDesk.js |
| Services | General cleaning and catalogue requests use separate paths. Catalogue pricing supports fixed, from and quotation modes. Availability describes when services are offered. Frequency controls repeat bookings. | js/OwnerCleaning.js, js/screens/OwnerCatalogue.js, js/ServiceQuotes.js |
| Phase 6B | Fixed-price services can opt into weekly, fortnightly, monthly or quarterly visits. One-off remains the default. A series requires at least two visits within one year. Staff quote, member accepts, then staff confirm scheduling. Each visit has its own task, crew assignment and progress. | functions/src/serviceQuotes.ts, functions/src/serviceTaskId.ts, functions/src/staffWork.ts |
| Cancellations and alerts | Once scheduled, cancellation targets unstarted scheduled or assigned visits after today (UTC). Completed and in-progress visits remain. Staff alerts cover new orders, quote responses and series cancellation. | js/screens/NotificationsScreen.js, functions/src/serviceRequestRecipients.ts |
| Finance | Existing invoicing for members, including service, berthing and utility charges, outstanding balances and portal PDF access. Finance handles issuing an invoice separately from approving recurring work. | js/screens/AddInvoiceSheet.js, js/screens/InvoiceScreen.js, functions/src/ownerInvoices.ts |

WebApp paths are relative to this repository. Firebase paths are relative to the separate FethiyeMarina repository. Android work is on hold. Member benefits belong on the public website.
