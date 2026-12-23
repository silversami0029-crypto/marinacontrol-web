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
- The user demonstrated the directory on localhost against the deployed backend. On 23 December 2026 the public WebApp had repeat booking controls but lacked the Members shortcut, Member Portal rename and visit sorting. Local implementation and regression checks are complete. Hosting publication is pending.
- Next release step, subject to approval, is the standard WebApp deploy.ps1. It publishes the website and WebApp together. Review the hosting workspace for unrelated changes first, then verify the public assets after release. No new Functions deployment is needed for the test additions.
- Preserve uncommitted work in both repositories. Deployment, commits and pushes require explicit approval.
