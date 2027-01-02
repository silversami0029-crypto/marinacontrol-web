import {doc, getDocFromServer} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {getStorage, ref, getDownloadURL} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js';
import {app, db} from '../firebase.js';
import {store} from '../store.js';
import {getLocale, t} from '../i18n.js';
import {canManageWork, staffWork, stageLabel, workEscape as esc} from '../util/StaffWorkApi.js';
import {workOwner} from '../util/WorkOwner.js';

export async function mountRepairEvidence(panel, task, inspection) {
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    const role = store.activeRole;
    const valid = () => uid && clientId && panel.isConnected && !store.marinaSwitching
        && uid === store.authUser?.uid && role === store.activeRole && canManageWork()
        && clientId === Number(store.activeClientId);
    if (!valid()) return;
    const fromWalk = Boolean(inspection);
    const taskId = fromWalk ? inspection.maintenanceTaskCloudId : task._docId || task.cloudId;
    const inspectionId = fromWalk ? inspection.cloudId : task.inspectionId;
    const source = inspection || task;
    if (Number(source.clientId) !== clientId || !taskId || !inspectionId) return;
    const host = document.createElement('section');
    host.dataset.evidence = '';
    const body = panel.querySelector('.md-body');
    const original = body.querySelector('[data-action="photo"]');
    if (original) original.after(host);
    else body.append(host);
    const message = document.createElement('p');
    message.setAttribute('role','status');
    message.textContent = t('Loading…');
    host.append(message);
    const active = () => valid() && host.isConnected;
    const stop = store.subscribe(() => {
        if (!active()) host.remove();
    });
    const observer = new MutationObserver(() => {
        if (host.isConnected) return;
        observer.disconnect();
        stop();
    });
    observer.observe(document.body,{childList:true,subtree:true});
    const date = time => new Date(Number(time)).toLocaleString(getLocale(), {dateStyle:'medium',timeStyle:'short'});
    function line(title, value) {
        if (!value) return;
        const row = document.createElement('div');
        row.className = 'md-line';
        row.innerHTML = `<span class="md-label">${esc(title)}</span> <span class="md-value">${esc(value)}</span>`;
        host.insertBefore(row,message);
    }
    function photo(before, load) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mc-button mc-button--secondary';
        const label = t(before ? 'Inspection photo' : 'Work evidence');
        button.textContent = label;
        if (before) button.dataset.inspectionPhoto = '';
        else button.dataset.repairPhoto = '';
        host.insertBefore(button,message);
        button.onclick = async () => {
            if (!active()) return;
            button.disabled = true;
            button.textContent = t('Loading…');
            try {
                const src = await load();
                if (!active()) return;
                const image = new Image();
                image.alt = label;
                image.style.maxWidth = '100%';
                if (!before) image.dataset.workImage = '';
                image.src = src;
                await image.decode();
                if (active()) button.replaceWith(image);
            } catch {
                button.disabled = false;
                button.textContent = label + ' · ' + t('Retry');
            }
        };
    }
    try {
        const snapshot = await getDocFromServer(doc(db, fromWalk ? 'maintenance' : 'inspections', fromWalk ? taskId : inspectionId));
        if (!active()) return;
        if (!snapshot.exists()) throw Error();
        if (fromWalk) task = snapshot.data();
        else inspection = snapshot.data();
        if (task.clientId !== clientId || inspection.clientId !== clientId
            || task.inspectionId !== inspectionId || inspection.maintenanceTaskCloudId !== taskId
            || Number(task.berthId) !== Number(inspection.berthId)) throw Error();
        if (!fromWalk) {
            const path = `tenants/${clientId}/inspections/${inspectionId}/evidence.jpg`;
            if (inspection.photoStoragePath === path) {
                line(t('Inspector'), [inspection.inspectorName, date(inspection.inspectionDate)].filter(Boolean).join(' · '));
                photo(true, () => getDownloadURL(ref(getStorage(app), path)));
            }
        }
        const workId = task.staffWorkId;
        if (fromWalk) {
            message.insertAdjacentHTML('beforebegin', workOwner(task.assignedTo || '', 'md-line'));
            line(t('Maintenance'), t(stageLabel(task.status)));
        }
        if (!workId) {
            message.remove();
            return;
        }
        const result = await staffWork('DETAIL',{workId});
        if (!active()) return;
        const work = result.item;
        if (!result.canManage || work.docId !== workId || work.kind !== 'maintenance' || work.sourceDocId !== taskId) throw Error();
        for (const event of [...result.events].reverse()) {
            if (event.photo) {
                line(t('Work evidence'), date(event.createdAt));
                line(t('Notes'), event.note);
                photo(false, async () => {
                    const file = await staffWork('GET_PHOTO',{workId,eventId:event.docId});
                    return 'data:image/jpeg;base64,' + file.base64;
                });
            }
            if (event.action === 'APPROVE') {
                line(t('Approved'), date(event.createdAt));
                line(t('Manager feedback'), event.note);
            }
        }
        message.remove();
    } catch {
        if (active()) message.textContent = t('Work evidence') + ' · ' + t('Unavailable');
    }
}
