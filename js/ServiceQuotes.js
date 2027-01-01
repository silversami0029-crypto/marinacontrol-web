import {renewalDate} from './RenewalView.js';
import {serviceText} from './ServiceNavigation.js';
import {choiceLabel} from './CatalogueChoices.js';
import {labels} from './screens/OwnerCatalogueLabels.js';

const jobLabels = {
    workshopTitle: ['Workshop','Atelier','Taller','Officina','Atölye','Συνεργείο','الورشة'],
    estimateTitle: ['Estimate','Devis','Presupuesto','Preventivo','Teklif','Προσφορά','عرض السعر'],
    viewEstimate: ['View estimate','Voir le devis','Ver presupuesto','Vedi preventivo','Teklifi görüntüle','Προβολή προσφοράς','عرض التقدير'],
    estimatePending: ['Awaiting approval','En attente d’approbation','Pendiente de aprobación','In attesa di approvazione','Onay bekleniyor','Αναμονή έγκρισης','بانتظار الموافقة'],
    REQUESTED: ['Requested','Demandé','Solicitado','Richiesto','Talep edildi','Ζητήθηκε','مطلوب'],
    financial: ['Financial status', 'Statut financier', 'Estado financiero', 'Stato finanziario', 'Mali durum', 'Οικονομική κατάσταση', 'الحالة المالية'],
    unfinished: ['Pending completion', 'En attente de réalisation', 'Pendiente de finalizar', 'In attesa di completamento', 'Tamamlanması bekleniyor', 'Αναμονή ολοκλήρωσης', 'بانتظار الإنجاز'],
    awaiting: ['Awaiting invoice', 'À facturer', 'Pendiente de facturar', 'Da fatturare', 'Fatura bekleniyor', 'Προς τιμολόγηση', 'بانتظار الفاتورة'],
    invoiced: ['Invoiced', 'Facturé', 'Facturado', 'Fatturato', 'Faturalandırıldı', 'Τιμολογήθηκε', 'صدرت الفاتورة'],
    partial: ['Partially paid', 'Partiellement payé', 'Pago parcial', 'Pagamento parziale', 'Kısmen ödendi', 'Μερική πληρωμή', 'مدفوعة جزئيًا'],
    paid: ['Paid', 'Payé', 'Pagado', 'Pagato', 'Ödendi', 'Εξοφλήθηκε', 'مدفوعة'],
    settled: ['Settled', 'Soldé', 'Liquidado', 'Saldato', 'Kapandı', 'Τακτοποιήθηκε', 'تمت التسوية'],
    overdue: ['Overdue', 'En retard', 'Vencida', 'Scaduta', 'Vadesi geçti', 'Εκπρόθεσμο', 'متأخرة'],
    review: ['Review invoice', 'Vérifier la facture', 'Revisar factura', 'Verifica fattura', 'Faturayı kontrol edin', 'Έλεγχος τιμολογίου', 'مراجعة الفاتورة'],
    prepareVisit: ['Prepare invoice', 'Préparer la facture', 'Preparar factura', 'Prepara fattura', 'Fatura hazırla', 'Προετοιμασία τιμολογίου', 'إعداد الفاتورة'],
    invoiceNumber: ['Invoice number', 'N° de facture', 'N.º de factura', 'Numero fattura', 'Fatura numarası', 'Αριθμός τιμολογίου', 'رقم الفاتورة'],
    issueDay: ['Issue date', 'Date d’émission', 'Fecha de emisión', 'Data di emissione', 'Fatura tarihi', 'Ημερομηνία έκδοσης', 'تاريخ الإصدار'],
    dueDay: ['Due date', 'Échéance', 'Vencimiento', 'Scadenza', 'Vade tarihi', 'Ημερομηνία λήξης', 'تاريخ الاستحقاق'],
    billVisit: ['Issue invoice', 'Facturer', 'Facturar', 'Emetti fattura', 'Fatura kes', 'Έκδοση', 'إصدار الفاتورة'],
    viewVisit: ['View invoice', 'Voir la facture', 'Ver factura', 'Vedi fattura', 'Faturayı aç', 'Προβολή', 'عرض الفاتورة'],
    actualCost: ['Actual unit cost', 'Coût unitaire réel', 'Coste unitario real', 'Costo unitario effettivo', 'Gerçek birim maliyet', 'Πραγματικό κόστος μονάδας', 'التكلفة الفعلية للوحدة'],
    confirmWorkshop: [
        'Confirm the completed quantities match the approved estimate. Check tax and any previous manual billing before issuing.',
        'Confirmez les quantités réalisées par rapport au devis approuvé. Vérifiez les taxes et toute facturation manuelle antérieure.',
        'Confirma que las cantidades coinciden con el presupuesto aprobado. Revisa impuestos y facturas manuales previas.',
        'Conferma che le quantità corrispondono al preventivo approvato. Verifica imposte ed eventuali fatture manuali precedenti.',
        'Miktarların onaylı teklifle eşleştiğini doğrulayın. Vergiyi ve önceki manuel faturaları kontrol edin.',
        'Επιβεβαιώστε ότι οι ποσότητες συμφωνούν με την εγκεκριμένη προσφορά. Ελέγξτε φόρους και τυχόν προηγούμενη τιμολόγηση.',
        'تأكد من مطابقة الكميات المنجزة للتقدير المعتمد. تحقق من الضرائب وأي فواتير يدوية سابقة.'
    ],
    reviewBilling: [
        'Confirm the customer, total and tax treatment. Check that this visit has not already been billed manually.',
        'Vérifiez le client, le total et les taxes. Confirmez que cette intervention n’a pas déjà été facturée manuellement.',
        'Comprueba el cliente, el total y los impuestos. Confirma que esta visita no se ha facturado manualmente.',
        'Verifica cliente, totale e imposte. Conferma che questo intervento non sia già stato fatturato manualmente.',
        'Müşteriyi, toplamı ve vergileri kontrol edin. Bu ziyaret için daha önce elle fatura kesilmediğini doğrulayın.',
        'Ελέγξτε τον πελάτη, το σύνολο και τους φόρους. Βεβαιωθείτε ότι η επίσκεψη δεν έχει ήδη τιμολογηθεί χειροκίνητα.',
        'تحقق من العميل والإجمالي والضرائب وتأكد من عدم إصدار فاتورة يدوية لهذه الزيارة من قبل.'
    ],
    billingError: [
        'Invoice not confirmed. Refresh and check Invoices before retrying.',
        'Facture non confirmée. Actualisez et vérifiez les factures avant de réessayer.',
        'Factura sin confirmar. Actualiza y revisa las facturas antes de reintentar.',
        'Fattura non confermata. Aggiorna e verifica le fatture prima di riprovare.',
        'Fatura doğrulanamadı. Yeniden denemeden önce yenileyip faturaları kontrol edin.',
        'Η έκδοση δεν επιβεβαιώθηκε. Ανανεώστε και ελέγξτε τα τιμολόγια πριν ξαναδοκιμάσετε.',
        'لم يتم تأكيد الفاتورة. حدّث الصفحة وراجع الفواتير قبل إعادة المحاولة.'
    ],
    schedule: ["Schedule service", "Planifier", "Programar", "Pianifica", "Planla", "Προγραμματισμός", "جدولة الخدمة"],
    assign: ["Assign crew", "Affecter", "Asignar equipo", "Assegna", "Ekip ata", "Ανάθεση", "تعيين الطاقم"],
    crew: ["Select staff", "Choisir un employé", "Elegir personal", "Seleziona addetto", "Personel seç", "Επιλογή προσωπικού", "اختر موظفًا"],
    missing: ["Link a staff account in Staff Work first.", "Liez un compte dans Staff Work.", "Vincule una cuenta en Staff Work.", "Collega un account in Staff Work.", "Staff Work bölümünde bir hesap bağlayın.", "Συνδέστε λογαριασμό στο Staff Work.", "اربط حساب موظف في Staff Work أولاً"],
    SCHEDULED: ["Scheduled", "Planifié", "Programado", "Pianificato", "Planlandı", "Προγραμματίστηκε", "مجدولة"],
    ASSIGNED: ["Assigned", "Affecté", "Asignado", "Assegnato", "Atandı", "Ανατέθηκε", "تم التعيين"],
    IN_PROGRESS: ["In progress", "En cours", "En curso", "In corso", "Devam ediyor", "Σε εξέλιξη", "قيد التنفيذ"],
    BLOCKED: ["On hold", "En attente", "En pausa", "In pausa", "Beklemede", "Σε αναμονή", "معلقة"],
    AWAITING_REVIEW: ["Awaiting review", "À vérifier", "En revisión", "In revisione", "İnceleniyor", "Υπό έλεγχο", "قيد المراجعة"],
    reviewWork: ["Review job", "Vérifier le travail", "Revisar trabajo", "Verifica lavoro", "İşi incele", "Έλεγχος εργασίας", "مراجعة العمل"],
    COMPLETED: ["Completed", "Terminé", "Completado", "Completato", "Tamamlandı", "Ολοκληρώθηκε", "مكتملة"]
};

