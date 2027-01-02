import {safetyRepairOwners} from '../util/SafetyRepairOwners.js';
import {workOwner, repairStatusLabel} from '../util/WorkOwner.js';
import {store} from '../store.js';
import {getLanguage, getLocale, t} from '../i18n.js';
import {safetyAvailability} from '../util/SafetyAvailability.js';
import {safetyLabel as L, safetyStateLabel, safetyError} from './SafetyAvailabilityLabels.js';
import {stageLabel, canManageWork, workEscape as esc} from '../util/StaffWorkApi.js';
import {wireBookingDatePicker} from '../ui/BookingDatePicker.js';
export function showSafetyAvailability(item) {
  const uid = store.authUser?.uid, clientId = Number(store.activeClientId);
  const current = () => uid && store.authUser?.uid === uid && Number(store.activeClientId) === clientId && Number(item.clientId) === clientId && !store.marinaSwitching;
  if (!current() || !item._docId) return;
  const backdrop = document.createElement('div'), sheet = document.createElement('div');
  backdrop.className = 'sheet-backdrop is-open';
  sheet.className = 'sheet safety-availability-sheet is-open';
  sheet.dir = getLanguage() === 'ar' ? 'rtl' : 'ltr';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', L('Fault / repair'));
  sheet.innerHTML = `<div class="sheet-title">${esc(L('Fault / repair'))}</div><div class="md-body" data-sa-body></div><p role="status" class="sa-status" data-sa-status></p><div class="sa-actions"><button class="dash-filter" data-sa-close>${esc(L('Close'))}</button></div>`;
  let data, busy = false, closed = false, calendar;
  const body = sheet.querySelector('[data-sa-body]'), status = sheet.querySelector('[data-sa-status]');
  const origin = document.activeElement;
  const unsubscribe = store.subscribe(() => { if (!current()) close(); });
  function close() {
    if (closed) return;
    closed = true;
    calendar?.close();
    unsubscribe();
    document.removeEventListener('keydown', keydown);
    backdrop.remove();
    sheet.remove();
    if (origin?.isConnected) origin.focus();
  }
  function keydown(event) {
    if (!sheet.contains(document.activeElement) || document.getElementById('modalRoot')?.lastElementChild !== sheet) return;
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const fields = [...sheet.querySelectorAll('button,input,textarea')].filter(el => !el.disabled && el.type !== 'hidden');
    if (event.shiftKey && document.activeElement === fields[0]) {event.preventDefault(); fields.at(-1)?.focus();}
    else if (!event.shiftKey && document.activeElement === fields.at(-1)) {event.preventDefault(); fields[0]?.focus();}
  }
  const reference = {safetyId: item._docId, expectedBoatId: Number(item.boatId)};
  async function request(action, values = {}) {
    if (closed || !current()) throw Error('Workspace changed. Reopen the safety item.');
    const result = await safetyAvailability(action, {...reference, ...values});
    if (closed || !current()) throw Error('Workspace changed. Reopen the safety item.');
    return result;
  }
  const button = (label, action, disabled = false) => `<button type="button" class="dash-filter" data-sa-action="${action}"${disabled ? ' disabled' : ''}>${esc(L(label))}</button>`;
  async function perform(fn, control) {
    if (busy || closed || !current()) return;
    busy = true;
    const fields = [...body.querySelectorAll('button,input,textarea')].map(el => [el, el.disabled]);
    const text = control?.textContent;
    fields.forEach(([el]) => {el.disabled = true;});
    if (control) control.textContent = L('Updating…');
    status.textContent = '';
    try {await fn();}
    catch (error) {if (!closed && current()) {console.error('[safety availability]', error.code, error.message); status.textContent = safetyError(error);}}
    finally {
      busy = false;
      if (!closed) {
        fields.forEach(([el, disabled]) => {if (el.isConnected) el.disabled = disabled;});
        if (control?.isConnected) control.textContent = text;
      }
    }
  }
    async function refresh(changed = false) {
        if (changed) document.getElementById('sfAvailabilityRefresh')?.click();
        const detail = await request('DETAIL');
        const owners = await safetyRepairOwners([{
            ...detail.state,
            safetyId: item._docId,
            boatId: Number(item.boatId)
        }]);
        if (closed || !current()) return;
        data = {...detail, repairOwner: owners.get(item._docId)};
        render();
    }
  function render() {
    calendar?.close();
    calendar = null;
    const state = data.state, manage = canManageWork(), out = state.availability === 'OUT_OF_SERVICE';
    body.innerHTML = `<h3>${esc(data.item.title)}</h3><p class="sa-badge${out ? ' sa-out' : ''}">${esc(safetyStateLabel(state.availability))}</p>
      ${out && manage ? workOwner(data.repairOwner) : ''}
      ${out && manage && data.repairStage ? `<div>${esc(repairStatusLabel())}: ${esc(t(stageLabel(data.repairStage)))}</div>` : ''}
      <p class="sa-hint">${esc(L('Expiry dates do not confirm working condition.'))}</p>
      ${state.fault ? `<h4>${esc(L('Fault details'))}</h4><p class="sa-note">${esc(state.fault)}</p>` : ''}
      ${out ? `<p class="sa-hint">${esc(L('Completing repair work does not return this item to service. A manager must verify and release it.'))}</p>` : ''}
      ${out && data.repairStage === 'COMPLETED' ? `<p>${esc(L('Repair approved; manager verification required.'))}</p>` : ''}
      <div class="sa-actions">${button('Refresh', 'refresh')}${manage && !out ? button('Report fault / take out of service', 'REPORT') : ''}${manage && state.availability === 'NOT_ASSESSED' ? button('Verify in service', 'VERIFY') : ''}
      ${manage && state.taskDocId ? button(data.workId ? 'View repair work' : 'Assign repair', 'work') : ''}
      ${manage && out ? button('Return to service', 'RELEASE', data.repairStage !== 'COMPLETED') + (data.repairStage === 'COMPLETED' ? button('Request further repair', 'FOLLOW_UP') : '') : ''}</div>
      <h4>${esc(L('History'))}</h4>${data.events.length ? data.events.map(event => `<div class="sa-event"><strong>${esc(L({INITIAL_VERIFICATION: 'Initial verification', FAULT_REPORTED: 'Fault reported', FURTHER_REPAIR: 'Further repair', RETURN_TO_SERVICE: 'Returned to service'}[event.action] || event.action))}</strong><p class="sa-note">${esc(event.note)}</p><small>${esc(new Date(event.createdAt).toLocaleString(getLocale()))}</small></div>`).join('') : `<p>${esc(L('No fault history.'))}</p>`}`;
    body.querySelectorAll('[data-sa-action]').forEach(control => {control.onclick = () => action(control);});
  }
  function action(control) {
    const action = control.dataset.saAction;
    if (action === 'refresh') return perform(refresh, control);
    if (action === 'work') return perform(async () => {
      const {openStaffWorkDetail, openStaffWorkAssign} = await import('./StaffWorkScreen.js');
      if (closed || !current()) return;
      const changed = () => {if (!closed && current()) perform(() => refresh(true));};
      if (data.workId) await openStaffWorkDetail(data.workId, changed);
      else if (canManageWork()) await openStaffWorkAssign({kind: 'tasks', sourceDocId: data.state.taskDocId, title: data.item.title}, changed);
    }, control);
    form(action);
  }
  function form(action) {
    if (busy || !canManageWork()) return;
    calendar?.close();
    const release = action === 'RELEASE' || action === 'VERIFY', operationId = crypto.randomUUID();
    body.innerHTML = `<h3>${esc(L(action === 'VERIFY' ? 'Verify in service' : release ? 'Return to service' : action === 'FOLLOW_UP' ? 'Request further repair' : 'Report fault / take out of service'))}</h3><p>${esc(data.item.title)}</p><form><label>${esc(L(release ? 'Verification note' : 'Fault details'))}<textarea name="note" maxlength="3000" rows="4" required></textarea></label>${release ? `<label class="sa-check"><input type="checkbox" name="verified" required><span>${esc(L('I have checked the equipment and applicable expiry or inspection requirements.'))}</span></label>` : `<label>${esc(L('Due date — optional'))}<input type="date" name="dueDate"></label>`}<div class="sa-actions">${button('Cancel', 'cancel')}<button type="submit" class="dash-filter">${esc(L('Save'))}</button></div></form>`;
    const formElement = body.querySelector('form');
    if (!release) calendar = wireBookingDatePicker(formElement.elements.dueDate, {label: L('Due date — optional'), locale: getLocale()});
    body.querySelector('[data-sa-action="cancel"]').onclick = () => {if (!busy) {status.textContent = ''; render();}};
    formElement.onsubmit = event => {
      event.preventDefault();
      if (!formElement.reportValidity()) return;
      const note = formElement.elements.note.value, dueDate = formElement.elements.dueDate?.value || '', verified = formElement.elements.verified?.checked === true;
      perform(async () => {
        await request(action, {operationId, revision: data.state.revision, note, dueDate, verified, repairLabel: L('Safety repair')});
        await refresh(true);
      }, formElement.querySelector('[type="submit"]'));
    };
  }
  const style = document.createElement('style');
  style.textContent = '.safety-availability-sheet .sa-actions{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.safety-availability-sheet .dash-filter{width:auto;min-height:40px;margin:0;padding:9px 15px;border-radius:22px}.safety-availability-sheet .sa-badge{display:inline-block;padding:5px 12px;border-radius:16px;background:#303b46}.safety-availability-sheet .sa-out{background:#51272b;color:#ffb5ad}.safety-availability-sheet .sa-note{white-space:pre-wrap;overflow-wrap:anywhere}.safety-availability-sheet .sa-hint{color:#b9c4cf;font-size:14px}.safety-availability-sheet .sa-status{white-space:pre-wrap;color:#ffb5ad;min-height:24px;padding:0 16px}.safety-availability-sheet .sa-event{padding:12px 0;border-top:1px solid #34414c}.safety-availability-sheet label{display:block;margin:12px 0}.safety-availability-sheet textarea{box-sizing:border-box;width:100%;padding:12px;margin-top:6px;background:#161b22;color:#f5f7f9;border:1px solid #576777;border-radius:10px;font:inherit}.safety-availability-sheet .sa-check{display:flex;align-items:flex-start;gap:10px}';
  sheet.prepend(style);
  backdrop.onclick = close;
  sheet.querySelector('[data-sa-close]').onclick = close;
  document.getElementById('modalRoot').append(backdrop, sheet);
  document.addEventListener('keydown', keydown);
  sheet.querySelector('[data-sa-close]').focus();
  body.textContent = L('Loading…');
  perform(refresh).then(() => {if (!data && !closed) {body.innerHTML = button('Refresh', 'refresh'); body.querySelector('button').onclick = event => perform(refresh, event.currentTarget);}});
}
