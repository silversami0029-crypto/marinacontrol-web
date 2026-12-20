import { coordinatedOccupancyEnabled, changeBerthOccupancy } from './util/BerthOccupancy.js';
import { measureStartup } from './StartupTiming.js';
import { isVisibleMember, normalizeMemberStatus } from './util/MemberStatus.js';
import { berthContext, requireBerthContext, resolveBerth, nextUnusedBerthId, updateScopedBerth,
  deleteScopedBerth, deleteAllScopedBerths, berthError } from './util/BerthIntegrity.js';
import {boatLifecycleCall} from './util/BoatLifecycle.js';
import { boatImportDetails } from './util/BoatCsv.js';
import { italianUI as itUI } from './i18n.js';
import { savedCurrency, money, currencyDigits } from './util/BillingCurrency.js';
import { marinaCurrency, checkBillingClient } from './util/BillingData.js';
import { runTransaction, getDocFromServer, getDocsFromServer, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { utilitySegments } from './analytics/utilityConsumption.js';
// js/db.js
import {
  db,
  collection, query, where, onSnapshot,
  doc, getDoc, getDocs, writeBatch, deleteDoc, setDoc, updateDoc
} from './firebase.js';
import { Boat } from './models/Boat.js';
import { BerthBookingRequest } from './models/BerthBookingRequest.js';

/* ---------- READ ---------- */
export function listenForBoats(clientId, callback, boatId = null, includeArchived = false) {
  const q = query(collection(db, 'boats'), where('clientId', '==', clientId),
    ...(boatId === null ? [] : [where('id', '==', boatId)]));
  return onSnapshot(q, (snap) => {
    const boats = snap.docs.map((d) => {
      const data = d.data();
      return new Boat({ ...data, id: Number(data.id ?? d.id), _docId: d.id });
    });
    callback(includeArchived?boats:boats.filter(b=>!b.archived&&!['ARCHIVED','DELETING','DELETED'].includes(b.lifecycle)), null);
  }, (err) => {
    console.error('listenForBoats error', err);
    callback([], err);
  });
}

/* ---------- LIVE CUSTOMERS ---------- */
export function listenForCustomers(clientId, callback) {
  if (!clientId || clientId <= 0) { callback([], null); return () => {}; }
  const q = query(collection(db, 'customers'), where('clientId', '==', clientId));
  return onSnapshot(q, (snap) => {
    const customers = snap.docs.filter(d => isVisibleMember(d.data())).map((d) => {
      const data = d.data();
      return {
        id:        Number(data.id ?? d.id),
        clientId:  Number(data.clientId ?? clientId),
        name:      data.name  || '',
        email:     data.email || '',
        phone:     data.phone || ''
      };
    });
    callback(customers, null);
  }, (err) => {
    console.error('listenForCustomers error', err);
    callback([], err);
  });
}

/* ---------- WRITE: set active ---------- */
export async function setActiveBoat(clientId, selectedBoatId) {
  const cid = Number(clientId);
  const selectedId = Number(selectedBoatId);

  if (!cid || !selectedId) throw new Error('Invalid client or boat ID');

  const q = query(collection(db, 'boats'), where('clientId', '==', cid));
  const snap = await getDocsFromServer(q);
  const refs = new Map(snap.docs.map(boat => [boat.ref.path, boat.ref]));
  // A newly saved boat must be checked by its exact document key when absent from the list.
  if (!snap.docs.some(boat => Number(boat.data().id ?? boat.id) === selectedId)) {
    const savedRef = doc(db, 'boats', `${cid}_${selectedId}`);
    refs.set(savedRef.path, savedRef);
  }
  await runTransaction(db, async transaction => {
    const boats = (await Promise.all([...refs.values()].map(ref => transaction.get(ref))))
      .filter(boat => boat.exists() && Number(boat.data().clientId) === cid);
    const selected = boats.filter(boat => Number(boat.data().id ?? boat.id) === selectedId);
    if (selected.length !== 1) {
      throw new Error(selected.length ? 'Multiple boats share this ID. Active boat was not changed.' : 'Selected boat not found');
    }
    if (selected[0].data().archived === true || ['ARCHIVED','DELETING','DELETED'].includes(selected[0].data().lifecycle)) {
      throw new Error('Archived or deleted boats cannot be set active');
    }
    const now = Date.now();
    for (const boat of boats) {
      const data = boat.data();
      const isActive = Number(data.id ?? boat.id) === selectedId;
      if (!!data.isActive === isActive) continue;
      transaction.update(boat.ref, {
        isActive,
        lastModified: now,
        lastModifiedBy: 'WEB',
        syncedAt: 0
      });
    }
  });
}

export async function setAssignedBoatActive(docId) {
  await updateDoc(doc(db, 'boats', String(docId)), {
    isActive: true,
    lastModified: Date.now(),
    lastModifiedBy: 'WEB',
    syncedAt: 0
  });
}

/* ---------- WRITE: delete one ---------- */
export async function deleteBoatById() {
  throw new Error('Use Manage boat and review the permanent-deletion preview.');
}
export async function deleteBoatDocsByIds() {
  throw new Error('Bulk permanent deletion is unavailable. Archive vessels or review them individually.');
}

// Keep the numeric ID and marina-prefixed document key used by existing records.
async function createNumberedRecord(collectionName, clientId, firstId, fields, isCurrent = () => true, validateReads = null) {
  for (let id = firstId; Number.isSafeInteger(id) && id > 0; id++) {
    const ref = doc(db, collectionName, `${clientId}_${id}`);
    const created = await runTransaction(db, async transaction => {
      if (!isCurrent()) throw new Error('The marina or session changed. Restart the import.');
      const snapshot = await transaction.get(ref);
      if (!isCurrent()) throw new Error('The marina or session changed. Restart the import.');
      if (snapshot.exists()) return false;
      if(collectionName==='boats'){const retired=await transaction.get(doc(db,'boat_lifecycle',`${clientId}_${id}`));if(retired.exists()&&retired.data().lifecycle!=='ACTIVE')return false;}
      if (validateReads) await validateReads(transaction);
      if (!isCurrent()) throw new Error('The marina or session changed. Restart the import.');
      transaction.set(ref, { ...fields, id });
      return true;
    });
    if (created) return id;
  }
  throw new Error('No valid record ID is available.');
}

/* ---------- WRITE: create boat ---------- */
export async function nextBoatId(clientId) {
  const q = query(collection(db, 'boats'), where('clientId', '==', clientId));
  const snap = await getDocs(q);
  let max = 0;
  snap.forEach((d) => {
    const n = Number(d.data().id ?? 0);
    if (n > max) max = n;
  });
  return max + 1;
}

export async function findBoatByMmsi(clientId, mmsi) {
  if (!mmsi || mmsi === 'TBC') return null;
  const q = query(
    collection(db, 'boats'),
    where('clientId', '==', clientId),
    where('mmsi', '==', mmsi)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return Number(snap.docs[0].data().id ?? 0);
}

export async function createBoat(clientId, userId, fields) {
  const firstId = await nextBoatId(clientId);
  const boatData = {
    clientId: clientId,
    name: fields.name, mmsi: fields.mmsi,
    isSample: false, hin: fields.hin, port: fields.port,
    status: fields.status, isActive: !!fields.isActive,
    type: fields.type, engineType: fields.engineType,
    engineHours: 0, voiceNotePath: null, photoPath: null,
    length: fields.length, beam: fields.beam,
    draft: fields.draft, airDraft: fields.airDraft,
    customerId: fields.customerId,
    lastModified: Date.now(),
    lastModifiedBy: String(userId ?? ''),
    syncedAt: Date.now(), syncTime: new Date()
  };
  return createNumberedRecord('boats', clientId, firstId, boatData);
}

/* ---------- WRITE: update boat ---------- */
export async function updateBoat(docId, userId, fields) {
  await updateDoc(doc(db, 'boats', String(docId)), {
    name: fields.name, mmsi: fields.mmsi, hin: fields.hin,
    port: fields.port, status: fields.status,
    isActive: !!fields.isActive, type: fields.type,
    engineType: fields.engineType,
    length: fields.length, beam: fields.beam,
    draft: fields.draft, airDraft: fields.airDraft,
    customerId: fields.customerId,
    lastModified: Date.now(),
    lastModifiedBy: String(userId ?? ''),
    syncedAt: Date.now()
  });
}

/* ---------- ASSIGN CUSTOMER ---------- */
export async function assignCustomerToBoat(docId, customerId, userId) {
  await updateDoc(doc(db, 'boats', String(docId)), {
    customerId: Number(customerId) || 0,
    lastModified: Date.now(),
    lastModifiedBy: String(userId ?? ''),
    syncedAt: 0
  });
}

/* ---------- BULK IMPORT ---------- */
function normalizeStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'inactive' || s === 'off service') return 'Off Service';
  if (s === 'maintenance') return 'Maintenance';
  return 'In Service';
}

