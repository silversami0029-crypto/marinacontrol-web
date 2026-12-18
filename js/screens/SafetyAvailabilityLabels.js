import {getLanguage, t} from '../i18n.js';
const words = {
  'Verify in service': ['Verifica in servizio', 'Hizmette olduğunu doğrula', 'التحقق من الجاهزية للخدمة'],
  'Initial verification': ['Verifica iniziale', 'İlk doğrulama', 'التحقق الأولي'],
  'This item already has availability history. Refresh this item.': ['Questo articolo ha già uno storico di disponibilità. Aggiorna l’articolo.', 'Bu öğenin kullanılabilirlik geçmişi zaten var. Öğeyi yenileyin.', 'يوجد سجل إتاحة لهذا العنصر بالفعل. حدّث العنصر.'],
  'Safety repair': ['Riparazione di sicurezza', 'Güvenlik onarımı', 'إصلاح معدات السلامة'],
  'Review the applicable expiry dates before returning this item to service.': ['Verifica le date di scadenza applicabili prima di rimettere l’articolo in servizio.', 'Yeniden hizmete almadan önce geçerli son kullanma tarihlerini inceleyin.', 'راجع تواريخ الصلاحية المطبقة قبل إعادة العنصر إلى الخدمة.'],
  'Safety equipment is out of service, or safety items or documents have expired': ['Attrezzature di sicurezza fuori servizio oppure articoli o documenti scaduti', 'Güvenlik ekipmanı hizmet dışı veya güvenlik öğelerinin ya da belgelerin süresi dolmuş', 'معدات السلامة خارج الخدمة أو انتهت صلاحية عناصر السلامة أو المستندات'],
  'Availability': ['Disponibilità', 'Kullanılabilirlik', 'الإتاحة'],
  'Availability not assessed': ['Disponibilità non valutata', 'Kullanılabilirlik değerlendirilmedi', 'لم يتم تقييم الإتاحة'],
  'Checking availability…': ['Verifica disponibilità…', 'Kullanılabilirlik kontrol ediliyor…', 'جارٍ التحقق من الإتاحة…'],
  'Availability unavailable. Refresh before relying on this status.': ['Disponibilità non verificabile. Aggiorna prima di fare affidamento su questo stato.', 'Kullanılabilirlik doğrulanamıyor. Bu duruma güvenmeden önce yenileyin.', 'تعذر التحقق من الإتاحة. حدّث قبل الاعتماد على هذه الحالة.'],
  'Availability unavailable': ['Disponibilità non verificabile', 'Kullanılabilirlik doğrulanamıyor', 'تعذر التحقق من الإتاحة'],
  'Nothing out of service': ['Nessun articolo fuori servizio', 'Hizmet dışı öğe yok', 'لا توجد عناصر خارج الخدمة'],
  'Out of service': ['Fuori servizio', 'Hizmet dışı', 'خارج الخدمة'],
  'In service': ['In servizio', 'Hizmette', 'في الخدمة'],
  'Expiry status': ['Stato scadenza', 'Son kullanma durumu', 'حالة الصلاحية'],
  'Fault / repair': ['Guasto / riparazione', 'Arıza / onarım', 'العطل / الإصلاح'],
  'Report fault / take out of service': ['Segnala guasto / metti fuori servizio', 'Arıza bildir / hizmet dışı bırak', 'الإبلاغ عن عطل / إخراج من الخدمة'],
  'Fault details': ['Dettagli del guasto', 'Arıza ayrıntıları', 'تفاصيل العطل'],
  'Fault recorded': ['Guasto registrato', 'Arıza kaydedildi', 'تم تسجيل العطل'],
  'Assign repair': ['Assegna riparazione', 'Onarım ata', 'تعيين الإصلاح'],
  'View repair work': ['Visualizza riparazione', 'Onarım işini görüntüle', 'عرض أعمال الإصلاح'],
  'Request further repair': ['Richiedi ulteriore riparazione', 'Ek onarım iste', 'طلب إصلاح إضافي'],
  'Return to service': ['Rimetti in servizio', 'Yeniden hizmete al', 'إعادة إلى الخدمة'],
  'Verification note': ['Nota di verifica', 'Doğrulama notu', 'ملاحظة التحقق'],
  'I have checked the equipment and applicable expiry or inspection requirements.': ['Ho verificato l’attrezzatura e i requisiti applicabili di scadenza o ispezione.', 'Ekipmanı ve geçerli son kullanma veya muayene gerekliliklerini kontrol ettim.', 'تحققت من المعدات ومتطلبات الصلاحية أو الفحص المطبقة.'],
  'Completing repair work does not return this item to service. A manager must verify and release it.': ['Completare la riparazione non rimette l’articolo in servizio. Un responsabile deve verificarlo e autorizzarne il riutilizzo.', 'Onarımın tamamlanması bu öğeyi hizmete almaz. Bir yönetici doğrulayıp serbest bırakmalıdır.', 'إتمام الإصلاح لا يعيد العنصر إلى الخدمة. يجب أن يتحقق المدير منه ويوافق على إعادته.'],
  'Expiry dates do not confirm working condition.': ['Le date di scadenza non confermano le condizioni di funzionamento.', 'Son kullanma tarihleri çalışır durumda olduğunu doğrulamaz.', 'تواريخ الصلاحية لا تؤكد سلامة التشغيل.'],
  'Due date — optional': ['Scadenza — facoltativa', 'Son tarih — isteğe bağlı', 'تاريخ الاستحقاق — اختياري'],
  'History': ['Cronologia', 'Geçmiş', 'السجل'],
  'No fault history.': ['Nessuna cronologia di guasti.', 'Arıza geçmişi yok.', 'لا يوجد سجل أعطال.'],
  'Fault reported': ['Guasto segnalato', 'Arıza bildirildi', 'تم الإبلاغ عن العطل'],
  'Further repair': ['Ulteriore riparazione', 'Ek onarım', 'إصلاح إضافي'],
  'Returned to service': ['Rimesso in servizio', 'Yeniden hizmete alındı', 'تمت الإعادة إلى الخدمة'],
  'Refresh': ['Aggiorna', 'Yenile', 'تحديث'],
  'Close': ['Chiudi', 'Kapat', 'إغلاق'],
  'Cancel': ['Annulla', 'İptal', 'إلغاء'],
  'Save': ['Salva', 'Kaydet', 'حفظ'],
  'Updating…': ['Aggiornamento…', 'Güncelleniyor…', 'جارٍ التحديث…'],
  'Loading…': ['Caricamento…', 'Yükleniyor…', 'جارٍ التحميل…'],
  'Repair approved; manager verification required.': ['Riparazione approvata; verifica del responsabile necessaria.', 'Onarım onaylandı; yönetici doğrulaması gerekli.', 'تم اعتماد الإصلاح؛ يلزم تحقق المدير.'],
  'Open Staff Work to review assignment, notes and evidence.': ['Apri Staff Work per verificare assegnazione, note e prove.', 'Atamayı, notları ve kanıtları incelemek için Personel İşlerini açın.', 'افتح أعمال الموظفين لمراجعة التعيين والملاحظات والأدلة.'],
  'Workspace changed. Reopen the safety item.': ['Area di lavoro cambiata. Riapri l’articolo di sicurezza.', 'Çalışma alanı değişti. Güvenlik öğesini yeniden açın.', 'تغيرت مساحة العمل. أعد فتح عنصر السلامة.'],
  'Unable to update safety availability. Refresh and review the current record before retrying.': ['Impossibile aggiornare la disponibilità. Aggiorna e verifica i dati prima di riprovare.', 'Güvenlik kullanılabilirliği güncellenemedi. Yeniden denemeden önce kaydı yenileyip inceleyin.', 'تعذر تحديث الإتاحة. حدّث السجل وراجعه قبل إعادة المحاولة.'],
  'Safety availability changed. Refresh before continuing.': ['Disponibilità cambiata. Aggiorna prima di continuare.', 'Güvenlik kullanılabilirliği değişti. Devam etmeden önce yenileyin.', 'تغيرت إتاحة عنصر السلامة. حدّث قبل المتابعة.'],
  'Complete and approve the linked repair in Staff Work first.': ['Completa e approva prima la riparazione collegata in Staff Work.', 'Önce bağlı onarımı Personel İşlerinde tamamlayıp onaylayın.', 'أكمل الإصلاح المرتبط واعتمده أولاً في أعمال الموظفين.'],
  'This item is expired. Review its expiry before returning it to service.': ['Questo articolo è scaduto. Verifica la scadenza prima di rimetterlo in servizio.', 'Bu öğenin süresi dolmuş. Yeniden hizmete almadan önce son kullanma tarihini inceleyin.', 'انتهت صلاحية العنصر. راجع الصلاحية قبل إعادته إلى الخدمة.'],
  'Keep safety items with verification or fault history. They cannot be deleted here.': ['Conserva gli articoli con cronologia di verifiche o guasti. Non possono essere eliminati qui.', 'Doğrulama veya arıza geçmişi olan güvenlik öğelerini saklayın. Buradan silinemezler.', 'احتفظ بعناصر السلامة ذات سجل التحقق أو الأعطال. لا يمكن حذفها هنا.'],
  'Add a clear fault or verification note.': ['Aggiungi una nota chiara sul guasto o sulla verifica.', 'Açık bir arıza veya doğrulama notu ekleyin.', 'أضف ملاحظة واضحة عن العطل أو التحقق.'],
  'Confirm the equipment and applicable expiry or inspection requirements have been checked.': ['Conferma di aver verificato l’attrezzatura e i requisiti applicabili.', 'Ekipmanın ve geçerli gerekliliklerin kontrol edildiğini onaylayın.', 'أكد التحقق من المعدات والمتطلبات المطبقة.'],
  'An open fault already exists. Open its repair task.': ['Esiste già un guasto aperto. Apri la riparazione collegata.', 'Açık bir arıza zaten var. Onarım görevini açın.', 'يوجد عطل مفتوح بالفعل. افتح مهمة إصلاحه.'],
  'Enter a valid due date.': ['Inserisci una scadenza valida.', 'Geçerli bir son tarih girin.', 'أدخل تاريخ استحقاق صالحاً.']
};
export function safetyLabel(key) {
  if (['fr', 'el', 'es'].includes(getLanguage())) return t(key);
  const index = {it: 0, tr: 1, ar: 2}[getLanguage()];
  return index == null ? key : words[key]?.[index] || key;
}
export const safetyStateLabel = value => safetyLabel({OUT_OF_SERVICE: 'Out of service', IN_SERVICE: 'In service', NOT_ASSESSED: 'Availability not assessed', LOADING: 'Checking availability…', UNAVAILABLE: 'Availability unavailable'}[value] || 'Availability not assessed');
export function safetyError(error) {
  const message = error?.message;
  return words[message] ? safetyLabel(message) : safetyLabel('Unable to update safety availability. Refresh and review the current record before retrying.');
}
