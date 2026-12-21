const labels = {
    title: 'My Invoices|Mes factures|Mis facturas|Le mie fatture|Faturalarım|Τα τιμολόγιά μου|فواتيري',
    help: 'Invoices for this boat and its current customer. Balances reflect the last marina update. Contact the marina for an original tax invoice or a correction.|Factures de ce bateau et de son client actuel. Les soldes reflètent la dernière mise à jour du port. Contactez le port pour un original ou une correction.|Facturas de esta embarcación y su cliente actual. Los saldos reflejan la última actualización del puerto. Solicite al puerto el original o una corrección.|Fatture di questa barca e del cliente attuale. Saldi aggiornati dal porto. Contatta il porto per un originale o una rettifica.|Bu teknenin mevcut müşterisine ait faturalar. Bakiyeler marinanın son güncellemesini gösterir. Asıl fatura veya düzeltme için marinaya başvurun.|Τιμολόγια του σκάφους για τον τρέχοντα πελάτη. Τα υπόλοιπα βασίζονται στην τελευταία ενημέρωση της μαρίνας. Ζητήστε από τη μαρίνα το πρωτότυπο ή διόρθωση.|فواتير هذا القارب والعميل الحالي. تعكس الأرصدة آخر تحديث من المارينا. تواصل معها لطلب الفاتورة الأصلية أو التصحيح.',
    none: 'No invoices available|Aucune facture disponible|No hay facturas disponibles|Nessuna fattura disponibile|Fatura yok|Δεν υπάρχουν διαθέσιμα τιμολόγια|لا توجد فواتير متاحة',
    view: 'View details|Voir les détails|Ver detalles|Mostra dettagli|Ayrıntıları gör|Προβολή λεπτομερειών|عرض التفاصيل',
    total: 'Invoice total|Total de la facture|Total de la factura|Totale fattura|Fatura toplamı|Σύνολο τιμολογίου|إجمالي الفاتورة',
    remaining: 'Outstanding|Solde dû|Pendiente|Da pagare|Kalan borç|Υπόλοιπο|المبلغ المستحق',
    unavailable: 'Balance unavailable|Solde indisponible|Saldo no disponible|Saldo non disponibile|Bakiye mevcut değil|Μη διαθέσιμο υπόλοιπο|الرصيد غير متاح',
    issued: 'Issued|Émise le|Emitida|Emessa|Düzenlenme|Έκδοση|تاريخ الإصدار',
    due: 'Due date|Échéance|Vencimiento|Scadenza|Son ödeme tarihi|Λήξη|تاريخ الاستحقاق',
    copy: 'Invoice summary|Récapitulatif de facture|Resumen de factura|Riepilogo fattura|Fatura özeti|Σύνοψη τιμολογίου|ملخص الفاتورة',
    net: 'Net|Montant net|Neto|Imponibile|Net|Καθαρή αξία|الصافي',
    tax: 'VAT|TVA|IVA|IVA|KDV|ΦΠΑ|ضريبة القيمة المضافة',
    PAID: 'Paid|Payée|Pagada|Pagata|Ödendi|Εξοφλήθηκε|مدفوعة',
    SETTLED: 'Settled|Soldée|Liquidada|Saldata|Kapandı|Τακτοποιήθηκε|تمت التسوية',
    PARTIALLY_PAID: 'Partially paid|Partiellement payée|Pago parcial|Parzialmente pagata|Kısmen ödendi|Μερική πληρωμή|مدفوعة جزئياً',
    PENDING: 'Awaiting payment|En attente de paiement|Pendiente de pago|In attesa di pagamento|Ödeme bekleniyor|Αναμονή πληρωμής|بانتظار الدفع',
    OVERDUE: 'Overdue|En retard|Vencida|Scaduta|Gecikmiş|Εκπρόθεσμο|متأخرة',
    changed: 'Invoice updated. Review the list before downloading again.|Facture mise à jour. Vérifiez la liste avant de télécharger à nouveau.|Factura actualizada. Revise la lista antes de descargar de nuevo.|Fattura aggiornata. Controlla l’elenco prima di scaricare di nuovo.|Fatura güncellendi. Tekrar indirmeden önce listeyi kontrol edin.|Το τιμολόγιο ενημερώθηκε. Ελέγξτε τη λίστα πριν από τη νέα λήψη.|تم تحديث الفاتورة. راجع القائمة قبل التنزيل مجددًا.',
    error: 'Invoices unavailable. Refresh or contact the marina.|Factures indisponibles. Actualisez ou contactez le port.|Facturas no disponibles. Actualice o contacte con el puerto.|Fatture non disponibili. Aggiorna o contatta il porto.|Faturalar alınamadı. Yenileyin veya marinaya başvurun.|Τα τιμολόγια δεν είναι διαθέσιμα. Ανανεώστε ή επικοινωνήστε με τη μαρίνα.|الفواتير غير متاحة. حدّث الصفحة أو تواصل مع المارينا.'
};

export function invoiceLabels(language, common) {
    const index = Math.max(0, ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language));
    return key => labels[key]?.split('|')[index] ?? common(key);
}
