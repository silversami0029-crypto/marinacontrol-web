import {getLanguage, getLocale} from '../i18n.js';
import {workEscape as esc} from './StaffWorkApi.js';
import {clearFieldError} from './WorkFormFeedback.js';

const languages = ['en','fr','es','it','tr','el','ar'];
const fields = {
    provider: ['Insurance provider','Assureur','Aseguradora','Compagnia assicurativa','Sigorta şirketi','Ασφαλιστική εταιρεία','شركة التأمين'],
    policyNumber: ['Policy number','Numéro de police','Número de póliza','Numero di polizza','Poliçe numarası','Αριθμός συμβολαίου','رقم الوثيقة'],
    inception: ['Policy inception date','Date de prise d’effet','Fecha de inicio','Data di decorrenza','Başlangıç tarihi','Έναρξη ισχύος','تاريخ السريان'],
    coverage: ['Coverage type','Type de couverture','Tipo de cobertura','Tipo di copertura','Teminat türü','Τύπος κάλυψης','نوع التغطية'],
    currency: ['Currency (ISO code)','Devise (code ISO)','Moneda (ISO)','Valuta (ISO)','Para birimi (ISO)','Νόμισμα (ISO)','العملة (ISO)'],
    hullValue: ['Hull insured value','Valeur assurée de la coque','Valor asegurado del casco','Valore assicurato dello scafo','Gövde sigorta bedeli','Ασφαλισμένη αξία σκάφους','قيمة تأمين الهيكل'],
    liabilityLimit: ['Third-party liability limit','Plafond de responsabilité civile','Límite de responsabilidad civil','Massimale RC','Üçüncü şahıs sorumluluk limiti','Όριο αστικής ευθύνης','حد المسؤولية تجاه الغير'],
    broker: ['Insurance broker','Courtier','Corredor de seguros','Broker assicurativo','Sigorta brokeri','Μεσίτης ασφαλίσεων','وسيط التأمين']
};
const messages = {
    required: ['Required','Obligatoire','Obligatorio','Obbligatorio','Zorunlu','Απαιτείται','مطلوب'],
    date: ['Expiry cannot precede inception','Expiration antérieure à la prise d’effet','El vencimiento es anterior al inicio','Scadenza precedente alla decorrenza','Bitiş başlangıçtan önce olamaz','Λήξη πριν από την έναρξη','تاريخ الانتهاء يسبق تاريخ السريان'],
    amount: ['Enter a non-negative amount','Montant positif ou nul','Importe no negativo','Importo non negativo','Negatif olmayan tutar girin','Μη αρνητικό ποσό','أدخل مبلغًا غير سالب'],
    code: ['Use three letters, e.g. OMR','Trois lettres, ex. EUR','Tres letras, p. ej. EUR','Tre lettere, es. EUR','Üç harf girin, ör. TRY','Τρία γράμματα, π.χ. EUR','ثلاثة أحرف مثل OMR']
};
const label = values => values[languages.indexOf(getLanguage())] || values[0];
const required = ['provider','policyNumber','inception','coverage'];
const amounts = ['hullValue','liabilityLimit'];
export const isPolicy = type => type === 'Insurance Policy';
export const dateError = () => label(messages.date);

export function policyForm(form, item) {
    const type = form.querySelector('#doc-type');
    const expiry = form.querySelector('#doc-expiry');
    const host = document.createElement('div');
    expiry.labels[0].before(host);
    const inputs = {};
    for (const [key, labels] of Object.entries(fields)) {
        const title = document.createElement('label');
        title.className = 'add-label';
        title.htmlFor = 'doc-' + key;
        title.textContent = label(labels) + (required.includes(key) ? ' *' : '');
        const input = document.createElement('input');
        input.className = 'add-input';
        input.id = title.htmlFor;
        input.type = amounts.includes(key) ? 'number' : key === 'inception' ? 'date' : 'text';
        input.maxLength = key === 'currency' ? 3 : 200;
        if (amounts.includes(key)) {
            input.min = '0';
            input.step = 'any';
        }
        input.required = required.includes(key);
        input.value = item?.insurance?.[key] ?? '';
        inputs[key] = input;
        host.append(title, input);
    }
    const original = expiry.labels[0].textContent;
    function toggle() {
        host.hidden = !isPolicy(type.value);
        expiry.required = !host.hidden;
        clearFieldError(expiry);
        expiry.labels[0].textContent = original + (host.hidden ? '' : ' *');
        for (const input of Object.values(inputs)) {
            input.disabled = host.hidden;
            clearFieldError(input);
        }
    }
    type.addEventListener('change', toggle);
    toggle();
    return errors => {
        if (!isPolicy(type.value)) return isPolicy(item?.type) ? {insurance:null} : {};
        const insurance = {};
        for (const [key, input] of Object.entries(inputs)) {
            const value = input.value.trim();
            if (input.required && !value) errors.push([input,label(messages.required)]);
            if (amounts.includes(key)) {
                if (!input.validity.valid || (value && !Number.isFinite(Number(value)))) errors.push([input,label(messages.amount)]);
                if (value) insurance[key] = Number(value);
            } else if (key === 'currency') {
                if (value && !/^[a-z]{3}$/i.test(value)) errors.push([input,label(messages.code)]);
                if (value) insurance.currency = value.toUpperCase();
            } else if (value) insurance[key] = value;
        }
        if (!expiry.value) errors.push([expiry,label(messages.required)]);
        else if (expiry.value < insurance.inception) errors.push([expiry,dateError()]);
        return {insurance};
    };
}

export function policyDetails(item) {
    if (!isPolicy(item.type) || !item.insurance) return '';
    const rows = [];
    for (const [key, labels] of Object.entries(fields)) {
        let value = item.insurance[key];
        if (value == null || value === '') continue;
        if (key === 'inception' && Number.isFinite(Date.parse(value))) {
            value = new Date(value).toLocaleDateString(getLocale(), {timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'});
        }
        if (amounts.includes(key)) value = new Intl.NumberFormat(getLocale(), {maximumFractionDigits:10}).format(value);
        rows.push(`<div class="md-line"><span class="md-label">${label(labels)}:</span> <span class="md-value"><bdi>${esc(value)}</bdi></span></div>`);
    }
    return rows.join('');
}
