export function occupiedBerthRows(berths, bookings, boats, members) {
  return berths.map(berth => {
    const berthBoatId = Number(berth.boatId || 0);
    const checkedIn = bookings.filter(booking =>
      String(booking.status || '').trim().toUpperCase() === 'CHECKED_IN'
      && Number(booking.berthId) === berth.id
      && (!berthBoatId || Number(booking.boatId) === berthBoatId));
    const stay = checkedIn.length === 1 ? checkedIn[0] : null;
    const boat = boats.get(berthBoatId || Number(stay?.boatId || 0));
    const memberId = Number(stay?.customerId || 0) || Number(boat?.customerId || 0);
    return {
      berth: [berth.dockName, berth.berthNumber].filter(Boolean).join(' · '),
      vessel: boat?.name || berth.assignedBoatName || stay?.vesselName || '',
      member: members.get(memberId)?.name || '',
      memberLinked: memberId > 0,
      since: berth.assignedDate
    };
  });
}
