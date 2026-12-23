const copy = {
    'New boat service request': ['New boat service request', 'Nouvelle demande de service', 'Nueva solicitud de servicio', 'Nuova richiesta di servizio', 'Yeni tekne hizmeti talebi', 'Νέο αίτημα υπηρεσίας σκάφους', 'طلب خدمة قارب جديد'],
    'Service quote accepted': ['Service quote accepted', 'Devis accepté', 'Presupuesto aceptado', 'Preventivo accettato', 'Hizmet teklifi kabul edildi', 'Η προσφορά έγινε δεκτή', 'تم قبول عرض سعر الخدمة'],
    'Service quote declined': ['Service quote declined', 'Devis refusé', 'Presupuesto rechazado', 'Preventivo rifiutato', 'Hizmet teklifi reddedildi', 'Η προσφορά απορρίφθηκε', 'تم رفض عرض سعر الخدمة'],
    'Future service visits cancelled': ['Future service visits cancelled', 'Prochaines interventions annulées', 'Próximas visitas canceladas', 'Interventi futuri annullati', 'Gelecek hizmet ziyaretleri iptal edildi', 'Ακυρώθηκαν οι επόμενες επισκέψεις', 'تم إلغاء زيارات الخدمة المقبلة'],
    marinaResponse: ['Marina response', 'Réponse de la marina', 'Respuesta del puerto', 'Risposta del porto', 'Marina yanıtı', 'Απάντηση μαρίνας', 'رد المرسى'],
    ASSIGNED: ["Assigned", "Affecté", "Asignado", "Assegnato", "Atandı", "Ανατέθηκε", "تم التعيين"],
    IN_PROGRESS: ["In progress", "En cours", "En curso", "In corso", "Devam ediyor", "Σε εξέλιξη", "قيد التنفيذ"],
    BLOCKED: ["On hold", "En attente", "En pausa", "In pausa", "Beklemede", "Σε αναμονή", "معلقة"],
    AWAITING_REVIEW: ["Awaiting review", "À vérifier", "En revisión", "In revisione", "İnceleniyor", "Υπό έλεγχο", "قيد المراجعة"],
    COMPLETED: ["Completed", "Terminé", "Completado", "Completato", "Tamamlandı", "Ολοκληρώθηκε", "مكتملة"],
    catalogue: ['Service Catalogue', 'Catalogue de services', 'Catálogo de servicios', 'Catalogo servizi', 'Hizmet kataloğu', 'Κατάλογος υπηρεσιών', 'دليل الخدمات'],
    guide: [
        'These services are for the whole marina. Use Service Requests to review individual boats.',
        'Ces services concernent tout le port. Consultez les demandes de service par bateau.',
        'Servicios para todo el puerto. Consulte las solicitudes de servicio por barco.',
        'Servizi per tutta la marina. Consulta le richieste di servizio per barca.',
        'Bu hizmetler marina genelindedir. Tekneye göre hizmet taleplerini inceleyin.',
        'Υπηρεσίες για όλη τη μαρίνα. Δείτε τα αιτήματα υπηρεσιών ανά σκάφος.',
        'هذه الخدمات للمرسى بأكمله. راجع طلبات الخدمة لكل قارب.'
    ],
    request: ['Request a service', 'Demander un service', 'Solicitar un servicio', 'Richiedi un servizio', 'Hizmet talep et', 'Ζητήστε υπηρεσία', 'طلب خدمة'],
    mine: ['My requests and quotes', 'Mes demandes et devis', 'Mis solicitudes y presupuestos', 'Le mie richieste e i preventivi', 'Taleplerim ve tekliflerim', 'Τα αιτήματα και οι προσφορές μου', 'طلباتي وعروض الأسعار'],
    general: ['General cleaning', 'Nettoyage général', 'Limpieza general', 'Pulizia generale', 'Genel temizlik', 'Γενικός καθαρισμός', 'تنظيف عام'],
    all: ['All boats', 'Tous les bateaux', 'Todos los barcos', 'Tutte le barche', 'Tüm tekneler', 'Όλα τα σκάφη', 'جميع القوارب'],
    reset: ['Show all', 'Tout afficher', 'Mostrar todo', 'Mostra tutto', 'Tümünü göster', 'Εμφάνιση όλων', 'عرض الكل']
};

export function serviceText(language, key) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language);
    return copy[key][index] || copy[key][0];
}
