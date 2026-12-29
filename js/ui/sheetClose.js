import { t } from '../i18n.js';

export function sheetCloseButton(hook = "") {
    const attribute = hook === "work" ? "data-ew-close" : hook === "yard" ? "data-close" : "";
  return `<button type="button" class="sheet-close-button" data-sheet-close ${attribute} aria-label="${t('Close')}"><span aria-hidden="true">&times;</span></button>`;
}
