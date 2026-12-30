import {workshopText} from './WorkshopLabels.js';
import {getLanguage, getLocale, t} from '../i18n.js';
import {choiceLabel} from '../CatalogueChoices.js';
import {currencyTotals, money} from '../util/BillingCurrency.js';
import {matchingXeroBalance, outstandingInvoiceAmount, receivedInvoiceAmount} from '../util/XeroInvoiceBalance.js';

const labels = {
    title: ['Member Services', 'Services aux membres', 'Servicios para socios', 'Servizi ai soci', 'Üye hizmetleri', 'Υπηρεσίες μελών', 'خدمات الأعضاء'],
    received: ['Revenue received', 'Recettes encaissées', 'Ingresos cobrados', 'Incassi', 'Tahsil edilen', 'Εισπράξεις', 'الإيرادات المحصلة'],
    outstanding: ['Awaiting payment', 'À encaisser', 'Pendiente de pago', 'Da incassare', 'Ödeme bekliyor', 'Αναμονή πληρωμής', 'بانتظار الدفع'],
    awaiting: ['Awaiting invoice', 'À facturer', 'Pendiente de facturar', 'Da fatturare', 'Fatura bekleniyor', 'Προς τιμολόγηση', 'بانتظار الفاتورة'],
    recurring: ['Recurring receipts', 'Encaissements récurrents', 'Cobros recurrentes', 'Incassi ricorrenti', 'Düzenli tahsilatlar', 'Επαναλαμβανόμενες εισπράξεις', 'تحصيل الخدمات المتكررة'],
    once: ['One-off receipts', 'Encaissements ponctuels', 'Cobros puntuales', 'Incassi singoli', 'Tek seferlik tahsilatlar', 'Εφάπαξ εισπράξεις', 'تحصيل الخدمات الفردية'],
    unpriced: ['Visits without a price', 'Interventions sans prix', 'Visitas sin precio', 'Interventi senza prezzo', 'Fiyatsız ziyaretler', 'Επισκέψεις χωρίς τιμή', 'زيارات بلا سعر'],
    categories: ['By service category', 'Par catégorie de service', 'Por categoría de servicio', 'Per categoria di servizio', 'Hizmet kategorisine göre', 'Ανά κατηγορία υπηρεσίας', 'حسب فئة الخدمة'],
    review: ['Excluded records to review', 'Éléments exclus à vérifier', 'Registros excluidos para revisar', 'Voci escluse da verificare', 'İncelenecek hariç tutulan kayıtlar', 'Εξαιρέσεις για έλεγχο', 'سجلات مستبعدة للمراجعة'],
    unavailable: [
        'Report unavailable. Reopen Revenue and try again.',
        'Rapport indisponible. Rouvrez les recettes et réessayez.',
        'Informe no disponible. Vuelve a abrir Ingresos e inténtalo de nuevo.',
        'Report non disponibile. Riapri i ricavi e riprova.',
        'Rapor kullanılamıyor. Gelir bölümünü yeniden açıp tekrar deneyin.',
        'Η αναφορά δεν είναι διαθέσιμη. Ανοίξτε ξανά τα έσοδα και δοκιμάστε πάλι.',
        'التقرير غير متاح. أعد فتح الإيرادات وحاول مرة أخرى.'
    ],
    basis: [
        'Current balances by invoice issue date. Unbilled visits use the scheduled date.',
        'Soldes actuels par date de facturation. Date prévue pour les interventions non facturées.',
        'Saldos actuales por fecha de emisión. Las visitas sin facturar usan la fecha prevista.',
        'Saldi attuali per data di emissione. Per gli interventi non fatturati vale la data prevista.',
        'Güncel bakiyeler fatura tarihine, faturalanmamış ziyaretler planlanan tarihe göredir.',
        'Τρέχοντα υπόλοιπα ανά ημερομηνία έκδοσης. Για επισκέψεις χωρίς τιμολόγιο ισχύει η προγραμματισμένη ημερομηνία.',
        'الأرصدة الحالية حسب تاريخ إصدار الفاتورة. تُستخدم المواعيد المجدولة للزيارات غير المفوترة.'
    ],
    help: [
        'Select Member Services for linked member invoices and completed visits. Receipts include confirmed partial payments. Check older manual invoices before billing. The PDF uses the same filters.',
        'Choisissez Services aux membres pour les factures liées et les interventions terminées. Les paiements partiels confirmés sont inclus. Vérifiez les anciennes factures manuelles. Le PDF reprend les filtres.',
        'Elige Servicios para socios para ver facturas vinculadas y visitas completadas. Se incluyen pagos parciales confirmados. Revisa las facturas manuales anteriores. El PDF conserva los filtros.',
        'Seleziona Servizi ai soci per fatture collegate e interventi completati. Sono inclusi gli acconti confermati. Verifica le fatture manuali precedenti. Il PDF usa gli stessi filtri.',
        'Bağlı faturalar ve tamamlanan ziyaretler için Üye hizmetleri seçeneğini seçin. Onaylı kısmi ödemeler dahildir. Eski manuel faturaları kontrol edin. PDF aynı filtreleri kullanır.',
        'Επιλέξτε Υπηρεσίες μελών για συνδεδεμένα τιμολόγια και ολοκληρωμένες επισκέψεις. Περιλαμβάνονται επιβεβαιωμένες μερικές πληρωμές. Ελέγξτε παλιά χειροκίνητα τιμολόγια. Το PDF διατηρεί τα φίλτρα.',
        'اختر خدمات الأعضاء للفواتير المرتبطة والزيارات المكتملة. تشمل الإيرادات الدفعات الجزئية المؤكدة. راجع الفواتير اليدوية السابقة. يستخدم ملف PDF عوامل التصفية نفسها.'
    ]
};

