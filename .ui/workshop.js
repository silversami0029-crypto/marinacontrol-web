import {showDocumentWork} from './js/screens/DocumentWorkSheet.js';
import {mountWorkshop} from './js/screens/WorkshopScreen.js';
import {getLocale,t} from './js/i18n.js';
import {backControl} from './checklist-back.js';

export async function checkWorkshop({viewer,root,waitFor,check,filterFile,workshopProperties,pickerStyles,
    helpStyles,bookingStyles,helpParts,bookingHelpStyles,modal}) {
    let count = 0;
    function verify(result, message) {
        if (!result) throw Error('Workshop ' + message);
        count++;
    }
    const find = selector => root.querySelector(selector);
    const board = () => find('.workshop');
    function checkHelp(total) {
        const pill = find('.bkr-pill');
        const icon = find('.bkr-icon-btn');
        verify(pill && icon && pill.nextElementSibling === icon && icon.getAttribute('aria-label'),'pill and adjacent help');
        if (total !== null) verify(pill.textContent.includes(String(total)),'job count');
        [pill,icon,icon.querySelector('svg')].forEach((element,index) =>
            verify(helpStyles(element) === bookingStyles[index],'Booking Requests header style ' + index));
        icon.click();
        const dialog = modal.querySelector('.help-dialog');
        verify(dialog && dialog.querySelectorAll('.help-step').length >= 5,'numbered help');
        helpParts.forEach((selector,index) => verify(helpStyles(dialog.querySelector(selector)) === bookingHelpStyles[index],selector));
        const scroll = dialog.querySelector('.help-scroll');
        const footer = dialog.querySelector('.help-gotit');
        const before = footer.getBoundingClientRect().top;
        scroll.scrollTop = scroll.scrollHeight;
        verify(footer.getBoundingClientRect().top === before,'fixed help action');
        footer.click();
        verify(!dialog.classList.contains('is-open'),'close help');
        modal.replaceChildren();
    }
    const jobs = [];
    const items = [];
    const crew = [];
    let assignment;
    let enabled = false;
    let first;
    let attempts = 0;
    viewer.activeClientId = 5;
    viewer.authUser = {uid:'demo'};
    viewer.activeRole = 'staff';
    viewer.marinaSwitching = false;
    viewer.activeMarina = {id:5};
    await mountWorkshop();
    verify(!root.textContent,'staff locked');
    viewer.activeRole = 'admin';
    window.mock = async () => {throw Error('offline');};
    await mountWorkshop();
    verify(find('[role=alert]') && find('[data-ws=refresh]'),'failed load retry');
    window.mock = async (payload,name) => {
        if (name === 'staffWork' && payload.action === 'DOCUMENT_SETUP') {
            return {data:{document:{name:'Certificate',location:'Shark'},crew,items:[]}};
        }
        verify(payload.clientId === 5 && name === 'workshop','scoped endpoint');
        if (payload.action === 'SET') enabled = payload.enabled;
        if (payload.action === 'CHOICES') return {data:{members:[
            {key:'none',name:'Leon',id:4,boats:[]},
            {key:'m',name:'Sarah',id:33,boats:[{key:'b',id:7,name:'Shark'}]}
        ]}};
        if (payload.action === 'CREATE') {
            attempts++;
            if (!first) {
                first = payload;
                throw Error('timeout');
            }
            verify(first.requestId === payload.requestId && payload.boatKey === 'b' && payload.memberKey === 'm','retry identity');
            jobs.push({...payload,jobId:payload.requestId,reference:'WS-0001',boatName:'Shark',memberName:'Sarah',createdAt:1810000000000});
            return {data:jobs[0]};
        }
        if (payload.action === 'PLAN') return {data:{items,crew}};
        if (payload.action === 'ASSIGN') {
            verify(payload.jobId === first.requestId && payload.crewKey === 'c','assignment scope');
            verify(payload.priority === 'HIGH','priority chosen');
            if (!assignment) {
                assignment = payload;
                throw Error('offline');
            }
            verify(JSON.stringify(payload) === JSON.stringify(assignment),'retry unchanged');
            items.push({...payload,assigneeName:'Alex',stage:'ASSIGNED'});
            return {data:{workId:'work'}};
        }
        return {data:{enabled,version:Number(enabled),jobs}};
    };
    find('[data-ws=refresh]').click();
    await waitFor('[data-ws=enable]');
    checkHelp(null);
    find('[data-ws=enable]').click();
    await waitFor('[data-ws=new]');
    verify(!find('[data-ref]') && find('[data-ws=disable]'),'enabled empty');
    checkHelp(0);
    check(board(),'Workshop empty');
    viewer.activeRole = 'manager';
    await mountWorkshop();
    verify(!find('[data-ws=disable]'),'manager cannot change settings');
    find('[data-ws=new]').click();
    await waitFor('.workshop form');
    const form = find('form');
    const save = find('[type=submit]');
    const [member,boat] = form.querySelectorAll('[role=combobox]');
    verify(save.disabled,'empty save');
    for (const field of [member,boat]) {
        workshopProperties.forEach((property,index) => verify(getComputedStyle(field)[property] === pickerStyles[index],
            'picker ' + property));
    }
    filterFile(member,'leon').firstElementChild.click();
    verify(find('[data-hint]').textContent && save.disabled,'unlinked member');
    filterFile(member,'sara').firstElementChild.click();
    filterFile(boat,'shar').firstElementChild.click();
    form.elements.category.value = 'Engineering';
    form.elements.location.value = 'afloat';
    form.elements.description.value = 'Engine check <em>sample</em>';
    form.elements.description.dispatchEvent(new Event('input',{bubbles:true}));
    verify(!save.disabled,'ready');
    checkHelp(null);
    verify(form.elements.description.value.includes('Engine check') && !save.disabled,'preserve draft');
    check(board(),'Workshop intake');
    save.click();
    save.click();
    verify(save.disabled && find('fieldset').disabled,'pending');
    await new Promise(resolve => setTimeout(resolve,10));
    verify(attempts === 1 && find('[role=alert]').textContent && !save.disabled,'lost response');
    save.click();
    const link = await waitFor('[data-ref="WS-0001"]');
    verify(attempts === 2 && !find('em') && link.textContent.includes('Shark'),'one safe job');
    check(board(),'Workshop jobs');
    checkHelp(1);
    const search = find('[type=search]');
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    verify(!find('[data-ref]'),'no match');
    search.value = 'sarah';
    search.dispatchEvent(new Event('input'));
    find('[data-ref]').click();
    const when = new Date(1810000000000).toLocaleString(getLocale(),{dateStyle:'medium',timeStyle:'short'});
    verify(find('article').textContent.includes(when) && find('article').textContent.includes('Engine check'),'dated job card');
    const back = find('[data-ws=back]');
    verify(back?.nextElementSibling === find('.bkr-pill') && !back.textContent.trim() &&
        back.getAttribute('aria-label') === t('Back') && back.querySelector('polyline'),'leading back chevron');
    const reference = document.createElement('div');
    reference.className = 'eq-header-row';
    reference.innerHTML = backControl;
    root.append(reference);
    const original = reference.firstElementChild;
    for (const element of [back,back.querySelector('svg')]) {
        const expected = element === back ? original : original.querySelector('svg');
        verify(helpStyles(element) === helpStyles(expected) && element.getBoundingClientRect().width === expected.getBoundingClientRect().width &&
            element.getBoundingClientRect().height === expected.getBoundingClientRect().height,'Checklists chevron styles');
    }
    verify(back.querySelector('svg').isEqualNode(original.querySelector('svg')),'Checklists chevron artwork');
    reference.remove();
    checkHelp(null);
    verify(find('[data-plan]'),'job work items missing');
    await waitFor('[data-no-crew]');
    verify(!find('[data-add-item]'),'no linked staff');
    crew.push({key:'legacy',name:'Alex',id:7});
    back.click();
    find('[data-ref]').click();
    (await waitFor('[data-add-item]')).click();
    const control = key => modal.querySelector('[data-ew-' + key + ']');
    await waitFor('[data-ew-crew]');
    const legacy = control('crew').options[1];
    verify(legacy.value === 'legacy' && !legacy.disabled,'previous linked-only PLAN response');
    control('close').click();
    crew.pop();
    crew.push(...['Sam','Duty Technician','Blue','Test'].map(name => ({name,docId:name,linked:false})));
    find('[data-ws=back]').click();
    find('[data-ref]').click();
    (await waitFor('[data-add-item]')).click();
    await waitFor('[data-ew-crew]');
    verify([...control('crew').options].slice(1).every(option => option.disabled),'all unlinked');
    control('close').click();
    crew.push({docId:'c',name:'Alex',linked:true});
    find('[data-ws=back]').click();
    find('[data-ref]').click();
    const closeDocument = await showDocumentWork({_docId:'doc',boatId:7});
    const parts = ['title','instructions','crew','due','priority','save'];
    const styles = parts.map(key => helpStyles(control(key)));
    const crewStyles = workshopProperties.map(property => getComputedStyle(control('crew'))[property]);
    const options = control('crew').innerHTML;
    closeDocument();
    (await waitFor('[data-add-item]')).click();
    await waitFor('[data-ew-crew]');
    const submit = control('save');
    const technician = control('crew');
    workshopProperties.forEach((property,index) => verify(getComputedStyle(technician)[property] === crewStyles[index],
        'document crew ' + property));
    verify(technician.options.length === 6 && technician.innerHTML === options,'document crew names and link states');
    verify([...technician.options].slice(1).filter(option => !option.disabled).length === 1,'one linked crew');
    parts.forEach((key,index) => verify(helpStyles(control(key)) === styles[index],'document sheet ' + key));
    verify(submit.disabled,'blank item');
    const title = control('title');
    title.value = 'Inspect mounts';
    technician.value = 'c';
    control('priority').value = 'HIGH';
    control('instructions').value = 'Check bolts';
    control('start').value = '2027-01-02';
    control('due').value = '2027-01-01';
    title.dispatchEvent(new Event('input',{bubbles:true}));
    verify(submit.disabled,'reversed schedule');
    control('due').value = '2027-01-03';
    title.dispatchEvent(new Event('input',{bubbles:true}));
    verify(!submit.disabled,'valid schedule');
    check(board(),'Workshop assignment');
    submit.click();
    verify(submit.disabled && title.matches(':disabled'),'pending work');
    await new Promise(resolve => setTimeout(resolve,10));
    verify(assignment && !submit.disabled && title.matches(':disabled'),'safe retry');
    submit.click();
    const item = await waitFor('[data-work-item]');
    const day = new Date(2027,0,2).toLocaleDateString(getLocale(),{dateStyle:'medium'});
    verify(items.length === 1 && item.textContent.includes(day) && item.textContent.includes('Alex') &&
        item.textContent.includes('Inspect mounts') && item.textContent.includes('Check bolts'),'scheduled details');
    verify(helpStyles(item.querySelector('.ws-description')) === helpStyles(find('article .ws-description')),'instructions style');
    check(board(),'Workshop scheduled');
    find('[data-ws=back]').click();
    verify(find('[data-scheduled]'),'scheduled dashboard');
    find('[data-ref]').click();
    find('[data-ws=back]').click();
    verify(find('[type=search]').value === 'sarah','retain query');
    const pending = mountWorkshop();
    verify(find('[role=status]'),'loading');
    viewer.activeClientId = 9;
    await pending;
    verify(!root.textContent,'marina changed');
    return count;
}