export async function importBoatsFromRows(clientId, userId, rows, onProgress, isCurrent = () => true) {
  clientId = Number(clientId);
  if (!Number.isSafeInteger(clientId) || clientId <= 0) throw new Error('Select a marina before importing.');
  if (!isCurrent()) throw new Error('Your marina or session changed. Restart the import.');
  let success = 0, skipped = 0;
  const errors = [];
  const q = query(collection(db, 'boats'), where('clientId', '==', clientId));
  const snap = await getDocs(q);
  const existingMmsi = new Set();
  let maxId = 0;
  snap.forEach((d) => {
    const data = d.data();
    if (data.mmsi) existingMmsi.add(String(data.mmsi));
    const n = Number(data.id ?? 0);
    if (n > maxId) maxId = n;
  });
  const customerIds = new Set();
  const customerRefs = new Map();
  if (rows.some(row => Number(row.customerId))) {
    const customers = await getDocs(query(collection(db, 'customers'), where('clientId', '==', clientId)));
    customers.forEach(d => {
      const id = Number(d.data().id ?? d.id);
      customerIds.add(id);
      customerRefs.set(id, d.ref);
    });
  }
  let nextId = maxId + 1;
  const now = Date.now();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isCurrent()) {
      for (let j = i; j < rows.length; j++) errors.push(`Row ${j + 2}: not imported because the marina or session changed.`);
      break;
    }
    try {
      if (!row.name || !String(row.name).trim()) {
        throw new Error('missing boat name');
      }
      const details = boatImportDetails(row, customerIds);
      const mmsi = String(row.mmsi || 'TBC').trim();
      if (mmsi !== 'TBC' && existingMmsi.has(mmsi)) {
        skipped++;
        continue;
      }
      const model = String(row.model || '').trim();
      const name = model ? `${String(row.name).trim()} ${model}` : String(row.name).trim();
      const id = await createNumberedRecord('boats', clientId, nextId, {
        clientId: clientId, name: name, mmsi: mmsi,
        isSample: false, hin: String(row.hin || 'TBC').trim(),
        port: String(row.port || 'TBC').trim(),
        status: normalizeStatus(row.status),
        isActive: false, type: String(row.type || 'Unknown').trim(),
        ...details,
        voiceNotePath: null, photoPath: null,
        lastModified: now, lastModifiedBy: String(userId ?? ''),
        syncedAt: now, syncTime: new Date()
      }, isCurrent, details.customerId ? async transaction => {
        const customerSnapshot = await transaction.get(customerRefs.get(details.customerId));
        const customer = customerSnapshot.data();
        if (!customer || Number(customer.clientId) !== clientId
            || Number(customer.id ?? customerSnapshot.id) !== details.customerId)
          throw new Error('The selected customer changed or was removed. Refresh customers before importing.');
      } : null);
      existingMmsi.add(mmsi);
      nextId = id + 1;
      success++;
    } catch (err) {
      errors.push(`Row ${i + 2}: ${err.message || 'unknown error'}`);
    } finally {
      if (onProgress) onProgress(success, skipped, rows.length, errors.length);
    }
  }
  return { success, skipped, failed: errors.length, errors };
}

/* ============================================================
   BERTHS
   ============================================================ */
import { Berth } from './models/Berth.js';

export function listenForBerths(clientId, callback) {
  if (!clientId || clientId <= 0) {
    callback([], null);
    return () => {};
  }

  const q = query(
    collection(db, 'berths'),
    where('clientId', '==', clientId)
  );

  return onSnapshot(
    q,
    (snap) => {
      const berths = snap.docs.map((d) => {
        const data = d.data();
        return new Berth({ ...data, id: Number(data.id ?? d.id), _docId: d.id });
      });
      callback(berths, null);
    },
    (err) => {
      console.error('listenForBerths error', err);
      callback([], err);
    }
  );
}

/* ============================================================
   BERTHS — write ops
   ============================================================ */

export async function nextBerthId(clientId) {
  const context = berthContext(clientId);
  const snapshot = await getDocsFromServer(query(collection(db, 'berths'), where('clientId', '==', context.clientId)));
  return nextUnusedBerthId(context, snapshot);
}

export async function createBerth(clientId, userId, fields) {
  const context = berthContext(clientId);
  clientId = context.clientId;
  const firstId = await nextBerthId(clientId);

  const data = {
    clientId:        clientId,
    dockName:        fields.dockName,
    berthNumber:     fields.berthNumber,
    length:          Number(fields.length) || 0,
    width:           Number(fields.width)  || 0,
    depth:           Number(fields.depth)  || 0,
    maxAirDraft:     0,
    hasElectric:     !!fields.hasElectric,
    hasWater:        !!fields.hasWater,
    status:          (fields.status || 'AVAILABLE').toUpperCase(),
    boatId:          null,
    assignedBoatName: null,
    assignedDate:    null,
    expectedEndDate: null,
    actualEndDate:   null,
    lockedBy:        0,
    lockedAt:        0,
    photoPath:       null,
    voiceNotePath:   null,
    lastModified:    Date.now(),
    lastModifiedBy:  String(userId ?? ''),
    syncedAt:        Date.now()
  };

  return createNumberedRecord('berths', clientId, firstId, data, () => { requireBerthContext(context); return true; });
}

export async function deleteAllBerths(clientId) {
  return deleteAllScopedBerths(berthContext(clientId));
}

