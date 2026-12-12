/** Bookings that hold a place in a session; cancelled and no-show ones do not. */
export function activeBookings(reservations: Array<{ status: string }>): number {
  return reservations.filter((r) => r.status === "reserved" || r.status === "checked_in").length;
}

export function isSlotFull(capacity: number, reservations: Array<{ status: string }>): boolean {
  return activeBookings(reservations) >= capacity;
}
