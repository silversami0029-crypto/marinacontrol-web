// Pure, read-only analysis. Inputs are already scoped to a single marina.
export function auditBookingReferences({ clientId, bookings, berths, requests }) {
  const numericId = value => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
  const text = value => String(value ?? '').trim();
  const norm = value => text(value).toUpperCase();
  const active = booking => ['CONFIRMED', 'CHECKED_IN'].includes(norm(booking.status));
  if (!numericId(clientId)) throw new Error('Invalid marina ID.');
  for (const rows of [bookings, berths, requests]) {
    if (!Array.isArray(rows) || rows.some(row => row.clientId !== clientId || !row._docId)) {
      throw new Error('Audit input is not fully scoped to the selected marina.');
    }
  }
  const berthIndex = new Map();
  const bookingIndex = new Map(bookings.map(row => [row._docId, row]));
  const requestIndex = new Map();
  const issues = [];
  const add = (code, booking, request, detail, candidates = []) => issues.push({
    code,
    severity: booking && active(booking) ? 'ERROR' : 'REVIEW',
    bookingId: booking?._docId || '',
    requestId: request?._docId || '',
    vesselName: text(booking?.vesselName || request?.vesselName),
    status: text(booking?.status || request?.status),
    storedBerthId: booking?.berthId ?? null,
    detail,
    candidates: candidates.map(row => ({ berthDocumentId: row._docId, id: row.id,
      dockName: text(row.dockName), berthNumber: text(row.berthNumber) }))
  });
  for (const berth of berths) {
    if (!numericId(berth.id)) {
      issues.push({ code: 'INVALID_BERTH_ID', severity: 'REVIEW', berthDocumentId: berth._docId,
        detail: 'Berth id is not a positive integer number.' });
      continue;
    }
    const matches = berthIndex.get(berth.id) || [];
    matches.push(berth);
    berthIndex.set(berth.id, matches);
  }
  for (const [id, matches] of berthIndex) if (matches.length > 1) {
    issues.push({ code: 'DUPLICATE_BERTH_ID', severity: 'REVIEW', storedBerthId: id,
      detail: 'More than one berth in this marina has this numeric id.',
      berthDocumentIds: matches.map(row => row._docId) });
  }
  for (const request of requests) {
    const target = text(request.approvedBookingDocId || request.approvedBookingUuid);
    if (!target) continue; // Accepted dates alone do not mean a booking exists.
    const linked = requestIndex.get(target) || [];
    linked.push(request);
    requestIndex.set(target, linked);
    if (!bookingIndex.has(target)) {
      add('REQUEST_BOOKING_TARGET_MISSING', null, request,
        `Approved request points to booking document ${target}, absent from this marina snapshot.`);
    }
  }
  const checked = [];
  for (const booking of bookings) {
    const linkedRequests = requestIndex.get(booking._docId) || [];
    const matches = numericId(booking.berthId) ? berthIndex.get(booking.berthId) || [] : [];
    const before = issues.length;
    if (!numericId(booking.berthId)) {
      add('INVALID_BOOKING_BERTH_ID', booking, null, 'Booking berthId is not a positive integer number.');
    } else if (!matches.length) {
      add('BOOKING_BERTH_MISSING', booking, null,
        `No berth with clientId ${clientId} and numeric id ${booking.berthId}. This audit does not search other marinas.`);
    } else if (matches.length > 1) {
      add('BOOKING_BERTH_AMBIGUOUS', booking, null, 'The numeric berth reference has multiple matches in this marina.', matches);
    }
    for (const request of linkedRequests) {
      const number = text(request.assignedBerthNumber || request.berthNumber);
      const dock = text(request.assignedDockName);
      if (!number) continue;
      const candidates = berths.filter(row => numericId(row.id) && norm(row.berthNumber) === norm(number)
        && (!dock || norm(row.dockName) === norm(dock)));
      if (!candidates.length) {
        add('REQUEST_ASSIGNED_BERTH_MISSING', booking, request,
          `No berth in this marina matches the request's saved assignment: ${[dock, number].filter(Boolean).join(' · ')}.`);
      } else if (candidates.length > 1) {
        add('REQUEST_ASSIGNED_BERTH_AMBIGUOUS', booking, request,
          'The request assignment matches several berth records. No repair is inferred.', candidates);
      } else if (candidates[0].id !== booking.berthId) {
        add('BOOKING_REQUEST_BERTH_MISMATCH', booking, request,
          'Booking berthId differs from the saved request assignment. A later legitimate berth move is also possible; review before correcting.', candidates);
      }
    }
    checked.push({ bookingId: booking._docId, vesselName: text(booking.vesselName),
      status: text(booking.status), berthId: booking.berthId ?? null,
      arrivalDate: booking.arrivalDate ?? null, departureDate: booking.departureDate ?? null,
      createdAt: booking.createdAt ?? null, source: text(booking.source),
      resolvedBerths: matches.map(row => ({ id: row.id, berthDocumentId: row._docId,
        dockName: text(row.dockName), berthNumber: text(row.berthNumber) })),
      requestIds: linkedRequests.map(row => row._docId), issueCount: issues.length - before });
  }
  return { schemaVersion: 1, clientId, generatedAt: new Date().toISOString(),
    scope: 'Read-only booking-to-berth reference audit for one marina. No records changed.',
    limitations: ['Collection reads are separate snapshots, not one atomic transaction.',
      'A saved request assignment can predate a legitimate berth move.',
      'Missing references are not proof that another marina owns that id.',
      'No correction is inferred automatically. Revalidate current records before repair.'],
    counts: { bookings: bookings.length, berths: berths.length, requests: requests.length,
      issues: issues.length, activeBookingIssues: issues.filter(row => row.severity === 'ERROR').length },
    issues, checkedBookings: checked };
}
