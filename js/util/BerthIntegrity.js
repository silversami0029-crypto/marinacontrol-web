import { db } from '../firebase.js';
import { store } from '../store.js';
import { getLanguage, t } from '../i18n.js';
import { collection, doc, query, where, getDocFromServer, getDocsFromServer, runTransaction }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const messages = {
  en: ['Your marina or session changed. Reopen the berth.', 'The berth reference is invalid.', 'The berth is missing or ambiguous in this marina.', 'The berth belongs to another marina or its ID changed.', 'Cannot delete this berth: booking records reference it. Keep it to preserve booking history.', 'Cannot reset or delete all berths while booking records exist.', 'Release the vessel before deleting this berth.', 'The vessel belongs to another marina.'],
  it: ['La marina o la sessione è cambiata. Riapri il posto barca.', 'Il riferimento del posto barca non è valido.', 'Il posto barca è mancante o ambiguo in questa marina.', 'Il posto barca appartiene a un’altra marina o il suo ID è cambiato.', 'Impossibile eliminare il posto barca: è collegato a prenotazioni. Mantienilo per conservare lo storico.', 'Impossibile ripristinare o eliminare tutti i posti barca mentre esistono prenotazioni.', 'Libera il posto dall’imbarcazione prima di eliminarlo.', 'L’imbarcazione appartiene a un’altra marina.'],
  tr: ['Marinanız veya oturumunuz değişti. Bağlama yerini yeniden açın.', 'Bağlama yeri referansı geçersiz.', 'Bu marinada bağlama yeri eksik veya belirsiz.', 'Bağlama yeri başka marinaya ait veya kimliği değişmiş.', 'Bu bağlama yeri silinemez: rezervasyon kayıtları ona bağlı. Geçmişi korumak için saklayın.', 'Rezervasyon kayıtları varken tüm bağlama yerleri sıfırlanamaz veya silinemez.', 'Bağlama yerini silmeden önce tekneyi çıkarın.', 'Tekne başka bir marinaya ait.'],
  ar: ['تغيرت المارينا أو الجلسة. أعد فتح المرسى.', 'مرجع المرسى غير صالح.', 'المرسى مفقود أو غير محدد بشكل فريد في هذه المارينا.', 'المرسى تابع لمارينا أخرى أو تغير معرفه.', 'لا يمكن حذف المرسى لارتباطه بسجلات حجوزات. احتفظ به للحفاظ على السجل.', 'لا يمكن إعادة ضبط أو حذف جميع المراسي مع وجود سجلات حجوزات.', 'أخلِ المرسى من القارب قبل حذفه.', 'القارب تابع لمارينا أخرى.']
};
export const berthError = index => new Error(['fr', 'el', 'es'].includes(getLanguage())
  ? t(messages.en[index])
  : (messages[getLanguage()] || messages.en)[index]);
