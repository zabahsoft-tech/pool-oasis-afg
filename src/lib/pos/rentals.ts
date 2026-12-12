export function rentalAvailable(total: number, used: number) {
  return Math.max(0, total - used);
}

export function rentalQuantityValid(qty: number, total: number, used: number) {
  return Number.isInteger(qty) && qty > 0 && qty <= rentalAvailable(total, used);
}

export function rentalInventoryValid(name: string, total: number, used: number, price: number) {
  return name.trim().length > 0 && Number.isInteger(total) && total >= used &&
    Number.isInteger(price) && price >= 0;
}
/** A rental item can be deleted only when none of it is out with customers. */
export function rentalDeletable(usedQty: number): boolean {
  return usedQty === 0;
}