// Keep unrelated requests in their original positions, including the staff priority order.
function orderVisits(requests) {
    const ordered = requests.slice();
    const positions = new Map();
    requests.forEach((row, index) => {
        if (!row.series?.id || !row.quote?.proposed) return;
        if (!positions.has(row.series.id)) positions.set(row.series.id, []);
        positions.get(row.series.id).push(index);
    });
    for (const indices of positions.values()) {
        const visits = indices.map(index => requests[index]);
        visits.sort((a, b) => a.quote.proposed.localeCompare(b.quote.proposed));
        indices.forEach((index, offset) => {
            ordered[index] = visits[offset];
        });
    }
    return ordered;
}

export function serviceQuotes(options) {
    const {root, language, staff, add, heading, control, promptBox, common, failure, request, current} = options;
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language);
    function tr(key) {
        if (!staff && key === 'title') return serviceText(language, 'request');
        if (!staff && key === 'orders') return serviceText(language, 'mine');
        if (jobLabels[key]) return jobLabels[key][index] || jobLabels[key][0];
        return labels[key] ? labels[key][index] || labels[key][0] : common(key);
    }
    const section = add(root, 'section', '', 'private-card');
    section.dataset.quotes = '';
    section.hidden = true;
    const notice = add(section, 'p', '', 'private-red');
    notice.role = 'status';
    const content = add(section, 'div');
    let generation = 0;
    let saving = false;
    let previous = '';

    function clear() {
        options.cleaning?.restore();
        generation++;
        saving = false;
        previous = '';
        section.hidden = true;
        content.inert = false;
        content.replaceChildren();
        notice.replaceChildren();
    }

    function money(service, minor) {
        return new Intl.NumberFormat(language, {
            style: 'currency',
            currency: service.currency,
            currencyDisplay: 'code'
        }).format(minor / 10 ** service.digits);
    }

    function price(service) {
        if (service.mode === 'quote') return tr('quote');
        const vat = service.basis ? ' · ' + tr(service.basis) + ' ' + service.rateBasisPoints / 100 + '%' : '';
        const gross = service.basis === 'exclusive' ? ' · ' + tr('total') + ' ' + money(service, service.total) : '';
        return tr(service.mode) + ' · ' + money(service, service.amountMinor) + vat + gross;
    }

    function showError(error) {
        if (['functions/permission-denied', 'functions/not-found'].includes(error.code)) {
            failure(error);
            return;
        }
        section.hidden = false;
        notice.textContent = tr(error.code === 'functions/already-exists' ? 'already' : 'again');
        notice.scrollIntoView({block: 'nearest'});
    }

    async function save(action, args) {
        if (!current() || saving) return;
        const version = ++generation;
        saving = true;
        content.inert = true;
        notice.textContent = '';
        try {
            if (staff && action === 'ASSIGN') {
                const {staffWork} = await import('./util/StaffWorkApi.js');
                if (!current()) return;
                await staffWork(action, args);
            } else {
                await request(action, args);
            }
            if (version !== generation || !current()) return;
            if (action === 'PRIVATE_ORDER') {
                const card = content.querySelector('[data-operation="' + args.operation + '"]');
                const form = card?.querySelector('form');
                form?.reset();
                form?.elements.frequency?.onchange();
                if (card) {
                    card.open = false;
                    card.dataset.operation = crypto.randomUUID();
                }
            }
        } catch (error) {
            if (version === generation && current()) {
                if (action === 'ISSUE_VISIT_INVOICE' && error.code !== 'functions/permission-denied') {
                    notice.textContent = tr('billingError');
                    notice.scrollIntoView({block: 'nearest'});
                } else showError(error);
            }
            return;
        } finally {
            if (version === generation) {
                saving = false;
                content.inert = false;
            }
        }
        if (staff) await options.reload();
        else await refresh();
    }

    function confirm(key, description, action, args) {
        const destructive = key === 'reject' || key === 'refuse';
        const review = description + ' — ' + tr('help');
        promptBox(root, common, tr(key), review.split(/\r?\n/), () => save(action, args), destructive);
    }

    function field(form, key, type, required = false) {
        const label = add(form, 'label', tr(key) + (required ? ' *' : ''));
        const input = add(label, 'input');
        input.name = key;
        input.type = type;
        input.required = required;
        if (type === 'text') input.maxLength = 500;
        if (type === 'date') input.min = new Date().toISOString().slice(0, 10);
        return input;
    }

    function editor(parent, key, submit) {
        const details = add(parent, 'details');
        add(details, 'summary', tr(key));
        const form = add(details, 'form');
        form.onsubmit = event => {
            event.preventDefault();
            event.stopPropagation();
            submit(Object.fromEntries(new FormData(form)));
        };
        return form;
    }

    function repeatFields(form, start) {
        const frequency = add(add(form, 'label', tr('frequency')), 'select');
        frequency.name = 'frequency';
        for (const value of ['once', 'weekly', 'fortnightly', 'monthly', 'quarterly']) {
            add(frequency, 'option', tr(value)).value = value;
        }
        const end = field(form, 'end', 'date');
        function updateDates() {
            const repeating = frequency.value !== 'once';
            end.disabled = !repeating;
            end.required = repeating;
            end.parentElement.style.display = repeating ? '' : 'none';
            if (!start.value || !repeating) {
                end.removeAttribute('max');
                end.min = start.min;
                return;
            }
            const next = new Date(start.value);
            const day = next.getUTCDate();
            const month = next.getUTCMonth();
            const year = next.getUTCFullYear();
            if (frequency.value === 'weekly' || frequency.value === 'fortnightly') {
                next.setUTCDate(day + (frequency.value === 'weekly' ? 7 : 14));
            } else {
                const target = month + (frequency.value === 'monthly' ? 1 : 3);
                const last = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
                next.setUTCFullYear(year, target, Math.min(day, last));
            }
            end.min = next.toISOString().slice(0, 10);
            const last = new Date(Date.UTC(year + 1, month + 1, 0)).getUTCDate();
            end.max = new Date(Date.UTC(year + 1, month, Math.min(day, last))).toISOString().slice(0, 10);
        }
        frequency.onchange = updateDates;
        start.oninput = updateDates;
        updateDates();
    }

    function seriesArgs(row) {
        return row.series ? {frequency: row.series.frequency, end: row.series.end} : {};
    }

    function seriesSummary(row) {
        if (!row.series) return '';
        const {frequency, dates, end} = row.series;
        return [tr(frequency), renewalDate(dates[0], language) + ' – ' + renewalDate(end, language),
            tr('visits') + ' × ' + dates.length, tr('perVisit') + ' ' + money(row.service, row.service.total),
            tr('total') + ' ' + money(row.service, row.service.total * dates.length)].join(' · ');
    }

    function serviceCard(parent, service) {
        const card = add(parent, 'details');
        card.dataset.operation = crypto.randomUUID();
        const summary = add(card, 'summary');
        add(summary, 'strong', service.name);
        add(summary, 'span', ' · ' + price(service));
        add(card, 'p', [choiceLabel('category', service.category, language), service.description].filter(Boolean).join(' · '));
        add(card, 'p', [choiceLabel('availability', service.availability, language), service.duration].filter(Boolean).join(' · '));
        const form = add(card, 'form');
        const start = field(form, 'preferred', 'date', true);
        if (service.recurring && service.mode === 'fixed') repeatFields(form, start);
        const instructions = field(form, 'instructions', 'text');
        if (service.requestHint) instructions.placeholder = service.requestHint;
        add(form, 'button', tr('request')).type = 'submit';
        form.onsubmit = event => {
            event.preventDefault();
            event.stopPropagation();
            const fields = Object.fromEntries(new FormData(form));
            const repeat = fields.end ? [tr(fields.frequency), renewalDate(fields.end, language), tr('perVisit')] : [];
            const description = [service.name, renewalDate(fields.preferred, language), ...repeat,
                price(service), fields.instructions].filter(Boolean).join(' · ');
            confirm('request', description, 'PRIVATE_ORDER', {
                ...fields, serviceId: service.id, revision: service.revision, operation: card.dataset.operation
            });
        };
        return card;
    }

    function financialLine(card, state) {
        const line = add(card, 'p', tr('financial') + ' · ');
        line.dataset.financial = state;
        add(line, 'strong', tr(state));
    }

    function cleaningBilling(card, row) {
        if (!staff || row.assignmentChanged) return;
        if (['BOOKED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_REVIEW', 'BLOCKED'].includes(row.status)) {
            financialLine(card, 'unfinished');
            return;
        }
        if (row.status !== 'COMPLETED' || !row.financialStatus) return;
        if (row.invoiceTotal) add(card, 'strong', tr('total') + ' · ' + money(row, row.invoiceTotal));
        financialLine(card, row.financialStatus);
        const description = [row.boatName, serviceText(language, 'general'), renewalDate(row.scheduledDate, language)].join(' · ');
        visitBilling(card, {...row, id: row.reference, service: row}, description, true);
    }

    function workshopBilling(job, data) {
        section.hidden = false;
        const {finance, pricing, revision} = data;
        section.classList.remove('private-card');
        if (pricing) financialLine(content, finance.financialStatus);
        else {
            content.className = 'ws-bar';
            const status = add(content, 'span', tr(finance.financialStatus));
            status.dataset.financial = finance.financialStatus;
            status.setAttribute('aria-label', tr('financial') + ' · ' + status.textContent);
        }
        if (!pricing && !finance.invoiceNumber) return;
        const service = pricing ? {
            currency: pricing.currency,
            digits: new Intl.NumberFormat(language, {style:'currency', currency:pricing.currency}).resolvedOptions().maximumFractionDigits
        } : {};
        if (pricing) add(content, 'strong', common('workshopTotal') + ' · ' + money(service, pricing.totalMinor));
        visitBilling(content, {
            ...finance, id: job.jobId, customerId: job.customerId, invoiceDocId: job.invoiceDocId, workshop: true, pricing, revision, service,
            owner: job.memberName, boatId: job.boatId, quote: {total: pricing?.totalMinor}
        }, job.reference + ' · ' + job.boatName);
    }

    function visitBilling(card, row, description, cleaning = false) {
        if (row.financialStatus === 'review') return;
        if (row.invoiceNumber) {
            add(card, 'strong', tr('invoiceNumber') + ' · ' + row.invoiceNumber);
            const actions = row.workshop ? card : add(card, 'div', '', 'private-actions');
            const view = control(actions, tr('viewVisit'), async () => {
                if (!current() || view.disabled) return;
                if (!row.workshop) {
                    location.hash = '#/invoices?' + (cleaning ? 'cleaning=' : 'visit=') + encodeURIComponent(row.id);
                    return;
                }
                view.disabled = true;
                notice.textContent = '';
                try {
                    const {openWorkshopInvoice} = await import('./screens/InvoiceScreen.js');
                    await openWorkshopInvoice(row, current);
                } catch {
                    if (current()) notice.textContent = common('error');
                } finally {
                    view.disabled = false;
                }
            }, 'mc-button');
            if (row.workshop) {
                view.classList.add('mc-button--secondary');
                card.prepend(view);
            }
            view.dataset.action = 'invoice';
            return;
        }
        if (!row.owner || (!row.workshop && !row.scopeKey) || (!cleaning && !row.quote.total)) return;
        const operationId = crypto.randomUUID();
        const form = editor(card, 'prepareVisit', fields => {
            const dates = [fields.issueDay, fields.dueDay].map(day => renewalDate(day, language));
            const total = cleaning ? Math.round(Number(fields.charge) * 10 ** row.digits) : row.quote.total;
            const review = [row.owner, description, money(row.service, total),
                fields.invoiceNumber, tr('issueDay') + ' · ' + dates[0], tr('dueDay') + ' · ' + dates[1],
                tr(row.workshop ? 'confirmWorkshop' : 'reviewBilling')];
            promptBox(root, common, tr('billVisit'), review, () => {
                if (!card.isConnected) return;
                if (row.workshop) {
                    const costs = row.pricing.lines.map((_, index) => fields['cost' + index]);
                    return save('ISSUE_VISIT_INVOICE', {
                        operationId, reviewed:true, revision:row.revision, total, costs, currency:row.service.currency,
                        invoiceNumber:fields.invoiceNumber, issueDay:fields.issueDay, dueDay:fields.dueDay
                    });
                }
                save('ISSUE_VISIT_INVOICE', {
                    ...fields, operationId, reviewed: true, id: row.id, revision: row.revision,
                    boatId: row.boatId, scopeKey: row.scopeKey, total, cleaning,
                    currency: row.service.currency
                });
            });
        });
        if (cleaning) {
            const charge = field(form, 'total', 'number', true);
            charge.name = 'charge';
            charge.parentElement.firstChild.textContent = tr('total') + ' · ' + row.currency + ' *';
            charge.min = charge.step = String(1 / 10 ** row.digits);
            charge.max = String(999999999 / 10 ** row.digits);
        }
        if (row.workshop) {
            row.pricing.lines.forEach((line, index) => {
                add(form, 'strong', line.description + ' · ' + line.quantity + ' ' + line.unit + ' · ' + money(row.service, line.amountMinor));
                const cost = field(form, 'actualCost', 'number', true);
                cost.name = 'cost' + index;
                cost.min = '0';
                cost.max = '1000000';
                cost.step = String(1 / 10 ** row.service.digits);
                cost.value = line.unitCost || '';
            });
        }
        const number = field(form, 'invoiceNumber', 'text', true);
        number.maxLength = 100;
        number.value = 'INV-' + Date.now() + '-' + operationId.slice(0, 6);
        const issue = field(form, 'issueDay', 'date', true);
        const due = field(form, 'dueDay', 'date', true);
        const now = new Date();
        issue.min = '';
        issue.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        due.min = issue.value;
        issue.onchange = () => {
            due.min = issue.value;
        };
        add(form, 'button', tr('billVisit'), 'mc-button mc-button--primary').type = 'submit';
    }

    function jobControls(card, row) {
        const {id, revision, boatId, scopeKey, taskDocId} = row;
        const description = [row.boatName, row.service.name, renewalDate(row.quote.proposed, language), row.job ? null : seriesSummary(row)].filter(Boolean).join(' · ');
        const primary = 'mc-button mc-button--primary';
        if (!row.job) {
            control(card, tr('schedule'), () => {
                promptBox(root, common, tr('schedule'), description, () =>
                    save('PRIVATE_SCHEDULE', {id, revision, boatId, scopeKey, ...seriesArgs(row)}));
            }, primary);
            return;
        }
        if (row.assignedName) add(card, 'p', row.assignedName);
        if (row.job === 'COMPLETED' && row.invoiceNumber !== undefined) visitBilling(card, row, description);
        if (row.job === 'AWAITING_REVIEW' && row.workId) {
            const review = control(card, tr('reviewWork'), () => {
                if (current()) location.hash = '#/staff-work?workId=' + encodeURIComponent(row.workId);
            }, primary);
            review.dataset.action = 'work';
        }
        if (row.job !== 'SCHEDULED' || !taskDocId) return;
        const choose = control(card, tr('assign'), async () => {
            choose.disabled = true;
            try {
                const {staffWork} = await import('./util/StaffWorkApi.js');
                if (!current() || !card.isConnected) return;
                const setup = await staffWork('SETUP');
                if (!current() || !card.isConnected) return;
                const linked = setup.crew.filter(member => member.linkedUid);
                if (!linked.length) {
                    notice.textContent = tr('missing');
                    notice.scrollIntoView({block: 'nearest'});
                    return;
                }
                notice.textContent = '';
                const label = add(card, 'label', tr('crew'));
                const select = add(label, 'select');
                add(select, 'option', tr('crew')).value = '';
                for (const member of linked) {
                    add(select, 'option', member.name).value = member.docId;
                }
                const assign = control(card, tr('assign'), () => {
                    const crewDocumentId = select.value;
                    if (!crewDocumentId) return;
                    promptBox(root, common, tr('assign'), description + ' · ' + select.selectedOptions[0].textContent,
                        () => save('ASSIGN', {kind: 'tasks', sourceDocId: taskDocId, crewDocumentId, serviceRevision: revision}));
                }, primary);
                assign.disabled = true;
                select.onchange = () => {
                    assign.disabled = !select.value;
                };
                choose.remove();
                select.focus();
            } catch (error) {
                if (current()) showError(error);
            } finally {
                choose.disabled = false;
            }
        }, primary);
    }

    function showWorkshopEstimate(card, row) {
        card.dataset.workshopHistory = row.reference;
        const state = row.status === 'APPROVED' ? common('approved') :
            row.status === 'DECLINED' ? common('workshopDeclined') : tr('estimatePending');
        const formatter = new Intl.NumberFormat(language,{style:'currency',currency:row.currency,currencyDisplay:'code'});
        const price = {currency:row.currency,digits:formatter.resolvedOptions().maximumFractionDigits};
        add(card,'strong',[tr('estimateTitle'),state,'r' + row.revision].join(' · '));
        add(card,'p',common('workshopTotal') + ' · ' + money(price,row.totalMinor));
        const details = add(card,'details');
        add(details,'summary',tr('viewEstimate'));
        add(details,'strong',row.title);
        for (const line of row.lines) {
            const units = line.quantity + ' ' + line.unit + ' × ' + formatter.format(Number(line.rate));
            add(details,'p',[line.description,units,money(price,line.amountMinor)].join(' · '));
        }
        if (row.validUntil) add(details,'p',renewalDate(row.validUntil,language) + ' UTC');
        if (row.terms) add(details,'p',row.terms);
        return card;
    }

    function requestCard(parent, row) {
        const {service, quote, id, revision} = row;
        const card = add(parent, 'div');
        card.dataset.status = row.status;
        if (row.job && !row.workshop) card.dataset.job = row.job;
        if (staff) {
            card.classList.add('bs-card');
            const title = add(card, 'div', '', 'bs-header');
            add(title, 'h3', row.boatName + ' · ' + service.name);
            add(title, 'span', tr(row.job || row.status), row.job === 'COMPLETED' ? 'bs-stage is-done' : 'bs-stage');
            const berth = row.berth ? common('berth') + ' ' + row.berth : '';
            add(card, 'p', [row.owner, berth].filter(Boolean).join(' · '));
        } else {
            const title = add(card, 'h3', service.name + ' · ');
            add(title, 'span', tr(row.job || row.status), row.job === 'COMPLETED' ? 'private-green' : '');
        }
        if (row.workshop) return showWorkshopEstimate(card,row);
        if (row.series) {
            add(card, 'p', row.job || row.status === 'cancelled' ? tr(row.series.frequency) : seriesSummary(row));
            if (row.canCancel) {
                const actions = add(card, 'div', '', 'private-actions');
                control(actions, tr('stopSeries'), () => {
                    const args = staff ? {boatId: row.boatId, scopeKey: row.scopeKey} : {};
                    promptBox(root, common, tr('stopSeries'), [service.name, ...row.canCancel.map(date =>
                        renewalDate(date, language))].join(' · '), () =>
                        save('PRIVATE_CANCEL_SERIES', {id, revision, ...args}), true);
                }, 'mc-button mc-button--destructive');
            }
        }
        if (!row.job) add(card, 'p', price(service));
        if (!row.job) add(card, 'p', tr('preferred') + ' · ' + renewalDate(row.preferred, language));
        if (row.instructions) add(card, 'p', row.instructions);
        if (row.reason) add(card, 'p', row.reason);
        if (quote) {
            const description = [service.name, renewalDate(quote.proposed, language), money(service, quote.total), seriesSummary(row), quote.terms].filter(Boolean);
            add(card, 'strong', tr(row.series ? 'perVisit' : 'total') + ' · ' + money(service, quote.total));
            if (staff && row.status === 'accepted') {
                financialLine(card, row.job === 'COMPLETED' ? row.financialStatus || 'review' : 'unfinished');
            }
            add(card, 'p', (row.job ? tr('SCHEDULED') : tr('proposed')) + ' · ' + renewalDate(quote.proposed, language));
            if (quote.terms) add(card, 'p', quote.terms).style.whiteSpace = 'pre-wrap';
            if (!staff && row.status === 'quoted') {
                const actions = add(card, 'div', '', 'private-actions');
                for (const key of ['accept', 'reject']) {
                    control(actions, tr(key), () => {
                        confirm(key, description.join(' · '), 'PRIVATE_ANSWER', {
                            id, revision, ...seriesArgs(row), total: quote.total, accept: key === 'accept'
                        });
                    }, key === 'accept' ? 'mc-button mc-button--primary' : 'mc-button mc-button--destructive');
                }
            }
        }
        if (staff && row.status === 'accepted' && quote) jobControls(card, row);
        if (staff && row.status === 'pending') {
            const offer = editor(card, 'send', fields => {
                const description = [row.boatName, service.name, renewalDate(fields.proposed, language), service.currency, fields.amount, seriesSummary(row), fields.terms];
                confirm('send', description.filter(Boolean).join(' · '), 'PRIVATE_OFFER', {id, revision, boatId: row.boatId, scopeKey: row.scopeKey, ...seriesArgs(row), ...fields});
            });
            const proposed = field(offer, 'proposed', 'date', true);
            proposed.value = row.preferred;
            proposed.readOnly = Boolean(row.series);
            const amount = field(offer, 'total', 'number', true);
            amount.name = 'amount';
            amount.step = String(10 ** -service.digits);
            amount.min = amount.step;
            amount.parentElement.prepend(service.currency + ' · ');
            if (row.series) amount.parentElement.prepend(tr('perVisit') + ' · ');
            if (service.total !== null) {
                amount.min = (service.total / 10 ** service.digits).toFixed(service.digits);
                amount.value = amount.min;
                amount.readOnly = service.mode === 'fixed';
            }
            const terms = add(add(offer, 'label', tr('terms')), 'textarea');
            terms.name = 'terms';
            terms.rows = 4;
            terms.maxLength = 500;
            add(offer, 'button', tr('send'), 'mc-button mc-button--primary').type = 'submit';
            const refuse = editor(card, 'refuse', ({reason}) => {
                confirm('refuse', row.boatName + ' · ' + service.name + ' · ' + reason, 'PRIVATE_REFUSE', {id, revision, reason, boatId: row.boatId, scopeKey: row.scopeKey});
            });
            field(refuse, 'reason', 'text', true);
            add(refuse, 'button', tr('refuse'), 'mc-button mc-button--destructive').type = 'submit';
        }
        return card;
    }

    function render(data) {
        const today = new Date().toISOString().slice(0, 10);
        const snapshot = today + JSON.stringify(data);
        if (snapshot === previous) return;
        const focused = content.contains(document.activeElement) ? document.activeElement : null;
        const scroll = root.scrollTop;
        const old = new Map(Array.from(content.querySelectorAll('[data-quote-key]'), node => [node.dataset.quoteKey, node]));
        const drafts = new Map();
        for (const [key, card] of old) {
            if (card.open && card.dataset.operation) {
                drafts.set(key.split(':')[1], new FormData(card.querySelector('form')));
            }
        }
        const next = document.createDocumentFragment();
        function styleRow(card, key) {
            card.style.overflowWrap = 'anywhere';
            card.style.paddingBlock = staff || key === 'orders' ? '12px' : '0';
            card.style.borderBottom = '1px solid var(--color-border, #536271)';
        }

        function group(key, rows, build) {
            if (!staff) {
                heading(root, next, tr, key, 'help');
            }
            if (!staff && !options.cleaning && !rows.length) add(next, 'p', tr(key === 'orders' ? 'none' : 'empty'));
            for (const row of rows) {
                const context = staff ? JSON.stringify([row.boatName, row.owner, row.berth, row.scopeKey,
                    row.invoiceNumber, row.financialStatus, row.job]) : '';
                const stamp = row.workshop ? [row.id,row.revision,row.status,row.job,row.boatName,context].join(':') : key + ':' + row.id + ':' + row.revision + context + (row.canCancel?.join(',') || '');
                const card = old.get(stamp) || build(next, row);
                if (!old.has(stamp) && key === 'title' && drafts.has(row.id)) {
                    card.open = true;
                    const fields = card.querySelector('form').elements;
                    for (const [name, value] of drafts.get(row.id)) {
                        const input = fields.namedItem(name);
                        if (input) input.value = value;
                    }
                    fields.frequency?.onchange();
                    add(card.querySelector('form'), 'p', tr('changed'), 'private-red');
                }
                card.dataset.quoteKey = stamp;
                styleRow(card, key);
                next.append(card);
            }
        }
        if (!staff) group('title', data.services, serviceCard);
        const cleaningForm = options.cleaning?.placeForm(next);
        if (cleaningForm) styleRow(cleaningForm, 'title');
        const cancellable = new Map();
        for (const row of data.requests) {
            if (!row.series || ['cancelled', 'declined'].includes(row.status)) continue;
            if (row.job && (!['SCHEDULED', 'ASSIGNED'].includes(row.job) || row.preferred <= today)) continue;
            const dates = cancellable.get(row.series.id) || [];
            dates.push(...(row.job ? [row.preferred] : row.series.dates));
            cancellable.set(row.series.id, dates);
        }
        const requests = orderVisits(data.requests).map(row => {
            if (!row.series || ['cancelled', 'declined'].includes(row.status)) return row;
            const dates = cancellable.get(row.series.id);
            if (!dates || !dates.includes(row.preferred)) return row;
            cancellable.delete(row.series.id);
            return {...row, canCancel: dates.sort()};
        });
        const workshop = (data.workshop || []).map(row => ({
            ...row, workshop:true,
            service:{name:[tr('workshopTitle'),row.reference,staff ? '' : row.boatName].filter(Boolean).join(' · ')}
        }));
        group('orders', [...workshop,...requests], requestCard);
        const history = staff ? [] : data.completedCleaning || [];
        for (const cleaning of history) {
            const card = add(next, 'article', '', 'guest-service-card');
            const line = add(card, 'div', '', 'guest-service-heading');
            add(line, 'strong', serviceText(language, 'general'));
            add(line, 'span', serviceText(language, 'COMPLETED'), 'private-green');
            if (cleaning.scheduledDate) {
                const date = add(card, 'time', renewalDate(cleaning.scheduledDate, language), 'guest-service-muted');
                date.dateTime = cleaning.scheduledDate;
            }
            if (cleaning.instructions) add(card, 'p', cleaning.instructions);
        }
        options.cleaning?.placeHistory(next, data.requests.length + history.length + workshop.length);
        if (!staff && data.requests.length) add(next, 'p', tr('help'), 'guest-service-muted');
        content.replaceChildren(next);
        section.hidden = false;
        previous = snapshot;
        if (focused?.isConnected) focused.focus({preventScroll: true});
        root.scrollTop = scroll;
    }

    async function refresh() {
        if (!current() || saving) return;
        const version = ++generation;
        try {
            const data = await request('PRIVATE_SERVICES', {});
            if (version !== generation || !current()) return;
            notice.textContent = '';
            render(data);
        } catch (error) {
            if (version === generation && current()) showError(error);
        }
    }

    return {refresh, clear, render, cleaningBilling, workshopBilling, title: tr('title')};
}