export function revenueLabel(key) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(getLanguage());
    return labels[key][index] || labels[key][0];
}

function bucket() {
    return {received: [], outstanding: [], awaiting: [], visits: 0, unpriced: 0};
}

function formatted(rows) {
    return currencyTotals(rows).map(row => money(row.amount, row.currency, getLocale())).join(' · ') || '—';
}

export function memberRevenue(clientId, invoices, balances, desk, inRange) {
    if (desk.clientId !== clientId) throw Error('Marina changed');
    const all = bucket();
    const categories = new Map();
    const boats = new Map();
    const recurring = [];
    const once = [];
    const linked = new Set();
    const review = new Set();

    function groups(record, category) {
        const name = record.boatName || t('Unknown boat');
        const boat = record.boatId || name;
        if (!categories.has(category)) categories.set(category, bucket());
        if (!boats.has(boat)) boats.set(boat, {...bucket(), name});
        return [all, categories.get(category), boats.get(boat)];
    }

    for (const invoice of invoices) {
        if (invoice.clientId !== clientId || invoice.bookingServiceId) continue;
        const id = invoice.ownerServiceQuoteId || invoice.boatServiceRequestId || invoice.workshopJobId;
        if (!id || invoice.archived || invoice.deleted || invoice.draft || invoice.isDraft) continue;
        const key = (invoice.workshopJobId ? 'workshop:' : invoice.ownerServiceQuoteId ? 'visit:' : 'clean:') + id;
        linked.add(key);
        if (!inRange(invoice.issueDate) || !['PAID', 'PARTIALLY_PAID', 'PENDING', 'OVERDUE'].includes(invoice.status)) continue;
        const saved = balances.get(invoice._docId);
        const source = saved?.mode === 'LIVE' ? saved : invoice.xeroLiveBalance;
        const live = matchingXeroBalance(invoice, source, 'LIVE');
        if (!Number.isFinite(invoice.amount) || invoice.amount <= 0 || !invoice.currency ||
            (source && (!live || !['PAID', 'AUTHORISED'].includes(live.status) ||
                live.amountPaid + live.amountDue > invoice.amount + 0.000001 ||
                (live.status === 'PAID' && live.amountDue !== 0))) ||
            (!live && (invoice.vat || invoice.status === 'PARTIALLY_PAID'))) {
            review.add(key);
            continue;
        }
        const verified = {...invoice, xeroLiveBalance: live};
        const paid = {currency: invoice.currency, amount: receivedInvoiceAmount(verified)};
        const due = {currency: invoice.currency, amount: outstandingInvoiceAmount(verified)};
        if (paid.amount) {
            const target = invoice.serviceFrequency && invoice.serviceFrequency !== 'once' ? recurring : once;
            target.push(paid);
        }
        const category = invoice.workshopJobId ? 'Workshop' : invoice.serviceCategory || (invoice.boatServiceRequestId ? 'Cleaning' : 'Other');
        for (const group of groups(invoice, category)) {
            if (paid.amount) group.received.push(paid);
            if (due.amount) group.outstanding.push(due);
        }
    }

    for (const row of [...desk.requests, ...desk.rows]) {
        const cleaning = Boolean(row.reference);
        const completed = cleaning ? row.status === 'COMPLETED' : row.job === 'COMPLETED';
        if (!completed || row.assignmentChanged || !row.owner) continue;
        const date = cleaning ? row.scheduledDate : row.quote?.proposed;
        if (!inRange(Date.parse(date + 'T12:00:00Z'))) continue;
        const key = cleaning ? 'clean:' + row.reference : 'visit:' + row.id;
        if (row.financialStatus === 'review') {
            review.add(key);
            continue;
        }
        if (row.financialStatus !== 'awaiting' || linked.has(key) || row.invoiceNumber) continue;
        linked.add(key);
        for (const group of groups(row, cleaning ? 'Cleaning' : row.service.category || 'Other')) {
            group.visits++;
            if (cleaning) group.unpriced++;
            else group.awaiting.push({currency: row.service.currency, amount: row.quote.total / 10 ** row.service.digits});
        }
    }

    function awaiting(group) {
        return group.visits ? formatted(group.awaiting) + ' (' + group.visits + ')' : '—';
    }
    function breakdown(map) {
        return [...map].map(([key, group]) => [
            group.name || (key === 'Workshop' ? workshopText('title') : choiceLabel('category', key, getLanguage())),
            formatted(group.received), formatted(group.outstanding), awaiting(group)
        ]).sort((a, b) => a[0].localeCompare(b[0], getLocale()));
    }
    const summary = [
        ['received', formatted(all.received)], ['outstanding', formatted(all.outstanding)],
        ['awaiting', awaiting(all)], ['recurring', formatted(recurring)], ['once', formatted(once)]
    ];
    if (all.unpriced) summary.push(['unpriced', String(all.unpriced)]);
    if (review.size) summary.push(['review', String(review.size)]);
    return {
        summary: summary.map(([key, value]) => [revenueLabel(key), value]),
        columns: ['received', 'outstanding', 'awaiting'].map(revenueLabel),
        groups: [[revenueLabel('categories'), breakdown(categories)], [t('By Boat'), breakdown(boats)]]
    };
}
