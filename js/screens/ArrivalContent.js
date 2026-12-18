import { es } from '../i18n-es.js';
import {fr} from '../i18n-fr.js';
import {el} from '../i18n-el.js';

let language = 'en';
export function setArrivalLanguage(value) { language = ['en', 'it', 'tr', 'ar', 'fr', 'el', 'es'].includes(value) ? value : 'en'; }
const getLanguage = () => language;
const getLocale = () => ({ en: 'en-GB', it: 'it-IT', tr: 'tr-TR', ar: 'ar-QA-u-nu-latn', fr: 'fr-FR', el: 'el-GR', es: 'es-ES' }[language]);
const words = {
  en: ['Arrival information', 'Marina', 'Vessel', 'Berth', 'Arrival', 'Departure', 'Marina phone', 'Marina email', 'VHF channel', 'Marina map URL', 'Arrival instructions', 'Facilities', 'Preview', 'Edit details', 'Download arrival sheet', 'Copy arrival text', 'Close', 'Not assigned', 'Not specified', 'Copied', 'Unable to copy. Select and copy the preview text.', 'Enter a valid HTTPS map URL.', 'Your marina or session changed. Reopen the booking.', 'Details apply to this sheet only.', 'Enter a valid email address.'],
  it: ['Informazioni di arrivo', 'Marina', 'Imbarcazione', 'Posto barca', 'Arrivo', 'Partenza', 'Telefono della marina', 'Email della marina', 'Canale VHF', 'URL della mappa della marina', 'Istruzioni di arrivo', 'Servizi', 'Anteprima', 'Modifica dettagli', 'Scarica la scheda di arrivo', 'Copia il testo di arrivo', 'Chiudi', 'Non assegnato', 'Non specificato', 'Copiato', 'Impossibile copiare. Seleziona e copia il testo dell’anteprima.', 'Inserisci un URL HTTPS valido per la mappa.', 'La marina o la sessione è cambiata. Riapri la prenotazione.', 'I dettagli si applicano solo a questa scheda.', 'Inserisci un indirizzo email valido.'],
  tr: ['Varış bilgileri', 'Marina', 'Tekne', 'Bağlama yeri', 'Varış', 'Ayrılış', 'Marina telefonu', 'Marina e-postası', 'VHF kanalı', 'Marina haritası URL’si', 'Varış talimatları', 'Tesisler', 'Önizleme', 'Bilgileri düzenle', 'Varış belgesini indir', 'Varış metnini kopyala', 'Kapat', 'Atanmadı', 'Belirtilmedi', 'Kopyalandı', 'Kopyalanamadı. Önizleme metnini seçip kopyalayın.', 'Harita için geçerli bir HTTPS URL’si girin.', 'Marinanız veya oturumunuz değişti. Rezervasyonu yeniden açın.', 'Bilgiler yalnızca bu belge için geçerlidir.', 'Geçerli bir e-posta adresi girin.'],
  ar: ['معلومات الوصول', 'المارينا', 'القارب', 'المرسى', 'الوصول', 'المغادرة', 'هاتف المارينا', 'بريد المارينا الإلكتروني', 'قناة VHF', 'رابط خريطة المارينا', 'تعليمات الوصول', 'المرافق', 'معاينة', 'تعديل التفاصيل', 'تنزيل ورقة الوصول', 'نسخ نص الوصول', 'إغلاق', 'غير مخصص', 'غير محدد', 'تم النسخ', 'تعذر النسخ. حدد نص المعاينة وانسخه.', 'أدخل رابط HTTPS صالحاً للخريطة.', 'تغيرت المارينا أو الجلسة. أعد فتح الحجز.', 'تنطبق التفاصيل على هذه الورقة فقط.', 'أدخل عنوان بريد إلكتروني صالحاً.']
};