export async function importBerthsFromRows(clientId, userId, rows, onProgress) {
  const context = berthContext(clientId);
  clientId = Number(clientId);
  if (!Number.isSafeInteger(clientId) || clientId <= 0) throw new Error('Select a valid marina before importing berths.');
  let success = 0;
  let skipped = 0;
  const errors = [];

  // Load existing dock+berth combos for duplicate detection
  const q = query(collection(db, 'berths'), where('clientId', '==', clientId));
  const snap = await getDocsFromServer(q);

  const existing = new Set();
  let maxId = 0;
  snap.forEach((d) => {
    const data = d.data();
    const key = `${(data.dockName || '').toLowerCase()}|${(data.berthNumber || '').toLowerCase()}`;
    existing.add(key);
    const n = Number(data.id ?? 0);
    if (n > maxId) maxId = n;
  });

  let nextId = Math.max(maxId + 1, await nextUnusedBerthId(context, snap));
  const now = Date.now();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];

    try {
      const dockName    = String(row.dockName    || '').trim();
      const berthNumber = String(row.berthNumber || '').trim();

      if (!dockName)    { errors.push(`Row ${i + 2}: missing dock name`);    continue; }
      if (!berthNumber) { errors.push(`Row ${i + 2}: missing berth number`); continue; }

      const key = `${dockName.toLowerCase()}|${berthNumber.toLowerCase()}`;
      if (existing.has(key)) {
        skipped++;
        if (onProgress) onProgress(success, skipped, rows.length);
        continue;
      }

      const length = parseFloat(row.length) || 0;
      const width  = parseFloat(row.width)  || 0;
      const depth  = parseFloat(row.depth)  || 0;

      const hasElectric = parseBool(row.hasElectric);
      const hasWater    = parseBool(row.hasWater);

      const status = String(row.status || 'AVAILABLE').trim().toUpperCase();
      const validStatus = ['AVAILABLE','OCCUPIED','MAINTENANCE'].includes(status)
        ? status : 'AVAILABLE';

      const id = await createNumberedRecord('berths', clientId, nextId, {
        clientId:         clientId,
        dockName:         dockName,
        berthNumber:      berthNumber,
        length:           length,
        width:            width,
        depth:            depth,
        maxAirDraft:      0,
        hasElectric:      hasElectric,
        hasWater:         hasWater,
        status:           validStatus,
        boatId:           null,
        assignedBoatName: null,
        assignedDate:     null,
        expectedEndDate:  null,
        actualEndDate:    null,
        lockedBy:         0,
        lockedAt:         0,
        photoPath:        null,
        voiceNotePath:    null,
        lastModified:     now,
        lastModifiedBy:   String(userId ?? ''),
        syncedAt:         now
      }, () => { requireBerthContext(context); return true; });

      existing.add(key);
      nextId = id + 1;
      success++;

      if (onProgress) onProgress(success, skipped, rows.length);

    } catch (err) {
      console.error('[berth import] row failed', i, err);
      errors.push(`Row ${i + 2}: ${err.message || 'unknown error'}`);
    }
  }

  return { success, skipped, failed: errors.length, errors };
}

function parseBool(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === '1';
}

/* ============================================================
   BERTH BOOKING REQUESTS
   ============================================================ */
export function listenForBookingRequests(clientId, callback) {
  if (!clientId || clientId <= 0) {
    callback([], null);
    return () => {};
  }

  const q = query(
    collection(db, 'berth_booking_requests'),
    where('clientId', '==', clientId)
  );

  return onSnapshot(
    q,
    (snap) => {
      const requests = snap.docs.map((d) => {
        const data = d.data();
        return new BerthBookingRequest({
          ...data,
          id: Number(data.id ?? d.id),
          _docId: d.id
        });
      });
      callback(requests, null);
    },
    (err) => {
      console.error('listenForBookingRequests error', err);
      callback([], err);
    }
  );
}

/* ============================================================
   BERTH WRITE OPERATIONS
   ============================================================ */

export async function updateBerthStatus(clientId, berthId, newStatus, userId, expected = null) {
    if (coordinatedOccupancyEnabled()) {
        requireBerthContext(berthContext(clientId));
        return changeBerthOccupancy('SET_STATUS', berthId, expected, { status: newStatus });
    }
  const data = {
    status: newStatus,
    lastModified: Date.now(),
    lastModifiedBy: String(userId ?? ''),
    syncedAt: 0
  };

  // Clear boat assignment if moving away from OCCUPIED (matches Android)
  if (newStatus !== 'OCCUPIED') {
    data.boatId = null;
    data.assignedBoatName = null;
    data.assignedDate = null;
    data.expectedEndDate = null;
  }

  await updateScopedBerth(berthContext(clientId), berthId, data, expected);
  console.log('[db] Berth', berthId, 'status →', newStatus);
}

export async function updateBerth(berthId, userId, fields) {
    if (coordinatedOccupancyEnabled()) {
        const context = berthContext();
        const resolved = await resolveBerth(context, berthId);
        if (String(fields.status || 'AVAILABLE').toUpperCase() !==
                String(resolved.data.status || 'AVAILABLE').toUpperCase()) {
            throw new Error('Use the berth status action to change occupancy status, then reopen Edit Berth.');
        }
    }
  await updateScopedBerth(berthContext(), berthId, {
    dockName:     fields.dockName,
    berthNumber:  fields.berthNumber,
    length:       Number(fields.length) || 0,
    width:        Number(fields.width)  || 0,
    depth:        Number(fields.depth)  || 0,
    hasElectric:  !!fields.hasElectric,
    hasWater:     !!fields.hasWater,
    shorePowerAmps: fields.hasElectric ? (fields.shorePowerAmps ?? null) : null,
    shorePowerVoltage: fields.hasElectric ? (fields.shorePowerVoltage ?? null) : null,
    shorePowerPhase: fields.hasElectric ? (fields.shorePowerPhase || null) : null,
    shorePowerConnections: fields.hasElectric ? (fields.shorePowerConnections ?? null) : null,
    status:       (fields.status || 'AVAILABLE').toUpperCase(),
    lastModified: Date.now(),
    lastModifiedBy: String(userId ?? ''),
    syncedAt: 0
  });
  console.log('[db] Berth', berthId, 'updated');
}

export async function deleteBerth(berthId) {
  await deleteScopedBerth(berthContext(), berthId);
  console.log('[db] Deleted berth', berthId);
}

/* ============================================================
   ASSIGN BOAT TO BERTH
   Mirrors BoatFragment.saveAssignmentWithDates()
   ============================================================ */
export async function assignBoatToBerth(berthId, boat, userId, expected = null) {
    if (coordinatedOccupancyEnabled()) {
        const context = berthContext();
        if (Number(boat.clientId) !== context.clientId) {
            throw berthError(7);
        }
        return changeBerthOccupancy('ASSIGN', berthId, expected, { boatId: Number(boat.id) });
    }
  const context = berthContext();
  if (Number(boat.clientId) !== context.clientId) throw berthError(7);
  await updateScopedBerth(context, berthId, {
    boatId:           Number(boat.id),
    assignedBoatName: boat.name || '',
    status:           'OCCUPIED',
    assignedDate:     Date.now(),
    actualEndDate:    null,
    lastModified:     Date.now(),
    lastModifiedBy:   String(userId ?? ''),
    syncedAt:         0
  }, expected);
  console.log('[db] Boat', boat.id, 'assigned to berth', berthId);
}

export async function releaseBoatFromBerth(berthId, userId, expected = null) {
    if (coordinatedOccupancyEnabled()) {
        return changeBerthOccupancy('RELEASE', berthId, expected);
    }
  await updateScopedBerth(berthContext(), berthId, {
    boatId:           null,
    assignedBoatName: null,
    status:           'AVAILABLE',
    assignedDate:     null,
    expectedEndDate:  null,
    actualEndDate:    Date.now(),
    lastModified:     Date.now(),
    lastModifiedBy:   String(userId ?? ''),
    syncedAt:         0
  }, expected);
  console.log('[db] Boat released from berth', berthId);
}

/* ============================================================
   PORTFOLIO (multi-marina) — reads user's memberships
   ============================================================ */

/**
 * Fetch all marinas the user has access to.
 * 1. Read user_marina_memberships filtered by userId
 * 2. Fetch corresponding clients docs
 * Returns an array of { id, name, countryCode, role, isActive }
 */
