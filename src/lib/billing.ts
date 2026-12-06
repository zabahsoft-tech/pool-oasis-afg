import { supabase } from "@/integrations/supabase/client";

export type BillingPeriod = "monthly" | "annual";

export type Plan = {
  id: string;
  code: string;
  name: string;
  customer_cap: number | null;
  staff_cap: number | null;
  monthly_fee: number;
  annual_free_months: number;
  features: Record<string, boolean>;
  is_default: boolean;
  archived_at: string | null;
};

export type BillingOverview = {
  tenant_id: string;
  plan_id: string | null;
  plan_code: string;
  plan_name: string;
  paid_until: string | null;
  expired: boolean;
  read_only: boolean;
  effective_plan_id: string;
  effective_plan_code: string;
  effective_plan_name: string;
  customer_cap: number | null;
  staff_cap: number | null;
  customers_used: number;
  staff_used: number;
  features: Record<string, boolean>;
  effective_features: Record<string, boolean>;
  wallet_balance: number;
  currency: string;
};

export type PurchaseResult = {
  ok: boolean;
  plan_id: string;
  plan_code: string;
  period: BillingPeriod;
  amount: number;
  paid_until: string | null;
  wallet_balance: number;
  ledger_id: string | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export async function callTenantBilling<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("tenant-billing", { body });
  if (error) {
    let message = error.message;
    const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
    if (context?.json) {
      try {
        const payload = await context.json();
        if (isRecord(payload) && typeof payload.error === "string") message = payload.error;
      } catch {
        // Keep the original invocation error when the response is not JSON.
      }
    }
    throw new Error(message);
  }
  if (isRecord(data) && typeof data.error === "string") throw new Error(data.error);
  return data as T;
}

export function priceForPeriod(plan: Pick<Plan, "monthly_fee" | "annual_free_months">, period: BillingPeriod) {
  return period === "annual"
    ? plan.monthly_fee * (12 - plan.annual_free_months)
    : plan.monthly_fee;
}

export function isLimitReached(used: number, cap: number | null) {
  return cap !== null && used >= cap;
}

export function quotePlan(
  plan: Plan,
  period: BillingPeriod,
  current: Pick<BillingOverview, "plan_id" | "paid_until">,
  now = new Date(),
) {
  const amount = priceForPeriod(plan, period);
  const paidUntil = current.paid_until ? new Date(current.paid_until) : null;
  const start = current.plan_id === plan.id && paidUntil && paidUntil > now ? paidUntil : now;
  const end = new Date(start);
  if (plan.monthly_fee === 0 || plan.code === "free") return { amount, paidUntil: null };
  if (period === "annual") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return { amount, paidUntil: end.toISOString() };
}
