import { confirmSheet } from '../ui/confirm.js';
import { expandRows } from '../ui/expandRows.js';
import { parseExportedEmail } from '../util/EmailImport.js';
import { store } from '../store.js';
import { db } from '../firebase.js';
import { t, getLocale } from '../i18n.js';
import { memberOperationsTranslations } from '../i18n-member-operations.js';
import { esc } from '../utils.js';
import { collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const channels = { phone: 'Phone call', email: 'Email', whatsapp: 'WhatsApp' };
const directions = { incoming: 'Incoming', outgoing: 'Outgoing' };
const options = labels => Object.entries(labels).map(([value, label]) =>
  `<option value="${value}">${esc(t(label))}</option>`).join('');

// Existing imports store the subject at the start of the reviewed summary.
const subjectLabels = new Set(['Subject', ...Object.values(memberOperationsTranslations)
  .map(labels => labels.Subject).filter(Boolean)]);

function emailRowTitle(summary) {
  const firstLine = String(summary || '').trim().split(/\r?\n/, 1)[0];
  const colon = firstLine.indexOf(':');
  const heading = colon >= 0 && (subjectLabels.has(firstLine.slice(0, colon).trim()) ||
    firstLine.slice(0, colon).trim() === t('Subject'))
    ? firstLine.slice(colon + 1).trim()
    : firstLine;
  if (heading.length > 120) return heading.slice(0, 119).trimEnd() + '…';
  return heading || t('Email');
}

export function mountClientCommunicationHistory(root, customer, boats) {
  const clientId = Number(store.activeClientId);
  const uid = store.authUser?.uid;
  if (!root || !uid || !customer._docId || Number(customer.clientId) !== clientId
      || !['admin', 'manager'].includes(store.activeRole)) return;

  const customerRef = doc(db, 'customers', customer._docId);
  const history = collection(customerRef, 'communications');
  const route = location.hash;
  const current = () => root.isConnected && store.authUser?.uid === uid
    && Number(store.activeClientId) === clientId && location.hash === route
    && ['admin', 'manager'].includes(store.activeRole);
  root.className = 'c360-card';
  root.innerHTML = `
    <div class="c360-card-title c360-card-title-accent">${esc(t('Communication History'))}</div>
    <button type="button" class="c360-action" data-log>${esc(t('Log communication'))}</button>
    <div class="c360-email-drop" data-email-drop>
      <span>${esc(t('Drop an email here (.eml)'))}</span>
      <button type="button" class="c360-action" data-email-browse>${esc(t('Choose email file'))}</button>
      <input type="file" accept=".eml,message/rfc822" data-email-file hidden>
    </div>
    <p role="status" data-email-status hidden></p>
    <form hidden>
      <label class="add-label">${esc(t('Channel'))}
        <select class="add-input add-select" name="channel" required>${options(channels)}</select>
      </label>
      <label class="add-label">${esc(t('Direction'))}
        <select class="add-input add-select" name="direction" required>${options(directions)}</select>
      </label>
      <label class="add-label">${esc(t('Date and time'))}
        <input class="add-input" type="datetime-local" name="occurredAt" required>
      </label>
      <label class="add-label">${esc(t('Vessel (optional)'))}
        <select class="add-input add-select" name="boat">
          <option value="">${esc(t('None'))}</option>
          ${boats.map((boat, index) => `<option value="${index}">${esc(boat.name)}</option>`).join('')}
        </select>
      </label>
      <label class="add-label">${esc(t('Summary'))}
        <textarea class="add-input" name="summary" rows="3" maxlength="2000" required></textarea>
      </label>
      <div class="c360-actions">
        <button type="submit" class="c360-action">${esc(t('Save'))}</button>
        <button type="button" class="c360-action" data-cancel>${esc(t('Cancel'))}</button>
      </div>
      <p role="alert" data-save-error hidden></p>
    </form>
    <label class="add-label">${esc(t('Filter latest 50 communications'))}
      <select class="add-input add-select" data-filter>
        <option value="">${esc(t('All'))}</option>${options(channels)}
      </select>
    </label>
    <p role="status" aria-live="polite" data-status></p>
    <div data-entries></div>`;

  const form = root.querySelector('form');
  const log = root.querySelector('[data-log]');
  const drop = root.querySelector('[data-email-drop]');
  const browse = root.querySelector('[data-email-browse]');
  const fileInput = root.querySelector('[data-email-file]');
  const emailStatus = root.querySelector('[data-email-status]');
  const filter = root.querySelector('[data-filter]');
  const save = form.querySelector('[type=submit]');
  const cancel = form.querySelector('[data-cancel]');
  const error = form.querySelector('[data-save-error]');
  const status = root.querySelector('[data-status]');
  const entries = root.querySelector('[data-entries]');
  let saving = false;
  let pendingId;
  let importing = false;
  let replacementId = null;
  let pickingReplacementId = null;
  let removing = false;
  let loadVersion = 0;

  const setStatus = key => { status.textContent = t(key); };
  const localDateTime = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 16);
  const showImportStatus = key => {
    emailStatus.textContent = key ? t(key) : '';
    emailStatus.hidden = !key;
  };
  function openForm(replaceId = null) {
    showImportStatus('');
    form.reset();
    replacementId = replaceId;
    pendingId = replaceId || doc(history).id;
    form.elements.channel.disabled = Boolean(replaceId);
    form.elements.boat.closest('label').hidden = Boolean(replaceId);
    error.hidden = true;
    form.hidden = false;
    log.hidden = drop.hidden = true;
  }
  log.onclick = () => {
    if (importing || removing || !current()) return;
    openForm();
    form.elements.occurredAt.value = localDateTime(new Date());
    form.elements.channel.focus();
  };

  async function importEmail(files, replaceId = null) {
    if (!current() || importing || removing || !form.hidden) return;
    const file = files[0];
    if (files.length !== 1 || !file?.name.toLowerCase().endsWith('.eml')) {
      showImportStatus('Choose one exported .eml email file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showImportStatus('Choose an email file smaller than 5 MB.');
      return;
    }
    importing = browse.disabled = log.disabled = true;
    try {
      const email = parseExportedEmail(await file.text(), html => {
        const template = document.createElement('template');
        template.innerHTML = html;
        template.content.querySelectorAll('script,style,head,noscript,template').forEach(node => node.remove());
        template.content.querySelectorAll('br,p,div,li,tr').forEach(node => node.after('\n'));
        return template.content.textContent;
      });
      if (!current()) return;
      const details = [
        ['Subject', email.subject], ['From', email.from], ['To', email.to],
        ['Cc', email.cc], ['Bcc', email.bcc]
      ].filter(([, value]) => value).map(([label, value]) => `${t(label)}: ${value}`).join('\n');
      const summary = [details, email.body].filter(Boolean).join('\n\n');
      openForm(replaceId);
      form.elements.channel.value = 'email';
      const memberEmail = String(customer.email || '').trim().toLowerCase();
      const sender = /<([^<>]+)>/.exec(email.from)?.[1] || email.from;
      form.elements.direction.value = memberEmail && sender.trim().toLowerCase() === memberEmail
        ? 'incoming' : 'outgoing';
      form.elements.occurredAt.value = Number.isFinite(email.occurredAt)
        ? localDateTime(new Date(email.occurredAt)) : '';
      form.elements.summary.value = summary.slice(0, 2000);
      showImportStatus(summary.length > 2000
        ? 'Email shortened to 2,000 characters. Review before saving.'
        : 'Review the imported email before saving.');
      form.elements.summary.focus();
    } catch {
      if (current()) showImportStatus('Could not read this email file.');
    } finally {
      importing = browse.disabled = log.disabled = false;
    }
  }

  browse.onclick = () => {
    pickingReplacementId = null;
    fileInput.click();
  };
  fileInput.onchange = () => {
    const replaceId = pickingReplacementId;
    pickingReplacementId = null;
    if (fileInput.files.length) importEmail([...fileInput.files], replaceId);
    fileInput.value = '';
  };
  drop.ondragover = event => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    drop.classList.add('is-dragging');
  };
  drop.ondragleave = event => {
    if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging');
  };
  drop.ondrop = event => {
    event.preventDefault();
    drop.classList.remove('is-dragging');
    importEmail([...event.dataTransfer.files]);
  };
  cancel.onclick = () => {
    form.hidden = true;
    log.hidden = drop.hidden = false;
    replacementId = null;
    showImportStatus('');
    log.focus();
  };

  entries.onclick = async event => {
    const action = event.target.closest('[data-replace-email], [data-remove-email]');
    if (!action || !current() || importing || removing || !form.hidden) return;
    if (action.dataset.replaceEmail) {
      pickingReplacementId = action.dataset.replaceEmail;
      fileInput.click();
      return;
    }

    removing = true;
    try {
      const confirmed = await confirmSheet({
        title: t('Remove email?'),
        message: t('Remove this entry from the member’s Communication History?'),
        confirmText: t('Remove email'),
        cancelText: t('Cancel')
      });
      if (!confirmed || !current()) return;
      const entryRef = doc(history, action.dataset.removeEmail);
      await runTransaction(db, async transaction => {
        if (!current()) throw new Error('Session changed');
        const entry = await transaction.get(entryRef);
        if (!current()) throw new Error('Session changed');
        if (entry.exists() && entry.data().channel === 'email') transaction.delete(entryRef);
      });
      if (current()) await load('Email removed.');
    } catch (error) {
      if (current()) showImportStatus(error.code === 'permission-denied'
        ? 'Your account does not have permission to remove this email.'
        : 'Could not remove the email. Please try again.');
    } finally {
      removing = false;
    }
  };

  async function load(message = '') {
    const version = ++loadVersion;
    const channel = filter.value;
    entries.replaceChildren();
    setStatus(message || 'Loading...');
    try {
      const snapshot = await getDocs(query(history,
        orderBy('occurredAt', 'desc'), limit(50)));
      if (!current() || version !== loadVersion) return;
      const dateFormat = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
      const records = snapshot.docs
        .map(record => ({id: record.id, entry: record.data()}))
        .filter(({entry}) => !channel || entry.channel === channel)
        .sort((a, b) => {
            const byOccurrence = Number(b.entry.occurredAt) - Number(a.entry.occurredAt);
            if (byOccurrence) return byOccurrence;

            // Filing and dismissal share the original WhatsApp receipt time.
            const recordedAt = value => value?.toMillis?.() ?? (Number(value) || 0);
            return recordedAt(b.entry.createdAt) - recordedAt(a.entry.createdAt);
        });
      entries.innerHTML = expandRows(records.map(record => {
        const entry = record.entry;
        const date = Number(entry.occurredAt);
        const label = [t(channels[entry.channel] || 'Communication History'),
          t(directions[entry.direction] || ''), Number.isFinite(date) ? dateFormat.format(date) : '',
          entry.authorName, entry.boatName].filter(Boolean).map(esc).join(' · ');
        if (entry.channel === 'email') {
          return `<details class="c360-email-entry">
            <summary>
              <strong>${esc(emailRowTitle(entry.summary))}</strong>
              <span class="c360-email-entry-meta">${label}</span>
            </summary>
            <div class="c360-email-entry-body">${esc(entry.summary)}</div>
            <div class="c360-email-entry-actions">
              <button type="button" class="c360-action" data-replace-email="${esc(record.id)}">${esc(t('Replace email'))}</button>
              <button type="button" class="c360-action" data-remove-email="${esc(record.id)}">${esc(t('Remove email'))}</button>
            </div>
          </details>`;
        }
        return `<div class="c360-line" style="overflow-wrap:anywhere;margin-top:10px;">
          <strong>${label}</strong><div style="white-space:pre-wrap;">${esc(entry.summary)}</div>
        </div>`;
      }));
      setStatus(message || (!records.length ? 'No communications logged.' : ''));
    } catch {
      if (current() && version === loadVersion) {
        setStatus('Could not load communication history.');
      }
    }
  }

  filter.onchange = () => load();
  form.onsubmit = async event => {
    event.preventDefault();
    if (saving || !current()) return;
    const fields = new FormData(form);
    const summary = String(fields.get('summary') || '').trim();
    const replacing = Boolean(replacementId);
    const channel = replacing ? 'email' : fields.get('channel');
    const direction = fields.get('direction');
    const occurredAt = new Date(fields.get('occurredAt')).getTime();
    if (!summary || summary.length > 2000 || !Object.hasOwn(channels, channel)
        || !Object.hasOwn(directions, direction) || !Number.isFinite(occurredAt)) {
      error.textContent = t('Enter a summary and a valid date and time.');
      error.hidden = false;
      return;
    }
    const boatIndex = fields.get('boat');
    const boat = boatIndex === '' ? null : boats[Number(boatIndex)];
    const entryRef = doc(history, pendingId);
    saving = save.disabled = cancel.disabled = true;
    error.hidden = true;
    try {
      await runTransaction(db, async transaction => {
        if (!current()) throw new Error('Session changed');
        const existing = await transaction.get(entryRef);
        if (!current()) throw new Error('Session changed');
        const fields = { channel, direction, occurredAt, summary };
        if (replacing) {
          if (existing.data()?.channel !== 'email') throw new Error('Email no longer exists');
          transaction.update(entryRef, fields);
          return;
        }
        if (existing.exists()) return;
        transaction.set(entryRef, {
          ...fields, authorUid: uid,
          authorName: String(store.userProfile?.name || '').slice(0, 200),
          boatId: Number(boat?.id || 0),
          boatName: String(boat?.name || '').slice(0, 200),
          createdAt: serverTimestamp()
        });
      });
      if (!current()) return;
      cancel.onclick();
      if (!replacing) filter.value = '';
      await load(replacing ? 'Email replaced.' : 'Communication saved.');
    } catch (saveError) {
      if (current()) {
        error.textContent = t(replacing && saveError.code === 'permission-denied'
          ? 'Your account does not have permission to replace this email.'
          : 'Could not save the communication. Please try again.');
        error.hidden = false;
      }
    } finally {
      saving = save.disabled = cancel.disabled = false;
    }
  };

  load();
}