export async function getMyMarinas(firebaseUid, userId = 0) {
  const uid = String(firebaseUid || '').trim();

  if (!uid) {
    return [];
  }

  /*
   * Load the authenticated identity first.
   * This always gives us the user's authorised base marina.
   */
  const identityReference = doc(
    db,
    'firebase_identities',
    uid
  );

  const identitySnapshot = await measureStartup('Portfolio identity read', () => getDoc(identityReference));

  if (!identitySnapshot.exists()) {
    console.error(
      '[portfolio] Firebase identity document not found'
    );

    return [];
  }

  const identity = identitySnapshot.data();

  if (Number(identity.isActive) !== 1) {
    console.error(
      '[portfolio] Firebase identity is inactive'
    );

    return [];
  }

  const memberships = new Map();

  const baseClientId =
    Number(identity.baseClientId || 0);

  if (baseClientId > 0) {
    memberships.set(baseClientId, {
      clientId: baseClientId,
      role: identity.baseRole || 'staff'
    });
  }

  /*
   * Add any additional portfolio memberships.
   * If this query is unavailable, the base marina still loads.
   */
  try {
    const membershipQuery = query(
      collection(db, 'user_marina_memberships'),
      where('firebaseUid', '==', uid)
    );

    const membershipSnapshot =
      await measureStartup('Portfolio membership query', () => getDocs(membershipQuery));

    const byClient = new Map();
    for (const membershipDocument of membershipSnapshot.docs) {
      const data = membershipDocument.data(), clientId = data.clientId;
      if (!Number.isSafeInteger(clientId) || clientId <= 0 || data.firebaseUid !== uid
          || data.userId !== identity.userId) continue;
      const canonical = membershipDocument.id === `${uid}_${clientId}`;
      const legacy = membershipDocument.id === `${identity.userId}_${clientId}`;
      if (!canonical && !legacy) continue;
      const group = byClient.get(clientId) || {};
      group[canonical ? 'canonical' : 'legacy'] = data;
      byClient.set(clientId, group);
    }
    for (const [clientId, group] of byClient) {
      const data = group.canonical || group.legacy;
      const conflict = group.canonical && group.legacy &&
        (group.legacy.isActive !== 1 || group.canonical.role !== group.legacy.role);
      if (conflict || data.isActive !== 1 || !['admin','manager','staff','inspector','viewer','dockmaster'].includes(data.role)) {
        memberships.delete(clientId);
      } else {
        memberships.set(clientId, {clientId, role: data.role});
      }
    }
  } catch (error) {
    console.warn(
      '[portfolio] Additional memberships unavailable; using base marina',
      error
    );
  }

  if (!memberships.size) {
    return [];
  }

  const marinas = [];

  /*
   * Load each authorised marina separately.
   * One unavailable marina will no longer break the whole Dashboard.
   */
  for (const membership of memberships.values()) {
    try {
      const clientQuery = query(
        collection(db, 'clients'),
        where('id', '==', membership.clientId)
      );

      const clientSnapshot = await measureStartup('Marina details query', () => getDocs(clientQuery));

      if (clientSnapshot.empty) {
        console.warn(
          `[portfolio] Client ${membership.clientId} not found`
        );

        continue;
      }

      const client = clientSnapshot.docs[0].data();

      marinas.push({
        id: membership.clientId,
        name:
          client.name ||
          `Marina ${membership.clientId}`,
        countryCode:
          String(client.countryCode || '')
            .toUpperCase() || null,
        slug: client.slug || '',
        clientType: client.clientType,
        occupancyProtocolVersion: client.occupancyProtocolVersion === 1 ? 1 : 0,
        bookingProtocolVersion: client.bookingProtocolVersion === 1 ? 1 : 0,
        isActive: Number(client.isActive ?? 1),
        role: membership.role
      });
    } catch (error) {
      console.error(
        `[portfolio] Client ${membership.clientId} could not be loaded`,
        error
      );
    }
  }

  marinas.sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  return marinas;
}

export async function resolveAssignedYacht(uid, userId, clientId) {
  const workspace = await getDocFromServer(doc(db, 'clients', String(clientId)));
  if (!workspace.exists() || workspace.metadata.hasPendingWrites
      || workspace.data().clientType !== 'yacht_operator') {
    throw new Error('Could not verify the yacht workspace.');
  }

  const membership = await getDocFromServer(doc(db, 'user_marina_memberships', `${uid}_${clientId}`));
  const assignment = membership.data();
  if (!assignment || membership.metadata.hasPendingWrites || assignment.firebaseUid !== uid
      || assignment.userId !== Number(userId) || assignment.clientId !== clientId
      || assignment.isActive !== 1) {
    throw new Error('Could not verify your active yacht membership.');
  }
  const boatId = assignment.boatId;
  if (!Number.isSafeInteger(boatId) || boatId <= 0) {
    throw new Error('Ask your workspace administrator to assign you a yacht.');
  }

  const boats = await getDocsFromServer(query(collection(db, 'boats'),
    where('clientId', '==', clientId), where('id', '==', boatId)));
  if (boats.size !== 1 || boats.docs[0].metadata.hasPendingWrites) {
    throw new Error('Could not verify the assigned yacht in this workspace.');
  }
  const boat = boats.docs[0];
  return { ...boat.data(), id: boatId, _docId: boat.id };
}

export async function getMarinaStats(clientId) {
  const berthsQuery = query(
    collection(db, 'berths'),
    where('clientId', '==', Number(clientId))
  );

  const berthsSnapshot = await getDocs(berthsQuery);

  let total = 0;
  let occupied = 0;
  let available = 0;
  let maintenance = 0;

  berthsSnapshot.forEach((berthDocument) => {
    const berth = berthDocument.data();
    const status = String(berth.status || '').toUpperCase();

    total++;

    if (status === 'OCCUPIED') {
      occupied++;
    } else if (status === 'AVAILABLE') {
      available++;
    } else if (status === 'MAINTENANCE') {
      maintenance++;
    }
  });

  const occupancyRate = total > 0
    ? Math.round((occupied / total) * 100)
    : 0;

  return {
    total,
    occupied,
    available,
    maintenance,
    occupancyRate
  };
}

/* ============================================================
   UTILITY READINGS
   ============================================================ */

export function listenForUtilityReadings(clientId, berthId, callback) {
  if (!clientId || !berthId) { callback([], null); return () => {}; }

  const q = query(
    collection(db, 'utility_readings'),
    where('clientId', '==', clientId),
    where('berthId', '==', berthId)
  );

  return onSnapshot(q, (snap) => {
    const readings = snap.docs.map(d => {
      const data = d.data();
      return {
        _docId:      d.id,
        id:          Number(data.id ?? d.id),
        clientId:    Number(data.clientId ?? clientId),
        berthId:     Number(data.berthId ?? berthId),
        assetId:     data.assetId == null ? null : Number(data.assetId),
        utilityType: data.utilityType || '',
        readingMode: data.readingMode || 'CUMULATIVE',
        readingType: data.readingType || '',
        value:       data.value,
        unit:        data.unit || '',
        notes:       data.notes || '',
        recordedAt:  data.recordedAt,
        deletedAt:   data.deletedAt,
        isVoided:    data.isVoided,
        source:       data.source || 'MANUAL',
        voidedAt:     data.voidedAt || 0,
        voidedBy:     data.voidedBy || '',
        voidReason:   data.voidReason || '',
        correctionOf: data.correctionOf || null
      };
    });
    callback(readings, null);
  }, (err) => {
    console.error('listenForUtilityReadings error', err);
    callback([], err);
  });
}

export async function nextUtilityReadingId(clientId) {
  const q = query(collection(db, 'utility_readings'), where('clientId', '==', clientId));
  const snap = await getDocs(q);
  let max = 0;
  snap.forEach(d => {
    const n = Number(d.data().id ?? 0);
    if (n > max) max = n;
  });
  return max + 1;
}

