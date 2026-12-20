import { validateBerthRecord, berthContext, requireBerthContext } from './BerthIntegrity.js';
import { db } from '../firebase.js';
import {
  collection, getDocsFromServer, query, where, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

export async function hasOverlappingBooking(clientId, berthId, arrival, departure) {
  if (!Number.isFinite(Number(arrival)) || !Number.isFinite(Number(departure)) ||
      Number(arrival) <= 0 || Number(departure) <= Number(arrival)) {
    throw new Error('Booking dates are invalid.');
  }
  const bookings = await getDocsFromServer(query(collection(db, 'berth_bookings'),
    where('clientId', '==', Number(clientId)), where('berthId', '==', Number(berthId))));
  return bookings.docs.some(doc => {
    const booking = doc.data();
    const status = String(booking.status || '').toUpperCase();
    return !['DECLINED', 'CANCELLED', 'CHECKED_OUT'].includes(status) &&
      Number(booking.arrivalDate) < Number(departure) &&
      Number(booking.departureDate) > Number(arrival);
  });
}

// Call after reading the berth in this transaction and before any writes.
// Committing the booking and changing the same berth forces competing web
// transactions to retry the server query against the newly committed booking.
export async function reserveBerthDates(transaction, berthRef, booking) {
  const context = berthContext(booking.clientId);
  const snapshot = await transaction.get(berthRef);
  validateBerthRecord(snapshot.exists() ? snapshot.data() : null, booking.clientId, booking.berthId);
  if (await hasOverlappingBooking(booking.clientId, booking.berthId, booking.arrivalDate, booking.departureDate)) {
    throw new Error('This berth already has an overlapping booking. Choose another berth or change the dates.');
  }
  requireBerthContext(context);
  transaction.update(berthRef, { bookingScheduleUpdatedAt: serverTimestamp() });
}

// One tenant-scoped read supplies the picker; server confirmation remains authoritative.
export async function loadBookingAvailability(clientId, arrival, departure) {
    const start = Number(arrival);
    const end = Number(departure);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || end <= start) {
        throw new Error('Booking dates are invalid.');
    }
    const context = berthContext(clientId);
    const snapshot = await getDocsFromServer(query(
        collection(db, 'berth_bookings'),
        where('clientId', '==', Number(clientId))
    ));
    requireBerthContext(context);
    const berths = new Set();
    const boats = new Set();
    for (const document of snapshot.docs) {
        const booking = document.data();
        if (['DECLINED', 'CANCELLED', 'CHECKED_OUT'].includes(String(booking.status || '').toUpperCase())) continue;
        const bookingStart = Number(booking.arrivalDate);
        const bookingEnd = Number(booking.departureDate);
        if (!Number.isFinite(bookingStart) || !Number.isFinite(bookingEnd) || bookingStart <= 0 || bookingEnd <= bookingStart) {
            throw new Error('An active booking has invalid dates. Review it before checking availability.');
        }
        if (bookingStart < end && bookingEnd > start) {
            berths.add(Number(booking.berthId));
            boats.add(Number(booking.boatId));
        }
    }
    return { hasBerth: id => berths.has(Number(id)), hasBoat: id => boats.has(Number(id)) };
}
