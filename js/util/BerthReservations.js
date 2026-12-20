import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import { store } from '../store.js';
import { berthContext, requireBerthContext } from './BerthIntegrity.js';

const callable = httpsCallable(getFunctions(undefined, 'us-central1'), 'confirmBerthReservation');
const operationIds = new Map();
const pending = new Map();

export function coordinatedReservationsEnabled() {
    return store.activeMarina?.bookingProtocolVersion === 1;
}

export async function confirmReservation(fields) {
    const context = berthContext();
    if (!coordinatedReservationsEnabled()) {
        throw new Error('Coordinated reservations are not enabled for this marina.');
    }
    const payload = { clientId: context.clientId };
    for (const name of [
        'action', 'berthId', 'boatId', 'requestId', 'bookingUuid', 'arrivalDate', 'departureDate',
        'expectedRequestModified', 'expectedModified', 'expectedAssignedDate', 'berthingTerms', 'notes'
    ]) {
        if (fields[name] !== undefined) payload[name] = fields[name];
    }
    const key = `marinacontrol.reservation.${context.uid}.${JSON.stringify(payload)}`;
    if (pending.has(key)) return pending.get(key);
    let operationId = operationIds.get(key);
    if (!operationId) {
        try {
            operationId = sessionStorage.getItem(key);
        } catch {
            // The in-memory ID still protects retries if storage is disabled.
        }
        operationId ||= crypto.randomUUID();
        operationIds.set(key, operationId);
        try {
            sessionStorage.setItem(key, operationId);
        } catch {
            // Never fall back to a direct database write.
        }
    }
    payload.operationId = operationId;
    const job = (async () => {
        requireBerthContext(context);
        const response = await callable(payload);
        requireBerthContext(context);
        if (response.data?.clientId !== context.clientId || !response.data?.bookingUuid ||
                response.data?.booking?.clientId !== context.clientId) {
            throw new Error('The reservation response belongs to another marina. Refresh it.');
        }
        return response.data;
    })();
    pending.set(key, job);
    try {
        return await job;
    } finally {
        pending.delete(key);
    }
}
