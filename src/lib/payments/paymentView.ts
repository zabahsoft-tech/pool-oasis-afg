export type PaymentStatus = "paid" | "unpaid" | "voided";
export type PaymentRecord = {
  id: string; source: "sale" | "charge" | "entry" | "locker";
  sourceId: string; customerId: string | null; customerName: string; memberCode: string;
  createdAt: string; amount: number | null; status: PaymentStatus;
  method: string | null; categories: string[]; description: string;
};
export type PaymentFilters = {
  search: string; customerId: string; status: string; method: string; category: string;
  from: string; to: string; startTime: string; endTime: string;
};
export const emptyPaymentFilters: PaymentFilters = {
  search: "", customerId: "all", status: "all", method: "all", category: "all",
  from: "", to: "", startTime: "", endTime: "",
};
export function localPaymentDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}
export function paymentMatches(record: PaymentRecord, filters: PaymentFilters) {
  const date = new Date(record.createdAt);
  if (!Number.isFinite(date.getTime())) return false;
  const day = localPaymentDate(date);
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const search = filters.search.trim().toLocaleLowerCase();
  if (search && ![record.customerName, record.memberCode, record.description, record.sourceId].some((v) => v.toLocaleLowerCase().includes(search))) return false;
  if (filters.customerId !== "all" && record.customerId !== filters.customerId) return false;
  if (filters.status !== "all" && record.status !== filters.status) return false;
  if (filters.method !== "all" && record.method !== filters.method) return false;
  if (filters.category !== "all" && !record.categories.includes(filters.category)) return false;
  if ((filters.from && day < filters.from) || (filters.to && day > filters.to)) return false;
  // A crossing-midnight interval includes both the late evening and early morning.
  if (filters.startTime && filters.endTime && filters.startTime > filters.endTime) {
    if (time < filters.startTime && time > filters.endTime) return false;
  } else if ((filters.startTime && time < filters.startTime) || (filters.endTime && time > filters.endTime)) return false;
  return true;
}
export function paymentTotals(records: PaymentRecord[]) {
  return records.reduce((total, record) => {
    if (record.status === "paid") total.paid += record.amount ?? 0;
    if (record.status === "unpaid") { total.unpaid += record.amount ?? 0; if (record.amount === null) total.unpriced++; }
    if (record.status === "voided") total.voided += record.amount ?? 0;
    return total;
  }, { paid: 0, unpaid: 0, voided: 0, unpriced: 0 });
}

// Page until exhausted instead of silently accepting Supabase's 1,000-row cap.
export async function readAllPaymentRows<T>(load: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>, batchSize = 500): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += batchSize) {
    const result = await load(start, start + batchSize - 1);
    if (result.error) throw result.error;
    const batch = result.data ?? [];
    rows.push(...batch);
    if (batch.length < batchSize) return rows;
  }
}

export function canChangeUnpaidCharge(charge: { settled_sale_id: string | null }) {
  return charge.settled_sale_id === null;
}