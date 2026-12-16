import { store } from '../store.js';
import { db } from '../firebase.js';
import { doc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

export function scheduleContext() {
    const uid = store.authUser?.uid;
    const clientId = Number(store.activeClientId);
    const role = store.activeRole;
    const current = () => Boolean(uid) && Number.isSafeInteger(clientId) && clientId > 0
        && store.authUser?.uid === uid && Number(store.activeClientId) === clientId
        && role === store.activeRole && !store.marinaSwitching
        && store.activeMarina?.clientType !== 'yacht_operator';
    const editable = () => current() && ['admin', 'manager'].includes(role);
    return { clientId, current, editable };
}

export function availableCrew(crew) {
    return crew && !crew.deleted && !crew.deletedAt && !crew.isDeleted && !crew.archived
        && crew.isActive !== false && crew.isActive !== 0
        && !['INACTIVE', 'DELETED', 'ARCHIVED'].includes(String(crew.status || '').trim().toUpperCase());
}

export async function writeShift(context, existing, selection = null) {
    const check = () => {
        if (!context.editable()) {
            throw new Error('Your marina or permissions changed. Reopen the schedule.');
        }
    };
    check();
    const { clientId } = context;
    const date = Number(existing?.date ?? selection?.date);
    const shiftType = existing?.shiftType ?? selection?.shiftType;
    const slot = ['Morning', 'Afternoon', 'Night'].indexOf(shiftType);
    if (slot < 0 || !Number.isSafeInteger(date) || date <= 0 || (!existing && !selection)) {
        throw new Error('Invalid shift. Reopen the schedule.');
    }

    // Keep Android’s marina_numericId document format. Concurrent creates for
    // the same slot must check the same document before either can overwrite it.
    let id = Number(existing?.id);
    if (!existing) {
        const key = new TextEncoder().encode([clientId, date, slot].join('/'));
        const digest = new DataView(await crypto.subtle.digest('SHA-256', key));
        id = (digest.getUint32(0) & 0xfffff) * 4294967296 + digest.getUint32(4) || 1;
        check();
    }
    const ref = doc(db, 'shift_assignments', existing?._docId || (clientId + '_' + id));
    return runTransaction(db, async transaction => {
        check();
        const snapshot = await transaction.get(ref);
        const live = snapshot.data();
        if (existing) {
            if (!snapshot.exists() || Number(live.clientId) !== clientId || Number(live.id) !== id
                || Number(live.date) !== date || live.shiftType !== shiftType
                || Number(live.crewId) !== Number(existing.crewId) || (live.role || '') !== existing.role
                || Number(live.createdAt || 0) !== existing.createdAt
                || Number(live.updatedAt || 0) !== existing.updatedAt) {
                throw new Error('This assignment changed. Refresh the schedule.');
            }
        } else if (snapshot.exists()) {
            throw new Error('This shift is already assigned. Refresh the schedule.');
        }
        check();
        if (!selection) {
            transaction.delete(ref);
            return id;
        }

        const crew = selection.crew;
        const source = await transaction.get(doc(db, 'crew', crew._docId));
        const member = source.data();
        check();
        if (!availableCrew(member) || Number(member.clientId) !== clientId
            || Number(member.id) !== crew.id || member.name !== crew.name) {
            throw new Error('Crew details changed. Reopen the schedule.');
        }
        const now = Date.now();
        const update = {
            crewId: crew.id,
            crewName: crew.name,
            role: selection.role,
            updatedAt: now,
            syncTime: serverTimestamp()
        };
        if (existing) {
            transaction.update(ref, update);
        } else {
            transaction.set(ref, {
                ...update, id, clientId, date, shiftType, notes: '', createdAt: now, syncedAt: 0
            });
        }
        return id;
    });
}
