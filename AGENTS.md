# MarinaControl development rules

These rules apply throughout the repository.

## Coding standards

- Use consistent four-space indentation.
- Write one statement per line.
- Use meaningful variable and method names.
- Keep conditions and callbacks easy to read.
- Use blank lines to separate logical sections.
- Format database queries across multiple lines for readability.
- Avoid unnecessary changes to unrelated code.

## Development process

- Before implementation record the agreed outcome and acceptance criteria in ROADMAP.md. Preserve them unless the user approves a change. Match each criterion to evidence in TESTING.md and keep unmet criteria open even when regression tests pass.

- For capability and progress questions, start with FEATURES.md. Use the relevant ROADMAP.md and TESTING.md entries for decisions and evidence. Answer settled questions from those records without a fresh code survey or asking the user to repeat tests.
- Before proposing or implementing work, read FEATURES.md, TESTING.md and ROADMAP.md. Check Git status and inspect only the relevant implementation and changes. For a specific conflict or unknown, check the smallest relevant source when needed and record the result once. Never infer absence from an unlisted feature, an old proposal or a hidden control.
- When a capability changes or a gap is resolved, update its existing register entry with scope, navigation or source, limitations and evidence. Remove obsolete open questions from the roadmap. Keep implementation, testing and release claims distinct. Do not reopen parked research without a new requirement or user request.
- Keep those records current as features, verification evidence, decisions and release status change. Preserve prior evidence and distinguish local work from deployed behaviour.
- Own regression testing. Reuse prior evidence and automate checks for changed paths. Do not ask the user to repeat verified workflows. Request user input only for genuinely new product decisions or verification that requires user access, and explain the specific gap.
- Inspect existing functionality before proposing changes.
- Before creating any UI, search for the same workflow in existing screens and inspect its component, data source, options, disabled states and actions. Record the reference in ROADMAP.md. Reuse or extend that component. If reuse is impossible, explain why and get approval before building a separate UI. Agree any new business restrictions with the user first.
- Preserve existing functionality and business logic.
- Reuse existing components, styling and interaction patterns.
- Avoid duplicating functionality.
- Explain proposed changes and identify affected files before implementation.
- Provide an interface preview before implementing any new screen.
- Preserve existing uncommitted work.

## Testing

- Run relevant regression checks after every change.
- Perform a final independent round of checks.
- Verify authentication, permissions and isolation between marinas.
- Consider offline recovery and concurrent updates.
- Document testing evidence, including the checks performed and observed results.
- Clearly distinguish passed, failed and untested behaviour.
- Never claim verification without evidence.

## Mandatory UI regression checks

- Before editing a screen, list each affected control and state in ROADMAP.md with its canonical shared component and a working reference screen. Include the surrounding sheet, header, close control, footer and populated results even when inherited. A similar workflow can itself contain inconsistent controls. For sheet close controls use js/ui/sheetClose.js and the Tasks menu as the reference.
- In TESTING.md map each listed item to a direct browser assertion and result for each affected screen. Comparing an editor does not cover its saved view. For estimates include a populated multi-line draft with distinct quantity, unit, unit cost, selling rate and amount, and verify readable separation, wrapping and totals.
- Before reporting readiness, reconcile the list with the actual diff, including consumers of shared changes. Explicitly mark missing comparisons as unverified and release blocked. A recognised CSS class, a shared implementation or a passing aggregate test count alone cannot establish visual consistency.

- Reuse existing components and the shared design system. Inspect an equivalent working component before changing a UI element. Avoid separate implementations of the same pattern.
- Add a permanent regression check for every UI defect. Exercise the actual affected screen and data state, including empty, populated and locked states where applicable. A temporary screenshot or test script alone is insufficient.
- Compare the affected element itself with its reference in a browser. Check font, weight, colour, spacing, alignment, wrapping, status placement and localised dates. Verify all seven languages at 390 and 1366 pixels.
- For the member portal, keep both current and earlier cleaning requests in the tests. Match service titles to the catalogue and completion labels to Berth renewals. Confirm private history disappears on lock.
- Run `npm test` after UI changes and again during final review. This runs the same checks as `node .ui/check.cjs` in deploy.ps1. A missing case, unavailable browser or failing assertion blocks release. Never weaken the assertions or refresh the baseline to hide a failure.
- Demonstrate that each new regression check detects the prior defect in an isolated copy. Review the diff against this checklist. Report commands, failures, coverage limits and any remaining untested behaviour. Distinguish mock tests from live verification.
- The Codex Stop hook supplements these checks. It never authorises deployment. Do not bypass deploy.ps1 for a WebApp release.

## Safety

- Obtain explicit approval before deploying, committing, pushing, resetting Git state or performing any destructive operation.
- Never modify production data without explicit approval.
- Never expose credentials or secrets.

## Project-specific requirements

- Keep the WebApp desktop-focused.
- Maintain existing themes and translations.
- Maintain compatibility with Android and Firebase Functions.
- Review the existing UI standards under `.ui/` before making UI changes.
