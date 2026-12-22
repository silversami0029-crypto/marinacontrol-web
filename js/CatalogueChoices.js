const presets = {
    category: [
        ['Cleaning', 'Nettoyage', 'Limpieza', 'Pulizia', 'Temizlik', 'Καθαρισμός', 'التنظيف'],
        ['Engineering', 'Ingénierie', 'Ingeniería', 'Ingegneria', 'Mühendislik', 'Μηχανολογικά', 'الهندسة'],
        ['Maintenance', 'Entretien', 'Mantenimiento', 'Manutenzione', 'Bakım', 'Συντήρηση', 'الصيانة'],
        ['Electrical', 'Électricité', 'Electricidad', 'Impianti elettrici', 'Elektrik', 'Ηλεκτρολογικά', 'الكهرباء'],
        ['Boatyard', 'Chantier naval', 'Varadero', 'Cantiere nautico', 'Çekek alanı', 'Ναυπηγείο', 'حوض القوارب'],
        ['Fuel', 'Carburant', 'Combustible', 'Carburante', 'Yakıt', 'Καύσιμα', 'الوقود'],
        ['Provisioning', 'Avitaillement', 'Aprovisionamiento', 'Approvvigionamento', 'Kumanya', 'Εφοδιασμός', 'التموين'],
        ['Laundry', 'Blanchisserie', 'Lavandería', 'Lavanderia', 'Çamaşırhane', 'Πλυντήριο', 'غسيل الملابس'],
        ['Transport', 'Transport', 'Transporte', 'Trasporto', 'Ulaşım', 'Μεταφορά', 'النقل'],
        ['Concierge', 'Conciergerie', 'Conserjería', 'Concierge', 'Konsiyerj', 'Εξυπηρέτηση', 'خدمات الضيوف']
    ],
    availability: [
        ['Daily', 'Tous les jours', 'Todos los días', 'Tutti i giorni', 'Her gün', 'Καθημερινά', 'يوميًا'],
        ['Mon–Fri', 'Lun–Ven', 'Lun–Vie', 'Lun–Ven', 'Pzt–Cum', 'Δευ–Παρ', 'الاثنين–الجمعة'],
        ['Mon–Sat', 'Lun–Sam', 'Lun–Sáb', 'Lun–Sab', 'Pzt–Cmt', 'Δευ–Σάβ', 'الاثنين–السبت'],
        ['Sun–Thu', 'Dim–Jeu', 'Dom–Jue', 'Dom–Gio', 'Paz–Per', 'Κυρ–Πέμ', 'الأحد–الخميس'],
        ['Weekends', 'Week-ends', 'Fines de semana', 'Fine settimana', 'Hafta sonları', 'Σαββατοκύριακα', 'عطلات نهاية الأسبوع'],
        ['By appointment', 'Sur rendez-vous', 'Con cita previa', 'Su appuntamento', 'Randevuyla', 'Με ραντεβού', 'بموعد مسبق'],
        ['24/7', '24 h/24 et 7 j/7', '24/7', '24 ore su 24', '7/24', '24/7', 'على مدار الساعة'],
        ['Seasonal', 'En saison', 'De temporada', 'Stagionale', 'Sezonluk', 'Εποχικά', 'موسمي']
    ]
};

function local(row, language) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language);
    return row[index] || row[0];
}

export function choiceLabel(key, value, language) {
    const row = presets[key].find(option => option[0] === value);
    return row ? local(row, language) : value;
}

export function attachChoice(form, key, services, language) {
    const input = form.elements.namedItem(key);
    const label = input.parentElement;
    const initial = input.value;
    const select = document.createElement('select');
    select.name = key;
    select.add(new Option('—', ''));
    const values = new Set(presets[key].map(row => row[0]));
    for (const service of services) {
        if (service[key]) values.add(service[key]);
    }
    if (initial) values.add(initial);
    for (const value of values) {
        select.add(new Option(choiceLabel(key, value, language), value));
    }
    const custom = ['Other…', 'Autre…', 'Otro…', 'Altro…', 'Diğer…', 'Άλλο…', 'أخرى…'];
    const other = new Option(local(custom, language), '');
    select.add(other);
    select.value = initial;
    input.removeAttribute('name');
    input.value = '';
    input.pattern = '.*\\S.*';
    input.required = true;
    input.setAttribute('aria-label', label.textContent.trim() + ' · ' + other.text);
    label.after(input);
    label.append(select);

    function update() {
        const customSelected = other.selected;
        select.required = !customSelected && key === 'category';
        input.hidden = !customSelected;
        input.disabled = !customSelected;
        if (customSelected) input.focus();
    }

    select.addEventListener('change', update);
    update();
    return () => other.selected ? input.value.trim() : select.value;
}