export async function createUtilityReading(clientId, userId, fields) {
  clientId = Number(clientId);
  checkBillingClient(clientId);
  const unit = String(fields.unit || '').trim().toUpperCase();
  const mode = String(fields.readingMode || '').trim().toUpperCase();
  const type = String(fields.utilityType || '').trim().toUpperCase();
  const amount = String(fields.value ?? '').trim() ? Number(fields.value) : NaN;
  const validUnit = mode==='INSTANTANEOUS'
    ? type==='ELECTRICITY' && unit==='KW' || ['WATER','WASTEWATER'].includes(type) && unit==='L/MIN'
    : type==='ELECTRICITY' && unit==='KWH' || ['WATER','WASTEWATER'].includes(type) && ['L','M3','M³'].includes(unit);
  if (!Number.isFinite(amount) || amount<0 || !validUnit || !['CUMULATIVE','INTERVAL','INSTANTANEOUS'].includes(mode))
    throw new Error('Invalid utility reading value, mode or unit');
  const context = berthContext(clientId);
  const berth = await resolveBerth(context, Number(fields.berthId));
  const newId = await nextUtilityReadingId(clientId);

  const data = {
    id:            newId,
    clientId:      clientId,
    berthId:       Number(fields.berthId),
    assetId:       null,
    utilityType:   fields.utilityType,     // ELECTRICITY | WATER | WASTEWATER
    readingType:   fields.readingType,     // ENERGY | WATER_VOLUME | WASTEWATER_VOLUME
    readingMode:   fields.readingMode,     // CUMULATIVE | INTERVAL | INSTANTANEOUS
    value:         Number(fields.value),
    unit:          fields.unit,            // kWh | L
    notes:         fields.notes || '',
    source:        'MANUAL',
    recordedAt:    Date.now(),
    lastModified:  Date.now(),
    lastModifiedBy: String(userId ?? '')
    ,correctionOf: fields.correctionOf || null
  };

  const ref = doc(db, 'utility_readings', `${clientId}_${newId}`);
  await runTransaction(db, async transaction => {
    checkBillingClient(clientId);
    const live = await transaction.get(berth.ref);
    requireBerthContext(context);
    if (!live.exists() || live.data().clientId !== clientId || live.data().id !== Number(fields.berthId)) {
      throw new Error('Berth changed. Reopen the reading form.');
    }
    if ((await transaction.get(ref)).exists()) {
      throw new Error('A reading already uses this ID. Refresh and retry; no reading was overwritten.');
    }
    requireBerthContext(context);
    transaction.set(ref, data);
  });
  console.log('[db] Utility reading created', newId);
  return newId;
}

async function readingChargeRefs(clientId, reading) {
  const charges = await getDocsFromServer(query(
    collection(db, 'utility_charges'),
    where('clientId', '==', Number(clientId))
  ));
  return charges.docs.filter(snapshot => {
    const charge = snapshot.data();
    return Number(charge.berthId) === Number(reading.berthId)
      && [charge.fromReadingId, charge.toReadingId].some(id => id != null && Number(id) === Number(reading.id));
  }).map(snapshot => snapshot.ref);
}

async function checkReadingChange(transaction, context, original, reading, chargeRefs) {
  const current = original.data();
  if (!original.exists() || current.clientId !== context.clientId
      || Number(current.berthId) !== Number(reading.berthId)
      || Number(current.id) !== Number(reading.id)
      || current.voidedAt || current.isVoided || current.deletedAt) {
    throw new Error('This reading changed or was already corrected. Refresh before retrying.');
  }
  const charges = await Promise.all(chargeRefs.map(ref => transaction.get(ref)));
  requireBerthContext(context);
  if (charges.some(charge => charge.data()?.billed)) {
    throw new Error('This reading is linked to an invoice. Review the invoice before changing the reading.');
  }
}

export async function voidUtilityReading(clientId, reading, userId, reason = '') {
  const context = berthContext(clientId);
  if (Number(reading?.clientId) !== context.clientId || !reading?._docId) {
    throw new Error('Invalid utility reading');
  }
  const ref = doc(db, 'utility_readings', String(reading._docId));
  const chargeRefs = await readingChargeRefs(clientId, reading);
  await runTransaction(db, async transaction => {
    const original = await transaction.get(ref);
    await checkReadingChange(transaction, context, original, reading, chargeRefs);
    transaction.update(ref, {
      voidedAt: Date.now(),
      voidedBy: String(userId ?? ''),
      voidReason: String(reason || '').trim(),
      lastModified: Date.now(),
      lastModifiedBy: String(userId ?? '')
    });
  });
}

export async function correctUtilityReading(clientId, reading, userId, fields) {
  clientId = Number(clientId);
  checkBillingClient(clientId);
  if (Number(reading?.clientId) !== Number(clientId) || !reading?._docId) throw new Error('Invalid utility reading');
  const context = berthContext(clientId);
  if (Number(fields.berthId) !== Number(reading.berthId)) {
    throw new Error('The correction belongs to a different berth.');
  }
  const chargeRefs = await readingChargeRefs(clientId, reading);
  const unit = String(fields.unit || '').trim().toUpperCase();
  const mode = String(fields.readingMode || '').trim().toUpperCase();
  const type = String(fields.utilityType || '').trim().toUpperCase();
  const amount = String(fields.value ?? '').trim() ? Number(fields.value) : NaN;
  const validUnit = mode === 'INSTANTANEOUS'
    ? type === 'ELECTRICITY' && unit === 'KW' || ['WATER', 'WASTEWATER'].includes(type) && unit === 'L/MIN'
    : type === 'ELECTRICITY' && unit === 'KWH' || ['WATER', 'WASTEWATER'].includes(type) && ['L','M3','M³'].includes(unit);
  if (!Number.isFinite(amount) || amount < 0 || !validUnit || !['CUMULATIVE','INTERVAL','INSTANTANEOUS'].includes(mode))
    throw new Error('Invalid utility reading value, mode or unit');
  const newId = await nextUtilityReadingId(clientId);
  const now = Date.now();
  const replacement = {
    id:newId, clientId:Number(clientId), berthId:Number(fields.berthId), assetId:reading.assetId ?? null,
    utilityType:type, readingType:fields.readingType, readingMode:mode, value:amount,
    unit:fields.unit, notes:fields.notes || '', source:'MANUAL', recordedAt: Number(reading.at || reading.recordedAt || now),
    correctionOf:reading._docId, createdAt:now, lastModified:now, lastModifiedBy:String(userId ?? '')
  };
  const replacementRef = doc(db, 'utility_readings', `${clientId}_${newId}`);
  const originalRef = doc(db, 'utility_readings', String(reading._docId));
  await runTransaction(db, async transaction => {
    checkBillingClient(clientId);
    const [existingReplacement, original] = await Promise.all([
      transaction.get(replacementRef), transaction.get(originalRef)
    ]);
    if (existingReplacement.exists()) {
      throw new Error('A reading already uses this ID. Refresh and retry; no reading was overwritten.');
    }
    await checkReadingChange(transaction, context, original, reading, chargeRefs);
    transaction.set(replacementRef, replacement);
    transaction.update(originalRef, {
      voidedAt:now, voidedBy:String(userId ?? ''), voidReason:'Corrected', correctedBy:String(newId),
      lastModified:now, lastModifiedBy:String(userId ?? '')
    });
  });
  return newId;
}

/* ============================================================
   UTILITY TARIFFS
   ============================================================ */

/**
 * Get the active tariff for a given utility type at a given moment.
 * Returns { pricingMode, pricePerUnit, unit, effectiveFrom } or null.
 */
export async function getActiveTariff(clientId, utilityType, at = Date.now()) {
  const snap = await getDocs(query(
    collection(db, 'utility_tariffs'),
    where('clientId', '==', Number(clientId)),
    where('utilityType', '==', utilityType)
  ));
  const sorted = snap.docs.map(d => d.data())
    .filter(t => Number(t.effectiveFrom || 0) <= at
      && (t.effectiveTo == null || Number(t.effectiveTo) > at))
    .sort((a, b) => Number(b.effectiveFrom || 0) - Number(a.effectiveFrom || 0)
      || Number(b.createdAt || 0) - Number(a.createdAt || 0));
  const t = sorted[0];
  return t ? {
    pricingMode: t.pricingMode || 'METERED',
    pricePerUnit: Number(t.pricePerUnit ?? 0),
    unit: t.unit || '', currency: savedCurrency(t.currency),
    effectiveFrom: Number(t.effectiveFrom ?? 0)
  } : null;
}

