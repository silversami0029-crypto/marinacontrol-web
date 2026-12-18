import { es } from './i18n-es.js';
// Shared public labels: deliberately no store, authentication or analytics imports.
import {fr} from './i18n-fr.js';
import {el} from './i18n-el.js';

const words = {
  'Request a service': ['Richiedi un servizio', 'Hizmet talep et', 'طلب خدمة'],
  'Your requests': ['Le tue richieste', 'Talepleriniz', 'طلباتك'],
  'Client requests': ['Richieste dei clienti', 'Müşteri talepleri', 'طلبات العملاء'],
  'Client service request': ['Richiesta di servizio del cliente', 'Müşteri hizmet talebi', 'طلب خدمة من العميل'],
  'Pending review': ['In attesa di revisione', 'İnceleme bekliyor', 'بانتظار المراجعة'],
  'Accepted': ['Accettata', 'Kabul edildi', 'مقبول'],
  'Declined': ['Rifiutata', 'Reddedildi', 'مرفوض'],
  'Accept request': ['Accetta richiesta', 'Talebi kabul et', 'قبول الطلب'],
  'Decline request': ['Rifiuta richiesta', 'Talebi reddet', 'رفض الطلب'],
  'Reply to client': ['Risposta al cliente', 'Müşteriye yanıt', 'الرد على العميل'],
  'I have confirmed any charge with the client, or this service is free.': ['Ho concordato eventuali costi con il cliente, oppure il servizio è gratuito.', 'Varsa ücreti müşteriyle teyit ettim veya bu hizmet ücretsizdir.', 'أكدت أي رسوم مع العميل أو أن هذه الخدمة مجانية.'],
  'Request accepted. Assign an owner when ready.': ['Richiesta accettata. Assegna un responsabile quando sei pronto.', 'Talep kabul edildi. Hazır olduğunuzda sorumlu atayın.', 'تم قبول الطلب. عيّن مسؤولاً عندما تكون جاهزاً.'],
  'Request declined.': ['Richiesta rifiutata.', 'Talep reddedildi.', 'تم رفض الطلب.'],
  'The client request changed. Refresh before reviewing.': ['La richiesta del cliente è cambiata. Aggiorna prima di esaminarla.', 'Müşteri talebi değişti. İncelemeden önce yenileyin.', 'تغير طلب العميل. حدّث الصفحة قبل المراجعة.'],
  'Add a reply explaining the decision.': ['Aggiungi una risposta che spieghi la decisione.', 'Kararı açıklayan bir yanıt ekleyin.', 'أضف رداً يوضح القرار.'],
  'Confirm any charge with the client before accepting.': ['Concorda eventuali costi con il cliente prima di accettare.', 'Kabul etmeden önce varsa ücreti müşteriyle teyit edin.', 'أكد أي رسوم مع العميل قبل القبول.'],
  'Requests are subject to availability. The marina will confirm any charge before arranging the service.': ['Le richieste sono soggette a disponibilità. Il marina confermerà eventuali costi prima di organizzare il servizio.', 'Talepler müsaitliğe bağlıdır. Marina hizmeti düzenlemeden önce varsa ücreti teyit edecektir.', 'تخضع الطلبات للتوفر. ستؤكد المارينا أي رسوم قبل ترتيب الخدمة.'],
  'Service': ['Servizio', 'Hizmet', 'الخدمة'],
  'Pumpout': ['Svuotamento acque nere', 'Atık su tahliyesi', 'تفريغ مياه الصرف'],
  'Provisioning': ['Approvvigionamento', 'Kumanya temini', 'التموين'],
  'Transport': ['Trasporto', 'Ulaşım', 'النقل'],
  'Other': ['Altro', 'Diğer', 'أخرى'],
  'Title': ['Titolo', 'Başlık', 'العنوان'],
  'Preferred date': ['Data preferita', 'Tercih edilen tarih', 'التاريخ المفضل'],
  'Instructions': ['Istruzioni', 'Talimatlar', 'التعليمات'],
  'Send request': ['Invia richiesta', 'Talebi gönder', 'إرسال الطلب'],
  'Sending…': ['Invio…', 'Gönderiliyor…', 'جارٍ الإرسال…'],
  'Cancel': ['Annulla', 'İptal', 'إلغاء'],
  'Refresh requests': ['Aggiorna richieste', 'Talepleri yenile', 'تحديث الطلبات'],
  'No requests yet.': ['Nessuna richiesta.', 'Henüz talep yok.', 'لا توجد طلبات حتى الآن.'],
  'Request sent. The marina will review it.': ['Richiesta inviata. Il marina la esaminerà.', 'Talep gönderildi. Marina inceleyecektir.', 'تم إرسال الطلب. ستراجعه المارينا.'],
  'Unable to load requests. Please try again.': ['Impossibile caricare le richieste. Riprova.', 'Talepler yüklenemedi. Tekrar deneyin.', 'تعذر تحميل الطلبات. يرجى إعادة المحاولة.'],
  'Unable to send. Refresh your requests before retrying.': ['Impossibile inviare. Aggiorna le tue richieste prima di riprovare.', 'Gönderilemedi. Yeniden denemeden önce taleplerinizi yenileyin.', 'تعذر الإرسال. حدّث طلباتك قبل إعادة المحاولة.'],
  'Please wait before sending another request, or contact the marina.': ['Attendi prima di inviare un’altra richiesta oppure contatta il marina.', 'Başka bir talep göndermeden önce bekleyin veya marinayla iletişime geçin.', 'يرجى الانتظار قبل إرسال طلب آخر أو الاتصال بالمارينا.'],
  'Enter a service title and clear instructions.': ['Inserisci un titolo e istruzioni chiare.', 'Bir hizmet başlığı ve açık talimatlar girin.', 'أدخل عنوان الخدمة وتعليمات واضحة.'],
  'Enter a valid date.': ['Inserisci una data valida.', 'Geçerli bir tarih girin.', 'أدخل تاريخاً صالحاً.'],
  'Choose a date within your booking.': ['Scegli una data entro il periodo della prenotazione.', 'Rezervasyon tarihleri içinde bir tarih seçin.', 'اختر تاريخاً ضمن فترة حجزك.'],
  'This arrival link is unavailable or has expired.': ['Questo link di arrivo non è disponibile o è scaduto.', 'Bu varış bağlantısı kullanılamıyor veya süresi dolmuş.', 'رابط الوصول غير متاح أو انتهت صلاحيته.'],
  'Your earlier submission is ready to retry. Check your requests first.': ['Il precedente invio è pronto per un nuovo tentativo. Controlla prima le tue richieste.', 'Önceki gönderiminiz yeniden denemeye hazır. Önce taleplerinizi kontrol edin.', 'يمكن إعادة محاولة إرسال طلبك السابق. تحقق من طلباتك أولاً.']
};
export function clientServiceLabel(key, language = 'en') {
    if (language === 'es') {
        return Object.hasOwn(es, key) ? es[key] : key;
    }
  if (language === 'fr') return Object.hasOwn(fr, key) ? fr[key] : key;
  if (language === 'el') return Object.hasOwn(el, key) ? el[key] : key;
  const index = {it: 0, tr: 1, ar: 2}[language];
  return index == null ? key : words[key]?.[index] || key;
}
export const clientServiceTypes = {PUMPOUT: 'Pumpout', PROVISIONING: 'Provisioning', TRANSPORT: 'Transport', CLEANING: 'Cleaning', OTHER: 'Other'};
export const clientRequestStatus = status => ({PENDING_REVIEW: 'Pending review', ACCEPTED: 'Accepted', BOOKED: 'Booked', DECLINED: 'Declined'}[status] || 'Pending review');