export function berthContext(clientId = store.activeClientId) {
  const context = { clientId: Number(clientId), uid: store.authUser?.uid };
  requireBerthContext(context);
  return context;
}
export function requireBerthContext(context) {
  if (context.cancelled || !context.uid || context.uid !== store.authUser?.uid || store.marinaSwitching ||
      !Number.isSafeInteger(context.clientId) || context.clientId <= 0 ||
      context.clientId !== Number(store.activeClientId)) {
    context.cancelled = true;
    throw berthError(0);
  }
}
export function validateBerthRecord(record, clientId, id) {
  if (!record || record.clientId !== Number(clientId) || !Number.isSafeInteger(record.id) || record.id <= 0 ||
      (id != null && record.id !== Number(id))) throw berthError(3);
  return record;
}
export async function resolveBerth(context, reference) {
  requireBerthContext(context);
  const raw = String(reference ?? '');
  if (!raw || raw.includes('/')) throw berthError(1);
  let snapshot;
  if (/^[0-9]+$/.test(raw)) {
    const result = await getDocsFromServer(query(collection(db, 'berths'),
      where('clientId', '==', context.clientId), where('id', '==', Number(raw))));
    if (result.size !== 1) throw berthError(2);
    snapshot = result.docs[0];
  } else {
    const prefix = raw.match(/^([0-9]+)_([0-9]+)$/);
    if (prefix && Number(prefix[1]) !== context.clientId) throw berthError(3);
    snapshot = await getDocFromServer(doc(db, 'berths', raw));
    if (!snapshot.exists()) throw berthError(2);
    if (prefix) validateBerthRecord(snapshot.data(), context.clientId, Number(prefix[2]));
  }
  requireBerthContext(context);
  validateBerthRecord(snapshot.data(), context.clientId);
  return { ref: snapshot.ref, data: snapshot.data() };
}
export async function updateScopedBerth(context, reference, fields, expected = null) {
  const resolved = await resolveBerth(context, reference);
  await runTransaction(db, async transaction => {
    requireBerthContext(context);
    const snapshot = await transaction.get(resolved.ref);
    if (!snapshot.exists()) throw berthError(2);
    const live = validateBerthRecord(snapshot.data(), context.clientId, resolved.data.id);
    if (expected && (Number(expected.clientId) !== context.clientId || Number(expected.id) !== live.id
        || Number(expected.boatId || 0) !== Number(live.boatId || 0)
        || Number(expected.assignedDate || 0) !== Number(live.assignedDate || 0)
        || expected.status !== (live.status || 'AVAILABLE'))) {
      throw new Error('Berth assignment or status changed. Reopen the berth.');
    }
    requireBerthContext(context);
    transaction.update(resolved.ref, fields);
  });
}
export async function linkedBookings(context, berthId) {
  requireBerthContext(context);
  const constraints = [where('clientId', '==', context.clientId)];
  if (berthId != null) constraints.push(where('berthId', '==', berthId));
  const snapshot = await getDocsFromServer(query(collection(db, 'berth_bookings'), ...constraints));
  requireBerthContext(context);
  return snapshot;
}
export async function nextUnusedBerthId(context, berths) {
  const bookings = await linkedBookings(context);
  const values = [...berths.docs.map(row => Number(row.data().id)),
    ...bookings.docs.map(row => Number(row.data().berthId))].filter(id => Number.isSafeInteger(id) && id > 0);
  const next = values.reduce((maximum, id) => Math.max(maximum, id), 0) + 1;
  if (!Number.isSafeInteger(next)) throw berthError(1);
  return next;
}
export async function deleteScopedBerth(context, reference) {
  const resolved = await resolveBerth(context, reference);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(resolved.ref);
    if (!snapshot.exists()) throw berthError(2);
    const berth = validateBerthRecord(snapshot.data(), context.clientId, resolved.data.id);
    if (Number(berth.boatId) > 0 || berth.status === 'OCCUPIED') throw berthError(6);
    if (!(await linkedBookings(context, berth.id)).empty) throw berthError(4);
    requireBerthContext(context);
    transaction.delete(resolved.ref);
  });
}
export async function deleteAllScopedBerths(context) {
  if (!(await linkedBookings(context)).empty) throw berthError(5);
  const snapshot = await getDocsFromServer(query(collection(db, 'berths'), where('clientId', '==', context.clientId)));
  requireBerthContext(context);
  for (const row of snapshot.docs) if (Number(row.data().boatId) > 0 || row.data().status === 'OCCUPIED') throw berthError(6);
  let count = 0;
  for (let index = 0; index < snapshot.docs.length; index += 250) {
    const batch = snapshot.docs.slice(index, index + 250);
    await runTransaction(db, async transaction => {
      const current = await Promise.all(batch.map(row => transaction.get(row.ref)));
      if (!(await linkedBookings(context)).empty) throw berthError(5);
      requireBerthContext(context);
      current.forEach((row, offset) => {
        if (!row.exists()) return;
        const berth = validateBerthRecord(row.data(), context.clientId, batch[offset].data().id);
        if (Number(berth.boatId) > 0 || berth.status === 'OCCUPIED') throw berthError(6);
      });
      current.forEach((row, offset) => { if (row.exists()) transaction.delete(batch[offset].ref); });
    });
    count += batch.length;
  }
  return count;
}