export async function prepareUtilityInvoice(clientId, berth) {
  checkBillingClient(clientId);
  const berthId = Number(berth?.id || 0);
  const boatId = Number(berth?.boatId || 0);
  if (!boatId) throw new Error('No boat assigned to this berth');

  const context = berthContext(clientId);
  const resolved = await resolveBerth(context, berthId);
  const assignedAt = Number(resolved.data.assignedDate || 0);
  if (Number(berth.clientId) !== context.clientId || Number(resolved.data.boatId) !== boatId
      || assignedAt !== Number(berth.assignedDate || 0)) {
    throw new Error('Berth assignment changed. Reopen Berth Details.');
  }

  const [readingSnap, boatSnap, chargeSnap] = await Promise.all([
    getDocsFromServer(query(
      collection(db, 'utility_readings'),
      where('clientId', '==', clientId),
      where('berthId', '==', berthId)
    )),
    getDocsFromServer(query(collection(db, 'boats'), where('clientId', '==', clientId))),
    getDocsFromServer(query(collection(db, 'utility_charges'), where('clientId', '==', clientId)))
  ]);
  checkBillingClient(clientId);

  const boatDoc = boatSnap.docs.find(d => Number(d.data().id || 0) === boatId);
  const customerId = Number(boatDoc?.data().customerId || 0);
  if (!boatDoc || !Number.isSafeInteger(customerId) || customerId <= 0)
    throw new Error('Assign a customer to this boat before generating a utility invoice');
  const readings = readingSnap.docs.map(d => ({
    ...d.data(),
    _docId: d.id,
    id: Number(d.data().id || 0),
    value: d.data().value,
    recordedAt: d.data().recordedAt
  }));
  const existing = new Map(chargeSnap.docs.map(d => [d.data().chargeKey, {
    _docId: d.id,
    ...d.data()
  }]));
  const charges = [];

  // A cumulative interval crossing a change of vessel has no reliable split.
  // Keep the complete history visible, but start a new baseline for this stay.
  const stayReadings = readings.filter(reading => {
    const at = reading.recordedAt?.toMillis?.()
      ?? (Number.isFinite(reading.recordedAt?.seconds) ? reading.recordedAt.seconds * 1000 : Number(reading.recordedAt));
    return !assignedAt || !Number.isFinite(at) || at <= 0 || at >= assignedAt;
  });
  const consumption = utilitySegments(clientId, stayReadings);
  const issues = consumption.issues.filter(issue => !issue.informational);
  if (issues.length) {
    const error = new Error('Utility invoice blocked. Review the flagged readings in Reading History.');
    error.utilityReadingIssues = issues;
    throw error;
  }
  const latestCumulative = new Map();
  for (const segment of consumption.segments) {
    if (segment.mode === 'CUMULATIVE') {
      latestCumulative.set(segment.key, segment);
    }
  }
  const candidates = consumption.segments.filter(segment =>
    segment.mode === 'INTERVAL' || latestCumulative.get(segment.key) === segment
  );
  for (const segment of candidates) {
    const {type, quantity, unit, from:previous, to:latest} = segment;
    if (quantity===0) continue;
    const tariff = await getActiveTariff(clientId, type, segment.at);
    if (!tariff) throw new Error(`No ${type.toLowerCase()} tariff is configured`);
    if (tariff.pricingMode === 'INCLUDED') continue;
    if (tariff.pricingMode !== 'METERED') throw new Error('Unsupported utility pricing mode');
    const tariffUnit = String(tariff.unit).trim().toUpperCase();
    const factor = ['WATER','WASTEWATER'].includes(type) && ['M3','M³'].includes(tariffUnit) ? 1000 : 1;
    if (!(type==='ELECTRICITY' && tariffUnit==='KWH' || ['WATER','WASTEWATER'].includes(type) && ['L','M3','M³'].includes(tariffUnit)) ||
        !Number.isFinite(tariff.pricePerUnit) || tariff.pricePerUnit<0) throw new Error('Invalid utility tariff unit or rate');
    const rate = tariff.pricePerUnit/factor;
    // Preserve existing cumulative charge keys so previously billed pairs remain billed.
    const chargeKey = segment.mode==='CUMULATIVE'
      ? `${clientId}_${berthId}_${type}_${previous.id}_${latest.id}`
      : `${clientId}_${berthId}_${type}_INTERVAL_${encodeURIComponent(latest._docId || latest.id)}`;
    const prior = existing.get(chargeKey);
    if (prior?.billed || (prior && Number(prior.boatId) !== boatId)) {
      continue;
    }

    const amount = quantity * rate;
    if (!Number.isFinite(amount)) {
      throw new Error('Invalid utility charge amount');
    }
    if (amount === 0) {
      continue;
    }

    const chargeRef = doc(db, 'utility_charges', chargeKey);
    const charge = await runTransaction(db, async tx => {
      const [stored, live] = await Promise.all([tx.get(chargeRef), tx.get(resolved.ref)]);
      requireBerthContext(context);
      const assignment = live.data();
      if (!live.exists() || assignment.clientId !== context.clientId || assignment.id !== berthId
          || Number(assignment.boatId) !== boatId || Number(assignment.assignedDate || 0) !== assignedAt) {
        throw new Error('Berth assignment changed. Reopen Berth Details.');
      }
      if (stored.exists()) {
        const previousCharge = stored.data();
        if (previousCharge.billed || Number(previousCharge.boatId) !== boatId) {
          return previousCharge;
        }
        if (Number(previousCharge.clientId) !== context.clientId || Number(previousCharge.berthId) !== berthId
            || Number(previousCharge.customerId) !== customerId) {
          throw new Error('Utility charge changed. Review the pending charge.');
        }
      }

      const prepared = {
        _docId: chargeKey,
        chargeKey, clientId, berthId, boatId, customerId,
        berthDocId: resolved.ref.id,
        boatDocId: boatDoc.id,
        assignedAt,
        readingDocIds: [previous?._docId, latest._docId].filter(Boolean),
        utilityType: type,
        unit,
        readingMode: segment.mode,
        fromReadingId: previous?.id ?? null,
        toReadingId: latest.id,
        fromValue: previous?.value ?? null,
        toValue: latest.value,
        quantity, rate, amount,
        currency: savedCurrency(tariff.currency),
        billed: false,
        invoiceId: null,
        invoiceDocId: null,
        createdAt: stored.data()?.createdAt ?? Date.now()
      };
      tx.set(chargeRef, prepared, { merge: true });
      return prepared;
    });
    requireBerthContext(context);
    if (charge.billed !== true && Number(charge.boatId) === boatId) {
      if (Number(charge.customerId) !== customerId) {
        throw new Error('Customer changed. Review the pending utility charge.');
      }
      charges.push(charge);
    }
  }

  if (!charges.length && stayReadings.length < readings.length) {
    throw new Error('No unbilled usage for the current stay. Cumulative meters need two readings during this assignment.');
  }
  if (!charges.length) throw new Error('No unbilled utility charges');

  checkBillingClient(clientId);
  const groups = new Map();
  for (const charge of charges) {
    const currency = savedCurrency(charge.currency);
    if (!groups.has(currency)) groups.set(currency, []);
    groups.get(currency).push(charge);
  }
  const drafts = [...groups].map(([currency, items]) => ({
    clientId, boatId, customerId, currency, category: 'UTILITIES',
    amount: Number(items.reduce((sum, c) => sum + Number(c.amount || 0), 0).toFixed(currencyDigits(currency))),
    description: items.map(c =>
      `${c.utilityType === 'WASTEWATER' ? itUI('Wastewater') : c.utilityType === 'WATER' ? itUI('Water') : itUI('Electricity')}: ` +
      `${Number(c.quantity).toFixed(2)} ${c.unit} @ ` +
      `${currency} ${Number(c.rate).toFixed(4)}/${c.unit} = ${money(c.amount, currency)}`
    ).join('\n'),
    utilityChargeDocIds: items.map(c => c._docId),
    vatSources: items.map(c => ({id: c._docId, description: c.utilityType === 'WASTEWATER'
      ? itUI('Wastewater') : c.utilityType === 'WATER' ? itUI('Water') : itUI('Electricity'),
      amountMinor: Math.round(c.amount * 100)}))
  }));
  return drafts.length === 1 ? drafts[0] : { groups: drafts };
}


