import { t as tr } from '../i18n.js';

export function expandRows(rows, limit = 5) {
    const visible = rows.slice(0, limit).join('');
    const extra = rows.slice(limit);
    if (!extra.length) return visible;

    return `${visible}
        <details class="c360-extra-records">
            <summary class="c360-alert-more">+${extra.length} ${tr("more")}</summary>
            ${extra.join('')}
        </details>`;
}
