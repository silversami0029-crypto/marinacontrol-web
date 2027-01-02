import {collection, documentId, getDocsFromServer, query, where} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {db} from '../firebase.js';
import {store} from '../store.js';
import {canManageWork} from './StaffWorkApi.js';

export async function safetyRepairOwners(states) {
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    const role = store.activeRole;
    const current = () => uid && clientId && !store.marinaSwitching && canManageWork()
        && store.authUser?.uid === uid && Number(store.activeClientId) === clientId && store.activeRole === role;
    const owners = new Map();
    const links = new Map();
    for (const state of states) {
        if (state.availability === 'OUT_OF_SERVICE' && state.taskDocId && state.faultId) {
            links.set(state.taskDocId, state);
        }
    }
    const ids = [...links.keys()];
    for (let start = 0; start < ids.length; start += 30) {
        if (!current()) return new Map();
        try {
            const snapshot = await getDocsFromServer(query(
                collection(db, 'tasks'),
                where('clientId', '==', clientId),
                where(documentId(), 'in', ids.slice(start, start + 30))
            ));
            for (const doc of snapshot.docs) {
                const task = doc.data();
                const state = links.get(doc.id);
                if (!state || task.clientId !== clientId || task.source !== 'SAFETY_REPAIR'
                    || task.boatId !== state.boatId || task.safetyItemDocId !== state.safetyId
                    || task.safetyFaultId !== state.faultId || task.archived || task.deletedAt > 0) continue;
                const name = task.assignedTo?.trim();
                if (name || task.staffWorkStatus === 'UNASSIGNED' || (!task.staffWorkId && task.assignedTo === '')) {
                    owners.set(state.safetyId, name || '');
                }
            }
        } catch (error) {
            console.warn('Safety repair assignment unavailable', error.code);
        }
    }
    return current() ? owners : new Map();
}
