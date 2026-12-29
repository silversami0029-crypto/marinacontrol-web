import { getLocale as uiLocale } from '../i18n.js';
import { italianUI as itUI } from '../i18n.js';
import {currencyDigits,decimalProduct} from '../util/BillingCurrency.js';
import {workshopText as ws} from './WorkshopLabels.js';

function unitField(unit, workshop) {
    if (!workshop) {
        return `<input data-unit maxlength="30" required value="${esc(unit || itUI('hours'))}">`;
    }
    const keys = ['Job','Each','Hours','Lot'];
    const custom = unit && !keys.some(key => key.toLowerCase() === unit.toLowerCase());
    const options = keys.map(key => {
        const selected = key.toLowerCase() === unit.toLowerCase();
        return `<option value="${esc(selected ? unit : key)}" ${selected ? 'selected' : ''}>${esc(ws(key))}</option>`;
    });
    return `<select data-unit required>
        <option value="">${esc(ws('chooseUnit'))}</option>
        ${options.join('')}
        <option value="__other" ${custom ? 'selected' : ''}>${esc(ws('otherUnit'))}</option>
    </select>`;
}

function bindCustomUnit(row, unit) {
    const picker = row.querySelector('[data-unit]');
    const label = document.createElement('label');
    label.textContent = ws('unitHint');
    const input = document.createElement('input');
    input.dataset.customUnit = '';
    input.maxLength = 30;
    input.required = true;
    input.pattern = '.*\\p{L}.*';
    input.value = picker.value === '__other' ? unit : '';
    label.append(input);
    picker.parentElement.after(label);
    function update() {
        const hidden = picker.value !== '__other';
        label.hidden = hidden;
        label.style.display = hidden ? 'none' : '';
        input.hidden = hidden;
        input.disabled = hidden;
    }
    picker.addEventListener('change', update);
    update();
}
import {db} from '../firebase.js';
import {collection,query,where,getDocsFromServer} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {store} from '../store.js';
import {app} from '../firebase.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const currencies=['GBP','EUR','USD','CAD','AUD','NZD','CHF'];
const money=(n,c)=>new Intl.NumberFormat(uiLocale(),{style:'currency',currency:c}).format(n/10**currencyDigits(c));
const latest=e=>e.versions.at(-1),status=s=>itUI({DRAFT:'Draft',AWAITING_APPROVAL:'Awaiting approval',APPROVED:'Approved',DECLINED:'Declined'}[s]||s);
const date=x=>x?new Date(x).toLocaleString(uiLocale()):'';
export function showYardEstimates({packageId,dialog,workshop}){
 const heading = workshop ? ws('estimate') : itUI('Work package estimates');
 const methods = () => `<option value="EMAIL">${itUI('Email')}</option><option value="SIGNED_DOCUMENT">${itUI('Signed document')}</option><option value="WHATSAPP">WhatsApp</option>`;
 const clientId=Number(store.activeClientId),uid=store.authUser?.uid;let sheet=null,data=null,loading=false;
 const active=()=>Number(store.activeClientId)===clientId&&store.authUser?.uid===uid;
 const manager=()=>['admin','manager'].includes(store.activeRole)&&data?.writable;
 const call=async(name,args)=>{if(!active())throw Error('The marina or session changed. Reopen estimates.');if(workshop)return workshop(name==='getYardEstimates'?null:args);const r=await httpsCallable(getFunctions(app,'us-central1'),name)({clientId,packageId,...args});if(!active())throw Error('The marina or session changed. Reopen estimates.');return r.data;};
    function workshopLines(content) {
        const field = (label, value) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
        const price = value => money(Number(value) * 10 ** currencyDigits(content.currency), content.currency);
        return `<div data-estimate-details>${content.lines.map(line => `
            <div class="ys-estimate-line">
                <strong>${esc(line.description)}</strong> · ${itUI(line.kind === 'LABOUR' ? 'Labour' : 'Material')}
                <dl>
                    ${field(itUI('Quantity'), line.quantity)}
                    ${field(itUI('Unit'), line.unit)}
                    ${field(ws('unitCost'), price(line.unitCost || 0))}
                    ${field(itUI('Rate'), price(line.rate))}
                    ${field(itUI('Amount'), money(line.amountMinor, content.currency))}
                </dl>
            </div>`).join('')}</div>`;
    }
 const view=v=>`<p><strong>${esc(v.content.title)}</strong> · ${esc(itUI(status(v.status)))} ${itUI("· revision")} ${v.revision}</p><p>${itUI("Customer:")} ${esc(v.content.customerName)}${v.content.validUntil?itUI(' · valid until ')+esc(v.content.validUntil):''}</p>${workshop ? workshopLines(v.content) : `<div style="overflow-x:auto"><table style="width:100%;text-align:left"><thead><tr><th>${itUI("Work / material")}</th><th>${itUI("Quantity")}</th><th>${itUI("Rate")}</th><th>${itUI("Amount")}</th></tr></thead><tbody>${v.content.lines.map(l=>`<tr><td>${esc(l.description)}<br><small>${esc(l.kind==='LABOUR'?itUI('Labour'):itUI('Material'))}</small></td><td>${esc(l.quantity)} ${esc(l.unit)}</td><td>${esc(money(Number(l.rate)*10**currencyDigits(v.content.currency),v.content.currency))}</td><td>${esc(money(l.amountMinor,v.content.currency))}</td></tr>`).join('')}</tbody></table></div>`}<p><strong>${itUI("Total excluding tax:")} ${esc(money(v.content.totalMinor,v.content.currency))}</strong></p><p style="white-space:pre-wrap">${esc(v.content.terms)}</p>${workshop ? `<p class="ys-note">${ws('costs')} · ${esc(money(v.content.costMinor,v.content.currency))}</p>` : ''}${v.shared ? `<p class="ys-note">${ws('recipient')} · ${esc(v.shared.recipient)} · ${esc(v.shared.method)} · ${esc(v.shared.sharedOn || date(v.shared.at))}</p>` : ''}${v.issuedAt?`<p class="ys-note">${itUI("Marked awaiting approval:")} ${esc(date(v.issuedAt))}</p>`:''}${v.decision?`<p>${itUI("Customer")} ${v.status==='APPROVED'?itUI('approval'):itUI('decline')} ${itUI("recorded:")} ${esc(v.decision.name)} · ${esc(itUI(v.decision.method.replaceAll('_',' ')))} · ${esc(v.decision.date)}</p><p style="white-space:pre-wrap">${esc(v.decision.notes)}</p><p class="ys-note">${itUI("Recorded by staff account")} ${esc(v.decision.recordedBy)} ${itUI("at")} ${esc(date(v.decision.recordedAt))}.</p>`:''}`;
 async function load(){if(loading)return;loading=true;sheet=dialog(heading,`<p role="status">${itUI("Loading estimates…")}</p>`);const loadingSheet=sheet;try{data=await call('getYardEstimates',{});if(!loadingSheet.isConnected||!active())return;show();}catch(e){if(loadingSheet.isConnected){loadingSheet.querySelector('.ys-sheet-body').innerHTML=`<p class="ys-error" role="alert"></p><button data-reload>${itUI("Retry")}</button>`;loadingSheet.querySelector('.ys-error').textContent=e.message;loadingSheet.querySelector('[data-reload]').onclick=()=>{loading=false;load();};}}finally{loading=false;}}
    function sendControl(estimate) {
        const expired = estimate.pending && Date.now() >= estimate.retryUntil;
        const hint = data.recipient ? ws('sendHint') + ' ' + data.recipient : ws('missingMail');
        return `<p class="ys-note" data-send-info role="status">${esc(expired ? ws('expiredSend') : estimate.pending ? ws('uncertain') + ' ' + data.recipient : hint)}</p>
            <button type="button" class="mc-button mc-button--primary" data-send ${data.recipient && !expired ? '' : 'disabled'}>
                ${ws('send')}
            </button>`;
    }
 function show(){
  if(!active())return;sheet=dialog(heading,`<p><strong>${esc(data.boatName)}</strong> · ${esc(data.packageName)}</p><p class="ys-note">${workshop ? ws('fullScope') : itUI("Estimates exclude tax and are not invoices. Customer approval is recorded by staff; no email or customer link is sent. Approval does not change task status or launch readiness.")}</p>${data.truncated?`<p class="ys-notice">${itUI("Estimate history exceeds the loading limit.")}</p>`:''}${manager() && (!workshop || !data.estimates.length)?`<button data-new-estimate>${itUI("Create estimate")}</button>`:''}<p class="ys-form-error" role="status"></p>${data.estimates.sort((a,b)=>b.updatedAt-a.updatedAt).map(e=>{const v=latest(e);return `<article style="border-top:1px solid #536171;margin-top:16px;padding-top:12px">${view(v)}<p class="ys-note">${itUI("Reference:")} ${esc(e.id)} ${itUI("· updated")} ${esc(date(e.updatedAt))}</p>${manager()?`<div class="ys-actions">${v.status==='DRAFT'?`<button data-edit="${esc(e.id)}">${itUI("Edit draft")}</button>${workshop ? sendControl(e) : `<button data-action="ISSUE" data-id="${esc(e.id)}">${itUI("Mark awaiting approval")}</button>`}`:`<button data-action="REVISE" data-id="${esc(e.id)}">${itUI("Create revision")}</button>`}${workshop && v.issuedAt ? '<button class="mc-button mc-button--secondary" data-copy>' + ws('copy') + '</button>' : ''}${workshop && v.status==='AWAITING_APPROVAL' && !v.shared ? '<button class="mc-button mc-button--secondary" data-share>' + ws('share') + '</button>' : ''}${v.status==='AWAITING_APPROVAL' && (!workshop || v.shared)?`<button data-decision="APPROVE" data-id="${esc(e.id)}">${itUI("Record approval")}</button><button data-decision="DECLINE" data-id="${esc(e.id)}">${itUI("Record decline")}</button>`:''}</div>`:''}${e.versions.length>1?`<details><summary>${itUI("Previous revisions (")}${e.versions.length-1})</summary>${e.versions.slice(0,-1).reverse().map(view).join('<hr>')}</details>`:''}</article>`;}).join('')||`<p>${workshop ? '' : itUI("No estimates for this package.")}</p>`}`);
  if (workshop && data.estimates.length) {
      const estimate = data.estimates[0];
      const version = latest(estimate);
      const send = sheet.querySelector('[data-send]');
      if (send) {
          const currentSheet = sheet;
          const editButton = sheet.querySelector('[data-edit]');
          if (estimate.pending) editButton.disabled = Date.now() < estimate.retryUntil;
          send.onclick = async () => {
              if (send.disabled || !manager() || !active()) return;
              send.disabled = true;
              editButton.disabled = true;
              send.textContent = ws('sending');
              try {
                  await call('changeYardEstimate',{
                      ...base(estimate,'SEND'),recipient:data.recipient,revision:version.revision
                  });
                  if (currentSheet.isConnected && active()) await load();
              } catch (error) {
                  if (!currentSheet.isConnected || !active()) return;
                  currentSheet.querySelector('[data-send-info]').textContent = ws('uncertain') + ' ' + data.recipient;
                  send.textContent = ws('send');
                  send.disabled = false;
                  editButton.disabled = !!estimate.pending || error.code === 'functions/unavailable';
              }
          };
      }
      const share = sheet.querySelector('[data-share]');
      const copy = sheet.querySelector('[data-copy]');
      if (share) share.onclick = () => {
          sheet = dialog(ws('share'),`<form>
              <label>${ws('recipient')}<input name="recipient" required maxlength="200" value="${esc(data.customerName)}"></label>
              <label>${ws('sharedOn')}<input name="sharedOn" required type="date" min="${new Date(version.issuedAt).toISOString().slice(0,10)}" max="${new Date().toISOString().slice(0,10)}" value="${new Date().toISOString().slice(0,10)}"></label>
              <label>${itUI('Method')}<select name="channel">${methods()}</select></label>
              <p role="status" class="ys-form-error"></p>
              <button class="mc-button mc-button--primary" type="submit">${ws('share')}</button>
          </form>`);
          const form = sheet.querySelector('form');
          bind(form,() => ({...base(estimate,'SHARE'),recipient:form.elements.recipient.value,
              sharedOn:form.elements.sharedOn.value,method:form.elements.channel.value}));
      };
      if (copy) copy.onclick = () => {
          if (!active()) return;
          const c = version.content;
          const rows = c.lines.map(line => [
              line.description,line.quantity,line.unit,'×',line.rate,c.currency,'=',money(line.amountMinor,c.currency)
          ].join(' '));
          const body = [
              ws('estimate') + ' · ' + data.packageName + ' · r' + version.revision,
              c.title,c.customerName,data.boatName,date(version.issuedAt),
              c.validUntil ? itUI('Valid until (optional, UTC)') + ' ' + c.validUntil : '',
              '',...rows,'',itUI('Total excluding tax:') + ' ' + money(c.totalMinor,c.currency),c.terms
          ].join('\n');
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
          link.download = data.packageName + '-r' + version.revision + '.txt';
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href),10000);
      };
  }
  sheet.querySelector('[data-new-estimate]')?.addEventListener('click',()=>edit());
  sheet.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(data.estimates.find(e=>e.id===b.dataset.edit)));
  sheet.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>confirm(data.estimates.find(e=>e.id===b.dataset.id),b.dataset.action));
  sheet.querySelectorAll('[data-decision]').forEach(b=>b.onclick=()=>decision(data.estimates.find(e=>e.id===b.dataset.id),b.dataset.decision));
 }
 function bind(form,build){let pending=null,busy=false;const error=form.querySelector('.ys-form-error'),submit=form.querySelector('[type=submit]'),original=submit.textContent;form.onsubmit=async ev=>{ev.preventDefault();if(busy||!active()||!manager())return;try{pending=pending||{...build(),commandId:crypto.randomUUID()};busy=true;form.querySelectorAll('input,select,textarea,button').forEach(n=>n.disabled=true);submit.textContent=itUI('Saving…');error.textContent=itUI('Saving…');await call('changeYardEstimate',pending);if(!form.isConnected)return;pending=null;await load();}catch(e){if(!form.isConnected)return;const uncertain=!!pending&&(['functions/unavailable','functions/deadline-exceeded','functions/internal','unavailable','deadline-exceeded','internal'].includes(e.code)||!e.code);if(uncertain){error.textContent=itUI('Save result uncertain. Retry sends the same request; do not create another copy. ')+e.message;submit.disabled=false;submit.textContent=itUI('Retry same save');}else{pending=null;form.querySelectorAll('input,select,textarea,button').forEach(n=>n.disabled=false);submit.textContent=original;error.textContent=e.message;}}finally{busy=false;}};}
 function base(e,action){return {action,estimateId:e.id,expectedVersion:e.version};}
 function confirm(e,action){const v=latest(e);sheet=dialog(action==='ISSUE'?itUI('Mark awaiting approval'):itUI('Create revised estimate'),`${view(v)}<p>${action==='ISSUE'?itUI('This locks this revision’s prices. Send or discuss it with the customer separately; nothing is sent automatically.'):itUI('The previous revision and its decision stay in history. The new revision starts as a draft and has no customer approval.')}</p><form><p class="ys-form-error" role="status"></p><button type="submit">${action==='ISSUE'?itUI('Confirm awaiting approval'):itUI('Create draft revision')}</button></form>`);bind(sheet.querySelector('form'),()=>base(e,action));}
 function decision(e,action){const v=latest(e),approving=action==='APPROVE';sheet=dialog(approving?itUI('Record approval'):itUI('Record decline'),`<p><strong>${esc(v.content.title)}</strong> · r${v.revision} · ${esc(money(v.content.totalMinor,v.content.currency))}</p><form><label>${approving?itUI('Approved by'):itUI('Declined by')}<input name="customer" maxlength="160" required value="${esc(v.content.customerName)}"></label><label>${itUI("Method")}<select name="method"><option value="EMAIL">${itUI("Email")}</option><option value="PHONE">${itUI("Phone")}</option><option value="SIGNED_DOCUMENT">${itUI("Signed document")}</option><option value="IN_PERSON">${itUI("In person")}</option></select></label><details><summary>${itUI("Details (optional)")}</summary><label>${itUI("Decision date (UTC)")}<input name="date" type="date" required value="${new Date().toISOString().slice(0,10)}"></label><label>${itUI("Notes / reference")}<textarea name="notes" maxlength="1000"></textarea></label></details><p class="ys-form-error" role="status"></p><button type="submit">${approving?itUI('Record approval'):itUI('Record decline')}</button></form>`);const f=sheet.querySelector('form');
 if (workshop) {
     f.elements.method.innerHTML = methods();
     f.querySelector('details').open = true;
     f.querySelector('summary').textContent = ws('evidence');
     f.elements.notes.required = true;
     f.elements.notes.parentElement.firstChild.textContent = ws('evidence');
 }
 bind(f,()=>({...base(e,action),name:f.elements.customer.value,method:f.elements.method.value,date:f.elements.date.value,notes:f.elements.notes.value}));}

 async function edit(e){
  sheet=dialog(e?itUI('Edit estimate draft'):itUI('Create estimate'),`<p role="status" style="display:flex;align-items:center;gap:12px"><span class="spinner-ring" style="width:20px;height:20px;flex-shrink:0" aria-hidden="true"></span>${itUI("Loading customers…")}</p>`);const loadingSheet=sheet;let customers;
  if (workshop) customers = [{docId:'member',name:data.customerName}];
  else try{const snap=await getDocsFromServer(query(collection(db,'customers'),where('clientId','==',clientId)));if(!active()||!loadingSheet.isConnected)return;customers=snap.docs.map(d=>({docId:d.id,name:String(d.data().name||'').trim(),email:String(d.data().email||'')})).filter(c=>c.name).sort((a,b)=>a.name.localeCompare(b.name));}
  catch(err){if(active()&&loadingSheet.isConnected){const host=loadingSheet.querySelector('.ys-sheet-body');host.innerHTML=`<p class="ys-error" role="alert"></p><button type="button" data-retry-customers>${itUI("Retry")}</button>`;host.querySelector('.ys-error').textContent=itUI('Could not load this marina’s customers. ')+err.message;host.querySelector('[data-retry-customers]').onclick=()=>edit(e);}return;}
  const v=e?latest(e):null,c=v?.content||{title:(workshop ? ws('estimate') : 'Estimate')+' · '+data.packageName,customerName:data.customerName || '',currency:data.currency || 'GBP',validUntil:'',terms:'',lines:[]},matches=customers.filter(r=>r.name===c.customerName),savedOnly=!!c.customerName&&matches.length!==1;

  sheet=dialog(e?itUI('Edit estimate draft'):itUI('Create estimate'),`<p><strong>${esc(data.boatName)}</strong> · ${esc(data.packageName)}</p><form data-estimate-form><label>${itUI("Estimate title")}<input name="title" maxlength="120" required value="${esc(c.title)}"></label><label>${itUI("Customer")}<select name="customer" required><option value="">${itUI("Select customer")}</option>${savedOnly?`<option value="__saved" selected>${esc(c.customerName)} ${itUI("· saved estimate name")}</option>`:''}${customers.map(r=>`<option value="${esc(r.docId)}" ${matches.length===1&&matches[0].docId===r.docId?'selected':''}>${esc(r.name)}${r.email?' · '+esc(r.email):''}</option>`).join('')}</select></label>${!customers.length?`<p class="ys-note">${itUI("No customers found for this marina. Add one in Customers, then reopen this form.")}</p>`:''}<label>${itUI("Currency")}<select name="currency">${(workshop ? [data.currency] : currencies).map(x=>`<option ${c.currency===x?'selected':''}>${x}</option>`).join('')}</select></label><label>${itUI("Valid until (optional, UTC)")}<input type="date" name="validUntil" value="${esc(c.validUntil)}"></label><div data-lines></div><button type="button" data-add-line>${itUI("Add line")}</button><p data-total role="status"></p><p class="ys-note">${workshop ? ws("fullScope") : itUI("All amounts exclude tax. Quantity × rate is rounded to the nearest cent per line. This estimate is linked to the package but does not alter or automatically price its maintenance tasks.")}</p><label>${itUI("Scope / terms / exclusions")}<textarea name="terms" maxlength="1500">${esc(c.terms)}</textarea></label><p class="ys-form-error" role="status"></p><button type="submit">${itUI("Save draft")}</button></form>`);
  const f=sheet.querySelector('form'),host=f.querySelector('[data-lines]');
  if (workshop) {
      f.elements.customer.options[0].remove();
      f.elements.customer.value = 'member';
  }
  const lines=()=>[...host.children].map(el=>({...(workshop ? {unitCost:el.querySelector('[data-cost]').value} : {}),kind:el.querySelector('[data-kind]').value,description:el.querySelector('[data-description]').value,quantity:el.querySelector('[data-quantity]').value,unit:el.querySelector('[data-custom-unit]:enabled, input[data-unit]')?.value ?? el.querySelector('[data-unit]').value,rate:el.querySelector('[data-rate]').value}));
  const total = () => {
      const currency = f.elements.currency.value;
      const amounts = lines();
      const sum = key => amounts.reduce((value,line) => {
          const product = decimalProduct([line.quantity,key === 'unitCost' ? line.unitCost || '0' : line.rate],currency);
          return value + Number(product.replace('.',''));
      },0);
      const output = f.querySelector('[data-total]');
      try {
          output.textContent = itUI('Total excluding tax: ') + money(sum('rate'),currency);
          if (workshop) output.textContent += ' · ' + ws('costs') + ': ' + money(sum('unitCost'),currency);
      } catch {
          output.textContent = itUI('Enter quantities and rates to calculate the total.');
      }
  };
  const row=(l={})=>{if(host.children.length>=50)return;const el=document.createElement('fieldset');el.style.minWidth='0';el.innerHTML=`<legend>${itUI("Estimate line")}</legend><label>${itUI("Category")}<select data-kind><option value="LABOUR">${itUI("Labour")}</option><option value="MATERIAL" ${l.kind==='MATERIAL'?'selected':''}>${itUI("Material")}</option></select></label><label>${itUI("Description")}<input data-description maxlength="200" required value="${esc(l.description||'')}"></label><label>${itUI("Quantity")}<input data-quantity type="number" step="0.01" min="0.01" max="1000000" required value="${esc(l.quantity||'1')}"></label><label>${itUI("Unit")}${unitField(l.unit || '', workshop)}</label><label>${itUI("Rate excluding tax")}<input data-rate type="number" step="${10 ** -currencyDigits(c.currency)}" min="0" max="1000000" required value="${esc(l.rate||'0')}"></label>${workshop ? `<label>${ws('unitCost')}<input data-cost type="number" step="${10 ** -currencyDigits(c.currency)}" min="0" max="1000000" value="${esc(l.unitCost || '')}"></label>` : ''}<button type="button" data-remove-line>${itUI("Remove line")}</button>`;if (workshop) bindCustomUnit(el,l.unit || '');
    el.querySelector('[data-remove-line]').onclick=()=>{el.remove();total();};host.append(el);};
  (c.lines.length?c.lines:[{}]).forEach(row);f.querySelector('[data-add-line]').onclick=()=>{row();total();};f.oninput=total;f.onchange=total;total();
  bind(f,()=>{if(!host.children.length)throw Error('Add at least one estimate line.');if(!f.elements.customer.value)throw Error('Select a customer.');return {...(e?base(e,'SAVE'):{action:'CREATE',estimateId:crypto.randomUUID()}),title:f.elements.title.value,customerName:f.elements.customer.value==='__saved'?c.customerName:customers.find(r=>r.docId===f.elements.customer.value)?.name||'',currency:f.elements.currency.value,validUntil:f.elements.validUntil.value,terms:f.elements.terms.value,lines:lines()};});
 }
 load();
}
