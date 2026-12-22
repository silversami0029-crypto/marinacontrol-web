import {tripLabels} from './TripLabels.js';

const cancelLabels = {
    en: 'Cancel',
    fr: 'Annuler',
    es: 'Cancelar',
    it: 'Annulla',
    tr: 'İptal',
    el: 'Ακύρωση',
    ar: 'إلغاء'
};

export function confirmReturn(boatName, language, parent = null) {
    const label = tripLabels(language);
    return confirmMarinaAction(boatName, language, label('back'), label('confirm'), parent);
}

export function confirmMarinaAction(boatName, language, title, question, parent = null, destructive = false) {
    if (document.getElementById('mc-return')) return Promise.resolve(false);
    const dialog = document.createElement('dialog');
    dialog.id = 'mc-return';
    dialog.dir = language === 'ar' ? 'rtl' : 'ltr';
    dialog.lang = language;
    dialog.setAttribute('aria-labelledby', 'mc-return-title');
    dialog.setAttribute('aria-describedby', 'mc-return-vessel mc-return-question');
    dialog.innerHTML = `
        <div class="return-brand">
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"
                 fill="none" stroke="currentColor" stroke-linecap="round"
                 stroke-linejoin="round" stroke-width="1.7">
                <path d="M5 11V6h14v5M10 6V3h4v3M5 18l-3-6 10-4 10 4-3 6M12 8v9"/>
                <path d="M2 20q2.5 2 5 0t5 0 5 0 5 0"/>
            </svg>
            <span>MarinaControl</span>
        </div>
        <h2 id="mc-return-title"></h2>
        <p id="mc-return-vessel" dir="auto"></p>
        <p id="mc-return-question"></p>
        <div class="return-options">
            <button type="button" autofocus data-cancel>${cancelLabels[language] || cancelLabels.en}</button>
            <button type="button" data-accept></button>
        </div>`;
    dialog.querySelector('#mc-return-title').textContent = title;
    dialog.querySelector('#mc-return-question').textContent = question;
    const accept = dialog.querySelector('[data-accept]');
    accept.textContent = title;
    accept.classList.add('mc-button', destructive ? 'mc-button--destructive' : 'mc-button--primary');
    dialog.querySelector('#mc-return-vessel').textContent = boatName;
    document.body.append(dialog);

    return new Promise(resolve => {
        const dismiss = () => dialog.close();
        parent?.addEventListener('close', dismiss);
        dialog.querySelector('[data-cancel]').onclick = dismiss;
        dialog.querySelector('[data-accept]').onclick = () => dialog.close('confirmed');
        dialog.onclose = () => {
            parent?.removeEventListener('close', dismiss);
            dialog.remove();
            resolve(dialog.returnValue === 'confirmed');
        };
        dialog.showModal();
    });
}