/* ============================================================
   SAVE TARIFFS
   ============================================================ */

export async function saveTariff(clientId, userId, fields) {
  return saveUtilityTariffs(clientId, userId, [fields]);
}

export async function saveUtilityTariffs(clientId, userId, rates) {
  const context = berthContext(clientId);
  const currency = await marinaCurrency(clientId);
  const types = new Set();
  const changes = rates.map(rate => {
    if (rate.currency !== currency) {
      throw new Error('Marina currency changed. Reopen utility rates.');
    }
    if (types.has(rate.utilityType) || !['ELECTRICITY', 'WATER', 'WASTEWATER'].includes(rate.utilityType)
        || !['METERED', 'INCLUDED'].includes(rate.pricingMode)
        || !Number.isFinite(rate.effectiveFrom) || !Number.isFinite(rate.pricePerUnit) || rate.pricePerUnit < 0) {
      throw new Error('Enter a valid utility, effective date and rate.');
    }
    types.add(rate.utilityType);
    return { rate, ref: doc(db, 'utility_tariffs', context.clientId + '_' + crypto.randomUUID()) };
  });

  const snapshot = await getDocsFromServer(query(
    collection(db, 'utility_tariffs'),
    where('clientId', '==', context.clientId)
  ));
  const records = snapshot.docs.filter(record => types.has(record.data().utilityType));
  await runTransaction(db, async tx => {
    requireBerthContext(context);
    const existing = await Promise.all(records.map(record => tx.get(record.ref)));
    requireBerthContext(context);
    const now = Date.now();
    for (const [index, { rate, ref }] of changes.entries()) {
      let nextStart = null;
      for (const record of existing) {
        const prior = record.data();
        if (!record.exists() || prior.clientId !== context.clientId || prior.utilityType !== rate.utilityType) {
          continue;
        }
        const start = Number(prior.effectiveFrom || 0);
        if (start > rate.effectiveFrom) {
          nextStart = nextStart == null ? start : Math.min(start, nextStart);
        } else if (prior.effectiveTo == null || Number(prior.effectiveTo) > rate.effectiveFrom) {
          tx.update(record.ref, { active: false, effectiveTo: rate.effectiveFrom, updatedAt: now });
        }
      }
      tx.set(ref, {
        id: now + index,
        clientId: context.clientId,
        currency,
        utilityType: rate.utilityType,
        unit: rate.unit,
        pricingMode: rate.pricingMode,
        pricePerUnit: rate.pricePerUnit,
        effectiveFrom: rate.effectiveFrom,
        effectiveTo: nextStart,
        active: nextStart == null,
        createdAt: now,
        updatedAt: now,
        lastModifiedBy: String(userId || '')
      });
    }
  });
}

/* ============================================================
   USERS
   ============================================================ */
export function listenForUsers(clientId, callback) {
  if (!clientId || clientId <= 0) { callback([], null); return () => {}; }

  const q = query(
    collection(db, 'users'),
    where('clientId', '==', clientId)
  );

  return onSnapshot(q, (snap) => {
    const users = snap.docs.map(d => {
      const data = d.data();
      return {
        _docId:        d.id,
        id:            Number(data.userId ?? data.id ?? d.id),
        name:          data.name  || '',
        email:         data.email || '',
        role:          data.role  || 'staff',
        clientId:      Number(data.clientId ?? clientId)
      };
    });
    callback(users, null);
  }, (err) => {
    console.error('listenForUsers error', err);
    callback([], err);
  });
}

/* ============================================================
   CUSTOMER CREATION AND BULK IMPORT
   ============================================================ */
export async function createCustomer(clientId, userId, fields) {
  const cid = Number(clientId);
  const snap = await getDocs(query(collection(db, 'customers'), where('clientId', '==', cid)));
  let maxId = 0;
  snap.forEach(d => {
    const id = Number(d.data().id || 0);
    if (id > maxId) maxId = id;
  });

  const now = Date.now();
  return createNumberedRecord('customers', cid, maxId + 1, {
    clientId: cid,
    name: fields.name,
    email: fields.email || '',
    phone: fields.phone || '',
    notes: fields.notes || '',
    isPreferred: !!fields.isPreferred,
    createdDate: now,
    lastModified: now,
    lastModifiedBy: String(userId || 0),
    syncTime: serverTimestamp(),
    syncedAt: 0
  });
}

export async function importCustomersFromRows(clientId, userId, rows, onProgress, { updateMatches = false, isCurrent = () => true } = {}) {
  const cid = Number(clientId);

  // 1. Load existing customers for duplicate detection
  const existingSnap = await getDocs(
    query(collection(db, 'customers'), where('clientId', '==', cid))
  );

  const existingNames = new Set();
  const existingEmails = new Set();
  const matchesByEmail = new Map();
  let maxId = 0;

  existingSnap.forEach(d => {
    const data = d.data();
    const n = (data.name  || '').trim().toLowerCase();
    const e = (data.email || '').trim().toLowerCase();
    if (n) existingNames.add(n);
    if (e) {
      existingEmails.add(e);
      if (!matchesByEmail.has(e)) matchesByEmail.set(e, []);
      matchesByEmail.get(e).push({ name: n, ref: d.ref });
    }
    const v = Number(data.id || 0);
    if (v > maxId) maxId = v;
  });

  let nextId = maxId + 1;
  let success = 0;
  let skipped = 0;
  let updated = 0;
  let restored = 0;
  const errors = [];
  const skippedRows = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const lineNo = i + 2; // +1 header +1 zero-index

    try {
      if (!isCurrent()) throw new Error('Marina changed during import.');
      const name  = (row.name  || '').trim();
      const email = (row.email || '').trim();
      const phone = (row.phone || '').trim();
      const notes = (row.notes || '').trim();

      if (!name) {
        throw new Error('name is required');
      }

      const memberStatus = normalizeMemberStatus(row.status);
      if (!memberStatus) throw new Error('Unknown member status');

      // Duplicate check — name OR email
      const lowerName  = name.toLowerCase();
      const lowerEmail = email.toLowerCase();

      if (existingNames.has(lowerName) ||
          (lowerEmail && existingEmails.has(lowerEmail))) {
        const matches = matchesByEmail.get(lowerEmail);
        if (matches?.length === 1 && matches[0].name === lowerName) {
          const result = await runTransaction(db, async transaction => {
            const snapshot = await transaction.get(matches[0].ref);
            const data = snapshot.data();
            if (!isCurrent() || Number(data?.clientId) !== cid
                || (data.name || '').trim().toLowerCase() !== lowerName
                || (data.email || '').trim().toLowerCase() !== lowerEmail) {
              throw new Error('Member or marina changed during import.');
            }
            const removed = data.removedAt || Number(data.isActive) === 0;
            const changes = removed ? { isActive: 1, removedAt: null, removedBy: null } : {};
            if ((removed || updateMatches) && String(row.status ?? '').trim() && data.memberStatus !== memberStatus) {
              changes.memberStatus = memberStatus;
            }
            if (!Object.keys(changes).length) return 'skipped';
            transaction.update(matches[0].ref, {
              ...changes, lastModified: Date.now(), lastModifiedBy: String(userId || 0),
              syncTime: serverTimestamp(), syncedAt: 0
            });
            return removed ? 'restored' : 'updated';
          });
          if (result === 'restored') restored++;
          else if (result === 'updated') updated++;
          else {
            skipped++;
            skippedRows.push({ lineNo, name, reason: 'Member already exists. No status change was applied.' });
          }
        } else {
          skipped++;
          skippedRows.push({ lineNo, name, reason: 'Existing records do not have a unique matching name and email.' });
        }
        onProgress?.(success + updated + restored, skipped, rows.length);
        continue;
      }

      const now = Date.now();
      const id = await createNumberedRecord('customers', cid, nextId, {
        clientId: cid,
        name,
        email,
        phone,
        notes,
        memberStatus,
        isPreferred: false,
        createdDate: now,
        lastModified: now,
        lastModifiedBy: String(userId || 0),
        syncTime: serverTimestamp(),
        syncedAt: 0
      }, isCurrent);

      existingNames.add(lowerName);
      if (lowerEmail) existingEmails.add(lowerEmail);
      nextId = id + 1;
      success++;
    } catch (err) {
      console.error('[import customers] row failed', err);
      errors.push(`Line ${lineNo}: ${err.message || 'write failed'}`);
    }

    onProgress?.(success + updated + restored, skipped, rows.length);
  }

  return { success, updated, restored, skipped, skippedRows, failed: errors.length, errors };
}

