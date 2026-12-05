import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

export type LockerStatus = "available" | "assigned" | "maintenance" | "out_of_order";
export type LockerZone = "male" | "female" | "family" | "other";
export type PaymentStatus = "due" | "paid";
export type PaymentMethod = "cash" | "card" | "other";

export type Locker = {
  id: string;
  tenant_id: string;
  code: string;
  zone: LockerZone;
  status: LockerStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type LockerRental = {
  id: string;
  tenant_id: string;
  locker_id: string;
  customer_id: string;
  starts_on: string;
  ends_on: string;
  price: number;
  status: "active" | "ended" | "cancelled";
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  paid_at: string | null;
  settled_sale_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  customers?: {
    id: string;
    full_name: string;
    member_code: string;
    phone: string | null;
  } | null;
  lockers?: { id: string; code: string; zone: LockerZone } | null;
};

export type RentalPhase = "scheduled" | "current" | "expired" | "closed";

export function todayInputValue(now = new Date()) {
  return format(now, "yyyy-MM-dd");
}

export function dateAfterDays(start: string, inclusiveDays: number) {
  return format(addDays(parseISO(start), Math.max(0, inclusiveDays - 1)), "yyyy-MM-dd");
}

export function rentalDurationDays(startsOn: string, endsOn: string) {
  return differenceInCalendarDays(parseISO(endsOn), parseISO(startsOn)) + 1;
}

export function rentalPhase(
  rental: Pick<LockerRental, "status" | "starts_on" | "ends_on">,
  today = todayInputValue(),
): RentalPhase {
  if (rental.status !== "active") return "closed";
  if (rental.starts_on > today) return "scheduled";
  if (rental.ends_on < today) return "expired";
  return "current";
}

export function isRentalExpiring(
  rental: Pick<LockerRental, "status" | "starts_on" | "ends_on">,
  today = todayInputValue(),
  withinDays = 7,
) {
  if (rentalPhase(rental, today) !== "current") return false;
  const remaining = differenceInCalendarDays(parseISO(rental.ends_on), parseISO(today));
  return remaining <= withinDays;
}

export function daysRemaining(endsOn: string, today = todayInputValue()) {
  return differenceInCalendarDays(parseISO(endsOn), parseISO(today));
}

export function isValidLockerPrice(price: number) {
  return Number.isInteger(price) && price >= 0;
}

export function validateRentalValues(
  values: { startsOn: string; endsOn: string; price: number },
  options: { today?: string; requireCurrentStart?: boolean } = {},
) {
  const today = options.today ?? todayInputValue();
  if (!values.startsOn || !values.endsOn) return "invalid_rental_dates";
  if ((options.requireCurrentStart ?? true) && values.startsOn < today) return "invalid_rental_dates";
  if (values.endsOn < values.startsOn || values.endsOn < today) return "invalid_rental_dates";
  if (!isValidLockerPrice(values.price)) return "invalid_rental_price";
  return null;
}

export function rentalStatusKey(rental: LockerRental, today = todayInputValue()) {
  const phase = rentalPhase(rental, today);
  if (phase === "closed") return "closed";
  if (phase === "expired") return "expired";
  if (phase === "scheduled") return "scheduled";
  if (isRentalExpiring(rental, today)) return "expiring";
  return "current";
}

export type LockerRates = { day: number; week: number; month: number };

/** Total = full 30-day months × monthly + full 7-day weeks × weekly + leftover days × daily (mirrors SQL locker_rental_total). */
export function lockerRentalTotal(days: number, rates: LockerRates) {
  if (!Number.isFinite(days) || days <= 0) return 0;
  const months = Math.floor(days / 30);
  const rest = days % 30;
  return months * rates.month + Math.floor(rest / 7) * rates.week + (rest % 7) * rates.day;
}
