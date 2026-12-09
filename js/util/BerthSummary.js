const statusOf = record => String(record.status || '').trim().toUpperCase();

export function activeBerthBookings(bookings, now = Date.now()) {
  return bookings.filter(booking => {
    const status = statusOf(booking);
    return status === 'CHECKED_IN'
      || (status === 'CONFIRMED' && Number(booking.departureDate || 0) > now);
  });
}

export function summarizeCurrentBerths(berths, activeBookings) {
  const occupiedBerths = berths.filter(berth => berth.status === 'OCCUPIED');
  const total = berths.length;
  return {
    total,
    occupied: occupiedBerths.length,
    occupiedBerths,
    available: berths.filter(berth => berth.status === 'AVAILABLE').length,
    maintenance: berths.filter(berth => berth.status === 'MAINTENANCE').length,
    booked: new Set(activeBookings
      .filter(booking => statusOf(booking) === 'CONFIRMED')
      .map(booking => Number(booking.berthId))).size,
    rate: total ? occupiedBerths.length * 100 / total : 0
  };
}
