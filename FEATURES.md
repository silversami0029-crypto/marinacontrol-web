# MarinaControl feature register

Reviewed 23 December 2026. This is a working inventory of the areas reviewed so far. Check the relevant source before treating an unlisted feature as missing. [Testing evidence](TESTING.md) and [roadmap](ROADMAP.md) track verification and release status separately.

| Area | Existing behaviour | Starting points |
| --- | --- | --- |
| Members | Member Directory, 360° Client View and Member Portal. Administrators and managers can search member boats by owner, boat or berth and open Manage or Private link. The original boat route remains available. | js/components/Drawer.js, js/screens/BoatServiceRequests.js |
| Portal access | Marina branding with fallback, private links valid for 30 days, single-use emailed or staff-issued codes valid for up to 10 minutes, manual lock and 30-minute inactivity lock. Standard sender with marina reply address or optional authorised domain. | js/OwnerRecords.js, js/PortalEmailStatus.js, functions/src/ownerRecords.ts, functions/src/memberPortal.ts |
| Owner self-service | My Boat, shared documents, invoices, account corrections, service requests, renewal responses and departures and returns. | js/OwnerRecords.js, js/OwnerAccount.js, js/OwnerInvoices.js, js/RenewalView.js |
| Boat operations | Visitor booking services, departures and returns, staff-managed renewals and member responses. Automatic berth renewal remains deferred. | js/screens/BookingServices.js, js/screens/Departures.js, js/RenewalDesk.js |
| Services | General cleaning and catalogue requests use separate paths. Catalogue pricing supports fixed, from and quotation modes. Availability describes when services are offered. Frequency controls repeat bookings. | js/OwnerCleaning.js, js/screens/OwnerCatalogue.js, js/ServiceQuotes.js |
| Phase 6B | Fixed-price services can opt into weekly, fortnightly, monthly or quarterly visits. One-off remains the default. A series requires at least two visits within one year. Staff quote, member accepts, then staff confirm scheduling. Each visit has its own task, crew assignment and progress. | functions/src/serviceQuotes.ts, functions/src/serviceTaskId.ts, functions/src/staffWork.ts |
| Cancellations and alerts | Once scheduled, cancellation targets unstarted scheduled or assigned visits after today (UTC). Completed and in-progress visits remain. Staff alerts cover new orders, quote responses and series cancellation. | js/screens/NotificationsScreen.js, functions/src/serviceRequestRecipients.ts |
| Finance | Existing invoicing for members, including service, berthing and utility charges, outstanding balances and portal PDF access. Finance handles issuing an invoice separately from approving recurring work. | js/screens/AddInvoiceSheet.js, js/screens/InvoiceScreen.js, functions/src/ownerInvoices.ts |

WebApp paths are relative to this repository. Firebase paths are relative to the separate FethiyeMarina repository. Android work is on hold. Member benefits belong on the public website.
