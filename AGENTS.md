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

- Inspect existing functionality before proposing changes.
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

## Safety

- Obtain explicit approval before deploying, committing, pushing, resetting Git state or performing any destructive operation.
- Never modify production data without explicit approval.
- Never expose credentials or secrets.

## Project-specific requirements

- Keep the WebApp desktop-focused.
- Maintain existing themes and translations.
- Maintain compatibility with Android and Firebase Functions.
- Review the existing UI standards under `.ui/` before making UI changes.
