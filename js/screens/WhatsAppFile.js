import {reviewButton} from './WhatsAppFileReview.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {store} from '../store.js';
import {getLanguage, getLocale, t} from '../i18n.js';
import {DOCUMENT_TYPES} from '../DocumentTypes.js';
import {confirmSheet} from '../ui/confirm.js';

const manage = httpsCallable(getFunctions(undefined,'us-central1'), 'manageWhatsAppAttachment');
const copy = {
    en:['Preview','Download','Save to documents','Saved in Documents','No eligible boats','Unable to complete this action. Please try again.','Add as a new document','Supported files · PDF, JPEG or PNG up to 10 MB'],
    fr:['Aperçu','Télécharger','Enregistrer dans Documents','Enregistré dans Documents','Aucun bateau admissible','Échec de l’action. Réessayez.','Ajouter un nouveau document','Formats acceptés · PDF, JPEG ou PNG de 10 Mo maximum'],
    es:['Vista previa','Descargar','Guardar en Documentos','Guardado en Documentos','No hay barcos disponibles','No se pudo completar la acción. Inténtelo de nuevo.','Añadir como documento nuevo','Archivos admitidos · PDF, JPEG o PNG de hasta 10 MB'],
    it:['Anteprima','Scarica','Salva nei documenti','Salvato nei documenti','Nessuna barca disponibile','Operazione non riuscita. Riprova.','Aggiungi come nuovo documento','Formati supportati · PDF, JPEG o PNG fino a 10 MB'],
    tr:['Önizleme','İndir','Belgelere kaydet','Belgelere kaydedildi','Uygun tekne yok','İşlem başarısız. Tekrar deneyin.','Yeni belge olarak ekle','Desteklenen dosyalar · En fazla 10 MB PDF, JPEG veya PNG'],
    el:['Προεπισκόπηση','Λήψη','Αποθήκευση στα έγγραφα','Αποθηκεύτηκε στα έγγραφα','Δεν υπάρχουν διαθέσιμα σκάφη','Η ενέργεια απέτυχε. Δοκιμάστε ξανά.','Προσθήκη ως νέο έγγραφο','Αρχεία PDF, JPEG ή PNG έως 10 MB'],
    ar:['معاينة','تنزيل','حفظ في المستندات','تم الحفظ في المستندات','لا توجد قوارب متاحة','تعذر إتمام العملية. حاول مجددًا.','إضافة كمستند جديد','الملفات المدعومة · PDF أو JPEG أو PNG حتى 10 ميغابايت']
};

const noBoat = {
    en:'This member has no active boat linked at this marina. Documents are filed per vessel. Link an active boat, then return here.',
    fr:'Aucun bateau actif n’est associé à ce membre dans cette marina. Les documents sont classés par bateau. Associez un bateau actif puis revenez ici.',
    es:'Este socio no tiene embarcaciones activas vinculadas en esta marina. Los documentos se archivan por embarcación. Vincule una embarcación activa y vuelva aquí.',
    it:'Nessuna imbarcazione attiva è associata a questo socio in questo porto. I documenti sono archiviati per imbarcazione. Associa un’imbarcazione attiva e torna qui.',
    tr:'Bu üyeye bu marinada bağlı aktif tekne yok. Belgeler tekne bazında dosyalanır. Aktif bir tekne bağlayıp buraya dönün.',
    el:'Δεν υπάρχει ενεργό σκάφος συνδεδεμένο με αυτό το μέλος στη μαρίνα. Τα έγγραφα αρχειοθετούνται ανά σκάφος. Συνδέστε ένα ενεργό σκάφος και επιστρέψτε εδώ.',
    ar:'لا يوجد قارب نشط مرتبط بهذا العضو في هذا المرسى. تُحفظ المستندات لكل قارب على حدة. اربط قاربًا نشطًا ثم عُد إلى هنا.'
};

