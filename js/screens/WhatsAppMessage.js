import {dismissalLabel} from './WhatsAppFileReview.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {store} from '../store.js';
import {getLanguage, getLocale, t} from '../i18n.js';
import {confirmSheet} from '../ui/confirm.js';
import {toast} from '../ui/toast.js';

const functions = getFunctions(undefined, 'us-central1');
const attachments = httpsCallable(functions, 'listWhatsAppAttachments', {timeout:10000});
const attachmentStatus = {
    en: ['Unsupported attachment','Attachment unavailable','Attachment received','Processing attachment'],
    fr: ['Pièce jointe non prise en charge','Pièce jointe indisponible','Pièce jointe reçue','Traitement de la pièce jointe'],
    es: ['Archivo no compatible','Archivo no disponible','Archivo recibido','Procesando archivo'],
    it: ['Allegato non supportato','Allegato non disponibile','Allegato ricevuto','Elaborazione allegato'],
    ar: ['مرفق غير مدعوم','المرفق غير متاح','تم استلام المرفق','جارٍ معالجة المرفق'],
    tr: ['Desteklenmeyen ek','Ek kullanılamıyor','Ek alındı','Ek işleniyor'],
    el: ['Μη υποστηριζόμενο συνημμένο','Μη διαθέσιμο συνημμένο','Παραλήφθηκε συνημμένο','Επεξεργασία συνημμένου']
};

export async function loadAttachments(clientId) {
    if (!['admin','manager'].includes(store.activeRole)) return [];
    try {
        return (await attachments({clientId})).data.rows;
    } catch {
        return null;
    }
}

export function mergeAttachments(requests, rows, clientId) {
    const byMessage = new Map(requests.filter(r => r.externalMessageId).map(r => [r.externalMessageId, r]));
    for (const row of rows) {
        const booking = byMessage.get(row.messageId);
        if (booking && !row.dismissal) {
            booking.attachmentAlert = row.alertId;
            booking.attachmentFile = row;
            continue;
        }
        requests.push({
            _docId:row.id, clientId, source:'WHATSAPP', receivedAt:row.receivedAt,
            senderPhone:row.senderPhone, message:row.caption || '', attachmentAlert:row.alertId,
            attachmentFile:row, general:{attachment:row.status}
        });
    }
}
const review = httpsCallable(functions, 'reviewWhatsAppMessage');
const listMessages = httpsCallable(functions, 'reviewWhatsAppMessage', {timeout: 10000});
const textHistoryHint = {
    en:'This entry records the message only. For filed attachments, open Saved files.',
    ar:'هذا السجل للرسالة فقط. لعرض المرفقات المحفوظة، افتح الملفات المحفوظة.',
    fr:'Cette entrée contient uniquement le message. Pour les pièces jointes classées, ouvrez Fichiers enregistrés.',
    es:'Esta entrada solo contiene el mensaje. Consulte los adjuntos archivados en Archivos guardados.',
    it:'Questa voce contiene solo il messaggio. Per gli allegati archiviati, apri File salvati.',
    el:'Η καταχώριση περιέχει μόνο το μήνυμα. Για τα συνημμένα ανοίξτε τα Αποθηκευμένα αρχεία.',
    tr:'Bu kayıt yalnızca mesajı içerir. Dosyalanan ekler için Kayıtlı dosyalar bölümünü açın.'
};

const labels = {
    en: ['WhatsApp message','Unassigned','Received','Assign to member','Treat as booking','Dismiss','Text saved to history','Retry'],
    ar: ['رسالة واتساب','غير مسندة','وقت الاستلام','إسناد إلى عضو','معاملة كطلب حجز','استبعاد','حُفظ النص في السجل','إعادة المحاولة'],
    fr: ['Message WhatsApp','Non attribué','Reçu le','Attribuer à un membre','Traiter comme réservation','Ignorer','Texte enregistré dans l’historique','Réessayer'],
    es: ['Mensaje de WhatsApp','Sin asignar','Recibido','Asignar a un socio','Tratar como reserva','Descartar','Texto guardado en el historial','Reintentar'],
    it: ['Messaggio WhatsApp','Non assegnato','Ricevuto','Assegna a un socio','Tratta come prenotazione','Ignora','Testo salvato nella cronologia','Riprova'],
    el: ['Μήνυμα WhatsApp','Χωρίς ανάθεση','Ελήφθη','Ανάθεση σε μέλος','Χειρισμός ως κράτηση','Απόρριψη','Κείμενο στο ιστορικό','Επανάληψη'],
    tr: ['WhatsApp mesajı','Atanmamış','Alındı','Üyeye ata','Rezervasyon olarak işle','Kapat','Metin geçmişe kaydedildi','Yeniden dene']
};

export function messageLabels(r) {
    const [title, pending, received, assign, booking, dismiss, saved, retry] = labels[getLanguage()] || labels.en;
    const date = new Date(r.receivedAt).toLocaleString(getLocale(), {dateStyle:'medium', timeStyle:'short'});
    if (r.general.attachment) {
        const index = ['unsupported','failed','pending','queued'].indexOf(r.general.attachment);
        const status = r.attachmentFile?.dismissal ? dismissalLabel(r.attachmentFile) :
            (attachmentStatus[getLanguage()] || attachmentStatus.en)[index] || pending;
        return {title, status, time:received + ' · ' + date};
    }
    return {title, status:r.general.recorded ? saved : pending, time:received + ' · ' + date, assign, booking, dismiss, retry};
}

