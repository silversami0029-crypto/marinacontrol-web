const labels = {
    title: ["Boat Departures & Returns", "Départs et retours des bateaux", "Salidas y regresos de barcos", "Partenze e rientri delle barche", "Tekne ayrılış ve dönüşleri", "Αναχωρήσεις και επιστροφές σκαφών", "مغادرة القوارب وعودتها"],
    depart: ["Report departure", "Signaler le départ maintenant", "Registrar salida ahora", "Registra partenza ora", "Şimdi ayrılış bildir", "Δήλωση αναχώρησης τώρα", "تسجيل المغادرة الآن"],
    update: ["Update return time", "Modifier le retour prévu", "Modificar regreso previsto", "Modifica rientro previsto", "Beklenen dönüşü güncelle", "Αλλαγή αναμενόμενης επιστροφής", "تعديل موعد العودة"],
    back: ["Confirm return", "Confirmer le retour", "Confirmar regreso", "Conferma rientro", "Dönüşü onayla", "Επιβεβαίωση επιστροφής", "تأكيد العودة"],
    confirm: ["Has the boat returned?", "Le bateau est-il rentré ?", "¿Ha regresado la embarcación?", "La barca è rientrata?", "Tekne döndü mü?", "Επέστρεψε το σκάφος;", "هل عاد القارب؟"],
    left: ["Departed", "Départ", "Salida", "Partenza", "Ayrılış", "Αναχώρηση", "وقت المغادرة"],
    expected: ["Expected return", "Retour prévu", "Regreso previsto", "Rientro previsto", "Beklenen dönüş", "Αναμενόμενη επιστροφή", "العودة المتوقعة"],
    late: ["Return overdue", "Retour en retard", "Regreso atrasado", "Rientro in ritardo", "Dönüş gecikti", "Καθυστέρηση επιστροφής", "تأخرت العودة"],
    away: ["Away", "En mer", "Fuera", "In navigazione", "Denizde", "Σε ταξίδι", "خارج المرسى"],
    none: ["No boats reported away.", "Aucun départ signalé.", "No hay salidas registradas.", "Nessuna partenza segnalata.", "Ayrılış bildirilmedi.", "Δεν δηλώθηκαν αναχωρήσεις.", "لم يتم الإبلاغ عن مغادرة أي قارب."],
    zone: ["Times shown in", "Heures affichées en", "Horas en", "Orari in", "Saat dilimi", "Ζώνη ώρας", "المنطقة الزمنية"],
    keep: ["Your berth stays assigned.", "Votre place reste attribuée.", "Su amarre sigue asignado.", "Il posto barca resta assegnato.", "Bağlama yeriniz korunur.", "Η θέση σας παραμένει δεσμευμένη.", "يبقى رصيفك مخصصاً لك."],
    future: ["Choose a future time.", "Choisissez une heure future.", "Elija una hora futura.", "Scegli un orario futuro.", "İleri bir saat seçin.", "Επιλέξτε μελλοντική ώρα.", "اختر موعداً في المستقبل."],
    error: ["Refresh to check the latest status.", "Actualisez pour vérifier le statut.", "Actualice para ver el estado.", "Aggiorna per verificare lo stato.", "Durumu kontrol etmek için yenileyin.", "Ανανεώστε για έλεγχο κατάστασης.", "حدّث الصفحة للتحقق من الحالة."],
    refresh: ["Refresh", "Actualiser", "Actualizar", "Aggiorna", "Yenile", "Ανανέωση", "تحديث"],
    close: ["Close", "Fermer", "Cerrar", "Chiudi", "Kapat", "Κλείσιμο", "إغلاق"],
    saved: ["Updated", "Mis à jour", "Actualizado", "Aggiornato", "Güncellendi", "Ενημερώθηκε", "تم التحديث"],
    berth: ["Berth at departure", "Place au départ", "Amarre de salida", "Ormeggio alla partenza", "Ayrılıştaki yer", "Θέση αναχώρησης", "الرصيف عند المغادرة"],
    service: ["Service Requests", "Demandes de service", "Solicitudes de servicio", "Richieste di servizio", "Hizmet talepleri", "Αιτήματα υπηρεσιών", "طلبات الخدمة"],
};

export function tripLabels(language) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language);
    return key => labels[key][index] || labels[key][0];
}

export function tripZone(name) {
    const district = ['oyster point', 'oyster point marina', 'san mateo harbor', 'pillar point harbor', 'pillar point harbour'];
    if (district.includes(name?.trim().toLowerCase())) return 'America/Los_Angeles';
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function displayTime(time, language, timeZone) {
    return new Date(time).toLocaleString(language, {dateStyle: 'medium', timeStyle: 'short', timeZone});
}
