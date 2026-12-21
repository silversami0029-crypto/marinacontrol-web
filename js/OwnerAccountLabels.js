const labels = {
    account: 'My Account|Mon compte|Mi cuenta|Il mio account|Hesabım|Ο λογαριασμός μου|حسابي',
    staffTitle: 'Owner contact details|Coordonnées du propriétaire|Datos del propietario|Contatti del proprietario|Tekne sahibi bilgileri|Στοιχεία ιδιοκτήτη|بيانات المالك',
    name: 'Name|Nom|Nombre|Nome|Ad soyad|Όνομα|الاسم',
    email: 'Email|E-mail|Correo electrónico|Email|E-posta|Email|البريد الإلكتروني',
    phone: 'Phone|Téléphone|Teléfono|Telefono|Telefon|Τηλέφωνο|الهاتف',
    edit: 'Request a correction|Demander une correction|Solicitar corrección|Richiedi correzione|Düzeltme iste|Αίτημα διόρθωσης|طلب تصحيح',
    send: 'Send request|Envoyer la demande|Enviar solicitud|Invia richiesta|Talebi gönder|Αποστολή αιτήματος|إرسال الطلب',
    proposed: 'Requested changes|Modifications demandées|Cambios solicitados|Modifiche richieste|İstenen değişiklikler|Ζητούμενες αλλαγές|التغييرات المطلوبة',
    declined: 'Correction declined|Correction refusée|Corrección rechazada|Correzione rifiutata|Düzeltme reddedildi|Η διόρθωση απορρίφθηκε|رُفض التصحيح',
    decline: 'Decline|Refuser|Rechazar|Rifiuta|Reddet|Απόρριψη|رفض',
    review: 'Your details will change only after marina approval. This account may cover several boats.|Vos coordonnées changeront après validation du port. Ce compte peut couvrir plusieurs bateaux.|Los datos cambiarán tras la aprobación del puerto. La cuenta puede incluir varias embarcaciones.|I dati cambieranno dopo l’approvazione del porto. Il conto può includere più barche.|Bilgiler marina onayından sonra değişir. Bu hesap birden çok tekne için geçerli olabilir.|Τα στοιχεία αλλάζουν μετά την έγκριση της μαρίνας. Ο λογαριασμός μπορεί να αφορά πολλά σκάφη.|لن تتغير بياناتك إلا بعد موافقة المارينا. قد يشمل الحساب عدة قوارب.',
    verify: 'Verify the owner using the existing contact details before approving. This updates the customer record for all their boats.|Vérifiez le propriétaire avec les coordonnées actuelles avant validation. La fiche sera mise à jour pour tous ses bateaux.|Verifique al propietario con los datos actuales antes de aprobar. Se actualizará la ficha para todas sus embarcaciones.|Verifica il proprietario tramite i recapiti attuali prima di approvare. La modifica vale per tutte le sue barche.|Onaylamadan önce mevcut bilgilerle tekne sahibini doğrulayın. Değişiklik tüm tekneleri için geçerlidir.|Επιβεβαιώστε τον ιδιοκτήτη με τα υπάρχοντα στοιχεία πριν την έγκριση. Η αλλαγή ισχύει για όλα τα σκάφη του.|تحقق من هوية المالك باستخدام بيانات الاتصال الحالية قبل الموافقة. سيُحدَّث سجل العميل لجميع قواربه.',
    changed: 'The record changed. Review the latest details before making a new request.|Données modifiées. Actualisez et vérifiez la fiche.|Datos modificados. Actualice y revise la ficha.|Dati modificati. Aggiorna e verifica la scheda.|Bilgiler değişti. Yenileyip kontrol edin.|Τα στοιχεία άλλαξαν. Ανανεώστε και ελέγξτε την εγγραφή.|تغيرت البيانات. حدّث الصفحة وراجع السجل.',
    invalid: 'Enter a valid change. Contact the marina to remove a detail.|Saisissez une modification valide. Contactez le port pour supprimer une donnée.|Introduzca un cambio válido. Contacte con el puerto para eliminar datos.|Inserisci una modifica valida. Contatta il porto per eliminare dati.|Geçerli bir değişiklik girin. Bilgi silmek için marinaya başvurun.|Εισαγάγετε έγκυρη αλλαγή. Για διαγραφή επικοινωνήστε με τη μαρίνα.|أدخل تغييرًا صالحًا. تواصل مع المارينا لحذف البيانات.',
    missing: 'Contact details unavailable. Refresh or contact the marina.|Coordonnées indisponibles. Actualisez ou contactez le port.|Datos no disponibles. Actualice o contacte con el puerto.|Dati non disponibili. Aggiorna o contatta il porto.|Bilgiler alınamadı. Yenileyin veya marinaya başvurun.|Στοιχεία μη διαθέσιμα. Ανανεώστε ή επικοινωνήστε με τη μαρίνα.|بيانات الاتصال غير متاحة. حدّث الصفحة أو تواصل مع المارينا.'
};

export function accountLabels(language, common) {
    const index = Math.max(0, ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language));
    return key => labels[key]?.split('|')[index] ?? common(key);
}
