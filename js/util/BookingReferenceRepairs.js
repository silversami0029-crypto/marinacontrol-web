import { db, auth } from '../firebase.js';
import { doc, query, collection, where, getDocFromServer, getDocsFromServer, runTransaction, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(value);
const norm = value => String(value ?? '').trim().toUpperCase();
const integer = value => Number.isSafeInteger(value) && value > 0;
export function repairContext(clientId) {
  if (!integer(clientId) || !auth.currentUser?.uid) throw new Error('Sign in and select a valid marina.');
  return { clientId, uid: auth.currentUser.uid };
}
function current(context) {
  if (auth.currentUser?.uid !== context.uid) throw new Error('Your sign-in changed. Refresh the preview.');
}
export async function authorizeRepair(context) {
  current(context);
  const identity = (await getDocFromServer(doc(db, 'firebase_identities', context.uid))).data();
  if (!identity || identity.firebaseUid !== context.uid || identity.isActive !== 1) throw new Error('An active account is required.');
  const snapshots = await Promise.all([
    getDocsFromServer(query(collection(db, 'user_marina_memberships'), where('firebaseUid', '==', context.uid), where('clientId', '==', context.clientId))),
    integer(identity.userId)
      ? getDocsFromServer(query(collection(db, 'user_marina_memberships'), where('userId', '==', identity.userId), where('clientId', '==', context.clientId)))
      : Promise.resolve({ docs: [] }),
    getDocFromServer(doc(db, 'clients', String(context.clientId)))
  ]);
  current(context);
  const memberships = new Map([...snapshots[0].docs, ...snapshots[1].docs].map(row => [row.id, row.data()]));
  const roles = [];
  for (const key of [`${context.uid}_${context.clientId}`, `${identity.userId}_${context.clientId}`]) {
    if (!memberships.has(key)) continue;
    const membership = memberships.get(key);
    if (membership.clientId !== context.clientId || membership.isActive !== 1
        || (key.startsWith(context.uid + '_') ? membership.firebaseUid !== context.uid : membership.userId !== identity.userId)) {
      throw new Error('The marina membership is inactive or inconsistent.');
    }
    roles.push(membership.role);
  }
  if (!roles.length && identity.baseClientId === context.clientId) roles.push(identity.baseRole);
  const marina = snapshots[2].data();
  if (!roles.length || new Set(roles).size !== 1 || !['admin', 'manager'].includes(roles[0])
      || !marina || Number(marina.isActive) !== 1 || marina.archived === true || marina.lifecycle === 'DELETING') {
    throw new Error('Active marina administrator or manager access is required.');
  }
  return { userId: String(identity.userId || context.uid) };
}
export function validateRepairPlan(candidate) {
  if (!candidate || !id(candidate.bookingId) || !id(candidate.requestId) || !id(candidate.candidateBerthDocumentId)
      || !integer(candidate.oldBerthId) || !integer(candidate.candidateBerthId)
      || !['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(candidate.status)
      || !candidate.candidateBerthNumber || !candidate.candidateDock) throw new Error('Invalid repair candidate.');
}
export function checkRepairRecords(context, candidate, booking, request, berth) {
  validateRepairPlan(candidate);
  if (!booking || !request || !berth || [booking, request, berth].some(row => row.clientId !== context.clientId)) {
    throw new Error('A record is missing or belongs to another marina.');
  }
  if (booking.berthId === candidate.candidateBerthId) return 'ALREADY_CORRECT';
  if (booking.berthId !== candidate.oldBerthId || booking.status !== candidate.status
      || booking.vesselName !== candidate.vesselName) throw new Error('The booking changed since the audit. Run a new audit.');
  if ((request.approvedBookingDocId || request.approvedBookingUuid) !== candidate.bookingId
      || norm(request.vesselName) !== norm(booking.vesselName)
      || Number(request.arrivalDate) !== Number(booking.arrivalDate)
      || Number(request.departureDate) !== Number(booking.departureDate)) throw new Error('The approved request no longer matches this booking. Review manually.');
  if (berth.id !== candidate.candidateBerthId || norm(berth.berthNumber) !== norm(candidate.candidateBerthNumber)
      || norm(berth.dockName) !== norm(candidate.candidateDock)
      || norm(request.assignedBerthNumber || request.berthNumber) !== norm(berth.berthNumber)
      || norm(request.assignedDockName) !== norm(berth.dockName)) throw new Error('The saved request assignment does not uniquely identify this berth.');
  if (!Number.isFinite(booking.arrivalDate) || !Number.isFinite(booking.departureDate)
      || booking.departureDate <= booking.arrivalDate) throw new Error('Booking dates are invalid. Review manually.');
  if (booking.status === 'CHECKED_IN' && (!integer(booking.boatId) || berth.boatId !== booking.boatId || berth.status !== 'OCCUPIED')) {
    throw new Error('Checked-in booking: berth occupancy does not confirm this vessel. Reconcile occupancy before repair.');
  }
  return 'READY';
}
async function checkUniqueAndOverlap(context, candidate, booking) {
  const matches = await getDocsFromServer(query(collection(db, 'berths'), where('clientId', '==', context.clientId), where('id', '==', candidate.candidateBerthId)));
  if (matches.size !== 1 || matches.docs[0].id !== candidate.candidateBerthDocumentId) throw new Error('The target berth is missing or ambiguous.');
  if (booking.status !== 'CHECKED_OUT') {
    const others = await getDocsFromServer(query(collection(db, 'berth_bookings'), where('clientId', '==', context.clientId), where('berthId', '==', candidate.candidateBerthId)));
    if (others.docs.some(row => row.id !== candidate.bookingId && ['CONFIRMED', 'CHECKED_IN'].includes(row.data().status)
      && Number(row.data().arrivalDate) < Number(booking.departureDate)
      && Number(row.data().departureDate) > Number(booking.arrivalDate))) throw new Error('Another booking overlaps these dates at the target berth. Review manually.');
  }
  current(context);
}
export async function previewReferenceRepair(context, candidate) {
  validateRepairPlan(candidate);
  await authorizeRepair(context);
  const refs = [doc(db, 'berth_bookings', candidate.bookingId), doc(db, 'berth_booking_requests', candidate.requestId), doc(db, 'berths', candidate.candidateBerthDocumentId)];
  const snapshots = await Promise.all(refs.map(getDocFromServer));
  current(context);
  const [booking, request, berth] = snapshots.map(snapshot => snapshot.data());
  const state = checkRepairRecords(context, candidate, booking, request, berth);
  if (state === 'READY') await checkUniqueAndOverlap(context, candidate, booking);
  return { state, candidate, backup: { booking, request, berth }, checkedAt: new Date().toISOString() };
}
export async function applyReferenceRepair(context, candidate, expectedBooking) {
  const actor = await authorizeRepair(context);
  validateRepairPlan(candidate);
  const bookingRef = doc(db, 'berth_bookings', candidate.bookingId);
  const requestRef = doc(db, 'berth_booking_requests', candidate.requestId);
  const berthRef = doc(db, 'berths', candidate.candidateBerthDocumentId);
  const historyRef = doc(collection(db, 'history'));
  return runTransaction(db, async transaction => {
    current(context);
    const snapshots = await Promise.all([bookingRef, requestRef, berthRef].map(ref => transaction.get(ref)));
    const [booking, request, berth] = snapshots.map(snapshot => snapshot.data());
    const state = checkRepairRecords(context, candidate, booking, request, berth);
    if (state === 'ALREADY_CORRECT') return { state };
    // The operator backup must still describe the record being changed.
    if (Number(booking.lastModified || 0) !== Number(expectedBooking.lastModified || 0)
        || booking.boatId !== expectedBooking.boatId || booking.arrivalDate !== expectedBooking.arrivalDate
        || booking.departureDate !== expectedBooking.departureDate) throw new Error('The booking changed after preview. Download a fresh backup.');
    await checkUniqueAndOverlap(context, candidate, booking);
    current(context);
    // Serialize this repair against web booking creation and protected berth deletion.
    transaction.update(berthRef, { bookingScheduleUpdatedAt: serverTimestamp() });
    transaction.update(bookingRef, { berthId: candidate.candidateBerthId, berthDocId: candidate.candidateBerthDocumentId,
      lastModified: Date.now(), lastModifiedBy: actor.userId, syncTime: serverTimestamp(), syncedAt: 0 });
    transaction.set(historyRef, { clientId: context.clientId, boatId: Number(booking.boatId || 0),
      entityType: 'BOOKING', entityId: Number(booking.id || 0), itemName: String(booking.vesselName || ''),
      action: 'BERTH_REFERENCE_REPAIRED', title: 'Booking berth reference repaired',
      detail: `${candidate.oldBerthId} → ${candidate.candidateBerthId}; approved request ${candidate.requestId}`,
      bookingDocId: candidate.bookingId, by: actor.userId, actorUid: context.uid, at: Date.now() });
    return { state: 'REPAIRED' };
  });
}