export async function sortMessages(requests, clientId, cache) {
    const pending = requests.filter(r => r.externalMessageId && r.source === 'WHATSAPP' &&
        r.status === 'NEW' && !r.messageResolution && !r.dateProposal && !r.approvedBookingUuid);
    if (['admin','manager'].includes(store.activeRole)) {
        const missing = pending.filter(r => !cache.has(r._docId));
        for (let i = 0; i < missing.length; i += 50) {
            const batch = missing.slice(i, i + 50);
            try {
                const {data} = await listMessages({clientId, action:'LIST', ids:batch.map(r => r._docId)});
                for (const r of batch) {
                    const general = data.rows.find(row => row.id === r._docId);
                    if (general && !general.ready) r.general = general;
                    else cache.set(r._docId, {general, pairedReview:data.protected === true || !!general});
                }
            } catch {
                // A lookup failure says nothing about intent. Keep structured bookings usable.
                // Earlier general messages could also have received the berth acknowledgement.
                for (const r of missing.slice(i)) {
                    const hasStay = r.arrivalDate > 0 && r.departureDate >= r.arrivalDate;
                    if (hasStay || r.requestedBerthId > 0 || r.assignedBerthNumber) continue;
                    r.general = {failed:true};
                }
                break;
            }
        }
        for (const r of pending) Object.assign(r, cache.get(r._docId));
    }
    return requests.filter(r => !['ASSIGN','DISMISS'].includes(r.messageResolution) && !r.general?.dismissed);
}

export function messageBody(r, esc) {
    const l = messageLabels(r);
    if (r.general.attachment) {
        return `<div class="bkr-detail-body" data-wa-message data-wa-attachment>
            <div class="bkr-detail-row"><span>${t('From')}</span><bdi>${esc(r.senderPhone)}</bdi></div>
            <p>${l.time}</p>
            <div class="bkr-detail-message" dir="auto" style="overflow-wrap:anywhere">${esc(r.message || t('No message'))}</div>
            <p role="status" data-wa-state="${esc(r.general.attachment)}">${esc(l.status)}</p>
        </div>`;
    }
    return `<div class="bkr-detail-body" data-wa-message>
        <div class="bkr-detail-row"><span>${t('From')}</span><bdi>${esc(r.senderPhone)}</bdi></div>
        <p>${l.time}</p>
        <div class="bkr-detail-message" dir="auto" style="overflow-wrap:anywhere">${esc(r.message)}</div>
        <p role="status">${r.general.ready ? l.status : r.general.failed ? t('Could not review reply') : t('Loading…')}</p>
        ${r.general.recorded ? `<p data-text-history>${esc(textHistoryHint[getLanguage()] || textHistoryHint.en)}</p>` : ''}
        <select hidden class="booking-editor-select" aria-label="${l.assign}"></select>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-block:12px">
            ${r.general.ready ? `
                ${r.general.recorded ? '' : `<button type="button" class="mc-button mc-button--primary" data-wa="ASSIGN">${l.assign}</button>`}
                <button type="button" class="mc-button mc-button--secondary" data-wa="BOOKING">${l.booking}</button>
                <button type="button" class="mc-button mc-button--secondary" data-wa="DISMISS">${l.dismiss}</button>
            ` : `<button type="button" class="mc-button mc-button--secondary" data-wa="RETRY">${l.retry}</button>`}
        </div>
    </div>`;
}

export function bindMessage(sheet, r, refresh) {
    const clientId = Number(r.clientId);
    const uid = store.authUser?.uid;
    const valid = () => sheet.isConnected && uid && uid === store.authUser?.uid &&
        clientId === Number(store.activeClientId) && ['admin','manager'].includes(store.activeRole);
    const select = sheet.querySelector('select');
    const requestId = r._docId;
    const controls = sheet.querySelectorAll('[data-wa],select');
    for (const button of sheet.querySelectorAll('[data-wa]')) {
        button.onclick = async () => {
            if (!valid()) return;
            const action = button.dataset.wa;
            if (action === 'RETRY') return refresh();
            controls.forEach(el => el.disabled = true);
            const status = sheet.querySelector('[role=status]');
            status.textContent = t('Loading…');
            try {
                if (action === 'ASSIGN' && select.hidden) {
                    const {data} = await review({clientId, requestId, action:'MEMBERS'});
                    if (!valid()) return;
                    select.replaceChildren(new Option(button.textContent, ''));
                    for (const m of data.members.sort((a,b) => a.name.localeCompare(b.name))) {
                        select.add(new Option([m.name,m.phone].filter(Boolean).join(' · '), m.id));
                    }
                    select.hidden = false;
                    select.disabled = false;
                    select.focus();
                    return;
                }
                const customerId = action === 'ASSIGN' ? select.value : '';
                if (action === 'ASSIGN' && !customerId) return;
                const ok = await confirmSheet({
                    title:button.textContent, action:'confirm', confirmText:t('Confirm'), cancelText:t('Cancel'),
                    message:customerId ? select.selectedOptions[0].text : r.message
                });
                if (!ok || !valid()) return;
                const result = await review({clientId, requestId, action, customerId});
                if (!result.data.ok) throw Error();
                if (valid()) {
                    toast(t('Done'), {kind:'success'});
                    refresh(action);
                }
            } catch {
                if (valid()) status.textContent = t('Could not review reply');
            } finally {
                controls.forEach(el => el.disabled = false);
                if (status.textContent === t('Loading…')) status.textContent = messageLabels(r).status;
            }
        };
    }
}