export function mountAttachment(host, file, clientId, saved = false) {
    const uid = store.authUser?.uid;
    const key = file.id.slice('attachment_'.length);
    const valid = () => host.isConnected && uid && store.authUser?.uid === uid && !store.marinaSwitching &&
        Number(store.activeClientId) === Number(clientId) && ['admin','manager'].includes(store.activeRole);
    if (!valid()) return;
    const [preview,download,save,done,empty,error,add,hint] = copy[getLanguage()] || copy.en;
    if (file.status === 'unsupported') host.textContent = hint;
    if (!/^[a-f0-9]{64}$/.test(key)) return;
    const review = () => reviewButton(host,file,clientId,manage,valid,error);
    if (!file.fileName || !file.size) {
        if (!saved) review();
        return;
    }
    host.dataset.fileKey = key;
    const stop = store.subscribe(() => {
        if (!valid()) {
            host.replaceChildren();
            stop();
        }
    });
    const observer = new MutationObserver(() => {
        if (host.isConnected) return;
        observer.disconnect();
        stop();
    });
    observer.observe(document.body,{childList:true,subtree:true});
    host.innerHTML = `
        <p style="overflow-wrap:anywhere"><bdi></bdi></p>
        <div data-file-actions style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="mc-button mc-button--secondary" data-file="PREVIEW">${preview}</button>
            <button type="button" class="mc-button mc-button--secondary" data-file="DOWNLOAD">${download}</button>
            ${saved || file.dismissal ? '' : `<button type="button" class="mc-button mc-button--primary" data-file="CHOICES">${save}</button>`}
        </div>
        <p role="status"></p>
        <div data-preview hidden>
            <img style="display:block;width:100%;height:auto" alt="">
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-block:8px">
                <button type="button" class="mc-button mc-button--secondary" data-file="PREV">←</button>
                <span></span>
                <button type="button" class="mc-button mc-button--secondary" data-file="NEXT">→</button>
                <button type="button" class="mc-button mc-button--secondary" data-file="CLOSE">${t('Close')}</button>
            </div>
        </div>
        <form hidden>
            <label><span class="add-label">${t('Member')}</span><select class="booking-editor-select" name="memberKey" required></select></label>
            <div role="status" data-no-boat hidden></div>
            <label><span class="add-label">${t('Boat')}</span><select class="booking-editor-select" name="boatKey" required></select></label>
            <label><span class="add-label">${t('Document Name')}</span><input class="add-input" name="title" maxlength="180" required></label>
            <label><span class="add-label">${t('Document Type')}</span><select class="booking-editor-select" name="category" required></select></label>
            <label><span class="add-label">${t('Expiry Date')}</span><input class="add-input" name="expiry" type="date"></label>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
                <button type="submit" class="mc-button mc-button--primary">${add}</button>
                <button type="button" class="mc-button mc-button--secondary" data-file="CANCEL">${t('Cancel')}</button>
            </div>
        </form>`;
    if (!saved) review();
    const find = selector => host.querySelector(selector);
    const size = new Intl.NumberFormat(getLocale(), {maximumFractionDigits:1}).format(file.size / 1024);
    find('bdi').textContent = file.fileName + ' · ' + size + ' KB';
    const status = find('[role=status]');
    const panel = find('[data-preview]');
    const form = find('form');
    const {memberKey,boatKey,category,expiry} = form.elements;
    const title = form.elements.namedItem('title');
    const previous = find('[data-file=PREV]');
    const next = find('[data-file=NEXT]');
    let page = 1;
    let pages = 1;
    let busy = false;
    const submit = find('[type=submit]');
    const warning = find('[data-no-boat]');
    warning.textContent = noBoat[getLanguage()] || noBoat.en;

    function validate() {
        submit.disabled = busy || !memberKey.value || !boatKey.value || !category.value ||
            !title.value.trim() || !expiry.validity.valid;
    }
    form.oninput = validate;
    form.onchange = validate;
    validate();

    function searchable(field) {
        const input = document.createElement('input');
        input.className = 'booking-editor-select';
        input.autocomplete = 'off';
        input.placeholder = t('Search');
        input.setAttribute('role','combobox');
        input.setAttribute('aria-autocomplete','list');
        input.setAttribute('aria-expanded','false');
        input.required = true;
        const list = document.createElement('div');
        list.id = 'wa-list-' + crypto.randomUUID();
        list.setAttribute('role','listbox');
        list.hidden = true;
        input.setAttribute('aria-controls',list.id);
        const label = field.parentElement;
        list.setAttribute('aria-label',field.previousElementSibling.textContent);
        field.required = false;
        field.hidden = true;
        label.before(field);
        label.append(input);
        label.after(list);
        let active = -1;
        const normalise = value => value.toLocaleLowerCase(getLocale()).normalize('NFD').replace(/\p{M}/gu,'');

        function close() {
            list.hidden = true;
            input.setAttribute('aria-expanded','false');
            input.removeAttribute('aria-activedescendant');
            active = -1;
        }

        function choose(option) {
            field.value = option.value;
            input.value = option.text;
            input.setCustomValidity('');
            close();
            field.dispatchEvent(new Event('change',{bubbles:true}));
        }

        function render() {
            close();
            const query = field.value ? '' : normalise(input.value.trim());
            const fragment = document.createDocumentFragment();
            for (const option of field.options) {
                if (!option.value || !normalise(option.text).includes(query)) continue;
                const item = document.createElement('div');
                item.id = list.id + '-' + option.index;
                item.setAttribute('role','option');
                item.setAttribute('aria-selected',String(option.selected));
                item.textContent = option.text;
                item.onmousedown = event => event.preventDefault();
                item.onclick = () => choose(option);
                fragment.append(item);
            }
            list.replaceChildren(fragment);
            if (!list.childElementCount) {
                const empty = document.createElement('div');
                empty.setAttribute('role','option');
                empty.setAttribute('aria-disabled','true');
                empty.textContent = t('No matches');
                list.append(empty);
            }
            list.hidden = false;
            list.scrollTop = 0;
            input.setAttribute('aria-expanded','true');
            list.firstElementChild.scrollIntoView({block:'nearest'});
        }

        input.oninput = () => {
            if (field.value) {
                field.value = '';
                field.dispatchEvent(new Event('change',{bubbles:true}));
            }
            input.setCustomValidity(t('No matches'));
            render();
        };
        input.onfocus = () => {
            input.select();
            render();
        };
        input.onclick = render;
        input.onblur = close;
        input.onkeydown = event => {
            if (event.isComposing) return;
            if (event.key === 'Escape' && !list.hidden) {
                event.preventDefault();
                event.stopPropagation();
                close();
                return;
            }
            if (event.key === 'Enter' && !list.hidden) {
                event.preventDefault();
                list.children[Math.max(active,0)]?.click();
                return;
            }
            if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
            event.preventDefault();
            if (list.hidden) render();
            if (list.firstElementChild.hasAttribute('aria-disabled')) return;
            const length = list.children.length;
            active = event.key === 'ArrowDown' ? (active + 1) % length : active <= 0 ? length - 1 : active - 1;
            const current = list.children[active];
            list.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false');
            current.setAttribute('aria-selected','true');
            input.setAttribute('aria-activedescendant',current.id);
            current.scrollIntoView({block:'nearest'});
        };

        return items => {
            close();
            input.value = '';
            input.setCustomValidity('');
            field.replaceChildren(new Option('—',''));
            const rows = [...items].sort((a,b) => a.name.localeCompare(b.name,getLocale(),{sensitivity:'base',numeric:true}));
            for (const row of rows) field.add(new Option(row.name + ' · ' + row.id,row.key));
        };
    }
    const listMembers = searchable(memberKey);
    const listBoats = searchable(boatKey);

    function populate(members) {
        if (!members.length) {
            status.textContent = empty;
            return;
        }
        listMembers(members);
        memberKey.onchange = () => {
            const selected = members.find(m => m.key === memberKey.value);
            listBoats(selected?.boats || []);
            warning.hidden = !selected || selected.boats.length > 0;
            validate();
        };
        memberKey.onchange();
        category.replaceChildren(new Option(t('Select type…'),''));
        for (const value of DOCUMENT_TYPES) category.add(new Option(t(value),value));
        title.value = file.fileName.replace(/\.[^.]+$/,'');
        form.hidden = false;
    }

    async function perform(action) {
        if (!valid() || busy) return;
        if (action === 'CLOSE') {
            panel.hidden = true;
            find('img').removeAttribute('src');
            return;
        }
        if (action === 'CANCEL') {
            form.hidden = true;
            return;
        }
        const requested = action === 'NEXT' ? page + 1 : action === 'PREV' ? page - 1 : 1;
        if (['NEXT','PREV'].includes(action)) action = 'PREVIEW';
        const args = {action, key, clientId:Number(clientId), page:requested, revision:file.revision || 0};
        busy = true;
        try {
            if (action === 'SAVE') {
                if (!form.reportValidity() || !title.value.trim() || !memberKey.value || !boatKey.value) return;
                Object.assign(args,{memberKey:memberKey.value,boatKey:boatKey.value,name:title.value.trim(),
                    type:category.value,expiry:expiry.value});
                const message = [memberKey,boatKey,category].map(el => el.selectedOptions[0].text);
                message.push(args.name);
                if (expiry.value) message.push(new Date(expiry.value + 'T00:00:00').toLocaleDateString(getLocale()));
                const ok = await confirmSheet({title:add,message:message.join(' · '),action:'confirm',
                    confirmText:t('Confirm'),cancelText:t('Cancel')});
                if (!ok || !valid()) return;
            }
            status.textContent = action === 'SAVE' ? t('Saving…') : t('Loading…');
            if (action === 'SAVE') submit.textContent = status.textContent;
            host.querySelectorAll('button,input,select').forEach(el => el.disabled = true);
            const {data} = await manage(args);
            if (!valid()) return;
            status.textContent = '';
            if (action === 'CHOICES') populate(data.members);
            if (action === 'PREVIEW') {
                if (!['image/png','image/jpeg'].includes(data.mime)) throw Error();
                page = requested;
                pages = data.pages;
                find('img').alt = file.fileName;
                find('img').src = 'data:' + data.mime + ';base64,' + data.content;
                panel.querySelector('span').textContent = page + ' / ' + pages;
                previous.hidden = next.hidden = pages === 1;
                panel.hidden = false;
            }
            if (action === 'DOWNLOAD') {
                const bytes = Uint8Array.from(atob(data.content), c => c.charCodeAt(0));
                const link = document.createElement('a');
                link.href = URL.createObjectURL(new Blob([bytes],{type:data.mime}));
                link.download = data.fileName;
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href),60000);
            }
            if (action === 'SAVE') {
                if (data.documentId !== 'wa_' + key) throw Error();
                form.remove();
                find('[data-file=CHOICES]').remove();
                find('[data-review-file]')?.remove();
                status.textContent = done;
                file.saved = true;
            }
        } catch {
            if (valid()) status.textContent = error;
        } finally {
            if (action === 'SAVE') submit.textContent = add;
            busy = false;
            host.querySelectorAll('button,input,select').forEach(el => el.disabled = false);
            if (action === 'CHOICES' && !form.hidden) form.querySelector('[role=combobox]').focus();
            validate();
            previous.disabled = page <= 1;
            next.disabled = page >= pages;
            previous.setAttribute('aria-label', preview + ' ' + Math.max(1,page-1));
            next.setAttribute('aria-label', preview + ' ' + Math.min(pages,page+1));
        }
    }
    host.querySelectorAll('[data-file]').forEach(el => el.onclick = () => perform(el.dataset.file));
    form.onsubmit = event => {
        event.preventDefault();
        perform('SAVE');
    };
}
