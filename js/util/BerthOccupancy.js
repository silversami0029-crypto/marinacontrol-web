import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import { store } from '../store.js';
import { berthContext, requireBerthContext, resolveBerth } from './BerthIntegrity.js';

const changeOccupancy = httpsCallable(getFunctions(undefined, 'us-central1'), 'changeBerthOccupancy');
const pending = new Map();
const operationIds = new Map();

export function coordinatedOccupancyEnabled() {
    return store.activeMarina?.occupancyProtocolVersion === 1;
}

function operationIdFor(context, payload) {
    const key = `marinacontrol.occupancy.${context.uid}.${JSON.stringify(payload)}`;
    if (operationIds.has(key)) {
        return operationIds.get(key);
    }
    let operationId;
    try {
        operationId = sessionStorage.getItem(key);
    } catch {
        // A blocked browser store must not bypass server coordination.
    }
    if (!operationId) {
        operationId = crypto.randomUUID();
        try {
            sessionStorage.setItem(key, operationId);
        } catch {
            // In-memory reuse still protects retries during this page lifetime.
        }
    }
    operationIds.set(key, operationId);
    return operationId;
}

export async function changeBerthOccupancy(action, reference, expected, options = {}) {
    const context = berthContext();
    const resolved = await resolveBerth(context, reference);
    requireBerthContext(context);
    const displayed = expected || resolved.data;
    const payload = {
        clientId: context.clientId,
        berthId: Number(resolved.data.id),
        action,
        expected: {
            utilityAssignmentId: displayed.utilityAssignmentId || null,
            boatId: Number(displayed.boatId || 0) || null,
            assignedDate: displayed.assignedDate == null ? null : Number(displayed.assignedDate),
            lastModified: Number(displayed.lastModified || 0),
            status: String(displayed.status || 'AVAILABLE').toUpperCase()
        }
    };
    for (const key of ['boatId', 'bookingId', 'startDate', 'endDate', 'status']) {
        if (options[key] !== undefined) {
            payload[key] = options[key];
        }
    }
    payload.operationId = operationIdFor(context, payload);
    const key = `${context.uid}:${payload.operationId}`;
    if (pending.has(key)) {
        return pending.get(key);
    }
    const job = (async () => {
        requireBerthContext(context);
        const response = await changeOccupancy(payload);
        requireBerthContext(context);
        if (Number(response.data?.clientId) !== context.clientId ||
                Number(response.data?.berthId) !== payload.berthId) {
            throw new Error('The occupancy response belongs to another marina or berth. Refresh the screen.');
        }
        if (response.data.replayed && (!response.data.currentFields ||
                Number(response.data.currentFields.lastModified) !== Number(response.data.fields.lastModified) ||
                (response.data.currentFields.utilityAssignmentId || null) !== (response.data.fields.utilityAssignmentId || null) ||
                Number(response.data.currentFields.boatId || 0) !== Number(response.data.fields.boatId || 0))) {
            throw new Error('This request completed earlier, but the berth has since changed. Refresh before continuing.');
        }
        return response.data;
    })();
    pending.set(key, job);
    try {
        return await job;
    } finally {
        if (pending.get(key) === job) {
            pending.delete(key);
        }
    }
}