/* ============================================================
   CREW BULK IMPORT
   ============================================================ */
let lastCrewId = 0;

export async function createCrewMember(clientId, boatId, userId, { name, email, role, notes }) {
  const now = Date.now();
  // Keep the numeric ID used by crew links, independently of the Firestore document ID.
  const suffix = crypto.getRandomValues(new Uint16Array(1))[0] & 1023;
  const id = lastCrewId = Math.max(lastCrewId + 1, now * 1024 + suffix);
  await setDoc(doc(collection(db, 'crew')), {
    id,
    clientId: Number(clientId),
    boatId: Number(boatId),
    name,
    email,
    role: role || '',
    notes: notes || '',
    status: 'OFF DUTY',
    createdAt: now,
    lastModified: now,
    lastModifiedBy: String(userId || 0),
    syncTime: serverTimestamp(),
    syncedAt: 0
  });
  return id;
}

export async function importCrewFromRows(clientId, userId, rows, onProgress, assignedBoatId = 0) {
  const cid = Number(clientId);

  // Load existing crew for duplicate detection
  const existingSnap = await getDocs(
    query(collection(db, 'crew'), where('clientId', '==', cid))
  );

  const existingKeys = new Set(); // "name|email" lowercase

  existingSnap.forEach(d => {
    const data = d.data();
    const n = (data.name  || '').trim().toLowerCase();
    const e = (data.email || '').trim().toLowerCase();
    if (n && e && (!assignedBoatId || data.boatId === assignedBoatId)) existingKeys.add(`${n}|${e}`);
  });

  // Find active boat to associate
  let boatId = assignedBoatId || 0;
  if (!boatId) try {
    const boatsSnap = await getDocs(
      query(
        collection(db, 'boats'),
        where('clientId', '==', cid),
        where('isActive', '==', true)
      )
    );
    if (!boatsSnap.empty) {
      boatId = Number(boatsSnap.docs[0].data().id || 0);
    }
  } catch { /* ignore */ }

  let success = 0;
  let skipped = 0;
  const errors = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const lineNo = i + 2;

    try {
      const name  = (row.name  || '').trim();
      const email = (row.email || '').trim();
      const role  = (row.role  || '').trim();
      const notes = (row.notes || '').trim();

      if (!name)  { errors.push(`Line ${lineNo}: name is required`); skipped++; continue; }
      if (!email) { errors.push(`Line ${lineNo}: email is required`); skipped++; continue; }

      const key = `${name.toLowerCase()}|${email.toLowerCase()}`;
      if (existingKeys.has(key)) {
        skipped++;
        onProgress(success, skipped, rows.length);
        continue;
      }

      await createCrewMember(cid, boatId, userId, { name, email, role, notes });
      existingKeys.add(key);
      success++;
    } catch (err) {
      console.error('[import crew] row failed', err);
      errors.push(`Line ${lineNo}: ${err.message || 'write failed'}`);
    }

    onProgress(success, skipped, rows.length);
  }

  return { success, skipped, failed: errors.length, errors };
}

/* ============================================================
   DOCUMENT BULK IMPORT
   ============================================================ */
export async function importDocumentsFromRows(clientId, userId, boatId, rows, onProgress) {
  const {
    collection, query, where, getDocs, doc, setDoc, serverTimestamp
  } = await import('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js');
  const { db } = await import('./firebase.js');

  const cid = Number(clientId);

  const existingSnap = await getDocs(
    query(collection(db, 'documents'), where('clientId', '==', cid))
  );

  const existingKeys = new Set();   // name|type lowercase
  let maxId = 0;

  existingSnap.forEach(d => {
    const data = d.data();
    const n = (data.name || '').trim().toLowerCase();
    const t = (data.type || '').trim().toLowerCase();
    if (n) existingKeys.add(`${n}|${t}`);
    const v = Number(data.id || 0);
    if (v > maxId) maxId = v;
  });

  let nextId = maxId + 1;
  let success = 0;
  let skipped = 0;
  const errors = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const lineNo = i + 2;

    try {
      const name        = (row.name   || '').trim();
      const type        = (row.type   || '').trim();
      const expiryRaw   = (row.expiry || '').trim();
      const notes       = (row.notes  || '').trim();
      const filePath    = (row.file   || '').trim();

      if (!name) { errors.push(`Line ${lineNo}: name is required`); skipped++; continue; }
      if (!type) { errors.push(`Line ${lineNo}: type is required`); skipped++; continue; }

      const key = `${name.toLowerCase()}|${type.toLowerCase()}`;
      if (existingKeys.has(key)) {
        skipped++;
        onProgress(success, skipped, rows.length);
        continue;
      }

      let expiryMs = null;
      if (expiryRaw) {
        const parsed = parseDocumentDate(expiryRaw);
        if (parsed === null) {
          errors.push(`Line ${lineNo}: invalid date "${expiryRaw}". Use YYYY-MM-DD`);
          skipped++;
          onProgress(success, skipped, rows.length);
          continue;
        }
        expiryMs = parsed;
      }

      const now = Date.now();
      const cloudId = (crypto.randomUUID ? crypto.randomUUID() : `d-${now}-${nextId}`);

      await setDoc(doc(db, 'documents', cloudId), {
        id: nextId,
        clientId: cid,
        boatId: Number(boatId),
        name,
        type,
        notes,
        expiryDate: expiryMs,
        filePath,
        fileName: '',
        assignedTo: '',
        lastModified: now,
        lastModifiedBy: String(userId || 0),
        syncTime: serverTimestamp(),
        syncedAt: 0
      });

      existingKeys.add(key);
      nextId++;
      success++;
    } catch (err) {
      console.error('[import documents] row failed', err);
      errors.push(`Line ${lineNo}: ${err.message || 'write failed'}`);
    }

    onProgress(success, skipped, rows.length);
  }

  return { success, skipped, failed: errors.length, errors };
}

function parseDocumentDate(s) {
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d.getTime();
  }
  // dd/mm/yyyy fallback
  const m2 = String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m2) {
    const d = new Date(Number(m2[3]), Number(m2[2]) - 1, Number(m2[1]));
    return isNaN(d.getTime()) ? null : d.getTime();
  }
  return null;
}
