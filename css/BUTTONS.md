# MarinaControl buttons

For every new webapp feature, use css/buttons.css for text actions. Load it once after the screen styles in new entry pages. Existing staff, owner and arrival pages already include it.

    <button type="submit" class="mc-button mc-button--primary">Save</button>
    <button type="button" class="mc-button mc-button--secondary">Refresh</button>
    <button type="button" class="mc-button mc-button--destructive">Delete</button>

Use translated labels in the application. Use primary for the next positive action, secondary for actions such as Cancel, Close, Download or Refresh, and destructive for Delete, Revoke or Decline. Keep the same intent in the final confirmation. Use the native disabled attribute. Choose type="button" for actions outside form submission.

Keep screen-specific layout on the parent. Use wrapping flex rows with a gap. Do not override button colours, fonts, width, height, padding or radius in features or inline. Edit the shared stylesheet to change these across screens. The default is 160 × 40 px with a 20 px radius and 14 px text at weight 500. Narrow containers can reduce width. Translations and enlarged text may increase height. Give icon buttons, disclosure headings, navigation and filter chips their existing dedicated semantics and styling.

Before releasing a new screen, compare computed dimensions with Shift handover Close. Check normal, disabled, keyboard focus and hover. Check 320 and 390 px, desktop, long translations, Arabic RTL, and all supported themes. Confirm that form submission, cancel, focus return, loading and automatic refresh still behave correctly.
