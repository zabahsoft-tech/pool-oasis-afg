import { lockerRentalTotal, type LockerRates } from "@/lib/lockers/rentals";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CalendarDays, Check, Search, UserRound, WalletCards } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  dateAfterDays,
  rentalDurationDays,
  todayInputValue,
  validateRentalValues,
  type Locker,
  type LockerRental,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/lockers/rentals";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Customer = { id: string; full_name: string; member_code: string; phone: string | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lockers: Locker[];
  rental?: LockerRental | null;
  preselectedLockerId?: string | null;
  rates: LockerRates;
};

export function LockerRentalDialog({ open, onOpenChange, lockers, rental, preselectedLockerId, rates }: Props) {
  const { t } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const editing = !!rental;
  const [lockerId, setLockerId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [startsOn, setStartsOn] = useState(todayInputValue());
  const [endsOn, setEndsOn] = useState(dateAfterDays(todayInputValue(), 30));
  const [duration, setDuration] = useState("30");
  const [notes, setNotes] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("due");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  const eligibleLockers = useMemo(
    () => lockers.filter((l) => l.status === "available" || l.id === rental?.locker_id),
    [lockers, rental?.locker_id],
  );

  const { data: customers = [], isLoading: customersLoading } = useQuery({
    queryKey: ["locker-rental-customers", tenant?.id],
    enabled: open && !editing && !!tenant,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("id, full_name, member_code, phone")
        .eq("status", "active")
        .order("full_name")
        .limit(300);
      if (error) throw error;
      return (data ?? []) as Customer[];
    },
  });

  useEffect(() => {
    if (!open) return;
    const start = rental?.starts_on ?? todayInputValue();
    setLockerId(rental?.locker_id ?? preselectedLockerId ?? "");
    setCustomerId(rental?.customer_id ?? "");
    setCustomerSearch("");
    setStartsOn(start);
    setEndsOn(rental?.ends_on ?? dateAfterDays(start, 30));
    setDuration(rental ? "custom" : "30");
    setNotes(rental?.notes ?? "");
    setPaymentStatus("due");
    setPaymentMethod("cash");
  }, [open, rental, preselectedLockerId]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLocaleLowerCase();
    if (!q) return customers.slice(0, 40);
    return customers.filter((c) =>
      [c.full_name, c.member_code, c.phone ?? ""].some((v) => v.toLocaleLowerCase().includes(q)),
    ).slice(0, 40);
  }, [customers, customerSearch]);

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? rental?.customers;
  const selectedLocker = lockers.find((l) => l.id === lockerId);
  const validDays = startsOn && endsOn && endsOn >= startsOn ? rentalDurationDays(startsOn, endsOn) : 0;
  const numericPrice = rental?.payment_status === "paid" ? rental.price : lockerRentalTotal(validDays, rates);

  const changeStart = (value: string) => {
    setStartsOn(value);
    if (duration !== "custom" && value) setEndsOn(dateAfterDays(value, Number(duration)));
  };
  const changeDuration = (value: string) => {
    setDuration(value);
    if (value !== "custom" && startsOn) setEndsOn(dateAfterDays(startsOn, Number(value)));
  };

  const save = useMutation({
    mutationFn: async () => {
      const errorKey = validateRentalValues(
        { startsOn, endsOn, price: numericPrice },
        { requireCurrentStart: !editing },
      );
      if (errorKey) throw new Error(errorKey);
      if (!lockerId || (!editing && !customerId)) throw new Error("rental_fields_required");
      if (editing) {
        const { error } = await (supabase.rpc as any)("update_locker_rental", {
          _id: rental.id,
          _ends_on: endsOn,
          _price: numericPrice,
          _notes: notes || null,
        });
        if (error) throw error;
      } else {
        const { error } = await (supabase.rpc as any)("assign_locker_rental", {
          _locker_id: lockerId,
          _customer_id: customerId,
          _starts_on: startsOn,
          _ends_on: endsOn,
          _price: numericPrice,
          _notes: notes || null,
          _payment_status: paymentStatus,
          _payment_method: paymentStatus === "paid" ? paymentMethod : null,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(t(editing ? "lockers.rentalUpdated" : "lockers.rentalCreated"));
      qc.invalidateQueries({ queryKey: ["lockers"] });
      qc.invalidateQueries({ queryKey: ["locker-rentals"] });
      onOpenChange(false);
    },
    onError: (e: any) => {
      const key = String(e?.message ?? "save_failed");
      toast.error(t(`lockers.errors.${key}`, { defaultValue: t("lockers.errors.save_failed") }));
    },
  });

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!save.isPending) onOpenChange(value); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            {t(editing ? "lockers.editRental" : "lockers.assignRental")}
          </DialogTitle>
          <DialogDescription>{t(editing ? "lockers.editRentalHint" : "lockers.assignRentalHint")}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 py-2 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>{t("lockers.code")}</Label>
            <Select value={lockerId} onValueChange={setLockerId} disabled={editing}>
              <SelectTrigger><SelectValue placeholder={t("lockers.selectLocker")} /></SelectTrigger>
              <SelectContent>
                {eligibleLockers.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    <bdi>{l.code}</bdi> · {t(`lockers.zone_${l.zone}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t(editing ? "lockers.price" : "lockers.standardPrice")}</Label>
            <div className="relative">
              <Input
                type="number"
                className="cursor-not-allowed bg-muted/40 pe-14"
                value={String(numericPrice)}
                readOnly
                aria-readonly="true"
              />
              <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">AFN</span>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">{t(editing ? "lockers.existingRentalPrice" : "lockers.periodPriceLocked")}</p>
          </div>

          {!editing && (
            <div className="space-y-2 sm:col-span-2">
              <Label>{t("lockers.customer")}</Label>
              {selectedCustomer ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border bg-accent/40 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <UserRound className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{selectedCustomer.full_name}</p>
                      <p className="text-xs text-muted-foreground"><bdi>{selectedCustomer.member_code}</bdi></p>
                    </div>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setCustomerId("")}>{t("common.edit")}</Button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border">
                  <div className="relative border-b">
                    <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="border-0 ps-9 focus-visible:ring-0"
                      placeholder={t("lockers.searchCustomer")}
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto p-1">
                    {customersLoading ? (
                      <p className="p-4 text-center text-sm text-muted-foreground">{t("common.loading")}</p>
                    ) : filteredCustomers.length ? (
                      filteredCustomers.map((c) => (
                        <button
                          type="button"
                          key={c.id}
                          className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start hover:bg-accent"
                          onClick={() => setCustomerId(c.id)}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{c.full_name}</span>
                            <span className="text-xs text-muted-foreground"><bdi>{c.member_code}</bdi>{c.phone ? ` · ${c.phone}` : ""}</span>
                          </span>
                          <Check className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </button>
                      ))
                    ) : (
                      <p className="p-4 text-center text-sm text-muted-foreground">{t("lockers.noCustomers")}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>{t("lockers.startDate")}</Label>
            <Input type="date" min={todayInputValue()} value={startsOn} disabled={editing} onChange={(e) => changeStart(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>{t("lockers.duration")}</Label>
            <Select value={duration} onValueChange={changeDuration}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {[7, 30, 90, 365].map((days) => <SelectItem key={days} value={String(days)}>{t("lockers.days", { count: days })}</SelectItem>)}
                <SelectItem value="custom">{t("lockers.customDuration")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("lockers.endDate")}</Label>
            <Input
              type="date"
              min={editing ? todayInputValue() : startsOn}
              value={endsOn}
              onChange={(e) => { setEndsOn(e.target.value); setDuration("custom"); }}
            />
            <p className="text-xs text-muted-foreground">{validDays > 0 ? t("lockers.totalDays", { count: validDays }) : t("lockers.invalidDates")}</p>
          </div>

          {!editing && (
            <div className="space-y-3 sm:col-span-2">
              <Label>{t("lockers.payment")}</Label>
              <RadioGroup value={paymentStatus} onValueChange={(v) => setPaymentStatus(v as PaymentStatus)} className="grid gap-3 sm:grid-cols-2">
                {(["due", "paid"] as const).map((value) => {
                  const disabled = value === "paid" && (!canManageAccounting || numericPrice <= 0);
                  return (
                    <Label
                      key={value}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                        paymentStatus === value && "border-primary bg-primary/5",
                        disabled && "cursor-not-allowed opacity-50",
                      )}
                    >
                      <RadioGroupItem value={value} disabled={disabled} className="mt-0.5" />
                      <span>
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <WalletCards className="h-4 w-4 text-primary" />{t(value === "paid" ? "lockers.paidNow" : "lockers.payLater")}
                        </span>
                        <span className="mt-1 block text-xs font-normal text-muted-foreground">{t(`lockers.payment_${value}_hint`)}</span>
                      </span>
                    </Label>
                  );
                })}
              </RadioGroup>
              {!canManageAccounting && <p className="text-xs text-muted-foreground">{t("lockers.paymentPermissionHint")}</p>}
              {paymentStatus === "paid" && (
                <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["cash", "card", "other"] as const).map((method) => <SelectItem key={method} value={method}>{t(`lockers.method_${method}`)}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div className="space-y-2 sm:col-span-2">
            <Label>{t("lockers.notes")}</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("lockers.notesPlaceholder")} />
          </div>
        </div>

        <div className="rounded-xl bg-muted/60 p-3 text-sm">
          <span className="font-medium">{selectedLocker?.code ?? t("lockers.selectLocker")}</span>
          <span className="text-muted-foreground"> · {t("lockers.totalDays", { count: Math.max(0, validDays) })} · <bdi>{Number.isFinite(numericPrice) ? numericPrice.toLocaleString() : 0} AFN</bdi></span>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending || !lockerId || (!editing && !customerId) || validDays <= 0}
          >
            {save.isPending ? t("common.loading") : t(editing ? "common.save" : "lockers.confirmRental")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
