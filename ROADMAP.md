# MarinaControl roadmap

Last reviewed 23 December 2026. See [existing features](FEATURES.md) and [verification history](TESTING.md).

| Workstream | Decision or status |
| --- | --- |
| Premier Marinas | Boat Departures & Returns implemented. Android testing deferred. |
| MDL Marinas | Visitor berthing, service requests, staff-managed renewals, documents, account updates and member invoicing already exist. Keep benefits on the public website. |
| Phase 6A | Member Portal signed off by the user. Retain staff code fallback and optional marina-owned sender domains. |
| Phase 6B | Fixed-price recurring services implemented. Staff retain control of scheduling and Finance retains control of invoicing. See TESTING.md for release evidence and limits. |
| MDL commercial review | Next priority. Resolve the three questions below before proposing development. |
| Phase 6C | Not started. Await MDL answers and confirm a commercial need beyond existing functionality. |
| D-Marin customer experience | Review after MDL. Compare bookings, renewals, check-in and payments with existing features. |
| D-Marin smart utilities | Defer sensor readings, real-time monitoring and remote pedestal control until the relevant API documentation is available. Keep existing utility billing in place. |
| Deferred | Automatic berth renewals, recurring variable-price quotations and Android changes. |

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
