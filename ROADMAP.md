# MarinaControl roadmap

Last reviewed 23 December 2026. See [existing features](FEATURES.md) and [verification history](TESTING.md).

| Workstream | Decision or status |
| --- | --- |
| Premier Marinas | Boat Departures & Returns implemented. Android testing deferred. |
| MDL Marinas | Visitor berthing, service requests, staff-managed renewals, documents, account updates and member invoicing already exist. Keep benefits on the public website. |
| Phase 6A | Member Portal signed off by the user. Retain staff code fallback and optional marina-owned sender domains. |
| Phase 6B | Fixed-price recurring services implemented. Staff retain control of scheduling and Finance retains control of invoicing. See TESTING.md for release evidence and limits. |
| Remaining commercial research | Compare packages, contractor arrangements and service reporting with existing functionality before making any proposal. These are research questions, not confirmed gaps. |
| D-Marin | Investigate smart utilities and customer experience after the commercial review. Account for existing utility billing. |
| Deferred | Automatic berth renewals, recurring variable-price quotations and Android changes. |

## Release record

- Firebase confirmed deployment of guestBoatService and boatServiceStaff for recurring services and notifications, then boatServiceStaff for the directory.
- On 23 December 2026 the user released the website and WebApp together using deploy.ps1. Firebase confirmed release. Eight hosted WebApp files matched local source, including the Member Portal shortcut, directory, labels and chronological visit ordering. See TESTING.md for coverage limits.
- Preserve uncommitted work in both repositories. Deployment, commits and pushes require explicit approval.
