import { collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, where }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';
import { store } from '../store.js';
import { t } from '../i18n.js';
import { showAssignCustomerSheet } from '../components/AssignCustomerSheet.js';

export async function mountBookingRequestMember(root, request) {
  if (!root) return;
  const clientId = Number(store.activeClientId);
  const uid = store.authUser?.uid;
  const route = location.hash;
  const current = () => root.isConnected && location.hash === route
    && store.authUser?.uid === uid && Number(store.activeClientId) === clientId;
  const canEdit = () => current() && ['admin', 'manager'].includes(store.activeRole);
  const ref = doc(db, 'berth_bookings', request.approvedBookingDocId || request.approvedBookingUuid);
  const label = root.querySelector('b');
  const button = root.querySelector('button');
  const status = root.querySelector('[role="status"]');
  const local = data => data && Number(data.clientId) === clientId;
  const availableMember = data => local(data) && !data.removedAt && Number(data.isActive) !== 0;
  const byId = async (name, id) => {
    const result = await getDocs(query(collection(db, name),
      where('clientId', '==', clientId), where('id', '==', Number(id))));
    return result.size === 1 ? result.docs[0] : null;
  };
  const isBooking = booking => local(booking)
    && (!request.approvedBookingUuid || (booking.bookingUuid || ref.id) === request.approvedBookingUuid);
  const linked = record => Number(record.customerId) > 0;
  const canLinkBooking = booking => ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT']
    .includes(String(booking.status || '').trim().toUpperCase());
  const action = (text, callback, values) => {
    button.textContent = t(text, values);
    button.hidden = false;
    button.onclick = callback;
  };

  async function run(callback) {
    if (!canEdit() || button.disabled) return;
    status.textContent = '';
    button.disabled = true;
    try { await callback(); }
    catch (error) {
      console.error('[booking member]', error);
      if (current()) status.textContent = t('Could not update the member link. Reopen the booking and try again.');
    } finally { button.disabled = false; }
  }

  async function load() {
    button.hidden = true;
    label.textContent = t('Loading...');
    try {
      const booking = (await getDoc(ref)).data();
      if (!current()) return;
      if (!isBooking(booking)) {
        label.textContent = t('Booking unavailable');
        return;
      }
      if (linked(booking)) {
        const customer = await byId('customers', booking.customerId);
        const member = customer?.data();
        if (current()) {
          const name = member?.name || t('Linked member unavailable');
          label.textContent = member && !availableMember(member) ? `${name} · ${t('Deleted member')}` : name;
        }
        return;
      }

      label.textContent = t('No member linked');
      const boat = Number(booking.boatId) > 0 ? await byId('boats', booking.boatId) : null;
      if (!current()) return;
      if (!boat) {
        label.textContent = t('Booking vessel unavailable');
        return;
      }
      if (!linked(boat.data())) {
        label.textContent = t('No member assigned to this vessel');
        if (canEdit() && canLinkBooking(booking)) action('Assign member to vessel', () => run(async () => {
          const members = await getDocs(query(collection(db, 'customers'), where('clientId', '==', clientId)));
          if (!canEdit()) return;
          showAssignCustomerSheet({
            boat: boat.data(),
            customers: members.docs.map(item => item.data())
              .filter(item => availableMember(item) && Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0)
              .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
            onAssign: id => run(async () => {
              const customer = await byId('customers', id);
              if (!customer) throw new Error('Customer unavailable');
              await saveLink(boat.ref, customer.ref, true);
              if (current()) await load();
            })
          });
        }));
        return;
      }
      const customer = await byId('customers', boat.data().customerId);
      if (!current()) return;
      if (!customer) {
        label.textContent = t('Linked member unavailable');
        return;
      }
      if (!availableMember(customer.data())) {
        label.textContent = t('Linked member unavailable');
        return;
      }
      if (canEdit() && canLinkBooking(booking)) action('Use vessel’s member: {name}', () => run(async () => {
        await saveLink(boat.ref, customer.ref, false);
        if (current()) await load();
      }), { name: customer.data().name || t('Member') });
    } catch (error) {
      console.error('[booking member] read', error);
      if (current()) label.textContent = t('Could not load booking member.');
    }
  }

  async function saveLink(boatRef, customerRef, assignBoat) {
    await runTransaction(db, async tx => {
      const [bookingSnap, boatSnap, memberSnap] = await Promise.all([
        tx.get(ref), tx.get(boatRef), tx.get(customerRef)
      ]);
      const booking = bookingSnap.data(), boat = boatSnap.data(), member = memberSnap.data();
      if (!canEdit()) throw new Error('Marina or session changed');
      if (!isBooking(booking)) throw new Error('Approved booking reference changed');
      if (!canLinkBooking(booking)) throw new Error('Booking state: ' + String(booking.status || 'missing'));
      if (linked(booking)) throw new Error('Booking already has a member');
      if (!local(boat) || !availableMember(member) || Number(booking.boatId) !== Number(boat.id)) {
        throw new Error('Vessel or member no longer matches this marina and booking');
      }
      if (assignBoat ? linked(boat) : Number(boat.customerId) !== Number(member.id)) {
        throw new Error('Vessel member changed');
      }
      const update = {
        customerId: Number(member.id), lastModified: Date.now(),
        lastModifiedBy: String(store.userProfile?.userId || 0), syncedAt: 0
      };
      if (assignBoat) tx.update(boatRef, update);
      else tx.update(ref, { ...update, syncTime: serverTimestamp() });
    });
    if (current()) status.textContent = t(assignBoat ? 'Member assigned to vessel.' : 'Booking member updated.');
  }

  await load();
}
