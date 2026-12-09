import { collection, doc, getDoc, getDocs, query, where }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';
import { t } from '../i18n.js';

export async function showStaffBookingMember(root, { bookingId, clientId, current, close, showContacts = false }) {
  const value = root.querySelector('[data-member-value]');
  value.textContent = t('Loading...');
  const visible = () => root.isConnected && current();
  try {
    const booking = (await getDoc(doc(db, 'berth_bookings', bookingId))).data();
    if (!visible()) return;
    if (!booking || Number(booking.clientId) !== clientId) throw new Error('Booking unavailable');
    const id = Number(booking.customerId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      value.textContent = t('No member linked');
      return;
    }
    const customers = await getDocs(query(collection(db, 'customers'),
      where('clientId', '==', clientId), where('id', '==', id)));
    if (!visible()) return;
    const member = customers.size === 1 ? customers.docs[0].data() : null;
    if (!member?.name) {
      value.textContent = t('Linked member unavailable');
      return;
    }
    const link = document.createElement('a');
    link.href = `#/client-360?customerId=${id}`;
    link.textContent = member.name;
    link.style.color = 'var(--color-water-blue, #2196F3)';
    link.setAttribute('aria-label', t('Open member record: {name}', { name: member.name }));
    link.addEventListener('click', event => {
      if (!visible()) event.preventDefault();
      close();
    });
    value.replaceChildren(link);

    if (showContacts) {
      const contacts = root.querySelector('[data-member-contacts]');
      contacts.replaceChildren();
      for (const [key, field] of [['Phone', 'phone'], ['Email', 'email']]) {
        const contact = String(member[field] || '').trim();
        if (!contact) continue;
        const row = document.createElement('div');
        row.className = 'bkr-detail-row';
        const label = document.createElement('span');
        label.textContent = t(key);
        const detail = document.createElement('b');
        detail.dir = 'auto';
        detail.style.overflowWrap = 'anywhere';
        detail.textContent = contact;
        row.append(label, detail);
        contacts.append(row);
      }
    }
  } catch (error) {
    console.error('[staff booking member]', error);
    if (visible()) value.textContent = t('Could not load booking member.');
  }
}
