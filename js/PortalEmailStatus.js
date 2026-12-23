const messages = {
    shared: 'Standard sender|Expéditeur standard|Remitente estándar|Mittente standard|Standart gönderen|Τυπικός αποστολέας|المرسل القياسي',
    replies: 'Replies go to|Réponses à|Respuestas a|Risposte a|Yanıt adresi|Απαντήσεις προς|عنوان الرد',
    own: 'Use own domain|Utiliser mon domaine|Usar dominio propio|Usa il tuo dominio|Kendi alan adını kullan|Χρήση δικού σας τομέα|استخدام نطاقك',
    optional: 'Your own domain is optional. Standard delivery requires no DNS changes.|Votre domaine est facultatif. Aucun changement DNS pour l’envoi standard.|El dominio propio es opcional. El envío estándar no requiere cambios de DNS.|Il dominio personale è facoltativo. Per l’invio standard non servono modifiche DNS.|Kendi alan adınız isteğe bağlıdır. Standart gönderim için DNS değişikliği gerekmez.|Ο δικός σας τομέας είναι προαιρετικός. Η τυπική αποστολή δεν απαιτεί αλλαγές DNS.|استخدام نطاقك اختياري. الإرسال القياسي لا يتطلب تعديل DNS.',
    waiting: 'Own domain setup requested. Standard sending remains available.|Configuration du domaine demandée. L’envoi standard reste disponible.|Configuración del dominio solicitada. El envío estándar sigue disponible.|Configurazione del dominio richiesta. L’invio standard resta disponibile.|Alan adı kurulumu istendi. Standart gönderim kullanılabilir.|Ζητήθηκε ρύθμιση τομέα. Η τυπική αποστολή παραμένει διαθέσιμη.|طُلب إعداد النطاق. يظل الإرسال القياسي متاحًا.',
    dns: 'Ask your DNS administrator to add the records below. Keep existing mail records. Check email setup again after each step until configured.|Demandez à votre administrateur DNS d’ajouter les entrées ci-dessous. Conservez les entrées de messagerie existantes. Vérifiez à nouveau après chaque étape jusqu’à la confirmation.|Pida al administrador de DNS que añada los registros siguientes. Conserve los registros de correo existentes. Vuelva a comprobar la configuración después de cada paso hasta confirmarla.|Chiedi al gestore DNS di aggiungere i record seguenti. Mantieni i record di posta esistenti. Ricontrolla dopo ogni passaggio fino alla conferma.|DNS yöneticinizden aşağıdaki kayıtları eklemesini isteyin. Mevcut posta kayıtlarını koruyun. Kurulum onaylanana kadar her adımdan sonra tekrar kontrol edin.|Ζητήστε από τον διαχειριστή DNS να προσθέσει τις παρακάτω εγγραφές. Διατηρήστε τις υπάρχουσες εγγραφές αλληλογραφίας. Ελέγξτε ξανά μετά από κάθε βήμα μέχρι την επιβεβαίωση.|اطلب من مسؤول DNS إضافة السجلات أدناه. احتفظ بسجلات البريد الحالية. أعد فحص إعداد البريد بعد كل خطوة حتى التأكيد.',
    host: 'Host|Hôte|Host|Host|Ana makine|Κεντρικός υπολογιστής|المضيف',
    value: 'Value|Valeur|Valor|Valore|Değer|Τιμή|القيمة',
    priority: 'Priority|Priorité|Prioridad|Priorità|Öncelik|Προτεραιότητα|الأولوية',
    request: 'Request setup|Demander la configuration|Solicitar configuración|Richiedi configurazione|Kurulum iste|Αίτημα ρύθμισης|طلب الإعداد',
    pending: 'Setup requested. The marina must authorise its domain before email can be enabled. Staff can issue codes meanwhile.|Configuration demandée. Le port doit autoriser son domaine avant l’activation. Le personnel peut fournir des codes en attendant.|Configuración solicitada. El puerto debe autorizar su dominio antes de activar el correo. Mientras tanto, el personal puede emitir códigos.|Configurazione richiesta. Il porto deve autorizzare il dominio prima di attivare le email. Nel frattempo il personale può emettere codici.|Kurulum istendi. E-posta etkinleştirilmeden önce marina alan adını yetkilendirmelidir. Bu sırada personel kod verebilir.|Η ρύθμιση ζητήθηκε. Η μαρίνα πρέπει να εγκρίνει τον τομέα της για ενεργοποίηση. Στο μεταξύ το προσωπικό μπορεί να εκδίδει κωδικούς.|تم طلب الإعداد. يجب أن تعتمد المارينا نطاقها قبل تفعيل البريد. يمكن للموظفين إصدار الرموز مؤقتًا.',
    invalid: 'Correct the marina contact email before requesting setup.|Corrigez l’adresse du port avant la demande.|Corrige el correo del puerto antes de solicitar la configuración.|Correggi l’email del porto prima della richiesta.|Kurulum istemeden önce marina e-postasını düzeltin.|Διορθώστε το email της μαρίνας πριν από το αίτημα.|صحح بريد المارينا قبل طلب الإعداد.',
    submitting: 'Requesting setup…|Demande en cours…|Enviando solicitud…|Invio richiesta…|Kurulum isteniyor…|Υποβολή αιτήματος…|جارٍ طلب الإعداد…',
    retry: 'Could not confirm the request. Check email setup again.|Demande non confirmée. Vérifiez à nouveau l’envoi.|No se pudo confirmar la solicitud. Comprueba de nuevo el correo.|Richiesta non confermata. Verifica di nuovo l’email.|İstek doğrulanamadı. E-posta ayarlarını tekrar kontrol edin.|Το αίτημα δεν επιβεβαιώθηκε. Ελέγξτε ξανά το email.|تعذّر تأكيد الطلب. افحص إعداد البريد مجددًا.',
    check: 'Check email setup|Vérifier l’envoi|Comprobar correo|Verifica email|E-postayı kontrol et|Έλεγχος email|فحص إعداد البريد',
    checking: 'Checking the sender for member codes…|Vérification de l’expéditeur des codes…|Comprobando el remitente de los códigos…|Verifica del mittente dei codici…|Kod gönderen adres kontrol ediliyor…|Έλεγχος αποστολέα κωδικών…|جارٍ فحص مرسل رموز الأعضاء…',
    configured: 'Member codes · Sender configured. Delivery has not been tested.|Codes membres · Expéditeur configuré. Envoi non testé.|Códigos de socios · Remitente configurado. Envío sin probar.|Codici soci · Mittente configurato. Invio non testato.|Üye kodları · Gönderen ayarlandı. Teslimat test edilmedi.|Κωδικοί μελών · Ο αποστολέας ρυθμίστηκε. Δεν έγινε δοκιμή παράδοσης.|رموز الأعضاء · تم إعداد المرسل. لم يتم اختبار التسليم.',
    missing: 'Member codes · Add a marina contact email before setting up the sender.|Codes membres · Ajoutez l’adresse du port avant de configurer l’expéditeur.|Códigos de socios · Añade el correo del puerto antes de configurar el remitente.|Codici soci · Aggiungi l’email del porto prima di configurare il mittente.|Üye kodları · Göndereni ayarlamadan önce marina e-postasını ekleyin.|Κωδικοί μελών · Προσθέστε email επικοινωνίας της μαρίνας πριν ρυθμίσετε τον αποστολέα.|رموز الأعضاء · أضف بريد المارينا قبل إعداد المرسل.',
    setup: 'Member codes · Sender setup required for the marina contact email. Staff can issue codes meanwhile.|Codes membres · Configurez l’adresse du port comme expéditeur. Le personnel peut délivrer des codes entre-temps.|Códigos de socios · Configura el correo del puerto como remitente. Mientras tanto, el personal puede emitir códigos.|Codici soci · Configura l’email del porto come mittente. Nel frattempo il personale può emettere codici.|Üye kodları · Marina e-postası gönderen olarak ayarlanmalı. Bu sırada personel kod verebilir.|Κωδικοί μελών · Ρυθμίστε το email της μαρίνας ως αποστολέα. Στο μεταξύ το προσωπικό μπορεί να εκδίδει κωδικούς.|رموز الأعضاء · يلزم إعداد بريد المارينا كمرسل. يمكن للموظفين إصدار الرموز مؤقتًا.',
    unavailable: 'Could not check email setup. Try again later.|Vérification impossible. Réessayez plus tard.|No se pudo comprobar el correo. Inténtalo más tarde.|Verifica non riuscita. Riprova più tardi.|E-posta ayarları kontrol edilemedi. Daha sonra tekrar deneyin.|Ο έλεγχος απέτυχε. Δοκιμάστε αργότερα.|تعذّر فحص إعداد البريد. حاول لاحقًا.'
};

