import {getLanguage, getLocale, t} from '../i18n.js';
import {confirmSheet} from '../ui/confirm.js';

const translations = {
    en:['Attachments','Dismissed','Dismiss','Restore','Reason (optional)','Not a document','Incorrect document','Duplicate','Spam','Other','No attachments','Expires'],
    fr:['Pièces jointes','Écartées','Écarter','Restaurer','Motif (facultatif)','Pas un document','Document incorrect','Doublon','Indésirable','Autre','Aucune pièce jointe','Expiration'],
    es:['Adjuntos','Descartados','Descartar','Restaurar','Motivo (opcional)','No es un documento','Documento incorrecto','Duplicado','Correo no deseado','Otro','Sin adjuntos','Caduca'],
    it:['Allegati','Scartati','Scarta','Ripristina','Motivo (facoltativo)','Non è un documento','Documento errato','Duplicato','Spam','Altro','Nessun allegato','Scadenza'],
    tr:['Ekler','Kaldırılanlar','Kaldır','Geri yükle','Neden (isteğe bağlı)','Belge değil','Yanlış belge','Kopya','Spam','Diğer','Ek yok','Son tarih'],
    el:['Συνημμένα','Απορριφθέντα','Απόρριψη','Επαναφορά','Αιτία (προαιρετική)','Δεν είναι έγγραφο','Λάθος έγγραφο','Διπλότυπο','Ανεπιθύμητο','Άλλο','Δεν υπάρχουν συνημμένα','Λήξη'],
    ar:['المرفقات','المستبعدة','استبعاد','استعادة','السبب (اختياري)','ليس مستندًا','مستند غير صحيح','مكرر','رسالة مزعجة','أخرى','لا توجد مرفقات','تنتهي الصلاحية']
};
const reasons = ['','NOT_DOCUMENT','INCORRECT','DUPLICATE','SPAM','OTHER'];
const words = () => translations[getLanguage()] || translations.en;
const date = at => new Date(at).toLocaleString(getLocale(),{dateStyle:'medium',timeStyle:'short'});

export function savedFilesLabel() {
    return {
        en:'Saved files', fr:'Fichiers enregistrés', es:'Archivos guardados',
        it:'File salvati', tr:'Kayıtlı dosyalar', el:'Αποθηκευμένα αρχεία', ar:'الملفات المحفوظة'
    }[getLanguage()] || 'Saved files';
}

export function resendHint() {
    return {
        en:'Ask the sender to resend the file in a supported format.',
        fr:'Demandez un nouvel envoi dans un format accepté.',
        es:'Pida al remitente que reenvíe el archivo en un formato compatible.',
        it:'Chiedi al mittente di inviare di nuovo il file in un formato supportato.',
        tr:'Gönderenden dosyayı desteklenen bir biçimde yeniden göndermesini isteyin.',
        el:'Ζητήστε από τον αποστολέα να στείλει ξανά το αρχείο σε υποστηριζόμενη μορφή.',
        ar:'اطلب من المرسل إعادة إرسال الملف بتنسيق مدعوم.'
    }[getLanguage()];
}

export function fileFilters() {
    return [t('All'),...words().slice(0,2)];
}

export function emptyFiles() {
    return words()[10];
}

export function dismissalLabel(file) {
    const {staff,reason,at} = file.dismissal;
    const index = reasons.indexOf(reason);
    return [words()[1], index > 0 && words()[4+index], date(at), staff].filter(Boolean).join(' · ');
}

export function reviewButton(host,file,clientId,manage,valid,error) {
    if (!['pending','unsupported','failed','dismissed'].includes(file.status)) return;
    const restore = file.status === 'dismissed';
    const label = words()[restore ? 3 : 2];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mc-button mc-button--secondary';
    button.dataset.reviewFile = restore ? 'RESTORE' : 'DISMISS';
    button.textContent = label;
    const actions = host.querySelector('[data-file-actions]') || host;
    actions.append(button);
    const status = document.createElement('p');
    status.setAttribute('role','status');
    host.append(status);
    button.onclick = async () => {
        if (!valid() || file.saved || button.disabled) return;
        const reason = document.createElement('select');
        reason.className = 'booking-editor-select';
        reason.setAttribute('aria-label',words()[4]);
        reasons.forEach((code,index) => reason.add(new Option(words()[4+index],code)));
        const message = [file.fileName,file.expiresAt && words()[11] + ' · ' + date(file.expiresAt)].filter(Boolean).join(' · ');
        button.disabled = true;
        try {
            const confirmed = await confirmSheet({title:label,message,action:'confirm',confirmText:label,
                cancelText:t('Cancel'),reasonSelect:restore ? null : reason});
            if (!confirmed || !valid() || file.saved) return;
            status.textContent = t('Loading…');
            const {data} = await manage({clientId:Number(clientId),key:file.id.slice(11),
                revision:file.revision || 0,action:button.dataset.reviewFile,reason:reason.value});
            if (!valid()) return;
            if (data.revision !== (file.revision || 0) + 1) throw Error();
            host.dispatchEvent(new CustomEvent('attachment-reviewed'));
        } catch {
            if (valid()) status.textContent = error;
        } finally {
            button.disabled = false;
        }
    };
}
