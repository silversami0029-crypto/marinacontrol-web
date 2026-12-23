import {serviceText} from './ServiceNavigation.js';

// Keep the original cleaning submission and retry handling. Move its live controls
// into the unlocked service menu, returning them to the link view when locked.
export function ownerCleaning(element, language) {
    const anchor = document.createComment('boat cleaning');

    const choice = document.createElement('details');
    choice.className = 'general-cleaning';
    const title = document.createElement('summary');
    const name = document.createElement('strong');
    name.textContent = serviceText(language, 'general');
    title.append(name);
    choice.append(title);
    choice.addEventListener('toggle', () => {
        if (combined && choice.open) element.querySelector('[data-guest-add]')?.click();
    });
    const history = document.createElement('div');
    history.className = 'cleaning-history';
    let count = 0;
    let combined = false;
    let list;
    let orderCount = 0;

    function arrange() {
        const heading = element.querySelector('h2');
        const controls = element.querySelector('.guest-service-heading');
        const latest = element.querySelector('[data-guest-list]');
        if (latest) list = latest;
        if (!heading || !list || !controls) return;
        heading.textContent = title.textContent;
        heading.hidden = combined;
        const button = element.querySelector('[data-guest-add]');
        if (button) button.textContent = title.textContent;
        if (combined) {
            controls.hidden = true;
            history.replaceChildren(list);
            list.hidden = !count && orderCount > 0;
            if (element.querySelector('form')) choice.open = true;
        } else {
            controls.hidden = false;
            list.hidden = false;
            element.append(list);
        }
    }

    return {
        update(size) {
            count = size;
            arrange();
        },
        placeForm(parent) {
            if (!combined) element.before(anchor);
            combined = true;
            choice.append(element);
            parent.append(choice);
            return choice;
        },
        placeHistory(parent, orders) {
            orderCount = orders;
            parent.append(history);
            arrange();
        },
        restore() {
            if (!combined) return;
            combined = false;
            anchor.after(element);
            arrange();
        }
    };
}
