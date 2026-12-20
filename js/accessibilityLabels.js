// English, Spanish, French, Greek, Italian, Turkish and Arabic.
const languages = ['en', 'es', 'fr', 'el', 'it', 'tr', 'ar'];
const labels = {
    title: 'Accessibility|Accesibilidad|Accessibilité|Προσβασιμότητα|Accessibilità|Erişilebilirlik|إمكانية الوصول',
    close: 'Close|Cerrar|Fermer|Κλείσιμο|Chiudi|Kapat|إغلاق',
    reset: 'Reset all|Restablecer todo|Tout réinitialiser|Επαναφορά όλων|Ripristina tutto|Tümünü sıfırla|إعادة ضبط الكل',
    done: 'Done|Listo|Terminé|Τέλος|Fine|Tamam|تم',
    off: 'Default|Por defecto|Par défaut|Προεπιλογή|Predefinito|Varsayılan|افتراضي',
    profiles: 'Quick settings|Ajustes rápidos|Réglages rapides|Γρήγορες ρυθμίσεις|Impostazioni rapide|Hızlı ayarlar|إعدادات سريعة',
    motion: 'Reduce motion|Reducir movimiento|Réduire les animations|Μείωση κίνησης|Riduci movimento|Hareketi azalt|تقليل الحركة',
    vision: 'Low vision|Baja visión|Basse vision|Χαμηλή όραση|Ipovisione|Az görme|ضعف البصر',
    focus: 'Reduce distractions|Reducir distracciones|Limiter les distractions|Λιγότεροι περισπασμοί|Riduci distrazioni|Dikkat dağıtıcıları azalt|تقليل المشتتات',
    reading: 'Reading support|Apoyo a la lectura|Aide à la lecture|Υποστήριξη ανάγνωσης|Aiuto alla lettura|Okuma desteği|دعم القراءة',
    keyboard: 'Keyboard navigation|Navegación por teclado|Navigation au clavier|Πλοήγηση με πληκτρολόγιο|Navigazione da tastiera|Klavye ile gezinme|التنقل بلوحة المفاتيح',
    reader: 'Screen reader support|Ayuda para lectores de pantalla|Aide au lecteur d’écran|Υποστήριξη αναγνώστη οθόνης|Supporto lettore di schermo|Ekran okuyucu desteği|دعم قارئ الشاشة',
    comfort: 'Larger text for older adults|Texto grande para mayores|Grands caractères pour seniors|Μεγάλα γράμματα για ηλικιωμένους|Testo grande per anziani|Yaşlılar için büyük yazı|نص أكبر لكبار السن',
    content: 'Content adjustments|Ajustes de contenido|Réglages du contenu|Ρυθμίσεις περιεχομένου|Regolazioni contenuto|İçerik ayarları|تعديلات المحتوى',
    scale: 'Content scaling|Escala del contenido|Échelle du contenu|Κλίμακα περιεχομένου|Scala contenuto|İçerik ölçeği|حجم المحتوى',
    font: 'Font size|Tamaño de letra|Taille du texte|Μέγεθος γραμμάτων|Dimensione del testo|Yazı boyutu|حجم الخط',
    line: 'Line height|Interlineado|Interligne|Ύψος γραμμής|Interlinea|Satır yüksekliği|ارتفاع السطر',
    spacing: 'Letter spacing|Espaciado de letras|Espacement des lettres|Απόσταση γραμμάτων|Spaziatura lettere|Harf aralığı|تباعد الأحرف',
    readable: 'Readable font|Fuente legible|Police lisible|Ευανάγνωστη γραμματοσειρά|Carattere leggibile|Okunaklı yazı tipi|خط سهل القراءة',
    headings: 'Highlight titles|Resaltar títulos|Surligner les titres|Επισήμανση τίτλων|Evidenzia titoli|Başlıkları vurgula|تمييز العناوين',
    links: 'Highlight links|Resaltar enlaces|Surligner les liens|Επισήμανση συνδέσμων|Evidenzia link|Bağlantıları vurgula|تمييز الروابط',
    magnify: 'Text magnifier|Lupa de texto|Loupe de texte|Μεγεθυντικός φακός|Lente di ingrandimento|Metin büyüteci|مكبر النص',
    left: 'Align left|Alinear a la izquierda|Aligner à gauche|Αριστερά|Allinea a sinistra|Sola hizala|محاذاة لليسار',
    center: 'Centre|Centrar|Centrer|Κέντρο|Centra|Ortala|توسيط',
    right: 'Align right|Alinear a la derecha|Aligner à droite|Δεξιά|Allinea a destra|Sağa hizala|محاذاة لليمين',
    colours: 'Colour adjustments|Ajustes de color|Réglages des couleurs|Ρυθμίσεις χρώματος|Regolazioni colori|Renk ayarları|تعديلات الألوان',
    dark: 'Dark contrast|Contraste oscuro|Contraste sombre|Σκούρα αντίθεση|Contrasto scuro|Koyu kontrast|تباين داكن',
    light: 'Light contrast|Contraste claro|Contraste clair|Φωτεινή αντίθεση|Contrasto chiaro|Açık kontrast|تباين فاتح',
    high: 'High contrast|Alto contraste|Contraste élevé|Υψηλή αντίθεση|Contrasto elevato|Yüksek kontrast|تباين عالٍ',
    saturated: 'High saturation|Saturación alta|Saturation élevée|Υψηλός κορεσμός|Saturazione alta|Yüksek doygunluk|تشبع مرتفع',
    mono: 'Monochrome|Monocromo|Monochrome|Μονόχρωμο|Monocromatico|Tek renk|أحادي اللون',
    muted: 'Low saturation|Saturación baja|Faible saturation|Χαμηλός κορεσμός|Saturazione bassa|Düşük doygunluk|تشبع منخفض',
    text: 'Text colour|Color del texto|Couleur du texte|Χρώμα κειμένου|Colore del testo|Metin rengi|لون النص',
    heading: 'Title colour|Color del título|Couleur des titres|Χρώμα τίτλου|Colore titoli|Başlık rengi|لون العنوان',
    background: 'Background colour|Color de fondo|Couleur du fond|Χρώμα φόντου|Colore sfondo|Arka plan rengi|لون الخلفية',
    orientation: 'Orientation adjustments|Ajustes de orientación|Aides à la navigation|Ρυθμίσεις προσανατολισμού|Orientamento|Yönlendirme ayarları|تعديلات التوجيه',
    audio: 'Mute sounds|Silenciar sonidos|Couper les sons|Σίγαση|Disattiva audio|Sesleri kapat|كتم الصوت',
    images: 'Hide images|Ocultar imágenes|Masquer les images|Απόκρυψη εικόνων|Nascondi immagini|Görselleri gizle|إخفاء الصور',
    mode: 'Reading mode|Modo lectura|Mode lecture|Λειτουργία ανάγνωσης|Modalità lettura|Okuma modu|وضع القراءة',
    skip: 'Skip to content|Saltar al contenido|Aller au contenu|Στο περιεχόμενο|Vai al contenuto|İçeriğe geç|تخطي إلى المحتوى',
    menu: 'Menu|Menú|Menu|Μενού|Menu|Menü|القائمة',
    unavailable: 'Changes only last for this session|Solo durante esta sesión|Pour cette session uniquement|Μόνο για αυτήν τη συνεδρία|Solo per questa sessione|Yalnızca bu oturumda|لهذه الجلسة فقط',
    palette: 'Blue,Purple,Red,Orange,Teal,Green,White,Black|Azul,Morado,Rojo,Naranja,Turquesa,Verde,Blanco,Negro|Bleu,Violet,Rouge,Orange,Turquoise,Vert,Blanc,Noir|Μπλε,Μοβ,Κόκκινο,Πορτοκαλί,Τιρκουάζ,Πράσινο,Λευκό,Μαύρο|Blu,Viola,Rosso,Arancione,Turchese,Verde,Bianco,Nero|Mavi,Mor,Kırmızı,Turuncu,Turkuaz,Yeşil,Beyaz,Siyah|أزرق,بنفسجي,أحمر,برتقالي,فيروزي,أخضر,أبيض,أسود'
};

export function accessLabel(key, language) {
    const choices = labels[key].split('|');
    return choices[languages.indexOf(language)] || choices[0];
}