export function attachEmailStatus(host, marina, language, call) {
    const clientId = Number(marina.id);
    if (marina.role !== 'admin' || Number(marina.isActive) !== 1 || marina.archived
        || ['ARCHIVED', 'DELETING'].includes(marina.lifecycle) || marina.clientType === 'yacht_operator'
        || !Number.isSafeInteger(clientId) || clientId <= 0) return;

    const index = Math.max(0, ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language));
    const label = key => messages[key].split('|')[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mc-button mc-button--secondary';
    button.textContent = label('check');
    button.setAttribute('aria-label', label('check') + ' · ' + marina.name);
    const result = document.createElement('div');
    result.className = 'ml-appearance-note';
    result.setAttribute('role', 'status');
    result.style.flexBasis = '100%';
    result.hidden = true;
    const request = document.createElement('button');
    request.type = 'button';
    request.className = 'mc-button mc-button--secondary';
    request.textContent = label('request');
    request.hidden = true;
    host.append(button, result, request);
    let contact = '';

    async function update(submit) {
        if (button.getAttribute('aria-busy') === 'true' || (submit && (!contact || request.hidden))) return;
        button.setAttribute('aria-busy', 'true');
        if (submit) button.focus({preventScroll: true});
        request.hidden = true;
        result.hidden = false;
        result.textContent = label(submit ? 'submitting' : 'checking');
        const data = submit
            ? {action: 'PORTAL_REQUEST_SENDER', clientId, expectedContact: contact}
            : {action: 'PORTAL_EMAIL_STATUS', clientId};
        contact = '';
        let shared = '';
        let records = [];
        let state = submit ? 'retry' : 'unavailable';
        try {
            const response = await call('guestBoatService', data);
            if (response?.clientId === clientId && ['configured', 'missing', 'invalid', 'setup', 'pending', 'dns'].includes(response.status)) {
                if (response.status === 'dns') {
                    if (!response.contact || !Array.isArray(response.records) || !response.records.length) return;
                    records = response.records;
                }
                state = response.status;
                if (['configured', 'setup', 'pending', 'dns'].includes(state) && typeof response.contact === 'string') {
                    contact = response.contact.trim();
                    if (contact && state !== 'configured' && response.standardSender === 'support@marinacontrol.co.uk') {
                        shared = response.standardSender;
                    }
                }
            }
        } catch {
            // Do not claim success after a timeout or reveal backend error details.
        } finally {
            button.removeAttribute('aria-busy');
            if (result.isConnected) {
                const description = shared && state === 'setup' ? 'optional'
                    : shared && state === 'pending' ? 'waiting' : state;
                result.replaceChildren();
                function showAddress(prefix, value) {
                    const address = document.createElement('bdi');
                    address.dir = 'ltr';
                    address.textContent = value;
                    address.style.overflowWrap = 'anywhere';
                    result.append(prefix, address, document.createElement('br'));
                }
                if (shared) showAddress(label('shared') + ' · ', shared);
                if (contact) showAddress(shared ? label('replies') + ' · ' : '', contact);
                result.append(label(description));
                request.textContent = label(shared ? 'own' : 'request');
                for (const record of records) {
                    const entry = document.createElement('div');
                    entry.append(document.createElement('br'), record.type);
                    const fields = [['host', record.name], ['value', record.value]];
                    if (Number.isInteger(record.priority)) fields.push(['priority', String(record.priority)]);
                    for (const [key, text] of fields) {
                        const field = document.createElement('bdi');
                        field.dir = 'ltr';
                        field.textContent = text;
                        field.style.overflowWrap = 'anywhere';
                        entry.append(document.createElement('br'), label(key) + ' · ', field);
                    }
                    result.append(entry);
                }
                request.hidden = state !== 'setup' || !contact;
                request.setAttribute('aria-label', request.textContent + ' · ' + marina.name);
            }
        }
    }

    button.onclick = () => update(false);
    request.onclick = () => update(true);
}