words.en.push("Marina arrival details","Create guest link","Replace guest link","Copy link","Revoke link","Save marina details","Saved details are used for all arrival links at this marina.","Loading arrival information…","Unable to load arrival information.","Unable to save arrival details.","Arrival details changed. Close and reopen this page.","Unable to create or revoke the link.","Anyone with this link can view these arrival details until it expires or is revoked.","Replacing the link stops the previous link working.","Link active until","No active guest link","Guest link","Copy failed. Select and copy the link.","This arrival link is unavailable or has expired.","Try again","Marina map","Link expires no later than 24 hours after departure or 90 days after creation.");
words.it.push("Dettagli di arrivo della marina","Crea link ospite","Sostituisci link ospite","Copia link","Revoca link","Salva dettagli della marina","I dettagli salvati vengono usati per tutti i link di arrivo di questa marina.","Caricamento informazioni di arrivo…","Impossibile caricare le informazioni di arrivo.","Impossibile salvare i dettagli di arrivo.","I dettagli sono cambiati. Chiudi e riapri questa pagina.","Impossibile creare o revocare il link.","Chiunque abbia il link può vedere questi dettagli fino alla scadenza o alla revoca.","La sostituzione disattiva il link precedente.","Link attivo fino al","Nessun link ospite attivo","Link ospite","Copia non riuscita. Seleziona e copia il link.","Questo link di arrivo non è disponibile o è scaduto.","Riprova","Mappa della marina","Il link scade entro 24 ore dalla partenza o 90 giorni dalla creazione.");
words.tr.push("Marina varış bilgileri","Misafir bağlantısı oluştur","Misafir bağlantısını yenile","Bağlantıyı kopyala","Bağlantıyı iptal et","Marina bilgilerini kaydet","Kaydedilen bilgiler bu marinadaki tüm varış bağlantılarında kullanılır.","Varış bilgileri yükleniyor…","Varış bilgileri yüklenemedi.","Varış bilgileri kaydedilemedi.","Varış bilgileri değişti. Bu sayfayı kapatıp yeniden açın.","Bağlantı oluşturulamadı veya iptal edilemedi.","Bu bağlantıya sahip olan herkes, süresi dolana veya iptal edilene kadar bu varış bilgilerini görebilir.","Bağlantıyı yenilemek önceki bağlantıyı geçersiz kılar.","Bağlantının geçerlilik tarihi","Etkin misafir bağlantısı yok","Misafir bağlantısı","Kopyalanamadı. Bağlantıyı seçip kopyalayın.","Bu varış bağlantısı kullanılamıyor veya süresi dolmuş.","Tekrar dene","Marina haritası","Bağlantı en geç ayrılıştan 24 saat veya oluşturulduktan 90 gün sonra sona erer.");
words.ar.push("تفاصيل الوصول إلى المارينا","إنشاء رابط للضيف","استبدال رابط الضيف","نسخ الرابط","إلغاء الرابط","حفظ تفاصيل المارينا","تُستخدم التفاصيل المحفوظة لجميع روابط الوصول في هذه المارينا.","جارٍ تحميل معلومات الوصول…","تعذر تحميل معلومات الوصول.","تعذر حفظ تفاصيل الوصول.","تغيرت تفاصيل الوصول. أغلق هذه الصفحة وأعد فتحها.","تعذر إنشاء الرابط أو إلغاؤه.","يمكن لأي شخص لديه الرابط الاطلاع على تفاصيل الوصول حتى انتهاء صلاحيته أو إلغائه.","استبدال الرابط يعطل الرابط السابق.","الرابط صالح حتى","لا يوجد رابط ضيف نشط","رابط الضيف","تعذر النسخ. حدد الرابط وانسخه.","رابط الوصول غير متاح أو انتهت صلاحيته.","حاول مجدداً","خريطة المارينا","تنتهي صلاحية الرابط بحد أقصى بعد 24 ساعة من المغادرة أو 90 يوماً من إنشائه.");
words.en.push('Cancel');
words.it.push('Annulla');
words.tr.push('İptal');
words.ar.push('إلغاء');
const keys = words.en;
export function arrivalLabel(key) {
    if (language === 'es') {
        return Object.hasOwn(es, key) ? es[key] : key;
    }
  if (language === 'fr') return Object.hasOwn(fr, key) ? fr[key] : key;
  if (language === 'el') return Object.hasOwn(el, key) ? el[key] : key;
  const index = keys.indexOf(key);
  return index < 0 ? key : (words[getLanguage()] || words.en)[index];
}
export function escapeArrival(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function safeMapUrl(value) {
  if (!value.trim()) return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  throw new Error(arrivalLabel('Enter a valid HTTPS map URL.'));
}
function formatDate(value) {
  const milliseconds = value?.toMillis ? value.toMillis() : Number(value);
  return milliseconds && Number.isFinite(milliseconds)
    ? new Date(milliseconds).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : arrivalLabel('Not specified');
}
export function arrivalRows(booking, berth, marina) {
  return [
    ['Marina', marina.name || ''],
    ['Vessel', booking.vesselName || arrivalLabel('Not specified')],
    ['Berth', [berth?.dockName, berth?.berthNumber].filter(Boolean).join(' · ') || arrivalLabel('Not assigned')],
    ['Arrival', formatDate(booking.arrivalDate)],
    ['Departure', formatDate(booking.departureDate)]
  ];
}
export const arrivalFields = [
  ['phone', 'Marina phone', 'tel', 70],
  ['email', 'Marina email', 'email', 254],
  ['vhf', 'VHF channel', 'text', 60],
  ['map', 'Marina map URL', 'url', 2048],
  ['instructions', 'Arrival instructions', 'textarea', 4000],
  ['facilities', 'Facilities', 'textarea', 2000]
];
export const arrivalStyle = `
.arrival-pack{font:16px/1.5 system-ui,sans-serif;color:#eef1f5;background:#161b22;padding:24px;border-radius:16px;max-width:700px;margin:auto;overflow-wrap:anywhere}
.arrival-pack h1{font-size:26px;margin:0 0 18px}.arrival-pack h2{font-size:18px;color:#20a5f5;margin:24px 0 8px}
.arrival-pack dl{margin:0}.arrival-pack .arrival-row{display:flex;justify-content:space-between;gap:20px;border-bottom:1px solid #303a44;padding:10px 0}
.arrival-pack dt{color:#aeb8c3}.arrival-pack dd{margin:0;text-align:end;font-weight:600}.arrival-pack p{white-space:pre-wrap;margin:8px 0}
.arrival-pack a{color:#20a5f5}.arrival-controls{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.arrival-editor label{display:block;margin:14px 0}.arrival-editor input,.arrival-editor textarea{box-sizing:border-box;display:block;width:100%;margin-top:6px;padding:12px;background:#1c252e;color:#eef1f5;border:1px solid #536271;border-radius:8px;font:inherit}.arrival-editor textarea{min-height:100px;resize:vertical}
@media(max-width:480px){.arrival-pack{padding:16px}.arrival-pack h1{font-size:23px}}
@media print{body{background:white!important}.arrival-pack{color:#111;background:white;border:0}.arrival-pack dt{color:#444}.arrival-pack a,.arrival-pack h2{color:#075d8e}}
`;
export function renderArrival(rows, details) {
  const e = escapeArrival;
  return `<article class="arrival-pack"><h1>${e(arrivalLabel('Arrival information'))}</h1><dl>${rows.filter(([, value]) => value).map(([key, value]) => `<div class="arrival-row"><dt>${e(arrivalLabel(key))}</dt><dd>${e(value)}</dd></div>`).join('')}</dl>${arrivalFields.filter(([key]) => details[key]).map(([key, title]) => `<section><h2>${e(arrivalLabel(key === 'map' ? 'Marina map' : title))}</h2>${key === 'map' ? `<a href="${e(safeMapUrl(details.map))}" target="_blank" rel="noopener noreferrer">${e(details.map)}</a>` : `<p>${e(details[key])}</p>`}</section>`).join('')}</article>`;
}
export function arrivalDocument(rows, details) {
  return `<!doctype html><html lang="${escapeArrival(getLanguage())}" dir="${getLanguage() === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${escapeArrival(arrivalLabel('Arrival information'))}</title><style>body{background:#10151b;margin:0;padding:16px}${arrivalStyle}</style></head><body>${renderArrival(rows, details)}</body></html>`;
}
