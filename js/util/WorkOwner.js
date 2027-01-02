import {getLanguage, t} from '../i18n.js';
import {workEscape as escape} from './StaffWorkApi.js';

const labels = {
    en: ['Assigned to', 'Repair status'],
    it: ['Assegnato a', 'Stato della riparazione'],
    fr: ['Attribué à', 'État de la réparation'],
    es: ['Asignado a', 'Estado de la reparación'],
    tr: ['Atanan', 'Onarım durumu'],
    el: ['Ανάθεση σε', 'Κατάσταση επισκευής'],
    ar: ['مُسند إلى', 'حالة الإصلاح']
};

export function repairStatusLabel() {
    return (labels[getLanguage()] || labels.en)[1];
}

export function workOwner(name, className = '') {
    if (name === undefined) return '';
    const label = (labels[getLanguage()] || labels.en)[0];
    return `<div class="${className}" data-repair-owner>${label}: <bdi>${escape(name || t('Unassigned'))}</bdi></div>`;
}
