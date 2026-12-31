import {showDocumentWork} from './js/screens/DocumentWorkSheet.js';
import {showEquipmentWork} from './js/screens/EquipmentWorkSheet.js';
import {showInventoryWork} from './js/screens/InventoryWorkSheet.js';
import {mountWorkshop} from './js/screens/WorkshopScreen.js';
import {workshopText} from './js/screens/WorkshopLabels.js';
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
        const guide = scroll.querySelector('[data-estimate-guide]');
        verify(guide && guide.querySelectorAll('.help-step').length === 8, 'estimate and approval steps');
        for (const key of ['estimateHow', 'openEstimate', 'draftTitle', 'lineHelp', 'costHelp', 'draftHelp',
            'exampleHelp', 'approvalHow', 'sendHelp', 'decisionHelp', 'revisionHelp', 'invoiceHelp']) {
            const label = workshopText(key);
            verify(label && guide.textContent.includes(label), 'estimate help ' + key);
        }
        verify(guide.textContent.includes('2 × 150 + 80 = 380 AED'), 'estimate example total');
        verify(scroll.scrollWidth <= scroll.clientWidth + 1, 'help fits horizontally');
        const original = scroll.querySelector('.help-step-text');
        for (const line of guide.querySelectorAll('.help-step-text')) {
            verify(helpStyles(line) === helpStyles(original), 'estimate matches job instructions');
        }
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
        if (name === 'staffWork' && ['EQUIPMENT_SETUP','INVENTORY_SETUP'].includes(payload.action)) {
            const key = payload.action.split('_')[0].toLowerCase();
            return {data:{[key]:{name:'Pump',location:'Shark'},crew,items:[]}};
        }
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
            jobs.push({...payload,customerId:1,boatId:7,jobId:payload.requestId,reference:'WS-0001',boatName:'Shark',memberName:'Sarah',createdAt:1810000000000});
            return {data:jobs[0]};
        }
        if (payload.action === 'PLAN') return {data:{items,crew,finance:{financialStatus:'unfinished'}}};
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
    const {showTaskMenu} = await import('./js/screens/TaskMenuSheet.js');
    showTaskMenu({title:'Reference',status:'OPEN'});
    const taskCloseRef = modal.querySelector('#tmView').closest('.sheet').querySelector('[data-sheet-close]');
    const closeAppearance = element => {
        const style = getComputedStyle(element);
        return JSON.stringify(['width','height','backgroundColor','border','borderRadius','color','fontSize','fontWeight','padding','display','placeItems','lineHeight'].map(key => style[key]));
    };
    const expectedClose = closeAppearance(taskCloseRef);
    taskCloseRef.click();
    const workClose = closeAppearance(control('close'));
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
    for (const open of [showEquipmentWork,showInventoryWork]) {
        await open({_docId:'pump',boatId:7});
        verify(control('crew') && closeAppearance(control('close')) === expectedClose,open.name + ' close appearance');
        control('close').click();
        verify(!control('close'),open.name + ' closed');
    }
    const closeDocument = await showDocumentWork({_docId:'doc',boatId:7});
    verify(closeAppearance(control('close')) === expectedClose,'Document close appearance');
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
    verify(find('[data-financial=unfinished]') && !find('[name=invoiceNumber]'),'no premature invoice');
    check(board(),'Workshop scheduled');
    const estimateButton = find('[data-ws=estimate]');
    verify(estimateButton && find('[data-approval]').textContent,'full-job estimate entry');
    const {showYardEstimates} = await import('./js/screens/YardEstimates.js');
    const {yardDialog} = await import('./js/ui/YardDialog.js');
    const oldMock = window.mock;
    let saved;
    const offer = {version:1,id:'WS-0001',updatedAt:Date.now(),versions:[]};
    let sendCount = 0;
    const prices = {recipient:'member@example.org',writable:true,packageName:'WS-0001',boatName:'Shark',customerName:'Sarah',currency:'OMR',estimates:[]};
    window.mock = async (payload,name) => {
        if (name === 'getYardEstimates') return {data:{writable:true,packageName:'Yard',boatName:'Shark',estimates:[]}};
        if (payload.action !== 'ESTIMATE') return oldMock(payload,name);
        verify(payload.clientId === 5 && payload.jobId === first.requestId,'estimate scope');
        const change = payload.change;
        if (!change) return {data:prices};
        if (change.action === 'CREATE') {
            saved = change;
            offer.versions.push({revision:1,status:'DRAFT',content:{...change,totalMinor:1502,costMinor:450}});
            prices.estimates.push(offer);
        } else if (change.action === 'SEND') {
            sendCount++;
            verify(change.recipient === prices.recipient && change.revision === 1,'send scope');
            offer.versions[0].shared = {recipient:prices.recipient,method:'EMAIL',at:Date.now()};
            Object.assign(offer.versions[0],{status:'AWAITING_APPROVAL',issuedAt:Date.now()});
        } else if (change.action === 'SHARE') {
            offer.versions[0].shared = {...change,at:Date.now()};
        } else if (change.action === 'APPROVE') {
            offer.versions[0].status = 'APPROVED';
        }
        return {data:{}};
    };
    estimateButton.click();
    (await waitFor('[data-new-estimate]')).click();
    const draftForm = await waitFor('[data-estimate-form]');
    const yardStyle = document.querySelector('link[href$="css/yard-storage.css"]');
    verify(yardStyle?.sheet?.cssRules.length && !yardStyle.disabled,'Yard stylesheet applied before first draft');
    const unitPicker = draftForm.querySelector('select[data-unit]');
    verify(unitPicker && unitPicker.required && !unitPicker.value &&
        helpStyles(unitPicker) === helpStyles(draftForm.querySelector('[data-kind]')),'Unit matches Category');
    const customUnit = draftForm.querySelector('[data-custom-unit]');
    unitPicker.value = '__other';
    unitPicker.dispatchEvent(new Event('change',{bubbles:true}));
    customUnit.value = '100';
    verify(!customUnit.hidden && !customUnit.checkValidity(),'numeric cost rejected as unit');
    customUnit.value = 'kg';
    verify(customUnit.checkValidity(),'custom measurement');
    unitPicker.value = 'Hours';
    unitPicker.dispatchEvent(new Event('change',{bubbles:true}));
    verify(customUnit.disabled && customUnit.hidden,'standard unit selected');
    const styleKeys = ['[name=title]','[data-kind]','[data-rate]','[name=terms]','[type=submit]'];
    verify(draftForm.elements.customer.value === 'member' && draftForm.elements.currency.value === 'OMR' &&
        draftForm.elements.currency.options.length === 1,'fixed member and currency');
    const input = (selector,value) => {
        const element = draftForm.querySelector(selector);
        element.value = value;
        element.dispatchEvent(new Event('input',{bubbles:true}));
    };
    input('[data-description]','Engine');
    input('[data-quantity]','1.5');
    input('[data-rate]','1.001');
    input('[data-cost]','0.300');
    const rateTotal = new Intl.NumberFormat(getLocale(),{style:'currency',currency:'OMR'}).format(1.502);
    verify(draftForm.querySelector('[data-total]').textContent.includes(rateTotal),'OMR rounded line total');
    const estimateStyles = styleKeys.map(selector => helpStyles(draftForm.querySelector(selector)));
    draftForm.requestSubmit();
    const issue = await waitFor('[data-send]');
    const estimateClose = closeAppearance(modal.querySelector('.ys-sheet [data-close]'));
    const details = modal.querySelector('.ys-sheet [data-estimate-details]');
    verify(workClose === expectedClose && estimateClose === expectedClose && details &&
        details.scrollWidth <= details.clientWidth + 1 && details.querySelectorAll('dd').length === 5 && details.textContent.includes(new Intl.NumberFormat(getLocale(),{style:'currency',currency:'OMR'}).format(0.3)),
        'Task close match and separated estimate fields ' + [workClose === expectedClose,estimateClose === expectedClose,!!details]);
    issue.click();
    verify(saved.lines[0].unit === 'Hours' && saved.lines[0].unitCost === '0.300' && saved.customerName === 'Sarah','unit, private cost and member');
    issue.click();
    await waitFor('[data-copy]');
    verify(sendCount === 1 && !modal.querySelector('[data-share]') && modal.textContent.includes(prices.recipient) &&
        modal.querySelector('[data-decision]'),'single send and automatic sharing');
    const originalClick = HTMLAnchorElement.prototype.click;
    const createUrl = URL.createObjectURL;
    let download;
    let fileName;
    try {
        URL.createObjectURL = blob => {
            download = blob.text();
            return createUrl(blob);
        };
        HTMLAnchorElement.prototype.click = function () {
            fileName = this.download;
        };
        modal.querySelector('[data-copy]').click();
        const copyText = await download;
        verify(fileName === 'WS-0001-r1.txt' && copyText.includes('Sarah') && copyText.includes('Shark') && copyText.includes('WS-0001') &&
            copyText.includes('Engine') && copyText.includes(rateTotal) && !copyText.includes('0.300') &&
            !copyText.includes('0.450'),'member copy excludes costs');
    } finally {
        HTMLAnchorElement.prototype.click = originalClick;
        URL.createObjectURL = createUrl;
    }

    modal.querySelector('.ys-sheet [data-close]').click();
    delete offer.versions[0].shared;
    estimateButton.click();
    const recordShare = await waitFor('[data-share]');
    verify(modal.querySelector('[data-copy]') && !modal.querySelector('[data-decision]'),'legacy issue before share');
    recordShare.click();
    modal.querySelector('form').requestSubmit();
    (await waitFor('[data-decision=APPROVE]')).click();
    const decision = modal.querySelector('form');
    verify(!decision.querySelector('[value=PHONE]') && !decision.checkValidity(),'written decision required');
    decision.elements.notes.value = 'Email 77';
    decision.requestSubmit();
    await waitFor('[data-action=REVISE]');
    modal.querySelector('[data-close]').click();
    let closeYard;
    showYardEstimates({packageId:'yard',dialog:(title,body) => {
        closeYard?.();
        return yardDialog(title,body,{},close => {closeYard = close;});
    }});
    (await waitFor('[data-new-estimate]')).click();
    const yardForm = await waitFor('[data-estimate-form]');
    verify(yardForm.querySelector('input[data-unit]'),'Yard retains unit input');
    verify(closeAppearance(modal.querySelector('.ys-sheet [data-close]')) === expectedClose,'Yard close appearance');
    verify(yardForm.elements.currency.options.length === 7 && !yardForm.querySelector('[data-cost]'),'Yard defaults');
    styleKeys.forEach((selector,index) => verify(estimateStyles[index] === helpStyles(yardForm.querySelector(selector)),'Yard reference ' + selector));
    closeYard();
    const approved = offer.versions[0];
    const example = [
        ['Engine inspection','1','job',100,250,250],
        ['Engine mounts','2','each',300,450,900],
        ['Installation labour','3','hours',70,150,450],
        ['Consumables','1','lot',25,50,50]
    ];
    const lines = example.map(([description,quantity,unit,cost,rate,amount],index) => ({
        description,quantity,unit,unitCost:String(cost),rate:String(rate),amountMinor:amount*100,
        kind:index % 2 ? 'MATERIAL' : 'LABOUR'
    }));
    prices.currency = 'AED';
    offer.versions[0] = {revision:1,status:'DRAFT',content:{
        ...approved.content,lines,currency:'AED',costMinor:93500,totalMinor:165000
    }};
    estimateButton.click();
    await waitFor('[data-send]');
    const aed = new Intl.NumberFormat(getLocale(),{style:'currency',currency:'AED'});
    const rows = modal.querySelectorAll('[data-estimate-details] .ys-estimate-line');
    verify(rows.length === 4 && modal.textContent.includes(aed.format(935)) &&
        modal.textContent.includes(aed.format(1650)),'AED draft costs and selling total');
    rows.forEach((row,index) => {
        const [description,quantity,unit,...amounts] = example[index];
        const values = [quantity,unit,...amounts.map(value => aed.format(value))];
        const fields = [...row.querySelectorAll('dd')];
        verify(row.querySelector('strong').textContent === description && fields.length === values.length &&
            fields.every((field,i) => field.textContent === values[i] && field.previousElementSibling.textContent.trim() &&
                field.scrollWidth <= field.clientWidth + 1),'AED labelled row ' + index);
    });
    modal.querySelector('.ys-sheet [data-close]').click();
    prices.recipient = '';
    estimateButton.click();
    verify((await waitFor('[data-send]')).disabled,'missing email blocks send');
    modal.querySelector('.ys-sheet [data-close]').click();
    prices.recipient = 'member@example.org';
    offer.pending = true;
    offer.retryUntil = 1;
    estimateButton.click();
    verify((await waitFor('[data-send]')).disabled && !modal.querySelector('[data-edit]').disabled,'expired delivery can be revised');
    modal.querySelector('.ys-sheet [data-close]').click();
    delete offer.pending;
    lines[0].unit = '100';
    prices.estimates[0].versions[0].content.lines = lines;
    estimateButton.click();
    (await waitFor('[data-edit]')).click();
    const existingForm = await waitFor('[data-estimate-form]');
    const existingUnits = existingForm.querySelectorAll('select[data-unit]');
    const numeric = existingForm.querySelector('[data-custom-unit]');
    verify(numeric.value === '100' && !numeric.checkValidity() &&
        existingUnits[1].value === 'each' && existingUnits[2].value === 'hours' &&
        existingUnits[3].value === 'lot','existing units and numeric warning');
    existingUnits[0].value = 'Job';
    existingUnits[0].dispatchEvent(new Event('change',{bubbles:true}));
    verify(existingForm.checkValidity() && existingForm.querySelector('[data-total]').textContent.includes(aed.format(935)),
        'corrected unit and private cost');
    modal.querySelector('.ys-sheet [data-close]').click();
    prices.currency = 'OMR';
    offer.versions[0] = approved;
    const previousSubscribe = viewer.subscribe;
    let onSwitch;
    viewer.subscribe = callback => {
        onSwitch = callback;
        return () => { onSwitch = null; };
    };
    estimateButton.click();
    await waitFor('[data-action=REVISE]');
    viewer.activeClientId = 9;
    onSwitch();
    verify(!modal.textContent.includes('Sarah') && !modal.querySelector('.ys-sheet'),'switch clears estimate');
    viewer.activeClientId = 5;
    viewer.subscribe = previousSubscribe;
    window.mock = oldMock;
    await mountWorkshop();
    find('[type=search]').value = 'sarah';
    find('[type=search]').dispatchEvent(new Event('input'));
    find('[data-ref]').click();
    find('[data-ws=back]').click();
    verify(find('[data-scheduled]'),'scheduled dashboard');
    find('[data-ref]').click();
    find('[data-ws=back]').click();
    verify(find('[type=search]').value === 'sarah','retain query');
    let billed;
    window.mock = async (payload,name) => {
        if (payload.action === 'PLAN') return {data:{
            items:items.map(item => ({...item,stage:'COMPLETED'})),crew,revision:1,
            finance:billed ? {financialStatus:'invoiced',invoiceNumber:billed.invoiceNumber} : {financialStatus:'awaiting'},
            pricing:billed ? null : {currency:'AED',totalMinor:140000,lines:[
                {description:'Inspection',quantity:'2',unit:'Job',amountMinor:140000,unitCost:'100'}
            ]}
        }};
        if (payload.action === 'INVOICE') {
            billed = payload;
            return {data:{invoiceNumber:payload.invoiceNumber}};
        }
        return oldMock(payload,name);
    };
    find('[data-ref]').click();
    const billingForm = await waitFor('[data-workshop-billing] form');
    billingForm.closest('details').open = true;
    verify(billingForm.elements.cost0.value === '100' && billingForm.elements.invoiceNumber.required,'cost and invoice fields');
    billingForm.elements.dueDay.value = billingForm.elements.issueDay.value;
    billingForm.requestSubmit();
    const confirmBilling = await waitFor('[data-workshop-billing] dialog .private-main');
    verify(!billed && confirmBilling.closest('dialog').textContent.includes('WS-0001'),'confirm before issuing');
    confirmBilling.click();
    const viewBill = await waitFor('[data-workshop-billing] [data-action=invoice]');
    verify(billed.total === 140000 && billed.currency === 'AED' && billed.jobId === first.requestId &&
        billed.costs[0] === '100' && !find('[name=invoiceNumber]') && !find('[data-add-item]'),'one approved invoice');
    verify(viewBill.clientWidth > 0 && viewBill.scrollWidth <= viewBill.clientWidth + 1,'view invoice clips');
    const estimateRef = find('[data-ws=estimate]');
    const summary = estimateRef.closest('article');
    const billRow = viewBill.closest('.ws-bar');
    verify(summary.contains(viewBill) && billRow && billRow.textContent.includes(billed.invoiceNumber),
        'invoice must sit in the job summary');
    const estimateBox = estimateRef.getBoundingClientRect();
    const invoiceBox = viewBill.getBoundingClientRect();
    verify(Math.abs(invoiceBox.left - estimateBox.left) < 1 && invoiceBox.top - estimateBox.bottom <= 12 &&
        billRow.scrollWidth <= billRow.clientWidth + 1 && (innerWidth < 900 || billRow.offsetHeight <= estimateBox.height + 2),
        'compact invoice alignment');
    for (const prop of [...workshopProperties,'padding','borderRadius','whiteSpace','textAlign']) {
        verify(getComputedStyle(viewBill)[prop] === getComputedStyle(estimateRef)[prop], 'invoice vs estimate ' + prop);
    }
    check(board(),'Workshop billed');
    const previousUrl = location.href;
    const previousDocs = window.reportDocs;
    const previousReport = window.reportUpdate;
    const invoices = await import('./js/screens/InvoiceScreen.js');
    const invoice = {
        clientId:5, customerId:1, boatId:7, boatName:'Shark', clientName:'Sarah', invoiceNumber:billed.invoiceNumber,
        issueDate:Date.now(),dueDate:Date.now(),amount:1400,currency:'AED',status:'PENDING',
        description:'Workshop · WS-0001',workshopJobId:billed.jobId
    };
    window.reportDocs = query => ({docs:query.name === 'invoices' ? [
        {id:'5_1',data:()=>({...invoice,id:1})},
        {id:'5_2',data:()=>({...invoice,id:2,invoiceNumber:'Berth',workshopJobId:null})}
    ] : []});
    const sheetStyle = node => workshopProperties.map(key => getComputedStyle(node)[key]).join('|');
    viewBill.click();
    verify(location.href === previousUrl, 'View invoice must stay on Workshop');
    const closeInvoice = await waitFor('#ivDetailClose');
    const directdetails = closeInvoice.closest('.sheet');
    verify(location.href === previousUrl && !document.querySelector('#ivList') && directdetails.textContent.includes(billed.invoiceNumber) &&
        directdetails.textContent.includes('Shark') && directdetails.textContent.includes('WS-0001') && directdetails.querySelector('#ivPayNow'),
        'direct Workshop invoice');
    const directstyle = sheetStyle(closeInvoice);
    const directfields = directdetails.querySelector('.md-body').textContent;
    closeInvoice.click();
    await new Promise(resolve => setTimeout(resolve,260));
    verify(!directdetails.isConnected && viewBill.isConnected && location.href === previousUrl,'close retains job');
    history.replaceState(null,'','#/invoices?workshop=' + billed.jobId);
    invoices.mountInvoiceScreen();
    const number = await waitFor('#ivList .iv-number');
    verify(number.textContent === billed.invoiceNumber && root.querySelectorAll('.iv-number').length === 1 &&
        find('.iv-description').textContent.includes('WS-0001') && find('.iv-pay-btn'),'Finance linked invoice');
    number.click();
    const financeClose = await waitFor('#ivDetailClose');
    verify(sheetStyle(financeClose) === directstyle && financeClose.closest('.sheet').querySelector('.md-body').textContent === directfields,
        'Finance directdetails and dates match Workshop');
    financeClose.click();
    const {memberRevenue} = await import('./js/screens/MemberRevenue.js');
    const desk = {clientId:5,requests:[],rows:[]};
    const revenue = row => memberRevenue(5,[row],new Map(),desk,()=>true);
    const outstanding = revenue(invoice).summary[1][1];
    const paid = revenue({...invoice,status:'PAID'});
    verify(outstanding !== '—' && paid.summary[0][1] === outstanding && paid.groups[0][1].length === 1,
        'workshop revenue counted once');
    invoices.unmountInvoiceScreen();
    history.replaceState(null,'',previousUrl);
    window.reportDocs = previousDocs;
    window.reportUpdate = previousReport;
    window.mock = oldMock;
    const pending = mountWorkshop();
    verify(find('[role=status]'),'loading');
    viewer.activeClientId = 9;
    await pending;
    verify(!root.textContent,'marina changed');
    return count;
}
