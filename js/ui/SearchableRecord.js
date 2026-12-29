import {getLocale, t} from '../i18n.js';

export function searchable(field) {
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
