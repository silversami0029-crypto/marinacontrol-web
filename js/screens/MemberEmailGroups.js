import { t } from '../i18n.js';

export function emailRecipients(members, selected) {
  const distinct = new Map();
  for (const member of members) {
    const email = member.email.trim();
    if (selected.has(member._docId) && /^[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+$/.test(email)) {
      distinct.set(email.toLowerCase(), email);
    }
  }
  return [...distinct.values()];
}

export function openMemberEmailGroups({ members, visible, storageKey, isCurrent }) {
  if (document.getElementById('memberEmailGroups')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'memberEmailGroups';
  dialog.className = 'member-email-groups';
  dialog.innerHTML = `
    <h2 id="memberEmailTitle"></h2>
    <label><span data-label="Saved groups"></span><select data-groups></select></label>
    <div class="member-email-group-actions">
      <label><span data-label="Group name"></span><input data-name maxlength="80"></label>
      <button type="button" data-save data-label="Save group"></button>
    </div>
    <button type="button" data-select data-label="Select filtered members"></button>
    <fieldset><legend data-label="Recipients"></legend><div data-members></div></fieldset>
    <output data-count></output>
    <label><span data-label="Subject"></span><input data-subject></label>
    <label><span data-label="Message"></span><textarea data-body rows="4"></textarea></label>
    <div class="member-email-group-actions">
      <button type="button" data-compose data-label="Open email draft"></button>
      <button type="button" data-copy data-label="Copy BCC addresses"></button>
      <button type="button" data-close data-label="Close"></button>
    </div>
    <p role="status" data-result></p>`;
  dialog.setAttribute('aria-labelledby', 'memberEmailTitle');
  const find = selector => dialog.querySelector(selector);
  find('h2').textContent = t('Email members');
  for (const element of dialog.querySelectorAll('[data-label]')) element.textContent = t(element.dataset.label);

  let groups = [];
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) groups = stored.filter(group =>
      typeof group?.name === 'string' && Array.isArray(group.ids));
  } catch {
    find('[data-result]').textContent = t('Saved groups are unavailable in this browser.');
  }

  const selected = new Set();
  const checks = new Map();
  const usable = members.filter(member => emailRecipients([member], new Set([member._docId])).length);
  for (const member of usable) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.addEventListener('change', () => {
      if (input.checked) selected.add(member._docId);
      else selected.delete(member._docId);
      refresh();
    });
    label.append(input, document.createTextNode(` ${member.name} · ${member.email}`));
    find('[data-members]').append(label);
    checks.set(member._docId, input);
  }

  function refresh() {
    const count = emailRecipients(usable, selected).length;
    find('[data-count]').textContent = `${t('Recipients')} · ${count}`;
    find('[data-compose]').disabled = find('[data-copy]').disabled = !count;
  }

  function select(ids) {
    selected.clear();
    const included = new Set(ids);
    for (const [id, input] of checks) {
      input.checked = included.has(id);
      if (input.checked) selected.add(id);
    }
    refresh();
  }

  const groupPicker = find('[data-groups]');
  function refreshGroups(value = '') {
    groupPicker.replaceChildren(new Option(t('Choose group'), ''));
    groups.forEach((group, index) => groupPicker.add(new Option(group.name, String(index))));
    groupPicker.value = value;
  }

  groupPicker.addEventListener('change', () => {
    const group = groups[groupPicker.value];
    find('[data-name]').value = group?.name ?? '';
    select(group?.ids ?? []);
  });
  find('[data-select]').onclick = () => select(visible.map(member => member._docId));
  find('[data-save]').onclick = () => {
    if (!isCurrent()) return dialog.close();
    const name = find('[data-name]').value.trim();
    if (!name || !selected.size) {
      find('[data-result]').textContent = t('Enter a group name and select recipients.');
      return;
    }
    const next = groups.filter(group => group.name.toLowerCase() !== name.toLowerCase());
    next.push({ name, ids: [...selected] });
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      groups = next;
      refreshGroups(String(next.length - 1));
      find('[data-result]').textContent = t('Group saved in this browser.');
    } catch {
      find('[data-result]').textContent = t('Could not save group in this browser.');
    }
  };
  find('[data-compose]').onclick = () => {
    if (!isCurrent()) return dialog.close();
    const addresses = emailRecipients(usable, selected).map(encodeURIComponent).join(',');
    const subject = encodeURIComponent(find('[data-subject]').value);
    const body = encodeURIComponent(find('[data-body]').value);
    const bulk = addresses.includes(',');
    const url = `mailto:${bulk ? '' : addresses}?subject=${subject}&body=${body}${bulk ? '&bcc=' + addresses : ''}`;
    if (url.length > 1800) {
      find('[data-result]').textContent = t('This draft is too long. Copy the BCC addresses and compose it in your email app.');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.click();
  };
  find('[data-copy]').onclick = async () => {
    if (!isCurrent()) return dialog.close();
    try {
      await navigator.clipboard.writeText(emailRecipients(usable, selected).join(', '));
      find('[data-result]').textContent = t('BCC addresses copied.');
    } catch {
      find('[data-result]').textContent = t('Could not copy the addresses.');
    }
  };
  find('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  refreshGroups();
  select([]);
  document.body.append(dialog);
  dialog.showModal();
}
